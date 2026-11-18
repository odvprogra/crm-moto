# MotoFlow

Plataforma de venta y servicio técnico de motocicletas (Proyecto 05, Ingeniería Web 3). Una
aplicación web en Next.js habla con un API Gateway, detrás del cual hay seis microservicios en
.NET 10, cada uno con su propia base de datos, que se comunican por eventos en RabbitMQ.

La definición del sistema está en [Proyecto.md](Proyecto.md), con el
[Event Storming](Event_Storming.md), el [diagrama de arquitectura](Diagrama_Arquitectura.md) y el
[diagrama de despliegue](Diagrama_Despliegue.md).

## Estructura

```text
MotoFlow.slnx                 Solución con los 36 proyectos
Directory.Build.props         net10.0, nullable, versión de C#
Directory.Packages.props      Versiones de NuGet en un solo lugar
docker-compose.yml            Base común de los contenedores (sin puertos ni datos de ejemplo)
docker-compose.override.yml   Desarrollo y demo: se suma solo con `docker compose up`
docker-compose.prod.yml       Producción: HTTPS con Caddy, secretos obligatorios, SMTP real
.env.example                  Variables de desarrollo (.env.production.example para producción)
infra/
  caddy/Caddyfile             Proxy HTTPS de producción
  docker/service.Dockerfile   Imagen común de los servicios (.NET 10, dos etapas, healthcheck)
  postgres/init.sql           Crea las 6 bases y sus usuarios con las contraseñas del .env
motos-crm-frontend-main/      MotoFlow Web (Next.js 16): ver su AGENTS.md y su docs/
gateway/MotoFlow.Gateway      API Gateway (YARP): JWT, roles por ruta, enrutamiento
shared/
  MotoFlow.Contracts          Mensajes de integración (solo datos, sin lógica)
  MotoFlow.BuildingBlocks.*   Piezas técnicas comunes: agregados, outbox, Problem Details, JWT
services/<servicio>/
  src/MotoFlow.<S>.Domain          Agregados, value objects, eventos de dominio, reglas
  src/MotoFlow.<S>.Application     Comandos, consultas, validaciones, puertos
  src/MotoFlow.<S>.Infrastructure  EF Core, Dapper, MassTransit, consumidores, migraciones
  src/MotoFlow.<S>.Api             Endpoints REST y arranque
  tests/MotoFlow.<S>.Tests         Pruebas de dominio (xUnit)
```

| Servicio     | Carpeta                 | Puerto local | Base de datos     |
| ------------ | ----------------------- | ------------ | ----------------- |
| Web          | `motos-crm-frontend-main` | 3000       | —                 |
| Gateway      | `gateway/`              | 8080         | —                 |
| Identity     | `services/identity`     | 5101         | `identity_db`     |
| Sales        | `services/sales`        | 5102         | `sales_db`        |
| Motorcycle   | `services/motorcycle`   | 5103         | `motorcycle_db`   |
| Workshop     | `services/workshop`     | 5104         | `workshop_db`     |
| Inventory    | `services/inventory`    | 5105         | `inventory_db`    |
| Notification | `services/notification` | 5106         | `notification_db` |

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
por variables de entorno.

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
| GET    | `/api/v1/quotations`                 | Admin, Sales               | Lista (`status`, `customerId`, `search`)  |
| POST   | `/api/v1/quotations`                 | Admin, Sales               | Crea cotización (`unitId`, `items`, `discount`) |
| GET    | `/api/v1/quotations/{id}`            | Admin, Sales               | Detalle con ítems                         |
| POST   | `/api/v1/quotations/{id}/send`       | Admin, Sales               | La envía al cliente                       |
| POST   | `/api/v1/quotations/{id}/accept`     | Admin, Sales               | La acepta y reserva la unidad             |
| POST   | `/api/v1/quotations/{id}/reject`     | Admin, Sales               | La rechaza                                |
| GET    | `/api/v1/reservations`               | Admin, Sales               | Lista (`status`, `customerId`)            |
| GET    | `/api/v1/reservations/{id}`          | Admin, Sales               | Detalle (estado `pending` → `active`)     |
| POST   | `/api/v1/reservations/{id}/cancel`   | Admin, Sales               | Cancela y libera la unidad                |
| GET    | `/api/v1/sales`                      | Admin, Sales               | Lista (`status`, `customerId`, `search`)  |
| GET    | `/api/v1/sales/summary`              | Admin, Sales               | Ventas del mes, entregas, reservas activas |
| POST   | `/api/v1/sales`                      | Admin, Sales               | Confirma la venta con pago simulado       |
| GET    | `/api/v1/sales/{id}`                 | Admin, Sales               | Detalle                                   |
| POST   | `/api/v1/sales/{id}/deliver`         | Admin, Sales               | Registra la entrega                       |
| POST   | `/api/v1/sales/{id}/cancel`          | Admin, Sales               | Cancela con motivo                        |

Pago simulado (`paymentMethod`): `cash`, `transfer` (exige `paymentReference`) o `card` (los 4
últimos dígitos; `0000` se rechaza para probar el error).

### Motorcycle

| Método | Ruta                                       | Roles                 | Qué hace                              |
| ------ | ------------------------------------------ | --------------------- | ------------------------------------- |
| GET    | `/api/v1/brands`                           | Todos                 | Marcas                                |
| POST   | `/api/v1/brands`                           | Admin                 | Crea marca                            |
| GET    | `/api/v1/models`                           | Todos                 | Modelos con versiones (`brandId`)     |
| POST   | `/api/v1/models`                           | Admin                 | Crea modelo                           |
| POST   | `/api/v1/models/{id}/versions`             | Admin                 | Agrega versión                        |
| GET    | `/api/v1/motorcycles`                      | Todos                 | Unidades (`status`, `origin`, `versionId`, `ownerId`, `search`) |
| GET    | `/api/v1/motorcycles/availability`         | Todos                 | Disponibles por versión               |
| GET    | `/api/v1/motorcycles/{id}`                 | Todos                 | Detalle                               |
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
dotnet test MotoFlow.slnx
```

Con el sistema levantado hay dos pruebas de punta a punta:

- `python tests/e2e/flujo_demo.py` recorre el escenario de demo contra el Gateway (41 verificaciones:
  sagas, compensaciones, permisos, contraseñas, historial y correos).
- `cd tests/e2e && npm install && npm run ui` hace lo mismo en un navegador real usando el Chrome
  instalado (20 verificaciones: los cinco roles completan sus formularios, más la vista de celular).
  Deja capturas en `tests/e2e/capturas/`.

Las dos corren contra el entorno de desarrollo, que es el que tiene los usuarios de ejemplo. Cada
corrida registra su propia unidad, así que se pueden repetir sin reiniciar los datos.

El frontend tiene sus propias pruebas: `cd motos-crm-frontend-main && npm test`.

Cubren las reglas de negocio de cada dominio: transiciones de la unidad y de la orden, totales y
descuentos de la cotización, vencimiento de reservas, reservas de repuestos todo-o-nada, límite de
órdenes por técnico y notificaciones.
