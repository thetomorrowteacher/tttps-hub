/* Helm Seating (14 Dec 2026). Room builder, seating chart per class, Smart seat, rules, saved setups,
   a names-only seating scene for the class screen, and a Stations agenda step with timed word pop-ups.
   Ported from the Design Lab Seating app (2 Nov 2026) and made generic: any room, any class list.
   Storage: Helm db docs seat/rooms (room layouts) and seat/c-<class> (one doc per class).
   Grades, levels and notes stay on the host page. The class screen only ever gets first names (and photos when the host turns them on). */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const str = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);
const sfx = (k) => { try { if (window.__sfx) window.__sfx(k); } catch (e) { /* no sound */ } };
const canEdit = () => typeof CAN_EDIT === 'undefined' || CAN_EDIT;
const clsList = () => (typeof PJ_CLASSES !== 'undefined' ? PJ_CLASSES.slice() : HELM_CLS());
const ckey = (cls) => 'seat/c-' + String(cls).replace(/[^A-Za-z0-9]/g, '');

// ---------- icons (stroke, 24 grid) ----------
const IC = {
  shuffle: 'M4 7h3c4 0 6 10 10 10h3M17 14l3 3-3 3M4 17h3c1.6 0 2.8-1.6 3.8-3.6M13.2 9.6C14.2 8 15.4 7 17 7h3M17 4l3 3-3 3',
  smart: 'M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9zM5 15l.6 1.4L7 17l-1.4.6L5 19l-.6-1.4L3 17l1.4-.6z',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  clear: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  room: 'M3 3h18v18H3zM3 9h7v12M14 3v6h7',
  screen: 'M3 4h18v12H3zM8 20h8M12 16v4',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  seat: 'M7 13V6a2 2 0 012-2h6a2 2 0 012 2v7M5 13h14v3H5zM7 16v4M17 16v4',
  people: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 100-6M22 20c0-3-2-5-5-5',
  rules: 'M8 6h13M8 12h13M8 18h13M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  photo: 'M4 7h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
  gap: 'M4 12h4M16 12h4M10 9v6M14 9v6',
  station: 'M4 6h16v8H4zM8 14v5M16 14v5M7 3h10',
  play: 'M7 4l13 8-13 8z',
  find: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5'
};
const icon = (k, cls) => '<svg class="st-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[k] + '"/></svg>';

// ---------- rooms ----------
// A room is stations (tables with seats), fixtures (furniture without seats), a board (where students look) and a front (teacher spot).
const PALETTE = ['#4FA3E3', '#F5A524', '#43D69A', '#C77DFF', '#FF6B6B', '#5BD0D8', '#E8E36A', '#9AA9B8'];
const seatGen = (s) => {
  const n = clamp(Math.round(num(s.k, 4)), 0, 40), out = [], off = 30;
  const along = (m, y, lab, pre) => { for (let i = 0; i < m; i++) out.push({x: Math.round(s.x + s.w * (i + 0.5) / m), y: Math.round(y), lab, pre}); };
  if (s.arr === 'top') along(n, s.y - off, 'up');
  else if (s.arr === 'bottom') along(n, s.y + s.h + off, 'down');
  else if (s.arr === 'both') { const a = Math.ceil(n / 2); along(a, s.y - off, 'up'); along(n - a, s.y + s.h + off, 'down'); }
  else { // around the edge
    const P = 2 * (s.w + s.h); for (let i = 0; i < n; i++) {
      let d = P * (i + 0.5) / n, x, y, lab;
      if (d < s.w) { x = s.x + d; y = s.y - off; lab = 'up'; }
      else if ((d -= s.w) < s.h) { x = s.x + s.w + off; y = s.y + d; lab = 'down'; }
      else if ((d -= s.h) < s.w) { x = s.x + s.w - d; y = s.y + s.h + off; lab = 'down'; }
      else { d -= s.w; x = s.x - off; y = s.y + s.h - d; lab = 'down'; }
      out.push({x: Math.round(x), y: Math.round(y), lab});
    }
  }
  return out.map((p, i) => ({id: s.id + '-' + (i + 1), x: p.x, y: p.y, st: s.id, lab: p.lab}));
};
const mkRoom = (name, stations, fx, extra) => {
  const r = Object.assign({id: 'r' + uid(), name, w: 1000, h: 760, board: {x: 500, y: 20}, front: {x: 900, y: 60}, prio: '', st: [], fx: fx || [], seats: []}, extra || {});
  stations.forEach((s, i) => { const o = Object.assign({id: 's' + (i + 1), p: '', shape: 'rect', arr: 'both', k: 4, c: PALETTE[i % PALETTE.length]}, s); r.st.push(o); r.seats.push(...seatGen(o)); });
  return r;
};
const PRESETS = {
  pods: () => mkRoom('Pods of four', [0, 1, 2, 3, 4, 5].map((i) => ({n: 'Pod ' + (i + 1), x: 130 + (i % 3) * 290, y: 170 + Math.floor(i / 3) * 290, w: 160, h: 90, arr: 'both', k: 4})),
    [{id: 'f1', n: 'Board', x: 300, y: 4, w: 400, h: 24}, {id: 'f2', n: 'Teacher', x: 820, y: 50, w: 140, h: 60}], {prio: 's1', front: {x: 890, y: 140}}),
  rows: () => mkRoom('Rows', [0, 1, 2, 3, 4].map((i) => ({n: 'Row ' + (i + 1), x: 160, y: 120 + i * 125, w: 680, h: 40, arr: 'bottom', k: 6})),
    [{id: 'f1', n: 'Board', x: 300, y: 4, w: 400, h: 24}, {id: 'f2', n: 'Teacher', x: 860, y: 40, w: 120, h: 56}], {prio: 's1', front: {x: 920, y: 120}}),
  ushape: () => mkRoom('U shape', [
    {n: 'Left side', x: 90, y: 160, w: 60, h: 480, arr: 'around', k: 8},
    {n: 'Back', x: 250, y: 600, w: 500, h: 50, arr: 'bottom', k: 8},
    {n: 'Right side', x: 850, y: 160, w: 60, h: 480, arr: 'around', k: 8},
    {n: 'Front table', x: 380, y: 260, w: 240, h: 90, arr: 'both', k: 6}],
  [{id: 'f1', n: 'Board', x: 300, y: 4, w: 400, h: 24}], {prio: 's4'}),
  blank: () => mkRoom('New room', [{n: 'Table 1', x: 400, y: 330, w: 200, h: 90, arr: 'both', k: 6}], [{id: 'f1', n: 'Board', x: 300, y: 4, w: 400, h: 24}], {prio: ''})
};
const PRESET_NAMES = {pods: 'Pods of four', rows: 'Rows', ushape: 'U shape', blank: 'Blank room'};
const cleanRoom = (r) => {
  if (!r || typeof r !== 'object') return null;
  const o = {id: str(r.id, 24) || 'r' + uid(), name: str(r.name, 60) || 'Room', w: clamp(num(r.w, 1000), 400, 2000), h: clamp(num(r.h, 760), 300, 1600),
    board: {x: num(r.board && r.board.x, 500), y: num(r.board && r.board.y, 20)}, front: {x: num(r.front && r.front.x, 900), y: num(r.front && r.front.y, 60)}, prio: str(r.prio, 24), st: [], fx: [], seats: [], deco: []};
  (Array.isArray(r.st) ? r.st : []).slice(0, 40).forEach((s, i) => { if (!s) return; o.st.push({id: str(s.id, 24) || 's' + uid(), n: str(s.n, 40) || 'Station', p: str(s.p, 120), x: num(s.x, 0), y: num(s.y, 0), w: clamp(num(s.w, 120), 10, 2000), h: clamp(num(s.h, 60), 10, 2000), shape: ['rect', 'round', 'pill', 'curve'].indexOf(s.shape) >= 0 ? s.shape : 'rect', arr: ['top', 'bottom', 'both', 'around', 'custom'].indexOf(s.arr) >= 0 ? s.arr : 'both', k: clamp(Math.round(num(s.k, 4)), 0, 40), c: /^#[0-9A-Fa-f]{6}$/.test(s.c) ? s.c : PALETTE[i % PALETTE.length]}); });
  (Array.isArray(r.fx) ? r.fx : []).slice(0, 60).forEach((f) => { if (f) o.fx.push({id: str(f.id, 24) || 'f' + uid(), n: str(f.n, 40), x: num(f.x, 0), y: num(f.y, 0), w: clamp(num(f.w, 60), 4, 2000), h: clamp(num(f.h, 40), 4, 2000), rot: f.rot ? 1 : 0}); });
  (Array.isArray(r.deco) ? r.deco : []).slice(0, 40).forEach((d) => { if (d && typeof d.d === 'string' && /^[MLHVAQZ0-9 .,-]+$/i.test(d.d)) o.deco.push({d: d.d.slice(0, 400), k: ['wall', 'win', 'door'].indexOf(d.k) >= 0 ? d.k : 'wall'}); });
  const ids = new Set(o.st.map((s) => s.id));
  (Array.isArray(r.seats) ? r.seats : []).slice(0, 200).forEach((s) => { if (s && ids.has(s.st)) o.seats.push({id: str(s.id, 24), x: num(s.x, 0), y: num(s.y, 0), st: s.st, lab: s.lab === 'up' ? 'up' : 'down'}); });
  if (o.prio && !ids.has(o.prio)) o.prio = '';
  return o;
};

// ---------- state ----------
const S = {
  db: null, assets: null, rooms: [], roomsV: 0, cls: '', classes: {}, sel: null, mode: 'seat', panel: 'students', report: null,
  undo: [], editItem: null, showLv: true, photosOnScreen: false, loaded: false, status: '', dirty: {}, timers: {}, armed: '', ruleKind: 'together', rulePick: []
};
const room = (c) => { c = c || C(); const id = c && c.room; return S.rooms.find((r) => r.id === id) || S.rooms[0] || null; };
const C = () => S.classes[S.cls] || null;
const blankClass = (cls) => ({name: cls, room: S.rooms[0] ? S.rooms[0].id : '', students: [], seats: {}, locked: [], closed: [], apart: [], together: [], saved: [], tableBelow: 80, tableMissing: 4, spread: 0, mixLevels: true, skipAway: true, notes: ''});
const decG = (a) => (Array.isArray(a) ? a : []).map((g) => (Array.isArray(g) ? g : (g && g.ids) || [])).filter((g) => Array.isArray(g) && g.length >= 2);
const encG = (a) => (a || []).map((g) => ({ids: g.slice()}));
const normClass = (cls, d) => {
  const o = Object.assign(blankClass(cls), clone(d || {}));
  o.students = (Array.isArray(o.students) ? o.students : []).filter((s) => s && s.id).map((s) => Object.assign({nick: '', grade: null, missing: 0, level: 0, table: 'auto', nearTeacher: false, photo: '', note: ''}, s));
  if (S.pmap) o.students.forEach((st) => { const m = /^\/_blob\/([A-Za-z0-9]+)$/.exec(st.photo || ''); if (m && S.pmap[m[1]]) { st.photo = '/_blob/' + S.pmap[m[1]]; o.__remapped = 1; } });
  if (Array.isArray(o.removed)) { const rm = new Set(o.removed); o.students = o.students.filter((s) => !rm.has(s.id)); }
  o.apart = decG(o.apart); o.together = decG(o.together);
  o.saved = (Array.isArray(o.saved) ? o.saved : []).map((s) => Object.assign({}, s, {apart: decG(s.apart), together: decG(s.together)}));
  ['locked', 'closed'].forEach((k) => { if (!Array.isArray(o[k])) o[k] = []; });
  if (!o.seats || typeof o.seats !== 'object') o.seats = {};
  return o;
};
const encClass = (c) => { const o = clone(c); o.apart = encG(o.apart); o.together = encG(o.together); o.saved = (o.saved || []).map((s) => Object.assign(s, {apart: encG(s.apart), together: encG(s.together)})); return o; };
const stu = (id, c) => (c || C()).students.find((s) => s.id === id);
const disp = (s) => (s ? (s.nick || String(s.name || '').split(/\s+/)[0] || '?') : '?');
const initials = (s) => { const p = String((s && (s.nick || s.name)) || '?').trim().split(/\s+/); return ((p[0] || '')[0] || '?').toUpperCase() + ((p[1] || '')[0] || '').toUpperCase(); };
const seatOf = (id, c) => { const m = (c || C()).seats; for (const k in m) if (m[k] === id) return k; return null; };
const levelOf = (s) => (s.level ? s.level : s.grade == null ? 0 : s.grade >= 90 ? 3 : s.grade >= 80 ? 2 : 1);
const LV_NAMES = ['No level', 'Developing', 'Secure', 'Advanced'];
const awayMap = () => { try { return (window.__ctAway && window.__ctAway()) || {}; } catch (e) { return {}; } };
const isAway = (s, cls) => !!awayMap()[(cls || S.cls) + '|' + disp(s)];

const setStatus = (t) => { S.status = t; const e = $('st-status'); if (e) e.textContent = t; };
const save = (cls) => {
  cls = cls || S.cls; const c = S.classes[cls]; if (!c || !canEdit()) return;
  c.updatedAt = Date.now(); S.dirty[cls] = (S.dirty[cls] || 0) + 1; const gen = S.dirty[cls];
  clearTimeout(S.timers[cls]); setStatus('Saving…');
  S.timers[cls] = setTimeout(async () => {
    try { if (S.db) { await S.db.doc(ckey(cls)).set(encClass(c)); setStatus('Saved'); } else { localStorage.setItem('helmSeat.' + cls, JSON.stringify(encClass(c))); setStatus('Saved in this browser'); } }
    catch (e) { setStatus('Could not save: ' + (e && e.message ? e.message : 'try again')); }
    setTimeout(() => { if (S.dirty[cls] === gen) S.dirty[cls] = 0; }, 1500);
  }, 500);
};
const saveRooms = () => {
  if (!canEdit()) return; S.roomsV++; const v = S.roomsV; clearTimeout(S.timers.__rooms); setStatus('Saving…');
  S.timers.__rooms = setTimeout(async () => {
    try { if (S.db) await S.db.doc('seat/rooms').set({rooms: S.rooms, at: Date.now()}); else localStorage.setItem('helmSeat.rooms', JSON.stringify(S.rooms)); setStatus('Saved'); }
    catch (e) { setStatus('Could not save the room: ' + (e && e.message ? e.message : '')); }
    setTimeout(() => { if (S.roomsV === v) S.roomsV = 0; }, 1500);
  }, 500);
};

// ---------- geometry helpers for the current room ----------
const geo = (r) => {
  if (r.__g && r.__g.v === r.__v) return r.__g;
  const map = {}; r.seats.forEach((s) => { map[s.id] = s; });
  const ADJ = {}, SIDE = {};
  r.seats.forEach((a) => {
    ADJ[a.id] = r.seats.filter((b) => b !== a && b.st === a.st && Math.hypot(a.x - b.x, a.y - b.y) < 100).map((b) => b.id);
    SIDE[a.id] = r.seats.filter((b) => b !== a && b.st === a.st && Math.abs(a.y - b.y) < 30 && Math.abs(a.x - b.x) < 100).map((b) => b.id);
  });
  // across a table counts as a neighbour: same station, same x, opposite sides
  r.seats.forEach((a) => { if (a.lab !== 'up') return; r.seats.forEach((b) => { if (b.st === a.st && b.lab === 'down' && Math.abs(b.x - a.x) < 8 && ADJ[a.id].indexOf(b.id) < 0) { ADJ[a.id].push(b.id); ADJ[b.id].push(a.id); } }); });
  const stName = {}; r.st.forEach((s) => { stName[s.id] = s.n; });
  r.__g = {v: r.__v, map, ADJ, SIDE, stName, prioN: r.seats.filter((s) => s.st === r.prio).length};
  return r.__g;
};
const touchRoom = (r) => { r.__v = (r.__v || 0) + 1; };

// ---------- seating algorithms (from the Design Lab Seating app, made room-agnostic) ----------
const needsPrio = (s, c) => { if (s.table === 'yes') return true; if (s.table === 'no') return false; return (s.grade != null && s.grade < num(c.tableBelow, 80)) || ((s.missing || 0) >= num(c.tableMissing, 4)); };
const why = (s, c) => { if (s.table === 'yes') return 'set by you'; const r = []; if (s.grade != null && s.grade < num(c.tableBelow, 80)) r.push('average ' + s.grade + '%'); if ((s.missing || 0) >= num(c.tableMissing, 4)) r.push(s.missing + ' missing'); return r.join(', '); };
const openSeats = (c, r) => r.seats.filter((s) => c.closed.indexOf(s.id) < 0).map((s) => s.id);
const seatable = (c) => c.students.filter((s) => !(c.skipAway && isAway(s)));
const lockedMap = (c, r) => { const g = geo(r), m = {}; for (const k in c.seats) if (g.map[k] && c.locked.indexOf(c.seats[k]) >= 0) m[k] = c.seats[k]; return m; };
const shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const prep = (c, r) => {
  const locks = lockedMap(c, r), lockedIds = new Set(Object.values(locks));
  const free = openSeats(c, r).filter((s) => !locks[s]);
  const movers = seatable(c).map((s) => s.id).filter((id) => !lockedIds.has(id));
  return {locks, free, movers};
};
const randomSeats = (c, r) => { const {locks, free, movers} = prep(c, r); const seats = Object.assign({}, locks); const sp = shuf(free.slice()); shuf(movers.slice()).forEach((id, i) => { if (sp[i]) seats[sp[i]] = id; }); return seats; };
const prioMax = (c, r) => (c.tableMax == null ? geo(r).prioN : c.tableMax);
const layoutCost = (c, r, seats, notes) => {
  const g = geo(r); let total = 0; const sp = c.spread || 0;
  if (sp) {
    const w = sp === 2 ? 30 : 10;
    for (const k in seats) (g.SIDE[k] || []).forEach((n) => { if (n > k && seats[n]) total += w; });
    if (sp === 2) {
      const cnt = {}, cap = {}; openSeats(c, r).forEach((id) => { const s = g.map[id].st; cap[s] = (cap[s] || 0) + 1; });
      for (const k in seats) { const s = g.map[k] && g.map[k].st; if (s) cnt[s] = (cnt[s] || 0) + 1; }
      const ratio = Object.keys(seats).length / Math.max(1, openSeats(c, r).length);
      for (const s in cnt) total += Math.max(0, cnt[s] / cap[s] - ratio) * cnt[s] * 12;
    }
  }
  if (r.prio) {
    const tmax = prioMax(c, r), at = Object.keys(seats).filter((k) => g.map[k] && g.map[k].st === r.prio).length;
    if (at > tmax) { total += (at - tmax) * 120; if (notes) notes.push(at + ' students are at the ' + g.stName[r.prio] + '; your limit is ' + tmax + '.'); }
  }
  return total;
};
const anneal = (c, r, seats, fn, runs, iters) => {
  const {free} = prep(c, r); let best = null, bestCost = Infinity;
  if (free.length < 2) return seats || randomSeats(c, r);
  for (let run = 0; run < runs; run++) {
    const s = run === 0 && seats ? Object.assign({}, seats) : randomSeats(c, r); let cur = fn(s), T = 40;
    for (let it = 0; it < iters; it++) {
      const a = free[Math.random() * free.length | 0], b = free[Math.random() * free.length | 0]; if (a === b || (!s[a] && !s[b])) continue;
      const sa = s[a], sb = s[b];
      if (sb === undefined) delete s[a]; else s[a] = sb; if (sa === undefined) delete s[b]; else s[b] = sa;
      const nc = fn(s);
      if (nc <= cur || Math.random() < Math.exp((cur - nc) / T)) cur = nc;
      else { if (sa === undefined) delete s[a]; else s[a] = sa; if (sb === undefined) delete s[b]; else s[b] = sb; }
      T *= 0.998;
    }
    if (cur < bestCost) { bestCost = cur; best = Object.assign({}, s); }
  }
  return best;
};
const cost = (c, r, seats, detail) => {
  const g = geo(r), pos = {}; for (const k in seats) pos[seats[k]] = k;
  let total = layoutCost(c, r, seats, detail ? [] : null); const notes = [];
  if (detail) layoutCost(c, r, seats, notes);
  const by = {}; for (const k in seats) { const st = g.map[k] && g.map[k].st; if (st) (by[st] = by[st] || []).push(seats[k]); }
  const nameOf = (id) => disp(stu(id, c));
  c.apart.forEach((grp) => { const m = grp.filter((id) => pos[id]);
    for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const sa = pos[m[i]], sb = pos[m[j]];
      if (g.map[sa].st === g.map[sb].st) { const adj = g.ADJ[sa].indexOf(sb) >= 0; total += adj ? 160 : 60; if (detail) notes.push(nameOf(m[i]) + ' and ' + nameOf(m[j]) + ' share the ' + g.stName[g.map[sa].st] + (adj ? ' and sit side by side' : '') + ' (keep apart).'); } } });
  c.together.forEach((grp) => { const m = grp.filter((id) => pos[id]); if (m.length < 2) return;
    const cnt = {}; m.forEach((id) => { const st = g.map[pos[id]].st; cnt[st] = (cnt[st] || 0) + 1; });
    const home = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0], out = m.filter((id) => g.map[pos[id]].st !== home);
    total += out.length * 50;
    m.filter((id) => g.map[pos[id]].st === home).forEach((id) => { if (!g.ADJ[pos[id]].some((n) => m.indexOf(seats[n]) >= 0)) total += 12; });
    if (detail && out.length) notes.push(out.map(nameOf).join(', ') + (out.length > 1 ? ' are' : ' is') + ' away from the rest of ' + m.filter((id) => out.indexOf(id) < 0).map(nameOf).join(', ') + ' (keep together).'); });
  const lv = c.students.map(levelOf).filter(Boolean), avg = lv.length ? lv.reduce((x, y) => x + y, 0) / lv.length : 0;
  for (const st in by) { const ids = by[st];
    if (ids.length === 1) total += 25;
    if (c.mixLevels !== false && avg) { const ls = ids.map((id) => levelOf(stu(id, c) || {})).filter(Boolean);
      if (ls.length >= 2) { const m = ls.reduce((x, y) => x + y, 0) / ls.length; total += Math.abs(m - avg) * ls.length * 6; if (new Set(ls).size === 1 && ls.length >= 3) total += 15; }
      ids.forEach((id) => { const s = pos[id], l = levelOf(stu(id, c) || {}); if (!l) return; (g.ADJ[s] || []).forEach((n) => { const o = seats[n]; if (o && levelOf(stu(o, c) || {}) === l) total += 2.5; }); }); } }
  c.students.forEach((s) => { const p = pos[s.id]; if (!p) return;
    if (r.prio && needsPrio(s, c)) { const st = g.map[p]; if (st.st !== r.prio) { total += 90; if (detail) notes.push(disp(s) + ' should sit at the ' + g.stName[r.prio] + ' (' + why(s, c) + ') but sits at the ' + g.stName[st.st] + '.'); } else total += Math.hypot(st.x - r.board.x, st.y - r.board.y) / 60; }
    if (s.nearTeacher) { const st = g.map[p], d = Math.hypot(st.x - r.front.x, st.y - r.front.y); total += d / 14; if (detail && d > 330) notes.push(disp(s) + ' is far from the front.'); } });
  return detail ? {total, notes} : total;
};
const smartSeats = (c, r) => { const {locks, movers} = prep(c, r); if (!movers.length) return Object.assign({}, locks); return anneal(c, r, null, (s) => cost(c, r, s), 6, 2500); };
const spacedRandom = (c, r) => { const s = randomSeats(c, r); if (!(c.spread || 0) && prioMax(c, r) >= geo(r).prioN) return s; return anneal(c, r, s, (x) => layoutCost(c, r, x) + Math.random() * 4, 1, 1200); };

// ---------- groups for games and stations ----------
// 'station': one group per station. 'table': stations split into runs of up to 4 neighbours.
const seatGroups = (cls, how) => {
  const c = S.classes[cls]; if (!c) return [];
  const r = room(c); if (!r) return [];
  const by = {}; r.seats.forEach((s) => { const id = c.seats[s.id]; if (!id) return; const st = stu(id, c); if (!st || isAway(st, cls)) return; (by[s.st] = by[s.st] || []).push({s, n: disp(st), id}); });
  const out = [];
  r.st.forEach((st) => { const a = by[st.id]; if (!a || !a.length) return;
    if (how !== 'table' || a.length <= 4) { out.push(a.map((x) => x.n)); return; }
    a.sort((p, q) => (p.s.lab === q.s.lab ? p.s.x - q.s.x : p.s.lab === 'up' ? -1 : 1));
    const k = Math.ceil(a.length / 4), size = Math.ceil(a.length / k);
    for (let i = 0; i < a.length; i += size) out.push(a.slice(i, i + size).map((x) => x.n)); });
  return out;
};
window.__helmSeatGroups = (cls, how) => seatGroups(cls || S.cls || (typeof SCR !== 'undefined' ? SCR.cls : ''), how === 'table' ? 'table' : 'station');

// ---------- actions ----------
const snap = () => { const c = C(); if (!c) return; S.undo.push({cls: S.cls, seats: Object.assign({}, c.seats)}); if (S.undo.length > 30) S.undo.shift(); };
const doUndo = () => { const u = S.undo.pop(); if (!u) return; const c = S.classes[u.cls]; if (c) { c.seats = u.seats; S.cls = u.cls; save(u.cls); } S.report = null; render(); };
const toast = (t) => { const e = $('st-toast'); if (!e) return; e.textContent = t; e.hidden = false; clearTimeout(S.timers.__toast); S.timers.__toast = setTimeout(() => { e.hidden = true; }, 2600); };
const placeOrSwap = (id, seat) => {
  const c = C(); if (c.closed.indexOf(seat) >= 0) { toast('That seat is closed.'); return; }
  const from = seatOf(id), occ = c.seats[seat]; if (occ === id) return;
  snap(); if (from) { if (occ) c.seats[from] = occ; else delete c.seats[from]; }
  c.seats[seat] = id; S.sel = null; S.report = null; sfx('tap'); save(); render();
  toast(occ ? (from ? 'Swapped ' + disp(stu(id)) + ' and ' + disp(stu(occ)) + '.' : disp(stu(id)) + ' took the seat; ' + disp(stu(occ)) + ' is now unseated.') : 'Moved ' + disp(stu(id)) + '.');
};
const swapStudents = (a, b) => {
  const c = C(), sa = seatOf(a), sb = seatOf(b); if (!sa && !sb) { S.sel = b; render(); return; }
  snap(); if (sa) c.seats[sa] = b; if (sb) c.seats[sb] = a; if (!sa) delete c.seats[sb]; if (!sb) delete c.seats[sa];
  if (!sa) c.seats[sb] = a; if (!sb) c.seats[sa] = b;
  S.sel = null; S.report = null; sfx('tap'); save(); render(); toast('Swapped ' + disp(stu(a)) + ' and ' + disp(stu(b)) + '.');
};
const runSmart = () => {
  const c = C(), r = room(); if (!c || !r) return; if (!c.students.length) { toast('Add students first.'); return; }
  const n = seatable(c).length, open = openSeats(c, r).length; if (n > open) toast((n - open) + ' student(s) will not fit. ' + open + ' seats are open.');
  snap(); c.seats = smartSeats(c, r); const res = cost(c, r, c.seats, true);
  if (r.prio) { const nt = seatable(c).filter((s) => needsPrio(s, c)).length, ts = Math.min(prioMax(c, r), openSeats(c, r).filter((id) => geo(r).map[id].st === r.prio).length);
    if (nt > ts) res.notes.unshift(nt + ' students qualify for the ' + geo(r).stName[r.prio] + ' but you allow ' + ts + ' there. Raise the limit or the grade bar on Rules, or set some students to Never.'); }
  S.report = {kind: 'smart', notes: res.notes}; sfx('good'); save(); render();
};
const runShuffle = () => { const c = C(), r = room(); if (!c || !r) return; if (!c.students.length) { toast('Add students first.'); return; } snap(); c.seats = spacedRandom(c, r); S.report = {kind: 'shuffle', notes: cost(c, r, c.seats, true).notes}; sfx('whoosh'); save(); render(); };
const runClear = () => { if (S.armed !== 'clear') { S.armed = 'clear'; render(); setTimeout(() => { if (S.armed === 'clear') { S.armed = ''; render(); } }, 3000); return; } S.armed = ''; const c = C(), r = room(); snap(); c.seats = lockedMap(c, r); S.report = null; save(); render(); };
const toggleSeat = (id) => { const c = C(), i = c.closed.indexOf(id); if (i >= 0) c.closed.splice(i, 1); else { c.closed.push(id); if (c.seats[id]) { snap(); delete c.seats[id]; } } save(); render(); };
const syncRoster = () => {
  const c = C(); if (!c) return; let rows = [];
  try { const d = dash.data('students'); rows = d && d.status === 'ok' && Array.isArray(d.data) ? d.data : []; } catch (e) { rows = []; }
  const have = new Set(c.students.map((s) => disp(s).toLowerCase()));
  let n = 0; rows.filter((r) => String(r.class) === String(S.cls) && r.student).forEach((r) => { const nm = String(r.student); if (have.has(nm.toLowerCase())) return; c.students.push({id: 'h' + uid(), name: nm, nick: '', grade: null, missing: 0, level: 0, table: 'auto', nearTeacher: false, photo: '', note: ''}); n++; });
  save(); render(); toast(n ? 'Added ' + n + ' student' + (n > 1 ? 's' : '') + ' from the class list.' : 'Everyone on the class list is already here.');
};

// ---------- the seating page ----------
const nameLines = (n) => { const w = String(n || '').trim().split(/\s+/), cap = 9; let a = '', k = 0;
  while (k < w.length && (a ? a + ' ' + w[k] : w[k]).length <= cap) { a = a ? a + ' ' + w[k] : w[k]; k++; }
  if (!a) return [w[0].slice(0, cap - 1) + '…'];
  let b = w.slice(k).join(' '); if (/^[A-Z]\.?$/i.test(b)) return (a + ' ' + b).length <= 11 ? [a + ' ' + b] : [a];
  if (b.length > cap) b = b.slice(0, cap - 1) + '…'; return b ? [a, b] : [a]; };
const stShape = (s, cls) => {
  if (s.shape === 'round') return '<ellipse class="' + cls + '" cx="' + (s.x + s.w / 2) + '" cy="' + (s.y + s.h / 2) + '" rx="' + s.w / 2 + '" ry="' + s.h / 2 + '"/>';
  if (s.shape === 'pill') return '<rect class="' + cls + '" x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.h + '" rx="' + Math.min(s.w, s.h) / 2 + '"/>';
  if (s.shape === 'curve') { const q = Math.min(s.h / 2, s.w / 3); return '<path class="' + cls + '" d="M' + s.x + ' ' + s.y + 'H' + (s.x + s.w - q) + 'Q' + (s.x + s.w) + ' ' + s.y + ' ' + (s.x + s.w) + ' ' + (s.y + s.h / 2) + 'Q' + (s.x + s.w) + ' ' + (s.y + s.h) + ' ' + (s.x + s.w - q) + ' ' + (s.y + s.h) + 'H' + s.x + 'Z"/>'; }
  return '<rect class="' + cls + '" x="' + s.x + '" y="' + s.y + '" width="' + s.w + '" height="' + s.h + '" rx="10"/>';
};
// the room drawing, shared by the host page and the class screen. o: {names:{seat:name}, photos:{seat:url}, host:{...}, purpose, hi}
const roomSvg = (r, o) => {
  o = o || {}; const P = 70, out = [];
  out.push('<svg class="st-room' + (o.screen ? ' scr' : '') + '" viewBox="' + (-P) + ' ' + (-P) + ' ' + (r.w + 2 * P) + ' ' + (r.h + 2 * P) + '" role="img" aria-label="' + esc(o.label || 'Room plan') + '">');
  out.push('<defs>' + r.seats.map((s) => '<clipPath id="stc-' + esc(s.id) + '"><circle cx="' + s.x + '" cy="' + s.y + '" r="21"/></clipPath>').join('') + '</defs>');
  out.push('<rect class="st-floor" x="0" y="0" width="' + r.w + '" height="' + r.h + '" rx="18"/>');
  (r.deco || []).forEach((d) => out.push('<path class="st-' + d.k + '" d="' + esc(d.d) + '"/>'));
  r.fx.forEach((f) => { const cx = f.x + f.w / 2, cy = f.y + f.h / 2, sel = o.host && o.host.edit && S.editItem === 'f:' + f.id;
    out.push('<g class="st-fx' + (sel ? ' sel' : '') + '" data-fx="' + esc(f.id) + '"><rect x="' + f.x + '" y="' + f.y + '" width="' + f.w + '" height="' + f.h + '" rx="6"/>' + (f.n ? '<text x="' + cx + '" y="' + cy + '"' + (f.rot ? ' transform="rotate(-90 ' + cx + ' ' + cy + ')"' : '') + '>' + esc(f.n) + '</text>' : '') + (sel ? '<rect class="st-hdl" data-hdl="f:' + esc(f.id) + '" x="' + (f.x + f.w - 9) + '" y="' + (f.y + f.h - 9) + '" width="18" height="18" rx="4"/>' : '') + '</g>'); });
  r.st.forEach((s) => { const sel = o.host && o.host.edit && S.editItem === 's:' + s.id, pri = r.prio === s.id && o.host;
    out.push('<g class="st-st' + (sel ? ' sel' : '') + '" data-st="' + esc(s.id) + '" style="--sc:' + s.c + '">' + stShape(s, 'st-tb') +
      '<text class="st-stn" x="' + (s.x + s.w / 2) + '" y="' + (s.y + s.h / 2 - (o.purpose && s.p ? 9 : 0)) + '">' + esc(s.n) + (pri ? ' ★' : '') + '</text>' +
      (o.purpose && s.p ? '<text class="st-stp" x="' + (s.x + s.w / 2) + '" y="' + (s.y + s.h / 2 + 14) + '">' + esc(s.p) + '</text>' : '') +
      (sel ? '<rect class="st-hdl" data-hdl="s:' + esc(s.id) + '" x="' + (s.x + s.w - 9) + '" y="' + (s.y + s.h - 9) + '" width="18" height="18" rx="4"/>' : '') + '</g>'); });
  if (o.host) out.push('<g class="st-mark"><circle cx="' + r.front.x + '" cy="' + r.front.y + '" r="9"/><text x="' + r.front.x + '" y="' + (r.front.y + 24) + '">Front</text></g>');
  if (o.noSeats) { out.push('</svg>'); return out.join(''); }
  const c = o.host ? C() : null;
  r.seats.forEach((s) => {
    const closed = o.closed ? o.closed.indexOf(s.id) >= 0 : false;
    if (closed && o.screen) return;
    let st = null, name = '', photo = '';
    if (c) { const id = c.seats[s.id]; st = id ? stu(id, c) : null; if (st) { name = disp(st); photo = st.photo || ''; } }
    else { name = (o.names && o.names[s.id]) || ''; photo = (o.photos && o.photos[s.id]) || ''; }
    const cls = ['st-seat', name ? 'occ' : '', closed ? 'closed' : '', st && S.sel === st.id ? 'sel' : '', (o.host && S.sel && !name && !closed && S.mode === 'seat') ? 'target' : '', o.hi && name && o.hi === name ? 'hi' : ''].join(' ');
    let inner = '';
    if (name) {
      const lv = st && o.host && S.showLv ? levelOf(st) : 0;
      inner += '<circle class="st-dot lv' + lv + '" cx="' + s.x + '" cy="' + s.y + '" r="21"/>';
      inner += /^\/_blob\/[A-Za-z0-9]+$/.test(photo) ? '<image href="' + esc(photo) + '" x="' + (s.x - 21) + '" y="' + (s.y - 21) + '" width="42" height="42" preserveAspectRatio="xMidYMid slice" clip-path="url(#stc-' + esc(s.id) + ')"/>' : '<text class="st-ini" x="' + s.x + '" y="' + s.y + '">' + esc(st ? initials(st) : name.slice(0, 2).toUpperCase()) + '</text>';
      inner += '<circle class="st-ring lv' + lv + '" cx="' + s.x + '" cy="' + s.y + '" r="22"/>';
      const L = nameLines(name), y0 = s.lab === 'up' ? s.y - 29 - 14 * (L.length - 1) : s.y + 38;
      inner += '<text class="st-lbl" x="' + s.x + '" y="' + y0 + '">' + L.map((t, k) => '<tspan x="' + s.x + '" dy="' + (k ? 14 : 0) + '">' + esc(t) + '</tspan>').join('') + '</text>';
      if (st && o.host && S.showLv && r.prio && needsPrio(st, c)) inner += '<g class="st-badge" transform="translate(' + (s.x - 19) + ' ' + (s.lab === 'up' ? s.y + 18 : s.y - 18) + ')"><rect x="-7" y="-7" width="14" height="14" rx="3"/><text>P</text></g>';
      if (st && o.host && c.locked.indexOf(st.id) >= 0) inner += '<g class="st-lock" transform="translate(' + (s.x + 19) + ' ' + (s.lab === 'up' ? s.y + 18 : s.y - 18) + ')"><circle r="8"/><path d="M-3.5-1.5h7v5.5h-7zM-2-1.5v-2a2 2 0 014 0v2"/></g>';
      if (st && o.host && isAway(st)) inner += '<g class="st-away" transform="translate(' + s.x + ' ' + s.y + ')"><circle r="23"/></g>';
    } else inner += '<circle class="st-ring empty" cx="' + s.x + '" cy="' + s.y + '" r="20"/>' + (o.host ? '<text class="st-code" x="' + s.x + '" y="' + s.y + '">' + (closed ? '×' : '') + '</text>' : '');
    if (o.host) inner += '<circle class="st-selring" cx="' + s.x + '" cy="' + s.y + '" r="27"/>';
    const label = name ? name + ', ' + ((o.host ? geo(r).stName[s.st] : '') || 'seat') : closed ? 'Closed seat' : 'Empty seat';
    out.push('<g class="' + cls + '" data-seat="' + esc(s.id) + '"' + (o.host ? ' tabindex="0" role="button"' : '') + ' aria-label="' + esc(label) + '">' + inner + '</g>');
  });
  out.push('</svg>');
  return out.join('');
};

const tabBtn = (k, label, ic) => '<button type="button" class="st-tab' + (S.panel === k ? ' on' : '') + '" data-panel="' + k + '">' + icon(ic) + '<span>' + label + '</span></button>';
const render = () => {
  const root = $('st-root'); if (!root) return;
  if (!S.loaded) { root.innerHTML = '<p class="gl-muted">Loading seating…</p>'; return; }
  const c = C(), r = room();
  const cls = clsList().map((k) => '<button type="button" class="st-cls' + (k === S.cls ? ' on' : '') + '" data-cls="' + esc(k) + '">' + esc(k) + '</button>').join('');
  const seated = c ? Object.keys(c.seats).filter((k) => r && geo(r).map[k]).length : 0, away = c ? c.students.filter((s) => isAway(s)).length : 0;
  const head = '<div class="st-head"><div><p class="st-kick">' + icon('seat') + ' Seating</p><h2 class="st-h">Class ' + esc(S.cls) + (r ? '<span> · ' + esc(r.name) + '</span>' : '') + '</h2>' +
    '<p class="gl-muted">' + (c ? seated + ' of ' + c.students.length + ' seated' + (r ? ' · ' + openSeats(c, r).length + ' open seats' : '') + (away ? ' · ' + away + ' away today' : '') : '') + '</p></div><div class="st-clsrow" role="group" aria-label="Class">' + cls + '</div></div>';
  if (!c || !r) { root.innerHTML = head + '<div class="st-empty"><p>No room yet.</p><button type="button" class="gl-btn" data-act="newroom" data-preset="pods">Start with pods of four</button></div>'; return; }
  const sp = ['Fill seats in', 'Leave some gaps', 'Spread out'];
  const tools = '<div class="st-tools">' +
    '<button type="button" class="st-b pri" data-act="smart">' + icon('smart') + 'Smart seat</button>' +
    '<button type="button" class="st-b" data-act="shuffle">' + icon('shuffle') + 'Shuffle</button>' +
    '<label class="st-sel">' + icon('gap') + '<select id="st-spread" aria-label="Spacing">' + sp.map((t, i) => '<option value="' + i + '"' + ((c.spread || 0) === i ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' +
    '<button type="button" class="st-b" data-act="undo"' + (S.undo.length ? '' : ' disabled') + '>' + icon('undo') + 'Undo</button>' +
    '<button type="button" class="st-b" data-act="clear">' + icon('clear') + (S.armed === 'clear' ? 'Tap again to clear' : 'Clear') + '</button>' +
    '<span class="st-sp"></span>' +
    '<button type="button" class="st-b' + (S.mode === 'close' ? ' on' : '') + '" data-act="mode" data-mode="close" aria-pressed="' + (S.mode === 'close') + '">' + icon('x') + 'Close seats</button>' +
    '<button type="button" class="st-b' + (S.mode === 'room' ? ' on' : '') + '" data-act="mode" data-mode="room" aria-pressed="' + (S.mode === 'room') + '">' + icon('room') + 'Edit room</button>' +
    '<button type="button" class="st-b beam" data-act="screen">' + icon('screen') + 'Show on class screen</button></div>';
  const tip = S.mode === 'room' ? 'Drag a station or a piece of furniture to move it. Drag the square corner to resize. Tap one to edit it on the right.' : S.mode === 'close' ? 'Tap a seat to close it for today, or to open it again.' : S.sel ? 'Now tap a seat or another student. Tap the same student to cancel.' : 'Tap a student, then a seat or another student, to move or swap them.';
  const rep = S.report ? '<div class="st-rep"><b>' + (S.report.kind === 'smart' ? 'Smart seat' : 'Shuffle') + (S.report.notes.length ? ': ' + S.report.notes.length + ' thing' + (S.report.notes.length > 1 ? 's' : '') + ' to check' : ': every rule is met') + '</b>' + (S.report.notes.length ? '<ul>' + S.report.notes.slice(0, 8).map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '') + '</div>' : '';
  const plan = '<div class="st-planbox"><div class="st-plan' + (S.mode === 'room' ? ' editing' : '') + '" id="st-plan">' + roomSvg(r, {host: {edit: S.mode === 'room'}, closed: c.closed, label: 'Room plan for class ' + S.cls}) + '</div>' +
    '<div class="st-legend"><span><i class="lv1"></i>Developing</span><span><i class="lv2"></i>Secure</span><span><i class="lv3"></i>Advanced</span>' + (r.prio ? '<span><b class="st-pkey">P</b>Should sit at the ' + esc(geo(r).stName[r.prio]) + '</span>' : '') +
    '<label class="st-tick"><input type="checkbox" id="st-showlv"' + (S.showLv ? ' checked' : '') + '>Show levels (only you see them)</label></div>' +
    '<p class="st-tip">' + esc(tip) + '</p>' + rep + '<p class="st-status" id="st-status" aria-live="polite">' + esc(S.status) + '</p></div>';
  const side = '<aside class="st-side"><div class="st-tabs" role="tablist">' + tabBtn('students', 'Students', 'people') + tabBtn('rules', 'Rules', 'rules') + tabBtn('setups', 'Setups', 'save') + tabBtn('room', 'Room', 'room') + '</div><div class="st-pbody" id="st-pbody">' + panelHtml(c, r) + '</div></aside>';
  const ae = document.activeElement, keep = ae && ae.id && root.contains(ae) ? {id: ae.id, s: ae.selectionStart, e: ae.selectionEnd} : null;
  root.innerHTML = head + tools + '<div class="st-grid">' + plan + side + '</div><div class="st-toast" id="st-toast" role="status" hidden></div>';
  if (keep) { const e = $(keep.id); if (e) { e.focus(); try { if (keep.s != null) e.setSelectionRange(keep.s, keep.e); } catch (er) { /* not text */ } } }
};
const stuCard = (s, c, r) => {
  const seat = seatOf(s.id), st = seat && geo(r).map[seat] ? geo(r).stName[geo(r).map[seat].st] : '';
  const lv = levelOf(s), ph = /^\/_blob\/[A-Za-z0-9]+$/.test(s.photo || '') ? '<img src="' + esc(s.photo) + '" alt="">' : '<span>' + esc(initials(s)) + '</span>';
  const open = S.open === s.id;
  let h = '<li class="st-stu' + (S.sel === s.id ? ' sel' : '') + (isAway(s) ? ' away' : '') + '"><button type="button" class="st-stub" data-stu="' + esc(s.id) + '"><i class="st-av lv' + (S.showLv ? lv : 0) + '">' + ph + '</i><b>' + esc(disp(s)) + '</b><small>' + (isAway(s) ? 'Away today' : st || 'Not seated') + '</small>' +
    (S.showLv && r.prio && needsPrio(s, c) ? '<em class="st-pkey">P</em>' : '') + (c.locked.indexOf(s.id) >= 0 ? icon('lock', 'sm') : '') + (s.note ? '<em class="st-nkey">Note</em>' : '') + '</button>' +
    '<button type="button" class="st-more" data-open="' + esc(s.id) + '" aria-expanded="' + open + '" aria-label="Details for ' + esc(disp(s)) + '">' + (open ? 'Close' : 'Edit') + '</button>';
  if (open) {
    const opt = (v, t, cur) => '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + t + '</option>';
    h += '<div class="st-det">' +
      '<label>Name on the plan<input id="st-f-nick-' + esc(s.id) + '" data-f="nick" data-id="' + esc(s.id) + '" value="' + esc(s.nick || '') + '" placeholder="' + esc(String(s.name || '').split(/\s+/)[0]) + '"></label>' +
      '<p class="gl-muted">' + esc(s.name || '') + (s.grade != null ? ' · average ' + s.grade + '%' : '') + (s.missing ? ' · ' + s.missing + ' missing' : '') + '</p>' +
      '<div class="st-two"><label>Level<select data-f="level" data-id="' + esc(s.id) + '">' + opt(0, 'From grade (' + LV_NAMES[s.grade == null ? 0 : s.grade >= 90 ? 3 : s.grade >= 80 ? 2 : 1] + ')', s.level || 0) + opt(1, 'Developing', s.level) + opt(2, 'Secure', s.level) + opt(3, 'Advanced', s.level) + '</select></label>' +
      '<label>Average %<input type="number" min="0" max="100" data-f="grade" data-id="' + esc(s.id) + '" value="' + (s.grade == null ? '' : esc(s.grade)) + '"></label></div>' +
      (r.prio ? '<label>' + esc(geo(r).stName[r.prio]) + '<select data-f="table" data-id="' + esc(s.id) + '">' + opt('auto', 'Auto from grades' + (needsPrio(Object.assign({}, s, {table: 'auto'}), c) ? ' (yes)' : ' (no)'), s.table) + opt('yes', 'Always', s.table) + opt('no', 'Never', s.table) + '</select></label>' : '') +
      '<div class="st-checks"><label class="st-tick"><input type="checkbox" data-f="lock" data-id="' + esc(s.id) + '"' + (c.locked.indexOf(s.id) >= 0 ? ' checked' : '') + '>Lock in this seat</label>' +
      '<label class="st-tick"><input type="checkbox" data-f="nearTeacher" data-id="' + esc(s.id) + '"' + (s.nearTeacher ? ' checked' : '') + '>Near the front</label></div>' +
      '<label>Private note<textarea id="st-f-note-' + esc(s.id) + '" data-f="note" data-id="' + esc(s.id) + '" rows="2">' + esc(s.note || '') + '</textarea></label>' +
      '<div class="st-row">' + (S.assets ? '<label class="st-b sm">' + icon('photo') + 'Photo<input type="file" accept="image/*" data-photo="' + esc(s.id) + '" hidden></label>' : '') +
      (s.photo ? '<button type="button" class="st-b sm" data-act="nophoto" data-id="' + esc(s.id) + '">Remove photo</button>' : '') +
      '<button type="button" class="st-b sm warn" data-act="rmstu" data-id="' + esc(s.id) + '">' + (S.armed === 'rm' + s.id ? 'Tap again to remove' : 'Remove from class') + '</button></div></div>';
  }
  return h + '</li>';
};
const panelHtml = (c, r) => {
  if (S.panel === 'students') {
    const list = c.students.slice().sort((a, b) => disp(a).localeCompare(disp(b)));
    const uns = list.filter((s) => !seatOf(s.id));
    return '<div class="st-row"><button type="button" class="st-b sm" data-act="roster">' + icon('people') + 'Add from class list</button></div><div class="st-row"><input id="st-newstu" placeholder="New student&#39;s name" maxlength="60" aria-label="New student&#39;s name"><button type="button" class="st-b sm" data-act="addstu">' + icon('plus') + 'Add</button></div>' +
      (uns.length ? '<p class="st-sub">Not seated (' + uns.length + ')</p><ul class="st-list">' + uns.map((s) => stuCard(s, c, r)).join('') + '</ul>' : '') +
      '<p class="st-sub">Everyone (' + list.length + ')</p><ul class="st-list">' + list.filter((s) => seatOf(s.id)).map((s) => stuCard(s, c, r)).join('') + '</ul>' +
      '<label class="st-tick"><input type="checkbox" id="st-skipaway"' + (c.skipAway ? ' checked' : '') + '>Leave out students marked away today (Remote, Class tab)</label>' +
      '<label>Class notes<textarea id="st-cnotes" rows="3">' + esc(c.notes || '') + '</textarea></label>';
  }
  if (S.panel === 'rules') {
    const nm = (id) => esc(disp(stu(id)));
    const grp = (kind, g, i) => '<li class="st-rule"><b>' + (kind === 'together' ? 'Keep together' : 'Keep apart') + '</b><span>' + g.map((id) => '<i class="st-chip">' + nm(id) + '<button type="button" data-act="ruledel1" data-kind="' + kind + '" data-i="' + i + '" data-id="' + esc(id) + '" aria-label="Take ' + nm(id) + ' out">' + icon('x', 'sm') + '</button></i>').join('') + '</span><button type="button" class="st-b sm" data-act="ruledel" data-kind="' + kind + '" data-i="' + i + '">' + (S.armed === 'rd' + kind + i ? 'Tap again' : 'Delete') + '</button></li>';
    const picks = c.students.slice().sort((a, b) => disp(a).localeCompare(disp(b))).map((s) => '<button type="button" class="st-pick' + (S.rulePick.indexOf(s.id) >= 0 ? ' on' : '') + '" data-rpick="' + esc(s.id) + '">' + esc(disp(s)) + '</button>').join('');
    const nt = r.prio ? c.students.filter((s) => needsPrio(s, c)).length : 0;
    return '<p class="st-sub">New rule</p><div class="st-row"><button type="button" class="st-cls' + (S.ruleKind === 'together' ? ' on' : '') + '" data-rkind="together">Keep together</button><button type="button" class="st-cls' + (S.ruleKind === 'apart' ? ' on' : '') + '" data-rkind="apart">Keep apart</button></div>' +
      '<div class="st-picks">' + picks + '</div><button type="button" class="st-b pri sm" data-act="rulesave"' + (S.rulePick.length >= 2 ? '' : ' disabled') + '>Save rule (' + S.rulePick.length + ' picked)</button>' +
      '<ul class="st-rules">' + c.together.map((g, i) => grp('together', g, i)).join('') + c.apart.map((g, i) => grp('apart', g, i)).join('') + '</ul>' +
      '<p class="st-sub">Priority station</p><label>Students who need support sit at<select id="st-prio"><option value="">No priority station</option>' + r.st.map((s) => '<option value="' + esc(s.id) + '"' + (r.prio === s.id ? ' selected' : '') + '>' + esc(s.n) + '</option>').join('') + '</select></label>' +
      (r.prio ? '<div class="st-two"><label>Average below %<input type="number" id="st-tb" min="0" max="100" value="' + esc(c.tableBelow) + '"></label><label>Or missing at least<input type="number" id="st-tm" min="0" max="99" value="' + esc(c.tableMissing) + '"></label></div>' +
        '<label>Use at most this many seats there<input type="number" id="st-tmax" min="0" max="' + geo(r).prioN + '" value="' + esc(prioMax(c, r)) + '"></label><p class="gl-muted">' + nt + ' of ' + c.students.length + ' qualify. The ' + esc(geo(r).stName[r.prio]) + ' has ' + geo(r).prioN + ' seats. Override any student on their card.</p>' : '') +
      '<label class="st-tick"><input type="checkbox" id="st-mix"' + (c.mixLevels !== false ? ' checked' : '') + '>Mix levels at each station</label>';
  }
  if (S.panel === 'setups') {
    return '<p class="st-sub">Save this seating</p><div class="st-row"><input id="st-setname" placeholder="Name, for example Build day" maxlength="40"><button type="button" class="st-b pri sm" data-act="setsave">' + icon('save') + 'Save</button></div>' +
      '<p class="gl-muted">A setup keeps who sits where, locks, closed seats and rules.</p><ul class="st-setups">' + (c.saved || []).map((s, i) => '<li><b>' + esc(s.name) + '</b><small>' + new Date(s.at || 0).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}) + ' · ' + Object.keys(s.seats || {}).length + ' seated</small>' +
        '<span><button type="button" class="st-b sm" data-act="setload" data-i="' + i + '">Load</button><button type="button" class="st-b sm" data-act="setupd" data-i="' + i + '">Update</button><button type="button" class="st-b sm warn" data-act="setdel" data-i="' + i + '">' + (S.armed === 'sd' + i ? 'Tap again' : 'Delete') + '</button></span></li>').join('') + '</ul>' + ((c.saved || []).length ? '' : '<p class="gl-muted">No setups saved for ' + esc(S.cls) + ' yet.</p>');
  }
  // room
  const it = S.editItem || '', ks = it.slice(0, 1), id = it.slice(2);
  const rooms = '<label>Room for class ' + esc(S.cls) + '<select id="st-roomsel">' + S.rooms.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === r.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>' +
    '<label>Room name<input id="st-roomname" value="' + esc(r.name) + '" maxlength="60"></label>' +
    '<div class="st-row"><button type="button" class="st-b sm" data-act="addst">' + icon('plus') + 'Station</button><button type="button" class="st-b sm" data-act="addfx">' + icon('plus') + 'Furniture</button><button type="button" class="st-b sm" data-act="mode" data-mode="room">' + icon('room') + (S.mode === 'room' ? 'Editing' : 'Edit on the plan') + '</button></div>' +
    '<p class="st-sub">New room</p><div class="st-row">' + Object.keys(PRESET_NAMES).map((k) => '<button type="button" class="st-b sm" data-act="newroom" data-preset="' + k + '">' + esc(PRESET_NAMES[k]) + '</button>').join('') + '</div>';
  let ed = '';
  if (ks === 's') { const s = r.st.find((x) => x.id === id); if (s) {
    const opt = (v, t, cur) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + t + '</option>';
    ed = '<div class="st-edit"><p class="st-sub">Station</p><label>Name<input id="st-e-n" data-e="n" value="' + esc(s.n) + '" maxlength="40"></label>' +
      '<label>What it is for (shows on the Stations screen)<input id="st-e-p" data-e="p" value="' + esc(s.p) + '" maxlength="120" placeholder="for example Prototype and test"></label>' +
      '<div class="st-two"><label>Seats<input type="number" id="st-e-k" data-e="k" min="0" max="40" value="' + s.k + '"></label><label>Seats go<select data-e="arr">' + opt('both', 'Both long sides', s.arr) + opt('top', 'Top side', s.arr) + opt('bottom', 'Bottom side', s.arr) + opt('around', 'All around', s.arr) + (s.arr === 'custom' ? opt('custom', 'As drawn', s.arr) : '') + '</select></label></div>' +
      '<div class="st-two"><label>Shape<select data-e="shape">' + opt('rect', 'Table', s.shape) + opt('round', 'Round', s.shape) + opt('pill', 'Rounded ends', s.shape) + opt('curve', 'Conference', s.shape) + '</select></label><label>Colour<input type="color" data-e="c" value="' + esc(s.c) + '"></label></div>' +
      '<button type="button" class="st-b sm warn" data-act="delitem">' + (S.armed === 'di' ? 'Tap again to delete' : 'Delete station') + '</button></div>'; } }
  if (ks === 'f') { const f = r.fx.find((x) => x.id === id); if (f) ed = '<div class="st-edit"><p class="st-sub">Furniture</p><label>Label<input id="st-e-fn" data-e="n" value="' + esc(f.n) + '" maxlength="40"></label><label class="st-tick"><input type="checkbox" data-e="rot"' + (f.rot ? ' checked' : '') + '>Turn the label sideways</label><button type="button" class="st-b sm warn" data-act="delitem">' + (S.armed === 'di' ? 'Tap again to delete' : 'Delete') + '</button></div>'; }
  if (!ed) ed = '<p class="gl-muted">Tap Edit on the plan, then tap a station or piece of furniture to change it. Stations hold seats. Furniture is anything without seats.</p>';
  return rooms + ed + '<p class="st-sub">Stations</p><ul class="st-stlist">' + r.st.map((s) => '<li><button type="button" class="st-stub2' + (S.editItem === 's:' + s.id ? ' on' : '') + '" data-pickitem="s:' + esc(s.id) + '"><i style="background:' + s.c + '"></i>' + esc(s.n) + '<small>' + r.seats.filter((x) => x.st === s.id).length + ' seats</small></button></li>').join('') + '</ul>';
};

// ---------- events ----------
const onClick = (e) => {
  const root = $('st-root'); if (!root || !root.contains(e.target)) return;
  const t = e.target.closest('button,[data-seat],[data-st],[data-fx]'); if (!t) return;
  const c = C(), r = room();
  if (t.dataset.cls) { if (t.dataset.rkind !== undefined) return; S.cls = t.dataset.cls; ensureClass(S.cls); S.sel = null; S.report = null; S.rulePick = []; render(); return; }
  if (t.dataset.rkind) { S.ruleKind = t.dataset.rkind; render(); return; }
  if (t.dataset.panel) { S.panel = t.dataset.panel; render(); return; }
  if (t.dataset.rpick) { const i = S.rulePick.indexOf(t.dataset.rpick); if (i >= 0) S.rulePick.splice(i, 1); else S.rulePick.push(t.dataset.rpick); render(); return; }
  if (t.dataset.open) { S.open = S.open === t.dataset.open ? null : t.dataset.open; render(); return; }
  if (t.dataset.pickitem) { S.editItem = t.dataset.pickitem; render(); return; }
  if (t.dataset.stu) { const id = t.dataset.stu; if (S.sel && S.sel !== id) swapStudents(S.sel, id); else { S.sel = S.sel === id ? null : id; render(); } return; }
  if (t.dataset.seat && c) {
    if (S.mode === 'close') { toggleSeat(t.dataset.seat); return; }
    if (S.mode === 'room') return;
    const occ = c.seats[t.dataset.seat];
    if (S.sel) { if (occ && occ !== S.sel && seatOf(S.sel)) { swapStudents(S.sel, occ); return; } if (occ === S.sel) { S.sel = null; render(); return; } placeOrSwap(S.sel, t.dataset.seat); return; }
    if (occ) { S.sel = occ; render(); }
    return;
  }
  if ((t.dataset.st || t.dataset.fx) && S.mode === 'room') return; // handled by drag
  const a = t.dataset.act; if (!a) return;
  if (a === 'smart') runSmart();
  else if (a === 'shuffle') runShuffle();
  else if (a === 'undo') doUndo();
  else if (a === 'clear') runClear();
  else if (a === 'mode') { S.mode = S.mode === t.dataset.mode ? 'seat' : t.dataset.mode; if (S.mode === 'room') S.panel = 'room'; S.sel = null; render(); }
  else if (a === 'screen') showOnScreen();
  else if (a === 'roster') syncRoster();
  else if (a === 'addstu') { const n = (($('st-newstu') || {}).value || '').trim().slice(0, 60); if (!n) { toast('Type a name first.'); return; } if (n) { c.students.push({id: 'h' + uid(), name: n, nick: '', grade: null, missing: 0, level: 0, table: 'auto', nearTeacher: false, photo: '', note: ''}); save(); render(); } }
  else if (a === 'rmstu') { const id = t.dataset.id; if (S.armed !== 'rm' + id) { S.armed = 'rm' + id; render(); return; } S.armed = ''; c.students = c.students.filter((s) => s.id !== id); const k = seatOf(id); if (k) delete c.seats[k]; c.locked = c.locked.filter((x) => x !== id); c.apart = c.apart.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2); c.together = c.together.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2); (c.removed = c.removed || []).push(id); save(); render(); }
  else if (a === 'nophoto') { const s = stu(t.dataset.id); if (s) { s.photo = ''; s.photoBy = 'you'; save(); render(); } }
  else if (a === 'rulesave') { if (S.rulePick.length >= 2) { c[S.ruleKind].push(S.rulePick.slice()); S.rulePick = []; save(); render(); toast('Rule saved.'); } }
  else if (a === 'ruledel') { const k = t.dataset.kind, i = +t.dataset.i; if (S.armed !== 'rd' + k + i) { S.armed = 'rd' + k + i; render(); return; } S.armed = ''; c[k].splice(i, 1); save(); render(); }
  else if (a === 'ruledel1') { const k = t.dataset.kind, i = +t.dataset.i; c[k][i] = c[k][i].filter((x) => x !== t.dataset.id); if (c[k][i].length < 2) c[k].splice(i, 1); save(); render(); }
  else if (a === 'setsave') { const n = ($('st-setname').value || '').trim().slice(0, 40) || new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}); (c.saved = c.saved || []).push({id: uid(), name: n, at: Date.now(), seats: Object.assign({}, c.seats), locked: c.locked.slice(), closed: c.closed.slice(), apart: clone(c.apart), together: clone(c.together)}); save(); render(); toast('Saved "' + n + '".'); }
  else if (a === 'setload') { const s = c.saved[+t.dataset.i]; if (!s) return; snap(); const ids = new Set(c.students.map((x) => x.id)); c.seats = {}; Object.keys(s.seats || {}).forEach((k) => { if (ids.has(s.seats[k])) c.seats[k] = s.seats[k]; }); c.locked = (s.locked || []).filter((x) => ids.has(x)); c.closed = (s.closed || []).slice(); if (s.apart) c.apart = clone(s.apart); if (s.together) c.together = clone(s.together); S.report = null; save(); render(); toast('Loaded "' + s.name + '".'); }
  else if (a === 'setupd') { const s = c.saved[+t.dataset.i]; if (!s) return; Object.assign(s, {at: Date.now(), seats: Object.assign({}, c.seats), locked: c.locked.slice(), closed: c.closed.slice(), apart: clone(c.apart), together: clone(c.together)}); save(); render(); toast('Updated "' + s.name + '".'); }
  else if (a === 'setdel') { const i = +t.dataset.i; if (S.armed !== 'sd' + i) { S.armed = 'sd' + i; render(); return; } S.armed = ''; c.saved.splice(i, 1); save(); render(); }
  else if (a === 'newroom') { const nr = PRESETS[t.dataset.preset || 'blank'](); S.rooms.push(nr); if (c) { c.room = nr.id; save(); } S.mode = 'room'; S.panel = 'room'; S.editItem = null; saveRooms(); render(); }
  else if (a === 'addst') { const i = r.st.length, s = {id: 's' + uid(), n: 'Station ' + (i + 1), p: '', x: r.w / 2 - 80, y: r.h / 2 - 40, w: 160, h: 80, shape: 'rect', arr: 'both', k: 4, c: PALETTE[i % PALETTE.length]}; r.st.push(s); r.seats.push(...seatGen(s)); touchRoom(r); S.editItem = 's:' + s.id; S.mode = 'room'; saveRooms(); render(); }
  else if (a === 'addfx') { const f = {id: 'f' + uid(), n: 'Shelf', x: r.w / 2 - 50, y: 40, w: 100, h: 50, rot: 0}; r.fx.push(f); touchRoom(r); S.editItem = 'f:' + f.id; S.mode = 'room'; saveRooms(); render(); }
  else if (a === 'delitem') { if (S.armed !== 'di') { S.armed = 'di'; render(); return; } S.armed = ''; const ks = S.editItem.slice(0, 1), id = S.editItem.slice(2);
    if (ks === 's') { r.st = r.st.filter((x) => x.id !== id); r.seats = r.seats.filter((x) => x.st !== id); if (r.prio === id) r.prio = ''; } else r.fx = r.fx.filter((x) => x.id !== id);
    touchRoom(r); S.editItem = null; saveRooms(); render(); }
};
const onInput = (e) => {
  const root = $('st-root'); if (!root || !root.contains(e.target)) return;
  const t = e.target, c = C(), r = room(); if (!c) return;
  if (t.dataset.f) { const s = stu(t.dataset.id); if (!s) return; const f = t.dataset.f;
    if (f === 'lock') { const i = c.locked.indexOf(s.id); if (t.checked && i < 0) c.locked.push(s.id); if (!t.checked && i >= 0) c.locked.splice(i, 1); }
    else if (f === 'nearTeacher') s.nearTeacher = t.checked;
    else if (f === 'level') s.level = +t.value || 0;
    else if (f === 'grade') { s.grade = t.value === '' ? null : clamp(+t.value, 0, 100); s.gradeBy = 'you'; }
    else if (f === 'table') s.table = t.value;
    else s[f] = String(t.value).slice(0, f === 'note' ? 600 : 40);
    save(); if (e.type === 'change') render(); return; }
  if (t.dataset.e && S.editItem) { const ks = S.editItem.slice(0, 1), id = S.editItem.slice(2); const it = (ks === 's' ? r.st : r.fx).find((x) => x.id === id); if (!it) return; const k = t.dataset.e;
    if (k === 'rot') it.rot = t.checked ? 1 : 0; else if (k === 'k') it.k = clamp(Math.round(+t.value || 0), 0, 40); else it[k] = String(t.value).slice(0, k === 'p' ? 120 : 40);
    if (ks === 's' && (k === 'k' || k === 'arr')) { if (it.arr === 'custom' && k === 'k') it.arr = 'both'; regen(r, it); }
    touchRoom(r); saveRooms(); if (e.type === 'change' || k === 'c') render(); else redrawPlan(); return; }
  if (t.id === 'st-spread') { c.spread = +t.value || 0; save(); render(); }
  else if (t.id === 'st-showlv') { S.showLv = t.checked; render(); }
  else if (t.id === 'st-skipaway') { c.skipAway = t.checked; save(); }
  else if (t.id === 'st-cnotes') { c.notes = String(t.value).slice(0, 2000); save(); }
  else if (t.id === 'st-prio') { r.prio = t.value; touchRoom(r); saveRooms(); render(); }
  else if (t.id === 'st-tb') { c.tableBelow = clamp(+t.value || 0, 0, 100); save(); if (e.type === 'change') render(); }
  else if (t.id === 'st-tm') { c.tableMissing = clamp(+t.value || 0, 0, 99); save(); if (e.type === 'change') render(); }
  else if (t.id === 'st-tmax') { c.tableMax = clamp(+t.value || 0, 0, geo(r).prioN); save(); }
  else if (t.id === 'st-mix') { c.mixLevels = t.checked; save(); }
  else if (t.id === 'st-roomsel') { c.room = t.value; S.editItem = null; save(); render(); }
  else if (t.id === 'st-roomname') { r.name = String(t.value).slice(0, 60); saveRooms(); }
};
const regen = (r, s) => { const old = r.seats.filter((x) => x.st === s.id).map((x) => x.id); r.seats = r.seats.filter((x) => x.st !== s.id).concat(seatGen(s)); const keep = new Set(r.seats.map((x) => x.id)); Object.values(S.classes).forEach((c) => { if (c.room !== r.id) return; let ch = false; old.forEach((id) => { if (!keep.has(id) && c.seats[id]) { delete c.seats[id]; ch = true; } }); if (ch) save(c.name); }); };
const redrawPlan = () => { const p = $('st-plan'), r = room(), c = C(); if (p && r && c) p.innerHTML = roomSvg(r, {host: {edit: S.mode === 'room'}, closed: c.closed}); };
const onFile = async (e) => {
  const t = e.target; if (!t.dataset || !t.dataset.photo || !t.files || !t.files[0]) return;
  const s = stu(t.dataset.photo); if (!s || !S.assets) return;
  try { setStatus('Uploading photo…'); const blob = await shrink(t.files[0]); const a = await S.assets.upload(blob); s.photo = '/_blob/' + a.id; s.photoBy = 'you'; save(); render(); toast('Photo added for ' + disp(s) + '.'); }
  catch (er) { setStatus('Photo upload failed: ' + (er && er.message ? er.message : '')); }
};
const shrink = (file) => new Promise((ok) => { const img = new Image(), u = URL.createObjectURL(file); img.onload = () => { const z = 256, cv = document.createElement('canvas'), k = Math.min(1, z / Math.min(img.width, img.height)); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); cv.toBlob((b) => ok(b || file), 'image/jpeg', 0.85); }; img.onerror = () => ok(file); img.src = u; });

// drag stations and furniture in Edit room
let DRAG = null;
const svgPt = (svg, ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
const onDown = (ev) => {
  if (S.mode !== 'room') return; const svg = ev.target.closest && ev.target.closest('#st-plan svg'); if (!svg) return;
  const r = room(); const h = ev.target.closest('[data-hdl]'), g = ev.target.closest('[data-st],[data-fx]'); if (!g && !h) return;
  const key = h ? h.dataset.hdl : g.dataset.st ? 's:' + g.dataset.st : 'f:' + g.dataset.fx, ks = key.slice(0, 1), id = key.slice(2);
  const it = (ks === 's' ? r.st : r.fx).find((x) => x.id === id); if (!it) return;
  const p = svgPt(svg, ev); DRAG = {svg, it, ks, resize: !!h, p0: p, x0: it.x, y0: it.y, w0: it.w, h0: it.h, seats0: ks === 's' ? r.seats.filter((x) => x.st === id).map((x) => ({s: x, x: x.x, y: x.y})) : [], moved: false};
  if (S.editItem !== key) { S.editItem = key; S.panel = 'room'; render(); DRAG.svg = $('st-plan').querySelector('svg'); }
  ev.preventDefault();
};
const onMove = (ev) => {
  if (!DRAG) return; const r = room(), p = svgPt(DRAG.svg, ev), dx = Math.round(p.x - DRAG.p0.x), dy = Math.round(p.y - DRAG.p0.y); if (Math.abs(dx) + Math.abs(dy) > 2) DRAG.moved = true;
  const it = DRAG.it;
  if (DRAG.resize) { it.w = clamp(DRAG.w0 + dx, 20, r.w); it.h = clamp(DRAG.h0 + dy, 16, r.h); if (DRAG.ks === 's' && it.arr !== 'custom') { r.seats = r.seats.filter((x) => x.st !== it.id).concat(seatGen(it)); } }
  else { it.x = clamp(DRAG.x0 + dx, -40, r.w - 10); it.y = clamp(DRAG.y0 + dy, -40, r.h - 10); DRAG.seats0.forEach((o) => { o.s.x = o.x + (it.x - DRAG.x0); o.s.y = o.y + (it.y - DRAG.y0); }); }
  touchRoom(r); redrawPlan(); DRAG.svg = $('st-plan').querySelector('svg');
};
const onUp = () => { if (!DRAG) return; const moved = DRAG.moved; DRAG = null; if (moved) { saveRooms(); render(); } };

// ---------- class screen: seating scene and stations scene ----------
const geomOf = (r, seats) => ({w: r.w, h: r.h, st: r.st.map((s) => ({id: s.id, n: s.n, p: s.p, x: s.x, y: s.y, w: s.w, h: s.h, shape: s.shape, c: s.c})), fx: r.fx.map((f) => ({n: f.n, x: f.x, y: f.y, w: f.w, h: f.h, rot: f.rot})), deco: r.deco || [], seats: seats ? r.seats.map((s) => ({id: s.id, x: s.x, y: s.y, st: s.st, lab: s.lab})) : [], board: r.board, front: r.front, prio: ''});
const seatPayload = () => {
  const cls = typeof SCR !== 'undefined' ? SCR.cls : S.cls, c = S.classes[cls]; if (!c) return null; const r = room(c); if (!r) return null;
  const names = {}, photos = {}; r.seats.forEach((s) => { const st = c.seats[s.id] && stu(c.seats[s.id], c); if (!st || (c.skipAway && isAway(st, cls))) return; names[s.id] = disp(st); if (S.photosOnScreen && st.photo) photos[s.id] = st.photo; });
  return {cls, g: geomOf(r, true), names, photos, closed: c.closed.slice()};
};
const ST = {cfg: null, at: 0, i: -1, rot0: null};
const stPayload = () => {
  const cfg = ST.cfg; if (!cfg) return null;
  const cls = typeof SCR !== 'undefined' ? SCR.cls : S.cls, c = S.classes[cls]; const r = (cfg.room && S.rooms.find((x) => x.id === cfg.room)) || room(c); if (!r) return null;
  const g = geomOf(r, false); g.st.forEach((s) => { const o = (cfg.p || {})[s.id]; if (o) s.p = o; });
  let groups = null;
  if (cfg.rot && cfg.rot.every > 0) { if (!ST.rot0) ST.rot0 = cfg.rot.src === 'remote' && window.__ctGroups && window.__ctGroups() ? window.__ctGroups().map((x) => x.slice()) : seatGroups(cls, 'station'); groups = ST.rot0; }
  return {t: cfg.t || '', g, pops: cfg.pops || [], ago: Date.now() - ST.at, dur: cfg.min ? cfg.min * 60000 : 0, rot: groups ? {every: cfg.rot.every, groups: groups.slice(0, 12).map((x) => x.slice(0, 12))} : null};
};
const prevPay = window.__rxPay, prevNorm = window.__rxNorm, prevScene = window.__rxScene;
window.__rxPay = function () { const x = prevPay ? prevPay.apply(this, arguments) : {}; const sc = typeof SCR !== 'undefined' ? SCR.scene : '';
  if (x && sc === 'seats') x.seat = seatPayload(); if (x && sc === 'stations') x.st = stPayload(); return x; };
const cleanGeom = (g) => { const r = cleanRoom(Object.assign({id: 'x', name: 'x'}, g)); if (!r) return null; r.st.forEach((s, i) => { s.p = str(g.st && g.st[i] && g.st[i].p, 120); }); return r; };
window.__rxNorm = function (d) { const x = prevNorm ? prevNorm.apply(this, arguments) : {}; if (!x || !d || typeof d !== 'object') return x;
  if (d.seat && typeof d.seat === 'object') { const g = cleanGeom(d.seat.g || {}); if (g) { const names = {}, photos = {}; g.seats.forEach((s) => { const n = d.seat.names && d.seat.names[s.id]; if (typeof n === 'string') names[s.id] = n.slice(0, 30); const p = d.seat.photos && d.seat.photos[s.id]; if (typeof p === 'string' && /^\/_blob\/[A-Za-z0-9]+$/.test(p)) photos[s.id] = p; });
    x.seat = {cls: str(d.seat.cls, 12), g, names, photos, closed: (Array.isArray(d.seat.closed) ? d.seat.closed : []).filter((v) => typeof v === 'string').slice(0, 200)}; } }
  if (d.st && typeof d.st === 'object') { const g = cleanGeom(d.st.g || {}); if (g) {
    const pops = (Array.isArray(d.st.pops) ? d.st.pops : []).slice(0, 60).map((p) => ({s: clamp(num(p && p.s, 0), 0, 7200), sid: str(p && p.sid, 24), t: str(p && p.t, 60)})).filter((p) => p.t);
    const rot = d.st.rot && typeof d.st.rot === 'object' && num(d.st.rot.every, 0) > 0 ? {every: clamp(num(d.st.rot.every, 5), 1, 120), groups: (Array.isArray(d.st.rot.groups) ? d.st.rot.groups : []).slice(0, 12).map((a) => (Array.isArray(a) ? a : []).slice(0, 12).map((n) => str(n, 30)))} : null;
    x.st = {t: str(d.st.t, 80), g, pops, start: Date.now() - clamp(num(d.st.ago, 0), 0, 7200000), dur: clamp(num(d.st.dur, 0), 0, 7200000), rot}; } }
  return x; };
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const crestImg = () => { const cr = document.querySelector('.gl-crest'); return cr && cr.src ? '<img class="gl-pj-crest" src="' + esc(cr.src) + '" alt="" aria-hidden="true">' : ''; };
window.__rxScene = function (w, E, sc) {
  if (sc !== 'seats' && sc !== 'stations') return prevScene ? prevScene.apply(this, arguments) : false;
  const x = (typeof SCR !== 'undefined' && SCR.follow ? E.x : window.__rxNorm(window.__rxPay())) || {};
  w.classList.add('st-pj');
  if (sc === 'seats') {
    const d = x.seat; if (!d) { w.innerHTML = '<p class="gl-pj-msg">No seating yet</p>'; return true; }
    const date = new Date().toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long'});
    w.innerHTML = '<div class="st-pjh">' + crestImg() + '<div><h3>Class ' + esc(d.cls) + ' · Find your seat</h3><p>' + esc(date) + '</p></div></div><div class="st-pjroom">' + roomSvg(d.g, {screen: 1, names: d.names, photos: d.photos, closed: d.closed, label: 'Seating plan'}) + '</div>';
    return true;
  }
  const d = x.st; if (!d) { w.innerHTML = '<p class="gl-pj-msg">Stations</p>'; return true; }
  w.innerHTML = '<div class="st-pjh">' + crestImg() + '<div><h3>' + esc(d.t || 'Stations') + '</h3><p id="st-pj-sub"></p></div><div class="st-pjclock" id="st-pj-clock"></div></div><div class="st-pjroom st-stations"><div class="st-stage" style="--ar:' + ((d.g.w + 140) / (d.g.h + 140)).toFixed(4) + '">' + roomSvg(d.g, {screen: 1, noSeats: 1, purpose: 1, label: 'Stations'}) + '<div class="st-pops" id="st-grps"></div><div class="st-pops" id="st-pops"></div></div></div><div class="st-banner" id="st-banner" hidden></div>';
  const svg = w.querySelector('svg'), vb = svg.viewBox.baseVal, popsEl = w.querySelector('#st-pops');
  const at = (s) => { const st = d.g.st.find((q) => q.id === s); if (!st) return null; return {l: (st.x + st.w / 2 - vb.x) / vb.width * 100, t: (st.y - vb.y) / vb.height * 100, c: st.c}; };
  let shown = -1, lastRot = -1, seen = false, born = Date.now();
  const tick = () => {
    if (!popsEl.isConnected) { if (seen || Date.now() - born > 5000) clearInterval(T); return; }
    seen = true;
    const el = Date.now() - d.start, sec = el / 1000;
    const clk = w.querySelector('#st-pj-clock'); if (clk) clk.textContent = d.dur ? mmss(d.dur - el) : mmss(el);
    const due = d.pops.filter((p) => p.s <= sec);
    if (due.length !== shown) {
      shown = due.length; const html = []; const per = {};
      due.forEach((p, i) => { const fresh = i >= due.length - 1 && sec - p.s < 2.5;
        if (!p.sid || p.sid === 'all') { if (fresh) banner(p.t); return; }
        const a = at(p.sid); if (!a) return; const k = per[p.sid] = (per[p.sid] || 0) + 1;
        html.push('<span class="st-pop' + (fresh ? ' new' : '') + '" style="left:' + a.l.toFixed(2) + '%;top:calc(' + a.t.toFixed(2) + '% - ' + (k * 2.6).toFixed(1) + 'vmin);--sc:' + a.c + '">' + esc(p.t) + '</span>'); });
      popsEl.innerHTML = html.join(''); if (due.length && sec - due[due.length - 1].s < 2.5) sfxPlay('chime');
    }
    if (d.rot && d.rot.groups.length) {
      const r = Math.floor(sec / (d.rot.every * 60)), n = d.g.st.length;
      if (r !== lastRot) { const fresh = lastRot >= 0 || sec - r * d.rot.every * 60 < 3; lastRot = r; const html = [];
        d.rot.groups.forEach((g, gi) => { const s = d.g.st[(gi + r) % n]; if (!s) return; const a = at(s.id); if (!a) return; const sy = (s.y + s.h - vb.y) / vb.height * 100;
          html.push('<span class="st-grp" style="left:' + a.l.toFixed(2) + '%;top:calc(' + sy.toFixed(2) + '% + 1.2vmin);--sc:' + s.c + '"><b>Group ' + (gi + 1) + '</b>' + g.map(esc).join(', ') + '</span>'); });
        const ge = w.querySelector('#st-grps'); if (ge) ge.innerHTML = html.join('');
        if (r > 0 && fresh) { banner('Rotate now'); sfxPlay('chime'); } }
      const nx = (r + 1) * d.rot.every * 60 - sec, sub = w.querySelector('#st-pj-sub'); if (sub) sub.textContent = 'Next rotation in ' + mmss(nx * 1000);
    }
  };
  const banner = (t) => { const b = w.querySelector('#st-banner'); if (!b) return; b.textContent = t; b.hidden = false; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(ST.bt); ST.bt = setTimeout(() => { b.hidden = true; }, 3200); };
  const T = setInterval(tick, 250); tick();
  return true;
};
const sfxPlay = (k) => { try { if (typeof sfx === 'function') sfx(k); } catch (e) { /* no sound */ } };
const showOnScreen = () => { if (typeof SCR === 'undefined') return; SCR.cls = S.cls; SCR.scene = 'seats'; SCR.step = -1; try { rmTouch(); } catch (e) { /* remote not ready */ } toast('The class screen shows the seating for ' + S.cls + '. Names only.'); };

// ---------- Stations agenda step ----------
const stClean = (o) => {
  o = o && typeof o === 'object' ? o : {};
  const p = {}; if (o.p && typeof o.p === 'object') Object.keys(o.p).slice(0, 40).forEach((k) => { const v = str(o.p[k], 120); if (v) p[str(k, 24)] = v; });
  const pops = (Array.isArray(o.pops) ? o.pops : []).slice(0, 60).map((x) => ({s: clamp(Math.round(num(x && x.s, 0)), 0, 7200), sid: str(x && x.sid, 24), t: str(x && x.t, 60)})).filter((x) => x.t).sort((a, b) => a.s - b.s);
  const rot = o.rot && num(o.rot.every, 0) > 0 ? {every: clamp(num(o.rot.every, 5), 1, 120), src: o.rot.src === 'remote' ? 'remote' : 'seats'} : null;
  return {room: str(o.room, 24), p, pops, rot, t: str(o.t, 80), min: clamp(Math.round(num(o.min, 0)), 0, 120)};
};
window.__stClean = stClean;
window.__stGo = (st, i) => { ST.cfg = stClean(Object.assign({}, st.st || {}, {t: st.label ? String(st.label).replace(/^Stations: ?/, '') : '', min: st.min || 0})); ST.at = Date.now(); ST.i = i; ST.rot0 = null; };
const parseTime = (s) => { s = String(s).trim(); const m = /^(\d+):(\d{1,2})$/.exec(s); if (m) return +m[1] * 60 + +m[2]; const n = Number(s.replace(/m(in)?$/i, '')); return Number.isFinite(n) ? Math.round(/m/i.test(s) ? n * 60 : n * 60) : NaN; };
const fmtTime = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const formRoom = () => { const sel = $('ag-st-room'); return (sel && S.rooms.find((r) => r.id === sel.value)) || room(); };
const buildForm = () => {
  const host = document.querySelector('[data-agf="title"]'); if (!host) return null;
  let box = $('ag-st-box'); if (box) return box;
  box = document.createElement('div'); box.id = 'ag-st-box'; box.className = 'st-agf'; box.dataset.agf = 'st'; box.hidden = true;
  host.parentNode.insertBefore(box, host.nextSibling);
  box.addEventListener('change', (e) => { if (e.target.id === 'ag-st-room') fillForm(readForm(), true); });
  return box;
};
const fillForm = (cfg, keepRoom) => {
  const box = buildForm(); if (!box) return; cfg = stClean(cfg); const r = keepRoom ? formRoom() : (cfg.room && S.rooms.find((x) => x.id === cfg.room)) || room();
  if (!r) { box.innerHTML = '<p class="gl-muted">Make a room on the Seating page first.</p>'; return; }
  const names = {}; r.st.forEach((s) => { names[s.id] = s.n; });
  box.innerHTML = '<p class="st-sub">Stations</p><label>Room<select id="ag-st-room">' + S.rooms.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === r.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>' +
    '<p class="gl-muted">What each station is for. Leave blank to use the room’s own wording.</p><div class="st-agst">' + r.st.map((s) => '<label><i style="background:' + s.c + '"></i>' + esc(s.n) + '<input data-stp="' + esc(s.id) + '" maxlength="120" value="' + esc(cfg.p[s.id] || '') + '" placeholder="' + esc(s.p || 'for example Research') + '"></label>').join('') + '</div>' +
    '<label>Word pop-ups, one per line: time | station | words<textarea id="ag-st-pops" rows="5" placeholder="0:30 | ' + esc(r.st[0] ? r.st[0].n : 'Station') + ' | Sketch first\n2:00 | all | Check your timer">' + esc(cfg.pops.map((p) => fmtTime(p.s) + ' | ' + (p.sid === 'all' || !p.sid ? 'all' : names[p.sid] || p.sid) + ' | ' + p.t).join('\n')) + '</textarea></label>' +
    '<p class="gl-muted">Time is minutes:seconds from the start of the step. Use “all” for a banner across the whole screen.</p>' +
    '<div class="st-two"><label>Rotate groups every (minutes, 0 for no rotation)<input type="number" id="ag-st-rot" min="0" max="120" value="' + (cfg.rot ? cfg.rot.every : 0) + '"></label><label>Groups come from<select id="ag-st-src"><option value="seats"' + (!cfg.rot || cfg.rot.src !== 'remote' ? ' selected' : '') + '>Where students sit</option><option value="remote"' + (cfg.rot && cfg.rot.src === 'remote' ? ' selected' : '') + '>Groups made on the Remote</option></select></label></div>';
};
const readForm = () => {
  const r = formRoom(); if (!r) return stClean({});
  const byName = {}; r.st.forEach((s) => { byName[s.n.toLowerCase()] = s.id; byName[s.id.toLowerCase()] = s.id; });
  const p = {}; document.querySelectorAll('[data-stp]').forEach((i) => { if (i.value.trim()) p[i.dataset.stp] = i.value.trim(); });
  const pops = String(($('ag-st-pops') || {}).value || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((a) => a.length >= 2).map((a) => { const t = a.length >= 3 ? a.slice(2).join(' | ') : a[1], who = a.length >= 3 ? a[1].toLowerCase() : 'all'; return {s: parseTime(a[0]), sid: who === 'all' ? 'all' : byName[who] || '', t}; }).filter((x) => Number.isFinite(x.s) && x.sid);
  const every = num(($('ag-st-rot') || {}).value, 0);
  return stClean({room: r.id, p, pops, rot: every > 0 ? {every, src: ($('ag-st-src') || {}).value} : null});
};
window.__stRead = () => ($('ag-st-box') ? readForm() : null);
window.__stFill = (cfg) => fillForm(cfg || {});

// ---------- Remote, Class tab: a small Seating section ----------
window.__seatRm = (sec, btn) => {
  const cls = typeof SCR !== 'undefined' ? SCR.cls : S.cls, c = S.classes[cls];
  const box = document.createElement('div');
  const p = document.createElement('p'); p.className = 'gl-muted lv-note'; p.textContent = c ? Object.keys(c.seats).length + ' seated in ' + cls + '. Names only on the class screen.' : 'No seating for ' + cls + ' yet. Set it up on the Seating page.';
  const row = document.createElement('div'); row.className = 'lv-row';
  row.append(btn('Show seating on the class screen', () => { S.cls = cls; ensureClass(cls); showOnScreen(); }, 'gl-btn lv-go'));
  const ph = document.createElement('label'); ph.className = 'gl-rm-live'; const pi = document.createElement('input'); pi.type = 'checkbox'; pi.checked = S.photosOnScreen; pi.addEventListener('change', () => { S.photosOnScreen = pi.checked; try { rmTouch(); } catch (e) { /* later */ } }); ph.append(pi, document.createTextNode('Photos on screen'));
  row.append(ph);
  const row2 = document.createElement('div'); row2.className = 'lv-row';
  const mk = (how, label) => btn(label, () => { const g = seatGroups(cls, how); if (window.__ctSetGroups) window.__ctSetGroups(g); }, 'gl-btn q');
  row2.append(mk('station', 'Groups by station'), mk('table', 'Groups by table (up to 4)'));
  box.append(p, row, row2);
  return sec('Seating', box);
};

// ---------- load ----------
const ensureClass = (cls) => { if (!S.classes[cls]) S.classes[cls] = normClass(cls, {}); return S.classes[cls]; };
const boot = async () => {
  const page = $('pg-seating'); if (page && !$('st-root')) { const d = document.createElement('div'); d.id = 'st-root'; d.className = 'st'; page.append(d); }
  document.addEventListener('click', onClick); document.addEventListener('input', onInput); document.addEventListener('change', (e) => { onInput(e); onFile(e); });
  document.addEventListener('pointerdown', onDown); document.addEventListener('pointermove', onMove); document.addEventListener('pointerup', onUp);
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.seat) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', {bubbles: true})); } });
  if (typeof SCENES !== 'undefined') { SCENES.seats = {big: 1}; SCENES.stations = {big: 1}; }
  if (typeof AG_KINDS !== 'undefined') AG_KINDS.stations = {name: 'Stations', f: ['title', 'st', 'min'], timed: 1};
  { const k = $('ag-kind'); if (k && !k.querySelector('option[value="stations"]')) { const o = document.createElement('option'); o.value = 'stations'; o.textContent = 'Stations (room map with timed pop-ups)'; k.append(o); } }
  { const k = $('ag-kind'); if (k) k.addEventListener('change', () => { if (k.value === 'stations') { const b = buildForm(); if (b && !b.innerHTML) fillForm({}); if (b) b.hidden = false; } }); }
  S.cls = typeof SCR !== 'undefined' && SCR.cls ? SCR.cls : clsList()[0];
  render();
  try { S.db = window.claude ? await window.claude.use('db') : null; } catch (e) { S.db = null; }
  try { S.assets = window.claude ? await window.claude.use('assets') : null; } catch (e) { S.assets = null; }
  const done = () => { if (!S.rooms.length) S.rooms = [PRESETS.pods()]; clsList().forEach(ensureClass); S.loaded = true; render(); if ($('ag-st-box') && !$('ag-st-box').hidden) fillForm(readForm(), true); };
  if (!S.db) { try { S.rooms = (JSON.parse(localStorage.getItem('helmSeat.rooms') || '[]') || []).map(cleanRoom).filter(Boolean); clsList().forEach((k) => { const v = localStorage.getItem('helmSeat.' + k); if (v) S.classes[k] = normClass(k, JSON.parse(v)); }); } catch (e) { /* fresh */ } done(); return; }
  let first = true;
  S.db.doc('seat/rooms').onSnapshot((s) => {
    if (S.roomsV) return; const d = s.exists ? s.data() : null;
    if (d && Array.isArray(d.rooms)) S.rooms = d.rooms.map(cleanRoom).filter(Boolean);
    if (first) { first = false; done(); } else if (!DRAG) render();
  }, () => { if (first) { first = false; done(); } });
  // photos imported from an older seating app keep their old ids until this map turns them into Helm's own; the class doc is then saved with the new ids
  const fixMaps = () => { if (!S.pmap || !canEdit()) return; Object.keys(S.classes).forEach((k) => { const c = S.classes[k]; if (c.__remapped) { delete c.__remapped; save(k); } }); };
  S.db.doc('seat/photomap').onSnapshot((s) => { const d = s.exists ? s.data() : null; if (!d || !d.m || typeof d.m !== 'object') return; S.pmap = d.m;
    Object.keys(S.classes).forEach((k) => { S.classes[k] = normClass(k, encClass(S.classes[k])); }); fixMaps(); if (S.loaded && !DRAG) render(); }, () => {});
  clsList().forEach((k) => S.db.doc(ckey(k)).onSnapshot((s) => { if (S.dirty[k] || !s.exists) return; S.classes[k] = normClass(k, s.data()); fixMaps(); if (S.loaded && !DRAG) render(); }, () => {}));
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.__seatState = S;
})();
