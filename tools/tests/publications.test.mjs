import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import worker, {Publications} from '../../cloudflare/worker.mjs';
import {publicationId, signature, cardModel, selections, telegramCaption, telegramHTML, registryIds, findBet, pathFor} from '../../assets/js/publication.mjs';
import {betCard, detailView} from '../../assets/js/bet-view.mjs';

const origin = 'https://sigmabet.example';
const header = 'Fecha,Competición,Partido,Apuesta,Cuota,Stake,Resultado,Profit,ID publicación,Resultado selecciones,Cuota Null,Resumen,Datos,Notas,Hora,Zona horaria';
const pending = '18/12/2026,LaLiga,Local vs Visitante,Goles + Córners,1.87,1,Pendiente,150,SB-001,,,,,privado,20:00,Canarias';
const settled = '18/12/2026,LaLiga,Local vs Visitante,Goles + Córners,1.87,1,Ganada,0.28,SB-001,✅↩️,1.28,,,privado,20:00,Canarias';
const second = '18/12/2026,LaLiga,Local vs Visitante,Empate,2.50,1,Perdida,-1,SB-002,,,Texto público,Datos públicos,privado';
const article = {argumento:'Lectura original\nSegundo punto', riesgo:'Limitaciones', datos:'4 de 7', fuente:'Fuente', corte:'17 de diciembre'};
const example = {fecha:'18/12/2026', partido:'Local vs Visitante', apuesta:'Goles + Córners', cuota:'1.87', stake:'1'};

async function backend(t) {
  const values = new Map();
  let queue = Promise.resolve();
  const storage = {
    get: key => values.get(key),
    put: (key, value) => values.set(key, value),
    list: ({prefix}) => [...values].filter(([key]) => key.startsWith(prefix)),
    transaction(task) { const result = queue.then(() => task(this)); queue = result.catch(() => {}); return result; },
  };
  const instance = new Publications({storage});
  const template = await readFile('apuesta/index.html','utf8');
  const env = {
    GITHUB_CLIENT_ID: 'test', GITHUB_ADMIN_LOGIN:'test', GITHUB_CLIENT_SECRET:'fixture',
    SIGMABET_REGISTRY_CSV_URL:'https://demo.invalid/' + Math.random(),
    PUBLICATIONS: {idFromName: name => name, get: () => ({fetch: (input, init) => instance.fetch(new Request(input, init))})},
    ASSETS: {fetch: async req => { assert.equal(new URL(req.url).pathname, '/apuesta/'); return new Response(template); }},
  };
  const csv = {rows:[pending,second]};
  t.mock.method(globalThis, 'fetch', async () => csv.rows ? new Response([header,...csv.rows].join('\n')) : new Response('', {status:503}));
  const hit = (path, init) => worker.fetch(new Request(origin + path, init),env);
  const registry = async () => (await hit('/api/registro')).json();
  const expires = Math.floor(Date.now()/1000) + 3600;
  const mac = createHmac('sha256','fixture').update('sigmabet-admin-v1:' + expires).digest('base64url');
  const cookie = `sigma_github=${expires}.${mac}`;
  const publish = (changes = {}, headers = {origin,cookie}) => hit('/admin/publicaciones', {
    method:'POST', headers, body: JSON.stringify({id:'sb-001', revision:0, signature:signature(example), editorial:article, ...changes}),
  });
  return {hit,registry,csv,publish,cookie,values};
}

test('Cada selección tiene un enlace independiente, incluso sin ID y después del cierre', () => {
  const id = publicationId(example);
  const changed = {...example, resultado:'Ganado', apuesta:'✅ Goles\n↩️ Córners', cuotaOriginal:'1,87', cuota:'1,28', stake:'1,00 u', fecha:'2026-12-18'};
  assert.equal(publicationId(changed),id);
  const other = {...example, apuesta:'Empate'};
  assert.notEqual(publicationId(other),id);
  assert.equal(findBet([other,example],id),example);
  assert.throws(() => findBet([example,example],id),/duplicado/);
  assert.match(pathFor({...example,idPublicacion:'../<error>?'}), /^\/apuesta\/[a-z0-9-]+\/$/);
  assert.equal(pathFor({...example,idPublicacion:'SB-001'}),'/apuesta/sb-001/');
  assert.equal(selections({...changed, resultado:'Nula'}).every(part => part.state === 'void'), true);
});

test('Las filas muestran un resultado con su balance y mantienen el enlace y los filtros', () => {
  for (const [resultado,state,label,amount] of [
    ['Ganada','win','Ganado','+0,87 u'], ['Perdido','loss','Perdido','-1,00 u'],
    ['Nula','void','Anulada','0,00 u'], ['Pendiente','pending','Pendiente',null],
  ]) {
    const row = {...example, resultado, idPublicacion:'SB-007', valorSigma:'5,30%',
      profit: {win:'.87',loss:'-1',void:0,pending:'999'}[state]};
    const html = betCard(row, {link:true, context:'?registro=estado%3Dwin'});
    assert.ok(html.includes(`class="sb-card sb-row" data-state="${state}"`));
    assert.ok(html.includes(`${label}</span>`));
    assert.match(html, /class="sb-pill"><svg[^>]*aria-hidden="true"[^>]*><path/);
    assert.equal(html.match(/class="sb-outcome"/g).length,1);
    assert.ok(html.includes('href="/apuesta/sb-007/?registro=estado%3Dwin"'));
    assert.ok(html.includes('5,30%'));
    assert.ok(html.includes('Goles</span>') && html.includes('Córners</span>'));
    if (amount) assert.equal(html.split(amount).length,2);
    else assert.doesNotMatch(html,/Balance|999/);
    assert.doesNotMatch(betCard(row),/class="sb-card sb-row"/);
  }
});

test('El registro y las fichas coinciden al cambiar el orden y al anular una selección', async t => {
  const {hit,registry,csv} = await backend(t);
  const initial = await registry();
  assert.equal(initial.summary.balance,-1);
  assert.equal(initial.summary.settled,1);
  assert.equal(initial.summary.yield,-1);
  assert.doesNotMatch(JSON.stringify(initial),/privado/);
  const row = initial.rows[0];
  assert.equal(row.hora, '20:00');
  const path = pathFor(row);
  assert.match(await (await hit(path)).text(), /Detalle de la apuesta/);
  csv.rows = [second,settled];
  const final = await registry();
  assert.equal(final.summary.balance,-.72);
  assert.equal(final.summary.wins,1);
  const model = cardModel(final.rows[1]);
  assert.equal(model.metrics[0].old, '1,87');
  assert.equal(model.metrics[0].value, '1,28');
  assert.equal(model.parts[1].state, 'void');
  assert.equal(model.metrics.at(-1).value, '+0,28 u');
  const page = await (await hit(path)).text();
  assert.match(page, /<del>1,87<\/del> 1,28/);
  assert.match(page, /Córners<\/span><small>Anulada/);
  assert.doesNotMatch(page,/privado|Texto público/);
  assert.match(await (await hit('/apuesta/sb-002/')).text(), /Texto público/);
  assert.equal((await hit('/apuesta/no-existe/')).status,404);
});

test('Solo una sesión de administración puede publicar una fila verificada y corregirla', async t => {
  const {hit, registry, csv, publish, cookie, values} = await backend(t);
  assert.equal((await publish({}, {origin})).status,403);
  assert.equal((await publish({}, {origin:'https://otro.example',cookie})).status,403);
  assert.equal((await publish({signature:'incorrecta'})).status,409);
  assert.equal((await publish({editorial:{...article,fuente:''}})).status,400);
  const results = await Promise.all([publish(), publish()]);
  assert.deepEqual(results.map(r => r.status).sort(),[200,409]);
  assert.equal((await registry()).rows[0].editorial.revision,1);
  const first = await (await hit('/apuesta/sb-001/')).text();
  assert.match(first,/Lectura original<\/p><p>Segundo punto/);
  assert.match(first,/Qué puede salir mal/);
  assert.match(first,/og:title/);
  assert.equal((await publish({revision:1})).status,400);
  const edit = await publish({revision:1,reason:'Ampliamos la fuente',editorial:{...article,fuente:'Fuente nueva',notas:'secreto'}});
  assert.equal(edit.status,200);
  assert.equal(values.get('version:sb-001:1').editorial.fuente,'Fuente');
  csv.rows = [settled,second];
  const final = await (await hit('/apuesta/sb-001/')).text();
  assert.match(final,/Ampliamos la fuente/);
  assert.match(final,/Fuente nueva/);
  assert.match(final,/Ganado<\/span>/);
  assert.doesNotMatch(final,/secreto|privado/);
  csv.rows = null;
  assert.equal((await publish({revision:2})).status,503);
  assert.match(await (await hit('/apuesta/sb-001/')).text(),/Última actualización disponible/);
  csv.rows = [second];
  assert.match(await (await hit('/apuesta/sb-001/')).text(),/Copia de la publicación original/);
});

test('No se asigna un enlace ambiguo ni se mezclan cuotas ante un ID repetido', async t => {
  const {hit,registry,csv,publish} = await backend(t);
  csv.rows = [pending,second.replace('SB-002','sb-001')];
  const {rows} = await registry();
  assert.equal(rows[0].idConflict,true);
  assert.doesNotMatch(betCard(rows[0],{link:true}),/href=/);
  assert.equal((await hit('/apuesta/sb-001/')).status,409);
  assert.equal((await publish()).status,409);
  csv.rows = [pending];
  assert.equal((await publish()).status,200);
  csv.rows = [pending.replace('1.87','1.67')];
  assert.equal((await hit('/apuesta/sb-001/')).status,409);
});

test('El mensaje de Telegram funciona sin adjuntos y refleja las cuotas ajustadas', async () => {
  const row = {...example, competition:'LaLiga', hora:'20:00', zona:'Canarias', resultado:'Pendiente'};
  const message = telegramCaption(row,origin);
  assert.match(message, /LaLiga · .*20:00 Canarias/);
  assert.match(message, /• Goles\n• Córners/);
  assert.match(message, /Cuota 1,87 · Stake 1 u/);
  assert.doesNotMatch(telegramHTML(row), /href=|<img/);
  const closed = {...row, resultado:'Ganado', resultadoSelecciones:'✅↩️', cuotaOriginal:'1.87', cuota:'1.28', cuotaAjustada:true, profit:'.28'};
  assert.match(telegramCaption(closed,origin), /Córners \(anulada\).*Cuota 1,87 → 1,28.*Ganado · \+0,28 u/s);
  assert.match(telegramHTML(closed,origin), /<s>Córners<\/s>/);
  assert.doesNotMatch(await readFile('apuesta/index.html','utf8'), /og:image|la-grada/);
  assert.doesNotMatch(await readFile('assets/js/bet-art.mjs','utf8'), /new Image|drawImage|la-grada/);
});

test('Telegram solo incluye un enlace, sin argumentos, ni notas ni HTML del editor', async t => {
  const {hit,publish} = await backend(t);
  const row = {...example, ...article, idPublicacion:'sb-004', notas:'privado'};
  const caption = telegramCaption(row,origin);
  assert.equal(caption.match(/https:/g).length,1);
  assert.match(caption,/https:\/\/sigmabet.example\/apuesta\/sb-004\//);
  assert.doesNotMatch(caption,/Lectura|Limitaciones|privado/);
  const rich = telegramHTML({...row, partido:'A < B & C'}, origin);
  assert.match(rich, /A &lt; B &amp; C/);
  assert.match(rich, /<a href="https:\/\/sigmabet.example\/apuesta\/sb-004\/">Ver análisis y estadísticas<\/a>/);
  assert.ok(telegramCaption({...row,partido:'test'.repeat(500)},origin).length < 1024);
  const unsafe = {...article, argumento:'</script><img src=x onerror=alert(1)>',fuente:'javascript:alert(1)'};
  assert.equal((await publish({editorial:unsafe})).status,200);
  const html = await (await hit('/apuesta/sb-001/')).text();
  assert.match(html,/&lt;img/);
  assert.doesNotMatch(html,/<img src=x|href="javascript:|<\/script><img/);
  assert.doesNotMatch(detailView({...row,...unsafe}), /privado|href="javascript:|<\/script>/);
});

test('Tracking reconoce los argumentos históricos y conserva las estadísticas independientes', async t => {
  const {registry,csv} = await backend(t);
  csv.rows = [pending.replace(',,,,,privado', ',,,,"📊 Argumentos:\n\n▪️ Texto del análisis",privado'),second];
  const {rows} = await registry();
  assert.equal(rows[0].argumento,'Texto del análisis');
  assert.equal(rows[0].datos,'');
  assert.match(betCard(rows[0],{link:true}),/Ver análisis/);
  assert.match(detailView(rows[0]),/Texto del análisis/);
  assert.equal(rows[1].datos,'Datos públicos');
});

test('Tracking distingue la probabilidad de Sigma de la del mercado', async () => {
  const {default: registry} = await import('../../api/registro.js');
  const csv = header + ',Prob. mercado,Prob. Sigma\n' + settled + ',"63,69%","73,00%"';
  const [row] = registry.fromCSV(csv).rows;
  assert.equal(row.probabilidadEstimada, '73,00%');
  assert.match(detailView(row), /73,00%/);
  assert.doesNotMatch(detailView({...row, probabilidadEstimada:'#¡DIV\/0!'}), /Probabilidad estimada/);
});

test('el balance redondea las medias centésimas como Tracking', async () => {
  const {units} = await import('../../assets/js/publication.mjs');
  assert.equal(units(-5.375), '-5,38 u');
  assert.equal(units('0,465'), '+0,47 u');
});

test('El aviso de cada imagen también se conserva en ambos formatos de Telegram', async () => {
  const {messages, supporting} = await import('../../admin/aviso-dgoj/art.mjs');
  assert.equal(new Set(messages).size, 3);
  for (const warning of messages) {
    assert.ok(telegramCaption(example, origin, warning).endsWith(warning + '\n' + supporting));
    assert.ok(telegramHTML(example, origin, warning).includes('<a href="https://www.juegoseguro.es/">' + warning + '<br>' + supporting + '</a>'));
  }
});

test('Tracking actualiza la ficha sin pasar por el editor y conserva las notas privadas', async t => {
  const {hit, csv, publish} = await backend(t);
  const page = async () => (await hit('/apuesta/sb-001/')).text();
  assert.equal((await publish()).status,200);
  csv.rows = [pending.replace(',,,,,privado', ',,,,"📊 Argumentos:\n\n▪️ Texto de la hoja",privado')];
  const html = await page();
  assert.match(html, /Texto de la hoja/);
  assert.doesNotMatch(html, /Lectura original|privado/);
  csv.rows = [pending.replace(',,,,,privado', ',,,,Nuevo dato,privado')];
  assert.match(await page(), /Nuevo dato/);
});

test('El generador prepara la ficha sin pedir datos editoriales', async () => {
  const html = await readFile('admin/apuestas/index.html', 'utf8');
  assert.doesNotMatch(html, /data-analysis|data-publish|name="argumento"|name="riesgo"/);
  assert.match(html,/data-picker/);
  assert.match(html,/data-download-pick/);
  assert.match(html,/data-copy /);
});

test('Resumen diario conserva combinadas, anuladas y pendientes sin alterar el balance', async () => {
  const {dailyResults} = await import('../../assets/js/bet-art.mjs');
  const rows = [
    {...example, resultado:'Ganado', profit:'+0,465u'},
    {...example, resultado:'Perdida', profit:'-1,00u'},
    {...example, resultado:'Anulada', profit:''},
    {...example, resultado:'Pendiente', profit:'999'},
    {...example, fecha:'19/12/2026', resultado:'Ganado', profit:'5'},
  ];
  const day = dailyResults(rows,'2026-12-18');
  assert.equal(day.cards.length,4);
  assert.deepEqual(day.counts,{win:1,loss:1,pending:1,void:1});
  assert.equal(day.balance,-.535);
  assert.equal(day.settled,3);
  assert.equal(dailyResults([rows[3]],day.date).balance,null);
  assert.equal(dailyResults(rows,'2026-12-20').cards.length,0);
  assert.throws(()=> dailyResults([{...rows[0],profit:''}],day.date),/Falta el balance/);
});

test('El número SB usa todo el registro y la ficha conserva las selecciones', () => {
  const earlier = {...example, fecha:'17/12/2026'};
  const rows = [example, earlier, {...example, apuesta:'Empate'}];
  const ids = registryIds(rows);
  assert.equal(ids.get(earlier), 'SB001');
  assert.equal(ids.get(example), 'SB002');
  assert.equal(ids.get(rows[2]), 'SB003');
  const card = betCard(example, {link:true, registryCard:true});
  assert.doesNotMatch(card, /SB002|sb-bet-id/);
  assert.match(card, /sb-bet-date/);
  assert.match(card, /sb-pick-preview/);
  const detail = detailView({...example, registryId:ids.get(example)});
  assert.match(detail, /Referencia · SB002/);
  assert.match(detail, /class="sb-picks"/);
});

test('Ficha de apuesta con análisis, combinada y selecciones resueltas', () => {
  const page = detailView({...example, partido:'Fulham vs Arsenal + Chelsea vs Aston Villa',
    apuesta:'Arsenal gana + Ambos anotan', resultadoSelecciones:'✅ ❌',
    resultado:'Perdida', profit:'-1', argumento:'Primer dato.\n💎 Lectura Sigma:\nConclusión.'});
  assert.equal(page.match(/class="sb-fixture"/g).length,2);
  assert.match(page,/aria-label="Acertada"/);
  assert.match(page,/aria-label="Fallada"/);
  assert.match(page,/<h3 class="sb-reading">Lectura Sigma<\/h3><p>Conclusión\.<\/p>/);
  assert.equal(page.split('-1,00 u').length,2);
  assert.doesNotMatch(detailView({partido:'Local vs Visitante',apuesta:'Empate',resultado:'Pendiente'}),/class="sb-analysis"/);
});
