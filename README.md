Since I started collecting vinyl records, I wanted a way to display the songs that are being played whenever I am spinning a record.

Furthermore, I saw plenty of ads with audio visualisers on the internet and it got me thinking if I should get one.

After thinking for a few weeks, I realised I could do this directly as a software project and have it running on a Microsoft Surface that had no use in my home.

If you also want to use it for similar reasons, the easiest way to run it is with Docker Compose.

## Deploying on a home server (Docker Compose)

The stack runs on an always-on machine at home (a Raspberry Pi, NAS or small server). The Surface just opens it in a browser.

### Server (once)

1. **Use a 64-bit OS.** For example Raspberry Pi OS 64-bit, Debian/Ubuntu, or a NAS with Docker. `shazamio_core` only ships Linux builds for x86-64 and 64-bit ARM.
2. Install Docker Engine with the compose plugin, and make sure Docker starts at boot.
3. Give the server a **fixed LAN IP** (a DHCP reservation in your router). The HTTPS certificate is issued for that IP.
4. Get the code and configure it:

   ```
   git clone https://github.com/Dievaid/music-scanner.git
   cd music-scanner
   cp .env.example .env
   ```

   In `.env`, set `SITE_ADDRESS=<server-ip>, <hostname>.local` and `DEFAULT_SNI=<server-ip>`.

   Ports: the example uses **9080 / 9443**, so the app runs alongside a web server (nginx etc.) that already owns 80/443. Don't touch that server. Pick ports nothing else uses (`sudo ss -tlnp` lists the taken ones) and set `HTTP_PORT` / `HTTPS_PORT`. Caddy listens on exactly those ports, and `http://<server-ip>:<HTTP_PORT>` redirects to `https://<server-ip>:<HTTPS_PORT>`.

5. Start it: `docker compose up -d --build`. It builds on the server itself, so the images match its CPU. Both services restart automatically after a reboot.
6. Export Caddy's root certificate for the Surface:

   ```
   docker compose cp frontend:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt
   ```

### Surface (once)

1. Copy `caddy-root.crt` over, open it → *Install Certificate* → *Local Machine* → *Trusted Root Certification Authorities*. Browsers only allow audio capture over HTTPS, and this makes the certificate trusted.
2. Open `https://<server-ip>:9443` (your `HTTPS_PORT`) in Edge or Chrome and allow the microphone. The permission is remembered.
3. The app listens to Windows' **default recording device**. For the best recognition, feed the turntable's line-out (phono preamp → USB audio interface) in as the default device, instead of the built-in mic picking up the room.

### Behind an existing nginx, under a path (e.g. `/audio`)

If nginx already serves the Pi, it can forward a path to this stack:

1. In `.env`, set `BASE_PATH=/audio/` (it must start and end with `/`), `BIND_ADDRESS=127.0.0.1` (so only nginx can reach the stack), and make sure `SITE_ADDRESS` includes `localhost`. Rebuild with `docker compose up -d --build`, because the path is baked into the build.
2. Inside nginx's **existing HTTPS** `server { }` block, add:

   ```nginx
   location /audio {
       allow <allowed-ip>;              # optional: who may use it
       deny  all;
       client_max_body_size 5m;         # nginx's 1 MB default can reject audio clips
       proxy_pass https://localhost:9443;
   }
   ```

   Then run `sudo nginx -t && sudo systemctl reload nginx`. Open `https://<your-nginx-address>/audio/`.

**nginx itself must serve HTTPS** for this page, or the browser blocks the microphone. With a domain, `sudo certbot --nginx -d <your-domain>` gets a free trusted certificate. Without one, use a self-signed certificate and trust it on the Surface. Caddy's HTTPS behind nginx doesn't count: what matters is the browser's connection to nginx.

### Day to day

- **Update:** `git pull && docker compose up -d --build`
- **Status / logs:** `docker compose ps`, `docker compose logs -f`. Logs are rotated (3 × 10 MB per service).
- **Keep the `caddy_data` volume.** It holds the certificate authority. `docker compose down -v` deletes it, and the Surface would then need the new root certificate.

### How it fits together

- `frontend` is Caddy serving the built site. It proxies `/api/*` to `backend` (FastAPI + shazamio), which isn't published to the host. Uploads over 5 MB are refused.
- `.env` settings: `SITE_ADDRESS` (comma-separated names/IPs to serve), `DEFAULT_SNI` (the IP you open it with; needed because clients opening a site by IP send no hostname), `HTTP_PORT` / `HTTPS_PORT` (9080 / 9443 in the example; 80 / 443 if unset).

## Running for development

Backend (Python 3.11):

```
cd backend
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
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
