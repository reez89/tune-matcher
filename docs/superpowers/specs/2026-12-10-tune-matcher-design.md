# Tune Matcher — Design

**Perché:** un DJ vuole trovare velocemente nella propria libreria (già analizzata con Serato, chiavi salvate in notazione Camelot) i brani con cui fare un mashup: acappella di un altro brano sopra la strumentale del brano selezionato. E creare una playlist da avere in Serato.

## Obiettivi
- `./start.sh` installa le dipendenze se mancano e apre una finestra desktop (Electron).
- Scelta di una cartella, scansione ricorsiva (mp3, m4a, aac, flac, aiff, aif, wav). Lettura dai tag: titolo, artista, BPM, chiave, durata.
- Libreria con ricerca e ordinamento.
- Selezionando un brano: lista dei compatibili con punteggio. ★★★ = stessa chiave o relativa (8A↔8B); ★★ = ±1 sulla ruota, stessa lettera (8A↔7A/9A); interruttore opzionale "energy boost" (+2 e +7, stessa lettera) = ★. BPM entro ±6% (default, regolabile), considerando mezzo/doppio tempo. Mostra la % di stretch dell'acappella. Ordine: stelle desc, poi |stretch| asc.
- Ruota Camelot interattiva: brano selezionato evidenziato, compatibili accesi, clic su uno spicchio = filtro della libreria.
- Playlist costruita con drag & drop e riordinabile. Esportazione come crate Serato (.crate) più un .m3u di riserva.
- Si ricorda l'ultima cartella; cache della scansione per riaperture veloci.

## Non obiettivi
Analisi audio, separazione di stem, modifica dei tag, qualsiasi funzione online, anteprima audio.

## Anti-obiettivi
- Corrompere la libreria Serato: si scrivono solo file .crate nuovi; mai sovrascrivere senza conferma esplicita.
- Accessi a file fuori dalla cartella scelta, a parte le cartelle _Serato_ e quella dell'm3u.

## Vincoli
- Tutto locale, macOS.
- Chiavi in Camelot, ma si accetta anche la notazione musicale (Am, F#, "A minor", "08A", "8a").
- Destinazione della crate: brani sotto `/Volumes/<Disco>/` → `/Volumes/<Disco>/_Serato_/Subcrates/`, con percorsi relativi alla radice del volume. Altrimenti → `~/Music/_Serato_/Subcrates/`, con percorso assoluto senza "/" iniziale. Se la playlist contiene brani di volumi diversi, si scrive una crate con lo stesso nome in ciascun volume.
- Se Serato è aperto, avvisare prima dell'esportazione (Serato può sovrascrivere le crate).

## Approcci
A) Electron + React (Vite) + TypeScript + music-metadata — SCELTO: un solo linguaggio, rapido da fare.
B) Tauri + React — scartato: richiede Rust, più lento da sviluppare.
C) Python + pywebview — scartato: due linguaggi, avvio fragile.

## Design visivo
Tema scuro: sfondo #0E0F13, pannelli #171921, hover/selezione #1F222C, bordi #2A2E3A, testo #E8EAF0 / secondario #8A90A2, accento #3DDBD9.
Colori Camelot 1-12: #E5484D #F76B15 #F5A524 #D4D03A #8DD23A #3DCB6B #2BC4A8 #29B6E8 #3B82F6 #6366F1 #A855F7 #E855C4. B = colore pieno, A = più tenue.
Font Inter (bundled, non da CDN) con tabular-nums. Righe da 28-32px, header sticky.
Layout a 3 colonne: Libreria (tabella Titolo/Artista/BPM/Chiave, ricerca) | Brano selezionato (titolo, chiave e BPM grandi, ruota SVG a 2 anelli: esterno B, interno A; lista dei compatibili) | Playlist (drag & drop, conteggio e durata totale, pulsante "Esporta in Serato").

## Lasciato a chi costruisce
Librerie per drag & drop e per lo stato, formato della cache, struttura interna dei componenti.
