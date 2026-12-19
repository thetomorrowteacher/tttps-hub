/* Helm student of the week (18 Dec 2026): pick and celebrate one student for the week or for the checkpoint.
 * - Remote, Rewards tab: a "Student of the week" card on top. Choose the period (this week or this checkpoint) and what it
 *   is based on: all-round, Growth Log growth, consistency, XC earned or badges earned, or the teacher's own pick.
 *   Helm ranks the class on what it can measure and shows the top five with the number behind each. The teacher picks
 *   one, adds a line if they like, and shows it on the class screen (optionally with a reward pushed to PFLX).
 * - Screen tab: a "Student of the week" tile. Agenda: a class data scene "Student of the week" (the class's latest pick).
 * - Growth means significant growth: a Growth Log gain of SIG (5) points or more between the last two checkpoints.
 * - What it reads (all optional, each measure switches off when its data is missing):
 *   XC and badges: rewards pushed from Helm in the period (bridge outbox), or the change in PFLX totals since the start
 *   of the period when PFLX data is loaded. Growth: the Growth Log score change between the last two checkpoints.
 *   Consistency: Growth Log sessions logged in the period, then how many checkpoints in a row met the goal of 3.
 * - Storage: picks in db doc ops/star (last 60), period snapshots in db doc ops/star-base (last 6 periods).
 * Generic: no school data. Loads after app.js (uses its globals: SCR, RX, SCENES, dash, el, rowsOf, rxShow, rxEnv ...)
 * and does nothing if they are missing, so any Helm build can add it with one script tag.
 */
(function () {
  'use strict';
  if (typeof SCR === 'undefined' || typeof SCENES === 'undefined' || typeof dash === 'undefined' || typeof RX === 'undefined' ||
    typeof rowsOf !== 'function' || !window.__rxPay || !window.__rxNorm || !window.__rxScene) return;
  if (window.__helmStar) return;
  window.__helmStar = true;

  var mk = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var str = function (v, n) { return (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, n); };
  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
  var canEdit = function () { return typeof CAN_EDIT === 'undefined' || !!CAN_EDIT; };
  var useDb = function () { try { return window.claude.use('db'); } catch (e) { return Promise.resolve(null); } };
  var tz = function () { try { return typeof HELM_TZ === 'function' ? HELM_TZ() : undefined; } catch (e) { return undefined; } };
  var first = function (s) { return String(s || '').trim().split(/\s+/)[0] || ''; };
  var fmtN = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var day = function (ms) { try { return new Date(ms).toLocaleDateString('en-GB', {timeZone: tz(), weekday: 'short', day: 'numeric', month: 'short'}); } catch (e) { return new Date(ms).toDateString(); } };

  /* ---------- icons (line icons, no emoji) ---------- */
  var IC = {
    star: '<path d="M12 3.2l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.5l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    laurel: '<path d="M8.5 13.5 6 21l3-1.6L11 22l1.2-6.6M15.5 13.5 18 21l-3-1.6L13 22l-1.2-6.6"/><circle cx="12" cy="9" r="6.5"/><path d="m12 5.6 1.1 2.2 2.4.3-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4-1.7-1.7 2.4-.3z"/>',
    medal: '<path class="hs-rib" d="M8.2 13.2 5.6 21.2l3.3-1.5 2 2.6 1.1-6.9zM15.8 13.2l2.6 8-3.3-1.5-2 2.6-1.1-6.9z"/><circle class="hs-ring" cx="12" cy="9" r="7"/><circle class="hs-in" cx="12" cy="9" r="5.2"/>',
    grow: '<path d="M4 18l5-5 3 3 7-8"/><path d="M14 8h5v5"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="m9 15 2 2 4-4"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5 12 8l2.5 1.5v5L12 16l-2.5-1.5z"/>',
    badge: '<circle cx="12" cy="9" r="5"/><path d="m9 13.5-1.5 7L12 18l4.5 2.5-1.5-7"/>',
    all: '<path d="M12 3l2.4 4.8L20 9l-4 3.9.9 5.6L12 15.8l-4.9 2.7.9-5.6L4 9l5.6-1.2z"/><circle cx="12" cy="11" r="2"/>',
    hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10V5a1.5 1.5 0 0 1 3 0v6M14 10.5V7a1.5 1.5 0 0 1 3 0v6.5c0 3.6-2.4 6.5-6 6.5-2.5 0-4-1.2-5.3-3.2L4 14a1.5 1.5 0 0 1 2.5-1.6L8 14"/>'
  };
  var svg = function (k, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.setAttribute('class', 'hs-ic' + (cls ? ' ' + cls : '')); s.innerHTML = IC[k] || IC.star; return s;
  };

  /* ---------- periods: this week (Monday 00:00 in the school's time zone) or this checkpoint ---------- */
  var tzOffset = function (ms) {
    try {
      var d = new Date(ms), a = Date.parse(d.toLocaleString('en-US', {timeZone: tz()})), b = Date.parse(d.toLocaleString('en-US', {timeZone: 'UTC'}));
      return isFinite(a - b) ? a - b : 0;
    } catch (e) { return 0; }
  };
  var weekStart = function () {
    var now = Date.now(), loc = new Date(now + tzOffset(now));
    var dow = (loc.getUTCDay() + 6) % 7; // Monday 0
    var mid = Date.UTC(loc.getUTCFullYear(), loc.getUTCMonth(), loc.getUTCDate() - dow);
    return {at: mid - tzOffset(mid), key: 'w' + new Date(mid).toISOString().slice(0, 10)};
  };
  /* the open checkpoint and when it started: the previous checkpoint's due date when Helm has checkpoint data,
     otherwise the start date the teacher set (default: two weeks ago) */
  var ST = {per: 'week', by: 'all', pick: '', note: '', skip: true, xc: 0, tier: '', msg: '', picks: [], base: {}, cpStart: 0, live: null};
  var cpInfo = function () {
    var out = {n: 0, at: 0, label: 'this checkpoint'};
    try {
      var rows = typeof entRows === 'function' ? entRows() : null;
      if (rows && typeof lbCompute === 'function') {
        var L = lbCompute();
        if (L && L.state === 'ok' && L.open) {
          out.n = L.open; out.label = 'in Checkpoint ' + L.open;
          var due = rows.filter(function (r) { return r.kind === 'cp' && r.cp < L.open && r.due; }).map(function (r) { return Date.parse(r.due); }).filter(isFinite);
          if (due.length) out.at = Math.max.apply(null, due);
        }
      }
    } catch (e) { /* no checkpoint data */ }
    if (!out.at) out.at = ST.cpStart || (Date.now() - 14 * 864e5);
    return out;
  };
  var period = function () {
    if (ST.per === 'cp') { var c = cpInfo(); return {per: 'cp', at: c.at, key: 'c' + (c.n || new Date(c.at).toISOString().slice(0, 10)), label: c.label, word: 'checkpoint', n: c.n}; }
    var w = weekStart(); return {per: 'week', at: w.at, key: w.key, label: 'this week', word: 'week'};
  };

  /* ---------- the numbers ---------- */
  var students = function (cls) { return (rowsOf('students') || []).filter(function (r) { return r['class'] === cls; }); };
  var pflxMap = function () {
    var m = {}, p = rowsOf('pflx') || [];
    p.forEach(function (r) { m[r.id] = {xc: num(r.xc), b: num(r.bp) + num(r.bs) + num(r.be)}; });
    return p.length ? m : null;
  };
  var sesMap = function () {
    var rows = typeof entRows === 'function' ? entRows() : null; if (!rows || typeof slOf !== 'function') return null;
    var cps = {}, m = {};
    rows.forEach(function (r) { if (r.kind !== 'e') return; cps[r.cp] = 1; (m[r['class'] + '|' + r.student] = m[r['class'] + '|' + r.student] || {})[r.cp] = slOf(r).length; });
    var list = Object.keys(cps).map(Number).sort(function (a, b) { return b - a; });
    return list.length ? {m: m, cps: list} : null;
  };
  /* Growth Log score per checkpoint: students rows (cp<N>_s) or the posted grades (cp<N>) */
  var growthOf = function () {
    var cpl = typeof CPL === 'function' ? CPL() : []; if (cpl.length < 2) return null;
    var last = cpl[cpl.length - 1], prev = cpl[cpl.length - 2], m = {}, any = false;
    (rowsOf('students') || []).forEach(function (r) {
      var a = r['cp' + prev + '_s'], b = r['cp' + last + '_s'];
      if (a == null || b == null || a === '' || b === '') return;
      m[r.id] = {from: num(a), to: num(b)}; any = true;
    });
    if (!any) {
      var pd = dash.data('posted'), post = pd && pd.status === 'ok' ? pd.data : [];
      var idOf = {}; (rowsOf('students') || []).forEach(function (r) { idOf[r['class'] + '|' + r.student] = r.id; });
      post.forEach(function (x) {
        var id = idOf[x['class'] + '|' + x.student]; var a = x['cp' + prev], b = x['cp' + last];
        if (!id || a == null || b == null || a === '' || b === '') return;
        m[id] = {from: num(a), to: num(b)}; any = true;
      });
    }
    return any ? {m: m, prev: prev, last: last} : null;
  };
  /* rewards pushed from Helm in the period, per student */
  var rewardsSince = function (at) {
    var m = {};
    (RX.out || []).forEach(function (ev) {
      if (!ev || ev.type !== 'reward.push' || !ev.data || num(ev.occurredAt || ev.at) < at) return;
      (ev.data.helmTargets || []).forEach(function (t) {
        if (!t || !t.helmId) return;
        var o = m[t.helmId] || (m[t.helmId] = {xc: 0, b: 0, n: 0, why: {}});
        o.xc += num(ev.data.xc); if (ev.data.tier) o.b += 1; o.n += 1;
        if (ev.data.reason) o.why[ev.data.reason] = (o.why[ev.data.reason] || 0) + 1;
      });
    });
    return m;
  };
  var GOAL = 3, SIG = 5; // SIG: the smallest Growth Log gain (points) that counts as significant growth
  var streakOf = function (S, key, open) {
    var n = 0; S.cps.filter(function (c) { return c < open; }).some(function (c) { if (((S.m[key] || {})[c] || 0) >= GOAL) { n += 1; return false; } return true; });
    return n;
  };

  /* every measure returns {ok, why, rows:[{id, v, line, sub}]} for the class; v ranks, line is what the screen says */
  var measure = function (by, cls, P) {
    var st = students(cls), B = ST.base[P.key] || null;
    var lateBase = B && B.at > P.at + 864e5 ? ' (counted from ' + day(B.at) + ')' : '';
    if (by === 'xc' || by === 'badge') {
      var pm = pflxMap(), rw = rewardsSince(P.at), xcK = by === 'xc' ? 'xc' : 'b';
      var useP = !!(pm && B && B.xc);
      var rows = st.map(function (r) {
        var v = useP ? Math.max(0, ((pm[r.id] || {})[xcK] || 0) - ((B[xcK] || {})[r.id] || 0)) + (xcK === 'xc' ? pendingXc(r.id, B.at) : 0)
          : ((rw[r.id] || {})[xcK] || 0);
        var line = by === 'xc' ? '+' + fmtN(v) + ' XC ' + P.label : v + (v === 1 ? ' badge' : ' badges') + ' earned ' + P.label;
        var why = rw[r.id] ? Object.keys(rw[r.id].why).sort(function (a, b) { return rw[r.id].why[b] - rw[r.id].why[a]; }).slice(0, 2).join(', ') : '';
        return {id: r.id, v: v, line: line, sub: why ? 'For ' + why : ''};
      });
      var any = rows.some(function (x) { return x.v > 0; });
      return {ok: any, rows: rows, why: any ? (useP ? 'From PFLX, change since ' + day(B.at) + lateBase + '.' : 'From rewards pushed in Helm ' + P.label + '.') : 'No ' + (by === 'xc' ? 'XC' : 'badges') + ' given to ' + cls + ' ' + P.label + ' yet.'};
    }
    if (by === 'grow') {
      var G = growthOf();
      if (!G) return {ok: false, rows: [], why: 'Needs Growth Log scores for two checkpoints.'};
      var gr = st.filter(function (r) { return G.m[r.id]; }).map(function (r) {
        var g = G.m[r.id], d = g.to - g.from;
        return {id: r.id, v: d >= SIG ? d : 0, line: 'Growth Log up ' + fmtN(g.from) + ' to ' + fmtN(g.to), sub: '+' + fmtN(d) + ' since Checkpoint ' + G.prev};
      });
      var okG = gr.some(function (x) { return x.v > 0; });
      return {ok: okG, rows: gr, why: okG ? 'Significant growth: the biggest Growth Log gains from Checkpoint ' + G.prev + ' to Checkpoint ' + G.last + ', ' + SIG + ' points or more.'
        : 'No one in this class gained ' + SIG + ' or more Growth Log points from Checkpoint ' + G.prev + ' to Checkpoint ' + G.last + '.'};
    }
    if (by === 'steady') {
      var S = sesMap();
      if (!S) return {ok: false, rows: [], why: 'Needs Growth Log sessions.'};
      var open = P.n || S.cps[0];
      var useWeek = P.per === 'week';
      if (useWeek && !(B && B.ses)) return {ok: false, rows: [], why: 'Counting Growth Log sessions from today. Try again after the next session.'};
      var sr = st.map(function (r) {
        var key = cls + '|' + r.student, now = (S.m[key] || {})[open] || 0;
        var n = useWeek ? Math.max(0, now - ((B.ses || {})[r.id] || 0)) : now;
        var k = streakOf(S, key, open);
        return {id: r.id, v: Math.min(n, GOAL) * 100 + k * 10 + Math.min(n, 9), n: n, line: n + (n === 1 ? ' Growth Log session ' : ' Growth Log sessions ') + P.label,
          sub: k ? k + (k === 1 ? ' checkpoint' : ' checkpoints') + ' in a row at ' + GOAL + ' or more' : ''};
      });
      return {ok: sr.some(function (x) { return x.n > 0; }), rows: sr, why: 'Growth Log sessions ' + P.label + lateBase + ' (goal ' + GOAL + '), then checkpoints in a row at the goal.'};
    }
    return {ok: true, rows: [], why: ''};
  };
  var pendingXc = function (id, since) {
    var n = 0;
    (RX.out || []).forEach(function (ev) {
      if (!ev || ev.status !== 'pending' || ev.type !== 'reward.push' || !ev.data || num(ev.at) < since) return;
      (ev.data.helmTargets || []).forEach(function (t) { if (t && t.helmId === id) n += num(ev.data.xc); });
    });
    return n;
  };
  var BY = [['all', 'All-round', 'all'], ['grow', 'Growth', 'grow'], ['steady', 'Consistency', 'cal'], ['xc', 'XC earned', 'coin'], ['badge', 'Badges', 'badge'], ['own', 'My pick', 'hand']];
  var allRound = function (cls, P) {
    var parts = ['grow', 'steady', 'xc', 'badge'].map(function (k) { return {k: k, M: measure(k, cls, P)}; }).filter(function (p) { return p.M.ok; });
    if (!parts.length) return {ok: false, rows: [], why: 'Nothing to measure ' + P.label + ' yet. Push rewards, or connect Growth Log data, or choose My pick.'};
    var acc = {};
    parts.forEach(function (p) {
      var mx = Math.max.apply(null, p.M.rows.map(function (r) { return r.v; }).concat([0]));
      if (mx <= 0) return;
      p.M.rows.forEach(function (r) {
        var o = acc[r.id] || (acc[r.id] = {id: r.id, s: 0, best: null, bs: -1});
        var sc = Math.max(0, r.v) / mx; o.s += sc;
        if (sc > o.bs) { o.bs = sc; o.best = r; }
      });
    });
    var rows = Object.keys(acc).map(function (id) { var o = acc[id]; return {id: id, v: 100 * o.s / parts.length, line: o.best ? o.best.line : '', sub: o.best ? o.best.sub : '', extra: parts.map(function (p) { return (p.M.rows.filter(function (r) { return r.id === id; })[0] || {}).line; }).filter(Boolean)}; });
    return {ok: rows.some(function (r) { return r.v > 0; }), rows: rows, why: 'Blend of ' + parts.map(function (p) { return {grow: 'growth', steady: 'consistency', xc: 'XC', badge: 'badges'}[p.k]; }).join(', ') + ', each scaled to the class best.'};
  };
  var recentWinners = function (cls, per) {
    return ST.picks.filter(function (p) { return p.cls === cls && p.per === per; }).slice(-3).map(function (p) { return p.id; });
  };
  var ranked = function (cls) {
    var P = period(), M = ST.by === 'all' ? allRound(cls, P) : ST.by === 'own' ? {ok: true, rows: [], why: ''} : measure(ST.by, cls, P);
    var skip = ST.skip ? recentWinners(cls, P.per).filter(function (id) { var last = ST.picks.filter(function (p) { return p.id === id && p.cls === cls; }).slice(-1)[0]; return !(last && last.key === P.key); }) : [];
    var rows = M.rows.filter(function (r) { return r.v > 0 && skip.indexOf(r.id) < 0; }).sort(function (a, b) { return b.v - a.v; });
    rows.forEach(function (r, i) { r.rank = i > 0 && Math.abs(r.v - rows[i - 1].v) < 1e-6 ? rows[i - 1].rank : i + 1; });
    return {P: P, M: M, rows: rows, skipped: skip.length};
  };

  /* ---------- storage: picks and period snapshots ---------- */
  var cleanPick = function (p) {
    if (!p || typeof p !== 'object') return null;
    var o = {id: str(p.id, 40), cls: str(p.cls, 24), n: str(p.n, 40), per: p.per === 'cp' ? 'cp' : 'week', key: str(p.key, 24), by: str(p.by, 10),
      t: str(p.t, 40), line: str(p.line, 80), sub: str(p.sub, 80), note: str(p.note, 90), at: num(p.at)};
    return o.n && o.cls ? o : null;
  };
  var pickDoc = null, baseDoc = null;
  useDb().then(function (db) {
    if (!db) return;
    pickDoc = db.doc('ops/star'); baseDoc = db.doc('ops/star-base');
    pickDoc.onSnapshot(function (s) {
      var d = s && s.exists ? s.data() : {};
      ST.picks = (Array.isArray(d.picks) ? d.picks : []).map(cleanPick).filter(Boolean).slice(-60);
      if (num(d.cpStart)) ST.cpStart = num(d.cpStart);
      redraw();
    }, function () {});
    baseDoc.onSnapshot(function (s) { var d = s && s.exists ? s.data() : {}; ST.base = d && typeof d.p === 'object' && d.p ? d.p : {}; snapAll(); redraw(); }, function () {});
  }).catch(function () {});
  var savePicks = function (extra) {
    if (!pickDoc || !canEdit()) return Promise.resolve();
    return pickDoc.set(Object.assign({picks: ST.picks.slice(-60), cpStart: ST.cpStart || 0}, extra || {})).catch(function () {});
  };
  /* a snapshot of PFLX totals and Growth Log session counts at the start of each period, so the change can be counted */
  var snapping = false;
  var snapAll = function () {
    if (!baseDoc || !canEdit() || snapping) return;
    var pm = pflxMap(), S = sesMap(); if (!pm && !S) return;
    var keys = [weekStart().key], c = cpInfo(); keys.push('c' + (c.n || new Date(c.at).toISOString().slice(0, 10)));
    var need = keys.filter(function (k) { var b = ST.base[k]; return !b || (pm && !b.xc) || (S && !b.ses); });
    if (!need.length) return;
    var xc = {}, b = {}, ses = {};
    if (pm) Object.keys(pm).forEach(function (id) { xc[id] = pm[id].xc; b[id] = pm[id].b; });
    if (S) (rowsOf('students') || []).forEach(function (r) { ses[r.id] = (S.m[r['class'] + '|' + r.student] || {})[c.n || S.cps[0]] || 0; });
    var p = Object.assign({}, ST.base);
    need.forEach(function (k) { var o = Object.assign({at: Date.now()}, p[k] || {}); if (pm && !o.xc) { o.xc = xc; o.b = b; } if (S && !o.ses) o.ses = ses; p[k] = o; });
    var ks = Object.keys(p).sort(function (x, y) { return num(p[y].at) - num(p[x].at); }).slice(0, 6), keep = {};
    ks.forEach(function (k) { keep[k] = p[k]; });
    snapping = true; ST.base = keep;
    baseDoc.set({p: keep}).catch(function () {}).then(function () { snapping = false; });
  };
  setInterval(snapAll, 60000);

  /* ---------- the class screen ---------- */
  var current = function (cls) {
    if (ST.live && ST.live.cls === cls) return ST.live;
    return ST.picks.filter(function (p) { return p.cls === cls; }).slice(-1)[0] || null;
  };
  SCENES.star = {big: 1};
  if (window.__rxLbl) window.__rxLbl.star = 'Student of the week';
  if (typeof AG_SCENES !== 'undefined' && !AG_SCENES.star) {
    AG_SCENES.star = 'Student of the week';
    var scSel = document.getElementById('ag-scene');
    if (scSel && !scSel.querySelector('option[value="star"]')) { var op = mk('option', '', 'Student of the week'); op.value = 'star'; scSel.append(op); }
  }
  var oPay = window.__rxPay, oNorm = window.__rxNorm, oScene = window.__rxScene;
  window.__rxPay = function () {
    var x = oPay.apply(this, arguments) || {};
    if (SCR.scene === 'star') { var p = current(SCR.cls); if (p) x.star = {id: p.id + '@' + p.at, t: p.t, n: p.n, cls: p.cls, line: p.line, sub: p.sub, note: p.note}; }
    return x;
  };
  window.__rxNorm = function (d) {
    var x = oNorm.apply(this, arguments);
    if (x && d && d.star && typeof d.star === 'object') {
      var s = d.star, o = {id: str(s.id, 60), t: str(s.t, 40) || 'Student of the week', n: str(s.n, 40), cls: str(s.cls, 24), line: str(s.line, 80), sub: str(s.sub, 80), note: str(s.note, 90)};
      if (o.n) x.star = o;
    }
    return x;
  };
  var CHEERED = '';
  window.__rxScene = function (w, E, sc) {
    if (sc !== 'star') return oScene.apply(this, arguments);
    var x = (typeof rxEff === 'function' ? rxEff(E) : (E && E.x)) || {}, s = x.star;
    w.classList.add('hs-w');
    if (!s) {
      w.append(svg('medal', 'hs-big hs-med'), mk('p', 'gl-pj-msg sm', 'Student of the week'), mk('p', 'gl-pj-msgsm', 'Coming soon. Keep showing up.'));
      return true;
    }
    var card = mk('div', 'hs-card');
    var crest = mk('div', 'hs-crest'); crest.append(svg('medal', 'hs-med'), svg('star', 'hs-st'));
    var rays = mk('div', 'hs-rays'); rays.setAttribute('aria-hidden', 'true');
    card.append(rays, crest, mk('p', 'hs-kick', s.t), mk('p', 'hs-name', s.n));
    if (s.cls) card.append(mk('p', 'hs-cls', /^\d/.test(s.cls) ? 'Class ' + s.cls : s.cls));
    if (s.line || s.sub) { var ch = mk('div', 'hs-chips'); if (s.line) ch.append(mk('span', 'hs-chip', s.line)); if (s.sub) ch.append(mk('span', 'hs-chip dim', s.sub)); card.append(ch); }
    if (s.note) card.append(mk('p', 'hs-note', s.note));
    w.append(card);
    if (CHEERED !== s.id && (SCR.follow || SCR.live)) { CHEERED = s.id; try { if (typeof sfx === 'function') sfx('chime'); } catch (e) { /* no sound here */ } }
    return true;
  };

  /* ---------- the remote: a card on top of the Rewards tab ---------- */
  var redraw = function () { if (RX.tab === 'rewards') dash.draw('rmrewards'); if (SCR.scene === 'star') dash.draw('projection'); };
  var row = function (label) { var r = mk('div', 'gl-rm-row'); if (label) r.append(mk('span', 'gl-rm-l', label)); for (var i = 1; i < arguments.length; i++) if (arguments[i]) r.append(arguments[i]); return r; };
  var chip = function (txt, on, fn, ic, dis) {
    var b = mk('button', 'gl-chip' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (ic) b.append(svg(ic)); b.append(document.createTextNode(txt)); if (dis) { b.classList.add('hs-dim'); b.title = dis; }
    b.addEventListener('click', fn); return b;
  };
  var titleOf = function (P) { return P.per === 'cp' ? 'Student of the checkpoint' : 'Student of the week'; };
  var card = function (f) {
    var cls = SCR.cls, R = ranked(cls), P = R.P, st = students(cls), nm = {};
    st.forEach(function (r) { nm[r.id] = r.student; });
    var box = mk('div', 'hs-tool');
    var h = mk('h3', 'rx-h hs-h'); h.append(svg('laurel'), document.createTextNode(titleOf(P) + ' · ' + cls)); box.append(h);
    box.append(row('Period', chip('This week', P.per === 'week', function () { ST.per = 'week'; ST.pick = ''; redraw(); }),
      chip(P.per === 'cp' && P.n ? 'Checkpoint ' + P.n : 'This checkpoint', P.per === 'cp', function () { ST.per = 'cp'; ST.pick = ''; redraw(); })));
    if (P.per === 'cp' && !P.n) {
      var di = mk('input', 'gl-rm-in hs-date'); di.type = 'date'; di.setAttribute('aria-label', 'Checkpoint started on');
      try { di.value = new Date(P.at + tzOffset(P.at)).toISOString().slice(0, 10); } catch (e) { /* leave empty */ }
      di.addEventListener('change', function () { var t = Date.parse(di.value + 'T00:00:00Z'); if (isFinite(t)) { ST.cpStart = t - tzOffset(t); di.blur(); savePicks(); redraw(); } });
      box.append(row('Started', di));
    }
    var byRow = mk('div', 'gl-rm-chips');
    BY.forEach(function (b) {
      var M = b[0] === 'all' ? allRound(cls, P) : b[0] === 'own' ? {ok: true} : measure(b[0], cls, P);
      byRow.append(chip(b[1], ST.by === b[0], function () { ST.by = b[0]; ST.pick = ''; redraw(); }, b[2], M.ok ? '' : M.why));
    });
    box.append(row('Based on', byRow));
    if (R.M.why) box.append(mk('p', 'gl-muted hs-why', R.M.why));
    var chosen = null;
    if (ST.by === 'own') {
      var sel = mk('select', 'gl-rm-in hs-sel'); sel.setAttribute('aria-label', 'Student');
      var o0 = mk('option', '', 'Choose a student'); o0.value = ''; sel.append(o0);
      st.slice().sort(function (a, b) { return String(a.student).localeCompare(String(b.student)); }).forEach(function (r) { var o = mk('option', '', r.student); o.value = r.id; if (ST.pick === r.id) o.selected = true; sel.append(o); });
      sel.addEventListener('change', function () { ST.pick = sel.value; sel.blur(); redraw(); });
      box.append(row('Student', sel));
      if (!st.length) box.append(mk('p', 'gl-muted', 'No class list for ' + cls + ' yet. Add one in Setup.'));
      var r0 = st.filter(function (r) { return r.id === ST.pick; })[0];
      if (r0) chosen = {id: r0.id, line: '', sub: ''};
    } else if (R.rows.length) {
      if (!ST.pick || !R.rows.some(function (r) { return r.id === ST.pick; })) ST.pick = R.rows[0].id;
      var ol = mk('ol', 'hs-list'); ol.setAttribute('aria-label', 'Top of ' + cls);
      R.rows.slice(0, 5).forEach(function (r) {
        var li = mk('li'), b = mk('button', 'hs-row' + (ST.pick === r.id ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', ST.pick === r.id ? 'true' : 'false');
        var m = mk('span', 'hs-meta'); m.append(mk('b', '', nm[r.id] || r.id), mk('small', '', r.line + (r.sub ? ' · ' + r.sub : '')));
        b.append(mk('span', 'hs-rank', String(r.rank)), m);
        if (ST.by === 'all') b.append(mk('span', 'hs-score', Math.round(r.v) + ''));
        b.addEventListener('click', function () { ST.pick = r.id; redraw(); });
        li.append(b); ol.append(li);
      });
      box.append(ol);
      if (R.skipped) box.append(mk('p', 'gl-muted', R.skipped + (R.skipped === 1 ? ' recent winner is' : ' recent winners are') + ' left out.'));
      if (R.rows.length > 1 && R.rows[1].rank === R.rows[0].rank) box.append(mk('p', 'gl-muted', 'A tie at the top. Pick one, or name both in the line below.'));
      chosen = R.rows.filter(function (r) { return r.id === ST.pick; })[0] || null;
    } else if (!R.M.ok) {
      box.append(mk('p', 'gl-muted', 'Try another measure, or choose My pick.'));
    } else {
      box.append(mk('p', 'gl-muted', 'Everyone with a score here has won recently. Turn off "Skip recent winners" or choose My pick.'));
    }
    var sk = mk('label', 'gl-rm-live'), skc = mk('input'); skc.type = 'checkbox'; skc.checked = ST.skip;
    skc.addEventListener('change', function () { ST.skip = skc.checked; ST.pick = ''; redraw(); });
    sk.append(skc, document.createTextNode('Skip the last 3 winners of this class'));
    box.append(row('', sk));
    var note = mk('input', 'gl-rm-in hs-note-in'); note.type = 'text'; note.maxLength = 90; note.value = ST.note; note.autocomplete = 'off';
    note.placeholder = 'Optional line for the screen, like: Logged every single day'; note.setAttribute('aria-label', 'Line for the screen');
    note.addEventListener('input', function () { ST.note = note.value; });
    box.append(row('Line', note));
    box.append(row('Reward', chip('None', !ST.xc && !ST.tier, function () { ST.xc = 0; ST.tier = ''; redraw(); }),
      chip('+25 XC', ST.xc === 25 && !ST.tier, function () { ST.xc = 25; ST.tier = ''; redraw(); }),
      chip('+50 XC, Premium badge', ST.xc === 50 && ST.tier === 'premium', function () { ST.xc = 50; ST.tier = 'premium'; redraw(); })));
    var go = mk('button', 'gl-btn hs-go'); go.type = 'button'; go.append(svg('star'), document.createTextNode('Celebrate on the class screen'));
    go.disabled = !chosen || !canEdit();
    go.addEventListener('click', function () { celebrate(chosen, nm[chosen.id], P); });
    var sv = mk('button', 'gl-chip'); sv.type = 'button'; sv.textContent = 'Save without showing'; sv.disabled = !chosen || !canEdit();
    sv.addEventListener('click', function () { keep(chosen, nm[chosen.id], P); ST.msg = first(nm[chosen.id]) + ' is saved as ' + titleOf(P).toLowerCase() + ' for ' + cls + '.'; redraw(); });
    box.append(row('', go, sv));
    if (ST.msg) { var mm = mk('p', 'gl-muted'); mm.setAttribute('role', 'status'); mm.textContent = ST.msg; box.append(mm); }
    var past = ST.picks.filter(function (p) { return p.cls === cls; }).slice(-5).reverse();
    if (past.length) {
      var ul = mk('ul', 'hs-past');
      past.forEach(function (p) {
        var li = mk('li'); li.append(svg(p.per === 'cp' ? 'badge' : 'star'), mk('span', '', day(p.at) + '  ' + p.n + ' · ' + (p.per === 'cp' ? 'checkpoint' : 'week') + (p.line ? ' · ' + p.line : '')));
        var again = mk('button', 'gl-chip'); again.type = 'button'; again.textContent = 'Show';
        again.addEventListener('click', function () { ST.live = p; rxShow('star'); });
        li.append(again); ul.append(li);
      });
      box.append(mk('h4', 'rx-h4', 'Past picks, ' + cls), ul);
    }
    f.append(box);
  };
  var keep = function (c, full, P) {
    var p = cleanPick({id: c.id, cls: SCR.cls, n: first(full), per: P.per, key: P.key, by: ST.by, t: titleOf(P), line: c.line || '', sub: c.sub || '', note: ST.note, at: Date.now()});
    if (!p) return null;
    ST.picks = ST.picks.filter(function (x) { return !(x.cls === p.cls && x.key === p.key && x.per === p.per); }).concat([p]).slice(-60);
    ST.live = p; savePicks();
    return p;
  };
  var celebrate = function (c, full, P) {
    if (!c || !canEdit()) return;
    var p = keep(c, full, P); if (!p) return;
    ST.msg = p.n + ' is on the class screen as ' + p.t.toLowerCase() + '.';
    if ((ST.xc || ST.tier) && typeof rxEnv === 'function' && typeof rxOutPut === 'function') {
      var pm = {}; (rowsOf('pflx') || []).forEach(function (r) { if (r.playerId) pm[r.id] = String(r.playerId); });
      var ev = rxEnv('reward.push', {reason: p.t, xc: ST.xc, tier: ST.tier, badgeId: null, cls: SCR.cls, targets: pm[c.id] ? [pm[c.id]] : [], helmTargets: [{helmId: c.id, cls: SCR.cls}], team: null});
      rxOutPut(function (it) { return it.concat([ev]); }).then(function () { ST.msg += ' Reward of ' + (ST.xc ? ST.xc + ' XC' : '') + (ST.tier ? (ST.xc ? ' and a ' : 'a ') + RX_TIERS[ST.tier] : '') + ' is waiting for PFLX.'; redraw(); })
        .catch(function () { ST.msg += ' The reward could not be saved here.'; redraw(); });
    }
    ST.note = '';
    rxShow('star');
  };

  /* re-register the Rewards pane with the card on top; the rest draws as before */
  /* app.js keeps its draw functions private, so the card gets its own slot above the pane's box */
  var pane = document.querySelector('[data-rm-pane="rewards"]');
  if (pane && !document.getElementById('hs-slot')) {
    var slot = mk('div', 'gl-rm-tool'); slot.id = 'hs-slot';
    pane.insertBefore(slot, pane.firstChild);
    var typing = function () { var a = document.activeElement; return !!(a && slot.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox'); };
    var paint = function (force) { if (!slot.isConnected || (!force && typing())) return; var f = mk('div', 'rx-tool'); if (!canEdit()) { slot.replaceChildren(); return; } card(f); slot.replaceChildren(f); };
    var oDraw = redraw;
    redraw = function () { oDraw(); paint(); };
    document.querySelectorAll('[data-rm-tab],[data-rm-class]').forEach(function (b) { b.addEventListener('click', function () { setTimeout(paint, 0); }); });
    setInterval(function () { if (RX.tab === 'rewards') paint(); }, 15000);
    paint();
  }
  /* the Screen tile */
  var tiles = document.querySelector('[data-rm-pane="screen"] .gl-rm-tiles');
  if (tiles && !document.getElementById('hs-tile')) {
    var t = mk('button', 'gl-rm-tile'); t.type = 'button'; t.id = 'hs-tile'; t.dataset.rmScene = 'star';
    var ti = mk('i'); ti.setAttribute('aria-hidden', 'true'); ti.append(svg('laurel'));
    t.append(ti, mk('span', '', 'Student of the week')); t.title = 'Show this class\u2019s latest pick. Choose one in the Rewards tab.';
    t.addEventListener('click', function (e) {
      e.stopImmediatePropagation();
      if (!canEdit()) return;
      ST.live = null;
      if (!current(SCR.cls)) { RX.tab = 'rewards'; if (typeof rxTabs === 'function') rxTabs(); redraw(); return; }
      rxShow('star');
    });
    var shout = tiles.querySelector('[data-rm-scene="shout"]');
    if (shout && shout.nextSibling) tiles.insertBefore(t, shout.nextSibling); else tiles.append(t);
    setInterval(function () { t.classList.toggle('on', SCR.scene === 'star' && !SCR.off); }, 700);
  }

  /* ---------- styles ---------- */
  var css = mk('style'); css.id = 'hs-css';
  css.textContent = [
    '.hs-ic{width:1.1em;height:1.1em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;vertical-align:-.18em}',
    '.gl-chip .hs-ic{margin-right:.35em}.gl-chip.hs-dim{opacity:.5}',
    '.gl-rm-tile .hs-ic{width:22px;height:22px}',
    '.hs-h{display:flex;align-items:center;gap:.45em}.hs-h .hs-ic{color:#F2C14E;width:1.3em;height:1.3em}',
    '.hs-tool{padding-bottom:.8em;margin-bottom:.8em;border-bottom:1px solid rgba(255,255,255,.10)}',
    '.hs-why{margin:.2em 0 .5em;font-size:.9em}',
    '.hs-list{list-style:none;margin:.4em 0;padding:0;display:flex;flex-direction:column;gap:.35em}',
    '.hs-row{width:100%;display:flex;align-items:center;gap:.7em;padding:.55em .75em;border-radius:12px;color:inherit;font:inherit;text-align:left;cursor:pointer;',
    'background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.10);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:border-color .2s ease,background .2s ease}',
    '.hs-row:hover{background:rgba(255,255,255,.07)}.hs-row.on{border-color:#F2C14E;background:rgba(242,193,78,.10)}',
    '.hs-row:focus-visible{outline:2px solid var(--gl-sky,#7FD4FF);outline-offset:2px}',
    '.hs-rank{display:grid;place-items:center;width:1.9em;height:1.9em;border-radius:50%;flex:none;font-weight:700;font-variant-numeric:tabular-nums;background:rgba(255,255,255,.08)}',
    '.hs-row.on .hs-rank{background:#F2C14E;color:#1b1000}',
    '.hs-meta{display:flex;flex-direction:column;min-width:0;flex:1}.hs-meta small{opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.hs-score{font-variant-numeric:tabular-nums;opacity:.8}',
    '.hs-go{display:inline-flex;align-items:center;gap:.45em}',
    '.hs-note-in{flex:1;min-width:0}.hs-sel{min-width:12em}',
    '.hs-past{list-style:none;margin:.3em 0;padding:0;display:flex;flex-direction:column;gap:.3em}',
    '.hs-past li{display:flex;align-items:center;gap:.55em;font-size:.92em}.hs-past li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hs-past .hs-ic{color:#F2C14E}',
    /* class screen */
    '.hs-w{display:grid;place-items:center;min-height:100%;text-align:center}',
    '.hs-w>.hs-big{width:clamp(80px,calc(14 * var(--fu,8px)),220px);height:auto;color:#F2C14E;margin-bottom:.3em;justify-self:center}',
    '.hs-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:calc(.9 * var(--fv,8px));padding:calc(3 * var(--fv,8px)) calc(6 * var(--fu,8px));',
    'border-radius:clamp(18px,calc(3 * var(--fu,8px)),48px);background:linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.18);',
    'box-shadow:0 30px 90px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.18);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);overflow:hidden;max-width:92%;max-height:100%;box-sizing:border-box;animation:hsIn .8s cubic-bezier(.2,1.3,.4,1) both}',
    '.hs-rays{position:absolute;inset:-60%;z-index:-1;background:conic-gradient(from 0deg,rgba(242,193,78,.0),rgba(242,193,78,.16),rgba(242,193,78,0) 12%,rgba(127,212,255,.12) 25%,rgba(242,193,78,0) 37%,rgba(242,193,78,.16) 50%,rgba(242,193,78,0) 62%,rgba(127,212,255,.12) 75%,rgba(242,193,78,0) 87%);animation:hsSpin 24s linear infinite}',
    '.hs-crest{position:relative;flex:none;width:clamp(80px,calc(12 * var(--fu,8px)),200px);aspect-ratio:1;color:#F2C14E;filter:drop-shadow(0 0 26px rgba(242,193,78,.5))}',
    '.hs-crest .hs-ic{position:absolute;left:0;top:0;width:100%;height:100%;vertical-align:0}',
    '.hs-med .hs-rib{fill:rgba(127,212,255,.25);stroke:#7FD4FF;stroke-width:1.2}.hs-med .hs-ring{fill:#3a2f12;stroke:#F2C14E;stroke-width:1.4}.hs-med .hs-in{fill:none;stroke:rgba(255,243,207,.55);stroke-width:.8}',
    '.hs-crest .hs-st{left:30%;top:16%;width:40%;height:40%;fill:#F2C14E;stroke:#fff3cf;stroke-width:1;transform-origin:50% 50%;animation:hsPop .9s .25s cubic-bezier(.2,1.6,.4,1) both}',
    '.hs-kick{margin:0;font-size:clamp(16px,calc(2.6 * var(--fu,8px)),50px);letter-spacing:.14em;text-transform:uppercase;color:#F2C14E;font-weight:600}',
    '.hs-name{margin:0;font-family:var(--gl-serif,inherit);font-size:clamp(48px,calc(11 * var(--fu,8px)),240px);line-height:1.02;color:#fff;text-shadow:0 0 50px rgba(242,193,78,.45)}',
    '.hs-cls{margin:0;font-size:clamp(15px,calc(2.2 * var(--fu,8px)),42px);opacity:.75}',
    '.hs-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:.5em;margin-top:.2em}',
    '.hs-chip{padding:.3em .85em;border-radius:999px;font-size:clamp(14px,calc(2.2 * var(--fu,8px)),40px);font-variant-numeric:tabular-nums;background:rgba(242,193,78,.16);border:1px solid rgba(242,193,78,.55);color:#fff}',
    '.hs-chip.dim{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.22)}',
    '.hs-note{margin:.2em 0 0;max-width:30ch;font-size:clamp(16px,calc(2.5 * var(--fu,8px)),46px);font-style:italic;opacity:.92;text-wrap:balance}',
    '@keyframes hsIn{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}}',
    '@keyframes hsPop{from{opacity:0;transform:scale(.3) rotate(-30deg)}to{opacity:1;transform:none}}',
    '@keyframes hsSpin{to{transform:rotate(360deg)}}',
    '@media (prefers-reduced-motion:reduce){.hs-card,.hs-crest .hs-st,.hs-rays,.hs-row{animation:none;transition:none}}'
  ].join('');
  document.head.append(css);

  snapAll();
  redraw();
  if (SCR.scene === 'star') dash.draw('projection');
})();
