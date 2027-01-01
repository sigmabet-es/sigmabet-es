import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const pages = ['index', 'registro', 'apuesta/index', 'metodologia/index', 'normas',
  'juego-seguro/index', 'aviso-legal/index', 'privacidad/index', 'cookies/index'];
for (const page of pages) {
  const html = await readFile(new URL('../dist/' + page + '.html', import.meta.url), 'utf8');
  assert.match(html, /<html[^>]+lang="es(?:-ES)?"/i, page);
  assert.match(html, /<title>[^<]+<\/title>/, page);
  assert.match(html, /href="\/assets\/css\/dgoj-notice\.css/, page);
  assert.match(html, /src="\/assets\/js\/dgoj-notice\.js/, page);
  const target = html.match(/<a class="sb-skip" href="#([^"]+)"/)?.[1];
  assert.ok(target, page + ' sin enlace para saltar la navegación');
  const main = html.match(/<main\b[^>]*>/g) || [];
  assert.equal(main.length, 1, page);
  assert.ok(main[0].includes('id="' + target + '"'), page);
  assert.ok(main[0].includes('tabindex="-1"'), page);
  assert.match(html, /<nav id="navigation" aria-label="Menú principal">/, page);
  assert.match(html, /<button[^>]+aria-expanded="false"[^>]+aria-controls="navigation"/, page);
}
console.log(pages.length + ' páginas con idioma, título, acceso al contenido y navegación identificada.');
