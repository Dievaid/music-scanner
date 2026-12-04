from typing import Any

from shazamio import Shazam
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

app = FastAPI()
shazam = Shazam()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

NOT_FOUND = {
    "found": False,
    "song": None,
    "artist": None,
    "image": None,
    "album": None,
    "year": None,
    "genre": None,
    "offset": None,
}


def _metadata(track: dict[str, Any]) -> dict[str, str]:
    """Flatten `sections[].metadata` ({title, text} pairs) into a dict, e.g. {"Album": ..., "Released": ...}."""
    out: dict[str, str] = {}
    for section in track.get("sections") or []:
        for item in section.get("metadata") or []:
            if item.get("title") and item.get("text"):
                out.setdefault(item["title"], item["text"])
    return out


@app.post("/recognize")
async def recognize(file: UploadFile = File(...)):
    """Identify a song from a short audio clip (WAV, MP3, OGG, FLAC… roughly 3–10 s)."""
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file")

    try:
        out = await shazam.recognize(data)
    except Exception as e:  # undecodable audio, network error talking to Shazam, ...
        raise HTTPException(status_code=502, detail=f"Recognition failed: {e}") from e

    track = out.get("track")
    if not track:
        return NOT_FOUND

    meta = _metadata(track)
    matches = out.get("matches") or [{}]
    return {
        "found": True,
        "song": track.get("title"),
        "artist": track.get("subtitle"),
        "image": (track.get("images") or {}).get("coverart"),
        "album": meta.get("Album"),
        "year": meta.get("Released"),
        "genre": (track.get("genres") or {}).get("primary"),
        # Seconds into the song where the clip matched, so the client can show a real position.
        "offset": matches[0].get("offset"),
    }


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
