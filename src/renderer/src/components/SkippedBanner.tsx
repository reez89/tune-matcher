import { useMemo, useState } from 'react'
import type { ScanResult } from '@shared/types'
import { useT } from '../hooks/useLang'
import { groupSkipped } from '../lib/skipped'

export function SkippedBanner({ skipped }: { skipped: ScanResult['skipped'] }): JSX.Element | null {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set())
  const groups = useMemo(() => groupSkipped(skipped, t), [skipped, t])
  if (skipped.length === 0) return null
  const toggle = (r: string): void =>
    setOpenGroups((s) => {
      const n = new Set(s)
      if (!n.delete(r)) n.add(r)
      return n
    })
  return (
    <div className="banner">
      <button className="banner-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        {t.unreadFiles(skipped.length)} <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="banner-groups">
          {groups.map((g) => (
            <div key={g.reason}>
              <button className="banner-toggle banner-group" onClick={() => toggle(g.reason)} aria-expanded={openGroups.has(g.reason)} title={g.detail}>
                {openGroups.has(g.reason) ? '▾' : '▸'} {g.label}
              </button>
              {openGroups.has(g.reason) && (
                <ul className="banner-list">
                  {g.items.map((s) => (
                    <li key={s.path}><span className="mono">{s.path}</span></li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
