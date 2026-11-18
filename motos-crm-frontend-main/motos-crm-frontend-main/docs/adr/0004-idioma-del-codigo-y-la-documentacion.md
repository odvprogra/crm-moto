# 0004. Código en inglés, documentación en español

- **Estado:** Aceptada
- **Fecha:** 2026-10-16

## Contexto

El equipo, los docentes y los usuarios del taller hablan español. Los frameworks, las librerías y la
mayoría de ejemplos están en inglés, y mezclar idiomas en el código produce nombres como
`getCliente` o `saveMoto`.

## Decisión

Vamos a escribir en inglés todo lo que es código: tipos, funciones, variables, rutas de la API,
tablas, columnas, tests y mensajes de commit.

Vamos a escribir en español todo lo que leen personas: README, ADRs, convenciones, skills y agentes
de IA, descripciones de pull requests, textos de la interfaz, mensajes de error de la API y rutas del
frontend (`/clientes`, `/motos`).

Los términos del negocio se traducen siempre igual, según el glosario de
[docs/dominio.md](../dominio.md).

## Alternativas consideradas

- **Todo en español:** natural para el equipo, pero choca con los nombres del framework y genera
  mezclas.
- **Todo en inglés:** consistente, pero la documentación es para el equipo y los docentes.

## Consecuencias

- **Positivas:** el código se lee uniforme junto al framework; la documentación es cómoda.
- **Negativas:** hay que mantener el glosario y respetarlo; un sinónimo nuevo es un error de revisión.
