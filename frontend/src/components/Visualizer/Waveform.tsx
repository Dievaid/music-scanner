import type { Palette } from '../../types';
import { CENTER_Y, PAD_X, VIEW_H, VIEW_W } from './geometry';

interface Props {
  samples: number[];
  palette: Palette;
}

function toPath(samples: number[], gain: number, shift: number): string {
  const n = samples.length;
  if (n === 0) return '';
  const width = VIEW_W - PAD_X * 2;
  let d = '';
  for (let k = 0; k < n; k++) {
    const x = PAD_X + (k / (n - 1)) * width;
    const env = Math.sin((k / (n - 1)) * Math.PI); // taper the ends to the center line
    const s = samples[(k + shift) % n];
    const y = CENTER_Y + s * env * gain;
    d += `${k ? ' L ' : 'M '}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/** Oscilloscope line with a softer echo behind it. */
export function Waveform({ samples, palette }: Props) {
  const gain = VIEW_H * 0.42;
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <line
        x1={PAD_X}
        y1={CENTER_Y}
        x2={VIEW_W - PAD_X}
        y2={CENTER_Y}
        stroke="var(--border)"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={toPath(samples, gain * 0.6, Math.floor(samples.length / 6))}
        fill="none"
        stroke={palette.accent2}
        strokeWidth={2}
        opacity={0.55}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={toPath(samples, gain, 0)}
        fill="none"
        stroke={palette.accent}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
