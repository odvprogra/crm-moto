# Dominio

MotoCRM es el sistema de un taller de motos. Recepción registra al cliente y su moto, abre una orden
de servicio, el mecánico la trabaja y, al entregarla, el sistema agenda un recordatorio para el
próximo mantenimiento. Con eso el taller hace seguimiento a sus clientes (el lado CRM).

Este documento es el mismo en los repositorios `motos-crm-backend` y `motos-crm-frontend`. Si cambia,
se actualiza en los dos.

## Roles

| Rol           | Código     | Qué hace                                                         |
| ------------- | ---------- | ---------------------------------------------------------------- |
| Administrador | `admin`    | Configura el taller: usuarios, tipos de mantenimiento, repuestos |
| Asesor        | `advisor`  | Recepción: registra clientes y motos, abre y entrega órdenes     |
| Mecánico      | `mechanic` | Ve sus órdenes asignadas, registra trabajos y repuestos usados   |

## Glosario

Cada término del negocio tiene una sola traducción en el código. No se usan sinónimos.

| Español               | Código                     | Nota                                                 |
| --------------------- | -------------------------- | ---------------------------------------------------- |
| Cliente               | `customer`                 | Persona dueña de una o más motos                     |
| Documento (CI o NIT)  | `documentId`               | Único por cliente                                    |
| Moto                  | `motorcycle`               |                                                      |
| Placa                 | `plate`                    | Única                                                |
| Marca / Modelo / Año  | `brand` / `model` / `year` |                                                      |
| Kilometraje           | `mileageKm`                | Entero en kilómetros                                 |
| Orden de servicio     | `serviceOrder`             | Una visita al taller                                 |
| Línea de la orden     | `serviceOrderItem`         | Un trabajo o un repuesto dentro de la orden          |
| Tipo de mantenimiento | `maintenanceType`          | Catálogo: cambio de aceite, frenos, afinado...       |
| Repuesto              | `part`                     |                                                      |
| Recordatorio          | `reminder`                 | Próximo mantenimiento por fecha o por kilometraje    |
| Seguimiento           | `interaction`              | Llamada, WhatsApp o visita registrada con el cliente |
| Usuario               | `user`                     | Empleado del taller con un rol                       |

## Estados de una orden de servicio

```text
received ──► in_progress ──► ready ──► delivered
    │              │
    └──────────────┴──► cancelled
```

| Estado        | En la interfaz | Regla                                                        |
| ------------- | -------------- | ------------------------------------------------------------ |
| `received`    | Recibida       | Se crea con el kilometraje de ingreso                        |
| `in_progress` | En proceso     | Tiene un mecánico asignado                                   |
| `ready`       | Lista          | Todas las líneas están completas; el total ya no cambia      |
| `delivered`   | Entregada      | Actualiza el kilometraje de la moto y crea los recordatorios |
| `cancelled`   | Cancelada      | Solo desde `received` o `in_progress`                        |

## Modelo de datos

**Implementado** (`prisma/schema.prisma` del backend): `Customer` y `Motorcycle`.

**Propuesta** para las siguientes historias. Se confirma con el equipo antes de crear cada tabla:

```text
Customer 1──* Motorcycle 1──* ServiceOrder 1──* ServiceOrderItem *──1 MaintenanceType
    │                │              │                    └──────────*──1 Part
    │                │              └──*──1 User (mechanic)
    │                └──* Reminder *──1 MaintenanceType
    └──* Interaction *──1 User
```

| Entidad            | Campos principales (propuesta)                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `ServiceOrder`     | `motorcycleId`, `mechanicId?`, `status`, `mileageKmAtIntake`, `notes`, `total`, `deliveredAt?`           |
| `ServiceOrderItem` | `serviceOrderId`, `maintenanceTypeId?`, `partId?`, `description`, `quantity`, `unitPrice`                |
| `MaintenanceType`  | `name`, `intervalKm?`, `intervalDays?`, `basePrice`                                                      |
| `Part`             | `name`, `sku`, `price`, `stock`                                                                          |
| `Reminder`         | `motorcycleId`, `maintenanceTypeId`, `dueAt?`, `dueMileageKm?`, `status` (`pending`, `notified`, `done`) |
| `Interaction`      | `customerId`, `userId`, `channel` (`call`, `whatsapp`, `visit`), `summary`, `occurredAt`                 |
| `User`             | `name`, `email`, `role`, `passwordHash`                                                                  |

Reglas de datos: dinero en `Decimal(12, 2)` y bolivianos; fechas en UTC (`timestamptz`); IDs
`cuid()`.

## Historias base

1. Registrar, buscar y editar clientes. **(hecha: módulo de referencia `customers`)**
2. Registrar motos de un cliente con placa única.
3. Abrir una orden de servicio para una moto y moverla por sus estados.
4. Agregar trabajos y repuestos a la orden; el backend calcula el total.
5. Al entregar una orden, crear recordatorios según los intervalos del tipo de mantenimiento.
6. Ver los recordatorios vencidos y registrar el seguimiento con el cliente.
7. Iniciar sesión y restringir acciones por rol.
