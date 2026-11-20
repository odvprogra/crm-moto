# Architecture Decision Records

Por qué y cómo se escriben está en la [ADR-0001](0001-registrar-decisiones-de-arquitectura.md).
Las nuevas parten de [la plantilla](template.md).

| #    | Decisión                                                                                                    | Estado                                                                  |
| ---- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 0001 | [Registrar las decisiones de arquitectura](0001-registrar-decisiones-de-arquitectura.md)                    | Aceptada                                                                |
| 0002 | [Frontend y backend en dos repositorios Next.js](0002-dos-repositorios-nextjs.md)                           | Reemplazada por [0007](0007-backend-en-microservicios-net.md)           |
| 0003 | [Stack del frontend](0003-stack-del-frontend.md)                                                            | Aceptada                                                                |
| 0004 | [Código en inglés, documentación en español](0004-idioma-del-codigo-y-la-documentacion.md)                  | Aceptada                                                                |
| 0005 | [Las reglas se verifican con herramientas](0005-calidad-automatizada.md)                                    | Aceptada                                                                |
| 0006 | [Desarrollo asistido por IA](0006-desarrollo-asistido-por-ia.md)                                            | Aceptada                                                                |
| 0007 | [El backend son microservicios .NET detrás de un API Gateway](0007-backend-en-microservicios-net.md)        | Aceptada                                                                |
| 0008 | [Sesión con el JWT de Identity en una cookie httpOnly](0008-sesion-con-jwt-en-cookie.md)                    | Aceptada                                                                |
| 0009 | [La identidad visual sigue el mockup MotoFlow del enunciado](0009-identidad-visual-del-mockup.md)           | Reemplazada por [0010](0010-interfaz-sobria-color-solo-para-estados.md) |
| 0010 | [Interfaz sobria: el color solo comunica estados](0010-interfaz-sobria-color-solo-para-estados.md)          | Reemplazada por [0012](0012-identidad-graphite.md)                      |
| 0011 | [Producción con Docker Compose detrás de Caddy](0011-despliegue-de-produccion.md)                           | Propuesta                                                               |
| 0012 | [Identidad "Graphite": grises para la estructura, azul marino para los estados](0012-identidad-graphite.md) | Aceptada                                                                |

Las ADR 0001, 0004, 0005 y 0006 aplican a todo el proyecto. Las decisiones del backend .NET están en
los documentos de la raíz (`Diagrama_Arquitectura.md`, `Proyecto.md`); el despliegue completo, en
`Diagrama_Despliegue.md`.
