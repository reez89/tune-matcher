import { useCallback, useEffect, useState } from 'react'
import { addId, moveId, removeId, restoreName, type PlaylistState } from '../lib/playlist'

const KEY = 'tune-matcher.playlist'

function load(): PlaylistState {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (p && typeof p.name === 'string' && Array.isArray(p.ids)) return { name: restoreName(p.name), ids: p.ids.filter((x: unknown) => typeof x === 'string') }
  } catch {
    /* ignora */
  }
  return { name: '', ids: [] }
}

export function usePlaylist() {
  const [state, setState] = useState<PlaylistState>(load)
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state])
  const add = useCallback((id: string) => setState((s) => ({ ...s, ids: addId(s.ids, id) })), [])
  const remove = useCallback((id: string) => setState((s) => ({ ...s, ids: removeId(s.ids, id) })), [])
  const move = useCallback((from: number, to: number) => setState((s) => ({ ...s, ids: moveId(s.ids, from, to) })), [])
  const clear = useCallback(() => setState((s) => ({ ...s, ids: [] })), [])
  const rename = useCallback((name: string) => setState((s) => ({ ...s, name })), [])
  return { ...state, add, remove, move, clear, rename }
}
