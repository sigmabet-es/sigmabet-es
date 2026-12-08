import fs from 'node:fs';
const dir='data/analisis/v02/',a=JSON.parse(fs.readFileSync(dir+'malaga-racing.json')),v=JSON.parse(fs.readFileSync(dir+'validation.json'));
const pct=x=>(100*x).toFixed(4)+' %',num=x=>x==null?'—':String(x);
const metricTable=s=>`| Modelo | Mercado | N | Brier | Log loss |\n|---|---|---:|---:|---:|\n`+Object.entries(s.models).flatMap(([model,markets])=>Object.entries(markets).map(([market,m])=>`| ${model} | ${market} | ${m.n} | ${num(m.brier)} | ${num(m.logLoss)} |`)).join('\n');
const calibration=s=>Object.entries(s.models).map(([model,markets])=>`### Calibración ${model}\n\n`+Object.entries(markets).map(([market,m])=>`#### ${market}\n\n| Banda | N | Probabilidad media | Frecuencia observada |\n|---|---:|---:|---:|\n`+m.calibration.map(b=>`| ${b.bin.join('–')} | ${b.n} | ${num(b.p)} | ${num(b.observed)} |`).join('\n')).join('\n\n')).join('\n\n');
const h=a.match.homeTeamId,r=a.match.awayTeamId,m=a.model,s=m.weightSummary;
const league={};for(const row of a.weights){const k=row.isCurrent?'current':'previous';league[k]??={weight:0,weightedHomeGoals:0,weightedAwayGoals:0,n:0};league[k].weight+=row.weight;league[k].weightedHomeGoals+=row.weight*row.score.home;league[k].weightedAwayGoals+=row.weight*row.score.away;league[k].n++;}for(const t of Object.values(league)){t.meanHome=t.weightedHomeGoals/t.weight;t.meanAway=t.weightedAwayGoals/t.weight;}
const components={intercept:m.intercept,homeLog:m.home,baseMultiplier:Math.exp(m.intercept),homeMultiplier:Math.exp(m.home),malaga:{attackLog:m.attack[h],opponentDefenceLog:m.defence[r],logLambda:m.intercept+m.home+m.attack[h]+m.defence[r],lambda:a.prediction.lambda},racing:{attackLog:m.attack[r],opponentDefenceLog:m.defence[h],logLambda:m.intercept+m.attack[r]+m.defence[h],lambda:a.prediction.mu}};
fs.writeFileSync(dir+'components.json',JSON.stringify({components,leagueMeans:league},null,2)+'\n');
const keys=['1','X','2','over2.5','btts'];
const text=`# Entrega experimental v0.2 — Málaga–Racing

Versión: ${a.version}. Corte del análisis: ${a.cutoff}. El motor v0.1 está conservado con sus bytes originales. No se ha publicado esta entrega.

## Resultado principal de la comparación

**La nueva configuración empeora las métricas globales frente al motor anterior en los tres mercados. No se declara mejora, rentabilidad ni validación de producción. Sigma sigue no disponible.**

${metricTable(v.summary)}

Se comparan ${v.summary.n} partidos: 380 de 2025/26 y 110 de 2026/27, uno a uno en orden temporal. Fallos de ajuste: ${v.failures.length}. Fallos de estabilidad tras prolongar entrenamiento: ${v.coverage.stabilityFailures}. Predicciones históricas marcadas incompletas: ${v.coverage.incompletePredictions}; sin pendientes detectados en su vista histórica: ${v.coverage.completePredictions}.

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

Revisión puntual: ${a.review.at}. Nuevos resultados: ${a.review.newResults}. Otras correcciones: ${a.review.otherCorrections}. Desacuerdos de marcador con finalizados anteriores: ${a.review.scoreDisagreements.length}.

Se revisaron las jornadas 1–11 en las páginas oficiales de LaLiga. Son 109 finalizados y Rayo–Athletic trasladado al 9 de diciembre. Sumando Sevilla–Alavés de jornada 12 hay 110 resultados actuales. Las revisiones tienen fuente, fecha y versión previa; no se implementa un scraper programado.

Fuentes de revisión: data/prepartido/review-20261106.json. La fuente de cada marcador está en sus resultados. Esta comprobación no certifica todos los marcadores del histórico previo.

| Equipo | Resultados actuales | Último inicio utilizado UTC | Pendientes | Suma peso actual | Suma peso anterior | N efectivo Kish |
|---|---:|---|---:|---:|---:|---:|
${Object.entries(a.perTeam).map(([id,t])=>`| ${id} | ${t.currentResults} | ${t.lastResult} | ${t.pendingIds.length} | ${t.currentWeight} | ${t.seasons.previous?.weight??0} | ${t.kishEffectiveN} |`).join('\n')}

No hay partidos pendientes de actualizar detectados en este Málaga–Racing frente a la revisión de jornadas. Los dos equipos no tienen registros de Primera de la temporada anterior dentro del dataset: su peso directo anterior es cero. La liga y los rivales sí utilizan la temporada anterior dentro del límite global. El límite no garantiza idéntica influencia por equipo.

## Desglose de temporadas y pesos

| Temporada | N | Suma peso final | Porcentaje global |
|---|---:|---:|---:|
${Object.entries(s.seasons).map(([key,t])=>`| ${t.seasonId} (${key}) | ${t.n} | ${t.weight} | ${pct(t.share)} |`).join('\n')}

W_actual preliminar: ${s.Wcurrent}. W_anterior preliminar: ${s.Wprevious}. Ancla anterior: ${s.previousAnchor}. Factor aplicado: ${s.previousFactor}. Suma final: ${s.totalWeight}. Fuera de 2025/26 y 2026/27: peso cero.

## Parámetros y goles esperados

| Componente | Valor sin redondear |
|---|---:|
| Intercepto | ${m.intercept} |
| Localía log | ${m.home} |
| Ataque Málaga | ${m.attack[h]} |
| Defensa Racing (concesión) | ${m.defence[r]} |
| Ataque Racing | ${m.attack[r]} |
| Defensa Málaga (concesión) | ${m.defence[h]} |
| Lambda Málaga | ${a.prediction.lambda} |
| Lambda Racing | ${a.prediction.mu} |
| rho Dixon–Coles | ${m.rho} |

Lambda Málaga = exp(intercepto + localía + ataque Málaga + defensa Racing).
Lambda Racing = exp(intercepto + ataque Racing + defensa Málaga).

${Object.entries(a.perTeam).map(([id,t])=>`### Resultados y pesos de ${id}\n\n| Inicio UTC | Local | Visitante | Marcador | Peso final | Disponibilidad registrada |\n|---|---|---|---|---:|---|\n`+t.results.map(r=>`| ${r.startDate} | ${r.homeTeamId} | ${r.awayTeamId} | ${r.score.home}–${r.score.away} | ${r.weight} | ${r.availableAt??'aproximada: inicio + 3h'} |`).join('\n')).join('\n\n')}

## Diagnóstico del Málaga–Racing

- Convergencia Poisson: ${m.diagnostics.converged}; ${m.diagnostics.iterations} iteraciones.
- Objetivo Poisson con penalización: ${m.diagnostics.objective}.
- Norma infinita de gradiente: ${m.diagnostics.gradientInfinityNorm}.
- Cambio relativo final: ${m.diagnostics.relativeObjectiveChange}.
- Convergencia DC: ${m.dcDiagnostics.converged}; ${m.dcDiagnostics.iterations} iteraciones; rho en ${m.rho===m.dcDiagnostics.bounds[0]||m.rho===m.dcDiagnostics.bounds[1]?'frontera del intervalo admisible':'interior'}.
- α seleccionado: ${m.regularization}; ${a.selection.n} objetivos internos.
- Prolongación con tolerancias diez veces menores: ${a.stability.passed?'SUPERADA':'FALLIDA'}.
- Cambio máximo de parámetro: ${a.stability.maxParameterDelta}.
- Cambio máximo absoluto de probabilidad de mercado: ${a.stability.maxMarketProbabilityDelta}.

## Nuevo análisis

| Mercado | Probabilidad sin redondear | Porcentaje |
|---|---:|---:|
${a.prediction.markets.filter(x=>keys.includes(x.id)).map(x=>`| ${x.label} | ${x.p} | ${pct(x.p)} |`).join('\n')}

También se exportan los 29 mercados y la matriz de 961 marcadores. No hay ajustes por xG, lesiones, alineaciones, árbitro ni descanso. Las métricas avanzadas existentes no alteran el cálculo. No se ha estimado incertidumbre sobre p; Sigma y su intervalo siguen null.

## Separar el efecto de actualizar datos del cambio de motor

| Datos / código | Lambda Málaga | Lambda Racing | Málaga | Empate | Racing | Over2.5 | BTTS |
|---|---:|---:|---:|---:|---:|---:|---:|
${Object.entries(a.updatedComparison).map(([key,p])=>`| ${key} | ${p.lambda} | ${p.mu} | ${keys.map(k=>pct(p.markets.find(m=>m.id===k).p)).join(' | ')} |`).join('\n')}

## Validación por temporada y fase

Comienzo = media de partidos actuales disponibles de ambos equipos < 5. Las predicciones con cobertura incompleta están señaladas individualmente en validation.json. Se retienen en la comparación para no esconder la carencia de datos.

${Object.entries(v.bySeason).map(([season,groups])=>`### ${season}\n\n`+Object.entries(groups).map(([phase,summary])=>`#### ${phase} — ${summary.n} partidos\n\n${metricTable(summary)}`).join('\n\n')).join('\n\n')}

## Calibración global

1X2 agrupa tres probabilidades por partido: su recuento de clase no es el de partidos independientes. Over2.5 y BTTS son binarios. Sin intervalos de calibración.

${calibration(v.summary)}

La calibración por temporada/fase/modelo/mercado está íntegra en validation.json y calibration.csv.

## Próximos ajustes propuestos dentro de la prioridad actual

La nueva configuración empeora globalmente y especialmente al comienzo de temporada. La penalización elegida para este partido está en el extremo superior de la rejilla (0,5): propongo probar intensidades mayores, por ejemplo 1 y 2, y contracción adaptada a poca información, siempre mediante selección temporal separada. También conviene distinguir pretemporada y comienzo explícitamente en el análisis de sensibilidad. No se cambian los pesos solicitados ni se reintroducen temporadas antiguas para ocultar la falta de datos. Estas son propuestas de ensayo, no mejoras ya demostradas.

## Código, datos y reproducción

Documentación: docs/analisis-v02.md. Configuración: analisis/config-v02.mjs. Código nuevo: engine-v02.mjs, weights-v02.mjs, optimizer-v02.mjs, validation-v02.mjs. Código original conservado: analisis/versions/engine-v0.1.0.mjs.

Ejecutar desde la raíz del paquete, con Node 20+:

    node tools/evaluate-analysis-v02.mjs ${a.cutoff}
    node tools/report-analysis-v02.mjs
    node --test tools/tests/analysis.test.mjs tools/tests/analysis-calendar.test.mjs tools/tests/analysis-v02.test.mjs

No utiliza red ni credenciales. La actualización de la web publicada queda pendiente; el registro sigue siendo local y exportable.
`;
fs.writeFileSync('docs/analisis-v02-resultados.md',text);
const q=x=>JSON.stringify(String(x??''));
fs.writeFileSync(dir+'weights.csv','id,season,kickoff_utc,home,away,home_goals,away_goals,preliminary_weight,final_weight,available_at\n'+a.weights.map(r=>[q(r.id),q(r.seasonId),q(r.startDate),q(r.homeTeamId),q(r.awayTeamId),r.score.home,r.score.away,r.preliminaryWeight,r.weight,q(r.availableAt)].join(',')).join('\n')+'\n');
fs.writeFileSync(dir+'markets.csv','id,label,probability,fair_odds\n'+a.prediction.markets.map(x=>[q(x.id),q(x.label),x.p,1/x.p].join(',')).join('\n')+'\n');
const pois=l=>{const out=[Math.exp(-l)];for(let i=1;i<=30;i++)out[i]=out[i-1]*l/i;return out;},ph=pois(a.prediction.lambda),pa=pois(a.prediction.mu),cells=[];let mass=0;for(let h=0;h<=30;h++)for(let away=0;away<=30;away++){const l=a.prediction.lambda,mu=a.prediction.mu,rho=m.rho,tau=h===0&&away===0?1-l*mu*rho:h===0&&away===1?1+l*rho:h===1&&away===0?1+mu*rho:h===1&&away===1?1-rho:1,p=ph[h]*pa[away]*tau;mass+=p;cells.push({h,a:away,p,tau});}fs.writeFileSync(dir+'score-matrix.csv','home_goals,away_goals,tau,raw_probability,normalized_probability\n'+cells.map(c=>[c.h,c.a,c.tau,c.p,c.p/mass].join(',')).join('\n')+'\n');
const groups=[['all','all',v.summary],...Object.entries(v.bySeason).flatMap(([season,phases])=>Object.entries(phases).map(([phase,s])=>[season,phase,s]))];fs.writeFileSync(dir+'calibration.csv','season,phase,model,market,lower,upper,n,mean_probability,observed\n'+groups.flatMap(([season,phase,s])=>Object.entries(s.models).flatMap(([model,markets])=>Object.entries(markets).flatMap(([market,x])=>x.calibration.map(b=>[q(season),q(phase),q(model),q(market),...b.bin,b.n,b.p??'',b.observed??''].join(','))))).join('\n')+'\n');
console.log('Report generated; validation n='+v.summary.n+', incomplete='+v.coverage.incompletePredictions+', stability failures='+v.coverage.stabilityFailures);
