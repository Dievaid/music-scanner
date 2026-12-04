import type { RecognitionStatus } from '../../types';
import styles from './Header.module.css';

interface Props {
  status: RecognitionStatus;
  /** Shown as a tooltip when status is `error`. */
  error?: string | null;
}

const STATUS_TEXT: Record<Exclude<RecognitionStatus, 'off'>, string> = {
  listening: 'LISTENING',
  identifying: 'IDENTIFYING',
  matched: 'MATCHED',
  'no-match': 'NO MATCH',
  error: 'ID OFFLINE',
};

/** Small pill showing what song recognition is doing. Hidden when recognition is off. */
export function RecognitionBadge({ status, error }: Props) {
  if (status === 'off') return null;
  return (
    <span
      className={[styles.pill, styles.badge].join(' ')}
      role="status"
      aria-live="polite"
      title={status === 'error' && error ? error : undefined}
    >
      <span className={styles.dot} data-status={status} aria-hidden="true" />
      {STATUS_TEXT[status]}
    </span>
  );
}
