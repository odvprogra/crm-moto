import json
import sys
import time
import urllib.error
import urllib.request

GATEWAY = "http://localhost:8080"
MAILPIT = "http://localhost:8025"
PASSWORD = "MotoFlow2026!"
results = []


def call(method, path, token=None, body=None, expect=None, base=GATEWAY):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(base + path, data=data, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    payload = json.loads(raw) if raw else None
    if expect is not None and status != expect:
        print(f"FAIL {method} {path}: expected {expect}, got {status}: {payload}")
        sys.exit(1)
    return status, payload


def fetch_raw(path, token):
    request = urllib.request.Request(GATEWAY + path)
    request.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.status, response.headers.get("Content-Type", ""), response.read()


def check(name, condition, detail=""):
    results.append((name, condition))
    print(("OK   " if condition else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not condition:
        sys.exit(1)


def wait_for(name, fetch, predicate, timeout=30):
    deadline = time.time() + timeout
    value = None
    while time.time() < deadline:
        value = fetch()
        if predicate(value):
            check(name, True)
            return value
        time.sleep(0.5)
    check(name, False, f"last value: {value}")


def login(email):
    _, body = call("POST", "/api/v1/auth/login", body={"email": email, "password": PASSWORD}, expect=200)
    return body["accessToken"], body["user"]


admin, _ = login("admin@motoflow.local")
sales, sales_user = login("asesor@motoflow.local")
reception, _ = login("recepcion@motoflow.local")
technician, technician_user = login("tecnico@motoflow.local")
manager, _ = login("jefe@motoflow.local")
check("Login de los 5 roles por el Gateway", True)

status, problem = call("GET", "/api/v1/quotations")
check("Sin token el Gateway responde 401", status == 401, str(problem.get("code") if problem else None))
status, problem = call("GET", "/api/v1/quotations", technician)
check("Un técnico no entra a cotizaciones (403)", status == 403, problem.get("code"))
status, problem = call("POST", "/api/v1/auth/login", body={"email": "admin@motoflow.local", "password": "mala"})
check("Credenciales inválidas → 401 auth.invalid_credentials", status == 401 and problem["code"] == "auth.invalid_credentials")

temp_email = f"temporal{int(time.time())}@motoflow.local"
_, temp_user = call("POST", "/api/v1/users", admin, {
    "fullName": "Usuario Temporal", "email": temp_email, "password": "Inicial2026!", "roles": ["Sales"]}, expect=201)
_, temp_login = call("POST", "/api/v1/auth/login", body={"email": temp_email, "password": "Inicial2026!"}, expect=200)
temp_token = temp_login["accessToken"]
status, problem = call("POST", "/api/v1/auth/change-password", temp_token, {"currentPassword": "mala", "newPassword": "Propia2026!"})
check("Cambiar contraseña con la actual incorrecta → 422", status == 422 and problem["code"] == "user.current_password_invalid")
call("POST", "/api/v1/auth/change-password", temp_token, {"currentPassword": "Inicial2026!", "newPassword": "Propia2026!"}, expect=200)
status, _ = call("POST", "/api/v1/auth/login", body={"email": temp_email, "password": "Inicial2026!"})
new_status, _ = call("POST", "/api/v1/auth/login", body={"email": temp_email, "password": "Propia2026!"})
check("El usuario cambia su contraseña: la anterior deja de servir", status == 401 and new_status == 200)
status, _ = call("POST", f'/api/v1/users/{temp_user["id"]}/reset-password', temp_token, {"newPassword": "Hackeada2026!"})
check("Solo el administrador restablece contraseñas (403)", status == 403)
call("POST", f'/api/v1/users/{temp_user["id"]}/reset-password', admin, {"newPassword": "Restablecida2026!"}, expect=200)
status, _ = call("POST", "/api/v1/auth/login", body={"email": temp_email, "password": "Restablecida2026!"})
check("El administrador restablece la contraseña de un usuario", status == 200)
call("POST", f'/api/v1/users/{temp_user["id"]}/deactivate', admin, expect=200)
status, _ = call("POST", "/api/v1/auth/login", body={"email": temp_email, "password": "Restablecida2026!"})
check("Un usuario desactivado no inicia sesión", status == 401)

_, models = call("GET", "/api/v1/models", admin, expect=200)
check("Catálogo sembrado con marcas, modelos y versiones", len(models) >= 1 and len(models[0]["versions"]) >= 1)
new_vin = f"E2ETEST{int(time.time())}"
call("POST", "/api/v1/motorcycles", admin, {
    "versionId": models[0]["versions"][0]["id"], "vin": new_vin, "color": "Negro", "year": 2026, "price": None}, expect=201)
status, problem = call("POST", "/api/v1/motorcycles", sales, {
    "versionId": models[0]["versions"][0]["id"], "vin": new_vin, "color": "Negro", "year": 2026, "price": None})
check("Solo el administrador registra unidades (403)", status == 403)
_, units = call("GET", f"/api/v1/motorcycles?status=available&search={new_vin}", sales, expect=200)
unit = units["items"][0]
check("El administrador registra una unidad y queda disponible para la venta", units["totalItems"] == 1, unit["description"])

status, problem = call("POST", "/api/v1/customers", sales, {"fullName": "", "documentId": "1", "phone": "12"})
check("Validación → 400 validation_failed con errores por campo", status == 400 and problem["code"] == "validation_failed"
      and any(e["field"] == "fullName" for e in problem["errors"]))

doc = str(int(time.time()))[-8:]
_, customer = call("POST", "/api/v1/customers", sales, {
    "fullName": "Carlos Méndez", "documentId": doc, "phone": "76543210", "email": "carlos@example.com", "interest": "Ninja 400"}, expect=201)
_, opportunity = call("POST", "/api/v1/opportunities", sales, {
    "customerId": customer["id"], "source": "whatsapp", "interest": unit["description"],
    "budget": 60000, "paymentPreference": "cash"}, expect=201)
check("Oportunidad abierta en NUEVA con el asesor como vendedor",
      opportunity["stage"] == "new" and opportunity["seller"]["id"] == sales_user["id"], opportunity["number"])
_, opportunity = call("POST", f'/api/v1/opportunities/{opportunity["id"]}/activities', sales,
                      {"type": "call", "notes": "Pidió precio y colores"}, expect=200)
check("Registrar una llamada pasa la oportunidad a CONTACTADA", opportunity["stage"] == "contacted")
_, opportunity = call("POST", f'/api/v1/opportunities/{opportunity["id"]}/activities', sales,
                      {"type": "test_drive", "notes": "Probó la moto en el circuito"}, expect=200)
check("Registrar la prueba de manejo la pasa a PRUEBA DE MANEJO",
      opportunity["stage"] == "test_drive" and len(opportunity["activities"]) == 2)
status, problem = call("POST", f'/api/v1/opportunities/{opportunity["id"]}/stage', sales, {"stage": "negotiation"})
check("No se negocia sin cotización (422 opportunity.quotation_required)",
      status == 422 and problem["code"] == "opportunity.quotation_required")
status, problem = call("POST", f'/api/v1/opportunities/{opportunity["id"]}/reassign', sales, {"sellerId": sales_user["id"]})
check("Solo el administrador reasigna el vendedor (403)", status == 403)
_, sellers = call("GET", "/api/v1/sellers", admin, expect=200)
check("Sales conoce a los vendedores (rol Sales)", any(s["id"] == sales_user["id"] for s in sellers), f"{len(sellers)} vendedores")

_, datasheet = call("GET", f'/api/v1/motorcycles/{unit["id"]}/datasheet', sales, expect=200)
check("Ficha técnica de la unidad con su VIN y la versión", datasheet["vin"] == unit["vin"], datasheet["title"])
status, content_type, pdf = fetch_raw(f'/api/v1/motorcycles/{unit["id"]}/datasheet.pdf', sales)
check("Ficha técnica en PDF por el Gateway", status == 200 and content_type.startswith("application/pdf") and pdf[:4] == b"%PDF",
      f"{len(pdf)} bytes")

_, quotation = call("POST", "/api/v1/quotations", sales, {
    "customerId": customer["id"], "unitId": unit["id"], "opportunityId": opportunity["id"],
    "items": [{"description": "Casco certificado", "quantity": 1, "unitPrice": 800}],
    "discount": {"type": "percentage", "value": 5}}, expect=201)
check("La cotización hereda el vendedor de la oportunidad",
      quotation["seller"]["id"] == sales_user["id"] and quotation["opportunityId"] == opportunity["id"])
_, opportunity = call("GET", f'/api/v1/opportunities/{opportunity["id"]}', sales, expect=200)
check("Crear la cotización pasa la oportunidad a COTIZADA", opportunity["stage"] == "quoted" and len(opportunity["quotations"]) == 1)
_, opportunity = call("POST", f'/api/v1/opportunities/{opportunity["id"]}/stage', sales, {"stage": "negotiation"}, expect=200)
check("Con cotización ya se puede negociar", opportunity["stage"] == "negotiation")
expected_total = round((unit["price"] + 800) * 0.95, 2)
check("Cotización con ítem y descuento calculada en Sales", abs(quotation["total"] - expected_total) < 0.01,
      f'{quotation["number"]} total {quotation["total"]}')

call("POST", f'/api/v1/quotations/{quotation["id"]}/send', sales, expect=200)
_, accepted = call("POST", f'/api/v1/quotations/{quotation["id"]}/accept', sales, expect=200)
reservation_id = accepted["reservationId"]
check("Aceptar la cotización crea la reserva", reservation_id is not None)

reservation = wait_for("Saga: Motorcycle reserva la unidad y la reserva pasa a active",
                       lambda: call("GET", f"/api/v1/reservations/{reservation_id}", sales)[1],
                       lambda r: r["status"] == "active")
_, reserved_unit = call("GET", f'/api/v1/motorcycles/{unit["id"]}', sales, expect=200)
check("La unidad figura RESERVADA en Motorcycle", reserved_unit["status"] == "reserved")

status, problem = call("POST", "/api/v1/sales", sales, {"reservationId": reservation_id, "paymentMethod": "card", "paymentReference": "0000"})
check("Pago con tarjeta 0000 rechazado (422 sale.payment_rejected)", status == 422 and problem["code"] == "sale.payment_rejected")

_, sale = call("POST", "/api/v1/sales", sales, {"reservationId": reservation_id, "paymentMethod": "card", "paymentReference": "4242"}, expect=201)
check("El vendedor sigue en la reserva y en la venta",
      reservation["seller"]["id"] == sales_user["id"] and sale["seller"]["id"] == sales_user["id"], sale["seller"]["name"])
_, opportunity = call("GET", f'/api/v1/opportunities/{opportunity["id"]}', sales, expect=200)
check("Confirmar la venta gana la oportunidad", opportunity["stage"] == "won" and opportunity["saleId"] == sale["id"])
_, mine = call("GET", f'/api/v1/sales?sellerId={sales_user["id"]}', sales, expect=200)
check("Las ventas se filtran por vendedor", any(s["id"] == sale["id"] for s in mine["items"]))
wait_for("Saga: Motorcycle marca VENDIDA y la venta queda ready_for_delivery",
         lambda: call("GET", f'/api/v1/sales/{sale["id"]}', sales)[1], lambda s: s["status"] == "ready_for_delivery")

call("POST", f'/api/v1/sales/{sale["id"]}/deliver', sales, {"notes": "Entregada con casco"}, expect=200)
wait_for("Saga: Motorcycle asigna el propietario (OwnerAssigned)",
         lambda: call("GET", f'/api/v1/motorcycles/{unit["id"]}', sales)[1],
         lambda u: u["status"] == "delivered" and u["ownerId"] == customer["id"])
wait_for("Sales registra el cierre de la saga (ownerAssignedAt)",
         lambda: call("GET", f'/api/v1/sales/{sale["id"]}', sales)[1], lambda s: s["ownerAssignedAt"] is not None)

wait_for("Workshop recibió la moto por evento (copia local)",
         lambda: call("GET", f'/api/v1/service-orders/eligible-motorcycles?search={unit["vin"]}', reception)[1],
         lambda items: len(items) == 1)

_, order = call("POST", "/api/v1/service-orders", reception, {
    "motorcycleId": unit["id"], "reason": "Primer mantenimiento", "mileageKm": 1000}, expect=201)
check("Orden de servicio creada en RECIBIDA", order["status"] == "received", order["number"])

_, technicians = call("GET", "/api/v1/technicians", manager, expect=200)
check("Workshop creó los técnicos desde Identity (UserRegistered)",
      any(t["id"] == technician_user["id"] for t in technicians), f"{len(technicians)} técnicos")

oid = order["id"]
_, order = call("POST", f"/api/v1/service-orders/{oid}/assign-technician", manager, {"technicianId": technician_user["id"]}, expect=200)
check("Asignar técnico → diagnosis", order["status"] == "diagnosis")
status, problem = call("POST", f"/api/v1/service-orders/{oid}/start", technician)
check("No se inicia sin diagnóstico (422)", status == 422 and problem["code"] == "service_order.diagnosis_missing")
call("POST", f"/api/v1/service-orders/{oid}/diagnosis", technician, {"description": "Cambio de aceite y filtro"}, expect=200)
_, order = call("POST", f"/api/v1/service-orders/{oid}/start", technician, expect=200)
check("Iniciar trabajo → in_progress", order["status"] == "in_progress")

_, parts = call("GET", "/api/v1/parts?search=FIL-ACE", technician, expect=200)
filter_part = parts["items"][0]
_, kits = call("GET", "/api/v1/parts?search=KIT-ARR", technician, expect=200)
kit = kits["items"][0]

call("POST", f"/api/v1/service-orders/{oid}/work-items", technician, {"description": "Cambio de aceite", "laborCost": 80}, expect=200)
call("POST", f"/api/v1/service-orders/{oid}/parts", technician, {"partId": filter_part["id"], "quantity": 1}, expect=200)
order = wait_for("Saga de repuestos: Inventory reserva el filtro",
                 lambda: call("GET", f"/api/v1/service-orders/{oid}", technician)[1],
                 lambda o: any(p["partId"] == filter_part["id"] and p["status"] == "reserved" for p in o["parts"]))

big = kit["available"] + 2
call("POST", f"/api/v1/service-orders/{oid}/parts", technician, {"partId": kit["id"], "quantity": big}, expect=200)
wait_for("Sin stock: la orden pasa a waiting_for_parts",
         lambda: call("GET", f"/api/v1/service-orders/{oid}", technician)[1], lambda o: o["status"] == "waiting_for_parts")
call("POST", f'/api/v1/parts/{kit["id"]}/replenish', admin, {"quantity": 5, "reference": "Compra demo"}, expect=200)
order = wait_for("Al reponer stock se reserva solo y la orden vuelve a in_progress",
                 lambda: call("GET", f"/api/v1/service-orders/{oid}", technician)[1], lambda o: o["status"] == "in_progress")

for part in order["parts"]:
    used = 1 if part["partId"] == filter_part["id"] else 0
    call("POST", f'/api/v1/service-orders/{oid}/parts/{part["id"]}/usage', technician, {"quantityUsed": used}, expect=200)
_, order = call("POST", f"/api/v1/service-orders/{oid}/send-to-quality-control", technician, expect=200)
check("Enviar a control → quality_control", order["status"] == "quality_control")

_, order = call("POST", f"/api/v1/service-orders/{oid}/approve-quality-control", manager, {"notes": "OK"}, expect=200)
check("Aprobar control → ready (ServiceCompleted)", order["status"] == "ready", f'total Bs {order["total"]}')

wait_for("Inventory descontó el filtro usado",
         lambda: call("GET", f'/api/v1/parts/{filter_part["id"]}', technician)[1]["part"],
         lambda p: p["stock"] == filter_part["stock"] - 1 and p["reserved"] == filter_part["reserved"])
wait_for("Inventory liberó el kit no usado",
         lambda: call("GET", f'/api/v1/parts/{kit["id"]}', technician)[1]["part"],
         lambda p: p["reserved"] == kit["reserved"] and p["stock"] == kit["stock"] + 5)

_, order = call("POST", f"/api/v1/service-orders/{oid}/deliver", reception, expect=200)
check("Entregar → delivered", order["status"] == "delivered")
_, history = call("GET", f'/api/v1/maintenance-records?identifier={unit["vin"]}', reception, expect=200)
check("Historial de mantenimiento por VIN", history["totalItems"] == 1, history["items"][0]["orderNumber"] if history["items"] else "")

_, summary = call("GET", "/api/v1/sales/summary", sales, expect=200)
check("Resumen comercial del mes", summary["salesThisMonth"] >= 1 and summary["deliveredThisMonth"] >= 1, json.dumps(summary))
_, workshop = call("GET", "/api/v1/service-orders/summary", manager, expect=200)
check("Resumen del taller", len(workshop["recentOrders"]) >= 1, f'activas {workshop["activeOrders"]}')

inbox = wait_for("Aviso interno al técnico asignado",
                 lambda: call("GET", "/api/v1/notifications", technician)[1],
                 lambda page: any(n["eventType"] == "TechnicianAssigned" for n in page["items"]))
wait_for("Aviso interno al vendedor cuando la reserva queda activa",
         lambda: call("GET", "/api/v1/notifications", sales)[1],
         lambda page: any(n["eventType"] == "ReservationActivated" for n in page["items"]))
wait_for("Aviso interno al jefe por repuesto sin stock",
         lambda: call("GET", "/api/v1/notifications", manager)[1],
         lambda page: any(n["eventType"] == "PartReservationPending" for n in page["items"]))


def mail_subjects():
    _, mails = call("GET", "/api/v1/messages?limit=100", base=MAILPIT)
    return [m["Subject"] for m in mails["messages"] if any(t["Address"] == "carlos@example.com" for t in m["To"])]


subjects = wait_for("Correos al cliente en Mailpit (venta y taller)", mail_subjects,
                    lambda s: len(s) >= 8 and any("lista" in x for x in s) and any("compra" in x for x in s), timeout=40)
print("\nCorreos recibidos por el cliente:")
for subject in sorted(set(subjects)):
    print("  -", subject)

print(f"\n{sum(1 for _, ok in results if ok)}/{len(results)} verificaciones OK")
