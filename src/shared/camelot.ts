import type { CamelotKey, Match } from './types'

type Relation = Match['relation']

// Nome musicale canonico (lettera maiuscola + #/b, "m" = minore) → Camelot.
const MUSICAL_TO_CAMELOT: Record<string, CamelotKey> = {}
const TABLE: [CamelotKey, string[]][] = [
  ['1A', ['Abm', 'G#m']], ['1B', ['B', 'Cb']],
  ['2A', ['Ebm', 'D#m']], ['2B', ['F#', 'Gb']],
  ['3A', ['Bbm', 'A#m']], ['3B', ['Db', 'C#']],
  ['4A', ['Fm']], ['4B', ['Ab', 'G#']],
  ['5A', ['Cm']], ['5B', ['Eb', 'D#']],
  ['6A', ['Gm']], ['6B', ['Bb', 'A#']],
  ['7A', ['Dm']], ['7B', ['F']],
  ['8A', ['Am']], ['8B', ['C']],
  ['9A', ['Em']], ['9B', ['G']],
  ['10A', ['Bm']], ['10B', ['D']],
  ['11A', ['F#m', 'Gbm']], ['11B', ['A']],
  ['12A', ['Dbm', 'C#m']], ['12B', ['E']]
]
for (const [camelot, names] of TABLE) for (const n of names) MUSICAL_TO_CAMELOT[n] = camelot

/** Normalizza una chiave (Camelot o musicale) in Camelot "1A".."12B", altrimenti null. */
export function normalizeKey(raw: string | null | undefined): CamelotKey | null {
  if (raw == null) return null
  const s = raw.trim()
  if (!s) return null

  const cam = /^0*(\d{1,2})\s*([abAB])$/.exec(s)
  if (cam) {
    const n = Number(cam[1])
    return n >= 1 && n <= 12 ? (`${n}${cam[2].toUpperCase()}` as CamelotKey) : null
  }

  const mus = /^([a-gA-G])\s*([#♯b♭]?)\s*([a-zA-Z]*)$/.exec(s)
  if (!mus) return null
  const note = mus[1].toUpperCase()
  const acc = mus[2] === '♯' ? '#' : mus[2] === '♭' ? 'b' : mus[2]
  const mode = mus[3].toLowerCase()
  let minor: boolean
  if (mode === '' || mode === 'maj' || mode === 'major') minor = false
  else if (mode === 'm' || mode === 'min' || mode === 'minor') minor = true
  else return null
  return MUSICAL_TO_CAMELOT[`${note}${acc}${minor ? 'm' : ''}`] ?? null
}

function parse(k: CamelotKey): { n: number; l: 'A' | 'B' } {
  return { n: parseInt(k, 10), l: k.endsWith('A') ? 'A' : 'B' }
}

/** Relazione armonica di b rispetto ad a. */
export function keyRelation(
  a: CamelotKey,
  b: CamelotKey,
  energyBoost: boolean
): { stars: 1 | 2 | 3; relation: Relation } | null {
  const pa = parse(a)
  const pb = parse(b)
  if (pa.n === pb.n) {
    return pa.l === pb.l ? { stars: 3, relation: 'same' } : { stars: 3, relation: 'relative' }
  }
  if (pa.l !== pb.l) return null
  const diff = (((pb.n - pa.n) % 12) + 12) % 12
  if (diff === 1 || diff === 11) return { stars: 2, relation: 'adjacent' }
  if (energyBoost && (diff === 2 || diff === 7)) return { stars: 1, relation: 'boost' }
  return null
}
