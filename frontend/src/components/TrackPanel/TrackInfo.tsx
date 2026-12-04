import type { Track } from '../../types';
import styles from './TrackPanel.module.css';

interface Props {
  track: Pick<Track, 'title' | 'artist' | 'album' | 'year'>;
}

export function TrackInfo({ track }: Props) {
  const albumLine = [track.album, track.year].filter(Boolean).join(' · ');
  return (
    <div className={styles.info}>
      <h1 className={styles.title}>{track.title}</h1>
      <div className={styles.artist}>{track.artist}</div>
      {albumLine && <div className={styles.album}>{albumLine}</div>}
    </div>
  );
}
