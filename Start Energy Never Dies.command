#!/bin/zsh
# Energy Never Dies — opstarten met dubbelklik (macOS).
# Start de lokale Vite-server op http://127.0.0.1:5502 en opent Chrome met een eigen profiel.
# Werkt volledig offline zodra 'npm install' één keer gelukt is.

cd "$(dirname "$0")" || exit 1

# Node via nvm laden (niet automatisch beschikbaar in een .command-venster).
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
if ! command -v npm >/dev/null 2>&1; then
  echo "npm niet gevonden. Installeer Node.js (v20.19 of hoger) en probeer opnieuw."; read -k1; exit 1
fi

if [ ! -d node_modules/vite ]; then
  echo "Eerste keer: afhankelijkheden installeren (internet nodig)…"
  npm install --no-audit --no-fund || { echo "npm install mislukt."; read -k1; exit 1; }
fi

MODE="${1:-dev}"   # 'dev' (ontwikkelen) of 'show' (avond zelf: build + preview, geen hot reload)
PAGE="${2:-experience/v4/control.html}"
mkdir -p logs

# Bestaande server op poort 5502 stoppen zodat we zeker de juiste versie openen.
PIDS=$(lsof -ti tcp:5502); [ -n "$PIDS" ] && kill $PIDS 2>/dev/null

if [ "$MODE" = "show" ]; then
  npm run build >> logs/server.log 2>&1 || { echo "Build mislukt, zie logs/server.log"; read -k1; exit 1; }
  npx vite preview >> logs/server.log 2>&1 &
  URL="http://127.0.0.1:5502/${PAGE}"
else
  npx vite >> logs/server.log 2>&1 &
  URL="http://127.0.0.1:5502/${PAGE}"
fi
SERVER_PID=$!

# Wachten tot de server antwoordt.
for i in {1..40}; do curl -s -o /dev/null "http://127.0.0.1:5502/" && break; sleep 0.25; done

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" \
  --user-data-dir="$HOME/Library/Application Support/EnergyNeverDies-Chrome" \
  --no-first-run --no-default-browser-check \
  --autoplay-policy=no-user-gesture-required \
  --disable-background-timer-throttling \
  --disable-renderer-backgrounding \
  --disable-backgrounding-occluded-windows \
  --disable-features=Translate,CalculateNativeWinOcclusion \
  "$URL" >/dev/null 2>&1 &

echo "Energy Never Dies draait op $URL  (server-PID $SERVER_PID)"
echo "Laat dit venster open. Sluiten = server stoppen."
wait $SERVER_PID
