# MotoFlow · Diagrama de arquitectura

Proyecto 05 · Venta y servicio técnico de motocicletas · Ingeniería Web 3

La solución sigue los criterios obligatorios del PDF:

- microservicios, cada uno con responsabilidad clara y modelo propio;
- API Gateway como punto de entrada;
- DDD con arquitectura limpia;
- persistencia independiente por servicio;
- CQRS donde aporta;
- comunicación por eventos;
- patrones de diseño justificados.

El dominio (eventos, comandos, agregados y reglas) está en [Event_Storming.md](Event_Storming.md) y
la infraestructura donde corre todo está en [Diagrama_Despliegue.md](Diagrama_Despliegue.md). Los
diagramas usan Mermaid.

---

## 1. Vista general

```mermaid
flowchart TB
  users["Personal de la concesionaria<br/>Administrador · Asesor comercial · Recepcionista<br/>Técnico · Jefe de taller"]

  web["MotoFlow Web<br/>Next.js 16 · React 19<br/>BFF: Server Components y Server Actions<br/>módulos por rol"]
  gw["API Gateway<br/>YARP · .NET 10<br/>valida JWT · enruta · controla roles"]

  subgraph svc["Microservicios políglotas · DDD + arquitectura limpia + CQRS"]
    direction LR
    idn["Identity · .NET 10<br/>usuarios, roles, JWT"]
    sal["Customer / Sales · TypeScript<br/>clientes, cotizaciones,<br/>reservas, ventas"]
    mot["Motorcycle · Python<br/>catálogo, unidades,<br/>VIN, propietario"]
    wks["Workshop · .NET 10<br/>órdenes, técnicos,<br/>historial por VIN"]
    inv["Inventory · TypeScript<br/>repuestos, stock,<br/>reservas"]
    ntf["Notification · Java<br/>avisos por correo<br/>e internos"]
  end

  subgraph dbs["Persistencia independiente · PostgreSQL"]
    direction LR
    db1[("identity_db")]
    db2[("sales_db")]
    db3[("motorcycle_db")]
    db4[("workshop_db")]
    db5[("inventory_db")]
    db6[("notification_db")]
  end

  bus{{"RabbitMQ<br/>comandos y eventos de integración<br/>sobre de MassTransit · outbox / inbox"}}
  mail["Mailpit<br/>correo simulado"]

  users -->|"navegador · cookie de sesión"| web
  web -->|"HTTP + JWT"| gw
  gw --> idn
  gw --> sal
  gw --> mot
  gw --> wks
  gw --> inv
  gw --> ntf
  idn --- db1
  sal --- db2
  mot --- db3
  wks --- db4
  inv --- db5
  ntf --- db6
  sal -.->|"consulta HTTP interna"| mot
  idn <-->|"publica y consume"| bus
  sal <--> bus
  mot <--> bus
  wks <--> bus
  inv <--> bus
  bus --> ntf
  ntf -->|SMTP| mail
```

| Pieza          | Responsabilidad                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| MotoFlow Web   | Única aplicación web. Cubre los tres frontends del PDF (web comercial, portal taller y panel admin) con módulos por rol. Su servidor hace de BFF: es el único que llama al Gateway. |
| API Gateway    | Único punto de entrada al backend. Valida el JWT, aplica la política de roles de cada ruta y reenvía al servicio.      |
| Microservicios | Cada uno con su dominio, su base de datos y su API. Nunca leen la base de otro servicio.                               |
| RabbitMQ       | Lleva los comandos (de un servicio a otro) y los eventos de integración (a todos los interesados).                     |
| Mailpit        | Servidor de correo de prueba: recibe los correos simulados y los muestra en una bandeja web. En producción se reemplaza por un servidor SMTP real (`Smtp:*`). |

---

## 2. Microservicios

| Servicio              | Responsabilidad (PDF)                                                 | Agregados                                    | Base de datos     | Tipo de contexto |
| --------------------- | --------------------------------------------------------------------- | -------------------------------------------- | ----------------- | ---------------- |
| Identity Service      | Registro, autenticación, usuarios y roles                             | `User`                                       | `identity_db`     | Genérico         |
| Customer / Sales Service | Prospectos, clientes, oportunidades, cotizaciones, reservas y confirmación de ventas, con su vendedor | `Customer`, `Opportunity`, `Quotation`, `Reservation`, `Sale`, `Seller` (copia) | `sales_db`     | Núcleo           |
| Motorcycle Service    | Catálogo, unidades, VIN, disponibilidad y relación con el propietario | `Brand`, `MotorcycleModel`, `MotorcycleUnit` | `motorcycle_db`   | Núcleo           |
| Workshop Service      | Órdenes de servicio, diagnóstico, técnicos, estados e historial       | `ServiceOrder`, `Technician`, `MaintenanceRecord` | `workshop_db` | Núcleo           |
| Inventory Service     | Repuestos, stock, reservas y consumo asociado a órdenes               | `Part` (con `StockReservation`)              | `inventory_db`    | Soporte          |
| Notification Service  | Avisos ante ventas, cambios de estado y fin de servicios              | `Notification`                               | `notification_db` | Genérico         |

### Tablas principales por servicio

| Servicio     | Tablas                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| Identity     | `users` (los roles son una columna de tipo arreglo), `outbox`, `inbox`                                     |
| Sales        | `customers`, `opportunities`, `opportunity_activities`, `quotations`, `quotation_items`, `reservations`, `sales`, `sellers` (copia de Identity), `outbox`, `inbox` |
| Motorcycle   | `brands`, `models`, `versions` (con las columnas `spec_*` de la ficha técnica), `units`, `outbox`, `inbox` |
| Workshop     | `service_orders`, `diagnoses`, `work_items`, `part_usages`, `observations`, `status_history`, `technicians`, `maintenance_records`, `motorcycles_ref`, `outbox`, `inbox` |
| Inventory    | `parts`, `stock_reservations`, `stock_movements`, `outbox`, `inbox`                                        |
| Notification | `notifications`, `notification_reads`, `contacts_ref`, `inbox_messages` (las plantillas de los avisos están en el código) |

En Identity y Workshop (.NET), `outbox` e `inbox` son las tablas `outbox_message`, `outbox_state` e
`inbox_state` de MassTransit; en Sales, Inventory y Motorcycle son `outbox_messages` e
`inbox_messages`, y Notification solo tiene `inbox_messages` porque no publica. Las tablas `*_ref` son **copias locales mínimas** de datos de otro servicio, actualizadas por eventos.
Por ejemplo, `motorcycles_ref` en Workshop guarda VIN o número de serie, marca, modelo, año, id y
nombre del propietario.

---

## 3. Mapa de contextos

Las flechas van del contexto que provee (upstream) al que consume (downstream).

```mermaid
flowchart LR
  idn["Identity<br/>genérico"]
  sal["Customer / Sales<br/>núcleo"]
  mot["Motorcycle<br/>núcleo"]
  wks["Workshop<br/>núcleo"]
  inv["Inventory<br/>soporte"]
  ntf["Notification<br/>genérico"]

  mot -->|"Customer / Supplier<br/>Sales consulta unidades y pide<br/>reservar, vender y entregar"| sal
  mot -->|"Published Language<br/>Workshop: Conformist + ACL<br/>copia local de la moto"| wks
  wks <-->|"Partnership<br/>saga de repuestos"| inv
  idn -->|"Open Host Service<br/>JWT y eventos de usuario"| wks
  sal -->|"Published Language"| ntf
  mot -->|"Published Language"| ntf
  wks -->|"Published Language"| ntf
  inv -->|"Published Language"| ntf
```

| Relación                | Qué significa en MotoFlow                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| Customer / Supplier     | Motorcycle provee la API y los comandos de unidades; Sales los usa y negocia lo que necesita.                   |
| Conformist + ACL        | Workshop acepta los eventos de Motorcycle tal como vienen, pero los traduce a su propio modelo (`MotorcycleRef`). |
| Partnership             | Workshop e Inventory evolucionan juntos la saga de repuestos.                                                   |
| Open Host Service       | Identity publica un protocolo estándar (JWT) que validan el Gateway y todos los servicios.                      |
| Published Language      | Los eventos de integración usan un formato común (sección 5) que Notification consume sin conocer los dominios. |

Regla que no se negocia: **un servicio nunca lee la base de datos de otro**. Si necesita un dato
ajeno, lo consulta por API o guarda una copia mínima actualizada por eventos.

---

## 4. Comunicación entre servicios

| Tipo                          | Cuándo se usa                                            | Ejemplo                                              | Medio                  |
| ----------------------------- | -------------------------------------------------------- | ---------------------------------------------------- | ---------------------- |
| Petición del usuario          | El personal lee o modifica datos                         | Web → Gateway → Workshop: crear orden                | HTTP + JWT             |
| Consulta interna (síncrona)   | Un servicio necesita un dato actual de otro para decidir | Sales consulta el precio de la unidad al cotizar     | HTTP en la red interna |
| Comando (asíncrono)           | Un servicio le pide a otro que haga algo                 | Sales → Motorcycle: `ReserveUnit`                    | RabbitMQ, cola directa |
| Evento de integración         | Un servicio avisa que algo ya pasó                       | Workshop publica `ServiceCompleted`                  | RabbitMQ, publicación  |

### 4.1 Cómo viaja un mensaje

```mermaid
flowchart LR
  subgraph prod["Servicio productor"]
    h1["Caso de uso"] --> tx1[("Una transacción:<br/>cambios del agregado<br/>+ fila en outbox")]
    tx1 --> pub["Publicador del outbox<br/>en segundo plano"]
  end

  ex{{"RabbitMQ<br/>exchange por tipo de mensaje"}}

  subgraph cons["Servicio consumidor"]
    q["Cola del servicio"] --> chk{"¿eventId ya está<br/>en inbox?"}
    chk -->|Sí| skip["Se ignora el duplicado"]
    chk -->|No| h2["Consumer → caso de uso"]
    h2 --> tx2[("Una transacción:<br/>cambios + inbox<br/>+ outbox si publica")]
  end

  dlq["Cola de error (DLQ)"]

  pub --> ex --> q
  q -.->|"falla tras 3 reintentos"| dlq
```

| Mecanismo        | Para qué                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------ |
| Outbox           | El evento se guarda en la misma transacción que el cambio de datos: nunca se pierde.        |
| Inbox            | El consumidor guarda los `eventId` procesados: un mensaje repetido no se aplica dos veces.  |
| Reintentos       | 3 reintentos con espera creciente ante fallos transitorios.                                 |
| Cola de error    | Los mensajes que siguen fallando quedan aparte para revisarlos sin bloquear la cola.        |

En los servicios .NET, MassTransit 8 trae outbox e inbox transaccionales sobre EF Core. Los
servicios en TypeScript, Python y Java implementan lo mismo con dos tablas propias: el caso de uso
escribe el mensaje en `outbox_messages` dentro de su transacción, un publicador lo manda cada segundo
con confirmación del broker, y cada consumidor registra el `eventId` en `inbox_messages` en la misma
transacción que sus cambios.

---

## 5. Mensajes de integración

### 5.1 Sobre común

Todos los mensajes que cruzan servicios usan el mismo sobre:

```json
{
  "eventId": "8f0c6a3e-2b7d-4c1e-9a55-0d2f3b8e7c41",
  "eventType": "MotorcycleSold",
  "occurredAt": "2026-11-07T14:00:00Z",
  "correlationId": "b1e9d0a4-7f3c-4a2b-8e6d-5c4f3a2b1e0d",
  "producer": "motorcycle-service",
  "version": 1,
  "payload": { "unitId": "…", "vin": "…", "saleId": "…", "customerId": "…" }
}
```

`correlationId` une todos los mensajes de una misma saga, así se puede seguir una venta completa en
los logs de todos los servicios. En el código, cada mensaje hereda de `IntegrationMessage`
(`shared/MotoFlow.Contracts`), que lleva `eventId`, `occurredAt`, `correlationId`, `producer` y
`version`; MassTransit agrega el tipo del mensaje en su propio sobre.

#### Cómo se ve en RabbitMQ (todos los lenguajes)

Los servicios no comparten lenguaje (.NET, TypeScript, Python y Java), así que el formato en el broker es
el contrato. Se usa el de MassTransit, porque los servicios .NET ya lo hablan:

| Pieza              | Formato                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------- |
| Exchange del tipo  | `MotoFlow.Contracts.<Contexto>:<Mensaje>`, fanout y durable. Ej.: `MotoFlow.Contracts.Sales:QuotationSent` |
| Cola del consumidor | `<servicio>-<consumidor-en-kebab>`, clásica y durable, con un exchange fanout del mismo nombre enlazado al del tipo. Ej.: `notification-quotation-sent` |
| Comandos           | Se envían a la cola del destinatario (`motorcycle-reserve-unit`, ver §5.2)                    |
| Cuerpo             | JSON en camelCase, `content-type: application/vnd.masstransit+json`: `{ "messageId", "correlationId", "messageType": ["urn:message:MotoFlow.Contracts.Sales:QuotationSent"], "message": { …campos del contrato, eventId, occurredAt, correlationId, producer, version } }` |
| Fechas y montos    | Fechas ISO 8601 en UTC; si llegan sin zona se leen como UTC. Montos como número JSON          |
| Error              | Tras 3 reintentos (0,5 s, 2 s y 5 s) el mensaje pasa a `<cola>_error`                       |

`shared/MotoFlow.Contracts` sigue siendo la referencia de los campos. Un servicio en otro lenguaje
copia solo los contratos que usa: `services/sales/src/application/contracts.ts`,
`services/inventory/src/application/contracts.ts`, `services/motorcycle/motorcycle/application/contracts.py`
y `services/notification/application/src/main/java/com/motoflow/contracts`.

### 5.2 Comandos (Sales → Motorcycle)

| Comando          | Qué pide                                    | Respuesta                                               |
| ---------------- | ------------------------------------------- | ------------------------------------------------------- |
| `ReserveUnit`    | Bloquear una unidad para una reserva        | `MotorcycleReserved` o `MotorcycleReservationRejected`  |
| `MarkUnitAsSold` | Marcar la unidad como vendida               | `MotorcycleSold`                                        |
| `DeliverUnit`    | Marcarla entregada y asignar el propietario | `OwnerAssigned`                                         |
| `ReleaseUnit`    | Devolver la unidad a DISPONIBLE             | `MotorcycleReleased`                                    |

### 5.3 Eventos de integración

Los eventos del PDF (`MotorcycleReserved`, `MotorcycleSold`, `ServiceOrderCreated`, `PartReserved`,
`ServiceCompleted`) están todos incluidos.

| Evento                          | Publica      | Consumen                      |
| ------------------------------- | ------------ | ----------------------------- |
| `UserRegistered`                | Identity     | Workshop, Sales               |
| `UserRoleChanged`               | Identity     | Workshop, Sales               |
| `UserDeactivated`               | Identity     | Workshop, Sales               |
| `ProspectRegistered`            | Sales        | Notification                  |
| `CustomerRegistered`            | Sales        | Notification                  |
| `CustomerContactUpdated`        | Sales        | Notification                  |
| `OpportunityAssigned`           | Sales        | Notification                  |
| `QuotationSent`                 | Sales        | Notification                  |
| `ReservationActivated`          | Sales        | Notification                  |
| `ReservationExpired`            | Sales        | Notification                  |
| `SaleConfirmed`                 | Sales        | Notification                  |
| `MotorcycleDelivered`           | Sales        | Notification                  |
| `SaleCancelled`                 | Sales        | Notification                  |
| `MotorcycleReserved`            | Motorcycle   | Sales                         |
| `MotorcycleReservationRejected` | Motorcycle   | Sales                         |
| `MotorcycleReleased`            | Motorcycle   | Sales                         |
| `MotorcycleSold`                | Motorcycle   | Sales                         |
| `OwnerAssigned`                 | Motorcycle   | Workshop, Sales               |
| `ServiceOrderCreated`           | Workshop     | Notification                  |
| `TechnicianAssigned`            | Workshop     | Notification                  |
| `ServiceOrderStatusChanged`     | Workshop     | Notification                  |
| `PartRequested`                 | Workshop     | Inventory                     |
| `ServiceCompleted`              | Workshop     | Inventory, Notification       |
| `ServiceOrderDelivered`         | Workshop     | Notification                  |
| `ServiceOrderCancelled`         | Workshop     | Inventory, Notification       |
| `PartReserved`                  | Inventory    | Workshop                      |
| `PartReservationPending`        | Inventory    | Workshop, Notification        |
| `PartConsumed`                  | Inventory    | Workshop                      |
| `PartReservationReleased`       | Inventory    | Workshop                      |
| `LowStockDetected`              | Inventory    | Notification                  |

`QuotationSent`, `ReservationActivated`, `ReservationExpired`, `SaleConfirmed`,
`MotorcycleDelivered` y `SaleCancelled` llevan `SellerId` y `SellerName`: el vendedor viaja con la
venta. `OpportunityAssigned` sale solo cuando la oportunidad queda a cargo de otra persona (la abre o
la reasigna el administrador) y genera un aviso interno para ese vendedor. Con `ReservationActivated`
y `ReservationExpired`, Notification avisa también al vendedor.

Los demás eventos del Event Storming (`QuotationCreated`, `OpportunityOpened`,
`OpportunityStageChanged`, `VersionSpecsUpdated`, `DiagnosisRegistered`,
`MaintenanceRecordAdded`, `UserPasswordChanged`, etc.) son **eventos de dominio**: se usan dentro de su servicio y no salen
por RabbitMQ.

---

## 6. Sagas

### 6.1 Saga de venta (orquestada por Sales)

Sales guarda el estado del proceso y le da órdenes a Motorcycle. Todas las llamadas del navegador
pasan por MotoFlow Web y por el Gateway; aquí se omiten para que el diagrama se lea mejor.

```mermaid
sequenceDiagram
  autonumber
  actor A as Asesor
  participant S as Sales
  participant M as Motorcycle
  participant N as Notification

  A->>S: Aceptar cotización
  S->>S: QuotationAccepted, reserva PENDIENTE
  S-)M: ReserveUnit
  alt Unidad DISPONIBLE
    M->>M: Unidad RESERVADA
    M-)S: MotorcycleReserved
    S->>S: Reserva ACTIVA, vence en 48 h
    S-)N: ReservationActivated
  else Unidad no disponible
    M-)S: MotorcycleReservationRejected
    S->>S: Reserva RECHAZADA
  end

  A->>S: Confirmar venta con pago simulado
  S->>S: PaymentSimulated y SaleConfirmed, reserva CONVERTIDA
  S-)M: MarkUnitAsSold
  S-)N: SaleConfirmed
  M->>M: Unidad VENDIDA
  M-)S: MotorcycleSold
  S->>S: Venta LISTA PARA ENTREGA

  A->>S: Registrar entrega
  S->>S: Venta ENTREGADA
  S-)M: DeliverUnit
  S-)N: MotorcycleDelivered
  M->>M: Unidad ENTREGADA con propietario
  M-)S: OwnerAssigned
  Note over M: Workshop también recibe OwnerAssigned

  opt Compensación: 48 h sin venta, reserva cancelada o venta cancelada
    S->>S: ReservationExpired, ReservationCancelled o SaleCancelled
    S-)M: ReleaseUnit
    M->>M: Unidad DISPONIBLE
    M-)S: MotorcycleReleased
  end
```

### 6.2 Saga de repuestos (coreografía entre Workshop e Inventory)

No hay un coordinador: cada servicio reacciona a los eventos del otro.

```mermaid
sequenceDiagram
  autonumber
  actor T as Técnico
  actor J as Jefe de taller
  participant W as Workshop
  participant I as Inventory
  participant N as Notification

  T->>W: Pedir repuesto y cantidad
  W-)I: PartRequested
  alt Hay disponible
    I->>I: Reserva ACTIVA, reservado aumenta
    I-)W: PartReserved
  else No alcanza el disponible
    I->>I: Reserva PENDIENTE, en cola
    I-)W: PartReservationPending
    I-)N: PartReservationPending
    W->>W: Orden EN ESPERA DE REPUESTO
    Note over I: El administrador repone stock
    I->>I: Atiende pendientes en orden de llegada
    I-)W: PartReserved
    W->>W: Orden vuelve a EN PROCESO
  end

  T->>W: Registrar cantidad usada
  T->>W: Enviar a control
  J->>W: Aprobar control
  W-)I: ServiceCompleted con cantidades usadas
  W-)N: ServiceCompleted
  I->>I: Descuenta lo usado y libera lo sobrante
  I-)W: PartConsumed y PartReservationReleased

  opt Compensación: la orden se cancela antes de CONTROL
    J->>W: Cancelar orden
    W-)I: ServiceOrderCancelled
    I->>I: Libera reservas activas y pendientes
    I-)W: PartReservationReleased
  end
```

---

## 7. Seguridad y autenticación

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant B as Navegador
  participant W as MotoFlow Web
  participant G as API Gateway
  participant I as Identity
  participant S as Servicio de negocio

  U->>B: Correo y contraseña
  B->>W: Server Action de inicio de sesión
  W->>G: POST /api/v1/auth/login
  G->>I: Ruta pública
  I->>I: Verifica la contraseña y firma el JWT con roles, vence en 8 h
  I-->>W: accessToken
  W-->>B: Cookie de sesión httpOnly, Secure, SameSite=Lax
  Note over B,W: El token nunca llega al JavaScript del navegador

  U->>B: Abre el módulo Taller
  B->>W: GET /taller con la cookie
  W->>G: GET /api/v1/service-orders con Authorization Bearer
  G->>G: Valida firma, vencimiento y rol de la ruta
  alt Token válido y rol permitido
    G->>S: Reenvía la petición
    S->>S: Revalida el rol en acciones sensibles
    S-->>W: 200 con los datos
    W-->>B: Página renderizada
  else Token vencido o ausente
    G-->>W: 401
    W-->>B: Redirige a /login
  else Rol sin permiso
    G-->>W: 403 con Problem Details
    W-->>B: Mensaje "No tienes permiso"
  end
```

| Decisión                         | Detalle                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Emisor del token                 | Identity firma el JWT con RS256. El Gateway y los servicios lo validan con la clave pública que Identity publica en `/.well-known/jwks.json`. |
| Contenido del token              | `sub` (id del usuario), nombre, correo y roles. Duración: 8 h (una jornada). Sin refresh token (extra).     |
| Dónde vive el token              | En una cookie `httpOnly` que solo lee el servidor de MotoFlow Web. El navegador nunca lo ve.                |
| Validación                       | El Gateway valida firma, vencimiento y rol por ruta. Cada servicio revalida el rol en las acciones sensibles. |
| Contraseñas                      | Hash con el `PasswordHasher` de ASP.NET Core (PBKDF2). Nunca se guardan en texto plano. Cada usuario cambia la suya (con la actual) y el administrador puede restablecer la de otro. |
| Intentos de inicio de sesión     | El Gateway limita `/api/v1/auth/login` y `/api/v1/auth/change-password` a 10 intentos por minuto por dirección del cliente (`RateLimiting:Login`); al pasarse responde `429 too_many_requests`. MotoFlow Web le reenvía la dirección del navegador en `X-Forwarded-For`. |
| Primer usuario                   | Sin datos de ejemplo (`Seed:DemoData=false`), Identity crea un solo administrador con `Seed:AdminEmail` y `Seed:AdminPassword`; si faltan, no arranca. |
| Documentación de la API          | OpenAPI y Scalar solo se publican con `OpenApi:Enabled=true` (desarrollo). En producción quedan apagados.   |
| Cabeceras del navegador          | MotoFlow Web envía `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y una CSP básica; Caddy agrega HSTS. La cookie de sesión es `Secure` salvo que se indique lo contrario. |
| Errores                          | Problem Details (RFC 9457) con un campo `code` estable, igual que la convención del frontend.               |

Límite conocido: como no hay refresh token ni lista de revocación, desactivar a un usuario o cambiarle
los roles surte efecto cuando vence su token (8 h como máximo; `Jwt:ExpirationHours` lo acorta).

### Roles

| Rol               | En la interfaz          | Puede                                                                                       |
| ----------------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| `Admin`           | Administrador           | Todo: usuarios y roles, catálogo, unidades, repuestos y stock                               |
| `Sales`           | Asesor comercial        | Prospectos, clientes, cotizaciones, reservas, ventas y entregas; catálogo en lectura        |
| `Receptionist`    | Recepcionista           | Registrar clientes y motos externas, crear y entregar órdenes, consultar motos e historial  |
| `Technician`      | Técnico                 | Sus órdenes: diagnóstico, trabajos, observaciones, pedido y uso de repuestos, enviar a control |
| `WorkshopManager` | Jefe de taller          | Asignar técnicos, aprobar o rechazar el control, cancelar órdenes, reponer stock, historial |

---

## 8. API Gateway

El Gateway enruta **por recurso**, no por servicio. MotoFlow Web llama a `/api/v1/customers` sin saber
qué servicio lo atiende; si mañana un recurso cambia de servicio, el frontend no se entera.

| Ruta                                                              | Servicio     | Roles que el Gateway deja pasar                       |
| ----------------------------------------------------------------- | ------------ | ----------------------------------------------------- |
| `/api/v1/auth/**`                                                 | Identity     | Público (inicio de sesión, con límite de intentos); el resto lo valida Identity |
| `/api/v1/users/**`                                                | Identity     | Admin                                                 |
| `/api/v1/customers/**`                                            | Sales        | Admin, Sales, Receptionist                            |
| `/api/v1/opportunities/**`, `/api/v1/quotations/**`, `/api/v1/reservations/**`, `/api/v1/sales/**`, `/api/v1/sellers/**` | Sales | Admin, Sales |
| `/api/v1/brands/**`, `/api/v1/models/**`                          | Motorcycle   | Todos los autenticados (escritura: Admin)             |
| `/api/v1/motorcycles/**`                                          | Motorcycle   | Todos los autenticados (detalle por acción en el servicio) |
| `/api/v1/service-orders/**`, `/api/v1/technicians/**`             | Workshop     | Admin, Receptionist, Technician, WorkshopManager      |
| `/api/v1/maintenance-records/**`                                  | Workshop     | Admin, Sales, Receptionist, Technician, WorkshopManager |
| `/api/v1/parts/**`                                                | Inventory    | Admin, Technician, WorkshopManager                    |
| `/api/v1/notifications/**`                                        | Notification | Todos los autenticados (cada uno ve las suyas)        |

El Gateway hace el control grueso (quién entra a qué recurso). El control fino (por ejemplo, que un
técnico solo modifique sus propias órdenes) lo hace cada servicio.

---

## 9. Panel "Resumen de operación"

El panel del mockup muestra datos de dos servicios. En lugar de crear un servicio de reportes, el
servidor de MotoFlow Web los pide en paralelo y los junta (patrón **API Composition**).

```mermaid
flowchart LR
  web["MotoFlow Web<br/>página Resumen"]
  gw["API Gateway"]
  s1["Sales<br/>GET /api/v1/sales/summary<br/>ventas del mes, motos entregadas"]
  s2["Workshop<br/>GET /api/v1/service-orders/summary<br/>órdenes activas, órdenes recientes"]

  web -->|"en paralelo"| gw
  gw --> s1
  gw --> s2
  s1 -->|"resumen comercial"| web
  s2 -->|"resumen del taller"| web
```

---

## 10. Arquitectura interna de cada microservicio

Todos los servicios siguen la misma plantilla: DDD + arquitectura limpia.

```mermaid
flowchart TB
  subgraph api["Api"]
    a1["Endpoints REST, autenticación,<br/>Problem Details, inyección de dependencias"]
  end
  subgraph app["Application"]
    b1["Comandos y sus handlers"]
    b2["Consultas y sus handlers"]
    b3["Validaciones · DTOs · puertos"]
  end
  subgraph dom["Domain"]
    c1["Agregados y entidades"]
    c2["Value objects: Vin, SerialNumber,<br/>Email, DocumentId, PartCode"]
    c3["Eventos de dominio"]
    c4["Interfaces de repositorio<br/>y servicios de dominio"]
  end
  subgraph infra["Infrastructure"]
    d1["EF Core 10 + PostgreSQL<br/>repositorios de escritura"]
    d2["Dapper<br/>consultas de lectura"]
    d3["MassTransit + RabbitMQ<br/>consumers, outbox, inbox"]
    d4["Clientes HTTP (ACL)<br/>y trabajos programados"]
  end

  api -->|depende de| app
  app -->|depende de| dom
  infra -.->|implementa los puertos de| app
  infra -.->|implementa los repositorios de| dom
```

**Regla de dependencias:** Api → Application → Domain. Infrastructure implementa las interfaces
definidas en Domain y Application, y la capa Api la registra al arrancar (inyección de
dependencias). El dominio no depende de nada externo: ni EF Core, ni RabbitMQ, ni ASP.NET.

```text
services/<servicio>/
├── src/
│   ├── MotoFlow.<Servicio>.Domain/          agregados, value objects, eventos, interfaces
│   ├── MotoFlow.<Servicio>.Application/     comandos, consultas, handlers, validaciones, DTOs
│   ├── MotoFlow.<Servicio>.Infrastructure/  EF Core, Dapper, MassTransit, clientes HTTP, jobs
│   └── MotoFlow.<Servicio>.Api/             endpoints, auth, Program.cs
└── tests/
    └── MotoFlow.<Servicio>.Tests/           pruebas de dominio con xUnit
```

Solo Identity y Workshop siguen esa estructura en .NET. Los otros cuatro servicios están en otros
lenguajes con las mismas cuatro capas; en cada uno, una prueba de arquitectura (o el compilador, con
los módulos de Maven) impide que el dominio o la aplicación dependan del framework o de la base:

| Capa             | Sales e Inventory (TypeScript + NestJS) | Motorcycle (Python + FastAPI) | Notification (Java + Spring Boot) |
| ---------------- | --------------------------------------- | ----------------------------- | --------------------------------- |
| Domain           | `src/domain/`: clases TypeScript sin decoradores | `motorcycle/domain/`: Python puro, patrón State para la unidad | `domain/`: sin Spring ni JPA |
| Application      | `src/application/`: casos de uso, políticas, puertos, contratos | `motorcycle/application/` | `application/` |
| Infrastructure   | TypeORM con `EntitySchema` sobre filas planas, SQL directo para leer, amqplib con outbox e inbox, migraciones SQL | SQLAlchemy con mapeo imperativo, SQL directo, aio-pika con outbox e inbox, Alembic, PDF con reportlab | JPA (`orm.xml`), JDBC, Spring AMQP con inbox, Flyway, SMTP |
| Api              | Controladores Nest, guard de JWT (jose), filtro de Problem Details | Rutas FastAPI, JWT (PyJWT), manejadores de Problem Details | Controladores, Spring Security, `@RestControllerAdvice` |

### 10.1 CQRS

CQRS ligero, sin Event Sourcing: comandos y consultas van por caminos distintos dentro de cada
servicio.

```mermaid
flowchart LR
  req["Petición HTTP"] --> ep["Endpoint"]
  ep -->|"POST · PUT · PATCH · DELETE"| ch["Command handler"]
  ep -->|"GET"| qh["Query handler"]
  ch --> ag["Agregado<br/>aplica las invariantes"]
  ag --> wdb[("Tablas de escritura<br/>+ outbox")]
  qh --> rdb[("Vistas y proyecciones<br/>de lectura")]
  rdb --> dto["DTO para la pantalla"]
```

| Servicio     | CQRS                                                                                   |
| ------------ | -------------------------------------------------------------------------------------- |
| Sales        | Sí: historial comercial del cliente, cotizaciones por estado, resumen de ventas         |
| Motorcycle   | Sí: catálogo y disponibilidad de unidades                                               |
| Workshop     | Sí: órdenes activas, carga por técnico, historial por VIN, resumen del taller           |
| Inventory    | Sí: disponibilidad y stock bajo                                                         |
| Identity     | No: CRUD simple                                                                         |
| Notification | No: CRUD simple                                                                         |

---

## 11. Módulos de MotoFlow Web

Una sola aplicación con menú por rol. La identidad visual se define después.

| Módulo         | Ruta              | Roles                                   | Servicios que usa              |
| -------------- | ----------------- | --------------------------------------- | ------------------------------ |
| Resumen        | `/`               | Todos                                   | Sales, Workshop                |
| Clientes       | `/clientes`       | Admin, Sales, Receptionist              | Sales, Motorcycle, Workshop    |
| Ventas         | `/ventas` (oportunidades, cotizaciones, reservas, ventas y vendedores) | Admin, Sales | Sales, Motorcycle |
| Catálogo       | `/catalogo` (con la ficha técnica y su PDF) | Todos (edición: Admin) | Motorcycle                     |
| Taller         | `/taller`         | Admin, Receptionist, Technician, WorkshopManager | Workshop, Inventory   |
| Repuestos      | `/repuestos`      | Admin, Technician, WorkshopManager      | Inventory                      |
| Notificaciones | `/notificaciones` | Todos                                   | Notification                   |
| Administración | `/administracion` | Admin                                   | Identity                       |
| Mi cuenta      | `/cuenta`         | Todos                                   | Identity                       |

---

## 12. Patrones de diseño

| Patrón                  | Problema                                                                | Dónde está                                              |
| ----------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------- |
| State                   | Las transiciones válidas se dispersan en `if` por todo el código         | `ServiceOrderState` y `UnitState`: una clase por estado |
| Repository              | El dominio no debe conocer la base de datos                              | Un repositorio por agregado, en todos los servicios     |
| Factory                 | Crear un objeto válido requiere varias reglas a la vez                   | `Quotation.Create`, `ServiceOrder.Create`, `MaintenanceRecord.FromDeliveredOrder` |
| Strategy                | Reglas intercambiables sin tocar el núcleo                               | Descuentos de la cotización (`Discount`) y método del pago simulado (`IPaymentMethodStrategy`) |
| Domain Service          | Una regla que no cabe en un solo agregado                                | `TechnicianWorkloadPolicy`: límite de 3 órdenes por técnico (R19) |
| Mediator                | Desacoplar los endpoints de los casos de uso                             | MediatR en la capa Application                          |
| Observer / Pub-Sub      | Un servicio avisa sin saber quién escucha                                | Eventos de integración por RabbitMQ                     |
| Transactional Outbox / Inbox | Consistencia entre la base de datos y el broker; mensajes duplicados | Todos los servicios que publican o consumen            |
| Saga                    | Una operación que abarca varios servicios necesita compensación          | Venta (orquestada) y repuestos (coreografía)            |
| API Gateway             | Un solo punto de entrada y de autenticación                              | YARP                                                    |
| Backend for Frontend    | El navegador no debe ver tokens ni llamar a muchos servicios             | Servidor de MotoFlow Web                                |
| API Composition         | Una pantalla necesita datos de varios servicios                          | Panel "Resumen de operación"                            |
| Adapter / ACL           | El modelo de otro servicio no debe contaminar el propio                  | `MotorcycleCatalogClient` en Sales; `MotorcycleRef` en Workshop; traductores de eventos de dominio a eventos de integración |
| Snapshot                | Un precio o dato ajeno puede cambiar después                             | La cotización guarda los datos y el precio de la unidad |

En la defensa, cada patrón se explica como "problema → patrón → dónde está en el código".

---

## 13. Stack tecnológico

| Capa                 | Tecnología                                                                  |
| -------------------- | --------------------------------------------------------------------------- |
| Backend              | .NET 10 (LTS) con ASP.NET Core en Identity y Workshop; TypeScript 6 con NestJS 12 sobre Node 24 en Sales e Inventory; Python 3.13 con FastAPI en Motorcycle; Java 21 (LTS) con Spring Boot 4.1 en Notification |
| Casos de uso         | .NET: MediatR 12.x (licencia Apache 2.0) y FluentValidation; en los demás, clases de servicio con validadores propios |
| Escritura            | EF Core 10 con Npgsql; TypeORM 1.1 (migraciones SQL); SQLAlchemy 2.1 con asyncpg (Alembic); JPA con Hibernate 7 (Flyway) |
| Lectura              | SQL directo en todos: Dapper, `query()` de TypeORM, `text()` de SQLAlchemy y JDBC de Spring |
| Mensajería           | RabbitMQ 4. .NET con MassTransit 8 (outbox e inbox sobre EF Core); TypeScript con amqplib, Python con aio-pika y Java con Spring AMQP, todos con el mismo formato (§5.1) y outbox e inbox propios |
| API Gateway          | YARP 2                                                                      |
| Base de datos        | PostgreSQL 17, una base por servicio                                        |
| Correo               | Mailpit (simulado) en desarrollo; SMTP con STARTTLS en producción           |
| Frontend             | Next.js 16, React 19, TypeScript, Tailwind CSS 4                            |
| Documentación de API | OpenAPI por servicio (Scalar en .NET, Swagger en NestJS, FastAPI y springdoc) |
| Pruebas              | xUnit (.NET), Vitest (Sales, Inventory y frontend, con Testing Library), pytest (Motorcycle), JUnit 5 (Notification) |
| Contenedores         | Docker y Docker Compose; Caddy como proxy HTTPS en producción               |

MassTransit 9 y MediatR 13 pasaron a licencia comercial; por eso se fijan las versiones 8 y 12, que
siguen siendo libres. La ficha técnica en PDF pasó de QuestPDF a reportlab (licencia BSD) junto con
Motorcycle.
