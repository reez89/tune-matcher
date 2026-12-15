import { useT } from '../hooks/useLang'
import { LangSelect } from './LangSelect'

export function Onboarding({ onChoose, error, onUseAppleMusic }: { onChoose: () => void; error?: string | null; onUseAppleMusic?: (() => void) | null }): JSX.Element {
  const t = useT()
  return (
    <div className="onboarding">
      <h1>{t.onboardingTitle}</h1>
      <p>{t.onboardingText}</p>
      <button className="btn btn-primary" onClick={onChoose}>
        {t.addFolder}
      </button>
      {onUseAppleMusic && (
        <button className="btn" onClick={onUseAppleMusic}>
          {t.useAppleMusic}
        </button>
      )}
      {error && <p className="error">{error}</p>}
      <LangSelect />
    </div>
  )
}
