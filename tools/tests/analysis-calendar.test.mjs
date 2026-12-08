import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {agenda,dayKey,isPrematch} from '../../analisis/calendar.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../../data/prepartido/laliga.json',import.meta.url))).matches;
test('Nov 6 and Nov 7 show the official fixtures even after today match started',()=>{const groups=agenda(data,Date.parse('2026-11-06T22:45:00Z'));assert.equal(groups[0].matches.length,1);assert.equal(groups[0].matches[0].homeTeamId,'sevilla-fc');assert.equal(groups[1].matches.length,4);assert.deepEqual(groups[1].matches.map(m=>m.startDate),['2026-11-07T13:00:00Z','2026-11-07T15:15:00Z','2026-11-07T17:30:00Z','2026-11-07T20:00:00Z']);});
test('prematch blocks started and unknown-time matches',()=>{const match={status:'programado',startDate:'2026-11-07T13:00:00Z',timeStatus:'confirmed'};assert.ok(isPrematch(match,Date.parse('2026-11-07T12:59:59Z')));assert.ok(!isPrematch(match,Date.parse(match.startDate)));assert.ok(!isPrematch({...match,timeStatus:'pending'},Date.parse('2026-11-06T00:00:00Z')));assert.ok(!isPrematch({...match,status:'finalizado'},Date.parse('2026-11-06T00:00:00Z')));});
test('Canary calendar respects DST and local day boundary',()=>{assert.equal(dayKey('2026-07-01T23:30:00Z'),'2026-07-02');assert.equal(dayKey('2026-11-06T23:30:00Z'),'2026-11-06');});
test('schedule corrections preserve previous provisional values and provenance',()=>{const j=data.filter(r=>r.id.startsWith('laliga-2026-2027-j12-'));assert.equal(j.length,10);for(const r of j){assert.equal(r.timeStatus,'confirmed');assert.ok(r.scheduleSource.startsWith('https://www.laliga.com/'));assert.ok(r.corrections.length);assert.ok(r.scheduleCheckedAt);}});
