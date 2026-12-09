export const messages = [
  'la probabilidad de ser un jugador que pierde dinero es del 75 %',
  'la ludopatía es un riesgo del juego',
  'las pérdidas del total de jugadores superan en 4 veces sus ganancias',
];

const assignments = new WeakMap();
const supporting = 'solo para mayores de 18 años · www.juegoseguro.es';

export async function publicationId(kind, contents) {
  const data = contents instanceof ArrayBuffer ? contents : new TextEncoder().encode(JSON.stringify(contents));
  const contentHash = await crypto.subtle.digest('SHA-256', data);
  const bytes = new TextEncoder().encode(kind + ':' + hex(contentHash));
  return hex(await crypto.subtle.digest('SHA-256', bytes));
}

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function assignedIndex(id, commit, allowPublic = false) {
  const response = await fetch('/admin/dgoj-assignment', {
    method: 'POST', cache: 'no-store', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, commit }),
  });
  if (allowPublic && response.status === 403) return null;
  if (!response.ok) throw new Error('No se pudo consultar la rotación DGOJ. Comprueba tu sesión y vuelve a intentarlo.');
  const { index } = await response.json();
  if (!Number.isInteger(index) || !messages[index]) throw new Error('El aviso DGOJ no está disponible.');
  return index;
}

function drawBand(canvas, index) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const band = height / 5;
  const top = height - band;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, top, width, band);
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, top + 18, width - 36, band - 36);

  const risk = messages[index];
  const font = size => `bold ${size}px Helvetica, Arial, sans-serif`;
  let size = Math.floor((band - 56) / 1.8);
  ctx.font = font(size);
  while (Math.max(ctx.measureText(risk).width, ctx.measureText(supporting).width * .6) > width - 56) {
    ctx.font = font(--size);
  }
  const secondary = Math.round(size * .6);
  const y = top + (band - size - secondary - 6) / 2;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(risk, width / 2, y + size / 2);
  ctx.font = font(secondary);
  ctx.fillText(supporting, width / 2, y + size + 6 + secondary / 2);
}

export async function composeNotice(source, id, { canvas, publicShare = false, keepFormat = false, index } = {}) {
  const assignedIndexForImage = index ?? await assignedIndex(id, false, publicShare);
  const chosen = assignedIndexForImage ?? parseInt(id.slice(0, 8), 16) % 3;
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
  drawBand(result, chosen);
  if (assignedIndexForImage !== null) assignments.set(result, { id, index: chosen });
  return result;
}

export async function composePages(sources, id) {
  const index = await assignedIndex(id, false);
  return Promise.all(sources.map(source => composeNotice(source, id, { keepFormat: true, index })));
}

export async function finalizeNotice(canvas, otherPages = [], { publicShare = false } = {}) {
  const assigned = assignments.get(canvas);
  if (!assigned && publicShare) return;
  if (!assigned) throw new Error('La imagen no tiene un aviso asignado.');
  const next = await assignedIndex(assigned.id, true);
  for (const page of [canvas, ...otherPages]) {
    const current = assignments.get(page);
    if (current?.id === assigned.id && current.index !== next) {
      drawBand(page, next);
      current.index = next;
    }
  }
}
