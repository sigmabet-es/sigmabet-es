import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gaming, noticeHead } from '../assets/js/responsible-gaming.mjs';

const links = `<a href="${gaming.helpPath}">Juego seguro y ayuda</a> <a href="${gaming.safeUrl}">Juego Seguro (DGOJ)</a>`;
const context = `<p class="responsible-gaming-context"><strong>+18</strong> Apostar puede provocar pérdidas económicas. ${links}</p>`;
const footer = `<div class="responsible-gaming-footer"><strong>Solo para mayores de 18 años</strong><span>Las apuestas implican riesgo de pérdidas económicas y de ludopatía.</span>${links}<a href="/cookies/">Cookies</a></div>`;
const aliases = {
  'juego-seguro': 'juego-responsable.html',
  'aviso-legal': 'legal.html',
  privacidad: 'privacidad.html',
  cookies: 'cookies.html',
  metodologia: 'metodologia.html',
};

export async function integrateGamingNotices(root) {
  for (const [route, source] of Object.entries(aliases)) {
    const directory = join(root, route);
    await mkdir(directory, { recursive: true });
    const sourcePath = join(root, source);
    const markup = (await readFile(sourcePath, 'utf8'))
      .replace('</title>', `</title>\n    <link rel="canonical" href="https://sigmabet.es/${route}/">`);
    await writeFile(sourcePath, markup);
    await writeFile(join(directory, 'index.html'), markup.replace('<head>', '<head>\n    <base href="/">'));
  }
  await updateHtml(root);
}

async function updateHtml(directory, route = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    const path = route + '/' + entry.name;
    if (entry.isDirectory()) {
      if (path !== '/assets') await updateHtml(file, path);
    } else if (entry.name.endsWith('.html')) {
      const original = await readFile(file, 'utf8');
      let html = original
        .replace(/^.*<(?:link|script)[^>]+dgoj-notice\.(?:css|js)[^\n]*\n/gm, '')
        .replace(/^\s*<aside class="dgoj-notice"[^>]*>[\s\S]*?<\/aside>\n/gm, '\n')
        .replace('</head>', noticeHead + '\n  </head>')
        .replaceAll(/href="(?:\.\.\/|\/)?juego-responsable\.html"/g, `href="${gaming.helpPath}"`)
        .replace(/<\/footer>/g, footer + '\n    </footer>');

      html = html.replaceAll(/href="(?:\.\.\/|\/)?(legal|privacidad|metodologia)\.html"/g, (_, page) =>
        `href="/${page === 'legal' ? 'aviso-legal' : page}/"`);
      if (gaming.permanentTopNotice && !path.startsWith('/admin/')) {
        html = html.replace(/<main[^>]*>/, '$&\n<aside class="dgoj-permanent" aria-label="Advertencia de juego seguro">' + context + '</aside>');
      }
      if (path === '/registro.html') {
        html = html.replace(/<section class="registry-overview"[^>]*>/, '$&\n' + context);
      } else {
        html = html.replace(/<section id="pronostico"[^>]*>/, '$&\n' + context);
      }
      await writeFile(file, html);
    }
  }
}
