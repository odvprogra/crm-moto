# MotoFlow

Plataforma de venta y servicio técnico de motocicletas (Proyecto 05, Ingeniería Web 3). Una
aplicación web en Next.js habla con un API Gateway, detrás del cual hay seis microservicios, cada
uno con su propia base de datos, que se comunican por eventos en RabbitMQ. Los servicios no
comparten lenguaje: Identity y Workshop están en .NET 10, Sales e Inventory en TypeScript (NestJS),
Motorcycle en Python (FastAPI) y Notification en Java 21 (Spring Boot). Todos hablan el mismo formato
de mensajes (ver [Diagrama_Arquitectura.md §5.1](Diagrama_Arquitectura.md)).

La definición del sistema está en [Proyecto.md](Proyecto.md), con el
[Event Storming](Event_Storming.md), el [diagrama de arquitectura](Diagrama_Arquitectura.md) y el
[diagrama de despliegue](Diagrama_Despliegue.md).

## Estructura

```text
MotoFlow.slnx                 Solución con los proyectos .NET
Directory.Build.props         net10.0, nullable, versión de C#
Directory.Packages.props      Versiones de NuGet en un solo lugar
docker-compose.yml            Base común de los contenedores (sin puertos ni datos de ejemplo)
docker-compose.override.yml   Desarrollo y demo: se suma solo con `docker compose up`
docker-compose.prod.yml       Producción: HTTPS con Caddy, secretos obligatorios, SMTP real
.env.example                  Variables de desarrollo (.env.production.example para producción)
infra/
  caddy/Caddyfile             Proxy HTTPS de producción
  docker/service.Dockerfile   Imagen común de los servicios .NET (dos etapas, healthcheck)
  postgres/init.sql           Crea las 6 bases y sus usuarios con las contraseñas del .env
web/      MotoFlow Web (Next.js 16): ver su AGENTS.md y su docs/
gateway/MotoFlow.Gateway      API Gateway (YARP): JWT, roles por ruta, enrutamiento
shared/
  MotoFlow.Contracts          Mensajes de integración (solo datos, sin lógica)
  MotoFlow.BuildingBlocks.*   Piezas técnicas comunes: agregados, outbox, Problem Details, JWT
services/<servicio>/           Identity y Workshop (.NET 10):
  src/MotoFlow.<S>.Domain          Agregados, value objects, eventos de dominio, reglas
  src/MotoFlow.<S>.Application     Comandos, consultas, validaciones, puertos
  src/MotoFlow.<S>.Infrastructure  EF Core, Dapper, MassTransit, consumidores, migraciones
  src/MotoFlow.<S>.Api             Endpoints REST y arranque
  tests/MotoFlow.<S>.Tests         Pruebas de dominio (xUnit)
```

Los servicios en otros lenguajes repiten las mismas capas (domain, application, infrastructure, api)
y cada uno tiene su propio Dockerfile:

```text
services/sales/, services/inventory/     TypeScript + NestJS 12 (Node 24)
  src/domain/          Agregados y reglas en TypeScript puro
  src/application/     Casos de uso, puertos, políticas y copia de los contratos que usa
  src/infrastructure/  TypeORM para escribir, SQL directo para leer, RabbitMQ con outbox e inbox
  src/api/             Controladores Nest, JWT, Problem Details y arranque
  migrations/          Migraciones SQL (V1__..., V2__...)
services/motorcycle/                     Python 3.13 + FastAPI
  motorcycle/domain/   Agregados y máquina de estados de la unidad, sin dependencias
  motorcycle/application/  Casos de uso, puertos y contratos
  motorcycle/infrastructure/  SQLAlchemy (mapeo imperativo), SQL directo, aio-pika, PDF con reportlab
  motorcycle/api/      Rutas FastAPI, JWT, Problem Details
  migrations/          Alembic
services/notification/                   Java 21 + Spring Boot 4.1, módulos Maven
  domain/ application/ infrastructure/ api/   JPA (orm.xml), JDBC, Spring AMQP, SMTP, Flyway
```

| Servicio     | Carpeta                 | Tecnología             | Puerto local | Base de datos     |
| ------------ | ----------------------- | ---------------------- | ------------ | ----------------- |
| Web          | `web` | Next.js 16           | 3000         | —                 |
| Gateway      | `gateway/`              | .NET 10 (YARP)         | 8080         | —                 |
| Identity     | `services/identity`     | .NET 10                | 5101         | `identity_db`     |
| Sales        | `services/sales`        | TypeScript + NestJS    | 5102         | `sales_db`        |
| Motorcycle   | `services/motorcycle`   | Python + FastAPI       | 5103         | `motorcycle_db`   |
| Workshop     | `services/workshop`     | .NET 10                | 5104         | `workshop_db`     |
| Inventory    | `services/inventory`    | TypeScript + NestJS    | 5105         | `inventory_db`    |
| Notification | `services/notification` | Java 21 + Spring Boot  | 5106         | `notification_db` |

## Levantar todo

Requisitos: Docker Desktop.

```bash
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env
docker compose up --build -d
```

El `.env` es obligatorio: ahí están las contraseñas de las bases y del broker, y si falta una
variable `docker compose` se detiene y dice cuál. Este es el entorno de **desarrollo y demo**; para
un servidor real, ver [Producción](#producción).

| Qué                         | Dirección                                    |
| --------------------------- | -------------------------------------------- |
| **MotoFlow Web**            | **http://localhost:3000**                    |
| API Gateway                 | http://localhost:8080                        |
| Documentación de un servicio | http://localhost:5101/scalar (5101 a 5106)  |
| Consola de RabbitMQ         | http://localhost:15672 (`motoflow` / `motoflow`) |
| Correos simulados (Mailpit) | http://localhost:8025                        |

Cada servicio aplica sus migraciones al arrancar y, en este entorno, carga datos de ejemplo:
usuarios, catálogo de motos con unidades y repuestos.

### Usuarios de demo

Contraseña de todos: `MotoFlow2026!` (variable `DEMO_PASSWORD`).

| Correo                    | Rol               |
| ------------------------- | ----------------- |
| `admin@motoflow.local`    | `Admin`           |
| `asesor@motoflow.local`   | `Sales`           |
| `recepcion@motoflow.local`| `Receptionist`    |
| `tecnico@motoflow.local`  | `Technician`      |
| `tecnico2@motoflow.local` | `Technician`      |
| `jefe@motoflow.local`     | `WorkshopManager` |

## Producción

El mismo sistema se despliega en un servidor Linux con Docker sumando `docker-compose.prod.yml` a la
base. Queda detrás de Caddy con HTTPS automático y solo publica los puertos 80 y 443.

```bash
cp .env.production.example .env
# editar .env: dominio, primer administrador, SMTP y un secreto por variable (openssl rand -hex 24)
docker compose up --build -d
```

| Qué cambia                  | En producción                                                             |
| --------------------------- | ------------------------------------------------------------------------- |
| Entrada                     | `https://<SITE_ADDRESS>`; el Gateway, los servicios y la base no se publican |
| Secretos                    | Todos salen del `.env` del servidor; no hay valores por defecto           |
| Usuarios                    | Sin datos de ejemplo: se crea un administrador con `ADMIN_EMAIL` y `ADMIN_PASSWORD` |
| Documentación OpenAPI       | Apagada                                                                   |
| Correo                      | Servidor SMTP real (`SMTP_*`)                                             |
| Inicio de sesión            | 10 intentos por minuto por dirección; cookie `Secure` y HSTS              |

El paso a paso, las copias de seguridad, la operación y los límites conocidos están en
[Diagrama_Despliegue.md](Diagrama_Despliegue.md#9-producción).

## Desarrollo sin Docker

Con PostgreSQL, RabbitMQ y Mailpit levantados (`docker compose up -d postgres rabbitmq mailpit`):

```bash
dotnet build MotoFlow.slnx
dotnet test MotoFlow.slnx
dotnet run --project services/identity/src/MotoFlow.Identity.Api --urls http://localhost:5101
```

Cada `appsettings.json` ya apunta a `localhost` con los puertos de la tabla y trae la configuración
de desarrollo (`Seed:DemoData` y `OpenApi:Enabled` en `true`). Los archivos de compose la reemplazan
por variables de entorno. Los servicios en TypeScript, Python y Java leen las mismas variables
(`Database__Host`, `RabbitMq__Host`, `Jwt__Authority`, `Seed__DemoData`...) y, si faltan, usan
`localhost`: `npm run build && npm start`, `python -m motorcycle.api` o
`mvn -f services/notification/pom.xml package -DskipTests` y luego
`java -jar services/notification/api/target/notification-service.jar`.

Para agregar una migración después de cambiar el modelo de un servicio:

```bash
dotnet tool restore
dotnet ef migrations add <Nombre> -p services/sales/src/MotoFlow.Sales.Infrastructure -o Migrations
```

## Contrato de la API

Todo pasa por el Gateway en `http://localhost:8080` con `Authorization: Bearer <token>` (salvo el
login).

- **Listas paginadas:** `?page=0&size=20` (máximo 100) y responden
  `{ items, page, size, totalItems, totalPages }`.
- **Errores:** Problem Details (RFC 9457) con un `code` estable y, en validaciones, `errors[]` con
  `{ field, message }`.
- **Límite de intentos:** el login y el cambio de contraseña aceptan 10 peticiones por minuto por
  dirección del cliente; después responden `429` con `code: too_many_requests` y `Retry-After`.
- **Estados:** en `snake_case` (`in_progress`, `waiting_for_parts`).
- **Fechas y montos:** fechas en ISO-8601 UTC y montos en bolivianos con dos decimales.

### Identity

| Método | Ruta                               | Roles  | Qué hace                         |
| ------ | ---------------------------------- | ------ | -------------------------------- |
| POST   | `/api/v1/auth/login`               | Público | Devuelve `accessToken` (8 h) y el usuario |
| GET    | `/api/v1/auth/me`                  | Todos  | Usuario actual                   |
| POST   | `/api/v1/auth/change-password`     | Todos  | Cambia la contraseña propia (`currentPassword`, `newPassword`) |
| GET    | `/api/v1/users`                    | Admin  | Lista (`search`)                 |
| POST   | `/api/v1/users`                    | Admin  | Crea usuario con roles           |
| PUT    | `/api/v1/users/{id}/roles`         | Admin  | Cambia roles                     |
| POST   | `/api/v1/users/{id}/reset-password` | Admin | Fija una contraseña nueva (`newPassword`) |
| POST   | `/api/v1/users/{id}/deactivate`    | Admin  | Desactiva                        |

La contraseña tiene al menos 8 caracteres. Si la actual no coincide, `change-password` responde
`422 user.current_password_invalid`.

### Sales

| Método | Ruta                                 | Roles                      | Qué hace                                  |
| ------ | ------------------------------------ | -------------------------- | ----------------------------------------- |
| GET    | `/api/v1/customers`                  | Admin, Sales, Receptionist | Lista (`search`, `type=prospect\|customer`) |
| POST   | `/api/v1/customers`                  | Admin, Sales, Receptionist | Registra cliente (con CI o NIT)           |
| POST   | `/api/v1/customers/prospects`        | Admin, Sales               | Registra prospecto                        |
| GET    | `/api/v1/customers/{id}`             | Admin, Sales, Receptionist | Detalle                                   |
| GET    | `/api/v1/customers/{id}/history`     | Admin, Sales, Receptionist | Historial comercial                       |
| PATCH  | `/api/v1/customers/{id}`             | Admin, Sales, Receptionist | Actualiza contacto                        |
| POST   | `/api/v1/customers/{id}/convert`     | Admin, Sales               | Convierte prospecto en cliente            |
| GET    | `/api/v1/opportunities`              | Admin, Sales               | Lista (`stage`, `sellerId`, `customerId`, `open=true`, `search`) |
| GET    | `/api/v1/opportunities/pipeline`     | Admin, Sales               | Cantidad y presupuesto por etapa (`sellerId`) |
| POST   | `/api/v1/opportunities`              | Admin, Sales               | Abre oportunidad (`customerId`, `source`, `interest`, `budget`, `paymentPreference`, `sellerId` solo Admin) |
| GET    | `/api/v1/opportunities/{id}`         | Admin, Sales               | Detalle con actividades y cotizaciones    |
| PATCH  | `/api/v1/opportunities/{id}`         | Admin, Sales               | Actualiza canal, interés, presupuesto y forma de pago |
| POST   | `/api/v1/opportunities/{id}/stage`   | Admin, Sales               | Cambia de etapa (`stage`)                 |
| POST   | `/api/v1/opportunities/{id}/activities` | Admin, Sales            | Registra actividad (`type`, `notes`, `occurredAt`) |
| POST   | `/api/v1/opportunities/{id}/reassign` | Admin                     | Reasigna el vendedor (`sellerId`)         |
| POST   | `/api/v1/opportunities/{id}/lose`    | Admin, Sales               | La marca perdida (`reason`)               |
| GET    | `/api/v1/sellers`                    | Admin, Sales               | Vendedores con sus resultados del mes (`includeInactive`) |
| GET    | `/api/v1/quotations`                 | Admin, Sales               | Lista (`status`, `customerId`, `sellerId`, `opportunityId`, `search`) |
| POST   | `/api/v1/quotations`                 | Admin, Sales               | Crea cotización (`unitId`, `items`, `discount`, `opportunityId`, `sellerId` solo Admin) |
| GET    | `/api/v1/quotations/{id}`            | Admin, Sales               | Detalle con ítems                         |
| POST   | `/api/v1/quotations/{id}/send`       | Admin, Sales               | La envía al cliente                       |
| POST   | `/api/v1/quotations/{id}/accept`     | Admin, Sales               | La acepta y reserva la unidad             |
| POST   | `/api/v1/quotations/{id}/reject`     | Admin, Sales               | La rechaza                                |
| GET    | `/api/v1/reservations`               | Admin, Sales               | Lista (`status`, `customerId`, `sellerId`) |
| GET    | `/api/v1/reservations/{id}`          | Admin, Sales               | Detalle (estado `pending` → `active`)     |
| POST   | `/api/v1/reservations/{id}/cancel`   | Admin, Sales               | Cancela y libera la unidad                |
| GET    | `/api/v1/sales`                      | Admin, Sales               | Lista (`status`, `customerId`, `sellerId`, `search`) |
| GET    | `/api/v1/sales/summary`              | Admin, Sales               | Ventas del mes, entregas, reservas activas, oportunidades abiertas (`sellerId`) |
| POST   | `/api/v1/sales`                      | Admin, Sales               | Confirma la venta con pago simulado       |
| GET    | `/api/v1/sales/{id}`                 | Admin, Sales               | Detalle                                   |
| POST   | `/api/v1/sales/{id}/deliver`         | Admin, Sales               | Registra la entrega                       |
| POST   | `/api/v1/sales/{id}/cancel`          | Admin, Sales               | Cancela con motivo                        |

Pago simulado (`paymentMethod`): `cash`, `transfer` (exige `paymentReference`) o `card` (los 4
últimos dígitos; `0000` se rechaza para probar el error).

**Vendedor.** Cotizaciones, reservas y ventas devuelven `seller: { id, name }` y `opportunityId`. El
vendedor es quien abre la oportunidad o crea la cotización; solo el administrador puede elegir otro
(`sellerId`). Una cotización creada desde una oportunidad hereda su vendedor, y la reserva y la
venta lo copian de la cotización.

**Oportunidades.** Etapas (`stage`): `new`, `contacted`, `qualified`, `test_drive`, `quoted`,
`negotiation`, `won`, `lost`. A mano solo se elige `new`, `contacted`, `qualified`, `test_drive` y
`negotiation` (esta última exige una cotización); `quoted` la pone la primera cotización, `won` la
venta confirmada y `lost` el endpoint `lose`. Canales (`source`): `walk_in`, `phone`, `whatsapp`,
`social_media`, `website`, `referral`, `event`, `other`. Forma de pago (`paymentPreference`):
`undecided`, `cash`, `financing`. Actividades (`type`): `call`, `whatsapp`, `email`, `visit`,
`test_drive`, `note`. Errores propios: `opportunity.closed`, `opportunity.stage_not_manual`,
`opportunity.quotation_required`, `opportunity.already_quoted`, `opportunity.activity_in_future`,
`opportunity.lost_reason_required`, `quotation.opportunity_invalid`, `seller.assign_forbidden`,
`seller.not_found`, `seller.inactive`.

### Motorcycle

| Método | Ruta                                       | Roles                 | Qué hace                              |
| ------ | ------------------------------------------ | --------------------- | ------------------------------------- |
| GET    | `/api/v1/brands`                           | Todos                 | Marcas                                |
| POST   | `/api/v1/brands`                           | Admin                 | Crea marca                            |
| GET    | `/api/v1/models`                           | Todos                 | Modelos con versiones (`brandId`)     |
| POST   | `/api/v1/models`                           | Admin                 | Crea modelo                           |
| POST   | `/api/v1/models/{id}/versions`             | Admin                 | Agrega versión                        |
| PUT    | `/api/v1/models/{id}/versions/{versionId}/specs` | Admin           | Guarda la ficha técnica de la versión |
| GET    | `/api/v1/models/{id}/versions/{versionId}/datasheet` | Todos       | Ficha técnica de la versión (JSON)    |
| GET    | `/api/v1/models/{id}/versions/{versionId}/datasheet.pdf` | Todos   | Ficha técnica de la versión en PDF    |
| GET    | `/api/v1/motorcycles`                      | Todos                 | Unidades (`status`, `origin`, `versionId`, `ownerId`, `search`) |
| GET    | `/api/v1/motorcycles/availability`         | Todos                 | Disponibles por versión               |
| GET    | `/api/v1/motorcycles/{id}`                 | Todos                 | Detalle                               |
| GET    | `/api/v1/motorcycles/{id}/datasheet`       | Todos                 | Ficha técnica de la unidad (JSON)     |
| GET    | `/api/v1/motorcycles/{id}/datasheet.pdf`   | Todos                 | Ficha técnica de la unidad en PDF (`motorcycle.datasheet_unavailable` si es externa) |
| GET    | `/api/v1/motorcycles/by-identifier/{vin}`  | Todos                 | Busca por VIN o número de serie       |
| POST   | `/api/v1/motorcycles`                      | Admin                 | Registra unidad de la concesionaria   |
| POST   | `/api/v1/motorcycles/external`             | Admin, Receptionist   | Registra moto externa con propietario |

### Workshop

| Método | Ruta                                                  | Roles                         | Qué hace                          |
| ------ | ----------------------------------------------------- | ----------------------------- | --------------------------------- |
| GET    | `/api/v1/service-orders`                              | Personal de taller            | Lista (`status`, `technicianId`, `active`, `search`) |
| GET    | `/api/v1/service-orders/summary`                      | Personal de taller            | Órdenes activas y recientes       |
| GET    | `/api/v1/service-orders/eligible-motorcycles`         | Personal de taller            | Motos que el taller ya conoce     |
| POST   | `/api/v1/service-orders`                              | Admin, Receptionist           | Crea orden (`motorcycleId`, `reason`, `mileageKm`) |
| GET    | `/api/v1/service-orders/{id}`                         | Personal de taller            | Detalle completo                  |
| POST   | `/api/v1/service-orders/{id}/assign-technician`       | Admin, WorkshopManager        | Asigna técnico (→ DIAGNÓSTICO)    |
| POST   | `/api/v1/service-orders/{id}/diagnosis`               | Técnico asignado, jefe, admin | Registra diagnóstico              |
| POST   | `/api/v1/service-orders/{id}/start`                   | Técnico asignado, jefe, admin | → EN PROCESO (máximo 3 por técnico) |
| POST   | `/api/v1/service-orders/{id}/work-items`              | Técnico asignado, jefe, admin | Agrega trabajo y mano de obra     |
| POST   | `/api/v1/service-orders/{id}/observations`            | Personal de taller            | Agrega observación                |
| POST   | `/api/v1/service-orders/{id}/parts`                   | Técnico asignado, jefe, admin | Pide repuesto                     |
| POST   | `/api/v1/service-orders/{id}/parts/{usageId}/usage`   | Técnico asignado, jefe, admin | Registra cantidad usada           |
| POST   | `/api/v1/service-orders/{id}/send-to-quality-control` | Técnico asignado, jefe, admin | → CONTROL                         |
| POST   | `/api/v1/service-orders/{id}/approve-quality-control` | Admin, WorkshopManager        | → LISTA                           |
| POST   | `/api/v1/service-orders/{id}/reject-quality-control`  | Admin, WorkshopManager        | → EN PROCESO con notas            |
| POST   | `/api/v1/service-orders/{id}/deliver`                 | Admin, Receptionist           | → ENTREGADA y agrega al historial |
| POST   | `/api/v1/service-orders/{id}/cancel`                  | Admin, WorkshopManager        | → CANCELADA (antes de CONTROL)    |
| GET    | `/api/v1/technicians`                                 | Personal de taller            | Técnicos con su carga             |
| GET    | `/api/v1/maintenance-records`                         | Todos                         | Historial (`identifier` o `motorcycleId`) |

### Inventory

| Método | Ruta                              | Roles                              | Qué hace                         |
| ------ | --------------------------------- | ---------------------------------- | -------------------------------- |
| GET    | `/api/v1/parts`                   | Admin, Technician, WorkshopManager | Lista (`search`, `lowStock=true`) |
| GET    | `/api/v1/parts/{id}`              | Admin, Technician, WorkshopManager | Detalle, reservas y movimientos  |
| POST   | `/api/v1/parts`                   | Admin                              | Registra repuesto                |
| PATCH  | `/api/v1/parts/{id}`              | Admin                              | Nombre, precio y mínimo          |
| POST   | `/api/v1/parts/{id}/replenish`    | Admin, WorkshopManager             | Repone stock y atiende pendientes |

### Notification

| Método | Ruta                               | Roles  | Qué hace                               |
| ------ | ---------------------------------- | ------ | -------------------------------------- |
| GET    | `/api/v1/notifications`            | Todos  | Avisos internos del usuario (`unreadOnly`) |
| POST   | `/api/v1/notifications/{id}/read`  | Todos  | Marca como leído                       |
| GET    | `/api/v1/notifications/sent`       | Admin  | Registro de correos y avisos (`channel`, `status`, `customerId`) |

## Escenario de demo

1. El asesor registra un cliente y cotiza una unidad disponible.
2. Acepta la cotización: la reserva pasa de `pending` a `active` cuando Motorcycle bloquea la unidad.
3. Confirma la venta con pago simulado; la venta pasa a `ready_for_delivery` cuando la unidad figura
   como vendida.
4. Registra la entrega: Motorcycle asigna el propietario y Workshop recibe la moto.
5. Recepción crea una orden de servicio; el jefe asigna técnico; el técnico diagnostica, inicia,
   pide un repuesto, registra el trabajo y lo envía a control.
6. El jefe aprueba el control (Inventory descuenta el repuesto) y recepción entrega la moto.
7. El historial por VIN muestra el servicio y Mailpit muestra los correos de cada paso.

## Pruebas

```bash
dotnet test MotoFlow.slnx                       # Identity y Workshop (.NET)
mvn -f services/notification/pom.xml test       # Notification (Java 21 y Maven)
cd services/sales && npm ci && npm test         # Sales (TypeScript); igual en services/inventory
cd services/motorcycle && python -m pytest      # Motorcycle (Python; dependencias en pyproject.toml)
```

Con el sistema levantado hay dos pruebas de punta a punta:

- `python tests/e2e/flujo_demo.py` recorre el escenario de demo contra el Gateway (56 verificaciones:
  sagas, compensaciones, permisos, contraseñas, historial y correos).
- `cd tests/e2e && npm install && npm run ui` hace lo mismo en un navegador real usando el Chrome
  instalado (27 verificaciones: los cinco roles completan sus formularios, más la vista de celular).
  Deja capturas en `tests/e2e/capturas/`.

Las dos corren contra el entorno de desarrollo, que es el que tiene los usuarios de ejemplo. Cada
corrida registra su propia unidad, así que se pueden repetir sin reiniciar los datos.

El frontend tiene sus propias pruebas: `cd web && npm test`.

### Datos de prueba

Para probar a mano con un escenario completo (no solo lo que crean los seeders), sobre una base
recién creada:

```bash
docker compose down -v && docker compose up -d
python tests/datos/cargar_datos.py
```

Todo entra por el Gateway con el rol de cada paso, así que los datos cumplen las reglas de negocio y
las sagas se completan entre servicios. Corre una sola vez: si ya encuentra sus clientes, no hace
nada. Deja:

- Un segundo vendedor, `asesor2@motoflow.local` (Diego Salazar Rivas, misma contraseña de demo).
- Catálogo con 10 versiones (se suman Bajaj, Suzuki, FZ-S, Navi y Ninja 400 KRT, con ficha
  técnica) y 35 unidades, algunas de 2025 con precio rebajado.
- 17 clientes (2 empresas con NIT) y 6 prospectos, uno convertido a cliente durante la carga.
- 23 oportunidades en todas las etapas: 9 ganadas (7 entregadas y 2 listas para entrega), una
  reserva activa, una reserva cancelada, una venta cancelada, cotizaciones en borrador, enviadas y
  rechazadas, y pérdidas con motivo.
- 9 motos externas y 12 órdenes de taller en todos los estados, con 3 en el historial de
  mantenimiento, un rechazo de control de calidad y una orden esperando un repuesto agotado
  (`LLA-TRA-17`).

Todas las fechas quedan en el día de la carga: la API no permite fechar operaciones en el pasado.

Cubren las reglas de negocio de cada dominio: transiciones de la unidad y de la orden, totales y
descuentos de la cotización, vencimiento de reservas, reservas de repuestos todo-o-nada, límite de
órdenes por técnico y notificaciones.
