// trellis-school v2 (16 Dec 2026; v2 adds the PFLX organization link): what a school's apps need from Trellis beyond sign-in. Same sign-in as trellis-api
// (Bearer session token from /v1/login, stored hashed in trellis.sessions), same private trellis schema.
//   GET  /v1/health
//   GET  /v1/brand                  -> {school, schoolName, brand:{name, dept, short, logo, primary, secondary, c}, pflx:{org}|null}
//                                      the school's branding: Trellis institution row, then its Helm setup (school/setup/helm)
//   Helm storage, kept per school in trellis.app_data scope 'helm' (key = the Helm doc path):
//   GET    /v1/helm/doc?p=<path>    -> {exists, data, at}
//   PUT    /v1/helm/doc {p, data, merge}
//   DELETE /v1/helm/doc?p=<path>
//   GET    /v1/helm/changes?since=<iso>  -> {docs:[{p, data, at, gone}], room:[{id, ev, data, from, at}], now}
//   POST   /v1/helm/room {ev, data, from}  live events between devices (kept 10 minutes)
//   GET    /v1/asset?p=<path>       -> 302 to a 1-hour link for a private school file (storage bucket school-assets/<slug>/<path>)
//   PFLX (v2): a school can be linked to one PFLX organization (trellis.pflx_orgs; the operator sets the link)
//   GET    /v1/pflx                 -> {linked, org:{key, name, short, subscription, active, cohorts, hasLogo, trellis}, players}  staff
//   POST   /v1/pflx/sync            -> brings the school's Trellis branding into its PFLX org (admins). Name, short name and
//                                      colours follow Trellis; a logo is added only when the PFLX org has none; tier, cohorts,
//                                      caps and features stay as PFLX has them. The org's fields before the sync are kept in
//                                      trellis.pflx_orgs.prev. A linked school whose org doesn't exist yet gets a new free-tier one.
// Rules: staff (educator, admin) read and write all of their school's Helm docs; students read them and write only
// stu/<their id>/... ; nobody reaches another school's. Assets: staff only.
//
// v3 (16 Dec 2026): student devices, the phone remote and class games for Helm Open (the school-free Helm).
// A class key (ck) is Helm's class name with only A-Z a-z 0-9 . _ - kept (16 max). On the shared Helm tables (helm.docs,
// helm.game_live) a class is stored as nk = 'h' + 15 hex of sha256(institution|ck), so schools never share a class.
// Staff (signed in):
//   POST /v1/rpc {fn, args}        Helm's own live calls: game_new, game_cmd, game_poll, game_current, scene_set,
//                                   scene_to, scene_clear_to, poll_tally (q_decks, q_deck, q_pflx_ids, ba_deck_put, xlive_fx: empty)
//   POST /v1/live/code {ck, fresh}  -> {code, ck, exp}  the class's join code (6 digits, 12 hours)
//   POST /v1/pair                   -> {code, exp}      a one-time code (10 minutes) that signs a phone in as this person
// Anyone with a code (no account):
//   POST /v1/pair/claim {code}      -> {token, me}      the phone remote's own Prototype Suite session (30 days)
//   POST /v1/join {code, name}      -> {pass, name, ck, school}  a student joins with the code on the class screen
//                                      (a class join code or a game code) and a first name. The pass is signed, lasts 6 hours,
//                                      and holds only the school, class, a random id and the name.
//   POST /v1/stu/live {pass}        -> {scene, game}    what the teacher beams to devices now
//   POST /v1/stu/answer {pass, sceneId, answer}         a poll answer (helm doc pollans/<scene>/g_<id>, removed after a day)
//   POST /v1/stu/game {pass, code, a}  -> {ok, v, me, sec, now, active}  play a class game of this school (same engine as helm-games)
// v4 (1 Jan 2027): projects and checkpoints, lined up with PFLX Mission Control and passed on to Trellis (checkpoints.js):
//   /v1/rpc cp_state []                        -> {map, at, admin, linked, on, mc:{projects, checkpoints, tasks}}
//           cp_put [map, at]                   -> {map, at}   admins
//           cp_class [checkpoint, [seat]]      -> {tasks, seats:{seat:{lvl, done, waiting}}}
//           cp_send [checkpoint, class, [{seat, lvl}]] -> {sent, unlinked}   needs Helm turned on in Trellis
// Students' work is never kept here: first names live only in game rooms and poll answers, and those are cleared.
import postgres from "npm:postgres@3.4.4";
import { start, step, cmd, ensurePlayer, secretFor, result, API } from "./engine.js";
import { makeCheckpoints } from "./checkpoints.js";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 3, prepare: false });
const SB = Deno.env.get("SUPABASE_URL")!, SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const iso = (d: any) => (d ? new Date(d).toISOString() : null);
const CPS = makeCheckpoints({ sql, sha256, fetch: (u: string, o: RequestInit) => fetch(u, o), trellisApi: SB + "/functions/v1/trellis-api",
  bridgeKey: async () => (await sql`select decrypted_secret k from vault.decrypted_secrets where name = 'helm_bridge_key'`)[0]?.k || "" });
const HEXC = /^#[0-9a-fA-F]{6}$/;
const PATH = /^[A-Za-z0-9_\-.~:@+]{1,120}(\/[A-Za-z0-9_\-.~:@+]{1,120}){0,9}$/;

type Me = { id: string; roles: string[]; institution: string; slug: string; schoolName: string; logo: string; p1: string; p2: string; email: string; name: string; portal: string };
async function who(req: Request): Promise<Me | null> {
  const h = req.headers.get("authorization") || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!/^[0-9a-f]{64}$/.test(tok)) return null;
  const [r] = await sql`select p.id, p.roles, p.email, p.name pname, s.portal, p.institution_id, i.slug, i.name, i.logo_url, i.color_primary, i.color_secondary
    from trellis.sessions s join trellis.people p on p.id = s.person_id join trellis.institutions i on i.id = p.institution_id
    where s.token_hash = ${await sha256(tok)} and s.expires_at > now() and p.active`;
  if (!r) return null;
  return { id: r.id, roles: r.roles, institution: r.institution_id, slug: r.slug, schoolName: r.name, logo: r.logo_url || "", p1: r.color_primary || "", p2: r.color_secondary || "",
    email: r.email, name: r.pname, portal: r.portal };
}

/* ---------- v2: classes on the shared Helm tables, signed student passes, codes ---------- */
const CK = /^[A-Za-z0-9._-]{1,16}$/;
const nkOf = async (inst: string, ck: string) => "h" + (await sha256(inst + "|" + ck)).slice(0, 15);
const by = (inst: string) => "ts:" + inst;
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
let gkP: Promise<CryptoKey> | null = null;
// the pass key is derived from the service key, so no other function's tokens are ever accepted here or the other way round
const gkey = () => (gkP ||= (async () => {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(SRK), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const raw = await crypto.subtle.sign("HMAC", base, new TextEncoder().encode("trellis-school helm guest pass v1"));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
})());
async function signPass(p: Record<string, unknown>) {
  const body = b64u(new TextEncoder().encode(JSON.stringify(p)));
  return body + "." + b64u(new Uint8Array(await crypto.subtle.sign("HMAC", await gkey(), new TextEncoder().encode(body))));
}
type Pass = { k: string; i: string; c: string; ck: string; g: string; n: string; exp: number };
async function readPass(tok: unknown): Promise<Pass | null> {
  try {
    const [body, sig] = String(tok || "").split(".");
    if (!body || !sig || body.length > 800) return null;
    if (!(await crypto.subtle.verify("HMAC", await gkey(), unb64u(sig), new TextEncoder().encode(body)))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return p && p.k === "hg" && p.i && p.c && p.g && p.exp > Date.now() ? p : null;
  } catch { return null; }
}
const code6 = () => { const a = new Uint32Array(1); let n; do { crypto.getRandomValues(a); n = a[0]; } while (n >= 4294800000); return String(100000 + (n % 900000)); };
const cleanName = (s: unknown) => String(s || "").normalize("NFC").replace(/[^\p{L}\p{M}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
// wrong codes from one network: 30 in 15 minutes locks that network out of joining and pairing for 15 minutes
async function locked(k: string) {
  const [r] = await sql`select locked_until from trellis.login_attempts where k = ${k}`;
  return !!(r && r.locked_until && new Date(r.locked_until) > new Date());
}
async function fail(k: string, max: number) {
  await sql`insert into trellis.login_attempts (k, fails, first_at) values (${k}, 1, now())
    on conflict (k) do update set
      fails = case when trellis.login_attempts.first_at < now() - interval '15 minutes' then 1 else trellis.login_attempts.fails + 1 end,
      first_at = case when trellis.login_attempts.first_at < now() - interval '15 minutes' then now() else trellis.login_attempts.first_at end,
      locked_until = case when (case when trellis.login_attempts.first_at < now() - interval '15 minutes' then 1 else trellis.login_attempts.fails + 1 end) >= ${max}
        then now() + interval '15 minutes' else null end`;
}
async function newCode(scope: string) {
  for (let i = 0; i < 20; i++) {
    const c = code6();
    const [x] = await sql`select 1 from trellis.app_data where scope = ${scope} and key = ${c}`;
    const [g] = scope === "helmjoin" ? await sql`select 1 from helm.game_live where code = ${c}` : [];
    if (!x && !g) return c;
  }
  throw new Error("no code");
}
async function schoolOf(inst: string) {
  const [i] = await sql`select i.name, i.slug, i.logo_url, i.color_primary, i.color_secondary, s.data->'brand' b from trellis.institutions i
    left join trellis.app_data s on s.institution_id = i.id and s.scope = 'school/setup' and s.key = 'helm' where i.id = ${inst}`;
  if (!i) return null;
  const b = isObj(i.b) ? i.b : {};
  const http = (u: any) => (typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : "");
  const c: Record<string, string> = {};
  if (isObj(b.c)) Object.keys(b.c).slice(0, 8).forEach((k) => { if (HEXC.test(b.c[k])) c[k] = b.c[k].toUpperCase(); });
  if (HEXC.test(i.color_primary || "")) c.red = i.color_primary.toUpperCase();
  if (HEXC.test(i.color_secondary || "")) c.sky = i.color_secondary.toUpperCase();
  return { name: typeof b.name === "string" && b.name ? b.name.slice(0, 120) : i.name, short: typeof b.short === "string" ? b.short.slice(0, 16) : "", logo: http(b.crestUrl) || http(i.logo_url), c };
}
const t120 = (v: unknown) => String(v == null ? "" : v).slice(0, 120);
const SCENE_KINDS = ["eyes", "slide", "growthlog", "game", "poll"];
// what one student's device shows now: the teacher's beamed screen for the class (helm doc scene/<nk>), same rules as helm-student
async function sceneFor(p: Pass) {
  const now = Date.now();
  const [r] = await sql`select data from helm.docs where path = ${"scene/" + p.c}`;
  const d = r?.data;
  if (!d || !SCENE_KINDS.includes(d.kind) || !d.id) return null;
  const wait = d.onEnd === "wait" && d.v >= 2;
  if (d.endsAt && d.endsAt < now - 5000 && !wait) return null;
  if (d.at && now - Number(d.at) > 3 * 3600e3) return null;
  const timer = d.timer === "strict" ? "strict" : "soft", ended = !!(d.endsAt && now > Number(d.endsAt));
  const s: any = { id: t120(d.id), kind: d.kind, title: t120(d.title), sub: t120(d.sub), endsAt: Number(d.endsAt) || 0, code: "", poll: null, mine: null,
    timer, onEnd: wait ? "wait" : "next", ended, locked: ended && timer === "strict" };
  if (d.kind === "game") { const gm = isObj(d.game) ? d.game : {}; s.code = /^\d{6}$/.test(String(gm.code || d.code || "")) ? String(gm.code || d.code) : ""; }
  if (d.kind === "poll" && isObj(d.poll)) {
    const k = ["choice", "word", "rate"].includes(d.poll.kind) ? d.poll.kind : "choice";
    s.poll = { kind: k, prompt: t120(d.poll.prompt), options: k === "choice" ? (Array.isArray(d.poll.options) ? d.poll.options : []).slice(0, 8).map(t120) : [] };
    const [a] = await sql`select data->'answer' answer from helm.docs where path = ${"pollans/" + s.id + "/g_" + p.g}`;
    s.mine = a ? a.answer : null;
  }
  return s;
}
async function liveGame(p: Pass) {
  const [g] = await sql`select data from helm.docs where path = ${"live/" + p.c}`;
  const d = g?.data, now = Date.now();
  if (!d || d.kind !== "game" || !/^\d{6}$/.test(String(d.code || "")) || (d.endsAt && d.endsAt < now) || (d.startsAt && d.startsAt > now + 600000)) return null;
  const [row] = await sql`select active, created_by from helm.game_live where code = ${String(d.code)}`;
  if (!row || !row.active || row.created_by !== by(p.i)) return null;
  return { code: String(d.code), title: t120(d.title || "Class game"), game: String(d.game || "").slice(0, 8) };
}

/* ---------- class games: the helm-games engine, run here for students who joined with a pass ---------- */
const sha10 = async (x: string) => (await sha256(x)).slice(0, 10);
async function advance(code: string, inner?: () => unknown) {
  return await sql.begin(async (tx: any) => {
    const [row] = await tx`select state, cmds, active, cls from helm.game_live where code = ${code} for update`;
    if (!row) return null;
    let state = row.state;
    const cmds: any[] = Array.isArray(row.cmds) ? row.cmds : [];
    for (const c of cmds) if (c && c.op === "start" && !state && c.cfg) state = start(c.cfg);
    let active = row.active;
    const out = step(state, () => {
      for (const c of cmds) if (c && c.op !== "start") cmd(c);
      const r = inner ? inner() : undefined;
      return { r, pub: API.pack(), res: result() };
    });
    state = out.state;
    const o: any = out.r || {};
    let saved = false;
    if (state && state.ended && !state.saved) { state.saved = 1; saved = true; active = false; }
    if (cmds.some((c) => c && c.op === "close")) active = false;
    await tx`update helm.game_live set state = ${state ? tx.json(state) : null}, pub = ${o.pub ? tx.json(o.pub) : null}, cmds = '[]'::jsonb, active = ${active}, updated_at = now() where code = ${code}`;
    if (saved || !active) {
      if (o.res) await tx`insert into helm.docs (path, data, updated_by) values (${"games/" + code}, ${tx.json({ ...o.res, cls: row.cls, code, at: Date.now(), confirmed: false })}, 'helm-games')
        on conflict (path) do update set data = excluded.data, version = helm.docs.version + 1, updated_at = now()`;
      await tx`update helm.docs set data = jsonb_set(data, '{endsAt}', to_jsonb(${Date.now() + 60000}::bigint)), version = version + 1, updated_at = now() where path = ${"live/" + row.cls} and data->>'code' = ${code}`;
    }
    return { pub: o.pub, r: o.r, cls: row.cls, active };
  });
}
async function playGame(p: Pass, b: any) {
  const c = String(b?.code || "");
  if (!/^\d{6}$/.test(c)) return json({ ok: false, error: "bad_code" }, 400);
  const [row] = await sql`select cls, active, pub, state, created_by, extract(epoch from (now() - updated_at)) * 1000 age from helm.game_live where code = ${c}`;
  if (!row || row.created_by !== by(p.i)) return json({ ok: false, error: "no_session" }, 404);
  const pub = "u" + (await sha10(p.g + "|" + c));
  let act: any = null;
  if (b.a != null) {
    act = b.a;
    if (!act || typeof act !== "object" || typeof act.a !== "string" || act.a === "join" || JSON.stringify(act).length > 400) return json({ ok: false, error: "bad_action" }, 400);
  }
  if (!act && row.pub && row.pub.pl && row.pub.pl[pub] && Number(row.age) < 450) {
    const st: any = row.state, pl = st && st.pl && st.pl[pub];
    const sec = st && st.sx ? (st.sx[pub] ?? null) : st && st.g === "mut" && pl ? (pl.mut ? { m: 1, st: st.teams?.[pl.team]?.stash || 0 } : { m: 0 }) : null;
    return json({ ok: true, v: row.pub, me: pub, sec, now: Date.now(), active: row.active });
  }
  if (!row.active && !(row.pub && row.pub.pl && row.pub.pl[pub])) return json({ ok: false, error: "ended" }, 410);
  const r = await advance(c, () => { ensurePlayer(pub, p.n || "Player"); if (act) API.act(pub, act); return secretFor(pub); });
  if (!r) return json({ ok: false, error: "no_session" }, 404);
  return json({ ok: true, v: r.pub, me: pub, sec: r.r ?? null, now: Date.now(), active: r.active });
}

/* ---------- Helm's own live calls (staff), the same calls the live Helm makes with SQL ---------- */
async function rpc(me: Me, fn: string, a: any[]): Promise<any> {
  const ckOk = (x: unknown) => CK.test(String(x || ""));
  const mine = async (code: unknown) => {
    const c = String(code || "");
    if (!/^\d{6}$/.test(c)) return false;
    const [g] = await sql`select created_by from helm.game_live where code = ${c}`;
    return !!g && g.created_by === by(me.institution);
  };
  const bad = (m: string) => { throw Object.assign(new Error(m), { status: 400 }); };
  switch (fn) {
    case "game_new": {
      if (!ckOk(a[0]) || !isObj(a[1])) bad("bad_args");
      const cfg = a[1];
      if (JSON.stringify(cfg).length > 200_000) bad("too_large");
      if (cfg.url && !/^https:\/\/[^\s"'<>]{1,200}$/.test(String(cfg.url))) cfg.url = "";
      const [r] = await sql`select helm.game_new(${await nkOf(me.institution, a[0])}, ${sql.json(cfg)}, ${by(me.institution)}) r`;
      return r.r;
    }
    case "game_cmd": {
      if (!(await mine(a[0])) || !isObj(a[1])) return { ok: false };
      const [r] = await sql`select helm.game_cmd(${String(a[0])}, ${sql.json(a[1])}) r`;
      return r.r;
    }
    case "game_poll": {
      if (!(await mine(a[0]))) return null;
      const [r] = await sql`select helm.game_poll(${String(a[0])}) r`;
      return r.r;
    }
    case "game_current": {
      if (!ckOk(a[0])) return null;
      const [r] = await sql`select helm.game_current(${await nkOf(me.institution, a[0])}) r`;
      return r?.r ?? null;
    }
    case "scene_set": {
      if (!ckOk(a[0]) || !isObj(a[1])) bad("bad_args");
      const [r] = await sql`select helm.scene_set(${await nkOf(me.institution, a[0])}, ${sql.json(a[1])}, ${by(me.institution)}) r`;
      return r.r;
    }
    case "scene_clear_to": {
      if (!ckOk(a[0])) return null;
      const [r] = await sql`select helm.scene_clear_to(${await nkOf(me.institution, a[0])}) r`;
      return r?.r ?? null;
    }
    case "scene_to": // a screen for some students only needs them on a class list with ids; guests have none yet
      return { ok: true, n: 0 };
    case "poll_tally": {
      const id = String(a[0] || "");
      if (!/^[A-Za-z0-9._-]{4,40}$/.test(id) || !ckOk(a[1])) return { n: 0, answers: [] };
      const nk = await nkOf(me.institution, a[1]);
      const rows = await sql`select split_part(path, '/', 3) sid, data->'answer' a, data->>'n' n from helm.docs
        where path like ${"pollans/" + id + "/g\\_%"} and data->>'cls' = ${nk} order by updated_at limit 500`;
      return { n: rows.length, answers: rows.map((r: any) => ({ sid: r.sid, a: r.a, n: r.n || "" })) };
    }
    case "cp_state": return await CPS.state(me);
    case "cp_put": return await CPS.put(me, a[0], a[1]);
    case "cp_class": return await CPS.klass(me, a[0], a[1]);
    case "cp_send": return await CPS.send(me, a[0], a[1], a[2]);
    case "q_decks": case "q_deck": case "q_pflx_ids": return [];
    case "ba_deck_put": case "xlive_fx": return null;
  }
  bad("unknown_fn");
}
const isAdmin = (m: Me) => m.roles.includes("admin");
const isStaff = (m: Me) => m.roles.includes("admin") || m.roles.includes("educator");
const canWrite = (m: Me, p: string) => isStaff(m) || p.startsWith("stu/" + m.id + "/");
const isObj = (x: any) => x && typeof x === "object" && !Array.isArray(x);
const merge = (a: any, b: any): any => { const o = isObj(a) ? { ...a } : {}; Object.keys(b || {}).forEach((k) => { o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; }); return o; };

// the school's branding: its Trellis institution row, then its Helm setup (school/setup/helm)
const http = (u: any) => (typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : "");
async function brandOf(me: Me) {
  const [s] = await sql`select data->'brand' b from trellis.app_data where institution_id = ${me.institution} and scope = 'school/setup' and key = 'helm'`;
  const b = isObj(s?.b) ? s.b : {};
  const c: Record<string, string> = {};
  if (isObj(b.c)) Object.keys(b.c).slice(0, 8).forEach((k) => { if (HEXC.test(b.c[k])) c[k] = b.c[k].toUpperCase(); });
  const primary = HEXC.test(me.p1) ? me.p1.toUpperCase() : c.red || "", secondary = HEXC.test(me.p2) ? me.p2.toUpperCase() : c.sky || "";
  return { name: typeof b.name === "string" ? b.name.slice(0, 120) : me.schoolName, dept: typeof b.dept === "string" ? b.dept.slice(0, 120) : "",
    short: typeof b.short === "string" ? b.short.slice(0, 16) : me.slug.toUpperCase().slice(0, 16),
    logo: http(b.crestUrl) || http(me.logo), primary, secondary, c };
}
async function pflxLink(me: Me) {
  const [r] = await sql`select org_key, synced_at from trellis.pflx_orgs where institution_id = ${me.institution}`;
  return r || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/trellis-school/, "");
  try {
    if (path === "/v1/health") return json({ ok: true, app: "trellis-school", v: 4 });

    /* ---------- no account: a code from the class screen, or a student pass ---------- */
    if (req.method === "POST" && (path === "/v1/join" || path === "/v1/pair/claim")) {
      const b = await req.json().catch(() => null), code = String(b?.code || "").replace(/\D/g, "");
      const kip = "hj:" + (await sha256(ipOf(req)));
      if (await locked(kip)) return json({ ok: false, error: "too_many", msg: "Too many tries. Wait 15 minutes, then try again." }, 429);
      if (Math.random() < 0.05) {
        sql`delete from trellis.app_data where scope in ('helmjoin', 'helmpair') and (data->>'exp')::bigint < ${Date.now()}`.catch(() => {});
        sql`delete from helm.docs where path like 'pollans/%/g\\_%' and updated_by like 'ts:%' and updated_at < now() - interval '1 day'`.catch(() => {});
      }
      if (path === "/v1/pair/claim") {
        const [r] = code.length === 6 ? await sql`delete from trellis.app_data where scope = 'helmpair' and key = ${code} returning data` : [];
        if (!r || !(Number(r.data?.exp) > Date.now())) { await fail(kip, 30); return json({ ok: false, error: "bad_code", msg: "That code didn't work. Make a new one on the laptop." }, 404); }
        const tok = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
        const [p] = await sql`select p.id from trellis.people p where p.id = ${r.data.person} and p.active`;
        if (!p) return json({ ok: false, error: "bad_code", msg: "That account is not active." }, 404);
        await sql`insert into trellis.sessions (token_hash, person_id, portal) values (${await sha256(tok)}, ${p.id}, ${String(r.data.portal || "educator")})`;
        const m = await who(new Request(req.url, { headers: { authorization: "Bearer " + tok } }));
        if (!m) return json({ ok: false, error: "server" }, 500);
        return json({ ok: true, token: tok, me: { id: m.id, email: m.email, name: m.name, roles: m.roles, portal: m.portal, school: m.slug, schoolName: m.schoolName } });
      }
      const name = cleanName(b?.name);
      if (!name) return json({ ok: false, error: "bad_name", msg: "Type your first name." }, 400);
      let inst = "", nk = "", ck = "", game = "";
      if (code.length === 6) {
        const [j] = await sql`select institution_id, data from trellis.app_data where scope = 'helmjoin' and key = ${code}`;
        if (j && Number(j.data?.exp) > Date.now() && CK.test(String(j.data?.ck || ""))) { inst = j.institution_id; ck = j.data.ck; nk = await nkOf(inst, ck); }
        else {
          const [g] = await sql`select cls, created_by from helm.game_live where code = ${code} and active and created_by like 'ts:%'`;
          if (g) { inst = String(g.created_by).slice(3); nk = g.cls; game = code; }
        }
      }
      if (!inst) { await fail(kip, 30); return json({ ok: false, error: "bad_code", msg: "That code didn't work. Check the code on the class screen." }, 404); }
      const exp = Date.now() + 6 * 3600e3;
      const pass = await signPass({ k: "hg", i: inst, c: nk, ck, g: b64u(crypto.getRandomValues(new Uint8Array(9))), n: name, exp });
      return json({ ok: true, pass, name, ck, game, exp, school: await schoolOf(inst) });
    }
    if (req.method === "POST" && path.startsWith("/v1/stu/")) {
      const b = await req.json().catch(() => null), p = await readPass(b?.pass);
      if (!p) return json({ ok: false, error: "no_pass", msg: "Join again with the code on the class screen." }, 401);
      if (path === "/v1/stu/live") return json({ ok: true, now: Date.now(), scene: await sceneFor(p), game: await liveGame(p) });
      if (path === "/v1/stu/answer") {
        const s = await sceneFor(p);
        if (!s || s.kind !== "poll" || !s.poll || s.id !== String(b.sceneId || "")) return json({ ok: false, error: "no_poll", msg: "That poll has closed." }, 400);
        if (s.timer === "strict" && s.endsAt && Date.now() > s.endsAt + 1500) return json({ ok: false, error: "time_up", msg: "Time's up. Answers are locked." }, 400);
        let a: any = b.answer;
        if (s.poll.kind === "choice") { a = Number(a); if (!Number.isInteger(a) || a < 0 || a >= s.poll.options.length) return json({ ok: false, error: "bad_answer", msg: "Pick one answer." }, 400); }
        else if (s.poll.kind === "rate") { a = Number(a); if (!Number.isInteger(a) || a < 1 || a > 5) return json({ ok: false, error: "bad_answer", msg: "Pick 1 to 5." }, 400); }
        else { a = String(a || "").trim().slice(0, 40); if (!a) return json({ ok: false, error: "bad_answer", msg: "Type an answer." }, 400); }
        await sql`insert into helm.docs (path, data, updated_by) values (${"pollans/" + s.id + "/g_" + p.g}, ${sql.json({ answer: a, cls: p.c, n: p.n, at: Date.now() })}, ${by(p.i)})
          on conflict (path) do update set data = excluded.data, version = helm.docs.version + 1, updated_at = now(), updated_by = excluded.updated_by`;
        return json({ ok: true, answer: a });
      }
      if (path === "/v1/stu/game") return await playGame(p, b);
      return json({ ok: false, error: "not_found" }, 404);
    }

    const me = await who(req);
    if (!me) return json({ error: "sign in" }, 401);

    /* ---------- v3 staff: live calls, join codes, phone pairing ---------- */
    if (req.method === "POST" && (path === "/v1/rpc" || path === "/v1/live/code" || path === "/v1/pair")) {
      if (!isStaff(me)) return json({ error: "staff only" }, 403);
      const b = await req.json().catch(() => ({}));
      if (path === "/v1/rpc") {
        try { return json({ ok: true, r: await rpc(me, String(b?.fn || ""), Array.isArray(b?.args) ? b.args : []) }); }
        catch (e: any) { if (e?.status >= 400) return json({ ok: false, error: e.message }, e.status); throw e; }
      }
      if (path === "/v1/live/code") {
        const ck = String(b?.ck || "");
        if (!CK.test(ck)) return json({ error: "bad class" }, 400);
        if (!b?.fresh) {
          const [x] = await sql`select key, data from trellis.app_data where institution_id = ${me.institution} and scope = 'helmjoin' and data->>'ck' = ${ck}
            and (data->>'exp')::bigint > ${Date.now() + 3600e3} order by updated_at desc limit 1`;
          if (x) return json({ code: x.key, ck, exp: Number(x.data.exp) });
        }
        await sql`delete from trellis.app_data where institution_id = ${me.institution} and scope = 'helmjoin' and data->>'ck' = ${ck}`;
        const code = await newCode("helmjoin"), exp = Date.now() + 12 * 3600e3;
        await sql`insert into trellis.app_data (institution_id, scope, key, data, updated_by, updated_at) values (${me.institution}, 'helmjoin', ${code}, ${sql.json({ ck, exp })}, ${me.id}, now())`;
        return json({ code, ck, exp });
      }
      const code = await newCode("helmpair"), exp = Date.now() + 600e3;
      await sql`delete from trellis.app_data where institution_id = ${me.institution} and scope = 'helmpair' and data->>'person' = ${me.id}`;
      await sql`insert into trellis.app_data (institution_id, scope, key, data, updated_by, updated_at) values (${me.institution}, 'helmpair', ${code}, ${sql.json({ person: me.id, portal: me.portal || "educator", exp })}, ${me.id}, now())`;
      return json({ code, exp });
    }

    if (path === "/v1/brand") {
      const link = await pflxLink(me);
      return json({ school: me.slug, schoolName: me.schoolName, brand: await brandOf(me), pflx: link ? { org: link.org_key } : null });
    }

    if (path === "/v1/pflx" && req.method === "GET") {
      if (!isStaff(me)) return json({ error: "staff only" }, 403);
      const link = await pflxLink(me);
      if (!link) return json({ linked: false });
      const [o] = await sql`select data->'orgs'->${link.org_key} o from public.app_data where key = 'pflx_organizations'`;
      const org = isObj(o?.o) ? o.o : null;
      const [n] = await sql`select count(*)::int n from trellis.learner_links where institution_id = ${me.institution} and kind = 'pflx_player' and active`;
      return json({ linked: true, syncedAt: iso(link.synced_at), players: n.n, org: org && {
        key: link.org_key, name: org.name || "", short: org.shortName || "", subscription: org.subscription || "free", active: org.active !== false,
        cohorts: Array.isArray(org.cohorts) ? org.cohorts : [], hasLogo: !!org.logo, trellis: org.trellisSchool || "" } });
    }

    if (path === "/v1/pflx/sync" && req.method === "POST") {
      if (!isAdmin(me)) return json({ error: "admins only" }, 403);
      const link = await pflxLink(me);
      if (!link) return json({ error: "This school isn't linked to a PFLX organization yet." }, 409);
      const b = await brandOf(me), key = link.org_key;
      const patch: Record<string, unknown> = { name: b.name || me.schoolName, shortName: b.short, trellisSchool: me.slug,
        brandColors: { primary: b.primary, secondary: b.secondary, ...b.c }, trellisSyncedAt: new Date().toISOString() };
      const fresh = { name: patch.name, shortName: b.short, subscription: "free", contact: null, cohorts: [], maxPlayers: null, active: true };
      const out = await sql.begin(async (tx: any) => {
        const [row] = await tx`select data from public.app_data where key = 'pflx_organizations' for update`;
        if (!row) return null;
        const cur = isObj(row.data?.orgs?.[key]) ? row.data.orgs[key] : null;
        const next: Record<string, unknown> = { ...(cur || fresh), ...patch };
        if (!cur?.logo && b.logo) next.logo = b.logo;
        const prev = cur ? Object.fromEntries(Object.entries(cur).filter(([k]) => k !== "logo")) : null;
        await tx`update public.app_data set data = jsonb_set(data, ${["orgs", key]}::text[], ${sql.json(next)}, true), updated_at = now() where key = 'pflx_organizations'`;
        await tx`update trellis.pflx_orgs set synced_at = now(), prev = ${prev ? sql.json(prev) : null} where institution_id = ${me.institution}`;
        return { created: !cur, logoAdded: !cur?.logo && !!b.logo };
      });
      if (!out) return json({ error: "PFLX organizations aren't set up yet." }, 409);
      return json({ ok: true, org: key, ...out });
    }

    if (path === "/v1/helm/doc") {
      if (req.method === "GET" || req.method === "DELETE") {
        const p = url.searchParams.get("p") || "";
        if (!PATH.test(p)) return json({ error: "bad path" }, 400);
        if (req.method === "GET") {
          const [r] = await sql`select data, updated_at from trellis.app_data where institution_id = ${me.institution} and scope = 'helm' and key = ${p}`;
          return json({ exists: !!r, data: r?.data ?? null, at: iso(r?.updated_at) });
        }
        if (!canWrite(me, p)) return json({ error: "not allowed" }, 403);
        await sql`delete from trellis.app_data where institution_id = ${me.institution} and scope = 'helm' and key = ${p}`;
        await sql`insert into trellis.app_data (institution_id, scope, key, data, updated_by, updated_at)
          values (${me.institution}, 'helmgone', ${p}, '{}'::jsonb, ${me.id}, now())
          on conflict (institution_id, scope, key) do update set updated_at = now()`;
        return json({ ok: true });
      }
      if (req.method === "PUT") {
        const b = await req.json().catch(() => null), p = String(b?.p || "");
        if (!PATH.test(p) || b.data === undefined) return json({ error: "body must be {p, data}" }, 400);
        if (!canWrite(me, p)) return json({ error: "not allowed" }, 403);
        if (JSON.stringify(b.data).length > 1_500_000) return json({ error: "too large" }, 413);
        const out = await sql.begin(async (tx: any) => {
          const [cur] = await tx`select data from trellis.app_data where institution_id = ${me.institution} and scope = 'helm' and key = ${p} for update`;
          const data = b.merge ? merge(cur?.data, b.data) : b.data;
          const [x] = await tx`insert into trellis.app_data (institution_id, scope, key, data, updated_by, updated_at)
            values (${me.institution}, 'helm', ${p}, ${sql.json(data === null ? {} : data)}, ${me.id}, clock_timestamp())
            on conflict (institution_id, scope, key) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = clock_timestamp() returning updated_at`;
          await tx`delete from trellis.app_data where institution_id = ${me.institution} and scope = 'helmgone' and key = ${p}`;
          return x;
        });
        return json({ ok: true, at: iso(out.updated_at) });
      }
    }

    if (path === "/v1/helm/changes" && req.method === "GET") {
      const since = Date.parse(url.searchParams.get("since") || "") || Date.now() - 60_000;
      const s = new Date(since).toISOString();
      const [{ now }] = await sql`select clock_timestamp() now`;
      const docs = await sql`select scope, key, case when scope = 'helm' then data end data, updated_at from trellis.app_data
        where institution_id = ${me.institution} and scope in ('helm', 'helmgone') and updated_at > ${s} order by updated_at limit 500`;
      const room = await sql`select key, data, updated_at from trellis.app_data
        where institution_id = ${me.institution} and scope = 'helmroom' and updated_at > ${s} order by updated_at limit 300`;
      return json({ now: iso(now),
        docs: docs.map((r: any) => ({ p: r.key, data: r.data, at: iso(r.updated_at), gone: r.scope === "helmgone" })),
        room: room.map((r: any) => ({ id: r.key, ev: r.data?.ev, data: r.data?.data, from: r.data?.from, at: iso(r.updated_at) })) });
    }

    if (path === "/v1/helm/room" && req.method === "POST") {
      const b = await req.json().catch(() => null), ev = String(b?.ev || "");
      if (!/^[A-Za-z0-9_\-.:]{1,60}$/.test(ev)) return json({ error: "bad event" }, 400);
      if (JSON.stringify(b?.data ?? null).length > 200_000) return json({ error: "too large" }, 413);
      if (!isStaff(me) && !ev.startsWith("stu")) return json({ error: "not allowed" }, 403);
      const id = Date.now().toString(36) + "-" + hex(crypto.getRandomValues(new Uint8Array(6)).buffer);
      await sql`insert into trellis.app_data (institution_id, scope, key, data, updated_by, updated_at)
        values (${me.institution}, 'helmroom', ${id}, ${sql.json({ ev, data: b?.data ?? null, from: String(b?.from || "").slice(0, 40) })}, ${me.id}, clock_timestamp())`;
      if (Math.random() < 0.05) sql`delete from trellis.app_data where scope = 'helmroom' and updated_at < now() - interval '10 minutes'`.catch(() => {});
      return json({ ok: true, id });
    }

    if (path === "/v1/asset" && req.method === "GET") {
      if (!isStaff(me)) return json({ error: "staff only" }, 403);
      const p = url.searchParams.get("p") || "";
      if (!PATH.test(p)) return json({ error: "bad path" }, 400);
      const r = await fetch(`${SB}/storage/v1/object/sign/school-assets/${me.slug}/${p}`, {
        method: "POST", headers: { authorization: "Bearer " + SRK, apikey: SRK, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: 3600 }) });
      if (!r.ok) return json({ error: "not found" }, 404);
      const j = await r.json();
      return new Response(null, { status: 302, headers: { ...CORS, location: `${SB}/storage/v1${j.signedURL}`, "cache-control": "private, max-age=300" } });
    }
    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "server error" }, 500);
  }
});
