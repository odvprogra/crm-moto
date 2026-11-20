# Arquitectura del frontend

## Vista general

```text
Navegador ──► MotoFlow Web (Next.js, :3000) ──HTTP/JSON + JWT──► API Gateway (:8080) ──► 6 microservicios
               Server Components (leer)
               Server Actions (escribir)
```

El navegador solo habla con el frontend. Las lecturas se hacen en Server Components y las escrituras
en Server Actions; ambos llaman a la API desde el servidor con `apiFetch` (`src/lib/api/client.ts`).
Así no hay CORS, la URL de la API no llega al navegador y el token de sesión (cookie `httpOnly`) se
queda en el servidor. Ver [ADR-0008](adr/0008-sesion-con-jwt-en-cookie.md). Ver [ADR-0003](adr/0003-stack-del-frontend.md).

## Carpetas

| Carpeta                   | Qué va                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------- |
| `src/app/`                | Rutas en español. `page.tsx` compone la feature; sin lógica de datos                  |
| `src/features/<feature>/` | Todo lo de un concepto del negocio: `api.ts`, `actions.ts`, `types.ts`, `components/` |
| `src/components/ui/`      | Componentes genéricos sin conocimiento del negocio                                    |
| `src/components/layout/`  | Estructura de la aplicación                                                           |
| `src/lib/`                | Cliente HTTP, Problem Details, formato de fechas y dinero                             |
| `src/test/`               | Configuración de Vitest                                                               |

## Una ruta

```text
src/app/clientes/
├── page.tsx         Server Component: lee searchParams, llama a features/customers/api, compone
├── loading.tsx      Estado "cargando" (skeleton con role="status")
├── error.tsx        Estado "error" ('use client', mensaje y botón que llama a retry())
├── nuevo/page.tsx   Formulario: pasa la Server Action al componente cliente
└── [id]/page.tsx    Detalle: notFound() si la API responde 404
```

El estado "vacío" lo resuelve el componente de la feature con `EmptyState`.

## Una feature

| Archivo                    | Responsabilidad                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `types.ts`                 | Forma exacta del JSON de la API y del estado de los formularios                                             |
| `api.ts`                   | `import 'server-only'`. Funciones `listXxx`, `getXxx`, `createXxx` con `apiFetch`                           |
| `actions.ts`               | `'use server'`. Leen `FormData`, llaman a `api.ts`, traducen Problem Details a errores por campo, redirigen |
| `components/xxx-table.tsx` | Presentación: recibe datos por props, sin llamadas a la API                                                 |
| `components/xxx-form.tsx`  | `'use client'`. Recibe la acción por props y usa `useActionState`                                           |

El formulario recibe la Server Action como prop en lugar de importarla. Así el test le pasa una
función falsa y no necesita servidor.

## Reglas de dependencias

| Desde            | Puede importar                    | No puede importar                   |
| ---------------- | --------------------------------- | ----------------------------------- |
| `src/app`        | `features`, `components`, `lib`   |                                     |
| `src/features/x` | Sus archivos, `components`, `lib` | Otras features, `src/app`           |
| `src/components` | `lib`, otros `components`         | `features`, `src/app`               |
| `src/lib`        | Librerías externas                | `features`, `components`, `src/app` |

Lo verifica ESLint con `import/no-restricted-paths` (la lista de features se arma sola leyendo
`src/features/`).

## Errores de la API

`apiFetch` lanza `ApiError` con el Problem Details de la API. Según dónde ocurre:

| Dónde            | Qué se hace                                                                        |
| ---------------- | ---------------------------------------------------------------------------------- |
| Lectura de lista | Se deja subir: lo muestra `error.tsx`                                              |
| Lectura de uno   | `404` → `null` en `api.ts` → `notFound()` en la página                             |
| Server Action    | Se devuelve `{ message, fieldErrors, values }`; el formulario lo muestra por campo |

Los `code` de la API se usan para decidir el mensaje o el campo
(`customer.document_taken` → campo `documentId`).

## Caché

`cacheComponents` está activo. Las lecturas a la API no se cachean (siempre datos frescos) y por eso
cada ruta con datos necesita su `loading.tsx`. Si más adelante se cachea algo con `'use cache'`, se
documenta con una ADR.

## Sesión y permisos

- `src/proxy.ts` redirige a `/login` si no hay una sesión válida.
- `src/lib/auth/session.ts` lee la cookie (`getSession`, `requireSession`); cada página llama a
  `requireSession(PERMISSIONS.x)` con los roles de `src/lib/auth/roles.ts`.
- El menú (`src/components/layout`) se arma con los módulos que permite el rol, dentro de un
  `<Suspense>` porque leer la cookie es dinámico.

## Acciones

Las acciones sobre un recurso (aceptar, entregar, asignar técnico…) usan `ActionForm` y una Server
Action que llama a `runAction` (`src/lib/actions.ts`): si la API responde con error devuelve el
`detail` para mostrarlo; si sale bien llama a `refresh()` para volver a pintar la página.
