import { useEffect, useState } from 'react';
import type { Recognition, RecognitionConfig, RecognitionStatus, Track } from '../types';
import { openPcmTap } from './pcmTap';
import { RecognitionScheduler, type RecognizeResponse } from './scheduler';
import { encodeWav } from './wav';

/** A re-match of the same song only moves the clock if it drifted by more than this. */
const DRIFT_TOLERANCE_SEC = 3;

const log: (...args: unknown[]) => void = import.meta.env.DEV
  ? (...args) => console.debug('[recognition]', ...args)
  : () => {};

function toTrack(r: RecognizeResponse): Track {
  return {
    title: r.song ?? 'Unknown title',
    artist: r.artist ?? 'Unknown artist',
    album: r.album ?? '',
    year: r.year ?? undefined,
    genre: r.genre ?? undefined,
    durationSec: 0, // Shazam does not report the track length.
    coverUrl: r.image ?? '',
  };
}

const sameSong = (a: Track, b: Track) =>
  a.title.toLowerCase() === b.title.toLowerCase() && a.artist.toLowerCase() === b.artist.toLowerCase();

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

/**
 * While `stream` is set, buffers audio continuously and identifies songs, reacting quickly
 * to song changes (gaps between tracks, needle lifts/drops, abrupt changes); see
 * RecognitionScheduler. The last good match stays on screen until a different song matches.
 */
export function useRecognition(stream: MediaStream | null, cfg: RecognitionConfig) {
  const [recognition, setRecognition] = useState<Recognition | null>(null);
  const [status, setStatus] = useState<RecognitionStatus>('off');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!stream) {
      setStatus('off');
      return;
    }
    let cancelled = false;
    let cleanup: (() => void) | null = null;

    openPcmTap(stream, cfg.bufferSec)
      .then((tap) => {
        if (cancelled) return tap.close();
        const scheduler = new RecognitionScheduler(tap, cfg, {
          async identify(samples, sampleRate, signal) {
            const form = new FormData();
            form.append('file', encodeWav(samples, sampleRate), 'clip.wav');
            const res = await fetch(cfg.url, { method: 'POST', body: form, signal });
            if (!res.ok) throw new Error(`Recognition server answered ${res.status}`);
            return (await res.json()) as RecognizeResponse;
          },
          onMatch(res, positionSec) {
            const track = toTrack(res);
            const measuredAt = performance.now();
            setRecognition((prev) => {
              if (prev && sameSong(prev.track, track)) {
                const expected = prev.positionSec + (measuredAt - prev.measuredAt) / 1000;
                if (Math.abs(expected - positionSec) <= DRIFT_TOLERANCE_SEC) return prev;
              }
              return { track, positionSec, measuredAt, seq: (prev?.seq ?? 0) + 1 };
            });
          },
          onStatus: setStatus,
          onError: setError,
          log,
        });
        cleanup = () => {
          scheduler.stop();
          tap.close();
        };
      })
      .catch((e: unknown) => {
        if (cancelled || isAbort(e)) return;
        setStatus('error');
        setError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [stream, cfg]);

  return { recognition, status, error };
}
