import type { AudioSourceKind } from '../types';

export const SOURCE_LABELS: Record<AudioSourceKind, string> = {
  mic: 'Microphone',
  system: 'Tab / system audio',
  demo: 'Demo signal (dev)',
};

/** Sources offered in the picker. The demo signal only exists in development builds. */
export const AVAILABLE_SOURCES: AudioSourceKind[] = import.meta.env.DEV
  ? ['mic', 'system', 'demo']
  : ['mic', 'system'];

/**
 * Opens a MediaStream for the chosen source.
 * `system` uses screen capture: the browser asks which tab or screen to share,
 * and the user must tick "share audio". Video tracks are stopped right away.
 */
export async function openStream(kind: Exclude<AudioSourceKind, 'demo'>): Promise<MediaStream> {
  if (kind === 'mic') {
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  stream.getVideoTracks().forEach((t) => t.stop());
  if (stream.getAudioTracks().length === 0) {
    throw new Error('No audio was shared. Pick a tab or screen and turn on "Share audio".');
  }
  return stream;
}
