/** Per-chunk features used by the gap and change detectors. */
export interface ChunkFeatures {
  /** RMS level in dBFS. */
  db: number;
  /** Energy per log-spaced band (80 Hz – 8 kHz), in dB. */
  bandsDb: Float32Array;
}

const FFT_SIZE = 1024;
const BAND_COUNT = 16;
const MIN_HZ = 80;
const MAX_HZ = 8000;

export const toDb = (power: number) => 10 * Math.log10(Math.max(power, 1e-12));

/** In-place iterative radix-2 FFT. `re.length` must be a power of two. */
function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/** Builds a feature extractor for a given sample rate (precomputes window and band bins). */
export function createFeatureExtractor(sampleRate: number) {
  const window = new Float32Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1));

  const binHz = sampleRate / FFT_SIZE;
  const edges: number[] = [];
  for (let b = 0; b <= BAND_COUNT; b++) {
    const hz = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, b / BAND_COUNT);
    edges.push(Math.max(1, Math.round(hz / binHz)));
  }

  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);

  return (chunk: Float32Array): ChunkFeatures => {
    let sum = 0;
    for (let i = 0; i < chunk.length; i++) sum += chunk[i] * chunk[i];
    const db = toDb(sum / chunk.length);

    // Spectrum of the newest FFT_SIZE samples of the chunk.
    const offset = Math.max(0, chunk.length - FFT_SIZE);
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = (chunk[offset + i] ?? 0) * window[i];
      im[i] = 0;
    }
    fft(re, im);

    const bandsDb = new Float32Array(BAND_COUNT);
    for (let b = 0; b < BAND_COUNT; b++) {
      const lo = edges[b];
      const hi = Math.max(lo + 1, edges[b + 1]);
      let e = 0;
      for (let k = lo; k < hi; k++) e += re[k] * re[k] + im[k] * im[k];
      bandsDb[b] = toDb(e / (hi - lo));
    }
    return { db, bandsDb };
  };
}
