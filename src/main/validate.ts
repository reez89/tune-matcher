import { promises as fs } from 'fs'
import { isAbsolute } from 'path'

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
