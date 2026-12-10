import { promises as fs } from 'fs'
import { isAbsolute, resolve, sep } from 'path'
import type { ScanResult } from '@shared/types'

/** root deve essere una stringa con percorso assoluto di una directory esistente. */
export async function assertRootDir(root: unknown): Promise<string> {
  if (typeof root !== 'string' || root.length === 0 || root.includes('\0') || !isAbsolute(root)) {
    throw new Error('Percorso non valido')
  }
  let st
  try {
    st = await fs.stat(root)
  } catch {
    throw new Error('La cartella non esiste')
  }
  if (!st.isDirectory()) throw new Error('Il percorso non è una cartella')
  return root
}

export function assertStringArray(v: unknown): string[] {
  if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) {
    throw new Error('Elenco di id non valido')
  }
  return v
}

export function assertString(v: unknown, label: string): string {
  if (typeof v !== 'string') throw new Error(`${label} non valido`)
  return v
}

export interface TrustedOrigins {
  /** URL del dev server (solo in sviluppo). */
  rendererUrl?: string
  /** file:// URL dell'index.html di produzione. */
  indexFileUrl: string
}

/** Vero solo se `url` è la pagina del renderer attesa (dev server per origin, prod per file esatto). */
export function isTrustedUrl(url: string | undefined | null, t: TrustedOrigins): boolean {
  if (!url) return false
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return false
  }
  if (t.rendererUrl) {
    try {
      return u.origin !== 'null' && u.origin === new URL(t.rendererUrl).origin
    } catch {
      return false
    }
  }
  return u.protocol === 'file:' && u.href.split(/[?#]/)[0] === t.indexFileUrl
}

/** Tiene solo i brani (e i file non letti) il cui percorso sta dentro `root`. */
export function filterToRoot(r: ScanResult, root: string): ScanResult {
  const base = resolve(root)
  const prefix = base.endsWith(sep) ? base : base + sep
  const inside = (p: string): boolean => resolve(p).startsWith(prefix)
  return { root, tracks: r.tracks.filter((t) => inside(t.path)), skipped: r.skipped.filter((x) => inside(x.path)) }
}
