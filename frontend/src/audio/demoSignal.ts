import type { AudioFrame } from '../types';
import { WAVEFORM_POINTS, bandHz, toDb } from './analysis';

/**
 * A synthetic, music-like frame for the `demo` source. Development builds only:
 * callers guard it with `import.meta.env.DEV`, so production bundles drop it.
 */
export function synthesize(tMs: number, bandCount: number, sensitivity: number): AudioFrame {
  const t = tMs / 60; // ~one step per 60 ms frame, matching the design prototype
  const beat = (t % 16) < 3 ? 1.25 : 1;
  const bands: number[] = new Array(bandCount);
  let peakI = 0;
  let sum = 0;
  for (let i = 0; i < bandCount; i++) {
    const f = i / bandCount;
    const env = 0.9 * Math.exp(-f * 1.6) + 0.18;
    const a = 0.5 + 0.5 * Math.sin(t * (0.22 + f * 0.5) + i * 1.7);
    const b = 0.5 + 0.5 * Math.sin(t * 0.11 + i * 0.6);
    bands[i] = Math.min(1, env * (0.35 + 0.65 * a * b) * beat * sensitivity * 1.25);
    sum += bands[i];
    if (bands[i] > bands[peakI]) peakI = i;
  }
  const level = sum / bandCount;

  const waveform: number[] = new Array(WAVEFORM_POINTS);
  for (let k = 0; k < WAVEFORM_POINTS; k++) {
    const v = Math.sin(k * 0.25 + t * 0.4) * 0.7 + Math.sin(k * 0.7 - t * 0.25) * 0.3;
    waveform[k] = v * (0.3 + level * 0.5);
  }

  return {
    bands,
    waveform,
    peakHz: bandHz(peakI, bandCount),
    levelDb: toDb(level),
    levelL: Math.min(1, Math.max(0.04, level * 1.3 + 0.06 * Math.sin(t * 0.7))),
    levelR: Math.min(1, Math.max(0.04, level * 1.3 + 0.06 * Math.cos(t * 0.5))),
  };
}
