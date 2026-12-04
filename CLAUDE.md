# CLAUDE.md

Instructions for working in this repository.

## What this project is

A "now playing" screen for a vinyl setup, meant to run full-screen on a spare Microsoft Surface. It has two parts:

- **frontend/**: a React + TypeScript + Vite single page. It shows a live audio visualizer, album cover, track metadata, live readouts (peak frequency, dB level) and L/R meters. There are no playback controls.
- **backend/**: a small FastAPI service that wraps [shazamio](https://github.com/shazamio/ShazamIO) to identify a song from an audio clip.

**Current state:** the two halves are connected. The frontend captures from the microphone by default (or tab/system audio), keeps the last few seconds of audio in a ring buffer, detects song changes (gaps, needle lifts, abrupt changes), encodes a clip as WAV, `POST`s it to the backend and shows the match. Until the first match it shows placeholder metadata from `src/data/demoTrack.ts`. A synthesized `demo` source exists in development builds only (`npm run dev`); production builds and the Docker image don't offer it.

The old single-file version (root `index.html`, `main.py`, `requirements.txt`) was replaced by `frontend/` and `backend/`. Its deletion is not committed yet.

## Commands

### Backend (Python 3.11)

```bash
cd backend
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt   # runtime deps + fastapi-cli for `fastapi dev`
fastapi dev               # dev server with reload on http://127.0.0.1:8000, docs at /docs
python main.py            # or: uvicorn on 0.0.0.0:8000 (reachable from other devices on the LAN)
```

Run `fastapi dev` from inside `backend/`, because it looks for `main.py` in the current directory.

### Frontend (Node + npm)

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
npm run build             # tsc -b type-check, then vite build to dist/
npm run preview           # serve the production build
```

### Docker Compose

```bash
cp .env.example .env      # SITE_ADDRESS / DEFAULT_SNI = the LAN IP the Surface uses; ports 9080/9443
docker compose up -d --build
```

`compose.yaml` runs `backend` (`python:3.11-slim-trixie`, uvicorn on 8000, not published) and `frontend` (`node:22.22-alpine3.24` build stage, then `caddy:2.11-alpine`). Base images are pinned on purpose; bump them deliberately. Both services use rotated `json-file` logs (3 × 10 MB). The deploy target is a 64-bit home server (x86-64 or arm64; `shazamio_core` has no 32-bit ARM wheel), and the README has the runbook. `frontend/Caddyfile` serves `dist/` with an SPA fallback, proxies `/api/*` → `backend:8000` (stripping `/api`, 5 MB body limit), and uses `tls internal` so LAN clients get HTTPS, which capture needs. The image is built with `VITE_API_URL=/api/recognize`. The Pi it's deployed on already runs nginx on 80/443 (and another app on 8443), so the stack uses `HTTP_PORT`/`HTTPS_PORT` (9080/9443). Caddy listens on those same ports inside the container (`http_port`/`https_port`), and its automatic redirect is replaced by an `http://` block that redirects to `https://{host}:$HTTPS_PORT`, because the built-in one drops the port. `BASE_PATH` (build arg + Caddy env, default `/`) serves the app under a prefix such as `/audio/`: Vite's `base`, the API URL (`<BASE_PATH>api/recognize`), and the files under `/srv<BASE_PATH>` all follow it, so an outer proxy can pass the full path through without rewriting. `BIND_ADDRESS=127.0.0.1` publishes the ports to the host only, for use behind nginx. `default_sni` is required: clients opening the site by IP send no SNI, and behind Docker's port mapping Caddy can't match on the IP, so the TLS handshake fails without it.

There are no tests, linter or formatter set up in either half. `npm run build` is the only automated check: it fails on type errors, and on unused locals and parameters (`strict`, `noUnusedLocals`, `noUnusedParameters`).

## Backend

Everything is in `backend/main.py`:

- `FastAPI()` app with CORS open to all origins, methods and headers.
- One module-level `Shazam()` client.
- `POST /recognize` takes a `multipart/form-data` upload in field `file` (any format shazamio's Rust core can decode; the frontend sends 16-bit mono WAV, so no `ffmpeg` is needed). It returns:

```json
{ "found": true, "song": "<title>", "artist": "<subtitle>", "image": "<coverart url>",
  "album": "...", "year": "...", "genre": "...", "offset": 42.1 }
```

`album`/`year` come from `sections[].metadata`, `genre` from `genres.primary`, and `offset` (seconds into the song where the clip starts) from `matches[0].offset`. When nothing matches, `found` is `false` and the other fields are `null`. An empty upload returns 400; a decode or Shazam error returns 502.

`requirements.txt` holds the **runtime** dependencies only (a pinned freeze of `fastapi`, `uvicorn[standard]`, `python-multipart`, `shazamio`); the Docker image installs just this file. `numpy` and `pydub` look unused but are shazamio dependencies, so keep them. `requirements-dev.txt` adds the dev tooling (`fastapi-cli` and friends). Keep versions pinned when adding dependencies.

## Frontend

React 18, TypeScript, Vite 5, CSS Modules. React and React DOM are the only runtime dependencies. Keep it that way unless there is a strong reason not to.

### Layout

```
frontend/src/
  main.tsx                  React root, imports styles/global.css
  App.tsx                   puts the screen together: Header + TrackPanel + Visualizer
  config.ts                 app name, palette, bandCount, sensitivity, smoothing
  types.ts                  Track, AudioFrame, AudioSourceKind, VisualizerMode, Palette
  data/demoTrack.ts         placeholder Track used when App gets no `track` prop
  hooks/useElapsed.ts       a looping clock (not a real playback position) + formatTime
  recognition/
    useRecognition.ts       hook: stream → scheduler → POST → Recognition (keeps last good match)
    scheduler.ts            RecognitionScheduler: decides when to send which clip (searching / tracking)
    gapDetector.ts          quiet gaps between tracks and needle lifts, relative to the running music level
    changeDetector.ts       abrupt sustained changes in spectrum/level (skips with no gap)
    features.ts             per-chunk RMS dB + 16 log bands (small radix-2 FFT)
    pcmTap.ts               inline AudioWorklet → 10 s ring buffer with a sample clock; snapshot(), onChunk()
    wav.ts                  encodeWav(): Float32 PCM → 16-bit WAV Blob
  audio/
    sources.ts              openStream(): getUserMedia (mic) or getDisplayMedia (tab/system audio); AVAILABLE_SOURCES
    demoSignal.ts           synthesize(): fake music-like AudioFrame for the dev-only `demo` source
    analysis.ts             analyse() FFT → AudioFrame, silentFrame()
    resumeOnGesture.ts      resumes a suspended AudioContext now or on the first click/key/tap
    useAudioFrame.ts        hook: source → new AudioFrame on every requestAnimationFrame
  components/
    Header/                 Header, SourcePicker (status pill + <select>), ModeSwitch (radio group)
    TrackPanel/             AlbumCover, TrackInfo, StatsGrid, LevelMeters
    Visualizer/             Visualizer (switches mode), SpectrumBars, Waveform, RadialSpectrum, geometry.ts
  styles/global.css         CSS variables (colors, fonts) and resets
```

Each component folder has an `index.ts` barrel and one shared `*.module.css`. Import components from the folder (`./components/Header`), not from individual files.

### Data flow

1. `App` holds `mode` (`bars | wave | radial`) and `source` (`mic | system`, plus `demo` in dev builds; default `mic`) in state.
2. `useAudioFrame(source, { bandCount, sensitivity, smoothing })` returns `{ frame, status, error, stream }` (`stream` is null until connected).
   - `demo` (dev only, guarded by `import.meta.env.DEV` so production drops it): `synthesize()` every animation frame, no stream, so recognition stays off.
   - `mic` / `system`: opens a `MediaStream`, then builds `MediaStreamSource → AnalyserNode` (fftSize 4096) plus a `ChannelSplitter → left/right AnalyserNode`s (fftSize 1024). Nothing is connected to `ctx.destination`, so audio is never played back and there is no feedback.
   - The mic opens on page load, before any user gesture, so browsers may start the `AudioContext` suspended. Both this hook and `pcmTap` call `resumeOnGesture(ctx)`; keep that when creating new contexts.
   - `bandCount` and `sensitivity` are read through a ref, so changing them does not rebuild the audio graph. Changing `source` or `smoothing` does rebuild it.
   - The effect cleanup stops tracks, cancels the rAF loop and closes the `AudioContext`. Keep that intact when editing.
3. `AudioFrame` holds `bands` (log-spaced 20 Hz to 20 kHz, each 0..1), `waveform` (128 samples, -1..1), `peakHz`, `levelDb`, `levelL` and `levelR` (0..1).
4. `useRecognition(stream, config.recognition)` opens its own `AudioContext` on that stream (`openPcmTap`) and runs a `RecognitionScheduler`. It returns `{ recognition, status, error }`.
   - Every ~85 ms chunk goes through `GapDetector` and `ChangeDetector`. A gap end or a change is a **song boundary**: the in-flight request is aborted, and the scheduler switches to **searching**. It sends the first clip as soon as `firstClipSec` (3 s) of post-boundary audio exists, then retries every `searchRetrySec` with longer clips. Clips never reach back before the boundary.
   - After a match the scheduler is in **tracking** mode and re-checks every `trackIntervalSec` (15 s), as a safety net for gapless transitions. A no-match there goes back to searching.
   - The old song stays on screen until a *different* song matches. A same-song re-match only moves the clock if it drifted more than 3 s. Errors back off from 3 s to 60 s.
   - In dev builds, gap/change events, attempts and a 5 s level readout are logged with `console.debug('[recognition]', ...)`. Use them to tune `config.recognition.gap` / `.change`.
   - A recognised `Track` has `durationSec: 0` (unknown), so `TIME` shows the position only. `useElapsed` restarts from `recognition.positionSec` whenever `recognition.seq` changes. `RecognitionBadge` in the header shows the status.
5. `TrackPanel` shows `Track` + readouts from the frame. `Visualizer` draws the frame in the chosen mode.

### Conventions

- **Visualizers are pure SVG.** They use a shared 1000×600 viewBox from `geometry.ts` (`VIEW_W`, `VIEW_H`, `PAD_X`, `CENTER_Y`). Bands above `HOT_THRESHOLD` (0.72) use `palette.accent2`. A new mode needs a component, a new `VisualizerMode` value in `types.ts`, an entry in `ModeSwitch`'s `MODES`, and a branch in `Visualizer.tsx`.
- **Visualizer components take only data and a palette** (`bands` or `samples`, plus `palette`). They hold no state, so they can be used on their own.
- **Colors:** the theme colors are CSS variables in `global.css`. The accent palette passed to SVGs comes from `config.palette`. If you change the accents, update both `config.ts` and `--accent` / `--accent-2`.
- **Fonts:** Space Grotesk (sans) and JetBrains Mono (numbers and readouts), loaded from Google Fonts in `index.html`. Use the `mono` flag on a `Stat` for numeric values.
- **Accessibility:** existing components use `role="radiogroup"` / `role="radio"`, `role="meter"`, `aria-label` and `aria-hidden` on decorative SVG. Keep doing the same in new components.
- **Types:** shared shapes go in `types.ts`. Component props are a local `interface Props`. Use `import type` for type-only imports (required by `isolatedModules`).
- Named exports for components. The only default export is `App`.

### Browser notes

- `system` (tab or system audio) uses `getDisplayMedia`. It works in Chrome and Edge only, and the user must turn on "Share audio". Video tracks are stopped right away.
- Microphone capture turns off echo cancellation, noise suppression and auto gain, so the spectrum is accurate.
- Capture needs a secure context. `localhost` works. Opening the dev server from another device over plain `http://<lan-ip>` does not.

## Recognition settings

`config.ts` holds `recognition` (typed `RecognitionConfig` in `types.ts`): `url` (overridable with `VITE_API_URL`), the clip and cadence timings, and the `gap` / `change` detector thresholds. Do not scatter literal URLs elsewhere.

## Housekeeping

- Do not commit `.DS_Store`, `frontend/tsconfig.tsbuildinfo`, `node_modules/`, `dist/` or `.venv/`. Add them to `.gitignore` if they are missing; the current one is the standard Python template.
- Update the root `README.md` when you change how to run the project.
