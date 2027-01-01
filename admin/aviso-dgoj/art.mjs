export const messages = [
  'La probabilidad de ser un jugador que pierde dinero es del 75 %',
  'La ludopatía es un riesgo del juego',
  'Las pérdidas del total de jugadores superan en 4 veces sus ganancias',
];

const assignments = new WeakMap();
export const supporting = 'Solo para mayores de 18 años | www.juegoseguro.es';
export const noticeFor = canvas => messages[assignments.get(canvas)?.index];
const sources = ['/assets/img/dgoj/line-0.png','/assets/img/dgoj/line-1.png','/assets/img/dgoj/line-2.png','/assets/img/dgoj/line-3.png'];
const loaded = new Map();
// Líneas rasterizadas en Helvetica Bold a 140 px para evitar sustituciones en móviles.
async function line(i) {
  if (!loaded.has(i)) {
    const image = new Image();
    image.src = sources[i];
    loaded.set(i, image.decode().then(() => {
      if (image.naturalHeight !== 180 || image.naturalWidth !== [4268,2346,4688,3532][i]) throw new Error();
      return image;
    }).catch(() => {
      loaded.delete(i);
      throw new Error('No se pudo cargar el texto de la banda DGOJ. Vuelve a intentarlo.');
    }));
  }
  return loaded.get(i);
}

export async function publicationId(kind, contents) {
  const data = contents instanceof ArrayBuffer ? contents : new TextEncoder().encode(JSON.stringify(contents));
  const contentHash = await crypto.subtle.digest('SHA-256', data);
  const bytes = new TextEncoder().encode(kind + ':' + hex(contentHash));
  return hex(await crypto.subtle.digest('SHA-256', bytes));
}

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function assignedIndex(id, commit) {
  const response = await fetch('/admin/dgoj-assignment', {
    method: 'POST', cache: 'no-store', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, commit }),
  });
  if (!response.ok) throw new Error('No se pudo consultar la rotación DGOJ. Comprueba tu sesión y vuelve a intentarlo.');
  const { index } = await response.json();
  if (!Number.isInteger(index) || !messages[index]) throw new Error('El aviso DGOJ no está disponible.');
  return index;
}

async function drawBand(canvas, index) {
  if (!Number.isInteger(index) || !messages[index]) throw new Error('Aviso DGOJ desconocido.');
  const { width, height } = canvas;
  const band = height / 5, top = height - band;
  const [risk, age] = await Promise.all([line(index), line(3)]);
  const scale = Math.min((width - 56) / Math.max(risk.naturalWidth, age.naturalWidth * .6), (band - 56) / 308);
  if (!Number.isInteger(band) || scale * 140 < 19) throw new Error('Formato insuficiente para mostrar la banda DGOJ.');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, top, width, band);
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, top + 18, width - 36, band - 36);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const y = top + (band - 308 * scale) / 2;
  for (const [image, factor, offset] of [[risk, 1, 0], [age, .6, 200]]) {
    const w = image.naturalWidth * scale * factor;
    ctx.drawImage(image, (width - w) / 2, y + offset * scale, w, 180 * scale * factor);
  }
  canvas.setAttribute?.('aria-label', messages[index] + '. ' + supporting);
}

export async function composeNotice(source, id, { canvas, keepFormat = false, index } = {}) {
  const chosen = index ?? await assignedIndex(id, false);
  const sourceWidth = source.naturalWidth || source.width;
  const sourceHeight = source.naturalHeight || source.height;
  const scale = Math.min(1, (keepFormat ? 3200 : 4000) / sourceWidth, 3200 / sourceHeight);
  const artWidth = Math.max(1, Math.round(sourceWidth * scale));
  const artHeight = Math.max(1, Math.round(sourceHeight * scale));
  const upperHeight = Math.max(480, Math.ceil(artHeight / 4) * 4);
  const result = canvas ?? document.createElement('canvas');
  result.width = Math.max(720, keepFormat ? Math.round(artWidth * upperHeight * 1.25 / artHeight) : artWidth);
  result.height = upperHeight * 1.25;
  const ctx = result.getContext('2d');
  ctx.fillStyle = keepFormat ? '#090d0b' : '#fff';
  ctx.fillRect(0, 0, result.width, upperHeight);
  ctx.drawImage(source, Math.floor((result.width - artWidth) / 2), Math.floor((upperHeight - artHeight) / 2), artWidth, artHeight);
  await drawBand(result, chosen);
  assignments.set(result, { id, index: chosen });
  return result;
}

export async function composePages(sources, id) {
  const index = await assignedIndex(id, false);
  return Promise.all(sources.map(source => composeNotice(source, id, { keepFormat: true, index })));
}

export async function finalizeNotice(canvas, otherPages = []) {
  const assigned = assignments.get(canvas);
  if (!assigned) throw new Error('La imagen no tiene un aviso asignado.');
  const pages = [canvas, ...otherPages];
  if (pages.some(page => assignments.get(page)?.id !== assigned.id)) throw new Error('Avisos incompatibles.');
  const next = await assignedIndex(assigned.id, true);
  for (const page of pages) {
    const current = assignments.get(page);
    await drawBand(page, next);
    current.index = next;
  }
}
