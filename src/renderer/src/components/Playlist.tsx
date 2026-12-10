import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { Track } from '@shared/types'
import { KeyChip } from './KeyChip'
import { PlayButton } from './PlayButton'
import { formatBpm } from '../lib/library'
import { formatTotal, totalDuration, transitionCompatible } from '../lib/playlist'

interface Props {
  name: string
  onRename: (n: string) => void
  tracks: Track[]
  onRemove: (id: string) => void
  onClear: () => void
  onExport: () => void
}

function Row({ track, index, prev, onRemove }: { track: Track; index: number; prev: Track | null; onRemove: (id: string) => void }): JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: track.id })
  const ok = prev ? transitionCompatible(prev, track) : null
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
          title={ok ? 'Transizione compatibile' : 'Transizione non compatibile'}
        />
      )}
      <span className="pl-handle" {...attributes} {...listeners} aria-label="Trascina">⋮⋮</span>
      <span className="pl-num muted">{index + 1}</span>
      <PlayButton id={track.id} />
      <span className="match-names">
        <span className="match-title">{track.title || '—'}</span>
        <span className="match-artist muted">{track.artist || '—'}</span>
      </span>
      <KeyChip keyName={track.key} />
      <span className="match-bpm">{formatBpm(track.bpm)}</span>
      <button className="pl-x" onClick={() => onRemove(track.id)} aria-label="Rimuovi">✕</button>
    </div>
  )
}

export function Playlist({ name, onRename, tracks, onRemove, onClear, onExport }: Props): JSX.Element {
  const { setNodeRef, isOver } = useDroppable({ id: 'playlist-drop' })
  return (
    <>
      <input className="pl-name" value={name} onChange={(e) => onRename(e.target.value)} aria-label="Nome playlist" />
      <div ref={setNodeRef} className={`pl-list${isOver ? ' over' : ''}`}>
        {tracks.length === 0 ? (
          <div className="lib-empty">Trascina qui i brani o premi + nei suggerimenti</div>
        ) : (
          <SortableContext items={tracks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            {tracks.map((t, i) => (
              <Row key={t.id} track={t} index={i} prev={i > 0 ? tracks[i - 1] : null} onRemove={onRemove} />
            ))}
          </SortableContext>
        )}
      </div>
      <div className="pl-footer">
        <div className="muted">
          {tracks.length} brani · {formatTotal(totalDuration(tracks))}
        </div>
        <div className="pl-actions">
          <button
            className="btn"
            disabled={tracks.length === 0}
            onClick={() => window.confirm('Svuotare la playlist?') && onClear()}
          >
            Svuota
          </button>
          <button className="btn btn-primary" disabled={tracks.length === 0} onClick={onExport}>
            Esporta in Serato
          </button>
        </div>
      </div>
    </>
  )
}
