import {cardModel, editorialText, escape as e, hasAnalysis, pathFor, publicationId, timestamp} from './publication.mjs';

export const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24" class="sb-icon"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
const plane = '<svg aria-hidden="true" viewBox="0 0 24 24" class="sb-icon"><path d="M2.4 10.1 20.7 2.9c1.1-.4 1.8.2 1.5 1.6l-3.1 15.1c-.2 1.3-1 1.6-2 1l-7-5.2c-.7-.5-.8-1.1-.1-1.8l7.2-6.7c.5-.5.2-.8-.4-.4L7.5 12.4c-.5.3-1 .4-1.6.2l-3.5-1.1c-1.3-.4-1.3-.9 0-1.4Z"/></svg>';
const brand = '<a class="sb-brand" href="/" aria-label="SigmaBet inicio"><b>σ</b>SigmaBet</a>';

export function header(active) {
  const links = [['/', 'Inicio'], ['/registro.html', 'Registro'], ['/metodologia.html', 'Metodología'], ['/normas.html', 'Normas'], ['/juego-responsable.html', 'Juego responsable']];
  return `<header class="sb-header"><div class="sb-width">${brand}
    <nav id="navigation" aria-label="Menú principal">${links.map(([href, label]) =>
      `<a href="${href}"${active === label ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <a class="sb-telegram" aria-label="Telegram de SigmaBet (abre en otra pestaña)" href="https://t.me/SigmaBetES" rel="noopener noreferrer" target="_blank">${plane}Telegram</a>
    <button class="sb-menu" aria-label="Abrir menú" aria-expanded="false" aria-controls="navigation" type="button"><span></span><span></span></button>
  </div></header>`;
}

export const footer = `<footer class="sb-footer"><div class="sb-width">
  <div>${brand}<span>Más datos. Menos fe.</span></div>
  <nav aria-label="Enlaces de interés"><a href="/registro.html">Registro</a><a href="/metodologia.html">Metodología</a><a href="/normas.html">Normas</a><a href="/legal.html">Aviso legal</a><a href="/privacidad.html">Privacidad</a><a href="https://x.com/SigmaBetES" rel="noreferrer" target="_blank">X</a><a href="mailto:sigmabet.com@gmail.com">Contacto</a></nav>
  </div></footer>`;

const resultPaths = {pending: 'M21 12a9 9 0 1 1 -18 0a9 9 0 1 1 18 0M12 7v5l3 2', win: 'm5 12 4 4L19 6', loss: 'm6 6 12 12M18 6 6 18', void: 'M5 12h14'};
const diamond = '<svg class="sb-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l5 6-10 11L2 10 7 4Z M7 4l5 17 5-17M2 10h20M7 4l5 6 5-6"/></svg>';
function badge({state, label}) {
  const icon = resultPaths[state];
  return `<span class="sb-pill">${icon ? `<svg class="sb-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>` : ''}${label}</span>`;
}

function metrics(items) {
  return `<dl class="sb-values">${items.map(m => `<div data-metric="${m.label}"><dt>${m.label}</dt>
    <dd>${m.label === 'Valor Sigma' ? diamond : ''}${m.old ? `<del>${e(m.old)}</del> ` : ''}${e(m.value)}</dd></div>`).join('')}</dl>`;
}

export function betCard(row, {link = false, registryCard = false, heading = 'h3', context = ''} = {}) {
  const model = cardModel(row);
  const match = registryCard || !link
    ? model.match.split(/\s+\+\s+/).map(game =>
        `<span class="sb-fixture">${e(game).replace(/ (vs\.?) /i, ' <span class="sb-versus">$1</span> ')}</span>`
      ).join('<span class="sb-vh"> + </span>')
    : e(model.match);
  const title = `<${heading}>${match}</${heading}>`;
  const actionIcon = registryCard ? '<svg aria-hidden="true" viewBox="0 0 24 24" class="sb-icon"><path class="sb-shaft" d="M0 12h15"/><path d="m9 6 6 6-6 6"/></svg>' : arrow;
  const picks = `<ul class="sb-picks">${model.parts.map(part => `<li data-state="${part.state}"><span>${e(part.text)}</span>${part.state === 'void' ? '<small>Anulada</small>' : ''}</li>`).join('')}</ul>`;
  if (link) {
    const balance = model.metrics.find(m => m.label === 'Balance');
    const target = row.idConflict ? '' : pathFor(row) + context;
    const [date, ...time] = model.date.split(' · ');
    const meta = registryCard
      ? [model.league, ...time].map(e).join(' · ')
      : `${e(model.date)} · ${e(model.league)}`;
    return `<article class="sb-card sb-row" data-state="${model.state}">
      ${registryCard ? `<p class="sb-bet-date">${e(date).replace(/^(\d{1,2}) (.+)$/, '<strong>$1</strong> <span>$2</span>')}</p>` : ''}
      <div class="sb-event"><p class="sb-date">${meta}</p>${title}</div>
      ${registryCard && target ? `<p class="sb-pick-preview">${model.parts.map(part =>
        part.state === 'void' ? `<del>${e(part.text)}</del> (anulada)` : e(part.text)).join(' + ')}</p>` : picks}
      ${metrics(model.metrics.filter(m => m !== balance))}
      <div class="sb-outcome">${balance ? `<strong><span class="sb-vh">Balance </span>${e(balance.value)}</strong>` : ''}${registryCard && ['win','loss'].includes(model.state) ? `<span class="sb-vh">${e(model.label)}</span>` : badge(model)}</div>
      ${target ? `<a class="sb-action" href="${e(target)}"><span>${hasAnalysis(row) ? 'Ver análisis' : 'Ver ficha'}</span><span class="sb-vh"> de ${e(model.match)}</span>${actionIcon}</a>` : ''}
    </article>`;
  }
  const balance = model.metrics.find(m => m.state);
  const items = model.parts.map(({state,text}) => {
    const label = {win:'Acertada', loss:'Fallada', void:'Anulada', pending:'Pendiente'}[state];
    const icon = state === 'pending' && model.state !== 'pending' ? null : resultPaths[state];
    return `<li data-state="${state}">
      ${icon ? `<svg class="sb-icon" viewBox="0 0 24 24" role="img" aria-label="${label}"><path d="${icon}"/></svg>` : ''}
      <span>${e(text)}</span>${state === 'void' ? '<small>Anulada</small>' : ''}
    </li>`;
  }).join('');
  return `<article class="sb-card sb-sheet" aria-label="Detalle de la apuesta" data-state="${model.state}">
    <div class="sb-sheet-top">
      <p>${e(model.league)} <span>${e(model.date)}</span></p>
      <div class="sb-sheet-result">
        ${balance ? `<strong><span class="sb-vh">Balance </span>${e(balance.value)}</strong>` : ''}
        <span${['win','loss'].includes(model.state) ? ' class="sb-vh"' : ''}>${e(model.label)}</span>
      </div>
      ${title}
    </div>
    <ul class="sb-picks">${items}</ul>
    ${metrics(model.metrics.filter(m => !m.state))}
  </article>`;
}

function sources(value) {
  return textLines(value).map(line => {
    try {
      const url = new URL(line);
      if (url.protocol === 'https:' && !url.username && !url.password) {
        return `<a target="_blank" rel="noopener noreferrer" href="${e(url.href)}">${e(url.hostname)} ↗</a>`;
      }
    } catch { /* Una fuente también puede indicarse por su nombre. */ }
    return e(line);
  }).join(' · ');
}

const textLines = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const paragraphs = value => textLines(value).map(line => `<p>${e(line)}</p>`).join('');

function analysisParagraphs(value) {
  return textLines(value).map(line => {
    if (/^(?:💎\s*)?Lectura Sigma\s*:?$/i.test(line)) return '<h3 class="sb-reading">Lectura Sigma</h3>';
    return `<p${/^(?:🔞\s*)?\+18\b/.test(line) ? ' class="sb-age-note"' : ''}>${e(line)}</p>`;
  }).join('');
}

export function analysisBody(row) {
  const {argumento, datos, riesgo, fuente, corte} = editorialText(row);
  const published = row.editorial?.publishedAt || row.publicadoEn;
  const probability = String(row.probabilidadEstimada ?? '').trim();
  const validPercent = /^\d{1,3}(?:[.,]\d+)?%$/.test(probability) && parseFloat(probability.replace(',', '.')) <= 100;
  const changes = row.changes || [];
  if (!(argumento || datos || riesgo || published || fuente || corte || validPercent || row.cuotaAjustada || changes.length)) return '';
  return `<div class="sb-analysis">
    <h2>${argumento || datos ? 'Análisis de la apuesta' : 'Detalle de la apuesta'}</h2>
    ${published ? `<p class="sb-byline">Publicado el ${e(timestamp(published))}</p>` : ''}
    ${argumento ? analysisParagraphs(argumento) : ''}
    ${riesgo ? `<section class="sb-risk"><h3>Qué puede salir mal</h3>${paragraphs(riesgo)}</section>` : ''}
    ${datos ? `<h3>Datos y estadísticas</h3><ul class="sb-facts">${textLines(datos).map(line => `<li>${e(line)}</li>`).join('')}</ul>` : ''}
    ${validPercent ? `<div class="sb-source"><b>Probabilidad estimada por Sigma</b> ${e(probability)}</div>` : ''}
    ${fuente ? `<div class="sb-source"><b>Fuentes</b> ${sources(fuente)}</div>` : ''}
    ${corte ? `<div class="sb-source"><b>Datos hasta</b> ${e(corte)}</div>` : ''}
    ${row.cuotaAjustada ? '<p class="sb-note">La cuota se ha recalculado tras la anulación de una selección. La cuota original aparece tachada.</p>' : ''}
    ${changes.length ? `<h3>Correcciones</h3>${changes.map(change =>
      `<p><b>${e(timestamp(change.at))}</b> · ${e(change.reason)}</p>`).join('')}` : ''}
  </div>`;
}

export function detailView(row, notice = '') {
  return `<div class="sb-detail" data-bet-id="${publicationId(row)}">
    <div class="sb-tools"><a href="/registro.html" data-back>← Registro público</a>
      <button type="button" data-copy-link><svg class="sb-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 15 6-6m-2-2 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0m0 2-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0"/></svg>Copiar enlace</button>
    </div>
    ${notice ? `<p class="sb-alert">${e(notice.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, date => timestamp(date)))}</p>` : ''}
    <div class="sb-article">
      ${betCard(row, {heading: 'h1'})}
      ${row.registryId ? `<p class="sb-reference">Referencia · ${e(row.registryId)}</p>` : ''}
      ${analysisBody(row)}
    </div>
    <div class="sb-tools"><a href="/metodologia/">Cómo analizamos</a><a href="/registro.html">Ver registro ${arrow}</a></div>
  </div>`;
}

export function messageView(title, message) {
  return `<div class="sb-empty"><h1>${e(title)}</h1><p>${e(message)}</p><a class="sb-action" href="/registro.html">Ver registro ${arrow}</a></div>`;
}
