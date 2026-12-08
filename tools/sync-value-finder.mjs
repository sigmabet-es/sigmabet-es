import {MARKET_SCOPE} from '../buscador-valor/markets.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {validate} from '../analisis/engine.mjs';
import {fit,predict,continuationCheck} from '../analisis/engine-v02.mjs';
import {selectRegularization} from '../analisis/validation-v02.mjs';
import {DEFAULTS,evaluate,outcome} from '../buscador-valor/core.mjs';
import {SPORT,REQUEST_COST,adaptOdds,collectionDecision} from '../buscador-valor/provider.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dir=path.join(root,'data/valor');
const read=async(name,fallback)=>{try{return JSON.parse(await fs.readFile(path.join(root,name),'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}};
const write=async(name,data)=>{const target=path.join(dir,name);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target+'.tmp',JSON.stringify(data,null,2)+'\n');await fs.rename(target+'.tmp',target);};
const at=new Date().toISOString(),status={checkedAt:at,provider:'The Odds API',experimental:true},key=process.env.ODDS_API_KEY;let attempted=false;
const publicError=message=>Object.assign(new Error(message),{safeMessage:message});
try{
 const sources=await Promise.all(['history','laliga'].map(k=>read('data/prepartido/'+k+'.json',{}))),map=new Map(),teamMap=new Map();for(const s of sources){for(const t of s.teams||[])teamMap.set(t.id,t);for(const m of s.matches||[])if(!map.has(m.id))map.set(m.id,{...m,source:m.source||'no consta'});}const {accepted:rows,issues}=validate([...map.values()]);
 const ledger=await read('data/valor/usage.json',{}),decision=collectionDecision(rows,ledger,at,{manual:process.argv.includes('--manual')});
 // Settlement events are append-only; observations after kickoff never change forecasts.
 const index=await read('data/valor/index.json',{runs:[]}),settlements=await read('data/valor/settlements.json',[]),settled=new Set(settlements.map(x=>x.quoteId));
 const archived=[];for(const entry of index.runs)archived.push(await read('data/valor/'+entry.file,null));
 for(const run of archived){for(const r of run?.rows||[]){if(!r.opportunity||settled.has(r.quote.id))continue;const match=rows.find(m=>m.id===r.matchId);if(match?.status!=='finalizado'||Date.parse(match.startDate)+3*3600000>Date.parse(at)||match.availableAt&&Date.parse(match.availableAt)>Date.parse(at))continue;const candidates=archived.flatMap(a=>a?.observations||[]).filter(q=>q.matchId===r.matchId&&q.market===r.market&&q.bookmaker===r.quote.bookmaker&&q.rules===r.quote.rules&&q.commission===r.quote.commission&&Date.parse(q.capturedAt)<Date.parse(match.startDate)&&Date.parse(q.capturedAt)>=Date.parse(r.quote.capturedAt)).sort((a,b)=>Date.parse(b.capturedAt)-Date.parse(a.capturedAt));const closing=candidates[0]?{odds:candidates[0].odds,capturedAt:candidates[0].capturedAt,relativePrice:r.quote.odds/candidates[0].odds-1,label:'Última observación archivada, cierre real no certificado'}:null;const y=Number(outcome(r.market,match.score.home,match.score.away));settlements.push({quoteId:r.quote.id,runId:run.id,matchId:r.matchId,market:r.market,period:match.startDate.slice(0,7),band:r.metrics.ev<.05?'0–5 %':r.metrics.ev<.10?'5–10 %':'10 %+',p:r.metrics.p,y,profit:y?r.metrics.effectiveOdds-1:-1,score:match.score,source:match.source,recordedAt:at,closing});settled.add(r.quote.id);}}
 await write('settlements.json',settlements);
 if(!key){status.state='not_configured';status.message='Pendiente de configurar ODDS_API_KEY. No se han capturado cuotas.';}
 else if(!decision.collect){status.state='idle';status.message=decision.reason;const previous=await read('data/valor/status.json',{});if(previous.lastError||previous.state==='error'){status.lastError=previous.lastError||previous.message;status.message+=' Último fallo: '+status.lastError;}}
 else if(ledger.month===decision.month&&Number.isFinite(ledger.remaining)&&ledger.remaining<REQUEST_COST){status.state='quota_exhausted';status.message='Créditos del proveedor insuficientes';}
 else{
 // Reserve worst-case cost before network: even failed/interrupted attempts cannot loop freely.
 const usage={month:decision.month,reservedCredits:decision.usage+REQUEST_COST,lastAttemptAt:at,lastOutcome:'pending'};attempted=true;await write('usage.json',usage);
 const url=new URL(`https://api.the-odds-api.com/v4/sports/${SPORT}/odds/`);url.search=new URLSearchParams({apiKey:key,regions:'eu',markets:'h2h,totals',oddsFormat:'decimal',dateFormat:'iso'});
 let response;try{response=await fetch(url,{signal:AbortSignal.timeout(25000)});}catch(e){const code=e.cause?.code||e.name;throw publicError(['ENOTFOUND','EAI_AGAIN'].includes(code)?'No se pudo resolver api.the-odds-api.com. Comprueba la conexión a Internet o el DNS del Mac.':code==='TimeoutError'?'El proveedor no respondió a tiempo. Inténtalo de nuevo más tarde.':'No se pudo conectar con el proveedor de cuotas.');}
 const remaining=response.headers.get('x-requests-remaining');if(remaining!==null&&Number.isFinite(Number(remaining)))usage.remaining=Number(remaining);await write('usage.json',usage);
 if(!response.ok)throw publicError(response.status===401?'El proveedor rechazó la clave API (HTTP 401).':response.status===429?'Se ha agotado el cupo o el límite de consultas (HTTP 429).':`El proveedor rechazó la consulta (HTTP ${response.status}).`);
 const receivedAt=new Date().toISOString(),events=await response.json(),adapted=adaptOdds(events,rows,[...teamMap.values()],receivedAt),run={id:'auto-'+receivedAt.replace(/[^0-9]/g,''),at:receivedAt,filters:{...DEFAULTS,marketScope:MARKET_SCOPE},observations:adapted.quotes,snapshots:[],rows:[],providerIssues:adapted.issues};
 for(const id of new Set(adapted.quotes.map(q=>q.matchId))){const match=rows.find(m=>m.id===id);let snapshot;try{const selection=selectRegularization(rows,match,receivedAt),model=fit(rows,match,receivedAt,{regularization:selection.strength,selection});model.stability=continuationCheck(rows,match,model);model.reliable=model.reliable&&model.stability.passed;snapshot={match,model,result:predict(model,match),dataset:rows,dataIssues:issues};}catch{snapshot={match,model:{cutoff:receivedAt,version:'sigma-goals-0.2.0'},result:{markets:[]},dataset:rows,dataIssues:['Error de entrenamiento; no evaluable']};}run.snapshots.push(snapshot);for(const q of adapted.quotes.filter(q=>q.matchId===id))run.rows.push(evaluate(snapshot,q,run.filters,receivedAt));}
 run.completedAt=new Date().toISOString();for(const r of run.rows)if(Date.parse(run.snapshots.find(s=>s.match.id===r.matchId).match.startDate)<=Date.parse(run.completedAt)){r.errors.push('Partido iniciado durante el cálculo');r.state='No evaluable';r.opportunity=false;}
 run.previousHash=index.runs.at(-1)?.hash??null;run.hash=createHash('sha256').update(JSON.stringify(run)).digest('hex');const file='runs/'+run.id+'.json';await write(file,run);index.runs.push({id:run.id,at:run.at,file,hash:run.hash});await write('index.json',index);await write('latest.json',run);usage.lastOutcome='ok';await write('usage.json',usage);
 status.state=adapted.quotes.length?'ok':'no_quotes';status.message=adapted.quotes.length?`${adapted.quotes.length} cuotas observadas; análisis automático completado`:'Sin cuotas compatibles; no se inventan precios';status.lastCaptureAt=receivedAt;status.remainingCredits=usage.remaining??null;
 }
 await write('status.json',status);console.log(JSON.stringify(status));
}catch(e){status.state='error';status.message=e.safeMessage||'Captura o análisis fallidos. No se renuevan precios anteriores. Revisar proveedor, configuración y datos.';status.lastError=status.message;if(attempted){const usage=await read('data/valor/usage.json',{});usage.lastOutcome='error';await write('usage.json',usage);}await write('status.json',status);console.log(JSON.stringify(status));process.exitCode=1;}
