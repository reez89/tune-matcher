import { useEffect, useMemo, useRef, useState } from 'react'
import type { Match } from '@shared/types'
import { useSourceLabels } from './SourceDot'
import { activeFilterCount, emptyFilters, facetOptions, type FacetOption, type MatchFilters } from '../lib/matchFilters'

function Facet({
  title, options, selected, onToggle
}: { title: string; options: FacetOption[]; selected: string[]; onToggle: (v: string) => void }): JSX.Element {
  const [q, setQ] = useState('')
  const sel = new Set(selected.map((s) => s.toLowerCase()))
  const present = new Set(options.map((o) => o.value.toLowerCase()))
  // Selezionati non più presenti per questo brano: in fondo, con conteggio 0.
  const all = [...options, ...selected.filter((s) => !present.has(s.toLowerCase())).map((value) => ({ value, count: 0 }))]
  const shown = all.filter((o) => o.value.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <section className="fp-section">
      <div className="fp-title">{title}</div>
      <input className="fp-input" placeholder={`Cerca ${title.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="fp-list">
        {shown.length === 0 && <div className="muted fp-none">Nessuna opzione</div>}
        {shown.map((o) => (
          <label key={o.value} className="fp-opt">
            <input type="checkbox" checked={sel.has(o.value.toLowerCase())} onChange={() => onToggle(o.value)} />
            <span className="fp-opt-name" title={o.value}>{o.value}</span>
            <span className="muted">{o.count}</span>
          </label>
        ))}
      </div>
    </section>
  )
}

const toNum = (s: string): number | null => (s.trim() && Number.isFinite(Number(s)) ? Math.round(Number(s)) : null)

interface Props {
  matches: Match[]
  filters: MatchFilters
  onChange: (f: MatchFilters) => void
}

export function FilterPopover({ matches, filters, onChange }: Props): JSX.Element {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const opts = useMemo(() => facetOptions(matches), [matches])
  const count = activeFilterCount(filters)
  const labels = useSourceLabels()

  const close = (): void => {
    setOpen(false)
    btnRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    popRef.current?.querySelector<HTMLElement>('input')?.focus()
    const onDown = (e: MouseEvent): void => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const toggle = (key: 'artists' | 'genres', v: string): void => {
    const has = filters[key].some((x) => x.toLowerCase() === v.toLowerCase())
    onChange({ ...filters, [key]: has ? filters[key].filter((x) => x.toLowerCase() !== v.toLowerCase()) : [...filters[key], v] })
  }

  return (
    <div className="fp">
      <button ref={btnRef} className={`btn fp-btn${count ? ' has' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden>
          <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />
        </svg>
        Filtri
        {count > 0 && <span className="fp-badge">{count}</span>}
      </button>
      {open && (
        <div className="fp-pop" ref={popRef} role="dialog" aria-label="Filtri compatibili">
          <Facet title="Artista" options={opts.artists} selected={filters.artists} onToggle={(v) => toggle('artists', v)} />
          <Facet title="Genere" options={opts.genres} selected={filters.genres} onToggle={(v) => toggle('genres', v)} />
          {labels.size > 1 && opts.sources.length > 0 && (
            <section className="fp-section">
              <div className="fp-title">Sorgente</div>
              {opts.sources.map((o) => (
                <label key={o.value} className="fp-opt">
                  <input
                    type="checkbox"
                    checked={filters.sources.includes(o.value)}
                    onChange={() =>
                      onChange({
                        ...filters,
                        sources: filters.sources.includes(o.value) ? filters.sources.filter((x) => x !== o.value) : [...filters.sources, o.value]
                      })
                    }
                  />
                  <span className="fp-opt-name">{labels.get(o.value) ?? o.value}</span>
                  <span className="muted">{o.count}</span>
                </label>
              ))}
            </section>
          )}
          <section className="fp-section">
            <div className="fp-title">Anno</div>
            <div className="fp-years">
              <input
                className="fp-input" type="number" inputMode="numeric" aria-label="Anno da"
                placeholder={opts.yearMin != null ? `Da ${opts.yearMin}` : 'Da'}
                value={filters.yearFrom ?? ''}
                onChange={(e) => onChange({ ...filters, yearFrom: toNum(e.target.value) })}
              />
              <input
                className="fp-input" type="number" inputMode="numeric" aria-label="Anno a"
                placeholder={opts.yearMax != null ? `A ${opts.yearMax}` : 'A'}
                value={filters.yearTo ?? ''}
                onChange={(e) => onChange({ ...filters, yearTo: toNum(e.target.value) })}
              />
            </div>
          </section>
          <label className="fp-opt fp-toggle">
            <input type="checkbox" checked={filters.onlyTopStars} onChange={(e) => onChange({ ...filters, onlyTopStars: e.target.checked })} />
            <span>Solo ★★★</span>
          </label>
          <div className="fp-foot">
            <button className="fp-reset" disabled={count === 0} onClick={() => onChange(emptyFilters)}>Azzera filtri</button>
            <button className="btn btn-primary" style={{ padding: '4px 14px' }} onClick={close}>Fatto</button>
          </div>
        </div>
      )}
    </div>
  )
}
