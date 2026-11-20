---
name: verify
description: Corre la verificación completa del frontend (formato, lint, tipos, tests y build) y corrige lo que falle. Usar antes de dar una tarea por terminada, antes de commitear o cuando el usuario pide verificar que todo pase.
---

# Verificar

## 1. Pasos

```bash
npm run format
npm run lint
npm run typecheck
npm test
npm run build
```

## 2. Si algo falla

- Corrige la causa. No agregues `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `it.skip` ni
  bajes una regla para que pase.
- Si falla `import/no-restricted-paths`, el import cruza una capa o una feature: muévelo según
  `docs/arquitectura.md` (lo compartido va a `src/components/ui` o `src/lib`).
- Si `build` se queja de datos sin `Suspense` (Cache Components), falta el `loading.tsx` de la ruta
  o el acceso a `params`/`searchParams` está en el layout.
- Si una clase de color no existe, no es un error de Tailwind: la paleta por defecto está
  desactivada. Usa un token de `src/app/globals.css`.
- Si una regla parece estar mal, detente y explícaselo al usuario; cambiarla requiere una ADR.
- Vuelve a correr todos los pasos después de corregir.

## 3. Reporte

Termina con una tabla corta:

| Paso        | Resultado   |
| ----------- | ----------- |
| `format`    | OK          |
| `lint`      | OK          |
| `typecheck` | OK          |
| `test`      | OK, 9 tests |
| `build`     | OK          |

Si algo quedó sin verificar, dilo explícitamente.
