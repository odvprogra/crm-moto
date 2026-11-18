# Convenciones de la API

Este documento es el contrato entre el backend y el frontend. Es el mismo en los dos repositorios; el
backend es la fuente de verdad.

## Rutas

- REST orientado a recursos, sustantivos en plural y en inglés, bajo `/api/v1`.
- Subrecursos cuando hay pertenencia clara: `/api/v1/customers/{id}/motorcycles`.
- Acciones que no son CRUD como subrecurso con verbo: `POST /api/v1/service-orders/{id}/deliver`.
- Rutas en kebab-case; JSON en camelCase.
- La verificación del sistema queda fuera de la versión: `GET /api/health`.

## Métodos y respuestas

| Operación   | Método   | Respuesta                           |
| ----------- | -------- | ----------------------------------- |
| Listar      | `GET`    | `200` con la página                 |
| Obtener uno | `GET`    | `200`                               |
| Crear       | `POST`   | `201` + header `Location` + recurso |
| Modificar   | `PATCH`  | `200` con el recurso actualizado    |
| Eliminar    | `DELETE` | `204`                               |

`PATCH` solo cambia los campos que se envían.

## Errores

Todas las respuestas de error usan Problem Details ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457))
con `Content-Type: application/problem+json` y un campo `code` estable que el frontend usa para
decidir qué mostrar.

| Estado | Cuándo                                                     | `code`               |
| ------ | ---------------------------------------------------------- | -------------------- |
| `400`  | El body o la query no cumplen el esquema                   | `validation_failed`  |
| `400`  | El body no es JSON                                         | `malformed_json`     |
| `401`  | No hay sesión                                              |                      |
| `403`  | Hay sesión pero el rol no tiene permiso                    |                      |
| `404`  | El recurso no existe                                       | `<modulo>.not_found` |
| `409`  | Conflicto con el estado actual (duplicado, tiene hijos)    | el del dominio       |
| `422`  | Se rompe una regla del negocio (transición inválida, etc.) | el del dominio       |

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Datos inválidos",
  "instance": "/api/v1/customers",
  "code": "validation_failed",
  "errors": [{ "field": "phone", "message": "El teléfono debe tener entre 7 y 15 dígitos" }]
}
```

Los `code` que existen hoy:

| `code`                     | Estado |
| -------------------------- | ------ |
| `customer.not_found`       | 404    |
| `customer.document_taken`  | 409    |
| `customer.has_motorcycles` | 409    |

## Paginación y búsqueda

Las listas se paginan con `?page=0&size=20` (`size` máximo 100) y responden:

```json
{ "items": [], "page": 0, "size": 20, "totalItems": 0, "totalPages": 0 }
```

La búsqueda libre usa `?search=texto`. Los filtros exactos usan el nombre del campo:
`?status=ready`.

## Datos

- Fechas en ISO-8601 y UTC: `"2026-10-16T21:30:00.000Z"`. La zona horaria del taller
  (`America/La_Paz`) se aplica solo en el frontend.
- Dinero como número con dos decimales en bolivianos: `"total": 450.00`.
- Los totales los calcula el backend. El frontend puede mostrar un estimado, pero el valor que vale
  es el que devuelve la API.
- Los campos opcionales vacíos se envían como `null`, no se omiten en las respuestas.

## Endpoints actuales

| Método   | Ruta                     | Body / Query                                |
| -------- | ------------------------ | ------------------------------------------- |
| `GET`    | `/api/health`            |                                             |
| `GET`    | `/api/v1/customers`      | `page`, `size`, `search`                    |
| `POST`   | `/api/v1/customers`      | `fullName`, `documentId`, `phone`, `email?` |
| `GET`    | `/api/v1/customers/{id}` |                                             |
| `PATCH`  | `/api/v1/customers/{id}` | cualquiera de los campos de `POST`          |
| `DELETE` | `/api/v1/customers/{id}` |                                             |
