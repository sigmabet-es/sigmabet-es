export const gaming = {
  version: '2026-12-05',
  source: 'https://www.boe.es/buscar/act.php?id=BOE-A-2026-20745#ai-2',
  safeUrl: 'https://www.juegoseguro.es/',
  helpPath: '/juego-seguro/',
  minimumArea: .20,
  duration: 5000,
  permanentTopNotice: false,
  frequency: 'session',
  messages: [
    { file: '08.png', width: 1636, height: 1134, text: 'la ludopatía es un riesgo del juego' },
    { file: '09.png', width: 1560, height: 1077, text: 'las pérdidas del total de jugadores superan en 4 veces sus ganancias' },
    { file: '10.png', width: 1586, height: 1100, text: 'la probabilidad de ser un jugador que pierde dinero es del 75 %' },
  ],
  advertising: { file: '11.png', height: '20%' },
};
export const age = 'solo para mayores de 18 años';

export function warningSize(width, height, ratio, controlsHeight = 62) {
  const maxWidth = Math.max(1, width - 16);
  const maxHeight = Math.max(1, height - controlsHeight - 16);
  const minimumWidth = Math.ceil(Math.sqrt(gaming.minimumArea * width * height / ratio)) + 1;
  const imageWidth = Math.min(maxWidth, Math.floor(maxHeight / ratio), Math.max(minimumWidth, 380));
  return Math.max(1, imageWidth);
}

export const noticeHead = '<link rel="stylesheet" href="/assets/css/dgoj-notice.css?v=20261209-3"><script type="module" src="/assets/js/dgoj-notice.js?v=20261209-3"></script>';
