import type { Track } from '@shared/types'
import { useT } from '../hooks/useLang'
import { KeyChip } from './KeyChip'
import { PlayButton } from './PlayButton'
import { formatBpm } from '../lib/library'

export function formatDuration(sec: number | null): string {
  if (sec == null) return '—'
  const s = Math.round(sec)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function TrackDetail({ track }: { track: Track | null }): JSX.Element {
  const t = useT()
  if (!track) return <div className="detail detail-empty">{t.selectTrack}</div>
  return (
    <div className="detail">
      <div className="detail-titlerow">
        <PlayButton id={track.id} size="lg" />
        <div className="detail-title" title={track.title}>{track.title || '—'}</div>
      </div>
      <div className="muted detail-artist" title={track.artist}>{track.artist || '—'}</div>
      <div className="detail-meta">
        <KeyChip keyName={track.key} size="lg" />
        <span className="detail-bpm">{formatBpm(track.bpm)}<small> BPM</small></span>
        <span className="muted">{formatDuration(track.durationSec)}</span>
      </div>
    </div>
  )
}
