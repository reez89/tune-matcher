import { useState } from 'react'
import type { CamelotKey } from '@shared/types'
import { useLibrary } from './hooks/useLibrary'
import { TopBar } from './components/TopBar'
import { Onboarding } from './components/Onboarding'
import { SkippedBanner } from './components/SkippedBanner'

export default function App(): JSX.Element {
  const lib = useLibrary()
  const [search, setSearch] = useState('')
  const [tolerance, setTolerance] = useState(0.06)
  const [energyBoost, setEnergyBoost] = useState(false)
  const [selectedId] = useState<string | null>(null)
  const [keyFilter] = useState<CamelotKey | null>(null)
  void selectedId
  void keyFilter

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
        {['Libreria', 'Brano', 'Playlist'].map((t) => (
          <section className="panel" key={t}>
            <header className="panel-header">{t}</header>
            <div className="panel-body" />
          </section>
        ))}
      </div>
    </div>
  )
}
