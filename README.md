# TTT Prototype Suite hub

Sign in once (Trellis school email + 4-digit PIN) and open Trellis, Prototype FLX, Nexus Studio, Helm and MORPHEUS.

- `index.html` – the hub page (GitHub Pages for now, Cloudflare later).
- `tttps.js` – the shared suite sign-in and classes client. Every suite app loads it from `https://thetomorrowteacher.github.io/tttps-hub/tttps.js`.
- `apps.js` – the app list and links (shared with the Chrome tray extension).
- `suite-auth.js`, `ui.js`, `popup.css` – sign-in and tray UI shared with the extension.

- `helm/` – Helm's teacher console, hosted here for now (Cloudflare later). Built by `helm-cloudflare/tools/build_cf.py` (no student names or slide pictures). Teachers sign in with the suite sign-in (school email + PIN) or PFLX; it talks to the `helm-api` function in the same Supabase project. Don't edit by hand: rebuild and copy.
