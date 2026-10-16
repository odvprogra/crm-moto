# Estrategia de tests

Se prueba lo que ve y hace el usuario, no detalles internos del componente.

| Qué                         | Cómo                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| Componentes de presentación | Se renderizan con datos y se verifica el DOM: textos, enlaces, estado vacío                            |
| Formularios                 | Se les pasa una acción falsa (`vi.fn`): envía los valores, muestra errores por campo, conserva valores |
| Funciones de `lib/`         | Tests unitarios directos                                                                               |
| Server Components async     | No se prueban con Testing Library; su lógica va a funciones o componentes testeables                   |

- Vitest + Testing Library + jsdom. El archivo `xxx.test.tsx` va al lado del archivo que prueba.
- Consultas por rol y por label (`getByRole`, `getByLabelText`), no por clase CSS ni por `data-testid`
  salvo que no haya otra forma.
- Interacciones con `userEvent`, no con `fireEvent`.
- `server-only` está simulado en `src/test/setup.ts`, así que `lib/` y `api.ts` se pueden importar.
- Descripciones en inglés que describen la conducta:
  `it('shows the backend errors next to each field and keeps the values')`.
- Una conducta por test. Preparación, acción y verificación separadas por líneas en blanco.
- El ejemplo de cada tipo está en
  [.claude/skills/ui-feature/reference.md](../../.claude/skills/ui-feature/reference.md).

## Qué no se hace

- Tests que llaman a la API real.
- Snapshots de componentes enteros.
- `it.skip` o `it.only` en un commit.
- Cambiar un test para que pase cuando lo que está mal es el código.
