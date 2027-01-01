// Tests api/trellis-school/checkpoints.js against a throwaway Postgres (TEST_DB). Made-up data only. It drops and remakes its schemas.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import postgres from "postgres";
import { makeCheckpoints, cleanMap } from "../api/trellis-school/checkpoints.js";

if (!/@?(localhost|127\.0\.0\.1)|host=\//.test(process.env.TEST_DB || "")) throw new Error("TEST_DB must be a local database");
const sql = postgres(process.env.TEST_DB, { onnotice() {} });
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b", U = "00000000-0000-0000-0000-000000000001";
await sql.unsafe(`drop schema if exists trellis cascade; drop table if exists public.app_data; create schema trellis;
create table public.app_data (key text primary key, data jsonb);
create table trellis.app_data (institution_id uuid, scope text, key text, data jsonb, updated_by uuid, updated_at timestamptz default now(), primary key (institution_id, scope, key));
create table trellis.pflx_orgs (institution_id uuid, org_key text);
create table trellis.learners (lid text primary key, institution_id uuid);
create table trellis.learner_links (institution_id uuid, kind text, value text, lid text, active boolean default true);
create table trellis.evidence (id bigserial, lid text, source text, kind text, ref text, score numeric);
insert into trellis.pflx_orgs values ('${A}', 'AAA');
insert into trellis.learners values ('L1', '${A}'), ('L2', '${A}'), ('L9', '${B}');
insert into trellis.learner_links values ('${A}','helm_seat','s1','L1'), ('${A}','helm_seat','s2','L2'), ('${B}','helm_seat','s9','L9'),
  ('${A}','pflx_player','pl1','L1'), ('${A}','pflx_player','pl2','L2'), ('${B}','pflx_player','pl9','L9');`);
const put = (key, data) => sql`insert into public.app_data values (${key}, ${sql.json(data)})`;
await put("pflx_organizations", { orgs: { AAA: { cohorts: ["Red"] }, BBB: { cohorts: ["Blue"] } } });
await put("pflx_mc_cohortgroups", { items: [{ id: "g1", name: "Red" }, { id: "g2", name: "Blue" }, { id: "g3", name: "Shared" }] });
await put("pflx_mc_projects", { items: [{ id: "pr1", name: "Poster", cohortIds: ["g3"] }, { id: "pr2", name: "Blue only", cohortIds: ["g2"] }, { id: "pr3", name: "Old", status: "archived" }] });
await put("pflx_mc_checkpoints", { items: [{ id: "mcA", name: "Alpha", assignedTo: "all", startDate: "2027-01-05" }, { id: "mcB", name: "Beta", assignedTo: ["Red"] }] });
const sub = (playerId, status) => ({ playerId, status });
await put("pflx_mc_tasks", { items: [
  { id: "t1", title: "Sketch", projectId: "pr1", checkpointId: "mcA", submissions: [sub("pl1", "approved"), sub("pl2", "submitted"), sub("pl9", "approved")] },
  { id: "t2", title: "Draft", projectId: "pr1", roundId: "mcA", submissions: [sub("pl1", "approved"), sub("pl1", "approved"), sub("pl2", "rejected")] },
  { id: "t3", title: "Elsewhere", projectId: "prX", checkpointId: "mcA", submissions: [sub("pl1", "approved")] }] });

const calls = []; let reply = null;
const cps = makeCheckpoints({ sql, trellisApi: "http://trellis", sha256: async (s) => createHash("sha256").update(s).digest("hex"), bridgeKey: async () => "test-key",
  fetch: async (u, o) => { const items = JSON.parse(o.body).items; calls.push({ u, key: o.headers["x-ttt-key"], items });
    for (const i of items) await sql`insert into trellis.evidence (lid, source, kind, ref, score) values (${i.student.lid}, 'helm', 'checkpoint', ${i.checkpoint.id + "|" + i.std}, ${i.score / i.max})`;
    return { ok: true, json: async () => reply || { ok: true, added: items.length, skipped: 0 } }; } });
const admin = { id: U, institution: A, roles: ["admin"] }, teacher = { id: U, institution: A, roles: ["educator"] };
const fails = (p, re, status) => assert.rejects(p, (e) => re.test(e.message) && e.status === status);
const cp = (id, o = {}) => ({ id, title: "Research", phase: "Explore", type: "formative", std: ["S1", "S2"], mc: { cp: "mcA", tasks: [] }, ...o });
const map = (...c) => ({ projects: [{ id: "p1", name: "Poster project", mc: "pr1", cps: c }] });

// the map's rules
assert.throws(() => cleanMap(map(cp("CP3"), cp("cp3"))), /used twice/);
assert.throws(() => cleanMap(map(cp("CP 3"))), /number like CP3/);
// what a school sees: shared and its own Mission Control items, not another organization's or archived ones
let s = await cps.state(admin);
assert.deepEqual([s.at, s.admin, s.linked, s.on], [null, true, true, false]);
assert.deepEqual([s.mc.projects.map((p) => p.id), s.mc.checkpoints.length, s.mc.tasks.length], [["pr1"], 2, 3]);
assert.equal((await cps.state({ ...admin, institution: B })).mc.projects.length, 0);
// saving
await fails(cps.put(teacher, map(cp("CP3")), null), /Only a school admin/, 403);
const one = await cps.put(admin, map(cp("CP3"), cp("CP4", { std: [] })), null);
await fails(cps.put(admin, map(cp("CP3")), null), /Someone else/, 409);
const two = await cps.put(admin, map(cp("CP3"), cp("CP4", { std: [] })), one.at);
await fails(cps.put(admin, map(cp("CP3")), one.at), /Someone else/, 409);
// Mission Control progress: only this project's tasks, only this school's students
let k = await cps.klass(admin, "CP3", ["s1", "s2", "s9", "nobody"]);
assert.deepEqual(k, { tasks: 2, seats: { s1: { lvl: 0, done: 2, waiting: 0, auto: false }, s2: { lvl: 0, done: 0, waiting: 1, auto: false } } });
// sending: off until Trellis has Helm on
const rows = [{ seat: "s1", lvl: 4 }, { seat: "s9", lvl: 4 }, { seat: "s2", lvl: 7 }];
await fails(cps.send(admin, "CP3", "6A", rows), /not taking results/, 409);
assert.equal(calls.length, 0);
await sql`insert into trellis.app_data (institution_id, scope, key, data) values (${A}, 'school/setup', 'connect', '{"helm":true}')`;
await fails(cps.send(admin, "CP4", "6A", rows), /Add a standard to CP4/, 400);
await fails(cps.send(admin, "CP9", "6A", rows), /not in this school/, 404);
assert.deepEqual(await cps.send(admin, "CP3", "6A", rows), { sent: 1, unlinked: ["s9"] });
assert.equal(calls[0].u, "http://trellis/v1/evidence"); assert.equal(calls[0].key, "test-key");
assert.deepEqual(calls[0].items.map((i) => [i.student, i.std, i.score, i.max, i.type, i.checkpoint]), ["S1", "S2"].map((x) => [{ lid: "L1" }, x, 3, 3, "formative", { id: "CP3", title: "Poster project: Research" }]));
k = await cps.klass(admin, "CP3", ["s1"]); assert.equal(k.seats.s1.lvl, 4);
reply = { ok: true, added: 1, skipped: 1 };
await fails(cps.send(admin, "CP3", "6A", [{ seat: "s2", lvl: 2 }]), /did not take every/, 502);
reply = null;
// work Trellis already counts from Mission Control is not sent twice; a student without PFLX still gets Helm's level
const pmap = (std) => sql`update trellis.app_data set data = ${sql.json({ helm: true, pflx: true, pmap: { t1: { std } } })} where key = 'connect'`;
await sql`update trellis.learner_links set active = false where value = 'pl2'`;
const both = [{ seat: "s1", lvl: 3 }, { seat: "s2", lvl: 3 }], sentTo = () => calls.at(-1).items.map((i) => i.student.lid + i.std).sort();
await pmap(["S1"]); await cps.send(admin, "CP3", "6A", both); assert.deepEqual(sentTo(), ["L1S2", "L2S1", "L2S2"]);
await pmap(["S1", "S2"]); assert.equal((await cps.send(admin, "CP3", "6A", both)).sent, 1); assert.deepEqual(sentTo(), ["L2S1", "L2S2"]);
k = await cps.klass(admin, "CP3", ["s1", "s2"]); assert.deepEqual([k.seats.s1.auto, k.seats.s2.auto], [true, false]);
s = await cps.state(admin); assert.deepEqual(s.mc.tasks.map((t) => t.no || ""), ["CP3", "CP3", ""]);
assert.throws(() => cleanMap(map(cp("CP3", { start: "2027-02-07", end: "2027-01-25" }))), /ends before/);
// a number with results stays
await fails(cps.put(admin, map(cp("CP4")), two.at), /CP3 already has results/, 409);
// a teacher reaches only their own Trellis classes
assert.deepEqual((await cps.klass(teacher, "CP3", ["s1"])).seats, {});
await sql`insert into trellis.app_data (institution_id, scope, key, data) values (${A}, 'school/classes', 'c1', ${sql.json({ owner: U, students: [{ lid: "L1" }] })})`;
assert.deepEqual(Object.keys((await cps.klass(teacher, "CP3", ["s1", "s2"])).seats), ["s1"]);
await sql.end();
console.log("checkpoints: all checks passed");
