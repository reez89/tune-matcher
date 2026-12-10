export type CamelotKey = `${number}${'A'|'B'}`; // "1A".."12B"
export interface Track { id: string /*abs path*/; path: string; title: string; artist: string; bpm: number|null; key: CamelotKey|null; durationSec: number|null; genre: string|null; year: number|null; album: string|null; }
export interface Match { track: Track; stars: 1|2|3; relation: 'same'|'relative'|'adjacent'|'boost'; factor: 0.5|1|2; stretchPct: number; }
export interface ScanResult { root: string; tracks: Track[]; skipped: { path: string; reason: string }[]; }
export interface ExportResult { status: 'ok'|'conflict'|'error'; crates: string[]; m3u?: string; message?: string; }

/** 'acappella': il selezionato è la strumentale, la lista contiene acappella.
 *  'instrumental': il selezionato è l'acappella, la lista contiene strumentali. */
export type MatchMode = 'acappella' | 'instrumental'
export interface FindMatchesOptions { tolerance: number; energyBoost: boolean; mode?: MatchMode }
