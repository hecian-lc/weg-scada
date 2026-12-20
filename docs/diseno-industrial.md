# Línea de diseño — estilo industrial (ISA-101)

Guía obligatoria para **toda** interfaz nueva o modificada del portal (`frontend-react/`): pantallas, paneles, diálogos, componentes. Si algo no está cubierto acá, se decide siguiendo los principios y se agrega a esta guía en el mismo PR.

## Principios

1. **Sala de control, no app de oficina.** Pantallas sobrias, legibles a distancia, sin adornos: el color se reserva para el estado del proceso (ISA-101).
2. **Una sola forma de hacer cada cosa.** Mismo componente, mismo tamaño y mismo texto para la misma función en todo el portal.
3. **El dato manda.** Números grandes en JetBrains Mono con su unidad; etiquetas chicas y atenuadas.
4. **Nunca un valor viejo.** Sin dato fresco se muestra «—» en gris (`--bar-stale`).
5. **Claro y oscuro.** Todo color sale de tokens; nada de hex sueltos en componentes.

## Tokens (fuente: `frontend-react/src/index.css`)

| Uso | Tokens | Regla |
|---|---|---|
| Superficies y texto | `--background`, `--card`, `--foreground`, `--muted-foreground`, `--border`, `--input` | Vía clases de Tailwind (`bg-card`, `text-muted-foreground`…) |
| Acción principal | `--primary` (por defecto el de la marca HECIAN LC: azul profundo #1F3A68 en claro, cian #13A3B4 con texto #121417 en oscuro; el superadmin puede cambiarlo en Marca) | Solo botones principales, foco y selección |
| Botones y foco | `--hlc-*` de `src/marca/hecian-botones.css` (copia del repo de marca, no se edita); foco `--ring` #0B7480 / #5CC6D3 | Los botones salen solo de `Button`; nunca colores de estado en un botón |
| Estados del proceso | `--hlc-estado-*` de `src/marca/hecian-estados.css` (copia del repo de marca, no se edita); `--p1`/`--p2`/`--p3`/`--st-com` apuntan a ellos; `--st-run` es el verde de marcha / cerrado de IEC 60073 (#1E7B34 en claro, #3FB950 en oscuro; decidido el 2026-11-29); `--bar-*`, `--zona-*` | **Intocables y no personalizables.** Solo para estado/alarma, nunca decoración, botones, gráficos ni errores de la app. Naranja y amarillo nunca como color de texto (`--p2-text`/`--p3-text` son el color del texto) |
| Gráficos | `--fase-*`, `--mag-*`, `--consigna`, `--serie-*` vía `lib/paleta.ts` | Regla fase → magnitud → serie; consigna siempre punteada; nunca hex en gráficos |
| Marca del cliente | `--brand` (naranja Agriplus) | Solo el logo del cliente |
| Marca HECIAN LC | `--hlc-carbon`, `--hlc-negro-mate`, `--hlc-blanco-frio`, `--hlc-gris-medio`, `--hlc-azul-profundo`, `--hlc-burdeos`, `--hlc-cian` (`src/marca/colores.css`) | Marco del login, firma y acentos (≤ 10 % de la pantalla) |

## Tipografía

- Tipografía de la marca HECIAN LC (2026-11-26): **Inter** para texto e interfaz; **JetBrains Mono** para números, IPs, registros y valores medidos; **Barlow Condensed** para títulos (`h1`, `h2` y `h3` la toman solos; en otro elemento, clase `font-titulo`) y la barra.
- Las fuentes se sirven desde el portal (`public/fuentes/`, woff2 con su licencia OFL; `src/marca/fuentes.css`): la planta no tiene internet, nada de Google Fonts.
- **Mayúsculas solo en rótulos**: títulos de sección y bandas de panel, encabezados de tabla y etiquetas de valores clave (versalitas de 11–12 px, `tracking-wider` / `tracking-widest`, peso 600). **Botones, etiquetas de campo, pestañas y títulos de diálogo van en oración normal**, como en el resto de las apps de la marca HECIAN LC (componentes v0.6.0, 2026-11-29).
- Título de página: 22 px, peso 700 (patrón de las páginas de detalle).
- Texto de ayuda: `text-xs text-muted-foreground`, en oración normal (no mayúsculas), terminado en punto.

## Forma

- **Esquinas: 2 px** (`rounded-sm`) en piezas propias del portal; **3 px** en botones, campos, tablas, paneles e insignias (los dan las clases `.hlc-*` de la marca) y **6 px** en los diálogos (`.hlc-dialogo`). Nada de `rounded-md/lg/full` salvo indicadores circulares (luces, puntos de serie).
- **Bordes marcados** de 1 px: el de los campos sale de la marca (`--hlc-linea-campo`, contraste 3:1); `border-border` en tarjetas y tablas. **Sin sombras** (salvo el panel lateral, los diálogos, los menús y los avisos flotantes).
- Alturas de control: **32 px** normal y **44 px** en el celular y en pantallas táctiles (crecen solos, en anchos < 768 px y con `pointer: coarse`: campos y selectores de la marca, todo `.hlc-btn`, los controles con `min-h-[2Xpx]`/`min-h-[3Xpx]` y el área de toque del interruptor; reglas en `index.css`). Botones: 32 px normal, 24 px `sm` y 44 px `lg` (táctil), los de la marca.

## Componentes (siempre de `components/ui/`; nunca controles nativos sin clase de la marca)

Las primitivas usan los componentes de interfaz de la marca HECIAN LC v0.6.0 (`src/marca/hecian-componentes.css`, copia del repo de marca, no se edita). Sus superficies y textos salen del tema del portal (puente en `src/index.css`). Donde todavía queda un control nativo (`<select>`, `<input type="date">`, `<textarea>`, casilla), lleva la clase de la marca: `.hlc-desplegable`, `.hlc-entrada`, `.hlc-area`, `.hlc-casilla`.

| Componente | Uso |
|---|---|
| `Button` | Botones de la marca HECIAN LC (`.hlc-btn`). `default` = primario (azul profundo / cian), **uno por sección**; `outline` y `secondary` = secundario neutro con borde gris medio; `ghost` y `link` = terciario, solo texto (con `size="icon"`, ícono neutro para acciones en filas); `destructive` = borrar: texto y borde burdeos, **nunca relleno**, y siempre con `ConfirmarDialog` (`destructiveSolid` queda por compatibilidad y se ve igual). Deshabilitado = contorno punteado y texto gris. Texto en oración normal, verbo primero: «Guardar», «Agregar bomba», «Cancelar». Tamaños: `default` 32 px, `sm` 24 px, `lg` 44 px. Botón de ícono: `size="icon"` (32×32) con ícono `h-4` y `aria-label`. |
| `Input` | Campos de texto/número (`.hlc-entrada`); IPs y registros con `font-mono`. Con error: `aria-invalid` (borde de 2 px en el color del texto) y el mensaje en `.hlc-error`. |
| `Textarea` | Texto de varias líneas pegado o copiado (licencias, códigos de enlace), `.hlc-area`; en mono 12 px. |
| `Select` | Toda elección de una lista: botón `.hlc-desplegable` y lista `.hlc-menu` (Radix maneja teclado y lectura). |
| `Label` | Encima del campo (`.hlc-etiqueta`): 12 px, peso 500, en oración normal. |
| `Switch` | Interruptor de la marca (`.hlc-interruptor`, 32 × 18 px): encendido en el color de acción, nunca en un color de estado. `<input type="checkbox" role="switch">`; API `checked` / `onCheckedChange`. |
| `Checkbox` | Opciones múltiples o marcas en tablas (`.hlc-casilla`, 16 px). `<input type="checkbox">` real; API `checked` / `onCheckedChange`. |
| `Tabs` | Navegación entre vistas hermanas (`.hlc-pestanas` + `.hlc-sel--pestana`): subrayado de 2 px en el color de acción, en oración normal. La barra principal suma `.pestana-app` (ver «Franja superior»). |
| `Table` | Toda tabla (nunca `<table>` crudo): `.hlc-tabla` dentro de `MarcoTabla`; encabezado en versalitas 11 px atenuado. |
| `Dialog` | Formularios de alta/edición (`.hlc-dialogo`): título en Barlow Condensed 20 px en oración normal; pie con divisor: «Cancelar» (`outline`) + acción (`default`). |
| `ConfirmarDialog` | Toda confirmación (borrar, fuera de servicio…); nunca `confirm()` del navegador (única excepción: `useAvisoSalida`, salida de página con cambios sin guardar; un diálogo propio no puede frenar `beforeunload` ni la navegación). Props: `open`, `titulo`, `mensaje`, `textoConfirmar`, `peligro` (botón destructivo burdeos en contorno), `onConfirmar`, `onCancelar`. |
| `Badge` / `Chip` | `Badge` = insignia neutra de la marca (`.hlc-insignia`; `default` en el color de acción) para contadores y rótulos («Admin», estado de la conexión); nunca para estados del proceso. `Chip` (`CampoBase`) para estados: texto neutro + símbolo unificado (tono `p1`/`p2`/`p3` = alta/media/baja, `com` = sin comunicación, `fds` = fuera de servicio; `run`/`off`/`info` sin símbolo). |
| `SimboloEstado` / `Estado` | `components/SimboloEstado`: símbolos unificados de la marca. Marca v1.0.0: todos cuadrados con la prioridad adentro. Alta «1» rojo, media «2» naranja, baja «3» amarillo, dato no válido (sin comunicación, dato viejo, N/D) «?» celeste, suprimida y fuera de servicio en gris. Variantes: sin reconocer (relleno, fila en negrita con `.hlc-alarma--sin-reconocer`), reconocida (contorno), normalizada (contorno punteado). Tamaños: 12 px en tablas densas (`tamano="chico"`), 16 px en listas y la franja, 20 px en fichas. **Lo normal no se pinta**: en marcha, en línea, listo y parado van sin símbolo ni color. La prioridad de cada tipo de evento sale de `lib/prioridadAlarma.ts`. |
| Contadores de la franja | `components/StatusBar`: `.hlc-contador` de la marca (cuadrado de 32 px con la cantidad adentro; en el celular con área de toque de 44 px) en orden fijo alta · sin comunicación · baja (`lib/contadores.ts`). En cero, contorno gris; sin dato (antes de la primera lectura o con la conexión caída), «—», nunca 0. Cada uno lleva a `/alarmas`. |
| `MenuUsuario` | Menú de la franja superior (avatar con la inicial, usuario y rol): Ayuda y tutorial, Acerca de, tema claro/oscuro y Cerrar sesión; el backup con error suma un punto en el avatar y un ítem. Menú `.hlc-menu` con flechas, Inicio/Fin y Esc (el foco vuelve al botón). En el celular muestra además la hora y los equipos en línea. |
| `Card` | Contenedor de sección: superficie de panel de la marca (`.hlc-panel`: borde, radio 3, sin sombra). |
| `FirmaHecian` / `FirmaPie` | `components/FirmaHecian`: firma HECIAN LC con los SVG en curvas de `src/marca/` (nunca el nombre escrito con una fuente). `FirmaPie` en el pie de todas las pantallas, también el ingreso. |
| `AcercaDe` | Diálogo «Acerca de» (desde el menú de usuario): producto, versión y fecha de compilación, firma, derechos, «Powered by» del cliente y aviso de código abierto. |
| `SeccionConfig` / `Campo` / `BarraGuardado` | `components/config/`: tarjeta de sección de Configuración (título `h2` en mayúsculas, ayuda, acciones), campo con `Label` + ayuda, y barra «Cambios sin guardar · Descartar · Guardar». |
| `useEdicion` / `useAvisoSalida` | `components/config/`: copia local editable (`sucio`, `descartar`, `guardar`) y aviso al salir (cierre, enlaces internos, `confirmarSalida()` entre subpestañas) mientras haya cambios. |

Al necesitar un componente que no existe: se agrega a `components/ui/` con este estilo (y a esta tabla), no se arma a mano en la pantalla.

## Patrones de pantalla

- **Franja superior** (60 px, una sola franja): logo del cliente y «Planta de bombeo» a la izquierda; a la derecha solo lo anormal (réplica, «Reconectando»), los contadores, la hora y `MenuUsuario`. Debajo, las pestañas: Dashboard, Diagramas, Equipos, Tendencias, Alarmas, Reportes y Ajustes (`lib/nav.ts`), sin íconos, Inter 14 y raya de 3 px en `--hlc-producto-weg-sobre-fondo` solo en la activa (`.pestana-app`). Comunicaciones es una pestaña de Ajustes; las rutas viejas (`/unifilar`, `/config`, `/comunicaciones`) redirigen.

- **Celular** (< 768 px): la franja deja el logo, los contadores (32 px, área de toque de 44) y el avatar; la hora y «N de M equipos en línea» pasan a `MenuUsuario`. Una sola navegación: Dashboard, Equipos y Alarmas a la vista y «Más ▾» con el resto (`components/MenuMas`, `NAV_FIJAS` y `repartirMas` en `lib/nav.ts`); «Más» queda marcado si la vista actual está en el menú. Las subpestañas siguen el mismo patrón con `Segmentado fijas` (Equipos: Variables, Motores, Medidores y «Más ▾»). El menú es el de `lib/useMenu` (el mismo de `MenuUsuario`): flechas, Esc cierra y el foco vuelve al botón. Las tablas anchas pasan a una lista de fichas (Alarmas activas, Variables de proceso): símbolo con el número, equipo y hora arriba; el estado en dos piezas; tres valores clave; acciones de 44 px. El resto de las tablas lo resuelve `MarcoTabla`.
- **Todo el portal entra en el ancho que tiene**, de 360 px para arriba, sin desplazarse de costado (excepción: la vista previa de Exportar datos, que es una matriz). Toda tabla va dentro de `MarcoTabla` (`components/ui/marco-tabla`): mide y, si no entra, cada fila pasa a ser una ficha con el encabezado como rótulo. Los gráficos angostos (< 512 px) llevan el título en su renglón, los botones sin texto y la leyenda abajo (`TrendChart`). Los nombres de equipo no se cortan: bajan de renglón.
- **Ajustes** (desde 1024 px): menú lateral agrupado (Equipos, Comunicaciones, Supervisión, Usuarios y correo, Sistema) con `.hlc-sel--item` y raya de acento en la elegida; en celular y tablet, un desplegable con los mismos grupos. Qué secciones ve cada rol lo decide `lib/ajustes.ts` (el operador, solo Comunicaciones en solo lectura).
  - **Comunicaciones → Estado** (`views/Comunicaciones`): tabla de todos los equipos por tipo (`components/TablaEquiposCom`, lógica en `lib/comunicaciones`) con vía, estado, último dato y errores (lecturas fallidas seguidas; «—» donde el poller no las cuenta). El gateway no informa su estado: sale de sus equipos. Debajo, el bus serie y las tarjetas de enlaces. El administrador suma el panel «Equipos compatibles» (`components/EquiposCompatibles`): sale de `lib/compatibles`, la misma lista que usa el alta de reconectadores, reguladores y generadores; al soportar un modelo nuevo se suma ahí.

- **Sección**: `Card p-4` con título `h2 text-xs font-bold tracking-widest uppercase`, ayuda opcional debajo y acciones a la derecha del título (Configuración: `components/config/SeccionConfig`).
- **Guardado**: botón por sección; barra «Cambios sin guardar · Descartar · Guardar» cuando hay cambios; aviso al salir con cambios pendientes. Acciones operativas (habilitar, fuera de servicio) inmediatas con `ConfirmarDialog`.
- **Panel lateral de equipo**: el del unifilar (`components/panel/`) es el patrón para cualquier detalle lateral: encabezado + chip de estado, alarmas solo si hay, 4–6 valores clave, tendencia, acciones al pie.
- **Detalle de equipo** (`/motor/:name`, `/medidor/:name`): ruta «Equipos › Motores › X» y encabezado `components/EncabezadoDetalle`: nombre en 28 px, modelo · sitio · id en mono, estado en dos piezas con la condición y desde cuándo, y a la derecha «Ver en el diagrama» (solo si está dibujado), «Forma de onda» (medidores que la leen) y «Abrir en Tendencias». El medidor muestra primero ocho variables con su rango (fuera de rango: símbolo de prioridad y valor en negrita; lógica en `lib/medidor.ts`), después Fasores, Por fase con desbalance, Demanda de 24 h contra la potencia reservada de la tarifa, y Energía. No hay panel de eventos del medidor: la API no los registra.
- **Valores clave**: etiqueta mayúsculas 11 px atenuada arriba, valor grande mono con unidad chica.
- **Errores**: aviso (toast `.hlc-aviso--error`) con el mensaje y la edición se conserva; la pantalla nunca se cae por un error de guardado. **Los errores de la app nunca van en rojo** (el rojo es de las alarmas): texto con `.hlc-error` (ícono «!») o bloque `.hlc-aviso--error` (borde de 2 px en el color del texto). Borrar con ícono: burdeos `--hlc-destr`.
- **Vacíos**: «Todavía no hay <cosas>» + botón «Agregar <cosa>».
- **Anchos**: formularios `max-w-3xl`; tablas a todo el ancho; separación entre secciones `space-y-4`.
- **Gadgets / modo edición**: el Dashboard se personaliza con «Personalizar» (`Button` `outline`, `sm`). La grilla es de **12 columnas × filas de 120 px** con 8 px de separación y `grid-auto-flow: row dense` (lo de abajo sube a los huecos); cada gadget mide **ancho 3, 6, 9 o 12** columnas por **alto 1 a 4** filas, con un mínimo por tipo (`CATALOGO` en `lib/gadgets.ts`). Bajo `md` todo va a 12 columnas con alto automático. Los layouts viejos (v1, anchos 4/6/8/12) se migran al leer: 4→3, 8→9 y el alto por defecto del tipo.
  - **Anatomía** (`GadgetMarco`): encabezado de 40 px con raya abajo; título en Barlow Condensed 17 px, en oración normal (la excepción a los títulos de sección en mayúsculas), al lado el contexto atenuado (conteo, período, equipo) y a la derecha las acciones; las dos cosas las pone cada gadget con `<Encabezado>`. No lleva hora de actualización ni pie: lo que se dice es lo anormal («Sin comunicación desde 09:14»). El cuerpo llena la celda; si el contenido no entra, tiene scroll: nunca se recorta un dato. Un gadget sin nada que mostrar (Alarmas sin alarmas) no deja hueco.
  - **Versión chica** (`Chico`, `versionChica`): en 3 × 1, un número con su unidad y una nota (lo anormal con su símbolo; si no hay, un dato). Bombas, Medidor, Generadores y Comunicaciones suman en 3 × 2 una barra de parte del total o la forma de la última hora. En el celular las chicas van de a dos por fila.
  - **Medidor**: la potencia en grande con su máxima, la energía del día y la línea de la última hora; al lado, las demás variables con su rango (fuera de rango: símbolo y «Baja» o «Alta», el valor sin fondo de color) y abajo los valores por fase. Con 2 filas de alto quedan fuera las fases y los rangos normales.
  - **Tendencia**: el valor actual con máxima, media y mínima del período, y al lado el gráfico sin leyenda, con la máxima señalada (`marca` de `TrendChart`). Angosto, el resumen va en un renglón arriba.
  - **Edición**: cada gadget suma una barra (`components/dashboard/EdicionGadget`): asa `GripVertical` para arrastrar con `@dnd-kit` (también por teclado), ▲▼, ⚙ opciones (`Dialog`) y ✕ quitar; el contenido queda inerte (`pointer-events-none`). El tamaño se cambia con el **asa de la esquina** (`MoveDiagonal2`): arrastrando encastra a la grilla y con el foco en el asa las flechas suman o restan 3 columnas o 1 fila. La grilla se ve de fondo (`.grilla-edicion`) con una fila libre abajo. «Agregar gadget» abre el catálogo. Guardado con `BarraGuardado` + `useEdicion`; «Restablecer» y «Guardar como predeterminado» piden `ConfirmarDialog`. Un error boundary por gadget (`GadgetMarco`).
- **Gauge de arco** (`components/ArcGauge`): para el gadget GAUGES. Arco de 240° con las mismas zonas y colores que la barra (`barra()` de `HalfGauge`): valor oscuro en zona normal, ámbar o rojo solo fuera de zona, gris si el dato es viejo y «—» sin comunicación. En pantallas de equipo se sigue usando la barra.

## Marca HECIAN LC (plantillas/ESTANDAR.md del repo de marca)

- **Firma en cuatro lugares:** pie de todas las pantallas («Powered by» del cliente · «Desarrollado por HECIAN LC» con el isotipo de 16 px · versión), ingreso (en el pie), «Acerca de» y favicon / íconos de la PWA (isotipo cuadrado; el apple-touch con fondo carbón).
- El logo y el «Powered by» del cliente o del distribuidor (Agriplus, Tecno Electric) se mantienen; la firma va al lado.
- Los archivos de `src/marca/` son copias del repo de marca: no se editan acá, se vuelven a copiar si la marca cambia.

## Textos

- Español rioplatense, voz del producto (no «yo»): «Guardado», «No se pudo guardar: …».
- Botones: verbo primero, 1–3 palabras. Sin «por favor», sin signos de exclamación.
- Unidades siempre visibles junto al valor (kW, A, V, L/s, m³, °C, h).

## Estado de equipo, «Sin comunicación» y control segmentado

- **Estado en dos piezas** (`components/EstadoEquipo.tsx`, lógica en `lib/estadoEquipo.ts`): una etiqueta con lo que hace el equipo y, solo si hay algo anormal, la condición con su símbolo. En marcha y cerrado van en verde relleno (`.hlc-marcha`, IEC 60073); parado, listo, abierto y manual, en contorno gris. «Manual» nunca es amarillo.
- **Sin comunicación** es el nombre del estado: «?» celeste, el último estado conocido en contorno (nunca en verde) y desde cuándo. «N/D» es solo el valor que falta.
- **Control segmentado** (`components/Segmentado.tsx`, clase `.segmentado`): subpestañas y filtros. Fondo suave, el elegido en el color del panel con un filete, la cantidad en mono al lado y sin íconos.
- **Alarmas**: la franja, el gadget del Dashboard (lista, la más grave arriba) y la vista leen la misma lista (`store/alarmas.ts`, `/api/alarms/activas`). Fila sin reconocer en negrita con «Reconocer»; «Reconocer todas» es la única acción primaria; sin raya de color en las filas.

## Checklist para cada PR con UI

- [ ] Solo componentes de `components/ui/` (o `components/config/`); ningún control nativo ni estilo armado a mano.
- [ ] Clases de la marca en controles; sin sombras; mayúsculas solo en rótulos (botones, etiquetas, pestañas y diálogos en oración normal); errores sin rojo.
- [ ] Colores solo de tokens; estados ISA-101 sin cambios; gráficos vía `lib/paleta.ts`.
- [ ] Sin comunicación: «N/D» en celeste (`hlc-texto-invalido`) para el valor que falta; «—» solo para lo que el equipo no mide; unidades visibles.
- [ ] Revisado en tema claro **y** oscuro, a 1440, 768 y 390 px, sin desplazamiento de costado ni textos cortados (también con los diálogos abiertos).
- [ ] Si se agregó un patrón o componente nuevo, quedó documentado en esta guía.
