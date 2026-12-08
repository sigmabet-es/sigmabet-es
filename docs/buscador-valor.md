# Buscador de valor — entrega experimental

La versión actual funciona en local. Netlify excluye esta herramienta y sus capturas del despliegue. El workflow manual solo ejecuta pruebas. Las instrucciones anteriores de subir capturas o activar el secreto en GitHub no se aplican.

Ruta: `/buscador-valor/`. Acceso desde Inicio y Análisis. Fecha: 7 de noviembre de 2026.

## Implementado

- LaLiga, apuestas simples prepartido, 90 minutos más descuento. Los 29 mercados existentes: 1X2, doble oportunidad, hándicap −1,5, totales, goles por equipo, rangos inclusivos y ambos marcan. No se admiten devoluciones ni liquidación parcial.
- Entrada manual y CSV de observaciones con identificación, precio, casa, captura con zona horaria, fuente y reglas exactas. Las líneas y etiquetas se derivan del mercado; si el CSV las especifica y contradicen el mercado, se rechaza. Importación transaccional: una fila inválida rechaza el lote. Historial de cuotas conservado.
- Cuotas sin comisión o comisión sobre beneficio de una apuesta simple. Otros esquemas de exchange, impuestos o comisiones agregadas no están soportados. Mejor precio observado solo entre reglas, selección, línea y comisión iguales; no garantiza disponibilidad actual.
- Equilibrio, cuota justa, ventaja en puntos porcentuales y EV. No se confunde equilibrio con probabilidad sin margen. El buscador no calcula una probabilidad sin margen con datos incompletos; Análisis ya documenta normalización multiplicativa del grupo 1X2 completo.
- Filtros por jornada, fecha UTC, partido y mercado (IDs exactos), casa exacta, cuotas, EV en unidades, antigüedad, cobertura y estado. Orden por EV o inicio. Todos los umbrales son configurables.
- Estados Valor estimado, Sin valor estimado, No evaluable y Requiere revisión. Valor con respaldo estadístico permanece inaccesible al clasificador y su filtro devuelve cero.
- Controles de horario confirmado, prepartido, captura no futura, frescura, reglas, fuente, cobertura actual por ambos equipos, ausencia de pendientes detectados, errores de estructura, convergencia y estabilidad. Se conservan también los casos no evaluables. EV de revisión por defecto ≥30 %, configurable; ese valor es un control de discrepancias, no un criterio validado. No hay botón para obviar una alerta: requiere corregir la evidencia mediante una nueva observación o nueva búsqueda.
- Motor v0.2 en worker, con selección temporal de regularización. Corte común guardado por búsqueda, datos completos, parámetros, versión, filtros, fuentes, pesos por temporada/equipo, últimos resultados y factores numéricos. Las revisiones posteriores se revierten al entrenar mediante asOf. Se comprueba de nuevo si el partido comenzó durante el cálculo.
- Dependencia identificada por grupo de partido en cada fila. Sin combinadas ni cálculo de independencia entre mercados relacionados.
- Registro local de todas las búsquedas, observaciones y oportunidades; elecciones explícitas del usuario en otro listado, sin importes. SHA-256 por búsqueda y cadena entre búsquedas. Exportación JSON. Verificación en interfaz de huella, cadena, probabilidades desde parámetros y EV; script para reentrenar con datos guardados.
- Liquidación posterior como eventos separados, sin editar la predicción. Última observación anterior al inicio de la misma casa y condiciones como aproximación al cierre, etiquetada sin certificar. Resultados extraídos del histórico ya existente, no de un nuevo proveedor.
- Evaluación descriptiva por mercado, mes UTC y banda de EV (0–5, 5–10, ≥10 %): N, Brier binario, log loss, calibración en diez bandas, beneficio a una unidad, yield y comparación de precio con último cierre observado. Misma cuota repetida en varias búsquedas se cuenta una vez (primera detección), distintas observaciones se conservan. No se mezclan con apuestas elegidas.
- Intervalo percentil del yield al 95 % mediante 1.000 remuestreos de partidos completos, semilla 42. Todas las selecciones del partido viajan juntas. Menos de 10 partidos: no se publica intervalo. Es incertidumbre descriptiva del rendimiento condicionado al registro, no incertidumbre de p ni prueba de rentabilidad futura.

## Experimental o pendiente

No existe distribución de incertidumbre de p validada temporalmente. `uncertainty`, `sigma` y `lowerEV` son null. No se publican intervalos de p, probabilidades de EV positivo, orden conservador ni filtro numérico Sigma. No se usa varianza Bernoulli, porcentaje fijo o Kish para fabricarlos. Antes de habilitar respaldo estadístico será necesario fijar un método y criterio, seleccionar en un periodo de ajuste y comprobar en otro independiente cobertura y comportamiento temporal. No se ha implementado ni validado ese procedimiento; no se presenta como trabajo completado.

No hay proveedor de cuotas conectado: se necesita un proveedor autorizado y sus condiciones reales. Sin cuotas históricas completas no se ejecuta un backtest de rentabilidad ni una validación independiente del buscador. La evaluación reproduce selecciones y filtros efectivamente guardados, no simula cuotas que no existieron. No estima sesgo de selección de la captura manual.

Persistencia en navegador, sin autenticación o auditoría de servidor. SHA-256 permite comprobar cambios respecto de una copia conocida, pero un usuario puede alterar datos y regenerar huellas; no certifica tiempo ni inmutabilidad. No se implementa restauración/importación del registro en interfaz; el JSON exportado se verifica mediante CLI.

La cobertura mínima es un control operativo, no garantía de completitud. El motor detecta pendientes del calendario conocido; partidos ausentes del calendario podrían no detectarse. Disponibilidad de resultados antiguos sin availableAt aproximada a inicio +3 horas (limitación heredada). Almacenar un dataset no convierte sus fuentes en snapshots certificados.

## Ejemplo reproducible sin cuotas inventadas en pantalla

Ejecutar:

```sh
node tools/example-value-finder.mjs
node --test tools/tests/value-finder.test.mjs tools/tests/analysis.test.mjs tools/tests/analysis-calendar.test.mjs tools/tests/analysis-v02.test.mjs
```

El ejemplo es exclusivamente sintético y no se carga en la web: p=0,60, c=2,00, comisión cero → equilibrio 50 %, cuota justa 1,6667, ventaja 10 pp, EV +20 %. Con EV mínimo 25 %, cero oportunidades. Sigma null. No representa un partido ni un precio real.

Uso real: abrir la ruta, registrar una cuota observada con su fuente/hora, ejecutar búsqueda y exportar el JSON. Para reproducirlo:

```sh
node tools/replay-value-finder.mjs /ruta/registro.json
node tools/replay-value-finder.mjs /ruta/registro.json --refit
```

La segunda opción vuelve a seleccionar regularización y a entrenar el motor con el dataset y corte originales. Falla si difieren las probabilidades más de 1e-12. Mantener la versión del código usada junto al registro; SHA-256 no incorpora una copia del código. El registro contiene la configuración y versión del modelo.

CSV (cabeceras obligatorias):

```csv
matchId,market,bookmaker,odds,capturedAt,source,commission,rules
```

`commission` es una fracción (0,02 = 2 %); captura ISO con zona; reglas exactas: `90 minutos más descuento; sin prórroga ni penaltis`. IDs de mercado: los mostrados en cada fila (1, X, 2, 1X, X2, 12, h-1.5, a-1.5, over2.5, etc.). La plantilla no incluye cuotas ficticias.

## Verificación realizada

25 pruebas automatizadas aprobadas: seis nuevas del buscador y 19 del motor/calendario. Ejemplo sintético ejecutado con resultado esperado. Comprobación sintáctica de los módulos. Estas pruebas no sustituyen validación estadística ni prueban rentabilidad.

No se pudo realizar la comprobación visual en navegador: el entorno rechazó abrir el puerto del servidor local (`PermissionError: Operation not permitted`). No se ha publicado ni desplegado el cambio.

## Actualización: cuotas automáticas

Conector implementado con The Odds API, todavía **pendiente de clave y publicación**. Las menciones previas a ausencia de conexión describen la primera entrega.

- Workflow `.github/workflows/value-finder.yml`: comprueba cada hora, minuto 41 UTC; solo consulta cuando hay un partido confirmado en las próximas tres horas. No requiere navegador abierto. GitHub puede retrasar las ejecuciones.
- Una región EU y tres mercados (`h2h,spreads,totals`), máximo esperado tres créditos por consulta. Reserva antes de consultar, tope local 450 créditos/mes, espera mínima 50 minutos y parada si quedan menos de tres créditos en el proveedor. El plan gratuito anuncia 500/mes. No se contratan pagos. Usar una clave dedicada: otros consumidores pueden agotar su saldo.
- Cuotas 1X2, −1,5 y totales compatibles; los demás mercados mantienen entrada manual opcional. No se calculan precios inexistentes ni se garantiza disponibilidad en España. Casas explícitas sin exchanges; aliases explícitos y coincidencia única de local/visitante en su orden, con tolerancia de inicio de cinco minutos.
- `capturedAt` es la hora del mercado/casa en el proveedor; `receivedAt` es la descarga. La descarga nunca rejuvenece el precio.
- Cálculo automático de modelo, filtros, errores y alertas; archivos con huellas encadenadas en `data/valor/runs/`, índice y último análisis. Sin clave en el cliente ni respuestas brutas publicadas. El registro sirve de evidencia analítica, no de feed de redistribución de cuotas.
- Pantalla carga último análisis, revisa vigencia cada minuto y aplica filtros sin modificar la detección original. Exportación independiente para reproducción con `tools/replay-value-finder.mjs`.
- Liquidación automática append-only con resultados posteriores y comparación con última cuota prepartido registrada; evaluación incorpora registros locales y automáticos por ID de observación. La sincronización de resultados existente debe continuar funcionando.

### Activación local

Configura `ODDS_API_KEY` en el archivo local `.env` y ejecuta el servidor de pruebas. Los JSON de capturas se conservan en `data/valor/`, excluido de Git y de la compilación de Netlify. Mantén `FOOTBALL_DATA_TOKEN` en la configuración existente para la sincronización de resultados.

Fuentes verificadas el 7/11/2026:

- https://the-odds-api.com/ (plan gratuito).
- https://the-odds-api.com/liveapi/guides/v4/ (coste y parámetros).
- https://the-odds-api.com/sports-odds-data/betting-markets.html (mercados y cobertura).
- https://the-odds-api.com/terms-and-conditions.html (almacenamiento y uso en dashboards permitidos, prohibida redistribución como producto de datos).

## Prueba local antes de publicar

Ejecutar `./Probar-buscador.command` desde el repositorio (o abrirlo con doble clic en Finder). Requiere Node.js 22+ y `.env` local, ya excluido de Git. Abrir http://127.0.0.1:4186/buscador-valor/ . El servidor solo escucha en este Mac, bloquea rutas privadas y no sirve `.env` ni herramientas. Captura al iniciar y cada hora mientras permanezca abierto. El botón «Capturar cuotas ahora (local)» ejecuta la captura desde el servidor, conservando presupuesto, ventana de tres horas y espera entre consultas. Ctrl+C detiene la prueba. No hace commits, pushes ni despliegues.

La sintaxis del servidor está comprobada. Este entorno de ejecución no permite abrir puertos (`EPERM`) ni resolver el dominio del proveedor (`ENOTFOUND`); la prueba de red y visual debe ejecutarse desde la Terminal normal del Mac. Estos errores no prueban que la clave sea inválida.

### Corrección del primer intento fallido

La espera de 50 minutos podía aplicarse tras un fallo de red y la tabla solo decía «Sin cuotas». Ahora se conserva el motivo del fallo (sin mostrar clave ni URL autenticada), se distingue captura pendiente de análisis sin oportunidades y el botón local admite reintento explícito con espera mínima de un minuto. Los fallos automáticos esperan cinco minutos; capturas correctas conservan 50 minutos. Todas las reservas de créditos se conservan y el límite mensual sigue activo. Reiniciar el servidor local para cargar esta corrección.

## Alcance solicitado: siete familias

Las nuevas búsquedas usan el alcance `requested-2026-11-07`: equipo gana (1/2), equipo gana o empata (1X/X2), total goles y goles por equipo (más/menos en líneas binarias ya implementadas). No se incluyen empate solo, 12, hándicap, rangos ni ambos marcan. Se conserva el motor y los registros anteriores para reproducirlos; no se reescriben sus predicciones. Los filtros y las nuevas detecciones aplican el alcance, y la adaptación automática rechaza selecciones fuera de él.

Total córners, córners por equipo y paradas portero figuran explícitamente como **No evaluables: modelo pendiente**. No están implementados sus modelos ni se producen cuotas justas o EV. El histórico contiene algunos córners por equipo, pero eso no basta para declarar validado un modelo nuevo. Paradas requiere datos individuales del portero y reglas de participación/liquidación, además de un modelo específico. No se utiliza el Poisson de goles para esas familias.

La conexión actual consulta únicamente `h2h,totals` (dos créditos máximos esperados por región y captura; reserva conservadora de dos, límite mensual 450). Equipo gana o empata y goles por equipo mantienen entrada manual/CSV hasta disponer de captura compatible. La nueva tabla de cobertura y filtro por tipo de mercado indican estas diferencias. El modelo de goles sigue siendo experimental y Sigma permanece null.
