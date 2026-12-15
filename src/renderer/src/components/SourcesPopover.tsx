import { useEffect, useRef, useState } from 'react'
import type { AddSourceError, LibraryResult } from '@shared/types'
import { useT } from '../hooks/useLang'
import type { SourceInfo } from '../lib/boot'
import { addSourceErrorText, sourceLabel } from '../lib/messages'
import { sourceIconKind, type SourceIconKind } from '../lib/sources'

function Icon({ kind }: { kind: SourceIconKind }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden className="sp-icon">
      {kind === 'music' ? (
        <path d="M9 3v11.3A3.5 3.5 0 1 0 11 17.5V8h8V3H9z" />
      ) : kind === 'disk' ? (
        <path d="M4 14h16v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5zm1.6-8h12.8l1.6 7H4l1.6-7zM17 17a1 1 0 1 0 0 .01z" />
      ) : (
        <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
      )}
    </svg>
  )
}

interface Props {
  sources: SourceInfo[]
  status: LibraryResult['sources']
  scanning: boolean
  onAdd: () => Promise<AddSourceError | null>
  onRemove: (id: string) => void
  onToggle: (id: string, enabled: boolean) => void
  onRescan: () => void
}

export function SourcesPopover(p: Props): JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [addError, setAddError] = useState<AddSourceError | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      const el = e.target as Node
      if (!popRef.current?.contains(el) && !btnRef.current?.contains(el)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="fp">
      <button ref={btnRef} className="btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        {t.sources} ({p.sources.length})
      </button>
      {open && (
        <div className="fp-pop sp-pop" ref={popRef} role="dialog" aria-label={t.sources}>
          {p.sources.length === 0 && <div className="muted">{t.noSources}</div>}
          {p.sources.map((s) => {
            const label = sourceLabel(s, t)
            const st = p.status.find((x) => x.id === s.id)
            return (
              <div key={s.id} className={`sp-row${s.available ? '' : ' unavailable'}`}>
                <Icon kind={sourceIconKind(s)} />
                <div className="sp-main" title={s.path}>
                  <span className="sp-label">{label}</span>
                  <span className="sp-path muted">{s.path}</span>
                  {!s.available && <span className="sp-warn">{t.unavailable}</span>}
                </div>
                <span className="muted sp-count">{st ? st.trackCount : '—'}</span>
                <input type="checkbox" checked={s.enabled} onChange={(e) => p.onToggle(s.id, e.target.checked)} aria-label={t.enableSource(label)} title={s.enabled ? t.disable : t.enable} />
                <button
                  className="pl-x sp-x"
                  aria-label={t.removeSourceNamed(label)}
                  title={t.removeSource}
                  onClick={() => window.confirm(t.confirmRemoveSource(label)) && p.onRemove(s.id)}
                >
                  ✕
                </button>
              </div>
            )
          })}
          {addError && <div className="error">{addSourceErrorText(addError, t)}</div>}
          <div className="fp-foot">
            <button className="fp-reset" onClick={async () => setAddError(await p.onAdd())}>+ {t.addFolder}</button>
            <button className="btn" disabled={p.scanning} onClick={p.onRescan}>{t.rescanAll}</button>
          </div>
        </div>
      )}
    </div>
  )
}
