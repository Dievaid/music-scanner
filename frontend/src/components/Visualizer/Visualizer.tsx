import type { AudioFrame, Palette, VisualizerMode } from '../../types';
import { RadialSpectrum } from './RadialSpectrum';
import { SpectrumBars } from './SpectrumBars';
import { Waveform } from './Waveform';
import styles from './Visualizer.module.css';

interface Props {
  mode: VisualizerMode;
  frame: AudioFrame;
  palette: Palette;
  /** Shown over the panel, e.g. a permission error. */
  message?: string | null;
}

export function Visualizer({ mode, frame, palette, message }: Props) {
  return (
    <section className={styles.panel} role="img" aria-label={`Live audio visualization, ${mode} view`}>
      <div className={styles.canvas}>
        {mode === 'bars' && <SpectrumBars bands={frame.bands} palette={palette} />}
        {mode === 'wave' && <Waveform samples={frame.waveform} palette={palette} />}
        {mode === 'radial' && <RadialSpectrum bands={frame.bands} palette={palette} />}
      </div>
      {message && <p className={styles.message}>{message}</p>}
      {mode === 'bars' && (
        <div className={styles.axis} aria-hidden="true">
          <span>20 Hz</span>
          <span>630 Hz</span>
          <span>20 kHz</span>
        </div>
      )}
    </section>
  );
}
