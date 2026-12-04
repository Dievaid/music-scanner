import type { Palette } from '../../types';
import styles from './TrackPanel.module.css';

interface Props {
  src?: string;
  alt: string;
  palette: Palette;
}

/** Square album art; draws a placeholder pattern when no image is given. */
export function AlbumCover({ src, alt, palette }: Props) {
  return (
    <div className={styles.cover}>
      {src ? (
        <img src={src} alt={alt} className={styles.coverImg} />
      ) : (
        <>
          <svg viewBox="0 0 360 360" width="100%" height="100%" role="img" aria-label="No album cover">
            <circle cx="250" cy="120" r="150" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.35" />
            <circle cx="250" cy="120" r="110" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.5" />
            <circle cx="250" cy="120" r="70" fill="none" stroke={palette.accent2} strokeWidth="2" opacity="0.8" />
            <circle cx="250" cy="120" r="28" fill={palette.accent2} />
            <path d="M0 290 L360 250" stroke={palette.accent} strokeWidth="1" opacity="0.4" />
          </svg>
          <span className={styles.coverLabel}>NO COVER</span>
        </>
      )}
    </div>
  );
}
