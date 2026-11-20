# 0002. Frontend y backend en dos repositorios Next.js

- **Estado:** Reemplazada por [0007](0007-backend-en-microservicios-net.md)
- **Fecha:** 2026-10-16

## Contexto

La materia pide React con TypeScript y Next.js. El equipo quiere dividir el trabajo entre interfaz y
API, con despliegues y revisiones independientes, y practicar el diseño de un contrato HTTP explícito.

## Decisión

Vamos a tener dos repositorios:

- `motos-crm-frontend`: Next.js 16 con App Router. Server Components para leer y Server Actions para
  escribir; llama a la API desde el servidor.
- `motos-crm-backend`: Next.js 16 sin páginas, solo Route Handlers bajo `/api/v1`, con Prisma y
  PostgreSQL.

El contrato entre ambos es [docs/convenciones/api.md](../convenciones/api.md), copiado en los dos
repositorios. El backend es la fuente de verdad.

## Alternativas consideradas

- **Un solo Next.js full-stack:** más simple de desplegar, pero mezcla UI y acceso a datos y diluye
  el contrato de la API.
- **Monorepo con workspaces:** permitiría compartir tipos, pero agrega herramientas (workspaces,
  pipelines por paquete) que el equipo no necesita todavía.
- **Backend en Express o NestJS:** otro framework que aprender; Next.js ya cubre Route Handlers.

## Consecuencias

- **Positivas:** cada lado se desarrolla, prueba y revisa por separado; el contrato queda escrito.
- **Negativas:** los tipos del JSON se duplican en el frontend y hay que mantener `api.md`
  sincronizado. Para levantar el sistema completo se corren dos procesos.
