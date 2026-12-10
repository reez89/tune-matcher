import { useEffect, useRef, useState } from 'react'
import type { LibraryResult } from '@shared/types'
import type { SourceInfo } from '../lib/boot'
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
  onAdd: () => Promise<string | null>
  onRemove: (id: string) => void
  onToggle: (id: string, enabled: boolean) => void
  onRescan: () => void
}

export function SourcesPopover(p: Props): JSX.Element {
  const [open, setOpen] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false)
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
        Sorgenti ({p.sources.length})
      </button>
      {open && (
        <div className="fp-pop sp-pop" ref={popRef} role="dialog" aria-label="Sorgenti">
          {p.sources.length === 0 && <div className="muted">Nessuna sorgente</div>}
          {p.sources.map((s) => {
            const st = p.status.find((x) => x.id === s.id)
            return (
              <div key={s.id} className={`sp-row${s.available ? '' : ' unavailable'}`}>
                <Icon kind={sourceIconKind(s)} />
                <div className="sp-main" title={s.path}>
                  <span className="sp-label">{s.label}</span>
                  <span className="sp-path muted">{s.path}</span>
                  {!s.available && <span className="sp-warn">non disponibile</span>}
                </div>
                <span className="muted sp-count">{st ? st.trackCount : '—'}</span>
                <input type="checkbox" checked={s.enabled} onChange={(e) => p.onToggle(s.id, e.target.checked)} aria-label={`Attiva ${s.label}`} title={s.enabled ? 'Disattiva' : 'Attiva'} />
                <button
                  className="pl-x sp-x"
                  aria-label={`Rimuovi ${s.label}`}
                  title="Rimuovi sorgente"
                  onClick={() => window.confirm(`Rimuovere la sorgente «${s.label}»? I file non vengono toccati.`) && p.onRemove(s.id)}
                >
                  ✕
                </button>
              </div>
            )
          })}
          {addError && <div className="error">{addError}</div>}
          <div className="fp-foot">
            <button className="fp-reset" onClick={async () => setAddError(await p.onAdd())}>+ Aggiungi cartella</button>
            <button className="btn" disabled={p.scanning} onClick={p.onRescan}>Riscansiona tutto</button>
          </div>
        </div>
      )}
    </div>
  )
}
