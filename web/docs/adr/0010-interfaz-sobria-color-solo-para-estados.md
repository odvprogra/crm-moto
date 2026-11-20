# 0010. Interfaz sobria: el color solo comunica estados

- **Estado:** Reemplazada por [0012](0012-identidad-graphite.md)
- **Fecha:** 2026-11-09

## Contexto

La [ADR-0009](0009-identidad-visual-del-mockup.md) llevó los colores del mockup a la interfaz: un
punto de color por módulo en el menú, cifras del resumen en naranja, azul y verde, y estados como
pastillas sólidas en mayúsculas. Al usarla, el equipo la vio recargada: demasiados colores compitiendo
y poca seriedad para una herramienta de trabajo diario.

## Decisión

Vamos a usar una interfaz de un solo color: azul marino (`brand`) para la barra superior, el botón
principal, los enlaces y el módulo activo, y tinta, gris y blanco para todo lo demás. El color queda
reservado para comunicar un estado o un mensaje (`success`, `warning`, `danger`). Las cifras del
resumen van en `ink`; los estados son pastillas neutras con un punto de color; el menú usa íconos de
línea. Se eliminan los tokens `sales`, `workshop`, `parts` y `customers`.

## Alternativas consideradas

- **Mantener los colores por módulo:** es lo que el equipo encontró chillón.
- **Pastillas en tono suave (fondo claro y texto de color):** reducen el ruido, pero con ocho estados
  la tabla sigue llena de colores distintos.
- **Quitar todo el color, también de los estados:** se pierde la lectura rápida de un estado
  bloqueado o con error.

## Consecuencias

- **Positivas:** la interfaz se ve más seria y lo importante (un error, un estado bloqueado) resalta
  porque es lo único con color.
- **Negativas:** se aleja del mockup del enunciado; los estados se distinguen sobre todo por su texto
  y hay que cuidar que las etiquetas sean claras.
