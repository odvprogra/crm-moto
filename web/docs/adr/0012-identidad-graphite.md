# 0012. Identidad "Graphite": grises para la estructura, azul marino para los estados

- **Estado:** Aceptada
- **Fecha:** 2026-11-13

## Contexto

La [ADR-0010](0010-interfaz-sobria-color-solo-para-estados.md) dejó la interfaz en un solo color, pero
conservó verde, ámbar y rojo en los estados, una barra superior azul marino y tarjetas blancas sobre
un fondo gris. El equipo pidió llevar a MotoFlow la identidad "Graphite" de otra aplicación suya
(EduTrack, de escritorio): más densa, sin sombras y sin colores de estado.

## Decisión

Vamos a adoptar Graphite adaptada a la web:

- La estructura la llevan los grises (`canvas`, `surface`, `line`, `muted`, `ink`) y el azul marino
  (`accent`) queda para la acción principal, los enlaces, la selección y el avance de un estado.
- Se eliminan `success` y `warning`. Un estado se distingue por su marca (anillo, medio anillo,
  círculo con check, check, aspa, triángulo) y por el peso del texto. `danger` solo aparece en
  errores y al pasar el cursor por una acción destructiva.
- La barra superior desaparece: un rail lateral de 240 px, plegable a 52 px, lleva la marca, los
  módulos y la cuenta. En celular queda una barra fina con el botón del menú.
- Inter como tipografía, texto base de 13 px, esquinas de 3 px, bordes de 1 px y ninguna sombra.
- Solo modo claro. El movimiento se limita a fundidos de 180 ms y al ancho del rail.

## Alternativas consideradas

- **Mantener la ADR-0010:** no responde al pedido y deja dos identidades distintas entre las
  aplicaciones del equipo.
- **Copiar Graphite tal cual, con modo oscuro, atajos globales y controles de 28 px:** el modo oscuro
  se descartó a pedido del equipo; `Ctrl+1…5` choca con las pestañas del navegador; y los controles
  compactos no sirven a los técnicos que usan el celular, así que en pantallas táctiles se mantienen
  los 40 px y el texto de 16 px en los campos.
- **Conservar los colores de estado con la nueva estructura:** contradice el principio de Graphite y
  vuelve a llenar las tablas de colores.

## Consecuencias

- **Positivas:** más filas visibles por pantalla, una sola identidad con EduTrack y estados que se
  entienden sin depender del color (útil para daltonismo e impresión).
- **Negativas:** un estado bloqueado ya no salta a la vista por color, depende de la marca y de la
  negrita; el anillo de foco (`accent-muted`) tiene poco contraste por sí solo, por eso los campos
  además cambian el borde a `accent`; la interfaz se aleja todavía más del mockup del enunciado.
