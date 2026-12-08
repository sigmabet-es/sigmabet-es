# Entrega experimental v0.2 — Málaga–Racing

Versión: sigma-goals-0.2.0-experimental. Corte del análisis: 2026-11-06T23:33:00.000Z. El motor v0.1 está conservado con sus bytes originales. No se ha publicado esta entrega.

## Resultado principal de la comparación

**La nueva configuración empeora las métricas globales frente al motor anterior en los tres mercados. No se declara mejora, rentabilidad ni validación de producción. Sigma sigue no disponible.**

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 490 | 0.5798412168315714 | 0.9780014722331685 |
| old | over25 | 490 | 0.24194748814081843 | 0.6765545419590975 |
| old | btts | 490 | 0.24821953943370806 | 0.6895875909048131 |
| experimental | oneXTwo | 490 | 0.6118364974904987 | 1.0316548044800709 |
| experimental | over25 | 490 | 0.25406860799009356 | 0.7192888672353458 |
| experimental | btts | 490 | 0.26045901930351667 | 0.7270676307746897 |
| league | oneXTwo | 490 | 0.6395373494585924 | 1.059100883327267 |
| league | over25 | 490 | 0.25025377242546104 | 0.6936637276940897 |
| league | btts | 490 | 0.24650179892735993 | 0.6861339493621726 |

Se comparan 490 partidos: 380 de 2025/26 y 110 de 2026/27, uno a uno en orden temporal. Fallos de ajuste: 0. Fallos de estabilidad tras prolongar entrenamiento: 0. Predicciones históricas marcadas incompletas: 60; sin pendientes detectados en su vista histórica: 430.

La comparación utiliza los estados disponibles en cada corte. Las 58 correcciones incorporadas hoy NO se retrofechan: antes de su incorporación siguen apareciendo las carencias del sistema. Los datos históricos antiguos sin hora verificable conservan la aproximación inicio+3h. Por eso es una evaluación de investigación, no una certificación histórica de disponibilidad. No hay intervalos de rendimiento, benchmark de mercado ni ROI. La diferencia old/new incluye regularización y optimización, no solamente pesos.

## Cambios implementados

- Temporada actual = temporada del partido, no año natural. Solo esa y la anterior; las antiguas tienen peso cero y no entran en parámetros ni medias.
- Actual: 2^(-antigüedad/90). Anterior: 0,10 × 2^(-distancia al último partido anterior disponible/90).
- Factor anterior = min(1, 0,15×W_actual/W_anterior), con caso de peso anterior nulo y modo explícito de pretemporada.
- Función objetivo: media ponderada de pérdida Poisson + α/(2×N_equipos) × suma de cuadrados de ataque/defensa. Escala invariante al multiplicar globalmente los pesos. Contracción hacia la liga, sin equiparar Segunda a Primera.
- α seleccionado antes de cada predicción con hasta 12 objetivos temporales internos y candidatos [0.01,0.05,0.2,0.5]. Muestra pequeña; no se afirma optimalidad.
- L-BFGS, búsqueda Armijo con tolerancia de redondeo de cuatro epsilon de máquina, gradiente <= 1e-7 y cambio relativo de objetivo <= 1e-11. Máximo 3000; no converger implica no fiable. Corrección DC ajustada después, en etapa escalar, no optimización conjunta.
- Ficha con recuentos, últimos resultados, pendientes, pesos por temporada/equipo, porcentaje, N efectivo Kish y diagnósticos. Cálculo y evaluación en Web Worker; selector de versiones.

## Cobertura revisada

Revisión puntual: 2026-11-06T23:26:47.645Z. Nuevos resultados: 58. Otras correcciones: 1. Desacuerdos de marcador con finalizados anteriores: 0.

Se revisaron las jornadas 1–11 en las páginas oficiales de LaLiga. Son 109 finalizados y Rayo–Athletic trasladado al 9 de diciembre. Sumando Sevilla–Alavés de jornada 12 hay 110 resultados actuales. Las revisiones tienen fuente, fecha y versión previa; no se implementa un scraper programado.

Fuentes de revisión: data/prepartido/review-20261106.json. La fuente de cada marcador está en sus resultados. Esta comprobación no certifica todos los marcadores del histórico previo.

| Equipo | Resultados actuales | Último inicio utilizado UTC | Pendientes | Suma peso actual | Suma peso anterior | N efectivo Kish |
|---|---:|---|---:|---:|---:|---:|
| malaga-cf | 11 | 2026-10-31T17:30:00.000Z | 0 | 7.869434135043304 | 0 | 10.622547334997368 |
| racing-club | 11 | 2026-11-01T15:15:00.000Z | 0 | 7.847103270513958 | 0 | 10.588137577849869 |

No hay partidos pendientes de actualizar detectados en este Málaga–Racing frente a la revisión de jornadas. Los dos equipos no tienen registros de Primera de la temporada anterior dentro del dataset: su peso directo anterior es cero. La liga y los rivales sí utilizan la temporada anterior dentro del límite global. El límite no garantiza idéntica influencia por equipo.

## Desglose de temporadas y pesos

| Temporada | N | Suma peso final | Porcentaje global |
|---|---:|---:|---:|
| laliga-2025-2026 (previous) | 380 | 11.86042025226412 | 13.0435 % |
| laliga-2026-2027 (current) | 110 | 79.0694683484274 | 86.9565 % |

W_actual preliminar: 79.0694683484274. W_anterior preliminar: 16.47521077989829. Ancla anterior: 2026-05-24T19:00:00.000Z. Factor aplicado: 0.7198949021480945. Suma final: 90.92988860069148. Fuera de 2025/26 y 2026/27: peso cero.

## Parámetros y goles esperados

| Componente | Valor sin redondear |
|---|---:|
| Intercepto | 0.1328639725374281 |
| Localía log | 0.27831586739169667 |
| Ataque Málaga | -0.35511354168884524 |
| Defensa Racing (concesión) | 0.5582610467438388 |
| Ataque Racing | 0.004504578091596382 |
| Defensa Málaga (concesión) | 0.2803911157543791 |
| Lambda Málaga | 1.848412837127391 |
| Lambda Racing | 1.5185556705663406 |
| rho Dixon–Coles | -0.1424012288560405 |

Lambda Málaga = exp(intercepto + localía + ataque Málaga + defensa Racing).
Lambda Racing = exp(intercepto + ataque Racing + defensa Málaga).

### Resultados y pesos de malaga-cf

| Inicio UTC | Local | Visitante | Marcador | Peso final | Disponibilidad registrada |
|---|---|---|---|---:|---|
| 2026-08-19T19:00:00Z | atletico-de-madrid | malaga-cf | 2–0 | 0.5434110248638597 | aproximada: inicio + 3h |
| 2026-08-24T19:30:00Z | malaga-cf | rc-deportivo | 1–1 | 0.5648355421254765 | aproximada: inicio + 3h |
| 2026-08-30T15:00:00Z | real-madrid | malaga-cf | 4–0 | 0.5906953299380553 | aproximada: inicio + 3h |
| 2026-09-06T16:30:00Z | malaga-cf | levante-ud | 0–0 | 0.6237147721079039 | aproximada: inicio + 3h |
| 2026-09-13T12:00:00Z | celta | malaga-cf | 1–1 | 0.6573131614925265 | aproximada: inicio + 3h |
| 2026-09-17T19:30:00.000Z | malaga-cf | villarreal-cf | 1–3 | 0.6795112984459633 | 2026-11-06T23:26:47.645Z |
| 2026-09-20T12:00:00.000Z | getafe-cf | malaga-cf | 1–0 | 0.6937224870832759 | 2026-11-06T23:26:47.645Z |
| 2026-10-09T19:00:00.000Z | malaga-cf | rcd-espanyol | 1–1 | 0.8048447388113958 | 2026-11-06T23:26:47.645Z |
| 2026-10-18T16:30:00.000Z | malaga-cf | real-sociedad | 2–5 | 0.8619194770020787 | 2026-11-06T23:26:47.645Z |
| 2026-10-23T19:00:00.000Z | deportivo-alaves | malaga-cf | 1–1 | 0.8964766818751183 | 2026-11-06T23:26:47.645Z |
| 2026-10-31T17:30:00.000Z | real-betis | malaga-cf | 2–1 | 0.9529896212976494 | 2026-11-06T23:26:47.645Z |

### Resultados y pesos de racing-club

| Inicio UTC | Local | Visitante | Marcador | Peso final | Disponibilidad registrada |
|---|---|---|---|---:|---|
| 2026-08-16T15:00:00Z | racing-club | villarreal-cf | 2–2 | 0.5303183430791482 | aproximada: inicio + 3h |
| 2026-08-23T17:30:00Z | getafe-cf | racing-club | 1–0 | 0.5601424770132305 | aproximada: inicio + 3h |
| 2026-08-28T17:00:00Z | racing-club | elche-cf | 3–2 | 0.5820398409147881 | aproximada: inicio + 3h |
| 2026-09-05T16:30:00Z | rayo-vallecano | racing-club | 3–2 | 0.6189295988596961 | aproximada: inicio + 3h |
| 2026-09-12T12:00:00Z | racing-club | deportivo-alaves | 2–1 | 0.6522702195954813 | aproximada: inicio + 3h |
| 2026-09-16T19:30:00.000Z | fc-barcelona | racing-club | 7–2 | 0.6742980512493487 | 2026-11-06T23:26:47.645Z |
| 2026-09-19T16:30:00.000Z | celta | racing-club | 5–0 | 0.6893950178756914 | 2026-11-06T23:26:47.645Z |
| 2026-10-11T19:00:00.000Z | racing-club | valencia-cf | 2–2 | 0.8173379513335957 | 2026-11-06T23:26:47.645Z |
| 2026-10-18T12:00:00.000Z | ca-osasuna | racing-club | 2–0 | 0.8606757147178106 | 2026-11-06T23:26:47.645Z |
| 2026-10-24T14:15:00.000Z | racing-club | rcd-espanyol | 2–1 | 0.9020316750178655 | 2026-11-06T23:26:47.645Z |
| 2026-11-01T15:15:00.000Z | racing-club | real-madrid | 0–3 | 0.9596643808573014 | 2026-11-06T23:26:47.645Z |

## Diagnóstico del Málaga–Racing

- Convergencia Poisson: true; 37 iteraciones.
- Objetivo Poisson con penalización: 2.8217032690927435.
- Norma infinita de gradiente: 7.496805200235546e-8.
- Cambio relativo final: 1.0670593452412165e-13.
- Convergencia DC: true; 55 iteraciones; rho en frontera del intervalo admisible.
- α seleccionado: 0.5; 12 objetivos internos.
- Prolongación con tolerancias diez veces menores: SUPERADA.
- Cambio máximo de parámetro: 0.0000014383248685412298.
- Cambio máximo absoluto de probabilidad de mercado: 3.377432931661595e-7.

## Nuevo análisis

| Mercado | Probabilidad sin redondear | Porcentaje |
|---|---:|---:|
| Local gana | 0.4424930094852031 | 44.2493 % |
| Empate | 0.2521932210805027 | 25.2193 % |
| Visitante gana | 0.3053137694342945 | 30.5314 % |
| Total más de 2.5 | 0.65384509454506 | 65.3845 % |
| Ambos marcan · Sí | 0.6717666802400564 | 67.1767 % |

También se exportan los 29 mercados y la matriz de 961 marcadores. No hay ajustes por xG, lesiones, alineaciones, árbitro ni descanso. Las métricas avanzadas existentes no alteran el cálculo. No se ha estimado incertidumbre sobre p; Sigma y su intervalo siguen null.

## Separar el efecto de actualizar datos del cambio de motor

| Datos / código | Lambda Málaga | Lambda Racing | Málaga | Empate | Racing | Over2.5 | BTTS |
|---|---:|---:|---:|---:|---:|---:|---:|
| priorDataPriorCode | 1.4362805235217173 | 1.2223874711355278 | 41.7691 % | 26.3676 % | 31.8633 % | 49.6197 % | 54.0164 % |
| updatedDataPriorCode | 1.8101678937028856 | 1.3221271397573215 | 48.6285 % | 23.6075 % | 27.7640 % | 60.5787 % | 61.6555 % |
| updatedDataNewCode | 1.848412837127391 | 1.5185556705663406 | 44.2493 % | 25.2193 % | 30.5314 % | 65.3845 % | 67.1767 % |

## Validación por temporada y fase

Comienzo = media de partidos actuales disponibles de ambos equipos < 5. Las predicciones con cobertura incompleta están señaladas individualmente en validation.json. Se retienen en la comparación para no esconder la carencia de datos.

### laliga-2025-2026

#### all — 380 partidos

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 380 | 0.5826826917600242 | 0.9825059303637488 |
| old | over25 | 380 | 0.24504573098513194 | 0.6829315555795841 |
| old | btts | 380 | 0.24887135768500696 | 0.6909548374723153 |
| experimental | oneXTwo | 380 | 0.6024372693527631 | 1.0149235424437668 |
| experimental | over25 | 380 | 0.25074903307593926 | 0.6981973123216076 |
| experimental | btts | 380 | 0.2555236009790977 | 0.7067403645901564 |
| league | oneXTwo | 380 | 0.6346976515112983 | 1.053074089112566 |
| league | over25 | 380 | 0.25088263980713876 | 0.6949152237387759 |
| league | btts | 380 | 0.24689067620076943 | 0.6869184784497644 |

#### beginning — 51 partidos

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 51 | 0.5640183122280493 | 0.9598285109593033 |
| old | over25 | 51 | 0.25502908347344927 | 0.7034553670596625 |
| old | btts | 51 | 0.2579481318711392 | 0.7089312124148623 |
| experimental | oneXTwo | 51 | 0.5930680856799845 | 1.0410919489030899 |
| experimental | over25 | 51 | 0.26559987422930337 | 0.7453576405771273 |
| experimental | btts | 51 | 0.2928632176123403 | 0.7929609748941574 |
| league | oneXTwo | 51 | 0.6487588554680256 | 1.073608172318997 |
| league | over25 | 51 | 0.2508802683637223 | 0.694918418249874 |
| league | btts | 51 | 0.25007516056219053 | 0.6932712630377077 |

#### rest — 329 partidos

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 329 | 0.5855759542406647 | 0.9860212750130698 |
| old | over25 | 329 | 0.24349815962676058 | 0.6797500528881426 |
| old | btts | 329 | 0.2474643197412599 | 0.6881682261590326 |
| experimental | oneXTwo | 329 | 0.6038896352108534 | 1.0108670417464258 |
| experimental | over25 | 329 | 0.24844692700049362 | 0.6908867447196876 |
| experimental | btts | 329 | 0.24973539292956753 | 0.6933748596494149 |
| league | oneXTwo | 329 | 0.6325179512018967 | 1.0498909941474348 |
| league | over25 | 329 | 0.25088300741690833 | 0.6949147285410067 |
| league | btts | 329 | 0.24639703272833022 | 0.6859337002917544 |

### laliga-2026-2027

#### all — 110 partidos

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 110 | 0.57002521253328 | 0.9624406168729788 |
| old | over25 | 110 | 0.2312444674059173 | 0.65452485854287 |
| old | btts | 110 | 0.24596780365649407 | 0.6848643754898062 |
| experimental | oneXTwo | 110 | 0.6443065583299491 | 1.0894537096963952 |
| experimental | over25 | 110 | 0.26553623042080843 | 0.792150602391896 |
| experimental | btts | 110 | 0.2775086462424182 | 0.7972890957758054 |
| league | oneXTwo | 110 | 0.656256306003796 | 1.0799207178871408 |
| league | over25 | 110 | 0.248081321470578 | 0.6893403777215426 |
| league | btts | 110 | 0.24515840471012415 | 0.6834237579686786 |

#### beginning — 51 partidos

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 51 | 0.5900384858428487 | 0.9909702472043446 |
| old | over25 | 51 | 0.23267124658424806 | 0.6578577697422878 |
| old | btts | 51 | 0.25361621544365875 | 0.700290083986395 |
| experimental | oneXTwo | 51 | 0.703407669810506 | 1.194651047186917 |
| experimental | over25 | 51 | 0.2918907065201118 | 0.9260812641940646 |
| experimental | btts | 51 | 0.3097366089836195 | 0.9185855757860854 |
| league | oneXTwo | 51 | 0.673555873476624 | 1.1013541943127034 |
| league | over25 | 51 | 0.25515595754728787 | 0.7036068385213455 |
| league | btts | 51 | 0.2460477403873964 | 0.6851940021494212 |

#### rest — 59 partidos

| Modelo | Mercado | N | Brier | Log loss |
|---|---|---:|---:|---:|
| old | oneXTwo | 59 | 0.5527256034012802 | 0.9377794109933244 |
| old | over25 | 59 | 0.23001114981108894 | 0.6516438675060846 |
| old | btts | 59 | 0.2393564646540296 | 0.6715302884842802 |
| experimental | oneXTwo | 59 | 0.5932191568806532 | 0.9985204179673017 |
| experimental | over25 | 59 | 0.24275524260615625 | 0.6763800303256151 |
| experimental | btts | 59 | 0.24965057675426103 | 0.6924395961059019 |
| league | oneXTwo | 59 | 0.6413024425950805 | 1.0613934755531793 |
| league | over25 | 59 | 0.24196595808223487 | 0.6770083522844238 |
| league | btts | 59 | 0.24438965692129638 | 0.6818935468971887 |

## Calibración global

1X2 agrupa tres probabilidades por partido: su recuento de clase no es el de partidos independientes. Over2.5 y BTTS son binarios. Sin intervalos de calibración.

### Calibración old

#### oneXTwo

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 27 | 0.08076505484111696 | 0 |
| 0.1–0.2 | 165 | 0.16381998194640046 | 0.14545454545454545 |
| 0.2–0.3 | 595 | 0.25464762324151974 | 0.2571428571428571 |
| 0.3–0.4 | 276 | 0.343379209504425 | 0.2898550724637681 |
| 0.4–0.5 | 202 | 0.44378864220114755 | 0.4603960396039604 |
| 0.5–0.6 | 110 | 0.5393148774682378 | 0.5909090909090909 |
| 0.6–0.7 | 60 | 0.6454406853420416 | 0.7 |
| 0.7–0.8 | 26 | 0.7429315592696029 | 0.9230769230769231 |
| 0.8–0.9 | 9 | 0.8320494376153658 | 1 |
| 0.9–1 | 0 | — | — |

#### over25

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 0 | — | — |
| 0.1–0.2 | 0 | — | — |
| 0.2–0.3 | 21 | 0.27658591327360993 | 0.3333333333333333 |
| 0.3–0.4 | 95 | 0.35470113046576524 | 0.4105263157894737 |
| 0.4–0.5 | 173 | 0.45587990883903334 | 0.5086705202312138 |
| 0.5–0.6 | 123 | 0.542115303094713 | 0.5040650406504065 |
| 0.6–0.7 | 56 | 0.6394943119395509 | 0.6964285714285714 |
| 0.7–0.8 | 21 | 0.7372659568372198 | 0.8095238095238095 |
| 0.8–0.9 | 1 | 0.8192902895102012 | 1 |
| 0.9–1 | 0 | — | — |

#### btts

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 0 | — | — |
| 0.1–0.2 | 0 | — | — |
| 0.2–0.3 | 0 | — | — |
| 0.3–0.4 | 58 | 0.3710156621178874 | 0.39655172413793105 |
| 0.4–0.5 | 186 | 0.45658693906377107 | 0.5806451612903226 |
| 0.5–0.6 | 212 | 0.5415490605012104 | 0.5849056603773585 |
| 0.6–0.7 | 32 | 0.6280339782303107 | 0.6875 |
| 0.7–0.8 | 2 | 0.7339850784362065 | 0.5 |
| 0.8–0.9 | 0 | — | — |
| 0.9–1 | 0 | — | — |

### Calibración experimental

#### oneXTwo

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 84 | 0.0611028121863865 | 0.11904761904761904 |
| 0.1–0.2 | 218 | 0.15451097634281377 | 0.2018348623853211 |
| 0.2–0.3 | 472 | 0.252727570702884 | 0.2648305084745763 |
| 0.3–0.4 | 292 | 0.3444191638337484 | 0.363013698630137 |
| 0.4–0.5 | 151 | 0.44583633951111074 | 0.37748344370860926 |
| 0.5–0.6 | 102 | 0.5475838510269444 | 0.5294117647058824 |
| 0.6–0.7 | 80 | 0.6438257904181418 | 0.5125 |
| 0.7–0.8 | 41 | 0.7507338903425493 | 0.6585365853658537 |
| 0.8–0.9 | 22 | 0.8312037858317491 | 0.8181818181818182 |
| 0.9–1 | 8 | 0.9473357032092726 | 1 |

#### over25

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 5 | 0.0339705418158411 | 0.6 |
| 0.1–0.2 | 10 | 0.1492703936254564 | 0.2 |
| 0.2–0.3 | 44 | 0.25820557168576586 | 0.4772727272727273 |
| 0.3–0.4 | 80 | 0.35133495308091944 | 0.425 |
| 0.4–0.5 | 110 | 0.4543227953425951 | 0.4727272727272727 |
| 0.5–0.6 | 128 | 0.5463964024693535 | 0.5859375 |
| 0.6–0.7 | 63 | 0.6470859283752142 | 0.4603174603174603 |
| 0.7–0.8 | 34 | 0.7425557770808148 | 0.7352941176470589 |
| 0.8–0.9 | 13 | 0.8363138887201873 | 0.8461538461538461 |
| 0.9–1 | 3 | 0.9570201857250334 | 0.3333333333333333 |

#### btts

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 6 | 0.04781119878393967 | 0.8333333333333334 |
| 0.1–0.2 | 3 | 0.16979739240017078 | 0.3333333333333333 |
| 0.2–0.3 | 24 | 0.2588981313040164 | 0.5416666666666666 |
| 0.3–0.4 | 81 | 0.3555672829938372 | 0.4691358024691358 |
| 0.4–0.5 | 139 | 0.450987288205612 | 0.5611510791366906 |
| 0.5–0.6 | 157 | 0.5440220903888314 | 0.5923566878980892 |
| 0.6–0.7 | 69 | 0.6416607382511347 | 0.6376811594202898 |
| 0.7–0.8 | 10 | 0.7288492805836018 | 0.6 |
| 0.8–0.9 | 1 | 0.8329303180080656 | 0 |
| 0.9–1 | 0 | — | — |

### Calibración league

#### oneXTwo

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 2 | 0.07228974804512214 | 0 |
| 0.1–0.2 | 12 | 0.15188155067023354 | 0.4166666666666667 |
| 0.2–0.3 | 851 | 0.2638233727462869 | 0.25499412455934195 |
| 0.3–0.4 | 130 | 0.32396510988790733 | 0.3153846153846154 |
| 0.4–0.5 | 454 | 0.46058084856765963 | 0.48237885462555063 |
| 0.5–0.6 | 13 | 0.5166285350193595 | 0.38461538461538464 |
| 0.6–0.7 | 5 | 0.6612393002903564 | 0.4 |
| 0.7–0.8 | 3 | 0.7592048989762824 | 0.3333333333333333 |
| 0.8–0.9 | 0 | — | — |
| 0.9–1 | 0 | — | — |

#### over25

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 0 | — | — |
| 0.1–0.2 | 0 | — | — |
| 0.2–0.3 | 0 | — | — |
| 0.3–0.4 | 0 | — | — |
| 0.4–0.5 | 217 | 0.4806226584688667 | 0.5253456221198156 |
| 0.5–0.6 | 272 | 0.5285644679784621 | 0.5110294117647058 |
| 0.6–0.7 | 1 | 0.6165956393709117 | 0 |
| 0.7–0.8 | 0 | — | — |
| 0.8–0.9 | 0 | — | — |
| 0.9–1 | 0 | — | — |

#### btts

| Banda | N | Probabilidad media | Frecuencia observada |
|---|---:|---:|---:|
| 0–0.1 | 0 | — | — |
| 0.1–0.2 | 0 | — | — |
| 0.2–0.3 | 0 | — | — |
| 0.3–0.4 | 0 | — | — |
| 0.4–0.5 | 13 | 0.46034523840844294 | 0.5384615384615384 |
| 0.5–0.6 | 477 | 0.5399170349223152 | 0.5681341719077568 |
| 0.6–0.7 | 0 | — | — |
| 0.7–0.8 | 0 | — | — |
| 0.8–0.9 | 0 | — | — |
| 0.9–1 | 0 | — | — |

La calibración por temporada/fase/modelo/mercado está íntegra en validation.json y calibration.csv.

## Próximos ajustes propuestos dentro de la prioridad actual

La nueva configuración empeora globalmente y especialmente al comienzo de temporada. La penalización elegida para este partido está en el extremo superior de la rejilla (0,5): propongo probar intensidades mayores, por ejemplo 1 y 2, y contracción adaptada a poca información, siempre mediante selección temporal separada. También conviene distinguir pretemporada y comienzo explícitamente en el análisis de sensibilidad. No se cambian los pesos solicitados ni se reintroducen temporadas antiguas para ocultar la falta de datos. Estas son propuestas de ensayo, no mejoras ya demostradas.

## Código, datos y reproducción

Documentación: docs/analisis-v02.md. Configuración: analisis/config-v02.mjs. Código nuevo: engine-v02.mjs, weights-v02.mjs, optimizer-v02.mjs, validation-v02.mjs. Código original conservado: analisis/versions/engine-v0.1.0.mjs.

Ejecutar desde la raíz del paquete, con Node 20+:

    node tools/evaluate-analysis-v02.mjs 2026-11-06T23:33:00.000Z
    node tools/report-analysis-v02.mjs
    node --test tools/tests/analysis.test.mjs tools/tests/analysis-calendar.test.mjs tools/tests/analysis-v02.test.mjs

No utiliza red ni credenciales. La actualización de la web publicada queda pendiente; el registro sigue siendo local y exportable.
