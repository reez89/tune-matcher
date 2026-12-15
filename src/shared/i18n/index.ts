import { de } from './de'
import { en, type Messages } from './en'
import { es } from './es'
import { it } from './it'

export type { Messages }

/** Lingue dell'interfaccia. Per aggiungerne una: nuovo catalogo + voce qui e in LANG_NAMES. */
export const MESSAGES = { en, de, es, it } satisfies Record<string, Messages>
export type Lang = keyof typeof MESSAGES
export const LANGS = Object.keys(MESSAGES) as Lang[]
export const LANG_NAMES: Record<Lang, string> = { en: 'English', de: 'Deutsch', es: 'Español', it: 'Italiano' }

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as string[]).includes(v)

/** Lingua scelta dall'utente, altrimenti la prima supportata tra quelle del sistema, altrimenti inglese. */
export function pickLang(saved: unknown, system: readonly string[]): Lang {
  if (isLang(saved)) return saved
  for (const tag of system) {
    const base = tag.toLowerCase().split(/[-_]/)[0]
    if (isLang(base)) return base
  }
  return 'en'
}
