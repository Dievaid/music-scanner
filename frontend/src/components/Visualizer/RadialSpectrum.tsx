import type { Palette } from '../../types';
import { CENTER_Y, HOT_THRESHOLD, VIEW_H, VIEW_W } from './geometry';

interface Props {
  bands: number[];
  palette: Palette;
}

/** Spokes radiating from a ring that breathes with the overall level. */
export function RadialSpectrum({ bands, palette }: Props) {
  const n = bands.length;
  const cx = VIEW_W / 2;
  const level = n ? bands.reduce((s, a) => s + a, 0) / n : 0;
  const coreR = 80 + level * 40;
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <circle cx={cx} cy={CENTER_Y} r={coreR} fill="none" stroke={palette.accent2} strokeWidth={3} />
      {bands.map((a, i) => {
        const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
        const r1 = coreR + 14;
        const r2 = r1 + 10 + a * 150;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        return (
          <line
            key={i}
            x1={cx + cos * r1}
            y1={CENTER_Y + sin * r1}
            x2={cx + cos * r2}
            y2={CENTER_Y + sin * r2}
            stroke={a > HOT_THRESHOLD ? palette.accent2 : palette.accent}
            strokeWidth={6}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
