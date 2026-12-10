import { promises as fs } from 'fs'
import { join } from 'path'

/** Cartelle media dell'app Musica / iTunes, in ordine di priorità. */
export const APPLE_MUSIC_CANDIDATES = [
  ['Music', 'Music', 'Media.localized'],
  ['Music', 'Music', 'Media'],
  ['Music', 'iTunes', 'iTunes Media'],
  ['Music', 'iTunes', 'iTunes Music']
]

// Nota: una posizione personalizzata della libreria in com.apple.Music.plist è salvata come
// security-scoped bookmark binario ("media-folder-bookmark"): non decodificabile in modo semplice,
// quindi non viene usata.
export async function detectAppleMusicFolder(home: string): Promise<string | null> {
  for (const parts of APPLE_MUSIC_CANDIDATES) {
    const p = join(home, ...parts)
    try {
      if ((await fs.stat(p)).isDirectory()) return p
    } catch {
      /* prossimo candidato */
    }
  }
  return null
}
