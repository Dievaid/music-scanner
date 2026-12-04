import type { Palette, RecognitionConfig } from './types';

/** Design levers — the same tweaks the canvas exposed. */
export const config = {
  appName: 'Visualizer',
  palette: { accent: '#7CFFB2', accent2: '#FFB547' } satisfies Palette,
  /** Number of frequency bands / bars (24–128). */
  bandCount: 64,
  /** Gain applied to the analysed signal (0.3–1.2). */
  sensitivity: 0.8,
  /** Spectrum smoothing over time for live audio (0–0.95). */
  smoothing: 0.8,
  /** Song recognition and song-change detection. */
  recognition: {
    /** Backend endpoint (see backend/). Override with VITE_API_URL. */
    url: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/recognize',
    bufferSec: 10,
    firstClipSec: 3,
    searchClipSec: 8,
    searchRetrySec: 2.5,
    maxSearchAttempts: 6,
    trackClipSec: 6,
    trackIntervalSec: 15,
    gap: { dropDb: 18, floorDb: -60, minGapSec: 0.7, resumeSec: 0.3, liftDb: -70, liftMinSec: 0.2 },
    change: { shapeDb: 6, levelJumpDb: 12, cooldownSec: 4 },
  } satisfies RecognitionConfig,
};
