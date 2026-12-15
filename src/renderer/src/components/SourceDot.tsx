import { createContext, useContext } from 'react'
import { useT } from '../hooks/useLang'
import { sourceColor } from '../lib/sources'

/** sourceId → label. Con una sola sorgente gli indicatori non servono e restano nascosti. */
export const SourceLabelsContext = createContext<Map<string, string>>(new Map())
export const useSourceLabels = (): Map<string, string> => useContext(SourceLabelsContext)

export function SourceDot({ id }: { id: string }): JSX.Element | null {
  const t = useT()
  const labels = useSourceLabels()
  if (labels.size < 2) return null
  return <span className="src-dot" style={{ background: sourceColor(id) }} title={labels.get(id) ?? t.unknownSource} />
}
