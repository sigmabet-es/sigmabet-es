export const messages = [
  'La ludopatía es un riesgo del juego',
  'La probabilidad de ser un jugador que pierde dinero es del 75 %',
  'Las pérdidas del total de jugadores superan en 4 veces sus ganancias',
];

export function renderNotice(canvas, image, message) {
  const scale = Math.min(1, 4096 / image.naturalWidth, 3400 / image.naturalHeight);
  const imageWidth = Math.max(1, Math.round(image.naturalWidth * scale));
  const imageHeight = Math.max(1, Math.round(image.naturalHeight * scale));
  const width = Math.max(720, imageWidth);
  // The band must be at least 15% of the finished image, including the band itself.
  const bandHeight = Math.max(120, Math.ceil(imageHeight * 15 / 85));
  canvas.width = width;
  canvas.height = imageHeight + bandHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no pudo preparar la imagen.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.drawImage(image, (width - imageWidth) / 2, 0, imageWidth, imageHeight);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, imageHeight, width, bandHeight);
  ctx.fillStyle = '#fff';
  ctx.fillRect(18, imageHeight + 18, width - 36, bandHeight - 36);

  const risk = message.toLocaleLowerCase('es-ES');
  const supporting = 'solo para mayores de 18 años · www.juegoseguro.es';
  let fontSize = Math.floor((bandHeight - 56) / 1.8);
  const font = (size) => `bold ${size}px Helvetica, Arial, sans-serif`;
  ctx.font = font(fontSize);
  while (ctx.measureText(risk).width > width - 56) ctx.font = font(--fontSize);
  const supportingSize = Math.round(fontSize * 0.6);
  const top = imageHeight + (bandHeight - fontSize - supportingSize - 6) / 2;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(risk, width / 2, top + fontSize / 2);
  ctx.font = font(supportingSize);
  ctx.fillText(supporting, width / 2, top + fontSize + 6 + supportingSize / 2);
}
