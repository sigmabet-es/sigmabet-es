// Synthetic arithmetic fixture only. Never imported into the live finder.
import assert from 'node:assert/strict';
import {value,RULES,evaluate} from '../buscador-valor/core.mjs';
const at='2026-11-07T12:00:00Z',model={version:'SYNTHETIC-TEST',cutoff:at,reliable:true,diagnostics:{converged:true},stability:{passed:true},weightSummary:{teams:{h:{currentResults:10},a:{currentResults:10}}}};
const snapshot={match:{id:'synthetic',competitionId:'laliga',homeTeamId:'h',awayTeamId:'a',status:'programado',startDate:'2026-11-08T12:00:00Z'},model,result:{markets:[{id:'1',label:'Prueba sintética',p:.60}]}};
const q={matchId:'synthetic',market:'1',odds:2,bookmaker:'PRUEBA; NO CASA REAL',source:'Fixture sintético; precio no disponible',rules:RULES,capturedAt:at};
const result=evaluate(snapshot,q,{},at);assert.ok(Math.abs(result.metrics.ev-.2)<1e-12);assert.equal(result.metrics.sigma,null);assert.equal(result.state,'Valor estimado');assert.equal(evaluate(snapshot,q,{minEV:.25},at).opportunity,false);
console.log(JSON.stringify({warning:'EJEMPLO SINTÉTICO, NO CUOTA NI PREDICCIÓN REAL',...value(.6,2),state:result.state,zeroWithMinimum25Percent:true},null,2));
