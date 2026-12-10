# Tune Matcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App desktop locale che legge i tag Serato di una cartella, suggerisce brani mixabili (Camelot + BPM) ed esporta crate Serato.
**Architecture:** Electron main (scansione, cache, scrittura crate, IPC validato) + preload con contextBridge (`window.api`) + renderer React. La logica pura di compatibilità sta in `src/shared/` ed è testata con Vitest.
**Tech Stack:** electron-vite, Electron, React 18, TypeScript, music-metadata, Vitest, @dnd-kit/sortable, @fontsource/inter.
**Spec:** docs/superpowers/specs/2026-12-10-tune-matcher-design.md

## Global Constraints
- Node ≥ 20. TypeScript strict.
- BrowserWindow: contextIsolation true, nodeIntegration false, sandbox true, CSP restrittiva, nessun URL remoto, setWindowOpenHandler → deny.
- Tolleranza BPM di default 0.06. Energy boost di default OFF.
- Interfaccia in italiano.

## Shared types (`src/shared/types.ts`)
```ts
export type CamelotKey = `${number}${'A'|'B'}`; // "1A".."12B"
export interface Track { id: string /*abs path*/; path: string; title: string; artist: string; bpm: number|null; key: CamelotKey|null; durationSec: number|null; }
export interface Match { track: Track; stars: 1|2|3; relation: 'same'|'relative'|'adjacent'|'boost'; factor: 0.5|1|2; stretchPct: number; }
export interface ScanResult { root: string; tracks: Track[]; skipped: { path: string; reason: string }[]; }
export interface ExportResult { status: 'ok'|'conflict'|'error'; crates: string[]; m3u?: string; message?: string; }
```

## Review Focus
1. File senza tag di chiave o BPM → visibile in libreria con "—", escluso dai match, nessun crash (Task 2, 3).
2. File corrotto o cartella senza permessi → saltato e conteggiato in `skipped`, la scansione continua (Task 3).
3. Formati di chiave strani ("08A", "8a", "Am", "A minor", "F#m", "Gb", "", "xyz") → normalizzati o null (Task 2).
4. Nome di crate con "/", ":", "%%" oppure crate già esistente → nome ripulito / status 'conflict' senza scrivere (Task 4).
5. Percorsi con accenti/emoji (coppie surrogate UTF-16) → codificati correttamente nella crate (Task 4).

---

### Task 1: Scaffold (BE)
**Files:** package.json, electron.vite.config.ts, tsconfig*.json, src/main/index.ts, src/preload/index.ts, src/renderer/index.html, src/renderer/src/main.tsx, src/renderer/src/App.tsx, src/shared/types.ts, start.sh, vitest.config.ts, .gitignore, README.md
- [ ] Inizializza con electron-vite (template react-ts) o equivalente manuale. Aggiungi vitest, music-metadata, @fontsource/inter.
- [ ] BrowserWindow 1440x900, titolo "Tune Matcher", backgroundColor #0E0F13, con le opzioni di sicurezza dei Global Constraints.
- [ ] `start.sh` (eseguibile): controlla che Node ≥ 20 esista (altrimenti messaggio chiaro + exit 1), `npm install` se manca node_modules, poi `npm run dev`. Opzionale: `./start.sh --prod` esegue build + preview.
- [ ] Crea `src/shared/types.ts` come sopra. App.tsx mostra il layout vuoto a 3 colonne con il tema scuro.
- [ ] Un test di prova in Vitest passa con `npm test`.
- [ ] Commit "chore: scaffold electron+react app".

### Task 2: Compatibility core (BE, TDD) — `src/shared/camelot.ts`, `src/shared/bpm.ts`, `src/shared/match.ts`, tests in `src/shared/__tests__/`
**Produces:**
- `normalizeKey(raw: string|null|undefined): CamelotKey|null` — "08A"→"8A", "8a"→"8A", "Am"→"8A", "A minor"→"8A", "C"→"8B", "F#m"/"Gbm"→"11A", "Db"→"3B", "xyz"/""→null. Tabella musicale→Camelot standard (Abm=1A, B=1B, Ebm=2A, F#=2B … Am=8A, C=8B … Dbm/C#m=12A, E=12B).
- `keyRelation(a: CamelotKey, b: CamelotKey, energyBoost: boolean): {stars:1|2|3, relation}|null` — same/relative → 3; ±1 stessa lettera (12↔1 è circolare) → 2; se energyBoost, +2 o +7 stessa lettera (circolare) → 1; altrimenti null.
- `bpmFit(selected: number, other: number, tolerance=0.06): {factor:0.5|1|2, stretchPct:number}|null` — prova i fattori 1, 2, 0.5 su `other*factor`; sceglie quello con |stretch| minimo entro la tolleranza; stretchPct = (selected/(other*factor) - 1)*100, arrotondato a 1 decimale.
- `findMatches(selected: Track, library: Track[], opts:{tolerance:number; energyBoost:boolean}): Match[]` — esclude il brano selezionato e i brani con key/bpm null; ordina per stars desc, poi |stretchPct| asc.
**Test (con asserzioni):** keyRelation("12A","1A",false).stars===2; keyRelation("8A","8B",false).relation==='relative'; keyRelation("8A","10A",false)===null ma con true → stars 1; bpmFit(124,126)?.stretchPct===-1.6; bpmFit(140,70)?.factor===2; bpmFit(124,135)===null; findMatches esclude i brani con bpm null e quello selezionato; ordinamento verificato con 3 brani; tutti i casi di normalizeKey elencati sopra.
- [ ] Test rossi → implementazione → test verdi → commit "feat: compatibility engine".

### Task 3: Scanner, cache, IPC (BE) — `src/main/scanner.ts`, `src/main/store.ts`, `src/main/ipc.ts`, `src/preload/index.ts`
**Produces:** `scanFolder(root: string, onProgress?: (done:number,total:number)=>void): Promise<ScanResult>` — walk ricorsivo; salta file nascosti e "._*"; estensioni della spec; music-metadata `parseFile(p, {duration:false, skipCovers:true})`; bpm = common.bpm arrotondato a 0.1; key = normalizeKey(common.key); title di fallback = nome del file senza estensione; artist di fallback "". Errori per file → `skipped`. Cache JSON in `app.getPath('userData')/cache.json`, indicizzata per path+mtimeMs+size. Settings in `settings.json` (lastFolder).
API preload `window.api`: `pickFolder(): Promise<string|null>`, `getLastFolder(): Promise<string|null>`, `scan(root: string): Promise<ScanResult>`, `onScanProgress(cb:(done:number,total:number)=>void): () => void`, `exportPlaylist(name: string, trackIds: string[], overwrite: boolean): Promise<ExportResult>`, `isSeratoRunning(): Promise<boolean>`. Dichiarazione dei tipi in `src/preload/index.d.ts`.
Il main tiene in memoria la root scansionata. Gli id passati a exportPlaylist devono appartenere all'ultima ScanResult, altrimenti → error.
**Test:** scanFolder su una cartella temporanea con un mp3 taggato (TKEY "8A", TBPM "124", generato nel test con node-id3 o un fixture minimo committato), un file .mp3 corrotto e un .txt → 1 track con key "8A" e bpm 124, 1 skipped, il .txt ignorato.
- [ ] TDD → commit "feat: folder scanner + ipc".

### Task 4: Serato crate writer (BE) — `src/main/serato.ts`
Formato crate: sequenza di record `tag(4 byte ASCII) + length(uint32 BE) + payload`. Il file inizia con `vrsn` con payload UTF-16BE "1.0/Serato ScratchLive Crate". Per ogni brano: `otrk` il cui payload è un record `ptrk` con payload = percorso in UTF-16BE (senza "/" iniziale; per i volumi esterni relativo alla radice del volume).
**Produces:** `sanitizeCrateName(n:string): string` (rimuove / \ : * ? " < > | e "%%", trim, max 100 caratteri, vuoto → "Tune Matcher"); `encodeCrate(paths: string[]): Buffer`; `planCrates(absPaths: string[], home: string): {seratoDir:string; entries:string[]}[]` (raggruppa per volume); `exportPlaylist(name, tracks: Track[], overwrite, home): Promise<ExportResult>` → se un .crate esiste già e !overwrite → status 'conflict' senza scrivere nulla; crea Subcrates se manca; scrittura atomica (tmp + rename); m3u in `~/Music/Tune Matcher/<name>.m3u` (#EXTM3U, #EXTINF:dur,Artist - Title, percorso assoluto). `isSeratoRunning()` via `pgrep -if "Serato DJ"`.
**Test:** encodeCrate(["Users/x/a.mp3"]) inizia con i byte di "vrsn" e contiene "otrk"/"ptrk" con le lunghezze corrette; un percorso con "è" e "🎵" fa round-trip (decoder di test); planCrates con /Volumes/USB/a.mp3 + /Users/me/b.mp3 → 2 gruppi con le entry giuste; sanitizeCrateName("a/b%%c")==="abc"; conflict quando il file esiste.
- [ ] TDD → commit "feat: serato crate export".

### Task 5: Security hardening review (Security)
Verifica dei Global Constraints, CSP, validazione degli input IPC (tipi, path traversal, id fuori dalla scansione), nessun `shell.openExternal` con input arbitrario, dipendenze (`npm audit`). Correggere e committare.

### Task 6: UI (FE) — `src/renderer/src/**`
Componenti: LibraryTable (ricerca, ordinamento, virtualizzazione se >2000 righe, filtro chiave dalla ruota), TrackDetail, CamelotWheel (SVG a 24 spicchi, colori della spec), MatchList (stelle, chiave come chip colorato, BPM, stretch %, pulsante "+" per aggiungere), Playlist (@dnd-kit/sortable, trascinamento dalla libreria/compatibili, rimozione, totale), ExportDialog (nome, avviso se Serato è aperto, conferma di sovrascrittura su 'conflict', esito con i percorsi). Toggle energy boost e slider della tolleranza (2-10%, default 6). Onboarding vuoto: "Scegli la cartella della tua musica". Progress durante la scansione. Banner "N file non letti" espandibile. Usa solo `window.api` e i moduli di `src/shared`.

### Task 7: E2E checks (Controlli)
Crea una cartella fixture con 6-8 mp3 brevi taggati (ffmpeg `-metadata TKEY=… -metadata TBPM=…`), uno senza chiave, uno corrotto. Verifica: scansione, numeri dei match attesi, esportazione in una HOME temporanea, crate decodificata correttamente, `./start.sh` da zero.
