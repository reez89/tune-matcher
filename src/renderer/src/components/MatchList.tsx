import { useDraggable } from '@dnd-kit/core'
import type { Match, MatchMode, Track } from '@shared/types'
import { KeyChip } from './KeyChip'
import { PlayButton } from './PlayButton'
import { formatBpm } from '../lib/library'

const REL: Record<Match['relation'], string> = {
  same: 'stessa chiave',
  relative: 'relativa',
  adjacent: 'adiacente',
  boost: 'energy boost'
}

function stretchColor(pct: number): string {
  const a = Math.abs(pct)
  return a <= 3 ? '#3DCB6B' : a <= 6 ? '#F5A524' : '#E5484D'
}

export function formatStretch(pct: number): string {
  if (Math.abs(pct) < 0.05) return '0.0%'
  return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`
}


function MatchRow({ m, onSelect, onAdd }: { m: Match; onSelect: (id: string) => void; onAdd: (id: string) => void }): JSX.Element {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `match:${m.track.id}` })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className="match-row"
      style={{ opacity: isDragging ? 0.4 : 1 }}
      onClick={() => onSelect(m.track.id)}
    >
      <PlayButton id={m.track.id} />
      <span className="stars" aria-label={`${m.stars} stelle`}>
        {[1, 2, 3].map((i) => (
          <span key={i} style={{ color: i <= m.stars ? 'var(--accent)' : 'var(--border)' }}>★</span>
        ))}
      </span>
      <span className="match-names">
        <span className="match-title" title={m.track.title}>{m.track.title || '—'}</span>
        <span className="match-artist muted" title={m.track.artist}>
          {m.track.artist || '—'}
          <span className="match-rel"> · {REL[m.relation]}</span>
        </span>
      </span>
      <span className="match-key"><KeyChip keyName={m.track.key} /></span>
      <span className="match-bpm">{formatBpm(m.track.bpm)}</span>
      <span className="match-stretch" title="stretch dell'acappella" style={{ color: stretchColor(m.stretchPct) }}>
        {formatStretch(m.stretchPct)}
        {m.factor !== 1 && <span className="factor">{m.factor === 2 ? '×2' : '×½'}</span>}
      </span>
      <button
        className="add-btn"
        title="Aggiungi alla playlist"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          onAdd(m.track.id)
        }}
      >
        +
      </button>
    </div>
  )
}

interface Props {
  mode: MatchMode
  selected: Track | null
  matches: Match[]
  onSelect: (id: string) => void
  onAdd: (id: string) => void
}

export function MatchList({ mode, selected, matches, onSelect, onAdd }: Props): JSX.Element | null {
  if (!selected) return null
  if (selected.key == null || selected.bpm == null)
    return <div className="matches-msg">Questo brano non ha chiave o BPM nei tag: analizzalo in Serato.</div>
  return (
    <div className="matches">
      <h3 className="matches-title">
        {mode === 'acappella' ? 'Acappella' : 'Strumentali'} compatibili ({matches.length})
      </h3>
      <p className="matches-help">
        {mode === 'acappella'
          ? `Strumentale di «${selected.title}» + acappella del brano in lista`
          : `Acappella di «${selected.title}» + strumentale del brano in lista`}
      </p>
      {matches.length === 0 && <div className="matches-msg">Nessun brano compatibile con la tolleranza attuale.</div>}
      {matches.map((m) => (
        <MatchRow key={m.track.id} m={m} onSelect={onSelect} onAdd={onAdd} />
      ))}
    </div>
  )
}
