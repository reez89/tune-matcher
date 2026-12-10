import { useState } from 'react'
import type { ScanResult } from '@shared/types'

export function SkippedBanner({ skipped }: { skipped: ScanResult['skipped'] }): JSX.Element | null {
  const [open, setOpen] = useState(false)
  if (skipped.length === 0) return null
  return (
    <div className="banner">
      <button className="banner-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        {skipped.length} file non letti <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <ul className="banner-list">
          {skipped.map((s) => (
            <li key={s.path}>
              <span className="mono">{s.path}</span> <span className="muted">— {s.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
