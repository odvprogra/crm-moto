# Convenciones de código

Complementa a [arquitectura.md](../arquitectura.md). El ejemplo completo de cada pieza está en
[.claude/skills/ui-feature/reference.md](../../.claude/skills/ui-feature/reference.md).

## Nombres

| Pieza                 | Archivo                                                    | Export                                                 |
| --------------------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| Ruta                  | `src/app/motos/page.tsx`                                   | `export default MotorcyclesPage`                       |
| Feature               | `src/features/motorcycles/`                                | Plural, kebab-case, en inglés                          |
| Lecturas y escrituras | `src/features/motorcycles/api.ts`                          | `listMotorcycles`, `getMotorcycle`, `createMotorcycle` |
| Server Actions        | `src/features/motorcycles/actions.ts`                      | `createMotorcycleAction`                               |
| Tipos                 | `src/features/motorcycles/types.ts`                        | `Motorcycle`, `MotorcycleInput`, `MotorcycleFormState` |
| Componente            | `src/features/motorcycles/components/motorcycle-table.tsx` | `MotorcycleTable`                                      |
| Componente genérico   | `src/components/ui/status-badge.tsx`                       | `StatusBadge`                                          |

- Archivos en kebab-case; componentes en PascalCase con export nombrado (salvo los archivos
  especiales de Next: `page`, `layout`, `loading`, `error`, `not-found`).
- Props tipadas con un `type XxxProps` junto al componente.
- Las interfaces no llevan prefijo `I`.

## TypeScript

- `strict` siempre. Sin `any`, sin `!` (non-null assertion), sin `as` para callar al compilador.
- Tipos de páginas y layouts con los helpers globales de Next: `PageProps<'/clientes/[id]'>`,
  `LayoutProps<'/'>`. `params` y `searchParams` son promesas y se esperan con `await`.
- `async`/`await`, nunca `.then()` encadenado.
- Imports con alias `@/` entre carpetas; relativos dentro de la misma feature.

## Server y client

- Todo es Server Component salvo que necesite estado, eventos o hooks del navegador.
- `'use client'` lo más abajo posible en el árbol: el formulario, no la página.
- `api.ts` empieza con `import 'server-only'` para que nunca termine en el bundle del navegador.
- Las variables de entorno sin prefijo `NEXT_PUBLIC_` solo se leen en el servidor.

## Estilo

- Prettier formatea todo (`npm run format`) y ordena las clases de Tailwind.
- Sin comentarios ni JSDoc. La única excepción es un _por qué_ que el código no puede expresar, en
  una línea.
- Sin `console.log`. Sin código muerto ni comentado.
- Ningún secreto en el repositorio: `.env.local` está ignorado y `.env.example` documenta las
  variables.
