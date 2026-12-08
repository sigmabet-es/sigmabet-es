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
      .replace('<button class="secondary" data-logout hidden>Cerrar sesión</button>',
        '<a class="secondary" href="/cdn-cgi/access/logout">Cerrar sesión</a>'));

    const privacy = join(staging, 'privacidad.html');
    const privacyHtml = await readFile(privacy, 'utf8');
    await writeFile(privacy, privacyHtml
      .replaceAll('Netlify Identity', 'Cloudflare Access')
      .replaceAll('Netlify', 'Cloudflare')
      .replace('https://www.netlify.com/privacy/', 'https://www.cloudflare.com/privacypolicy/')
      .replace(/<li><strong>Sesión de administración:<\/strong>.*?<\/li>/,
        '<li><strong>Sesión de administración:</strong> Cloudflare Access utiliza una cookie técnica para mantener la sesión durante el plazo configurado para la aplicación privada. Puedes finalizar la sesión desde el área de administración.</li>'));
  }

  await rm('dist', { recursive: true, force: true });
  await rename(staging, 'dist');
} finally {
  await rm(staging, { recursive: true, force: true });
}
