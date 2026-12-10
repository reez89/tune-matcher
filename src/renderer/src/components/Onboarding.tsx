export function Onboarding({ onChoose, error }: { onChoose: () => void; error?: string | null }): JSX.Element {
  return (
    <div className="onboarding">
      <h1>Scegli la cartella della tua musica</h1>
      <p>Leggiamo chiave e BPM dai tag di Serato. Nessun file viene modificato.</p>
      <button className="btn btn-primary" onClick={onChoose}>
        Scegli cartella
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
