import type { Palette } from '../../types';
import { CENTER_Y, HOT_THRESHOLD, PAD_X, VIEW_H, VIEW_W } from './geometry';

interface Props {
  bands: number[];
  palette: Palette;
  gap?: number;
}

/** Mirrored bars around the center line, one per frequency band. */
export function SpectrumBars({ bands, palette, gap = 4 }: Props) {
  const n = bands.length;
  const width = VIEW_W - PAD_X * 2;
  const bw = (width - gap * (n - 1)) / n;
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
      {bands.map((a, i) => {
        const h = Math.max(6, a * (VIEW_H - 100));
        return (
          <rect
            key={i}
            x={PAD_X + i * (bw + gap)}
            y={CENTER_Y - h / 2}
            width={bw}
            height={h}
            rx={3}
            fill={a > HOT_THRESHOLD ? palette.accent2 : palette.accent}
          />
        );
      })}
    </svg>
  );
}
