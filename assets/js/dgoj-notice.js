(() => {
  const messages = [
    ['La ludopatía es', 'un riesgo del juego'],
    ['La probabilidad de ser', 'un jugador que pierde', 'dinero es del 75 %'],
    ['Las pérdidas del total', 'de jugadores superan', 'en 4 veces sus ganancias'],
  ];
  const risk = document.querySelector('[data-dgoj-risk]');
  if (!risk) return;
  const lines = messages[Math.floor(Math.random() * messages.length)];
  risk.replaceChildren(...lines.flatMap((line, index) =>
    index === 0 ? [line] : [document.createElement('br'), line]));
})();
