import styles from './TrackPanel.module.css';

interface Props {
  left: number;
  right: number;
  color: string;
}

function Meter({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={styles.meterRow}>
      <span className={styles.meterLabel}>{label}</span>
      <div
        className={styles.meterTrack}
        role="meter"
        aria-label={`${label === 'L' ? 'Left' : 'Right'} channel level`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className={styles.meterFill} style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function LevelMeters({ left, right, color }: Props) {
  return (
    <div className={styles.meters}>
      <Meter label="L" value={left} color={color} />
      <Meter label="R" value={right} color={color} />
    </div>
  );
}
