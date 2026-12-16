# TTT Prototype Suite hub

Sign in once (Trellis school email + 4-digit PIN) and open Trellis, Prototype FLX, Nexus Studio, Helm and MORPHEUS.

- `index.html` – the hub page (GitHub Pages for now, Cloudflare later).
- `tttps-signin.js` – THE suite sign-in screen (Prototype FLX look, each app's own logo large at the top). One session for the whole site: `ttt.session` in localStorage when "Keep me signed in on this device" is ticked, otherwise sessionStorage. Sign in once in any suite app here and every app is signed in; signing out anywhere signs out everywhere. Load it from `https://thetomorrowteacher.github.io/tttps-hub/tttps-signin.js`, then `TTTPS_SIGNIN.require({app, logo, logoAlt, tagline})` (see the header comment).
- `sso.js` – single sign-on across addresses. Load it first in `<head>` (plain script). It mirrors `ttt.session` into a `ttt_sso` cookie for all of thetomorrowteacher.org (subdomains share it; no cookie = signed out), swaps a one-time `#ttt=<code>` from the hub/tray for the sign-in, and with `data-app="trellis"` or `data-app="nexus"` hands the sign-in to that app's own login (Nexus: links the PFLX player once with brand name + PIN, then gets a PFLX sign-in from the `ttt-sso` function). `tttps.js` and `tttps-signin.js` load it automatically.
- `tttps.js` – the shared suite sign-in and classes client. Every suite app loads it from `https://thetomorrowteacher.github.io/tttps-hub/tttps.js`.
- `apps.js` – the app list and links (shared with the Chrome tray extension).
- `suite-auth.js`, `ui.js`, `popup.css` – sign-in and tray UI shared with the extension.

- `helm/` – Helm's teacher console, hosted here for now (Cloudflare later). Built by `helm-cloudflare/tools/build_cf.py` (no student names or slide pictures). Teachers sign in with the suite sign-in (school email + PIN) or PFLX; it talks to the `helm-api` function in the same Supabase project. Don't edit by hand: rebuild and copy.

- `helm-open/` – Helm Open, the school-free Helm (16 Dec 2026), the main Helm from now on. Any school or teacher sets their own name, logo, colours, classes and class lists on first run; a Prototype Suite (Trellis) sign-in passes the school's branding through. Built from the live Helm files by `python3 tools/build_open.py <helm source folder>`, which leaves out every ASBGV name, id, link, student picture and data file and fails if any is left. Its own files are in `helm-open-src/`. Don't edit `helm-open/` by hand: change `helm-open-src/` or the build, then rebuild.

### School setups (16 Dec 2026)
Helm Open ships with no school in it. A school's own setup (branding, classes, time zone, gradebook and Growth Log links)
lives in Trellis at `school/setup/helm` for that school, readable only by its signed-in staff. When a teacher signs in with the
suite sign-in, `helm-open.js` loads it, caches it on the device and reloads once. Schools whose class data lives in helm-api
get their datasets from there. `api/trellis-school/` is the edge function that gives a signed-in school its branding,
a per-school Helm storage area (docs and live events synced across devices every 2 seconds) and signed links to private files.
