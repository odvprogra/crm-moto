@AGENTS.md

## Claude Code

### Skills

| Skill          | Cuándo                                                        |
| -------------- | ------------------------------------------------------------- |
| `ui-feature`   | Agregar o cambiar una pantalla, un formulario o un componente |
| `verify`       | Antes de dar una tarea por terminada                          |
| `adr`          | Cuando se toma o se cambia una decisión técnica               |
| `pull-request` | Solo cuando el usuario lo pide con `/pull-request`            |

### Agentes

| Agente                  | Cuándo                                                  |
| ----------------------- | ------------------------------------------------------- |
| `story-analyst`         | Al empezar una historia nueva o ante un pedido ambiguo  |
| `test-writer`           | Después de implementar, o cuando faltan casos de prueba |
| `architecture-reviewer` | Antes de un pull request                                |
| `ui-reviewer`           | Antes de un pull request que cambia pantallas           |

### Hooks

Cada vez que Claude edita un archivo `.ts`, `.tsx`, `.css`, `.json` o `.md`, un hook lo formatea con
Prettier y ordena las clases de Tailwind (`.claude/hooks/format.mjs`).
