import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fit,predict,continuationCheck} from '../analisis/engine-v02.mjs';
import {selectRegularization} from '../analisis/validation-v02.mjs';
import {evaluate} from '../buscador-valor/core.mjs';
const file=process.argv[2];if(!file)throw Error('Uso: node tools/replay-value-finder.mjs registro.json [--refit]');
const data=JSON.parse(fs.readFileSync(file,'utf8'));let previous=null,n=0;
for(const run of data.runs){const {hash,...body}=run;if(createHash('sha256').update(JSON.stringify(body)).digest('hex')!==hash||run.previousHash!==previous)throw Error('Huella o cadena alterada');previous=hash;for(const s of run.snapshots){if(!s.model.trainingIds)continue;let model=s.model;if(process.argv.includes('--refit')){const selection=selectRegularization(s.dataset,s.match,s.model.cutoff);model=fit(s.dataset,s.match,s.model.cutoff,{regularization:selection.strength,selection});model.stability=continuationCheck(s.dataset,s.match,model);model.reliable=model.reliable&&model.stability.passed;}const result=predict(model,s.match);for(const m of result.markets)if(Math.abs(m.p-s.result.markets.find(x=>x.id===m.id).p)>1e-12)throw Error('Predicción distinta');for(const r of run.rows.filter(r=>r.matchId===s.match.id)){const e=evaluate({...s,model,result},r.quote,run.filters,run.at);if(JSON.stringify(e.metrics)!==JSON.stringify(r.metrics))throw Error('Valor distinto');n++;}}}console.log(JSON.stringify({verifiedRuns:data.runs.length,verifiedObservations:n,refit:process.argv.includes('--refit')}));
