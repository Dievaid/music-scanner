import type { ReactNode } from 'react';
import styles from './TrackPanel.module.css';

export interface Stat {
  label: string;
  value: ReactNode;
  mono?: boolean;
  accent?: boolean;
}

export function StatsGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl className={styles.stats}>
      {stats.map((s) => (
        <div key={s.label} className={styles.stat}>
          <dt className={styles.statLabel}>{s.label}</dt>
          <dd
            className={[styles.statValue, s.mono && styles.mono, s.accent && styles.accent]
              .filter(Boolean)
              .join(' ')}
          >
            {s.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
