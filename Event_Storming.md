# MotoFlow · Event Storming

Proyecto 05 · Venta y servicio técnico de motocicletas · Ingeniería Web 3

Este documento modela el dominio de MotoFlow en los tres niveles del Event Storming:

1. **Big Picture:** la línea de tiempo de todo lo que pasa en el negocio.
2. **Process Level:** quién hace qué, sobre qué agregado, qué evento produce y qué reacción provoca.
3. **Software Design Level:** agregados, estados, reglas e invariantes que se programan.

Los nombres de eventos, comandos y agregados están en inglés porque son los mismos que se usan en el
código. Las explicaciones están en español. Los diagramas usan Mermaid y se ven en GitHub, en
[mermaid.live](https://mermaid.live) o en VS Code con la extensión _Markdown Preview Mermaid Support_.

---

## 1. Convención de colores

| Color             | Elemento                  | Se redacta como               | Ejemplo                        |
| ----------------- | ------------------------- | ----------------------------- | ------------------------------ |
| Naranja           | Evento de dominio         | Verbo en pasado               | `MotorcycleReserved`           |
| Naranja con borde | Evento pivote             | Marca un cambio de fase       | `SaleConfirmed`                |
| Azul              | Comando                   | Verbo en imperativo           | `ReserveUnit`                  |
| Amarillo claro    | Actor                     | Rol de una persona o sistema  | Asesor comercial               |
| Amarillo fuerte   | Agregado                  | Sustantivo                    | `ServiceOrder`                 |
| Lila              | Política (regla reactiva) | "Cuando X entonces Y"         | Cuando vence la reserva…       |
| Verde             | Read model (consulta)     | Lo que alguien necesita ver   | Historial de mantenimiento     |
| Rosa              | Sistema externo           | Nombre del sistema            | Simulador de pagos             |

Cómo se lee un diagrama: un **actor** ejecuta un **comando** sobre un **agregado**, el agregado
produce un **evento**, una **política** reacciona al evento y dispara otro comando. Los **read
models** le muestran al actor la información que necesita para decidir.

```mermaid
flowchart LR
  actor["Actor"]:::actor --> cmd["Comando<br/>ReserveUnit"]:::command
  cmd --> agg["Agregado<br/>MotorcycleUnit"]:::aggregate
  agg --> evt["Evento<br/>MotorcycleReserved"]:::event
  evt --> pol["Política<br/>Cuando X entonces Y"]:::policy
  pol --> cmd2["Otro comando"]:::command
  rm["Read model<br/>Disponibilidad de unidades"]:::readmodel -.-> actor
  ext["Sistema externo<br/>Simulador de pagos"]:::external -.-> cmd

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
  classDef external fill:#FBCFE8,stroke:#DB2777,color:#111827
```

---

## 2. Actores y sistemas externos

| Actor                   | Rol en el sistema | Qué hace                                                                 |
| ----------------------- | ----------------- | ------------------------------------------------------------------------ |
| Administrador           | `Admin`           | Gestiona usuarios y roles, el catálogo de motos y los repuestos          |
| Asesor comercial        | `Sales`           | Prospectos, clientes, cotizaciones, reservas, ventas y entregas          |
| Recepcionista de taller | `Receptionist`    | Registra clientes y motos externas, crea y entrega órdenes de servicio   |
| Técnico                 | `Technician`      | Diagnostica, trabaja la orden, pide repuestos y registra lo que usó      |
| Jefe de taller          | `WorkshopManager` | Asigna técnicos, aprueba o rechaza el control de calidad, cancela órdenes |
| Cliente                 | (sin acceso)      | No usa el sistema en el alcance base; recibe los avisos por correo       |
| Temporizador            | Sistema           | Vence reservas (48 h) y cotizaciones (7 días)                            |

| Sistema externo     | Para qué                                                                |
| ------------------- | ----------------------------------------------------------------------- |
| Simulador de pagos  | Simula el pago de la venta. No hay pasarela real (lo permite el PDF)    |
| Servidor de correo  | Mailpit: recibe los correos simulados para poder verlos en la demo      |

---

## 3. Big Picture

La línea de tiempo completa, de izquierda a derecha. Los eventos con borde grueso son **eventos
pivote**: marcan el paso de una fase a otra. El hilo que une todo es la moto, identificada por su
**VIN** (o número de serie si es una moto externa).

### 3.0 Fase comercial · Proceso previo a la venta

```mermaid
flowchart LR
  o1["OpportunityOpened"]:::event --> o2["OpportunityActivityLogged"]:::event
  o2 --> o3["OpportunityStageChanged"]:::event
  o3 --> q["QuotationCreated"]:::event
  q --> o4["OpportunityStageChanged<br/>(COTIZADA)"]:::event
  o4 --> s["SaleConfirmed"]:::event --> w["OpportunityWon"]:::pivot
  o3 --> l["OpportunityLost"]:::event
  o1 --> r["OpportunitySellerReassigned"]:::event

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
```

Antes de cotizar, el asesor abre una **oportunidad**: registra cómo llegó el cliente, qué moto le
interesa, su presupuesto y si piensa pagar al contado o financiar. Cada llamada, mensaje, visita o
prueba de manejo queda en la bitácora de la oportunidad. El **vendedor** que abre la oportunidad la
acompaña hasta la entrega: pasa a la cotización, a la reserva y a la venta.

### 3.1 Fase comercial · Captación y cotización

```mermaid
flowchart LR
  e1["ProspectRegistered"]:::event --> e2["CustomerRegistered"]:::event
  e1 --> e3["QuotationCreated"]:::event
  e2 --> e3
  e3 --> e4["QuotationSent"]:::event
  e3 --> e5["QuotationAccepted"]:::pivot
  e4 --> e5
  e4 --> e6["QuotationRejected"]:::event
  e4 --> e7["QuotationExpired"]:::event

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
```

Un prospecto puede recibir cotizaciones, pero debe convertirse en cliente (`CustomerRegistered`)
antes de que se confirme la venta.

### 3.2 Fase comercial · Reserva, venta y entrega

```mermaid
flowchart LR
  a["QuotationAccepted"]:::event --> b["ReservationRequested"]:::event
  b --> c["MotorcycleReserved"]:::event --> d["ReservationActivated"]:::event
  b --> c2["MotorcycleReservationRejected"]:::event --> d2["ReservationRejected"]:::event
  d --> f["PaymentSimulated"]:::event --> g["SaleConfirmed"]:::pivot
  g --> h["MotorcycleSold"]:::event --> h2["SaleReadyForDelivery"]:::event
  h2 --> i["MotorcycleDelivered"]:::pivot --> j["OwnerAssigned"]:::pivot
  d --> x1["ReservationExpired"]:::event --> rel["MotorcycleReleased"]:::event
  d --> x2["ReservationCancelled"]:::event --> rel
  h --> x3["SaleCancelled"]:::event --> rel

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
```

`OwnerAssigned` es el puente entre la venta y la postventa: desde ese momento la moto existe para el
taller.

### 3.3 Fase taller · Ingreso y diagnóstico

```mermaid
flowchart LR
  x["ExternalMotorcycleRegistered"]:::event --> o["OwnerAssigned"]:::event
  o --> s["ServiceOrderCreated"]:::pivot
  s --> t["TechnicianAssigned"]:::event --> dg["DiagnosisRegistered"]:::event
  dg --> st["ServiceOrderStarted"]:::event
  s --> c["ServiceOrderCancelled"]:::event

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
```

Las motos vendidas por la concesionaria llegan con `OwnerAssigned` desde la fase comercial. Las motos
externas se registran primero (`ExternalMotorcycleRegistered`).

### 3.4 Fase taller · Trabajo y repuestos

```mermaid
flowchart LR
  st["ServiceOrderStarted"]:::event --> wi["WorkItemAdded"]:::event
  st --> ob["ObservationAdded"]:::event
  st --> pr["PartRequested"]:::event
  pr --> ps["PartReserved"]:::event --> pu["PartUsageRegistered"]:::event
  pr --> pp["PartReservationPending"]:::event --> oh["ServiceOrderPutOnHold"]:::event
  oh --> sr["StockReplenished"]:::event --> ps2["PartReserved"]:::event
  ps2 --> rs["ServiceOrderResumed"]:::event --> pu

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
```

### 3.5 Fase taller · Control, entrega e historial

```mermaid
flowchart LR
  pu["PartUsageRegistered"]:::event --> qc["ServiceOrderSentToQualityControl"]:::event
  qc --> qr["QualityControlRejected"]:::event
  qr -->|vuelve a EN PROCESO| pu
  qc --> sc["ServiceCompleted"]:::pivot
  sc --> pc["PartConsumed"]:::event
  sc --> rl["PartReservationReleased"]:::event
  sc --> dl["ServiceOrderDelivered"]:::pivot --> mr["MaintenanceRecordAdded"]:::event

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
```

### 3.6 Soporte · Inventario, identidad y notificaciones

```mermaid
flowchart LR
  subgraph inv["Inventario"]
    i1["PartRegistered"]:::event --> i2["StockReplenished"]:::event
    i3["PartReserved"]:::event --> i4["PartConsumed"]:::event
    i3 --> i5["PartReservationReleased"]:::event
    i4 --> i6["LowStockDetected"]:::event
  end
  subgraph idn["Identidad"]
    u1["UserRegistered"]:::event --> u2["UserRoleChanged"]:::event
    u2 --> u3["UserDeactivated"]:::event
    u1 --> t1["TechnicianRegistered"]:::event
  end
  subgraph ntf["Notificaciones"]
    n0["Cualquier evento notificable"]:::event --> n1["NotificationSent"]:::event
    n0 --> n2["NotificationFailed"]:::event
  end

  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
```

---

## 4. Process Level

Cada diagrama muestra un proceso con los servicios separados en recuadros. Una flecha que cruza de
un recuadro a otro es un **mensaje por RabbitMQ** (comando o evento de integración).

### 4.0 Oportunidad y vendedor

```mermaid
flowchart LR
  adv["Asesor comercial"]:::actor
  adm["Administrador"]:::actor
  idp["Identity"]:::external

  subgraph sales["Customer / Sales Service"]
    s0["SyncSeller"]:::command --> sl["Seller (copia)"]:::aggregate
    c1["OpenOpportunity"]:::command --> a1["Opportunity"]:::aggregate --> e1["OpportunityOpened"]:::event
    c2["LogActivity"]:::command --> a2["Opportunity"]:::aggregate --> e2["OpportunityActivityLogged"]:::event
    c3["MoveOpportunity"]:::command --> a3["Opportunity"]:::aggregate --> e3["OpportunityStageChanged"]:::event
    c4["ReassignSeller"]:::command --> a4["Opportunity"]:::aggregate --> e4["OpportunitySellerReassigned"]:::event
    c5["LoseOpportunity"]:::command --> a5["Opportunity"]:::aggregate --> e5["OpportunityLost"]:::event
    p1["Cuando se crea una cotización de la oportunidad<br/>entonces pasa a COTIZADA"]:::policy
    p2["Cuando se confirma la venta<br/>entonces la oportunidad se gana"]:::policy --> e6["OpportunityWon"]:::event
    p3["Cuando se cancela la venta<br/>entonces vuelve a NEGOCIACIÓN"]:::policy
  end

  subgraph notif["Notification Service"]
    n1["Aviso interno al vendedor"]:::command
  end

  idp -- "UserRegistered / UserRoleChanged / UserDeactivated" --> s0
  adv --> c1
  adv --> c2
  adv --> c3
  adv --> c5
  adm --> c1
  adm --> c4
  e1 -- "OpportunityAssigned (si la abre otra persona)" --> n1
  e4 -- "OpportunityAssigned" --> n1

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef external fill:#FBCFE8,stroke:#DB2777,color:#111827
```

Sales guarda una copia mínima de los usuarios con rol `Sales` (`sellers`), alimentada por los eventos
de Identity, para que el administrador pueda asignar trabajo a otro vendedor y para el ranking del
mes. Si un asesor actúa antes de que llegue el evento, Sales lo registra con los datos de su token.

### 4.1 Captación y cotización

```mermaid
flowchart LR
  adv["Asesor comercial"]:::actor
  rm1["Disponibilidad de unidades<br/>(Motorcycle)"]:::readmodel

  subgraph sales["Customer / Sales Service"]
    c1["RegisterProspect"]:::command --> a1["Customer"]:::aggregate --> e1["ProspectRegistered"]:::event
    c2["ConvertProspectToCustomer"]:::command --> a2["Customer"]:::aggregate --> e2["CustomerRegistered"]:::event
    c3["CreateQuotation"]:::command --> a3["Quotation"]:::aggregate --> e3["QuotationCreated"]:::event
    c4["SendQuotation"]:::command --> a4["Quotation"]:::aggregate --> e4["QuotationSent"]:::event
    c5["RejectQuotation"]:::command --> a5["Quotation"]:::aggregate --> e5["QuotationRejected"]:::event
    p1["Cuando pasan 7 días sin respuesta<br/>entonces vencer la cotización"]:::policy --> c6["ExpireQuotation"]:::command --> a6["Quotation"]:::aggregate --> e6["QuotationExpired"]:::event
  end

  tmr["Temporizador"]:::actor --> p1
  adv --> c1
  adv --> c2
  adv --> c3
  adv --> c4
  adv --> c5
  rm1 -.-> c3

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
```

Al crear la cotización, Sales consulta la unidad a Motorcycle y guarda una **copia del precio y de
los datos de la moto** en la cotización. Así, si después cambia el precio del catálogo, la cotización
no cambia.

### 4.2 Reserva y venta (saga orquestada por Sales)

```mermaid
flowchart LR
  adv["Asesor comercial"]:::actor
  tmr["Temporizador"]:::actor
  pay["Simulador de pagos"]:::external

  subgraph sales["Customer / Sales Service"]
    c1["AcceptQuotation"]:::command --> q1["Quotation"]:::aggregate --> e1["QuotationAccepted"]:::event
    e1 --> p1["Cuando se acepta una cotización<br/>entonces reservar la unidad"]:::policy
    p1 --> c2["ReserveMotorcycle"]:::command --> r1["Reservation"]:::aggregate --> e2["ReservationRequested"]:::event
    p2["Cuando la unidad queda reservada<br/>entonces activar la reserva por 48 h"]:::policy --> c3["ActivateReservation"]:::command --> r2["Reservation"]:::aggregate --> e3["ReservationActivated"]:::event
    p3["Cuando la unidad no está disponible<br/>entonces rechazar la reserva"]:::policy --> c4["RejectReservation"]:::command --> r3["Reservation"]:::aggregate --> e4["ReservationRejected"]:::event
    c5["ConfirmSale"]:::command --> s1["Sale"]:::aggregate
    s1 --> e5["PaymentSimulated"]:::event
    s1 --> e6["SaleConfirmed"]:::pivot
    p4["Cuando pasan 48 h sin venta<br/>entonces vencer la reserva"]:::policy --> c6["ExpireReservation"]:::command --> r4["Reservation"]:::aggregate --> e7["ReservationExpired"]:::event
    c7["CancelReservation"]:::command --> r5["Reservation"]:::aggregate --> e8["ReservationCancelled"]:::event
  end

  subgraph moto["Motorcycle Service"]
    m1["ReserveUnit"]:::command --> u1["MotorcycleUnit"]:::aggregate
    u1 --> me1["MotorcycleReserved"]:::event
    u1 --> me2["MotorcycleReservationRejected"]:::event
    m2["MarkUnitAsSold"]:::command --> u2["MotorcycleUnit"]:::aggregate --> me3["MotorcycleSold"]:::event
    m3["ReleaseUnit"]:::command --> u3["MotorcycleUnit"]:::aggregate --> me4["MotorcycleReleased"]:::event
  end

  adv --> c1
  adv --> c5
  adv --> c7
  pay -.-> c5
  tmr --> p4
  e2 --> m1
  me1 --> p2
  me2 --> p3
  e6 --> m2
  e7 --> m3
  e8 --> m3

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef external fill:#FBCFE8,stroke:#DB2777,color:#111827
```

Si el pago simulado se rechaza, la venta no se confirma y la reserva sigue activa hasta que vence.

### 4.3 Entrega y asignación del propietario

```mermaid
flowchart LR
  adv["Asesor comercial"]:::actor

  subgraph moto1["Motorcycle Service"]
    sold["MotorcycleSold"]:::event
  end

  subgraph sales["Customer / Sales Service"]
    p1["Cuando la unidad está VENDIDA<br/>entonces habilitar la entrega"]:::policy --> c1["RegisterUnitSold"]:::command --> s1["Sale"]:::aggregate --> e1["SaleReadyForDelivery"]:::event
    c2["DeliverMotorcycle"]:::command --> s2["Sale"]:::aggregate --> e2["MotorcycleDelivered"]:::pivot
    c3["CancelSale"]:::command --> s3["Sale"]:::aggregate --> e3["SaleCancelled"]:::event
  end

  subgraph moto2["Motorcycle Service"]
    m1["DeliverUnit"]:::command --> u1["MotorcycleUnit"]:::aggregate --> me1["OwnerAssigned"]:::pivot
    m2["ReleaseUnit"]:::command --> u2["MotorcycleUnit"]:::aggregate --> me2["MotorcycleReleased"]:::event
  end

  subgraph wks["Workshop Service"]
    rm1["Motos registradas en el taller<br/>(copia local)"]:::readmodel
  end

  sold --> p1
  adv --> c2
  adv --> c3
  e2 --> p2["Cuando se entrega la moto<br/>entonces asignar el propietario"]:::policy --> m1
  e3 --> m2
  me1 --> rm1

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
```

### 4.4 Moto externa, orden de servicio y asignación de técnico

```mermaid
flowchart LR
  rec["Recepcionista"]:::actor
  boss["Jefe de taller"]:::actor

  subgraph sales["Customer / Sales Service"]
    c1["RegisterCustomer"]:::command --> a1["Customer"]:::aggregate --> e1["CustomerRegistered"]:::event
  end

  subgraph moto["Motorcycle Service"]
    c2["RegisterExternalMotorcycle"]:::command --> u1["MotorcycleUnit"]:::aggregate
    u1 --> e2["ExternalMotorcycleRegistered"]:::event
    u1 --> e3["OwnerAssigned"]:::event
  end

  subgraph wks["Workshop Service"]
    rm1["Motos registradas en el taller<br/>(copia local)"]:::readmodel
    rm2["Carga por técnico"]:::readmodel
    c3["CreateServiceOrder"]:::command --> o1["ServiceOrder"]:::aggregate --> e4["ServiceOrderCreated"]:::pivot
    c4["AssignTechnician"]:::command --> o2["ServiceOrder"]:::aggregate --> e5["TechnicianAssigned"]:::event
  end

  rec --> c1
  rec --> c2
  rec --> c3
  boss --> c4
  e3 --> rm1
  rm1 -.-> c3
  rm2 -.-> c4

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
```

Asignar el técnico pasa la orden de RECIBIDA a DIAGNÓSTICO.

### 4.5 Diagnóstico y trabajo

```mermaid
flowchart LR
  tec["Técnico"]:::actor
  rm1["Mis órdenes"]:::readmodel
  rm2["Historial de mantenimiento<br/>por VIN"]:::readmodel

  subgraph wks["Workshop Service"]
    c1["RegisterDiagnosis"]:::command --> o1["ServiceOrder"]:::aggregate --> e1["DiagnosisRegistered"]:::event
    c2["StartWork"]:::command --> o2["ServiceOrder"]:::aggregate --> e2["ServiceOrderStarted"]:::event
    c3["AddWorkItem"]:::command --> o3["ServiceOrder"]:::aggregate --> e3["WorkItemAdded"]:::event
    c4["AddObservation"]:::command --> o4["ServiceOrder"]:::aggregate --> e4["ObservationAdded"]:::event
    c5["RegisterPartUsage"]:::command --> o5["ServiceOrder"]:::aggregate --> e5["PartUsageRegistered"]:::event
    c6["SendToQualityControl"]:::command --> o6["ServiceOrder"]:::aggregate --> e6["ServiceOrderSentToQualityControl"]:::event
  end

  rm1 -.-> tec
  rm2 -.-> tec
  tec --> c1
  tec --> c2
  tec --> c3
  tec --> c4
  tec --> c5
  tec --> c6

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
```

`StartWork` exige el diagnóstico registrado y que el técnico tenga menos de 3 órdenes EN PROCESO.

### 4.6 Repuestos (saga por coreografía entre Workshop e Inventory)

```mermaid
flowchart LR
  tec["Técnico"]:::actor
  adm["Administrador"]:::actor
  rm1["Stock de repuestos"]:::readmodel

  subgraph wks["Workshop Service"]
    c1["RequestPart"]:::command --> o1["ServiceOrder"]:::aggregate --> e1["PartRequested"]:::event
    p3["Cuando un repuesto queda pendiente<br/>entonces poner la orden en espera"]:::policy --> c4["PutOrderOnHold"]:::command --> o2["ServiceOrder"]:::aggregate --> e4["ServiceOrderPutOnHold"]:::event
    p5["Cuando ya no quedan repuestos pendientes<br/>entonces reanudar la orden"]:::policy --> c6["ResumeOrder"]:::command --> o3["ServiceOrder"]:::aggregate --> e6["ServiceOrderResumed"]:::event
  end

  subgraph inv["Inventory Service"]
    p1["Cuando se pide un repuesto<br/>entonces reservarlo"]:::policy --> c2["ReservePart"]:::command --> pa1["Part"]:::aggregate
    pa1 --> e2["PartReserved"]:::event
    pa1 --> e3["PartReservationPending"]:::event
    c5["ReplenishStock"]:::command --> pa2["Part"]:::aggregate --> e5["StockReplenished"]:::event
    e5 --> p4["Cuando entra stock<br/>entonces atender los pendientes en orden de llegada"]:::policy --> c2
    pa1 --> e7["LowStockDetected"]:::event
  end

  rm1 -.-> tec
  tec --> c1
  adm --> c5
  e1 --> p1
  e3 --> p3
  e2 --> p5

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
```

Una reserva es **todo o nada**: si se piden 4 unidades y hay 2 disponibles, la solicitud entera queda
pendiente hasta que se repone el stock.

### 4.7 Control de calidad, entrega e historial

```mermaid
flowchart LR
  boss["Jefe de taller"]:::actor
  rec["Recepcionista"]:::actor

  subgraph wks["Workshop Service"]
    c1["ApproveQualityControl"]:::command --> o1["ServiceOrder"]:::aggregate --> e1["ServiceCompleted"]:::pivot
    c2["RejectQualityControl"]:::command --> o2["ServiceOrder"]:::aggregate --> e2["QualityControlRejected"]:::event
    c3["DeliverServiceOrder"]:::command --> o3["ServiceOrder"]:::aggregate --> e3["ServiceOrderDelivered"]:::pivot
    e3 --> p2["Cuando se entrega la orden<br/>entonces agregarla al historial"]:::policy --> c4["AddMaintenanceRecord"]:::command --> mr["MaintenanceRecord"]:::aggregate --> e4["MaintenanceRecordAdded"]:::event
    e4 --> rm1["Historial de mantenimiento<br/>por VIN"]:::readmodel
    c5["CancelServiceOrder"]:::command --> o5["ServiceOrder"]:::aggregate --> e5["ServiceOrderCancelled"]:::event
  end

  subgraph inv["Inventory Service"]
    p1["Cuando se completa el servicio<br/>entonces descontar lo usado y liberar el resto"]:::policy --> c6["ConsumeReservedParts"]:::command --> pa1["Part"]:::aggregate
    pa1 --> e6["PartConsumed"]:::event
    pa1 --> e7["PartReservationReleased"]:::event
    p3["Cuando se cancela la orden<br/>entonces liberar sus reservas"]:::policy --> c7["ReleaseOrderReservations"]:::command --> pa2["Part"]:::aggregate --> e8["PartReservationReleased"]:::event
  end

  boss --> c1
  boss --> c2
  boss --> c5
  rec --> c3
  e1 --> p1
  e5 --> p3

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef pivot fill:#FDBA74,stroke:#7C2D12,stroke-width:3px,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
```

El historial se agrega al **entregar** la orden (ENTREGADA). Al llegar a LISTA solo se avisa al
cliente que puede retirar su moto.

### 4.8 Usuarios y técnicos

```mermaid
flowchart LR
  adm["Administrador"]:::actor

  subgraph idn["Identity Service"]
    c1["RegisterUser"]:::command --> u1["User"]:::aggregate --> e1["UserRegistered"]:::event
    c2["AssignRole"]:::command --> u2["User"]:::aggregate --> e2["UserRoleChanged"]:::event
    c3["DeactivateUser"]:::command --> u3["User"]:::aggregate --> e3["UserDeactivated"]:::event
    c6["ChangePassword<br/>ResetUserPassword"]:::command --> u4["User"]:::aggregate --> e6["UserPasswordChanged"]:::event
  end

  subgraph wks["Workshop Service"]
    p1["Cuando un usuario tiene el rol Technician<br/>entonces crear su perfil de técnico"]:::policy --> c4["RegisterTechnician"]:::command --> t1["Technician"]:::aggregate --> e4["TechnicianRegistered"]:::event
    p2["Cuando se desactiva el usuario<br/>entonces desactivar al técnico"]:::policy --> c5["DeactivateTechnician"]:::command --> t2["Technician"]:::aggregate --> e5["TechnicianDeactivated"]:::event
  end

  adm --> c1
  adm --> c2
  adm --> c3
  adm --> c6
  e1 --> p1
  e2 --> p1
  e3 --> p2

  classDef actor fill:#FEF9C3,stroke:#CA8A04,color:#111827
  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
```

### 4.9 Notificaciones

```mermaid
flowchart LR
  subgraph src1["Eventos para el cliente"]
    s1["QuotationSent<br/>ReservationActivated<br/>ReservationExpired<br/>SaleConfirmed<br/>MotorcycleDelivered<br/>SaleCancelled"]:::event
    s2["ServiceOrderCreated<br/>ServiceOrderStatusChanged<br/>ServiceCompleted<br/>ServiceOrderDelivered<br/>ServiceOrderCancelled"]:::event
  end
  subgraph src2["Eventos para el personal"]
    s3["TechnicianAssigned<br/>PartReservationPending<br/>LowStockDetected"]:::event
  end
  subgraph src3["Datos de contacto"]
    s4["ProspectRegistered<br/>CustomerRegistered<br/>CustomerContactUpdated"]:::event
  end

  subgraph ntf["Notification Service"]
    rm1["Contactos de clientes<br/>(copia local)"]:::readmodel
    p1["Cuando ocurre un evento para el cliente<br/>entonces enviarle un correo"]:::policy
    p2["Cuando ocurre un evento para el personal<br/>entonces dejar un aviso interno"]:::policy
    c1["SendNotification"]:::command --> n1["Notification"]:::aggregate
    n1 --> e1["NotificationSent"]:::event
    n1 --> e2["NotificationFailed"]:::event
    rm2["Bandeja de notificaciones"]:::readmodel
  end

  mail["Servidor de correo<br/>(Mailpit)"]:::external

  s4 --> rm1
  s1 --> p1
  s2 --> p1
  s3 --> p2
  rm1 -.-> p1
  p1 --> c1
  p2 --> c1
  e1 --> mail
  e1 --> rm2

  classDef command fill:#BFDBFE,stroke:#2563EB,color:#111827
  classDef aggregate fill:#FDE047,stroke:#A16207,color:#111827
  classDef event fill:#FDBA74,stroke:#EA580C,color:#111827
  classDef policy fill:#DDD6FE,stroke:#7C3AED,color:#111827
  classDef readmodel fill:#BBF7D0,stroke:#16A34A,color:#111827
  classDef external fill:#FBCFE8,stroke:#DB2777,color:#111827
```

### 4.10 Comandos

| Comando                      | Actor                   | Servicio     | Agregado         | Evento resultante                                         |
| ---------------------------- | ----------------------- | ------------ | ---------------- | --------------------------------------------------------- |
| `RegisterUser`               | Administrador           | Identity     | `User`           | `UserRegistered`                                          |
| `AssignRole`                 | Administrador           | Identity     | `User`           | `UserRoleChanged`                                         |
| `DeactivateUser`             | Administrador           | Identity     | `User`           | `UserDeactivated`                                         |
| `ChangePassword`             | Cualquier usuario       | Identity     | `User`           | `UserPasswordChanged` (dominio; exige la contraseña actual) |
| `ResetUserPassword`          | Administrador           | Identity     | `User`           | `UserPasswordChanged` (dominio)                           |
| `RegisterProspect`           | Asesor                  | Sales        | `Customer`       | `ProspectRegistered`                                      |
| `RegisterCustomer`           | Asesor / Recepcionista  | Sales        | `Customer`       | `CustomerRegistered`                                      |
| `ConvertProspectToCustomer`  | Asesor                  | Sales        | `Customer`       | `CustomerRegistered`                                      |
| `UpdateCustomerContact`      | Asesor / Recepcionista  | Sales        | `Customer`       | `CustomerContactUpdated`                                  |
| `OpenOpportunity`            | Asesor / Administrador  | Sales        | `Opportunity`    | `OpportunityOpened`                                       |
| `UpdateOpportunity`          | Asesor                  | Sales        | `Opportunity`    | —                                                         |
| `LogActivity`                | Asesor                  | Sales        | `Opportunity`    | `OpportunityActivityLogged` (y `OpportunityStageChanged` si avanza) |
| `MoveOpportunity`            | Asesor                  | Sales        | `Opportunity`    | `OpportunityStageChanged`                                 |
| `ReassignSeller`             | Administrador           | Sales        | `Opportunity`    | `OpportunitySellerReassigned`                             |
| `LoseOpportunity`            | Asesor                  | Sales        | `Opportunity`    | `OpportunityLost`                                         |
| `SyncSeller`                 | Política                | Sales        | `Seller`         | —                                                         |
| `CreateQuotation`            | Asesor                  | Sales        | `Quotation`      | `QuotationCreated`                                        |
| `SendQuotation`              | Asesor                  | Sales        | `Quotation`      | `QuotationSent`                                           |
| `AcceptQuotation`            | Asesor                  | Sales        | `Quotation`      | `QuotationAccepted`                                       |
| `RejectQuotation`            | Asesor                  | Sales        | `Quotation`      | `QuotationRejected`                                       |
| `ExpireQuotation`            | Temporizador            | Sales        | `Quotation`      | `QuotationExpired`                                        |
| `ReserveMotorcycle`          | Política                | Sales        | `Reservation`    | `ReservationRequested`                                    |
| `ActivateReservation`        | Política                | Sales        | `Reservation`    | `ReservationActivated`                                    |
| `RejectReservation`          | Política                | Sales        | `Reservation`    | `ReservationRejected`                                     |
| `ExpireReservation`          | Temporizador            | Sales        | `Reservation`    | `ReservationExpired`                                      |
| `CancelReservation`          | Asesor                  | Sales        | `Reservation`    | `ReservationCancelled`                                    |
| `ConfirmSale`                | Asesor                  | Sales        | `Sale`           | `PaymentSimulated`, `SaleConfirmed`                       |
| `RegisterUnitSold`           | Política                | Sales        | `Sale`           | `SaleReadyForDelivery`                                    |
| `DeliverMotorcycle`          | Asesor                  | Sales        | `Sale`           | `MotorcycleDelivered`                                     |
| `CancelSale`                 | Asesor                  | Sales        | `Sale`           | `SaleCancelled`                                           |
| `RegisterBrand`              | Administrador           | Motorcycle   | `Brand`          | `BrandRegistered`                                         |
| `RegisterModel`              | Administrador           | Motorcycle   | `MotorcycleModel`| `ModelRegistered`                                         |
| `AddVersion`                 | Administrador           | Motorcycle   | `MotorcycleModel`| `VersionAdded`                                            |
| `UpdateVersionSpecs`         | Administrador           | Motorcycle   | `MotorcycleModel`| `VersionSpecsUpdated`                                     |
| `RegisterUnit`               | Administrador           | Motorcycle   | `MotorcycleUnit` | `UnitRegistered`                                          |
| `RegisterExternalMotorcycle` | Recepcionista           | Motorcycle   | `MotorcycleUnit` | `ExternalMotorcycleRegistered`, `OwnerAssigned`           |
| `ReserveUnit`                | Sales (mensaje)         | Motorcycle   | `MotorcycleUnit` | `MotorcycleReserved` o `MotorcycleReservationRejected`    |
| `MarkUnitAsSold`             | Sales (mensaje)         | Motorcycle   | `MotorcycleUnit` | `MotorcycleSold`                                          |
| `DeliverUnit`                | Sales (mensaje)         | Motorcycle   | `MotorcycleUnit` | `OwnerAssigned`                                           |
| `ReleaseUnit`                | Sales (mensaje)         | Motorcycle   | `MotorcycleUnit` | `MotorcycleReleased`                                      |
| `RegisterTechnician`         | Política                | Workshop     | `Technician`     | `TechnicianRegistered`                                    |
| `DeactivateTechnician`       | Política                | Workshop     | `Technician`     | `TechnicianDeactivated`                                   |
| `CreateServiceOrder`         | Recepcionista           | Workshop     | `ServiceOrder`   | `ServiceOrderCreated`                                     |
| `AssignTechnician`           | Jefe de taller          | Workshop     | `ServiceOrder`   | `TechnicianAssigned`                                      |
| `RegisterDiagnosis`          | Técnico                 | Workshop     | `ServiceOrder`   | `DiagnosisRegistered`                                     |
| `StartWork`                  | Técnico                 | Workshop     | `ServiceOrder`   | `ServiceOrderStarted`                                     |
| `AddWorkItem`                | Técnico                 | Workshop     | `ServiceOrder`   | `WorkItemAdded`                                           |
| `AddObservation`             | Técnico / Recepción / Jefe | Workshop  | `ServiceOrder`   | `ObservationAdded`                                        |
| `RequestPart`                | Técnico                 | Workshop     | `ServiceOrder`   | `PartRequested`                                           |
| `PutOrderOnHold`             | Política                | Workshop     | `ServiceOrder`   | `ServiceOrderPutOnHold`                                   |
| `ResumeOrder`                | Política                | Workshop     | `ServiceOrder`   | `ServiceOrderResumed`                                     |
| `RegisterPartUsage`          | Técnico                 | Workshop     | `ServiceOrder`   | `PartUsageRegistered`                                     |
| `SendToQualityControl`       | Técnico                 | Workshop     | `ServiceOrder`   | `ServiceOrderSentToQualityControl`                        |
| `ApproveQualityControl`      | Jefe de taller          | Workshop     | `ServiceOrder`   | `ServiceCompleted`                                        |
| `RejectQualityControl`       | Jefe de taller          | Workshop     | `ServiceOrder`   | `QualityControlRejected`                                  |
| `DeliverServiceOrder`        | Recepcionista           | Workshop     | `ServiceOrder`   | `ServiceOrderDelivered`                                   |
| `CancelServiceOrder`         | Jefe de taller          | Workshop     | `ServiceOrder`   | `ServiceOrderCancelled`                                   |
| `AddMaintenanceRecord`       | Política                | Workshop     | `MaintenanceRecord` | `MaintenanceRecordAdded`                               |
| `RegisterPart`               | Administrador           | Inventory    | `Part`           | `PartRegistered`                                          |
| `ReplenishStock`             | Administrador / Jefe    | Inventory    | `Part`           | `StockReplenished`                                        |
| `ReservePart`                | Política                | Inventory    | `Part`           | `PartReserved` o `PartReservationPending`                 |
| `ConsumeReservedParts`       | Política                | Inventory    | `Part`           | `PartConsumed`, `PartReservationReleased`                 |
| `ReleaseOrderReservations`   | Política                | Inventory    | `Part`           | `PartReservationReleased`                                 |
| `SendNotification`           | Política                | Notification | `Notification`   | `NotificationSent` o `NotificationFailed`                 |

Cada cambio de estado de una orden también publica `ServiceOrderStatusChanged`, que usa el servicio
de notificaciones.

### 4.11 Políticas

| Cuando…                                                   | Entonces…                                                        | Reacciona    |
| --------------------------------------------------------- | ---------------------------------------------------------------- | ------------ |
| Un usuario recibe o pierde el rol `Sales`, o se desactiva | Sales actualiza su copia de vendedores                           | Sales        |
| Se registra un contacto en una oportunidad NUEVA          | La oportunidad pasa a CONTACTADA                                 | Sales        |
| Se registra una prueba de manejo                          | La oportunidad pasa a PRUEBA DE MANEJO (si estaba antes)         | Sales        |
| Se crea una cotización de una oportunidad                 | La oportunidad pasa a COTIZADA                                   | Sales        |
| Se confirma la venta de una oportunidad (`SaleConfirmed`) | La oportunidad se gana (`OpportunityWon`)                        | Sales        |
| Se cancela esa venta (`SaleCancelled`)                    | La oportunidad vuelve a NEGOCIACIÓN                              | Sales        |
| Una oportunidad queda a cargo de otra persona (`OpportunityAssigned`) | Se deja un aviso interno al vendedor                  | Notification |
| La reserva queda activa o vence                           | Además del correo al cliente, se avisa al vendedor               | Notification |
| Se acepta una cotización (`QuotationAccepted`)            | Se crea la reserva y se pide la unidad (`ReserveUnit`)           | Sales        |
| La unidad queda reservada (`MotorcycleReserved`)          | La reserva se activa por 48 h                                    | Sales        |
| La unidad no está disponible (`MotorcycleReservationRejected`) | La reserva se rechaza                                       | Sales        |
| Pasan 48 h de una reserva activa sin venta                | La reserva vence y se libera la unidad (`ReleaseUnit`)           | Sales        |
| Pasan 7 días de una cotización sin respuesta              | La cotización vence                                              | Sales        |
| Se confirma la venta (`SaleConfirmed`)                    | La unidad se marca como vendida (`MarkUnitAsSold`)               | Sales        |
| La unidad queda vendida (`MotorcycleSold`)                | La venta queda habilitada para entrega                           | Sales        |
| Se entrega la moto (`MotorcycleDelivered`)                | Se asigna el propietario (`DeliverUnit`)                         | Sales        |
| Se cancela una reserva o una venta                        | Se libera la unidad (`ReleaseUnit`)                              | Sales        |
| Se asigna propietario (`OwnerAssigned`)                   | Workshop guarda la moto y su dueño en su copia local             | Workshop     |
| Un usuario recibe el rol `Technician`                     | Workshop crea el perfil del técnico                              | Workshop     |
| Se desactiva un usuario (`UserDeactivated`)               | Workshop desactiva al técnico                                    | Workshop     |
| Se pide un repuesto (`PartRequested`)                     | Inventory lo reserva o lo deja pendiente                         | Inventory    |
| Un repuesto queda pendiente (`PartReservationPending`)    | La orden pasa a EN ESPERA DE REPUESTO y se avisa al jefe         | Workshop, Notification |
| Entra stock (`StockReplenished`)                          | Se atienden las solicitudes pendientes en orden de llegada       | Inventory    |
| Se reservan todos los pendientes de una orden en espera   | La orden vuelve a EN PROCESO                                     | Workshop     |
| Se completa el servicio (`ServiceCompleted`)              | Se descuenta lo usado, se libera el resto y se avisa al cliente  | Inventory, Notification |
| Se entrega la orden (`ServiceOrderDelivered`)             | Se agrega el registro al historial de la moto                    | Workshop     |
| Se cancela la orden (`ServiceOrderCancelled`)             | Se liberan todas sus reservas de repuestos                       | Inventory    |
| El disponible de un repuesto baja del mínimo              | Se emite `LowStockDetected` y se avisa al personal               | Inventory, Notification |
| Ocurre un evento para el cliente o el personal            | Se envía un correo o se deja un aviso interno                    | Notification |

### 4.12 Read models

| Read model                         | Servicio                | Se alimenta de                              | Lo usa                              |
| ---------------------------------- | ----------------------- | ------------------------------------------- | ----------------------------------- |
| Catálogo de motos                  | Motorcycle              | Marcas, modelos y versiones                 | Asesor, Administrador               |
| Ficha técnica (JSON y PDF)         | Motorcycle              | Versión, su ficha técnica y la unidad       | Asesor, cliente (PDF)               |
| Embudo de oportunidades            | Sales                   | Oportunidades abiertas por etapa            | Asesor, Administrador               |
| Resultados por vendedor            | Sales                   | Oportunidades y ventas del mes por vendedor | Administrador, Asesor               |
| Disponibilidad de unidades         | Motorcycle              | Estado de cada unidad                       | Asesor al cotizar                   |
| Moto por VIN / motos de un cliente | Motorcycle              | Unidades y propietarios                     | Recepción, historial comercial      |
| Historial comercial del cliente    | Sales                   | Cotizaciones, reservas y ventas             | Asesor                              |
| Cotizaciones por estado            | Sales                   | Cotizaciones                                | Asesor                              |
| Resumen comercial                  | Sales                   | Ventas del mes y motos entregadas           | Panel "Resumen de operación"        |
| Motos registradas en el taller     | Workshop                | `OwnerAssigned` (copia local)               | Recepción al crear la orden         |
| Órdenes activas del taller         | Workshop                | Órdenes que no están ENTREGADA ni CANCELADA | Panel, jefe de taller               |
| Carga por técnico                  | Workshop                | Órdenes EN PROCESO por técnico              | Jefe al asignar                     |
| Mis órdenes                        | Workshop                | Órdenes asignadas al técnico                | Técnico                             |
| Historial de mantenimiento por VIN | Workshop                | `MaintenanceRecordAdded`                    | Recepción, técnico, jefe            |
| Stock de repuestos                 | Inventory               | Stock, reservado y movimientos              | Técnico, administrador              |
| Repuestos con stock bajo           | Inventory               | `LowStockDetected`                          | Administrador, jefe                 |
| Contactos de clientes              | Notification            | Eventos de clientes (copia local)           | Envío de correos                    |
| Bandeja de notificaciones          | Notification            | Notificaciones enviadas                     | Todo el personal                    |
| Resumen de operación               | Web (composición)       | Resumen comercial + órdenes activas         | Panel de inicio                     |

---

## 5. Software Design Level

### 5.1 Agregados por servicio

| Servicio     | Agregado (raíz)     | Entidades y value objects internos                                                        | Invariante principal                                  |
| ------------ | ------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Identity     | `User`              | `Email`, `PasswordHash`, `Role[]`                                                         | El correo es único; un usuario inactivo no inicia sesión ni cambia su contraseña |
| Sales        | `Customer`          | `DocumentId` (CI/NIT), `Email`, `PhoneNumber`, intereses                                  | Un cliente necesita documento; un prospecto no        |
| Sales        | `Opportunity`       | `SellerRef`, `OpportunityActivity[]`, canal, interés, presupuesto, forma de pago, etapa   | Avanza por etapas; cerrada no cambia (R32–R35)        |
| Sales        | `Seller`            | Nombre, activo (copia de Identity)                                                        | Solo un vendedor activo recibe trabajo (R31)          |
| Sales        | `Quotation`         | `SellerRef`, `UnitSnapshot`, `QuotationItem[]`, `Money`, descuento, vigencia              | Una sola unidad; aceptada no se modifica (R1, R3)     |
| Sales        | `Reservation`       | `UnitSnapshot`, `expiresAt`                                                               | Vence a las 48 h (R5)                                 |
| Sales        | `Sale`              | `SimulatedPayment`, `UnitSnapshot`, motivo de cancelación                                 | Requiere reserva activa y cliente (R6, R7)            |
| Motorcycle   | `Brand`             | Nombre                                                                                    | El nombre es único                                    |
| Motorcycle   | `MotorcycleModel`   | `Version[]` (cilindrada, precio base `Money`, `TechnicalSpecs`)                           | Una versión pertenece a un solo modelo; medidas > 0 (R36) |
| Motorcycle   | `MotorcycleUnit`    | `Vin` o `SerialNumber`, color, año, origen, `OwnerRef`, `version` (concurrencia)          | Una sola reserva a la vez; transiciones válidas (R12, R13) |
| Workshop     | `ServiceOrder`      | `Diagnosis`, `WorkItem[]`, `PartUsage[]`, `Observation[]`, `QualityCheck`, `MotorcycleRef` | Máquina de estados de la orden (R15–R25)              |
| Workshop     | `Technician`        | Nombre, activo                                                                            | Máximo 3 órdenes EN PROCESO (R19, servicio de dominio) |
| Workshop     | `MaintenanceRecord` | VIN o número de serie, fecha, kilometraje, trabajos, repuestos, técnico                    | Solo se crea al entregar una orden                    |
| Inventory    | `Part`              | `PartCode`, `StockReservation[]`, `StockMovement[]`, mínimo, precio                       | Disponible = stock − reservado ≥ 0 (R26)              |
| Notification | `Notification`      | Destinatario, canal (correo o interno), plantilla, intentos                               | Se reintenta hasta 3 veces antes de marcarse fallida  |

`StockReservation` es una entidad dentro de `Part` y no un agregado aparte: así la regla
"disponible = stock − reservado" se cumple en una sola transacción.

### 5.2 Estados de una unidad (`MotorcycleUnit`)

```mermaid
stateDiagram-v2
  direction LR
  [*] --> DISPONIBLE : RegisterUnit
  DISPONIBLE --> RESERVADA : ReserveUnit
  RESERVADA --> DISPONIBLE : ReleaseUnit, reserva vencida o cancelada
  RESERVADA --> VENDIDA : MarkUnitAsSold
  VENDIDA --> DISPONIBLE : ReleaseUnit, venta cancelada
  VENDIDA --> ENTREGADA : DeliverUnit, se asigna el propietario
  ENTREGADA --> [*]
  [*] --> EXTERNA : RegisterExternalMotorcycle
  EXTERNA --> [*]
```

Las motos externas no pasan por el ciclo comercial: nacen con propietario y solo se usan en el
taller.

### 5.3 Estados de un cliente, una cotización, una reserva y una venta

```mermaid
stateDiagram-v2
  direction LR
  state "Customer" as C {
    [*] --> PROSPECTO : RegisterProspect
    [*] --> CLIENTE : RegisterCustomer
    PROSPECTO --> CLIENTE : ConvertProspectToCustomer
  }
```

```mermaid
stateDiagram-v2
  direction LR
  [*] --> CREADA : CreateQuotation
  CREADA --> ENVIADA : SendQuotation
  CREADA --> ACEPTADA : AcceptQuotation
  ENVIADA --> ACEPTADA : AcceptQuotation
  CREADA --> RECHAZADA : RejectQuotation
  ENVIADA --> RECHAZADA : RejectQuotation
  CREADA --> VENCIDA : 7 días
  ENVIADA --> VENCIDA : 7 días
  ACEPTADA --> [*]
  RECHAZADA --> [*]
  VENCIDA --> [*]
```

```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDIENTE : ReserveMotorcycle
  PENDIENTE --> ACTIVA : MotorcycleReserved
  PENDIENTE --> RECHAZADA : MotorcycleReservationRejected
  ACTIVA --> CONVERTIDA : ConfirmSale
  ACTIVA --> VENCIDA : 48 h sin venta
  ACTIVA --> CANCELADA : CancelReservation
  CONVERTIDA --> [*]
  RECHAZADA --> [*]
  VENCIDA --> [*]
  CANCELADA --> [*]
```

```mermaid
stateDiagram-v2
  direction LR
  state "CONFIRMADA" as CONFIRMADA
  state "LISTA PARA ENTREGA" as LISTA_ENTREGA
  [*] --> CONFIRMADA : ConfirmSale
  CONFIRMADA --> LISTA_ENTREGA : MotorcycleSold
  LISTA_ENTREGA --> ENTREGADA : DeliverMotorcycle
  CONFIRMADA --> CANCELADA : CancelSale
  LISTA_ENTREGA --> CANCELADA : CancelSale
  ENTREGADA --> [*]
  CANCELADA --> [*]
```

```mermaid
stateDiagram-v2
  direction LR
  state "PRUEBA DE MANEJO" as PRUEBA
  [*] --> NUEVA : OpenOpportunity
  NUEVA --> CONTACTADA : LogActivity (contacto)
  CONTACTADA --> CALIFICADA : MoveOpportunity
  CALIFICADA --> PRUEBA : LogActivity (prueba de manejo)
  NUEVA --> COTIZADA : CreateQuotation
  CONTACTADA --> COTIZADA : CreateQuotation
  CALIFICADA --> COTIZADA : CreateQuotation
  PRUEBA --> COTIZADA : CreateQuotation
  COTIZADA --> NEGOCIACIÓN : MoveOpportunity
  COTIZADA --> GANADA : SaleConfirmed
  NEGOCIACIÓN --> GANADA : SaleConfirmed
  GANADA --> NEGOCIACIÓN : SaleCancelled
  NUEVA --> PERDIDA : LoseOpportunity
  CONTACTADA --> PERDIDA : LoseOpportunity
  CALIFICADA --> PERDIDA : LoseOpportunity
  PRUEBA --> PERDIDA : LoseOpportunity
  COTIZADA --> PERDIDA : LoseOpportunity
  NEGOCIACIÓN --> PERDIDA : LoseOpportunity
  PERDIDA --> [*]
```

Antes de cotizar, el asesor puede mover la oportunidad entre NUEVA, CONTACTADA, CALIFICADA y PRUEBA DE
MANEJO en cualquier sentido.

### 5.4 Estados de una orden de servicio (`ServiceOrder`)

Los seis estados del PDF, más EN ESPERA DE REPUESTO y CANCELADA.

```mermaid
stateDiagram-v2
  state "RECIBIDA" as RECIBIDA
  state "DIAGNÓSTICO" as DIAGNOSTICO
  state "EN PROCESO" as EN_PROCESO
  state "EN ESPERA DE REPUESTO" as EN_ESPERA
  state "CONTROL" as CONTROL
  state "LISTA" as LISTA
  state "ENTREGADA" as ENTREGADA
  state "CANCELADA" as CANCELADA

  [*] --> RECIBIDA : CreateServiceOrder
  RECIBIDA --> DIAGNOSTICO : AssignTechnician
  DIAGNOSTICO --> EN_PROCESO : StartWork, con diagnóstico y menos de 3 órdenes
  EN_PROCESO --> EN_ESPERA : PartReservationPending
  EN_ESPERA --> EN_PROCESO : repuestos reservados
  EN_PROCESO --> CONTROL : SendToQualityControl
  CONTROL --> EN_PROCESO : RejectQualityControl
  CONTROL --> LISTA : ApproveQualityControl
  LISTA --> ENTREGADA : DeliverServiceOrder
  ENTREGADA --> [*]

  RECIBIDA --> CANCELADA
  DIAGNOSTICO --> CANCELADA
  EN_PROCESO --> CANCELADA
  EN_ESPERA --> CANCELADA
  CANCELADA --> [*]
  note right of CANCELADA
    CancelServiceOrder: solo el jefe de taller,
    antes de CONTROL. Libera los repuestos.
  end note
```

### 5.5 Estados de una reserva de repuesto (`StockReservation`, dentro de `Part`)

```mermaid
stateDiagram-v2
  direction LR
  [*] --> ACTIVA : ReservePart, hay disponible
  [*] --> PENDIENTE : ReservePart, sin disponible
  PENDIENTE --> ACTIVA : StockReplenished
  ACTIVA --> CONSUMIDA : ServiceCompleted, se usó
  ACTIVA --> LIBERADA : ServiceCompleted sin uso u orden cancelada
  PENDIENTE --> LIBERADA : orden cancelada
  CONSUMIDA --> [*]
  LIBERADA --> [*]
```

### 5.6 Reglas de negocio (invariantes)

Esta numeración reemplaza a la del documento de definición (R1–R17).

**Ventas**

| #   | Regla                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------ |
| R1  | Una cotización incluye una sola unidad y puede sumar ítems adicionales (accesorios, equipamiento).     |
| R2  | Una cotización vence a los 7 días si no se acepta ni se rechaza.                                       |
| R3  | Una cotización aceptada no se modifica.                                                                |
| R4  | Al aceptar una cotización se reserva la unidad; si la unidad no está disponible, la reserva se rechaza. |
| R5  | Una reserva activa vence a las 48 h si no se confirma la venta. El vencimiento lo controla Sales.      |
| R6  | Una venta solo se confirma con una reserva activa del mismo cliente.                                   |
| R7  | Un prospecto debe convertirse en cliente (con CI o NIT) antes de confirmar la venta.                   |
| R8  | El pago es simulado. Si se rechaza, la venta no se confirma y la reserva sigue activa hasta vencer.     |
| R9  | La moto solo se entrega cuando Motorcycle confirmó la unidad como VENDIDA.                             |
| R10 | Una venta confirmada no se elimina: se cancela con un motivo y solo antes de la entrega.               |
| R31 | Toda oportunidad, cotización, reserva y venta tiene un vendedor. Es quien la crea; solo el administrador elige o reasigna a otro vendedor activo. La cotización hereda el vendedor de su oportunidad, y la reserva y la venta lo copian de la cotización. |
| R32 | A mano, una oportunidad solo pasa a NUEVA, CONTACTADA, CALIFICADA, PRUEBA DE MANEJO o NEGOCIACIÓN. COTIZADA la pone la primera cotización, GANADA la venta confirmada y PERDIDA exige un motivo. |
| R33 | No se pasa a NEGOCIACIÓN sin al menos una cotización; una oportunidad cotizada ya no vuelve a una etapa anterior a COTIZADA. |
| R34 | Una cotización puede nacer de una oportunidad abierta del mismo cliente. Una oportunidad ganada o perdida no cambia, salvo que se cancele su venta: entonces vuelve a NEGOCIACIÓN. |
| R35 | Cada actividad (llamada, WhatsApp, correo, visita, prueba de manejo o nota) lleva detalle y no puede tener fecha futura. Un contacto mueve una oportunidad NUEVA a CONTACTADA y una prueba de manejo la lleva a PRUEBA DE MANEJO. |

**Motos**

| #   | Regla                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| R11 | El VIN es único y tiene 17 caracteres. Una moto externa puede registrarse con un número de serie, también único.                            |
| R12 | Una unidad de la concesionaria sigue DISPONIBLE → RESERVADA → VENDIDA → ENTREGADA sin saltos. Vuelve a DISPONIBLE solo si la reserva vence o se cancela, o si la venta se cancela. |
| R13 | Una unidad solo puede estar reservada por un cliente a la vez (concurrencia optimista con un campo `version`).                             |
| R14 | El propietario se asigna en la entrega o al registrar una moto externa. En el alcance base no cambia.                                       |
| R36 | La ficha técnica pertenece a la versión; sus medidas (potencia, torque, tanque, peso, altura, velocidad) son mayores a cero. Las motos externas no tienen ficha técnica. |

**Taller**

| #   | Regla                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------- |
| R15 | Una orden requiere una moto registrada con propietario (VIN o número de serie).                                       |
| R16 | Los estados avanzan según la máquina de estados de la sección 5.4; no se salta ninguno.                               |
| R17 | Solo el jefe de taller asigna o reasigna el técnico. Asignarlo pasa la orden de RECIBIDA a DIAGNÓSTICO.               |
| R18 | No se pasa a EN PROCESO sin un diagnóstico registrado.                                                                 |
| R19 | Un técnico no puede tener más de 3 órdenes EN PROCESO a la vez. Se verifica al iniciar el trabajo.                    |
| R20 | Solo se piden repuestos con la orden EN PROCESO.                                                                       |
| R21 | Si un repuesto queda pendiente, la orden pasa a EN ESPERA DE REPUESTO y vuelve a EN PROCESO cuando todos sus repuestos están reservados. |
| R22 | No se pasa a CONTROL sin al menos un trabajo registrado, con repuestos pendientes ni sin registrar cuánto se usó de cada repuesto reservado. |
| R23 | Solo el jefe de taller aprueba o rechaza el control de calidad. Si lo rechaza, la orden vuelve a EN PROCESO.          |
| R24 | Solo se entrega una orden LISTA. Al entregarla se agrega el registro al historial de la moto.                         |
| R25 | Solo el jefe de taller cancela una orden, y solo antes de CONTROL. Al cancelarla se liberan sus repuestos.            |

**Inventario**

| #   | Regla                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------- |
| R26 | Disponible = stock − reservado, y nunca es negativo.                                                    |
| R27 | Una reserva es todo o nada: si el disponible no alcanza, la solicitud completa queda pendiente.         |
| R28 | Al reponer stock se atienden las solicitudes pendientes en orden de llegada.                            |
| R29 | Todo consumo sale de una reserva de una orden. Al completar el servicio se descuenta lo usado y se libera el resto. |
| R30 | Cuando el disponible de un repuesto baja de su mínimo se emite `LowStockDetected`.                      |

---

## 6. Hotspots resueltos

| Duda                                              | Decisión                                                                                                   |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ¿Qué pasa antes de cotizar?                       | El asesor abre una oportunidad y registra contactos y pruebas de manejo; la cotización la mueve a COTIZADA (R32–R35). |
| ¿Quién es el vendedor de una venta?               | Quien abrió la oportunidad o creó la cotización; el administrador puede reasignarlo y viaja hasta la entrega (R31). |
| ¿La ficha técnica es por unidad o por versión?    | Por versión; la de una unidad suma su VIN, color, año y precio (R36).                                      |
| ¿Una cotización puede incluir varias motos?       | No. Una unidad, más ítems adicionales (R1).                                                                |
| ¿Cuánto dura una cotización?                      | 7 días (R2).                                                                                               |
| ¿Cuánto dura una reserva y quién la controla?     | 48 horas. La controla Sales, porque el PDF le asigna las reservas (R5).                                    |
| ¿Qué pasa si falla el pago simulado?              | La venta no se confirma y la reserva sigue activa hasta vencer (R8).                                       |
| ¿Un cliente puede tener varias motos?             | Sí.                                                                                                        |
| ¿Una moto puede cambiar de propietario?           | Queda como extra; en el alcance base el propietario no cambia (R14).                                       |
| ¿Se atienden motos no vendidas por la concesionaria? | Sí. Motorcycle las registra como externas, con VIN o número de serie, a nombre de un cliente existente. |
| ¿Qué pasa si no hay stock de un repuesto?         | La solicitud queda pendiente, la orden pasa a EN ESPERA DE REPUESTO y al reponer se reserva sola (R21, R28). |
| ¿Cuándo se descuenta el stock?                    | Al aprobar el control de calidad (LISTA), solo lo usado; lo que sobra se libera (R29).                     |
| ¿Cuándo se agrega el historial de la moto?        | Al entregar la orden (ENTREGADA). En LISTA solo se avisa al cliente (R24).                                 |
| ¿Qué pasa si el control de calidad falla?         | La orden vuelve a EN PROCESO (R23).                                                                        |
| ¿Quién cancela una orden y hasta cuándo?          | El jefe de taller, antes de CONTROL; se liberan los repuestos (R25).                                       |
| ¿De dónde salen los técnicos?                     | De Identity: al registrar un usuario con rol Technician, Workshop crea su perfil por evento.               |
| ¿Quién cambia una contraseña?                     | Cada usuario la suya, con la contraseña actual; el administrador puede restablecer la de otro. `UserPasswordChanged` es un evento de dominio: no sale de Identity. |
| ¿De dónde sale el primer usuario?                 | En la demo, de los datos de ejemplo. En producción, Identity crea un único administrador con las variables `ADMIN_EMAIL` y `ADMIN_PASSWORD`. |
