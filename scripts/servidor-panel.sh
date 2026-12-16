#!/bin/zsh
DIR="${0:A:h:h}"
source "$DIR/scripts/entorno.sh"
cd "$DIR" || exit 1
mkdir -p data

exec node node_modules/vite/bin/vite.js > data/panel.log 2>&1
