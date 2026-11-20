---
name: ui-feature
description: Crea o extiende una feature del frontend (ruta en español con sus estados, lecturas y Server Actions contra la API, componentes y tests) siguiendo la feature de referencia customers. Usar cuando una tarea agrega o cambia una pantalla, un formulario, un componente o una llamada a la API.
---

# Feature en la interfaz

Antes de escribir código lee `docs/arquitectura.md`, `docs/convenciones/codigo.md`,
`docs/convenciones/ui.md` y `docs/convenciones/api.md`. El ejemplo completo y verificado está en
[reference.md](reference.md); úsalo como molde.

## 0. Alcance

- Identifica la feature según el glosario de `docs/dominio.md`: `customers`, `motorcycles`,
  `sales`, `catalog`, `service-orders`, `parts`... Si no existe, créala en `src/features/<feature>/`.
- Revisa en `docs/convenciones/api.md` qué endpoints y `code` de error existen. Si la pantalla
  necesita algo que la API no tiene, **detente**: propón el contrato (método, ruta, body, respuesta,
  errores) y espera confirmación.
- Next.js 16 cambió varias APIs. Ante la duda, lee la guía en `node_modules/next/dist/docs/01-app/`.

```text
src/features/<feature>/
├── types.ts
├── api.ts
├── actions.ts
└── components/
    ├── <entidad>-table.tsx (+ .test.tsx)
    ├── <entidad>-form.tsx  (+ .test.tsx)
    └── <entidad>-details.tsx
src/app/<ruta-en-español>/
├── page.tsx
├── loading.tsx
├── error.tsx
├── nuevo/page.tsx
└── [id]/page.tsx
```

## 1. Tipos y llamadas a la API

1. `types.ts`: la forma exacta del JSON (fechas como `string` ISO), el `XxxInput` que se envía y el
   `XxxFormState` (`message`, `fieldErrors`, `values`).
2. `api.ts` empieza con `import 'server-only'`. Usa `apiFetch` de `@/lib/api/client`. En `getXxx`, un
   `404` devuelve `null`.

## 2. Server Actions

1. `actions.ts` empieza con `'use server'`. Firma `(state, formData) => Promise<XxxFormState>`.
2. Lee el `FormData`, recorta textos y convierte vacíos opcionales a `null`.
3. Si la API responde con `ApiError`, devuelve `fieldErrorsOf(problem)` más los `code` que
   correspondan a un campo, el `detail` como `message` y los `values` enviados.
4. Si sale bien, `redirect()` al detalle. El `redirect` va fuera del `try`.

## 3. Componentes

1. Tabla y detalle: Server Components de presentación que reciben datos por props. La tabla resuelve
   el estado vacío con `EmptyState` (distinto si hay búsqueda).
2. Formulario: `'use client'`, recibe la acción por props, `useFormAction` (conserva lo escrito si
   la API responde con error), `TextField` por campo con `error` desde `state.fieldErrors` y
   `PasswordField` para contraseñas. Botón deshabilitado y "Guardando…" mientras `pending`.
   Una acción sobre un recurso usa `ActionForm`; si no se puede deshacer, con `confirmation`.
3. Si un componente sirve a más de una feature y no sabe del negocio, va a `src/components/ui/`.

## 4. Rutas

1. `page.tsx`: `async`, `PageProps<'/ruta'>`, `await searchParams` / `await params`, llama a `api.ts` y
   compone. `export const metadata = { title: '...' }`.
2. `loading.tsx` con `Skeleton` y `role="status"`; `error.tsx` con `'use client'`, `Alert` y
   `retry()`.
3. Agrega la entrada al menú en `src/components/layout/navigation.ts` (ícono, grupo y roles) y al panel en
   `src/app/page.tsx`.

## 5. Estilos

Solo tokens de `src/app/globals.css` (`bg-accent`, `text-muted`, `border-line`, `bg-surface`...):
colores, tamaños de texto (`text-title`, `text-heading`, `text-caption`...) y radios (`rounded-sm`).
Mobile first. Sin estilos inline, sin valores arbitrarios, sin sombras y sin colores de estado: un
estado se muestra con `StatusBadge`. Detalle en `docs/convenciones/ui.md`.

## 6. Tests

| Pieza      | Test                                                                        |
| ---------- | --------------------------------------------------------------------------- |
| Tabla      | Filas con enlaces al detalle, vacío sin búsqueda, vacío con búsqueda        |
| Formulario | Envía los valores a la acción; muestra errores por campo y conserva valores |
| `lib/`     | Funciones puras                                                             |

## 7. Verificación

Corre la skill `verify`.

## Checklist

- [ ] Cuatro estados: `loading.tsx`, `error.tsx`, `EmptyState`, datos
- [ ] `api.ts` con `server-only`; el navegador no llama a la API
- [ ] Sin imports a otras features (lo verifica ESLint)
- [ ] Textos y rutas en español, código en inglés
- [ ] Accesible: labels, `aria-invalid`, `role="alert"`/`"status"`, foco visible
- [ ] Sin comentarios en el código
- [ ] `lint`, `typecheck`, `test` y `build` en verde
