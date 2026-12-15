import { LANG_NAMES, LANGS, type Lang } from '@shared/i18n'
import { useLang } from '../hooks/useLang'

export function LangSelect(): JSX.Element {
  const { lang, setLang, t } = useLang()
  return (
    <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t.language} title={t.language}>
      {LANGS.map((l) => (
        <option key={l} value={l} lang={l}>{LANG_NAMES[l]}</option>
      ))}
    </select>
  )
}
