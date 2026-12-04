import type { RecognitionConfig } from '../types';

export type GapEvent =
  | { type: 'gap-start'; db: number; threshold: number; lift: boolean }
  | { type: 'gap-end'; resumeSample: number };

/**
 * Finds quiet gaps between tracks (and lifted needles) from per-chunk levels.
 * "Quiet" is relative to a slow running average of the music level, so it copes with
 * surface noise and with records of different loudness.
 */
export class GapDetector {
  private musicDb: number | null = null;
  private quietSec = 0;
  private liftSec = 0;
  private loudSec = 0;
  private resumeSample = 0;
  inGap = false;

  constructor(private readonly cfg: RecognitionConfig['gap']) {}

  /** Current quiet threshold in dBFS. */
  get threshold(): number {
    return Math.max(this.cfg.floorDb, (this.musicDb ?? -30) - this.cfg.dropDb);
  }

  /** Feeds one chunk. Returns an event when a gap starts or ends. */
  push(db: number, startSample: number, durationSec: number): GapEvent | null {
    const threshold = this.threshold;

    if (db < threshold) {
      this.quietSec += durationSec;
      this.liftSec = db < this.cfg.liftDb ? this.liftSec + durationSec : 0;
      this.loudSec = 0;
      if (!this.inGap && (this.quietSec >= this.cfg.minGapSec || this.liftSec >= this.cfg.liftMinSec)) {
        this.inGap = true;
        return { type: 'gap-start', db, threshold, lift: this.liftSec >= this.cfg.liftMinSec };
      }
      return null;
    }

    // Sound: update the running music level (time constant ~10 s).
    const alpha = Math.min(1, durationSec / 10);
    this.musicDb = this.musicDb === null ? db : this.musicDb + alpha * (db - this.musicDb);
    this.quietSec = 0;
    this.liftSec = 0;

    if (this.inGap) {
      if (this.loudSec === 0) this.resumeSample = startSample;
      this.loudSec += durationSec;
      if (this.loudSec >= this.cfg.resumeSec) {
        this.inGap = false;
        this.loudSec = 0;
        return { type: 'gap-end', resumeSample: this.resumeSample };
      }
    }
    return null;
  }
}
