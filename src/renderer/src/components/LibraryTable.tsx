import { useEffect, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { CamelotKey, Track } from '@shared/types'
import { useT } from '../hooks/useLang'
import { KeyChip } from './KeyChip'
import { PlayButton } from './PlayButton'
import { SourceDot } from './SourceDot'
import { formatBpm, type SortBy, type SortDir } from '../lib/library'

interface Props {
  rows: Track[]
  total: number
  loading?: { done: number; total: number } | null
  selectedId: string | null
  onSelect: (id: string) => void
  onAdd: (id: string) => void
  sortBy: SortBy | null
  sortDir: SortDir
  onSort: (by: SortBy) => void
  keyFilter: CamelotKey | null
  onClearKeyFilter: () => void
}

const ROW_H = 30
const COLS: { by: SortBy; label: 'colTitle' | 'colArtist' | 'colBpm' | 'colKey'; cls: string }[] = [
  { by: 'title', label: 'colTitle', cls: 'c-title' },
  { by: 'artist', label: 'colArtist', cls: 'c-artist' },
  { by: 'bpm', label: 'colBpm', cls: 'c-bpm' },
  { by: 'key', label: 'colKey', cls: 'c-key' }
]

export function LibraryTable(p: Props): JSX.Element {
  const t = useT()
  const scrollRef = useRef<HTMLDivElement>(null)
  const virt = useVirtualizer({
    count: p.rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
    scrollPaddingStart: ROW_H
  })
  const idx = p.selectedId ? p.rows.findIndex((r) => r.id === p.selectedId) : -1

  useEffect(() => {
    if (idx >= 0) virt.scrollToIndex(idx, { align: 'auto' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.selectedId])

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    if (p.rows.length === 0) return
    const next = idx < 0 ? 0 : Math.min(p.rows.length - 1, Math.max(0, idx + (e.key === 'ArrowDown' ? 1 : -1)))
    p.onSelect(p.rows[next].id)
  }

  return (
    <div className="lib">
      {p.keyFilter && (
        <div className="lib-filter">
          <button className="filter-chip" onClick={p.onClearKeyFilter}>
            {t.keyFilter} <KeyChip keyName={p.keyFilter} /> ✕
          </button>
        </div>
      )}
      <div className="lib-scroll" ref={scrollRef} tabIndex={0} onKeyDown={onKeyDown}>
        <div className="lib-head">
          <span className="c-play" />
          {COLS.map((c) => (
            <button key={c.by} className={`${c.cls} lib-th`} onClick={() => p.onSort(c.by)}>
              {t[c.label]}
              {p.sortBy === c.by && <span className="sort-ind">{p.sortDir === 'asc' ? '▲' : '▼'}</span>}
            </button>
          ))}
        </div>
        {p.loading ? (
          <div className="lib-loading">
            <div>{p.loading.total > 0 ? `${t.loadingLibrary} ${p.loading.done}/${p.loading.total}` : t.findingFiles}</div>
            <div className="lib-loading-bar">
              <div style={{ width: p.loading.total > 0 ? `${(p.loading.done / p.loading.total) * 100}%` : '0%' }} />
            </div>
            <div className="muted lib-loading-note">
              {t.firstScanNote}
            </div>
          </div>
        ) : p.rows.length === 0 ? (
          <div className="lib-empty">{t.noTracksFound}</div>
        ) : (
          <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
            {virt.getVirtualItems().map((v) => {
              const r = p.rows[v.index]
              return (
                <div
                  key={r.id}
                  className={`lib-row${r.id === p.selectedId ? ' selected' : ''}`}
                  style={{ transform: `translateY(${v.start}px)`, height: ROW_H }}
                  onClick={() => p.onSelect(r.id)}
                  onDoubleClick={() => p.onAdd(r.id)}
                >
                  <span className="c-play cell"><PlayButton id={r.id} /></span>
                  <span className="c-title cell"><SourceDot id={r.sourceId} />{r.title || '—'}</span>
                  <span className="c-artist cell muted">{r.artist || '—'}</span>
                  <span className="c-bpm cell">{formatBpm(r.bpm)}</span>
                  <span className="c-key cell">
                    <KeyChip keyName={r.key} />
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div className="lib-count">
        {p.rows.length !== p.total ? t.trackCountOf(p.rows.length, p.total) : t.trackCount(p.total)}
      </div>
    </div>
  )
}
