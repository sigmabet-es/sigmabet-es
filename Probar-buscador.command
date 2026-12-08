#!/bin/zsh
cd -- "${0:A:h}" || exit 1
if ! command -v node >/dev/null 2>&1; then
  export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
fi
if ! command -v node >/dev/null 2>&1; then
  echo "No se encuentra Node.js. Instala Node.js 22 o superior."
  read -r "?Pulsa Intro para cerrar."
  exit 1
fi
echo "Iniciando el Buscador de valor de SigmaBet…"
echo "Deja esta ventana abierta mientras haces la prueba."
SIGMABET_OPEN_BROWSER=1 node --env-file=.env tools/dev-value-finder.mjs
read -r "?Pulsa Intro para cerrar."
