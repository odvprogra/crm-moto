"""Carga datos de prueba coherentes en MotoFlow.

Todo pasa por la API del Gateway, con el rol que corresponde a cada paso, así que cada dato cumple
las reglas de negocio y las sagas (reserva, venta, entrega, repuestos) se completan de verdad entre
servicios. No se escribe nada directo en las bases.

Está pensado para una base recién creada con Seed:DemoData=true (usuarios, catálogo y repuestos de
los seeders) y se corre una sola vez:

    docker compose down -v && docker compose up -d
    python tests/datos/cargar_datos.py

Si ya encuentra los clientes de la carga, no hace nada.
"""

import json
import sys
import time
import urllib.error
import urllib.request

GATEWAY = "http://localhost:8080"
PASSWORD = "MotoFlow2026!"
TIMEOUT = 60


# ---------------------------------------------------------------- HTTP


def call(method, path, token=None, body=None, expect=None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(GATEWAY + path, data=data, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    payload = json.loads(raw) if raw else None
    if expect is not None and status not in expect:
        detail = json.dumps(payload, ensure_ascii=False, indent=2)
        sys.exit(f"\nFALLÓ {method} {path}: se esperaba {expect} y llegó {status}\n{detail}")
    return status, payload


def get(path, token):
    return call("GET", path, token, expect=(200,))[1]


def post(path, token, body=None):
    return call("POST", path, token, body, expect=(200, 201))[1]


def wait_until(description, fetch, predicate):
    deadline = time.time() + TIMEOUT
    value = None
    while time.time() < deadline:
        value = fetch()
        if predicate(value):
            return value
        time.sleep(0.5)
    sys.exit(f"\nFALLÓ: no se cumplió «{description}» en {TIMEOUT} s. Último valor:\n{value}")


def login(email):
    body = call("POST", "/api/v1/auth/login", body={"email": email, "password": PASSWORD}, expect=(200,))[1]
    return body["accessToken"], body["user"]["id"]


def step(title):
    print(f"\n== {title}")


def done(text):
    print(f"   {text}")


# ---------------------------------------------------------------- Catálogo


def specs(engine, hp, nm, transmission, fuel, cooling, start, front, rear, tires, tank, weight, seat, top, highlights):
    return {
        "engineType": engine, "powerHp": hp, "torqueNm": nm, "transmission": transmission, "fuelSystem": fuel,
        "cooling": cooling, "startSystem": start, "frontBrake": front, "rearBrake": rear, "tires": tires,
        "fuelCapacityLiters": tank, "weightKg": weight, "seatHeightMm": seat, "topSpeedKmh": top,
        "highlights": "\n".join(highlights),
    }


# (clave, marca, modelo, categoría, versión, cc, precio base, ficha técnica)
NEW_VERSIONS = [
    ("ninja_krt", "Kawasaki", "Ninja 400", "Deportiva", "KRT Edition", 399, 55900, specs(
        "Bicilíndrico en paralelo, 4 tiempos, DOHC", 45, 37, "6 velocidades", "Inyección electrónica", "Líquida",
        "Eléctrico", "Disco de 310 mm con ABS", "Disco de 220 mm con ABS", "110/70-17 · 150/60-17", 14, 168, 785, 190,
        ["Gráfica oficial Kawasaki Racing Team", "Frenos ABS de doble canal", "Embrague asistido y antirrebote"])),
    ("pulsar", "Bajaj", "Pulsar NS200", "Naked", "Estándar", 199, 21900, specs(
        "Monocilíndrico, 4 tiempos, DOHC, 4 válvulas", 24.5, 18.7, "6 velocidades", "Inyección electrónica", "Líquida",
        "Eléctrico", "Disco de 300 mm con ABS", "Disco de 230 mm", "100/80-17 · 130/70-17", 12, 159, 805, 136,
        ["Horquilla invertida", "Tablero digital con Bluetooth", "Chasis perimetral"])),
    ("gixxer", "Suzuki", "Gixxer 150", "Naked", "Estándar", 155, 18500, specs(
        "Monocilíndrico, 4 tiempos, SOHC", 13.6, 13.8, "5 velocidades", "Inyección electrónica", "Aire", "Eléctrico",
        "Disco de 266 mm con ABS", "Disco de 220 mm", "100/80-17 · 140/60-17", 12, 141, 795, 115,
        ["Bajo consumo de combustible", "Tablero digital", "Neumático trasero ancho"])),
    ("fzs", "Yamaha", "FZ-S", "Naked", "Estándar", 149, 19900, specs(
        "Monocilíndrico, 4 tiempos, SOHC", 12.4, 13.3, "5 velocidades", "Inyección electrónica", "Aire", "Eléctrico",
        "Disco de 282 mm con ABS", "Disco de 220 mm", "100/80-17 · 140/60-17", 13, 136, 790, 115,
        ["Iluminación LED", "Tablero digital", "Posición de manejo erguida"])),
    ("navi", "Honda", "Navi", "Scooter", "Estándar", 109, 11900, specs(
        "Monocilíndrico, 4 tiempos, OHC", 8, 9.4, "Automática (CVT)", "Inyección PGM-FI", "Aire", "Eléctrico y a patada",
        "Tambor de 130 mm", "Tambor de 130 mm", "90/90-12 · 120/80-10", 3.8, 102, 765, 80,
        ["Compartimento de carga de 15 litros", "Transmisión automática", "Pensada para la ciudad"])),
]

# Unidades nuevas (VIN, clave de versión, color, año, precio propio). Las del seeder usan los
# seriales 101 a 112; estas siguen desde el 201. Las 2025 son saldo de stock con precio rebajado.
SEEDED_VERSIONS = {
    "ninja": ("Ninja 400", "ABS"), "cb500x": ("CB500X", "Estándar"), "ktm": ("390 Adventure", "Estándar"),
    "mt03": ("MT-03", "Estándar"), "xr150": ("XR150L", "Estándar"),
}
NEW_UNITS = [
    ("MLHPC64XAEN000201", "cb500x", "Gris", 2026, None),
    ("MLHKD15XRLB000202", "xr150", "Rojo", 2026, None),
    ("MLHKD15XRLB000203", "xr150", "Blanco", 2026, None),
    ("MLHKD15XRLB000204", "xr150", "Rojo", 2025, 16900),
    ("MH3RH13MT03000205", "mt03", "Gris", 2025, 42900),
    ("MH3RH13MT03000206", "mt03", "Azul", 2026, None),
    ("VBKJGA39ADV000207", "ktm", "Naranja", 2026, None),
    ("MD2A36FZ2PC000208", "pulsar", "Negro", 2026, None),
    ("MD2A36FZ2PC000209", "pulsar", "Rojo", 2026, None),
    ("MD2A36FZ2PC000210", "pulsar", "Blanco", 2026, None),
    ("MD2A36FZ2PC000211", "pulsar", "Negro", 2026, None),
    ("MB8NG4FA0PN000212", "gixxer", "Azul", 2026, None),
    ("MB8NG4FA0PN000213", "gixxer", "Negro", 2026, None),
    ("MB8NG4FA0PN000214", "gixxer", "Gris", 2026, None),
    ("ME1RG5XFZSB000215", "fzs", "Azul", 2026, None),
    ("ME1RG5XFZSB000216", "fzs", "Negro", 2026, None),
    ("ME1RG5XFZSB000217", "fzs", "Gris", 2026, None),
    ("MLHJF7NAVXB000218", "navi", "Rojo", 2026, None),
    ("MLHJF7NAVXB000219", "navi", "Blanco", 2026, None),
    ("MLHJF7NAVXB000220", "navi", "Negro", 2026, None),
    ("MLHJF7NAVXB000221", "navi", "Celeste", 2026, None),
    ("JKAEXK40KRT000222", "ninja_krt", "Verde KRT", 2026, None),
    ("JKAEXK40KRT000223", "ninja_krt", "Verde KRT", 2026, None),
]

# (código, nombre, precio, stock mínimo, stock inicial). LLA-TRA-17 arranca agotada a propósito.
NEW_PARTS = [
    ("ACE-20W50", "Aceite 20W-50 mineral (1 litro)", 60, 10, 30),
    ("LIQ-FRE-DOT4", "Líquido de frenos DOT 4 (500 ml)", 75, 6, 14),
    ("BAT-12V-7", "Batería 12 V 7 Ah", 320, 3, 4),
    ("CAB-EMB-01", "Cable de embrague", 65, 4, 9),
    ("KIT-EMB-01", "Kit de discos de embrague", 420, 2, 3),
    ("CAM-AIR-18", "Cámara de aire 18 pulgadas", 55, 5, 12),
    ("LLA-TRA-17", "Llanta trasera 17 pulgadas", 520, 2, 0),
]

# ---------------------------------------------------------------- Personas

# Clientes con CI (o NIT las empresas). Correos en dominios example.* (RFC 2606): Mailpit los atrapa.
CUSTOMERS = {
    "juan": ("Juan Carlos Mamani Quispe", "4825173", "71234567", "juan.mamani@example.com", "Moto de trabajo para reparto"),
    "illimani": ("Transportes Illimani S.R.L.", "1020583027", "22457890", "flota@illimani.example.com", "Motos de mensajería"),
    "mafer": ("María Fernanda Gutiérrez Rocha", "6034218", "76598321", "mafer.gutierrez@example.com", "Scooter"),
    "rodrigo": ("Rodrigo Andrés Salinas Peña", "4419836", "70128844", "rodrigo.salinas@example.net", "Adventure para viajar"),
    "gaby": ("Gabriela Torrez Vaca", "7741029", "77013456", "gaby.torrez@example.com", "Naked de media cilindrada"),
    "delivery": ("Delivery Express Bolivia S.R.L.", "3014562018", "33456721", "operaciones@deliveryexpress.example.com", "Flota de reparto"),
    "sergio": ("Sergio Antezana Vidal", "5520917", "70745129", "sergio.antezana@example.com", "Deportiva"),
    "javier": ("Javier Rocabado Siles", "4078263", "71588402", "javier.rocabado@example.net", "Adventure o trail"),
    "valeria": ("Valeria Céspedes Arce", "8823415", "69901233", "valeria.cespedes@example.com", "Moto económica de 150 cc"),
    "fernando": ("Fernando Ticona Apaza", "3956120", "72266410", None, "Cambiar su Boxer por una moto más cómoda"),
    "patricia": ("Patricia Villarroel Montaño", "6612094", "76019875", "patty.villarroel@example.com", "MT-03"),
    "daniela": ("Daniela Ortiz Saavedra", "9012547", "75544120", "dani.ortiz@example.org", "CB500X"),
    "andrea": ("Andrea Calderón Barrientos", "8156302", "77790341", "andrea.calderon@example.org", "Scooter automático"),
    "oscar": ("Óscar Eduardo Flores Limachi", "5673390", "73390217", "oscar.flores@example.com", "390 Adventure"),
    "carmen": ("Carmen Rosa Huanca Mita", "7305518", "67812054", None, "Pulsar NS200"),
    "luis": ("Luis Alberto Choque Condori", "5187642", "68745210", "luis.choque@example.com", "Renovar su CGL 125"),
    "hugo": ("Hugo Paniagua Terrazas", "4932781", "70033519", "hugo.paniagua@example.net", "KTM 390 Adventure"),
}

# Prospectos: todavía sin CI. Kevin se convierte en cliente durante la carga.
PROSPECTS = {
    "kevin": ("Kevin Mendoza Rivero", "76301298", "kevin.mendoza@example.com", "Primera moto deportiva"),
    "ricardo": ("Ricardo Quiroga Vela", "72811506", None, "Moto de 150 cc"),
    "bruno": ("Bruno Arancibia Soria", "69033812", "bruno.arancibia@example.com", "Yamaha FZ-S"),
    "silvia": ("Silvia Mercado Ayala", "68320041", "silvia.mercado@example.net", "Scooter"),
    "lucia": ("Lucía Paz Zambrana", "71947730", None, "Scooter para la ciudad"),
    "natalia": ("Natalia Ríos Cuéllar", "75120983", "natalia.rios@example.com", "Deportiva de baja cilindrada"),
}

# Motos compradas en otro lado que ya pasan por el taller (VIN o número de serie).
EXTERNAL_MOTORCYCLES = {
    "illimani_ybr": ("illimani", "LBPKE1290L0012876", None, "Yamaha", "YBR 125", 2020, "Negro"),
    "luis_cgl": ("luis", "LWBPCJ1F9K1003521", None, "Honda", "CGL 125", 2019, "Rojo"),
    "fernando_boxer": ("fernando", None, "DUZPEK48231", "Bajaj", "Boxer 150", 2021, "Azul"),
    "hugo_gn": ("hugo", "LC6PCJG97J0817364", None, "Suzuki", "GN 125", 2018, "Negro"),
    "juan_cg": ("juan", "9C2KC1670HR512843", None, "Honda", "CG 150 Titan", 2017, "Rojo"),
    "delivery_pulsar": ("delivery", "MD2A13EZ7KCH40275", None, "Bajaj", "Pulsar 180", 2019, "Negro"),
    "delivery_xr": ("delivery", "MLHKD1510N5104433", None, "Honda", "XR150L", 2022, "Rojo"),
    "patricia_ax": ("patricia", None, "AX100-7731052", "Suzuki", "AX 100", 2015, "Azul"),
    "javier_xtz": ("javier", "9C6KE1520G0034417", None, "Yamaha", "XTZ 125", 2016, "Negro"),
}

# ---------------------------------------------------------------- Embudo comercial

HELMET = ("Casco integral certificado", 1, 900)
OPEN_HELMET = ("Casco certificado DOT", 1, 450)
PLATE = ("Trámite de placa y SOAT", 1, 750)

# target: hasta dónde llega cada oportunidad.
#   delivered · ready_for_delivery · reservation_active · sale_cancelled · reservation_cancelled
#   negotiation · sent · created · rejected · lost · test_drive · qualified · contacted · new
OPPORTUNITIES = [
    dict(customer="juan", seller="ana", source="walk_in", interest="XR150L para reparto", budget=20000, pay="cash",
         activities=[("visit", "Vino al salón: necesita una moto resistente para reparto en El Alto"),
                     ("test_drive", "Probó la XR150L en la pista; le gustó la suspensión")],
         unit="MLHKD15XRLB000110", items=[OPEN_HELMET, ("Parrilla y caja de reparto", 1, 380)],
         discount=("amount", 300), target="delivered", payment=("cash", None),
         delivery="Entregada con casco, caja de reparto y manual del propietario"),
    dict(customer="illimani", seller="diego", source="phone", interest="XR150L para mensajería", budget=19000, pay="cash",
         activities=[("call", "Llamó el encargado de flota; pide factura a nombre de la empresa"),
                     ("email", "Se envió la ficha técnica de la XR150L")],
         unit="MLHKD15XRLB000111", items=[PLATE], discount=None, target="delivered",
         payment=("transfer", "TRF-BNB-0087321"), delivery="Entregada al encargado de flota con la factura de la empresa"),
    dict(customer="mafer", seller="ana", source="website", interest="Honda Navi", budget=13000, pay="financing",
         activities=[("whatsapp", "Consultó por la Navi desde la página web"),
                     ("visit", "Vino con su papá a ver los colores")],
         unit="MLHJF7NAVXB000218", items=[("Casco abierto", 1, 280)], discount=("percentage", 3), target="delivered",
         payment=("card", "5821"), delivery="Entregada con casco; se explicó el primer mantenimiento a los 500 km"),
    dict(customer="rodrigo", seller="diego", source="referral", interest="390 Adventure para viajar a los Yungas",
         budget=62000, pay="cash",
         activities=[("call", "Referido por un cliente; quiere viajar por carretera y ripio"),
                     ("test_drive", "Prueba de manejo de la 390 Adventure en ruta")],
         unit="VBKJGA39ADV000106", items=[("Maletas laterales de aluminio", 1, 2400), ("Protector de motor", 1, 650)],
         discount=("percentage", 5), target="delivered", payment=("card", "1187"),
         delivery="Entregada con maletas y protector instalados"),
    dict(customer="gaby", seller="ana", source="social_media", interest="Yamaha MT-03", budget=47000, pay="cash",
         activities=[("whatsapp", "Escribió por Instagram preguntando por la MT-03"),
                     ("test_drive", "Probó la MT-03 azul")],
         unit="MH3RH13MT03000108", items=[HELMET], discount=("amount", 1000), target="delivered",
         payment=("transfer", "TRF-BMSC-5540921"), delivery="Entregada con casco integral"),
    dict(customer="delivery", seller="diego", source="phone", interest="Pulsar NS200 para la flota", budget=24000,
         pay="cash",
         activities=[("call", "Piden una unidad para sumar a su flota de reparto"),
                     ("visit", "Visita del jefe de operaciones para revisar la unidad")],
         unit="MD2A36FZ2PC000208", items=[PLATE, ("Caja de reparto térmica", 1, 520)], discount=None,
         target="delivered", payment=("transfer", "TRF-BCP-1102938"), delivery="Entregada con caja térmica y placa en trámite"),
    dict(customer="sergio", seller="ana", source="event", interest="Kawasaki Ninja 400", budget=55000, pay="cash",
         activities=[("visit", "Conoció la Ninja 400 en la Feria de la Moto"),
                     ("test_drive", "Prueba de manejo en circuito cerrado")],
         unit="JKAEXK40ABN000101", items=[HELMET, ("Slider de motor", 1, 480)], discount=("percentage", 4),
         target="delivered", payment=("card", "3409"), delivery="Entregada con casco y sliders"),
    dict(customer="kevin", seller="diego", source="website", interest="Ninja 400 KRT", budget=58000, pay="cash",
         activities=[("email", "Pidió la ficha técnica de la Ninja 400 KRT"),
                     ("test_drive", "Probó la Ninja 400 KRT acompañado del asesor")],
         convert="9478210", unit="JKAEXK40KRT000222", items=[HELMET], discount=None,
         target="ready_for_delivery", payment=("card", "7720")),
    dict(customer="javier", seller="ana", source="walk_in", interest="Honda CB500X", budget=62000, pay="cash",
         activities=[("visit", "Vino a comparar la CB500X con la 390 Adventure"),
                     ("test_drive", "Prueba de manejo de la CB500X")],
         unit="MLHPC64XAEN000104", items=[PLATE], discount=None, target="ready_for_delivery", payment=("cash", None)),
    dict(customer="valeria", seller="diego", source="whatsapp", interest="Suzuki Gixxer 150", budget=19000, pay="cash",
         activities=[("whatsapp", "Consultó precio y colores de la Gixxer 150"),
                     ("visit", "Vino a ver la unidad azul")],
         unit="MB8NG4FA0PN000212", items=[], discount=("amount", 500), target="reservation_active"),
    dict(customer="fernando", seller="ana", source="walk_in", interest="Yamaha FZ-S", budget=21000, pay="cash",
         activities=[("visit", "Quiere cambiar su Boxer por una moto más cómoda"),
                     ("test_drive", "Probó la FZ-S")],
         unit="ME1RG5XFZSB000215", items=[OPEN_HELMET], discount=None, target="sale_cancelled",
         payment=("transfer", "TRF-BUN-7781204"),
         cancel="El cliente pidió anular la compra antes de la entrega; se le devuelve la transferencia",
         lost="Anuló la compra por motivos familiares"),
    dict(customer="patricia", seller="diego", source="social_media", interest="MT-03 negra", budget=45000, pay="cash",
         activities=[("whatsapp", "Preguntó por la MT-03 negra")],
         unit="MH3RH13MT03000109", items=[], discount=("percentage", 3), target="reservation_cancelled",
         cancel="La clienta pidió más tiempo para reunir el dinero; se libera la unidad"),
    dict(customer="daniela", seller="ana", source="website", interest="CB500X para viajes", budget=60000, pay="financing",
         activities=[("email", "Pidió cotización desde la página web"),
                     ("call", "Se le explicó la garantía y el plan de mantenimientos")],
         unit="MLHPC64XAEN000105", items=[("Parabrisas alto", 1, 850)], discount=None, target="sent"),
    dict(customer="andrea", seller="diego", source="walk_in", interest="Scooter automático", budget=12500, pay="cash",
         activities=[("visit", "Busca un scooter para moverse por el centro")],
         unit="MLHJF7NAVXB000219", items=[], discount=None, target="created"),
    dict(customer="oscar", seller="ana", source="referral", interest="390 Adventure blanca", budget=58000,
         pay="financing",
         activities=[("call", "Referido por Rodrigo Salinas"), ("test_drive", "Probó la 390 Adventure")],
         unit="VBKJGA39ADV000107", items=[("Protector de motor", 1, 650)], discount=("percentage", 5),
         target="negotiation"),
    dict(customer="carmen", seller="diego", source="social_media", interest="Pulsar NS200 roja", budget=20000, pay="cash",
         activities=[("whatsapp", "Preguntó por la Pulsar NS200 roja")],
         unit="MD2A36FZ2PC000209", items=[], discount=None, target="rejected",
         lost="El precio final superó su presupuesto"),
    dict(customer="ricardo", seller="ana", source="phone", interest="Moto de 150 cc", budget=None, pay="undecided",
         activities=[("call", "Pidió precios de motos de 150 cc"), ("call", "No contestó la segunda llamada")],
         target="lost", lost="No volvió a responder las llamadas"),
    dict(customer="bruno", seller="diego", source="whatsapp", interest="Yamaha FZ-S", budget=20000, pay="cash",
         activities=[("whatsapp", "Consultó el precio de la FZ-S")],
         target="lost", lost="Compró en otra concesionaria"),
    dict(customer="hugo", seller="ana", source="event", interest="KTM 390 Adventure", budget=60000, pay="financing",
         activities=[("visit", "Se acercó al stand en la Feria de la Moto"),
                     ("test_drive", "Prueba de manejo en la feria")],
         target="test_drive"),
    dict(customer="luis", seller="diego", source="walk_in", interest="XR150L o Gixxer 150", budget=19000, pay="cash",
         activities=[("visit", "Trajo su CGL al taller y preguntó por motos nuevas")], target="qualified"),
    dict(customer="natalia", seller="ana", source="whatsapp", interest="Deportiva de baja cilindrada", budget=30000,
         pay="financing", activities=[("whatsapp", "Pidió fotos de la Ninja 400 y de la MT-03")], target="contacted"),
    dict(customer="silvia", seller="ana", source="website", interest="Scooter", budget=12000, pay="undecided",
         activities=[], target="new"),
    dict(customer="lucia", seller="diego", source="social_media", interest="Scooter para la ciudad", budget=None,
         pay="undecided", activities=[], target="new"),
]

# ---------------------------------------------------------------- Taller

# moto: clave de EXTERNAL_MOTORCYCLES o VIN de una unidad vendida y entregada en la carga.
# target: received · diagnosis · in_progress · waiting_for_parts · quality_control · ready · delivered · cancelled
SERVICE_ORDERS = [
    dict(moto="illimani_ybr", reason="Ruido en la transmisión y cadena floja", km=28450, tech="luis",
         diagnosis="Kit de arrastre desgastado; el piñón tiene los dientes en punta",
         work=[("Cambio de kit de arrastre", 120)], parts=[("KIT-ARR-01", 1)],
         reject="Falta ajustar la tensión de la cadena según el manual", target="delivered"),
    dict(moto="juan_cg", reason="Mantenimiento de los 45.000 km", km=46900, tech="jorge",
         diagnosis="Aceite vencido, filtro sucio y bujía con desgaste",
         work=[("Cambio de aceite y filtro", 80), ("Cambio de bujía y limpieza de carburador", 60)],
         parts=[("ACE-20W50", 1), ("FIL-ACE-01", 1), ("BUJ-NGK-01", 1)], target="delivered"),
    dict(moto="delivery_xr", reason="Mantenimiento preventivo de flota", km=21700, tech="luis",
         diagnosis="Mantenimiento de rutina: aceite, filtros y lubricación de cadena",
         work=[("Mantenimiento preventivo completo", 150)],
         parts=[("ACE-10W40", 1), ("FIL-ACE-01", 1), ("FIL-AIR-01", 1)], target="delivered"),
    dict(moto="luis_cgl", reason="Frena poco y chilla la rueda delantera", km=18320, tech="jorge",
         diagnosis="Pastillas delanteras al límite y líquido de frenos contaminado",
         work=[("Cambio de pastillas delanteras", 60), ("Purga y cambio de líquido de frenos", 50)],
         parts=[("PAS-FRE-DEL", 1), ("LIQ-FRE-DOT4", 1)], target="ready"),
    dict(moto="delivery_pulsar", reason="El embrague patina en las subidas", km=52300, tech="jorge",
         diagnosis="Discos de embrague cristalizados y cable estirado",
         work=[("Cambio de kit de embrague", 180), ("Cambio de cable de embrague", 40)],
         parts=[("KIT-EMB-01", 1), ("CAB-EMB-01", 1)], target="quality_control"),
    dict(moto="hugo_gn", reason="No arranca en frío", km=34800, tech="luis",
         diagnosis="Batería sin carga y bujía desgastada", work=[("Cambio de batería y bujía", 50)],
         parts=[("BAT-12V-7", 1), ("BUJ-NGK-01", 1)], target="in_progress"),
    dict(moto="MH3RH13MT03000108", reason="Instalación de alarma y cargador USB", km=14, tech="jorge",
         diagnosis="Instalación de accesorios eléctricos a pedido de la clienta",
         work=[("Instalación de alarma y cargador USB", 250)], parts=[],
         observation="La clienta pidió que el cargador quede del lado izquierdo del manubrio", target="in_progress"),
    dict(moto="fernando_boxer", reason="Llanta trasera lisa y pinchazos frecuentes", km=41200, tech="luis",
         diagnosis="Llanta trasera desgastada fuera de norma; la cámara tiene varios parches",
         work=[("Cambio de llanta trasera", 40)], parts=[("LLA-TRA-17", 1)], target="waiting_for_parts"),
    dict(moto="javier_xtz", reason="Pierde aceite por la tapa lateral", km=39150, tech="jorge", target="diagnosis"),
    dict(moto="patricia_ax", reason="Mantenimiento general y revisión de frenos", km=61400, target="received"),
    dict(moto="JKAEXK40ABN000101", reason="Ajuste de palancas y revisión de sliders", km=9, target="received"),
    dict(moto="MLHKD15XRLB000110", reason="La luz de neutro no enciende", km=4, tech="jorge",
         cancel="Era el interruptor de parada activado; se resolvió en recepción sin abrir trabajo", target="cancelled"),
]


# ================================================================ Carga


def main():
    admin, _ = login("admin@motoflow.local")

    if get("/api/v1/customers?search=4825173", admin)["totalItems"] > 0:
        print("Los datos de prueba ya están cargados; no se hace nada.")
        print("Para empezar de cero: docker compose down -v && docker compose up -d")
        return

    step("Equipo de ventas")
    users = get("/api/v1/users?search=asesor2", admin)["items"]
    if not users:
        post("/api/v1/users", admin, {"fullName": "Diego Salazar Rivas", "email": "asesor2@motoflow.local",
                                       "password": PASSWORD, "roles": ["Sales"]})
    ana, ana_id = login("asesor@motoflow.local")
    diego, diego_id = login("asesor2@motoflow.local")
    wait_until("Sales conoce al segundo vendedor", lambda: get("/api/v1/sellers", admin),
               lambda sellers: any(s["id"] == diego_id for s in sellers))
    done("Diego Salazar Rivas (asesor2@motoflow.local) se suma a Ana Rojas como vendedor")
    reception, _ = login("recepcion@motoflow.local")
    manager, _ = login("jefe@motoflow.local")
    jorge, jorge_id = login("tecnico@motoflow.local")
    luis, luis_id = login("tecnico2@motoflow.local")
    sellers = {"ana": ana, "diego": diego}
    technicians = {"jorge": (jorge, jorge_id), "luis": (luis, luis_id)}

    step("Catálogo")
    versions = load_catalog(admin)
    units = load_units(admin, versions)
    done(f"{len(NEW_VERSIONS)} versiones nuevas con ficha técnica y {len(NEW_UNITS)} unidades más en stock")

    step("Repuestos")
    parts = load_parts(admin)
    done(f"{len(NEW_PARTS)} repuestos nuevos; LLA-TRA-17 queda agotada y FIL-AIR-01 bajo el mínimo")

    step("Clientes y prospectos")
    people = {}
    for key, (name, document, phone, email, interest) in CUSTOMERS.items():
        people[key] = post("/api/v1/customers", ana if len(people) % 2 == 0 else diego, {
            "fullName": name, "documentId": document, "phone": phone, "email": email, "interest": interest})
    for key, (name, phone, email, interest) in PROSPECTS.items():
        people[key] = post("/api/v1/customers/prospects", ana, {
            "fullName": name, "phone": phone, "email": email, "interest": interest})
    done(f"{len(CUSTOMERS)} clientes (2 empresas con NIT) y {len(PROSPECTS)} prospectos")

    step("Motos externas que atiende el taller")
    for key, (owner, vin, serial, brand, model, year, color) in EXTERNAL_MOTORCYCLES.items():
        unit = post("/api/v1/motorcycles/external", reception, {
            "vin": vin, "serialNumber": serial, "brand": brand, "model": model, "year": year, "color": color,
            "ownerId": people[owner]["id"], "ownerName": people[owner]["fullName"]})
        units[key] = unit
    done(f"{len(EXTERNAL_MOTORCYCLES)} motos de clientes compradas en otro lado")

    step("Embudo comercial")
    for opportunity in OPPORTUNITIES:
        run_opportunity(opportunity, sellers[opportunity["seller"]], people, units)

    step("Taller")
    for order in SERVICE_ORDERS:
        run_service_order(order, units, parts, technicians, reception, manager)

    summary(admin, ana, manager)


def load_catalog(admin):
    versions = {}
    brands = {b["name"]: b["id"] for b in get("/api/v1/brands", admin)}
    models = {m["name"]: m for m in get("/api/v1/models", admin)}

    for key, (model_name, version_name) in SEEDED_VERSIONS.items():
        versions[key] = next(v["id"] for v in models[model_name]["versions"] if v["name"] == version_name)

    for key, brand, model_name, category, version_name, cc, price, sheet in NEW_VERSIONS:
        if brand not in brands:
            brands[brand] = post("/api/v1/brands", admin, {"name": brand})["id"]
        if model_name not in models:
            models[model_name] = post("/api/v1/models", admin,
                                      {"brandId": brands[brand], "name": model_name, "category": category})
        model = models[model_name]
        version = next((v for v in model["versions"] if v["name"] == version_name), None)
        if version is None:
            model = post(f'/api/v1/models/{model["id"]}/versions', admin,
                         {"name": version_name, "engineCc": cc, "basePrice": price})
            models[model_name] = model
            version = next(v for v in model["versions"] if v["name"] == version_name)
        call("PUT", f'/api/v1/models/{model["id"]}/versions/{version["id"]}/specs', admin, sheet, expect=(200,))
        versions[key] = version["id"]
    return versions


def load_units(admin, versions):
    units = {}
    for vin, version, color, year, price in NEW_UNITS:
        status, existing = call("GET", f"/api/v1/motorcycles/by-identifier/{vin}", admin)
        units[vin] = existing if status == 200 else post("/api/v1/motorcycles", admin, {
            "versionId": versions[version], "vin": vin, "color": color, "year": year, "price": price})
    return units


def load_parts(admin):
    existing = {p["code"] for p in get("/api/v1/parts?size=100", admin)["items"]}
    for code, name, price, minimum, initial in NEW_PARTS:
        if code not in existing:
            post("/api/v1/parts", admin,
                 {"code": code, "name": name, "unitPrice": price, "minimumStock": minimum, "initialStock": initial})
    return {p["code"]: p for p in get("/api/v1/parts?size=100", admin)["items"]}


def unit_by_vin(vin, units, token):
    if vin not in units:
        units[vin] = get(f"/api/v1/motorcycles/by-identifier/{vin}", token)
    return units[vin]


def run_opportunity(data, seller, people, units):
    customer = people[data["customer"]]
    opportunity = post("/api/v1/opportunities", seller, {
        "customerId": customer["id"], "source": data["source"], "interest": data["interest"],
        "budget": data["budget"], "paymentPreference": data["pay"]})
    oid = opportunity["id"]
    for kind, notes in data["activities"]:
        post(f"/api/v1/opportunities/{oid}/activities", seller, {"type": kind, "notes": notes})
    target = data["target"]
    label = f'{opportunity["number"]} {customer["fullName"]}'

    if target in ("new", "contacted", "test_drive"):
        done(f"{label}: {target}")
        return
    if target == "qualified":
        post(f"/api/v1/opportunities/{oid}/stage", seller, {"stage": "qualified"})
        done(f"{label}: qualified")
        return
    if target == "lost":
        post(f"/api/v1/opportunities/{oid}/lose", seller, {"reason": data["lost"]})
        done(f"{label}: lost ({data['lost']})")
        return

    if "convert" in data:
        post(f'/api/v1/customers/{customer["id"]}/convert', seller, {"documentId": data["convert"]})

    unit = unit_by_vin(data["unit"], units, seller)
    discount = {"type": data["discount"][0], "value": data["discount"][1]} if data["discount"] else None
    quotation = post("/api/v1/quotations", seller, {
        "customerId": customer["id"], "unitId": unit["id"], "opportunityId": oid,
        "items": [{"description": d, "quantity": q, "unitPrice": p} for d, q, p in data["items"]],
        "discount": discount})
    qid = quotation["id"]
    label += f' · {quotation["number"]} Bs {quotation["total"]:,.2f}'
    if target == "created":
        done(f"{label}: cotización en borrador")
        return

    post(f"/api/v1/quotations/{qid}/send", seller)
    if target == "sent":
        done(f"{label}: cotización enviada")
        return
    if target == "rejected":
        post(f"/api/v1/quotations/{qid}/reject", seller)
        post(f"/api/v1/opportunities/{oid}/lose", seller, {"reason": data["lost"]})
        done(f"{label}: cotización rechazada y oportunidad perdida")
        return

    post(f"/api/v1/opportunities/{oid}/stage", seller, {"stage": "negotiation"})
    if target == "negotiation":
        done(f"{label}: negociación")
        return

    reservation_id = post(f"/api/v1/quotations/{qid}/accept", seller)["reservationId"]
    wait_until("la reserva queda activa", lambda: get(f"/api/v1/reservations/{reservation_id}", seller),
               lambda r: r["status"] == "active")
    if target == "reservation_active":
        done(f"{label}: reserva activa")
        return
    if target == "reservation_cancelled":
        post(f"/api/v1/reservations/{reservation_id}/cancel", seller, {"reason": data["cancel"]})
        wait_until("Motorcycle libera la unidad", lambda: get(f'/api/v1/motorcycles/{unit["id"]}', seller),
                   lambda u: u["status"] == "available")
        done(f"{label}: reserva cancelada, unidad liberada")
        return

    method, reference = data["payment"]
    sale = post("/api/v1/sales", seller,
                {"reservationId": reservation_id, "paymentMethod": method, "paymentReference": reference})
    sid = sale["id"]
    wait_until("la venta queda lista para entrega", lambda: get(f"/api/v1/sales/{sid}", seller),
               lambda s: s["status"] == "ready_for_delivery")
    label += f' · {sale["number"]}'
    if target == "ready_for_delivery":
        done(f"{label}: venta lista para entrega")
        return
    if target == "sale_cancelled":
        post(f"/api/v1/sales/{sid}/cancel", seller, {"reason": data["cancel"]})
        wait_until("Motorcycle libera la unidad", lambda: get(f'/api/v1/motorcycles/{unit["id"]}', seller),
                   lambda u: u["status"] == "available")
        wait_until("la oportunidad vuelve a negociación", lambda: get(f"/api/v1/opportunities/{oid}", seller),
                   lambda o: o["stage"] == "negotiation")
        post(f"/api/v1/opportunities/{oid}/lose", seller, {"reason": data["lost"]})
        done(f"{label}: venta cancelada y oportunidad perdida")
        return

    post(f"/api/v1/sales/{sid}/deliver", seller, {"notes": data["delivery"]})
    wait_until("Motorcycle asigna el propietario", lambda: get(f"/api/v1/sales/{sid}", seller),
               lambda s: s["ownerAssignedAt"] is not None)
    done(f"{label}: entregada")


def run_service_order(data, units, parts, technicians, reception, manager):
    unit = units[data["moto"]] if data["moto"] in units else unit_by_vin(data["moto"], units, reception)
    identifier = unit["identifier"]
    wait_until("el taller conoce la moto",
               lambda: get(f"/api/v1/service-orders/eligible-motorcycles?search={identifier}", reception),
               lambda items: len(items) >= 1)
    order = post("/api/v1/service-orders", reception,
                 {"motorcycleId": unit["id"], "reason": data["reason"], "mileageKm": data["km"]})
    oid = order["id"]
    target = data["target"]
    label = f'{order["number"]} {order["motorcycleDescription"]}'

    if target == "received":
        done(f"{label}: recibida")
        return

    tech_token, tech_id = technicians[data["tech"]]
    post(f"/api/v1/service-orders/{oid}/assign-technician", manager, {"technicianId": tech_id})
    if target == "cancelled":
        post(f"/api/v1/service-orders/{oid}/cancel", manager, {"reason": data["cancel"]})
        done(f"{label}: cancelada")
        return
    if target == "diagnosis":
        done(f"{label}: en diagnóstico")
        return

    post(f"/api/v1/service-orders/{oid}/diagnosis", tech_token, {"description": data["diagnosis"]})
    post(f"/api/v1/service-orders/{oid}/start", tech_token)
    for description, cost in data["work"]:
        post(f"/api/v1/service-orders/{oid}/work-items", tech_token, {"description": description, "laborCost": cost})
    if "observation" in data:
        post(f"/api/v1/service-orders/{oid}/observations", tech_token, {"text": data["observation"]})
    for code, quantity in data["parts"]:
        post(f"/api/v1/service-orders/{oid}/parts", tech_token, {"partId": parts[code]["id"], "quantity": quantity})

    if target == "waiting_for_parts":
        wait_until("la orden espera el repuesto agotado", lambda: get(f"/api/v1/service-orders/{oid}", tech_token),
                   lambda o: o["status"] == "waiting_for_parts")
        done(f"{label}: esperando repuesto")
        return

    order = wait_until("Inventory reserva los repuestos", lambda: get(f"/api/v1/service-orders/{oid}", tech_token),
                       lambda o: len(o["parts"]) == len(data["parts"])
                       and all(p["status"] == "reserved" for p in o["parts"]))
    if target == "in_progress":
        done(f"{label}: en proceso")
        return

    for part in order["parts"]:
        post(f'/api/v1/service-orders/{oid}/parts/{part["id"]}/usage', tech_token,
             {"quantityUsed": part["quantityRequested"]})
    post(f"/api/v1/service-orders/{oid}/send-to-quality-control", tech_token)
    if "reject" in data:
        post(f"/api/v1/service-orders/{oid}/reject-quality-control", manager, {"notes": data["reject"]})
        post(f"/api/v1/service-orders/{oid}/observations", tech_token,
             {"text": "Cadena tensada a 25-35 mm de juego según el manual"})
        post(f"/api/v1/service-orders/{oid}/send-to-quality-control", tech_token)
    if target == "quality_control":
        done(f"{label}: en control de calidad")
        return

    order = post(f"/api/v1/service-orders/{oid}/approve-quality-control", manager, {"notes": "Trabajo verificado"})
    if target == "ready":
        done(f'{label}: lista para entregar · Bs {order["total"]:,.2f}')
        return

    post(f"/api/v1/service-orders/{oid}/deliver", reception)
    done(f'{label}: entregada · Bs {order["total"]:,.2f}')


def summary(admin, ana, manager):
    step("Resumen")
    count = lambda path: get(path, admin)["totalItems"]
    done(f'Clientes: {count("/api/v1/customers?type=customer")} · prospectos: {count("/api/v1/customers?type=prospect")}')
    pipeline = get("/api/v1/opportunities/pipeline", admin)
    done("Embudo: " + ", ".join(f'{s["stage"]} {s["count"]}' for s in pipeline))
    done(f'Ventas: {count("/api/v1/sales")} · reservas: {count("/api/v1/reservations")}'
         f' · cotizaciones: {count("/api/v1/quotations")}')
    units = get("/api/v1/motorcycles?size=100", admin)["items"]
    by_status = {}
    for unit in units:
        by_status[unit["status"]] = by_status.get(unit["status"], 0) + 1
    done("Motos: " + ", ".join(f"{k} {v}" for k, v in sorted(by_status.items())))
    orders = get("/api/v1/service-orders?size=100", manager)["items"]
    by_status = {}
    for order in orders:
        by_status[order["status"]] = by_status.get(order["status"], 0) + 1
    done("Órdenes de taller: " + ", ".join(f"{k} {v}" for k, v in sorted(by_status.items())))
    low = get("/api/v1/parts?lowStock=true", admin)["items"]
    done("Repuestos bajo el mínimo: " + ", ".join(p["code"] for p in low))
    print("\nListo. Contraseña de todos los usuarios: " + PASSWORD)


if __name__ == "__main__":
    main()
