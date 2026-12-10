import { useMemo } from 'react'
import { useDraggable } from '@dnd-kit/core'
import type { Match, MatchMode, Track } from '@shared/types'
import { KeyChip } from './KeyChip'
import { PlayButton } from './PlayButton'
import { filterMatches } from '../lib/matches'
import { FilterPopover } from './FilterPopover'
import { SourceDot, useSourceLabels } from './SourceDot'
import { activeFilterCount, applyMatchFilters, emptyFilters, yearLabel, type MatchFilters } from '../lib/matchFilters'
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
        <span className="match-title" title={m.track.title}><SourceDot id={m.track.sourceId} />{m.track.title || '—'}</span>
        <span className="match-artist muted" title={m.track.artist}>
          {m.track.artist || '—'}
          <span className="match-rel"> · {REL[m.relation]}{m.track.genre ? ` · ${m.track.genre}` : ''}</span>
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
  filters: MatchFilters
  onFilters: (f: MatchFilters) => void
  query: string
  onQuery: (q: string) => void
  inputRef: React.RefObject<HTMLInputElement>
  mode: MatchMode
  selected: Track | null
  matches: Match[]
  onSelect: (id: string) => void
  onAdd: (id: string) => void
}

export function MatchList({ filters, onFilters, query, onQuery, inputRef, mode, selected, matches, onSelect, onAdd }: Props): JSX.Element | null {
  const labels = useSourceLabels()
  const filtered = useMemo(() => applyMatchFilters(matches, filters), [matches, filters])
  const shown = useMemo(() => filterMatches(filtered, query), [filtered, query])
  const narrowed = query.trim() !== '' || activeFilterCount(filters) > 0
  const chips: { id: string; label: string; remove: () => void }[] = [
    ...filters.artists.map((a) => ({ id: `a:${a}`, label: a, remove: () => onFilters({ ...filters, artists: filters.artists.filter((x) => x !== a) }) })),
    ...filters.genres.map((g) => ({ id: `g:${g}`, label: g, remove: () => onFilters({ ...filters, genres: filters.genres.filter((x) => x !== g) }) })),
    ...filters.sources.map((s) => ({ id: `s:${s}`, label: labels.get(s) ?? s, remove: () => onFilters({ ...filters, sources: filters.sources.filter((x) => x !== s) }) })),
    ...(yearLabel(filters) ? [{ id: 'y', label: yearLabel(filters)!, remove: () => onFilters({ ...filters, yearFrom: null, yearTo: null }) }] : []),
    ...(filters.onlyTopStars ? [{ id: 's', label: '★★★', remove: () => onFilters({ ...filters, onlyTopStars: false }) }] : [])
  ]
  if (!selected) return null
  if (selected.key == null || selected.bpm == null)
    return <div className="matches-msg">Questo brano non ha chiave o BPM nei tag: analizzalo in Serato.</div>
  return (
    <div className="matches">
      <h3 className="matches-title">
        {mode === 'acappella' ? 'Acappella' : 'Strumentali'} compatibili ({narrowed ? `${shown.length} di ${matches.length}` : matches.length})
      </h3>
      <p className="matches-help">
        {mode === 'acappella'
          ? `Strumentale di «${selected.title}» + acappella del brano in lista`
          : `Acappella di «${selected.title}» + strumentale del brano in lista`}
      </p>
      <div className="match-toolbar">
      <div className="match-search">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          ref={inputRef}
          value={query}
          placeholder="Cerca nei compatibili…"
          aria-label="Cerca nei compatibili"
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.preventDefault()
              onQuery('')
            }
          }}
        />
        {query && (
          <button className="match-search-clear" onClick={() => onQuery('')} aria-label="Svuota ricerca">
            ✕
          </button>
        )}
      </div>
      <FilterPopover matches={matches} filters={filters} onChange={onFilters} />
      </div>
      {chips.length > 0 && (
        <div className="fchips">
          {chips.map((c) => (
            <button key={c.id} className="filter-chip" onClick={c.remove}>{c.label} ✕</button>
          ))}
        </div>
      )}
      {matches.length === 0 && <div className="matches-msg">Nessun brano compatibile con la tolleranza attuale.</div>}
      {matches.length > 0 && shown.length === 0 && (
        <div className="matches-msg">
          {query.trim() ? `Nessun compatibile corrisponde a «${query.trim()}»` : 'Nessun compatibile corrisponde ai filtri'}
          {query.trim() && activeFilterCount(filters) > 0 && ' con i filtri attivi'}{' '}
          {activeFilterCount(filters) > 0 && (
            <button className="fp-reset" onClick={() => onFilters(emptyFilters)}>Azzera filtri</button>
          )}
        </div>
      )}
      {shown.map((m) => (
        <MatchRow key={m.track.id} m={m} onSelect={onSelect} onAdd={onAdd} />
      ))}
    </div>
  )
}
