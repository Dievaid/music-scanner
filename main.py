import asyncio
import sounddevice as sd
from shazamio import Shazam
from scipy.io.wavfile import write
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import uvicorn

SAMPLE_RATE = 44100
DURATION = 5
OUTPUT_FILE = "recording.wav"

app = FastAPI()
shazam = Shazam()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return FileResponse("index.html")


@app.get("/recognize")
async def recognize():
    loop = asyncio.get_event_loop()

    audio = await loop.run_in_executor(
        None,
        lambda: _record()
    )

    write(OUTPUT_FILE, SAMPLE_RATE, audio)

    out = await shazam.recognize(OUTPUT_FILE)
    track = out.get("track")

    if track:
        return {
            "found": True,
            "song": track.get("title"),
            "artist": track.get("subtitle"),
            "image": track.get("images", {}).get("coverart"),
        }

    return {"found": False, "song": None, "artist": None, "image": None}


def _record():
    audio = sd.rec(
        int(DURATION * SAMPLE_RATE),
        samplerate=SAMPLE_RATE,
        channels=1,
        dtype="int16",
    )
    sd.wait()
    return audio


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
