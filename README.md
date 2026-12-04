Since I started collecting vinyl records, I wanted a way to display the songs that are being played whenever I am spinning a record.

Furthermore, I saw plenty of ads with audio visualisers on the internet and it got me thinking if I should get one.

After thinking for a few weeks, I realised I could do this directly as a software project and have it running on a Microsoft Surface that had no use in my home.

If you also want to use it for similar reasons, the easiest way to run it is with Docker Compose.

## Running with Docker Compose

```
cp .env.example .env     # then set SITE_ADDRESS / DEFAULT_SNI to the machine's LAN IP
docker compose up -d --build
```

Open `https://<SITE_ADDRESS>` on the Surface, pick **Microphone** (or **Tab / system audio**) and play a record.

- `frontend` is Caddy serving the built site. It proxies `/api/*` to `backend` (FastAPI + shazamio), which is not published to the host.
- Browsers only allow audio capture on HTTPS (or `localhost`), so Caddy issues certificates from its own local CA. To avoid certificate warnings, trust its root certificate on the Surface once:

  ```
  docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt
  ```

  On Windows, open the file → *Install Certificate* → *Local Machine* → *Trusted Root Certification Authorities*. The CA is kept in the `caddy_data` volume, so this survives restarts (but not `docker compose down -v`).
- `.env` settings: `SITE_ADDRESS` (comma-separated names/IPs to serve), `DEFAULT_SNI` (the IP you open it with), `HTTP_PORT` / `HTTPS_PORT` (default 80 / 443; keep 443 if you can, since the HTTP→HTTPS redirect assumes it).

## Running for development

Backend (Python 3.11):

```
cd backend
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
fastapi dev
```

Frontend (Node):

```
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173.

Now enjoy listening to music!
