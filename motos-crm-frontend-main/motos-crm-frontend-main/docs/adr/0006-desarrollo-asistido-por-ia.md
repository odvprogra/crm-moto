# 0006. Desarrollo asistido por IA

- **Estado:** Aceptada
- **Fecha:** 2026-10-16

## Contexto

El proyecto se desarrolla con asistentes de IA (principalmente Claude Code). Sin contexto, un
asistente inventa estructuras, mezcla estilos y usa APIs viejas de Next.js o Prisma. Distintos
integrantes pueden usar herramientas distintas.

## Decisión

Vamos a tratar el contexto para la IA como parte del código del proyecto:

- **`AGENTS.md`** en la raíz es la fuente única: qué es el proyecto, comandos, reglas que no se
  negocian y dónde está cada documento. Lo leen Claude Code, Copilot, Cursor y otros.
- **`CLAUDE.md`** importa `AGENTS.md` y lista las skills, agentes y hooks de Claude Code.
- **Skills** (`.claude/skills/`) para los flujos que se repiten: crear una feature, cambiar la base
  de datos, verificar, escribir una ADR, preparar un pull request. Cada skill de feature trae un
  `reference.md` con código verificado que se usa como molde.
- **Agentes** (`.claude/agents/`) con un rol acotado: analizar una historia, escribir tests, revisar
  la arquitectura y, en el frontend, revisar la interfaz.
- **Hooks** que formatean con Prettier cada archivo que la IA edita.
- **Permisos** en `.claude/settings.json`: se permiten los comandos de verificación y se bloquean
  el push forzado, `--no-verify`, el push directo a `main` y la lectura de `.env`.
- La documentación oficial de Next.js viene en `node_modules/next/dist/docs/` y la de Prisma 7 como
  skills; los asistentes la consultan antes de usar una API.
- Todo el código generado pasa por la misma revisión humana y la misma CI.

## Alternativas consideradas

- **Solo un prompt largo en `CLAUDE.md`:** crece sin orden y no sirve a quien usa otra herramienta.
- **Sin configuración:** cada persona obtiene resultados distintos y el código pierde coherencia.

## Consecuencias

- **Positivas:** la IA produce código con la misma estructura sin importar quién la use; las skills
  documentan los flujos también para las personas.
- **Negativas:** las skills y los ejemplos de referencia hay que mantenerlos al día. Si una
  convención cambia, se actualiza en el mismo pull request.
