# Tune Matcher

App desktop (macOS, Electron + React + TypeScript) che legge i tag Serato di una cartella, suggerisce brani mixabili (chiave Camelot + BPM) ed esporta playlist come crate Serato.

## Uso
```
./start.sh          # compila e avvia la versione di produzione
./start.sh --dev    # sviluppo con hot reload
npm test            # test (Vitest)
```
Richiede Node.js >= 20. `start.sh` installa le dipendenze se mancano.

Altri comandi: `npm run build`, `npm run typecheck`.
Con `TM_DEBUG=1` il processo main stampa gli errori/warning della console del renderer.

Spec e piano: `docs/superpowers/`.
