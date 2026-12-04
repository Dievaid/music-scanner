import { useState } from 'react';
import { useAudioFrame } from './audio/useAudioFrame';
import { Header, ModeSwitch, RecognitionBadge, SourcePicker } from './components/Header';
import { TrackPanel } from './components/TrackPanel';
import { Visualizer } from './components/Visualizer';
import { config } from './config';
import { demoTrack } from './data/demoTrack';
import { useElapsed } from './hooks/useElapsed';
import { useRecognition } from './recognition/useRecognition';
import type { AudioSourceKind, Track, VisualizerMode } from './types';
import styles from './App.module.css';

interface Props {
  /** Placeholder shown until a song is recognised. */
  track?: Track;
}

export default function App({ track: fallbackTrack = demoTrack }: Props) {
  const [mode, setMode] = useState<VisualizerMode>('bars');
  const [source, setSource] = useState<AudioSourceKind>('mic');
  const { frame, status, error, stream } = useAudioFrame(source, {
    bandCount: config.bandCount,
    sensitivity: config.sensitivity,
    smoothing: config.smoothing,
  });
  const recognized = useRecognition(stream, config.recognition);

  const match = recognized.recognition;
  const track = match?.track ?? fallbackTrack;
  const elapsed = useElapsed(track.durationSec, match ? match.positionSec : 0, match?.seq);

  return (
    <div className={styles.screen}>
      <Header
        appName={config.appName}
        status={
          <>
            <SourcePicker value={source} status={status} onChange={setSource} />
            <RecognitionBadge status={recognized.status} error={recognized.error} />
          </>
        }
        actions={<ModeSwitch value={mode} onChange={setMode} />}
      />
      <main className={styles.body}>
        <TrackPanel track={track} elapsedSec={elapsed} frame={frame} palette={config.palette} />
        <Visualizer mode={mode} frame={frame} palette={config.palette} message={error} />
      </main>
    </div>
  );
}
