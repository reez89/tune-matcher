# Tune Matcher

App desktop per DJ: trova nella propria musica i brani adatti a un mashup (acappella sopra strumentale) per chiave Camelot e BPM, ed esporta playlist come crate Serato.

## Libreria

**Sorgente** (`Source`):
Una cartella di musica registrata dall'utente (la libreria dell'app Musica, un disco esterno o un'altra cartella). Può essere abilitata o disabilitata, ed è disponibile solo quando la cartella esiste e il disco è collegato.
_Avoid_: cartella, root, volume

**Sorgente attiva**:
Una **Sorgente** abilitata e disponibile. Solo le sorgenti attive contribuiscono alla **Libreria**.
_Avoid_: sorgente valida, sorgente online

**Brano** (`Track`):
Un file audio letto da una **Sorgente**, con i suoi tag (titolo, artista, BPM, chiave).
_Avoid_: traccia, file, canzone

**Brano attivo**:
Un **Brano** che appartiene a una **Sorgente attiva**. Solo i brani attivi si possono ascoltare in anteprima o esportare.

**Libreria** (`Library`):
L'unione dei **Brani** di tutte le **Sorgenti attive**.
_Avoid_: collezione, risultato della scansione

**Scansione** (`scan`):
La rilettura dal disco di una o più **Sorgenti** per aggiornare i loro **Brani**.
_Avoid_: analisi, refresh, import

**Snapshot**:
L'ultimo risultato salvato della **Scansione** di una **Sorgente**, usato per mostrare subito la **Libreria** all'avvio.
_Avoid_: cache (che è un'altra cosa)
