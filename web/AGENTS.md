# MotoFlow · Frontend

Interfaz web de MotoFlow: venta y servicio técnico de motocicletas (clientes, cotizaciones, reservas,
ventas, taller, repuestos e historial por VIN). Proyecto 05 de Ingeniería Web 3 (NUR).

Este archivo es el contexto para asistentes de IA (Claude Code, Copilot, Cursor y otros). Las reglas
completas están en `docs/`; aquí está lo que hay que saber antes de tocar código. El backend son seis
microservicios .NET detrás de un API Gateway (en la raíz del proyecto); las reglas de uso están en
[docs/convenciones/api.md](docs/convenciones/api.md) y cada endpoint en el `README.md` de la raíz.

## Stack

| Capa    | Tecnología                                                                 |
| ------- | -------------------------------------------------------------------------- |
| UI      | Next.js 16 (App Router, Cache Components), React 19, TypeScript 5 estricto |
| Estilos | Tailwind CSS 4 con tokens propios (sin la paleta por defecto)              |
| Datos   | Server Components para leer y Server Actions para escribir                 |
| Tests   | Vitest, Testing Library, jsdom                                             |
| Calidad | ESLint (reglas de Next + límites entre carpetas), Prettier, Husky          |

## Comandos

| Qué               | Comando                               |
| ----------------- | ------------------------------------- |
| Levantar el front | `npm run dev` (http://localhost:3000) |
| Formatear         | `npm run format`                      |
| Lint              | `npm run lint`                        |
| Tipos             | `npm run typecheck`                   |
| Tests             | `npm test`                            |
| Build             | `npm run build`                       |

Para ver datos reales hace falta el Gateway en http://localhost:8080 (`API_URL` en `.env.local`):
`docker compose up -d` desde la raíz. Usuarios de demo: `admin@`, `asesor@`, `recepcion@`, `tecnico@`
y `jefe@motoflow.local`, contraseña `MotoFlow2026!`.

## Arquitectura

```text
src/app/<ruta-en-español>/   Rutas: page.tsx, loading.tsx, error.tsx. Solo componen la feature.
src/features/<feature>/
  api.ts                     Lecturas y escrituras contra la API (server-only)
  actions.ts                 Server Actions ('use server') que usan los formularios
  types.ts                   Tipos del JSON de la API y del estado de los formularios
  components/                Componentes de la feature (+ sus tests)
src/components/ui/           Componentes genéricos: Button, TextField, EmptyState, Alert...
src/components/layout/       Estructura de la app (AppShell)
src/lib/                     Cliente HTTP, Problem Details, formato de fechas y dinero
```

- El navegador nunca llama a la API: los Server Components y las Server Actions lo hacen desde el
  servidor con `apiFetch`.
- Una feature no importa de otra; `components/` y `lib/` no importan features ni rutas. ESLint lo
  verifica.

Detalle en [docs/arquitectura.md](docs/arquitectura.md).

## Reglas que no se negocian

1. **Sin comentarios en el código**, ni JSDoc. Si algo necesita explicación, se renombra o se
   extrae. El código no debe parecer generado.
2. **Código en inglés; textos de la interfaz, rutas y documentación en español.** Usa siempre los
   términos del [glosario](docs/dominio.md#glosario): cliente `customer`, moto `motorcycle`, orden
   de servicio `serviceOrder`... Las rutas van en español: `/clientes`, `/ventas`, `/taller`, `/repuestos`.
3. **El frontend no inventa el contrato.** Si una pantalla necesita un endpoint o campo que no está
   en `docs/convenciones/api.md`, propón el contrato y espera confirmación antes de usarlo.
4. **No se desactiva ninguna verificación** (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`,
   `it.skip`, bajar una regla) para que algo pase. Si una regla estorba, se discute con una ADR.
5. **No se agregan dependencias** sin explicar por qué; si es una decisión relevante, con ADR.
6. **Toda vista con datos** cubre cargando (`loading.tsx`), error (`error.tsx`), vacío
   (`EmptyState`) y éxito.
7. **Solo tokens del tema** (`bg-accent`, `text-muted`, `border-line`...). La paleta por defecto de
   Tailwind está desactivada; si falta un color, se agrega un token con nombre semántico.
8. **Next.js 16 cambió APIs** (`params` y `searchParams` son promesas, `error.tsx` recibe `retry`,
   Cache Components). Antes de usar una API de Next, lee la guía en `node_modules/next/dist/docs/`.
9. **Antes de dar algo por terminado**, corre la verificación completa (skill `verify`).
10. **Commits en Conventional Commits**, en inglés: `feat(customers): add customer detail page`.
    Nunca en `main` directamente, nunca `--no-verify`.

## Documentación

| Tema                          | Archivo                                                      |
| ----------------------------- | ------------------------------------------------------------ |
| Arquitectura                  | [docs/arquitectura.md](docs/arquitectura.md)                 |
| Dominio y glosario            | [docs/dominio.md](docs/dominio.md)                           |
| Convenciones de código        | [docs/convenciones/codigo.md](docs/convenciones/codigo.md)   |
| Interfaz y accesibilidad      | [docs/convenciones/ui.md](docs/convenciones/ui.md)           |
| Contrato de la API            | [docs/convenciones/api.md](docs/convenciones/api.md)         |
| Tests                         | [docs/convenciones/testing.md](docs/convenciones/testing.md) |
| Git, PRs y Definition of Done | [docs/convenciones/git.md](docs/convenciones/git.md)         |
| Decisiones (ADRs)             | [docs/adr/README.md](docs/adr/README.md)                     |

## Flujo de trabajo

1. Entender la historia: criterios de aceptación, pantallas y endpoints que necesita.
2. Implementar siguiendo la feature de referencia `customers`
   (`.claude/skills/ui-feature/reference.md`).
3. Tests de los componentes.
4. Verificar.
5. Revisar arquitectura e interfaz antes del pull request.
6. Commits y pull request con la plantilla de `.github/pull_request_template.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
