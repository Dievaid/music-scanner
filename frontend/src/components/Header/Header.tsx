import type { ReactNode } from 'react';
import styles from './Header.module.css';

interface Props {
  appName: string;
  /** Left side, after the app name (e.g. the source picker). */
  status?: ReactNode;
  /** Right side (e.g. the mode switch). */
  actions?: ReactNode;
}

export function Header({ appName, status, actions }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.group}>
        <div className={styles.brand}>{appName}</div>
        {status}
      </div>
      <div className={styles.group}>{actions}</div>
    </header>
  );
}
