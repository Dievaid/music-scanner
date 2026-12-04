import { formatHz } from '../../audio/analysis';
import { formatTime } from '../../hooks/useElapsed';
import type { AudioFrame, Palette, Track } from '../../types';
import { AlbumCover } from './AlbumCover';
import { LevelMeters } from './LevelMeters';
import { StatsGrid } from './StatsGrid';
import { TrackInfo } from './TrackInfo';
import styles from './TrackPanel.module.css';

interface Props {
  track: Track;
  elapsedSec: number;
  frame: AudioFrame;
  palette: Palette;
}

/** Left column: cover, track metadata, live readouts and L/R meters. */
export function TrackPanel({ track, elapsedSec, frame, palette }: Props) {
  const level = Number.isFinite(frame.levelDb) ? `${frame.levelDb.toFixed(1)} dB` : '— dB';
  const peak = frame.peakHz > 0 ? formatHz(frame.peakHz) : '—';
  // Recognised tracks have no known length (durationSec 0), so show the position only.
  const time =
    track.durationSec > 0
      ? `${formatTime(elapsedSec)} / ${formatTime(track.durationSec)}`
      : formatTime(elapsedSec);
  return (
    <aside className={styles.panel}>
      <AlbumCover src={track.coverUrl} alt={`${track.album || track.title} cover`} palette={palette} />
      <TrackInfo track={track} />
      <StatsGrid
        stats={[
          { label: 'TIME', value: time, mono: true },
          { label: 'GENRE', value: track.genre ?? '—' },
          { label: 'PEAK', value: peak, mono: true, accent: true },
          { label: 'LEVEL', value: level, mono: true },
        ]}
      />
      <LevelMeters left={frame.levelL} right={frame.levelR} color={palette.accent} />
    </aside>
  );
}
