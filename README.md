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

### Helm's own address (16 Dec 2026)
`functions/_middleware.js` (Pages Functions) serves Helm Open at the root of `helm.thetomorrowteacher.org` (env `HELM_HOSTS` to change the list);
every other address of this project is untouched. A school that keeps its own Helm build gets it at the same address when the
suite sign-in cookie (`ttt_sso`) names that school and the Pages project has a service binding `HELM_SCHOOL_<SLUG>` to that build's
Worker (ASBGV: `HELM_SCHOOL_ASBGV` -> Worker `helm`). No school is named in the code. Without a binding, a school's teachers get
Helm Open with their school's setup from Trellis. The cookie only picks the build; sign-in and data checks stay on the server.

### PFLX organizations (16 Dec 2026)
`trellis.pflx_orgs` links a Trellis school to its PFLX organization (`app_data` row `pflx_organizations`, `data.orgs[<key>]`).
`trellis-school` v2: `/v1/brand` also returns `pflx.org`; `GET /v1/pflx` (staff) shows the linked org and how many of the school's
learners have PFLX players; `POST /v1/pflx/sync` (admins) copies the school's Trellis name, short name and colours into the org,
adds a logo only if the org has none, and keeps tier, cohorts and features. Links are set by the operator (see `api/migrations/`).


### Student devices, phone remote and class games (16 Dec 2026)
Helm Open's Host desk has a "Student devices and phone remote" card (needs a Prototype Suite sign-in). `trellis-school` v3 adds:
1. Join codes: a 6-digit code per class (12 hours). Students open `student.html`, type the code (or a game code) and a first name. No account; they get a signed pass for 6 hours that holds only the school, class, a random id and the name.
2. The live screen on devices: what Helm beams (eyes up, slide, poll, game) shows on `student.html`; poll answers come back to Helm's poll panel. Guest answers are removed after a day.
3. Class games: all ten games run on the same engine as the `helm-games` function (`api/trellis-school/engine.js` is a copy; keep the two the same). Game rows are ticked by `helm-games` and played through `trellis-school`. Students play on `student.html`.
4. Phone remote: "Pair a phone" shows a QR with a one-time code (10 minutes). The phone opens Helm at `#remote` and is signed in as that teacher.
Helm's own live calls (games, beaming, poll tallies) go to `POST /v1/rpc`, never raw SQL. Classes are stored on the shared Helm tables as a per-school hash, so schools never share a class.

### Projection (17 Dec 2026)
`helm-project.js` (source in `helm-open-src/`) puts a Canva design, a Google Slides deck, a Drive file, a YouTube video, a
picture link or an uploaded picture on the class screen, close to full screen. Remote: a "Projection" tile in the Screen tab and
a "Projection" tool in the Tools tab (paste a link or upload, name it, keep a saved list in db doc `ops/projections`). Agenda: a
"Projection" slide type (title + link). Share links are turned into embed links (Slides `/embed`, Canva `/view?embed`, Drive
`/preview`). Uploads are shrunk on the device and kept in db doc `pj/img/<id>`; only the id travels to the screen. The deck sits in
a layer that is not redrawn, so it keeps its slide while the rest of the screen updates. It is one script loaded after `app.js`
and does nothing if app.js lacks its hooks, so any Helm build can add it with one tag: Helm Open (`build_open.py` adds it) and the
hub's `helm/` copy (added by hand after `guide.js`; add it again after a rebuild of `helm/`).

### Student of the week (18 Dec 2026)
`helm-star.js` (source in `helm-open-src/`) picks and celebrates one student for the week (Monday to Sunday in the school's time zone)
or for the checkpoint. Remote, Rewards tab: a "Student of the week" card on top. Based on: All-round (each available measure scaled
to the class best, then averaged), Growth (significant growth: a Growth Log gain of 5 points or more between the last two checkpoints, biggest first), Consistency (Growth Log
sessions in the period, goal 3, then checkpoints in a row at the goal), XC earned and Badges (rewards pushed from Helm in the period,
or the change in PFLX totals since the period started when PFLX data is loaded), or My pick. It shows the top five with the number
behind each, skips the class's last 3 winners (can be turned off), takes an optional line for the screen and an optional reward
(pushed to the outbox like any reward). Screen tab: a "Student of the week" tile shows the class's latest pick; the agenda has it
as a class data scene. Picks are kept in db doc `ops/star` (last 60), period snapshots in `ops/star-base`. A measure whose data
is missing is greyed out with the reason. Only the first name goes on the class screen. `build_open.py` adds it to Helm Open.

### Projects and checkpoints (1 Jan 2027)
`helm-checkpoints.js` (source in `helm-open-src/`) adds the Host desk card "Projects and checkpoints" (needs a Prototype Suite sign-in).
- **Project map** (school admins): projects and their checkpoints. Each checkpoint keeps the number grades refer to (a saved number is
  read-only, and one with results in Trellis can't be removed) and links to its Mission Control project, checkpoint and tasks, and to
  the standards Trellis files it under. Helm and PFLX checkpoints share the
  same windows: Helm shows the number, PFLX the Greek letter (the linked Mission Control checkpoint). With no tasks picked, every task of its Mission Control checkpoint in that project counts.
- **Class results**: each student's approved Mission Control work next to a level, 1 to 4. The teacher sets the levels and sends them.
- **Trellis**: `trellis-school` v4 (`cp_*` calls, `api/trellis-school/checkpoints.js`) sends levels to `trellis-api` `POST /v1/evidence`
  as `(level - 1) / 3`, by learner id, never by name. It sends nothing until `school/setup/connect` has `{helm: true}`, and a teacher who
  isn't an admin reaches only students in their own Trellis classes. Mission Control is only read.
- **No double counting**: when Trellis already takes a task's standard from Mission Control (`connect.pmap`), Helm sends no level for that
  standard and that student. Students without PFLX still get Helm's level. Results only go to the teacher's own school.
- Changing a checkpoint's standards after sending leaves the earlier results under the old standard in Trellis.

The map is school data: it lives in the school's Trellis setup (`school/setup/checkpoints`, format `helm.checkpoints.v1`), never here.
Test: `node tools/test_checkpoints.mjs` (needs a local Postgres in `TEST_DB` and the `postgres` npm package).
