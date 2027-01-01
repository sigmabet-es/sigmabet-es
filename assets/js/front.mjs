import { dateLabel, decimal, escape, findBet, registryIds, hasAnalysis, newest, number, pathFor, status, timestamp, units } from './publication.mjs';
import { arrow, betCard, detailView, footer, header, messageView } from './bet-view.mjs';

const $ = selector => document.querySelector(selector);
const home = $('[data-home]');
const detail = $('[data-detail]');

// Las páginas compiladas ya incluyen la navegación, incluso sin JavaScript.
if (!$('.sb-header') && (home || detail || $('[data-registry]'))) {
  document.body.insertAdjacentHTML('afterbegin', header(home ? 'Inicio' : detail ? '' : 'Registro'));
  document.body.insertAdjacentHTML('beforeend', footer);
}
const menu = $('.sb-menu');
if (menu) {
  function setOpen(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    $('#navigation').classList.toggle('is-open', open);
  }
  const nav = $('#navigation');
  const current = nav.querySelector('[aria-current="page"]');
  const desktop = matchMedia('(min-width: 840px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const links = Array.from(nav.querySelectorAll('a'));
  function mark(link) {
    if (!desktop.matches || !link) {
      nav.classList.remove('has-marker');
      return;
    }
    const rect = link.getBoundingClientRect();
    const width = Math.min(42, rect.width * .72);
    nav.style.setProperty('--mark-x', (rect.left - nav.getBoundingClientRect().left + (rect.width - width) / 2) + 'px');
    nav.style.setProperty('--mark-width', width + 'px');
    nav.classList.add('has-marker');
  }
  function restore() {
    mark(nav.querySelector('a:focus-visible') || current);
  }
  for (const link of links) {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') mark(link);
    });
    link.addEventListener('focus', () => mark(link));
  }
  nav.addEventListener('pointerleave', restore);
  nav.addEventListener('focusout', event => {
    if (!nav.contains(event.relatedTarget)) {
      mark(current);
      if (event.relatedTarget !== menu) setOpen(false);
    }
  });
  desktop.addEventListener('change', () => { setOpen(false); mark(current); });
  new ResizeObserver(restore).observe(nav);

  // Retomar el movimiento desde la posición visible al salir de la página.
  window.addEventListener('pagehide', () => {
    if (!desktop.matches || !current) return;
    const marker = getComputedStyle(nav, '::after');
    try {
      sessionStorage.setItem('sigma:marker', JSON.stringify({
        path:location.pathname, x:new DOMMatrix(marker.transform).m41,
        width:parseFloat(marker.width), navWidth:nav.clientWidth
      }));
    } catch { /* El enlace funciona aunque no se pueda guardar el indicador. */ }
  });
  function enterSection() {
    let previous, marker;
    try {
      previous = sessionStorage.getItem('sigma:nav');
      sessionStorage.setItem('sigma:nav', location.pathname);
      marker = JSON.parse(sessionStorage.getItem('sigma:marker'));
      sessionStorage.removeItem('sigma:marker');
    } catch { /* La navegación funciona sin almacenamiento. */ }
    const from = links.find(link => link.pathname === previous);
    if (!current || !from || from === current || reduced.matches) {
      mark(current);
      return;
    }
    if (desktop.matches) {
      if (marker?.path === previous && marker.navWidth === nav.clientWidth &&
          Number.isFinite(marker.x) && Number.isFinite(marker.width)) {
        nav.style.setProperty('--mark-x', marker.x + 'px');
        nav.style.setProperty('--mark-width', marker.width + 'px');
        nav.classList.add('has-marker');
      } else mark(from);
      // Aplicar la posición inicial antes de iniciar la transición CSS.
      getComputedStyle(nav, '::after').transform;
    }
    mark(current);
    $('main')?.animate?.([{transform:'translateY(7px)'},{transform:'none'}],
      {duration:250,easing:'cubic-bezier(.2,.8,.3,1)'});
  }
  window.addEventListener('pageshow', event => {
    setOpen(false);
    if (event.persisted) enterSection();
  });
  enterSection();
  menu.addEventListener('click', () => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    setOpen(opening);
    if (opening) (current || links[0])?.focus({preventScroll:true});
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) && !nav.contains(event.target)) setOpen(false);
  });
}

async function registry() {
  const response = await fetch('/api/registro', {cache: 'no-store', signal: AbortSignal.timeout(11000)});
  if (!response.ok) throw new Error();
  const data = await response.json();
  if (!Array.isArray(data.rows)) throw new Error();
  return data;
}

function trend(values) {
  const max = Math.max(...values), min = Math.min(...values);
  const x = i => (i * 320 / (values.length - 1)).toFixed(2);
  const y = n => min === max ? 48 : (6 + 84 * (max - n) / (max - min)).toFixed(2);
  const line = values.map((n, i) => `${x(i)} ${y(n)}`).join(' L');
  const end = values.at(-1);
  return `<svg class="sb-graph" viewBox="-4 0 328 96" role="img" aria-label="Evolución del balance desde cero hasta ${units(end)}">
    <defs><linearGradient id="sb-area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 16H320 M0 48H320 M0 80H320" fill="none" stroke="#ffffff0e"/>
    <path d="M0 ${y(0)}H320" fill="none" stroke="#616763" stroke-dasharray="4 5"/>
    <path d="M${line} L320 96 L0 96Z" fill="url(#sb-area)"/>
    <path d="M${line}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="320" cy="${y(end)}" r="7" fill="currentColor" opacity=".16"/>
    <circle cx="320" cy="${y(end)}" r="3.5" fill="currentColor"/></svg>`;
}

function performanceView(rows, limit = 0, historicBalance) {
  const closed = rows.filter(row => status(row.resultado) !== 'pending').slice(0, limit || rows.length).reverse();
  if (!closed.length) return '<div class="sb-empty">Aún no hay pronósticos cerrados para calcular el balance.</div>';
  const values = [0];
  let total = 0, wins = 0, losses = 0;
  for (const row of closed) {
    values.push(Number((values.at(-1) + number(row.profit)).toFixed(8)));
    total += number(row.stake) || 1;
    if (status(row.resultado) === 'win') wins++;
    else if (status(row.resultado) === 'loss') losses++;
  }
  if (!values.every(Number.isFinite)) return '<div class="sb-empty">No se ha podido calcular el balance.</div>';
  if (!limit && Number.isFinite(historicBalance)) values[values.length - 1] = historicBalance;
  const balance = values.at(-1);
  const pct = n => decimal((n * 100).toFixed(2)) + ' %';
  return `<div class="sb-balance" data-state="${balance < 0 ? 'loss' : balance > 0 ? 'win' : 'void'}">
    <div><span>${limit ? 'Balance de las últimas ' + closed.length : 'Balance histórico'}</span><strong>${units(balance)}</strong></div>
    ${trend(values)}
    <div class="sb-span"><span>${escape(dateLabel(closed[0].fecha))}</span><span>${escape(dateLabel(closed.at(-1).fecha))}</span></div>
    <dl class="sb-values"><div><dt>Yield</dt><dd>${pct(balance / total)}</dd></div><div><dt>Acierto</dt><dd>${wins + losses ? pct(wins / (wins + losses)) : '—'}</dd></div><div><dt>Cerradas</dt><dd>${closed.length}</dd></div></dl>
  </div>`;
}

if (home) {
  let selected = 'all', rows = [], loading = false;
  const tabs = $('.sb-tabs'), feed = $('[data-feed]'), performance = $('[data-performance]');
  const alert = $('[data-feed-alert]'), primary = $('[data-latest]'), secondary = $('[data-secondary]');
  let limit = 0, historicBalance;
  const period = $('.sb-period');
  period.addEventListener('click', event => {
    const button = event.target.closest('[data-limit]');
    if (!button) return;
    limit = Number(button.dataset.limit);
    for (const item of period.children) item.setAttribute('aria-pressed', String(item === button));
    performance.innerHTML = performanceView(rows, limit, historicBalance);
  });
  const showBets = () => {
    const visible = rows.filter(row => selected === 'all' || (selected === 'pending') === (status(row.resultado) === 'pending'));
    feed.innerHTML = visible.length ? visible.slice(0, 3).map(row => betCard(row, {link: true, registryCard: true})).join('')
      + `<a class="sb-action sb-see-all" href="/registro.html">Consultar historial completo ${arrow}</a>`
      : `<div class="sb-empty">${rows.length ? (selected === 'pending' ? 'No hay apuestas pendientes.' : 'Todavía no hay resultados cerrados.') : 'Aún no hay pronósticos registrados.'}</div>`;
  };
  tabs.addEventListener('click', event => {
    const button = event.target.closest('[data-group]');
    if (!button) return;
    selected = button.dataset.group;
    for (const item of tabs.children) item.setAttribute('aria-pressed', String(item === button));
    showBets();
  });
  async function load() {
    if (loading) return;
    loading = true;
    try {
      const data = await registry();
      historicBalance = data.summary?.balance;
      rows = data.rows.reverse().sort(newest);
      tabs.hidden = !rows.length;
      const latest = rows.find(row => hasAnalysis(row) && !row.idConflict);
      primary.href = latest ? pathFor(latest) : '/registro.html';
      primary.innerHTML = (latest ? 'Ver último análisis ' : 'Consultar registro ') + arrow;
      secondary.href = latest ? '/registro.html' : '/metodologia/';
      secondary.textContent = latest ? 'Consultar registro' : 'Cómo analizamos';
      showBets();
      performance.innerHTML = performanceView(rows, limit, historicBalance);
      alert.hidden = data.source !== 'stale' && !data.editorialUnavailable;
      alert.textContent = data.editorialUnavailable ? 'Hay análisis que no se han podido actualizar.' : 'Última actualización disponible · ' + timestamp(data.updatedAt);
    } catch {
      if (rows.length) {
        alert.hidden = false;
        alert.textContent = 'Sin conexión con el registro. Se muestran los últimos datos disponibles.';
      } else {
        feed.innerHTML = '<div class="sb-empty"><h3>No se pudo cargar el registro</h3><p>Vuelve a intentarlo en unos instantes.</p><button class="sb-action" data-retry>Reintentar ↻</button></div>';
        performance.innerHTML = '<div class="sb-empty">Balance temporalmente no disponible.</div>';
      }
    } finally { loading = false; }
  }
  feed.addEventListener('click', event => {
    if (!event.target.closest('[data-retry]')) return;
    event.target.textContent = 'Consultando…';
    load();
  });
  load();
  setInterval(() => { if (!document.hidden && !feed.contains(document.activeElement)) load(); }, 60000);
}

if (detail) {
  const embedded = $('#bet-data');
  // Si el HTML y los recursos son de versiones distintas, conserva los datos de la publicación.
  if (embedded && $('.sb-detail') && !$('.sb-sheet')) {
    const {model,notice} = JSON.parse(embedded.textContent);
    if (model) $('.sb-detail').outerHTML = detailView(model,notice);
  }
  if (!embedded) {
    document.title = 'Ficha de apuesta | SigmaBet';
    const id = location.pathname.match(/^\/apuesta\/([a-z0-9_-]+)\/?$/i)?.[1]?.toLowerCase();
    detail.innerHTML = '<p class="sb-loading">Cargando ficha…</p>';
    try {
      const data = id && await registry();
      const row = data && findBet(data.rows, id);
      if (row) document.title = row.partido + ' | SigmaBet';
      detail.innerHTML = row ? detailView({...row, registryId:registryIds(data.rows).get(row)}, data.source === 'stale' ? 'Última actualización disponible · ' + timestamp(data.updatedAt) : '')
        : messageView('Apuesta no encontrada', 'Comprueba el enlace o busca el partido en el registro.');
    } catch { detail.innerHTML = messageView('Ficha no disponible', 'No se ha podido consultar el registro. Inténtalo más tarde.'); }
  }
  const link = $('[data-copy-link]');
  const back = $('[data-back]');
  // Al volver desde una ficha, el historial recupera los filtros, el límite y la posición.
  const ref = new URLSearchParams(location.search).get('registro');
  if (back && ref) {
    const target = new URL('/registro.html', location.origin);
    target.search = new URLSearchParams(ref);
    if ($('[data-bet-id]')) target.hash = 'bet-' + $('[data-bet-id]').dataset.betId;
    back.href = target.href;
  }
  link?.addEventListener('click', async () => {
    const original = link.innerHTML;
    const url = new URL(location.pathname, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      link.disabled = true;
      link.textContent = 'Enlace copiado';
      setTimeout(() => {link.innerHTML = original; link.disabled = false;}, 2000);
    } catch { window.prompt('Copia este enlace', url); }
  });
}
