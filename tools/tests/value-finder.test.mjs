import test from 'node:test';import assert from 'node:assert/strict';
import {value,evaluate,RULES,bestObserved,outcome,parseCSV,clusteredInterval} from '../../buscador-valor/core.mjs';
const now='2026-11-07T12:00:00Z',snapshot={match:{id:'demo',competitionId:'laliga',status:'programado',startDate:'2026-11-08T12:00:00Z',homeTeamId:'h',awayTeamId:'a'},model:{version:'test',cutoff:now,reliable:true,stability:{passed:true},diagnostics:{converged:true},weightSummary:{teams:{h:{currentResults:10},a:{currentResults:10}}}},result:{markets:[{id:'1',label:'Local gana',p:.6}]}};
const quote={id:'q',matchId:'demo',market:'1',odds:2,bookmaker:'SINTÉTICA',source:'fixture de prueba, no cuota real',capturedAt:now,rules:RULES};
test('manual EV, commissions, null sigma',()=>{assert.ok(Math.abs(value(.6,2).ev-.2)<1e-12);assert.equal(value(.6,2).breakEven,.5);assert.equal(value(.6,2).sigma,null);assert.ok(Math.abs(value(.6,2,.1).ev-.14)<1e-12);assert.throws(()=>value(.5,0));});
test('states and zero opportunities',()=>{assert.equal(evaluate(snapshot,quote,{},now).state,'Valor estimado');assert.equal(evaluate(snapshot,{...quote,odds:1.5},{},now).state,'Sin valor estimado');assert.equal(evaluate(snapshot,quote,{minEV:.25},now).opportunity,false);assert.equal(evaluate(snapshot,{...quote,odds:4},{},now).state,'Requiere revisión');});
test('old incompatible post-cut and initiated blocked',()=>{for(const q of [{...quote,capturedAt:'2026-11-01T12:00:00Z'},{...quote,rules:'prórroga'},{...quote,capturedAt:'2026-11-08T12:00:00Z'}])assert.equal(evaluate(snapshot,q,{},now).state,'No evaluable');assert.equal(evaluate(snapshot,quote,{},'2026-11-09T00:00:00Z').state,'No evaluable');assert.equal(evaluate({...snapshot,model:{...snapshot.model,cutoff:'2026-11-08T00:00:00Z'}},quote,{},now).state,'No evaluable');});
test('coverage convergence and erroneous data blocked',()=>{assert.equal(evaluate({...snapshot,dataIssues:['bad']},quote,{},now).state,'No evaluable');assert.equal(evaluate(snapshot,quote,{minCoverage:11},now).state,'No evaluable');assert.equal(evaluate({...snapshot,model:{...snapshot.model,reliable:false}},quote,{},now).state,'No evaluable');});
test('best price only same settlement and commission',()=>{const a=evaluate(snapshot,quote,{},now),b=evaluate(snapshot,{...quote,odds:2.1,commission:.1},{},now);assert.equal(bestObserved([a,b]).length,2);});
test('CSV quoting and all market families settle',()=>{assert.equal(parseCSV('a,b\n"x,y",2')[0].a,'x,y');assert.equal(outcome('h-1.5',3,1),true);assert.equal(outcome('arange01',2,1),true);assert.equal(outcome('over2.5',2,1),true);assert.equal(outcome('no-btts',0,1),true);assert.equal(clusteredInterval([{matchId:'a',profit:1}]).interval,null);});
test('new scope blocks legacy selections without changing archived probabilities',async()=>{
 const {MARKET_SCOPE}=await import('../../buscador-valor/markets.mjs');
 for(const id of ['X','12','h-1.5','range13','btts']){
  const s={...snapshot,result:{markets:[{id,p:.6,label:id}]}},q={...quote,market:id};
  assert.equal(evaluate(s,q,{marketScope:MARKET_SCOPE},now).opportunity,false);
  assert.equal(evaluate(s,q,{marketScope:MARKET_SCOPE},now).visible,false);
  assert.equal(evaluate(s,q,{},now).metrics.p,.6);
 }
 for(const id of ['1','2','1X','X2','over2.5','hunder1.5']){
  const s={...snapshot,result:{markets:[{id,p:.6,label:id}]}};
  assert.equal(evaluate(s,{...quote,market:id},{marketScope:MARKET_SCOPE},now).opportunity,true);
 }
 assert.equal(evaluate(snapshot,quote,{marketScope:MARKET_SCOPE,family:'corners'},now).visible,false);
});
