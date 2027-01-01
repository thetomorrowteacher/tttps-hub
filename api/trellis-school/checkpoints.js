// Projects and checkpoints for Helm (1 Jan 2027): the school's own map, lined up with PFLX Mission Control, and the way a
// checkpoint level goes from Helm to Trellis.
//   Map: trellis.app_data, scope 'school/setup', key 'checkpoints', format helm.checkpoints.v1 (one per school, never in the repo):
//     {format, projects: [{id, name, mc, cps: [{id, title, phase, start, end, type, std: [code], mc: {cp, tasks: [id]}}]}]}
//     id is the checkpoint's number as grades refer to it (like CP3) and is unique across the map. mc = Mission Control ids.
//     Helm and PFLX checkpoints share the same windows (start, end): Helm shows the number, PFLX the Greek letter. Both the
//     letters and the dates are the school's data and can change; the number can't once it has results.
//   Mission Control is only read (names, ids, counts of approved work). Helm never changes it here.
//   Levels 1 to 4 are sent to trellis-api POST /v1/evidence (Trellis's own contract) as Trellis learner ids, never names.
//   Trellis reads approved Mission Control tasks itself once an admin maps them there (connect.pmap). For those students and
//   standards Helm sends nothing of its own, so no work counts twice. A student without PFLX still gets Helm's level.
//   A result only ever goes to the signed-in teacher's own school, for students who belong to it.
//   Nothing is sent until a Trellis admin turns Helm on for the school (school/setup/connect {helm: true}).
// Plain JS with its database and fetch passed in, so it can be tested without Deno.
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/, MCID = /^[A-Za-z0-9._:-]{1,80}$/;
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const str = (v, n) => (typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, n);
const arr = (v) => (Array.isArray(v) ? v : []);
const bad = (m, status = 400) => { throw Object.assign(new Error(m), { status }); };
const DAY = (v) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) ? v : "");
const GONE = ["archived", "deleted"];

export function cleanMap(raw) {
  if (!isObj(raw) || !Array.isArray(raw.projects)) bad("The checkpoint map is not in the right shape.");
  if (raw.projects.length > 40) bad("A school can have up to 40 projects.");
  const pids = new Set(), ids = new Set();
  const projects = raw.projects.map((p) => {
    const name = str(p?.name, 120), id = str(p?.id, 24);
    if (!name) bad("Give every project a name.");
    if (!ID.test(id) || pids.has(id)) bad(`The project ${name} needs its own id.`);
    pids.add(id);
    if (arr(p.cps).length > 60) bad(`${name} has more than 60 checkpoints.`);
    const cps = arr(p.cps).map((c) => {
      const cid = str(c?.id, 40);
      if (!ID.test(cid)) bad(`In ${name}, give every checkpoint a number like CP3 (letters and numbers only).`);
      if (ids.has(cid.toLowerCase())) bad(`${cid} is used twice. Each checkpoint number can appear once.`);
      ids.add(cid.toLowerCase());
      const start = DAY(c.start), end = DAY(c.end);
      if (start && end && end < start) bad(`${cid} ends before it starts.`);
      return { id: cid, title: str(c.title, 120), phase: str(c.phase, 80), start, end, type: c.type === "summative" ? "summative" : "formative",
        std: [...new Set(arr(c.std).map((x) => str(x, 40)).filter(Boolean))].slice(0, 12),
        mc: { cp: MCID.test(c.mc?.cp || "") ? c.mc.cp : "", tasks: [...new Set(arr(c.mc?.tasks).filter((t) => typeof t === "string" && MCID.test(t)))].slice(0, 60) } };
    });
    return { id, name, mc: MCID.test(p.mc || "") ? p.mc : "", cps };
  });
  return { format: "helm.checkpoints.v1", projects };
}

// Mission Control items a school may see: its own cohorts' and PFLX's shared ones, not those only for another organization
export function visible(items, mine, others) {
  return items.filter((x) => {
    const c = arr(x.cohorts);
    return !c.length || c.some((n) => mine.has(n)) || !c.every((n) => others.has(n));
  });
}

// the Mission Control tasks of a checkpoint: the ones picked in the map, else every task of its checkpoint in its project
export function tasksOf(project, cp, tasks) {
  if (cp.mc.tasks.length) return cp.mc.tasks.filter((id) => tasks.some((t) => t.id === id));
  if (!cp.mc.cp) return [];
  return tasks.filter((t) => t.cp === cp.mc.cp && (!project.mc || t.project === project.mc)).map((t) => t.id);
}

export function makeCheckpoints({ sql, fetch, trellisApi, bridgeKey, sha256 }) {
  const isAdmin = (me) => me.roles.includes("admin");

  async function load(me) {
    const [r] = await sql`select data, updated_at from trellis.app_data where institution_id = ${me.institution} and scope = 'school/setup' and key = 'checkpoints'`;
    let map = { format: "helm.checkpoints.v1", projects: [] };
    if (r) map = cleanMap(r.data);
    return { map, at: r ? new Date(r.updated_at).toISOString() : null };
  }
  async function linkedOrg(me) {
    const [r] = await sql`select org_key from trellis.pflx_orgs where institution_id = ${me.institution}`;
    return r?.org_key || "";
  }
  async function connect(me) {
    const [r] = await sql`select data from trellis.app_data where institution_id = ${me.institution} and scope = 'school/setup' and key = 'connect'`;
    const d = isObj(r?.data) ? r.data : {};
    return { helm: d.helm === true, pmap: d.pflx === true && isObj(d.pmap) ? d.pmap : {} };
  }
  // the standards Trellis already takes from Mission Control for these tasks, and the students it takes them for
  const covered = (pmap, ids) => new Set(ids.flatMap((t) => arr(pmap[t]?.std).map((x) => str(x, 40))));
  async function players(me, lids) {
    if (!lids.length) return new Set();
    return new Set((await sql`select lid from trellis.learner_links where institution_id = ${me.institution} and kind = 'pflx_player' and active and lid = any(${lids})`).map((r) => r.lid));
  }
  async function missionControl(org) {
    if (!org) return { projects: [], checkpoints: [], tasks: [] };
    const rows = await sql`select key, x->>'id' id, left(coalesce(x->>'name', x->>'title', ''), 140) name, x->>'projectId' project,
        coalesce(nullif(x->>'checkpointId', ''), nullif(x->>'roundId', '')) cp, x->>'startDate' s, x->>'endDate' e,
        case when key = 'pflx_mc_checkpoints' then x->'assignedTo' else coalesce(x->'cohortIds', x->'cohorts') end cohorts
      from public.app_data, jsonb_array_elements(case when jsonb_typeof(data->'items') = 'array' then data->'items' else '[]'::jsonb end) x
      where key in ('pflx_mc_projects', 'pflx_mc_checkpoints', 'pflx_mc_tasks') and coalesce(x->>'id', '') <> ''
        and not coalesce(x->>'status', '') = any(${GONE})`;
    const groups = await sql`select x->>'id' id, x->>'name' name from public.app_data, jsonb_array_elements(coalesce(data->'items', '[]'::jsonb)) x where key = 'pflx_mc_cohortgroups'`;
    const orgs = await sql`select o.key, o.value->'cohorts' cohorts from public.app_data, jsonb_each(coalesce(data->'orgs', '{}'::jsonb)) o where public.app_data.key = 'pflx_organizations'`;
    const names = new Map(groups.map((g) => [g.id, g.name]));
    const mine = new Set(), others = new Set();
    orgs.forEach((o) => arr(o.cohorts).forEach((c) => (o.key === org ? mine : others).add(c)));
    const all = visible(rows.map((r) => ({ ...r, cohorts: arr(r.cohorts).map((c) => names.get(c) || c) })), mine, others);
    const of = (k) => all.filter((r) => r.key === k);
    return {
      projects: of("pflx_mc_projects").map((r) => ({ id: r.id, name: r.name })),
      checkpoints: of("pflx_mc_checkpoints").map((r) => ({ id: r.id, name: r.name, start: r.s || "", end: r.e || "" })),
      tasks: of("pflx_mc_tasks").map((r) => ({ id: r.id, name: r.name, project: r.project || "", cp: r.cp || "" })),
    };
  }
  // the school's students behind Helm's seat ids; a teacher who is not an admin reaches only their own Trellis classes
  async function learners(me, seats) {
    const ids = [...new Set(arr(seats).map((s) => String(s || "")).filter((s) => s && s.length <= 80))].slice(0, 200);
    if (!ids.length) return [];
    const rows = await sql`select value seat, lid from trellis.learner_links where institution_id = ${me.institution} and kind = 'helm_seat' and active and value = any(${ids})`;
    if (isAdmin(me)) return rows;
    const cls = await sql`select data->'students' s from trellis.app_data where institution_id = ${me.institution} and scope = 'school/classes'
      and (data->>'owner' = ${me.id} or coalesce(data->'teachers', '[]'::jsonb) @> jsonb_build_array(${me.id}::text))`;
    const ok = new Set(), hs = [];
    for (const c of cls) for (const x of arr(c.s)) { if (x?.lid) ok.add(String(x.lid)); if (x?.email) hs.push(await sha256(String(x.email).trim().toLowerCase())); }
    if (hs.length) (await sql`select lid from trellis.learner_links where institution_id = ${me.institution} and kind = 'email_sha256' and active and value = any(${hs})`).forEach((r) => ok.add(r.lid));
    return rows.filter((r) => ok.has(r.lid));
  }
  const find = (map, id) => {
    for (const p of map.projects) for (const c of p.cps) if (c.id === id) return { p, c };
    return bad("That checkpoint is not in this school's map.", 404);
  };

  return {
    // everything the Helm card needs to draw
    async state(me) {
      const [{ map, at }, org, on] = await Promise.all([load(me), linkedOrg(me), connect(me)]);
      const mc = await missionControl(org);
      // each Mission Control task carries the checkpoint number it belongs to
      map.projects.forEach((p) => p.cps.forEach((c) => tasksOf(p, c, mc.tasks).forEach((id) => mc.tasks.forEach((t) => { if (t.id === id && !t.no) t.no = c.id; }))));
      return { map, at, admin: isAdmin(me), linked: !!org, on: on.helm, mc };
    },
    // save the map (admins). `at` is the version it was edited from, so two people never overwrite each other
    async put(me, raw, at) {
      if (!isAdmin(me)) bad("Only a school admin can change the checkpoint map.", 403);
      const map = cleanMap(raw), ids = map.projects.flatMap((p) => p.cps.map((c) => c.id));
      const used = await sql`select distinct split_part(e.ref, '|', 1) id from trellis.evidence e join trellis.learners l on l.lid = e.lid
        where l.institution_id = ${me.institution} and e.source = 'helm' and e.kind = 'checkpoint'`;
      const lost = used.map((r) => r.id).filter((id) => !ids.includes(id));
      if (lost.length) bad(`${lost.join(", ")} already has results in Trellis, so its number has to stay.`, 409);
      const saved = at
        ? await sql`update trellis.app_data set data = ${sql.json(map)}, updated_by = ${me.id}, updated_at = date_trunc('milliseconds', clock_timestamp())
            where institution_id = ${me.institution} and scope = 'school/setup' and key = 'checkpoints' and date_trunc('milliseconds', updated_at) = ${at}::timestamptz returning updated_at`
        : await sql`insert into trellis.app_data (institution_id, scope, key, data, updated_by, updated_at)
            values (${me.institution}, 'school/setup', 'checkpoints', ${sql.json(map)}, ${me.id}, date_trunc('milliseconds', clock_timestamp()))
            on conflict (institution_id, scope, key) do nothing returning updated_at`;
      if (!saved.length) bad("Someone else changed the map. Open it again, then make your change.", 409);
      return { map, at: new Date(saved[0].updated_at).toISOString() };
    },
    // one class on one checkpoint: approved Mission Control work, and the level Trellis has from Helm
    async klass(me, cpId, seats) {
      const { map } = await load(me), { p, c } = find(map, String(cpId || ""));
      const org = await linkedOrg(me), ids = tasksOf(p, c, (await missionControl(org)).tasks);
      const ls = await learners(me, seats), lids = ls.map((l) => l.lid), by = {};
      const cov = covered((await connect(me)).pmap, ids), pl = cov.size ? await players(me, lids) : new Set(), all = c.std.length > 0 && c.std.every((s) => cov.has(s));
      ls.forEach((l) => { by[l.seat] = { lvl: 0, done: 0, waiting: 0, auto: all && pl.has(l.lid) }; });
      if (lids.length) {
        const ev = await sql`select lid, max(score) score from trellis.evidence where lid = any(${lids}) and source = 'helm' and kind = 'checkpoint'
          and split_part(ref, '|', 1) = ${c.id} and score is not null group by lid`;
        ev.forEach((e) => ls.filter((l) => l.lid === e.lid).forEach((l) => { by[l.seat].lvl = Math.round(Number(e.score) * 3) + 1; }));
      }
      if (lids.length && ids.length) {
        const subs = await sql`select ll.lid, count(distinct x->>'id') filter (where y->>'status' = 'approved')::int done,
            count(distinct x->>'id') filter (where coalesce(y->>'status', '') not in ('approved', 'rejected'))::int waiting
          from public.app_data, jsonb_array_elements(data->'items') x,
            jsonb_array_elements(case when jsonb_typeof(x->'submissions') = 'array' then x->'submissions' else '[]'::jsonb end) y
            join trellis.learner_links ll on ll.kind = 'pflx_player' and ll.active and ll.institution_id = ${me.institution} and ll.value = y->>'playerId'
          where key = 'pflx_mc_tasks' and x->>'id' = any(${ids}) and ll.lid = any(${lids}) group by ll.lid`;
        subs.forEach((s) => ls.filter((l) => l.lid === s.lid).forEach((l) => { by[l.seat].done = s.done; by[l.seat].waiting = s.waiting; }));
      }
      return { tasks: ids.length, seats: by };
    },
    // levels from Helm to Trellis. The standards, type and title come from the saved map, not from the browser
    async send(me, cpId, cls, rows) {
      const con = await connect(me);
      if (!con.helm) bad("Trellis is not taking results from Helm yet. A school admin turns Helm on in Trellis first.", 409);
      const { map } = await load(me), { p, c } = find(map, String(cpId || ""));
      if (!c.std.length) bad(`Add a standard to ${c.id} first. Trellis files every result under a standard.`);
      const lv = new Map();
      arr(rows).slice(0, 200).forEach((r) => { const n = Number(r?.lvl); if (Number.isInteger(n) && n >= 1 && n <= 4) lv.set(String(r.seat || ""), n); });
      if (!lv.size) bad("Pick a level for at least one student.");
      const ls = await learners(me, [...lv.keys()]), at = new Date().toISOString();
      const unlinked = [...lv.keys()].filter((s) => !ls.some((l) => l.seat === s));
      const cov = covered(con.pmap, Object.keys(con.pmap).length ? tasksOf(p, c, (await missionControl(await linkedOrg(me))).tasks) : []);
      const pl = cov.size ? await players(me, ls.map((l) => l.lid)) : new Set();
      const items = ls.flatMap((l) => c.std.filter((std) => !(cov.has(std) && pl.has(l.lid))).map((std) => ({ student: { lid: l.lid }, std, score: lv.get(l.seat) - 1, max: 3, type: c.type,
        checkpoint: { id: c.id, title: `${p.name}: ${c.title || c.id}` }, cls: str(cls, 40), at })));
      if (!items.length) return { sent: 0, unlinked };
      const sent = new Set(items.map((i) => i.student.lid)).size;
      const key = await bridgeKey();
      if (!key) bad("Helm has no key for Trellis on this server.", 503);
      const r = await fetch(trellisApi + "/v1/evidence", { method: "POST", headers: { "content-type": "application/json", "x-ttt-key": key }, body: JSON.stringify({ items }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok || j.added !== items.length) bad("Trellis did not take every result. Try again.", 502);
      return { sent, unlinked };
    },
  };
}
