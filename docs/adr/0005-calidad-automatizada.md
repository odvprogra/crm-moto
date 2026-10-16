# 0005. Las reglas se verifican con herramientas

- **Estado:** Aceptada
- **Fecha:** 2026-10-16

## Contexto

Una convención que solo está escrita se rompe, sobre todo cuando parte del código lo genera una IA.
Las revisiones humanas deberían enfocarse en el negocio, no en el formato ni en qué carpeta importa a
cuál.

## Decisión

Vamos a convertir en verificaciones automáticas todas las reglas que se puedan comprobar:

| Regla                                 | Herramienta                               | Dónde corre                |
| ------------------------------------- | ----------------------------------------- | -------------------------- |
| Formato                               | Prettier                                  | `npm run format:check`, CI |
| Reglas de Next.js, React y TypeScript | `eslint-config-next`                      | `npm run lint`, CI         |
| Sin `any`, sin `!`, sin `console.log` | ESLint                                    | `npm run lint`, CI         |
| Límites entre carpetas                | `import/no-restricted-paths`              | `npm run lint`, CI         |
| Tipos                                 | `tsc --noEmit` (modo estricto)            | `npm run typecheck`, CI    |
| Comportamiento                        | Vitest                                    | `npm test`, CI             |
| Migraciones aplicables (backend)      | `prisma migrate deploy` contra PostgreSQL | CI                         |
| Formato de los commits                | commitlint (Conventional Commits)         | hook `commit-msg`, CI      |

La CI (`.github/workflows/ci.yml`) corre todo en cada pull request. Ninguna regla se desactiva para
que algo pase; si una regla estorba, se cambia con una ADR.

## Alternativas consideradas

- **Biome en lugar de ESLint y Prettier:** más rápido, pero `eslint-config-next` es la configuración
  oficial de Next.js y Biome no cubre sus reglas.
- **Solo revisiones manuales:** dependen de la memoria y el tiempo de quien revisa.

## Consecuencias

- **Positivas:** el formato nunca se discute; un asistente de IA recibe un error concreto y lo
  corrige solo.
- **Negativas:** la verificación completa tarda más que solo compilar. Hay que correr
  `npm run format` antes de commitear (el hook de Claude Code lo hace solo).
