#!/usr/bin/env bash
# Avvia Tune Matcher. Uso: ./start.sh [--dev]
# Default: compila e avvia la versione di produzione. --dev: sviluppo con HMR.
set -e
cd "$(dirname "$0")"

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  local major
  major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null) || return 1
  [ "$major" -ge 20 ]
}

# Se node manca o è troppo vecchio/rotto, prova le versioni installate con nvm.
if ! node_ok; then
  for d in $(ls -d "$HOME"/.nvm/versions/node/v* 2>/dev/null | sort -t. -k1.2,1n -k2,2n -k3,3n -r); do
    PATH="$d/bin:$PATH"
    if node_ok; then break; fi
  done
fi

if ! node_ok; then
  echo "Errore: serve Node.js >= 20 (https://nodejs.org). Installalo e riprova." >&2
  exit 1
fi

[ -d node_modules ] || { echo "Installo le dipendenze…"; npm install; }

if [ "$1" = "--dev" ]; then
  echo "Avvio Tune Matcher (sviluppo)…"
  exec npm run dev
fi

echo "Compilo l'app…"
npm run build || { echo "Errore: build fallita." >&2; exit 1; }
echo "Avvio Tune Matcher…"
exec npx electron-vite preview
