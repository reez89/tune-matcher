import { useMemo } from 'react'
import type { CamelotKey, MatchMode } from '@shared/types'
import { keyRelation } from '@shared/camelot'
import { useT } from '../hooks/useLang'
import { keyColor, musicalName } from '../lib/camelotColors'
import { wheelSegments } from '../lib/wheel'

interface Props {
  selectedKey: CamelotKey | null
  selectedBpm: number | null
  energyBoost: boolean
  mode: MatchMode
  activeFilter: CamelotKey | null
  onKeyClick: (key: CamelotKey) => void
}

const C = 150
const segments = wheelSegments(C, C, 145, 100, 96, 58)

export function CamelotWheel({ selectedKey, selectedBpm, energyBoost, mode, activeFilter, onKeyClick }: Props): JSX.Element {
  const t = useT()
  const ordered = useMemo(
    () => [...segments].sort((a, b) => Number(a.key === selectedKey) - Number(b.key === selectedKey)),
    [selectedKey]
  )
  const opacityOf = (k: CamelotKey): number => {
    if (!selectedKey) return 0.6
    if (k === selectedKey) return 1
    const rel = mode === 'instrumental' ? keyRelation(k, selectedKey, energyBoost) : keyRelation(selectedKey, k, energyBoost)
    return rel ? 1 : 0.22
  }
  return (
    <svg className="wheel" viewBox="0 0 300 300" role="group" aria-label={t.wheel}>
      {ordered.map((s) => {
        const col = keyColor(s.key)
        const sel = s.key === selectedKey
        return (
          <g
            key={s.key}
            className={`wedge${sel ? ' sel' : ''}`}
            style={{ opacity: opacityOf(s.key) }}
            role="button"
            aria-label={`${s.key} · ${musicalName(s.key)}`}
            aria-pressed={activeFilter === s.key}
            onClick={() => onKeyClick(s.key)}
          >
            <title>{`${s.key} · ${musicalName(s.key)}`}</title>
            <path
              d={s.path}
              fill={col.bg}
              stroke={sel ? '#3DDBD9' : activeFilter === s.key ? '#E8EAF0' : 'none'}
              strokeWidth={sel ? 2.5 : 1.5}
              strokeLinejoin="round"
            />
            <text x={s.labelX} y={s.labelY} fill={col.fg} className="wedge-label">
              {s.key}
            </text>
          </g>
        )
      })}
      <circle cx={C} cy={C} r={52} fill="#171921" stroke="#2A2E3A" />
      <text x={C} y={C + 4} className="wheel-bpm">
        {selectedBpm != null ? Math.round(selectedBpm * 10) / 10 : '—'}
      </text>
      <text x={C} y={C + 22} className="wheel-bpm-label">
        BPM
      </text>
    </svg>
  )
}
