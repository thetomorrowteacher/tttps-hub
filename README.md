# TTT Prototype Suite hub

Sign in once (Trellis school email + 4-digit PIN) and open Trellis, Prototype FLX, Nexus Studio, Helm and MORPHEUS.

- `index.html` – the hub page (GitHub Pages for now, Cloudflare later).
- `tttps-signin.js` – THE suite sign-in screen (Prototype FLX look, each app's own logo large at the top). One session for the whole site: `ttt.session` in localStorage when "Keep me signed in on this device" is ticked, otherwise sessionStorage. Sign in once in any suite app here and every app is signed in; signing out anywhere signs out everywhere. Load it from `https://thetomorrowteacher.github.io/tttps-hub/tttps-signin.js`, then `TTTPS_SIGNIN.require({app, logo, logoAlt, tagline})` (see the header comment).
- `tttps.js` – the shared suite sign-in and classes client. Every suite app loads it from `https://thetomorrowteacher.github.io/tttps-hub/tttps.js`.
- `tttps-access.js` – plan checks for every app: `TTTPS_ACCESS.check(app)` / `TTTPS_ACCESS.gate(app, el)`, answered by the `ttt-billing` edge function. The master host always gets everything; while checks are switched off (beta) everyone is allowed. Plans page: https://thetomorrowteacher.github.io/subscribe/
- `apps.js` – the app list and links (shared with the Chrome tray extension).
- `suite-auth.js`, `ui.js`, `popup.css` – sign-in and tray UI shared with the extension.

- `helm/` – Helm's teacher console, hosted here for now (Cloudflare later). Built by `helm-cloudflare/tools/build_cf.py` (no student names or slide pictures). Teachers sign in with the suite sign-in (school email + PIN) or PFLX; it talks to the `helm-api` function in the same Supabase project. Don't edit by hand: rebuild and copy.
