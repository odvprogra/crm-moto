# MotoFlow · Proyecto 05

Venta y servicio técnico de motocicletas · Ingeniería Web 3

MotoFlow es una plataforma para una concesionaria de motos que une la **venta** (prospectos,
cotizaciones, reservas, venta y entrega) con la **postventa** (órdenes de taller, técnicos,
repuestos e historial de mantenimiento). La venta crea la relación entre el cliente y la moto; cada
orden de taller alimenta después el historial de esa moto, identificada por su VIN.

La regla final es el PDF del docente (`Proyecto_5_Venta_Servicio_Tecnico_Motocicletas.pdf`). Este
documento y los tres diagramas lo desarrollan.

| Documento                                                | Contenido                                                       |
| -------------------------------------------------------- | --------------------------------------------------------------- |
| [Necesidades](#necesidades)                              | Actores, requisitos funcionales y no funcionales, alcance       |
| [Diagrama de despliegue](Diagrama_Despliegue.md)         | Contenedores, redes, puertos, bases de datos y arranque         |
| [Diagrama de arquitectura](Diagrama_Arquitectura.md)     | Microservicios, gateway, mensajería, sagas, seguridad, capas    |
| [Event Storming](Event_Storming.md)                      | Eventos, comandos, políticas, agregados, estados y reglas       |
| [README](README.md)                                      | Cómo levantarlo (desarrollo y producción), usuarios de demo y contrato de la API |

---

## Necesidades

### Problema

La concesionaria vende motos y también les da mantenimiento, pero la venta y el taller trabajan por
separado. Cuando una moto vuelve al taller no se sabe con facilidad quién es su dueño, qué se le hizo
antes ni qué repuestos se usaron. Se necesita una sola plataforma donde la moto pase del proceso
comercial a la postventa **sin perder su trazabilidad**.

### Actores

| Actor                   | Rol               | Qué necesita del sistema                                                       |
| ----------------------- | ----------------- | ------------------------------------------------------------------------------ |
| Administrador           | `Admin`           | Gestionar usuarios y roles, el catálogo de motos, las unidades y los repuestos |
| Asesor comercial        | `Sales`           | Atender prospectos y clientes, cotizar, reservar, vender y entregar motos      |
| Recepcionista de taller | `Receptionist`    | Recibir motos (propias o externas), abrir órdenes y entregarlas                |
| Técnico                 | `Technician`      | Ver sus órdenes, diagnosticar, registrar trabajos y pedir repuestos            |
| Jefe de taller          | `WorkshopManager` | Asignar técnicos, controlar la calidad y seguir la carga del taller            |
| Cliente                 | (sin acceso)      | Recibir avisos de su compra y del estado de su moto en el taller               |

### Requisitos funcionales

**Área comercial**

| #     | Requisito                                                                                                   |
| ----- | ----------------------------------------------------------------------------------------------------------- |
| RF-01 | Registrar prospectos con sus datos de contacto y sus intereses (modelo de interés, notas).                  |
| RF-02 | Registrar clientes y convertir un prospecto en cliente.                                                     |
| RF-03 | Buscar clientes y consultar su historial comercial: cotizaciones, reservas, ventas y motos.                 |
| RF-04 | Crear cotizaciones de una unidad con ítems adicionales, descuento y vigencia; enviarlas, aceptarlas o rechazarlas. |
| RF-05 | Reservar la unidad al aceptar la cotización. La reserva vence a las 48 h si no se concreta la venta.        |
| RF-06 | Confirmar la venta con un pago simulado.                                                                    |
| RF-07 | Registrar la entrega de la moto y asociarla con su propietario.                                             |
| RF-08 | Cancelar reservas y ventas, con motivo.                                                                     |
| RF-27 | Gestionar el proceso previo a la venta con oportunidades: canal de origen, moto de interés, presupuesto, forma de pago, etapas (nueva, contactada, calificada, prueba de manejo, cotizada, negociación, ganada, perdida) y bitácora de actividades. |
| RF-28 | Asignar un vendedor responsable que sigue a la oportunidad, la cotización, la reserva y la venta hasta la entrega; ver los resultados del mes por vendedor. |

**Catálogo de motos**

| #     | Requisito                                                                                    |
| ----- | -------------------------------------------------------------------------------------------- |
| RF-09 | Administrar marcas, modelos, versiones y unidades (VIN, color, año, precio).                 |
| RF-10 | Consultar la disponibilidad de unidades por modelo y versión.                                |
| RF-11 | Registrar motos externas (con VIN o número de serie) para atenderlas en el taller.           |
| RF-29 | Cargar la ficha técnica de cada versión y descargarla en PDF, por versión o por unidad.      |

**Taller y postventa**

| #     | Requisito                                                                                                  |
| ----- | ---------------------------------------------------------------------------------------------------------- |
| RF-12 | Crear órdenes de servicio para una moto registrada.                                                        |
| RF-13 | Asignar un técnico a la orden, respetando el límite de 3 órdenes en proceso por técnico.                   |
| RF-14 | Registrar el diagnóstico, los trabajos y las observaciones de la orden.                                    |
| RF-15 | Pedir repuestos para la orden y registrar cuánto se usó de cada uno.                                       |
| RF-16 | Actualizar el estado de la orden hasta la entrega: RECIBIDA, DIAGNÓSTICO, EN PROCESO, CONTROL, LISTA, ENTREGADA (más EN ESPERA DE REPUESTO y CANCELADA). |
| RF-17 | Consultar el historial de mantenimiento de una moto por VIN o número de serie.                             |
| RF-18 | Ver las órdenes activas del taller y la carga de cada técnico.                                             |

**Inventario de repuestos**

| #     | Requisito                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------- |
| RF-19 | Registrar repuestos y reponer su stock.                                                           |
| RF-20 | Consultar la disponibilidad de repuestos y los que tienen stock bajo.                             |
| RF-21 | Reservar, descontar y liberar repuestos asociados a órdenes de taller (lo hace el sistema).       |

**Notificaciones, seguridad y resumen**

| #     | Requisito                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------- |
| RF-22 | Avisar al cliente por correo (simulado) ante la cotización, la reserva, la venta, la entrega, los cambios de estado y el fin del servicio. |
| RF-23 | Dejar avisos internos al personal: técnico asignado, repuesto pendiente y stock bajo.                          |
| RF-24 | Iniciar sesión, cambiar la contraseña propia y restringir cada acción según el rol.                            |
| RF-25 | Administrar usuarios y roles: registrar, cambiar roles, restablecer contraseñas y desactivar.                  |
| RF-26 | Mostrar el "Resumen de operación": ventas del mes, órdenes activas, motos entregadas y órdenes recientes.      |

### Requisitos no funcionales

| #      | Requisito                                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| RNF-01 | **Microservicios:** Identity, Customer/Sales, Motorcycle, Workshop, Inventory y Notification, cada uno con responsabilidad clara y modelo propio. |
| RNF-02 | **API Gateway** como único punto de entrada al backend.                                                                 |
| RNF-03 | **DDD y arquitectura limpia:** dominio, casos de uso e infraestructura separados; el dominio no depende de nada externo. |
| RNF-04 | **Persistencia independiente:** una base de datos por servicio y sin acceso cruzado.                                    |
| RNF-05 | **CQRS** ligero donde resulte pertinente (Sales, Motorcycle, Workshop, Inventory).                                       |
| RNF-06 | **Eventos** entre servicios por RabbitMQ, con outbox, inbox (idempotencia), reintentos y cola de error.                 |
| RNF-07 | **Patrones de diseño** aplicados y justificados según el dominio.                                                       |
| RNF-08 | **Seguridad:** JWT emitido por Identity, guardado en una cookie `httpOnly`, validado en el Gateway y revalidado en los servicios; contraseñas con hash; límite de intentos de inicio de sesión; secretos fuera del repositorio. |
| RNF-09 | **Consistencia eventual visible:** la interfaz muestra los estados intermedios (por ejemplo, una reserva pendiente de confirmación). |
| RNF-10 | **Trazabilidad:** cada mensaje lleva un `correlationId`; cada moto conserva su historial por VIN.                         |
| RNF-11 | **Despliegue con un solo comando** (`docker compose up`), tanto en desarrollo como en producción (HTTPS, sin datos de ejemplo, solo los puertos 80 y 443). |
| RNF-12 | **Errores uniformes** con Problem Details (RFC 9457) y un `code` estable.                                                |
| RNF-13 | **Documentación:** OpenAPI por servicio, diagramas Mermaid y ADRs.                                                       |
| RNF-14 | **Pruebas:** xUnit para dominio y casos de uso; Vitest y Testing Library en el frontend.                                 |
| RNF-15 | **Usabilidad:** interfaz en español, responsive desde 360 px, WCAG 2.2 AA, fechas en hora de Bolivia y montos en bolivianos. |

### Alcance

**Fuera del alcance** (lo indica el PDF): facturación electrónica y pasarela de pagos real. Los
pagos, las reservas y las confirmaciones se simulan.

**Extras** (solo si sobra tiempo): campañas de marketing, financiamiento, garantías avanzadas,
aplicación móvil y cambio de propietario de una moto.

**Quitado:** los recordatorios de mantenimiento y los recordatorios programados de seguimiento que
traía la plantilla del frontend. El PDF no los pide. La bitácora de actividades de una oportunidad
(RF-27) sí entró, a pedido del grupo, como parte del proceso previo a la venta.

### Decisiones del grupo

| Tema                         | Decisión                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------- |
| Backend                      | Políglota: Identity y Workshop en .NET 10 (ASP.NET Core, EF Core, MediatR 12, MassTransit 8); Sales e Inventory en TypeScript con NestJS 12; Motorcycle en Python con FastAPI; Notification en Java 21 con Spring Boot 4 |
| Gateway                      | YARP, con rutas por recurso (`/api/v1/customers`, `/api/v1/service-orders`…) |
| Mensajería                   | RabbitMQ                                                                     |
| Base de datos                | PostgreSQL, una base y un usuario por servicio                               |
| Frontend                     | Una sola aplicación Next.js con módulos por rol; su servidor actúa como BFF  |
| Autenticación                | JWT de 8 h en cookie `httpOnly`, sin refresh token                           |
| Vigencia de una cotización   | 7 días                                                                       |
| Duración de una reserva      | 48 horas, controlada por Sales                                               |
| Órdenes por técnico          | Máximo 3 EN PROCESO a la vez                                                 |
| Motos externas               | Se atienden; las registra Motorcycle con VIN o número de serie               |
| Repuestos sin stock          | La solicitud queda pendiente y se reserva sola al reponer                    |
| Consumo de repuestos         | Se descuenta lo usado al aprobar el control de calidad                       |
| Historial de mantenimiento   | Se agrega al entregar la orden                                               |
| Notificaciones               | Simuladas en desarrollo (correo a Mailpit) y por SMTP real en producción; avisos internos |
| Despliegue                   | Docker Compose con una base común y dos variantes: desarrollo y producción (Caddy con HTTPS) |
| Primer usuario en producción | Un administrador creado con `ADMIN_EMAIL` y `ADMIN_PASSWORD`; sin datos de ejemplo |
| CQRS                         | Ligero, sin Event Sourcing                                                   |

---

## Diagrama de despliegue

Once contenedores en un equipo con Docker: la aplicación web, el Gateway, los seis microservicios,
PostgreSQL, RabbitMQ y Mailpit. Se separan en una red `edge` (web y Gateway) y una red `backend`
interna. En producción Mailpit se cambia por un SMTP real y se agrega Caddy, que atiende HTTPS y es
lo único que queda publicado. Detalle en [Diagrama_Despliegue.md](Diagrama_Despliegue.md).

## Diagrama de arquitectura

MotoFlow Web (Next.js) llama al API Gateway (YARP), que enruta a seis microservicios (Identity y Workshop en .NET 10,
Sales e Inventory en TypeScript, Motorcycle en Python y Notification en Java 21), cada uno con su base de datos. Los servicios se comunican por RabbitMQ con dos sagas: venta (orquestada por
Sales) y repuestos (coreografía entre Workshop e Inventory). Detalle en
[Diagrama_Arquitectura.md](Diagrama_Arquitectura.md).

## Event Storming

Los tres niveles: Big Picture (línea de tiempo comercial y de taller), Process Level (comandos,
políticas y servicios de cada proceso) y Software Design Level (agregados, máquinas de estados y las
reglas R1–R30). Detalle en [Event_Storming.md](Event_Storming.md).

---

## Cambios respecto al documento de definición (docx)

Estos documentos reemplazan al docx donde no coinciden:

1. **.NET 10** en lugar de .NET 8, porque el soporte de .NET 8 termina el 10 de noviembre de 2026.
2. **Las reservas son de Sales:** Sales controla las 48 h; Motorcycle solo bloquea y libera la unidad.
3. **`MotorcycleSold` lo emite Motorcycle** cuando Sales le pide marcar la unidad como vendida.
4. **Workshop escucha `OwnerAssigned`** (no `MotorcycleSold`) para guardar la moto y su propietario.
5. **Motos externas:** las registra Motorcycle a nombre de un cliente que ya existe.
6. **Orden de servicio:** se definen las entradas y salidas de EN ESPERA DE REPUESTO y CANCELADA, y el
   rechazo del control de calidad devuelve la orden a EN PROCESO.
7. **Repuestos:** si no hay stock, la solicitud queda pendiente (`PartReservationPending`) en lugar de
   fallar; el stock se descuenta al aprobar el control.
8. **Historial:** se agrega al entregar la orden; en LISTA solo se avisa al cliente.
9. **Catálogo de eventos completo**, con los eventos que faltaban (`OwnerAssigned`,
   `ServiceOrderCancelled`, `CustomerRegistered`, etc.).
10. **Gateway por recurso** en lugar de por servicio (`/api/v1/customers` en vez de `/api/sales/*`).
11. **Reglas renumeradas** como R1–R30.
12. **Frontend en Next.js**, que resuelve el "React o Angular" que quedaba abierto.
