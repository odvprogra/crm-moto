# MotoFlow · Funciones de CRM: qué hay y qué falta

Revisión hecha el 23 de noviembre de 2026, después de agregar las oportunidades, el vendedor y la
ficha técnica. Compara MotoFlow con lo que ofrecen los CRM para concesionarios de motos y autos
(DealerSocket, Lightspeed, Revvable, Traffic Log Pro, Salesforce Automotive, Leadsales, Pipedrive).
Casi todas las fuentes son material comercial de los proveedores; sirven para saber qué funciones
son comunes, no para medir qué tan bien funcionan.

## 1. El flujo de un CRM de concesionario

Los CRM del rubro coinciden en el mismo recorrido:

1. **Captación del lead**: llega por el local, el teléfono, WhatsApp, redes, la web o una feria.
2. **Asignación**: se reparte a un vendedor (a mano, por turnos o por reglas).
3. **Primer contacto rápido**: el tiempo de respuesta es una métrica central ("speed to lead").
4. **Calificación**: qué moto busca, para qué la usará, presupuesto y si paga al contado o financia.
5. **Prueba de manejo**: se agenda, se registra si el cliente vino y qué pasó.
6. **Cotización y negociación**: precio, accesorios, descuento, toma de una moto usada y crédito.
7. **Cierre**: venta ganada o perdida, con el motivo.
8. **Entrega y postventa**: primer servicio, recordatorios de mantenimiento, encuestas y recompra.

## 2. Qué cubre MotoFlow ahora

| Paso del flujo     | Cómo lo cubre MotoFlow                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Captación          | Prospectos y clientes; la oportunidad registra el canal de origen (8 canales)             |
| Asignación         | El vendedor es quien abre la oportunidad; el administrador puede elegir otro o reasignar  |
| Calificación       | Moto de interés, presupuesto y forma de pago preferida; etapa CALIFICADA                  |
| Prueba de manejo   | Actividad "prueba de manejo", que mueve la oportunidad a su etapa                         |
| Seguimiento        | Bitácora de actividades (llamada, WhatsApp, correo, visita, prueba, nota)                 |
| Cotización         | Cotización con accesorios y descuento, ligada a la oportunidad; ficha técnica en PDF      |
| Cierre             | GANADA al confirmar la venta; PERDIDA con motivo; vuelve a NEGOCIACIÓN si se cancela      |
| Seguimiento del equipo | Embudo por etapa con presupuesto acumulado; resultados del mes por vendedor (conversión, ventas, ingresos) |
| Entrega y postventa | Entrega, propietario por VIN, taller e historial de mantenimiento                        |

## 3. Qué falta, por prioridad

La prioridad pesa tres cosas: cuánto ayuda a vender, si el PDF lo pide o lo deja como extra, y el
esfuerzo dentro de la arquitectura actual.

### Alta: completan el proceso que ya existe

| Función | Por qué importa | Dónde iría | Esfuerzo |
| ------- | --------------- | ---------- | -------- |
| **Próxima acción y tareas del vendedor** | Toda oportunidad debería tener "qué sigue y cuándo". Los CRM del rubro programan, por ejemplo, una llamada dos días después de la prueba de manejo. El grupo quitó los recordatorios de la plantilla; esto los trae de vuelta solo para la venta. | `Opportunity.NextAction` (fecha + descripción) y una vista "Mis pendientes de hoy"; aviso interno al vencer, con el temporizador que ya existe en Sales | Medio |
| **Oportunidades estancadas** | Los proveedores destacan marcar los negocios que no avanzan. | Consulta: oportunidades abiertas sin actividad en N días, marcadas en el embudo y en el panel | Bajo |
| **Tiempo de primera respuesta** | Es la métrica que más repiten las fuentes. Ya hay datos: la fecha de apertura y la primera actividad. | Columna en "Vendedores" y en el detalle de la oportunidad | Bajo |
| **Motivos de pérdida como catálogo** | Hoy el motivo es texto libre; con una lista (precio, crédito rechazado, compró en otra marca, no contesta) se puede analizar. | Enum en el dominio + "Otro" con texto | Bajo |
| **Enviar la ficha técnica y la cotización por correo** | El PDF ya existe; mandarlo adjunto en el correo de la cotización cierra el ciclo. | Notification pide el PDF a Motorcycle o recibe un enlace | Medio |

### Media: suman valor comercial

| Función | Por qué importa | Dónde iría | Esfuerzo |
| ------- | --------------- | ---------- | -------- |
| **Agenda de pruebas de manejo** | Reservar una unidad de demostración en una fecha y hora, y medir si el cliente vino. | Nuevo agregado `TestDrive` en Sales o en Motorcycle (unidad de demo) | Medio |
| **Simulador de financiamiento** | El PDF lo deja como extra. Los compradores comparan opciones de crédito y eso alarga el ciclo. | Cálculo de cuotas en la cotización (tasa, plazo, inicial), sin integración con bancos | Medio |
| **Toma de moto usada (trade-in)** | Muy común en la venta de motos: la usada baja el precio de la nueva. | Ítem negativo en la cotización y registro de la moto usada en Motorcycle | Medio |
| **Metas por vendedor** | El ranking del mes ya existe; falta contra qué compararlo. | Meta mensual por vendedor (unidades o ingresos) en Sales | Bajo |
| **Comisiones** | Con el vendedor en cada venta, la comisión sale casi sola. | Porcentaje por vendedor o por modelo; reporte mensual | Bajo-medio |
| **Comparador de modelos** | Ayuda al cliente a decidir entre dos o tres versiones con sus fichas. | Vista que pone lado a lado varias fichas técnicas | Bajo |
| **Asignación automática de leads** | Repartir por turnos o por carga cuando entra un lead. | Política en Sales al abrir la oportunidad | Medio |

### Baja o fuera del alcance del curso

| Función | Comentario |
| ------- | ---------- |
| Integración con WhatsApp y redes | Es el canal principal de captación en Bolivia, pero necesita la API de WhatsApp Business y su costo. |
| Campañas de marketing y segmentación | Extra del PDF. Con el canal de origen ya se puede medir qué canal trae más ventas. |
| Encuestas de satisfacción (NPS) | Correo después de la entrega y del servicio; Notification ya tiene los eventos. |
| Recordatorios de mantenimiento | El grupo los quitó; volverían en postventa usando el kilometraje y la fecha del historial. |
| Garantías avanzadas | Extra del PDF. |
| Calificación automática (lead scoring) | Puntaje por interacciones; tiene sentido con más volumen de datos. |
| Aplicación móvil | Extra del PDF; la interfaz ya es responsive desde 360 px. |
| Facturación y pagos reales | Fuera del alcance según el PDF. |

## 4. Recomendación

Si sobra tiempo antes de la entrega, lo que más rinde es la fila "Alta": próxima acción, estancadas,
tiempo de respuesta y motivos de pérdida. Las cuatro reutilizan el agregado `Opportunity`, el
temporizador de Sales y Notification, no tocan otros servicios y se muestran en pantallas que ya
existen (embudo, detalle y vendedores). Del grupo "Media", el simulador de financiamiento es el que
mejor se defiende frente al PDF, porque está en su lista de extras.

## Fuentes

- [Revvable · CRM y gestión de leads](https://revvable.com/crm-lead-management)
- [Motorcycle & Powersports News · Traffic Log Pro: IA, seguimiento automático y DMS](https://www.motorcyclepowersportsnews.com/traffic-log-pro-advanced-ai-capabilities-enhanced-crm-engine/)
- [Rollick · El futuro de la gestión de leads en powersports](https://rollick.io/the-future-of-lead-management-in-the-powersports-industry/)
- [Podium · 10 mejores CRM para powersports](https://www.podium.com/article/best-powersports-crm-software)
- [Software Finder · CRM para concesionarios](https://softwarefinder.com/crm/dealership-crm)
- [Salesforce · Software para concesionarios](https://www.salesforce.com/mx/solutions/industries/automotive/automotive-dealers/)
- [Lark · CRM automotrices](https://www.larksuite.com/es_mx/blog/crm-for-automotive-industry)
- [Leadsales · Mejores CRM para la industria automotriz](https://leadsales.io/blog/mejores-crm-automotriz/)
- [Capsule · CRM para concesionarios](https://capsulecrm.com/es/industries/crm-for-auto-dealers/)
- [Pipedrive · CRM automotriz](https://www.pipedrive.com/es/industries/automotive-crm)
