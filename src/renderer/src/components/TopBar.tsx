interface Props {
  folder: string
  scanning: boolean
  progress: { done: number; total: number }
  search: string
  onSearch: (v: string) => void
  tolerance: number
  onTolerance: (v: number) => void
  energyBoost: boolean
  onEnergyBoost: (v: boolean) => void
  onChooseFolder: () => void
  onRescan: () => void
}

export function TopBar(p: Props): JSX.Element {
  const base = p.folder.split(/[\\/]/).filter(Boolean).pop() ?? p.folder
  const pct = p.progress.total > 0 ? (p.progress.done / p.progress.total) * 100 : 0
  return (
    <header className="topbar">
      <div className="topbar-row">
        <div className="brand">
          Tune Matcher<span className="accent">.</span>
        </div>
        <button className="btn btn-ghost" onClick={p.onChooseFolder} title={p.folder}>
          📁 {base}
        </button>
        <button className="btn" onClick={p.onRescan} disabled={p.scanning}>
          Riscansiona
        </button>
        {p.scanning && (
          <span className="muted">
            Analisi {p.progress.done}/{p.progress.total}
          </span>
        )}
        <input
          className="search"
          type="search"
          placeholder="Cerca titolo o artista"
          value={p.search}
          onChange={(e) => p.onSearch(e.target.value)}
        />
        <label className="slider">
          <span>Tolleranza BPM ±{Math.round(p.tolerance * 100)}%</span>
          <input
            type="range"
            min={2}
            max={10}
            step={1}
            value={Math.round(p.tolerance * 100)}
            onChange={(e) => p.onTolerance(Number(e.target.value) / 100)}
          />
        </label>
        <label className="toggle">
          <input type="checkbox" checked={p.energyBoost} onChange={(e) => p.onEnergyBoost(e.target.checked)} />
          <span>Energy boost</span>
        </label>
      </div>
      <div className="progress" aria-hidden>
        {p.scanning && <div className="progress-bar" style={{ width: `${pct}%` }} />}
      </div>
    </header>
  )
}
