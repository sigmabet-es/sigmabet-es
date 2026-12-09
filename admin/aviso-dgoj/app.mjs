import { messages, renderNotice } from './render.mjs';

const file = document.querySelector('#file');
const warning = document.querySelector('#warning');
const status = document.querySelector('#status');
const canvas = document.querySelector('#preview');
const download = document.querySelector('#download');
let image;
let filename;
let selection = 0;
for (const message of messages) warning.add(new Option(message, message));

function preview() {
  renderNotice(canvas, image, warning.value);
  canvas.hidden = false;
  download.disabled = false;
  status.textContent = `Vista previa lista · ${canvas.width} × ${canvas.height} px`;
}

file.addEventListener('change', async () => {
  const version = ++selection;
  const selected = file.files[0];
  image = undefined;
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
    image = next;
    filename = selected.name.replace(/\.[^.]+$/, '') || 'sigmabet';
    warning.selectedIndex = Math.floor(Math.random() * messages.length);
    preview();
  } catch {
    if (version === selection) status.textContent = 'No se pudo abrir la imagen. Prueba con un PNG, JPG o WebP.';
  } finally {
    URL.revokeObjectURL(url);
  }
});

warning.addEventListener('change', () => { if (image) preview(); });
download.addEventListener('click', () => {
  const name = `${filename}-aviso-dgoj.png`;
  canvas.toBlob((blob) => {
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
