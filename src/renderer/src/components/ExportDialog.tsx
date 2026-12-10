import { useEffect, useRef, useState } from 'react'
import type { ExportResult } from '@shared/types'

type Phase = 'form' | 'busy' | 'conflict' | 'done'

export function ExportDialog({ initialName, ids, onClose }: { initialName: string; ids: string[]; onClose: () => void }): JSX.Element {
  const [name, setName] = useState(initialName)
  const [phase, setPhase] = useState<Phase>('form')
  const [result, setResult] = useState<ExportResult | null>(null)
  const [serato, setSerato] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void window.api.isSeratoRunning().then(setSerato).catch(() => setSerato(false))
    ref.current?.querySelector<HTMLElement>('input')?.focus()
  }, [])

  const run = async (overwrite: boolean): Promise<void> => {
    setPhase('busy')
    try {
      const r = await window.api.exportPlaylist(name.trim(), ids, overwrite)
      setResult(r)
      setPhase(r.status === 'conflict' ? 'conflict' : 'done')
    } catch (e) {
      setResult({ status: 'error', crates: [], message: e instanceof Error ? e.message : String(e) })
      setPhase('done')
    }
  }

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') return onClose()
    if (e.key !== 'Tab') return
    const f = Array.from(ref.current?.querySelectorAll<HTMLElement>('input,button:not(:disabled)') ?? [])
    if (f.length === 0) return
    const first = f[0]
    const last = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  const ok = phase === 'done' && result?.status === 'ok'
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" ref={ref} role="dialog" aria-modal="true" aria-label="Esporta in Serato" onKeyDown={onKeyDown}>
        <h2>Esporta in Serato</h2>
        {phase !== 'done' && (
          <>
            {serato && (
              <div className="warn">Serato è aperto: chiudilo prima di esportare, altrimenti potrebbe sovrascrivere la crate.</div>
            )}
            <label className="field">
              <span className="muted">Nome della crate</span>
              <input
                className="search"
                style={{ maxWidth: 'none', margin: 0 }}
                value={name}
                disabled={phase === 'busy'}
                onChange={(e) => { setName(e.target.value); if (phase === 'conflict') setPhase('form') }}
                onKeyDown={(e) => e.key === 'Enter' && phase === 'form' && name.trim() && void run(false)}
              />
            </label>
            {phase === 'conflict' && <div className="warn">Esiste già una crate con questo nome</div>}
          </>
        )}
        {ok && (
          <div>
            <p>Playlist esportata ({ids.length} brani).</p>
            <ul className="paths">
              {result!.crates.map((c) => <li key={c} className="mono">{c}</li>)}
              {result!.m3u && <li className="mono">{result!.m3u}</li>}
            </ul>
            <p className="muted">Riavvia Serato per vederla tra le crate.</p>
          </div>
        )}
        {phase === 'done' && !ok && <div className="error">{result?.message ?? 'Esportazione non riuscita'}</div>}
        <div className="modal-actions">
          {phase === 'conflict' ? (
            <>
              <button className="btn" onClick={() => setPhase('form')}>Cambia nome</button>
              <button className="btn btn-primary" onClick={() => void run(true)}>Sovrascrivi</button>
            </>
          ) : phase === 'done' ? (
            <button className="btn btn-primary" onClick={onClose}>Chiudi</button>
          ) : (
            <>
              <button className="btn" onClick={onClose}>Annulla</button>
              <button className="btn btn-primary" disabled={phase === 'busy' || !name.trim()} onClick={() => void run(false)}>
                {phase === 'busy' ? 'Esporto…' : 'Esporta'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
