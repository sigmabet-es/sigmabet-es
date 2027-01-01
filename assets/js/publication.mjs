// Modelo común de una apuesta para el Worker, el registro, la ficha y el estudio.
export const text = value => String(value ?? '').trim();
export const normalize = value => text(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const escape = value => text(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function dateKey(value) {
  const match = text(value).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  return text(value).slice(0, 10);
}

const dayFormatter = new Intl.DateTimeFormat('es-ES', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
export function dateLabel(value) {
  const key = dateKey(value);
  const date = new Date(key + 'T12:00:00Z');
  if (Number.isNaN(date.getTime())) return text(value);
  return dayFormatter.format(date).replace('.', '');
}

export function timestamp(value) {
  if (!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) return text(value);
  return new Date(value).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Atlantic/Canary' }) + ' (Canarias)';
}

export const labels = {pending: 'Pendiente', win: 'Ganado', loss: 'Perdido', void: 'Anulada'};
export function status(value) {
  const raw = normalize(value);
  if (/^(ganad[oa]|verde|win|acierto|acertad[oa])$|^[✅🟢✓✔]/u.test(raw)) return 'win';
  if (/^(perdid[oa]|rojo|loss|fallo|fallad[oa])$|^[❌🔴✕✖]/u.test(raw)) return 'loss';
  if (/^(nul[oa]|anulad[oa]|cancelad[oa]|push|void)$|^[↩➖⚪🟡]/u.test(raw)) return 'void';
  return 'pending';
}

const split = value => text(value).split(/\s+\+\s+|\r?\n+/).map(text).filter(Boolean);
const symbol = /[✅🟢✓✔❌🔴✕✖➖⚪🟡↩]\uFE0F?/gu;
const inlineState = /^(ganad[oa]|perdid[oa]|anulad[oa]|nul[oa]|pendiente|win|loss|void|cancelad[oa])\s*[-:|·–—]\s*|\s*(?:\(|[-:|·–—]\s*)(ganad[oa]|perdid[oa]|anulad[oa]|nul[oa]|pendiente|win|loss|void|cancelad[oa])\)?$/i;

export function selections(row) {
  const raw = text(row.resultadoSelecciones);
  const markers = raw.replace(symbol, '').replace(/[+,;|\s]/g, '') ? split(raw) : raw.match(symbol) || [];
  const parts = split(row.apuesta);
  return parts.map((part, i) => {
    const clean = part.replace(symbol, '').trim();
    const label = clean.match(inlineState);
    const code = markers[i] || part.match(symbol)?.[0] || label?.[1] || label?.[2];
    let state = status(code);
    if (status(row.resultado) === 'void') state = 'void';
    return { text: clean.replace(inlineState, '').trim() || clean, state };
  });
}

export const decimal = value => text(value).replace(/(\d)\.(?=\d)/g, '$1,');
export const number = value => Number(text(value).replace(/\s|u$/gi, '').replace('−', '-').replace(',', '.'));
const numericKey = value => Number.isFinite(number(value)) ? String(number(value)) : normalize(value);
export const units = value => {
  const raw = number(value);
  const n = Math.sign(raw) * Math.round(Math.abs(raw) * 100) / 100;
  return !text(value) || !Number.isFinite(n) ? '—' : (n > 0 ? '+' : '') + decimal(n.toFixed(2)) + ' u';
};
export const price = value => text(value) && Number.isFinite(number(value)) ? decimal(number(value).toFixed(2)) : decimal(value);
export const stake = value => decimal(value).replace(/\s*u$/i, '') + ' u';

// Huella de contenido para filas antiguas. No depende del orden, del saldo,
// de la cuota liquidada, de los argumentos ni de las marcas de resultado.
function fingerprint(value) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < value.length; i++) {
    a = Math.imul(a ^ value.charCodeAt(i), 16777619);
    b = Math.imul(b ^ value.charCodeAt(i), 0x5bd1e995);
  }
  return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0');
}

export function signature(row) {
  const canonical = v => normalize(v).replace(/\s+/g, ' ');
  return fingerprint(JSON.stringify([dateKey(row.fecha), canonical(row.partido),
    selections(row).map(part => canonical(part.text)), numericKey(row.cuotaOriginal ?? row.cuota), numericKey(row.stake)]));
}

export const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(id);
export function publicationId(row) {
  const id = text(row.idPublicacion).toLowerCase();
  if (!id) return 'ref-' + signature(row);
  return validId(id) && !/^(?:ref|id)-/.test(id) ? id : 'id-' + fingerprint(id);
}
// Numerar el registro completo antes de filtrar. En un mismo día se respeta el orden de la hoja.
export function registryIds(rows) {
  const ordered = [...rows].sort((a,b) => dateKey(a.fecha).localeCompare(dateKey(b.fecha)));
  return new Map(ordered.map((row,index) => [row, 'SB' + String(index + 1).padStart(3, '0')]));
}
export const pathFor = row => '/apuesta/' + publicationId(row) + '/';
export const hasAnalysis = row => !!(row.editorial || text(row.argumento) || text(row.resumen) || text(row.datos));
export const newest = (a, b) => dateKey(b.fecha).localeCompare(dateKey(a.fecha)) ||
  (Date.parse(b.editorial?.publishedAt || b.publicadoEn) || 0) - (Date.parse(a.editorial?.publishedAt || a.publicadoEn) || 0);

export function findBet(rows, id) {
  const matches = rows.filter(row => publicationId(row) === id);
  if (matches.length > 1 || matches[0]?.idConflict) throw new Error('ID de publicación duplicado.');
  return matches[0];
}

export const editorialLimits = { argumento: 6000, datos: 3000, riesgo: 1800, fuente: 800, corte: 120, hora: 60, zona: 60 };
export function editorialText(row) {
  return Object.fromEntries(Object.keys(editorialLimits).map(key =>
    [key, text(key === 'argumento' ? row.argumento || row.resumen : row[key])]));
}

// La única información que puede salir en el enlace público o guardarse en la ficha.
export function snapshot(row) {
  const keys = ['idPublicacion', 'fecha', 'competition', 'partido', 'apuesta', 'cuota', 'cuotaOriginal',
    'cuotaAjustada', 'stake', 'resultado', 'resultadoSelecciones', 'profit', 'valorSigma', 'publicadoEn', 'mercado', 'probabilidadEstimada'];
  return Object.fromEntries(keys.filter(key => row[key] != null).map(key => [key, row[key]]));
}

export function cardModel(row) {
  const state = status(row.resultado);
  const metrics = [
    { label: 'Cuota', value: price(row.cuota), old: row.cuotaAjustada ? price(row.cuotaOriginal) : '' },
    { label: 'Stake', value: stake(row.stake) },
  ];
  if (text(row.valorSigma)) metrics.push({ label: 'Valor Sigma', value: decimal(row.valorSigma) });
  if (state !== 'pending') metrics.push({ label: 'Balance', value: units(row.profit), state });
  return {
    state, label: labels[state], league: text(row.competition) || 'Fútbol',
    date: [dateLabel(row.fecha), [row.hora, row.hora && row.zona].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
    match: text(row.partido), parts: selections(row), metrics,
  };
}

// Un único mensaje con formato enriquecido y una alternativa de texto plano.
function telegramMessage(row, origin, rich, warning = 'La ludopatía es un riesgo del juego') {
  const card = cardModel(row);
  const inline = str => text(str).replace(/\s+/g, ' ');
  const format = str => rich ? escape(inline(str)) : inline(str);
  const bold = str => rich ? '<b>' + format(str) + '</b>' : format(str);
  const title = Array.from(inline(card.match));
  const when = [row.competition, card.date].filter(Boolean).map(format).join(' · ');
  const lines = [bold(title.length > 150 ? title.slice(0,149).join('') + '…' : card.match)];
  if (when) lines.push(when);
  lines.push('');
  for (const part of card.parts) {
    const pick = format(part.text);
    const annulled = part.state === 'void';
    const mark = {win:'✓', loss:'✕', void:'–', pending:'•'}[part.state];
    lines.push(mark + ' ' + (annulled && rich ? '<s>' + pick + '</s>' : pick) + (annulled ? ' (anulada)' : ''));
  }
  const [odds, stakeMetric] = card.metrics;
  const previous = odds.old ? format(odds.old) + ' → ' : '';
  lines.push('', 'Cuota ' + previous + bold(odds.value) + ' · Stake ' + bold(stakeMetric.value));
  if (card.state !== 'pending') lines.push(bold(card.label + ' · ' + units(row.profit)));
  if (origin) {
    const url = new URL(pathFor(row), origin).href;
    const action = hasAnalysis(row) ? (text(row.datos) ? 'Ver análisis y estadísticas' : 'Ver análisis') : 'Ver ficha';
    lines.push('');
    if (rich) lines.push('<a href="' + escape(url) + '">' + action + '</a>');
    else lines.push(action, url);
  }
  const safety = format(warning) + (rich ? '<br>' : '\n') + 'Solo para mayores de 18 años | www.juegoseguro.es';
  lines.push('', rich && origin ? '<a href="https://www.juegoseguro.es/">' + safety + '</a>' : safety);
  return lines.join(rich ? '<br>' : '\n');
}

export const telegramCaption = (row, origin, warning) => telegramMessage(row, origin, false, warning);
export const telegramHTML = (row, origin, warning) => telegramMessage(row, origin, true, warning);
