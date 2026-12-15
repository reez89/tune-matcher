# Tune Matcher

[English](README.md) · **Italiano**

App desktop per macOS e Windows pensata per i DJ che fanno mashup. Scegli un brano dalla tua musica e Tune Matcher elenca quelli adatti per chiave e tempo, poi esporta la playlist come crate Serato.

Legge BPM e chiave che Serato (o un altro programma di analisi) ha già salvato nei tag dei file. Non analizza l'audio.

### Scarica

**[⬇ Windows](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-Windows.exe)** · **[⬇ macOS](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-macOS.dmg)**

Poi segui i [passi di installazione](#installazione).

> **Stato:** versione iniziale (0.1). Funziona su macOS e Windows. Su Windows l'esportazione delle crate è nuova e non è ancora stata controllata in Serato.

## Funzioni

- Trova i brani compatibili per chiave Camelot e BPM, anche a metà o doppio tempo, e mostra di quanto va stirata l'acappella
- Funziona nei due versi: cerca un'acappella per la tua strumentale, o una strumentale per la tua acappella. L'app non sa quali file sono acappelle: suggerisce tutti i brani adatti
- Legge più cartelle insieme: la libreria di Apple Music, i dischi esterni e qualsiasi altra cartella
- Filtra per chiave con una ruota Camelot cliccabile, e per artista, genere, anno e sorgente
- Riproduce i brani dentro l'app
- Costruisce una playlist e segnala quali brani vicini si mixano bene
- Esporta una crate Serato e un file `.m3u`
- Interfaccia in inglese, tedesco, spagnolo e italiano: segue la lingua del sistema e si può cambiare nell'app

Formati supportati: mp3, m4a, aac, flac, aiff, wav.

## Installazione

Scarica l'ultima versione per [Windows](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-Windows.exe) o [macOS](https://github.com/reez89/tune-matcher/releases/latest/download/Tune-Matcher-macOS.dmg). Non serve installare altro. Le versioni precedenti sono nella [pagina Releases](https://github.com/reez89/tune-matcher/releases).

L'app è gratuita e non è firmata con un certificato a pagamento, quindi alla prima apertura il computer mostra un avviso. Scaricala solo da questa pagina.

**Windows**

1. Apri `Tune-Matcher-Windows.exe`.
2. Se compare "PC protetto da Windows", clicca **Ulteriori informazioni** e poi **Esegui comunque**.
3. L'app si installa e si apre da sola. La ritrovi nel menu Start.

**Mac** (macOS 13 o successivo, Apple silicon o Intel)

1. Apri `Tune-Matcher-macOS.dmg` e trascina Tune Matcher in Applicazioni.
2. Apri Tune Matcher da Applicazioni. macOS la blocca: chiudi il messaggio senza spostare l'app nel Cestino.
3. Vai in **Impostazioni di Sistema → Privacy e sicurezza**, scorri in basso e clicca **Apri comunque** accanto a Tune Matcher, poi conferma.

Serve solo la prima volta che apri ogni versione.

## Primi passi

La prima scansione di una libreria grande può richiedere qualche minuto; le successive leggono solo i file nuovi o modificati.

I brani senza BPM o chiave nei tag compaiono nella libreria ma non vengono mai suggeriti. Analizzali prima in Serato.

## Come vengono valutati i brani

| Stelle | Chiave | Esempio da 8A |
|---|---|---|
| ★★★ | Stessa chiave, o la relativa maggiore/minore | 8A, 8B |
| ★★ | Un passo sulla ruota | 7A, 9A |
| ★ | Energy boost (facoltativo) | 10A, 3A |

Anche il tempo deve rientrare nella tolleranza che scegli: da ±2% a ±10%, 6% se non la cambi.

## Cosa scrive sul disco

I tuoi file audio non vengono mai modificati. L'esportazione di una playlist crea:

- una crate in `_Serato_/Subcrates`: nella radice del disco per i brani su un disco esterno o secondario, nella cartella `Music` del tuo utente per tutti gli altri
- un file `.m3u` in `Music/Tune Matcher`

I file esistenti vengono sostituiti solo se confermi. Chiudi Serato prima di esportare e **fai prima un backup della cartella `_Serato_`**.

Resta tutto sul tuo computer: l'app non ha funzioni online.

## Scorciatoie da tastiera

| Tasto | Azione |
|---|---|
| `Spazio` | Riproduce o mette in pausa |
| `P` | Riproduce il brano selezionato |
| `Maiusc` + `←` / `→` | Indietro o avanti di 10 secondi |
| `M` | Passa da acappelle a strumentali e viceversa |
| `/` | Cerca tra i compatibili |

## Sviluppo

Serve [Node.js](https://nodejs.org) 22.12 o successivo.

```sh
git clone https://github.com/reez89/tune-matcher.git
cd tune-matcher
npm install
npm run preview    # compila e apre l'app
npm run dev        # app con hot reload
npm test           # test (Vitest)
npm run typecheck
npm run build
```

Su macOS `./start.sh` installa le dipendenze, compila e apre l'app in un colpo solo.

Con `TM_DEBUG=1` il terminale mostra avvisi ed errori dell'interfaccia.

| Cartella | Contenuto |
|---|---|
| `src/shared` | Compatibilità di chiave e tempo e traduzioni, senza dipendenze da Electron |
| `src/main` | Libreria, scansione, esportazione delle crate |
| `src/renderer` | Interfaccia React |

### Installer e versioni

`npm run build:win` (su Windows) e `npm run build:mac` (su un Mac) creano l'installer in `dist`.

Per pubblicare una versione aggiorna `version` in `package.json` con `npm version <numero> --no-git-tag-version`, unisci la modifica a `main` e poi fai il push di un tag uguale, per esempio `v0.2.0`. GitHub crea i due installer, controlla che si aprano e li mette in una bozza di release, da provare e pubblicare a mano.

### Contribuire

Per aggiungere una lingua copia `src/shared/i18n/en.ts`, traducilo e registralo in `src/shared/i18n/index.ts`. `npm run typecheck` segnala le voci mancanti. Le correzioni di chi è madrelingua sono benvenute.

[GLOSSARY.md](GLOSSARY.md) spiega i termini del progetto. Alcuni test dipendono da percorsi e permessi di macOS, quindi su Windows qualcuno fallisce.

Segnalazioni e pull request sono benvenute, in italiano o in inglese.

## Licenza

[MIT](LICENSE). Tune Matcher è un progetto indipendente, non affiliato a Serato o Apple né approvato da loro. Serato e Apple Music sono marchi dei rispettivi proprietari.
