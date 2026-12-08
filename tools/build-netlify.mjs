import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const staging = await mkdtemp('dist-stage-');

try {
  const pages = [
    'index.html', 'registro.html', 'normas.html', 'legal.html', 'privacidad.html',
    'juego-responsable.html', 'metodologia.html', 'senal-sigma.html',
    'robots.txt', 'sitemap.xml',
  ];
  const directories = ['assets', 'admin', 'partidos', 'equipos', 'competiciones', 'sitemaps'];
  for (const entry of [...pages, ...directories]) {
    await cp(entry, join(staging, entry), { recursive: true });
  }

  const calendar = JSON.parse(await readFile('data/prepartido/laliga.json', 'utf8'));
  const teams = calendar.teams.map(({ crest, ...team }) => team);
  await mkdir(join(staging, 'data/prepartido'), { recursive: true });
  await writeFile(join(staging, 'data/prepartido/laliga.json'), JSON.stringify({ ...calendar, teams }));

  await mkdir(join(staging, 'docs'), { recursive: true });
  await cp('docs/prepartido.md', join(staging, 'docs/prepartido.md'));
  await cp('docs/prepartido-editorial-sheet-template.csv', join(staging, 'docs/prepartido-editorial-sheet-template.csv'));

  await mkdir(join(staging, 'admin/data'), { recursive: true });
  await cp('data/prepartido/history.json', join(staging, 'admin/data/history.json'));

  if (process.argv.includes('--cloudflare')) {
    const home = join(staging, 'index.html');
    const homeHtml = await readFile(home, 'utf8');
    await writeFile(home, homeHtml.replace('    <script src="/assets/js/identity-redirect.js" defer></script>\n', ''));

    const admin = join(staging, 'admin/index.html');
    const adminHtml = await readFile(admin, 'utf8');
    await writeFile(admin, adminHtml
      .replace(/<script src="https:\/\/identity\.netlify\.com[^"]+" defer><\/script>/, '')
      .replace(/<script src="\/assets\/js\/private-access\.js[^"]*" defer><\/script>/, '')
      .replace(/<button class="primary" data-login>.*?<\/p>/, '')
      .replace('data-tools hidden', '')
      .replace('<section class="private-tools" >', '<section class="private-tools"><a href="/admin/decap/"><span>CONTENIDO</span><h2>Decap CMS</h2><p>Edita la documentación del proyecto.</p><b>Abrir editor ↗</b></a>')
      .replace('<button class="secondary" data-logout hidden>Cerrar sesión</button>',
        '<form method="post" action="/admin/auth/logout"><button class="secondary">Cerrar sesión</button></form>'));

    const privacy = join(staging, 'privacidad.html');
    const privacyHtml = await readFile(privacy, 'utf8');
    await writeFile(privacy, privacyHtml
      .replaceAll('Netlify Identity', 'GitHub OAuth')
      .replaceAll('Netlify', 'Cloudflare')
      .replace('https://www.netlify.com/privacy/', 'https://www.cloudflare.com/privacypolicy/')
      .replace(/<li><strong>Sesión de administración:<\/strong>.*?<\/li>/,
        '<li><strong>Sesión de administración:</strong> El área privada utiliza una cookie técnica para mantener la sesión de GitHub durante un máximo de una hora. Puedes finalizar la sesión desde el área de administración.</li>'));
  }

  await rm('dist', { recursive: true, force: true });
  await rename(staging, 'dist');
} finally {
  await rm(staging, { recursive: true, force: true });
}
