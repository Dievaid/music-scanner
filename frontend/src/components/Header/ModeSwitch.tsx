import type { VisualizerMode } from '../../types';
import styles from './Header.module.css';

const MODES: { id: VisualizerMode; label: string }[] = [
  { id: 'bars', label: 'Spectrum' },
  { id: 'wave', label: 'Wave' },
  { id: 'radial', label: 'Radial' },
];

interface Props {
  value: VisualizerMode;
  onChange: (mode: VisualizerMode) => void;
}

export function ModeSwitch({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="Visualizer style" className={styles.segmented}>
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          role="radio"
          aria-checked={value === m.id}
          className={value === m.id ? `${styles.segment} ${styles.segmentOn}` : styles.segment}
          onClick={() => onChange(m.id)}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
