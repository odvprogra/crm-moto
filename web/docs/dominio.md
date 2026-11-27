# Dominio

MotoFlow es la plataforma de una concesionaria que vende motos y les da mantenimiento. El área
comercial registra prospectos, cotiza, reserva y vende; al entregar la moto queda asociada a su
propietario. Cuando el cliente vuelve al taller se abre una orden de servicio, se diagnostica, se
asigna un técnico, se usan repuestos y, al entregarla, el servicio queda en el historial de la moto
(por VIN o número de serie).

La definición completa (eventos, reglas R1–R30, sagas) está en `Event_Storming.md` y
`Diagrama_Arquitectura.md`, en la raíz del proyecto. El contrato HTTP está en
[convenciones/api.md](convenciones/api.md).

## Roles

| Rol              | Código            | Qué hace                                                               |
| ---------------- | ----------------- | ---------------------------------------------------------------------- |
| Administrador    | `Admin`           | Usuarios y roles, catálogo, unidades y repuestos                       |
| Asesor comercial | `Sales`           | Prospectos, clientes, cotizaciones, reservas, ventas y entregas        |
| Recepcionista    | `Receptionist`    | Registra clientes y motos externas, crea y entrega órdenes de servicio |
| Técnico          | `Technician`      | Diagnostica, trabaja la orden, pide repuestos y registra su uso        |
| Jefe de taller   | `WorkshopManager` | Asigna técnicos, aprueba o rechaza el control, cancela órdenes, repone |

Los permisos de la interfaz están en `src/lib/auth/roles.ts` (`PERMISSIONS`). El backend vuelve a
validar cada acción.

## Glosario

Cada término del negocio tiene una sola traducción en el código. No se usan sinónimos.

| Español                  | Código                        | Nota                                                    |
| ------------------------ | ----------------------------- | ------------------------------------------------------- |
| Cliente / Prospecto      | `customer`                    | `type`: `customer` (con CI o NIT) o `prospect`          |
| Documento (CI o NIT)     | `documentId`                  | Único; obligatorio para vender                          |
| Interés                  | `interest`                    | Modelo de interés o notas del asesor                    |
| Marca / Modelo / Versión | `brand` / `model` / `version` | Catálogo                                                |
| Unidad (moto)            | `motorcycle`, `unit`          | Una moto concreta con su VIN                            |
| VIN / Número de serie    | `vin` / `serialNumber`        | El identificador de la moto (`identifier`)              |
| Moto externa             | `origin: external`            | No la vendió la concesionaria                           |
| Oportunidad              | `opportunity`                 | Proceso previo a la venta: canal, interés, etapas       |
| Actividad                | `activity`                    | Llamada, WhatsApp, correo, visita, prueba o nota        |
| Vendedor                 | `seller`                      | Asesor responsable; sigue hasta la entrega              |
| Ficha técnica            | `datasheet`, `specs`          | Especificaciones de la versión; se descarga en PDF      |
| Cotización               | `quotation`                   | Una unidad + accesorios + descuento; vence a los 7 días |
| Reserva                  | `reservation`                 | Bloquea la unidad 48 h                                  |
| Venta                    | `sale`                        | Pago simulado; termina con la entrega                   |
| Orden de servicio        | `serviceOrder`                | Una visita al taller                                    |
| Trabajo                  | `workItem`                    | Trabajo realizado y su mano de obra                     |
| Repuesto                 | `part`                        | Con stock, reservado y mínimo                           |
| Uso de repuesto          | `partUsage`                   | Un repuesto pedido en una orden                         |
| Técnico                  | `technician`                  | Usuario con rol `Technician`                            |
| Historial                | `maintenanceRecord`           | Un servicio entregado, por VIN                          |
| Aviso                    | `notification`                | Correo al cliente o aviso interno al personal           |
| Usuario                  | `user`                        | Personal con uno o más roles                            |

## Estados

| Recurso         | Estados (código → interfaz)                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unidad          | `available` Disponible · `reserved` Reservada · `sold` Vendida · `delivered` Entregada · `external` Externa                                                                                                   |
| Oportunidad     | `new` Nueva · `contacted` Contactada · `qualified` Calificada · `test_drive` Prueba de manejo · `quoted` Cotizada · `negotiation` Negociación · `won` Ganada · `lost` Perdida                                 |
| Cotización      | `created` Creada · `sent` Enviada · `accepted` Aceptada · `rejected` Rechazada · `expired` Vencida                                                                                                            |
| Reserva         | `pending` Pendiente · `active` Activa · `rejected` Rechazada · `converted` Vendida · `expired` Vencida · `cancelled` Cancelada                                                                                |
| Venta           | `confirmed` Confirmada · `ready_for_delivery` Lista para entrega · `delivered` Entregada · `cancelled` Cancelada                                                                                              |
| Orden           | `received` Recibida · `diagnosis` Diagnóstico · `in_progress` En proceso · `waiting_for_parts` Espera de repuesto · `quality_control` Control · `ready` Lista · `delivered` Entregada · `cancelled` Cancelada |
| Uso de repuesto | `requested` Solicitado · `reserved` Reservado · `pending` Sin stock · `consumed` Descontado · `released` Liberado                                                                                             |

Las etiquetas y colores están en `src/lib/labels.ts`; ninguna pantalla escribe el texto de un estado
a mano.

## Consistencia eventual

Algunos pasos los completa otro servicio por eventos y tardan uno o dos segundos. La interfaz lo
muestra en lugar de esconderlo:

- Al aceptar una cotización la reserva queda `pending` hasta que Motorcycle bloquea la unidad.
- Una venta `confirmed` pasa a `ready_for_delivery` cuando la unidad figura como vendida.
- Una moto entregada o externa aparece en el taller cuando llega el evento `OwnerAssigned`.
- Un repuesto pedido queda `requested` hasta que Inventory responde.

Cada pantalla afectada explica la espera y ofrece **Actualizar**.
