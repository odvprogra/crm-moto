# Convenciones de la API

El frontend habla solo con el **API Gateway** de MotoFlow (`API_URL`, por defecto
`http://localhost:8080`), siempre desde el servidor. El contrato completo, con cada endpoint, sus
roles y sus filtros, está en el `README.md` de la raíz del proyecto; el backend es la fuente de
verdad. Si una pantalla necesita algo que no está ahí, se propone el contrato y se espera
confirmación antes de usarlo.

## Autenticación

- `POST /api/v1/auth/login` con `{ email, password }` devuelve `{ accessToken, expiresAt, user }`.
- El token (JWT de 8 h) se guarda en la cookie `httpOnly` `motoflow_session`
  (`src/lib/auth/session.ts`). El navegador nunca lo ve.
- `apiFetch` lo envía como `Authorization: Bearer`. Si el Gateway responde `401`, redirige a
  `/login?sesion=expirada`.
- `POST /api/v1/auth/change-password` con `{ currentPassword, newPassword }` cambia la contraseña
  propia (pantalla `/cuenta`); `422 user.current_password_invalid` va al campo de la contraseña actual.
- El Gateway limita el login y el cambio de contraseña a 10 intentos por minuto por dirección
  (`429 too_many_requests`). La acción de login le reenvía la dirección del navegador en
  `X-Forwarded-For` para que el límite sea por persona y no por servidor.

## Rutas

- REST por recurso, en inglés y en plural, bajo `/api/v1`: `/customers`, `/opportunities`,
  `/sellers`, `/quotations`, `/reservations`, `/sales`, `/brands`, `/models`, `/motorcycles`, `/service-orders`,
  `/technicians`, `/maintenance-records`, `/parts`, `/notifications`, `/users`.
- Las acciones que no son CRUD son subrecursos con verbo: `POST /quotations/{id}/accept`,
  `POST /service-orders/{id}/send-to-quality-control`.
- Los endpoints de acción devuelven el recurso actualizado.
- Los archivos (la ficha técnica en PDF: `/motorcycles/{id}/datasheet.pdf` y
  `/models/{id}/versions/{versionId}/datasheet.pdf`) se piden con `apiFetchFile` desde un route
  handler (`/catalogo/motos/[id]/ficha`), que los reenvía al navegador sin exponer el token.

## Respuestas

| Operación       | Respuesta                        |
| --------------- | -------------------------------- |
| Listar          | `200` con la página              |
| Obtener uno     | `200`                            |
| Crear           | `201` + `Location` + recurso     |
| Acción / editar | `200` con el recurso actualizado |

Las listas se paginan con `?page=0&size=20` (máximo 100) y responden
`{ items, page, size, totalItems, totalPages }`. La búsqueda libre usa `?search=` y los filtros
exactos el nombre del campo (`?status=in_progress`).

## Errores

Problem Details (RFC 9457) con un `code` estable:

| Estado | Cuándo                     | `code`                                                      |
| ------ | -------------------------- | ----------------------------------------------------------- |
| `400`  | Validación                 | `validation_failed` (+ `errors[]` con `{ field, message }`) |
| `401`  | Sin sesión o token vencido | `unauthorized`                                              |
| `403`  | El rol no tiene permiso    | `forbidden` o del dominio                                   |
| `404`  | No existe                  | `<recurso>.not_found`                                       |
| `409`  | Duplicado o concurrencia   | `customer.document_taken`, `concurrency_conflict`…          |
| `422`  | Regla de negocio           | `sale.payment_rejected`, `service_order.diagnosis_missing`… |
| `429`  | Demasiados intentos        | `too_many_requests`                                         |

El `detail` ya viene en español y listo para mostrar. Los formularios lo muestran arriba y los
`errors[]` debajo de cada campo (`fieldErrorsOf` en `src/lib/api/problem-details.ts`).

## Datos

- Fechas en ISO-8601 UTC; la zona `America/La_Paz` se aplica en el frontend (`formatDate`).
- Dinero en bolivianos con dos decimales (`formatMoney`). Los totales los calcula el backend.
- Estados en `snake_case`.
- Los opcionales vacíos llegan como `null`.
