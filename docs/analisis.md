# Laboratorio /analisis

La nueva versión experimental v0.2 y la comparación están documentadas en [analisis-v02.md](analisis-v02.md). Los apartados de modelo siguientes describen la v0.1 conservada para comparación.

Implementación estática, sin claves ni dependencias externas. Se integra en el alojamiento actual del repositorio; no se ha publicado desde esta sesión.

## Uso

Abrir `/analisis/` en el servidor habitual. Carga `data/prepartido/history.json` y `laliga.json`. El estado de calendario `proximo` se transforma explícitamente en `programado`, conservando los originales en el repositorio. Las fechas se normalizan a UTC. La interfaz no llama APIs de terceros ni actualiza estos ficheros.

1. Revisar cobertura y errores en Datos. No asumir que calendario o resultados están actualizados.
2. Importar CSV UTF-8, JSON con array o `matches`, o XLSX (primera hoja, valores guardados, cabeceras iguales al CSV). XLSX requiere un navegador con DecompressionStream deflate-raw. Fechas Excel deben ser texto ISO con zona horaria. Las fórmulas sin valor cacheado se rechazan.
3. Elegir un partido futuro, fijar corte UTC, calcular. Para guardar, corte no más antiguo de diez minutos.
4. Indicar casa, origen, instante, comisión y cuotas. Guardar observaciones sin sobrescribir; guardar la predicción antes de registrar una apuesta con cuota tomada.
5. Ejecutar evaluación temporal y exportar resultados.
6. Exportar el registro: incluye snapshots completos, parámetros, datos usados, incidencias y observaciones. LocalStorage es almacenamiento local modificable por el propietario, no un registro inmutable de servidor.

## Campos de importación

Obligatorios: `id`, `competitionId=laliga`, `seasonId`, `startDate` ISO con hora y zona, `homeTeamId`, `awayTeamId`, `status`, `source`. Resultados finalizados: `score.home/away` enteros en JSON; `homeGoals/awayGoals` en CSV/XLSX. No se infieren goles ausentes como cero.

Opcionales: `venue`, `neutral` (true/false/null), `availableAt`, `ingestedAt`, `lastUpdated`, `stats`, `statSources`, campos contextuales. Se conservan los campos adicionales JSON sin utilizarlos en el modelo. La interfaz señala carencias de neutralidad y disponibilidad. No se unifican aliases ni proveedores automáticamente. Duplicados y filas inválidas se rechazan; las correcciones de registros existentes requieren una futura revisión con historial, no se sobrescriben aquí.

## Modelo reproducible

`engine.mjs` exporta funciones puras que funcionan en Node y navegador. Fuerzas de ataque/defensa, intercepto de liga y localía mediante gradiente Poisson penalizado, pesos temporales exponenciales (365 días) y regularización 3. Ajuste secuencial de rho Dixon–Coles por rejilla en el entrenamiento; no es una optimización conjunta completa. Equipos desconocidos reciben parámetros de media de liga con aviso. No se usan xG, bajas o información contextual. Matriz 0–30 goles normalizada.

El corte excluye resultados sin tres horas transcurridas desde inicio y resultados con `availableAt` posterior. En registros sin `availableAt`, inicio + 3 horas es una aproximación, no evidencia de disponibilidad real. Falta política temporal verificada de suspendidos y retrasos. No se declara validación estricta sobre disponibilidad histórica.

Evaluación: 65 % inicial (mínimo 120); siguientes partidos en bloques de 40, entrenamiento con fechas anteriores a cada bloque. Base: Poisson sin efectos por equipo. Métricas Brier multiclase (suma de tres términos), log loss, tabla de calibración. No hay tuning: configuración provisional a priori. No hay intervalos de rendimiento, benchmark con cuotas, evaluación por todos los mercados ni política de riesgo. Sigma e intervalo de p siempre null; no se estima incertidumbre ficticia.

Liquidación binaria de los mercados implementados: 90 minutos y descuento. Comisión sobre ganancias. No se admiten devoluciones ni parciales. El usuario importa resultados; la liquidación conserva marcador y fuente. El tipo cierre es candidato: no afirma conocer la última cuota del mercado. Normalización multiplicativa solo en grupo 1X2 completo, misma casa e instante declarados, sin comisión.

## Pruebas

`node --test tools/tests/analysis.test.mjs`

Se comprueban coherencia matemática, complementos, truncamiento, exclusión temporal, disponibilidad tardía, importación, deduplicación y ausencia de Sigma no defendible. Ejecutar también `node --check analisis/app.mjs` y `node --check analisis/xlsx.mjs`.

## Estado de entrega

Base funcional experimental, no todos los criterios de producción cumplidos. Pendientes explícitos: cinco temporadas completas verificadas + actual y Segunda; conectores autorizados; DB de servidor con auditoría, correcciones e inmutabilidad; identidad y permisos de escritura; registro estructurado de contexto temporal; adaptación validada por temporadas; incertidumbre defendible; tuning separado y evaluación final reservada; mercado histórico real y rentabilidad con intervalos agrupados por partido; segmentación por mercados/cuotas/Sigma; seguimiento por periodos y curvas acumuladas. No activar Sigma ni denominar validado al modelo antes de resolverlos.
