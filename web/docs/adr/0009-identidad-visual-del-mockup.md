# 0009. La identidad visual sigue el mockup MotoFlow del enunciado

- **Estado:** Reemplazada por [0010](0010-interfaz-sobria-color-solo-para-estados.md)
- **Fecha:** 2026-11-08

## Contexto

El PDF del docente incluye un mockup de MotoFlow: barra azul marino, módulos Ventas (naranja), Taller
(azul), Repuestos (teal) y Clientes (verde), tarjetas de indicadores y estados como pastillas de
color. La plantilla traía la paleta naranja quemado de MotoCRM.

## Decisión

Vamos a usar los colores del mockup como tokens semánticos (`brand`, `sales`, `workshop`, `parts`,
`customers`) ajustando los tonos para cumplir contraste AA con texto blanco. Los estados de cada
recurso tienen etiqueta y color centralizados en `src/lib/labels.ts`.

## Alternativas consideradas

- **Mantener la paleta de MotoCRM:** no se parece al mockup que evaluará el docente.
- **Copiar los colores exactos del mockup:** el naranja y el verde originales no alcanzan contraste
  AA con texto blanco en las pastillas.

## Consecuencias

- **Positivas:** la interfaz coincide con el mockup y los estados se ven igual en todas las pantallas.
- **Negativas:** si el equipo cambia la identidad, hay que ajustar los tokens y revisar el contraste.
