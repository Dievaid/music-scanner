import type { AudioStatus } from '../../audio/useAudioFrame';
import { AVAILABLE_SOURCES, SOURCE_LABELS } from '../../audio/sources';
import type { AudioSourceKind } from '../../types';
import styles from './Header.module.css';

interface Props {
  value: AudioSourceKind;
  status: AudioStatus;
  onChange: (source: AudioSourceKind) => void;
}

const STATUS_TEXT: Record<AudioStatus, string> = {
  idle: 'IDLE',
  connecting: 'CONNECTING',
  live: 'LIVE',
  error: 'NO SIGNAL',
};

/** The "LIVE · SOURCE" pill from the design, with a native select for choosing the source. */
export function SourcePicker({ value, status, onChange }: Props) {
  return (
    <label className={styles.pill}>
      <span className={styles.dot} data-status={status} aria-hidden="true" />
      <span className={styles.pillStatus}>{STATUS_TEXT[status]} ·</span>
      <select
        className={styles.pillSelect}
        value={value}
        aria-label="Audio source"
        onChange={(e) => onChange(e.target.value as AudioSourceKind)}
      >
        {AVAILABLE_SOURCES.map((k) => (
          <option key={k} value={k}>
            {SOURCE_LABELS[k].toUpperCase()}
          </option>
        ))}
      </select>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </label>
  );
}
