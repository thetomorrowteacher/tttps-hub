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
import postgres from "npm:postgres@3.4.4";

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
const HEXC = /^#[0-9a-fA-F]{6}$/;
const PATH = /^[A-Za-z0-9_\-.~:@+]{1,120}(\/[A-Za-z0-9_\-.~:@+]{1,120}){0,9}$/;

type Me = { id: string; roles: string[]; institution: string; slug: string; schoolName: string; logo: string; p1: string; p2: string };
async function who(req: Request): Promise<Me | null> {
  const h = req.headers.get("authorization") || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!/^[0-9a-f]{64}$/.test(tok)) return null;
  const [r] = await sql`select p.id, p.roles, p.institution_id, i.slug, i.name, i.logo_url, i.color_primary, i.color_secondary
    from trellis.sessions s join trellis.people p on p.id = s.person_id join trellis.institutions i on i.id = p.institution_id
    where s.token_hash = ${await sha256(tok)} and s.expires_at > now() and p.active`;
  if (!r) return null;
  return { id: r.id, roles: r.roles, institution: r.institution_id, slug: r.slug, schoolName: r.name, logo: r.logo_url || "", p1: r.color_primary || "", p2: r.color_secondary || "" };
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
    if (path === "/v1/health") return json({ ok: true, app: "trellis-school", v: 2 });
    const me = await who(req);
    if (!me) return json({ error: "sign in" }, 401);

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
