import {CONFIG} from './config-v02.mjs';
import {buildWeights} from './weights-v02.mjs';
import {minimize} from './optimizer-v02.mjs';
import {predict as legacyPredict} from './versions/engine-v0.1.0.mjs';
export {buildWeights} from './weights-v02.mjs';
export const VERSION=CONFIG.version;
const logFactorial=n=>{let s=0;for(let i=2;i<=n;i++)s+=Math.log(i);return s;};
export function createObjective(weighted,teams,strength,{baseline=false}={}){
 if(!(strength>=0&&Number.isFinite(strength)))throw Error('Penalización inválida');const index=new Map(teams.map((t,i)=>[t,i])),n=teams.length,sw=weighted.reduce((s,r)=>s+r.weight,0);
 const data=weighted.map(r=>({h:index.get(r.homeTeamId),a:index.get(r.awayTeamId),y:r.score.home,z:r.score.away,w:r.weight/sw,home:r.neutral===true?0:1,constant:logFactorial(r.score.home)+logFactorial(r.score.away)}));
 return x=>{const g=Array(x.length).fill(0);let value=0;for(const r of data){const eh=x[0]+r.home*x[1]+(baseline?0:x[2+r.h]+x[2+n+r.a]),ea=x[0]+(baseline?0:x[2+r.a]+x[2+n+r.h]);const l=Math.exp(eh),m=Math.exp(ea);if(!Number.isFinite(l+m))return {value:Infinity,gradient:g};value+=r.w*(l-r.y*eh+m-r.z*ea+r.constant);const dh=r.w*(l-r.y),da=r.w*(m-r.z);g[0]+=dh+da;g[1]+=r.home*dh;if(!baseline){g[2+r.h]+=dh;g[2+n+r.a]+=dh;g[2+r.a]+=da;g[2+n+r.h]+=da;}}
 if(!baseline)for(let i=2;i<x.length;i++){value+=strength*x[i]*x[i]/(2*n);g[i]+=strength*x[i]/n;}
 return {value,gradient:g};};
}
function fitRho(weighted,model){
 const data=weighted.map(r=>{const l=Math.exp(model.intercept+(r.neutral===true?0:model.home)+model.attack[r.homeTeamId]+model.defence[r.awayTeamId]),m=Math.exp(model.intercept+model.attack[r.awayTeamId]+model.defence[r.homeTeamId]);const h=r.score.home,a=r.score.away;return {w:r.weight,k:h===0&&a===0?-l*m:h===0&&a===1?l:h===1&&a===0?m:h===1&&a===1?-1:0,l,m};});
 const sw=data.reduce((s,r)=>s+r.w,0),lower=Math.max(-.15,...data.flatMap(r=>[-1/r.l+1e-9,-1/r.m+1e-9])),upper=Math.min(.15,...data.map(r=>1/(r.l*r.m)-1e-9));
 const objective=rho=>data.reduce((s,r)=>s-r.w*Math.log(1+r.k*rho)/sw,0),gradient=rho=>data.reduce((s,r)=>s-r.w*r.k/(1+r.k*rho)/sw,0);
 let lo=lower,hi=upper,iterations=0;for(;iterations<100&&hi-lo>1e-12;iterations++){const a=lo+(hi-lo)*.3819660112501051,b=lo+(hi-lo)*.6180339887498949;if(objective(a)<objective(b))hi=b;else lo=a;}
 const candidates=[lower,(lo+hi)/2,upper],rho=candidates.reduce((best,r)=>objective(r)<objective(best)?r:best,candidates[0]),g=gradient(rho),projectedGradient=rho===lower?Math.min(0,g):rho===upper?Math.max(0,g):g;
 return {rho,diagnostics:{converged:Math.abs(projectedGradient)<1e-6,iterations,objective:objective(rho),gradient:g,projectedGradient,bounds:[lower,upper],method:'bounded scalar minimization of mean weighted negative log tau; Poisson effects fixed'}};
}
export function fit(rows,match,cutoff,options={}){
 const cfg={...CONFIG,...options},weights=buildWeights(rows,match,cutoff,cfg),{weighted,summary}=weights,baseline=options.baseline===true;
 const strength=options.regularization??cfg.fallbackRegularization;const teams=[...new Set(weighted.flatMap(r=>[r.homeTeamId,r.awayTeamId]))].sort(),n=teams.length;
 const sw=summary.totalWeight,mean=weighted.reduce((s,r)=>s+r.weight*(r.score.home+r.score.away),0)/(2*sw);
 const initial=options.initialVector||[Math.log(Math.max(.05,mean)),.15,...(baseline?[]:Array(2*n).fill(0))];
 if(initial.length!==(baseline?2:2+2*n))throw Error('Vector inicial incompatible');
 const objective=createObjective(weighted,teams,strength,{baseline}),opt=minimize(objective,initial,cfg),attack={},defence={},counts={};for(const [i,t] of teams.entries()){attack[t]=baseline?0:opt.x[2+i];defence[t]=baseline?0:opt.x[2+n+i];counts[t]=summary.teams[t].n;}
 const model={version:VERSION,status:'experimental',cutoff,currentSeason:match.seasonId,n:weighted.length,baseline,intercept:opt.x[0],home:opt.x[1],attack,defence,counts,rho:0,trainingIds:weighted.map(r=>r.id),config:cfg,regularization:strength,regularizationSelection:options.selection||{status:'provisional_not_temporally_selected'},objectiveDefinition:'mean weighted negative Poisson log likelihood + strength/(2*Nteams)*sum(attack^2+defence^2); DC scalar correction subsequently optimized',weightSummary:summary,diagnostics:opt.diagnostics,optimizationVector:opt.x,teamOrder:teams};
 if(!baseline){const dc=fitRho(weighted,model);model.rho=dc.rho;model.dcDiagnostics=dc.diagnostics;}
 model.diagnostics.poissonPenalizedMeanObjective=model.diagnostics.objective;model.diagnostics.dcMeanObjective=model.dcDiagnostics?.objective??0;model.diagnostics.compositeObjective=model.diagnostics.objective+(model.dcDiagnostics?.objective??0);
 model.reliable=model.diagnostics.converged&&(baseline||model.dcDiagnostics.converged)&&!summary.incomplete;
 return model;
}
export function predict(model,match){const result=legacyPredict(model,match);return {...result,warnings:[...result.warnings,...model.weightSummary.warnings,...(model.stability&&!model.stability.passed?['PRUEBA DE ESTABILIDAD FALLIDA: análisis no fiable.']:[]),...(!model.diagnostics.converged?['ENTRENAMIENTO SIN CONVERGENCIA: análisis no fiable.']:[]),...(!model.dcDiagnostics?.converged&&!model.baseline?['Ajuste DC sin convergencia: análisis no fiable.']:[])],modelVersion:VERSION,reliable:model.reliable,sigma:null,uncertainty:null};}
export function continuationCheck(rows,match,model){
 const continued=fit(rows,match,model.cutoff,{...model.config,regularization:model.regularization,baseline:model.baseline,initialVector:model.optimizationVector,gradientTolerance:model.config.gradientTolerance*.1,objectiveTolerance:model.config.objectiveTolerance*.1,maxIterations:model.config.maxIterations*2});
 const p=predict(model,match),q=predict(continued,match),parameterDelta=Math.max(...continued.optimizationVector.map((v,i)=>Math.abs(v-model.optimizationVector[i]))),probabilityDelta=Math.max(...q.markets.map((m,i)=>Math.abs(m.p-p.markets[i].p)));
 return {passed:continued.diagnostics.converged&&parameterDelta<1e-4&&probabilityDelta<1e-5,maxParameterDelta:parameterDelta,maxMarketProbabilityDelta:probabilityDelta,continuedDiagnostics:continued.diagnostics,originalConverged:model.diagnostics.converged};
}
