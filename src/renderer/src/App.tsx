import { useEffect, useMemo, useState } from 'react'
import type { CamelotKey } from '@shared/types'
import { useLibrary } from './hooks/useLibrary'
import { TopBar } from './components/TopBar'
import { Onboarding } from './components/Onboarding'
import { SkippedBanner } from './components/SkippedBanner'
import { LibraryTable } from './components/LibraryTable'
import { filterTracks, sortTracks, type SortBy, type SortDir } from './lib/library'

export default function App(): JSX.Element {
  const lib = useLibrary()
  const [search, setSearch] = useState('')
  const [tolerance, setTolerance] = useState(0.06)
  const [energyBoost, setEnergyBoost] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [keyFilter, setKeyFilter] = useState<CamelotKey | null>(null)
  const [sortBy, setSortBy] = useState<SortBy | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const tracks = lib.scan?.tracks
  const rows = useMemo(() => {
    const f = filterTracks(tracks ?? [], search, keyFilter)
    return sortBy ? sortTracks(f, sortBy, sortDir) : f
  }, [tracks, search, keyFilter, sortBy, sortDir])

  // Dopo una riscansiona, mantieni la selezione solo se il brano esiste ancora.
  useEffect(() => {
    if (tracks && selectedId && !tracks.some((t) => t.id === selectedId)) setSelectedId(null)
  }, [tracks, selectedId])

  const onSort = (by: SortBy): void => {
    if (sortBy === by) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else {
      setSortBy(by)
      setSortDir('asc')
    }
  }

  if (lib.booting) return <div className="app" />
  if (!lib.folder) return <Onboarding onChoose={lib.chooseFolder} error={lib.error} />

  return (
    <div className="app">
      <TopBar
        folder={lib.folder}
        scanning={lib.scanning}
        progress={lib.progress}
        search={search}
        onSearch={setSearch}
        tolerance={tolerance}
        onTolerance={setTolerance}
        energyBoost={energyBoost}
        onEnergyBoost={setEnergyBoost}
        onChooseFolder={lib.chooseFolder}
        onRescan={lib.rescan}
      />
      {lib.error && <div className="banner error">{lib.error}</div>}
      {lib.scan && <SkippedBanner skipped={lib.scan.skipped} />}
      <div className="layout">
        <section className="panel">
          <header className="panel-header">Libreria</header>
          <LibraryTable
            rows={rows}
            total={tracks?.length ?? 0}
            selectedId={selectedId}
            onSelect={setSelectedId}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            keyFilter={keyFilter}
            onClearKeyFilter={() => setKeyFilter(null)}
          />
        </section>
        {['Brano', 'Playlist'].map((t) => (
          <section className="panel" key={t}>
            <header className="panel-header">{t}</header>
            <div className="panel-body" />
          </section>
        ))}
      </div>
    </div>
  )
}
