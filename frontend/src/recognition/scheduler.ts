import type { RecognitionConfig, RecognitionStatus } from '../types';
import { ChangeDetector } from './changeDetector';
import { createFeatureExtractor } from './features';
import { GapDetector } from './gapDetector';
import type { PcmTap } from './pcmTap';

/** What POST /recognize returns. */
export interface RecognizeResponse {
  found: boolean;
  song: string | null;
  artist: string | null;
  image: string | null;
  album: string | null;
  year: string | null;
  genre: string | null;
  offset: number | null;
}

export interface SchedulerCallbacks {
  /** Sends a clip to the backend. Must reject with an AbortError when `signal` aborts. */
  identify(samples: Float32Array, sampleRate: number, signal: AbortSignal): Promise<RecognizeResponse>;
  /** A match came back; `positionSec` is the playback position right now. */
  onMatch(res: RecognizeResponse, positionSec: number): void;
  onStatus(status: RecognitionStatus): void;
  onError(message: string | null): void;
  log(...args: unknown[]): void;
}

type Mode = 'searching' | 'tracking';

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
const MAX_BACKOFF_SEC = 60;

/**
 * Decides when to send which clip.
 *
 * - **searching** (after a gap, a needle drop / abrupt change, at start, or when a matched
 *   song stops matching): first attempt as soon as `firstClipSec` of new audio exists, then
 *   every `searchRetrySec` with longer clips, up to `maxSearchAttempts`.
 * - **tracking** (after a match): re-check every `trackIntervalSec` as a safety net for
 *   gapless transitions.
 *
 * Clips never reach back before the last song boundary, so the old song's tail can't
 * "re-confirm" it after a change.
 */
export class RecognitionScheduler {
  private mode: Mode = 'searching';
  /** Sample index where the current segment (song) started. */
  private segmentStart = 0;
  private attempts = 0;
  /** Set when a search ran out of attempts: keep the slow cadence until the next boundary. */
  private gaveUp = false;
  private nextAttemptAt = 0; // performance.now() ms
  private backoffSec = 0;
  private inflight: AbortController | null = null;
  private timer = 0;
  private stopped = false;
  private readonly gap: GapDetector;
  private readonly change: ChangeDetector;
  private readonly unsubscribe: () => void;
  private debugTimer = 0;

  constructor(
    private readonly tap: PcmTap,
    private readonly cfg: RecognitionConfig,
    private readonly cb: SchedulerCallbacks,
  ) {
    this.gap = new GapDetector(cfg.gap);
    this.change = new ChangeDetector(cfg.change, tap.sampleRate);
    const features = createFeatureExtractor(tap.sampleRate);

    this.unsubscribe = tap.onChunk((chunk, startSample) => {
      const dur = chunk.length / tap.sampleRate;
      const f = features(chunk);
      const threshold = this.gap.threshold;
      const g = this.gap.push(f.db, startSample, dur);
      if (g?.type === 'gap-start') {
        cb.log(`gap-start${g.lift ? ' (needle lift)' : ''}`, `${g.db.toFixed(1)} dB < ${g.threshold.toFixed(1)} dB`);
        this.onGapStart();
      } else if (g?.type === 'gap-end') {
        cb.log('gap-end', `resumed ${((this.tap.totalSamples - g.resumeSample) / tap.sampleRate).toFixed(2)} s ago`);
        this.boundary(g.resumeSample);
      }
      if (!this.gap.inGap && f.db >= threshold) {
        const c = this.change.push(f, startSample, dur);
        if (c) {
          cb.log('change', `shape ${c.shapeDb.toFixed(1)} dB, level jump ${c.levelJumpDb.toFixed(1)} dB`);
          this.boundary(c.changeSample);
        }
      }
    });

    // Periodic level readout to help tune thresholds (dev builds only log it).
    this.debugTimer = window.setInterval(() => {
      cb.log('levels', `quiet threshold ${this.gap.threshold.toFixed(1)} dB, peak change shape ${this.change.takePeak().toFixed(1)} dB`, `mode ${this.mode}`);
    }, 5000);

    cb.onStatus('listening');
    this.wake();
  }

  stop(): void {
    this.stopped = true;
    this.unsubscribe();
    window.clearTimeout(this.timer);
    window.clearInterval(this.debugTimer);
    this.inflight?.abort();
    this.inflight = null;
  }

  private onGapStart(): void {
    this.abortInflight();
    window.clearTimeout(this.timer);
    this.change.reset();
    this.cb.onStatus('listening');
  }

  /** A new song may have started at `sample`: search from there. */
  private boundary(sample: number): void {
    this.abortInflight();
    this.segmentStart = sample;
    this.mode = 'searching';
    this.attempts = 0;
    this.gaveUp = false;
    this.nextAttemptAt = 0;
    this.cb.onStatus('listening');
    this.wake();
  }

  private abortInflight(): void {
    this.inflight?.abort();
    this.inflight = null;
  }

  private schedule(ms: number): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.wake(), Math.max(0, ms));
  }

  private wake(): void {
    if (this.stopped || this.inflight || this.gap.inGap) return;
    const now = performance.now();
    if (this.nextAttemptAt > now) return this.schedule(this.nextAttemptAt - now);

    const sr = this.tap.sampleRate;
    const available = (this.tap.totalSamples - this.segmentStart) / sr;
    if (available < this.cfg.firstClipSec) {
      return this.schedule((this.cfg.firstClipSec - available) * 1000 + 20);
    }
    const clipSec = this.mode === 'searching' ? this.cfg.searchClipSec : this.cfg.trackClipSec;
    void this.attempt(Math.min(clipSec, available));
  }

  private async attempt(seconds: number): Promise<void> {
    const { samples, startSample } = this.tap.snapshot(seconds, this.segmentStart);
    const ctrl = new AbortController();
    this.inflight = ctrl;
    if (this.mode === 'searching') this.cb.onStatus('identifying');
    const t0 = performance.now();
    const clipLen = samples.length / this.tap.sampleRate;

    try {
      const res = await this.cb.identify(samples, this.tap.sampleRate, ctrl.signal);
      if (ctrl.signal.aborted || this.stopped) return;
      this.backoffSec = 0;
      this.cb.onError(null);
      const latency = ((performance.now() - t0) / 1000).toFixed(2);
      const now = performance.now();

      if (res.found) {
        const positionSec = (res.offset ?? 0) + (this.tap.totalSamples - startSample) / this.tap.sampleRate;
        this.cb.log(`[${this.mode}] match`, `${res.artist} – ${res.song}`, `clip ${clipLen.toFixed(1)} s, ${latency} s`);
        this.cb.onMatch(res, positionSec);
        this.cb.onStatus('matched');
        this.mode = 'tracking';
        this.attempts = 0;
        this.gaveUp = false;
        this.nextAttemptAt = now + this.cfg.trackIntervalSec * 1000;
        return;
      }

      this.cb.log(`[${this.mode}] no match`, `clip ${clipLen.toFixed(1)} s, ${latency} s`);
      if (this.mode === 'tracking' && !this.gaveUp) {
        // The matched song stopped matching: maybe a gapless transition. Search quickly,
        // keeping the old song on screen.
        this.mode = 'searching';
        this.attempts = 1;
        this.nextAttemptAt = now + this.cfg.searchRetrySec * 1000;
        this.cb.onStatus('identifying');
      } else if (this.mode === 'searching' && ++this.attempts < this.cfg.maxSearchAttempts) {
        this.nextAttemptAt = now + this.cfg.searchRetrySec * 1000;
      } else {
        this.mode = 'tracking';
        this.gaveUp = true;
        this.nextAttemptAt = now + this.cfg.trackIntervalSec * 1000;
        this.cb.onStatus('no-match');
      }
    } catch (e) {
      if (isAbort(e) || ctrl.signal.aborted || this.stopped) return;
      this.backoffSec = this.backoffSec ? Math.min(MAX_BACKOFF_SEC, this.backoffSec * 2) : 3;
      this.nextAttemptAt = performance.now() + this.backoffSec * 1000;
      const message = e instanceof Error ? e.message : String(e);
      this.cb.log('error', message, `retry in ${this.backoffSec} s`);
      this.cb.onError(message);
      this.cb.onStatus('error');
    } finally {
      if (this.inflight === ctrl) this.inflight = null;
      if (!ctrl.signal.aborted) this.wake();
    }
  }
}
