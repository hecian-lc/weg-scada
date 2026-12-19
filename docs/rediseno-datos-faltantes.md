# Rediseño: datos del canvas que la app no tiene

Datos que muestran los frames de Ingreso, Ajustes → Comunicaciones, detalle de medidor, detalle de motor, celular y resumen diario, y que la app no muestra o muestra de otra forma. Cada uno se verificó en el código el 19/12/2026. Cubre los PR #314, #315 y #316: al agregar un dato se borra su fila.

Por qué falta:

- **No se lee**: el poller no lo pide al equipo.
- **No está en la API**: se lee o se puede calcular, pero no llega a la pantalla.
- **Falta configurarlo**: funciona cuando se carga el dato en Ajustes.
- **No se usó**: el dato está disponible y la pantalla todavía no lo muestra.

| # | Pantalla | Dato del canvas | Qué se muestra hoy | Por qué falta | Qué haría falta |
|---|---|---|---|---|---|
| 1 | Ingreso | «Sesión de 8 horas» | Omitido | La sesión dura 12 h (`middleware/auth.js`): el texto sería falso | Escribir «12 horas» o bajar la sesión a 8 |
| 2 | Ingreso | «El ingreso queda registrado» | Omitido | No está en la API: los ingresos no se guardan | Guardar usuario, fecha y resultado de cada ingreso |
| 3 | Comunicaciones | Latencia por equipo | Omitida, sin columna | No se lee: el poller no mide cuánto tarda cada respuesta | Medirla en el poller y publicarla con cada equipo |
| 4 | Comunicaciones | Errores en medidores, caudalímetros, reconectadores, reguladores y generadores | «—» | No está en la API: el poller cuenta las fallas seguidas, pero solo publica las de variadores y arrancadores | Publicar también ese contador |
| 5 | Comunicaciones | Errores acumulados (por ejemplo, 1.284) | Fallas seguidas, que vuelven a 0 al recuperarse | No está en la API: no hay un total | Contar las lecturas fallidas por día en el poller |
| 6 | Comunicaciones | Estado, último dato y errores propios del gateway | Estado y último dato deducidos de sus equipos; errores «—» | No se lee: el poller no consulta al gateway en sí | Publicar el estado de la conexión de cada gateway |
| 7 | Comunicaciones | «Desde» cuándo está caído un medidor o un caudalímetro | N/D, o el último dato visto si la pantalla estaba abierta | No está en la API: el registro de alarmas no recibe medidores ni caudalímetros | Sumarlos a `alarmLog` (resuelve también 14 y 15) |
| 8 | Comunicaciones | Modelos CFW500, PM5000, ABB M4M, NOJA OSM, Eaton CL-6/7, DSE7320 y Siemens MAG, y «a pedido» CFW11 y SSW7000 | Omitidos: solo figuran los que se pueden dar de alta | No se leen: no hay mapa ni opción de alta para ellos | Agregar el mapa de cada modelo. Los reconectadores, reguladores y generadores ya se pueden cargar con «Otro» |
| 9 | Medidor | Factor de potencia por fase | Omitido | No se lee: `phases.js` trae potencia, corriente, tensión y THD-I | Sumar los tres registros, con direcciones del manual |
| 10 | Medidor | Potencia reactiva y frecuencia | N/D si el medidor no tiene el registro cargado | Falta configurarlo: los medidores nuevos ya lo traen, los viejos pueden no tenerlo | Cargar `regs.reactive` y `regs.freq` del medidor |
| 11 | Medidor | Rango normal de frecuencia (49,5–50,5) y de THD (≤ 5) | Valor sin rango | No está en la API: no hay límites configurables para esas dos variables | Sumarlas a Ajustes → Zonas |
| 12 | Medidor | Demanda contratada | Línea «reservada» si hay tarifa; sin tarifa, nada | Falta configurarlo: sale de la tarifa asignada al sitio | Cargar la tarifa con su potencia reservada y el medidor del sitio |
| 13 | Medidor | Reactiva del día (kvarh) | Omitida | No está en la API: se guarda la potencia reactiva, pero no se calcula su energía | Integrarla en el resumen diario, o leer el contador del medidor |
| 14 | Medidor | Desde cuándo está fuera de rango | La condición, sin hora | No está en la API: no se registran eventos de medidores | Registrar medidores en `alarmLog`, con sus zonas |
| 15 | Medidor | Panel de eventos | Omitido | Igual que 14 | Igual que 14 |
| 16 | Medidor | Energía activa del mes | Omitida | No se usó: se puede pedir a la API, pero consulta un mes entero en cada apertura | Guardar un total por día y sumarlos |
| 17 | Medidor | Último reinicio del contador | Omitido | No se lee | Leer la fecha del medidor, si ese modelo la da |
| 18 | Motor | Alarma «Torque alto» y su límite de 85 % | Torque con zonas fijas (100 y 120 %), sin alarma | No está en la API: los umbrales con alarma son corriente, temperatura y errores de comunicación | Sumar el umbral de torque en Ajustes y en el poller |
| 19 | Motor | Velocidad nominal (1.800 rpm) | Omitida | Falta un campo: los datos nominales son corriente, tensión, frecuencia y potencia | Agregar velocidad a los datos nominales de la bomba |
| 20 | Motor | Número de serie, firmware y modelo completo (CFW900 A0142T4) | Solo «CFW900» o «SSW900» | No se lee | Leerlos del equipo, con registros del manual, o cargarlos a mano |
| 21 | Motor | Velocidad del bus (19.200 bps) | Gateway y slot, o id | No se lee y no es un campo del gateway | Agregarlo como dato del gateway |
| 22 | Motor | Eventos de arranque y parada | La línea de estados; la tabla de eventos solo trae alarmas | No se usó: se deducen de la marcha guardada | Sumar esos cambios a la tabla de eventos |
| 23 | Motor | Origen del evento: «remoto desde el portal», «por consigna de nivel» | Omitido | No se lee. El portal no arranca ni para motores | Leer la fuente de comando del equipo |
| 24 | Motor | «Cambio de parámetro P0100 por admin» | Omitido | No se lee. El portal no escribe parámetros | Comparar parámetros en cada lectura; el usuario no se puede saber si el cambio se hace en el equipo |
| 25 | Celular | Código de falla del arrancador SSW900 (F070: sobrecorriente) | «FALLA», sin código | No se lee: del SSW900 solo llega el bit de falla | Leer el registro de falla actual y sumar la tabla de códigos |
| 26 | Celular | Arranques en la ficha del SSW900 | Omitidos | No se usó: Informes ya los cuenta (`informes.js`) | Exponer el conteo del día en el resumen (resuelve también 27) |
| 27 | Resumen diario | Arranques por bomba y total | Omitidos | Igual que 26: están en Informes, no en el resumen | Igual que 26 |
| 28 | Resumen diario | Totalizador de kWh al inicio y al fin, por bomba | Horímetro al inicio y al fin | No se lee: la energía de la bomba se calcula con su potencia | Leer el contador de kWh del equipo, si lo tiene |
| 29 | Resumen diario | kWh/m³ por bomba | Omitido; sí está el de toda la planta | No se usó: la energía y el volumen ya vienen por bomba | Agregar la columna |
| 30 | Resumen diario | «Promedio del mes» de energía por m³ | Comparación con el día anterior | No está en la API | El total por día de 16 |
| 31 | Resumen diario | «Alarmas del día» con el detalle por prioridad | En su lugar, «Pérdida» | No se usó: `/api/alarms` da las alarmas de cualquier período | Contar las del día y sumar el indicador |
| 32 | Resumen diario | «Sin datos desde…» en la fila de la bomba caída | «—» en los valores | No se usó: la hora está en el registro de alarmas | Sumarla a la fila |

## Qué conviene hacer primero

1. **Solo pantalla, sin tocar el backend:** 29, 31 y 32.
2. **Cambios chicos en el backend que resuelven varias filas:** medidores y caudalímetros en el registro de alarmas (7, 14 y 15), publicar los errores de todos los equipos (4) y arranques en el resumen (26 y 27).
3. **Con el manual del equipo y prueba en planta:** 9, 17, 20, 23, 25 y 28.

## Fuera de la lista

- **Llave de acceso** en el ingreso: es una función y quedó para después por decisión del usuario.
- **«Exportar CSV»** en el resumen diario: es una función, no un dato. Hoy se exporta desde Reportes → Exportar datos.
