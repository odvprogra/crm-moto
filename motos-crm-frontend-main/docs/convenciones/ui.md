# Convenciones de interfaz

## Público

La usa el personal de la concesionaria: asesores y recepción en computadora o tablet, técnicos en el
taller con el celular. Se diseña primero para 360 px y se amplía con `sm:`, `md:` y `lg:`.

## Identidad visual

"Graphite" ([ADR-0012](../adr/0012-identidad-graphite.md)): la estructura la llevan los grises y el
azul marino se reserva para la acción principal, los enlaces, la selección y el avance de un estado.
Solo modo claro.

- **Sin colores de estado.** No hay verde ni ámbar. Un estado se expresa con la marca de
  `StatusBadge` y con el peso del texto; `danger` solo aparece en errores y al pasar el cursor por
  una acción destructiva.
- **Forma:** esquinas de 3 px (`rounded-sm`), bordes de 1 px y ninguna sombra. Las píldoras y los
  puntos usan `rounded-full`.
- **Superficies:** la página es `canvas` (blanco). `surface` queda para el rail, las tarjetas de
  indicadores, los avisos y las tarjetas de formulario. Las tablas y las secciones van directo sobre
  `canvas`; los campos siempre son `canvas`, también dentro de una tarjeta.
- **Botones:** el único con relleno es el principal (`accent`). El resto son de contorno; el
  peligroso se pinta de `danger` solo al pasar el cursor.
- **Íconos:** de línea, monocromos y de 16 px (`Icon`), con el color del texto.

### Tipografía (Inter)

| Clase           | Tamaño  | Uso                                                        |
| --------------- | ------- | ---------------------------------------------------------- |
| `text-display`  | 22 px   | Cifra de un indicador, en `font-semibold`                  |
| `text-title`    | 20 px   | Título de página, en `font-semibold`                       |
| `text-heading`  | 15 px   | Encabezado de sección o de tarjeta, en `font-semibold`     |
| `text-body`     | 13 px   | Texto base; ya lo hereda todo, no hace falta ponerlo       |
| `text-label`    | 12 px   | Etiqueta de campo (`font-medium`) y código en `font-mono`  |
| `text-caption`  | 11,5 px | Dato secundario, ayuda y cabecera de tabla, en `muted`     |
| `text-overline` | 11 px   | Etiqueta de grupo en mayúsculas, `font-semibold` y `muted` |
| `text-control`  | 16 px   | Texto de los campos en pantallas táctiles                  |

Solo existen los pesos normal, `font-medium` y `font-semibold`.

### Estados sin color

`StatusBadge` recibe `{ label, tone }` de `src/lib/labels.ts`. El tono dice en qué punto está el
recurso, no de qué color pintarlo:

| Tono        | Marca                  | Para                                             |
| ----------- | ---------------------- | ------------------------------------------------ |
| `pending`   | Anillo gris            | Todavía no empezó: recibida, creada, prospecto   |
| `active`    | Anillo azul a medias   | En curso: diagnóstico, en proceso, enviada       |
| `done`      | Círculo azul con check | Llegó a donde debía: lista, aceptada, disponible |
| `closed`    | Check gris             | Cerrado y archivado: entregada, vendida          |
| `cancelled` | Aspa gris              | No siguió: cancelada, rechazada, vencida         |
| `attention` | Triángulo y negrita    | Alguien tiene que actuar: sin stock, bajo mínimo |

### Movimiento

Fundido de 180 ms al cambiar de página (`src/app/template.tsx`), al abrir el menú del celular y al
expandir el rail; el rail cambia de ancho en 180 ms. No hay traslados ni escalas, y con
`prefers-reduced-motion` todo es instantáneo.

## Estructura de la pantalla

- **Rail** (`src/components/layout`): 240 px sobre `surface` con borde derecho. Arriba, el botón que
  lo pliega a 52 px y la marca; en medio, los módulos por grupo; abajo, el usuario, su rol y "Salir".
  La preferencia se guarda en la cookie `motoflow-sidebar`.
- Los módulos se declaran en `navigation.ts` con su ícono, su grupo (General, Comercial, Postventa,
  Sistema) y los roles que lo ven. El activo usa `accent-subtle` de fondo y texto `accent` en
  `font-semibold`; al pasar el cursor, `line`.
- Plegado, cada módulo muestra su nombre como tooltip al pasar el cursor o al enfocarlo.
- Un módulo puede llevar un conteo (`CountBadge`). `src/app/layout.tsx` se lo pasa a `AppShell` en
  `badges`, por ruta; hoy lo usa Avisos con los avisos sin leer.
- **Celular:** una barra fina con el botón del menú y la marca. El menú es un cajón (`<dialog>`) con
  el mismo contenido del rail; se cierra con Escape, tocando fuera o al elegir un módulo.
- **Contenido:** 24 px arriba y abajo y 32 px a los lados (16 px en celular). Las secciones de una
  página de detalle se separan 20 px (`gap-5`).

## Patrones

- **Tabla:** sobre `canvas`, sin tarjeta. Cabecera en `text-caption text-muted`; cada fila con
  `border-b border-line hover:bg-surface`; celdas `px-3 py-2`. El primer dato es el enlace al detalle.
- **Sección** (`Section`): encabezado de 15 px con una línea de 1 px debajo, sin tarjeta.
- **Pestañas** (`SectionNav`): la activa lleva una línea `accent` de 2 px sobre la base de 1 px. Si
  la pestaña depende de un parámetro de búsqueda, la página pasa `active`.
- **Selección:** `accent-subtle` más una marca estructural: la franja izquierda de 2 px de un aviso
  sin leer o el borde `accent` de la opción elegida.
- **Avisos:** `Alert` para errores (`role="alert"`, borde y texto `danger`) y `Notice` para lo demás
  (`role="status"`); `tone="success"` usa `accent-subtle` con texto `accent`.
- **Enlaces:** `text-accent`, subrayados solo al pasar el cursor.
- **Foco:** anillo `accent-muted` de 2 px en todo lo enfocable, definido una sola vez en
  `globals.css`; los campos además cambian el borde a `accent`. No se agregan clases `outline-*`.

## Cuatro estados

| Estado   | Cómo                                                                           |
| -------- | ------------------------------------------------------------------------------ |
| Cargando | `loading.tsx` con `PageLoading` (`role="status"`)                              |
| Error    | `error.tsx` con `PageError` y "Reintentar" que llama a `retry()`               |
| Vacío    | `EmptyState` que explica qué hacer; si hay filtro, dice que no hubo resultados |
| Éxito    | Los datos                                                                      |

## Tokens de diseño

Definidos en `src/app/globals.css` (`@theme`), el único archivo con colores literales. La paleta, los
tamaños de texto, los radios y las sombras por defecto de Tailwind están desactivados.

| Token           | Valor                 | Uso                                                |
| --------------- | --------------------- | -------------------------------------------------- |
| `accent`        | `#1E3A8A`             | Botón principal, enlaces, módulo activo, marcas    |
| `accent-strong` | `#1A3175`             | Botón principal al pasar el cursor                 |
| `accent-subtle` | `accent` al 7 %       | Selección                                          |
| `accent-muted`  | `accent` al 35 %      | Anillo de foco y borde de los avisos de éxito      |
| `on-accent`     | `#FFFFFF`             | Texto sobre `accent`                               |
| `canvas`        | `#FFFFFF`             | Fondo de la página y de los campos                 |
| `surface`       | `#F8F9FA`             | Rail, tarjetas, avisos, fila al pasar el cursor    |
| `ink` / `muted` | `#111827` / `#6B7280` | Texto y texto secundario                           |
| `line`          | `#E5E7EB`             | Bordes y separadores                               |
| `danger`        | `#9B1C1C`             | Errores y acciones destructivas al pasar el cursor |
| `scrim`         | Negro al 35 %         | Velo detrás del menú del celular                   |

Todos los pares de texto cumplen contraste AA. Si falta un color se agrega un token con nombre
semántico; un estado nuevo no es motivo para agregar un color.

## Componentes base (`src/components/ui`)

| Componente                                                              | Para                                                                                                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Button`, `ButtonLink`                                                  | Variantes `primary`, `secondary`, `danger`                                                                                 |
| `TextField`, `SelectField`, `TextAreaField`                             | Campos con label, ayuda y error accesibles                                                                                 |
| `PasswordField`                                                         | Campo de contraseña con el botón para mostrar u ocultar lo escrito                                                         |
| `ActionForm`                                                            | Acción simple con Server Action: muestra el error de la API y "Procesando…"; con `confirmation` pregunta antes de ejecutar |
| `useFormAction`                                                         | Estado y envío de un formulario propio sin perder lo escrito cuando la API responde con error                              |
| `PageHeader`, `Section`, `DetailsList`                                  | Estructura de las páginas                                                                                                  |
| `StatusBadge`                                                           | Estado con etiqueta y marca según el tono de `src/lib/labels.ts`                                                           |
| `KpiCard`                                                               | Indicador del resumen                                                                                                      |
| `ListFilters`, `Pagination`, `SectionNav`                               | Búsqueda, filtros (con "Limpiar" cuando hay alguno), páginas y pestañas                                                    |
| `EmptyState`, `Alert`, `Notice`, `PageLoading`, `PageError`, `Skeleton` | Estados y avisos                                                                                                           |
| `Icon`                                                                  | Íconos de línea de 16 px                                                                                                   |
| `CountBadge`                                                            | Píldora con un conteo; no se muestra si es cero                                                                            |
| `AutoRefresh`                                                           | Vuelve a pedir la página cada 2 s mientras se espera un cambio que llega por eventos                                       |
| `CONTROL`, `CHOICE` (`control.ts`)                                      | Clases de un campo y de una casilla sueltos, fuera de `TextField`                                                          |

## Formularios

- Server Action + `useFormAction` (envuelve `useActionState`). El botón se deshabilita mientras
  `pending`.
- Validación nativa para lo obvio; la validación real la hace la API. El `detail` va arriba y los
  `errors[]` debajo de cada campo.
- **Lo escrito se conserva después de un error.** React vacía el formulario cuando termina una
  acción; `useFormAction` y `ActionForm` lo evitan, y `ActionForm` solo lo limpia cuando sale bien.
- Toda contraseña va con `PasswordField`.
- **Una acción que no se puede deshacer pregunta antes** (cancelar una orden, una venta o una
  reserva, rechazar una cotización, desactivar un usuario): `ActionForm` con `confirmation`, cuyo
  texto dice qué pasa después y qué más se ve afectado.
- Al crear con éxito se redirige al detalle; las acciones sobre un recurso refrescan la página
  (`runAction` en `src/lib/actions.ts`).
- Si el resultado depende de otro servicio (la reserva espera a que se bloquee la unidad), la
  pantalla lo dice, ofrece "Actualizar" y además usa `AutoRefresh`.

## Permisos en la interfaz

Cada página llama a `requireSession(PERMISSIONS.x)`; un rol sin permiso vuelve al Resumen con un
aviso. Las acciones que un rol no puede hacer no se muestran. Ocultar no protege: el backend valida.

## Accesibilidad (WCAG 2.2 AA)

- Cada campo tiene `label`; cada botón tiene texto.
- Errores con `aria-invalid`, `aria-describedby` y `role="alert"`; mensajes con `role="status"`.
- Todo se puede usar con teclado y el foco es visible.
- Los controles miden 32 px con mouse y al menos 40 px en pantallas táctiles (`pointer-coarse:`),
  donde los campos además usan texto de 16 px para que el celular no haga zoom al enfocarlos.
- El estado nunca depende solo del color: lo dicen la etiqueta y la forma de la marca.
- `html lang="es"`.

## Textos

- En español, en segunda persona y sin tecnicismos.
- Fechas con `formatDate`/`formatDateTime` (zona `America/La_Paz`) y dinero con `formatMoney`.
