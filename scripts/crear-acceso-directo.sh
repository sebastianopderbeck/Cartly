#!/bin/zsh
set -euo pipefail

DIR="${0:A:h:h}"
DESTINO="${1:-$HOME/Desktop}"
APP="$DESTINO/Cartly.app"
ID="local.cartly"
ICONO="$DIR/panel/public/icono.svg"
LANZADOR="$DIR/scripts/abrir-panel.sh"

if [[ -e "$APP" ]]; then
  ACTUAL="$(plutil -extract CFBundleIdentifier raw -o - "$APP/Contents/Info.plist" 2>/dev/null || true)"
  if [[ "$ACTUAL" != "$ID" ]]; then
    print -u2 "Ya existe $APP y no es el acceso directo de Cartly: no lo toco."
    exit 1
  fi
  rm -rf "$APP"
fi

TEMPORAL="$(mktemp -d)"
trap 'rm -rf "$TEMPORAL"' EXIT
ICONOS="$TEMPORAL/Cartly.iconset"
mkdir -p "$ICONOS"

dibujar() {
  local lado=$1 salida=$2
  local cuerpo=$(( lado * 824 / 1024 ))
  sips -s format png -z $cuerpo $cuerpo "$ICONO" --out "$TEMPORAL/cuerpo.png" >/dev/null
  sips --padToHeightWidth $lado $lado "$TEMPORAL/cuerpo.png" --out "$salida" >/dev/null
}

for lado in 16 32 128 256 512; do
  dibujar $lado "$ICONOS/icon_${lado}x${lado}.png"
  dibujar $(( lado * 2 )) "$ICONOS/icon_${lado}x${lado}@2x.png"
done

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
iconutil -c icns -o "$APP/Contents/Resources/Cartly.icns" "$ICONOS"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>Cartly</string>
  <key>CFBundleDisplayName</key>
  <string>Cartly</string>
  <key>CFBundleIdentifier</key>
  <string>$ID</string>
  <key>CFBundleExecutable</key>
  <string>Cartly</string>
  <key>CFBundleIconFile</key>
  <string>Cartly</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
</dict>
</plist>
PLIST

print -r -- "#!/bin/zsh" > "$APP/Contents/MacOS/Cartly"
print -r -- "exec ${(qq)LANZADOR}" >> "$APP/Contents/MacOS/Cartly"
chmod +x "$APP/Contents/MacOS/Cartly"
touch "$APP"

print "Listo: creé $APP. Abrilo con doble clic o arrastralo al Dock."
