# Audio Visualizer

A desktop "now playing" screen with a live visualizer, album cover and track info. There are no playback controls. Built with React, TypeScript and Vite. It has no runtime dependencies besides React.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Audio sources

Pick the source from the pill at the top left:

- **Microphone**: uses `getUserMedia`. This is the default, so the browser asks for microphone permission when the page loads.
- **Tab / system audio**: uses `getDisplayMedia`. Choose a tab or screen and turn on **Share audio**. Chrome and Edge support this. Firefox and Safari don't capture audio this way.

- **Demo signal (dev)**: a generated signal that needs no permission. Only offered by `npm run dev`. Song recognition is off for it.

The audio is analysed only. It is never sent to the speakers.

## Structure

```
src/
  App.tsx                    puts the screen together
  config.ts                  palette, band count, sensitivity, smoothing
  types.ts                   Track, AudioFrame, VisualizerMode, ...
  data/demoTrack.ts          placeholder metadata (swap for your own source)
  audio/
    useAudioFrame.ts         hook: source → analysed AudioFrame on every animation frame
    analysis.ts              FFT → log bands, peak Hz, dB, L/R levels
    sources.ts               mic / display-capture stream setup
  hooks/useElapsed.ts        track clock and time formatting
  components/
    Header/                  Header, SourcePicker, ModeSwitch
    TrackPanel/              AlbumCover, TrackInfo, StatsGrid, LevelMeters
    Visualizer/              Visualizer, SpectrumBars, Waveform, RadialSpectrum
```

Each visualizer takes `bands` or `samples` and a `palette`, so you can use them on their own:

```tsx
import { useAudioFrame } from './audio/useAudioFrame';
import { RadialSpectrum } from './components/Visualizer';

const { frame } = useAudioFrame('mic', { bandCount: 48, sensitivity: 1 });
<RadialSpectrum bands={frame.bands} palette={{ accent: '#7AA8FF', accent2: '#B9E1FF' }} />
```

## Showing real track data

Pass a `Track` to `<App track={...} />`. To show a cover, set `coverUrl`. Without one, the placeholder artwork is shown. The elapsed time in `useElapsed` is only a clock. Replace it with the real position if you have a player or a now-playing API.
