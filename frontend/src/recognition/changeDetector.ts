import type { RecognitionConfig } from '../types';
import type { ChunkFeatures } from './features';
import { toDb } from './features';

const RECENT_SEC = 1;
const REFERENCE_SEC = 3;

export interface ChangeEvent {
  type: 'change';
  /** Sample index where the new material starts (start of the recent window). */
  changeSample: number;
  shapeDb: number;
  levelJumpDb: number;
}

interface Entry {
  f: ChunkFeatures;
  startSample: number;
}

/** Power-average of dB values. */
function meanDb(values: number[]): number {
  let p = 0;
  for (const v of values) p += Math.pow(10, v / 10);
  return toDb(p / values.length);
}

/** Mean band spectrum (dB) of a run of entries, with the overall level removed (shape only). */
function shape(entries: Entry[]): Float32Array {
  const bands = entries[0].f.bandsDb.length;
  const out = new Float32Array(bands);
  for (let b = 0; b < bands; b++) out[b] = meanDb(entries.map((e) => e.f.bandsDb[b]));
  let mean = 0;
  for (let b = 0; b < bands; b++) mean += out[b];
  mean /= bands;
  for (let b = 0; b < bands; b++) out[b] -= mean;
  return out;
}

/** Mean absolute difference between two shapes, in dB. */
function shapeDistance(a: Float32Array, b: Float32Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
}

/**
 * Detects abrupt, sustained changes in sound (a needle dropped mid-song without a gap,
 * or a track skipped in a browser tab) by comparing the last ~1 s with the ~3 s before it.
 * It only fires when that reference window was itself steady, so normal changes inside
 * a song (a drum fill, verse → chorus) mostly don't count.
 */
export class ChangeDetector {
  private history: Entry[] = [];
  private lastChangeSample = -Infinity;
  /** Largest shape distance seen since the last call to `takePeak`, for debug logs. */
  private peak = 0;

  constructor(
    private readonly cfg: RecognitionConfig['change'],
    private readonly sampleRate: number,
  ) {}

  /** Forget history, e.g. during a gap: the next comparison starts from fresh material. */
  reset(): void {
    this.history = [];
  }

  takePeak(): number {
    const p = this.peak;
    this.peak = 0;
    return p;
  }

  push(f: ChunkFeatures, startSample: number, durationSec: number): ChangeEvent | null {
    const recentN = Math.max(1, Math.round(RECENT_SEC / durationSec));
    const refN = Math.max(2, Math.round(REFERENCE_SEC / durationSec));
    this.history.push({ f, startSample });
    if (this.history.length > recentN + refN) this.history.shift();
    if (this.history.length < recentN + refN) return null;

    const ref = this.history.slice(0, refN);
    const recent = this.history.slice(refN);
    const half = Math.floor(refN / 2);
    const refA = ref.slice(0, half);
    const refB = ref.slice(half);

    const dShape = shapeDistance(shape(ref), shape(recent));
    const refShapeSpread = shapeDistance(shape(refA), shape(refB));
    const levelJump = Math.abs(meanDb(recent.map((e) => e.f.db)) - meanDb(ref.map((e) => e.f.db)));
    const refLevelSpread = Math.abs(meanDb(refA.map((e) => e.f.db)) - meanDb(refB.map((e) => e.f.db)));
    this.peak = Math.max(this.peak, dShape);

    const shapeChanged = dShape > this.cfg.shapeDb && refShapeSpread < this.cfg.shapeDb * 0.6;
    const levelChanged = levelJump > this.cfg.levelJumpDb && refLevelSpread < this.cfg.levelJumpDb * 0.5;
    const changeSample = recent[0].startSample;
    const cooledDown = (changeSample - this.lastChangeSample) / this.sampleRate >= this.cfg.cooldownSec;

    if ((shapeChanged || levelChanged) && cooledDown) {
      this.lastChangeSample = changeSample;
      // Start over so the next reference window is built from the new material.
      this.history = [];
      return { type: 'change', changeSample, shapeDb: dShape, levelJumpDb: levelJump };
    }
    return null;
  }
}
