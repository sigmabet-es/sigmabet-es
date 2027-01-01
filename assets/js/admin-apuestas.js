import {dateKey, dateLabel, units, cardModel, hasAnalysis, labels, newest, pathFor, publicationId, signature, status, telegramCaption, telegramHTML} from './publication.mjs';
import {analysisBody, betCard} from './bet-view.mjs';
import {drawBet, dailyResults, drawDailyResults} from './bet-art.mjs';
import {noticeFor, supporting, composeNotice, finalizeNotice, publicationId as noticeId} from '/admin/aviso-dgoj/art.mjs';

const $ = selector => document.querySelector(selector);
const selector = $('[data-picker]'), manual = $('[data-export-form]');
const preview = $('[data-export-preview]'), download = $('[data-download-pick]');
const caption = $('[data-caption]'), copy = $('[data-copy]'), copyURL = $('[data-copy-url]');
const openLink = $('[data-open]');
const feed = $('[data-feed-status]'), copyStatus = $('[data-copy-status]');
const textPreview = $('[data-message]'), plain = $('[data-plain]');
const artStatus = $('[data-export-status]');
const formValues = form => Object.fromEntries(new FormData(form));
const message = (target, value, error = false) => {
  target.textContent = value;
  target.dataset.error = String(error);
};
let rows = [], original = null, canvas = null, active = null, generation = 0, selection = 0;
const unverified = () => {
  copy.disabled = copyURL.disabled = true;
  caption.value = '';
  plain.hidden = true;
  textPreview.textContent = 'Elige una apuesta para ver el mensaje.';
  openLink.hidden = true;
  openLink.removeAttribute('href');
};
function reset() {
  selection++;
  generation++;
  unverified();
  canvas = active = original = null;
  plain.open = false;
  $('[data-warning]').textContent = '';
  preview.textContent = 'Elige una apuesta para preparar la tarjeta.';
  $('[data-web]').replaceChildren();
  manual.hidden = download.disabled = true;
  artStatus.textContent = copyStatus.textContent = '';
  return selection;
}

function tab(mode) {
  $('[data-art]').hidden = mode !== 'art';
  $('[data-web]').hidden = mode !== 'web';
  for (const button of document.querySelectorAll('[data-tab]')) button.setAttribute('aria-pressed', String(mode === button.dataset.tab));
}
for (const button of document.querySelectorAll('[data-tab]')) button.addEventListener('click', () => tab(button.dataset.tab));

function generate(row) {
  generation++;
  active = row;
  canvas = null;
  download.disabled = true;
  $('[data-web]').innerHTML = betCard(row) + analysisBody(row);
  if (copy.disabled) textPreview.textContent = 'Preparando el mensaje con su aviso…';
  renderCard(row);
}

async function renderCard(row) {
  const request = ++generation;
  preview.textContent = 'Preparando tarjeta…';
  try {
    const raw = await drawBet(row);
    if (request !== generation) return;
    const id = await noticeId('apuesta', [publicationId(row), cardModel(row)]);
    const result = await composeNotice(raw, id);
    if (request !== generation) return;
    result.setAttribute('aria-label', raw.getAttribute('aria-label'));
    canvas = result;
    preview.replaceChildren(result);
    syncWarning(result);
    download.disabled = false;
    message(artStatus, `${result.width} × ${result.height} px · Banda DGOJ de ${result.height / 5} px (20 %)`);
  } catch (error) {
    if (request !== generation) return;
    preview.textContent = 'Imagen no disponible';
    message(artStatus, error.message || 'No se pudo preparar la publicación.', true);
  }
}

function syncWarning(target) {
  const warning = noticeFor(target);
  $('[data-warning]').textContent = warning + '. ' + supporting;
  if (daily) {
    target.setAttribute('aria-label', ['Resultados del día',dateLabel(currentDay.date),dayStatus.textContent,warning,supporting].join(' · '));
    return;
  }
  target.setAttribute('aria-label', [active.partido, active.apuesta, warning, supporting].join(' · '));
  if (original) {
    prepareCaption(original);
  } else textPreview.innerHTML = telegramHTML(active, undefined, warning);
}

// Se comprueba la página real, sin sesión, antes de ofrecer el enlace.
async function readPublic(row) {
  const response = await fetch(pathFor(row), {cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(14000)});
  if (!response.ok) throw new Error('No se pudo verificar la ficha pública.');
  const html = new DOMParser().parseFromString(await response.text(), 'text/html');
  const data = JSON.parse(html.getElementById('bet-data')?.textContent || 'null');
  if (!data?.model || data.notice || publicationId(data.model) !== publicationId(row) || signature(row) !== signature(data.model)) {
    throw new Error('La apuesta no coincide con una ficha actualizada. Revisa el registro.');
  }
  return data.model;
}

function prepareCaption(row) {
  unverified();
  openLink.href = pathFor(row);
  openLink.hidden = false;
  caption.value = telegramCaption(row, location.origin, noticeFor(canvas));
  textPreview.innerHTML = telegramHTML(row, location.origin, noticeFor(canvas));
  if (caption.value.length > 1024) {
    message(copyStatus, 'El mensaje supera los 1024 caracteres para un pie de foto. Revisa las selecciones antes de enviarlo.', true);
    return;
  }
  plain.hidden = false;
  copy.disabled = copyURL.disabled = false;
  message(copyStatus, ['sigmabet.es', 'www.sigmabet.es'].includes(location.hostname)
    ? 'Ficha verificada. Adjunta el PNG y pega el mensaje como pie de foto.'
    : 'Vista de prueba. El enlace corresponde a este entorno.');
}

async function select(row) {
  const current = reset();
  if (!row) { message(feed, "Selecciona una apuesta del registro."); return; }
  message(feed, 'Comprobando la ficha pública…');
  try {
    const live = await readPublic(row);
    if (current !== selection) return;
    original = live;
    message(feed, hasAnalysis(live) ? 'Ficha con análisis' : 'Ficha con los datos de la apuesta');
    generate(live);
  } catch (error) {
    if (current !== selection) return;
    message(feed, error.message, true);
    message(copyStatus, 'Vista previa sin enlace. Actualiza el registro para volver a verificar la ficha.');
    generate(row);
  }
}

const search = $('[data-search]'), stateFilter = $('[data-state-filter]'), options = $('[data-options]');
const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let picked = null;
function choose(row) {
  picked = row;
  for (const button of options.children) button.setAttribute('aria-pressed', String(rows[button.value] === row));
  return select(row);
}
function filterRows(preferred = picked) {
  const tokens = fold(search.value).split(/\s+/).filter(Boolean);
  const matches = rows.filter(row => {
    if (stateFilter.value && status(row.resultado) !== stateFilter.value) return false;
    const haystack = fold([row.fecha, row.competition, row.partido, row.apuesta, row.cuota, row.idPublicacion].join(' '));
    return tokens.every(token => haystack.includes(token));
  });
  const selected = matches.includes(preferred) ? preferred : matches.find(row => !row.idConflict);
  $('[data-count]').textContent = matches.length + ' de ' + rows.length + ' apuestas';
  options.replaceChildren(...matches.map(row => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pick-option';
    button.value = String(rows.indexOf(row));
    button.disabled = !!row.idConflict;
    button.dataset.state = status(row.resultado);
    const add = (tag, value) => {
      const field = document.createElement(tag);
      field.textContent = value;
      button.append(field);
    };
    add('small', [row.fecha, row.competition].filter(Boolean).join(' · '));
    add('em', row.idConflict ? 'ID duplicado' : labels[button.dataset.state]);
    add('b', row.partido);
    add('strong', '× ' + String(row.cuota || '—').replace('.', ','));
    add('span', row.apuesta);
    button.setAttribute('aria-pressed', String(row === selected));
    button.addEventListener('click', () => choose(row));
    return button;
  }));
  options.scrollTop = 0;
  if (selected === picked && active && selected) {
    const current = options.children[matches.indexOf(selected)];
    if (current.offsetTop > options.offsetTop + options.clientHeight) options.scrollTop = current.offsetTop - options.offsetTop;
    return;
  }
  if (selected) return choose(selected);
  picked = null;
  reset();
  message(feed, matches.length ? 'Hay referencias duplicadas. Revisa el registro.' : 'Sin coincidencias. Prueba otro equipo o limpia los filtros.');
}
let filterTimer;
search.addEventListener('input', () => {
  clearTimeout(filterTimer);
  filterTimer = setTimeout(() => filterRows(), 150);
});
stateFilter.addEventListener('change', () => filterRows());
$('[data-clear]').addEventListener('click', () => {
  search.value = stateFilter.value = '';
  filterRows(null);
  search.focus();
});

const dailyButton = $('[data-daily]'), singleButton = $('[data-single]');
const daySelect = $('[data-day-date]');
const dayStatus = $('[data-day-status]'), dayList = $('[data-day-list]');
let daily = false, registryRows = [], currentDay = null;
function mode(isDaily, initial = false) {
  clearTimeout(filterTimer);
  daily = isDaily;
  singleButton.setAttribute('aria-pressed', String(!daily));
  dailyButton.setAttribute('aria-pressed', String(daily));
  $('[data-single-panel]').hidden = $('[data-caption-panel]').hidden = $('[data-proof-tabs]').hidden = daily;
  $('[data-day-panel]').hidden = !daily;
  download.textContent = daily ? 'Descargar resumen PNG' : 'Descargar PNG';
  const url = new URL(location.href);
  if (daily) url.searchParams.set('periodo','diario');
  else url.searchParams.delete('periodo');
  history.replaceState(history.state,'',url);
  tab('art');
  if (initial) return;
  if (daily) return renderDay();
  reset();
  filterRows();
}
function updateDates() {
  const previous = daySelect.value;
  const dates = [...new Set(registryRows.map(row => dateKey(row.fecha)))].filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key)).sort().reverse();
  daySelect.replaceChildren(...dates.map(date => new Option(dateLabel(date),date)));
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
  daySelect.value = dates.includes(previous) ? previous : dates.includes(today) ? today : dates[0] || '';
  dailyButton.disabled = daySelect.disabled = !dates.length;
}
async function renderDay() {
  reset();
  const request = generation;
  dayList.replaceChildren();
  preview.textContent = 'Preparando el resumen…';
  try {
    const day = dailyResults(registryRows, daySelect.value);
    currentDay = day;
    const pending = day.counts.pending;
    const balance = day.balance === null ? 'Sin apuestas cerradas' : (pending ? 'Balance parcial ' : 'Balance neto ') + units(day.balance);
    message(dayStatus, day.cards.length + (day.cards.length === 1 ? ' apuesta · ' : ' apuestas · ') + balance + (pending ? ' · Pendientes sin contabilizar' : ''));
    for (const card of day.cards) {
      const row = document.createElement('div');
      row.dataset.state = card.state;
      const match = document.createElement('b'), amount = document.createElement('strong'), pick = document.createElement('span');
      match.textContent = card.match;
      amount.textContent = card.metrics.find(m=>m.label==='Balance')?.value || card.label;
      pick.textContent = card.parts.map(p=>p.text).join(' + ');
      row.append(match,amount,pick);
      dayList.append(row);
    }
    const raw = await drawDailyResults(day);
    if (request !== generation) return;
    const id = await noticeId('resultados-dia',day);
    const result = await composeNotice(raw,id);
    if (request !== generation) return;
    canvas = result;
    preview.replaceChildren(result);
    syncWarning(result);
    message(artStatus, result.width + ' × ' + result.height + ' px · Banda DGOJ del 20 %');
    download.disabled = false;
  } catch (error) {
    if (request !== generation) return;
    preview.textContent = 'Resumen no disponible';
    message(dayStatus,error.message,true);
  }
}
dailyButton.addEventListener('click', () => mode(true));
singleButton.addEventListener('click', () => { if (daily) mode(false); });
daySelect.addEventListener('change', renderDay);
$('[data-day-refresh]').addEventListener('click',load);

async function load() {
  clearTimeout(filterTimer);
  const previous = picked && publicationId(picked);
  const current = reset();
  selector.disabled = dailyButton.disabled = singleButton.disabled = daySelect.disabled = true;
  if (daily) {
    dayList.replaceChildren();
    message(dayStatus,'Consultando Tracking…');
    preview.textContent = 'Actualizando resultados…';
  }
  rows = [];
  options.replaceChildren();
  $('[data-count]').textContent = 'Cargando apuestas…';
  message(feed, 'Consultando el registro…');
  try {
    const res = await fetch('/api/registro', {cache: 'no-store', signal: AbortSignal.timeout(12000)});
    if (!res.ok) throw new Error();
    const data = await res.json();
    if (current !== selection) return;
    registryRows = [...data.rows];
    updateDates();
    singleButton.disabled = false;
    rows = data.rows.reverse().sort(newest).sort((a, b) => Number(status(b.resultado) === 'pending') - Number(status(a.resultado) === 'pending'));
    selector.disabled = false;
    if (daily) return renderDay();
    await filterRows(rows.find(row => !row.idConflict && previous === publicationId(row)));
  } catch {
    if (current !== selection) return;
    singleButton.disabled = false;
    if (daily) {
      preview.textContent = 'Resumen no disponible';
      message(dayStatus,'No se pudo actualizar la hoja. Vuelve a intentarlo.',true);
    }
    $('[data-count]').textContent = 'Registro no disponible';
    message(feed, 'No se pudo cargar el registro. Puedes seguir preparando imágenes con un CSV o a mano.', true);
  }
}


$('[data-refresh]').addEventListener('click', load);
$('[data-manual]').addEventListener('click', () => {
  clearTimeout(filterTimer);
  reset();
  manual.hidden = false;
  picked = null;
  for (const button of options.children) button.setAttribute("aria-pressed", "false");
  tab('art');
  message(feed, 'Vista previa sin enlace. Para enlazar una ficha, añade la apuesta a la hoja pública y actualiza el registro.');
  manual.elements.fecha.focus();
});
manual.addEventListener('input', () => {
  generation++;
  $('[data-warning]').textContent = '';
  active = canvas = null;
  textPreview.textContent = preview.textContent = 'Genera la vista previa con los nuevos datos.';
  download.disabled = true;
  message(artStatus, 'Actualiza la tarjeta tras editar los datos.');
});
manual.addEventListener('submit', event => {
  event.preventDefault();
  const row = formValues(manual);
  if (status(row.resultado) === 'pending') row.profit = '';
  generate(row);
});
$('[data-csv-file]').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  try {
    const imported = window.SigmaPendingFeed.parseCsv(await file.text());
    if (!imported.length) throw new Error('No hay apuestas pendientes en el CSV.');
    rows = imported.map(p => ({idPublicacion:p.idPublicacion, fecha:p.date, competition:p.competition, partido:p.match, apuesta:p.pick, cuota:p.odd, stake:p.stake, valorSigma:p.valorSigma, hora:p.time}));
    clearTimeout(filterTimer);
    search.value = stateFilter.value = '';
    selector.disabled = false;
    filterRows(null);
  } catch (error) { message(feed, error.message, true); }
});

async function copyText(urlOnly) {
  if (!original || copy.disabled) return;

  if (!urlOnly && (!canvas || download.disabled)) {
    message(copyStatus, 'Espera a que la imagen y el aviso estén disponibles.', true);
    return;
  }
  if (!urlOnly) {
    const target = canvas, revision = generation;
    try {
      await finalizeNotice(target);
      if (revision !== generation || copy.disabled) return;
      syncWarning(target);
      if (copy.disabled) return;
    } catch {
      if (revision === generation) message(copyStatus, 'No se pudo confirmar el aviso. Vuelve a intentarlo.', true);
      return;
    }
  }
  const value = urlOnly ? openLink.href : caption.value;
  try {
    if (!urlOnly && window.ClipboardItem && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/plain': new Blob([value], {type:'text/plain'}),
        'text/html': new Blob([telegramHTML(original, location.origin, noticeFor(canvas))], {type:'text/html'}),
      });
      await navigator.clipboard.write([item]).catch(() => navigator.clipboard.writeText(value));
    } else await navigator.clipboard.writeText(value);
    message(copyStatus, urlOnly ? 'Enlace copiado.' : 'Adjunta el PNG y pega el mensaje como pie de foto.');
  } catch {
    if (urlOnly) window.prompt('Copia el enlace', value);
    else { plain.open = true; caption.focus(); caption.select(); message(copyStatus, 'Texto seleccionado. Usa la opción Copiar de tu dispositivo.'); }
  }
}
copy.addEventListener('click', () => copyText(false));
copyURL.addEventListener('click', () => copyText(true));

download.addEventListener('click', async () => {
  if (download.disabled || !canvas) return;
  const target = canvas, revision = generation;
  download.disabled = true;
  try {
    await finalizeNotice(target);
    if (revision !== generation) return;
    syncWarning(target);
    const blob = await new Promise(resolve => target.toBlob(resolve, 'image/png'));
    if (revision !== generation) return;
    if (!blob) throw new Error();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = daily ? `sigmabet-resultados-${currentDay.date}.png` : `sigmabet-${publicationId(active)}.png`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    message(artStatus, 'PNG descargado.');
  } catch {
    if (revision === generation) message(artStatus, 'No se pudo descargar la imagen con el aviso. Comprueba tu sesión.', true);
  } finally { if (revision === generation) { download.disabled = false; } }
});
if (new URLSearchParams(location.search).get('periodo') === 'diario') mode(true, true);
load();
