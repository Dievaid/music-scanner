export type VisualizerMode = 'bars' | 'wave' | 'radial';

/**
 * Where the audio comes from. `demo` is a synthesized signal (no permissions, no
 * recognition) offered in development builds only; see AVAILABLE_SOURCES.
 */
export type AudioSourceKind = 'mic' | 'system' | 'demo';

export interface Track {
  title: string;
  artist: string;
  album: string;
  year?: string | number;
  genre?: string;
  durationSec: number;
  /** URL of the album cover. Leave empty to show the placeholder artwork. */
  coverUrl?: string;
}

/** One analysed frame of audio, everything normalised for drawing. */
export interface AudioFrame {
  /** Log-spaced frequency bands, 20 Hz → 20 kHz, each 0..1. */
  bands: number[];
  /** Time-domain samples, each -1..1. */
  waveform: number[];
  /** Frequency of the loudest band, in Hz. */
  peakHz: number;
  /** Overall RMS level in dBFS. */
  levelDb: number;
  /** Per-channel level, 0..1. */
  levelL: number;
  levelR: number;
}

export interface Palette {
  accent: string;
  accent2: string;
}

/** State of song recognition. `off` means there is no live stream to listen to. */
export type RecognitionStatus = 'off' | 'listening' | 'identifying' | 'matched' | 'no-match' | 'error';

/** The latest song identified by the backend. */
export interface Recognition {
  track: Track;
  /** Playback position in seconds at `measuredAt`. */
  positionSec: number;
  /** `performance.now()` when `positionSec` was measured. */
  measuredAt: number;
  /** Increments on every match, so clocks can reset even when the same song is matched again. */
  seq: number;
}

/** Tunables for song recognition and song-change detection. See config.ts. */
export interface RecognitionConfig {
  /** Backend endpoint, e.g. http://localhost:8000/recognize. */
  url: string;
  /** Seconds of audio kept in the ring buffer. */
  bufferSec: number;
  /** After a song change, identify as soon as this many seconds of new audio exist. */
  firstClipSec: number;
  /** Longest clip sent while searching for a new song. */
  searchClipSec: number;
  /** Seconds between attempts while searching. */
  searchRetrySec: number;
  /** Fast attempts before falling back to the slow tracking cadence. */
  maxSearchAttempts: number;
  /** Clip length for the periodic re-check of a matched song. */
  trackClipSec: number;
  /** Seconds between re-checks of a matched song (safety net for gapless transitions). */
  trackIntervalSec: number;
  /** Quiet-gap detection (between tracks, needle lifts). */
  gap: {
    /** A chunk is quiet when it is this many dB below the running music level... */
    dropDb: number;
    /** ...but anything below this absolute dBFS level always counts as quiet. */
    floorDb: number;
    /** Seconds of quiet before a gap starts. */
    minGapSec: number;
    /** Seconds of sound before a gap ends. */
    resumeSec: number;
    /** Near-silence (dBFS) of a lifted needle... */
    liftDb: number;
    /** ...which starts a gap after only this many seconds. */
    liftMinSec: number;
  };
  /** Abrupt-change detection (skips without silence). */
  change: {
    /** Mean dB difference in spectral shape between the last ~1 s and the ~3 s before it. */
    shapeDb: number;
    /** Jump in overall level (dB) between those windows. */
    levelJumpDb: number;
    /** Minimum seconds between change events. */
    cooldownSec: number;
  };
}
