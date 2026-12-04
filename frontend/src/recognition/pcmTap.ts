import { resumeOnGesture } from '../audio/resumeOnGesture';

/**
 * An AudioWorklet that mixes its input down to mono and posts it to the main thread
 * in chunks. Inlined as a Blob URL so it needs no separate file or build step.
 */
const WORKLET_SOURCE = `
class PcmTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new Float32Array(4096);
    this.filled = 0;
  }
  process(inputs) {
    const channels = inputs[0];
    if (channels && channels.length > 0) {
      const n = channels[0].length;
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let c = 0; c < channels.length; c++) sum += channels[c][i];
        this.chunk[this.filled++] = sum / channels.length;
        if (this.filled === this.chunk.length) {
          this.port.postMessage(this.chunk, [this.chunk.buffer]);
          this.chunk = new Float32Array(4096);
          this.filled = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('pcm-tap', PcmTap);
`;

export interface Snapshot {
  samples: Float32Array;
  /** Sample-clock index of `samples[0]`. */
  startSample: number;
}

export type ChunkListener = (chunk: Float32Array, startSample: number) => void;

export interface PcmTap {
  sampleRate: number;
  /** Monotonic sample clock: total mono samples received so far. */
  readonly totalSamples: number;
  /**
   * The newest `seconds` of buffered audio, never reaching back before `sinceSample`
   * or past the ring buffer's capacity. Returns immediately: no waiting to record.
   */
  snapshot(seconds: number, sinceSample?: number): Snapshot;
  /** Called with every chunk (~85 ms) as it arrives. Returns an unsubscribe function. */
  onChunk(listener: ChunkListener): () => void;
  close(): void;
}

/**
 * Opens a separate AudioContext on `stream` that continuously keeps the last
 * `bufferSec` seconds of mono audio in a ring buffer.
 */
export async function openPcmTap(stream: MediaStream, bufferSec: number): Promise<PcmTap> {
  const ctx = new AudioContext();
  const url = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'text/javascript' }));
  try {
    await ctx.audioWorklet.addModule(url);
  } catch (e) {
    await ctx.close();
    throw e;
  } finally {
    URL.revokeObjectURL(url);
  }

  const input = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'pcm-tap');
  // The worklet must be pulled by the graph to run, so route it into a muted gain.
  // Only silence reaches the speakers: no playback, no feedback.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  input.connect(node);
  node.connect(mute);
  mute.connect(ctx.destination);
  const stopResume = resumeOnGesture(ctx);

  const capacity = Math.ceil(bufferSec * ctx.sampleRate);
  const ring = new Float32Array(capacity);
  let total = 0; // sample clock; the write position is total % capacity
  const listeners = new Set<ChunkListener>();

  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    const chunk = e.data;
    const start = total;
    let pos = total % capacity;
    let i = 0;
    while (i < chunk.length) {
      const n = Math.min(chunk.length - i, capacity - pos);
      ring.set(chunk.subarray(i, i + n), pos);
      i += n;
      pos = (pos + n) % capacity;
    }
    total += chunk.length;
    listeners.forEach((l) => l(chunk, start));
  };

  return {
    sampleRate: ctx.sampleRate,
    get totalSamples() {
      return total;
    },
    snapshot(seconds, sinceSample = 0) {
      const want = Math.round(seconds * ctx.sampleRate);
      const startSample = Math.max(total - want, sinceSample, total - capacity, 0);
      const out = new Float32Array(total - startSample);
      let pos = startSample % capacity;
      let o = 0;
      while (o < out.length) {
        const n = Math.min(out.length - o, capacity - pos);
        out.set(ring.subarray(pos, pos + n), o);
        o += n;
        pos = (pos + n) % capacity;
      }
      return { samples: out, startSample };
    },
    onChunk(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close() {
      listeners.clear();
      stopResume();
      node.port.onmessage = null;
      ctx.close();
    },
  };
}
