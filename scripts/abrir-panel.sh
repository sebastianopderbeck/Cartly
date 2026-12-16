#!/bin/zsh
DIR="${0:A:h:h}"
source "$DIR/scripts/entorno.sh"
cd "$DIR" || exit 1

if ! command -v node >/dev/null; then
  osascript -e 'display notification "No encontré Node: revisá scripts/entorno.sh" with title "Cartly"'
  exit 1
fi

exec node src/abrirPanel.js
