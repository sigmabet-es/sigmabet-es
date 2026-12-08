# Motor experimental sigma-goals-0.2.0

Se conserva sin cambios `analisis/engine.mjs` y se copia literalmente en `analisis/versions/engine-v0.1.0.mjs`. La interfaz permite seleccionar v0.1 o v0.2. La versión experimental no se declara validada ni activa Sigma.

## Temporadas y corte

`seasonStart()` interpreta `seasonId` del partido objetivo (p. ej. laliga-2026-2027), nunca el año del calendario. Solo admite resultados de esa temporada y la anterior. Las medias, inicialización, equipos y parámetros usan exclusivamente esa selección. Los datos más antiguos solo siguen disponibles en la v0.1 y en evaluaciones de objetivos históricos a los que correspondan.

`asOf()` revierte las revisiones con fecha posterior al corte. Se exige partido finalizado, marcador válido, inicio + 3 horas estrictamente anterior al corte y, cuando consta, `availableAt <= cutoff`. Los datos antiguos sin hora de disponibilidad siguen teniendo una aproximación de tres horas: no constituyen snapshots históricos certificados. No se utilizan estadísticas avanzadas ni información contextual.

La revisión manual del 6 de noviembre actualiza 58 resultados y la fecha de un partido trasladado a diciembre. El archivo de evidencia `data/prepartido/review-20261106.json` documenta las jornadas oficiales 1–11, con 109 resultados y un partido trasladado; junto con Sevilla–Alavés de jornada 12 hay 110 resultados actuales. Los cambios conservan el estado anterior y la hora de incorporación. No se retrofecha el momento de disponibilidad. Por ello una evaluación con corte anterior a la revisión sigue viendo las carencias originales y debe informar de ellas.

Esta revisión puntual no introduce un scraper programado. No se ha activado una descarga del CSV de football-data.co.uk para alimentar la web: la política revisada del proveedor limita sus usos gratuitos. La sincronización ya existente de football-data.org sigue requiriendo su credencial y condiciones; no se exponen claves.

## Configuración

En `analisis/config-v02.mjs`:

- Semivida actual: 90 días desde inicio histórico hasta predicción.
- Peso preliminar anterior: 0,10 × 2^(-distancia al último partido anterior admisible / 90).
- Factor anterior: min(1, 0,15 × W_actual / W_anterior).
- Si no hay peso anterior, factor 1 sin ajuste.
- Sin resultados actuales, modo PRETEMPORADA: anterior sin cap contra una suma actual nula. Se marca incompleto y basado en anterior, nunca en rendimiento actual.
- La cuota global máxima anterior es 0,15/1,15 = 13,043478… %. No limita causalmente la influencia por equipo ni por predicción. En equipos sin resultados anteriores, el peso directo anterior puede ser cero mientras los parámetros de liga incorporan esa temporada.

Los valores son configuración inicial solicitada, no óptimos demostrados. `buildWeights()` exporta pesos preliminares/finales, ancla, factor, sumas y proporciones por temporada/equipo, últimos resultados y pendientes. N efectivo descriptivo de Kish = (Σw)^2/Σw²; no es un intervalo ni una medida de incertidumbre del parámetro. Se advierte si N efectivo < 8 o menos de 5 resultados actuales.

Los ascendidos con poca información se contraen hacia la liga. Los equipos desconocidos tienen ataque/defensa log 0. No se importan temporadas más antiguas ocultas ni se interpreta Segunda como equivalente a Primera.

## Función objetivo y regularización

Primera etapa: minimizar una **media ponderada**, no una suma de pérdida:

    L = Σ_i w_i [λ_i - y_i log λ_i + μ_i - z_i log μ_i
                 + log(y_i!) + log(z_i!)] / Σ_i w_i
        + α/(2*N_equipos) * Σ_t (ataque_t² + defensa_t²)

La penalización no depende de la masa absoluta de los pesos. Multiplicar todos los pesos por una misma constante conserva objetivo y gradiente. Se penalizan ataque y defensa hacia cero; intercepto y localía no se penalizan. Los términos de rival están en las tasas de cada partido. No se impone un reinicio de equipo entre las dos temporadas.

Se elige α entre [0.01, 0.05, 0.2, 0.5] mediante selección temporal interna previa a cada predicción. Solo usa los dos años de temporada permitidos para el objetivo exterior. Se eligen hasta 12 objetivos interiores cronológicos, uniformemente repartidos en el 40 % final de los resultados disponibles, dejando al menos 60 registros iniciales. Cada objetivo interior entrena solo con su pasado y recalcula temporadas/pesos. Criterio: media de log loss de 1X2, más de 2,5 y ambos marcan. Las etiquetas interiores deben estar disponibles antes del corte exterior.

Es una búsqueda pequeña de investigación: no prueba optimalidad ni cuantifica incertidumbre de selección. Si faltan seis objetivos interiores utilizables, se declara penalización provisional 0,05. Los candidatos y objetivos interiores se exportan, sin ocultar fallos.

## Optimización y Dixon–Coles

L-BFGS con hasta 10 pares de curvatura, búsqueda Armijo por reducción de paso y tolerancia de redondeo de cuatro epsilon de máquina cerca del mínimo. Se exige simultáneamente norma infinita del gradiente <= 1e-7 y cambio relativo del objetivo <= 1e-11. Máximo 3000 iteraciones; alcanzar el máximo o fallar la búsqueda NO equivale a converger. Se guardan razón, iteraciones, objetivo, norma de gradiente, tolerancias y traza cada 20 pasos.

Segunda etapa: ajustar rho escalar, manteniendo efectos Poisson fijos, minimizando la media ponderada de -log(tau). Se acota inicialmente a [-0,15, 0,15] e intersecta con el dominio que mantiene positivos los cuatro factores para todas las parejas de entrenamiento. Búsqueda acotada por sección áurea hasta intervalo < 1e-12; se comprueban extremos y gradiente proyectado (cero admisible en frontera). No es una optimización conjunta completa de la verosimilitud Dixon–Coles. Se documentan y guardan los dos objetivos y su suma; la convergencia se verifica por etapa.

Se reutiliza la función `predict()` original para la matriz 0–30 por equipo, normalización y los 29 mercados. Sigma e incertidumbre siguen null.

`continuationCheck()` prolonga el entrenamiento desde los parámetros obtenidos, con tolerancias diez veces menores y doble límite de iteraciones. Verifica convergencia, máximo cambio de parámetro < 1e-4 y máximo cambio absoluto de probabilidad de mercado < 1e-5. No se utiliza parada temprana para regularizar. El informe conserva todos los fallos de estabilidad históricos, aunque la optimización inicial hubiera declarado convergencia.

## Validación comparativa

`evaluateComparison()` predice cada partido de 2025/26 y 2026/27 usando solo información admisible en su inicio. El motor original sigue usando su histórico original permitido y semivida de 365 días; la versión nueva y la base Poisson simple emplean el esquema de dos temporadas. Los tres predicen exactamente los mismos objetivos. La base de liga no tiene efectos individuales ni DC; optimiza intercepto/localía con los nuevos pesos.

Se evalúan Brier y log loss, además de diez bandas de calibración para 1X2, over2.5 y BTTS. Brier 1X2 suma tres términos; los mercados binarios tienen un término (p-y)^2. Se separa por temporada y comienzo/resto. Comienzo = media de resultados actuales disponibles de los dos equipos < 5. Las tres clases 1X2 no son muestras independientes y los mercados del mismo partido son dependientes.

Los resultados completos están en `data/analisis/v02/validation.json`. No se excluyen silenciosamente análisis con cobertura incompleta: se marcan y contabilizan. Los fallos de convergencia se enumeran y no se mezclan con métricas de predicciones convergentes. No hay intervalos del rendimiento, benchmark de cuotas ni prueba de rentabilidad. La diferencia old/new incluye optimización y regularización, no solo ponderación. La nueva configuración no debe presentarse como una mejora si empeoran las métricas.

## Reproducir

    node tools/evaluate-analysis-v02.mjs 2026-11-06T23:33:00.000Z
    node --test tools/tests/analysis.test.mjs tools/tests/analysis-calendar.test.mjs tools/tests/analysis-v02.test.mjs

Para recalcular solo Málaga–Racing, reutilizando la validación ya ejecutada:

    node tools/evaluate-analysis-v02.mjs 2026-11-06T23:33:00.000Z --analysis-only

No hace llamadas de red. Las correcciones ya están incorporadas en los JSON, con sus versiones anteriores. `tools/apply-analysis-review.mjs` sirve para aplicar la revisión puntual, es idempotente y no debe reutilizarse con otra fecha sin una nueva evidencia.

## Interfaz

Modelo v0.2 seleccionado como experimental, v0.1 disponible para comparación. Cálculos y validación en Web Worker para no bloquear controles. Ficha con recuentos actuales, último resultado usado (fecha de inicio), pendientes, pesos, porcentajes por temporada/equipo y diagnóstico. Los resultados se guardan con versión y datos, como en la entrega previa. Persistencia local, no registro inmutable de servidor. No se publica desde esta sesión.
