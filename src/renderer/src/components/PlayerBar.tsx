import { useRef } from 'react'
import type { Track } from '@shared/types'
import { useT } from '../hooks/useLang'
import { usePlayerCtx } from '../hooks/usePlayer'
import { formatTime, seekFromPointer } from '../lib/player'
import { KeyChip } from './KeyChip'

export function PlayerBar({ track }: { track: Track | null }): JSX.Element {
  const t = useT()
  const p = usePlayerCtx()
  const barRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const has = !!p.currentId
  const dur = p.duration || track?.durationSec || 0
  const pct = dur > 0 ? Math.min(100, (p.position / dur) * 100) : 0

  const seekAt = (clientX: number): void => {
    const r = barRef.current?.getBoundingClientRect()
    if (r) p.seek(seekFromPointer(clientX, r.left, r.width, dur))
  }

  return (
    <footer className="playerbar">
      <button
        className="play-main"
        disabled={!has}
        onClick={() => p.currentId && p.toggle(p.currentId)}
        aria-label={p.playing ? t.pause : t.play}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
          {p.playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l11-6.5z" />}
        </svg>
      </button>
      <button className="skip-btn" disabled={!has} onClick={() => p.skip(-10)} title={t.back10}>⟲10</button>
      <button className="skip-btn" disabled={!has} onClick={() => p.skip(10)} title={t.forward10}>10⟳</button>
      <div className="pb-info">
        {p.error ? (
          <span className="error">{t.playbackError}</span>
        ) : track ? (
          <>
            <span className="pb-text">
              <span className="match-title" title={track.title}>{track.title || '—'}</span>
              <span className="match-artist muted" title={track.artist}>{track.artist || '—'}</span>
            </span>
            <KeyChip keyName={track.key} />
          </>
        ) : (
          <span className="muted">{t.playerHint}</span>
        )}
      </div>
      <span className="pb-time">{formatTime(p.position)}</span>
      <div
        ref={barRef}
        className={`pb-bar${has ? '' : ' disabled'}`}
        role="slider"
        aria-label={t.position}
        aria-valuemin={0}
        aria-valuemax={Math.round(dur)}
        aria-valuenow={Math.round(p.position)}
        onPointerDown={(e) => {
          if (!has) return
          dragging.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          seekAt(e.clientX)
        }}
        onPointerMove={(e) => dragging.current && seekAt(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <div className="pb-fill" style={{ width: `${pct}%` }} />
        <div className="pb-thumb" style={{ left: `${pct}%` }} />
      </div>
      <span className="pb-time">{formatTime(dur)}</span>
      <input
        className="pb-vol"
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={p.volume}
        onChange={(e) => p.setVolume(Number(e.target.value))}
        aria-label={t.volume}
        title={t.volume}
      />
    </footer>
  )
}
