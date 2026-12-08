export const VERSION='sigma-goals-0.1.0';
export const RULES='90 minutos más descuento; sin prórroga ni penaltis';
export function validate(rows){
 const accepted=[],issues=[],ids=new Set(),fixtures=new Set();
 for(const [i,original] of rows.entries()){
 const r={...original,status:original.status==='proximo'?'programado':original.status};
 const errors=[];const key=[Number.isFinite(Date.parse(r.startDate))?new Date(r.startDate).toISOString():r.startDate,r.homeTeamId,r.awayTeamId].join('|');
 if(!r.id||ids.has(r.id)||fixtures.has(key))errors.push('Identificador ausente o partido duplicado');
 if(r.competitionId!=='laliga')errors.push('Solo se admite LaLiga Primera División');
 if(!r.seasonId||!r.homeTeamId||!r.awayTeamId||r.homeTeamId===r.awayTeamId)errors.push('Temporada o equipos inválidos');
 if(!/T.*(Z|[+-]\d\d:\d\d)$/.test(r.startDate||'')||!Number.isFinite(Date.parse(r.startDate)))errors.push('Fecha sin hora y zona horaria válidas');
 if(!['finalizado','programado','aplazado','suspendido'].includes(r.status))errors.push('Estado inválido');
 if(r.status==='finalizado'&&(![r.score?.home,r.score?.away].every(x=>Number.isInteger(x)&&x>=0)||Date.parse(r.startDate)>Date.now()))errors.push('Resultado o fecha incoherente');
 if(!r.source)errors.push('Falta fuente');
 if(errors.length){issues.push({row:i+1,id:r.id,errors});continue;}
 ids.add(r.id);fixtures.add(key);accepted.push({...r,startDate:new Date(r.startDate).toISOString()});
 }return {accepted,issues};
}
export function fit(rows,cutoff,{halfLife=365,iterations=240,baseline=false}={}){
 const data=rows.filter(r=>r.status==='finalizado'&&Date.parse(r.startDate)+3*3600000<Date.parse(cutoff)&&(!r.availableAt||Date.parse(r.availableAt)<=Date.parse(cutoff)));
 if(data.length<60)throw Error('Se necesitan al menos 60 resultados anteriores al corte.');
 const teams=[...new Set(data.flatMap(r=>[r.homeTeamId,r.awayTeamId]))].sort();
 const attack=Object.fromEntries(teams.map(t=>[t,0])),defence={...attack},counts={...attack};
 const weighted=data.map(r=>({...r,w:Math.exp(-Math.LN2*(Date.parse(cutoff)-Date.parse(r.startDate))/86400000/halfLife)}));
 const sw=weighted.reduce((s,r)=>s+r.w,0);let intercept=Math.log((weighted.reduce((s,r)=>s+r.w*(r.score.home+r.score.away),0)+1)/(2*sw+1)),home=.15;
 for(const r of data){counts[r.homeTeamId]++;counts[r.awayTeamId]++;}
 for(let it=0;it<iterations;it++){
 let gi=0,gh=0;const ga=Object.fromEntries(teams.map(t=>[t,0])),gd={...ga};
 for(const r of weighted){const h=r.homeTeamId,a=r.awayTeamId,adv=r.neutral===true?0:home;
 const lh=Math.exp(intercept+adv+attack[h]+defence[a]),la=Math.exp(intercept+attack[a]+defence[h]);
 const eh=r.w*(r.score.home-lh),ea=r.w*(r.score.away-la);gi+=eh+ea;if(r.neutral!==true)gh+=eh;
 ga[h]+=eh;gd[a]+=eh;ga[a]+=ea;gd[h]+=ea;}
 intercept+=.07*gi/sw;home+=.07*gh/sw;
 if(!baseline)for(const t of teams){attack[t]+=.07*(ga[t]-3*attack[t])/sw;defence[t]+=.07*(gd[t]-3*defence[t])/sw;}
 }
 // The baseline is independent Poisson; rho is selected on training likelihood only.
 let rho=0,best=-Infinity;
 if(!baseline)for(let v=-.15;v<=.151;v+=.01){let ll=0,valid=true;for(const r of weighted){const h=r.homeTeamId,a=r.awayTeamId,l=Math.exp(intercept+(r.neutral===true?0:home)+attack[h]+defence[a]),m=Math.exp(intercept+attack[a]+defence[h]);const tau=correction(r.score.home,r.score.away,l,m,v);if(tau<=0){valid=false;break;}ll+=r.w*Math.log(tau);}if(valid&&ll>best){best=ll;rho=v;}}
 return {version:VERSION,cutoff,halfLife,baseline,intercept,home,attack,defence,counts,rho,n:data.length,trainingIds:data.map(r=>r.id)};
}
function correction(h,a,l,m,r){return h===0&&a===0?1-l*m*r:h===0&&a===1?1+l*r:h===1&&a===0?1+m*r:h===1&&a===1?1-r:1;}
export function predict(model,match){
 const h=match.homeTeamId,a=match.awayTeamId;
 const lambda=Math.exp(model.intercept+(match.neutral===true?0:model.home)+(model.attack[h]||0)+(model.defence[a]||0));
 const mu=Math.exp(model.intercept+(model.attack[a]||0)+(model.defence[h]||0));
 const pois=l=>{const p=[Math.exp(-l)];for(let i=1;i<=30;i++)p[i]=p[i-1]*l/i;return p;};
 const ph=pois(lambda),pa=pois(mu),cells=[];let mass=0;
 for(let i=0;i<ph.length;i++)for(let j=0;j<pa.length;j++){const p=ph[i]*pa[j]*correction(i,j,lambda,mu,model.rho);if(p<0)throw Error('Corrección Dixon–Coles inválida para este encuentro.');cells.push({h:i,a:j,p});mass+=p;}
 for(const c of cells)c.p/=mass;
 const sum=fn=>cells.filter(fn).reduce((s,c)=>s+c.p,0),markets=[];
 const add=(id,label,fn)=>markets.push({id,label,p:sum(fn),rules:RULES});
 add('1','Local gana',c=>c.h>c.a);add('X','Empate',c=>c.h===c.a);add('2','Visitante gana',c=>c.h<c.a);
 add('1X','Doble oportunidad 1X',c=>c.h>=c.a);add('X2','Doble oportunidad X2',c=>c.a>=c.h);add('12','Doble oportunidad 12',c=>c.h!==c.a);
 add('h-1.5','Local −1,5',c=>c.h-c.a>1.5);add('a-1.5','Visitante −1,5',c=>c.a-c.h>1.5);
 for(const n of [.5,1.5,2.5])add('over'+n,'Total más de '+n,c=>c.h+c.a>n);
 for(const n of [3.5,4.5])add('under'+n,'Total menos de '+n,c=>c.h+c.a<n);
 for(const [lo,hi] of [[1,3],[1,4]])add('range'+lo+hi,`Total ${lo}–${hi} (inclusive)`,c=>c.h+c.a>=lo&&c.h+c.a<=hi);
 for(const side of ['h','a']){const name=side==='h'?'Local':'Visitante';for(const n of [.5,1.5])add(side+'over'+n,`${name} más de ${n}`,c=>c[side]>n);add(side+'under1.5',name+' menos de 1,5',c=>c[side]<1.5);for(const [lo,hi] of [[0,1],[1,2],[1,3]])add(side+'range'+lo+hi,`${name} ${lo}–${hi} (inclusive)`,c=>c[side]>=lo&&c[side]<=hi);}
 add('btts','Ambos marcan · Sí',c=>c.h>0&&c.a>0);add('no-btts','Ambos marcan · No',c=>c.h===0||c.a===0);
 return {lambda,mu,markets,top:cells.slice().sort((a,b)=>b.p-a.p).slice(0,6),goals:Array.from({length:9},(_,n)=>({n:n===8?'8+':String(n),p:sum(c=>n===8?c.h+c.a>=8:c.h+c.a===n)})),warnings:[...(!model.counts[h]||!model.counts[a]?['Equipo sin histórico: inicialización con la media de liga; incertidumbre sin cuantificar.']:[]),'Campo neutral desconocido tratado como localía habitual.'].filter(x=>!x.startsWith('Campo')||match.neutral==null)};
}
export function value(p,c,cost=0){if(!(p>0&&p<1&&Number.isFinite(c)&&c>1&&cost>=0&&cost<1))throw Error('Probabilidad, cuota o comisión inválida');const net=1+(c-1)*(1-cost);return {fair:1/p,breakEven:1/net,ev:net*p-1,sigma:null,uncertainty:null};}
export function removeMargin(odds){if(!odds.every(c=>Number.isFinite(c)&&c>1)||odds.length<2)throw Error('Grupo de cuotas inválido');const total=odds.reduce((s,c)=>s+1/c,0);return {margin:total-1,p:odds.map(c=>(1/c)/total),method:'Normalización multiplicativa'};}
export function evaluate(rows){
 const sorted=rows.filter(r=>r.status==='finalizado').sort((a,b)=>Date.parse(a.startDate)-Date.parse(b.startDate));
 if(sorted.length<180)throw Error('Se necesitan 180 resultados para separar entrenamiento y evaluación.');
 const start=Math.max(120,Math.floor(sorted.length*.65)),records=[];
 for(let i=start;i<sorted.length;i+=40){const block=sorted.slice(i,i+40),cutoff=block[0].startDate,model=fit(sorted,cutoff),base=fit(sorted,cutoff,{baseline:true});for(const r of block){if(!model.trainingIds.includes(r.id)){const outcome=r.score.home>r.score.away?0:r.score.home===r.score.away?1:2;records.push({id:r.id,season:r.seasonId,cutoff,outcome,p:predict(model,r).markets.slice(0,3).map(m=>m.p),baseline:predict(base,r).markets.slice(0,3).map(m=>m.p)});}}}
 const metrics=key=>({brier:records.reduce((s,r)=>s+r[key].reduce((v,p,j)=>v+(p-(r.outcome===j?1:0))**2,0),0)/records.length,logLoss:records.reduce((s,r)=>s-Math.log(Math.max(1e-15,r[key][r.outcome])),0)/records.length});
 const calibration=Array.from({length:10},(_,i)=>{const v=records.flatMap(r=>r.p.map((p,j)=>({p,y:r.outcome===j?1:0}))).filter(x=>Math.min(9,Math.floor(x.p*10))===i);return {bin:`${i*10}–${(i+1)*10}%`,n:v.length,p:v.length?v.reduce((s,x)=>s+x.p,0)/v.length:null,rate:v.length?v.reduce((s,x)=>s+x.y,0)/v.length:null};});
 return {version:VERSION,status:'experimental',n:records.length,model:metrics('p'),baseline:metrics('baseline'),calibration,records,limitations:['Hiperparámetros fijados a priori: semivida 365 días y regularización 3; no optimizados.','Sin benchmark de mercado, cuotas históricas ni rentabilidad verificable.','Sin intervalos de rendimiento ni incertidumbre de parámetros. No habilita Sigma.','Disponibilidad histórica de resultados aproximada a inicio + 3 horas cuando no consta availableAt.']};
}
export function csv(text){const rows=[];let row=[],s='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){s+='"';i++;}else quoted=!quoted;}else if(!quoted&&(c===','||c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(s);s='';if(c!==','){if(row.some(Boolean))rows.push(row);row=[];}}else s+=c;}if(quoted)throw Error('CSV con comillas sin cerrar');row.push(s);if(row.some(Boolean))rows.push(row);const headers=rows.shift()?.map(x=>x.trim().replace(/^\uFEFF/,''));return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])));}
