# Convenciones de interfaz

## Público

La app la usa el personal del taller: asesores en recepción (computadora, a veces tablet) y
mecánicos en el taller (celular, con las manos ocupadas). Se diseña primero para 360 px de ancho y se
amplía con `sm:`, `md:` y `lg:`.

## Cuatro estados

Toda vista con datos cubre:

| Estado   | Cómo                                                                                |
| -------- | ----------------------------------------------------------------------------------- |
| Cargando | `loading.tsx` con `Skeleton` y `role="status"`; texto oculto "Cargando …"           |
| Error    | `error.tsx` con `Alert` y botón "Reintentar" que llama a `retry()`                  |
| Vacío    | `EmptyState` que explica qué hacer; si es una búsqueda, dice que no hubo resultados |
| Éxito    | Los datos                                                                           |

## Tokens de diseño

Definidos en `src/app/globals.css` dentro de `@theme`. La paleta por defecto de Tailwind está
desactivada (`--color-*: initial`), así que `bg-red-600` o `text-white` no existen.

| Token                                        | Uso                                                |
| -------------------------------------------- | -------------------------------------------------- |
| `brand`, `brand-strong`, `brand-soft`        | Acciones principales, enlaces, hover               |
| `canvas`                                     | Fondo de la página                                 |
| `surface`                                    | Tarjetas, tablas, formularios; texto sobre `brand` |
| `ink`                                        | Texto principal                                    |
| `muted`                                      | Texto secundario                                   |
| `line`                                       | Bordes y separadores                               |
| `success`, `warning`, `danger` y sus `-soft` | Estados (orden lista, vencido, error)              |

- Nada de valores arbitrarios de color (`bg-[#ff0000]`).
- Si falta un color, se agrega un token con nombre semántico, no un color suelto.
- Si un conjunto de clases se repite, se crea un componente en `src/components/ui`, no una clase con
  `@apply`.

## Componentes base

| Componente   | Para                                                                    |
| ------------ | ----------------------------------------------------------------------- |
| `Button`     | Botones; `type="button"` por defecto, variante `primary` o `secondary`  |
| `ButtonLink` | Un enlace que se ve como botón                                          |
| `TextField`  | Label, input, mensaje de ayuda y error asociados con `aria-describedby` |
| `PageHeader` | Título, descripción y acciones de cada página                           |
| `EmptyState` | Estado vacío con acción sugerida                                        |
| `Alert`      | Mensaje de error con `role="alert"`                                     |
| `Skeleton`   | Bloques de carga                                                        |
| `Pagination` | Anterior / Siguiente con `?page=`                                       |

## Formularios

- Server Action + `useActionState`. El botón se deshabilita y dice "Guardando…" mientras `pending`.
- Validación nativa del navegador para lo obvio (`required`, `type="email"`, `minLength`) y la
  validación real la hace la API. Los `errors[]` del Problem Details se muestran debajo de cada campo
  y el `detail` arriba del formulario.
- Si la acción falla, los valores escritos se conservan (`values` en el estado).
- Al crear con éxito se redirige al detalle del recurso.

## Accesibilidad (WCAG 2.2 AA)

- Cada campo tiene `label`; cada imagen tiene `alt`; cada botón tiene texto o `aria-label`.
- Errores con `aria-invalid` y `aria-describedby`; mensajes con `role="alert"` o `role="status"`.
- Se puede completar cada flujo solo con teclado y el foco es visible (`focus-visible:outline`).
- Áreas táctiles de al menos 40 px de alto (`min-h-10`).
- `html lang="es"`.

## Textos

- En español, en segunda persona ("Registra al primer cliente"), sin tecnicismos ("No pudimos cargar
  los clientes", no "Error 500").
- Fechas con `formatDate` (zona `America/La_Paz`) y dinero con `formatMoney` (bolivianos).
- Estados de una orden con las etiquetas de `docs/dominio.md` (Recibida, En proceso, Lista...).
