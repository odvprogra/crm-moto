# Architecture Decision Records

Por qué y cómo se escriben está en la [ADR-0001](0001-registrar-decisiones-de-arquitectura.md).
Las nuevas parten de [la plantilla](template.md).

| #    | Decisión                                                                                   | Estado   |
| ---- | ------------------------------------------------------------------------------------------ | -------- |
| 0001 | [Registrar las decisiones de arquitectura](0001-registrar-decisiones-de-arquitectura.md)   | Aceptada |
| 0002 | [Frontend y backend en dos repositorios Next.js](0002-dos-repositorios-nextjs.md)          | Aceptada |
| 0003 | [Stack del frontend](0003-stack-del-frontend.md)                                           | Aceptada |
| 0004 | [Código en inglés, documentación en español](0004-idioma-del-codigo-y-la-documentacion.md) | Aceptada |
| 0005 | [Las reglas se verifican con herramientas](0005-calidad-automatizada.md)                   | Aceptada |
| 0006 | [Desarrollo asistido por IA](0006-desarrollo-asistido-por-ia.md)                           | Aceptada |

Las ADR 0001, 0002, 0004, 0005 y 0006 son las mismas en `motos-crm-backend`. La 0003 de cada
repositorio describe su propio stack.

## Pendientes

Decisiones que vamos a necesitar pronto:

- Autenticación y roles (sesión con cookie, JWT o Auth.js)
- Gráficos para el panel (recordatorios vencidos, órdenes por estado)
- Despliegue (Vercel u otro)
