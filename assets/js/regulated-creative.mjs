import { age, gaming } from './responsible-gaming.mjs';

// Future display placements must pass a reviewed creative to this function.
export async function makeRegulatedCreative({ src, alt, width, height }) {
  if (!src || !alt || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new TypeError('La creatividad requiere una imagen, descripción y dimensiones válidas.');
  }
  const creative = new Image();
  creative.src = src;
  creative.alt = alt;
  const notice = new Image();
  notice.src = '/assets/img/dgoj/' + gaming.advertising.file;
  notice.alt = `La ludopatía es un riesgo del juego. ${age}. www.juegoseguro.es.`;

  // Reject the whole placement before it can enter the document.
  await Promise.all([creative.decode(), notice.decode()]);

  const placement = document.createElement('div');
  placement.className = 'regulated-creative';
  placement.style.aspectRatio = `${width} / ${height}`;
  placement.style.gridTemplateRows = `1fr ${gaming.advertising.height}`;
  const link = document.createElement('a');
  link.href = gaming.safeUrl;
  link.append(notice);
  placement.append(creative, link);
  return placement;
}
