import registry from '../api/registro.js';
import { editorialLimits, editorialText, escape, findBet, registryIds, pathFor, publicationId, signature, snapshot, text, validId } from '../assets/js/publication.mjs';
import { detailView, messageView } from '../assets/js/bet-view.mjs';

const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
const json = (body, status = 200) => Response.json(body, {status, headers: privateHeaders});
const error = (message, status) => json({error: message}, status);
const store = env => env.PUBLICATIONS.get(env.PUBLICATIONS.idFromName('sigmabet:publications'));

// Solo recibe escrituras de la ruta privada. Los borradores no se envían al objeto.
export class Publications {
  constructor(state) {
    this.storage = state.storage;
  }

  async fetch(request) {
    const id = new URL(request.url).pathname.slice(1);
    if (!id && request.method === 'GET') {
      const entries = await this.storage.list({prefix: 'index:'});
      return json(Object.fromEntries([...entries].map(([key, value]) => [key.slice(6), value])));
    }
    if (!validId(id)) return error('Referencia no válida.', 400);
    const key = 'bet:' + id;
    if (request.method === 'GET') return json(await this.storage.get(key) || null);
    if (request.method !== 'POST') return error('Método no permitido.', 405);

    const {bet, editorial, revision, reason} = await request.json();
    return this.storage.transaction(async tx => {
      const previous = await tx.get(key);
      if ((previous?.revision || 0) !== revision || (previous && signature(previous.bet) !== signature(bet))) {
        return error('La ficha ha cambiado. Vuelve a cargarla antes de editar.', 409);
      }
      if (previous && !reason) return error('Explica el motivo de la corrección.', 400);
      const now = new Date().toISOString();
      const entry = {
        revision: revision + 1, publishedAt: previous?.publishedAt || now, updatedAt: now,
        bet: previous?.bet || bet, editorial,
        changes: previous ? [...previous.changes, {at: now, reason}] : [],
      };
      if (previous) await tx.put(`version:${id}:${revision}`, previous);
      await tx.put(key, entry);
      await tx.put('index:' + id, {publishedAt: entry.publishedAt, revision: entry.revision, signature: signature(bet), hora: editorial.hora, zona: editorial.zona});
      return json({revision: entry.revision, publishedAt: entry.publishedAt});
    });
  }
}

export async function publicRegistry(env) {
  const response = await registry.getResponse(env.SIGMABET_REGISTRY_CSV_URL);
  if (!env.PUBLICATIONS || !response.ok) return response;
  const data = await response.json();
  try {
    const index = await (await store(env).fetch('https://publications.internal/')).json();
    for (const row of data.rows) {
      const id = publicationId(row);
      if (!Object.hasOwn(index, id)) continue;
      const item = index[id];
      if (item.signature !== signature(row)) row.idConflict = true;
      else {
        row.editorial = {revision: item.revision, publishedAt: item.publishedAt};
        row.hora ||= item.hora;
        row.zona ||= item.zona;
      }
    }
  } catch {
    // Una incidencia editorial no debe dejar sin resultados al registro.
    data.editorialUnavailable = true;
  }
  return Response.json(data, { headers: {'cache-control': 'no-store'} });
}

export async function publish(request, env) {
  if (request.method !== 'POST' || request.headers.get('Origin') !== new URL(request.url).origin) return error('Petición no permitida.', 403);
  if (!env.PUBLICATIONS) return error('El almacenamiento de fichas no está configurado.', 503);
  const raw = await request.text();
  if (raw.length > 20000) return error('La ficha es demasiado larga.', 413);
  let body;
  try { body = JSON.parse(raw); } catch { return error('Faltan datos de la ficha.', 400); }
  if (!validId(body?.id) || !Number.isSafeInteger(body.revision) || body.revision < 0 || !body.editorial) return error('Revisa la referencia.', 400);
  const editorial = editorialText(body.editorial);
  const reason = text(body.reason);
  if (!editorial.argumento || !editorial.riesgo) return error('Añade el argumento y el riesgo.', 400);
  if (editorial.datos && !editorial.fuente) return error('Indica la fuente de las estadísticas.', 400);
  if (reason.length > 500 || Object.entries(editorialLimits).some(([key, length]) => editorial[key].length > length)) return error('Acorta los textos de la ficha.', 400);
  const data = await (await registry.getResponse(env.SIGMABET_REGISTRY_CSV_URL)).json();
  if (data.source !== 'fresh') return error('No se puede confirmar el registro. Inténtalo más tarde.', 503);
  let row;
  try { row = findBet(data.rows, body.id); } catch { return error('ID duplicado en el registro.', 409); }
  if (!row || signature(row) !== body.signature) return error('Esta apuesta no coincide con el registro actualizado.', 409);
  return store(env).fetch('https://publications.internal/' + body.id, {
    method: 'POST', body: JSON.stringify({bet: snapshot(row), editorial, revision: body.revision, reason}),
  });
}

async function resolveBet(id, env) {
  const [data, saved] = await Promise.all([
    registry.getResponse(env.SIGMABET_REGISTRY_CSV_URL).then(res => res.json()),
    env.PUBLICATIONS ? store(env).fetch('https://publications.internal/' + id).then(res => res.json()) : null,
  ]);
  let row;
  try { row = findBet(data.rows || [], id); } catch { return {status: 409}; }
  if (saved && row && signature(saved.bet) !== signature(row)) return {status: 409};
  if (!row && !saved) return {status: data.source === 'fresh' ? 404 : 503};
  const notice = !row ? 'Copia de la publicación original. No se ha podido comprobar el resultado actual.'
    : data.source === 'stale' ? 'Última actualización disponible · ' + data.updatedAt : '';
  const bet = row || saved.bet;
  const model = {...snapshot(bet), ...editorialText(row || {})};
  if (row) model.registryId = registryIds(data.rows).get(row);
  if (saved) {
    // Tracking tiene prioridad sobre los textos de fichas anteriores.
    const fromSheet = Object.fromEntries(Object.entries(editorialText(row || {})).filter(([, value]) => value));
    Object.assign(model, saved.editorial, fromSheet, {
      editorial: {revision: saved.revision, publishedAt: saved.publishedAt}, changes: saved.changes,
    });
  }
  return {status: 200, model, notice};
}

export async function publicPage(request, env, id) {
  const url = new URL(request.url);
  const [shell, resolved] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/apuesta/', url))),
    resolveBet(id, env).catch(() => ({status: 503})),
  ]);
  if (!shell.ok) return shell;
  const {status, model, notice} = resolved;
  const title = model ? text(model.partido) + ' · ' + text(model.fecha) + ' | SigmaBet' : 'Ficha no disponible | SigmaBet';
  const description = model ? text(model.apuesta).slice(0, 155) + ' · Solo para mayores de 18 años.' : 'Consulta el registro de SigmaBet.';
  const meta = model ? `<link rel="canonical" href="https://sigmabet.es${pathFor(model)}"><meta property="og:url" content="https://sigmabet.es${pathFor(model)}">` : '';
  const markup = model ? detailView(model, notice) : messageView(status === 404 ? 'Apuesta no encontrada' : 'Ficha no disponible',
    status === 404 ? 'Comprueba el enlace o busca el partido en el registro.' : 'No hemos podido verificar esta publicación. Vuelve a intentarlo más tarde.');
  // Mismos datos públicos para la vista de Telegram, el lector sin JS y la comprobación desde el editor.
  const data = JSON.stringify({model, notice, status}).replaceAll('<', '\\u003c');
  const html = (await shell.text())
    .replace('<title>Ficha de apuesta | SigmaBet</title>', () => `<title>${escape(title)}</title>`)
    .replace('<!--bet-meta-->', () => `${meta}<meta property="og:title" content="${escape(title)}"><meta name="description" content="${escape(description)}"><meta property="og:description" content="${escape(description)}">`)
    .replace('<!--bet-body-->', () => markup + `<script id="bet-data" type="application/json">${data}</script>`);
  return new Response(request.method === 'HEAD' ? null : html, {
    status, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'},
  });
}
