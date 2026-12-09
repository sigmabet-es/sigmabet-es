import { composeNotice, finalizeNotice, publicationId } from '/admin/aviso-dgoj/art.mjs';

const file = document.querySelector('#file');
const status = document.querySelector('#status');
let canvas = document.querySelector('#preview');
const download = document.querySelector('#download');
let filename;
let selection = 0;

file.addEventListener('change', async () => {
  const version = ++selection;
  const selected = file.files[0];
  canvas.hidden = true;
  download.disabled = true;
  if (!selected) {
    status.textContent = 'Selecciona una imagen para ver la vista previa.';
    return;
  }
  status.textContent = 'Preparando la vista previa…';
  const url = URL.createObjectURL(selected);
  try {
    const next = new Image();
    next.src = url;
    await next.decode();
    if (version !== selection) return;
    const id = await publicationId('captura', await selected.arrayBuffer());
    const rendered = await composeNotice(next, id);
    if (version !== selection) return;
    rendered.id = canvas.id;
    rendered.setAttribute('aria-label', canvas.getAttribute('aria-label'));
    canvas.replaceWith(rendered);
    canvas = rendered;
    filename = selected.name.replace(/\.[^.]+$/, '') || 'sigmabet';
    download.disabled = false;
    status.textContent = `Vista previa lista · ${canvas.width} × ${canvas.height} px`;
  } catch (error) {
    if (version === selection) status.textContent = error instanceof DOMException ? 'No se pudo abrir la imagen. Prueba con un PNG, JPG o WebP.' : (error.message || 'No se pudo preparar la imagen.');
  } finally {
    URL.revokeObjectURL(url);
  }
});

download.addEventListener('click', async () => {
  const target = canvas;
  const version = selection;
  download.disabled = true;
  try {
    await finalizeNotice(target);
  } catch (error) {
    if (version === selection) { status.textContent = error.message; download.disabled = false; }
    return;
  }
  if (version !== selection) return;
  const name = `${filename}-aviso-dgoj.png`;
  target.toBlob((blob) => {
    if (version !== selection) return;
    download.disabled = false;
    if (!blob) {
      status.textContent = 'No se pudo descargar el PNG. Vuelve a intentarlo.';
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
});
