import {CONFIG} from './config-v02.mjs';
const DAY=86400000;
export function seasonStart(id){const m=String(id||'').match(/^(?:laliga-)?(\d{4})-(\d{4}|\d{2})$/);if(!m)throw Error('Temporada no reconocida: '+id);const start=Number(m[1]),end=m[2].length===2?Math.floor(start/100)*100+Number(m[2]):Number(m[2]);if(end!==start+1)throw Error('Temporada no consecutiva: '+id);return start;}
export function asOf(row,cutoff){let r=row;for(const v of [...(row.resultVersions||[])].reverse())if(Date.parse(v.recordedAt)>Date.parse(cutoff))r=v.previous;return r;}
export function eligibleResult(r,cutoff,cfg=CONFIG){return r.competitionId==='laliga'&&r.status==='finalizado'&&[r.score?.home,r.score?.away].every(x=>Number.isInteger(x)&&x>=0)&&Date.parse(r.startDate)+cfg.resultDelayHours*3600000<Date.parse(cutoff)&&(!r.availableAt||Date.parse(r.availableAt)<=Date.parse(cutoff));}
export function buildWeights(rows,match,cutoff,options={}){
 const cfg={...CONFIG,...options};if(!Number.isFinite(Date.parse(cutoff))||Date.parse(cutoff)>Date.parse(match.startDate))throw Error('Corte posterior al partido o inválido.');
 for(const key of ['currentHalfLifeDays','previousHalfLifeDays'])if(!(cfg[key]>0&&Number.isFinite(cfg[key])))throw Error('Semivida inválida');
 if(!(cfg.previousBaseWeight>=0&&cfg.previousToCurrentCap>=0&&Number.isFinite(cfg.previousBaseWeight)&&Number.isFinite(cfg.previousToCurrentCap)))throw Error('Pesos inválidos');
 const year=seasonStart(match.seasonId),view=rows.map(r=>asOf(r,cutoff));
 const selected=view.filter(r=>{try{return [year,year-1].includes(seasonStart(r.seasonId))&&eligibleResult(r,cutoff,cfg);}catch{return false;}});
 const current=selected.filter(r=>seasonStart(r.seasonId)===year),previous=selected.filter(r=>seasonStart(r.seasonId)===year-1);
 const anchor=previous.length?Math.max(...previous.map(r=>Date.parse(r.startDate))):null;
 const prelim=selected.map(r=>{const isCurrent=seasonStart(r.seasonId)===year;const ageDays=(Date.parse(cutoff)-Date.parse(r.startDate))/DAY;const anchorDistanceDays=isCurrent?null:(anchor-Date.parse(r.startDate))/DAY;return {...r,isCurrent,ageDays,anchorDistanceDays,preliminaryWeight:isCurrent?2**(-ageDays/cfg.currentHalfLifeDays):cfg.previousBaseWeight*2**(-anchorDistanceDays/cfg.previousHalfLifeDays)};});
 const sum=(v)=>v.reduce((s,r)=>s+r.preliminaryWeight,0),Wcurrent=sum(prelim.filter(r=>r.isCurrent)),Wprevious=sum(prelim.filter(r=>!r.isCurrent));
 const preseason=current.length===0,previousFactor=preseason||Wprevious===0?1:Math.min(1,cfg.previousToCurrentCap*Wcurrent/Wprevious);
 const weighted=prelim.map(r=>({...r,weight:r.preliminaryWeight*(r.isCurrent?1:previousFactor)})).filter(r=>r.weight>0);
 if(!weighted.length)throw Error('Sin resultados admisibles de temporada actual o anterior.');
 const total=weighted.reduce((s,r)=>s+r.weight,0),seasons={};for(const r of weighted){const key=r.isCurrent?'current':'previous';seasons[key]??={seasonId:r.seasonId,n:0,weight:0};seasons[key].n++;seasons[key].weight+=r.weight;}for(const s of Object.values(seasons))s.share=s.weight/total;
 const teamIds=[...new Set([...weighted.flatMap(r=>[r.homeTeamId,r.awayTeamId]),match.homeTeamId,match.awayTeamId])],teams={};
 const pending=view.filter(r=>{try{return seasonStart(r.seasonId)===year&&r.competitionId==='laliga'&&Date.parse(r.startDate)+cfg.resultDelayHours*3600000<Date.parse(cutoff)&&!['aplazado','suspendido','cancelado'].includes(r.status)&&!eligibleResult(r,cutoff,cfg);}catch{return false;}});
 for(const id of teamIds){const games=weighted.filter(r=>r.homeTeamId===id||r.awayTeamId===id),sw=games.reduce((s,r)=>s+r.weight,0),sw2=games.reduce((s,r)=>s+r.weight*r.weight,0);const bySeason={};for(const r of games){const k=r.isCurrent?'current':'previous';bySeason[k]??={n:0,weight:0,goalsFor:0,goalsAgainst:0};bySeason[k].n++;bySeason[k].weight+=r.weight;bySeason[k].goalsFor+=r.homeTeamId===id?r.score.home:r.score.away;bySeason[k].goalsAgainst+=r.homeTeamId===id?r.score.away:r.score.home;}for(const s of Object.values(bySeason))s.share=sw?s.weight/sw:0;
 teams[id]={currentResults:games.filter(r=>r.isCurrent).length,n:games.length,weight:sw,kishEffectiveN:sw2?sw*sw/sw2:0,currentWeight:games.filter(r=>r.isCurrent).reduce((s,r)=>s+r.weight,0),lastResult:games.length?games.map(r=>r.startDate).sort().at(-1):null,pendingIds:pending.filter(r=>r.homeTeamId===id||r.awayTeamId===id).map(r=>r.id),seasons:bySeason};}
 const warnings=[];if(preseason)warnings.push('PRETEMPORADA: sin resultados actuales; estimación basada exclusivamente en la anterior.');if(pending.length)warnings.push(`${pending.length} partidos anteriores al corte pendientes de actualizar.`);
 for(const id of [match.homeTeamId,match.awayTeamId])if(teams[id].kishEffectiveN<cfg.lowEffectiveSample||teams[id].currentResults<cfg.beginningSeasonMaxGames)warnings.push(id+': pocos resultados efectivos o actuales. Sin histórico oculto ni equivalencia automática de Segunda.');
 return {weighted,summary:{currentSeason:match.seasonId,previousSeasonStart:year-1,preseason,previousAnchor:anchor?new Date(anchor).toISOString():null,Wcurrent,Wprevious,previousFactor,totalWeight:total,seasons,teams,pendingIds:pending.map(r=>r.id),incomplete:pending.length>0||preseason,warnings,availabilityApproximated:weighted.filter(r=>!r.availableAt).length},config:cfg};
}
