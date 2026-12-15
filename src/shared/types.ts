export type CamelotKey = `${number}${'A'|'B'}`; // "1A".."12B"
export interface Track { id: string /*abs path*/; path: string; title: string; artist: string; bpm: number|null; key: CamelotKey|null; durationSec: number|null; genre: string|null; year: number|null; album: string|null; sourceId: string; }
export interface Match { track: Track; stars: 1|2|3; relation: 'same'|'relative'|'adjacent'|'boost'; factor: 0.5|1|2; stretchPct: number; }
export interface ScanResult { root: string; tracks: Track[]; skipped: { path: string; reason: string; sourceId: string }[]; }
/** Motivi noti per cui un file viene saltato; ogni altro valore è il messaggio del sistema operativo. */
export const SKIP_DRM = 'drm'
export const SKIP_UNRECOGNIZED = 'unrecognized'
/** Il main restituisce codici: i testi (tradotti) stanno in shared/i18n. */
export type ExportErrorCode = 'empty'|'inactive'|'unsafeTarget'|'failed'
export interface ExportResult { status: 'ok'|'conflict'|'error'; crates: string[]; m3u?: string; code?: ExportErrorCode; /** Messaggio tecnico non tradotto. */ detail?: string; }

/** 'acappella': il selezionato è la strumentale, la lista contiene acappella.
 *  'instrumental': il selezionato è l'acappella, la lista contiene strumentali. */
export type MatchMode = 'acappella' | 'instrumental'
export interface FindMatchesOptions { tolerance: number; energyBoost: boolean; mode?: MatchMode }

/** Una sorgente della libreria: cartella Musica di macOS, disco esterno o altra cartella. */
export interface Source { id: string; path: string; label: string; enabled: boolean; kind: 'appleMusic'|'folder'; }
/** Perché una cartella non si può aggiungere, e la sorgente con cui è in conflitto. */
export interface AddSourceError { code: 'duplicate'|'inside'|'contains'; source: Pick<Source, 'kind'|'label'>; }
export interface SourceStatus { id: string; available: boolean; trackCount: number; skippedCount: number; }
/** Unione delle sorgenti attive (abilitate e disponibili). */
export interface LibraryResult {
  tracks: Track[];
  skipped: { path: string; reason: string; sourceId: string }[];
  sources: SourceStatus[];
}
export interface ScanProgress { sourceId: string; label: string; done: number; total: number; }
/** Sorgente con la sua disponibilità (cartella esistente / disco collegato) al momento della lettura. */
export type SourceInfo = Source & { available: boolean }
/** Stato completo della Libreria: tutte le sorgenti + l'unione dei brani delle sorgenti attive. */
export interface LibraryState { sources: SourceInfo[]; library: LibraryResult; }
