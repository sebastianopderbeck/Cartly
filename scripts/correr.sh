#!/bin/zsh
# Punto de entrada para el Atajo de los lunes (o para correrlo a mano).
# Si recibe la lista por la entrada estándar la usa; si no, lee Recordatorios directamente.
DIR="${0:A:h:h}"
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && source "$NVM_DIR/nvm.sh" >/dev/null 2>&1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

cd "$DIR" || exit 1
mkdir -p data

ARGS=()
if [ ! -t 0 ]; then
  cat > data/lista.txt
  [ -s data/lista.txt ] && ARGS=(--archivo data/lista.txt)
fi

node src/index.js "${ARGS[@]}" "$@" 2>&1 | tee data/ultima-corrida.log
