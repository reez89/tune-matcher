import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { audioUrl } from '@shared/audio'
import { clamp, skipPosition } from '../lib/player'

const VOL_KEY = 'tune-matcher.volume'

function loadVolume(): number {
  const v = Number(localStorage.getItem(VOL_KEY))
  return localStorage.getItem(VOL_KEY) != null && Number.isFinite(v) ? clamp(v, 0, 1) : 0.8
}

export function usePlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  if (!audioRef.current) {
    audioRef.current = new Audio()
    audioRef.current.preload = 'auto'
    audioRef.current.volume = loadVolume()
  }
  const audio = audioRef.current
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(() => audio.volume)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const syncDuration = (): void => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
    const on: [string, () => void][] = [
      ['play', () => setPlaying(true)],
      ['pause', () => setPlaying(false)],
      ['ended', () => { setPlaying(false); setPosition(0) }],
      ['timeupdate', () => setPosition(audio.currentTime)],
      ['durationchange', syncDuration],
      ['loadedmetadata', syncDuration],
      ['error', () => {
        if (!audio.getAttribute('src')) return
        setError('Impossibile riprodurre questo file')
        setPlaying(false)
        audio.pause()
      }]
    ]
    on.forEach(([e, h]) => audio.addEventListener(e, h))
    return () => {
      on.forEach(([e, h]) => audio.removeEventListener(e, h))
      audio.pause()
    }
  }, [audio])

  const toggle = useCallback(
    (id: string) => {
      if (id === currentId && audio.getAttribute('src') && !error) {
        if (audio.paused) void audio.play().catch(() => {})
        else audio.pause()
        return
      }
      setCurrentId(id)
      setError(null)
      setPosition(0)
      setDuration(0)
      audio.src = audioUrl(id)
      void audio.play().catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return
        setError('Impossibile riprodurre questo file')
        setPlaying(false)
      })
    },
    [audio, currentId, error]
  )

  const seek = useCallback((sec: number) => {
    audio.currentTime = clamp(sec, 0, Number.isFinite(audio.duration) ? audio.duration : sec)
    setPosition(audio.currentTime)
  }, [audio])

  const skip = useCallback((delta: number) => {
    if (!audio.getAttribute('src')) return
    seek(skipPosition(audio.currentTime, delta, Number.isFinite(audio.duration) ? audio.duration : 0))
  }, [audio, seek])

  const setVolume = useCallback((v: number) => {
    const c = clamp(v, 0, 1)
    audio.volume = c
    setVolumeState(c)
    localStorage.setItem(VOL_KEY, String(c))
  }, [audio])

  const stop = useCallback(() => {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    setCurrentId(null)
    setPlaying(false)
    setPosition(0)
    setDuration(0)
  }, [audio])

  return { currentId, playing, position, duration, volume, error, toggle, seek, skip, setVolume, stop }
}

export type Player = ReturnType<typeof usePlayer>
export const PlayerContext = createContext<Player | null>(null)
export function usePlayerCtx(): Player {
  const p = useContext(PlayerContext)
  if (!p) throw new Error('PlayerContext mancante')
  return p
}
