# 0001. Registrar las decisiones de arquitectura

- **Estado:** Aceptada
- **Fecha:** 2026-10-16

## Contexto

El proyecto lo desarrollan cuatro personas durante el semestre, con ayuda de asistentes de IA. Las
decisiones técnicas se toman en reuniones o chats y después nadie recuerda por qué se eligió algo, ni
si una alternativa ya se descartó.

## Decisión

Vamos a registrar cada decisión técnica relevante como una Architecture Decision Record (ADR) en
`docs/adr/`, con el formato de [template.md](template.md): contexto, decisión, alternativas y
consecuencias. Las ADRs no se editan después de aceptadas; si la decisión cambia, una ADR nueva la
reemplaza. Las ADRs que afectan a los dos repositorios se copian en ambos con el mismo número.

## Alternativas consideradas

- **Wiki de GitHub:** queda fuera del código y no pasa por pull request.
- **No documentar:** las mismas discusiones se repiten y los asistentes de IA no tienen contexto.

## Consecuencias

- **Positivas:** el motivo de cada decisión queda junto al código y se revisa en el PR.
- **Negativas:** escribir una ADR toma tiempo; se reservan para decisiones que cuestan revertir.
