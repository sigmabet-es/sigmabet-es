import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registryStats,registrySummary,resultBreakdown} from '../../assets/js/registry-stats.mjs';

const entry = (day,state,profit,odd=1.5) => ({day,month:Math.ceil(day/2),state,profit,odd,stake:1,leagues:['LaLiga']});

test('El acierto excluye las anuladas y el balance excluye las pendientes', () => {
  const s = registryStats([entry(1,'win',1,2),entry(2,'void',0),entry(3,'pending',4),entry(4,'loss',-1)]);
  assert.deepEqual(s.counts,{win:1,loss:1,void:1});
  assert.equal(s.hit,0.5);
  assert.equal(s.stake,3);
  assert.equal(s.total,3);
  assert.equal(s.balance,0);
  assert.equal(s.yield,0);
  assert.deepEqual([s.positive,s.negative],[1,1]);
});
test('La caída máxima se mide desde un máximo anterior y las rachas siguen el orden temporal', () => {
  const s=registryStats([entry(5,'win',3),entry(2,'loss',-1),entry(1,'loss',-1),entry(3,'void',0),entry(4,'loss',-1)]);
  assert.deepEqual([s.peak,s.low,s.drawdown,s.losses,s.wins],[0,-3,3,3,1]);
  assert.equal(registryStats([entry(1,'loss',-1),entry(2,'win',4),entry(3,'loss',-1)]).drawdown,1);
});
test('Una combinada suma una vez al total y cada cuota está en un solo tramo', () => {
  const rows=[1.49,1.5,1.75,2,2.5].map((odd,i)=>entry(i+1,'win',odd-1,odd));
  rows[0].leagues.push('Serie A');
  const s=registryStats(rows);
  assert.equal(s.total,5);
  assert.deepEqual(s.competitions.map(c=>c.count),[5,1]);
  assert.deepEqual(s.ranges.map(r=>r.count),[1,1,1,1,1]);
});
test('Sin decisiones el acierto queda sin definir',()=>{
  assert.equal(registryStats([]).hit,null);
  assert.equal(registryStats([]).yield,null);
  assert.equal(registryStats([entry(1,'void',0)]).hit,null);
});

test('Las anuladas solo aparecen entre ganadas y perdidas cuando hay alguna', () => {
  const breakdown = states => resultBreakdown(registrySummary(states.map(state => entry(1,state,0))))
    .map(({key,share}) => [key,share]);
  assert.deepEqual(breakdown(['win','void','loss','win']), [['win',.5],['void',.25],['loss',.25]]);
  assert.deepEqual(breakdown(['win','loss']), [['win',.5],['loss',.5]]);
  assert.deepEqual(breakdown(['void']), [['win',0],['void',1],['loss',0]]);
  assert.deepEqual(breakdown([]), [['win',0],['loss',0]]);
});

test('Los periodos móviles incluyen hoy y ajustan los finales de mes', async () => {
  const {registryPeriod} = await import('../../assets/js/registry-stats.mjs');
  const today = new Date(2026,11,30);
  for (const [key,from] of Object.entries({'7d':'2026-12-24','1m':'2026-12-01','3m':'2026-10-01','6m':'2026-07-01','1y':'2025-12-31'})) {
    assert.deepEqual(registryPeriod(key,today),{from,to:'2026-12-30'});
  }
  assert.equal(registryPeriod('1m',new Date(2024,2,31)).from,'2024-03-01');
  assert.equal(registryPeriod('1y',new Date(2024,1,29)).from,'2023-03-01');
  assert.equal(registryPeriod('7d',new Date(2027,0,2)).from,'2026-12-27');
  assert.equal(registryPeriod('all'),null);
});
