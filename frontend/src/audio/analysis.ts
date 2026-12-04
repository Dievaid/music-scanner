import type { AudioFrame } from '../types';

export const MIN_HZ = 20;
export const MAX_HZ = 20000;
export const WAVEFORM_POINTS = 128;
const DB_FLOOR = -100;
const DB_CEIL = -25;

/** Center frequency of band `i` out of `count`, log-spaced from 20 Hz to 20 kHz. */
export function bandHz(i: number, count: number): number {
  return MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, i / Math.max(1, count - 1));
}

export function formatHz(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`;
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

export function toDb(linear: number): number {
  return 20 * Math.log10(Math.max(1e-5, linear));
}

/** Maps an RMS level to 0..1 for a meter (−60 dBFS → 0, 0 dBFS → 1). */
function meter(linear: number): number {
  return Math.min(1, Math.max(0, (toDb(linear) + 60) / 60));
}

export interface AnalyserSet {
  main: AnalyserNode;
  left: AnalyserNode;
  right: AnalyserNode;
  sampleRate: number;
}

export interface AnalysisBuffers {
  freq: Float32Array<ArrayBuffer>;
  time: Float32Array<ArrayBuffer>;
  timeL: Float32Array<ArrayBuffer>;
  timeR: Float32Array<ArrayBuffer>;
}

export function createBuffers(set: AnalyserSet): AnalysisBuffers {
  return {
    freq: new Float32Array(set.main.frequencyBinCount),
    time: new Float32Array(set.main.fftSize),
    timeL: new Float32Array(set.left.fftSize),
    timeR: new Float32Array(set.right.fftSize),
  };
}

/** Reads the analysers and reduces them to an AudioFrame. */
export function analyse(
  set: AnalyserSet,
  buf: AnalysisBuffers,
  bandCount: number,
  sensitivity: number,
): AudioFrame {
  set.main.getFloatFrequencyData(buf.freq);
  set.main.getFloatTimeDomainData(buf.time);
  set.left.getFloatTimeDomainData(buf.timeL);
  set.right.getFloatTimeDomainData(buf.timeR);

  const nyquist = set.sampleRate / 2;
  const binHz = nyquist / buf.freq.length;
  const top = Math.min(MAX_HZ, nyquist);

  const bands: number[] = new Array(bandCount);
  let peakI = 0;
  for (let i = 0; i < bandCount; i++) {
    const lo = MIN_HZ * Math.pow(top / MIN_HZ, i / bandCount);
    const hi = MIN_HZ * Math.pow(top / MIN_HZ, (i + 1) / bandCount);
    const b0 = Math.max(1, Math.floor(lo / binHz));
    const b1 = Math.max(b0, Math.min(buf.freq.length - 1, Math.ceil(hi / binHz)));
    let max = DB_FLOOR;
    for (let b = b0; b <= b1; b++) if (buf.freq[b] > max) max = buf.freq[b];
    const v = ((max - DB_FLOOR) / (DB_CEIL - DB_FLOOR)) * sensitivity;
    bands[i] = Math.min(1, Math.max(0, v));
    if (bands[i] > bands[peakI]) peakI = i;
  }

  const step = buf.time.length / WAVEFORM_POINTS;
  const waveform: number[] = new Array(WAVEFORM_POINTS);
  for (let k = 0; k < WAVEFORM_POINTS; k++) {
    waveform[k] = Math.max(-1, Math.min(1, buf.time[Math.floor(k * step)] * sensitivity * 1.5));
  }

  const l = rms(buf.timeL);
  let r = rms(buf.timeR);
  if (r === 0 && l > 0) r = l; // mono source: mirror left

  return {
    bands,
    waveform,
    peakHz: bandHz(peakI, bandCount),
    levelDb: toDb(rms(buf.time)),
    levelL: meter(l),
    levelR: meter(r),
  };
}

export function silentFrame(bandCount: number): AudioFrame {
  return {
    bands: new Array(bandCount).fill(0),
    waveform: new Array(WAVEFORM_POINTS).fill(0),
    peakHz: 0,
    levelDb: -Infinity,
    levelL: 0,
    levelR: 0,
  };
}
