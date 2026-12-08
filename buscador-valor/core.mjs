import {MARKET_SCOPE,inScope,marketFamily} from './markets.mjs';
import {RULES} from '../analisis/engine.mjs';
export {RULES};
export const DEFAULTS={minEV:0,maxAgeMinutes:60,minCoverage:5,minOdds:1.01,maxOdds:100,reviewEV:.30,market:'',bookmaker:'',matchId:'',date:'',round:'',state:''};
export function value(p,c,commission=0){
 if(!Number.isFinite(p)||p<0||p>1||!Number.isFinite(c)||c<=1||!Number.isFinite(commission)||commission<0||commission>=1)throw Error('Probabilidad, cuota o comisión inválida');
 const effectiveOdds=1+(c-1)*(1-commission),breakEven=1/effectiveOdds;
 return {p,odds:c,commission,effectiveOdds,breakEven,fairOdds:p?1/p:null,edge:p-breakEven,ev:p*effectiveOdds-1,uncertainty:null,sigma:null,lowerEV:null};
}
export function evaluate(snapshot,quote,filters={},now=new Date().toISOString()){
 const f={...DEFAULTS,...filters},m=snapshot.match,model=snapshot.model,market=snapshot.result.markets.find(x=>x.id===quote.market),errors=[];
 const t=Date.parse(now),capture=Date.parse(quote.capturedAt),cut=Date.parse(model.cutoff),start=Date.parse(m.startDate);
 if(m.competitionId!=='laliga'||!['programado','proximo'].includes(m.status)||m.timeStatus==='pending'||!(start>t))errors.push('Partido iniciado o sin horario confirmado');
 if(!Number.isFinite(cut)||cut>t||cut>=start)errors.push('Corte inválido');
 if(f.marketScope===MARKET_SCOPE&&!inScope(quote.market))errors.push('Mercado fuera del alcance actual del buscador');
 if(!market||quote.rules!==RULES||quote.matchId!==m.id)errors.push('Mercado o liquidación incompatible');
 if(!quote.bookmaker?.trim()||!quote.source?.trim()||!Number.isFinite(capture)||capture>t||capture>=start)errors.push('Fuente u hora de cuota inválida');
 const ageMinutes=(t-capture)/60000;if(ageMinutes>f.maxAgeMinutes)errors.push('Cuota antigua');
 const coverage=Math.min(...[m.homeTeamId,m.awayTeamId].map(id=>model.weightSummary?.teams[id]?.currentResults??0));
 if(coverage<f.minCoverage||model.weightSummary?.incomplete)errors.push('Cobertura insuficiente o histórico pendiente');
 if(!model.reliable||!model.diagnostics?.converged||!model.stability?.passed)errors.push('Modelo sin convergencia o estabilidad');
 if(snapshot.dataIssues?.length)errors.push('Errores en los datos');
 let metrics=null;try{metrics=value(market?.p,Number(quote.odds),Number(quote.commission??0));}catch(e){errors.push(e.message);}
 const review=!!metrics&&metrics.ev>=f.reviewEV;
 const state=errors.length?'No evaluable':review?'Requiere revisión':metrics.ev>0?'Valor estimado':'Sin valor estimado';
 const row={matchId:m.id,market:quote.market,selection:market?.label??quote.market,line:quote.line??null,quote,metrics,state,errors,review,ageMinutes,coverage,version:model.version,dependencyGroup:m.id};
 row.visible=(!f.family||marketFamily(quote.market)===f.family)&&(!(f.marketScope===MARKET_SCOPE)||inScope(quote.market))&&(!metrics||metrics.ev>=f.minEV)&&(!Number.isFinite(Number(quote.odds))||(quote.odds>=f.minOdds&&quote.odds<=f.maxOdds))&&(!f.market||quote.market===f.market)&&(!f.bookmaker||quote.bookmaker===f.bookmaker)&&(!f.matchId||m.id===f.matchId)&&(!f.date||m.startDate.slice(0,10)===f.date)&&(!f.round||String(m.round??m.matchday)===String(f.round))&&(!f.state||state===f.state);
 row.opportunity=row.visible&&state==='Valor estimado';return row;
}
export function bestObserved(rows){const map=new Map();for(const r of rows){if(r.state==='No evaluable')continue;const key=JSON.stringify([r.matchId,r.market,r.line,r.quote.rules,r.quote.commission??0]);if(!map.has(key)||map.get(key).quote.odds<r.quote.odds)map.set(key,r);}return [...map.values()];}
export function parseCSV(text){
 const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&(c===','||c==='\n')){row.push(cell.replace(/\r$/,''));cell='';if(c==='\n'){rows.push(row);row=[];}}else cell+=c;}if(quoted)throw Error('CSV con comillas sin cerrar');if(cell||row.length){row.push(cell.replace(/\r$/,''));rows.push(row);}const headers=rows.shift();return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(headers.map((h,i)=>[h.trim(),r[i]??''])));}
// Settlement is a separate append-only event. Never changes the stored prediction.
export function outcome(id,h,a){
 if(![h,a].every(x=>Number.isInteger(x)&&x>=0))throw Error('Marcador inválido');
 if(id==='1')return h>a;if(id==='X')return h===a;if(id==='2')return a>h;if(id==='1X')return h>=a;if(id==='X2')return a>=h;if(id==='12')return h!==a;if(id==='h-1.5')return h-a>1.5;if(id==='a-1.5')return a-h>1.5;if(id==='btts')return h>0&&a>0;if(id==='no-btts')return ! (h>0&&a>0);
 const m=id.match(/^([ha]?)(over|under|range)([\d.]+)$/);if(!m)throw Error('Mercado no implementado');const n=m[1]==='h'?h:m[1]==='a'?a:h+a;return m[2]==='range'?n>=Number(m[3][0])&&n<=Number(m[3][1]):m[2]==='over'?n>Number(m[3]):n<Number(m[3]);
}
export function performance(records){const n=records.length;if(!n)return {n:0};return {n,brier:records.reduce((s,r)=>s+(r.p-r.y)**2,0)/n,logLoss:records.reduce((s,r)=>s-r.y*Math.log(Math.max(1e-15,r.p))-(1-r.y)*Math.log(Math.max(1e-15,1-r.p)),0)/n,profit:records.reduce((s,r)=>s+r.profit,0),meanP:records.reduce((s,r)=>s+r.p,0)/n,observed:records.reduce((s,r)=>s+r.y,0)/n};}
export function clusteredInterval(records,{iterations=1000,seed=42}={}){const groups=new Map();for(const r of records){if(!groups.has(r.matchId))groups.set(r.matchId,[]);groups.get(r.matchId).push(r);}const blocks=[...groups.values()];if(blocks.length<10)return {interval:null,clusters:blocks.length,reason:'Menos de 10 partidos: intervalo no publicado'};const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;},samples=[];for(let i=0;i<iterations;i++){let profit=0,n=0;for(let j=0;j<blocks.length;j++){const block=blocks[Math.floor(random()*blocks.length)];profit+=block.reduce((s,r)=>s+r.profit,0);n+=block.length;}samples.push(profit/n);}samples.sort((a,b)=>a-b);return {interval:[samples[Math.floor(iterations*.025)],samples[Math.floor(iterations*.975)]],level:.95,method:'Percentile bootstrap by match, seeded LCG',iterations,clusters:blocks.length};}
