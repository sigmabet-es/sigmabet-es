import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { integrateGamingNotices } from './integrate-gaming-notices.mjs';

const staging = await mkdtemp('dist-stage-');

try {
  const pages = [
    'index.html', 'registro.html', 'normas.html', 'legal.html', 'privacidad.html', 'cookies.html',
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

  await mkdir(join(staging, 'admin/docs'), { recursive: true });
  await cp('docs/prepartido.md', join(staging, 'admin/docs/prepartido.md'));
  await cp('docs/prepartido-editorial-sheet-template.csv', join(staging, 'admin/docs/prepartido-editorial-sheet-template.csv'));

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
      .replace('proveedor de alojamiento, Netlify,', 'proveedor de alojamiento, Cloudflare,')
      .replace(/<p>El área de administración utiliza Netlify Identity.*?<\/p>/,
        '<p>Al acceder al área privada mediante GitHub OAuth, SigmaBet consulta el nombre de usuario de GitHub para comprobar que la cuenta está autorizada y crea una sesión temporal. Al abrir el editor Decap CMS, este utiliza el token de GitHub para acceder al repositorio autorizado. La finalidad es proteger el acceso y gestionar las publicaciones, sobre la base del interés legítimo en mantener la seguridad del proyecto. La autorización se mantiene mientras la cuenta tenga asignadas tareas de administración.</p>')
      .replace('Netlify para alojamiento y autenticación', 'Cloudflare para alojamiento y seguridad y GitHub para autenticación y edición en el repositorio')
      .replace('https://www.netlify.com/privacy/', 'https://www.cloudflare.com/privacypolicy/')
      .replace('>Netlify</a> y', '>Cloudflare</a>, <a href="https://docs.github.com/es/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noreferrer">GitHub</a> y')
      .replace('La conexión con Google transmite la dirección IP y datos técnicos del navegador para entregar esos recursos.', 'La conexión con Google transmite la dirección IP y datos técnicos del navegador para entregar esos recursos. El editor Decap CMS carga su código desde jsDelivr al abrirlo, lo que comunica al proveedor la dirección IP y los datos técnicos de la conexión.')
      .replace(/<li><strong>Sesión de administración:<\/strong>.*?<\/li>/,
        '<li><strong>Inicio de sesión y administración:</strong> Las cookies técnicas <code>sigma_oauth</code> (hasta 10 minutos) y <code>sigma_github</code> (hasta una hora) permiten verificar el retorno desde GitHub y mantener la sesión de SigmaBet, respectivamente. Se limitan a las rutas de administración. Al cerrar sesión en SigmaBet se elimina <code>sigma_github</code>.</li>'));
  }

  await integrateGamingNotices(staging);
  await rm('dist', { recursive: true, force: true });
  await rename(staging, 'dist');
} finally {
  await rm(staging, { recursive: true, force: true });
}
