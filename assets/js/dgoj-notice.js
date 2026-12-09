import { age, gaming, warningSize } from './responsible-gaming.mjs';

const key = 'sigmabet:aviso-juego:' + gaming.version;
const cookie = 'sigma_aviso=' + gaming.version;
function seen() {
  if (gaming.frequency !== 'session') return false;
  try {
    if (sessionStorage.getItem(key) === '1') return true;
  } catch { /* The session cookie may still be available. */ }
  try {
    return document.cookie.split(';').some(value => value.trim() === cookie);
  } catch {
    return false;
  }
}

function remember() {
  if (gaming.frequency !== 'session') return;
  try { sessionStorage.setItem(key, '1'); } catch { /* The session cookie may still be available. */ }
  try {
    document.cookie = cookie + '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
  } catch { /* Storage restrictions can vary between browser contexts. */ }
}

async function nextModel() {
  try {
    const response = await fetch('/api/juego-seguro/aviso', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      const { index } = await response.json();
      if (Number.isInteger(index) && gaming.messages[index]) return gaming.messages[index];
    }
  } catch { /* Keep the warning available when the rotation service is unreachable. */ }
  return gaming.messages[Math.floor(Math.random() * gaming.messages.length)];
}

async function show() {
  if (seen() || !('HTMLDialogElement' in window)) return;
  if (navigator.locks) {
    await navigator.locks.request(key, openNotice);
    return;
  }
  await openNotice();
}

async function openNotice() {
  if (seen()) return;
  const model = await nextModel();
  if (seen()) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'dgoj-dialog';
  dialog.setAttribute('aria-label', 'Advertencia de juego seguro');
  const link = document.createElement('a');
  link.className = 'dgoj-official';
  link.href = gaming.safeUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const picture = new Image(model.width, model.height);
  picture.alt = `${model.text}. ${age}. www.juegoseguro.es.`;
  picture.src = '/assets/img/dgoj/' + model.file;
  const close = document.createElement('button');
  close.className = 'dgoj-close';
  close.type = 'button';
  close.autofocus = true;
  close.setAttribute('aria-label', 'Cerrar aviso');
  close.innerHTML = '<span aria-hidden="true">×</span>';
  close.addEventListener('click', () => dialog.close());
  try {
    await picture.decode();
    link.append(picture);
  } catch {
    console.warn('SigmaBet: no se pudo cargar el modelo oficial de juego seguro.');
    const headline = document.createElement('strong');
    headline.textContent = model.text;
    const support = document.createElement('span');
    support.textContent = age + ' · www.juegoseguro.es';
    link.classList.add('dgoj-text-fallback');
    link.append(headline, support);
  }
  if (seen()) return;
  const opener = document.activeElement;
  dialog.append(link, close);
  document.body.append(dialog);

  const viewport = window.visualViewport;
  const size = () => {
    const width = viewport?.width ?? document.documentElement.clientWidth;
    const height = viewport?.height ?? document.documentElement.clientHeight;
    const buttonSize = 44;
    const imageWidth = warningSize(width, height, model.height / model.width, 2 * buttonSize);
    link.style.width = imageWidth + 'px';
    dialog.classList.toggle('dgoj-close-outside', (width - imageWidth) / 2 >= buttonSize + 8);
  };
  window.addEventListener('resize', size);
  viewport?.addEventListener('resize', size);
  let frame;
  let previous;
  let elapsed = 0;
  const reset = () => { previous = undefined; };
  const onFrame = (now) => {
    if (!document.hidden && previous !== undefined) elapsed += now - previous;
    previous = document.hidden ? undefined : now;
    if (elapsed < gaming.duration) frame = requestAnimationFrame(onFrame);
    else dialog.close();
  };
  document.addEventListener('visibilitychange', reset);
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', reset);
    window.removeEventListener('resize', size);
    viewport?.removeEventListener('resize', size);
    dialog.remove();
    if (opener && opener !== document.body && opener.isConnected) opener.focus();
  }, { once: true });
  size();
  dialog.showModal();
  size();
  remember();
  frame = requestAnimationFrame(onFrame);
}

show();
