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

  await rm('dist', { recursive: true, force: true });
  await rename(staging, 'dist');
} finally {
  await rm(staging, { recursive: true, force: true });
}
