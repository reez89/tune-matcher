import { useT } from '../hooks/useLang'
import { usePlayerCtx } from '../hooks/usePlayer'

export function PlayButton({ id, size = 'sm' }: { id: string; size?: 'sm' | 'lg' }): JSX.Element {
  const t = useT()
  const p = usePlayerCtx()
  const active = p.currentId === id
  const playing = active && p.playing
  const px = size === 'lg' ? 32 : 24
  return (
    <button
      className={`play-btn${active ? ' active' : ''}${size === 'lg' ? ' lg' : ''}`}
      style={{ width: px, height: px }}
      aria-label={playing ? t.pause : t.play}
      title={playing ? t.pause : t.preview}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); p.toggle(id) }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <svg viewBox="0 0 24 24" width={px * 0.6} height={px * 0.6} fill="currentColor" aria-hidden>
        {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l11-6.5z" />}
      </svg>
    </button>
  )
}
