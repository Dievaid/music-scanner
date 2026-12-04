import { useEffect, useRef, useState } from 'react';
import type { AudioFrame, AudioSourceKind } from '../types';
import { analyse, createBuffers, silentFrame, type AnalyserSet } from './analysis';
import { synthesize } from './demoSignal';
import { resumeOnGesture } from './resumeOnGesture';
import { openStream } from './sources';

export type AudioStatus = 'idle' | 'connecting' | 'live' | 'error';

interface Options {
  bandCount: number;
  sensitivity: number;
  /** 0..1, how much the spectrum is smoothed over time. */
  smoothing?: number;
}

/**
 * Connects to an audio source and returns a freshly analysed frame on every animation frame.
 * Nothing is routed to the speakers, so there is no feedback loop.
 */
export function useAudioFrame(source: AudioSourceKind, opts: Options) {
  const { bandCount, sensitivity, smoothing = 0.8 } = opts;
  const [frame, setFrame] = useState<AudioFrame>(() => silentFrame(bandCount));
  const [status, setStatus] = useState<AudioStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  /** The live MediaStream (null until connected), so other consumers such as recognition can tap it. */
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);

  // Keep tunables in refs so changing them doesn't reconnect the audio graph.
  const tune = useRef({ bandCount, sensitivity });
  tune.current = { bandCount, sensitivity };

  useEffect(() => {
    let raf = 0;
    let cancelled = false;
    let ctx: AudioContext | null = null;
    let stream: MediaStream | null = null;
    let stopResume: (() => void) | null = null;

    const loop = (read: (now: number) => AudioFrame) => {
      const tick = (now: number) => {
        if (cancelled) return;
        setFrame(read(now));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    setError(null);

    // Development-only synthesized signal: no stream, so recognition stays off.
    if (import.meta.env.DEV && source === 'demo') {
      setStatus('live');
      loop((now) => synthesize(now, tune.current.bandCount, tune.current.sensitivity));
      return () => {
        cancelled = true;
        cancelAnimationFrame(raf);
      };
    }
    if (source === 'demo') return; // unreachable in production: the picker doesn't offer it

    setStatus('connecting');
    openStream(source)
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        ctx = new AudioContext();
        stopResume = resumeOnGesture(ctx);
        const input = ctx.createMediaStreamSource(s);

        const main = ctx.createAnalyser();
        main.fftSize = 4096;
        main.smoothingTimeConstant = smoothing;
        const left = ctx.createAnalyser();
        const right = ctx.createAnalyser();
        left.fftSize = right.fftSize = 1024;
        const splitter = ctx.createChannelSplitter(2);

        input.connect(main);
        input.connect(splitter);
        splitter.connect(left, 0);
        splitter.connect(right, 1);

        const set: AnalyserSet = { main, left, right, sampleRate: ctx.sampleRate };
        const buffers = createBuffers(set);

        // If the user stops sharing from the browser UI, fall back to idle.
        s.getAudioTracks().forEach((t) =>
          t.addEventListener('ended', () => {
            if (cancelled) return;
            setStatus('idle');
            setLiveStream(null);
          }),
        );

        setStatus('live');
        setLiveStream(s);
        loop(() => analyse(set, buffers, tune.current.bandCount, tune.current.sensitivity));
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setError(e instanceof Error ? e.message : String(e));
        setFrame(silentFrame(tune.current.bandCount));
      });

    return () => {
      cancelled = true;
      setLiveStream(null);
      cancelAnimationFrame(raf);
      stopResume?.();
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
    };
  }, [source, smoothing]);

  return { frame, status, error, stream: liveStream };
}
