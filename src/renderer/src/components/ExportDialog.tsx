import { useEffect, useRef, useState } from 'react'
import type { ExportResult } from '@shared/types'
import { useT } from '../hooks/useLang'
import { exportErrorText } from '../lib/messages'

type Phase = 'form' | 'busy' | 'conflict' | 'done'

export function ExportDialog({ initialName, ids, missing, onNamed, onClose }: { initialName: string; ids: string[]; missing: number; onNamed: (name: string) => void; onClose: () => void }): JSX.Element {
  const t = useT()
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
      // Playlist ancora senza nome: prende quello scelto qui.
      if (r.status === 'ok' && !initialName.trim()) onNamed(name.trim())
      setResult(r)
      setPhase(r.status === 'conflict' ? 'conflict' : 'done')
    } catch (e) {
      setResult({ status: 'error', crates: [], code: 'failed', detail: e instanceof Error ? e.message : String(e) })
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
      <div className="modal" ref={ref} role="dialog" aria-modal="true" aria-label={t.exportToSerato} onKeyDown={onKeyDown}>
        <h2>{t.exportToSerato}</h2>
        {phase !== 'done' && (
          <>
            {serato && (
              <div className="warn">{t.seratoRunning}</div>
            )}
            {missing > 0 && (
              <div className="warn">{t.exportMissing(missing, ids.length)}</div>
            )}
            <label className="field">
              <span className="muted">{t.crateName}</span>
              <input
                className="search"
                style={{ maxWidth: 'none', margin: 0 }}
                value={name}
                placeholder={t.playlistNameHint}
                aria-required="true"
                disabled={phase === 'busy'}
                onChange={(e) => { setName(e.target.value); if (phase === 'conflict') setPhase('form') }}
                onKeyDown={(e) => e.key === 'Enter' && phase === 'form' && name.trim() && void run(false)}
              />
            </label>
            {phase === 'conflict' && <div className="warn">{t.fileExists}</div>}
          </>
        )}
        {ok && (
          <div>
            <p>{t.exported(ids.length)}</p>
            <ul className="paths">
              {result!.crates.map((c) => <li key={c} className="mono">{c}</li>)}
              {result!.m3u && <li className="mono">{result!.m3u}</li>}
            </ul>
            <p className="muted">{t.restartSerato}</p>
          </div>
        )}
        {phase === 'done' && !ok && <div className="error">{exportErrorText(result ?? {}, t)}</div>}
        <div className="modal-actions">
          {phase === 'conflict' ? (
            <>
              <button className="btn" onClick={() => setPhase('form')}>{t.changeName}</button>
              <button className="btn btn-primary" onClick={() => void run(true)}>{t.overwrite}</button>
            </>
          ) : phase === 'done' ? (
            <button className="btn btn-primary" onClick={onClose}>{t.close}</button>
          ) : (
            <>
              <button className="btn" onClick={onClose}>{t.cancel}</button>
              <button className="btn btn-primary" disabled={phase === 'busy' || !name.trim()} onClick={() => void run(false)}>
                {phase === 'busy' ? t.exporting : t.export}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
