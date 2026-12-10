import { useEffect, useRef, useState } from 'react'
import type { LibraryResult } from '@shared/types'
import type { SourceInfo } from '../lib/boot'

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
          {p.sources.map((s) => (
            <div key={s.id} className="sp-row">
              <input type="checkbox" checked={s.enabled} onChange={(e) => p.onToggle(s.id, e.target.checked)} aria-label={`Attiva ${s.label}`} />
              <span className="sp-label">{s.label}</span>
            </div>
          ))}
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
