import type { CamelotKey } from '@shared/types'
import { keyColor } from '../lib/camelotColors'

export function KeyChip({ keyName, size = 'sm' }: { keyName: CamelotKey | null; size?: 'sm' | 'lg' }): JSX.Element {
  if (!keyName) return <span className={`key-chip key-chip-${size} key-chip-none`}>—</span>
  const { bg, fg } = keyColor(keyName)
  return (
    <span className={`key-chip key-chip-${size}`} style={{ background: bg, color: fg }}>
      {keyName}
    </span>
  )
}
