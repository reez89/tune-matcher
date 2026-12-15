import { useEffect, useMemo, useRef, useState } from 'react'
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { PlayerContext, usePlayer } from './hooks/usePlayer'
import { PlayerBar } from './components/PlayerBar'
import { usePlaylist } from './hooks/usePlaylist'
import { resolvePlaylist } from './lib/playlist'
import { Playlist } from './components/Playlist'
import { ExportDialog } from './components/ExportDialog'
import type { AddSourceError, CamelotKey, MatchMode } from '@shared/types'
import { useLibrary } from './hooks/useLibrary'
import { useLang } from './hooks/useLang'
import { addSourceErrorText, sourceLabel } from './lib/messages'
import { SourceLabelsContext } from './components/SourceDot'
import { SourcesPopover } from './components/SourcesPopover'
import { TopBar } from './components/TopBar'
import { Onboarding } from './components/Onboarding'
import { SkippedBanner } from './components/SkippedBanner'
import { findMatches } from '@shared/match'
import { TrackDetail } from './components/TrackDetail'
import { CamelotWheel } from './components/CamelotWheel'
import { emptyFilters, type MatchFilters } from './lib/matchFilters'
import { MatchList } from './components/MatchList'
import { LibraryTable } from './components/LibraryTable'
import { filterTracks, sortTracks, type SortBy, type SortDir } from './lib/library'

export default function App(): JSX.Element {
  const { t } = useLang()
  const lib = useLibrary()
  const pl = usePlaylist()
  const player = usePlayer()
  const [exporting, setExporting] = useState(false)
  const [onboardingError, setOnboardingError] = useState<AddSourceError | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const [search, setSearch] = useState('')
  const [tolerance, setTolerance] = useState(0.06)
  const [matchFilters, setMatchFilters] = useState<MatchFilters>(emptyFilters)
  const [matchQuery, setMatchQuery] = useState('')
  const matchInputRef = useRef<HTMLInputElement>(null)
  const [energyBoost, setEnergyBoost] = useState(false)
  const [mode, setMode] = useState<MatchMode>(() =>
    localStorage.getItem('tune-matcher.mode') === 'instrumental' ? 'instrumental' : 'acappella'
  )
  useEffect(() => localStorage.setItem('tune-matcher.mode', mode), [mode])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
      setMode((m) => (m === 'acappella' ? 'instrumental' : 'acappella'))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [keyFilter, setKeyFilter] = useState<CamelotKey | null>(null)
  const [sortBy, setSortBy] = useState<SortBy | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const sourceLabels = useMemo(() => new Map(lib.sources.map((s) => [s.id, sourceLabel(s, t)])), [lib.sources, t])
  const tracks = lib.scan?.tracks
  const rows = useMemo(() => {
    const f = filterTracks(tracks ?? [], search, keyFilter)
    return sortBy ? sortTracks(f, sortBy, sortDir) : f
  }, [tracks, search, keyFilter, sortBy, sortDir])

  // Dopo una riscansiona, mantieni la selezione solo se il brano esiste ancora.
  useEffect(() => {
    if (tracks && selectedId && !tracks.some((t) => t.id === selectedId)) setSelectedId(null)
  }, [tracks, selectedId])

  const selected = useMemo(() => tracks?.find((t) => t.id === selectedId) ?? null, [tracks, selectedId])
  const matches = useMemo(
    () => (selected && tracks ? findMatches(selected, tracks, { tolerance, energyBoost, mode }) : []),
    [selected, tracks, tolerance, energyBoost, mode]
  )

  const byId = useMemo(() => new Map((tracks ?? []).map((t) => [t.id, t])), [tracks])
  const { tracks: plTracks, missing } = useMemo(() => resolvePlaylist(pl.ids, byId), [pl.ids, byId])
  const plMissing = tracks ? missing : 0 // prima del caricamento della libreria non si sa ancora
  const transition = useMemo(() => ({ tolerance, energyBoost }), [tolerance, energyBoost])

  // Se il brano in riproduzione non è più attivo (sorgente rimossa/disattivata, disco staccato), ferma il player.
  const { currentId, stop } = player
  useEffect(() => {
    if (tracks && currentId && !byId.has(currentId)) stop()
  }, [tracks, byId, currentId, stop])

  const sel = selected
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
      if (e.key === ' ') {
        if (el && el.tagName === 'BUTTON') return
        e.preventDefault()
        if (player.currentId) player.toggle(player.currentId)
        else if (sel) player.toggle(sel.id)
      } else if (e.key === '/') {
        if (matchInputRef.current) {
          e.preventDefault()
          matchInputRef.current.focus()
        }
      } else if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        player.skip(e.key === 'ArrowLeft' ? -10 : 10)
      } else if (e.key.toLowerCase() === 'p' && !e.shiftKey && sel) {
        if (player.currentId !== sel.id || !player.playing) player.toggle(sel.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player, sel])

  const onDragEnd = (e: DragEndEvent): void => {
    setDragging(null)
    const active = String(e.active.id)
    const over = e.over ? String(e.over.id) : null
    if (!over) return
    if (active.startsWith('match:')) {
      pl.add(active.slice(6))
      return
    }
    const from = pl.ids.indexOf(active)
    const to = pl.ids.indexOf(over)
    if (from >= 0 && to >= 0) pl.move(from, to)
  }

  const onSort = (by: SortBy): void => {
    if (sortBy === by) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else {
      setSortBy(by)
      setSortDir('asc')
    }
  }

  const libError = lib.error ? t.libraryError(lib.error) : null
  if (lib.booting) return <div className="app boot"><div className="brand brand-lg">Tune Matcher<span className="accent">.</span></div></div>
  if (lib.needsOnboarding)
    return (
      <Onboarding
        onChoose={async () => setOnboardingError(await lib.addSource())}
        error={onboardingError ? addSourceErrorText(onboardingError, t) : libError}
        onUseAppleMusic={lib.appleMusic ? lib.useAppleMusic : null}
      />
    )

  return (
    <PlayerContext.Provider value={player}>
    <SourceLabelsContext.Provider value={sourceLabels}>
    <div className="app">
      <TopBar
        sourcesControl={
          <SourcesPopover
            sources={lib.sources}
            status={lib.scan?.sources ?? []}
            scanning={lib.scanning}
            onAdd={lib.addSource}
            onRemove={(id) => void lib.removeSource(id)}
            onToggle={(id, en) => void lib.setSourceEnabled(id, en)}
            onRescan={() => void lib.rescan()}
          />
        }
        scanning={lib.scanning}
        refreshing={lib.refreshing}
        progress={lib.progress}
        progressLabel={sourceLabels.get(lib.progress.sourceId ?? '') ?? null}
        search={search}
        onSearch={setSearch}
        tolerance={tolerance}
        onTolerance={setTolerance}
        energyBoost={energyBoost}
        onEnergyBoost={setEnergyBoost}
        onRescan={lib.rescan}
      />
      {libError && <div className="banner error">{libError}</div>}
      {lib.scan && <SkippedBanner skipped={lib.scan.skipped} />}
      <DndContext sensors={sensors} onDragStart={(e) => setDragging(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
      <div className="layout">
        <section className="panel">
          <header className="panel-header">{t.library}</header>
          <LibraryTable
            rows={rows}
            total={tracks?.length ?? 0}
            loading={!lib.scan && lib.scanning ? lib.progress : null}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAdd={pl.add}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            keyFilter={keyFilter}
            onClearKeyFilter={() => setKeyFilter(null)}
          />
        </section>
        <section className="panel">
          <header className="panel-header">{t.track}</header>
          <div className="panel-body center-col">
            <div className="head-wrap">
              <div className="head">
                <div className="head-wheel">
                  <CamelotWheel
                    selectedKey={selected?.key ?? null}
                    selectedBpm={selected?.bpm ?? null}
                    energyBoost={energyBoost}
                    mode={mode}
                    activeFilter={keyFilter}
                    onKeyClick={(k) => setKeyFilter(keyFilter === k ? null : k)}
                  />
                </div>
                <TrackDetail track={selected} />
              </div>
            </div>
            <div className="segmented" role="group" aria-label={t.mode}>
              {(['acappella', 'instrumental'] as const).map((m) => (
                <button key={m} className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>
                  {m === 'acappella' ? t.matchingAcappellas : t.matchingInstrumentals}
                </button>
              ))}
            </div>
            <MatchList filters={matchFilters} onFilters={setMatchFilters} query={matchQuery} onQuery={setMatchQuery} inputRef={matchInputRef} mode={mode} selected={selected} matches={matches} onSelect={setSelectedId} onAdd={pl.add} />
          </div>
        </section>
        <section className="panel">
          <header className="panel-header">{t.playlist}</header>
          <Playlist
            name={pl.name}
            onRename={pl.rename}
            tracks={plTracks}
            missing={plMissing}
            transition={transition}
            onRemove={pl.remove}
            onClear={pl.clear}
            onExport={() => setExporting(true)}
          />
        </section>
      </div>
      <DragOverlay>
        {dragging?.startsWith('match:') ? (
          <div className="drag-ghost">{byId.get(dragging.slice(6))?.title ?? ''}</div>
        ) : null}
      </DragOverlay>
      </DndContext>
      <PlayerBar track={player.currentId ? byId.get(player.currentId) ?? null : null} />
      {exporting && (
        <ExportDialog initialName={pl.name} ids={plTracks.map((t) => t.id)} missing={plMissing} onNamed={pl.rename} onClose={() => setExporting(false)} />
      )}
    </div>
    </SourceLabelsContext.Provider>
    </PlayerContext.Provider>
  )
}
