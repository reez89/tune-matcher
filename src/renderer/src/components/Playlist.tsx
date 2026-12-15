import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { Track } from '@shared/types'
import { useT } from '../hooks/useLang'
import { KeyChip } from './KeyChip'
import { PlayButton } from './PlayButton'
import { formatBpm } from '../lib/library'
import { formatTotal, totalDuration, transitionCompatible, type TransitionOptions } from '../lib/playlist'

interface Props {
  name: string
  onRename: (n: string) => void
  tracks: Track[]
  /** Brani in playlist ma non disponibili ora (sorgente disattivata o disco scollegato). */
  missing: number
  transition: TransitionOptions
  onRemove: (id: string) => void
  onClear: () => void
  onExport: () => void
}

function Row({ track, index, prev, transition: options, onRemove }: { track: Track; index: number; prev: Track | null; transition: TransitionOptions; onRemove: (id: string) => void }): JSX.Element {
  const t = useT()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: track.id })
  const ok = prev ? transitionCompatible(prev, track, options) : null
  return (
    <div
      ref={setNodeRef}
      className={`pl-row${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {ok !== null && (
        <span
          className="pl-dot"
          style={{ background: ok ? '#3DCB6B' : 'var(--border)' }}
          title={ok ? t.transitionOk : t.transitionBad}
        />
      )}
      <span className="pl-handle" {...attributes} {...listeners} aria-label={t.drag}>⋮⋮</span>
      <span className="pl-num muted">{index + 1}</span>
      <PlayButton id={track.id} />
      <span className="match-names">
        <span className="match-title">{track.title || '—'}</span>
        <span className="match-artist muted">{track.artist || '—'}</span>
      </span>
      <KeyChip keyName={track.key} />
      <span className="match-bpm">{formatBpm(track.bpm)}</span>
      <button className="pl-x" onClick={() => onRemove(track.id)} aria-label={t.remove}>✕</button>
    </div>
  )
}

export function Playlist({ name, onRename, tracks, missing, transition, onRemove, onClear, onExport }: Props): JSX.Element {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: 'playlist-drop' })
  return (
    <>
      <input className="pl-name" value={name} onChange={(e) => onRename(e.target.value)} placeholder={t.playlistNameHint} aria-label={t.playlistName} aria-required="true" />
      <div ref={setNodeRef} className={`pl-list${isOver ? ' over' : ''}`}>
        {tracks.length === 0 ? (
          <div className="lib-empty">{t.playlistEmpty}</div>
        ) : (
          <SortableContext items={tracks.map((x) => x.id)} strategy={verticalListSortingStrategy}>
            {tracks.map((x, i) => (
              <Row key={x.id} track={x} index={i} prev={i > 0 ? tracks[i - 1] : null} transition={transition} onRemove={onRemove} />
            ))}
          </SortableContext>
        )}
      </div>
      <div className="pl-footer">
        {missing > 0 && (
          <div className="warn">{t.missingTracks(missing)}</div>
        )}
        <div className="muted">
          {t.trackCount(tracks.length)} · {formatTotal(totalDuration(tracks))}
        </div>
        <div className="pl-actions">
          <button
            className="btn"
            disabled={tracks.length + missing === 0}
            onClick={() => window.confirm(t.confirmClear(missing)) && onClear()}
          >
            {t.clear}
          </button>
          <button className="btn btn-primary" disabled={tracks.length === 0} onClick={onExport}>
            {t.exportToSerato}
          </button>
        </div>
      </div>
    </>
  )
}
