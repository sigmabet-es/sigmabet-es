(() => {
  const messages = [
    ['La ludopatía es', 'un riesgo del juego'],
    ['La probabilidad de ser', 'un jugador que pierde', 'dinero es del 75 %'],
    ['Las pérdidas del total', 'de jugadores superan', 'en 4 veces sus ganancias'],
  ];
  const notice = document.querySelector('.dgoj-notice');
  if (!notice) return;
  const lines = messages[Math.floor(Math.random() * messages.length)];
  notice.querySelector('[data-dgoj-risk]').replaceChildren(...lines.flatMap((line, index) =>
    index === 0 ? [line] : [document.createElement('br'), line]));

  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') return;
  dialog.className = 'dgoj-dialog';
  dialog.setAttribute('aria-label', 'Advertencia de juego seguro');
  const controls = document.createElement('div');
  controls.className = 'dgoj-controls';
  controls.innerHTML = `
    <progress max="5000" value="0" aria-label="Tiempo de lectura del aviso"></progress>
    <button type="button" disabled>Cerrar aviso</button>
    <span class="dgoj-status" role="status"></span>`;

  const progress = controls.querySelector('progress');
  const close = controls.querySelector('button');
  dialog.append(notice.cloneNode(true), controls);
  document.body.append(dialog);
  dialog.addEventListener('cancel', (event) => {
    if (close.disabled) event.preventDefault();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();

  let elapsed = 0;
  let previous;
  document.addEventListener('visibilitychange', resetTimer);
  function resetTimer() { previous = undefined; }
  function update(now) {
    if (!dialog.open) {
      document.removeEventListener('visibilitychange', resetTimer);
      return;
    }
    if (!document.hidden && previous !== undefined) elapsed += now - previous;
    previous = document.hidden ? undefined : now;
    progress.value = elapsed;
    if (elapsed < progress.max) {
      requestAnimationFrame(update);
      return;
    }
    document.removeEventListener('visibilitychange', resetTimer);
    close.disabled = false;
    controls.querySelector('[role="status"]').textContent = 'Ya puedes cerrar el aviso.';
  }
  requestAnimationFrame(update);
})();
