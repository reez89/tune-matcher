import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { MESSAGES, pickLang, type Lang, type Messages } from '@shared/i18n'

const KEY = 'tune-matcher.lang'

interface LangValue { lang: Lang; setLang: (l: Lang) => void; t: Messages }

const LangContext = createContext<LangValue | null>(null)

/** Finché l'utente non sceglie una lingua si segue quella del sistema. */
export function LangProvider({ children }: { children: React.ReactNode }): JSX.Element {
  const [lang, setLangState] = useState<Lang>(() => pickLang(localStorage.getItem(KEY), navigator.languages))
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo<LangValue>(
    () => ({
      lang,
      t: MESSAGES[lang],
      setLang: (l) => {
        localStorage.setItem(KEY, l)
        setLangState(l)
      }
    }),
    [lang]
  )
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export function useLang(): LangValue {
  const v = useContext(LangContext)
  if (!v) throw new Error('LangProvider mancante')
  return v
}

export const useT = (): Messages => useLang().t
