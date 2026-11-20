# 0003. Stack del frontend

- **Estado:** Aceptada
- **Fecha:** 2026-10-16

## Contexto

La interfaz consume una API separada ([ADR-0002](0002-dos-repositorios-nextjs.md)). Hay que decidir
dónde se hacen las llamadas, cómo se manejan los formularios y cómo se mantiene un diseño coherente
entre cuatro personas.

## Decisión

Vamos a usar:

| Necesidad  | Herramienta                                                            |
| ---------- | ---------------------------------------------------------------------- |
| Framework  | Next.js 16 con App Router y Cache Components (lo que trae por defecto) |
| Lecturas   | Server Components que llaman a la API con `apiFetch` (server-only)     |
| Escrituras | Server Actions + `useActionState`                                      |
| Estilos    | Tailwind CSS 4 con tokens propios y la paleta por defecto desactivada  |
| Tests      | Vitest, Testing Library y jsdom                                        |

El navegador nunca llama directo a la API.

## Alternativas consideradas

- **Llamar a la API desde el navegador con `fetch` o TanStack Query:** necesita CORS, expone la URL
  de la API y agrega una librería de estado; no hace falta para un CRM interno.
- **Formularios con React Hook Form y Zod en el cliente:** más control, pero duplica la validación
  que ya hace la API. Si un formulario lo necesita, se discute con una ADR.
- **Una librería de componentes (shadcn/ui, MUI):** acelera al inicio, pero el equipo quiere
  practicar componentes propios y accesibles con pocos elementos.

## Consecuencias

- **Positivas:** menos JavaScript en el navegador, sin CORS, la sesión futura queda en el servidor;
  la paleta cerrada obliga a usar los tokens.
- **Negativas:** cada ruta con datos necesita `loading.tsx` por Cache Components; los Server
  Components async no se prueban con Testing Library, así que la lógica se saca a componentes
  testeables.
