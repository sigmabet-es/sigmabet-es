// Genera una vista previa del registro público y admite una copia CSV de respaldo.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import registry from '../api/registro.js';
import {pathFor, newest} from '../assets/js/publication.mjs';

const [, , csv, asOf] = process.argv;
const dataset = csv
  ? {...registry.fromCSV(await readFile(csv, 'utf8')), updatedAt:new Date(asOf).toISOString(), source:'stale'}
  : await (await registry.getResponse()).json();
if (!dataset.rows?.length) throw new Error('No hay apuestas disponibles. Indica el CSV de Tracking y su fecha ISO.');
const latest = [...dataset.rows].reverse().sort(newest)[0];
const adapter = await readFile('api/registro.js', 'utf8');
console.log(dataset.summary, 'Análisis:', dataset.rows.filter(row => row.argumento || row.resumen).length);
const read = file => readFile('dist/' + file, 'utf8');
const posterPath = '/assets/img/grada-aficion.jpg';
const poster = 'data:image/jpeg;base64,' + (await readFile('dist' + posterPath)).toString('base64');
const pages = {};
const styles = {};
const scripts = {};
const assets = ['assets/js/registry-stats.mjs', 'assets/js/publication.mjs', 'assets/js/bet-view.mjs', 'assets/js/front.mjs', 'assets/js/main.js',
  'assets/js/bet-art.mjs', 'assets/js/admin-apuestas.js', 'admin/aviso-dgoj/art.mjs'];
for (const name of assets) {
  scripts[name] = (await read(name))
    .replaceAll(posterPath, poster)
    .replaceAll(/https:\/\/docs\.google\.com\/spreadsheets\/[^"'\s]+/g, 'https://demo.invalid/registro')
    .replaceAll(/\blocation\./g, 'window.demoURL.')
    .replaceAll(/\b(?:window\.)?localStorage\b/g, 'window.demoStorage')
    .replaceAll(/(['"])\.\/(publication|bet-view|bet-art|registry-stats)\.mjs\1/g, '"sigma-$2"')
    .replaceAll("'/admin/aviso-dgoj/art.mjs'", "'sigma-notice'");
}
// La rotación real solo se registra en el servidor al descargar en administración.
scripts['admin/aviso-dgoj/art.mjs'] = scripts['admin/aviso-dgoj/art.mjs']
  .replace(/export async function publicationId\([\s\S]*?\n\}/, "export async function publicationId() { return JSON.stringify(arguments[1]); }");
for (let i = 0; i < 4; i++) {
  const path = '/assets/img/dgoj/line-' + i + '.png';
  const image = (await readFile('dist' + path)).toString('base64');
  scripts['admin/aviso-dgoj/art.mjs'] = scripts['admin/aviso-dgoj/art.mjs'].replace(path, 'data:image/png;base64,' + image);
}
for (const file of ['sigma','admin-apuestas','styles','chart-bet-card','dgoj-notice']) {
  styles[file] = (await read('assets/css/'+file+'.css')).replaceAll(posterPath,poster);
}
for (const [url, file] of Object.entries({
  '/':'index.html','/registro.html':'registro.html','/metodologia/':'metodologia/index.html','/normas.html':'normas.html',
  '/juego-seguro/':'juego-seguro/index.html','/aviso-legal/':'aviso-legal/index.html','/privacidad/':'privacidad/index.html',
  '/cookies/':'cookies/index.html', '/admin/apuestas/':'admin/apuestas/index.html',
})) pages[url] = await read(file);
pages['/apuesta/'] = await read('apuesta/index.html');

function preview({pages, styles, scripts, dataset}, registry) {
  const frame = document.querySelector('iframe');
  window.demoStorage = new Map();
  window.demoStorage.getItem = key => window.demoStorage.get(key);
  window.demoStorage.setItem = (key, value) => window.demoStorage.set(key, value);
  window.demoStorage.removeItem = key => window.demoStorage.delete(key);
  const imports = {};
  for (const [module, name] of Object.entries({'sigma-registry-stats':'assets/js/registry-stats.mjs','sigma-publication':'assets/js/publication.mjs','sigma-bet-view':'assets/js/bet-view.mjs','sigma-bet-art':'assets/js/bet-art.mjs','sigma-notice':'admin/aviso-dgoj/art.mjs'})) {
    imports[module] = URL.createObjectURL(new Blob([scripts[name]], {type:'text/javascript'}));
  }
  const source = document.querySelector('#source');
  function label() {
    const date = new Date(dataset.updatedAt).toLocaleDateString('es-ES');
    source.textContent = (dataset.source === 'stale' ? 'Copia del ' : 'Registro del ') + date + ' · ' + dataset.rows.length + ' apuestas';
  }
  label();
  const sync = document.getElementById('sync');
  async function refresh() {
    sync.disabled = true;
    sync.textContent = 'Actualizando…';
    try {
      await update();
    } catch {
      label();
      source.textContent += ' · Sin conexión con Tracking';
    } finally {
      sync.disabled = false;
      sync.textContent = 'Actualizar';
    }
  }
  sync.onclick = refresh;
  async function update() {
    const response = await registry.getResponse();
    if (!response.ok) throw new Error();
    const updated = await response.json();
    if (!updated.rows?.length || updated.source !== 'fresh') throw new Error();
    if (updated.rows.length < dataset.rows.length) {
      label();
      source.textContent += ' · Tracking publica solo ' + updated.rows.length;
      return;
    }
    const {pathFor, newest, dateKey} = await import(imports['sigma-publication']);
    const lastDate = rows => rows.reduce((last, row) => dateKey(row.fecha) > last ? dateKey(row.fecha) : last, '');
    if (lastDate(updated.rows) < lastDate(dataset.rows)) {
      label();
      source.textContent += ' · Tracking está desactualizado';
      return;
    }
    dataset = updated;
    document.querySelector('#detail').dataset.url = pathFor([...dataset.rows].reverse().sort(newest)[0]);
    label();
    if (frame.dataset.page !== '/admin/apuestas/') showPage(frame.dataset.page);
  }
  const assigned = new Map();
  window.demoFetch = async (path, init) => {
    const url = new URL(path,'https://demo.invalid');
    if (url.pathname === '/api/registro') return Response.json(dataset);
    if (url.pathname === '/admin/dgoj-assignment') {
      const {id, commit} = JSON.parse(init.body);
      const index = assigned.get(id) ?? assigned.size % 3;
      if (commit) assigned.set(id, index);
      return Response.json({index});
    }
    if (url.pathname.startsWith('/apuesta/')) {
      const {findBet} = await import(imports['sigma-publication']);
      const model = findBet(dataset.rows, url.pathname.split('/')[2]);
      if (model) return new Response(`<script id="bet-data" type="application/json">${JSON.stringify({model}).replaceAll('<','\\u003c')}</script>`);
    }
    if (pages[url.pathname]) return new Response(pages[url.pathname]);
    return new Response(null,{status:404});
  };
  window.showPage = path => {
    const url = new URL(path,'https://demo.invalid');
    const page = pages[url.pathname] || (url.pathname.startsWith('/apuesta/') ? pages['/apuesta/'] : pages['/']);
    frame.dataset.page = url.pathname;
    const admin = url.pathname === '/admin/apuestas/';
    const registry = url.pathname === '/registro.html';
    const list = admin ? ['sigma','admin-apuestas'] : registry ? ['styles','chart-bet-card','sigma'] : ['/'].includes(url.pathname) || url.pathname.startsWith('/apuesta/') ? ['sigma'] : ['styles','sigma'];
    const css = [...list,'dgoj-notice'].map(name => styles[name]).join('\n');
    const body = page.slice(page.indexOf('<body'),page.indexOf('</body>'));
    const script = admin ? scripts['assets/js/admin-apuestas.js'] : scripts['assets/js/front.mjs'];
    const base = `<script type="importmap">${JSON.stringify({imports})}</script>`;
    const init = `<script>
      window.fetch = parent.demoFetch;
      window.demoStorage = parent.demoStorage;
      window.demoURL = new URL(${JSON.stringify(url.href)});
      document.addEventListener('click', event => {
        const a = event.target.closest('a');
        if(!a || a.download) return;
        const href = a.getAttribute('href');
        if(!href || href.startsWith('#')) return;
        event.preventDefault();
        if (href.startsWith('/') || href.startsWith('https://demo.invalid/')) parent.showPage(href);
        else if (href.startsWith('https://t.me/')) parent.showPage('/admin/apuestas/');
        else if (href.startsWith('https://')) open(href,'_blank','noopener,noreferrer');
      });
      document.addEventListener('submit', event => {
        if (!event.target.matches('[data-export-form]')) { event.preventDefault(); event.stopImmediatePropagation() }
      },true);
    </script>`;
    const main = registry ? `<script>${scripts['assets/js/main.js']}</script>` : '';
    const mod = `<script type="module">${script}</script>`;
    const guard = '<style>[data-publish],[data-copy],[data-copy-url],[data-copy-link],.upload,.editor header form,.editor header nav{display:none!important}</style>';
    frame.srcdoc = '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>' + css + '</style>' + guard + base + init + body + main + mod + '</body></html>';
    document.querySelectorAll('button[data-url]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.url === url.pathname)));
  };
  for (const button of document.querySelectorAll('[data-url]')) button.onclick = () => showPage(button.dataset.url);
  document.getElementById('mobile').onclick = event => {
    frame.classList.toggle('phone');
    event.target.textContent = frame.classList.contains('phone') ? 'Escritorio' : 'Móvil';
  };
  showPage('/');
  refresh().catch(() => label());
}
const contents = JSON.stringify({pages, styles, scripts, dataset}).replaceAll('<', '\\u003c');
const demoScript = preview.toString().replaceAll('</script>', '<\\/script>');
const output = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SigmaBet · Vista previa local</title>
<style>
*{box-sizing:border-box}body{margin:0;display:flex;flex-direction:column;height:100dvh;background:#232825;color:white;font:13px system-ui}
nav{display:flex;justify-content:center;align-items:center;gap:7px;flex-wrap:wrap;padding:9px}
strong{font-size:12px;color:#edce95;margin:0 12px}
button{color:white;background:#141615;padding:7px 12px;font:inherit;border:0;border-radius:7px;cursor:pointer}
button[aria-pressed=true]{color:#00ff7f}iframe{display:block;width:100%;margin:auto;border:0;flex:1;background:#0a0a0a}
iframe.phone{max-width:390px} @media(max-width:640px){strong{width:100%;text-align:center}button{padding-inline:7px}#mobile{display:none}}
</style></head>
<body><nav><strong id="source">Actualizando registro…</strong><button id="sync">Actualizar</button>
<button data-url="/">Inicio</button><button id="detail" data-url="${pathFor(latest)}">Ficha</button><button data-url="/registro.html">Registro</button>
<button data-url="/admin/apuestas/">Generador</button><button id="mobile">Móvil</button></nav>
<iframe title="SigmaBet"></iframe><script>(${demoScript})(${contents}, (() => {
  const module = {exports:{}};
  ${adapter}
  return module.exports;
})())</script></body></html>`;
await mkdir('tmp', {recursive:true});
await writeFile('tmp/SigmaBet-demo.html', output);
console.log('tmp/SigmaBet-demo.html');
