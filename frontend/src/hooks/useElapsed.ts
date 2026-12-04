import { useEffect, useState } from 'react';

/**
 * Seconds elapsed since mount (plus an offset), looping at `durationSec` (0 = never loop).
 * Changing `resetKey` restarts the clock from `startAt`.
 */
export function useElapsed(durationSec: number, startAt = 0, resetKey?: unknown): number {
  const [elapsed, setElapsed] = useState(startAt);
  useEffect(() => {
    setElapsed(Math.floor(startAt));
    const started = performance.now() - startAt * 1000;
    const id = window.setInterval(() => {
      const s = Math.floor((performance.now() - started) / 1000);
      setElapsed(durationSec > 0 ? s % durationSec : s);
    }, 250);
    return () => window.clearInterval(id);
  }, [durationSec, startAt, resetKey]);
  return elapsed;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
