/* Student entry: the link ending in #student goes straight to the student sign in (pick your name, type your own PIN). Nothing of the teacher dashboard loads first. */
if (/^#student\b/.test(location.hash)) { try { location.replace('student.html#class'); } catch (e) { location.href = 'student.html#class'; } }

const CPL = () => {
  const d = dash.data('students');
  const n = (d.status === 'ok' && d.data[0] ? Object.keys(d.data[0]) : []).map((k) => /^cp(\d+)_s$/.exec(k)).filter(Boolean).map((m) => +m[1]).sort((a, b) => a - b);
  return n.length ? n : [5, 6, 7, 8, 9, 10];
};
const CPFIRST = () => CPL()[0];
const CPLAST = () => { const l = CPL(); return l[l.length - 1]; };
const CPPREV = () => { const l = CPL(); return l[Math.max(0, l.length - 2)]; };
const CPSESS = () => 3 * CPL().length;
const CPLIVE = () => {
  const d = dash.data('entries'), s = new Set();
  if (d.status === 'ok') d.data.forEach((r) => { if (r.kind === 'cp' && r.due && new Date(r.due).getTime() > Date.now()) s.add(Number(r.cp)); });
  return s;
};
const TREND = {
  'Surging': ['▲▲', 't-good'], 'Climbing': ['▲', 't-good'], 'Steady': ['●', 't-good'], 'Flat': ['■', 't-warn'],
  'Up and down': ['◆', 't-mute'], 'Slipping': ['▼', 't-warn'], 'Dropping': ['▼▼', 't-bad'], 'Stalled': ['✕', 't-bad'], 'Not started': ['○', 't-mute']
};
const BAND = {Advanced: 'b-adv', Proficient: 'b-pro', Developing: 'b-dev', Emerging: 'b-eme'};
const TREND_OPTS = [['', 'Any trend'], ['rising', 'Rising (Surging, Climbing)'], ['falling', 'Falling (Slipping, Dropping)'], ['Stalled', 'Stalled'], ['Not started', 'Not started'], ['Flat', 'Flat'], ['Steady', 'Steady'], ['Up and down', 'Up and down']];
const BAND_OPTS = [['', 'Any band'], ['upper', 'Proficient or Advanced'], ['Advanced', 'Advanced'], ['Proficient', 'Proficient'], ['Developing', 'Developing'], ['Emerging', 'Emerging']];
const CLASS_OPTS = [['', 'All classes']].concat(HELM_CLS().map((c) => [c, c]));
const CONCERN_OPTS = [['', 'Any concern level'], ['alert', 'Alert'], ['watch', 'Watch'], ['any', 'Alert or Watch']];
const filterOn = (P) => !!(P.q || P.fBand || P.fTrend || P.fClass || P.fConcern);
const matchRow = (r, P) => {
  const q = String(P.q || '').trim().toLowerCase();
  if (q && r.student.toLowerCase().indexOf(q) < 0) return false;
  if (P.fClass && r.class !== P.fClass) return false;
  if (P.fConcern === 'alert' && r.concern !== 'Alert') return false;
  if (P.fConcern === 'watch' && r.concern !== 'Watch') return false;
  if (P.fConcern === 'any' && r.concern === 'None') return false;
  if (P.fBand) {
    if (P.fBand === 'upper') { if (r.band !== 'Advanced' && r.band !== 'Proficient') return false; }
    else if (r.band !== P.fBand) return false;
  }
  if (P.fTrend) {
    if (P.fTrend === 'rising') { if (r.trend !== 'Surging' && r.trend !== 'Climbing') return false; }
    else if (P.fTrend === 'falling') { if (r.trend !== 'Slipping' && r.trend !== 'Dropping') return false; }
    else if (r.trend !== P.fTrend) return false;
  }
  return true;
};

dash.calc('marks', {
  title: 'Posted grade per student',
  description: 'The official posted grade from the growth-first progression, with the documentation index kept as supporting evidence.',
  inputs: ['students', 'posted'],
  fn: (students, posted) => {
    const pm = {};
    posted.forEach((x) => { pm[x.class + '|' + x.student] = x; });
    const P = dash.params();
    const wp = P.docWeight;
    const w = (wp === undefined || wp === null ? 50 : wp) / 100;
    const scope = P.barScope === 'class' ? 'class' : 'school';
    const CPS = CPL();
    const top5 = (a) => { const s = a.slice().sort((x, y) => y - x).slice(0, 5); return s.reduce((x, y) => x + y, 0) / s.length; };
    const prep = students.map((r) => {
      const seen = []; let rep = 0; const cp = {};
      CPS.forEach((n) => {
        const rawW = +r['cp' + n + '_w'] || 0;
        let s = +r['cp' + n + '_s'] || 0, wd = rawW, im = +r['cp' + n + '_i'] || 0, dup = 0;
        if (wd >= 30 && seen.some((x) => x === wd)) { dup = 1; rep++; s = 0; wd = 0; im = 0; }
        if (rawW > 0) seen.push(rawW);
        cp[n] = { s: s, w: wd, i: im, dup: dup };
      });
      const tot = { s: 0, w: 0, i: 0 };
      CPS.forEach((n) => { tot.s += cp[n].s; tot.w += cp[n].w; tot.i += cp[n].i; });
      return { r: r, cp: cp, rep: rep, tot: tot };
    });
    const gk = (p) => (scope === 'class' ? p.r.class : 'all');
    const groups = {};
    prep.forEach((p) => { (groups[gk(p)] = groups[gk(p)] || []).push(p); });
    const bench = {};
    Object.keys(groups).forEach((k) => {
      const g = groups[k];
      const bT = { s: top5(g.map((p) => p.tot.s)), w: top5(g.map((p) => p.tot.w)), i: top5(g.map((p) => p.tot.i)) };
      const bC = {};
      CPS.forEach((n) => { bC[n] = { s: top5(g.map((p) => p.cp[n].s)), w: top5(g.map((p) => p.cp[n].w)), i: top5(g.map((p) => p.cp[n].i)) }; });
      bench[k] = { bT: bT, bC: bC };
    });
    const idx = (v, b) => (b > 0 ? Math.min(100, 100 * v / b) : 0);
    const score = (x, b) => 0.5 * idx(x.s, b.s) + 0.3 * idx(x.w, b.w) + 0.2 * idx(x.i, b.i);
    const r1 = (v) => Math.round(v * 10) / 10;
    const out = prep.map((p) => {
      const bT = bench[gk(p)].bT, bC = bench[gk(p)].bC;
      const doc = score(p.tot, bT);
      const dev = +p.r.dev || 0;
      const has = dev > 0;
      const gidx = r1(has ? w * doc + (1 - w) * dev : doc);
      const pr = pm[p.r.class + '|' + p.r.student];
      const mark = pr ? pr['cp' + CPS[CPS.length - 1]] : gidx;
      const logs9 = pr ? pr.sessions : p.tot.s;
      const o = {
        id: p.r.id, class: p.r.class, student: p.r.student,
        mark: mark,
        band: mark >= 90 ? 'Advanced' : mark >= 75 ? 'Proficient' : mark >= 60 ? 'Developing' : 'Emerging',
        docs: r1(doc), growth_index: gidx, summative: pr ? pr.summative : Math.floor(mark + 0.5), dev: dev, scored: has ? 'yes' : 'no',
        sessions: p.tot.s, words: p.tot.w, images: p.tot.i, repeats: p.rep,
        bench_s: r1(bT.s), bench_w: Math.round(bT.w), bench_i: r1(bT.i)
      };
      CPS.forEach((n) => {
        const c = p.cp[n];
        o['cp' + n] = pr ? pr['cp' + n] : Math.round(score(c, bC[n]));
        o['cp' + n + '_s'] = c.s; o['cp' + n + '_w'] = c.w; o['cp' + n + '_i'] = c.i; o['cp' + n + '_dup'] = c.dup;
      });
      const v = CPS.map((n) => o['cp' + n]); const K = v.length; const tail = v.slice(-3), head = v.slice(0, 3);
      const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      const delta = Math.round(avg(tail) - avg(head));
      const hi = Math.max.apply(null, v), lo = Math.min.apply(null, v);
      const spread = hi - lo;
      let swing = 0, swingCp = CPS[1], flips = 0, lastSign = 0;
      for (let i = 1; i < K; i++) {
          const d = v[i] - v[i - 1];
        if (Math.abs(d) > Math.abs(swing)) { swing = d; swingCp = CPS[i]; }
        if (Math.abs(d) >= 10) { const sg = d > 0 ? 1 : -1; if (lastSign && sg !== lastSign) flips++; lastSign = sg; }
      }
      let trend;
      if (p.tot.s === 0) trend = 'Not started';
      else if (tail.every((x) => x < 10) && Math.max.apply(null, head) >= 10) trend = 'Stalled';
      else if (spread >= 50 && flips >= 2) trend = 'Up and down';
      else if (delta >= 25) trend = 'Surging';
      else if (delta >= 10) trend = 'Climbing';
      else if (delta <= -25) trend = 'Dropping';
      else if (delta <= -10) trend = 'Slipping';
      else if (lo >= 55 || (spread <= 15 && avg(v) >= 60)) trend = 'Steady';
      else if (avg(tail) < 55) trend = 'Flat';
      else trend = 'Up and down';
      let num = 0, den = 0;
      for (let i = 0; i < K; i++) { num += (i - (K - 1) / 2) * (v[i] - avg(v)); den += (i - (K - 1) / 2) * (i - (K - 1) / 2); }
      o.slope = r1(num / den);
      o.trend = trend; o.delta = delta; o.swing = swing; o.swing_cp = swingCp;
      let bi = 0, wi = 0;
      for (let i = 1; i < K; i++) { if (v[i] > v[bi]) bi = i; }
      for (let i = 1; i < K; i++) { if (v[i] < v[wi]) wi = i; }
      o.best_cp = p.tot.s ? CPS[bi] : 0; o.best = p.tot.s ? v[bi] : 0;
      o.worst_cp = p.tot.s ? CPS[wi] : 0; o.worst = p.tot.s ? v[wi] : 0;
      const nb = mark < 60 ? [60, 'Developing'] : mark < 75 ? [75, 'Proficient'] : mark < 90 ? [90, 'Advanced'] : [mark, 'Advanced'];
      o.to_next = r1(nb[0] - mark); o.next_band = nb[1];
      const missN = [], repN = [];
      const LV = CPLIVE(); CPS.filter((n) => !LV.has(n)).forEach((n) => { if (o['cp' + n + '_dup']) repN.push(n); else if (o['cp' + n + '_s'] === 0) missN.push(n); });
      o.missing = missN.length;
      const hard = [], soft = [];
      const low = mark < 65;
      if (low) hard.push('Posted grade ' + mark + ', below 65');
      if (p.tot.s === 0) hard.push('Nothing logged on any checkpoint');
      if (trend === 'Stalled') hard.push('Stalled for three checkpoints');
      if (trend === 'Dropping' && low) hard.push('Dropping');
      if (!low && trend === 'Dropping') soft.push('Dropping');
      if (!low && trend === 'Slipping') soft.push('Slipping');
      if (low && trend === 'Slipping') hard.push('Slipping');
      if (trend === 'Flat') (low ? hard : soft).push('Flat at a low level');
      if (p.tot.s > 0 && missN.length >= 2 && trend !== 'Stalled') (low ? hard : soft).push('Nothing logged on ' + missN.length + ' checkpoints');
      if (p.rep > 0) (low ? hard : soft).push('Repeated text');
      if (pr && pr.empty_run >= 1 && pr.logs59 > 0) soft.push('Rate dropping, nothing logged in the last ' + pr.empty_run + ' checkpoint' + (pr.empty_run === 1 ? '' : 's'));
      o.concern = hard.length ? 'Alert' : soft.length ? 'Watch' : 'None';
      o.concern_why = hard.concat(soft).join('. ');
      return o;
    });
    const byClass = {};
    out.forEach((o) => { (byClass[o.class] = byClass[o.class] || []).push(o); });
    Object.keys(byClass).forEach((k) => {
      byClass[k].forEach((o) => { o.rank = 1 + byClass[k].filter((x) => x.mark > o.mark).length; o.size = byClass[k].length; });
    });
    const cm = 'off';
    const keep0 = !!P.curveKeep0;
    const topAll = Math.max.apply(null, out.map((o) => o.mark));
    const topBy = {};
    Object.keys(byClass).forEach((k) => { topBy[k] = Math.max.apply(null, byClass[k].map((o) => o.mark)); });
    out.forEach((o) => {
      let sh = 0;
      if (cm === 'flat') sh = 7;
      else if (cm === 'school') sh = 100 - topAll;
      else if (cm === 'class') sh = 100 - topBy[o.class];
      if (keep0 && o.mark === 0) sh = 0;
      sh = r1(Math.max(0, sh));
      o.curve_shift = sh;
      o.curved = r1(Math.min(100, o.mark + sh));
      o.curved_band = o.curved >= 90 ? 'Advanced' : o.curved >= 75 ? 'Proficient' : o.curved >= 60 ? 'Developing' : 'Emerging';
    });
    return out;
  }
});

dash.calc('classes', {
  title: 'Class summaries',
  description: 'Average posted grade and band counts per class, plus a school row.',
  inputs: ['marks'],
  fn: (marks) => {
    const groups = {};
    marks.forEach((m) => { (groups[m.class] = groups[m.class] || []).push(m); });
    const mk = (cls, arr) => {
      const n = arr.length;
      const avg = (a) => Math.round(10 * a.reduce((x, y) => x + y, 0) / n) / 10;
      const cnt = (b) => arr.filter((m) => m.band === b).length;
      return {
        class: cls, students: n, avg: avg(arr.map((m) => m.mark)), docs: avg(arr.map((m) => m.docs)),
        sessions: avg(arr.map((m) => m.sessions)),
        advanced: cnt('Advanced'), proficient: cnt('Proficient'), developing: cnt('Developing'), emerging: cnt('Emerging'),
        upper: cnt('Advanced') + cnt('Proficient'),
        stalled: arr.filter((m) => m.trend === 'Stalled').length,
        flat: arr.filter((m) => m.trend === 'Flat').length,
        rising: arr.filter((m) => m.trend === 'Surging' || m.trend === 'Climbing').length,
        falling: arr.filter((m) => m.trend === 'Slipping' || m.trend === 'Dropping').length,
        nothing: arr.filter((m) => m.sessions === 0).length,
        repeaters: arr.filter((m) => m.repeats > 0).length,
        alert: arr.filter((m) => m.concern === 'Alert').length,
        watch: arr.filter((m) => m.concern === 'Watch').length
      };
    };
    const rows = Object.keys(groups).sort().map((k) => mk(k, groups[k]));
    rows.push(mk('All', marks));
    return rows;
  }
});

dash.calc('cpclass', {
  title: 'Class progress per checkpoint',
  description: 'Average progress against the bar, and how many students were active, for each class on each checkpoint.',
  inputs: ['marks'],
  fn: (marks) => {
    const CPS = CPL();
    const classes = Array.from(new Set(marks.map((m) => m.class))).sort();
    const rows = [];
    classes.concat(['All']).forEach((c) => {
      const arr = c === 'All' ? marks : marks.filter((m) => m.class === c);
      CPS.forEach((n) => {
        rows.push({
          key: c + '-' + n, class: c, cp: n, students: arr.length,
          avg: Math.round(arr.reduce((a, m) => a + m['cp' + n], 0) / arr.length),
          active: arr.filter((m) => m['cp' + n + '_s'] > 0).length,
          sessions: arr.reduce((a, m) => a + m['cp' + n + '_s'], 0)
        });
      });
    });
    return rows;
  }
});

dash.calc('classnotes', {
  title: 'Who to look at in each class',
  description: 'Leaders, risers, stalled students and students with nothing logged, per class.',
  inputs: ['marks'],
  fn: (marks) => {
    const names = (a) => (a.length ? a.map((m) => m.student).join(', ') : 'None');
    const classes = Array.from(new Set(marks.map((m) => m.class))).sort();
    return classes.map((c) => {
      const arr = marks.filter((m) => m.class === c);
      return {
        class: c,
        leaders: names(arr.slice().sort((a, b) => b.mark - a.mark).slice(0, 3)),
        risers: names(arr.filter((m) => m.sessions > 0 && m.delta >= 10).sort((a, b) => b.delta - a.delta).slice(0, 3)),
        stalled: names(arr.filter((m) => m.trend === 'Stalled')),
        quiet: names(arr.filter((m) => m.trend === 'Not started')),
        swingers: names(arr.filter((m) => Math.abs(m.swing) >= 50).sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing)).slice(0, 3))
      };
    });
  }
});

dash.calc('cprows', {
  title: 'Checkpoint detail per student',
  description: 'One row per student per checkpoint: sessions, words, images, progress against the bar and the class average.',
  inputs: ['marks', 'cpclass'],
  fn: (marks, cpclass) => {
    const avg = {};
    cpclass.forEach((r) => { avg[r.key] = r.avg; });
    const rows = [];
    const ix = (v, b) => (b > 0 ? Math.min(100, 100 * v / b) : 0);
    marks.forEach((m) => {
      let cs = 0, cw = 0, ci = 0, prev = null;
      CPL().forEach((n) => {
        const s = m['cp' + n + '_s'], d = m['cp' + n + '_dup'];
        const ca = avg[m.class + '-' + n];
        cs += s; cw += m['cp' + n + '_w']; ci += m['cp' + n + '_i'];
        const cum = n === CPLAST() ? m.docs : Math.round(10 * (0.5 * ix(cs, m.bench_s) + 0.3 * ix(cw, m.bench_w) + 0.2 * ix(ci, m.bench_i))) / 10;
        const step = prev === null ? 0 : m['cp' + n] - prev;
        prev = m['cp' + n];
        rows.push({
          key: m.id + '-' + n, id: m.id, cp: n, sessions: s, words: m['cp' + n + '_w'], images: m['cp' + n + '_i'],
          progress: m['cp' + n], step: step, cum: cum, classavg: ca, diff: m['cp' + n] - ca,
          status: d ? 'Repeated text' : s > 0 ? 'Logged' : 'Nothing logged'
        });
      });
    });
    return rows;
  }
});

dash.calc('curvesum', {
  title: 'Curve summary',
  description: 'Average and band counts before and after the curve, for each class and for all classes.',
  inputs: ['marks'],
  fn: (marks) => {
    const P = dash.params();
    const cm = 'off';
    const r1 = (v) => Math.round(v * 10) / 10;
    const bandOf = (v) => (v >= 90 ? 'Advanced' : v >= 75 ? 'Proficient' : v >= 60 ? 'Developing' : 'Emerging');
    const row = (cls, arr) => {
      const n = arr.length;
      const cnt = (f, b) => arr.filter((m) => bandOf(f(m)) === b).length;
      const avg = (f) => (n ? r1(arr.reduce((a, m) => a + f(m), 0) / n) : 0);
      const shifts = arr.map((m) => m.curve_shift);
      const lo = Math.min.apply(null, shifts), hi = Math.max.apply(null, shifts);
      const txt = (v) => '+' + v;
      return {
        class: cls, n: n,
        shift_txt: cm === 'off' ? 'No curve' : (lo === hi ? txt(hi) : txt(lo) + ' to ' + txt(hi)),
        avg_now: avg((m) => m.mark), avg_curved: avg((m) => m.curved),
        adv_now: cnt((m) => m.mark, 'Advanced'), pro_now: cnt((m) => m.mark, 'Proficient'), dev_now: cnt((m) => m.mark, 'Developing'), eme_now: cnt((m) => m.mark, 'Emerging'),
        adv_c: cnt((m) => m.curved, 'Advanced'), pro_c: cnt((m) => m.curved, 'Proficient'), dev_c: cnt((m) => m.curved, 'Developing'), eme_c: cnt((m) => m.curved, 'Emerging'),
        capped: arr.filter((m) => m.mark + m.curve_shift > 100).length,
        zeros: arr.filter((m) => m.mark === 0).length
      };
    };
    const out = HELM_CLS().map((c) => row(c, marks.filter((m) => m.class === c)));
    out.push(row('All', marks));
    return out;
  }
});

dash.calc('alerts', {
  title: 'Academic alert drafts',
  description: 'For each student of concern, the form items to tick and a draft comment, in the format of the Academic Progress Tracking Form.',
  inputs: ['marks'],
  fn: (marks) => {
    const CPN = CPL();
    const rows = marks.filter((m) => m.concern !== 'None').map((m) => {
      const tick = (b) => (b ? '\u2713' : '');
      const miss = CPN.filter((n) => !m['cp' + n + '_dup'] && m['cp' + n + '_s'] === 0);
      const rep = CPN.filter((n) => m['cp' + n + '_dup']);
      const s59 = CPN.reduce((a, n) => a + m['cp' + n + '_s'], 0);
      const logged = CPN.filter((n) => m['cp' + n + '_s'] > 0);
      const lastLogged = logged.length ? logged[logged.length - 1] : 0;
      const L = ['Missing work to date, Daily Growth Log (VA.3.6a):'];
      miss.forEach((n) => L.push('CP' + n + ': nothing logged.'));
      rep.forEach((n) => L.push('CP' + n + ': text matches an earlier checkpoint, so it earned nothing.'));
      if (!miss.length && !rep.length) L.push('No full checkpoint is missing. Output is low or uneven.');
      L.push('');
      L.push(m.student + ' logged ' + s59 + ' of ' + 3 * CPN.length + ' sessions from CP' + CPN[0] + ' to CP' + CPN[CPN.length - 1] + '.');
      if (m.sessions === 0) L.push('No log has been started.');
      else if (m.trend === 'Stalled') L.push('Nothing has been logged since CP' + lastLogged + '.');
      else if (m.trend === 'Dropping' || m.trend === 'Slipping') L.push('Output has dropped since the early checkpoints.');
      else if (m.trend === 'Flat') L.push('Output has stayed low across the checkpoints.');
      else L.push('Output has been uneven from one checkpoint to the next.');
      L.push('');
      L.push('Next step: one full session this week, with one real image and a full sentence in every box.');
      L.push('Please talk with ' + m.student + ' about what is getting in the way.');
      
      const bad = m.trend === 'Dropping' || m.trend === 'Stalled';
      return {
        id: m.id, class: m.class, student: m.student, concern: m.concern, why: m.concern_why, mark: m.mark,
        c1: tick(bad || m.trend === 'Slipping' || m.sessions === 0 || m.mark < 65),
        c2: tick(m.sessions === 0 || m.mark < 40),
        c3: '', c4: '', c5: '',
        c6: tick(miss.length >= 1),
        c7: tick(rep.length > 0 || (m.sessions > 0 && m.mark < 60 && s59 >= 10)),
        c8: tick(s59 > 0 && s59 < 10),
        c9: '',
        c10: tick(bad || m.sessions === 0 || m.mark < 40),
        c11: tick(bad || m.trend === 'Flat' || m.sessions === 0),
        comments: L.join('\n'), lines: L.length
      };
    });
    return rows.sort((a, b) => (a.concern === b.concern ? 0 : a.concern === 'Alert' ? -1 : 1) || a.class.localeCompare(b.class) || a.mark - b.mark);
  }
});

dash.calc('matches', {
  title: 'Students matching the search and filters',
  description: 'How many students match the current search, class, band and trend filters.',
  inputs: ['marks'],
  fn: (marks) => {
    const P = dash.params();
    return [{ id: 'all', count: marks.filter((r) => matchRow(r, P)).length, total: marks.length }];
  }
});

const rowsOf = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mk = (e, src, field, where) => { e.dataset.source = src; e.dataset.field = field; if (where) e.dataset.where = where; return e; };

// ----- pages (tabs), class board switch -----
const PAGES = ['home', 'today', 'flags', 'screen', 'guide', 'seating', 'leader', 'agenda', 'charts', 'classes', 'students', 'grades'];
const CLS_IDS = ['c61', 'c62', 'c71', 'c72', 'c81', 'c82'];
let curPage = 'home', svOn = false, clsView = 'c61';
const tabBtns = document.querySelectorAll('[data-page]');
// ----- pop-out remote: docked on the Class screen page, floating from any page -----
let rmMode = 'dock';
function rmLayout() {
  const rm = document.getElementById('gl-remote'), fab = document.getElementById('gl-rm-fab'), pop = document.getElementById('gl-rm-pop');
  if (!rm) return;
  const blocked = svOn;
  const floating = rmMode === 'float';
  const show = !blocked && (floating || curPage === 'screen');
  rm.hidden = !show;
  rm.classList.toggle('gl-float', floating);
  if (fab) fab.hidden = blocked || show;
  if (pop) {
    const a = pop.querySelector('.rm-a'), c = pop.querySelector('.rm-b');
    if (a) a.hidden = floating;
    if (c) c.hidden = !floating;
    pop.setAttribute('aria-pressed', floating ? 'true' : 'false');
  }
}

const showPage = (name, quiet) => {
  if (PAGES.indexOf(name) < 0) name = 'home';
  curPage = name;
  const shown = svOn ? 'students' : name;
  PAGES.forEach((p) => { const s = document.getElementById('pg-' + p); if (s) s.hidden = p !== shown; });
  tabBtns.forEach((b) => {
    const on = b.dataset.page === name;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
  });
  rmLayout();
  { const gr = document.querySelector('.gl'); if (gr) gr.classList.toggle('on-home', name === 'home'); }
  if (!quiet) dash.setLink('pg-' + name);
};
const setClassView = (id) => {
  clsView = id;
  CLS_IDS.forEach((c) => { const s = document.getElementById(c); if (s) s.hidden = !(id === 'all' || c === id); });
  document.querySelectorAll('[data-cls]').forEach((b) => b.classList.toggle('on', b.dataset.cls === id));
};
function jumpEl(t) {
  if (!t) return;
  const pg = t.closest ? t.closest('.gl-page') : null;
  if (pg && pg.hidden) showPage(pg.id.slice(3));
  if (CLS_IDS.indexOf(t.id) >= 0 && t.hidden) setClassView(t.id);
  const body = t.querySelector ? t.querySelector('.gl-body') : null;
  if (body && body.hidden) { body.hidden = false; t.classList.remove('gl-collapsed'); }
  requestAnimationFrame(() => requestAnimationFrame(() => t.scrollIntoView({ behavior: 'smooth', block: 'start' })));
}
tabBtns.forEach((b, i) => {
  b.addEventListener('click', () => { showPage(b.dataset.page); window.scrollTo({ top: 0 }); });
  b.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const n = tabBtns[(i + d + tabBtns.length) % tabBtns.length];
    n.focus(); showPage(n.dataset.page); e.preventDefault();
  });
});
document.querySelectorAll('[data-cls]').forEach((b) => b.addEventListener('click', () => setClassView(b.dataset.cls)));
setClassView('c61');
{
  const h0 = String(location.hash || '').replace('#', '');
  showPage(h0.indexOf('pg-') === 0 ? h0.slice(3) : 'home', true);
  window.addEventListener('hashchange', () => {
    const h1 = String(location.hash || '').replace('#', '');
    if (h1.indexOf('pg-') === 0 && h1.slice(3) !== curPage) showPage(h1.slice(3), true);
  });
}
const failed = (id) => dash.data(id).status === 'error';

dash.draw('lead', (p) => {
  const c = rowsOf('classes');
  if (!c) { p.textContent = failed('classes') ? 'The summary could not load.' : '—'; return; }
  const a = c.find((r) => r.class === 'All');
  const w = 'class=All';
  p.replaceChildren(
    'Across ', mk(el('b', '', String(a.students)), 'classes', 'students', w),
    ' students the average posted grade is ', mk(el('b', '', String(a.avg)), 'classes', 'avg', w),
    ' against a bar of 100. ', mk(el('b', '', String(a.upper)), 'classes', 'upper', w),
    ' are Proficient or Advanced, ', mk(el('b', '', String(a.emerging)), 'classes', 'emerging', w),
    ' are Emerging, and ', mk(el('b', '', String(a.nothing)), 'classes', 'nothing', w),
    ' logged nothing in any checkpoint.',
    dash.params().barScope === 'class' ? ' Each class is measured against its own bar.' : ''
  );
});

dash.draw('wlabel', (o) => {
  const wp = dash.params().docWeight;
  const w = wp === undefined || wp === null ? 50 : wp;
  o.textContent = w + '% documentation, ' + (100 - w) + '% development score';
});

dash.draw('bar', (box) => {
  const m = rowsOf('marks');
  if (!m || !m.length) { box.textContent = failed('marks') ? 'The bar could not load.' : '—'; return; }
  const scope = dash.params().barScope === 'class' ? 'class' : 'school';
  const fact = (label, field, suffix, row) => {
    const d = el('div', 'gl-fact');
    const b = mk(el('b', '', String(row[field])), 'marks', field, 'id=' + row.id);
    d.append(b, el('div', 'gl-muted', label + (suffix || '')));
    return d;
  };
  if (scope === 'school') {
    box.replaceChildren(
      fact('Sessions documented at the bar', 'bench_s', ' of ' + CPSESS(), m[0]),
      fact('Words written at the bar', 'bench_w', ' across six checkpoints', m[0]),
      fact('Images added at the bar', 'bench_i', ' across six checkpoints', m[0])
    );
    return;
  }
  const frag = document.createDocumentFragment();
  HELM_CLS().forEach((c) => {
    const r = m.find((x) => x.class === c);
    if (!r) return;
    const d = el('div', 'gl-fact');
    const line = el('div');
    line.append(
      mk(el('b', '', String(r.bench_s)), 'marks', 'bench_s', 'id=' + r.id), ' sessions, ',
      mk(el('b', '', String(r.bench_w)), 'marks', 'bench_w', 'id=' + r.id), ' words, ',
      mk(el('b', '', String(r.bench_i)), 'marks', 'bench_i', 'id=' + r.id), ' images'
    );
    line.querySelectorAll('b').forEach((b) => { b.style.fontSize = 'var(--cds-font-size-heading)'; });
    d.append(line, el('div', 'gl-muted', 'Bar for class ' + c));
    frag.append(d);
  });
  box.replaceChildren(frag);
});

dash.draw('chead', (p) => {
  const c = rowsOf('classes');
  if (!c) { p.textContent = failed('classes') ? 'This class could not load.' : '—'; return; }
  const r = c.find((x) => x.class === p.dataset.class);
  if (!r) { p.textContent = '—'; return; }
  const w = 'class=' + r.class;
  p.replaceChildren(
    'Average posted grade ', mk(el('b', '', String(r.avg)), 'classes', 'avg', w),
    ' across ', mk(el('b', '', String(r.students)), 'classes', 'students', w), ' students. Advanced ',
    mk(el('b', '', String(r.advanced)), 'classes', 'advanced', w), ', Proficient ',
    mk(el('b', '', String(r.proficient)), 'classes', 'proficient', w), ', Developing ',
    mk(el('b', '', String(r.developing)), 'classes', 'developing', w), ', Emerging ',
    mk(el('b', '', String(r.emerging)), 'classes', 'emerging', w), '. ',
    mk(el('b', '', String(r.nothing)), 'classes', 'nothing', w), ' logged nothing. Trend: ',
    mk(el('b', '', String(r.rising)), 'classes', 'rising', w), ' rising, ',
    mk(el('b', '', String(r.flat)), 'classes', 'flat', w), ' flat, ',
    mk(el('b', '', String(r.stalled)), 'classes', 'stalled', w), ' stalled, ',
    mk(el('b', '', String(r.falling)), 'classes', 'falling', w), ' falling.'
  );
});

dash.draw('overview', (box) => {
  const c = rowsOf('classes');
  if (!c) { box.replaceChildren(el('p', 'gl-msg', failed('classes') ? 'The class summary could not load.' : '—')); return; }
  const order = ['All'].concat(HELM_CLS());
  const frag = document.createDocumentFragment();
  order.forEach((k) => {
    const r = c.find((x) => x.class === k);
    if (!r) return;
    const w = 'class=' + k;
    const row = el('div', 'gl-grid gl-ov gl-row');
    const name = el('div', 'gl-name');
    name.append(el('div', 'n', k === 'All' ? 'All classes' : 'Class ' + k));
    const f = el('div', 'f'); f.append(mk(el('span', '', String(r.students)), 'classes', 'students', w), ' students');
    name.append(f);
    const track = el('div', 'gl-track');
    const fill = el('div', 'gl-fill ' + (r.avg >= 90 ? 'b-adv' : r.avg >= 75 ? 'b-pro' : r.avg >= 60 ? 'b-dev' : 'b-eme'));
    fill.style.width = Math.max(0, Math.min(100, r.avg)) + '%';
    track.append(fill);
    const val = mk(el('div', 'gl-val', String(r.avg)), 'classes', 'avg', w);
    const seg = el('div', 'gl-seg');
    [['advanced', 'b-adv'], ['proficient', 'b-pro'], ['developing', 'b-dev'], ['emerging', 'b-eme']].forEach((pair) => {
      const n = r[pair[0]];
      if (!n) return;
      const s = mk(el('span', pair[1], String(n)), 'classes', pair[0], w);
      s.style.flex = String(n);
      seg.append(s);
    });
    const ses = el('div', 'gl-val');
    ses.append(mk(el('span', '', String(r.sessions)), 'classes', 'sessions', w), el('span', 'gl-muted', ' of ' + CPSESS()));
    const fl = el('div', 'gl-flags');
    fl.append(
      mk(el('b', '', String(r.rising)), 'classes', 'rising', w), ' rising, ',
      mk(el('b', '', String(r.flat)), 'classes', 'flat', w), ' flat, ',
      mk(el('b', '', String(r.stalled)), 'classes', 'stalled', w), ' stalled, ',
      mk(el('b', '', String(r.falling)), 'classes', 'falling', w), ' falling'
    );
    row.append(name, track, val, seg, ses, fl);
    frag.append(row);
  });
  box.replaceChildren(frag);
});

dash.draw('board', (box) => {
  const d = dash.data('marks');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'This class could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const list = d.data.filter((r) => r.class === box.dataset.class)
    .sort((a, b) => b.mark - a.mark || a.student.localeCompare(b.student));
  const frag = document.createDocumentFragment();
  list.forEach((r) => {
    const w = 'id=' + r.id;
    const row = el('div', 'gl-grid gl-row');
    const name = el('div', 'gl-name');
    const nb = el('button', 'gl-namebtn', r.student);
    nb.type = 'button';
    nb.onclick = () => { dash.setParams({ student: r.id }); openProfile(r['class'], r.student, ''); };
    const nd = el('div', 'n'); nd.append(nb);
    name.append(nd);
    const flags = el('div', 'f');
    if (r.sessions === 0) flags.append('Nothing logged');
    else {
      if (r.scored === 'no') flags.append('No development score, documentation only');
      if (r.repeats > 0) {
        if (flags.childNodes.length) flags.append('. ');
        flags.append('Repeated text in ', mk(el('span', '', String(r.repeats)), 'marks', 'repeats', w), r.repeats === 1 ? ' checkpoint' : ' checkpoints');
      }
    }
    if (r.concern !== 'None') {
      const cb = el('div', 'f ' + (r.concern === 'Alert' ? 't-bad' : 't-warn'));
      cb.append('\u25CF ', mk(el('b', '', r.concern), 'marks', 'concern', w));
      name.append(cb);
    }
    if (flags.childNodes.length) name.append(flags);
    const track = el('div', 'gl-track');
    track.dataset.tip = 'Documentation ' + r.docs + ' of 100. Development score ' + (r.scored === 'yes' ? r.dev : 'not entered') + '. ' + r.sessions + ' sessions, ' + r.words + ' words, ' + r.images + ' images.';
    const fill = el('div', 'gl-fill ' + BAND[r.band]);
    fill.style.width = Math.max(0, Math.min(100, r.mark)) + '%';
    track.append(fill);
    const val = mk(el('div', 'gl-val', String(r.mark)), 'marks', 'mark', w);
    if (r.curve_shift > 0) {
      const cv = el('span', 'gl-cv');
      cv.append('\u2192 ', mk(el('span', '', String(r.curved)), 'marks', 'curved', w));
      val.append(cv);
    }
    const band = mk(el('div', 'gl-band', r.band), 'marks', 'band', w);
    const cps = el('div', 'gl-cps');
    CPL().forEach((n) => {
      const cell = mk(el('span', 'gl-cp' + (r['cp' + n + '_dup'] ? ' dup' : '')), 'marks', 'cp' + n, w);
      cell.dataset.tip = 'CP' + n + ': ' + (r['cp' + n + '_dup'] ? 'same text as an earlier checkpoint, not counted' : r['cp' + n + '_s'] + ' of 3 sessions, ' + r['cp' + n + '_w'] + ' words, ' + r['cp' + n + '_i'] + ' images') + '. Progress ' + r['cp' + n] + ' of 100.';
      const bar = el('i'); bar.style.height = Math.max(0, Math.min(100, r['cp' + n])) + '%';
      cell.append(bar, el('span', 'gl-sr', String(r['cp' + n])));
      cps.append(cell);
    });
    const tr = el('div', 'gl-trend');
    const tg = TREND[r.trend] || TREND['Not started'];
    tr.dataset.tip = r.trend === 'Not started' ? 'Nothing logged on any checkpoint.' : 'Average of the latest three checkpoints compared with the first three. Change in points: ' + r.delta + '.';
    const l1 = el('div');
    l1.append(el('span', 'g ' + tg[1], tg[0]), mk(el('b', '', r.trend), 'marks', 'trend', w));
    tr.append(l1);
    if (r.trend !== 'Not started') {
      const l2 = el('div', 's');
      l2.append('Change ', r.delta > 0 ? '+' : '', mk(el('span', '', String(r.delta)), 'marks', 'delta', w));
      tr.append(l2);
    }
    if (Math.abs(r.swing) >= 50) {
      const l3 = el('div', 's');
      l3.append('Big swing ', r.swing > 0 ? '+' : '', mk(el('span', '', String(r.swing)), 'marks', 'swing', w), ' into CP', mk(el('span', '', String(r.swing_cp)), 'marks', 'swing_cp', w));
      tr.append(l3);
    }
    row.append(name, track, val, band, cps, tr);
    frag.append(row);
  });
  const tip = el('div', 'gl-tip'); tip.hidden = true;
  frag.append(tip);
  box.replaceChildren(frag);
  const show = (t) => {
    const e = t.closest ? t.closest('[data-tip]') : null;
    if (!e || !box.contains(e)) { tip.hidden = true; return; }
    tip.textContent = e.dataset.tip; tip.hidden = false;
    const b = box.getBoundingClientRect(), r = e.getBoundingClientRect();
    const left = Math.max(0, Math.min(r.left - b.left, b.width - tip.offsetWidth));
    tip.style.left = left + 'px';
    tip.style.top = (r.bottom - b.top + 4) + 'px';
  };
  box.onmouseover = (ev) => show(ev.target);
  box.onmouseleave = () => { tip.hidden = true; };
  box.onclick = (ev) => show(ev.target);
});

const ADVICE = {
  'Surging': 'Momentum is up. Keep the daily habit and ask for a harder next step.',
  'Climbing': 'Trending the right way. Name what changed and protect it.',
  'Steady': 'Consistent and high. Push depth: ask for the reasoning behind each build decision.',
  'Flat': 'Not moving. Set one small target for the next session, like one real image and one full sentence per box.',
  'Up and down': 'Output depends on the checkpoint. Look at what the strong ones had in common and repeat it.',
  'Slipping': 'Logging is easing off. Check in before it becomes a stall.',
  'Dropping': 'Logging fell sharply. Talk to this student about what got in the way.',
  'Stalled': 'Nothing logged for three checkpoints. This needs a conversation, not a reminder.',
  'Not started': 'No log on any checkpoint. Confirm the file is theirs and start with one session.'
};
const clamp = (v) => Math.max(0, Math.min(100, v));
const pickId = (m) => {
  const s = dash.params().student;
  if (s && m.some((r) => r.id === s)) return s;
  const k = m.find((r) => r.id === '61-06');
  return (k || m[0]).id;
};

dash.draw('studentpick', (box) => {
  const m = rowsOf('marks');
  const P = dash.params();
  if (!m || !m.length || P.studentView) { box.replaceChildren(); return; }
  const id = pickId(m);
  const had = box.contains(document.activeElement);
  const lab = el('label', 'gl-muted', 'Student');
  lab.htmlFor = 'gl-student';
  const sel = el('select', 'gl-select');
  sel.id = 'gl-student';
  Array.from(new Set(m.map((r) => r.class))).sort().forEach((c) => {
    const g = document.createElement('optgroup');
    g.label = 'Class ' + c;
    m.filter((r) => r.class === c).sort((a, b) => a.student.localeCompare(b.student)).forEach((r) => {
      const o = el('option', '', r.student);
      o.value = r.id;
      g.append(o);
    });
    sel.append(g);
  });
  sel.value = id;
  sel.onchange = () => dash.setParams({ student: sel.value });
  box.replaceChildren(lab, sel);
  if (had) sel.focus();
});

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs, style, text) => {
  const e = document.createElementNS(NS, tag);
  Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
  if (style) e.setAttribute('style', style);
  if (text !== undefined) e.textContent = text;
  return e;
};
const sgn = (v) => (v > 0 ? '+' : '');

function buildChart(view, rows, r, student) {
  const W = 600, H = 230, L = 34, R = 14, T = 22, B = 30;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'gl-svg', preserveAspectRatio: 'xMidYMid meet' });
  const NP = Math.max(1, rows.length - 1);
  const xs = (i) => L + i * (W - L - R) / NP;
  let lo = 0, hi = 100, ticks = [0, 50, 100], desc = '';
  if (view === 'rate') {
    const mx = Math.max(20, Math.ceil(Math.max.apply(null, rows.map((x) => Math.abs(x.step))) / 10) * 10);
    lo = -mx; hi = mx; ticks = [-mx, 0, mx];
  }
  const ys = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  const FG = 'var(--color-fg)', MU = 'var(--color-fg-muted)', GR = 'var(--cds-chart-grid,var(--color-border-line))';
  ticks.forEach((t) => {
    svg.append(sv('line', { x1: L, x2: W - R, y1: ys(t), y2: ys(t) }, 'stroke:' + (t === 0 && view === 'rate' ? FG : GR) + ';stroke-width:1'));
    svg.append(sv('text', { x: L - 6, y: ys(t) + 4, 'text-anchor': 'end', class: 'm' }, '', String(t)));
  });
  rows.forEach((x, i) => {
    svg.append(sv('text', { x: xs(i), y: H - 8, 'text-anchor': 'middle', class: '' }, '', 'CP' + x.cp));
  });
  const lab = (x, i, y, field, val, extra) => {
    const t = mk(sv('text', { x: xs(i), y: y, 'text-anchor': 'middle', class: '' }, '', val), 'cprows', field, 'key=' + x.key);
    return t;
  };
  const pts = (arr) => arr.map((v, i) => xs(i) + ',' + ys(v)).join(' ');
  if (view === 'line' || view === 'cum') {
    const vals = rows.map((x) => (view === 'cum' ? x.cum : x.progress));
    const field = view === 'cum' ? 'cum' : 'progress';
    if (view === 'cum') {
      svg.append(sv('polygon', { points: xs(0) + ',' + ys(0) + ' ' + pts(vals) + ' ' + xs(NP) + ',' + ys(0) }, 'fill:' + MU + ';opacity:.18'));
    }
    if (view === 'line') {
      if (!student) svg.append(sv('polyline', { points: pts(rows.map((x) => x.classavg)) }, 'fill:none;stroke:' + MU + ';stroke-width:1.5;stroke-dasharray:2 3'));
      const ym = vals.reduce((a, b) => a + b, 0) / vals.length, hc = NP / 2;
      const y0 = Math.max(0, Math.min(100, ym - hc * r.slope)), y4 = Math.max(0, Math.min(100, ym + hc * r.slope));
      svg.append(sv('line', { x1: xs(0), y1: ys(y0), x2: xs(NP), y2: ys(y4) }, 'stroke:' + FG + ';stroke-width:1.5;stroke-dasharray:6 4;opacity:.55'));
    }
    const upto = vals.length;
    svg.append(sv('polyline', { points: pts(vals.slice(0, upto)) }, 'fill:none;stroke:' + FG + ';stroke-width:2.5;stroke-linejoin:round'));
    rows.forEach((x, i) => {
      const open = false;
      svg.append(sv('circle', { cx: xs(i), cy: ys(vals[i]), r: 4 }, 'fill:' + (open ? 'var(--color-bg)' : FG) + ';stroke:' + FG + ';stroke-width:2'));
      svg.append(lab(x, i, ys(vals[i]) - 9, field, String(vals[i])));
    });
    desc = (view === 'cum' ? 'Running documentation total after each checkpoint: ' : 'Progress out of 100 by checkpoint: ') + rows.map((x, i) => 'CP' + x.cp + ' ' + vals[i]).join(', ');
  } else if (view === 'rate') {
    rows.forEach((x, i) => {
      if (i === 0) { svg.append(sv('text', { x: xs(0), y: ys(0) - 8, 'text-anchor': 'middle', class: 'm' }, '', 'start')); return; }
      const up = x.step >= 0;
      const y1 = ys(Math.max(0, x.step)), y2 = ys(Math.min(0, x.step));
      svg.append(sv('rect', { x: xs(i) - 18, y: y1, width: 36, height: Math.max(1, y2 - y1), rx: 2 },
        'fill:' + (up ? 'var(--color-ok)' : (student ? MU : 'var(--color-warn)')) + ''));
      svg.append(lab(x, i, up ? y1 - 6 : y2 + 14, 'step', sgn(x.step) + x.step));
    });
    desc = 'Change in progress from the checkpoint before: ' + rows.slice(1).map((x) => 'CP' + x.cp + ' ' + sgn(x.step) + x.step).join(', ');
  }
  svg.setAttribute('aria-label', desc);
  return svg;
}

dash.draw('report', (box) => {
  const md = dash.data('marks'), cd = dash.data('cprows');
  if (md.status === 'error' || cd.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The student report could not load.')); return; }
  if (md.status !== 'ok' || cd.status !== 'ok' || !md.data.length) { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const id = pickId(md.data);
  const r = md.data.find((x) => x.id === id);
  const rows = cd.data.filter((x) => x.id === id).sort((a, b) => a.cp - b.cp);
  const P = dash.params();
  const dw = P.docWeight === undefined || P.docWeight === null ? 50 : P.docWeight;
  const student = !!P.studentView;
  const view = ['bars', 'line', 'cum', 'rate'].indexOf(P.graphView) >= 0 ? P.graphView : 'bars';
  const w = 'id=' + r.id;
  const frag = document.createDocumentFragment();

  // header
  const head = el('div', 'gl-rhead');
  const hl = el('div');
  hl.append(mk(el('h3', '', r.student), 'marks', 'student', w));
  const sub = el('p', 'gl-muted');
  if (student) {
    sub.append('Your progress from CP' + CPFIRST() + ' to CP' + CPLAST());
  } else {
    sub.append('Class ', mk(el('span', '', r.class), 'marks', 'class', w), '. Rank ',
      mk(el('b', '', String(r.rank)), 'marks', 'rank', w), ' of ', mk(el('b', '', String(r.size)), 'marks', 'size', w), ' in the class. ');
    if (r.band === 'Advanced') sub.append('In the top band.');
    else sub.append(mk(el('b', '', String(r.to_next)), 'marks', 'to_next', w), ' points to ', mk(el('span', '', r.next_band), 'marks', 'next_band', w), '.');
  }
  hl.append(sub);
  head.append(hl);
  if (!student && r.concern !== 'None') {
    const cr = el('p', r.concern === 'Alert' ? 't-bad' : 't-warn');
    cr.append('\u25CF Student of concern: ', mk(el('b', '', r.concern), 'marks', 'concern', w), '. ', mk(el('span', '', r.concern_why), 'marks', 'concern_why', w), '. ');
    const pb = el('button', 'gl-chip', 'Prepare academic alert');
    pb.type = 'button';
    pb.onclick = () => {
      dash.setParams({ alertStudent: r.id });
      const t = document.getElementById('gl-alerts');
      if (t) jumpEl(t);
    };
    cr.append(pb);
    hl.append(cr);
  }
  if (!student) {
    const hr = el('div', 'gl-markbox');
    hr.append(mk(el('div', 'gl-big', String(r.mark)), 'marks', 'mark', w), el('div', 'gl-muted', 'Posted grade'));
    hr.append(mk(el('span', 'gl-pill ' + BAND[r.band], r.band), 'marks', 'band', w));
    { const sv = el('div', 'gl-muted'); sv.append('gradebook summative ', mk(el('b', '', String(r.summative)), 'marks', 'summative', w), ', CP' + CPLAST() + ' stage'); hr.append(sv); }
    if (r.curve_shift > 0) {
      const cl = el('div', 'gl-cv');
      cl.append('Curved ', mk(el('b', '', String(r.curved)), 'marks', 'curved', w), ' (+', mk(el('span', '', String(r.curve_shift)), 'marks', 'curve_shift', w), '), ', mk(el('span', '', r.curved_band), 'marks', 'curved_band', w));
      hr.append(cl);
    }
    head.append(hr);
  }
  frag.append(head);

  // tiles
  const tiles = el('div', 'gl-tiles');
  const growthTile = () => {
    const t = el('div', 'gl-tile');
    t.append(el('div', 'k', 'Growth rate'));
    const v = el('div', 'v');
    v.append(sgn(r.slope), mk(el('span', '', String(r.slope)), 'marks', 'slope', w));
    t.append(v, el('div', 'k', student ? 'points per checkpoint, CP' + CPFIRST() + ' to CP' + CPLAST() + ', on a scale where 100 is the most documented work seen.' : 'points per checkpoint, straight line through CP' + CPFIRST() + ' to CP' + CPLAST() + '.'));
    return t;
  };
  if (student) {
    [['Sessions logged', 'sessions', ' of ' + CPSESS()], ['Words written', 'words', ''], ['Images added', 'images', '']].forEach((q) => {
      const t = el('div', 'gl-tile');
      t.append(el('div', 'k', q[0]));
      const v = el('div', 'v'); v.append(mk(el('span', '', String(r[q[1]])), 'marks', q[1], w), q[2] ? el('span', 'k', q[2]) : '');
      t.append(v);
      tiles.append(t);
    });
    tiles.append(growthTile());
  } else {
    const t1 = el('div', 'gl-tile');
    t1.append(el('div', 'k', 'Documentation'), mk(el('div', 'v', String(r.docs)), 'marks', 'docs', w));
    const t1s = el('div', 'k');
    t1s.append(mk(el('span', '', String(r.sessions)), 'marks', 'sessions', w), ' of ' + CPSESS() + ' sessions. ',
      mk(el('span', '', String(r.words)), 'marks', 'words', w), ' words, bar ' + r.bench_w + '. ',
      mk(el('span', '', String(r.images)), 'marks', 'images', w), ' images, bar ' + r.bench_i + '.');
    t1.append(t1s);
    const t2 = el('div', 'gl-tile');
    t2.append(el('div', 'k', 'Development score'));
    if (r.scored === 'yes') t2.append(mk(el('div', 'v', String(r.dev)), 'marks', 'dev', w), el('div', 'k', 'Counts for ' + (100 - dw) + '% of the mark.'));
    else t2.append(el('div', 'v', 'Not entered'), el('div', 'k', 'The mark rests on documentation alone.'));
    const t3 = el('div', 'gl-tile');
    const tg = TREND[r.trend] || TREND['Not started'];
    t3.append(el('div', 'k', 'Trend'));
    const t3v = el('div', 'v');
    t3v.append(el('span', tg[1], tg[0] + ' '), mk(el('span', '', r.trend), 'marks', 'trend', w));
    t3.append(t3v);
    if (r.trend !== 'Not started') {
      const t3s = el('div', 'k');
      t3s.append('Change ', r.delta > 0 ? '+' : '', mk(el('span', '', String(r.delta)), 'marks', 'delta', w), ' points, the latest three checkpoints against the first three.');
      t3.append(t3s);
    }
    tiles.append(t1, t2, t3, growthTile());
  }
  frag.append(tiles);

  // graph
  const TITLES = {
    bars: student ? 'Your progress at each checkpoint' : 'Progress against the bar, with the class average',
    line: 'Growth line',
    cum: 'Running total of your documentation',
    rate: 'Growth rate: change from one checkpoint to the next'
  };
  frag.append(el('h3', 'gl-h3', TITLES[view]));
  if (view === 'bars') {
    const ch = el('div', 'gl-rchart');
    ch.setAttribute('role', 'img');
    ch.setAttribute('aria-label', r.student + ' progress out of 100 by checkpoint: ' + rows.map((x) => 'CP' + x.cp + ' ' + x.progress + (student ? '' : ', class average ' + x.classavg)).join('. '));
    rows.forEach((x) => {
      const col = el('div', 'gl-rcol');
      col.append(mk(el('div', '', String(x.progress)), 'cprows', 'progress', 'key=' + x.key));
      const plot = el('div', 'gl-rplot');
      const bar = el('i', x.status === 'Repeated text' && !student ? 'dup' : '');
      bar.style.height = clamp(x.progress) + '%';
      plot.append(bar);
      if (!student) { const tick = el('u'); tick.style.bottom = clamp(x.classavg) + '%'; plot.append(tick); }
      col.append(plot, el('div', 'gl-muted', 'CP' + x.cp));
      ch.append(col);
    });
    frag.append(ch);
    const key = el('div', 'gl-rkey');
    const k1 = el('span'); k1.append(el('i'), student ? 'You' : 'This student');
    key.append(k1);
    if (!student) { const k2 = el('span'); k2.append(el('u'), 'Class average'); key.append(k2); }
    
    frag.append(key);
  } else {
    frag.append(buildChart(view, rows, r, student));
    const cap = el('p', 'gl-muted');
    if (view === 'line') {
      cap.append('The dashed line is your overall direction from CP' + CPFIRST() + ' to CP' + CPLAST() + '. It moves ', sgn(r.slope), mk(el('b', '', String(r.slope)), 'marks', 'slope', w),
        ' points per checkpoint.', student ? '' : ' The dotted line is the class average.', '');
    } else if (view === 'cum') {
      cap.append('Each point is everything you have documented so far, as a share of the most documented work seen. It only goes up when more gets logged. It stands at ',
        mk(el('b', '', String(rows[rows.length - 1].cum)), 'cprows', 'cum', 'key=' + rows[rows.length - 1].key), ' after CP' + CPLAST() + ' so far.');
    } else {
      cap.append('Each bar is the change from the checkpoint before. Bars above zero are growth.');
    }
    frag.append(cap);
  }

  // table
  frag.append(el('h3', 'gl-h3', 'Checkpoint by checkpoint'));
  const wrap = el('div', 'gl-tbl-wrap');
  const tbl = el('div', 'gl-tbl' + (student ? ' s' : ''));
  (student ? ['Checkpoint', 'Sessions', 'Words', 'Images', 'Progress', 'Change'] : ['Checkpoint', 'Sessions', 'Words', 'Images', 'Progress', 'Class avg', 'Vs class', 'Status']).forEach((h) => tbl.append(el('div', 'h', h)));
  rows.forEach((x) => {
    const k = 'key=' + x.key;
    const c1 = el('div'); c1.append(el('b', '', 'CP' + x.cp));
    const c2 = el('div'); c2.append(mk(el('span', '', String(x.sessions)), 'cprows', 'sessions', k), ' of 3');
    tbl.append(c1, c2, mk(el('div', '', String(x.words)), 'cprows', 'words', k), mk(el('div', '', String(x.images)), 'cprows', 'images', k), mk(el('div', '', String(x.progress)), 'cprows', 'progress', k));
    if (student) {
      const c6 = el('div', x.step > 0 ? 't-good' : 't-mute');
      c6.append(x.cp === 5 ? 'start' : sgn(x.step), x.cp === 5 ? '' : mk(el('span', '', String(x.step)), 'cprows', 'step', k));
      tbl.append(c6);
    } else {
      const c7 = el('div', x.diff > 0 ? 't-good' : x.diff < 0 ? 't-warn' : 't-mute');
      c7.append(x.diff > 0 ? '+' : '', mk(el('span', '', String(x.diff)), 'cprows', 'diff', k));
      tbl.append(mk(el('div', '', String(x.classavg)), 'cprows', 'classavg', k), c7,
        mk(el('div', x.status === 'Logged' ? '' : x.status === 'Nothing logged' ? 't-bad' : x.status === 'Repeated text' ? 't-warn' : 't-mute', x.status), 'cprows', 'status', k));
    }
  });
  wrap.append(tbl);
  frag.append(wrap);

  // notes
  const notes = el('div', 'gl-rnotes');
  if (r.sessions === 0) {
    notes.append(el('p', '', student ? 'No sessions logged yet. One session is all it takes to start your line.' : 'Nothing logged on any checkpoint.'));
  } else {
    const s1 = el('p');
    s1.append(student ? 'Your strongest checkpoint was CP' : 'Strongest checkpoint was CP', mk(el('b', '', String(r.best_cp)), 'marks', 'best_cp', w), ' at ',
      mk(el('b', '', String(r.best)), 'marks', 'best', w), '.');
    if (!student) s1.append(' Weakest from CP' + CPFIRST() + ' to CP' + CPLAST() + ' was CP', mk(el('b', '', String(r.worst_cp)), 'marks', 'worst_cp', w), ' at ', mk(el('b', '', String(r.worst)), 'marks', 'worst', w), '.');
    notes.append(s1);
  }
  if (student) {
    const nx = el('p', 'gl-advice');
    nx.append(el('b', '', 'Your next step. '), r.sessions === 0 ? 'Log one session this week.' : 'Beat your best checkpoint. Add one more image and one more full sentence to each box.');
    notes.append(nx);
  } else {
    const fl = [];
    if (r.repeats > 0) fl.push('Repeated text on ' + r.repeats + (r.repeats === 1 ? ' checkpoint, which earned nothing.' : ' checkpoints, which earned nothing.'));
    if (r.scored === 'no') fl.push('No development score entered, so the mark uses documentation only.');
    if (Math.abs(r.swing) >= 50) fl.push('Big swing of ' + (r.swing > 0 ? '+' : '') + r.swing + ' points into CP' + r.swing_cp + '.');
    if (fl.length) notes.append(el('p', '', fl.join(' ')));
    const adv = el('p', 'gl-advice');
    adv.append(el('b', '', 'Suggested next step. '), ADVICE[r.trend] || '');
    notes.append(adv);
  }
  frag.append(notes);

  if (!student) {
    const back = el('button', 'gl-chip', 'Back to class ' + r.class);
    back.type = 'button';
    back.style.alignSelf = 'flex-start';
    back.onclick = () => {
      const t = document.getElementById('c' + r.class.replace('.', ''));
      if (t) jumpEl(t);
    };
    frag.append(back);
  }
  box.replaceChildren(frag);
});

dash.draw('cpchart', (box) => {
  const d = dash.data('cpclass');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The class chart could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const c = box.dataset.class;
  const rows = d.data.filter((x) => x.class === c).sort((a, b) => a.cp - b.cp);
  const frag = document.createDocumentFragment();
  frag.append(el('div', 'gl-ctitle', 'Class average progress by checkpoint'));
  const chart = el('div', 'gl-cchart');
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', 'Class ' + c + ' average progress out of 100: ' + rows.map((x) => 'CP' + x.cp + ' ' + x.avg + ', ' + x.active + ' of ' + x.students + ' students logged').join('. '));
  rows.forEach((x) => {
    const k = 'key=' + x.key;
    const col = el('div', 'gl-ccol');
    const bar = el('div', 'gl-cbar');
    const i = el('i'); i.style.height = clamp(x.avg) + '%';
    bar.append(i);
    const act = el('div', 'gl-cact');
    act.append(mk(el('span', '', String(x.active)), 'cpclass', 'active', k), ' of ' + x.students);
    col.append(mk(el('div', '', String(x.avg)), 'cpclass', 'avg', k), bar, el('div', 'gl-muted', 'CP' + x.cp), act);
    chart.append(col);
  });
  frag.append(chart, el('div', 'gl-muted', 'Under each bar: students who logged something.'));
  box.replaceChildren(frag);
});

dash.draw('notes', (box) => {
  const d = dash.data('classnotes');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The class notes could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const r = d.data.find((x) => x.class === box.dataset.class);
  if (!r) { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const w = 'class=' + r.class;
  const dl = el('dl', 'gl-notes');
  [['Leading', 'leaders'], ['Rising fastest', 'risers'], ['Stalled', 'stalled'], ['Nothing logged', 'quiet'], ['Big swings', 'swingers']].forEach((p) => {
    dl.append(el('dt', '', p[0]), mk(el('dd', '', r[p[1]]), 'classnotes', p[1], w));
  });
  box.replaceChildren(el('div', 'gl-ctitle', 'Who to look at'), dl);
});

dash.draw('classbar', (box) => {
  const d = dash.data('marks');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The bar could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const scope = dash.params().barScope === 'class' ? 'class' : 'school';
  const r = d.data.find((x) => x.class === box.dataset.class);
  if (!r) { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const w = 'id=' + r.id;
  const facts = el('div', 'gl-cfacts');
  [['bench_s', 'sessions of ' + CPSESS()], ['bench_w', 'words'], ['bench_i', 'images']].forEach((p) => {
    const f = el('div');
    f.append(mk(el('b', '', String(r[p[0]])), 'marks', p[0], w), el('div', 'gl-muted', p[1]));
    facts.append(f);
  });
  box.replaceChildren(
    el('div', 'gl-ctitle', scope === 'class' ? 'The bar for this class' : 'The bar, school wide'),
    facts,
    el('div', 'gl-muted', scope === 'class'
      ? 'The five most documented students in this class set 100.'
      : 'The five most documented students across all six classes set 100. Switch the bar above to measure this class against itself.')
  );
});

dash.draw('attention', (box) => {
  const c = rowsOf('classes');
  if (!c) { box.replaceChildren(el('p', 'gl-msg', failed('classes') ? 'The summary could not load.' : '—')); return; }
  const a = c.find((r) => r.class === 'All');
  const w = 'class=All';
  const items = [
    ['alert', 'Academic alert', { fConcern: 'alert' }],
    ['watch', 'On watch', { fConcern: 'watch' }],
    ['stalled', 'Stalled, needs a conversation', { fTrend: 'Stalled' }],
    ['nothing', 'Logged nothing', { fTrend: 'Not started' }],
    ['falling', 'Slipping or dropping', { fTrend: 'falling' }],
    ['rising', 'Surging or climbing', { fTrend: 'rising' }],
    ['upper', 'Proficient or Advanced', { fBand: 'upper' }]
  ];
  const frag = document.createDocumentFragment();
  items.forEach((it) => {
    const b = el('button', 'gl-atile');
    b.type = 'button';
    b.append(mk(el('b', '', String(a[it[0]])), 'classes', it[0], w), el('span', '', it[1]));
    b.onclick = () => {
      dash.setParams(Object.assign({ q: '', fBand: '', fTrend: '', fClass: '', fConcern: '' }, it[2]));
      const t = document.getElementById('gl-find');
      if (t) jumpEl(t);
    };
    frag.append(b);
  });
  box.replaceChildren(frag);
});

dash.draw('filters', (box) => {
  const P = dash.params();
  let u = box._ui;
  if (!u || !box.contains(u.q)) {
    const wrap = el('div', 'gl-fbar');
    const q = el('input', 'gl-search');
    q.type = 'search'; q.placeholder = 'Search by name'; q.setAttribute('aria-label', 'Search students by name');
    const mkSel = (label, opts, key) => {
      const sel = el('select', 'gl-select');
      sel.setAttribute('aria-label', label);
      opts.forEach((o) => { const op = el('option', '', o[1]); op.value = o[0]; sel.append(op); });
      sel.onchange = () => { const o = {}; o[key] = sel.value; dash.setParams(o); };
      return sel;
    };
    const cls = mkSel('Class', CLASS_OPTS, 'fClass');
    const band = mkSel('Band', BAND_OPTS, 'fBand');
    const trend = mkSel('Trend', TREND_OPTS, 'fTrend');
    const conc = mkSel('Concern', CONCERN_OPTS, 'fConcern');
    const clear = el('button', 'gl-chip', 'Clear');
    clear.type = 'button';
    clear.onclick = () => dash.setParams({ q: '', fBand: '', fTrend: '', fClass: '', fConcern: '' });
    let timer = null;
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => dash.setParams({ q: q.value }), 200); };
    const count = el('p', 'gl-muted');
    wrap.append(q, cls, band, trend, conc, clear);
    box.replaceChildren(wrap, count);
    u = box._ui = { q: q, cls: cls, band: band, trend: trend, conc: conc, clear: clear, count: count };
  }
  if (document.activeElement !== u.q) u.q.value = P.q || '';
  u.cls.value = P.fClass || '';
  u.band.value = P.fBand || '';
  u.trend.value = P.fTrend || '';
  u.conc.value = P.fConcern || '';
  u.clear.hidden = !filterOn(P);
  const d = dash.data('matches');
  if (d.status === 'ok' && d.data.length) {
    const m = d.data[0];
    if (filterOn(P)) {
      u.count.replaceChildren('Showing ', mk(el('b', '', String(m.count)), 'matches', 'count', 'id=all'), ' of ', mk(el('b', '', String(m.total)), 'matches', 'total', 'id=all'), ' students.');
    } else {
      u.count.replaceChildren(mk(el('b', '', String(m.total)), 'matches', 'total', 'id=all'), ' students. Search by name, or filter by class, band or trend.');
    }
  } else {
    u.count.textContent = d.status === 'error' ? 'The search could not load.' : '';
  }
});

dash.draw('results', (box) => {
  const P = dash.params();
  if (!filterOn(P)) { box.replaceChildren(); return; }
  const d = dash.data('marks');
  if (d.status !== 'ok') { box.replaceChildren(); return; }
  const list = d.data.filter((r) => matchRow(r, P)).sort((a, b) => a.class.localeCompare(b.class) || b.mark - a.mark);
  if (!list.length) { box.replaceChildren(el('p', 'gl-msg', 'No student matches. Try clearing a filter.')); return; }
  const tbl = el('div', 'gl-tbl r');
  ['Student', 'Class', 'Mark', 'Band', 'Trend', 'Concern'].forEach((h) => tbl.append(el('div', 'h', h)));
  list.forEach((r) => {
    const w = 'id=' + r.id;
    const nb = el('button', 'gl-namebtn', r.student);
    nb.type = 'button';
    nb.onclick = () => { dash.setParams({ student: r.id }); openProfile(r['class'], r.student, ''); };
    const c1 = el('div'); c1.append(nb);
    const tg = TREND[r.trend] || TREND['Not started'];
    const c5 = el('div');
    c5.append(el('span', tg[1], tg[0] + ' '), mk(el('span', '', r.trend), 'marks', 'trend', w));
    const c6 = el('div', r.concern === 'Alert' ? 't-bad' : r.concern === 'Watch' ? 't-warn' : 't-mute');
    c6.append(mk(el('span', '', r.concern), 'marks', 'concern', w));
    tbl.append(c1, mk(el('div', '', r.class), 'marks', 'class', w), mk(el('div', '', String(r.mark)), 'marks', 'mark', w), mk(el('div', '', r.band), 'marks', 'band', w), c5, c6);
  });
  box.replaceChildren(tbl);
});

const FORM_A = [[1, "Student's progress is falling below average."], [2, 'Student is failing the class at the present time and should consider tutoring after school.']];
const FORM_B = [[3, 'Study more effectively for tests and quizzes.'], [4, 'Participate more in class.'], [5, 'Pay more attention, focus more, and/or be on task.'], [6, 'Complete homework on time.'], [7, 'Improve the quality of work submitted.'], [8, 'Use time in class more effectively.'], [9, 'Come or be in class on time (absences are affecting grade).'], [10, 'Seek additional help from the teacher.'], [11, 'Apply more effort and energy to learn the subject material.']];
const FORM_ALL = FORM_A.concat(FORM_B);
const SUBJECT = 'CS & Robotics';

const alertText = (row, ticks, comments) => {
  const on = FORM_ALL.filter((it) => ticks[it[0]]);
  const out = [
    'Academic Progress Tracking Form',
    'Student: ' + row.student + ' (Class ' + row.class + ')',
    'Subject: ' + SUBJECT,
    '',
    'Tick in the form: ' + (on.length ? on.map((it) => it[0]).join(', ') : 'none')
  ];
  on.forEach((it) => out.push(it[0] + '. ' + it[1]));
  out.push('', 'Comments:', comments);
  return out.join('\n');
};

const copyOut = (text, note, fb) => {
  const fallback = () => {
    const ta = el('textarea', 'gl-ta');
    ta.readOnly = true; ta.value = text; ta.style.minHeight = '140px';
    fb.replaceChildren(ta);
    ta.focus(); ta.select();
    note.textContent = 'Copy is blocked here. The text is selected below. Press Ctrl+C or Cmd+C.';
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => { fb.replaceChildren(); note.textContent = 'Copied. Paste it into the form. Nothing was sent.'; }, fallback);
    } else fallback();
  } catch (e) { fallback(); }
};

dash.draw('alertbar', (box) => {
  const d = dash.data('classes');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The alert counts could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const a = d.data.find((r) => r.class === 'All');
  const P = dash.params();
  const both = P.alertLevel === 'both';
  const w = 'class=All';
  const line = el('p');
  line.append(mk(el('b', 't-bad', String(a.alert)), 'classes', 'alert', w), ' on alert, ', mk(el('b', 't-warn', String(a.watch)), 'classes', 'watch', w), ' on watch. ',
    'Alert means a posted grade below 65, which is a student with no complete log. Watch covers students whose rate is dropping after empty checkpoints, and students who are slipping.');
  const acts = el('div', 'gl-acts');
  const mkBtn = (label, on, fn) => { const b = el('button', 'gl-chip' + (on ? ' on' : ''), label); b.type = 'button'; b.onclick = fn; return b; };
  acts.append(
    mkBtn('Alert only', !both, () => dash.setParams({ alertLevel: 'alert' })),
    mkBtn('Alert and watch', both, () => dash.setParams({ alertLevel: 'both' }))
  );
  const note = el('span', 'gl-muted');
  const fb = el('div');
  const all = mkBtn('Copy all alerts in the list', false, () => {
    const dd = dash.data('alerts');
    if (dd.status !== 'ok') return;
    const rows = dd.data.filter((r) => both || r.concern === 'Alert');
    const txt = rows.map((r) => {
      const t = {}; FORM_ALL.forEach((it) => { t[it[0]] = r['c' + it[0]] === '✓'; });
      return alertText(r, t, r.comments);
    }).join('\n\n----------\n\n');
    copyOut(txt, note, fb);
  });
  all.classList.add('pri');
  acts.append(all, note);
  box.replaceChildren(line, acts, fb);
});

dash.draw('alertlist', (box) => {
  const d = dash.data('alerts');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The alert list could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const P = dash.params();
  const both = P.alertLevel === 'both';
  const rows = d.data.filter((r) => both || r.concern === 'Alert');
  if (!rows.length) { box.replaceChildren(el('p', 'gl-msg', 'No students on alert right now.')); return; }
  const cur = rows.some((r) => r.id === P.alertStudent) ? P.alertStudent : rows[0].id;
  const frag = document.createDocumentFragment();
  rows.forEach((r) => {
    const w = 'id=' + r.id;
    const b = el('button', 'gl-arow' + (r.id === cur ? ' on' : ''));
    b.type = 'button';
    const top = el('div');
    top.append(el('b', '', r.student), ' ', el('span', 'gl-muted', 'Class ' + r.class + '. '), el('span', r.concern === 'Alert' ? 't-bad' : 't-warn', '● '), mk(el('span', '', r.concern), 'alerts', 'concern', w));
    b.append(top, mk(el('div', 'w', r.why), 'alerts', 'why', w));
    b.onclick = () => dash.setParams({ alertStudent: r.id });
    frag.append(b);
  });
  box.replaceChildren(frag);
});

dash.draw('alertform', (box) => {
  const d = dash.data('alerts');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The alert form could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const P = dash.params();
  const both = P.alertLevel === 'both';
  const rows = d.data.filter((r) => both || r.concern === 'Alert');
  if (!rows.length) { box.replaceChildren(); return; }
  const r = rows.find((x) => x.id === P.alertStudent) || rows[0];
  const w = 'id=' + r.id;
  const wrap = el('div', 'gl-aform');

  const meta = el('dl', 'gl-fmeta');
  meta.append(el('dt', '', 'Student'), mk(el('dd', '', r.student), 'alerts', 'student', w),
    el('dt', '', 'Class'), mk(el('dd', '', r.class), 'alerts', 'class', w),
    el('dt', '', 'Subject'), el('dd', '', SUBJECT),
    el('dt', '', 'Concern'), mk(el('dd', r.concern === 'Alert' ? 't-bad' : 't-warn', r.concern), 'alerts', 'concern', w));
  wrap.append(meta);

  const ticks = {};
  const mkSet = (legend, items) => {
    const fs = el('fieldset');
    fs.append(el('legend', '', legend));
    items.forEach((it) => {
      const lab = el('label', 'ck');
      const cb = el('input'); cb.type = 'checkbox';
      cb.checked = r['c' + it[0]] === '✓';
      ticks[it[0]] = cb.checked;
      cb.onchange = () => { ticks[it[0]] = cb.checked; };
      const txt = el('span');
      txt.append(it[1]);
      if (cb.checked) txt.append(' ', el('span', 'sg', 'suggested from the data'));
      lab.append(cb, el('span', 'n', String(it[0])), txt);
      fs.append(lab);
    });
    return fs;
  };
  wrap.append(mkSet('Select ✓ for all that apply', FORM_A), mkSet('This student needs to', FORM_B));

  const cf = el('div');
  const cl = el('label', 'gl-muted', 'Comments. Max. 17 lines including blank lines. Anything past 17 will not appear on the report.');
  cl.htmlFor = 'gl-comments';
  const ta = el('textarea', 'gl-ta');
  ta.id = 'gl-comments';
  ta.value = r.comments;
  const cnt = el('div', 'gl-muted');
  const upd = () => {
    const n = ta.value.split('\n').length;
    cnt.textContent = n + ' of 17 lines' + (n > 17 ? '. Over the limit, trim it.' : '.');
    cnt.className = n > 17 ? 'gl-muted t-bad' : 'gl-muted';
  };
  ta.oninput = upd; upd();
  cf.append(cl, ta, cnt);
  wrap.append(cf);

  const acts = el('div', 'gl-acts');
  const note = el('span', 'gl-muted');
  const fb = el('div');
  const cp = el('button', 'gl-chip pri', 'Copy this alert for the form');
  cp.type = 'button';
  cp.onclick = () => copyOut(alertText(r, ticks, ta.value), note, fb);
  const idx = rows.indexOf(r);
  const nx = el('button', 'gl-chip', 'Next student');
  nx.type = 'button';
  nx.onclick = () => dash.setParams({ alertStudent: rows[(idx + 1) % rows.length].id });
  const rp = el('button', 'gl-chip', 'Open student report');
  rp.type = 'button';
  rp.onclick = () => {
    dash.setParams({ student: r.id });
    const t = document.getElementById('gl-report');
    if (t) jumpEl(t);
  };
  acts.append(cp, nx, rp, note);
  wrap.append(acts, fb, el('p', 'gl-muted', 'Ticks 3, 4, 5 and 9 are left for you. The Growth Log has no data on tests, class participation, focus or attendance. Nothing here is sent anywhere.'));
  box.replaceChildren(wrap);
});

dash.draw('curvebar', (box) => {
  const P = dash.params();
  const cm = 'off';
  if (cm === 'off') { box.replaceChildren(el('p', 'gl-muted', 'No curve. Marks shown are the posted grades.')); return; }
  const d = dash.data('curvesum');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The curve summary could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const rows = d.data;
  const all = rows.find((r) => r.class === 'All');
  const how = cm === 'flat' ? 'Everyone gets the same +7 points.' : cm === 'school' ? 'The top mark in the school is lifted to 100 and everyone moves up by the same amount.' : 'The top mark in each class is lifted to 100 and everyone in that class moves up by the same amount.';
  const line = el('p');
  line.append(how + ' Shift: ', mk(el('b', '', all.shift_txt), 'curvesum', 'shift_txt', 'class=All'), '. Average ', mk(el('b', '', String(all.avg_now)), 'curvesum', 'avg_now', 'class=All'), ' becomes ', mk(el('b', '', String(all.avg_curved)), 'curvesum', 'avg_curved', 'class=All'), '. Marks cap at 100. Bands, trends and alerts still use the original mark.');
  const wrap = el('div', 'gl-cwrap');
  const tbl = el('div', 'gl-ctbl');
  ['Class', 'Shift', 'Average', 'Bands now (A, P, D, E)', 'Bands curved (A, P, D, E)'].forEach((h) => tbl.append(el('div', 'h', h)));
  rows.forEach((r) => {
    const w = 'class=' + r.class;
    const bold = r.class === 'All';
    const c = (t) => (bold ? el('b', '', t) : el('span', '', t));
    tbl.append(
      c(r.class === 'All' ? 'All' : r.class),
      mk(c(r.shift_txt), 'curvesum', 'shift_txt', w),
      (() => { const x = c(''); x.append(mk(el('span', '', String(r.avg_now)), 'curvesum', 'avg_now', w), ' to ', mk(el('span', '', String(r.avg_curved)), 'curvesum', 'avg_curved', w)); return x; })(),
      (() => { const x = c(''); x.append(mk(el('span', '', String(r.adv_now)), 'curvesum', 'adv_now', w), ', ', mk(el('span', '', String(r.pro_now)), 'curvesum', 'pro_now', w), ', ', mk(el('span', '', String(r.dev_now)), 'curvesum', 'dev_now', w), ', ', mk(el('span', '', String(r.eme_now)), 'curvesum', 'eme_now', w)); return x; })(),
      (() => { const x = c(''); x.append(mk(el('span', '', String(r.adv_c)), 'curvesum', 'adv_c', w), ', ', mk(el('span', '', String(r.pro_c)), 'curvesum', 'pro_c', w), ', ', mk(el('span', '', String(r.dev_c)), 'curvesum', 'dev_c', w), ', ', mk(el('span', '', String(r.eme_c)), 'curvesum', 'eme_c', w)); return x; })()
    );
  });
  wrap.append(tbl);
  const acts = el('div', 'gl-acts');
  const note = el('span', 'gl-muted');
  const fb = el('div');
  const cp = el('button', 'gl-chip pri', 'Copy original and curved marks');
  cp.type = 'button';
  cp.onclick = () => {
    const m = rowsOf('marks');
    if (!m) return;
    const txt = ['Class\tStudent\tOriginal\tCurved'].concat(m.map((x) => x.class + '\t' + x.student + '\t' + x.mark + '\t' + x.curved)).join('\n');
    copyOut(txt, note, fb);
  };
  acts.append(cp, note);
  box.replaceChildren(line, wrap, acts, fb);
});

const setFold = (sec, on) => {
  const body = sec.querySelector('.gl-body');
  if (!body) return;
  body.hidden = on;
  sec.classList.toggle('gl-collapsed', on);
};
document.querySelectorAll('[data-fold]').forEach((b) => {
  b.addEventListener('click', () => {
    const sec = document.getElementById(b.dataset.fold);
    if (sec) setFold(sec, !sec.classList.contains('gl-collapsed'));
  });
});
document.querySelectorAll('[data-foldall]').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('section[id^="c"]').forEach((sec) => setFold(sec, b.dataset.foldall === '1'));
  });
});
document.querySelectorAll('input[name="gl-curve"]').forEach((r) => {
  const cur = dash.params().curve;
  r.checked = r.value === (['flat', 'school', 'class'].indexOf(cur) >= 0 ? cur : 'off');
  r.addEventListener('change', () => { if (r.checked) dash.setParams({ curve: r.value }); });
});
const c0 = document.getElementById('gl-c0');
if (c0) {
  c0.checked = !!dash.params().curveKeep0;
  c0.addEventListener('change', () => dash.setParams({ curveKeep0: c0.checked }));
}
document.querySelectorAll('input[name="gl-scope"]').forEach((r) => {
  const cur = dash.params().barScope === 'class' ? 'class' : 'school';
  r.checked = r.value === cur;
  r.addEventListener('change', () => { if (r.checked) dash.setParams({ barScope: r.value }); });
});
const SV_HIDE = '.gl-tabs,[data-draw="lead"],[data-draw="refreshbar"],#gl-find,#gl-spv';
const applySV = (on) => {
  svOn = on;
  document.querySelectorAll(SV_HIDE).forEach((e) => { e.hidden = on; });
  showPage(curPage, true);
  const root = document.querySelector('.gl');
  if (root) root.classList.toggle('sv', on);
  rmLayout();
};
document.querySelectorAll('input[name="gl-view"]').forEach((r) => {
  const cur = ['bars', 'line', 'cum', 'rate'].indexOf(dash.params().graphView) >= 0 ? dash.params().graphView : 'bars';
  r.checked = r.value === cur;
  r.addEventListener('change', () => { if (r.checked) dash.setParams({ graphView: r.value }); });
});
const svBox = document.getElementById('gl-sv');
if (svBox) {
  svBox.checked = !!dash.params().studentView;
  applySV(svBox.checked);
  svBox.addEventListener('change', () => {
    applySV(svBox.checked);
    dash.setParams({ studentView: svBox.checked });
    const t = document.getElementById('gl-report');
    if (t) jumpEl(t);
  });
}
const slider = document.getElementById('gl-w');
if (slider) {
  const p = dash.params().docWeight;
  if (p !== undefined && p !== null) slider.value = p;
  slider.addEventListener('input', () => dash.setParams({ docWeight: Number(slider.value) }));
}

dash.calc('postedsum', {
  title: 'Posted grades summary',
  description: 'How many students have no complete log, have a rate that is dropping, or are at 90 or above in the latest posted mark.',
  inputs: ['posted'],
  fn: (posted) => [{
    key: 'all',
    n: posted.length,
    zero: posted.filter((r) => r.sessions === 0).length,
    floor: posted.filter((r) => r.empty_run > 0 && r.logs59 > 0).length,
    top: posted.filter((r) => r['cp' + CPLAST()] >= 90).length
  }]
});

let postedSel = 'all';
dash.draw('postedbar', (box) => {
  const d = dash.data('postedsum');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The posted grade counts could not load.')); return; }
  if (d.status !== 'ok' || !d.data.length) { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const a = d.data[0], w = 'key=all';
  const fact = (v, f, label, cls) => { const x = el('div', 'gl-fact'); x.append(mk(el('b', cls || '', String(v)), 'postedsum', f, w), el('div', 'gl-muted', label)); return x; };
  box.replaceChildren(
    fact(a.n, 'n', 'students'),
    fact(a.top, 'top', 'posted at 90 or above'),
    fact(a.floor, 'floor', 'with a rate dropping after empty checkpoints', 't-warn'),
    fact(a.zero, 'zero', 'with no complete log', 't-bad')
  );
});

dash.draw('postedtable', (box) => {
  const d = dash.data('posted');
  if (d.status === 'error') { box.replaceChildren(el('p', 'gl-msg', 'The posted grades could not load.')); return; }
  if (d.status !== 'ok') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  let rows = d.data.slice();
  if (postedSel === 'watch') rows = rows.filter((r) => r.empty_run > 0 || r.sessions === 0).sort((a, b) => b.empty_run - a.empty_run || a.class.localeCompare(b.class) || a.student.localeCompare(b.student));
  else if (postedSel !== 'all') rows = rows.filter((r) => r.class === postedSel);
  const tbl = el('div', 'gl-gp');
  const PCP = CPL();
  tbl.style.minWidth = (420 + 52 * PCP.length) + 'px';
  tbl.style.gridTemplateColumns = 'minmax(90px,1.3fr) 44px repeat(' + PCP.length + ',minmax(40px,.6fr)) minmax(64px,.8fr) 44px minmax(90px,1.2fr)';
  ['Student', 'Class'].concat(PCP.map((n) => 'CP' + n), ['Summative', 'Logs', 'Log pattern']).forEach((h) => {
    tbl.append(el('div', 'h', h));
  });
  rows.forEach((r) => {
    const w = 'class=' + r.class + '&student=' + r.student;
    const cell = (f) => { const c = el('div', r[f] < 60 ? 'lo' : (r.at_floor ? 'fl' : '')); c.append(mk(el('span', '', String(r[f])), 'posted', f, w)); return c; };
    const nm = el('div'); nm.append(mk(el('span', '', r.student), 'posted', 'student', w));
    const cl = el('div'); cl.append(mk(el('span', '', r.class), 'posted', 'class', w));
    const sm = el('div', 'sm'); sm.append(mk(el('span', '', String(r.summative)), 'posted', 'summative', w));
    const lg = el('div'); lg.append(mk(el('span', '', String(r.sessions)), 'posted', 'sessions', w));
    const tr = el('div'); tr.append(mk(el('span', '', r.tier), 'posted', 'tier', w));
    tbl.append.apply(tbl, [nm, cl].concat(PCP.map((n) => cell('cp' + n)), [sm, lg, tr]));
  });
  if (!rows.length) { box.replaceChildren(el('p', 'gl-muted', 'No students match.')); return; }
  box.replaceChildren(tbl);
});

document.querySelectorAll('[data-pclass]').forEach((b) => {
  b.addEventListener('click', () => {
    postedSel = b.dataset.pclass;
    document.querySelectorAll('[data-pclass]').forEach((x) => x.classList.toggle('on', x === b));
    dash.draw('postedtable');
  });
});

// ===== Growth Log feed: entries, flags, preview, today, refresh (v15) =====
const REFRESH_TRIGGER = HELM_SET('growthLog.refreshTrigger');
const REFRESH_TEXT = 'Mode: refresh. Run the full refresh now (runbook steps 1 to 6), skip the Tuesday checkpoint draft step, and send a one line notification when done.';
const FLAG_NOTE = {
  repeat: 'The words are close to earlier writing in this deck or another checkpoint. Open the slides and ask what changed in the work.',
  copy: 'The words match another student. Check whether it is shared team content before anything else.',
  'field-dup': 'The same sentence sits in two boxes. Ask the student to say each box in their own words.',
  junk: 'This looks like filler or keyboard mash, not a description of work.',
  thin: 'A box has only a few words. Ask for the part, the test or the fix they worked on.',
  partial: 'Some text boxes are empty. Ask which ones were skipped and why.',
  noimg: 'No picture on this slide. Ask for a photo or screenshot of the model.'
};
const FLAG_LABEL = {repeat: 'Repeated text', copy: 'Matches another student', 'field-dup': 'Same text twice', junk: 'Filler text', thin: 'Thin', partial: 'Partly empty', noimg: 'No image'};
const SEV_RANK = {high: 3, med: 2, low: 1};
const SEV_WORD = {high: 'High', med: 'Medium', low: 'Low'};
const REASON_LABEL = {'repeat-high': 'Repeated text', filler: 'Filler text', 'deck-missing': 'Deck missing', 'no-session': 'No session yet', quiet: 'Quiet for 2 class days', thin: 'Thin entries', pace: 'Behind class pace'};
const ST_WORD = {TURNED_IN: 'Turned in', CREATED: 'Not turned in', RECLAIMED_BY_STUDENT: 'Taken back by student'};

dash.loader('entries', {
  description: 'Flattens the entries file into one row per student per checkpoint, one row per checkpoint for its title and due date, and one meta row.',
  fn: ({answer}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    const rows = [{kind: 'meta', class: '', cp: 0, student: '', title: '', state: '', due: '', link: '', st: '', late: false, grade: null, deck: '', miss: false, sl: '[]', generated: String(a.generated || '')}];
    Object.keys(a.classes || {}).forEach((cn) => {
      const c = a.classes[cn];
      Object.keys(c.cps || {}).forEach((k) => {
        const p = c.cps[k];
        rows.push({kind: 'cp', class: cn, cp: Number(k), student: '', title: p.title || '', state: p.state || '', due: p.due || '', link: p.link || '', st: '', late: false, grade: null, deck: '', miss: false, sl: '[]', generated: ''});
      });
      Object.keys(c.students || {}).forEach((nm) => {
        Object.keys(c.students[nm]).forEach((k) => {
          const x = c.students[nm][k];
          rows.push({kind: 'e', class: cn, cp: Number(k), student: nm, title: '', state: '', due: '', link: '', st: x.st || '', late: x.late === true, grade: (x.g === null || x.g === undefined) ? null : x.g, deck: x.deck || '', miss: !!x.miss, sl: JSON.stringify(x.sl || []), generated: ''});
        });
      });
    });
    return rows;
  }
});

// digest and Sheet link are read from the dashboard store, never written here
let DG = null, SHEET = null, DGSTATE = 'loading';
const RF = {state: 'idle', msg: '', baseline: ''};
const loadDigest = async () => {
  try {
    const db = await claude.use('db');
    if (!db) { DGSTATE = 'nodb'; }
    else {
      const [a, b] = await Promise.all([db.doc('digest/latest').get(), db.doc('ops/sheet').get()]);
      DG = a.exists ? a.data() : null;
      SHEET = b.exists ? b.data() : null;
      DGSTATE = 'ok';
    }
  } catch (e) { DGSTATE = 'err'; }
  ['refreshbar', 'today', 'indicators', 'preview', 'glreport', 'spview'].forEach((n) => dash.draw(n));
};
loadDigest();

const entRows = () => { const d = dash.data('entries'); return d.status === 'ok' ? d.data : null; };
const slOf = (r) => { if (!r._sl) { try { r._sl = JSON.parse(r.sl || '[]'); } catch (e) { r._sl = []; } } return r._sl; };
const openCpOf = (rows) => {
  if (DG && DG.openCp) return Number(DG.openCp);
  const cps = rows.filter((r) => r.kind === 'cp' && r.state === 'PUBLISHED').map((r) => r.cp);
  return cps.length ? Math.max.apply(null, cps) : 10;
};
const cpList = (rows) => Array.from(new Set(rows.filter((r) => r.kind === 'e').map((r) => r.cp))).sort((a, b) => b - a);
const fmtBkk = (iso) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', {timeZone: HELM_TZ(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false});
};
const copyText = async (t, btn) => {
  try { await navigator.clipboard.writeText(t); btn.textContent = 'Copied'; }
  catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      btn.textContent = 'Copied';
    } catch (e2) { btn.textContent = 'Copy failed'; }
  }
  setTimeout(() => { btn.textContent = btn.dataset.label || 'Copy'; }, 2000);
};
const xBtn = (label, cls, fn) => {
  const b = el('button', cls || 'gl-btn q', label); b.type = 'button'; b.dataset.label = label; b.addEventListener('click', fn); return b;
};
const openPreview = (cn, nm, cp) => {
  dash.setParams({pvClass: cn, pvStudent: nm, pvCp: cp, pvOpen: '1'});
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dash.params().pvOpen) dash.setParams({pvOpen: ''}); });
const sevChip = (sev) => el('span', 'gl-x-sev ' + sev, SEV_WORD[sev] || sev);

// ----- refresh: quick and full, with a live bar and a timer -----
// The run writes ops/progress as it goes. The page only listens, then draws the bar at the top.
const RFP = {state: 'idle', mode: '', pct: 0, stage: '', startedAt: 0, updatedAt: 0, finishedAt: 0, local: false, confirmFull: 0};
const rfMode = (m) => (m === 'full' ? 'Full refresh' : 'Quick refresh');
const rfFmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const rfTake = (d) => {
  if (!d || typeof d !== 'object') return;
  const up = Number(d.updatedAt) || 0;
  if (RFP.local && up < RFP.startedAt) return; // an older run's record, not the one just started
  RFP.local = false;
  RFP.state = ['running', 'done', 'failed'].indexOf(d.state) >= 0 ? d.state : 'idle';
  RFP.mode = d.mode === 'full' ? 'full' : 'quick';
  RFP.pct = Math.max(0, Math.min(100, Number(d.pct) || 0));
  RFP.stage = typeof d.stage === 'string' ? d.stage.slice(0, 120) : '';
  RFP.startedAt = Number(d.startedAt) || up; RFP.updatedAt = up; RFP.finishedAt = Number(d.finishedAt) || 0;
  if (RFP.state === 'done') { loadDigest(); }
  dash.draw('topbar'); dash.draw('refreshbar');
};
let rfHeard = false;
const rfListen = async () => {
  if (rfHeard) return; rfHeard = true;
  try {
    const db = await claude.use('db');
    if (db) db.doc('ops/progress').onSnapshot((snap) => { if (snap.exists) rfTake(snap.data()); }, () => {});
  } catch (e) { /* the bar simply stays hidden */ }
};
rfListen();
const rfStart = async (mode) => {
  const startedAt = Date.now();
  RFP.local = true; RFP.state = 'running'; RFP.mode = mode; RFP.pct = 2; RFP.stage = 'Starting the run'; RFP.startedAt = startedAt; RFP.updatedAt = startedAt; RFP.finishedAt = 0; RF.msg = '';
  dash.draw('topbar'); dash.draw('refreshbar');
  try {
    const mcp = await claude.use('mcp');
    if (!mcp) throw Object.assign(new Error('nomcp'), {code: 'nomcp'});
    let names = [];
    try { const lt = await mcp.listTools(); names = (lt.servers || []).map((s) => s.server); } catch (e2) { /* the list is only a hint */ }
    const hit = names.find((n) => /claude.?code.?remote/i.test(n));
    if (!hit) throw Object.assign(new Error('nosrv'), {code: 'server_not_connected', names});
    await mcp.callTool(hit, 'fire_trigger', {trigger_id: REFRESH_TRIGGER, text: 'Mode: refresh-' + mode + '. Follow the runbook for this mode, write ops/progress as it says, and send a one line notification when done.'});
  } catch (e) {
    const code = e && e.code;
    RFP.local = false; RFP.state = 'failed'; RFP.finishedAt = Date.now(); RFP.stage = 'The refresh did not start';
    RF.msg = code === 'approval_required' ? 'Allow the Claude Code Remote connector for this page, then try again.'
      : code === 'server_not_connected' ? 'No Claude Code Remote connector here. Connected: ' + ((e.names && e.names.length) ? e.names.join(', ') : 'none') + '. Ask Claude: refresh my Growth Log dashboard.'
      : code === 'blocked_by_policy' ? 'Your organization blocks this connector tool. Ask Claude: refresh my Growth Log dashboard.'
      : 'This view cannot start a refresh. Ask Claude: refresh my Growth Log dashboard.';
    dash.draw('topbar'); dash.draw('refreshbar');
  }
};
dash.draw('refreshbar', (box) => {
  const rows = entRows();
  const meta = rows ? rows.find((r) => r.kind === 'meta') : null;
  const gen = (DG && DG.generated) || (meta && meta.generated) || '';
  const running = RFP.state === 'running';
  const frag = document.createDocumentFragment();
  const q = el('button', 'gl-btn', running && RFP.mode === 'quick' ? 'Refreshing' : 'Quick refresh'); q.type = 'button'; q.disabled = running;
  q.title = 'Re-reads the open checkpoint and the one before it. Older checkpoints come from what was saved.';
  q.addEventListener('click', () => rfStart('quick'));
  const f = el('button', 'gl-btn q', running && RFP.mode === 'full' ? 'Refreshing' : (RFP.confirmFull > Date.now() ? 'Press again to confirm' : 'Full refresh')); f.type = 'button'; f.disabled = running;
  f.title = 'Re-reads every deck from CP5 on and rebuilds everything. Slower.';
  f.addEventListener('click', () => {
    if (RFP.confirmFull > Date.now()) { RFP.confirmFull = 0; rfStart('full'); return; }
    RFP.confirmFull = Date.now() + 5000; dash.draw('refreshbar');
    setTimeout(() => { if (RFP.confirmFull && RFP.confirmFull <= Date.now()) { RFP.confirmFull = 0; dash.draw('refreshbar'); } }, 5200);
  });
  frag.append(q, f);
  let t = RF.msg;
  if (!t) t = running ? rfMode(RFP.mode) + ' is running. Watch the bar at the top.' : (RFP.state === 'done' ? 'Refreshed. Reload the page to see the new entries.' : (gen ? 'Last refreshed ' + fmtBkk(gen) + '. Morning run 6:41, evening run 6:11 PM.' : 'No refresh recorded yet.'));
  const st = el('span', 'gl-muted', t); st.setAttribute('role', 'status');
  frag.append(st);
  box.replaceChildren(frag);
});

// the bar at the top of the page
dash.draw('topbar', {
  mount(box) {
    const track = el('div', 'gl-top-track'); const fill = el('div', 'gl-top-fill'); track.append(fill);
    const pill = el('div', 'gl-top-pill'); const dot = el('i', 'gl-top-dot'); const lab = el('span', 'gl-top-lab'); const tm = el('b', 'gl-top-time');
    pill.append(dot, lab, tm);
    box.replaceChildren(track, pill);
    const made = {fill, lab, tm, pill, shown: 0, tick: 0, closed: 0};
    made.render = () => {
      const now = Date.now();
      let state = RFP.state;
      const stale = state === 'running' && !RFP.local && now - RFP.updatedAt > 15 * 60000;
      if (stale) state = 'stale';
      const recentEnd = (state === 'done' || state === 'failed') && now - (RFP.finishedAt || RFP.updatedAt) < 14000;
      const show = state === 'running' || state === 'stale' || recentEnd;
      box.classList.toggle('on', show && made.closed !== RFP.startedAt);
      box.dataset.state = state;
      if (!show) return;
      const el0 = (state === 'running' || state === 'stale') ? now - RFP.startedAt : (RFP.finishedAt || RFP.updatedAt) - RFP.startedAt;
      // creep a little between the run's own updates so the bar never looks frozen, never past the next real step
      const target = state === 'done' ? 100 : Math.min(98, RFP.pct + (state === 'running' ? Math.min(6, (now - RFP.updatedAt) / 20000) : 0));
      made.shown += (target - made.shown) * 0.25;
      made.fill.style.width = (state === 'done' ? 100 : Math.max(2, made.shown)).toFixed(1) + '%';
      const nm = rfMode(RFP.mode);
      made.lab.textContent = state === 'done' ? nm + ' finished' : state === 'failed' ? nm + ' did not finish' : state === 'stale' ? nm + ': no update for ' + Math.round((now - RFP.updatedAt) / 60000) + ' min' : nm + (RFP.stage ? ': ' + RFP.stage : '') + ' · ' + Math.round(target) + '%';
      made.tm.textContent = rfFmt(el0);
    };
    made.tick = setInterval(made.render, 400);
    made.render();
    return made;
  },
  update(box, made) { if (made && made.render) made.render(); },
  unmount(box, made) { if (made && made.tick) clearInterval(made.tick); }
});

// ----- today -----
const reasonList = (reasons) => {
  const ul = el('ul', 'gl-x-why');
  (reasons || []).forEach((r) => { const li = el('li'); li.append(el('b', '', (REASON_LABEL[r.k] || r.k) + ': '), document.createTextNode(r.note || '')); ul.append(li); });
  return ul;
};
dash.draw('today', (box) => {
  if (DGSTATE === 'loading') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  if (!DG) { box.replaceChildren(el('p', 'gl-msg', DGSTATE === 'ok' ? 'No digest yet. The first morning run writes it.' : 'The digest could not load in this view.')); return; }
  const frag = document.createDocumentFragment();
  const s = DG.summary || {};
  const head = el('p', 'gl-lead');
  head.append('Checkpoint ', el('b', '', String(DG.openCp)), ' is open, due ', el('b', '', fmtBkk(DG.due)), '. ',
    el('b', '', String((DG.items || []).length)), ' students to look at, ', el('b', '', String(s.repeatHigh || 0)), ' with strongly repeated text. Updated ', fmtBkk(DG.generated), '.');
  frag.append(head);
  const list = el('div', 'gl-x-list');
  (DG.items || []).forEach((it) => {
    const card = el('div', 'gl-x-item');
    const top = el('div', 'gl-x-top');
    top.append(el('b', '', it.student), el('span', 'gl-muted', 'Class ' + it['class'] + ', CP' + it.cp + ', ' + it.sessions + ' session' + (it.sessions === 1 ? '' : 's')));
    card.append(top, reasonList(it.reasons));
    const acts = el('div', 'gl-x-acts');
    acts.append(xBtn('Preview entry', 'gl-btn q', () => openPreview(it['class'], it.student, it.cp)));
    if (it.ff) acts.append(xBtn('Copy FeedForward draft', 'gl-btn q', (ev) => copyText(it.ff, ev.currentTarget)));
    card.append(acts);
    if (it.ff) {
      const d = el('details', 'gl-x-det');
      d.append(el('summary', '', 'FeedForward draft (read it, change it, then send it yourself)'), el('div', 'gl-x-ff', it.ff));
      card.append(d);
    }
    list.append(card);
  });
  if (!(DG.items || []).length) list.append(el('p', 'gl-msg', 'Nobody is flagged right now.'));
  frag.append(list);
  box.replaceChildren(frag);
});

// ----- flag list -----
const flagRows = (rows, cp, cls, minSev) => {
  const out = [];
  rows.forEach((r) => {
    if (r.kind !== 'e' || r.cp !== cp) return;
    if (cls && r['class'] !== cls) return;
    const sl = slOf(r);
    let top = 0; const types = {}; let n = 0;
    sl.forEach((x) => (x.f || []).forEach((f) => { const k = SEV_RANK[f[1]] || 0; if (k > top) top = k; types[f[0]] = 1; n += 1; }));
    if (!top || top < minSev) return;
    out.push({r, top, types: Object.keys(types), n, sessions: sl.length});
  });
  out.sort((a, b) => b.top - a.top || b.n - a.n || a.r.student.localeCompare(b.r.student));
  return out;
};
dash.draw('flagfilters', (box) => {
  const rows = entRows();
  if (!rows) { box.replaceChildren(el('p', 'gl-msg', failed('entries') ? 'The entries could not load.' : '—')); return; }
  const P = dash.params();
  const cps = cpList(rows);
  const cp = P.flCp ? Number(P.flCp) : openCpOf(rows);
  const wrap = el('div', 'gl-x-sel');
  const sel = (label, val, opts, key) => {
    const l = el('label', 'gl-muted', label + ' ');
    const x = el('select', 'gl-select'); x.style.minWidth = '120px';
    opts.forEach((o) => { const op = el('option', '', o[1]); op.value = String(o[0]); if (String(o[0]) === String(val)) op.selected = true; x.append(op); });
    x.addEventListener('change', () => dash.setParams({[key]: x.value}));
    l.append(x); return l;
  };
  wrap.append(
    sel('Checkpoint', cp, cps.map((c) => [c, 'CP' + c]), 'flCp'),
    sel('Class', P.flClass || '', [['', 'All classes']].concat(HELM_CLS().map((c) => [c, c])), 'flClass'),
    sel('Show', P.flSev || '2', [['3', 'High only'], ['2', 'Medium and high'], ['1', 'All flags']], 'flSev')
  );
  box.replaceChildren(wrap);
});
dash.draw('flaglist', (box) => {
  const rows = entRows();
  if (!rows) { box.replaceChildren(); return; }
  const P = dash.params();
  const cp = P.flCp ? Number(P.flCp) : openCpOf(rows);
  const minSev = Number(P.flSev || 2);
  const list = flagRows(rows, cp, P.flClass || '', minSev);
  const frag = document.createDocumentFragment();
  frag.append(el('p', 'gl-muted', list.length + ' student' + (list.length === 1 ? '' : 's') + ' flagged in CP' + cp + (P.flClass ? ' in ' + P.flClass : '') + '.'));
  const grid = el('div', 'gl-x-row');
  ['Class', 'Student', 'Sessions', 'What was flagged', 'Level'].forEach((h) => grid.append(el('div', 'h', h)));
  const shown = list.slice(0, 80);
  shown.forEach((x) => {
    const c1 = el('div', '', x.r['class']);
    const c2 = el('div'); const b = el('button', 'gl-chip', x.r.student); b.type = 'button'; b.addEventListener('click', () => openPreview(x.r['class'], x.r.student, cp)); c2.append(b);
    const c3 = el('div', '', String(x.sessions));
    const c4 = el('div', '', x.types.map((t) => FLAG_LABEL[t] || t).join(', '));
    const c5 = el('div'); c5.append(sevChip(['', 'low', 'med', 'high'][x.top]));
    grid.append(c1, c2, c3, c4, c5);
  });
  frag.append(grid);
  if (list.length > shown.length) frag.append(el('p', 'gl-muted', 'Showing the first ' + shown.length + '. Narrow by class to see the rest.'));
  box.replaceChildren(frag);
});

// ----- preview -----
dash.draw('preview', (box) => {
  const rows = entRows();
  const P = dash.params();
  if (!rows) { box.replaceChildren(); return; }
  if (!P.pvStudent) { box.replaceChildren(el('p', 'gl-msg', 'Pick a student above, or press Preview entry under Today.')); return; }
  const cn = P.pvClass, nm = P.pvStudent, cp = Number(P.pvCp);
  const r = rows.find((x) => x.kind === 'e' && x['class'] === cn && x.student === nm && x.cp === cp);
  const meta = rows.find((x) => x.kind === 'cp' && x['class'] === cn && x.cp === cp);
  if (!r) { box.replaceChildren(el('p', 'gl-msg', 'No entry found for that student and checkpoint.')); return; }
  const sl = slOf(r);
  const frag = document.createDocumentFragment();
  const head = el('div', 'gl-x-top');
  head.append(el('h3', '', nm + ', Class ' + cn + ', CP' + cp));
  head.style.fontSize = 'var(--cds-font-size-heading)';
  frag.append(head);
  const imgs = sl.reduce((a, x) => a + (x.i || 0), 0), words = sl.reduce((a, x) => a + (x.w || 0), 0);
  const line = el('p', 'gl-muted', (ST_WORD[r.st] || r.st) + (r.late ? ', late' : '') + '. ' + sl.length + ' session slide' + (sl.length === 1 ? '' : 's') + ', ' + words + ' words, ' + imgs + ' image' + (imgs === 1 ? '' : 's') + '.');
  frag.append(line);
  const links = el('div', 'gl-x-acts');
  if (r.deck) { const a = el('a', 'gl-chip', 'Open the deck'); a.href = 'https://docs.google.com/presentation/d/' + encodeURIComponent(r.deck) + '/edit'; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
  if (meta && /^https:\/\//.test(meta.link || '')) { const a = el('a', 'gl-chip', 'Open in Classroom'); a.href = meta.link; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
  frag.append(links);
  const item = DG && (DG.items || []).find((i) => i['class'] === cn && i.student === nm && i.cp === cp);
  if (item && item.ff) {
    const d = el('div', 'gl-x-item');
    d.append(el('b', '', 'Draft FeedForward'), el('div', 'gl-x-ff', item.ff), xBtn('Copy draft', 'gl-btn q', (ev) => copyText(item.ff, ev.currentTarget)));
    frag.append(d);
  } else {
    frag.append(el('p', 'gl-muted', 'No FeedForward draft yet. The runs write drafts for the ten students to look at first.'));
  }
  const shs = SHEET && SHEET.connected && DG && DG.sheet && DG.sheet.sessions ? (DG.sheet.sessions[cn + '|' + nm] || []) : [];
  if (shs.length) {
    const h = el('h3', '', 'From the Sheet: start and end of each session'); h.style.fontSize = 'var(--cds-font-size-body)'; frag.append(h);
    shs.forEach((x) => {
      const c = el('div', 'gl-x-slide');
      c.append(el('b', '', 'Session ' + x.entryNo + (x.status ? ', ' + x.status : '')));
      const m = el('div', 'gl-x-media');
      [['Start', x.startMedia], ['End', x.endMedia]].forEach((p) => {
        (p[1] || []).forEach((id) => { const im = el('img'); im.alt = p[0] + ' photo, session ' + x.entryNo; im.loading = 'lazy'; im.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w480'; m.append(im); });
      });
      c.append(m);
      if (x.goalsToday) c.append(el('div', 'gl-x-box', 'Goal: ' + x.goalsToday));
      if (x.goalMet) c.append(el('div', 'gl-x-box', 'Goal check: ' + x.goalMet + (x.goalNote ? '. ' + x.goalNote : '')));
      frag.append(c);
    });
  } else {
    frag.append(el('p', 'gl-muted', 'Start and End photos and goal checks show here once the Growth Log Sheet is connected.'));
  }
  if (!sl.length) frag.append(el('p', 'gl-msg', 'No session slides in this deck yet.'));
  sl.forEach((x) => {
    const c = el('div', 'gl-x-slide');
    const t = el('div', 'gl-x-top');
    t.append(el('b', '', 'Session ' + (x.e || x.n) + ' (slide ' + x.n + ')'), el('span', 'gl-muted', (x.w || 0) + ' words, ' + (x.i || 0) + ' image' + (x.i === 1 ? '' : 's')));
    c.append(t);
    const boxes = el('div', 'gl-x-boxes');
    (x.t || []).forEach((tx, i) => {
      const b = el('div', 'gl-x-box' + (tx ? '' : ' empty'));
      b.append(el('i', '', 'Box ' + (i + 1)), document.createTextNode(tx || 'Empty'));
      boxes.append(b);
    });
    c.append(boxes);
    (x.f || []).forEach((f) => {
      const a = el('div', 'gl-x-ann ' + f[1]);
      a.append(sevChip(f[1]), document.createTextNode(' ' + (FLAG_LABEL[f[0]] || f[0]) + '. ' + (FLAG_NOTE[f[0]] || '') + ' '));
      const raw = el('span', 'gl-muted', f[2] || ''); a.append(raw);
      c.append(a);
    });
    frag.append(c);
  });
  box.replaceChildren(frag);
});

// ----- deck preview pop-out (slide layout from the entry text, with numbered notes) -----
const pvWords = (t) => (t || '').trim().split(/\s+/).filter(Boolean).length;
const pvGroups = (fs) => {
  const m = {};
  fs.forEach((f) => { (m[f[0]] = m[f[0]] || []).push(f); });
  return Object.keys(m).map((k) => {
    const a = m[k].slice().sort((x, y) => (SEV_RANK[y[1]] || 0) - (SEV_RANK[x[1]] || 0));
    return {type: k, sev: a[0][1], list: a};
  }).sort((a, b) => (SEV_RANK[b.sev] || 0) - (SEV_RANK[a.sev] || 0));
};
const pvTarget = (type, texts) => {
  const idx = []; let img = false;
  if (type === 'field-dup') texts.forEach((t, i) => { if ((t || '').trim() && texts.some((u, j) => j !== i && u === t)) idx.push(i); });
  else if (type === 'partial') texts.forEach((t, i) => { if (!(t || '').trim()) idx.push(i); });
  else if (type === 'thin') texts.forEach((t, i) => { const w = pvWords(t); if (w > 0 && w < 4) idx.push(i); });
  else if (type === 'noimg') img = true;
  return {idx, img};
};
const pvPin = (n, sev) => el('span', 'pv-pin ' + sev, String(n));
const pvPins = (arr) => { const w = el('div', 'pv-pins'); arr.forEach((p) => w.append(pvPin(p[0], p[1]))); return w; };

// where the four text boxes and two picture areas sit on the Daily Growth Log slide, as percent of the slide
const SHOT_BOX = [[3.1, 64.8, 46.4, 11.2], [52.8, 64.8, 43.7, 11.2], [3.1, 84.1, 46.4, 11.2], [52.4, 84.1, 44.4, 11.2]];
const SHOT_IMG = [[7.3, 17.3, 38, 40.6], [55.7, 17.4, 38, 40.6]];
// exact box and photo positions per deck slide, read from the Slides API by the Classroom + Drive run (data/geo.json); falls back to the fixed template spots
let SHOT_GEO = null;
fetch('data/geo.json', {cache: 'no-cache'}).then((r) => r.ok ? r.json() : null).then((j) => { SHOT_GEO = j && typeof j === 'object' ? j : null; }).catch(() => {});
const shotGeo = (deck, n) => { const g = SHOT_GEO && deck && SHOT_GEO[deck] && SHOT_GEO[deck][String(n)]; return g && Array.isArray(g.b) ? g : null; };
// tap a slide picture to see it large; tap again or press Escape to close
const shotZoom = (shot) => {
  // the deck popup is animated with a transform, so the large view lives in its own layer on the page body
  const ov = el('div', 'pv-zoom'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Slide picture, large');
  const big = shot.cloneNode(true); big.classList.add('pv-big'); big.removeAttribute('title');
  ov.append(big, el('div', 'pv-zoom-tip', 'Tap anywhere or press Escape to close'));
  const close = () => { ov.remove(); document.removeEventListener('keydown', esc, true); };
  const esc = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); close(); } };
  ov.addEventListener('click', close);
  document.addEventListener('keydown', esc, true);
  (document.querySelector('.gl') || document.body).append(ov);
};
const pvRegion = (r, sev, pins) => {
  const d = el('div', 'pv-rg ' + (sev === 3 ? 'high' : 'med'));
  d.style.left = r[0] + '%'; d.style.top = r[1] + '%'; d.style.width = r[2] + '%'; d.style.height = r[3] + '%';
  d.append(pvPins(pins));
  return d;
};
const pvSlide = (x, deck, who) => {
  const texts = x.t || [];
  const groups = pvGroups(x.f || []);
  const boxPins = {}, imgPins = [], slidePins = [];
  groups.forEach((g, gi) => {
    const n = gi + 1; const m = pvTarget(g.type, texts);
    if (m.idx.length || m.img) { m.idx.forEach((i) => { (boxPins[i] = boxPins[i] || []).push([n, g.sev]); }); if (m.img) imgPins.push([n, g.sev]); }
    else slidePins.push([n, g.sev]);
  });
  const wrap = el('div', 'pv-slide');
  let wrapNote = false;
  const noPic = () => el('p', 'gl-muted pv-note', 'The slide picture has not been captured yet, so this shows the text boxes as they sit in the deck.');
  const sh = el('div', 'pv-sh');
  sh.append(el('b', '', 'Session ' + (x.e || x.n)), el('span', 'gl-muted', 'slide ' + x.n + ', ' + (x.w || 0) + ' words, ' + (x.i || 0) + ' image' + (x.i === 1 ? '' : 's')));
  slidePins.forEach((p) => { const sp = pvPin(p[0], p[1]); sh.append(sp); });
  wrap.append(sh);

  const nImg = x.i ? Math.min(4, x.i) : 1;
  const n = texts.length + nImg;
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const cv = el('div', 'pv-cv');
  cv.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
  cv.style.setProperty('--lc', rows <= 1 ? 8 : rows === 2 ? 4 : 2);
  texts.forEach((tx, i) => {
    const worst = (boxPins[i] || []).reduce((a, p) => Math.max(a, SEV_RANK[p[1]] || 0), 0);
    const b = el('div', 'pv-bx' + ((tx || '').trim() ? '' : ' empty') + (worst === 3 ? ' flag-high' : worst === 2 ? ' flag-med' : ''));
    b.append(el('i', '', 'Box ' + (i + 1)), el('div', 'pv-tx', (tx || '').trim() ? tx : 'Empty'));
    if ((tx || '').length > 60) b.title = tx;
    if (boxPins[i]) b.append(pvPins(boxPins[i]));
    cv.append(b);
  });
  for (let k = 0; k < nImg; k++) {
    const im = el('div', 'pv-img' + (x.i ? '' : ' miss'), x.i ? (x.i > 4 && k === 3 ? '+' + (x.i - 3) + ' images' : 'Image') : 'No image');
    if (!x.i && imgPins.length) im.append(pvPins(imgPins));
    cv.append(im);
  }
  if (deck && texts.length === 4) {
    // the real slide picture, saved by the morning and evening runs, with the flags marked on it
    const shot = el('div', 'pv-shot');
    const pic = el('img'); pic.alt = 'Slide ' + x.n + ' of the deck, with flags marked'; pic.loading = 'lazy';
    pic.src = 'slides/' + deck + '_' + x.n + '.jpg';
    shot.append(pic);
    const geo = shotGeo(deck, x.n);
    if (geo) { shot.classList.add('pv-exact'); shot.title = 'Marks sit on the real boxes and photos. Tap to enlarge.'; } else shot.title = 'Tap to enlarge.';
    pic.addEventListener('click', () => shotZoom(shot));
    texts.forEach((tx, i) => {
      if (!boxPins[i]) return;
      const worst = boxPins[i].reduce((a, p) => Math.max(a, SEV_RANK[p[1]] || 0), 0);
      shot.append(pvRegion((geo && geo.b[i]) || SHOT_BOX[i], worst, boxPins[i]));
    });
    if (imgPins.length) ((geo && geo.m.length) ? geo.m.slice(0, 4) : SHOT_IMG).forEach((r) => shot.append(pvRegion(r, 2, imgPins)));
    pic.addEventListener('error', () => { shot.replaceWith(cv); an.prepend(noPic()); });
    wrap.append(shot);
  } else { wrap.append(cv); wrapNote = true; }

  const an = el('div', 'pv-an');
  if (wrapNote) an.append(noPic());
  if (!groups.length) an.append(el('div', 'pv-clean', 'No flags on this slide.'));
  groups.forEach((g, gi) => {
    const it = el('div', 'pv-ai');
    it.append(pvPin(gi + 1, g.sev));
    const body = el('div');
    const t = el('div'); t.append(el('b', '', FLAG_LABEL[g.type] || g.type), document.createTextNode(' '), sevChip(g.sev));
    body.append(t, el('div', 'gl-muted', FLAG_NOTE[g.type] || ''), el('div', '', g.list[0][2] || ''));
    it.append(body);
    if (g.list.length > 1) {
      const d = el('details'); d.append(el('summary', '', '+' + (g.list.length - 1) + ' more match' + (g.list.length === 2 ? '' : 'es')));
      const ul = el('ul'); g.list.slice(1).forEach((f) => ul.append(el('li', '', f[2] || ''))); d.append(ul); it.append(d);
    }
    an.append(it);
  });
  if (who) an.append(calBtns(() => calFromPv(who, x, deck)));
  wrap.append(an);
  return wrap;
};

dash.draw('pvpop', (box) => {
  const P = dash.params();
  const rows = entRows();
  if (!P.pvOpen || !rows || !P.pvStudent) { box.replaceChildren(); return; }
  const cn = P.pvClass, nm = P.pvStudent, cp = Number(P.pvCp);
  const r = rows.find((x) => x.kind === 'e' && x['class'] === cn && x.student === nm && x.cp === cp);
  const meta = rows.find((x) => x.kind === 'cp' && x['class'] === cn && x.cp === cp);
  const close = () => dash.setParams({pvOpen: ''});
  const ov = el('div', 'pv-ov');
  ov.addEventListener('click', (ev) => { if (ev.target === ov) close(); });
  const pn = el('div', 'pv-pn'); pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'true'); pn.setAttribute('aria-label', 'Deck preview for ' + nm);
  const hd = el('div', 'pv-hd');
  hd.append(el('h3', '', nm + ', Class ' + cn + ', CP' + cp));
  // step through the flagged students in the list above
  const list = flagRows(rows, P.flCp ? Number(P.flCp) : openCpOf(rows), P.flClass || '', Number(P.flSev || 2));
  const at = list.findIndex((x) => x.r['class'] === cn && x.r.student === nm);
  if (at >= 0 && list.length > 1) {
    const nav = el('div', 'pv-nav');
    const go = (k) => { const t = list[(at + k + list.length) % list.length].r; dash.setParams({pvClass: t['class'], pvStudent: t.student, pvCp: t.cp}); };
    const pb = el('button', 'gl-chip', 'Previous'); pb.type = 'button'; pb.addEventListener('click', () => go(-1));
    const nb = el('button', 'gl-chip', 'Next'); nb.type = 'button'; nb.addEventListener('click', () => go(1));
    nav.append(pb, el('span', '', (at + 1) + ' of ' + list.length + ' flagged'), nb);
    hd.append(nav);
  }
  const cb = el('button', 'gl-chip pv-x', 'Close'); cb.type = 'button'; cb.addEventListener('click', close);
  hd.append(cb);
  pn.append(hd);
  const bd = el('div', 'pv-bd');
  if (!r) { bd.append(el('p', 'gl-msg', 'No entry found for that student and checkpoint.')); }
  else {
    const sl = slOf(r);
    const words = sl.reduce((a, x) => a + (x.w || 0), 0), imgs = sl.reduce((a, x) => a + (x.i || 0), 0);
    const cnt = {high: 0, med: 0, low: 0};
    sl.forEach((x) => pvGroups(x.f || []).forEach((g) => { cnt[g.sev] = (cnt[g.sev] || 0) + 1; }));
    const sum = el('div', 'pv-sum');
    sum.append(document.createTextNode((ST_WORD[r.st] || r.st) + (r.late ? ', late' : '') + '. '), el('span', '', sl.length + ' session slide' + (sl.length === 1 ? '' : 's') + ', ' + words + ' words, ' + imgs + ' image' + (imgs === 1 ? '' : 's') + '.'));
    ['high', 'med', 'low'].forEach((k) => { if (cnt[k]) { const c = el('span'); c.append(sevChip(k), document.createTextNode(' x ' + cnt[k])); sum.append(c); } });
    if (r.deck) { const a = el('a', 'gl-chip', 'Open the deck'); a.href = 'https://docs.google.com/presentation/d/' + encodeURIComponent(r.deck) + '/edit'; a.target = '_blank'; a.rel = 'noopener'; sum.append(a); }
    if (meta && /^https:\/\//.test(meta.link || '')) { const a = el('a', 'gl-chip', 'Open in Classroom'); a.href = meta.link; a.target = '_blank'; a.rel = 'noopener'; sum.append(a); }
    bd.append(sum);
    bd.append(el('p', 'gl-muted', 'Each card lays out the text boxes of one session slide. Numbered dots match the notes beside it. Flags are a reason to look, never a grade.'));
    const item = DG && (DG.items || []).find((i) => i['class'] === cn && i.student === nm && i.cp === cp);
    if (item && item.ff) {
      const d = el('div', 'pv-an');
      d.append(el('b', '', 'Draft FeedForward'), el('div', 'pv-ff', item.ff), xBtn('Copy draft', 'gl-btn q', (ev) => copyText(item.ff, ev.currentTarget)));
      bd.append(d);
    }
    if (!sl.length) bd.append(el('p', 'gl-msg', 'No session slides in this deck yet.'));
    sl.forEach((x) => bd.append(pvSlide(x, r.deck, {cls: cn, student: nm, cp})));
  }
  pn.append(bd); ov.append(pn);
  box.replaceChildren(ov);
  setTimeout(() => { try { cb.focus(); } catch (e) {} }, 30);
});

// ----- Students page: the selected student's submission, slide by slide, with the flags marked -----
dash.draw('spview', (box) => {
  const P = dash.params();
  if (P.studentView) { box.replaceChildren(); return; }
  const m = rowsOf('marks'), rows = entRows();
  if (!m || !m.length) { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  if (!rows) { box.replaceChildren(el('p', 'gl-msg', 'Loading submissions.')); return; }
  const mk = m.find((r) => r.id === pickId(m));
  const cn = mk['class'], nm = mk.student;
  const es = rows.filter((x) => x.kind === 'e' && x['class'] === cn && x.student === nm).sort((a, b) => b.cp - a.cp);
  const frag = document.createDocumentFragment();
  if (!es.length) { frag.append(el('p', 'gl-msg', 'No Growth Log deck found for ' + nm + ' yet.')); box.replaceChildren(frag); return; }
  const want = Number(P.spCp);
  const cur = es.find((x) => x.cp === want) || es[0];
  const chips = el('div', 'gl-rm-row'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Checkpoint');
  chips.append(el('span', 'gl-rm-l', 'Checkpoint'));
  es.forEach((x) => {
    const nf = slOf(x).reduce((a, s) => a + (s.f || []).length, 0);
    const b = el('button', 'gl-chip' + (x === cur ? ' on' : ''), 'CP' + x.cp + (nf ? ' (' + nf + ')' : '')); b.type = 'button';
    b.setAttribute('aria-pressed', x === cur ? 'true' : 'false');
    b.title = nf ? nf + ' flag' + (nf === 1 ? '' : 's') : 'No flags';
    b.addEventListener('click', () => dash.setParams({spCp: x.cp}));
    chips.append(b);
  });
  frag.append(chips);
  const meta = rows.find((x) => x.kind === 'cp' && x['class'] === cn && x.cp === cur.cp);
  const sl = slOf(cur);
  const words = sl.reduce((a, x) => a + (x.w || 0), 0), imgs = sl.reduce((a, x) => a + (x.i || 0), 0);
  const cnt = {high: 0, med: 0, low: 0};
  sl.forEach((x) => pvGroups(x.f || []).forEach((g) => { cnt[g.sev] = (cnt[g.sev] || 0) + 1; }));
  const sum = el('div', 'pv-sum');
  sum.append(el('b', '', nm + ', Class ' + cn + ', CP' + cur.cp), document.createTextNode(' ' + (ST_WORD[cur.st] || cur.st) + (cur.late ? ', late' : '') + '. '), el('span', '', sl.length + ' session slide' + (sl.length === 1 ? '' : 's') + ', ' + words + ' words, ' + imgs + ' image' + (imgs === 1 ? '' : 's') + '.'));
  ['high', 'med', 'low'].forEach((k) => { if (cnt[k]) { const c = el('span'); c.append(sevChip(k), document.createTextNode(' x ' + cnt[k])); sum.append(c); } });
  if (cur.deck) { const a = el('a', 'gl-chip', 'Open the deck'); a.href = 'https://docs.google.com/presentation/d/' + encodeURIComponent(cur.deck) + '/edit'; a.target = '_blank'; a.rel = 'noopener'; sum.append(a); }
  if (meta && /^https:\/\//.test(meta.link || '')) { const a = el('a', 'gl-chip', 'Open in Classroom'); a.href = meta.link; a.target = '_blank'; a.rel = 'noopener'; sum.append(a); }
  frag.append(sum);
  const item = DG && (DG.items || []).find((i) => i['class'] === cn && i.student === nm && i.cp === cur.cp);
  if (item && item.ff) {
    const d = el('div', 'pv-an');
    d.append(el('b', '', 'Draft FeedForward'), el('div', 'pv-ff', item.ff), xBtn('Copy draft', 'gl-btn q', (ev) => copyText(item.ff, ev.currentTarget)));
    frag.append(d);
  }
  if (!sl.length) frag.append(el('p', 'gl-msg', 'No session slides in this deck yet.'));
  sl.forEach((x) => frag.append(pvSlide(x, cur.deck, {cls: cn, student: nm, cp: cur.cp})));
  box.replaceChildren(frag);
});

// ----- indicators -----
const SHEET_KEYS = [
  ['flagsUnchecked', 'Flags nobody has checked yet', 'Session flags with no checked time'],
  ['goalMiss', 'Goal not met, 2 or more in a row', 'Goal check says no or partly'],
  ['paused', 'Paused or suspended over a day', 'Or an End State still pending'],
  ['pace', 'Behind pace for the Launch', 'Sessions against sessions required and due date'],
  ['noSession', 'No new session in 2 class days', 'From session start times'],
  ['lowChange', 'Low-change entries', 'Start and End look the same'],
  ['noGlowGrow', 'Glow and Grow still at 0 midweek', 'No peer feedback given yet']
];
dash.draw('indicators', (box) => {
  if (DGSTATE === 'loading') { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const frag = document.createDocumentFragment();
  const tiles = el('div', 'gl-x-tiles');
  const names = (arr) => (arr || []).slice(0, 8).map((i) => i.student + ' (' + i['class'] + ')').join(', ') + ((arr || []).length > 8 ? ' and ' + ((arr || []).length - 8) + ' more' : '');
  const items = (DG && DG.items) || [];
  const byReason = (k) => items.filter((i) => (i.reasons || []).some((r) => r.k === k));
  const deck = [
    ['Repeated text', byReason('repeat-high'), 'From the decks'],
    ['Filler or same text twice', byReason('filler'), 'From the decks'],
    ['Behind class pace', byReason('pace'), 'From the decks, rough until the Sheet connects'],
    ['No session yet or quiet 2 class days', items.filter((i) => (i.reasons || []).some((r) => r.k === 'no-session' || r.k === 'quiet')), 'From the decks'],
    ['Thin entries', byReason('thin'), 'From the decks']
  ];
  const tile = (label, arr, src, off) => {
    const t = el('div', 'gl-x-tile' + (off ? ' off' : ''));
    t.append(el('b', 'n', off ? '–' : String(arr.length)), el('b', '', label), el('span', 'gl-x-src', src));
    if (!off && arr.length) t.append(el('span', 'gl-x-names', names(arr)));
    return t;
  };
  deck.forEach((d) => tiles.append(tile(d[0], d[1], d[2], false)));
  const sh = DG && DG.sheet && DG.sheet.indicators ? DG.sheet.indicators : null;
  SHEET_KEYS.forEach((k) => tiles.append(tile(k[1], sh ? (sh[k[0]] || []) : [], sh ? 'From the Sheet. ' + k[2] : 'Needs the Sheet. ' + k[2], !sh)));
  frag.append(tiles);
  frag.append(el('p', 'gl-muted', sh ? 'Sheet connected. Read only, nothing is written to it.' : 'The Sheet link is not saved yet. Paste it to Claude and these seven switch on.'));
  box.replaceChildren(frag);
});

// ----- class report for the chosen checkpoint -----
const REPORT_DOC = 'https://claude.ai/artifact/3df7frtCzHD7zVawYHQZSV';
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
dash.draw('glreport', (box) => {
  const rows = entRows();
  const pd = dash.data('posted');
  if (!rows) { box.replaceChildren(el('p', 'gl-msg', failed('entries') ? 'The entries could not load.' : '—')); return; }
  const post = pd.status === 'ok' ? pd.data : [];
  const P = dash.params();
  const cp = P.flCp ? Number(P.flCp) : openCpOf(rows);
  const frag = document.createDocumentFragment();
  frag.append(el('p', 'gl-muted', 'Checkpoint ' + cp + ' for the log columns. Change it in the Flags and preview filter. Summative is the gradebook Growth Log Summative.'));
  const grid = el('div', 'gl-tbl'); grid.style.gridTemplateColumns = '52px repeat(9,minmax(60px,1fr))'; grid.style.minWidth = '760px';
  ['Class', 'Students', 'Summative avg', 'Turned in', 'Any session', 'Avg sessions', 'Avg words', 'Avg images', 'High flags', 'Medium flags'].forEach((h) => grid.append(el('div', 'h', h)));
  const tot = {n: 0, ti: 0, any: 0, sess: [], words: [], imgs: [], h: 0, m: 0, sum: []};
  HELM_CLS().forEach((cn) => {
    const rs = rows.filter((r) => r.kind === 'e' && r['class'] === cn && r.cp === cp);
    const sums = post.filter((x) => x['class'] === cn).map((x) => Number(x.summative)).filter((v) => !isNaN(v));
    let any = 0, ti = 0, h = 0, m = 0; const sess = [], words = [], imgs = [];
    rs.forEach((r) => {
      const sl = slOf(r); sess.push(sl.length); words.push(sl.reduce((a, x) => a + (x.w || 0), 0)); imgs.push(sl.reduce((a, x) => a + (x.i || 0), 0));
      if (sl.length) any += 1; if (r.st === 'TURNED_IN') ti += 1;
      const mx = {}; sl.forEach((x) => (x.f || []).forEach((f) => { mx[f[1]] = 1; }));
      if (mx.high) h += 1; else if (mx.med) m += 1;
    });
    tot.n += rs.length; tot.ti += ti; tot.any += any; tot.h += h; tot.m += m;
    tot.sess = tot.sess.concat(sess); tot.words = tot.words.concat(words); tot.imgs = tot.imgs.concat(imgs); tot.sum = tot.sum.concat(sums);
    [cn, rs.length, sums.length ? avg(sums).toFixed(1) : '–', ti + ' of ' + rs.length, any, avg(sess).toFixed(1), Math.round(avg(words)), avg(imgs).toFixed(1), h, m].forEach((v) => grid.append(el('div', '', String(v))));
  });
  ['All', tot.n, tot.sum.length ? avg(tot.sum).toFixed(1) : '–', tot.ti + ' of ' + tot.n, tot.any, avg(tot.sess).toFixed(1), Math.round(avg(tot.words)), avg(tot.imgs).toFixed(1), tot.h, tot.m].forEach((v) => { const d = el('div', '', String(v)); d.style.fontWeight = 'var(--cds-font-weight-medium)'; grid.append(d); });
  const wrap = el('div', 'gl-tbl-wrap'); wrap.append(grid);
  frag.append(wrap);
  frag.append(el('p', 'gl-muted', 'High and Medium count students by their worst flag, once each. In the open checkpoint, early days read low because the week has just started.'));

  // highlights
  if (post.length) {
    const hh = el('h3', '', 'Highlights'); hh.style.fontSize = 'var(--cds-font-size-body)'; frag.append(hh);
    const list = el('ul', 'gl-x-why');
    const by = (arr, f) => arr.slice().sort(f);
    const nm = (x) => x.student + ' (' + x['class'] + ')';
    const top100 = post.filter((x) => Number(x.summative) >= 100).length;
    const top90 = post.filter((x) => Number(x.summative) >= 90).length;
    const li = (t) => { const e = el('li', '', t); e.style.margin = '4px 0'; list.append(e); };
    li(top100 + ' students are at 100 and ' + top90 + ' are at 90 or above.');
    const cls = HELM_CLS().map((cn) => ({cn, a: avg(post.filter((x) => x['class'] === cn).map((x) => Number(x.summative))), b: avg(post.filter((x) => x['class'] === cn).map((x) => Number(x['cp' + CPPREV()])))}));
    const best = by(cls, (x, y) => y.a - x.a)[0], gain = by(cls, (x, y) => (y.a - y.b) - (x.a - x.b))[0], slip = by(cls, (x, y) => (x.a - x.b) - (y.a - y.b))[0];
    li('Highest class average: ' + best.cn + ' at ' + best.a.toFixed(1) + '. Biggest class gain since CP' + CPPREV() + ': ' + gain.cn + ' (' + (gain.a - gain.b >= 0 ? '+' : '') + (gain.a - gain.b).toFixed(1) + '). Biggest slip: ' + slip.cn + ' (' + (slip.a - slip.b).toFixed(1) + ').');
    li('Most sessions logged: ' + by(post, (x, y) => y.sessions - x.sessions).slice(0, 6).map((x) => nm(x) + ' ' + x.sessions).join(', ') + '.');
    const PV = 'cp' + CPPREV(), LS = 'cp' + CPLAST();
    li('Biggest climbs since CP' + CPPREV() + ': ' + by(post, (x, y) => (y[LS] - y[PV]) - (x[LS] - x[PV])).slice(0, 6).map((x) => nm(x) + ' ' + Math.round(x[PV]) + ' to ' + Math.round(x[LS])).join(', ') + '.');
    li('Biggest drops since CP' + CPPREV() + ', worth a check in: ' + by(post, (x, y) => (x[LS] - x[PV]) - (y[LS] - y[PV])).slice(0, 6).map((x) => nm(x) + ' ' + Math.round(x[PV]) + ' to ' + Math.round(x[LS])).join(', ') + '.');
    frag.append(list);
  }
  const a = el('a', 'gl-chip', 'Open the full analysis Doc'); a.href = REPORT_DOC; a.target = '_blank'; a.rel = 'noopener';
  frag.append(a);
  box.replaceChildren(frag);
});

// ----- class leaderboard: the six sections ranked on a blend of marks and logging. Class totals only, never names. -----
// Marks: each section's average posted summative. Logging: for each student, the better of the last closed checkpoint
// and the open one so far (3 sessions is full credit). The open checkpoint can lift a section but never lower it,
// the same rule the grades follow. When the open checkpoint closes, the next one takes its place on its own.
const LB_W = {mark: 60, log: 40}, LB_GOAL = 3;
const lbCompute = () => {
  const pd = dash.data('posted');
  if (pd.status !== 'ok') return {state: pd.status === 'error' ? 'error' : 'loading', rows: []};
  const post = pd.data, rows = entRows();
  let open = 0, prev = 0, gen = '', due = '';
  const per = {};
  if (rows) {
    // always the newest published checkpoint, so the board moves on by itself when the next one goes out
    open = Math.max(rows.filter((r) => r.kind === 'cp' && r.state === 'PUBLISHED').reduce((m, r) => Math.max(m, r.cp), 0), Number(DG && DG.openCp) || 0) || openCpOf(rows);
    const have = cpList(rows).filter((c) => c < open);
    prev = have.length ? have[0] : 0;
    const meta = rows.find((r) => r.kind === 'meta'); gen = meta ? meta.generated : '';
    const cm = rows.find((r) => r.kind === 'cp' && r.cp === open); due = cm ? cm.due : '';
    rows.forEach((r) => {
      if (r.kind !== 'e' || (r.cp !== open && r.cp !== prev)) return;
      const k = r['class'] + '|' + r.student, o = per[k] || (per[k] = {open: 0, prev: 0});
      o[r.cp === open ? 'open' : 'prev'] = slOf(r).length;
    });
  } else {
    // entries not loaded: the last two digits of each student's session string are the open and the last closed checkpoint
    post.forEach((x) => { const q = String(x.seq || ''); per[x['class'] + '|' + x.student] = {open: Number(q.charAt(q.length - 1)) || 0, prev: Number(q.charAt(q.length - 2)) || 0}; });
    open = CPLAST();
  }
  const out = PJ_CLASSES.map((cn) => {
    const rs = post.filter((x) => x['class'] === cn), N = rs.length;
    if (!N) return null;
    const mark = avg(rs.map((x) => Number(x.summative) || 0));
    let credit = 0, started = 0;
    rs.forEach((x) => {
      const o = per[cn + '|' + x.student] || {open: 0, prev: 0};
      credit += Math.max(Math.min(LB_GOAL, o.open), Math.min(LB_GOAL, o.prev));
      if (o.open > 0) started++;
    });
    const log = 100 * credit / (LB_GOAL * N);
    return {cn, N, mark, log, started, score: (LB_W.mark * mark + LB_W.log * log) / 100};
  }).filter(Boolean).sort((a, b) => (Math.round(b.score * 10) - Math.round(a.score * 10)) || (b.mark - a.mark) || a.cn.localeCompare(b.cn));
  out.forEach((r, i) => { r.rank = i > 0 && Math.round(r.score * 10) === Math.round(out[i - 1].score * 10) ? out[i - 1].rank : i + 1; });
  return {state: 'ok', rows: out, per, open, prev, gen, due, live: !!rows, over: !!due && new Date(due).getTime() < Date.now()};
};
const lbBar = (cls, label, pct) => {
  const b = el('div', 'gl-lb-bar ' + cls); b.append(el('span', 'k', label));
  const t = el('span', 't'); t.setAttribute('aria-hidden', 'true');
  const i = el('i'); i.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%'; t.append(i); b.append(t); return b;
};
const lbList = (L, pj) => {
  const ol = el('ol', 'gl-lb' + (pj ? ' gl-lb-pj' : ''));
  L.rows.forEach((r) => {
    const li = el('li', 'gl-lb-row' + (r.rank === 1 ? ' r1' : ''));
    li.append(el('span', 'gl-lb-rank', String(r.rank)));
    const m = el('div', 'gl-lb-main'), top = el('div', 'gl-lb-top');
    top.append(el('b', 'gl-lb-name', 'Class ' + r.cn), el('span', 'gl-lb-score', r.score.toFixed(1)));
    const bars = el('div', 'gl-lb-bars');
    bars.append(lbBar('mk', 'Marks ' + r.mark.toFixed(1), r.mark), lbBar('lg', 'Logging ' + Math.round(r.log) + '%', r.log));
    m.append(top, bars);
    if (!pj) m.append(el('span', 'gl-lb-meta', r.started + ' of ' + r.N + ' students have started Checkpoint ' + L.open + '.'));
    li.append(m); ol.append(li);
  });
  return ol;
};
dash.draw('lbpage', (box) => {
  const L = lbCompute();
  if (L.state !== 'ok') { box.replaceChildren(el('p', 'gl-msg', L.state === 'error' ? 'The grades could not load.' : '—')); return; }
  const frag = document.createDocumentFragment();
  frag.append(el('p', 'gl-muted', 'Checkpoint ' + L.open + (L.due ? (L.over ? ', closed ' : ', due ') + fmtBkk(L.due) : '') + '.' + (L.gen ? ' Latest submissions read ' + fmtBkk(L.gen) + '.' : '') + (L.live ? '' : ' Logging is from the grades file while the entries load.')));
  frag.append(lbList(L, false));
  const d = el('details', 'gl-lb-how'); d.append(el('summary', '', 'How the score works'));
  const q = (t) => d.append(el('p', 'gl-muted', t));
  q('Score = ' + LB_W.mark + ' percent marks and ' + LB_W.log + ' percent logging.');
  q('Marks: the average posted grade in the section, the same number as the grades page.');
  q('Logging: for each student, the better of Checkpoint ' + (L.prev || '—') + ' and Checkpoint ' + L.open + ' so far, where ' + LB_GOAL + ' sessions is full credit. Checkpoint ' + L.open + ' can lift a section but never lower it until it closes, the same rule the grades follow. Then the next checkpoint takes over.');
  q('Only class totals are used. No student is named, ranked or flagged here.');
  frag.append(d);
  box.replaceChildren(frag);
});
// keeps an open leaderboard current: re-reads the data files every ten minutes while it is on screen, and re-draws each minute
setInterval(() => {
  if (document.hidden) return;
  const on = curPage === 'leader' || PJ_SHOWN === 'board';
  if (!on) return;
  if (Date.now() - LB_LAST >= 600000) { LB_LAST = Date.now(); dash.refresh('posted'); dash.refresh('entries'); }
  else { dash.draw('lbpage'); if (PJ_SHOWN === 'board') dash.draw('projection'); }
}, 60000);
let LB_LAST = Date.now();
const pjBoard = (w, E) => {
  if (E && E.x && E.x.lb && E.x.lb.v !== 'class' && window.__rxBoard) { window.__rxBoard(w, E); return; }
  const L = lbCompute();
  const hl = el('div', 'gl-lb-pjh');
  const crest = document.querySelector('.gl-crest');
  if (crest) { const ci = el('img', 'gl-pj-crest'); ci.src = crest.src; ci.alt = ''; ci.setAttribute('aria-hidden', 'true'); hl.append(ci); }
  hl.append(el('h3', '', 'Class leaderboard'));
  w.append(hl);
  if (L.state !== 'ok') { w.append(el('p', 'gl-pj-msgsm', 'Loading the class totals')); return; }
  w.append(el('p', 'gl-pj-msgsm', 'Checkpoint ' + L.open + (L.over ? '' : ' so far')));
  w.append(lbList(L, true));
  w.append(el('p', 'gl-pj-msgsm', LB_W.mark + ' percent marks, ' + LB_W.log + ' percent logging. Class totals only.'));
};

// ----- class screen: scenes, remote, live link (for the projector) -----
const PJ_CLASSES = HELM_CLS();
const SCENES = {
  cgame: {big: 1}, seats: {big: 1}, stations: {big: 1},
  overview: {head: 1, stats: 1, goal: 1, viz: ['ring', 'pie', 'bars', 'line'], shout: 1, avg: 1},
  pace: {head: 1, stats: 1, goal: 1, viz: ['ring', 'bars']},
  sessions: {head: 1, viz: ['pie', 'bars']},
  grades: {head: 1, viz: ['line'], avg: 1},
  shout: {head: 1, shout: 1},
  board: {big: 1},
  countdown: {head: 1, clock: 1, viz: ['ring']},
  slide: {big: 1}, work: {big: 1}, today: {big: 1}, glrun: {big: 1}, timer: {big: 1}, message: {big: 1}, breathe: {big: 1}, pause: {big: 1}, wait: {big: 1}
};
// ----- agenda: slide types from the Daily Learning Guide, saved setups, day/week/checkpoint presets -----
const AG_KINDS = {
  mindful: {name: 'Mindful moment', f: ['title', 'text']},
  agenda: {name: 'Agenda', f: ['title', 'lines']},
  plan: {name: 'Learning plan', f: ['title', 'text', 'lines']},
  talk: {name: 'Turn and talk', f: ['text', 'min'], timed: 1},
  share: {name: 'Share', f: ['text']},
  open: {name: 'Open the following items', f: ['lines']},
  sidequest: {name: 'Sidequest', f: ['title', 'text']},
  game: {name: 'Outside game (site and join code)', f: ['title', 'text', 'site', 'code', 'min'], timed: 1},
  classgame: {name: 'Game match', f: ['title', 'cg']},
  next: {name: 'Next stage in', f: ['title', 'min'], timed: 1},
  exit: {name: 'Exit ticket', f: ['title', 'text']},
  timer: {name: 'Build and test timer', f: ['title', 'min']},
  message: {name: 'Message', f: ['title', 'text']},
  scene: {name: 'Class data scene', f: ['title', 'scene']},
  growthlog: {name: 'Daily Growth Log session', f: ['title']},
  stations: {name: 'Stations', f: ['title', 'st', 'min'], timed: 1}
};
const AG_SCENES = {glrun: 'Growth Log run', today: 'Today, live', overview: 'Class overview', pace: 'Pace', sessions: 'Sessions', grades: 'Class grade', shout: 'Shout-outs', board: 'Class leaderboard', countdown: 'Due countdown', breathe: 'Breathe', pause: 'Eyes up'};
const AG_DEFAULT = [
  {kind: 'message', title: 'Welcome', text: 'Open your Growth Log. We start in a moment.'},
  {kind: 'scene', title: 'Breathe and settle', scene: 'breathe'},
  {kind: 'timer', title: 'Log your session', min: 10},
  {kind: 'scene', title: 'Today, live', scene: 'today'},
  {kind: 'scene', title: 'Where the class is', scene: 'pace'},
  {kind: 'scene', title: 'Shout-outs', scene: 'shout'},
  {kind: 'exit', title: 'Exit question', text: 'Name one thing you will do next session.'},
  {kind: 'scene', title: 'Eyes up', scene: 'pause'}
];
const agStr = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
// accepts anything, returns a clean slide or null (also used on what the screen hears)
const agClean = (s) => {
  if (!s || typeof s !== 'object' || !AG_KINDS[s.kind]) return null;
  if (s.kind === 'game' && !s.site && !s.code) s = Object.assign({}, s, {kind: 'classgame'});
  const o = {kind: s.kind, title: agStr(s.title, 80), text: agStr(s.text, 200), site: agStr(s.site, 60), code: agStr(s.code, 24), min: Math.max(0, Math.min(120, Math.round(Number(s.min)) || 0))};
  o.lines = Array.isArray(s.lines) ? s.lines.slice(0, 10).map((x) => agStr(x, 80)).filter(Boolean) : [];
  if (typeof s.scene === 'string' && AG_SCENES[s.scene]) o.scene = s.scene;
  if (s.kind === 'stations') o.st = window.__stClean ? window.__stClean(s.st) : null; // seating.js, 14 Dec
  if (s.kind === 'classgame') o.cg = window.__cgClean ? window.__cgClean(s.cg) : (s.cg && typeof s.cg === 'object' ? s.cg : null); // cgame.js
  return o;
};
// one slide becomes one step of the session flow
const agStep = (raw) => {
  const s = agClean(raw) || {kind: 'message', title: '', text: '', site: '', code: '', min: 0, lines: []};
  const K = AG_KINDS[s.kind], short = (s.title || K.name).slice(0, 24);
  const label = s.title ? K.name + ': ' + s.title.slice(0, 40) : (s.text ? K.name + ': ' + s.text.slice(0, 40) : K.name);
  if (s.kind === 'scene') { const sc = s.scene || 'overview'; return {scene: sc, label: s.title || AG_SCENES[sc], short}; }
  // v42: this step launches the Daily Growth Log class run for the class on screen, then the screen follows the run
  if (s.kind === 'growthlog') return {scene: 'glrun', gl: 1, label, short};
  // 11 Dec: a Class game step opens a game on the PFLX games server (cgame.js); the screen draws it from the code in msg
  if (s.kind === 'classgame') return {scene: 'cgame', cg: s.cg || null, label, short};
  // 14 Dec: Stations step, the room map with timed word pop-ups and group rotation (seating.js)
  if (s.kind === 'stations') return {scene: 'stations', st: s.st || null, min: s.min || 0, label, short};
  if (s.kind === 'message') return {scene: 'message', msg: (s.text || s.title).slice(0, 160), label, short};
  if (s.kind === 'timer') return {scene: 'timer', msg: (s.title || s.text).slice(0, 80), min: s.min || 10, label, short};
  return {scene: 'slide', slide: s, min: K.timed ? s.min : 0, label, short};
};
const AG = {name: 'Default session', slides: AG_DEFAULT.map(agClean), sel: -1, dirty: false, touched: false};
let FLOW = AG.slides.map(agStep);
const SCR = {cls: PJ_CLASSES.indexOf(dash.params().pjClass) >= 0 ? dash.params().pjClass : HELM_CLS()[0], scene: 'overview', msg: '', end: 0, min: 10, step: -1, slide: null, rail: true, off: false, live: false, follow: false, send: '', sentAt: 0, link: '', me: 0, mode: 'same', n: 2, wall: {c: 2, r: 1, z: 1}, per: {}, peers: {}, openMsg: '', work: null};
let LIVE = null, PJ_T = null;
const pjClear = () => { if (PJ_T) { clearInterval(PJ_T); PJ_T = null; } };
// ----- many screens: each display has a number (#screen-1, #screen-2 ...). Modes: same on all, one scene per screen, or one wide picture across a wall.
const PJ_SCR_MAX = 6;
const PJ_PER = ['overview', 'glrun', 'today', 'pace', 'sessions', 'grades', 'board', 'shout', 'countdown', 'timer', 'breathe', 'message'];
const PJ_PER_LBL = {overview: 'Class overview', glrun: 'Growth Log run', today: 'Today, live', pace: 'Pace', sessions: 'Sessions', grades: 'Class grade', board: 'Leaderboard', shout: 'Shout-outs', countdown: 'Due countdown', timer: 'Timer', breathe: 'Breathe', message: 'Message'};
const PJ_SELF = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs';
const pjPick = (b) => {
  const me = SCR.me;
  if (!b || b.scene === 'wait' || b.scene === 'work' || !me || b.mode !== 'each' || !b.per || !b.per[me]) return b;
  const o = b.per[me];
  return Object.assign({}, b, {scene: PJ_PER.indexOf(o.scene) >= 0 ? o.scene : b.scene, cls: PJ_CLASSES.indexOf(o.cls) >= 0 ? o.cls : b.cls});
};
const pjEff = () => {
  if (SCR.follow) return pjPick(LIVE || {scene: 'wait'});
  return {cls: SCR.cls, scene: SCR.scene, msg: SCR.msg, end: SCR.end, slide: SCR.slide, work: SCR.scene === 'work' ? SCR.work : null, rail: pjRailData(), x: window.__rxPay ? window.__rxPay(true) : null};
};
const clk = (ms) => ms ? new Date(ms).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit', timeZone: HELM_TZ()}) : '';

// ----- sound: small synthesized cues, only on a device where someone turned them on -----
const SND = {on: false, vol: 0.5, ctx: null};
const sndCtx = () => {
  try {
    if (!SND.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) SND.ctx = new C(); }
    if (SND.ctx && SND.ctx.state === 'suspended') SND.ctx.resume();
  } catch (e) { /* no audio in this view */ }
  return SND.ctx;
};
const sndTone = (c, t0, f, d, o) => {
  o = o || {};
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t0);
  const pk = Math.max(0.0002, (o.g || 0.5) * SND.vol * 0.4);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(pk, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  osc.connect(g); g.connect(c.destination); osc.start(t0); osc.stop(t0 + d + 0.05);
};
const sndNoise = (c, t0, d, f0, f1, gv) => {
  const n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + d);
  const g = c.createGain(), pk = Math.max(0.0002, gv * SND.vol * 0.5);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(pk, t0 + d * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  s.connect(bp); bp.connect(g); g.connect(c.destination); s.start(t0); s.stop(t0 + d);
};
const sfx = (name) => {
  if (!SND.on || SND.vol <= 0) return;
  const c = sndCtx(); if (!c) return;
  const asked = Date.now();
  const play = () => {
    if (Date.now() - asked > 800) return;
    const t = c.currentTime + 0.02;
    if (name === 'whoosh') sndNoise(c, t, 0.55, 260, 2600, 0.6);
    else if (name === 'tick') sndTone(c, t, 1500, 0.05, {type: 'square', g: 0.2});
    else if (name === 'chime') { sndTone(c, t, 784, 1.1, {g: 0.5}); sndTone(c, t + 0.16, 1175, 1.3, {g: 0.4}); }
    else if (name === 'start') [523, 659, 784, 1047].forEach((f, i) => sndTone(c, t + i * 0.09, f, 0.5, {g: 0.45}));
    else if (name === 'alarm') { MUS.duckUntil = Date.now() + 4000; for (let r = 0; r < 3; r++) [880, 1175].forEach((f, i) => sndTone(c, t + r * 0.9 + i * 0.22, f, 0.28, {type: 'triangle', g: 0.7})); }
  };
  if (c.state === 'running') play(); else c.resume().then(play).catch(() => {});
};
const sndSync = () => {
  document.querySelectorAll('[data-snd]').forEach((b) => {
    b.setAttribute('aria-pressed', SND.on ? 'true' : 'false');
    const a = b.querySelector('.snd-on'), z = b.querySelector('.snd-off');
    if (a) a.hidden = !SND.on; if (z) z.hidden = SND.on;
  });
  const v = document.getElementById('gl-rm-vol'); if (v && document.activeElement !== v) v.value = String(MUSC.vol);
};

// ----- room music: two built in beds made on the spot. The remote sets the volume; the class screen plays it -----
const MUSC = {vol: 50, on: true};
const MUS = {ctx: 'calm', endAt: 0, hush: false, cur: '', players: [], iv: 0, duckUntil: 0, fileBad: false};
// the room tracks: Focus Flow Mindfulness for calm screens and Breathe, Focus Drive for build and test time. If a file will not load, the old built in beds take over.
const MUS_SRC = {calm: 'audio/focus-flow-mindfulness.mp3', build: 'audio/focus-drive.mp3', glob: 'audio/game/bed-lobby.mp3', gtense: 'audio/game/bed-tense.mp3', gdeal: 'audio/game/bed-deal.mp3', gparty: 'audio/game/bed-party.mp3', slob: 'audio/game/suno-lobby.mp3', sgrind: 'audio/game/suno-grind.mp3', sshow: 'audio/game/suno-show.mp3', sparty: 'audio/game/suno-night.mp3', sfire: 'audio/game/suno-fire.mp3', hlob: 'audio/game/h-lobby.mp3', hrace: 'audio/game/h-race.mp3', hfinal: 'audio/game/h-final.mp3', hbrk: 'audio/game/h-brk.mp3', hpod: 'audio/game/h-podium.mp3', hmay: 'audio/game/h-mayday.mp3', hmut: 'audio/game/h-mutiny.mp3', hcoo: 'audio/game/h-coords.mp3'};
const musMakeFile = (kind) => {
  const src = MUS_SRC[kind]; if (!src || MUS.fileBad) return null;
  let vol = 0, dead = false, iv = 0;
  // one element that loops on its own. The browser handles the loop point, so it keeps going even when this tab is in the background or on another screen and its timers are slowed down.
  const a = new Audio(); a.preload = 'auto'; a.loop = true; a.volume = 0; a.src = src;
  const fail = () => { if (dead) return; MUS.fileBad = true; MUS.cur = ''; };
  a.addEventListener('error', fail);
  const go = () => { if (dead) return; try { const pr = a.play(); if (pr && pr.catch) pr.catch(() => { /* waits for a tap, the watchdog tries again */ }); } catch (e) { /* not ready */ } };
  // belt and braces: if anything ends or pauses the track, start it again from the top
  a.addEventListener('ended', () => { if (dead) return; try { a.currentTime = 0; } catch (e) { /* not ready */ } go(); });
  a.addEventListener('pause', () => { if (!dead && !a.ended) setTimeout(go, 300); });
  a.addEventListener('stalled', () => { if (!dead && a.paused) go(); });
  go();
  iv = setInterval(() => { if (!dead && (a.paused || a.ended)) go(); }, 1000);
  return {
    set(v) { vol = v; a.volume = Math.max(0, Math.min(1, vol)); },
    stop() { dead = true; clearInterval(iv); try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) { /* gone */ } }
  };
};
const musMakeGen = (kind) => {
  const c = sndCtx(); if (!c) return null;
  const out = c.createGain(); out.gain.value = 0;
  const comp = c.createDynamicsCompressor();
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'calm' ? 1100 : 2000;
  const dl = c.createDelay(1.5); dl.delayTime.value = kind === 'calm' ? 0.55 : 0.33;
  const fb = c.createGain(); fb.gain.value = 0.32;
  lp.connect(out); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(out); out.connect(comp); comp.connect(c.destination);
  const note = (f, t, d, type, g, a) => {
    const o = c.createOscillator(), e = c.createGain();
    o.type = type; o.frequency.value = f;
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(e); e.connect(lp); o.start(t); o.stop(t + d + 0.1);
  };
  const CH = [[220, 277.2, 329.6, 493.9], [174.6, 220, 261.6, 329.6], [261.6, 329.6, 392, 493.9], [196, 246.9, 293.7, 392]];
  const PENT = [440, 493.9, 587.3, 659.3, 784], SC = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
  let next = c.currentTime + 0.1, n = 0;
  const sched = () => {
    if (c.state !== 'running') { next = c.currentTime + 0.1; return; }
    while (next < c.currentTime + 2.5) {
      if (kind === 'calm') {
        CH[n % 4].forEach((f, i) => note(f * (i === 0 ? 0.5 : 1), next, 9.5, i % 2 ? 'sine' : 'triangle', 0.07, 2.6));
        note(PENT[Math.floor(Math.random() * 5)], next + 1.5, 4, 'sine', 0.06, 0.02);
        note(PENT[Math.floor(Math.random() * 5)], next + 4.6, 4, 'sine', 0.05, 0.02);
        next += 8; n++;
      } else {
        const root = [110, 87.3, 130.8, 98][Math.floor(n / 16) % 4];
        if (n % 4 === 0) note(root, next, 0.5, 'sine', 0.22, 0.01);
        note(SC[[0, 2, 4, 2, 1, 3, 5, 3][n % 8]], next, 0.3, 'triangle', 0.08, 0.01);
        next += 0.326; n++;
      }
    }
  };
  sched(); const iv = setInterval(sched, 400);
  return {set(v) { out.gain.setTargetAtTime(v * 0.9, c.currentTime, 0.1); }, stop() { clearInterval(iv); out.gain.setTargetAtTime(0, c.currentTime, 0.1); setTimeout(() => { try { out.disconnect(); } catch (e) { /* already gone */ } }, 700); }};
};
// decide what this device should play, then move every bed one small step toward it
const musSync = () => {
  let want = '';
  const nowT = Date.now();
  if (SCR.follow && SND.on && MUSC.on && MUSC.vol > 0) {
    want = MUS.ctx || 'calm';
    if (want === 'build' && MUS.endAt && nowT > MUS.endAt + 4000) want = 'calm';
    if (MUS.hush && MUS.endAt && nowT > MUS.endAt) want = '';
  }
  // the bed fades out over the last seconds of a timer (6s on Breathe, 5s on build time)
  let fo = 1;
  if (MUS.endAt > 0 && want && want === MUS.ctx) {
    const left = MUS.endAt - nowT, win = MUS.hush ? 6000 : 5000;
    if (left <= 0) fo = 0; else if (left < win) { const x = left / win; fo = x * x * (3 - 2 * x); }
  }
  if (want !== MUS.cur) {
    MUS.players.forEach((p) => { p.tgt = 0; });
    MUS.cur = want;
    if (want) { const p = musMakeFile(want) || musMakeGen(want); if (p) { p.lvl = 0; p.tgt = 1; MUS.players.push(p); } else MUS.cur = ''; }
  }
  const m = (MUSC.vol / 100) * (Date.now() < MUS.duckUntil ? 0.3 : 1) * fo;
  MUS.players.forEach((p) => { p.lvl += (p.tgt - p.lvl) * 0.12; if (Math.abs(p.tgt - p.lvl) < 0.01) p.lvl = p.tgt; p.set(p.lvl * m); });
  MUS.players = MUS.players.filter((p) => { if (p.tgt === 0 && p.lvl === 0) { p.stop(); return false; } return true; });
  if (MUS.players.length && !MUS.iv) MUS.iv = setInterval(musSync, 100);
  else if (!MUS.players.length && MUS.iv) { clearInterval(MUS.iv); MUS.iv = 0; }
};
const musUi = () => {
  document.querySelectorAll('[data-mus]').forEach((b) => {
    b.setAttribute('aria-pressed', MUSC.on ? 'true' : 'false');
    const a = b.querySelector('.mus-on'), z = b.querySelector('.mus-off');
    if (a) a.hidden = !MUSC.on; if (z) z.hidden = MUSC.on;
  });
};
// the volume and the on/off switch travel in their own doc, so changing them never moves the slides
const AUD = {t: 0};
const audSend = () => {
  clearTimeout(AUD.t);
  AUD.t = setTimeout(async () => {
    const p = {v: 1, vol: MUSC.vol, on: MUSC.on, at: Date.now()};
    claude.use('room').then((room) => { if (room) return room.emit('audio', p); }).catch(() => {});
    try { const db = await claude.use('db'); if (db) await db.doc('screen/audio').set(p); } catch (e) { /* only the owner can send */ }
  }, 250);
};
const audTake = (d) => {
  if (!d || typeof d !== 'object') return;
  const vol = Math.round(Number(d.vol)); if (!isFinite(vol)) return;
  MUSC.vol = Math.max(0, Math.min(100, vol)); MUSC.on = d.on !== false;
  if (SCR.follow) SND.vol = MUSC.vol / 100;
  sndSync(); musUi(); musSync();
};
let audHeard = false;
const audListen = async () => {
  if (audHeard) return; audHeard = true;
  try { const db = await claude.use('db'); if (db) db.doc('screen/audio').onSnapshot((snap) => { if (snap.exists) audTake(snap.data()); }, () => {}); } catch (e) { /* the remote still works without it */ }
  try { const room = await claude.use('room'); if (room) room.on('audio', (m) => { if (m && !m.isMe) audTake(m.data); }); } catch (e) { /* the db doc carries it */ }
};

// a countdown with a tick for the last five seconds and an alarm at zero
let PJ_ALARM = 0, PJ_TICK = '', PJ_LAST = 0;
const pjClock = (c, nt, E, doneText, shared, soft) => {
  const tk = () => {
    if (!document.body.contains(c)) { pjClear(); return; }
    const ms = Math.max(0, (E.end || 0) - Date.now()), s = Math.ceil(ms / 1000), done = ms <= 0 && E.end > 0;
    c.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    c.classList.toggle('done', done);
    nt.textContent = done ? doneText : '';
    if (done) { if (PJ_ALARM !== E.end && Date.now() - E.end < 3000) { PJ_ALARM = E.end; sfx(soft ? 'chime' : 'alarm'); } }
    else if (!soft && E.end > 0 && s <= 5 && s > 0 && PJ_TICK !== s + ':' + E.end) { PJ_TICK = s + ':' + E.end; sfx('tick'); }
  };
  tk();
  if (shared) return tk;
  PJ_T = setInterval(tk, 250);
  return tk;
};

// the agenda rail: where we are in the setup, shown under every slide
const pjRailData = () => {
  if (!SCR.rail || SCR.step < 0 || FLOW.length < 2) return null;
  const n = FLOW.length, W = 9; let a = 0;
  if (n > W) a = Math.max(0, Math.min(n - W, SCR.step - 4));
  return {labels: FLOW.slice(a, a + W).map((x) => x.short), at: SCR.step - a, more: [a > 0, a + W < n]};
};
const railNorm = (r) => r && Array.isArray(r.labels) ? {labels: r.labels.slice(0, 9).map((x) => agStr(x, 30)), at: Math.round(Number(r.at)) || 0, more: Array.isArray(r.more) ? [!!r.more[0], !!r.more[1]] : [false, false]} : null;
const pjRailEl = (E) => {
  if (!E.rail || !E.rail.labels.length) return null;
  const r = el('div', 'gl-rail'); r.setAttribute('aria-hidden', 'true');
  if (E.rail.more[0]) r.append(el('span', 'm', '…'));
  E.rail.labels.forEach((t, i) => r.append(el('span', i === E.rail.at ? 'on' : (i < E.rail.at ? 'past' : ''), t)));
  if (E.rail.more[1]) r.append(el('span', 'm', '…'));
  return r;
};

// one agenda slide on the big screen
const pjSlide = (w, E) => {
  const s = E.slide || {kind: 'message', title: '', text: '', lines: []};
  const K = AG_KINDS[s.kind] || AG_KINDS.message;
  w.classList.add('gl-sl', 'k-' + s.kind);
  w.append(el('p', 'gl-sl-k', K.name));
  const t = s.title || (s.kind === 'agenda' ? 'Today' : '');
  if (t) { const th = el('p', 'gl-sl-t', t); th.setAttribute('role', 'heading'); th.setAttribute('aria-level', '2'); w.append(th); }
  if (s.text) w.append(el('p', ['mindful', 'exit', 'share', 'talk'].indexOf(s.kind) >= 0 ? 'gl-sl-big' : 'gl-sl-x', s.text));
  if (s.kind === 'game' && (s.site || s.code)) {
    const g = el('div', 'gl-sl-game');
    if (s.site) g.append(el('p', 'gl-sl-site', 'Join at ' + s.site));
    if (s.code) g.append(el('p', 'gl-sl-code', s.code));
    w.append(g);
  }
  if (s.lines && s.lines.length) {
    const ul = el('ul', 'gl-sl-ul' + (s.kind === 'open' ? ' open' : ''));
    s.lines.forEach((x) => ul.append(el('li', '', x)));
    w.append(ul);
  }
  if (E.end > 0) {
    const c = el('div', 'gl-pj-clock sm', '0:00'), nt = el('p', 'gl-pj-msgsm', '');
    w.append(c, nt);
    pjClock(c, nt, E, s.kind === 'next' ? 'Time. Move to the next stage.' : 'Time. Eyes up.');
  }
};

// one shared breathing cycle: in 4s, hold 2s, out 6s. The room core and the Breathe scene both read it.
const BREATH_T = [4000, 2000, 6000];
const breathAt = (t) => {
  const T = BREATH_T[0] + BREATH_T[1] + BREATH_T[2], m = ((t % T) + T) % T;
  const ease = (x) => x * x * (3 - 2 * x);
  if (m < BREATH_T[0]) return {k: ease(m / BREATH_T[0]), word: 'Breathe in'};
  if (m < BREATH_T[0] + BREATH_T[1]) return {k: 1, word: 'Hold'};
  return {k: 1 - ease((m - BREATH_T[0] - BREATH_T[1]) / BREATH_T[2]), word: 'Breathe out'};
};

const pjBig = (box, E, sc) => {
  const w = el('div', 'gl-pj-big sc-' + sc);
  const crest = document.querySelector('.gl-crest');
  const logo = () => { const ci = el('img', 'gl-pj-crest'); if (crest) ci.src = crest.src; ci.alt = ''; ci.setAttribute('aria-hidden', 'true'); return ci; };
  if (sc === 'message') {
    w.append(el('p', 'gl-pj-msg', String(E.msg || '').slice(0, 160) || 'Eyes up.'));
  } else if (sc === 'timer') {
    if (E.msg) w.append(el('p', 'gl-pj-msgsm', String(E.msg).slice(0, 80)));
    const c = el('div', 'gl-pj-clock', '0:00'); const nt = el('p', 'gl-pj-msgsm', '');
    w.append(c, nt);
    pjClock(c, nt, E, 'Time. Open your Growth Log and add your next entry now.');
  } else if (sc === 'breathe') {
    const lb = el('p', 'gl-last', 'Last one');
    const orb = el('div', 'gl-orb'); const wd = el('p', 'gl-breath-w', 'Breathe in');
    w.append(lb, orb, wd);
    // a countdown under the word when the teacher has started a timer (1 to 15 min, +1 min)
    let ck = null;
    if (E.end > 0) {
      const c = el('div', 'gl-pj-clock sm', '0:00'), nt = el('p', 'gl-pj-msgsm', '');
      w.append(c, nt);
      ck = pjClock(c, nt, E, 'Time. Eyes up.', true, true);
    }
    // the last breath: starts 13 seconds before the timer ends. In 4s, hold 3s, out 6s. Warmer colour, bigger orb.
    const FIN = [4000, 3000, 6000], FIN_MS = 13000;
    const ease = (x) => x * x * (3 - 2 * x);
    let last = 0, finSeen = false;
    const tk = () => {
      if (!document.body.contains(orb)) { pjClear(); return; }
      const now = Date.now(), b = breathAt(now);
      let scale = 0.52 + 0.48 * b.k, word = b.word, fin = false;
      const tt = E.end > 0 ? now - (E.end - FIN_MS) : -1;
      if (E.end > 0 && now > E.end) { scale = 0.52; word = 'Eyes up'; }
      else if (tt >= 0) {
        fin = true;
        let kf, fw;
        if (tt < FIN[0]) { kf = ease(tt / FIN[0]); fw = 'Everybody breathe in'; }
        else if (tt < FIN[0] + FIN[1]) { kf = 1; fw = 'Hold ' + Math.max(1, Math.ceil((FIN[0] + FIN[1] - tt) / 1000)); }
        else { kf = 1 - ease(Math.min(1, (tt - FIN[0] - FIN[1]) / FIN[2])); fw = 'And breathe out'; }
        const wgt = Math.min(1, tt / 700);
        scale = scale * (1 - wgt) + (0.52 + 0.78 * kf) * wgt; word = fw;
        if (!finSeen) { finSeen = true; if (PJ_LAST !== E.end) { PJ_LAST = E.end; sfx('chime'); } }
      }
      orb.style.transform = 'scale(' + scale.toFixed(3) + ')';
      if (wd.textContent !== word) wd.textContent = word;
      orb.classList.toggle('final', fin); wd.classList.toggle('final', fin); lb.classList.toggle('on', fin);
      if (ck && now - last >= 250) { last = now; ck(); }
    };
    tk(); PJ_T = setInterval(tk, 40);
  } else if (sc === 'work') {
    w.append(calScene(E.work));
  } else if (sc === 'slide') {
    pjSlide(w, E);
  } else if (sc === 'board') {
    pjBoard(w, E);
  } else if (sc === 'today') {
    pjToday(w, E);
  } else if (sc === 'glrun') {
    pjGlrun(w, E);
  } else if (window.__rxScene && window.__rxScene(w, E, sc)) {
    /* drawn by the remote tools (whiteboard, poll, game match, goal, reward) */
  } else if (sc === 'wait') {
    w.classList.add('pj-eyes'); w.append(logo(), el('p', 'gl-pj-msgsm', 'Waiting for your teacher'));
  } else {
    w.classList.add('pj-eyes'); w.append(logo(), el('p', 'gl-pj-msg', 'Eyes up'), el('p', 'gl-pj-msgsm', 'Prepare to connect.'));
  }
  const rl = pjRailEl(E); if (rl) w.append(rl);
  box.replaceChildren(w);
};

// ----- today, live: the day's goal (everyone logs 1 session) as the Growth Log reports it -----
// Source: doc live/today, written by the owner's tools. Counts only, no names.
const TD = {doc: null, link: '', prev: {}};
let PJ_SHOWN = '', PJ_KEY = null, PJ_XT = 0;
const TD_PHASE = {
  idle: 'Waiting to start', start: 'Starting State: set your goal for today', build1: 'Build and test, block 1',
  mid: 'Mid State: log what you have done so far', build2: 'Build and test, block 2',
  end: 'End State: log what you finished and what is next', done: 'Session complete. Thank you.'
};
const TD_NUDGE = {build1: 'Stuck? Ask a classmate for one idea first.', build2: 'Stuck? Ask a classmate for one idea first.', mid: 'Say it in one or two clear lines.', end: 'Name one thing you will do next session.'};
const tdNorm = (d) => {
  if (!d || typeof d !== 'object') return null;
  const out = {at: Number(d.updatedAt) || 0, classes: {}};
  const c = d.classes && typeof d.classes === 'object' ? d.classes : {};
  const n = (v) => Math.max(0, Math.min(500, Math.floor(Number(v) || 0)));
  PJ_CLASSES.forEach((k) => {
    const x = c[k]; if (!x || typeof x !== 'object') return;
    const en = n(x.enrolled);
    out.classes[k] = {enrolled: en, started: Math.min(n(x.started), en), mid: Math.min(n(x.mid), en), ended: Math.min(n(x.ended), en),
      phase: TD_PHASE[x.phase] ? x.phase : 'idle', phaseEndsAt: Number(x.phaseEndsAt) || 0,
      join: /^[A-Z0-9]{5}$/.test(String(x.join || '')) ? String(x.join) : '', plus: Math.min(120, n(x.plus)), blk: Math.min(120, n(x.blk))};
  });
  const m = d.mins && typeof d.mins === 'object' ? d.mins : {};
  out.mins = {start: Math.min(60, n(m.start)) || 3, mid: Math.min(60, n(m.mid)) || 2, end: Math.min(60, n(m.end)) || 3};
  return out;
};
let tdHeard = false;
const tdListen = async () => {
  if (tdHeard) return; tdHeard = true;
  try {
    const db = await claude.use('db');
    if (!db) { TD.link = 'none'; return; }
    db.doc('live/today').onSnapshot((snap) => {
      TD.doc = snap.exists ? tdNorm(snap.data()) : null; TD.link = 'ok';
      if (PJ_SHOWN === 'today' || PJ_SHOWN === 'glrun') dash.draw('projection');
    }, () => { TD.link = 'err'; });
  } catch (e) { TD.link = 'err'; }
};
// ----- Growth Log run, projector view (v41, 8 Dec): the class run full screen. Phase, giant clock, the five steps with minutes,
// the join code and counts. No names. Sounds on the class screen: a rising chord when a step starts, a chime halfway through,
// ticks in the last 10 seconds and the alarm when the step's time is up. Each sound plays once per step.
const GLR = {key: '', half: false, last: -1, end: false};
const GLR_ORDER = ['start', 'build1', 'mid', 'build2', 'end'];
const GLR_NAME = {start: 'Starting State', build1: 'Build 1', mid: 'Mid State', build2: 'Build 2', end: 'End State'};
const GLR_NOW = {start: 'Enter your Starting State now', build1: 'Work time', mid: 'Enter your Mid State now', build2: 'Work time', end: 'Enter your End State now'};
const GLR_WHAT = {start: 'Photo, where it is at, today\'s goal', build1: 'Build and test', mid: 'Photo, done so far, where you are stuck', build2: 'Build and test', end: 'Photo, what changed, your next goal'};
const pjGlrun = (w, E) => {
  const cls = PJ_CLASSES.indexOf(E.cls) >= 0 ? E.cls : HELM_CLS()[0];
  const L = TD.doc && TD.doc.classes[cls];
  const mins = (TD.doc && TD.doc.mins) || {start: 3, mid: 2, end: 3};
  const live = !!(L && L.phaseEndsAt && GLR_ORDER.indexOf(L.phase) >= 0);
  const idx = live ? GLR_ORDER.indexOf(L.phase) : -1;
  const blk = (L && L.blk) || 15;
  const box = el('div', 'gl-glr' + (live ? ' live ph-' + L.phase : ''));
  const top = el('div', 'gl-glr-top');
  top.append(el('p', 'gl-glr-title', 'Class ' + cls + ' · Daily Growth Log'));
  if (live) {
    const j = el('div', 'gl-glr-code');
    // way back in: the class link signs a student straight back into the current stage (the device stays signed in for 30 days)
    const q = window.__helmQr ? window.__helmQr(glLink(cls)) : null; if (q) { q.setAttribute('class', 'gl-glr-qr'); j.append(q); }
    const t = el('div', 'gl-glr-codet'); if (L.join) t.append(el('b', '', L.join), el('small', '', 'Join code')); t.append(el('small', '', 'Scan to get back in')); j.append(t);
    top.append(j);
  }
  const mid = el('div', 'gl-glr-mid');
  const ph = el('p', 'gl-glr-phase', live ? GLR_NAME[L.phase] : (L && L.phase === 'done' ? 'Session complete' : 'Not started'));
  const ck = el('div', 'gl-glr-clock', live ? '' : '—');
  const wt = el('p', 'gl-glr-what', live ? GLR_WHAT[L.phase] + (L.plus ? ' · +' + L.plus + ' min' : '') : (L && L.phase === 'done' ? 'Thank you. Your entry is saved.' : (TD.link === 'none' ? 'The live link is not available in this view.' : 'Waiting for your teacher to start the run.')));
  if (live) { const a = el('p', 'gl-glr-now' + (L.phase === 'build1' || L.phase === 'build2' ? ' work' : ' entry'), GLR_NOW[L.phase]); mid.append(a); }
  mid.append(ph, ck, wt);
  if (live) mid.append(el('p', 'gl-glr-back', 'Go back to your Growth Log tab. Lost it? Scan the code' + (L.join ? ' or enter ' + L.join : '') + '.'));
  const flow = el('div', 'gl-glr-flow');
  GLR_ORDER.forEach((k, i) => {
    const m = k === 'build1' || k === 'build2' ? blk : mins[k];
    const d = el('div', i === idx ? 'on' : (idx > i ? 'past' : ''));
    d.append(el('span', '', GLR_NAME[k]), el('small', '', m + ' min'));
    flow.append(d);
  });
  const ct = el('div', 'gl-glr-counts');
  if (L && L.enrolled) [['Started', L.started], ['Mid', L.mid], ['Done', L.ended]].forEach((x) => { const c = el('span'); c.append(document.createTextNode(x[0] + ' '), el('b', '', x[1] + '/' + L.enrolled)); ct.append(c); });
  box.append(top, mid, flow, ct); w.append(box);
  if (!live) return;
  const key = cls + '|' + L.phase + '|' + L.phaseEndsAt;
  const fresh = GLR.key !== key;
  if (fresh) {
    const firstSeen = GLR.key === '';
    GLR.key = key; GLR.half = false; GLR.last = -1; GLR.end = false;
    if (!firstSeen && L.phaseEndsAt > Date.now()) sfx('start');
  }
  const len = (L.phase === 'build1' || L.phase === 'build2' ? blk + (L.plus || 0) : (mins[L.phase] || 3)) * 60000;
  const tk = () => {
    if (!document.body.contains(ck)) { pjClear(); return; }
    const ms = L.phaseEndsAt - Date.now();
    const sec = Math.max(0, Math.ceil(ms / 1000));
    ck.textContent = ms > 0 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : 'Time';
    ck.classList.toggle('warn', ms > 0 && ms < 60000); ck.classList.toggle('done', ms <= 0);
    if (!GLR.half && ms > 0 && ms <= len / 2 && ms > len / 2 - 3000) { GLR.half = true; sfx('chime'); }
    if (ms > 0 && sec <= 10 && sec !== GLR.last) { GLR.last = sec; sfx('tick'); }
    if (!GLR.end && ms <= 0 && ms > -5000) { GLR.end = true; sfx('alarm'); }
  };
  tk(); PJ_T = setInterval(tk, 250);
};
const pjToday = (w, E) => {
  const cls = PJ_CLASSES.indexOf(E.cls) >= 0 ? E.cls : HELM_CLS()[0];
  const L = TD.doc && TD.doc.classes[cls];
  w.append(el('p', 'gl-pj-msgsm', 'Class ' + cls + ' · Today\'s goal'));
  if (window.__rxJoinEl) { const j = window.__rxJoinEl(E); if (j) w.append(j); }
  if (!L || !L.enrolled) {
    w.append(el('p', 'gl-pj-msg', 'Everyone logs 1 session today'));
    w.append(el('p', 'gl-pj-msgsm', TD.link === 'none' ? 'The live link is not available in this view.' : 'Waiting for the Growth Log to start today\'s session.'));
    return;
  }
  const done = L.ended >= L.enrolled;
  const pct = Math.round((L.started + L.mid + L.ended) / (3 * L.enrolled) * 100);
  w.append(el('p', 'gl-pj-msg sm', done ? 'Everyone logged. Well done.' : 'Everyone logs 1 session today'));
  const top = el('div', 'gl-td-top');
  const W = 260, H = 240, cx = 130, cy = 120, r = 92, sw = 24, C = 2 * Math.PI * r;
  const s = sv('svg', {viewBox: '0 0 ' + W + ' ' + H, role: 'img', class: 'gl-td-ring', 'aria-label': pct + ' percent of the way to everyone logging today'});
  s.append(sv('circle', {cx, cy, r, fill: 'none'}, 'stroke:rgba(182,199,214,.18);stroke-width:' + sw));
  const from = TD.prev[cls] === undefined ? 0 : TD.prev[cls];
  const arc = sv('circle', {cx, cy, r, fill: 'none', 'stroke-linecap': 'round', 'stroke-dasharray': C.toFixed(2), transform: 'rotate(-90 ' + cx + ' ' + cy + ')', class: 'fill'}, 'stroke:#4FA3E3;stroke-width:' + sw + ';stroke-dashoffset:' + (C * (1 - from / 100)).toFixed(2));
  s.append(arc);
  s.append(sv('text', {x: cx, y: cy + 8, 'text-anchor': 'middle', class: 'bigv'}, '', pct + '%'));
  s.append(sv('text', {x: cx, y: cy + 48, 'text-anchor': 'middle', class: 'm'}, '', 'of the way'));
  requestAnimationFrame(() => requestAnimationFrame(() => arc.style.strokeDashoffset = (C * (1 - Math.min(100, pct) / 100)).toFixed(2)));
  TD.prev[cls] = pct;
  top.append(s);
  const side = el('div', 'gl-td-side');
  const ph = el('p', 'gl-td-phase', TD_PHASE[done ? 'done' : L.phase]); const tm = el('div', 'gl-td-time', ''); const nu = el('p', 'gl-pj-msgsm', done ? '' : (TD_NUDGE[L.phase] || ''));
  side.append(ph, tm, nu); top.append(side); w.append(top);
  const steps = el('div', 'gl-td-steps');
  [['Start', L.started, ['start']], ['Mid', L.mid, ['mid']], ['End', L.ended, ['end', 'done']]].forEach((x) => {
    const c = el('div', 'gl-td-step' + (x[2].indexOf(L.phase) >= 0 ? ' on' : ''));
    c.append(el('span', '', x[0] + ' State'), el('b', '', x[1] + ' of ' + L.enrolled));
    const bar = el('div', 'gl-td-bar'); const fill = el('i'); fill.style.width = Math.round(x[1] / L.enrolled * 100) + '%'; bar.append(fill); c.append(bar);
    steps.append(c);
  });
  w.append(steps);
  if (TD.doc.at && Date.now() - TD.doc.at > 180000) w.append(el('p', 'gl-td-old', 'Last update ' + clk(TD.doc.at)));
  const tk = () => {
    if (!document.body.contains(tm)) { pjClear(); return; }
    const ms = L.phaseEndsAt - Date.now();
    if (!L.phaseEndsAt || ['idle', 'done'].indexOf(L.phase) >= 0) { tm.textContent = ''; return; }
    const sec = Math.max(0, Math.ceil(ms / 1000));
    tm.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    tm.classList.toggle('done', ms <= 0);
  };
  tk(); PJ_T = setInterval(tk, 500);
};

let CAN_EDIT = true;
// ---- the remote ----
const rmSync = () => {
  document.querySelectorAll('[data-rm-class]').forEach((b) => b.classList.toggle('on', b.dataset.rmClass === SCR.cls));
  document.querySelectorAll('[data-hm-class]').forEach((b) => b.classList.toggle('on', b.dataset.hmClass === SCR.cls));
  document.querySelectorAll('[data-rm-scene]').forEach((b) => b.classList.toggle('on', b.dataset.rmScene === SCR.scene));
  { const mt = document.getElementById('gl-rm-matchtile'); if (mt) mt.classList.toggle('on', SCR.scene === 'match' && !SCR.off); }
  document.querySelectorAll('[data-rm-min]').forEach((b) => b.classList.toggle('on', Number(b.dataset.rmMin) === SCR.min));
  const lv = document.getElementById('gl-rm-live'); if (lv) lv.checked = SCR.live;
  const ms = document.getElementById('gl-rm-msg'); if (ms && ms.value !== SCR.msg && document.activeElement !== ms) ms.value = SCR.msg;
};
const rmRedraw = () => { if (window.__calDraw) window.__calDraw(); ['rmmon', 'rmarc', 'rmair', 'rmtdisp', 'tbair'].forEach((k) => dash.draw(k)); dash.draw('projection'); dash.draw('rmstatus'); dash.draw('rmflow'); dash.draw('rmnow'); dash.draw('hmstatus'); dash.draw('rmrun'); dash.draw('rmscreens'); };
let pjBusy = false, pjAgain = false;
// each open Helm (laptop, phone, new tab) has its own id, so it can tell its own sends from another remote's
const PJ_TAB = Math.random().toString(36).slice(2, 10);
const pjPayload = () => ({v: 1, cls: SCR.cls, scene: SCR.scene, msg: String(SCR.msg || '').slice(0, 160), durMs: (SCR.scene === 'timer' || SCR.scene === 'slide' || SCR.scene === 'breathe') && SCR.end > Date.now() ? SCR.end - Date.now() : 0, step: SCR.step, slide: SCR.scene === 'slide' ? SCR.slide : null, work: SCR.scene === 'work' ? SCR.work : null, rail: pjRailData(), off: SCR.off ? 1 : 0, mode: SCR.mode, wall: SCR.wall, n: SCR.n, per: SCR.per, x: window.__rxPay ? window.__rxPay() : null, by: PJ_TAB, at: Date.now()});
const pjSend = async () => {
  if (window.__sceneSync && (typeof CAN_EDIT === 'undefined' || CAN_EDIT)) window.__sceneSync();
  if (pjBusy) { pjAgain = true; return; }
  pjBusy = true; SCR.send = 'sending'; dash.draw('rmstatus');
  try {
    const p = pjPayload();
    claude.use('room').then((room) => { if (room) return room.emit('screen', p); }).catch(() => {});
    const db = await claude.use('db');
    if (!db) throw new Error('nodb');
    await db.doc('screen/live').set(p);
    SCR.send = 'ok'; SCR.sentAt = Date.now();
  } catch (e) { SCR.send = e && (e.code === 'permission_denied' || e.code === 'not_granted') ? 'denied' : 'err'; }
  pjBusy = false; dash.draw('rmstatus');
  if (pjAgain) { pjAgain = false; pjSend(); }
};
const rmTouch = () => { SCR.touchAt = Date.now(); SCR.off = false; rmSync(); rmRedraw(); if (SCR.live) pjSend(); };
const pjNorm = (d, fresh) => {
  if (!d || typeof d !== 'object') return null;
  const slide = agClean(d.slide);
  let scene = SCENES[d.scene] && d.scene !== 'wait' ? d.scene : 'overview';
  if (scene === 'slide' && !slide) scene = 'pause';
  const work = scene === 'work' ? calClean(d.work) : null;
  if (scene === 'work' && !work) scene = 'pause';
  const dur = Number(d.durMs) > 0 ? Math.min(Number(d.durMs), 7200000) : 0;
  const mode = d.mode === 'each' || d.mode === 'wall' ? d.mode : 'same';
  const ww = d.wall && typeof d.wall === 'object' ? d.wall : {};
  const wall = {c: Math.min(3, Math.max(1, Math.round(Number(ww.c)) || 2)), r: Math.min(2, Math.max(1, Math.round(Number(ww.r)) || 1)), z: [1, 1.5, 2].indexOf(Number(ww.z)) >= 0 ? Number(ww.z) : 1};
  const per = {};
  if (d.per && typeof d.per === 'object') for (let i = 1; i <= PJ_SCR_MAX; i++) { const o = d.per[i]; if (o && typeof o === 'object') per[i] = {scene: PJ_PER.indexOf(o.scene) >= 0 ? o.scene : '', cls: PJ_CLASSES.indexOf(o.cls) >= 0 ? o.cls : ''}; }
  return {scene, cls: PJ_CLASSES.indexOf(d.cls) >= 0 ? d.cls : HELM_CLS()[0], msg: typeof d.msg === 'string' ? d.msg.slice(0, 160) : '', end: dur ? Date.now() + dur : 0, at: Number(d.at) || 0, fresh: !!fresh, slide, work, rail: railNorm(d.rail), off: !!d.off, step: Number.isInteger(d.step) ? d.step : -1, mode, wall, per, x: window.__rxNorm ? window.__rxNorm(d.x) : null, n: Math.min(PJ_SCR_MAX, Math.max(2, Math.round(Number(d.n)) || 2)), by: typeof d.by === 'string' ? d.by.slice(0, 24) : ''};
};
// another remote sent to the class screen: this remote moves to the same place, so Next and Back carry on from there
// instead of jumping the screen back. A change made here in the last 2 s wins, so a tap is never undone.
const pjAdopt = (d) => {
  if (!d || d.by === PJ_TAB) return;
  if (SCR.touchAt && Date.now() - SCR.touchAt < 2000) return;
  SCR.cls = d.cls; SCR.scene = d.scene; SCR.msg = d.msg; SCR.slide = d.slide; SCR.work = d.work; SCR.end = d.end; SCR.off = d.off;
  SCR.step = d.step >= 0 && d.step < FLOW.length ? d.step : -1;
  SCR.mode = d.mode; SCR.wall = d.wall; SCR.per = d.per; SCR.n = d.n;
  SCR.send = 'ok'; SCR.sentAt = d.at || Date.now();
  try { RM2.air = rmLabel(); } catch (e) { /* the dial is not built yet */ }
  rmSync(); rmRedraw(); try { agRedraw(); } catch (e) { /* not ready yet */ }
};
const pjTake = (d) => {
  if (!d) return;
  if (LIVE && LIVE.at === d.at) return;
  if (LIVE && d.at < LIVE.at && !d.fresh) return;
  LIVE = d;
  pjAdopt(d);
  if (SCR.follow) dash.draw('projection');
  dash.draw('rmstatus'); dash.draw('hmstatus');
};
let pjHeard = false;
const pjListen = async () => {
  if (pjHeard) return; pjHeard = true;
  try {
    const db = await claude.use('db');
    if (db) {
      SCR.link = 'ok';
      db.doc('screen/live').onSnapshot((snap) => { if (snap.exists) pjTake(pjNorm(snap.data(), false)); else dash.draw('rmstatus'); }, () => { SCR.link = 'err'; dash.draw('rmstatus'); });
    } else { SCR.link = 'none'; }
  } catch (e) { SCR.link = 'err'; }
  try {
    const room = await claude.use('room');
    if (room) room.on('screen', (m) => { if (m && !m.isMe) pjTake(pjNorm(m.data, true)); });
  } catch (e) { /* the db doc still carries the state */ }
  dash.draw('rmstatus');
};
const pjFull = () => { const t = document.getElementById('gl-proj'); if (t && t.requestFullscreen) t.requestFullscreen().catch(() => {}); };
const pjFollow = (on, gesture) => {
  SCR.follow = on;
  const root = document.querySelector('.gl'); if (root) root.classList.toggle('following', on);
  if (on) { showPage('screen', true); pjListen(); if (gesture) { pjFull(); SND.on = true; sndCtx(); sndSync(); sfx('chime'); } }
  else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  pjChrome(); pjAnnounce(); rmSync(); rmRedraw();
};
const pjAnnounce = async () => {
  try { const room = await claude.use('room'); if (room && room.presence) room.presence({pjScreen: SCR.follow ? SCR.me : 0, w: window.innerWidth, h: window.innerHeight}); } catch (e) { /* presence is optional */ }
};
const pjMe = (n, quiet) => {
  n = Math.round(Number(n)) || 0; if (n < 0 || n > PJ_SCR_MAX) n = 0;
  SCR.me = n;
  try { if (n) localStorage.setItem('pjScreen', String(n)); else localStorage.removeItem('pjScreen'); } catch (e) { /* storage can be blocked */ }
  pjAnnounce(); pjChrome(); dash.draw('rmstatus');
  if (!quiet) dash.draw('projection');
};
const pjWatch = async () => {
  try {
    const room = await claude.use('room');
    if (room && room.onPeers) room.onPeers((peers) => {
      const out = {};
      const list = Array.isArray(peers) ? peers : (peers && typeof peers === 'object' ? Object.values(peers) : []);
      list.forEach((p) => {
        const s = p && typeof p === 'object' ? (p.state || p.presence || p.data || p) : null;
        const n = s ? Math.round(Number(s.pjScreen)) : 0;
        if (n >= 1 && n <= PJ_SCR_MAX && !(p && p.isMe)) out[n] = {w: Number(s.w) || 0, h: Number(s.h) || 0};
      });
      SCR.peers = out; dash.draw('rmscreens');
    });
  } catch (e) { /* the links still work without it */ }
};
// one wide picture: this screen draws the whole scene on a canvas as big as the wall and shows only its own tile
const pjWallFit = (box, E) => {
  const root = document.querySelector('.gl');
  const on = !!(SCR.follow && E && E.mode === 'wall' && SCR.me && E.wall && SCR.me <= E.wall.c * E.wall.r);
  if (root) root.classList.toggle('pj-wallmode', on);
  if (!on) return;
  const c = E.wall.c, r = E.wall.r, z = E.wall.z || 1;
  const col = (SCR.me - 1) % c, row = Math.floor((SCR.me - 1) / c);
  const W = Math.max(320, window.innerWidth), H = Math.max(240, window.innerHeight);
  const outer = el('div', 'pj-wall'), inner = el('div', 'pj-wall-in');
  inner.style.width = (W * c / z) + 'px'; inner.style.height = (H * r / z) + 'px';
  inner.style.transform = 'scale(' + z + ') translate(' + (-col * W / z) + 'px,' + (-row * H / z) + 'px)';
  while (box.firstChild) inner.appendChild(box.firstChild);
  outer.appendChild(inner); box.appendChild(outer);
};
const pjOpenAll = async () => {
  const n = SCR.mode === 'wall' ? SCR.wall.c * SCR.wall.r : SCR.n;
  let msg = '';
  try {
    if (window.getScreenDetails) {
      const d = await window.getScreenDetails(); const list = d.screens || []; let opened = 0;
      for (let i = 0; i < Math.min(n, list.length); i++) {
        const s = list[i];
        const w = window.open(PJ_SELF + '#screen-' + (i + 1), 'pjscreen' + (i + 1), 'left=' + s.availLeft + ',top=' + s.availTop + ',width=' + s.availWidth + ',height=' + s.availHeight);
        if (w) opened++;
      }
      msg = opened ? 'Opened ' + opened + ' window' + (opened === 1 ? '' : 's') + '. In each one tap Tap for full screen.' : 'The browser did not allow new windows. Use the Screen links below instead.';
    } else msg = 'This browser cannot place windows on other monitors. Use the Screen links below and drag each tab to its monitor.';
  } catch (e) { msg = 'Window placement was not allowed. Use the Screen links below and drag each tab to its monitor.'; }
  SCR.openMsg = msg; dash.draw('rmscreens');
};
const pjChrome = () => {
  const fb = document.getElementById('gl-pj-full'), ex = document.getElementById('gl-pj-exit');
  const idb = document.getElementById('gl-pj-id');
  if (idb) {
    idb.hidden = !(SCR.follow && !document.fullscreenElement);
    if (!idb.hidden) {
      const kids = [el('span', 'gl-muted', 'This screen is')];
      for (let i = 0; i <= PJ_SCR_MAX; i++) {
        const b = el('button', 'gl-chip' + (SCR.me === i ? ' on' : ''), i ? String(i) : 'Auto'); b.type = 'button'; b.setAttribute('aria-pressed', SCR.me === i ? 'true' : 'false');
        b.addEventListener('click', () => pjMe(i)); kids.push(b);
      }
      idb.replaceChildren(...kids);
    }
  }
  if (fb) fb.hidden = !(SCR.follow && !document.fullscreenElement);
  if (ex) ex.hidden = !SCR.follow;
  const sn = document.getElementById('gl-pj-snd'); if (sn) sn.hidden = !SCR.follow;
  musSync();
};
document.addEventListener('fullscreenchange', () => { pjChrome(); pjAnnounce(); setTimeout(() => { if (SCR.follow) dash.draw('projection'); }, 250); });
{
  const fromHash = () => { const m = /^screen-([1-6])$/.exec(String(location.hash || '').replace('#', '')); return m ? Number(m[1]) : 0; };
  const go = (n) => { pjMe(n, true); if (!SCR.follow) pjFollow(true, false); else dash.draw('projection'); };
  const n0 = fromHash();
  if (n0) setTimeout(() => go(n0), 0);
  else { try { const s = Number(localStorage.getItem('pjScreen')); if (s >= 1 && s <= PJ_SCR_MAX) SCR.me = s; } catch (e) { /* storage can be blocked */ } }
  window.addEventListener('hashchange', () => { const n = fromHash(); if (n) go(n); });
  window.addEventListener('resize', () => { if (SCR.follow) pjAnnounce(); });
  pjWatch();
}
const fsBtn = document.getElementById('gl-fs');
const fsSync = () => {
  if (!fsBtn) return;
  const on = !!document.fullscreenElement;
  fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  fsBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  fsBtn.title = on ? 'Exit full screen (F)' : 'Full screen (F)';
  const tx = fsBtn.querySelector('.fs-t'); if (tx) tx.textContent = on ? 'Exit full screen' : 'Full screen';
  fsBtn.classList.toggle('on', on);
};
const fsToggle = () => {
  try {
    if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen().catch(() => {}); }
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  } catch (e) { /* the browser refused; the button stays as it was */ }
};
if (fsBtn && document.fullscreenEnabled && document.documentElement.requestFullscreen) {
  fsBtn.hidden = false;
  fsBtn.addEventListener('click', fsToggle);
  document.addEventListener('fullscreenchange', fsSync);
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
      fsToggle();
    }
  });
  fsSync();
}
const goStep = (i) => {
  if (!FLOW.length) return;
  i = Math.max(0, Math.min(FLOW.length - 1, i));
  const st = FLOW[i]; SCR.step = i; SCR.scene = st.scene; SCR.slide = st.slide || null; GLS.resume = -1;
  if (st.gl) { const r = GS.runs && GS.runs[SCR.cls]; if (!(r && String(r.status) === 'live' && r.runId)) setTimeout(() => gsOp('start'), 0); }
  if (st.msg !== undefined) SCR.msg = st.msg;
  if (st.cg && window.__cgGo) setTimeout(() => window.__cgGo(st, i), 0);
  if (st.scene === 'stations' && window.__stGo) window.__stGo(st, i);
  if (st.min) { SCR.min = st.min; SCR.end = Date.now() + st.min * 60000; }
  else if (st.scene === 'slide') SCR.end = 0;
  rmTouch(); agRedraw();
};
const stepFlow = (d) => { const at = SCR.step < 0 && GLS.resume >= 0 ? GLS.resume : SCR.step; GLS.resume = -1; goStep((at < 0 ? (d > 0 ? -1 : FLOW.length) : at) + d); };
document.querySelectorAll('[data-rm-class]').forEach((b) => b.addEventListener('click', () => { SCR.cls = b.dataset.rmClass; dash.setParams({pjClass: SCR.cls}); rmTouch(); }));
document.querySelectorAll('[data-rm-scene]').forEach((b) => b.addEventListener('click', () => {
  SCR.scene = b.dataset.rmScene; SCR.step = -1;
  if (SCR.scene === 'timer') SCR.end = Date.now() + SCR.min * 60000;
  else if (SCR.scene === 'breathe') { if (SCR.end <= Date.now()) SCR.end = 0; }
  rmTouch();
}));
// quick timers: one tap starts that many minutes. On Breathe the timer runs under the orb. On any other screen it opens the Timer screen.
const tmStart = (min) => {
  SCR.min = min; SCR.end = Date.now() + min * 60000; SCR.step = -1;
  if (SCR.scene !== 'breathe' && SCR.scene !== 'timer') SCR.scene = 'timer';
  rmTouch();
};
document.querySelectorAll('[data-rm-min]').forEach((b) => b.addEventListener('click', () => tmStart(Number(b.dataset.rmMin))));
// +1 min adds to a timer that is running, or restarts a finished one from now. With no timer it starts a 1 min timer.
const tmPlus = () => {
  const now = Date.now();
  if (SCR.end > 0 && (SCR.scene === 'timer' || SCR.scene === 'breathe' || (SCR.scene === 'slide' && SCR.end > now))) SCR.end = Math.max(SCR.end, now) + 60000;
  else { SCR.end = now + 60000; SCR.min = 1; if (SCR.scene !== 'breathe' && SCR.scene !== 'timer' && SCR.scene !== 'slide') SCR.scene = 'timer'; }
  SCR.step = SCR.scene === 'slide' ? SCR.step : -1;
  rmTouch();
};
{ const p = document.getElementById('gl-rm-plus1'); if (p) p.addEventListener('click', tmPlus); }
{
  const ms = document.getElementById('gl-rm-msg');
  if (ms) {
    ms.addEventListener('input', () => { SCR.msg = ms.value.slice(0, 140); if (SCR.scene === 'message') { dash.draw('projection'); } });
    ms.addEventListener('keydown', (e) => { if (e.key === 'Enter') { SCR.scene = 'message'; SCR.step = -1; rmTouch(); pjSend(); } });
  }
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); };
  on('gl-rm-send', () => pjSend());
  on('gl-rm-prev', () => stepFlow(-1));
  on('gl-rm-next', () => stepFlow(1));
  on('gl-rm-present', () => pjFull());
  on('gl-rm-follow', () => pjFollow(true, true));
  on('gl-pj-full', () => { pjFull(); if (!SND.on) { SND.on = true; sndSync(); } sndCtx(); });
  on('gl-pj-exit', () => { pjFollow(false); if (/^#screen-/.test(location.hash)) dash.setLink('pg-screen'); });
  const lv = document.getElementById('gl-rm-live');
  if (lv) lv.addEventListener('change', () => { SCR.live = lv.checked; if (SCR.live) pjSend(); else if (window.__sceneSync && CAN_EDIT) window.__sceneSync(); dash.draw('rmstatus'); });
  // only an editor may send: disable the sending controls for anyone else
  claude.use('user').then((u) => (u && u.canEdit ? u.canEdit() : true)).then((ok) => {
    if (ok === false) CAN_EDIT = false;
    if (ok === false) ['gl-rm-send', 'gl-rm-live', 'gl-rm-prev', 'gl-rm-next', 'gl-rm-plus1', 'gl-rm-music', 'gl-rm-vol', 'gl-hm-start', 'gl-hm-end'].forEach((id) => { const b = document.getElementById(id); if (b) b.disabled = true; });
  }).catch(() => {});
}
{
  const rm = document.getElementById('gl-remote');
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); };
  on('gl-rm-fab', () => { rmMode = 'float'; rmLayout(); });
  on('gl-rm-pop', () => { rmMode = rmMode === 'float' ? 'dock' : 'float'; if (rmMode === 'dock' && rm) { rm.style.left = ''; rm.style.top = ''; rm.style.right = ''; rm.style.bottom = ''; rm.style.removeProperty('--rmy'); } rmLayout(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rmMode === 'float' && !document.fullscreenElement) { rmMode = 'dock'; if (rm) { rm.style.left = ''; rm.style.top = ''; rm.style.right = ''; rm.style.bottom = ''; rm.style.removeProperty('--rmy'); } rmLayout(); } });
  // drag the floating remote by its title bar
  const bar = document.getElementById('gl-rm-bar');
  if (bar && rm) {
    let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
    bar.addEventListener('pointerdown', (e) => {
      if (rmMode !== 'float' || (e.target.closest && e.target.closest('button'))) return;
      const r = rm.getBoundingClientRect(); drag = true; sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', (e) => {
      if (!drag) return;
      // y is kept relative to the part of the page you can see (--vt, --vh), so the remote stays on screen when Helm scrolls inside the Claude app
      const w = rm.offsetWidth, cs = getComputedStyle(document.documentElement);
      const vt = parseFloat(cs.getPropertyValue('--vt')) || 0, vh = parseFloat(cs.getPropertyValue('--vh')) || window.innerHeight;
      const x = Math.max(4, Math.min(window.innerWidth - w - 4, ox + e.clientX - sx));
      const y = Math.max(4, Math.min(vh - 120, oy - vt + e.clientY - sy));
      rm.style.left = x + 'px'; rm.style.right = 'auto'; rm.style.setProperty('--rmy', y + 'px');
    });
    const end = (e) => { drag = false; try { bar.releasePointerCapture(e.pointerId); } catch (x) { /* already released */ } };
    bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  }
  rmLayout();
}

// ---- agenda builder: saved setups, day / week / checkpoint presets, live edits ----
const AGL = {templates: [], plan: [], ready: false, status: ''};
const $ag = (id) => document.getElementById(id);
const agDate = () => new Date().toLocaleDateString('en-CA', {timeZone: HELM_TZ()});
const agWeek = (ds) => {
  const d = new Date(ds + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3);
  const y = d.getUTCFullYear(), j = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((d - j) / 86400000 - 3 + ((j.getUTCDay() + 6) % 7)) / 7);
  return y + '-W' + String(w).padStart(2, '0');
};
const agCp = () => { try { const rows = entRows(); return rows ? (Number(openCpOf(rows)) || 0) : 0; } catch (e) { return 0; } };
const agResolve = () => {
  const day = agDate(), wk = agWeek(day), cp = String(agCp());
  const hit = (type, key) => AGL.plan.find((p) => p.type === type && String(p.key) === key && AGL.templates.some((t) => t.id === p.tpl));
  const p = hit('day', day) || hit('week', wk) || (cp !== '0' ? hit('cp', cp) : null);
  return {day, wk, cp, plan: p || null, tpl: p ? AGL.templates.find((t) => t.id === p.tpl) : null};
};
const AG_DRAWS = ['rmnow', 'hmplan', 'hmstatus', 'aglist', 'agname', 'agtpls', 'agplan', 'agptpl', 'agtoday', 'agstatus', 'rmag', 'rmtpl', 'rmflow'];
const agRedraw = () => AG_DRAWS.forEach((n) => dash.draw(n));
const agLoadSlides = (slides, name) => {
  AG.slides = slides.map(agClean).filter(Boolean).slice(0, 40); AG.name = name; AG.sel = -1; AG.dirty = false; AG.touched = true;
  FLOW = AG.slides.map(agStep); SCR.step = -1;
  const nm = $ag('ag-name'); if (nm) nm.value = name;
  agFormShow(); rmSync(); agRedraw(); dash.draw('projection');
};
// something in the open setup changed: rebuild the flow, keep the current step, update the screen
const agChanged = () => {
  AG.dirty = true; AG.touched = true;
  FLOW = AG.slides.map(agStep);
  if (SCR.step >= FLOW.length) SCR.step = FLOW.length - 1;
  if (SCR.step >= 0 && FLOW[SCR.step]) {
    const st = FLOW[SCR.step]; SCR.scene = st.scene; SCR.slide = st.slide || null;
    if (st.msg !== undefined) SCR.msg = st.msg;
  }
  agRedraw(); rmSync(); dash.draw('projection');
  if (SCR.live && SCR.step >= 0) pjSend();
};
const agSave = async (msg) => {
  AGL.status = 'Saving…'; dash.draw('agstatus');
  try {
    const db = await claude.use('db'); if (!db) throw new Error('nodb');
    await db.doc('agenda/library').set({v: 1, templates: AGL.templates, plan: AGL.plan, at: Date.now()});
    AGL.status = msg || 'Saved.';
  } catch (e) { AGL.status = e && (e.code === 'permission_denied' || e.code === 'not_granted') ? 'Only the dashboard owner can save setups.' : 'Could not save. Check the connection and try again.'; }
  agRedraw();
};
let agHeard = false;
const agListen = async () => {
  if (agHeard) return; agHeard = true;
  try {
    const db = await claude.use('db'); if (!db) return;
    db.doc('agenda/library').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : {};
      AGL.templates = Array.isArray(d.templates) ? d.templates.filter((t) => t && typeof t.id === 'string' && Array.isArray(t.slides)).slice(0, 60) : [];
      AGL.plan = Array.isArray(d.plan) ? d.plan.filter((p) => p && ['day', 'week', 'cp'].indexOf(p.type) >= 0).slice(0, 200) : [];
      const first = !AGL.ready; AGL.ready = true;
      if (first && !AG.touched) { const r = agResolve(); if (r.tpl) { AG.slides = r.tpl.slides.map(agClean).filter(Boolean).slice(0, 40); AG.name = r.tpl.name; FLOW = AG.slides.map(agStep); AG.dirty = false; } }
      agRedraw();
    }, () => { AGL.status = 'The saved setups could not load.'; agRedraw(); });
  } catch (e) { /* no database in this view */ }
};

// the form: only the fields a slide type uses are shown
const agRead = () => {
  const g = (id) => { const e = $ag(id); return e ? String(e.value || '') : ''; };
  const kind = AG_KINDS[g('ag-kind')] ? g('ag-kind') : 'message', K = AG_KINDS[kind];
  const s = {kind, title: '', text: '', site: '', code: '', min: 0, lines: []};
  if (K.f.indexOf('title') >= 0) s.title = g('ag-title').trim();
  if (K.f.indexOf('text') >= 0) s.text = g('ag-text').trim();
  if (K.f.indexOf('lines') >= 0) s.lines = g('ag-lines').split('\n').map((x) => x.trim()).filter(Boolean);
  if (K.f.indexOf('min') >= 0) s.min = Number(g('ag-min')) || 0;
  if (K.f.indexOf('site') >= 0) { s.site = g('ag-site').trim(); s.code = g('ag-code').trim(); }
  if (kind === 'scene') s.scene = g('ag-scene');
  if (kind === 'classgame' && window.__cgRead) s.cg = window.__cgRead();
  if (kind === 'stations' && window.__stRead) s.st = window.__stRead();
  return agClean(s);
};
function agFormShow() {
  const k = $ag('ag-kind'); const K = AG_KINDS[k ? k.value : 'message'] || AG_KINDS.message;
  document.querySelectorAll('[data-agf]').forEach((r) => { r.hidden = K.f.indexOf(r.dataset.agf) < 0; });
}
const agFill = (s) => {
  const set = (id, v) => { const e = $ag(id); if (e) e.value = v === undefined || v === null ? '' : String(v); };
  if (!s) return;
  set('ag-kind', s.kind); set('ag-title', s.title); set('ag-text', s.text); set('ag-lines', (s.lines || []).join('\n'));
  set('ag-min', s.min || ''); set('ag-site', s.site); set('ag-code', s.code); set('ag-scene', s.scene || 'today');
  if (s.kind === 'classgame' && window.__cgFill) window.__cgFill(s.cg);
  if (s.kind === 'stations' && window.__stFill) window.__stFill(s.st);
  agFormShow();
};

dash.draw('aglist', (ol) => {
  if (!AG.slides.length) { ol.replaceChildren(el('li', 'gl-muted', 'No slides yet. Add the first one with the form.')); return; }
  const f = document.createDocumentFragment();
  AG.slides.forEach((s, i) => {
    const st = FLOW[i] || {label: ''};
    const li = el('li', 'gl-ag-row' + (i === AG.sel ? ' sel' : '') + (i === SCR.step ? ' now' : ''));
    const b = el('button', 'gl-ag-pick', (i + 1) + '. ' + st.label); b.type = 'button'; b.dataset.agact = 'pick'; b.dataset.i = String(i);
    const bx = el('span', 'gl-ag-btns');
    [['show', 'Show'], ['up', 'Up'], ['dn', 'Down'], ['del', 'Remove']].forEach((a) => { const x = el('button', 'gl-chip', a[1]); x.type = 'button'; x.dataset.agact = a[0]; x.dataset.i = String(i); bx.append(x); });
    li.append(b, bx); f.append(li);
  });
  ol.replaceChildren(f);
});
dash.draw('agname', (p) => { p.textContent = AG.name + (AG.dirty ? ' (edited, not saved)' : '') + ', ' + AG.slides.length + ' slides'; });
dash.draw('agstatus', (p) => { p.textContent = AGL.status; });
dash.draw('agtpls', (ul) => {
  if (!AGL.templates.length) { ul.replaceChildren(el('li', 'gl-muted', AGL.ready ? 'No saved templates yet. Build a setup, name it, and press Save as template.' : 'Loading…')); return; }
  const f = document.createDocumentFragment();
  AGL.templates.forEach((t) => {
    const li = el('li', 'gl-ag-row'), nm = el('span', 'gl-ag-pick', t.name + ' (' + t.slides.length + ' slides)'), bx = el('span', 'gl-ag-btns');
    [['tload', 'Load'], ['tdel', 'Delete']].forEach((a) => { const x = el('button', 'gl-chip', a[1]); x.type = 'button'; x.dataset.agact = a[0]; x.dataset.id = t.id; bx.append(x); });
    li.append(nm, bx); f.append(li);
  });
  ul.replaceChildren(f);
});
const agPlanLabel = (p) => (p.type === 'day' ? 'Day ' + p.key : p.type === 'week' ? 'Week ' + p.key : 'Checkpoint ' + p.key);
dash.draw('agplan', (ul) => {
  if (!AGL.plan.length) { ul.replaceChildren(el('li', 'gl-muted', 'Nothing set yet. A day beats a week, and a week beats a checkpoint.')); return; }
  const f = document.createDocumentFragment();
  AGL.plan.forEach((p, i) => {
    const t = AGL.templates.find((x) => x.id === p.tpl);
    const li = el('li', 'gl-ag-row'), nm = el('span', 'gl-ag-pick', agPlanLabel(p) + ': ' + (t ? t.name : 'template was deleted')), bx = el('span', 'gl-ag-btns');
    const x = el('button', 'gl-chip', 'Remove'); x.type = 'button'; x.dataset.agact = 'pdel'; x.dataset.i = String(i); bx.append(x);
    li.append(nm, bx); f.append(li);
  });
  ul.replaceChildren(f);
});
dash.draw('agptpl', (sel) => {
  const keep = sel.value, f = document.createDocumentFragment();
  AGL.templates.forEach((t) => { const o = el('option', '', t.name); o.value = t.id; f.append(o); });
  sel.replaceChildren(f);
  if (keep && AGL.templates.some((t) => t.id === keep)) sel.value = keep;
});
dash.draw('agtoday', (p) => {
  const r = agResolve();
  const wd = new Date(r.day + 'T00:00:00Z').toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
  const how = r.plan ? (r.plan.type === 'day' ? 'set for this day' : r.plan.type === 'week' ? 'set for this week' : 'set for this checkpoint') : '';
  p.textContent = wd + ', week ' + r.wk.slice(-2) + (r.cp !== '0' ? ', checkpoint ' + r.cp : '') + '. ' + (r.tpl ? 'Today\'s setup is ' + r.tpl.name + ' (' + how + '). ' : 'No setup is set for today. ') + 'On the remote now: ' + AG.name + (AG.dirty ? ' (edited)' : '') + '.';
});
dash.draw('rmag', (p) => { p.textContent = AG.name + (AG.dirty ? ' (edited)' : '') + ', ' + FLOW.length + ' slides'; });
dash.draw('rmtpl', (s) => {
  const f = document.createDocumentFragment();
  const r = agResolve();
  if (r.tpl) { const x = el('button', 'gl-chip pri', 'Today: ' + r.tpl.name); x.type = 'button'; x.dataset.agact = 'today'; f.append(x); }
  AGL.templates.slice(0, 12).forEach((t) => { const x = el('button', 'gl-chip', t.name); x.type = 'button'; x.dataset.agact = 'tload'; x.dataset.id = t.id; f.append(x); });
  if (!f.childNodes.length) f.append(el('span', 'gl-muted', AGL.ready ? 'No saved setups yet. Build one on the Agenda page.' : '—'));
  s.replaceChildren(f);
});

// clicks on anything the drawings made
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('[data-agact]') : null; if (!b) return;
  const a = b.dataset.agact, i = Number(b.dataset.i), id = b.dataset.id;
  if (a === 'pick') { AG.sel = i; agFill(AG.slides[i]); agRedraw(); }
  else if (a === 'show') { goStep(i); agRedraw(); }
  else if (a === 'up' && i > 0) { const t = AG.slides[i]; AG.slides[i] = AG.slides[i - 1]; AG.slides[i - 1] = t; if (SCR.step === i) SCR.step = i - 1; else if (SCR.step === i - 1) SCR.step = i; if (AG.sel === i) AG.sel = i - 1; agChanged(); }
  else if (a === 'dn' && i < AG.slides.length - 1) { const t = AG.slides[i]; AG.slides[i] = AG.slides[i + 1]; AG.slides[i + 1] = t; if (SCR.step === i) SCR.step = i + 1; else if (SCR.step === i + 1) SCR.step = i; if (AG.sel === i) AG.sel = i + 1; agChanged(); }
  else if (a === 'del' && AG.slides[i]) { AG.slides.splice(i, 1); if (SCR.step === i) SCR.step = -1; else if (SCR.step > i) SCR.step -= 1; AG.sel = -1; agChanged(); }
  else if (a === 'tload') { const t = AGL.templates.find((x) => x.id === id); if (t) { agLoadSlides(t.slides, t.name); AGL.status = 'Loaded ' + t.name + '.'; agRedraw(); } }
  else if (a === 'today') { const r = agResolve(); if (r.tpl) { agLoadSlides(r.tpl.slides, r.tpl.name); AGL.status = 'Loaded today\'s setup: ' + r.tpl.name + '.'; agRedraw(); } }
  else if (a === 'tdel') { AGL.templates = AGL.templates.filter((x) => x.id !== id); AGL.plan = AGL.plan.filter((p) => p.tpl !== id); agSave('Template deleted.'); }
  else if (a === 'pdel') { AGL.plan.splice(i, 1); agSave('Removed.'); }
});
{
  const on = (id, fn, ev) => { const b = $ag(id); if (b) b.addEventListener(ev || 'click', fn); };
  on('ag-kind', agFormShow, 'change');
  on('ag-add', () => { const s = agRead(); if (!s) return; if (AG.slides.length >= 40) { AGL.status = 'A setup holds up to 40 slides.'; dash.draw('agstatus'); return; } AG.slides.push(s); AG.sel = AG.slides.length - 1; agChanged(); });
  on('ag-upd', () => {
    if (AG.sel < 0 || !AG.slides[AG.sel]) { AGL.status = 'Pick a slide from the list first.'; dash.draw('agstatus'); return; }
    const s = agRead(); if (!s) return; AG.slides[AG.sel] = s; AGL.status = 'Slide updated' + (SCR.step === AG.sel ? ' and sent to the screen.' : '.'); agChanged();
  });
  on('ag-save', () => {
    const nm = $ag('ag-name'); const name = ((nm && nm.value.trim()) || AG.name).slice(0, 60);
    const old = AGL.templates.find((t) => t.name === name);
    const rec = {id: old ? old.id : 't' + Date.now().toString(36), name, slides: AG.slides.map(agClean).filter(Boolean), at: Date.now()};
    if (old) AGL.templates = AGL.templates.map((t) => t.id === old.id ? rec : t); else AGL.templates = AGL.templates.concat([rec]).slice(0, 60);
    AG.name = name; AG.dirty = false; agSave('Saved template ' + name + '.');
  });
  on('ag-new', () => agLoadSlides([], 'New setup'));
  on('ag-default', () => agLoadSlides(AG_DEFAULT, 'Default session'));
  on('ag-loadtoday', () => { const r = agResolve(); if (r.tpl) { agLoadSlides(r.tpl.slides, r.tpl.name); AGL.status = 'Loaded today\'s setup: ' + r.tpl.name + '.'; } else AGL.status = 'No setup is set for today yet.'; agRedraw(); });
  on('gl-rm-today', () => { const r = agResolve(); if (r.tpl) { agLoadSlides(r.tpl.slides, r.tpl.name); AGL.status = 'Loaded today\'s setup: ' + r.tpl.name + '.'; } else AGL.status = 'No setup is set for today yet.'; agRedraw(); });
  on('ag-ptype', () => {
    const t = $ag('ag-ptype') ? $ag('ag-ptype').value : 'day';
    document.querySelectorAll('[data-agk]').forEach((r) => { r.hidden = r.dataset.agk !== t; });
  }, 'change');
  on('ag-pset', () => {
    const t = $ag('ag-ptype') ? $ag('ag-ptype').value : 'day';
    const key = t === 'day' ? ($ag('ag-pday') || {}).value : t === 'week' ? ($ag('ag-pweek') || {}).value : ($ag('ag-pcp') || {}).value;
    const tpl = ($ag('ag-ptpl') || {}).value;
    if (!key || !tpl) { AGL.status = 'Pick a ' + (t === 'cp' ? 'checkpoint' : t) + ' and a saved template first.'; dash.draw('agstatus'); return; }
    AGL.plan = AGL.plan.filter((p) => !(p.type === t && String(p.key) === String(key))).concat([{type: t, key: String(key), tpl}]).slice(0, 200);
    agSave('Set ' + agPlanLabel({type: t, key}) + '.');
  });
  // sound
  document.querySelectorAll('[data-snd]').forEach((b) => b.addEventListener('click', () => { SND.on = !SND.on; if (SND.on) { sndCtx(); sfx('chime'); } sndSync(); }));
  const vol = $ag('gl-rm-vol'); if (vol) vol.addEventListener('input', () => { MUSC.vol = Math.max(0, Math.min(100, Number(vol.value) || 0)); SND.vol = MUSC.vol / 100; audSend(); musSync(); });
  on('gl-rm-test', () => { if (!SND.on) { SND.on = true; sndCtx(); sndSync(); } sfx('alarm'); });
  const rl = $ag('gl-rm-rail'); if (rl) rl.addEventListener('change', () => { SCR.rail = rl.checked; rmTouch(); });
  agFormShow(); sndSync();
}

// ---- home page: a student safe start, remote sizes, keys ----
const hmStart = (here) => {
  if (CAN_EDIT) {
    const r = agResolve();
    if (r.tpl && !AG.dirty) agLoadSlides(r.tpl.slides, r.tpl.name);
    SCR.live = true; SCR.rail = true;
    goStep(0);
    LIVE = pjNorm(pjPayload(), true);
    dash.draw('hmstatus');
  }
  if (here) pjFollow(true, true); else { rmMode = 'float'; rmLayout(); }
};
const hmEnd = () => {
  if (!CAN_EDIT) return;
  SCR.off = true; SCR.step = -1; SCR.scene = 'message'; SCR.msg = 'Session complete. Thank you.'; SCR.end = 0;
  rmSync(); rmRedraw(); pjSend();
};
const SCN_NAME = {overview: 'Class overview', today: 'Today, live', pace: 'Pace', sessions: 'Sessions', grades: 'Class grade', shout: 'Shout-outs', board: 'Class leaderboard', countdown: 'Due countdown', timer: 'Timer', message: 'Message', breathe: 'Breathe', pause: 'Eyes up', slide: 'Slide', work: 'Student work, name hidden'};
dash.draw('hmstatus', (box) => {
  const L = LIVE, live = !!(L && !L.off && L.at && Date.now() - L.at < 4 * 3600000);
  const dot = el('i', 'gl-hm-dot' + (live ? ' on' : ''));
  const w = el('div', 'gl-hm-tx');
  w.append(el('b', 'gl-hm-t', live ? 'Session live' : 'No session running'));
  let d;
  if (live) d = 'Class ' + L.cls + ', ' + (L.step >= 0 ? 'step ' + (L.step + 1) + (FLOW.length ? ' of ' + FLOW.length : '') + ', ' : '') + (SCN_NAME[L.scene] || L.scene) + '. Updated ' + clk(L.at) + '.' + (SCR.follow ? ' This screen is the class screen.' : '');
  else d = 'Pick a class, then press Project here on the room computer, or Start session to run it from the remote.';
  w.append(el('span', 'gl-muted', d));
  box.replaceChildren(dot, w);
});
dash.draw('hmplan', (p) => {
  const r = agResolve();
  p.textContent = r.tpl ? 'Today\'s setup: ' + r.tpl.name + ', ' + r.tpl.slides.length + ' steps.' : 'No setup is planned for today, so the ' + FLOW.length + ' step default session will run. Plan one on the Agenda page.';
});
dash.draw('hmstats', (box) => {
  const c = rowsOf('classes');
  if (!c) { box.replaceChildren(el('p', 'gl-msg', failed('classes') ? 'The summary could not load.' : '—')); return; }
  const a = c.find((r) => r['class'] === 'All'); if (!a) { box.replaceChildren(el('p', 'gl-msg', '—')); return; }
  const w = 'class=All', cp = agCp();
  const tile = (v, k, src, field) => { const t = el('div', 'gl-tile'); const vv = el('span', 'v', String(v)); if (src) mk(vv, src, field, w); t.append(vv, el('span', 'k', k)); return t; };
  const g = el('div', 'gl-tiles');
  g.append(tile(a.students, 'Students', 'classes', 'students'), tile(a.avg, 'Average posted grade', 'classes', 'avg'), tile(a.upper, 'Proficient or Advanced', 'classes', 'upper'));
  if (cp) g.append(tile('CP' + cp, DG && DG.due ? 'Open checkpoint, due ' + fmtBkk(DG.due) : 'Open checkpoint'));
  box.replaceChildren(g);
});
dash.draw('rmnow', (p) => {
  const f = SCR.step >= 0 && FLOW[SCR.step] ? FLOW[SCR.step] : null;
  const nxt = FLOW[SCR.step + 1] || null;
  const on = SCR.send === 'ok' && !SCR.off;
  const w = el('div', '');
  w.append(el('div', 'gl-rm-now-t', SCR.scene === 'work' && !SCR.off ? 'Student work on screen' + (calNamed() ? ', a name is showing' : ', names hidden') : (f ? f.label : (SCR.off ? 'Session ended' : (window.__rxLbl && window.__rxLbl[SCR.scene] ? window.__rxLbl[SCR.scene] + ' on screen' : 'Not started')))));
  w.append(el('div', 'gl-rm-now-s', (f ? 'Step ' + (SCR.step + 1) + ' of ' + FLOW.length : FLOW.length + ' steps ready') + ', class ' + SCR.cls + (nxt ? '. Next: ' + nxt.label : '')));
  p.replaceChildren(el('i', 'gl-rm-dot' + (on ? ' on' : '')), w);
});
{
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); };
  on('gl-hm-here', () => hmStart(true));
  on('gl-hm-start', () => hmStart(false));
  on('gl-hm-remote', () => { rmMode = 'float'; rmLayout(); });
  on('gl-hm-end', hmEnd);
  document.querySelectorAll('[data-hm-class]').forEach((b) => b.addEventListener('click', () => {
    SCR.cls = b.dataset.hmClass; dash.setParams({pjClass: SCR.cls}); rmSync(); rmRedraw();
    if (SCR.live && !SCR.off) pjSend();
  }));
  on('gl-rm-music', () => { MUSC.on = !MUSC.on; musUi(); audSend(); musSync(); });
  // remote size and the advanced switch, remembered on this device
  const RMS = {size: 'm', adv: false};
  try {
    const sv = localStorage.getItem('glRm');
    if (sv) { const o = JSON.parse(sv); if (o.size === 's' || o.size === 'm' || o.size === 'l') RMS.size = o.size; RMS.adv = !!o.adv; }
    else if (window.matchMedia && matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) >= 700) RMS.size = 'l';
  } catch (e) { /* no storage in this view */ }
  const rmUi = () => {
    const rm = document.getElementById('gl-remote'); if (!rm) return;
    ['s', 'm', 'l'].forEach((k) => rm.classList.toggle('rm-' + k, RMS.size === k));
    rm.classList.toggle('rm-adv', RMS.adv);
    document.querySelectorAll('[data-rm-size]').forEach((b) => { const o = b.dataset.rmSize === RMS.size; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o ? 'true' : 'false'); });
    const ab = document.getElementById('gl-rm-adv');
    if (ab) { ab.setAttribute('aria-pressed', RMS.adv ? 'true' : 'false'); const a = ab.querySelector('.rm-a'), c = ab.querySelector('.rm-b'); if (a) a.hidden = RMS.adv; if (c) c.hidden = !RMS.adv; }
  };
  const rmSave = () => { try { localStorage.setItem('glRm', JSON.stringify(RMS)); } catch (e) { /* not saved */ } };
  document.querySelectorAll('[data-rm-size]').forEach((b) => b.addEventListener('click', () => { RMS.size = b.dataset.rmSize; rmUi(); rmSave(); }));
  on('gl-rm-adv', () => { RMS.adv = !RMS.adv; rmUi(); rmSave(); });
  rmUi();
  // keys: next and back from the keyboard while the remote is open
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const rm = document.getElementById('gl-remote');
    if (!rm || rm.hidden || SCR.follow || !CAN_EDIT) return;
    const t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable],[role=tablist]')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { stepFlow(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { stepFlow(-1); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') { tmPlus(); e.preventDefault(); }
    else if (e.key === '-' || e.key === '_') { if (window.__tmMinus) window.__tmMinus(); e.preventDefault(); }
  });
}

dash.draw('rmflow', (p) => {
  p.textContent = SCR.step >= 0 ? 'Step ' + (SCR.step + 1) + ' of ' + FLOW.length + ': ' + FLOW[SCR.step].label : FLOW.length + ' steps ready: ' + FLOW.map((x) => x.label).join(', ') + '.';
});
dash.draw('rmscreens', (p) => {
  const frag = document.createDocumentFragment();
  const chip = (txt, on, fn) => { const b = el('button', 'gl-chip' + (on ? ' on' : ''), txt); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.addEventListener('click', fn); return b; };
  const row = (...k) => { const d = el('div', 'gl-rm-sub'); d.append(...k); return d; };
  const touch = () => { SCR.openMsg = ''; rmTouch(); };
  // mode
  frag.append(row(
    chip('Same on every screen', SCR.mode === 'same', () => { SCR.mode = 'same'; touch(); }),
    chip('Different on each screen', SCR.mode === 'each', () => {
      SCR.mode = 'each';
      if (!Object.keys(SCR.per).length) { const dflt = ['', 'today', 'board', 'pace', 'shout', 'grades']; for (let i = 2; i <= PJ_SCR_MAX; i++) SCR.per[i] = {scene: dflt[i - 1], cls: ''}; }
      touch();
    }),
    chip('One wide picture', SCR.mode === 'wall', () => { SCR.mode = 'wall'; touch(); })
  ));
  const tiles = SCR.mode === 'wall' ? SCR.wall.c * SCR.wall.r : SCR.n;
  if (SCR.mode === 'wall') {
    const L = [[2, 1, '2 across'], [3, 1, '3 across'], [1, 2, '2 stacked'], [2, 2, '2 by 2'], [3, 2, '3 by 2']];
    frag.append(row(el('span', 'gl-muted', 'Layout'), ...L.map((x) => chip(x[2], SCR.wall.c === x[0] && SCR.wall.r === x[1], () => { SCR.wall = {c: x[0], r: x[1], z: SCR.wall.z}; touch(); }))));
    frag.append(row(el('span', 'gl-muted', 'Text size'), ...[[1, 'Normal'], [1.5, 'Larger'], [2, 'Largest']].map((x) => chip(x[1], SCR.wall.z === x[0], () => { SCR.wall = {c: SCR.wall.c, r: SCR.wall.r, z: x[0]}; touch(); }))));
    frag.append(el('p', 'gl-muted', 'Screens fill left to right, then top to bottom. Screen 1 is top left. Each screen draws the same scene and shows only its own part.'));
  } else {
    frag.append(row(el('span', 'gl-muted', 'How many'), ...[2, 3, 4, 5, 6].map((k) => chip(String(k), SCR.n === k, () => { SCR.n = k; touch(); }))));
  }
  if (SCR.mode === 'each') {
    for (let i = 1; i <= SCR.n; i++) {
      const o = SCR.per[i] || {scene: '', cls: ''};
      const s1 = el('select', 'gl-rm-in'); s1.setAttribute('aria-label', 'Scene for screen ' + i);
      const first = el('option', '', i === 1 ? 'Main (what the remote sends)' : 'Same as main'); first.value = ''; s1.append(first);
      PJ_PER.forEach((k) => { const op = el('option', '', PJ_PER_LBL[k]); op.value = k; if (o.scene === k) op.selected = true; s1.append(op); });
      const s2 = el('select', 'gl-rm-in'); s2.setAttribute('aria-label', 'Class for screen ' + i);
      const c0 = el('option', '', 'Main class'); c0.value = ''; s2.append(c0);
      PJ_CLASSES.forEach((k) => { const op = el('option', '', 'Class ' + k); op.value = k; if (o.cls === k) op.selected = true; s2.append(op); });
      const upd = () => { SCR.per[i] = {scene: s1.value, cls: s2.value}; touch(); };
      s1.addEventListener('change', upd); s2.addEventListener('change', upd);
      const lab = el('span', 'gl-rm-sl', 'Screen ' + i);
      frag.append(row(lab, s1, s2));
    }
    frag.append(el('p', 'gl-muted', 'Timer, Breathe and Message use the main time and words. Pick a class on a screen to show another class there.'));
  }
  // links per screen, with who is connected
  const links = [el('span', 'gl-muted', 'Open')];
  for (let i = 1; i <= tiles; i++) {
    const a = el('a', 'gl-chip', 'Screen ' + i); a.href = PJ_SELF + '#screen-' + i; a.target = '_blank'; a.rel = 'noopener';
    const pr = SCR.peers[i];
    if (pr) { a.classList.add('on'); a.title = 'Connected' + (pr.w ? ', ' + pr.w + ' by ' + pr.h : ''); a.textContent = 'Screen ' + i + ' ✓'; }
    else a.title = 'Not connected yet. Open this link on that display.';
    links.push(a);
  }
  frag.append(row(...links));
  const ob = el('button', 'gl-btn q', 'Open a window on every monitor here'); ob.type = 'button'; ob.addEventListener('click', pjOpenAll);
  frag.append(row(ob, el('span', 'gl-muted', SCR.openMsg || 'Allow window placement if the browser asks.')));
  frag.append(el('p', 'gl-muted', 'On another device, open the same link and add #screen-2 (or the number you want) to the end. Tap that screen once, then Tap for full screen. A tick means that screen is connected.'));
  p.replaceChildren(frag);
});
dash.draw('rmstatus', (p) => {
  let t;
  if (SCR.follow) t = LIVE ? (SCR.me ? 'Screen ' + SCR.me + '. ' : '') + (LIVE.mode !== 'same' && !SCR.me ? 'Pick this screen\'s number below. ' : '') + 'Following your teacher. Last update ' + clk(LIVE.at) + '.' : (SCR.link === 'none' ? 'The live link is not available in this view.' : 'Connected. Waiting for the first send.');
  else if (SCR.send === 'sending') t = 'Sending…';
  else if (SCR.send === 'ok') t = 'Sent at ' + clk(SCR.sentAt) + '. The screen updates within a second, or within half a minute if the live link is slow.';
  else if (SCR.send === 'denied') t = 'Only the dashboard owner can send to the screen.';
  else if (SCR.send === 'err') t = 'Could not send. Check the connection and try again.';
  else t = 'Nothing sent yet. What you see below is a preview. Press Send to screen to push it.';
  p.textContent = t;
});
// ----- Growth Log portal link -----
// The portal (Apps Script plus a Sheet) keeps two tabs for this page. Live: counts per class, no names, written by the portal.
// Runs: one row per class, the clock the students follow. This page reads Live and Runs, and writes only the Runs row.
// v34: Helm reads and writes the SCHOOL Sheet itself through the teacher's Composio Google Sheets connection.
// The Google Sheets connector plus a pasted feed link is the fallback when Composio is not connected in the viewing app.
const GL_SCHOOL_ID = HELM_SET('growthLog.sheet'), GL_CX_ACCOUNT = HELM_SET('growthLog.connector');
const GS = {via: '', feedId: '', url: '', id: GL_SCHOOL_ID, srv: '', link: '', msg: '', names: [], busy: false, stopped: false, runs: {}, lastSig: '', lastPush: 0, at: 0, arm: '', armT: 0, tick: 0, heard: false};
const GS_ORDER = ['start', 'build1', 'mid', 'build2', 'end'];
// v42 (8 Dec): the Growth Log run takes the class screen when its stage changes, and moves on by itself when a stage's time is up.
// auto: localStorage helmGlAuto ('0' turns it off). prev: last stage seen per class. resume: the agenda step to go back to.
const GLS = {prev: {}, auto: (() => { try { return localStorage.getItem('helmGlAuto') !== '0'; } catch (e) { return true; } })(), tried: '', resume: -1};
const GS_LABEL = {start: 'Starting State', build1: 'Build 1', mid: 'Mid State', build2: 'Build 2', end: 'End State', idle: 'No run live', done: 'Run finished'};
const GS_STOP = ['needs_reauth', 'server_not_connected', 'not_in_manifest', 'blocked_by_policy', 'approval_required', 'not_granted', 'capability_disabled', 'capability_removed', 'consent_required', 'selection_required', 'tool_error', 'nomcp', 'nosrv', 'nofeed'];
const gsIdOf = (u) => { const s = String(u || '').trim(); const m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(s); return m ? m[1] : (/^[A-Za-z0-9_-]{30,}$/.test(s) ? s : ''); };
const gsKey = (v) => { const t = String(v === undefined || v === null ? '' : v); const m = /(\d+\.\d+)/.exec(t); return m ? m[1] : t.trim(); };
const gsNum = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const gsErr = (code, msg) => Object.assign(new Error(msg || code), {code});
const gsServer = async () => {
  const mcp = await claude.use('mcp');
  if (!mcp) throw gsErr('nomcp');
  if (!GS.srv) {
    let names = [];
    try { const lt = await mcp.listTools(); names = (lt.servers || []).map((s) => s.server); } catch (e) { /* the list is only a hint */ }
    GS.names = names;
    const cx = names.find((n) => /composio/i.test(n));
    if (cx) { GS.srv = cx; GS.via = 'cx'; GS.id = GL_SCHOOL_ID; }
    else {
      const hit = names.find((n) => /google.?sheets/i.test(n));
      if (!hit) throw gsErr('nosrv');
      GS.srv = hit; GS.via = 'gs'; GS.id = GS.feedId || '';
      if (!GS.id) throw gsErr('nofeed');
    }
  }
  return mcp;
};
// one Composio Google Sheets call as the school account; returns the tool's data object
const gsCx = async (mcp, slug, args) => {
  const r = await mcp.callTool(GS.srv, 'COMPOSIO_MULTI_EXECUTE_TOOL', {tools: [{tool_slug: slug, account: GL_CX_ACCOUNT, arguments: args}], sync_response_to_workbench: false, thought: 'Helm Growth Log console'}, {cache: false});
  let p = r && r.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
  const res = p && p.data && Array.isArray(p.data.results) ? p.data.results[0] : null;
  const resp = res && res.response;
  if (!resp || resp.successful === false || (p && p.successful === false)) throw gsErr('tool_error', String((resp && resp.error) || (res && res.error) || (p && p.error) || 'The call did not go through.'));
  return resp.data || {};
};
const gsWrite = async (range, values) => {
  const mcp = await gsServer();
  if (GS.via === 'cx') return gsCx(mcp, 'GOOGLESHEETS_VALUES_UPDATE', {spreadsheet_id: GS.id, range, values, value_input_option: 'RAW', auto_expand_sheet: false});
  return mcp.callTool(GS.srv, 'update_values', {spreadsheetId: GS.id, range, values}, {cache: false});
};
const gsRead = async (range) => {
  const mcp = await gsServer();
  if (GS.via === 'cx') {
    const get = async (rg) => { const d = await gsCx(mcp, 'GOOGLESHEETS_BATCH_GET', {spreadsheet_id: GS.id, ranges: [rg], valueRenderOption: 'UNFORMATTED_VALUE'}); const vr = Array.isArray(d.valueRanges) ? d.valueRanges[0] : null; return vr && Array.isArray(vr.values) ? vr.values : []; };
    // Composio refuses a range past the tab's grid; clamp it to the size it reports (remembered per tab) and read again
    const p = /^(.+)!([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(range);
    const toN = (s) => s.split('').reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0);
    const toL = (n) => { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
    const clampTo = (mr, mc) => (toN(p[2]) > mc || Number(p[3]) > mr ? null : p[1] + '!' + p[2] + p[3] + ':' + toL(Math.min(toN(p[4]), mc)) + Math.min(Number(p[5]), mr));
    if (!GS.grid || Date.now() - (GS.gridAt || 0) > 600000) { GS.grid = {}; GS.gridAt = Date.now(); } // tabs grow, so look again every 10 min
    const g = p && GS.grid[p[1]];
    const first = g ? clampTo(g[0], g[1]) : range;
    if (first === null) return [];
    try { return await get(first); }
    catch (e) {
      const m = /Max rows:\s*(\d+),\s*max columns:\s*(\d+)/i.exec(String(e && e.message || ''));
      if (!m || !p) throw e;
      GS.grid[p[1]] = [Number(m[1]), Number(m[2])];
      const rg = clampTo(Number(m[1]), Number(m[2]));
      return rg === null ? [] : get(rg);
    }
  }
  const r = await mcp.callTool(GS.srv, 'get_values', {spreadsheetId: GS.id, range}, {cache: false});
  let p = r && r.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = null; } }
  const v = p && Array.isArray(p.values) ? p.values : (Array.isArray(p) ? p : []);
  return v;
};
const gsObj = (head, row) => { const o = {}; (head || []).forEach((h, i) => { o[String(h)] = row ? row[i] : ''; }); return o; };
const gsFail = (e) => {
  const c = e && e.code; GS.link = 'err';
  if (GS_STOP.indexOf(c) >= 0) GS.stopped = true;
  GS.msg = c === 'needs_reauth' ? 'Reconnect Google Sheets in claude.ai, Settings, Connectors.'
    : (c === 'server_not_connected' || c === 'nosrv') ? 'Allow the Composio connector for this page (it reaches the school Sheet), or add the Google Sheets connector in claude.ai, Settings, Connectors. Connected here: ' + (GS.names.length ? GS.names.join(', ') : 'none') + '.'
    : (c === 'not_in_manifest' || c === 'consent_required' || c === 'approval_required') ? 'Allow the Google Sheets connector for this page, then press Try again.'
    : c === 'blocked_by_policy' ? 'Your organization blocks the Google Sheets connector tool.'
    : c === 'nofeed' ? 'Connect Google Sheets in Composio as the school account, or paste the feed Sheet link.'
    : (c === 'tool_error' && GS.via === 'cx') ? 'The school Sheet said no: ' + String(e.message || '').slice(0, 140) + ' Check the Composio Google Sheets connection for the school account, then press Try again.'
    : c === 'tool_error' ? 'Google Sheets said no: ' + String(e.message || '').slice(0, 140) + ' Share the Growth Log Sheet with the Google account connected here, then press Try again.'
    : (c === 'nomcp' || c === 'not_granted' || c === 'capability_disabled') ? 'This view cannot reach Google Sheets. Open Helm in the Claude app.'
    : c === 'norow' ? 'That class has no row in the Runs tab. In the portal host console, import the roster first.'
    : c === 'layout' ? 'The Runs tab does not look like the portal\'s. Check the Sheet link.'
    : c === 'live' ? 'A run is already live for this class.'
    : c === 'notlive' ? 'Start a run first.'
    : c === 'notbuild' ? 'Add time during a build block.'
    : 'The Sheet could not be reached. Trying again.';
};
const gsPush = async (doc) => {
  try { const db = await claude.use('db'); if (db) await db.doc('live/today').set(doc); GS.lastPush = Date.now(); } catch (e) { /* the screen on this device still updates */ }
};
// the live run takes the class screen when the stage of the class on screen changes (start, next stage, back, end, finished)
const glTake = (classes) => {
  const L = classes[SCR.cls]; if (!L) return;
  const key = L.phase + '|' + (L.phase === 'idle' ? '' : L.phaseEndsAt);
  const was = GLS.prev[SCR.cls]; GLS.prev[SCR.cls] = key;
  if (was === undefined || was === key || L.phase === 'idle' || !CAN_EDIT) return;
  if (SCR.scene === 'glrun') return; // already showing: the screen follows the run by itself
  const cur = SCR.step >= 0 && FLOW[SCR.step];
  if (!(cur && cur.gl)) { if (SCR.step >= 0) GLS.resume = SCR.step; SCR.step = -1; }
  SCR.scene = 'glrun'; SCR.off = false; rmSync(); rmRedraw(); pjSend();
};
// a stage whose time is up moves on by itself (not the End State: you close the run). Next in the Run tab still works any time.
setInterval(() => {
  if (!GLS.auto || !CAN_EDIT || !GS.id || GS.busy || document.hidden) return;
  const r = GS.runs && GS.runs[SCR.cls];
  if (!r || String(r.status) !== 'live' || !r.runId) return;
  const ph = String(r.phase), ends = gsNum(r.phaseEndsAt);
  if (['start', 'build1', 'mid', 'build2'].indexOf(ph) < 0 || !ends || Date.now() < ends + 2000) return;
  const key = r.runId + ph + ends; if (GLS.tried === key) return; GLS.tried = key;
  gsOp('auto', {phase: ph, ends});
}, 1000);
const gsPoll = async () => {
  if (!GS.id || GS.stopped || GS.busy || document.hidden || !CAN_EDIT) return;
  GS.busy = true;
  try {
    const lv = await gsRead('Live!A1:J40');
    const rn = await gsRead('Runs!A1:L40');
    const lh = lv[0] || [], rh = rn[0] || [];
    const runBy = {};
    rn.slice(1).forEach((r) => { const o = gsObj(rh, r); const k = gsKey(o['class']); if (k) runBy[k] = o; });
    GS.runs = runBy;
    const classes = {};
    lv.slice(1).forEach((r) => {
      const o = gsObj(lh, r); const k = gsKey(o.courseName); if (!k) return;
      const run = runBy[k]; const isLive = !!(run && String(run.status) === 'live' && run.runId);
      const same = isLive && String(o.runId) === String(run.runId);
      classes[k] = {enrolled: gsNum(o.enrolled), started: same ? gsNum(o.started) : 0, mid: same ? gsNum(o.mid) : 0, ended: same ? gsNum(o.ended) : 0,
        phase: isLive ? String(run.phase) : 'idle', phaseEndsAt: isLive ? gsNum(run.phaseEndsAt) : 0,
        join: isLive ? joinCodeOf(run.runId) : '', plus: isLive ? gsNum(run.plusMinutes) : 0, blk: gsNum(run.blockMinutes)};
    });
    GS.link = 'ok'; GS.msg = ''; GS.at = Date.now();
    glTake(classes);
    const doc = {updatedAt: Date.now(), classes, mins: GS.mins || {}};
    TD.doc = tdNorm(doc); TD.link = 'ok';
    if (PJ_SHOWN === 'today' || PJ_SHOWN === 'glrun') dash.draw('projection');
    const sig = JSON.stringify(classes);
    if (sig !== GS.lastSig || Date.now() - GS.lastPush > 60000) { GS.lastSig = sig; gsPush(doc); }
  } catch (e) { gsFail(e); }
  GS.busy = false; dash.draw('rmrun');
};
// Multi-class runs (Student Dashboard thread, 3 Dec): Start writes one shared runId into every picked class's Runs row,
// so all picked classes follow one clock and one join code. Students outside those classes cannot join (the portal checks the class).
// While live, every control applies to all classes that share the current class's runId.
GS.pick = GS.pick || [];
const gsBatchKeys = (k) => {
  const run = GS.runs[k];
  if (run && String(run.status) === 'live' && run.runId) return Object.keys(GS.runs).filter((x) => { const r = GS.runs[x]; return r && String(r.status) === 'live' && String(r.runId) === String(run.runId); }).sort();
  const t = GS_ALWAYS && GS_ALWAYS !== k && GS.runs[GS_ALWAYS] ? [GS_ALWAYS] : [];
  return [k].concat(GS.pick.filter((x) => x !== k && x !== GS_ALWAYS), t).sort();
};
// the Test class joins every run, so the Student view (signed in as the Test student) follows the phases
const GS_ALWAYS = 'Test';
const gsOp = async (op, exp) => {
  if (!CAN_EDIT || !GS.id || GS.busy) return;
  const auto = op === 'auto'; if (auto) op = 'next';
  const armKey = op + gsBatchKeys(SCR.cls).join(',');
  if ((op === 'end' || op === 'close') && GS.arm !== armKey) { GS.arm = armKey; GS.armT = Date.now() + 4000; dash.draw('rmrun'); setTimeout(() => { if (GS.armT <= Date.now()) { GS.arm = ''; dash.draw('rmrun'); } }, 4200); return; }
  GS.arm = ''; GS.busy = true; GS.msg = ''; dash.draw('rmrun');
  const k = SCR.cls;
  try {
    const rows = await gsRead('Runs!A1:L40');
    const head = rows[0] || [];
    if (String(head[2]) !== 'status' || String(head[11]) !== 'by') throw gsErr('layout');
    const rowAt = {};
    for (let i = 1; i < rows.length; i++) { const kk = gsKey((rows[i] || [])[0]); if (kk && !rowAt[kk]) rowAt[kk] = i + 1; }
    if (!rowAt[k]) throw gsErr('norow');
    const base = gsObj(head, rows[rowAt[k] - 1]);
    const baseLive = String(base.status) === 'live' && base.runId;
    // auto-advance moves on only from the stage it saw end, so two hosts never skip a stage
    if (auto && (!exp || String(base.phase) !== exp.phase || gsNum(base.phaseEndsAt) !== exp.ends || String(base.phase) === 'end')) { GS.busy = false; dash.draw('rmrun'); return; }
    // the classes this press moves, read fresh from the Sheet
    let keys;
    if (op === 'start') keys = [k].concat(GS.pick.filter((x) => x !== k && x !== GS_ALWAYS && rowAt[x]), GS_ALWAYS !== k && rowAt[GS_ALWAYS] ? [GS_ALWAYS] : []);
    else keys = Object.keys(rowAt).filter((x) => { const o = gsObj(head, rows[rowAt[x] - 1]); return baseLive && String(o.status) === 'live' && String(o.runId) === String(base.runId); });
    if (op !== 'start' && !keys.length) throw gsErr('notlive');
    if (op === 'start' && keys.some((x) => x !== GS_ALWAYS && String(gsObj(head, rows[rowAt[x] - 1]).status) === 'live')) throw gsErr('live'); // the Test class is taken into the new run even if it was live
    const cfg = {};
    (await gsRead('Config!A1:B80')).forEach((r) => { if (r && r[0] !== undefined) cfg[String(r[0])] = r[1]; });
    const blk = Math.max(1, Math.round((gsNum(cfg.sessionMinutes) || 30) / 2));
    const mins = (ph) => (ph === 'build1' || ph === 'build2') ? blk : (ph === 'start' ? (gsNum(cfg.runStartMin) || 3) : ph === 'mid' ? (gsNum(cfg.runMidMin) || 2) : (gsNum(cfg.runEndMin) || 3));
    GS.mins = {start: mins('start'), mid: mins('mid'), end: mins('end')};
    const now = Date.now();
    const runId = op === 'start' ? 'mc' + now.toString(36) + Math.random().toString(36).slice(2, 6) : '';
    for (const kk of keys) {
      const o = gsObj(head, rows[rowAt[kk] - 1]);
      const live = String(o.status) === 'live';
      const idx = GS_ORDER.indexOf(String(o.phase));
      const n = {status: o.status || '', runId: o.runId || '', phase: o.phase || '', phaseStartedAt: o.phaseStartedAt || '', phaseEndsAt: o.phaseEndsAt || '', plusMinutes: gsNum(o.plusMinutes), startedAt: o.startedAt || ''};
      const go = (ph) => { n.phase = ph; n.phaseStartedAt = now; n.phaseEndsAt = now + mins(ph) * 60000; };
      if (op === 'start') { n.status = 'live'; n.runId = runId; n.startedAt = now; n.plusMinutes = 0; go('start'); }
      else if (!live) continue;
      else if (op === 'next') { if (idx + 1 >= GS_ORDER.length) { n.status = 'done'; n.phase = 'done'; n.phaseEndsAt = now; } else go(GS_ORDER[idx + 1]); }
      else if (op === 'back') go(GS_ORDER[Math.max(0, idx - 1)]);
      else if (op === 'end') go('end');
      else if (op === 'close') { n.status = 'done'; n.phase = 'done'; n.phaseEndsAt = now; }
      else if (op === 'plus') {
        if (n.phase !== 'build1' && n.phase !== 'build2') throw gsErr('notbuild');
        n.plusMinutes += 5; n.phaseEndsAt = (gsNum(n.phaseEndsAt) || now) + 5 * 60000;
      }
      // Columns C to L only. The class key and course id in A and B are never touched.
      await gsWrite('Runs!C' + rowAt[kk] + ':L' + rowAt[kk], [[n.status, n.runId, n.phase, n.phaseStartedAt, n.phaseEndsAt, blk, n.plusMinutes, n.startedAt, now, 'mission control']]);
    }
    if (op === 'close') GS.pick = [];
    GS.link = 'ok';
  } catch (e) { gsFail(e); }
  GS.busy = false; dash.draw('rmrun');
  if (GS.link === 'ok') gsPoll();
};
dash.draw('rmrun', (box) => {
  const f = document.createDocumentFragment();
  const k = SCR.cls;
  if (GS.tick) { clearInterval(GS.tick); GS.tick = 0; }
  if (!CAN_EDIT) { f.append(el('p', 'gl-muted', 'Only the dashboard owner can run the class clock.')); box.replaceChildren(f); return; }
  f.append(el('span', 'gl-rm-l', 'Class run'));
  if (!GS.id) {
    const row = el('div', 'gl-rm-row');
    const inp = el('input', 'gl-rm-in'); inp.type = 'text'; inp.id = 'gl-gs-url'; inp.placeholder = 'Paste the Growth Log Sheet link'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Growth Log Sheet link');
    const sv0 = el('button', 'gl-btn q', 'Connect'); sv0.type = 'button';
    sv0.addEventListener('click', async () => {
      const id = gsIdOf(inp.value);
      if (!id) { GS.msg = 'That does not look like a Google Sheet link.'; dash.draw('rmrun'); return; }
      GS.msg = ''; GS.url = inp.value.trim(); GS.id = id; GS.stopped = false; dash.draw('rmrun');
      try { const db = await claude.use('db'); if (db) await db.doc('ops/growthlogSheet').set({url: GS.url, savedAt: Date.now()}); } catch (e) { /* kept for this visit only */ }
      gsPoll();
    });
    row.append(inp, sv0); f.append(row);
    f.append(el('p', 'gl-muted', 'Counts on the Today, live screen come from this Sheet, and the buttons here write its Runs tab. Nothing else in the Sheet is changed.'));

    if (GS.msg) f.append(el('p', 'gl-muted gl-gs-msg', GS.msg));
    box.replaceChildren(f); return;
  }
  const run = GS.runs[k]; const live = !!(run && String(run.status) === 'live' && run.runId);
  const L = TD.doc && TD.doc.classes[k];
  const ph = live ? String(run.phase) : 'idle';
  const batch = gsBatchKeys(k);
  f.append(el('b', 'gl-gs-ph', batch.join(' + ') + ' · ' + (GS_LABEL[ph] || ph)));
  if (!live) {
    // pick more classes to start together; the class on the Remote is always in
    const pk = el('div', 'gl-rm-chips gl-gs-pick'); pk.setAttribute('role', 'group'); pk.setAttribute('aria-label', 'Classes in this run');
    pk.append(el('span', 'gl-muted', 'Start in:'));
    PJ_CLASSES.forEach((c) => {
      const always = c === GS_ALWAYS && !!GS.runs[c];
      const on = c === k || always || GS.pick.indexOf(c) >= 0, busy = !always && GS.runs[c] && String(GS.runs[c].status) === 'live';
      const b = el('button', 'gl-chip' + (on ? ' on' : ''), c); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = c === k || always || !!busy; if (always) b.title = 'Always in, so the Student view follows the run'; else if (busy) b.title = c + ' already has a live run'; else if (c === k) b.title = 'The class on the Remote is always in the run';
      b.addEventListener('click', () => { GS.pick = on ? GS.pick.filter((x) => x !== c) : GS.pick.concat([c]); dash.draw('rmrun'); });
      pk.append(b);
    });
    f.append(pk);
  } else if (batch.length > 1) f.append(el('p', 'gl-muted', 'One run for ' + batch.join(', ') + '. Every button moves all of them. Only students in these classes can join.'));
  if (live && window.__joinCodeOf) f.append(el('span', 'gl-gs-join', 'Join code ' + window.__joinCodeOf(run.runId)));
  const clock = el('b', 'gl-gs-clock', ''); f.append(clock);
  const btns = el('div', 'gl-rm-row');
  const mk = (txt, op, cls, on, armed) => { const b = el('button', 'gl-btn ' + (cls || 'q'), armed ? 'Press again' : txt); b.type = 'button'; b.disabled = GS.busy || !on; b.addEventListener('click', () => gsOp(op)); return b; };
  const build = ph === 'build1' || ph === 'build2';
  if (!live) btns.append(mk(batch.length > 1 ? 'Start run for ' + batch.length + ' classes' : 'Start run', 'start', '', true));
  else btns.append(mk('Back', 'back', 'q', true), mk('Next', 'next', '', true), mk('+5 min', 'plus', 'q', build), mk('End now', 'end', 'q', true, GS.arm === 'end' + batch.join(',') && GS.armT > Date.now()), mk('Close', 'close', 'q', true, GS.arm === 'close' + batch.join(',') && GS.armT > Date.now()));
  f.append(btns);
  { const row = el('div', 'gl-rm-chips'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Run options');
    const au = el('button', 'gl-chip' + (GLS.auto ? ' on' : ''), GLS.auto ? 'Auto next: on' : 'Auto next: off'); au.type = 'button'; au.setAttribute('aria-pressed', GLS.auto ? 'true' : 'false');
    au.title = 'When a stage\'s time is up, move to the next stage by itself. The End State waits for you to close the run.';
    au.addEventListener('click', () => { GLS.auto = !GLS.auto; try { localStorage.setItem('helmGlAuto', GLS.auto ? '1' : '0'); } catch (e) { /* kept for this visit */ } dash.draw('rmrun'); });
    const sh = el('button', 'gl-chip' + (SCR.scene === 'glrun' ? ' on' : ''), 'Show on class screen'); sh.type = 'button';
    sh.addEventListener('click', () => { if (SCR.step >= 0 && !(FLOW[SCR.step] && FLOW[SCR.step].gl)) { GLS.resume = SCR.step; SCR.step = -1; } SCR.scene = 'glrun'; SCR.off = false; rmSync(); rmRedraw(); pjSend(); dash.draw('rmrun'); });
    row.append(au, sh); f.append(row); }
  const lc = window.__lcLine ? window.__lcLine(batch.filter((x) => x !== GS_ALWAYS || x === k), live ? String(run.runId) : '') : '';
  const cnt = lc || (L && L.enrolled ? 'Start ' + L.started + ' · Mid ' + L.mid + ' · End ' + L.ended + ' of ' + L.enrolled : 'No count yet for this class.');
  const st = el('p', 'gl-muted gl-gs-msg', GS.msg || (GS.link === 'ok' ? cnt + ' · checked ' + clk(GS.at) : 'Connecting to the Sheet…'));
  st.setAttribute('role', 'status'); f.append(st);
  if (GS.stopped) { const r = el('button', 'gl-chip', 'Try again'); r.type = 'button'; r.addEventListener('click', () => { GS.stopped = false; GS.msg = ''; GS.srv = ''; gsPoll(); }); f.append(r); }
  if (window.__svBtn) f.append(window.__svBtn());
  { const hc = el('button', 'gl-chip gl-rm-hostlink', 'Growth Log console'); hc.type = 'button'; hc.title = 'Live class, checks and reviews, launch settings'; hc.addEventListener('click', () => { showPage('today'); const c = document.getElementById('gl-glcon'); if (c) c.scrollIntoView({behavior: 'smooth', block: 'start'}); }); f.append(hc); }
  box.replaceChildren(f);
  const end = live ? gsNum(run.phaseEndsAt) : 0;
  const tk = () => {
    if (!document.body.contains(clock)) { clearInterval(GS.tick); GS.tick = 0; return; }
    if (!end || ph === 'idle') { clock.textContent = ''; return; }
    const sec = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    clock.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };
  tk(); GS.tick = setInterval(tk, 500);
});
const gsInit = async () => {
  if (GS.heard) return; GS.heard = true;
  try {
    const db = await claude.use('db');
    if (db) db.doc('ops/growthlogSheet').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null; const id = d ? gsIdOf(d.url) : '';
      if (id) { GS.feedId = id; GS.url = d.url; }
      if (id && GS.via === 'gs' && id !== GS.id) { GS.id = id; GS.stopped = false; gsPoll(); }
      dash.draw('rmrun');
    }, () => {});
  } catch (e) { /* the connect box still works for this visit */ }
  setInterval(gsPoll, 12000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) gsPoll(); });
};
{
  const h0 = String(location.hash || '').replace('#', '');
  rmSync(); pjChrome(); pjListen(); tdListen(); gsInit(); agListen(); audListen(); musUi(); sndSync();
  if (h0 === 'screen') setTimeout(() => pjFollow(true, false), 0);
}

const pjDraw = (box) => {
  pjClear();
  const E = pjEff();
  const sc = SCENES[E.scene] ? E.scene : 'overview';
  PJ_SHOWN = sc;
  MUS.ctx = sc === 'cgame' ? (window.__cgMus ? window.__cgMus() : 'glob') : (sc === 'timer' || (sc === 'slide' && E.end > Date.now())) ? 'build' : 'calm'; MUS.endAt = sc === 'cgame' ? 0 : (E.end || 0); MUS.hush = sc === 'breathe' && E.end > 0; musSync();
  const xk = sc + '|' + (E.cls || '') + '|' + (sc === 'slide' && E.slide ? E.slide.kind + E.slide.title + E.slide.text : (sc === 'message' ? E.msg : (sc === 'work' ? calSig(E.work) : '')));
  const moved = xk !== PJ_KEY, firstDraw = PJ_KEY === null, nowT = Date.now(); PJ_KEY = xk;
  if (moved) {
    PJ_XT = nowT; box.classList.remove('pj-in'); void box.offsetWidth; box.style.setProperty('--pj-el', '0ms'); box.classList.add('pj-in');
    setTimeout(() => { if (PJ_XT === nowT) box.classList.remove('pj-in'); }, 1000);
    if (!firstDraw) sfx(sc === 'timer' ? 'start' : 'whoosh');
  } else if (nowT - PJ_XT < 1000) box.style.setProperty('--pj-el', '-' + (nowT - PJ_XT) + 'ms');
  else box.classList.remove('pj-in');
  if (SCENES[sc].big) { pjBig(box, E, sc); return; }
  const S = SCENES[sc];
  const rows = entRows(); const pd = dash.data('posted');
  if (!rows) { box.replaceChildren(el('p', 'gl-msg', failed('entries') ? 'The entries could not load.' : '—')); return; }
  const post = pd.status === 'ok' ? pd.data : [];
  const cn = PJ_CLASSES.indexOf(E.cls) >= 0 ? E.cls : HELM_CLS()[0];
  const cp = openCpOf(rows);
  const cur = rows.filter((r) => r.kind === 'e' && r['class'] === cn && r.cp === cp);
  const prev = rows.filter((r) => r.kind === 'e' && r['class'] === cn && r.cp === cp - 1);
  const meta = rows.find((r) => r.kind === 'cp' && r['class'] === cn && r.cp === cp);
  const N = cur.length;
  const sess = cur.map((r) => slOf(r).length);
  const logged = sess.filter((x) => x > 0).length;
  const total = sess.reduce((a, b) => a + b, 0);
  const prevAvg = prev.length ? avg(prev.map((r) => slOf(r).length)) : 0;
  const goal = 3;
  const goalPct = N ? Math.round(100 * sess.reduce((a, b) => a + Math.min(b, goal), 0) / (goal * N)) : 0;
  const din = DG && DG.classDaysIn ? Math.max(1, Number(DG.classDaysIn)) : 1;
  const dleft = DG && DG.classDaysLeft !== undefined ? Number(DG.classDaysLeft) : 0;
  const proj = N ? (total / din) * (din + dleft) / N : 0;
  const cpost = post.filter((x) => x['class'] === cn);
  const frag = document.createElement('div'); frag.className = 'gl-pj sc-' + sc;
  const h = el('div', 'gl-pj-h');
  const hl = el('div', 'gl-pj-hl');
  const crestEl = document.querySelector('.gl-crest');
  if (crestEl) { const ci = el('img', 'gl-pj-crest'); ci.src = crestEl.src; ci.alt = ''; ci.setAttribute('aria-hidden', 'true'); hl.append(ci); }
  hl.append(el('h3', '', 'Class ' + cn + ', Checkpoint ' + cp));
  h.append(hl);
  let dueTxt = '';
  if (meta && meta.due) { const ms = new Date(meta.due).getTime() - Date.now(); if (ms > 0) { const d = Math.floor(ms / 86400000), hr = Math.floor((ms % 86400000) / 3600000); dueTxt = 'Due ' + fmtBkk(meta.due) + '. ' + d + ' days ' + hr + ' hours left.'; } else dueTxt = 'Due ' + fmtBkk(meta.due) + '.'; }
  h.append(el('div', 'gl-pj-due', dueTxt));
  if (S.head) frag.append(h);
  if (S.clock) {
    const dueMs = meta && meta.due ? new Date(meta.due).getTime() : 0;
    const big = el('div', 'gl-pj-big'); const c = el('div', 'gl-pj-clock sm', '—'); const nt = el('p', 'gl-pj-msgsm', '');
    big.append(el('p', 'gl-pj-msgsm', 'Checkpoint ' + cp + ' is due in'), c, nt);
    const tk = () => {
      if (!document.body.contains(c)) { pjClear(); return; }
      const ms = dueMs - Date.now();
      if (!dueMs) { c.textContent = 'No due time set'; return; }
      if (ms <= 0) { c.textContent = 'Due now'; nt.textContent = fmtBkk(meta.due); return; }
      const d = Math.floor(ms / 86400000), hh = Math.floor(ms % 86400000 / 3600000), mm = Math.floor(ms % 3600000 / 60000), ss = Math.floor(ms % 60000 / 1000);
      c.textContent = (d ? d + 'd ' : '') + hh + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
      nt.textContent = 'Due ' + fmtBkk(meta.due);
    };
    tk(); PJ_T = setInterval(tk, 1000); frag.append(big);
  }
  const stats = el('div', 'gl-pj-stats');
  const stat = (n, t) => { const d = el('div', 'gl-pj-stat'); d.append(el('b', '', String(n)), el('span', '', t)); return d; };
  stats.append(stat(logged + ' of ' + N, 'students have started a session'), stat(total, 'sessions logged by the class so far'),
    stat(N ? (total / N).toFixed(1) : '0', 'sessions each, on average (last checkpoint ended at ' + prevAvg.toFixed(1) + ')'),
    stat(proj.toFixed(1), 'sessions each by the due date at today’s pace'));
  if (S.stats) frag.append(stats);
  if (S.goal) frag.append(el('div', 'gl-pj-line', 'Class goal: everyone logs ' + goal + ' sessions. We are ' + goalPct + ' percent of the way.'));

  // ---- visuals: ring, pie, bars, line ----
  const SKY = '#4FA3E3', SKY2 = '#9CCBEE', SLATE = '#5E7388', INK = '#F4F8FC', NAVY = '#061018', RED = '#C8102E';
  const viz = el('div', 'gl-pj-viz'); const cards = {};
  const vcard = (key, title, sub) => { const c = el('div', 'gl-pj-vz'); c.append(el('h4', '', title)); const b = el('div', 'gl-pj-vzb'); c.append(b); if (sub) c.append(el('p', 'gl-pj-vzs', sub)); cards[key] = c; return b; };
  const mkSvg = (W, H, label) => sv('svg', {viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label, class: 'gl-svg gl-pj-svg', preserveAspectRatio: 'xMidYMid meet'});
  const arcPath = (cx, cy, r0, r1, a0, a1) => {
    const P = (r, a) => (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
    const big = a1 - a0 > Math.PI ? 1 : 0;
    return 'M' + P(r1, a0) + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 1 ' + P(r1, a1) + 'L' + P(r0, a1) + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + P(r0, a0) + 'Z';
  };
  const GRID = 'rgba(182,199,214,.18)';

  // 1. goal ring
  { const b = vcard('ring', 'Class goal', 'Everyone logs ' + goal + ' sessions.');
    const W = 260, H = 220, cx = 130, cy = 108, r = 80, sw = 22, C = 2 * Math.PI * r;
    const s = mkSvg(W, H, goalPct + ' percent of the way to the class goal of ' + goal + ' sessions each');
    s.append(sv('circle', {cx, cy, r, fill: 'none'}, 'stroke:' + GRID + ';stroke-width:' + sw));
    s.append(sv('circle', {cx, cy, r, fill: 'none', 'stroke-linecap': 'round', 'stroke-dasharray': C.toFixed(2), 'stroke-dashoffset': (C * (1 - Math.min(100, goalPct) / 100)).toFixed(2), transform: 'rotate(-90 ' + cx + ' ' + cy + ')', class: 'ring'}, 'stroke:' + SKY + ';stroke-width:' + sw + ';--c:' + C.toFixed(2)));
    s.append(sv('text', {x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'bigv'}, '', goalPct + '%'));
    s.append(sv('text', {x: cx, y: cy + 38, 'text-anchor': 'middle', class: 'm'}, '', 'of the way'));
    b.append(s); }

  // 2. pie: how the class is spread
  if (N) { const bk = [0, 0, 0, 0]; sess.forEach((x) => { bk[Math.min(3, x)] += 1; });
    const labs = ['Not started yet', '1 session', '2 sessions', '3 or more'], cols = [SLATE, SKY2, SKY, INK];
    const b = vcard('pie', 'Where the class is', logged + ' of ' + N + ' students have started.');
    const W = 260, H = 220, cx = 130, cy = 108, r1 = 92, r0 = 56;
    const s = mkSvg(W, H, labs.map((l, i) => bk[i] + ' ' + l).join(', '));
    let a = -Math.PI / 2;
    bk.forEach((v, i) => { if (!v) return; const da = Math.min(2 * Math.PI - 0.0001, 2 * Math.PI * v / N); s.append(sv('path', {d: arcPath(cx, cy, r0, r1, a, a + da), class: 'slice'}, 'fill:' + cols[i] + ';stroke:' + NAVY + ';stroke-width:2;animation-delay:' + (i * 0.12) + 's')); a += da; });
    s.append(sv('text', {x: cx, y: cy + 2, 'text-anchor': 'middle', class: 'bigv'}, '', String(N)));
    s.append(sv('text', {x: cx, y: cy + 34, 'text-anchor': 'middle', class: 'm'}, '', 'students'));
    b.append(s, chLeg(labs.map((l, i) => [l + ' (' + bk[i] + ')', cols[i]]))); }

  // 3. bars: average sessions per student, checkpoint by checkpoint
  { const cps = cpList(rows).filter((c) => c >= 5).sort((a, b) => a - b);
    const vals = cps.map((c) => { const rs = rows.filter((r) => r.kind === 'e' && r['class'] === cn && r.cp === c); return rs.length ? avg(rs.map((r) => slOf(r).length)) : 0; });
    const b = vcard('bars', 'Sessions each, checkpoint by checkpoint', 'The dashed cap is where today’s pace lands by the due date.');
    const W = 520, H = 240, L = 34, R = 12, T = 22, B = 30;
    const mx = Math.max(3, Math.ceil(Math.max.apply(null, vals.concat([proj]))));
    const ys = (v) => T + (mx - v) * (H - T - B) / mx; const bw = (W - L - R) / Math.max(1, cps.length);
    const s = mkSvg(W, H, 'Average sessions per student in class ' + cn + ' at each checkpoint');
    for (let t = 0; t <= mx; t += mx > 6 ? 2 : 1) { s.append(sv('line', {x1: L, x2: W - R, y1: ys(t), y2: ys(t)}, 'stroke:' + GRID + ';stroke-width:1')); s.append(sv('text', {x: L - 6, y: ys(t) + 4, 'text-anchor': 'end', class: 'm'}, '', String(t))); }
    cps.forEach((c, i) => {
      const x = L + i * bw + bw * 0.2, w = bw * 0.6, v = vals[i], isOpen = c === cp;
      s.append(sv('rect', {x, y: ys(v), width: w, height: Math.max(1, ys(0) - ys(v)), rx: 3, class: 'bar'}, 'fill:' + (isOpen ? SKY2 : SKY) + ';animation-delay:' + (i * 0.08) + 's'));
      if (isOpen && proj > v) s.append(sv('rect', {x, y: ys(proj), width: w, height: Math.max(1, ys(v) - ys(proj)), rx: 3, fill: 'none'}, 'stroke:' + INK + ';stroke-width:1.5;stroke-dasharray:4 3;opacity:.85'));
      s.append(sv('text', {x: x + w / 2, y: ys(isOpen && proj > v ? proj : v) - 6, 'text-anchor': 'middle', class: 'pv'}, '', (isOpen && proj > v ? proj : v).toFixed(1)));
      s.append(sv('text', {x: x + w / 2, y: H - 10, 'text-anchor': 'middle', class: 'm'}, '', 'CP' + c));
    });
    b.append(s); }

  // 4. line: class average growth grade
  if (cpost.length) { const keys = CPL().map((n) => 'cp' + n);
    const v = keys.map((k) => avg(cpost.map((x) => num(x[k]))));
    const b = vcard('line', 'Class average grade', 'Running growth rate, CP' + CPFIRST() + ' to CP' + CPLAST() + '.');
    const W = 520, H = 240, L = 34, R = 22, T = 24, B = 30;
    const lo = Math.max(0, Math.floor((Math.min.apply(null, v) - 10) / 10) * 10), hi = 100;
    const xs = (i) => L + 16 + i * (W - L - 16 - R) / Math.max(1, keys.length - 1), ys = (g) => T + (hi - g) * (H - T - B) / (hi - lo);
    const s = mkSvg(W, H, 'Class ' + cn + ' average grade at each checkpoint: ' + v.map((g) => g.toFixed(0)).join(', '));
    const defs = sv('defs'); const gr = sv('linearGradient', {id: 'gl-pj-grad', x1: 0, y1: 0, x2: 0, y2: 1});
    gr.append(sv('stop', {offset: '0%'}, 'stop-color:' + SKY + ';stop-opacity:.45'), sv('stop', {offset: '100%'}, 'stop-color:' + SKY + ';stop-opacity:0')); defs.append(gr); s.append(defs);
    for (let t = lo; t <= hi; t += Math.max(10, Math.round((hi - lo) / 4 / 5) * 5)) { s.append(sv('line', {x1: L, x2: W - R, y1: ys(t), y2: ys(t)}, 'stroke:' + GRID + ';stroke-width:1')); s.append(sv('text', {x: L - 6, y: ys(t) + 4, 'text-anchor': 'end', class: 'm'}, '', String(t))); }
    const pts = v.map((g, i) => xs(i).toFixed(1) + ',' + ys(g).toFixed(1));
    s.append(sv('polygon', {points: xs(0).toFixed(1) + ',' + ys(lo) + ' ' + pts.join(' ') + ' ' + xs(keys.length - 1).toFixed(1) + ',' + ys(lo), class: 'slice'}, 'fill:url(#gl-pj-grad)'));
    let len = 0; for (let i = 1; i < v.length; i++) len += Math.hypot(xs(i) - xs(i - 1), ys(v[i]) - ys(v[i - 1]));
    s.append(sv('polyline', {points: pts.join(' '), fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'ln'}, 'stroke:' + SKY + ';stroke-width:3.5;--len:' + Math.ceil(len)));
    v.forEach((g, i) => {
      s.append(sv('circle', {cx: xs(i), cy: ys(g), r: i === keys.length - 1 ? 6 : 4}, 'fill:' + (i === keys.length - 1 ? INK : NAVY) + ';stroke:' + SKY + ';stroke-width:2.5'));
      s.append(sv('text', {x: xs(i), y: ys(g) - 11, 'text-anchor': 'middle', class: 'pv'}, '', g.toFixed(0)));
      s.append(sv('text', {x: xs(i), y: H - 10, 'text-anchor': 'middle', class: 'm'}, '', 'CP' + keys[i].slice(2)));
    });
    b.append(s); }
  (S.viz || []).forEach((k) => { if (cards[k]) viz.append(cards[k]); });
  if (viz.childNodes.length) { viz.classList.add('c' + viz.childNodes.length); frag.append(viz); }
  // shout-outs, positive only
  const sh = el('div', 'gl-pj-shout');
  const mkList = (title, items) => { const d = el('div', 'gl-pj-stat'); d.append(el('b', '', title)); d.lastChild.style.fontSize = 'clamp(21px,calc(3.12 * var(--fu)),51px)'; const ul = el('ul'); items.forEach((t) => ul.append(el('li', '', t))); if (!items.length) ul.append(el('li', '', 'Be the first this checkpoint')); d.append(ul); return d; };
  const top = cur.map((r, i) => ({n: r.student, s: sess[i]})).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.n + ', ' + x.s + ' session' + (x.s === 1 ? '' : 's'));
  const climb = cpost.filter((x) => Number(x['cp' + CPLAST()]) - Number(x['cp' + CPPREV()]) > 0).sort((a, b) => (b['cp' + CPLAST()] - b['cp' + CPPREV()]) - (a['cp' + CPLAST()] - a['cp' + CPPREV()])).slice(0, 3).map((x) => x.student + ' climbed ' + Math.round(x['cp' + CPLAST()] - x['cp' + CPPREV()]) + ' points last checkpoint');
  const steady = cpost.filter((x) => Number(x.sessions) >= 15).sort((a, b) => b.sessions - a.sessions).slice(0, 3).map((x) => x.student + ', ' + x.sessions + ' sessions since CP' + CPFIRST());
  sh.append(mkList('Most sessions this checkpoint', top), mkList('Biggest climbs', climb), mkList('Steady all season', steady));
  if (S.shout) frag.append(sh);
  const cavg = cpost.length ? avg(cpost.map((x) => Number(x.summative))) : 0;
  if (S.avg) frag.append(el('div', 'gl-pj-line', cpost.length ? 'Class average for the Growth Log summative: ' + cavg.toFixed(1) + '.' : ''));
  const rl2 = pjRailEl(E); if (rl2) frag.append(rl2);
  box.replaceChildren(frag);
};
// the 16:9 frame: shrink any scene that is taller or wider than the frame so nothing is cut off on any display
const pjFit169 = (box) => {
  const root = document.querySelector('.gl'), stage = document.getElementById('gl-proj');
  const old = box.querySelector(':scope > .pj-fit');
  if (old) { const inn = old.firstChild; while (inn && inn.firstChild) box.insertBefore(inn.firstChild, old); old.remove(); }
  const on = !!(root && stage && !root.classList.contains('pj-wallmode') && (root.classList.contains('following') || document.fullscreenElement === stage));
  if (!on || !box.firstChild) return;
  const outer = el('div', 'pj-fit'), inn = el('div', 'pj-fit-in');
  while (box.firstChild) inn.appendChild(box.firstChild);
  outer.appendChild(inn); box.appendChild(outer);
  const run = () => {
    if (!inn.isConnected) return;
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    let s = 1;
    for (let i = 0; i < 8; i++) {
      inn.style.width = (W / s) + 'px'; inn.style.height = (H / s) + 'px'; inn.style.transform = s < 0.999 ? 'scale(' + s + ')' : '';
      const ov = Math.max(inn.scrollHeight / Math.max(1, inn.clientHeight), inn.scrollWidth / Math.max(1, inn.clientWidth));
      if (ov <= 1.003) break;
      s = Math.max(0.35, (s / ov) * 0.985);
    }
  };
  run();
  [250, 900, 2500].forEach((ms) => setTimeout(run, ms));
  inn.addEventListener('load', run, true);
};
dash.draw('projection', (box) => { pjDraw(box); pjWallFit(box, pjEff()); pjFit169(box); });
window.addEventListener('resize', () => { if (SCR.follow || document.fullscreenElement) { clearTimeout(window.__pjR); window.__pjR = setTimeout(() => dash.draw('projection'), 150); } });

// ----- class charts (hand drawn SVG, read the posted grades and the entries) -----
const CH_CLASSES = HELM_CLS();
const COL = () => 'var(--gl-chart)';
const COL_MUTED = 'var(--cds-chart-muted,var(--color-fg-muted))';
const COL_CRIT = 'var(--cds-chart-status-critical,var(--color-bad))';
const COL_GRID = 'var(--cds-chart-grid,var(--color-border-line))';
const chSvg = (W, H, label) => sv('svg', {viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label, class: 'gl-svg', preserveAspectRatio: 'xMidYMid meet'});
const chPost = () => { const d = dash.data('posted'); return d.status === 'ok' ? d.data : null; };
const chSel = () => { const c = dash.params().chClass; return CH_CLASSES.indexOf(c) >= 0 ? c : HELM_CLS()[0]; };
const chMsg = (box, t) => box.replaceChildren(el('p', 'gl-msg', t));
const chLeg = (items) => { const d = el('div', 'gl-ch-leg'); items.forEach((i) => { const sp = el('span'); const sw = el('i'); sw.style.background = i[1]; if (i[2]) sw.style.opacity = i[2]; sp.append(sw, i[0]); d.append(sp); }); return d; };
const chFinish = (box, svg, note, leg) => { const f = document.createDocumentFragment(); f.append(svg); if (leg) f.append(leg); if (note) f.append(el('p', 'gl-muted', note)); box.replaceChildren(f); };
const num = (v) => { const n = Number(v); return isNaN(n) ? 0 : n; };

dash.draw('chbar', (box) => {
  const cur = chSel();
  const w = el('div', 'gl-pj-sel');
  w.append(el('span', 'gl-muted', 'Class for the sessions and checkpoint charts:'));
  CH_CLASSES.forEach((c) => { const b = el('button', 'gl-chip' + (c === cur ? ' on' : ''), c); b.type = 'button'; b.addEventListener('click', () => dash.setParams({chClass: c})); w.append(b); });
  box.replaceChildren(w);
});

// 1. average summative by class, with last checkpoint marked
dash.draw('chavg', (box) => {
  const post = chPost(); if (!post) { chMsg(box, failed('posted') ? 'The grades could not load.' : '—'); return; }
  const W = 520, H = 250, L = 44, R = 40, T = 12, rowH = 34;
  const svg = chSvg(W, H, 'Average summative by class with the CP' + CPPREV() + ' average marked');
  const xs = (v) => L + v * (W - L - R) / 100;
  [0, 25, 50, 75, 100].forEach((t) => { svg.append(sv('line', {x1: xs(t), x2: xs(t), y1: T, y2: T + rowH * 6}, 'stroke:' + COL_GRID + ';stroke-width:1')); svg.append(sv('text', {x: xs(t), y: T + rowH * 6 + 16, 'text-anchor': 'middle', class: 'm'}, '', String(t))); });
  const data = CH_CLASSES.map((c) => { const v = post.filter((x) => x['class'] === c); return {c, a: avg(v.map((x) => num(x.summative))), b: avg(v.map((x) => num(x['cp' + CPPREV()])))}; });
  const sel = chSel();
  data.forEach((d, i) => {
    const y = T + i * rowH + 6;
    svg.append(sv('text', {x: L - 8, y: y + 14, 'text-anchor': 'end'}, d.c === sel ? 'font-weight:600' : '', d.c));
    svg.append(sv('rect', {x: L, y, width: Math.max(1, xs(d.a) - L), height: 20, rx: 2}, 'fill:' + (d.a < 60 ? COL_CRIT : COL()) + (d.c === sel ? '' : ';opacity:.78')));
    svg.append(sv('text', {x: Math.max(xs(d.a), xs(d.b)) + 8, y: y + 14}, '', d.a.toFixed(1)));
    svg.append(sv('line', {x1: xs(d.b), x2: xs(d.b), y1: y - 3, y2: y + 23}, 'stroke:var(--color-fg);stroke-width:2'));
  });
  const best = data.slice().sort((a, b) => b.a - a.a)[0], low = data.slice().sort((a, b) => a.a - b.a)[0];
  chFinish(box, svg, 'Bars are the CP' + CPLAST() + ' average. The black tick is the same class at CP' + CPPREV() + '. ' + best.c + ' leads at ' + best.a.toFixed(1) + ' and ' + low.c + ' is lowest at ' + low.a.toFixed(1) + '.', chLeg([['Average below 60', COL_CRIT], ['Average 60 or above', COL()]]));
});

// 2. grade bands per class, share of students
dash.draw('chdist', (box) => {
  const post = chPost(); if (!post) { chMsg(box, failed('posted') ? 'The grades could not load.' : '—'); return; }
  const bands = [['Below 60', 0, 60, COL_CRIT, 1], ['60 to 74', 60, 75, COL(), 0.3], ['75 to 89', 75, 90, COL(), 0.6], ['90 to 100', 90, 101, COL(), 1]];
  const W = 520, H = 250, L = 44, R = 12, T = 12, rowH = 34;
  const svg = chSvg(W, H, 'Share of each class in each grade band');
  const xs = (p) => L + p * (W - L - R) / 100;
  CH_CLASSES.forEach((c, i) => {
    const v = post.filter((x) => x['class'] === c).map((x) => num(x.summative)); const n = v.length || 1;
    const y = T + i * rowH + 6;
    svg.append(sv('text', {x: L - 8, y: y + 14, 'text-anchor': 'end'}, c === chSel() ? 'font-weight:600' : '', c));
    let acc = 0;
    bands.forEach((b) => {
      const k = v.filter((x) => x >= b[1] && x < b[2]).length; if (!k) return;
      const p = 100 * k / n;
      svg.append(sv('rect', {x: xs(acc), y, width: Math.max(0.5, xs(acc + p) - xs(acc)), height: 20}, 'fill:' + b[3] + ';opacity:' + b[4] + ';stroke:var(--color-bg);stroke-width:1'));
      if (p >= 9) svg.append(sv('text', {x: (xs(acc) + xs(acc + p)) / 2, y: y + 14, 'text-anchor': 'middle'}, 'fill:' + (b[4] >= 0.6 || b[3] === COL_CRIT ? 'var(--color-bg)' : 'var(--color-fg)'), String(k)));
      acc += p;
    });
  });
  const lo = CH_CLASSES.map((c) => ({c, k: post.filter((x) => x['class'] === c && num(x.summative) < 60).length})).sort((a, b) => b.k - a.k)[0];
  chFinish(box, svg, 'Each bar is one class, numbers are students. ' + lo.c + ' has the most students below 60 (' + lo.k + ').', chLeg(bands.map((b) => [b[0], b[3], b[4]])));
});

// 3. class average line per checkpoint
dash.draw('chtrend', (box) => {
  const post = chPost(); if (!post) { chMsg(box, failed('posted') ? 'The grades could not load.' : '—'); return; }
  const W = 860, H = 230, L = 36, R = 54, T = 14, B = 30;
  const keys = CPL().map((n) => 'cp' + n);
  const svg = chSvg(W, H, 'Class average at each checkpoint, CP' + CPFIRST() + ' to CP' + CPLAST());
  const xs = (i) => L + i * (W - L - R) / Math.max(1, keys.length - 1), ys = (v) => T + (100 - v) * (H - T - B) / 100;
  [0, 25, 50, 75, 100].forEach((t) => { svg.append(sv('line', {x1: L, x2: W - R, y1: ys(t), y2: ys(t)}, 'stroke:' + COL_GRID + ';stroke-width:1')); svg.append(sv('text', {x: L - 6, y: ys(t) + 4, 'text-anchor': 'end', class: 'm'}, '', String(t))); });
  keys.forEach((k, i) => svg.append(sv('text', {x: xs(i), y: H - 8, 'text-anchor': 'middle', class: 'm'}, '', 'CP' + k.slice(2))));
  const sel = chSel();
  const lines = CH_CLASSES.map((c) => ({c, v: keys.map((k) => avg(post.filter((x) => x['class'] === c).map((x) => num(x[k]))))}));
  lines.filter((l) => l.c !== sel).concat(lines.filter((l) => l.c === sel)).forEach((l) => {
    const on = l.c === sel;
    svg.append(sv('polyline', {points: l.v.map((v, i) => xs(i) + ',' + ys(v)).join(' '), fill: 'none'}, 'stroke:' + (on ? COL() : COL_MUTED) + ';stroke-width:' + (on ? 3 : 1.5) + ';opacity:' + (on ? 1 : .75)));
    if (on) l.v.forEach((v, i) => svg.append(sv('circle', {cx: xs(i), cy: ys(v), r: 3.5}, 'fill:' + COL())));
  });
  const ends = lines.map((l) => ({c: l.c, y: ys(l.v[l.v.length - 1])})).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 12) ends[i].y = ends[i - 1].y + 12;
  ends.forEach((e) => svg.append(sv('text', {x: W - R + 6, y: e.y + 4}, e.c === sel ? 'font-weight:600' : 'fill:var(--color-fg-muted)', e.c)));
  const l = lines.find((x) => x.c === sel);
  chFinish(box, svg, 'The highlighted line is ' + sel + ': ' + l.v.map((v) => v.toFixed(0)).join(', ') + ' across CP' + CPFIRST() + ' to CP' + CPLAST() + '. These are running growth rates, so early values are low for classes that started logging late.');
});

// 4. share of students who started a session, per checkpoint, one class
dash.draw('chpart', (box) => {
  const rows = entRows(); if (!rows) { chMsg(box, failed('entries') ? 'The entries could not load.' : '—'); return; }
  const cn = chSel(); const open = openCpOf(rows);
  const cps = cpList(rows).filter((c) => c >= 5).sort((a, b) => a - b);
  const W = 520, H = 240, L = 36, R = 12, T = 22, B = 30;
  const svg = chSvg(W, H, 'Share of class ' + cn + ' that started a session in each checkpoint');
  const ys = (p) => T + (100 - p) * (H - T - B) / 100; const bw = (W - L - R) / Math.max(1, cps.length);
  [0, 50, 100].forEach((t) => { svg.append(sv('line', {x1: L, x2: W - R, y1: ys(t), y2: ys(t)}, 'stroke:' + COL_GRID + ';stroke-width:1')); svg.append(sv('text', {x: L - 6, y: ys(t) + 4, 'text-anchor': 'end', class: 'm'}, '', t + '%')); });
  let last = 0;
  cps.forEach((cp, i) => {
    const rs = rows.filter((r) => r.kind === 'e' && r['class'] === cn && r.cp === cp); const n = rs.length || 1;
    const k = rs.filter((r) => slOf(r).length > 0).length; const p = 100 * k / n; last = p;
    const x = L + i * bw + bw * 0.18, w = bw * 0.64;
    svg.append(sv('rect', {x, y: ys(p), width: w, height: Math.max(1, ys(0) - ys(p)), rx: 2}, 'fill:' + (cp === open ? COL_MUTED : COL())));
    svg.append(sv('text', {x: x + w / 2, y: ys(p) - 5, 'text-anchor': 'middle'}, '', Math.round(p) + '%'));
    svg.append(sv('text', {x: x + w / 2, y: H - 10, 'text-anchor': 'middle', class: 'm'}, '', 'CP' + cp));
  });
  chFinish(box, svg, 'Class ' + cn + '. CP' + open + ' is the open checkpoint (grey), so it is still filling up this week.');
});

// 5. students by worst flag, per class, chosen checkpoint
dash.draw('chflags', (box) => {
  const rows = entRows(); if (!rows) { chMsg(box, failed('entries') ? 'The entries could not load.' : '—'); return; }
  const cp = openCpOf(rows);
  const W = 520, H = 250, L = 44, R = 12, T = 12, rowH = 34;
  const svg = chSvg(W, H, 'Students in each class by their worst flag in CP' + cp);
  const xs = (p) => L + p * (W - L - R) / 100;
  const parts = [['High', COL_CRIT, 1], ['Medium', COL(), 0.6], ['Low', COL(), 0.3], ['No flag', COL_MUTED, 0.35]];
  let worst = {c: '', k: 0};
  CH_CLASSES.forEach((c, i) => {
    const rs = rows.filter((r) => r.kind === 'e' && r['class'] === c && r.cp === cp); const n = rs.length || 1;
    const cnt = [0, 0, 0, 0];
    rs.forEach((r) => { let t = 0; slOf(r).forEach((x) => (x.f || []).forEach((f) => { t = Math.max(t, SEV_RANK[f[1]] || 0); })); cnt[t === 3 ? 0 : t === 2 ? 1 : t === 1 ? 2 : 3] += 1; });
    if (cnt[0] + cnt[1] > worst.k) worst = {c, k: cnt[0] + cnt[1]};
    const y = T + i * rowH + 6; let acc = 0;
    svg.append(sv('text', {x: L - 8, y: y + 14, 'text-anchor': 'end'}, c === chSel() ? 'font-weight:600' : '', c));
    cnt.forEach((k, j) => { if (!k) return; const p = 100 * k / n; svg.append(sv('rect', {x: xs(acc), y, width: Math.max(0.5, xs(acc + p) - xs(acc)), height: 20}, 'fill:' + parts[j][1] + ';opacity:' + parts[j][2] + ';stroke:var(--color-bg);stroke-width:1')); if (p >= 9) svg.append(sv('text', {x: (xs(acc) + xs(acc + p)) / 2, y: y + 14, 'text-anchor': 'middle'}, 'fill:' + (j < 2 ? 'var(--color-bg)' : 'var(--color-fg)'), String(k))); acc += p; });
  });
  chFinish(box, svg, 'CP' + cp + ' so far. Each student counts once, by their worst flag. A flag is a reason to look, not a grade.' + (worst.k ? ' ' + worst.c + ' has the most medium or high flags (' + worst.k + ').' : ''), chLeg(parts.map((p) => [p[0], p[1], p[2]])));
});

// 6. sessions per student, one class, sorted
dash.draw('chsess', (box) => {
  const post = chPost(); if (!post) { chMsg(box, failed('posted') ? 'The grades could not load.' : '—'); return; }
  const cn = chSel();
  const v = post.filter((x) => x['class'] === cn).map((x) => ({n: x.student, s: num(x.sessions)})).sort((a, b) => b.s - a.s || a.n.localeCompare(b.n));
  if (!v.length) { chMsg(box, 'No students for this class.'); return; }
  const mx = Math.max(5, Math.ceil(Math.max.apply(null, v.map((x) => x.s)) / 5) * 5), med = v.map((x) => x.s).sort((a, b) => a - b)[Math.floor(v.length / 2)];
  const W = 760, L = 96, R = 40, T = 12, rowH = 20, H = T + v.length * rowH + 26;
  const svg = chSvg(W, H, 'Sessions logged per student in class ' + cn);
  const xs = (k) => L + k * (W - L - R) / mx;
  for (let t = 0; t <= mx; t += 5) { svg.append(sv('line', {x1: xs(t), x2: xs(t), y1: T, y2: T + v.length * rowH}, 'stroke:' + COL_GRID + ';stroke-width:1')); svg.append(sv('text', {x: xs(t), y: H - 6, 'text-anchor': 'middle', class: 'm'}, '', String(t))); }
  v.forEach((x, i) => {
    const y = T + i * rowH + 3;
    svg.append(sv('text', {x: L - 8, y: y + 11, 'text-anchor': 'end'}, '', x.n));
    svg.append(sv('rect', {x: L, y, width: Math.max(1, xs(x.s) - L), height: 14, rx: 2}, 'fill:' + (x.s <= 2 ? COL_CRIT : COL())));
    svg.append(sv('text', {x: xs(x.s) + 5, y: y + 11}, '', String(x.s)));
  });
  svg.append(sv('line', {x1: xs(med), x2: xs(med), y1: T, y2: T + v.length * rowH}, 'stroke:var(--color-fg);stroke-width:1.5;stroke-dasharray:4 3'));
  const few = v.filter((x) => x.s <= 2).length;
  chFinish(box, svg, 'Class ' + cn + ', most sessions first. The dashed line is the class median (' + med + '). ' + few + ' student' + (few === 1 ? '' : 's') + ' have 2 sessions or fewer since CP' + CPFIRST() + '.', chLeg([['3 or more sessions', COL()], ['2 or fewer', COL_CRIT]]));
});

// ----- background: navy network, circuit traces, and a breathing core -----
const bgRng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const bgBuild = (st, box) => {
  const W = Math.max(320, box.clientWidth || window.innerWidth), H = Math.min(1500, Math.max(320, box.clientHeight || window.innerHeight));
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (W * H * dpr * dpr > 2600000) dpr = 1;
  st.W = W; st.H = H; st.dpr = dpr;
  st.cv.width = Math.round(W * dpr); st.cv.height = Math.round(H * dpr);
  st.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = bgRng(20261124);
  const N = Math.max(18, Math.min(60, Math.round(W * H / 30000)));
  st.nodes = [];
  for (let i = 0; i < N; i++) st.nodes.push({x: rnd() * W, y: rnd() * H, vx: (rnd() - .5) * .22, vy: (rnd() - .5) * .22, r: 1 + rnd() * 1.6, red: rnd() < .07});
  st.stars = []; for (let i = 0; i < Math.round(W * H / 14000); i++) st.stars.push({x: rnd() * W, y: rnd() * H, r: 0.5 + rnd() * 0.7, p: rnd() * 6.28});
  st.motes = []; for (let i = 0; i < Math.max(6, Math.min(16, Math.round(W * H / 90000))); i++) st.motes.push({x: rnd() * W, y: rnd() * H, r: 1.6 + rnd() * 1.8, p: rnd() * 6.28});
  // circuit traces: snapped to a grid, right angles with the odd 45 degree step
  const G = 48, cols = Math.floor(W / G), rows = Math.floor(H / G);
  st.traces = [];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let t = 0; t < 12; t++) {
    let gx = 1 + Math.floor(rnd() * (cols - 2)), gy = 1 + Math.floor(rnd() * (rows - 2)), d = Math.floor(rnd() * 4);
    const pts = [[gx * G, gy * G]];
    for (let s = 0; s < 4 + Math.floor(rnd() * 3); s++) {
      const len = 2 + Math.floor(rnd() * 5);
      for (let k = 0; k < len; k++) { const nx = gx + dirs[d][0], ny = gy + dirs[d][1]; if (nx < 1 || ny < 1 || nx > cols - 1 || ny > rows - 1) break; gx = nx; gy = ny; }
      pts.push([gx * G, gy * G]);
      if (rnd() < .45) { const dd = (d + (rnd() < .5 ? 1 : 3)) % 4, dg = [[dirs[d][0] + dirs[dd][0], dirs[d][1] + dirs[dd][1]]][0]; gx = Math.max(1, Math.min(cols - 1, gx + dg[0])); gy = Math.max(1, Math.min(rows - 1, gy + dg[1])); pts.push([gx * G, gy * G]); }
      d = (d + (rnd() < .5 ? 1 : 3)) % 4;
    }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    st.traces.push({pts, cum, len: cum[cum.length - 1], s: rnd() * cum[cum.length - 1], v: 50 + rnd() * 50});
  }
};
const bgAt = (tr, s) => {
  for (let i = 1; i < tr.pts.length; i++) if (s <= tr.cum[i]) { const f = (s - tr.cum[i - 1]) / Math.max(1, tr.cum[i] - tr.cum[i - 1]); return [tr.pts[i - 1][0] + (tr.pts[i][0] - tr.pts[i - 1][0]) * f, tr.pts[i - 1][1] + (tr.pts[i][1] - tr.pts[i - 1][1]) * f]; }
  return tr.pts[tr.pts.length - 1];
};
const bgWrap = (y, H) => ((y % H) + H) % H;
const bgFrame = (st, now, dt) => {
  const c = st.ctx, W = st.W, H = st.H;
  c.clearRect(0, 0, W, H);
  const br = st.reduce ? {k: .62} : breathAt(Date.now());
  // the visible window inside the canvas: the core and its orbit stay put on screen, everything else drifts with the scroll at its own depth
  const vh = Math.min(H, Math.max(320, st.vh || H)), off = (H - vh) / 2, sy = st.reduce ? 0 : (st.sy || 0);
  const k = br.k, cx = W * 0.5, cy = off + vh * 0.46, R = Math.min(W, vh) * (0.115 + 0.075 * k);
  // far stars (barely move)
  (st.stars || []).forEach((s) => {
    const y = bgWrap(s.y - sy * 0.05, H), al = 0.22 + 0.2 * Math.sin(now / 1400 + s.p);
    c.fillStyle = 'rgba(190,220,250,' + al.toFixed(3) + ')'; c.beginPath(); c.arc(s.x, y, s.r, 0, 6.2832); c.fill();
  });
  // circuit traces (mid depth, wrapped so they never run out)
  c.lineWidth = 1; c.lineJoin = 'round';
  const oT = -bgWrap(sy * 0.16, H);
  st.traces.forEach((tr) => {
    if (!st.reduce) { tr.s += tr.v * dt; if (tr.s > tr.len + 60) tr.s = -rndGap(); }
    [oT, oT + H].forEach((dy) => {
      c.save(); c.translate(0, dy);
      c.strokeStyle = 'rgba(79,163,227,.13)'; c.beginPath();
      tr.pts.forEach((p, i) => { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
      [tr.pts[0], tr.pts[tr.pts.length - 1]].forEach((p) => { c.strokeStyle = 'rgba(156,203,238,.30)'; c.beginPath(); c.arc(p[0], p[1], 3.2, 0, 6.2832); c.stroke(); });
      for (let j = 0; j < 7; j++) {
        const s = tr.s - j * 7; if (s < 0 || s > tr.len) continue;
        const q = bgAt(tr, s); c.fillStyle = 'rgba(156,203,238,' + (0.75 * (1 - j / 7)).toFixed(3) + ')';
        c.beginPath(); c.arc(q[0], q[1], 2.1 - j * 0.2, 0, 6.2832); c.fill();
      }
      c.restore();
    });
  });
  // nodes and links (nearer, so they drift faster)
  const ns = st.nodes, L = 150, pos = [];
  for (let i = 0; i < ns.length; i++) {
    const a = ns[i];
    if (!st.reduce) { a.x += a.vx * dt * 60; a.y += a.vy * dt * 60; if (a.x < 0 || a.x > W) a.vx *= -1; if (a.y < 0 || a.y > H) a.vy *= -1; }
    pos.push([a.x, bgWrap(a.y - sy * 0.3, H)]);
  }
  for (let i = 0; i < ns.length; i++) {
    const a = pos[i];
    for (let j = i + 1; j < ns.length; j++) {
      const b = pos[j], dx = a[0] - b[0], dy = a[1] - b[1], d2 = dx * dx + dy * dy;
      if (d2 < L * L) { const al = (1 - Math.sqrt(d2) / L) * 0.2; c.strokeStyle = 'rgba(120,180,240,' + al.toFixed(3) + ')'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    }
    const dc = Math.hypot(a[0] - cx, a[1] - cy), reach = R * 3.1;
    if (dc < reach) { const al = (1 - dc / reach) * (0.14 + 0.22 * k); c.strokeStyle = 'rgba(156,203,238,' + al.toFixed(3) + ')'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(cx, cy); c.stroke(); }
  }
  ns.forEach((a, i) => { c.fillStyle = a.red ? 'rgba(220,60,80,.75)' : 'rgba(156,203,238,.7)'; c.beginPath(); c.arc(pos[i][0], pos[i][1], a.r, 0, 6.2832); c.fill(); });
  // the core: static, with a soft glow, rings that swell with the breath, a bright centre
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 3.2);
  g.addColorStop(0, 'rgba(190,225,255,' + (0.30 + 0.22 * k).toFixed(3) + ')'); g.addColorStop(.28, 'rgba(79,163,227,' + (0.16 + 0.12 * k).toFixed(3) + ')'); g.addColorStop(1, 'rgba(79,163,227,0)');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R * 3.2, 0, 6.2832); c.fill();
  for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(156,203,238,' + ((0.20 - i * 0.05) * (0.5 + k * 0.5)).toFixed(3) + ')'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, R * (1.25 + i * 0.5) + k * 18 * (i + 1), 0, 6.2832); c.stroke(); }
  const core = c.createRadialGradient(cx - R * .25, cy - R * .3, 0, cx, cy, R);
  core.addColorStop(0, 'rgba(244,248,252,' + (0.55 + 0.3 * k).toFixed(3) + ')'); core.addColorStop(.45, 'rgba(120,190,245,' + (0.30 + 0.2 * k).toFixed(3) + ')'); core.addColorStop(1, 'rgba(40,110,190,0)');
  c.fillStyle = core; c.beginPath(); c.arc(cx, cy, R, 0, 6.2832); c.fill();
  const tt = now / 1000;
  for (let i = 0; i < 6; i++) {
    const a = tt * (0.12 + i * 0.015) + i * 1.05, rr = R * (1.7 + (i % 3) * 0.45) + k * 14;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.62;
    c.fillStyle = 'rgba(156,203,238,.8)'; c.beginPath(); c.arc(x, y, 1.8 + (i % 2), 0, 6.2832); c.fill();
    c.strokeStyle = 'rgba(156,203,238,.10)'; c.beginPath(); c.moveTo(x, y); c.lineTo(cx, cy); c.stroke();
  }
  // foreground motes: soft light that passes quickly, the nearest layer
  (st.motes || []).forEach((m) => {
    const x = m.x + Math.sin(now / 3800 + m.p) * 16, y = bgWrap(m.y - sy * 0.55 + Math.cos(now / 4600 + m.p) * 10, H);
    const gm = c.createRadialGradient(x, y, 0, x, y, m.r * 6);
    gm.addColorStop(0, 'rgba(190,225,255,.34)'); gm.addColorStop(1, 'rgba(79,163,227,0)');
    c.fillStyle = gm; c.beginPath(); c.arc(x, y, m.r * 6, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(230,242,255,.8)'; c.beginPath(); c.arc(x, y, m.r * 0.55, 0, 6.2832); c.fill();
  });
};
const rndGap = () => 120 + Math.random() * 360;
// where the page is on the real screen: strips watch which part of this box can be seen, so the background follows the viewer, not the page
const BG_STRIPS = 72;
dash.draw('bgfx', {
  mount(box) {
    const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
    const strips = document.createElement('div'); strips.className = 'gl-bg-strips'; strips.setAttribute('aria-hidden', 'true');
    const ratios = new Array(BG_STRIPS).fill(0), els = [];
    for (let i = 0; i < BG_STRIPS; i++) { const s = document.createElement('i'); s.style.top = (100 * i / BG_STRIPS) + '%'; s.style.height = (100 / BG_STRIPS + 0.05) + '%'; strips.append(s); els.push(s); }
    box.replaceChildren(cv, strips);
    const st = {cv, box, ctx: cv.getContext('2d'), W: 0, H: 0, dpr: 1, nodes: [], traces: [], stars: [], motes: [], raf: 0, last: 0, vt: 0, vtT: 0, vh: 0, vhT: 0, sy: 0, seen: false, io: null,
      reduce: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)};
    bgBuild(st, box);
    st.vh = st.vhT = st.H;
    const recompute = () => {
      const HB = box.clientHeight || window.innerHeight, S = HB / BG_STRIPS;
      let lo = -1, hi = -1;
      for (let i = 0; i < BG_STRIPS; i++) if (ratios[i] > 0.01) { if (lo < 0) lo = i; hi = i; }
      if (lo < 0) return;
      const top = lo * S + (1 - Math.min(1, ratios[lo])) * S, bot = hi * S + Math.min(1, ratios[hi]) * S;
      st.seen = true; st.vtT = Math.max(0, top); st.vhT = Math.max(320, Math.min(HB, bot - top));
    };
    if (window.IntersectionObserver) {
      try {
        st.io = new IntersectionObserver((es) => { es.forEach((e) => { const i = els.indexOf(e.target); if (i >= 0) ratios[i] = e.intersectionRatio; }); recompute(); }, {threshold: [0, 0.2, 0.4, 0.6, 0.8, 1]});
        els.forEach((s) => st.io.observe(s));
      } catch (e) { st.io = null; }
    }
    const root = document.documentElement;
    const loop = (now) => {
      st.raf = requestAnimationFrame(loop);
      // follow the viewer quickly, then settle
      const dv = st.vtT - st.vt; st.vt += Math.abs(dv) < 0.4 ? dv : dv * 0.5;
      st.vh += (st.vhT - st.vh) * 0.25;
      const hb = box.clientHeight || window.innerHeight, scr = window.scrollY || (document.scrollingElement ? document.scrollingElement.scrollTop : 0) || 0;
      st.sy = st.vt + scr;
      const off = (st.H - Math.min(st.H, st.vh)) / 2;
      st.cv.style.transform = 'translate3d(0,' + (st.vt - off).toFixed(1) + 'px,0)';
      root.style.setProperty('--vt', st.vt.toFixed(1) + 'px');
      root.style.setProperty('--vh', Math.round(st.vh) + 'px');
      root.style.setProperty('--vbot', Math.max(0, hb - st.vt - st.vh).toFixed(1) + 'px');
      root.style.setProperty('--sy', st.sy.toFixed(1) + 'px');
      if (now - st.last < 33) return;
      const dt = Math.min(0.1, (now - st.last) / 1000 || 0.033); st.last = now;
      bgFrame(st, now, dt);
    };
    if (st.reduce) bgFrame(st, 0, 0); else st.raf = requestAnimationFrame(loop);
    return st;
  },
  update(box, st) {
    const W = Math.max(320, box.clientWidth || window.innerWidth), H = Math.min(1500, Math.max(320, box.clientHeight || window.innerHeight));
    if (Math.abs(W - st.W) > 4 || Math.abs(H - st.H) > 4) { bgBuild(st, box); if (st.reduce) bgFrame(st, 0, 0); }
  },
  unmount(box, st) { if (st && st.raf) cancelAnimationFrame(st.raf); if (st && st.io) st.io.disconnect(); }
});

// ----- PFLX bridge: XC from PFLX, linked by Classroom roster and school email. Evidence only, never part of a grade. -----
const PFLX_CLASSES = HELM_CLS();
const pflxNum = (n) => Number(n || 0).toLocaleString('en-US');
const pflxDays = (r) => Object.keys((r && r.hist) || {}).sort();
const pflxAsOf = () => { const d = dash.data('pflx'); const r = d.status === 'ok' && d.data[0]; const k = pflxDays(r); return k.length ? k[k.length - 1] : ''; };
const pflxTile = (v, k) => { const t = el('div', 'gl-tile'); t.append(el('span', 'v', String(v)), el('span', 'k', k)); return t; };
dash.draw('pflxhome', (box) => {
  const p = rowsOf('pflx');
  if (!p) { box.replaceChildren(el('p', 'gl-msg', failed('pflx') ? 'PFLX data could not load.' : '—')); return; }
  const g = el('div', 'gl-tiles');
  PFLX_CLASSES.forEach((c) => {
    const rs = p.filter((r) => r.cls === c);
    if (!rs.length) return;
    const tot = rs.reduce((s, r) => s + (r.xc || 0), 0);
    const zero = rs.filter((r) => !r.xc).length;
    g.append(pflxTile(pflxNum(tot) + ' XC', 'Class ' + c + ': average ' + pflxNum(Math.round(tot / rs.length)) + (zero ? ', ' + zero + ' at zero' : '')));
  });
  const a = pflxAsOf();
  box.replaceChildren(g, el('p', 'gl-muted', a ? 'Snapshot ' + fmtPflxDay(a) + '.' : ''));
});
const fmtPflxDay = (d) => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } catch (e) { return d; } };
dash.draw('pflxstudent', (box) => {
  const p = rowsOf('pflx'), m = rowsOf('marks');
  if (!p || !m || !m.length) { box.replaceChildren(el('p', 'gl-msg', failed('pflx') ? 'PFLX data could not load.' : '—')); return; }
  const id = pickId(m);
  const r = p.find((x) => x.id === id);
  if (!r) { box.replaceChildren(el('p', 'gl-msg', 'This student is not linked to a PFLX player yet.')); return; }
  const cls = p.filter((x) => x.cls === r.cls);
  const avg = Math.round(cls.reduce((s, x) => s + (x.xc || 0), 0) / cls.length);
  const days = pflxDays(r);
  const g = el('div', 'gl-tiles');
  g.append(pflxTile(pflxNum(r.xc) + ' XC', 'Total earned in PFLX'), pflxTile(pflxNum(avg) + ' XC', 'Class ' + r.cls + ' average'));
  const badges = (r.bp || 0) + (r.bs || 0) + (r.be || 0);
  g.append(pflxTile(String(badges), badges ? 'Badges: ' + [r.bp ? r.bp + ' primary' : '', r.bs ? r.bs + ' signature' : '', r.be ? r.be + ' executive' : ''].filter(Boolean).join(', ') : 'Badges earned'));
  if (days.length > 1) {
    const first = r.hist[days[0]] || 0;
    const ch = (r.xc || 0) - first;
    g.append(pflxTile((ch >= 0 ? '+' : '') + pflxNum(ch) + ' XC', 'Since ' + fmtPflxDay(days[0])));
  }
  const note = el('p', 'gl-muted', days.length ? 'Snapshot ' + fmtPflxDay(days[days.length - 1]) + '. ' + (days.length > 1 ? days.length + ' daily snapshots so far.' : 'Daily snapshots start today, so change over time appears from tomorrow.') : '');
  box.replaceChildren(g, note);
});

// ===== Student profile: stats, growth, reasons for the score, annotated slides =====
// Data comes from data/review.json, written by the review pack in the morning (full) run.
// "Claude read" notes were written after looking at the slide. "Auto check" notes are measured from the slide pixels and the text.
let REVIEW = null, REVSTATE = 'loading';
const loadReview = () => {
  fetch('data/review.json', {cache: 'no-cache'}).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => { REVIEW = j; REVSTATE = 'ok'; dash.draw('profpop'); })
    .catch(() => { REVSTATE = 'err'; dash.draw('profpop'); });
};
loadReview();
const openProfile = (cn, nm, cp) => dash.setParams({profClass: cn, profStudent: nm, profCp: cp || '', profOpen: '1'});
const closeProfile = () => dash.setParams({profOpen: ''});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dash.params().profOpen) closeProfile(); });

// every plain student name on the page opens the profile
let PF_MAP = null;
const pfMap = () => {
  if (PF_MAP) return PF_MAP;
  const p = rowsOf('posted'); if (!p || !p.length) return null;
  PF_MAP = new Map(); const dup = new Set();
  p.forEach((r) => { if (PF_MAP.has(r.student)) dup.add(r.student); PF_MAP.set(r.student, r['class']); });
  dup.forEach((n) => PF_MAP.delete(n));
  return PF_MAP;
};
let pfQueued = false;
const linkNames = () => {
  pfQueued = false;
  const m = pfMap(); if (!m) return;
  document.querySelectorAll('.gl *:not(script):not(style)').forEach((n) => {
    if (n.children.length || n.dataset.prof || n.closest('.pv-ov,.pf-ov,button,a,select,option,input,textarea,label,[data-draw="pvpop"],[data-draw="profpop"]')) return;
    const t = (n.textContent || '').trim();
    if (t.length < 2 || t.length > 30 || !m.has(t)) return;
    n.dataset.prof = m.get(t) + '|' + t; n.classList.add('pf-link'); n.tabIndex = 0; n.setAttribute('role', 'button'); n.title = 'Open ' + t + '\'s profile';
  });
};
new MutationObserver(() => { if (!pfQueued) { pfQueued = true; setTimeout(linkNames, 120); } }).observe(document.body, {childList: true, subtree: true});
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-prof]'); if (!t) return;
  const [cn, nm] = t.dataset.prof.split('|'); openProfile(cn, nm, '');
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.prof) { e.preventDefault(); const [cn, nm] = e.target.dataset.prof.split('|'); openProfile(cn, nm, ''); }
});

const PF_KIND = {strength: 'Strength', comment: 'Comment', question: 'Question', feedforward: 'Feedforward'};
const PF_BOX = {ps: SHOT_IMG[0], pe: SHOT_IMG[1], ts: SHOT_BOX[0], te: SHOT_BOX[1], tg: SHOT_BOX[2], tn: SHOT_BOX[3]};
const PF_BOXNAME = {ps: 'Starting picture', pe: 'Ending picture', ts: 'Starting details', te: 'Ending details', tg: 'Goal for today', tn: 'Goal for next session'};
const pfWhen = (iso) => { try { return new Date(iso).toLocaleString('en-GB', {timeZone: HELM_TZ(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); } catch (e) { return iso || ''; } };

let pfCtx = null;
const pfSlide = (s, tile) => {
  const card = el('div', 'pf-slide');
  const hd = el('div', 'pv-sh');
  hd.append(el('b', '', 'Slide ' + s.n));
  const kindTxt = s.kind === 'image-only' ? 'Pictures only, counted as a session' : s.kind === 'text-only' ? 'Text only (no picture saved for this checkpoint)' : (s.w || 0) + ' words, ' + (s.i || 0) + ' image' + (s.i === 1 ? '' : 's');
  hd.append(el('span', 'gl-muted', kindTxt));
  card.append(hd);
  const left = el('div', 'pf-l'), right = el('div', 'pf-r');
  // numbered notes
  const notes = (s.notes || []).map((x, i) => Object.assign({n: i + 1}, x));
  if (s.img) {
    const shot = el('div', 'pf-shot');
    const [tw, th] = tile; const c = s.img.c;
    shot.style.backgroundImage = 'url("' + s.img.s + '")';
    shot.style.backgroundSize = '300% 300%';
    shot.style.backgroundPosition = ((c % 3) * 50) + '% ' + (Math.floor(c / 3) * 50) + '%';
    shot.setAttribute('role', 'img'); shot.setAttribute('aria-label', 'Slide ' + s.n + ' with ' + notes.length + ' notes marked');
    const byBox = {};
    notes.forEach((x) => { if (PF_BOX[x.b]) (byBox[x.b] = byBox[x.b] || []).push(x); });
    Object.keys(byBox).forEach((b) => {
      const r = PF_BOX[b]; const g = el('div', 'pf-rg');
      g.style.left = r[0] + '%'; g.style.top = r[1] + '%'; g.style.width = r[2] + '%'; g.style.height = r[3] + '%';
      const ps = el('div', 'pf-pins'); byBox[b].forEach((x) => ps.append(el('span', 'pf-pin k-' + x.k, String(x.n)))); g.append(ps);
      shot.append(g);
    });
    left.append(shot);
  } else left.append(el('p', 'gl-muted pv-note', 'No slide picture was saved for this checkpoint. The text below is what the deck holds.'));
  const tx = s.txt || {};
  if (Object.keys(tx).length) {
    const bx = el('div', 'pf-tx');
    ['ts', 'te', 'tg', 'tn'].forEach((k) => { const d = el('div'); d.append(el('i', '', PF_BOXNAME[k]), document.createTextNode(tx[k] ? tx[k] : 'Empty')); if (!tx[k]) d.classList.add('empty'); bx.append(d); });
    left.append(bx);
  }
  const an = el('div', 'pf-an');
  if (!notes.length) an.append(el('p', 'gl-muted', s.img ? 'No notes on this slide.' : 'Notes need the slide picture. They start at CP10.'));
  notes.forEach((x) => {
    const it = el('div', 'pf-note'); it.append(el('span', 'pf-pin k-' + x.k, String(x.n)));
    const b = el('div'); const t = el('div', 'pf-nh'); t.append(el('b', '', PF_KIND[x.k] || x.k));
    t.append(el('span', 'pf-src ' + (x.src === 'claude' ? 'cl' : 'au'), x.src === 'claude' ? 'Claude read' : 'Auto check'));
    if (PF_BOXNAME[x.b]) t.append(el('span', 'gl-muted', PF_BOXNAME[x.b]));
    b.append(t, el('div', '', x.t)); it.append(b); an.append(it);
  });
  right.append(an);
  const ctx = pfCtx; if (ctx) right.append(calBtns(() => calFromReview(ctx, s)));
  card.append(left, right);
  return card;
};

const pfBars = (vals, lab) => {
  const w = el('div', 'pf-bars'); const mx = Math.max(1, ...vals.map((v) => v.v || 0));
  vals.forEach((v) => { const c = el('div', 'pf-bc' + (v.on ? ' on' : '')); const b = el('i'); b.style.height = Math.max(3, Math.round(70 * (v.v || 0) / mx)) + '%'; c.append(el('em', '', v.v === null || v.v === undefined ? '' : String(v.v)), b, el('span', '', v.l)); c.title = lab + ' ' + v.l + ': ' + (v.v === null || v.v === undefined ? 'none' : v.v); w.append(c); });
  return w;
};

dash.draw('profpop', (box) => {
  const P = dash.params();
  if (!P.profOpen || !P.profStudent) { box.replaceChildren(); return; }
  const cn = P.profClass, nm = P.profStudent;
  const posted = rowsOf('posted') || [], stu = rowsOf('students') || [], rows = entRows();
  const po = posted.find((r) => r['class'] === cn && r.student === nm);
  const sr = stu.find((r) => r['class'] === cn && r.student === nm);
  const pr = REVIEW && REVIEW.students && REVIEW.students[cn + '|' + nm];
  const ov = el('div', 'pv-ov pf-ov');
  ov.addEventListener('click', (ev) => { if (ev.target === ov) closeProfile(); });
  const pn = el('div', 'pv-pn pf-pn'); pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'true'); pn.setAttribute('aria-label', 'Profile for ' + nm);
  // header with previous / next in the class
  const hd = el('div', 'pv-hd');
  hd.append(el('h3', '', nm + ', Class ' + cn));
  const mates = posted.filter((r) => r['class'] === cn).map((r) => r.student).sort((a, b) => a.localeCompare(b));
  const at = mates.indexOf(nm);
  if (at >= 0 && mates.length > 1) {
    const nav = el('div', 'pv-nav');
    const go = (k) => openProfile(cn, mates[(at + k + mates.length) % mates.length], '');
    const pb = el('button', 'gl-chip', 'Previous'); pb.type = 'button'; pb.addEventListener('click', () => go(-1));
    const nb = el('button', 'gl-chip', 'Next'); nb.type = 'button'; nb.addEventListener('click', () => go(1));
    nav.append(pb, el('span', '', (at + 1) + ' of ' + mates.length), nb); hd.append(nav);
  }
  const cb = el('button', 'gl-chip pv-x', 'Close'); cb.type = 'button'; cb.addEventListener('click', closeProfile); hd.append(cb);
  pn.append(hd);
  const bd = el('div', 'pv-bd');
  if (typeof glProfileSec === 'function') bd.append(glProfileSec(cn, nm));
  if (REVSTATE === 'loading') bd.append(el('p', 'gl-msg', 'Loading the review.'));
  else if (!pr) bd.append(el('p', 'gl-msg', REVSTATE === 'err' ? 'The review file could not load.' : 'No review for this student yet. The next full refresh adds one.'));
  if (pr) {
    const cpKeys = Object.keys(pr.cps).map(Number).sort((a, b) => a - b);
    const withData = cpKeys.filter((n) => (pr.cps[n].slides || []).length || pr.cps[n].open);
    let cur = Number(P.profCp);
    if (!cur || !pr.cps[cur]) cur = (withData.filter((n) => (pr.cps[n].slides || []).length).pop()) || cpKeys[cpKeys.length - 1];
    const c = pr.cps[cur];
    // stats tiles
    const tiles = el('div', 'pf-tiles');
    const tile = (big, small, cls) => { const t = el('div', 'pf-tile' + (cls ? ' ' + cls : '')); t.append(el('b', '', big), el('span', 'gl-muted', small)); return t; };
    tiles.append(tile(po ? String(po.summative) : '—', 'Mark now'));
    const mk = pr.mark || {};
    if (mk.proposed !== undefined && Math.round(mk.proposed) !== Math.round(mk.now)) tiles.append(tile(String(Math.round(mk.proposed)), 'Proposed after the review (not posted)', 'chg'));
    const g = c.growth || {};
    tiles.append(tile(g.label || 'None yet', 'Growth, CP' + cur + (g.idx !== null && g.idx !== undefined ? ' (' + g.idx + ' of 100)' : ''), 'gr-' + String(g.label || 'none').toLowerCase().replace(/\s+/g, '-')));
    tiles.append(tile(String((c.ev && c.ev.sessions) || 0), 'Sessions counted in CP' + cur + (c.open ? ' (still open)' : '')));
    bd.append(tiles);
    // checkpoint chips
    const chips = el('div', 'gl-rm-row'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Checkpoint'); chips.append(el('span', 'gl-rm-l', 'Checkpoint'));
    cpKeys.forEach((n) => { const b = el('button', 'gl-chip' + (n === cur ? ' on' : ''), 'CP' + n + (pr.cps[n].open ? ' open' : '')); b.type = 'button'; b.setAttribute('aria-pressed', n === cur ? 'true' : 'false'); b.addEventListener('click', () => dash.setParams({profCp: n})); chips.append(b); });
    bd.append(chips);
    const links = el('div', 'pv-sum');
    const er = rows && rows.find((x) => x.kind === 'e' && x['class'] === cn && x.student === nm && x.cp === cur);
    if (er && er.deck) { const a = el('a', 'gl-chip', 'Open the deck'); a.href = 'https://docs.google.com/presentation/d/' + encodeURIComponent(er.deck) + '/edit'; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
    const meta = rows && rows.find((x) => x.kind === 'cp' && x['class'] === cn && x.cp === cur);
    if (meta && /^https:\/\//.test(meta.link || '')) { const a = el('a', 'gl-chip', 'Open in Classroom'); a.href = meta.link; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
    if (links.children.length) bd.append(links);
    // hand read
    if (c.read) {
      const r = el('div', 'pf-read'); const h = el('div', 'pf-nh'); h.append(el('b', '', c.read.verdict), el('span', 'pf-src cl', 'Claude read'));
      r.append(h, el('p', '', c.read.text)); bd.append(r);
    }
    // why this score
    const wy = el('section', 'pf-sec'); wy.append(el('h4', '', 'Why this score'));
    const ul = el('ul', 'pf-why'); (c.why || []).forEach((t) => ul.append(el('li', '', t))); if (!(c.why || []).length) ul.append(el('li', '', 'No scoring for this checkpoint yet.'));
    wy.append(ul); bd.append(wy);
    // growth and participation
    const gw = el('section', 'pf-sec'); gw.append(el('h4', '', 'Growth and participation'));
    const gt = el('p', 'gl-muted', 'Growth is built into the mark. Each session\'s credit is 70% quality and 30% growth, and growth is the change in quality since the last scored checkpoint. The measures below show what the slides add to that picture.');
    gw.append(gt);
    (g.ev || []).forEach((t) => gw.append(el('p', 'gl-muted', t)));
    const trailN = (typeof CPL === 'function' ? CPL() : cpKeys);
    const sess = trailN.map((n) => ({l: 'CP' + n, v: sr ? (sr['cp' + n + '_s'] || 0) : 0, on: n === cur}));
    const mkv = trailN.map((n) => ({l: 'CP' + n, v: (pr.mark && pr.mark.by_cp_prop && pr.mark.by_cp_prop[n] !== undefined) ? Math.round(pr.mark.by_cp_prop[n]) : (po ? po['cp' + n] : null), on: n === cur}));
    const two = el('div', 'pf-two');
    const a1 = el('div'); a1.append(el('div', 'gl-muted', 'Sessions logged, each checkpoint'), pfBars(sess, 'Sessions'));
    const a2 = el('div'); a2.append(el('div', 'gl-muted', 'Running mark, each checkpoint'), pfBars(mkv, 'Mark'));
    two.append(a1, a2); gw.append(two); bd.append(gw);
    // slides
    const sl = el('section', 'pf-sec'); sl.append(el('h4', '', 'Slides, with notes'));
    sl.append(el('p', 'gl-muted', 'Numbered dots match the notes. Green is a strength, grey a comment, amber a question, blue feedforward. "Claude read" was written after looking at the slide. "Auto check" is measured from the pixels and the text.'));
    const slides = c.slides || [];
    if (!slides.length) sl.append(el('p', 'gl-msg', c.open ? 'No session slides yet in this open checkpoint.' : 'No session slides in this checkpoint.'));
    pfCtx = {cls: cn, student: nm, cp: cur};
    slides.forEach((s) => sl.append(pfSlide(s, REVIEW.tile || [560, 315])));
    pfCtx = null;
    if (c.blank) sl.append(el('p', 'gl-muted', c.blank + ' unused template slide' + (c.blank === 1 ? '' : 's') + ' not shown.'));
    bd.append(sl);
    const ft = el('p', 'gl-muted pf-ft', 'Reviewed ' + pfWhen(REVIEW.asOf) + ', ' + (REVIEW.mode === 'full' ? 'full review' : 'light check') + '. Pictures and notes cover CP' + (REVIEW.from_cp || 10) + ' onward. Nothing here changes a grade.');
    bd.append(ft);
  }
  pn.append(bd); ov.append(pn);
  box.replaceChildren(ov);
  setTimeout(() => { try { cb.focus(); } catch (e) {} }, 30);
});

// ===== Calibration mode: project one or two Growth Log entries to the class screen with the name hidden =====
// The class screen gets only the picture or text of the entry, the label and the notes the host ticks. No name, class or student id
// travels in the screen payload until the host deliberately reveals a name, and every reveal is undone by Hide name or a new projection.
const CAL_LBL = {ex: 'Exemplar', ny: 'Not yet', hl: 'Highlight'};
const CAL_ASK = {ex: 'What makes this strong?', ny: 'What would make this stronger?', hl: 'What do you notice here?'};
const CAL_TXT = [['ts', 'Details of starting state'], ['te', 'Details of ending state'], ['tg', 'Goals for today'], ['tn', 'Goals for next session']];
const CAL_KINDS = ['strength', 'comment', 'question', 'feedforward'];
const CAL_PATH = /^(img|slides)\/[A-Za-z0-9_-]{1,120}\.jpg$/;
const CAL = {items: [], open: false, prev: null, arm: -1, armT: 0, cap: '', pushT: 0};
const calKey = (src) => src.cls + '|' + src.student + '|' + src.cp + '|' + src.n;
// take the student's own name out of anything that is copied for the screen
const calScrub = (t, nm) => {
  let s = String(t || '');
  String(nm || '').split(/[\s.,]+/).filter((w) => w.length >= 3).forEach((w) => {
    s = s.replace(new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\'s)?\\b', 'gi'), 'the student');
  });
  return s;
};
const calFromReview = (ctx, s) => {
  const tx = {}; Object.keys(s.txt || {}).forEach((k) => { tx[k] = calScrub(s.txt[k], ctx.student); });
  return {src: {cls: ctx.cls, student: ctx.student, cp: ctx.cp, n: s.n}, img: s.img ? {s: s.img.s, c: s.img.c} : null, txt: tx,
    notes: (s.notes || []).map((x) => ({k: x.k, t: calScrub(x.t, ctx.student), b: x.b || '', src: x.src})), label: '', pick: [], view: s.img ? 'pic' : 'text', reveal: false};
};
const calFromPv = (who, x, deck) => {
  const t = x.t || [], tx = {};
  CAL_TXT.forEach((p, i) => { if (t[i]) tx[p[0]] = calScrub(t[i], who.student); });
  const img = deck && t.length === 4 ? {u: 'slides/' + deck + '_' + x.n + '.jpg'} : null;
  return {src: {cls: who.cls, student: who.student, cp: who.cp, n: x.n}, img, txt: tx, notes: [], label: '', pick: [], view: img ? 'pic' : 'text', reveal: false};
};
// accepts anything, returns a clean screen payload or null (also used on what the screen hears)
const calClean = (w) => {
  if (!w || typeof w !== 'object' || !Array.isArray(w.items)) return null;
  const items = w.items.slice(0, 2).map((i) => {
    if (!i || typeof i !== 'object') return null;
    let img = null;
    if (i.img && typeof i.img === 'object') {
      if (typeof i.img.s === 'string' && CAL_PATH.test(i.img.s)) img = {s: i.img.s, c: Math.max(0, Math.min(8, Math.round(Number(i.img.c)) || 0))};
      else if (typeof i.img.u === 'string' && CAL_PATH.test(i.img.u)) img = {u: i.img.u};
    }
    const t = i.txt && typeof i.txt === 'object' ? i.txt : {}, txt = {};
    CAL_TXT.forEach((p) => { if (typeof t[p[0]] === 'string' && t[p[0]].trim()) txt[p[0]] = t[p[0]].slice(0, 400); });
    const notes = (Array.isArray(i.notes) ? i.notes : []).slice(0, 6).map((n) => n && typeof n === 'object' ? {k: CAL_KINDS.indexOf(n.k) >= 0 ? n.k : 'comment', t: agStr(n.t, 300), b: typeof n.b === 'string' && /^(ps|pe|ts|te|tg|tn)$/.test(n.b) ? n.b : ''} : null).filter((n) => n && n.t);
    return {img, txt, notes, view: i.view === 'text' || !img ? 'text' : 'pic', label: CAL_LBL[i.label] ? i.label : '', who: agStr(i.who, 40)};
  }).filter(Boolean);
  return items.length ? {v: 1, items, cap: agStr(w.cap, 120)} : null;
};
const calSig = (w) => { try { return JSON.stringify(w || null); } catch (e) { return ''; } };
const calWork = () => ({v: 1, cap: CAL.cap, items: CAL.items.map((i) => ({
  img: i.view === 'pic' ? i.img : null, txt: i.view === 'text' ? i.txt : {}, view: i.view, label: i.label, who: i.reveal ? i.src.student : '',
  notes: i.pick.slice().sort((a, b) => a - b).map((k) => i.notes[k]).filter(Boolean).map((n) => ({k: n.k, t: n.t, b: n.b}))
}))});
const calOnScreen = () => SCR.scene === 'work' && !SCR.off && !!SCR.work;
const calNamed = () => calOnScreen() && SCR.work.items.some((i) => i.who);

// ---- what the class sees ----
const calTextEl = (it) => {
  const tx = el('div', 'cal-tx');
  CAL_TXT.forEach((p) => { const d = el('div', 'cal-box' + (it.txt[p[0]] ? '' : ' empty')); d.append(el('i', '', p[1]), el('p', '', it.txt[p[0]] || 'Empty')); tx.append(d); });
  return tx;
};
const calCard = (it, tag) => {
  const c = el('div', 'cal-card' + (it.label ? ' lb-' + it.label : ''));
  const hd = el('div', 'cal-hd');
  if (tag) hd.append(el('span', 'cal-tag', tag));
  hd.append(el('span', 'cal-lb', it.label ? CAL_LBL[it.label] : 'Student work'));
  if (it.who) hd.append(el('span', 'cal-who', it.who));
  c.append(hd);
  const body = el('div', 'cal-body' + (it.notes.length ? ' has-notes' : ''));
  if (it.view === 'pic' && it.img) {
    const shot = el('div', 'cal-shot');
    shot.setAttribute('role', 'img'); shot.setAttribute('aria-label', 'A student\'s Growth Log slide' + (it.notes.length ? ' with ' + it.notes.length + ' numbered notes' : ''));
    if (it.img.s) {
      shot.style.backgroundImage = 'url("' + it.img.s + '")'; shot.style.backgroundSize = '300% 300%';
      shot.style.backgroundPosition = ((it.img.c % 3) * 50) + '% ' + (Math.floor(it.img.c / 3) * 50) + '%';
    } else {
      const im = el('img'); im.src = it.img.u; im.alt = '';
      im.addEventListener('error', () => shot.replaceWith(calTextEl(it)));
      shot.append(im);
    }
    const byBox = {};
    it.notes.forEach((n, i) => { if (n.b && PF_BOX[n.b]) (byBox[n.b] = byBox[n.b] || []).push([i + 1, n.k]); });
    Object.keys(byBox).forEach((b) => {
      const r = PF_BOX[b], g = el('div', 'cal-rg');
      g.style.left = r[0] + '%'; g.style.top = r[1] + '%'; g.style.width = r[2] + '%'; g.style.height = r[3] + '%';
      const ps = el('div', 'cal-pins'); byBox[b].forEach((x) => ps.append(el('span', 'cal-pin k-' + x[1], String(x[0])))); g.append(ps);
      shot.append(g);
    });
    body.append(shot);
  } else body.append(calTextEl(it));
  if (it.notes.length) {
    const ol = el('ol', 'cal-notes');
    it.notes.forEach((n, i) => { const li = el('li', 'cal-note'); const tx = el('div'); tx.append(el('b', '', PF_KIND[n.k] || n.k), el('span', '', n.t)); li.append(el('span', 'cal-pin k-' + n.k, String(i + 1)), tx); ol.append(li); });
    body.append(ol);
  }
  c.append(body);
  return c;
};
const calScene = (w) => {
  const fit = el('div', 'cal-fit');
  const r = el('div', 'cal-sc n' + ((w && w.items.length) || 1));
  if (!w) { r.append(el('p', 'cal-cap', 'Eyes up')); fit.append(r); return fit; }
  const top = el('div', 'cal-top');
  top.append(el('span', 'cal-eye', w.items.length > 1 ? 'Compare these two' : 'Look at this work'));
  if (w.cap) top.append(el('p', 'cal-cap', w.cap));
  r.append(top);
  const g = el('div', 'cal-grid');
  w.items.forEach((it, i) => g.append(calCard(it, w.items.length > 1 ? (i ? 'B' : 'A') : '')));
  r.append(g); fit.append(r);
  return fit;
};

// ---- host actions ----
const calPush = () => {
  const w = calClean(calWork()); if (!w) return;
  if (!calOnScreen()) CAL.prev = {scene: SCR.scene, step: SCR.step, slide: SCR.slide, msg: SCR.msg, end: SCR.end, off: SCR.off};
  SCR.work = w; SCR.scene = 'work'; SCR.step = -1; SCR.off = false;
  rmSync(); rmRedraw(); pjSend();
};
const calStop = () => {
  CAL.items.forEach((i) => { i.reveal = false; });
  const p = CAL.prev;
  if (p && p.scene !== 'work') { SCR.scene = p.scene; SCR.step = p.step; SCR.slide = p.slide; SCR.msg = p.msg; SCR.end = p.end; SCR.off = !!p.off; }
  else { SCR.scene = 'pause'; SCR.step = -1; }
  SCR.work = null; CAL.prev = null;
  rmSync(); rmRedraw(); pjSend();
};
const calAdd = (it, side) => {
  if (side && CAL.items.length && calKey(CAL.items[0].src) !== calKey(it.src)) CAL.items = [CAL.items[0], it];
  else if (!side) { CAL.items = [it]; CAL.cap = ''; }
  CAL.open = true; calDraw();
};
// the two buttons under every slide in a profile, the Flags preview and the Students page
const calBtns = (make) => {
  const w = el('div', 'cal-acts');
  const a = el('button', 'gl-btn q cal-go', 'Project to class'); a.type = 'button';
  a.title = 'Preview this entry for the class screen with the name hidden';
  a.addEventListener('click', (e) => { e.stopPropagation(); calAdd(make(), false); });
  const b = el('button', 'gl-chip cal-add', 'Add to side by side'); b.type = 'button';
  b.title = 'Show this entry next to the one you picked first';
  b.addEventListener('click', (e) => { e.stopPropagation(); calAdd(make(), true); });
  w.append(a, b);
  return w;
};

// ---- the host panel: preview first, then project ----
let CAL_EL = null, CAL_FOCUS = null;
const calChip = (label, on, fn, ck, dis) => {
  const b = el('button', 'gl-chip' + (on ? ' on' : ''), label); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (ck) b.dataset.ck = ck; if (dis) b.disabled = true;
  b.addEventListener('click', () => { CAL_FOCUS = ck || null; fn(); });
  return b;
};
const calBtn = (label, cls, fn, ck) => { const b = el('button', cls, label); b.type = 'button'; if (ck) b.dataset.ck = ck; b.addEventListener('click', () => { CAL_FOCUS = ck || null; fn(); }); return b; };
const calPrevEl = () => { const f = el('div', 'cal-frame'); f.append(calScene(calClean(calWork()))); return f; };
const calItemEl = (it, i) => {
  const tag = CAL.items.length > 1 ? (i ? 'B' : 'A') : '';
  const fs = el('section', 'cal-it'); fs.setAttribute('aria-label', 'Entry ' + (tag || ''));
  const top = el('div', 'cal-it-h');
  top.append(el('b', '', tag ? 'Entry ' + tag : 'Entry'));
  top.append(el('span', 'gl-muted', 'Only you see this: ' + it.src.student + ', Class ' + it.src.cls + (it.src.cp === 'portal' ? ', Growth Log portal entry' : ', CP' + it.src.cp + ', slide ' + it.src.n)));
  top.append(calBtn('Remove', 'gl-chip cal-rm', () => { CAL.items.splice(i, 1); calDraw(); }, 'rm' + i));
  fs.append(top);
  const r1 = el('div', 'gl-rm-row'); r1.setAttribute('role', 'group'); r1.setAttribute('aria-label', 'Label'); r1.append(el('span', 'gl-rm-l', 'Label'));
  [['', 'None'], ['ex', 'Exemplar'], ['ny', 'Not yet'], ['hl', 'Highlight']].forEach((p) => r1.append(calChip(p[1], it.label === p[0], () => { it.label = p[0]; calDraw(); }, 'lb' + i + p[0])));
  fs.append(r1);
  const r2 = el('div', 'gl-rm-row'); r2.setAttribute('role', 'group'); r2.setAttribute('aria-label', 'Show'); r2.append(el('span', 'gl-rm-l', 'Show'));
  r2.append(calChip('Slide picture', it.view === 'pic', () => { it.view = 'pic'; calDraw(); }, 'vp' + i, !it.img));
  r2.append(calChip('Text only', it.view === 'text', () => { it.view = 'text'; calDraw(); }, 'vt' + i));
  fs.append(r2);
  if (!it.img) fs.append(el('p', 'gl-muted', 'No slide picture was saved for this entry, so the class sees the text boxes.'));
  if (it.notes.length) {
    const nb = el('div', 'cal-nl'); nb.append(el('span', 'gl-rm-l', 'Notes to show'));
    it.notes.forEach((n, k) => {
      const lb = el('label', 'cal-nck'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = it.pick.indexOf(k) >= 0; cb.dataset.ck = 'nt' + i + '-' + k;
      cb.addEventListener('change', () => { CAL_FOCUS = cb.dataset.ck; const at = it.pick.indexOf(k); if (cb.checked && at < 0) it.pick.push(k); if (!cb.checked && at >= 0) it.pick.splice(at, 1); calDraw(); });
      const tx = el('span'); tx.append(el('span', 'pf-pin k-' + n.k, ''), el('b', '', (PF_KIND[n.k] || n.k) + ' '), document.createTextNode(n.t));
      lb.append(cb, tx); nb.append(lb);
    });
    fs.append(nb);
  }
  if (it.label === 'ny' && it.src.cls === SCR.cls) fs.append(el('p', 'cal-warn', 'This entry is from Class ' + it.src.cls + ', the class on the screen now. Classmates may recognise it. Work from another section or an earlier checkpoint is safer for a Not yet example.'));
  if (calOnScreen()) {
    const on = SCR.work.items[i] && SCR.work.items[i].who;
    const r3 = el('div', 'gl-rm-row'); r3.append(el('span', 'gl-rm-l', 'Name'));
    if (on || it.reveal) r3.append(calBtn('Hide name', 'gl-chip', () => { it.reveal = false; calPush(); calDraw(); }, 'hd' + i));
    else if (CAL.arm === i) r3.append(calBtn('Tap again to show ' + it.src.student + ' on the screen', 'gl-chip cal-arm', () => { clearTimeout(CAL.armT); CAL.arm = -1; it.reveal = true; calPush(); calDraw(); }, 'rv' + i));
    else r3.append(calBtn('Reveal name', 'gl-chip', () => { CAL.arm = i; clearTimeout(CAL.armT); CAL.armT = setTimeout(() => { CAL.arm = -1; calDraw(); }, 4000); calDraw(); }, 'rv' + i));
    r3.append(el('span', 'gl-muted', on ? 'The name is on the screen.' : 'Hidden. Revealing takes two taps.'));
    fs.append(r3);
  }
  return fs;
};
const calDraw = () => {
  const root = document.querySelector('.gl'); if (!root) return;
  if (!CAL_EL) { CAL_EL = el('div', 'cal-pop'); root.append(CAL_EL); }
  root.classList.toggle('cal-has1', CAL.items.length > 0);
  if (SCR.follow) { CAL_EL.replaceChildren(); return; }
  if (!CAL.open) {
    if (!calOnScreen()) { CAL_EL.replaceChildren(); return; }
    const pill = el('div', 'cal-pill'); pill.setAttribute('role', 'status');
    pill.append(el('i', 'gl-rm-dot on'), el('span', '', calNamed() ? 'Student work on screen, a name is showing' : 'Student work on screen, names hidden'));
    pill.append(calBtn('Open', 'gl-chip', () => { CAL.open = true; calDraw(); }), calBtn('Stop', 'gl-chip', () => { calStop(); calDraw(); }));
    CAL_EL.replaceChildren(pill); return;
  }
  const old = CAL_EL.querySelector('.cal-bd'), keep = old ? old.scrollTop : 0, again = !!old;
  const ov = el('div', 'pv-ov cal-ov' + (again ? ' still' : ''));
  ov.addEventListener('click', (ev) => { if (ev.target === ov) { CAL.open = false; calDraw(); } });
  const pn = el('div', 'pv-pn cal-pn'); pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'true'); pn.setAttribute('aria-labelledby', 'cal-h');
  const hd = el('div', 'pv-hd'); const h = el('h3', '', 'Project to class'); h.id = 'cal-h'; hd.append(h);
  hd.append(calBtn('Close', 'gl-chip pv-x', () => { CAL.open = false; calDraw(); }, 'x'));
  pn.append(hd);
  const bd = el('div', 'pv-bd cal-bd');
  const w = calClean(calWork()), on = calOnScreen(), same = on && calSig(w) === calSig(SCR.work);
  const st = el('div', 'cal-st'); st.setAttribute('role', 'status');
  st.append(el('i', 'gl-rm-dot' + (on ? ' on' : '')), el('span', '', !CAL.items.length ? 'Nothing picked yet.' : !on ? 'Not on the class screen yet. Check the preview, then press Project now.' : same ? (calNamed() ? 'On the class screen now. A name is showing.' : 'On the class screen now. Names are hidden.') : 'On the class screen, but your changes are not sent yet.'));
  bd.append(st);
  if (!CAL.items.length) {
    bd.append(el('p', 'gl-msg', 'Open a student profile or a Flags preview and press Project to class under a slide.'));
    if (on) bd.append(calBtn('Stop projecting', 'gl-btn', () => { calStop(); calDraw(); }, 'stop'));
  } else {
    const cols = el('div', 'cal-cols');
    const left = el('div', 'cal-l');
    left.append(el('p', 'gl-muted cal-pvh', 'Class screen preview. This is exactly what students will see.'), calPrevEl());
    const acts = el('div', 'gl-rm-row cal-do');
    if (!on) acts.append(calBtn('Project now', 'gl-btn', () => { calPush(); calDraw(); }, 'go'));
    else {
      if (!same) acts.append(calBtn('Update the screen', 'gl-btn', () => { calPush(); calDraw(); }, 'go'));
      acts.append(calBtn('Stop projecting', same ? 'gl-btn' : 'gl-btn q', () => { calStop(); calDraw(); }, 'stop'));
    }
    left.append(acts);
    if (on) left.append(el('p', 'gl-muted', 'Stop projecting puts back what the screen showed before.'));
    const right = el('div', 'cal-r');
    CAL.items.forEach((it, i) => right.append(calItemEl(it, i)));
    if (CAL.items.length === 1) right.append(el('p', 'gl-muted cal-tip', 'Side by side: open another entry and press Add to side by side, for example an Exemplar next to a Not yet.'));
    const cf = el('div', 'cal-capf');
    const lab = el('label', 'gl-rm-l', 'Question for the class'); lab.htmlFor = 'cal-cap';
    const inp = el('input', 'gl-rm-in'); inp.id = 'cal-cap'; inp.type = 'text'; inp.maxLength = 120; inp.autocomplete = 'off'; inp.value = CAL.cap; inp.placeholder = 'Optional, like: What makes this strong?'; inp.dataset.ck = 'cap';
    inp.addEventListener('input', () => { CAL.cap = inp.value.slice(0, 120); const f = left.querySelector('.cal-frame'); if (f) f.replaceWith(calPrevEl()); calStatusOnly(st); });
    const sug = el('div', 'gl-rm-row');
    const asks = []; CAL.items.forEach((it) => { if (it.label && asks.indexOf(CAL_ASK[it.label]) < 0) asks.push(CAL_ASK[it.label]); });
    if (CAL.items.length > 1) asks.push('What is the difference between A and B?');
    asks.forEach((q, k) => sug.append(calChip(q, CAL.cap === q, () => { CAL.cap = q; calDraw(); }, 'q' + k)));
    cf.append(lab, inp); if (asks.length) cf.append(sug);
    right.append(cf);
    right.append(el('p', 'gl-muted cal-tip', 'Pictures inside the work can still show a name or a face, and the class can see the screen. Check the preview before you project. Nothing here changes a grade or is sent to a student.'));
    cols.append(left, right); bd.append(cols);
  }
  pn.append(bd); ov.append(pn);
  CAL_EL.replaceChildren(ov);
  if (keep) bd.scrollTop = keep;
  const fk = CAL_FOCUS; CAL_FOCUS = null;
  setTimeout(() => { try { const t = fk && CAL_EL.querySelector('[data-ck="' + fk + '"]'); (t || (again ? null : pn.querySelector('.pv-x')) || {focus: () => {}}).focus({preventScroll: true}); } catch (e) { /* focus is best effort */ } }, 20);
};
// only the status line, while the host types the question
const calStatusOnly = (st) => {
  if (!calOnScreen()) return;
  const same = calSig(calClean(calWork())) === calSig(SCR.work);
  const sp = st.querySelector('span'); if (sp) sp.textContent = same ? (calNamed() ? 'On the class screen now. A name is showing.' : 'On the class screen now. Names are hidden.') : 'On the class screen, but your changes are not sent yet.';
  const go = CAL_EL.querySelector('[data-ck="go"]'); if (!go && !same) { CAL_FOCUS = 'cap'; calDraw(); }
};
window.__calDraw = () => { if (CAL.open || CAL_EL) calDraw(); };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && CAL.open) { e.preventDefault(); e.stopImmediatePropagation(); CAL.open = false; calDraw(); }
}, true);

// ===== Brand: the name in the header and the browser tab. Set desc to the chosen descriptor, e.g. 'Learning Console'. =====
const BRAND = {name: 'Helm', desc: 'Learning Console', tagline: 'Take the helm of learning.'};
{
  // the header shows the logo lockup (helm-lockup-white.png); its alt text carries the name
  const lg = document.querySelector('#gl-title .gl-logo'); if (lg) lg.alt = BRAND.name + (BRAND.desc ? ' ' + BRAND.desc : '');
  const tg = document.getElementById('gl-tagline'); if (tg) { tg.textContent = BRAND.tagline; tg.hidden = !BRAND.tagline; }
  document.title = BRAND.name + (BRAND.desc ? ' | ' + BRAND.desc : '') + '';
}

// ===== Daily Growth Log portal inside Helm (v32, 3 Dec 2026) =====
// Reads the portal's Sheet (the one saved under Class run) with the same Google Sheets access: Config, Roster (columns A to F only,
// never the PIN columns), Sessions, MCStudents and MCFeed. Everything here is read only. The slide review, posted grades and every
// screen that used them keep working as before; the portal data is added beside them, and a setting picks which one leads.
const GL_PORTAL = HELM_SET('growthLog.portal');
const GL = {state: 'off', msg: '', at: 0, busy: false, cfg: {}, roster: [], sessions: [], mcs: [], feed: [], byKey: {}, unmatched: [], classes: [], src: 'auto', timer: 0, heard: false, open: ''};
const glStr = (v) => (v === undefined || v === null ? '' : String(v));
const glClassOf = (courseName) => { const m = /(\d+\.\d+)/.exec(glStr(courseName)); return m ? m[1] : glStr(courseName).trim(); };
const glTable = (rows) => { const h = (rows[0] || []).map(glStr); return rows.slice(1).filter((r) => r && r.some((x) => glStr(x) !== '')).map((r) => gsObj(h, r)); };
const glJson = (v, d) => { if (v && typeof v === 'object') return v; try { const x = JSON.parse(glStr(v) || 'null'); return x === null ? d : x; } catch (e) { return d; } };
const glCpOf = (launchName) => { const s = glStr(launchName); const m = /cp\s*(\d+)/i.exec(s) || /checkpoint\s*(\d+)/i.exec(s) || /(\d+)/.exec(s); return m ? Number(m[1]) : null; };
const glWords = (s) => glStr(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
// Helm knows a student by class and a short name ("Joy L."); the portal by school email and full name. Match on class, first name, then last initial.
const glMatch = () => {
  const helm = (rowsOf('posted') || []).map((r) => ({cls: r['class'], student: r.student, w: glWords(r.student)}));
  const byKey = {}, unmatched = [];
  GL.roster.forEach((r) => {
    const cls = glClassOf(r.courseName); const w = glWords(r.name);
    let c = helm.filter((h) => h.cls === cls && h.w[0] && h.w[0] === w[0]);
    if (c.length > 1) { const li = (w[w.length - 1] || '')[0]; const c2 = c.filter((h) => h.w[1] && h.w[1][0] === li); if (c2.length) c = c2; }
    if (!c.length) c = helm.filter((h) => h.cls === cls && glWords(r.name).join(' ') === h.w.join(' '));
    const k = c.length === 1 ? c[0].cls + '|' + c[0].student : '';
    if (k && !byKey[k]) byKey[k] = r.id; else unmatched.push({id: r.id, name: r.name, cls});
  });
  GL.byKey = byKey; GL.unmatched = unmatched;
};
const glStudent = (cls, student) => {
  const id = GL.byKey[cls + '|' + student]; if (!id) return null;
  const r = GL.roster.find((x) => x.id === id) || {};
  const m = GL.mcs.find((x) => glStr(x.id).toLowerCase() === id) || null;
  const ss = GL.sessions.filter((s) => glStr(s.studentId).toLowerCase() === id).sort((a, b) => (Number(a.entryNo) || 0) - (Number(b.entryNo) || 0));
  return {id, name: r.name || '', cls: glClassOf(r.courseName), mc: m, sessions: ss};
};
const glLaunchName = (launchId) => (glStr(launchId) && glStr(launchId) === glStr(GL.cfg.launchId) ? glStr(GL.cfg.launchName) || 'Current launch' : 'Earlier launch');
const glDone = (s) => glStr(s.status) === 'complete';
const glSourceLabel = {auto: 'Auto: the portal once a student has portal entries, the slides until then', portal: 'Growth Log portal only', slides: 'Slide review only (as before)'};
// Which source leads for one student: 'portal' or 'slides'.
const glLeads = (cls, student) => {
  if (GL.src === 'slides' || GL.state !== 'ok') return 'slides';
  if (GL.src === 'portal') return 'portal';
  const g = glStudent(cls, student); return g && g.sessions.some(glDone) ? 'portal' : 'slides';
};
const glRead = async (range) => { try { return await gsRead(range); } catch (e) { if (e && e.code && GS_STOP.indexOf(e.code) >= 0 && e.code !== 'tool_error') throw e; return null; } };
// Student-level portal data (roster, entries, per-student numbers) reaches Helm in data/portal.json, written by the refresh runs
// from the school Sheet on the teacher's school account. The feed Sheet linked in Class run holds counts only (the teacher, 3 Dec: no names in a personal Drive).
const glFile = async () => {
  try { const r = await fetch('data/portal.json', {cache: 'no-cache'}); if (!r.ok) return null; const j = await r.json(); return j && typeof j === 'object' ? j : null; } catch (e) { return null; }
};
const glLoad = async (force) => {
  if (GL.busy || (document.hidden && !force)) return;
  GL.busy = true; if (GL.state === 'off') GL.state = 'loading'; glRedraw();
  let c = {}, ro = null, se = null, ms = null, fd = null, sheetErr = '';
  if (GS.id && CAN_EDIT) {
    try {
      const cfg = await gsRead('Config!A1:B120');
      (cfg || []).forEach((r) => { if (r && r[0] !== undefined && glStr(r[0])) c[glStr(r[0])] = r[1]; });
      ro = await glRead('Roster!A1:F500');
      se = await glRead('Sessions!A1:CZ4000');
      ms = await glRead('MCStudents!A1:P500');
      fd = await glRead('MCFeed!A1:X60');
      if (window.__glcRows) await window.__glcRows(cfg, ro, se);
    } catch (e) { gsFail(e); sheetErr = GS.msg || 'The Sheet could not be read.'; }
  }
  const fl = await glFile();
  const tbl = (x) => (x && x.length > 1 ? glTable(x) : null);
  const fcfg = (fl && fl.config) || {};
  GL.cfg = Object.assign({}, fcfg, c);
  GL.roster = (tbl(ro) || (fl && fl.roster) || []).map((r) => ({id: glStr(r.id).toLowerCase(), name: glStr(r.name), courseId: glStr(r.courseId), courseName: glStr(r.courseName), active: glStr(r.active)})).filter((r) => r.id && r.active !== 'false' && r.active !== 'FALSE');
  GL.sessions = tbl(se) || (fl && fl.sessions) || [];
  GL.mcs = tbl(ms) || (fl && fl.students) || [];
  GL.feed = tbl(fd) || (fl && fl.feed) || [];
  GL.fileAsOf = fl ? glStr(fl.asOf) : '';
  GL.classes = Array.from(new Set(GL.roster.map((r) => glClassOf(r.courseName)).concat(GL.feed.map((x) => glClassOf(x['class']))).filter(Boolean))).sort();
  glMatch(); glClassChips();
  if (!GL.roster.length && !GL.feed.length) { GL.state = sheetErr ? 'err' : (GS.id || fl ? 'ok' : 'off'); GL.msg = sheetErr; }
  else { GL.state = 'ok'; GL.msg = sheetErr; }
  GL.at = Date.now();
  GL.busy = false; glRedraw();
};
const glRedraw = () => { ['glhost', 'glstudent', 'glgrades', 'glconsole'].forEach((n) => dash.draw(n)); if (dash.params().profOpen) dash.draw('profpop'); };
// classes the portal knows that Helm's buttons do not (any name, not only short class names): add a button so Class run can drive them
const glClassChips = () => {
  GL.classes.forEach((k) => {
    if (PJ_CLASSES.indexOf(k) < 0) PJ_CLASSES.push(k);
    const first = document.querySelector('[data-hm-class]');
    if (first && !document.querySelector('[data-hm-class="' + CSS.escape(k) + '"]')) {
      const b = el('button', 'gl-chip', k); b.type = 'button'; b.dataset.hmClass = k;
      b.addEventListener('click', () => { SCR.cls = k; dash.setParams({pjClass: k}); rmSync(); rmRedraw(); if (SCR.live && !SCR.off) pjSend(); });
      first.parentNode.append(b);
    }
  });
};
const glLink = (cls) => GL_PORTAL + '?cls=' + encodeURIComponent(cls);
const glDrive = (m) => (m && /^[A-Za-z0-9_-]{10,}$/.test(glStr(m.id)) ? 'https://drive.google.com/file/d/' + m.id + '/view' : '');
const glWhen = (v) => { const t = Date.parse(glStr(v)); return isFinite(t) ? new Date(t).toLocaleString('en-GB', {timeZone: HELM_TZ(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : ''; };
const GL_FLAG = {thin_details: 'Thin details', same_photo: 'Same photo at start and end', no_change: 'End reads like the start', no_mid: 'Skipped the Mid State'};
const glStatus = (s) => ({complete: 'Complete', working: 'Working', paused: 'Paused', suspended: 'Suspended', mid: 'At the Mid State', starting: 'Starting'}[glStr(s.status)] || glStr(s.status) || 'Unknown');
// one portal entry, as a card (used in the profile)
const glEntry = (s, g) => {
  const card = el('div', 'gl-pe');
  const hd = el('div', 'gl-pe-hd');
  const kind = glStr(s.launchKind) || (glStr(s.mode) === 'class' ? 'class' : glStr(s.mode) === 'home' ? 'home' : 'solo');
  hd.append(el('b', '', 'Entry ' + (glStr(s.entryNo) || '?')), el('span', 'gl-pe-st st-' + glStr(s.status), glStatus(s)), el('span', 'gl-muted', [glLaunchName(s.launchId), kind === 'class' ? 'live in class' : kind, glWhen(s.completedAt || s.updatedAt || s.createdAt), s.workedMinutes ? Math.round(Number(s.workedMinutes)) + ' min' : ''].filter(Boolean).join(' · ')));
  card.append(hd);
  const two = el('div', 'gl-pe-two');
  const side = (t, det, goal, gl, media) => {
    const d = el('div', 'gl-pe-side'); d.append(el('span', 'gl-rm-l', t));
    d.append(el('p', '', glStr(det) || 'Nothing written.'));
    if (glStr(goal)) { const p = el('p', 'gl-muted'); p.append(el('b', '', gl + ': '), document.createTextNode(glStr(goal))); d.append(p); }
    const ml = glJson(media, []); if (Array.isArray(ml) && ml.length) { const r = el('div', 'gl-pe-media'); ml.slice(0, 4).forEach((m, i) => { const u = glDrive(m); if (u) { const a = el('a', 'gl-chip', (m.type === 'video' ? 'Video ' : 'Picture ') + (i + 1)); a.href = u; a.target = '_blank'; a.rel = 'noopener'; r.append(a); } }); if (r.children.length) d.append(r); }
    return d;
  };
  two.append(side('Starting State', s.startDetails, s.goalsToday, 'Goal today', s.startMedia), side('Ending State', s.endDetails, s.goalsNext, 'Next goal', s.endMedia));
  card.append(two);
  if (glStr(s.midDetails)) { const p = el('p', 'gl-muted'); p.append(el('b', '', 'Mid State: '), document.createTextNode(glStr(s.midDetails))); card.append(p); }
  const facts = [];
  if (glStr(s.goalMet)) facts.push('Goal met: ' + glStr(s.goalMet) + (glStr(s.goalNote) ? ' (' + glStr(s.goalNote) + ')' : ''));
  const rat = ['ratingProgress', 'ratingFocus', 'ratingCollab', 'ratingThinking', 'ratingCreativity'].map((k) => Number(s[k]) || 0);
  if (rat.some(Boolean)) facts.push('Self ratings: progress ' + rat[0] + ', focus ' + rat[1] + ', collaboration ' + rat[2] + ', thinking ' + rat[3] + ', creativity ' + rat[4] + ' (out of 5)');
  if (glStr(s.reviewedAt)) facts.push('Reviewed: evidence ' + glStr(s.reviewQ) + ', growth ' + glStr(s.reviewImp) + (glStr(s.reviewNote) ? '. ' + glStr(s.reviewNote) : ''));
  if (glStr(s.growthOverride) !== '') facts.push('Growth score set by you: ' + glStr(s.growthOverride));
  if (glStr(s.coopId)) facts.push('Coop entry');
  if (glStr(s.checkComment)) facts.push('Your comment: ' + glStr(s.checkComment));
  facts.forEach((t) => card.append(el('p', 'gl-muted', t)));
  const fl = glJson(s.flags, []);
  if (Array.isArray(fl) && fl.length) { const r = el('div', 'gl-pe-flags'); fl.forEach((f) => r.append(el('span', 'gl-pe-flag', GL_FLAG[f] || glStr(f)))); if (!glStr(s.checkedAt)) r.append(el('span', 'gl-muted', 'not checked yet')); card.append(r); }
  // project this entry with the name hidden (text only; portal pictures stay in Drive)
  if (typeof calBtns === 'function') card.append(calBtns(() => ({src: {cls: g.cls, student: g.student, cp: 'portal', n: 'e' + (glStr(s.entryNo) || '0') + '-' + glStr(s.id).slice(0, 8)}, img: null,
    txt: {ts: calScrub(s.startDetails, g.student + ' ' + g.name), te: calScrub(s.endDetails, g.student + ' ' + g.name), tg: calScrub(s.goalsToday, g.student + ' ' + g.name), tn: calScrub(s.goalsNext, g.student + ' ' + g.name)},
    notes: [], label: '', pick: [], view: 'text', reveal: false})));
  return card;
};
// the Growth Log section at the top of a student profile
const glProfileSec = (cls, student) => {
  const sec = el('section', 'pf-sec gl-pf');
  sec.append(el('h4', '', 'Daily Growth Log portal'));
  if (GL.state !== 'ok' || !GL.roster.length) {
    if (GL.state === 'ok' || GL.state === 'off') { sec.append(el('p', 'gl-muted', 'Portal entries show here after the next refresh run brings them in from the school Sheet.')); return sec; } sec.append(el('p', 'gl-muted', GL.state === 'err' ? (GL.msg || 'The Sheet could not be read.') : 'Reading the Growth Log Sheet…')); return sec; }
  const g = glStudent(cls, student);
  if (!g) { sec.append(el('p', 'gl-muted', 'No match in the portal roster for ' + student + ' in ' + cls + '. Check the Growth Log card on the Students page.')); return sec; }
  g.student = student;
  const m = g.mc || {};
  const done = g.sessions.filter(glDone);
  const tiles = el('div', 'pf-tiles');
  const tile = (big, small) => { const t = el('div', 'pf-tile'); t.append(el('b', '', big), el('span', 'gl-muted', small)); return t; };
  tiles.append(tile((glStr(m.done) || String(done.length)) + ' of ' + (glStr(m.assigned) || glStr(GL.cfg.sessionsRequired) || '3'), 'Entries done, ' + (glStr(GL.cfg.launchName) || 'this launch')));
  tiles.append(tile(glStr(m.avgGrowth) !== '' ? glStr(m.avgGrowth) : '—', 'Growth score (quota ' + (glStr(GL.cfg.growthQuota) || '70') + ')'));
  tiles.append(tile(glStr(m.met) === 'true' || m.met === true ? 'Yes' : (glStr(m.avgGrowth) !== '' ? 'Not yet' : '—'), 'Met growth quota'));
  tiles.append(tile(String(Math.round(done.reduce((t, s) => t + (Number(s.workedMinutes) || 0), 0))), 'Minutes logged, all entries'));
  sec.append(tiles);
  sec.append(el('p', 'gl-muted', 'Leading source for this student: ' + (glLeads(cls, student) === 'portal' ? 'the Growth Log portal.' : 'the slide review, until portal entries arrive.') + ' Portal name: ' + g.name + '.'));
  if (!g.sessions.length) sec.append(el('p', 'gl-msg', 'No portal entries yet.'));
  g.sessions.slice().reverse().slice(0, 12).forEach((s) => sec.append(glEntry(s, g)));
  if (g.sessions.length > 12) sec.append(el('p', 'gl-muted', (g.sessions.length - 12) + ' older entries not shown.'));
  return sec;
};
const glHead = (f) => {
  const row = el('div', 'gl-rm-row');
  const src = (GL.fileAsOf ? 'Entries as of the refresh run ' + glWhen(GL.fileAsOf) + '. ' : 'No portal entries from a refresh run yet. ') + (GS.id ? 'Counts from the feed Sheet, read ' + clk(GL.at) + '.' : 'Counts need the feed Sheet link in the Remote, Class run.');
  const st = el('span', 'gl-muted', GL.state === 'ok' ? GL.roster.length + ' students, ' + GL.sessions.length + ' entries. ' + src + (GL.msg ? ' ' + GL.msg : '') : GL.state === 'err' ? (GL.msg || 'The Sheet could not be read.') : GL.state === 'off' ? 'Not linked yet. ' + src : 'Reading…');
  st.setAttribute('role', 'status'); row.append(st);
  { const b = el('button', 'gl-chip', GL.busy ? 'Reading…' : 'Read now'); b.type = 'button'; b.disabled = GL.busy; b.addEventListener('click', () => { GS.stopped = false; GS.srv = ''; glLoad(true); }); row.append(b); }
  f.append(row);
};
// Host desk: class totals and who to look at, from the portal
dash.draw('glhost', (box) => {
  const f = document.createDocumentFragment(); glHead(f);
  if (GL.state === 'ok') {
    const tb = el('div', 'gl-gp'); const h = el('div', 'gl-head gl-gp-r'); ['Class', 'Started', 'Entries done', 'Growth', 'Met quota', 'Flags to check', 'Student link'].forEach((t) => h.append(el('span', '', t))); tb.append(h);
    GL.classes.forEach((k) => {
      const fd = GL.feed.find((x) => glClassOf(x['class']) === k) || {};
      const ss = GL.mcs.filter((x) => glClassOf(x['class']) === k);
      const r = el('div', 'gl-gp-r');
      const lk = el('button', 'gl-chip', 'Copy link'); lk.type = 'button'; lk.title = glLink(k);
      lk.addEventListener('click', () => { try { navigator.clipboard.writeText(glLink(k)); lk.textContent = 'Copied'; } catch (e) { lk.textContent = 'Copy failed'; } });
      r.append(el('span', '', k), el('span', '', (glStr(fd.started) || '0') + ' of ' + (glStr(fd.enrolled) || String(GL.roster.filter((x) => glClassOf(x.courseName) === k).length))), el('span', '', glStr(fd.entriesDone) || String(ss.reduce((t, x) => t + (Number(x.done) || 0), 0))),
        el('span', '', glStr(fd.avgGrowth) || '—'), el('span', '', glStr(fd.quotaMet) || '0'), el('span', '', String(ss.reduce((t, x) => t + (Number(x.flagged) || 0), 0))), lk);
      tb.append(r);
    });
    f.append(tb);
    const look = GL.mcs.filter((x) => Number(x.flagged) > 0 || glStr(x.underQuota) === 'true').slice(0, 30);
    if (look.length) {
      f.append(el('p', 'gl-rm-l', 'Look at these entries'));
      const ul = el('div', 'gl-gp-look');
      look.forEach((x) => {
        const hk = Object.keys(GL.byKey).find((k) => GL.byKey[k] === glStr(x.id).toLowerCase());
        const b = el('button', 'gl-chip', (hk ? hk.split('|')[1] : x.name) + ' (' + glClassOf(x['class']) + ')' + (Number(x.flagged) ? ', ' + x.flagged + ' flagged' : '') + (glStr(x.underQuota) === 'true' ? ', under quota' : '')); b.type = 'button';
        if (hk) b.addEventListener('click', () => openProfile(hk.split('|')[0], hk.split('|')[1], '')); else b.disabled = true;
        ul.append(b);
      });
      f.append(ul);
    } else f.append(el('p', 'gl-muted', GL.sessions.length ? 'No flagged entries waiting and nobody under quota.' : 'No portal entries yet. Once students log, flagged entries and students under quota show here.'));
  }
  box.replaceChildren(f);
});
// Students page: the picked student's portal record, short
dash.draw('glstudent', (box) => {
  const m = rowsOf('marks'); const f = document.createDocumentFragment(); glHead(f);
  if (GL.state === 'ok' && m && m.length) {
    const id = pickId(m); const r = m.find((x) => x.id === id);
    if (r) {
      const g = glStudent(r['class'], r.student);
      if (!g) f.append(el('p', 'gl-muted', 'No match for ' + r.student + ' in the portal roster.'));
      else {
        const done = g.sessions.filter(glDone), mc = g.mc || {};
        f.append(el('p', '', g.name + ': ' + done.length + ' complete entr' + (done.length === 1 ? 'y' : 'ies') + ' in all, ' + (glStr(mc.done) || '0') + ' of ' + (glStr(mc.assigned) || glStr(GL.cfg.sessionsRequired) || '3') + ' in ' + (glStr(GL.cfg.launchName) || 'this launch') + '. Growth score ' + (glStr(mc.avgGrowth) || 'not scored yet') + '. Leading source: ' + (glLeads(r['class'], r.student) === 'portal' ? 'portal.' : 'slide review.')));
        const b = el('button', 'gl-btn q', 'Open the profile with portal entries'); b.type = 'button'; b.addEventListener('click', () => openProfile(r['class'], r.student, '')); f.append(b);
      }
    }
  }
  if (GL.state === 'ok' && GL.unmatched.length) {
    const d = el('details'); d.append(el('summary', '', GL.unmatched.length + ' portal student' + (GL.unmatched.length === 1 ? '' : 's') + ' not matched to a Helm name'));
    d.append(el('p', '', GL.unmatched.map((u) => u.name + ' (' + u.cls + ')').join(', '))); f.append(d);
  }
  box.replaceChildren(f);
});
// Grades page: the portal's numbers beside the posted grade, and the source setting
dash.draw('glgrades', (box) => {
  const f = document.createDocumentFragment(); glHead(f);
  const sw = el('div', 'gl-scope'); sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', 'Leading source'); sw.append(el('span', 'gl-muted', 'Leading source'));
  ['auto', 'portal', 'slides'].forEach((k) => { const l = el('label'); const i = el('input'); i.type = 'radio'; i.name = 'gl-src'; i.value = k; i.checked = GL.src === k; i.disabled = !CAN_EDIT;
    i.addEventListener('change', async () => { GL.src = k; glRedraw(); try { const db = await claude.use('db'); if (db) await db.doc('ops/glsource').set({mode: k, at: Date.now()}); } catch (e) { /* kept for this visit */ } });
    l.append(i, document.createTextNode(' ' + {auto: 'Auto', portal: 'Portal', slides: 'Slides'}[k])); sw.append(l); });
  f.append(sw, el('p', 'gl-muted', glSourceLabel[GL.src] + '. Posted grades only change on a refresh run, which reads this setting. Nothing is written to gradebook or Classroom from here.'));
  if (GL.state === 'ok') {
    const posted = rowsOf('posted') || [];
    const P = dash.params(); const only = P.glgCls || '';
    const ch = el('div', 'gl-scope'); [''].concat(GL.classes).forEach((k) => { const b = el('button', 'gl-chip' + (only === k ? ' on' : ''), k || 'All classes'); b.type = 'button'; b.addEventListener('click', () => dash.setParams({glgCls: k})); ch.append(b); }); f.append(ch);
    const tb = el('div', 'gl-gp'); const h = el('div', 'gl-head gl-gp-r'); ['Student', 'Posted mark', 'Portal entries', 'Growth score', 'Portal mark (preview)', 'Leads'].forEach((t) => h.append(el('span', '', t))); tb.append(h);
    const rows = posted.filter((r) => !only || r['class'] === only).slice().sort((a, b) => (a['class'] + a.student).localeCompare(b['class'] + b.student));
    rows.forEach((r) => {
      const g = glStudent(r['class'], r.student); const mc = (g && g.mc) || {}; const done = g ? g.sessions.filter(glDone).length : 0;
      const gs = Number(mc.avgGrowth); const prev = done ? Math.max(70, isFinite(gs) && glStr(mc.avgGrowth) !== '' ? Math.round(gs) : 70) : null;
      const row = el('div', 'gl-gp-r');
      const nb = el('button', 'gl-namebtn', r.student + ' (' + r['class'] + ')'); nb.type = 'button'; nb.addEventListener('click', () => openProfile(r['class'], r.student, ''));
      row.append(nb, el('span', '', glStr(r.summative) || '—'), el('span', '', g ? (glStr(mc.done) || '0') + ' of ' + (glStr(mc.assigned) || glStr(GL.cfg.sessionsRequired) || '3') + (done ? ' (' + done + ' all time)' : '') : 'no match'), el('span', '', glStr(mc.avgGrowth) || '—'), el('span', '', prev === null ? '—' : String(prev)), el('span', 'gl-muted', glLeads(r['class'], r.student) === 'portal' ? 'Portal' : 'Slides'));
      tb.append(row);
    });
    f.append(tb, el('p', 'gl-muted', 'Portal mark (preview) is the student\'s growth score with your floor rule: one complete entry keeps it at 70 or higher. It is a preview, not posted.'));
  }
  box.replaceChildren(f);
});
const glInit = async () => {
  if (GL.heard) return; GL.heard = true;
  try {
    const db = await claude.use('db');
    if (db) db.doc('ops/glsource').onSnapshot((snap) => { const d = snap.exists ? snap.data() : null; const k = d && glSourceLabel[d.mode] ? d.mode : 'auto'; if (k !== GL.src) { GL.src = k; glRedraw(); } }, () => {});
  } catch (e) { /* default stays auto */ }
  // start once the Class run link is known, then every 2 minutes while the page is open
  const tick = () => { if (GL.state === 'off' && !GL.at || Date.now() - GL.at > 120000) glLoad(false); };
  setTimeout(tick, 1500); GL.timer = setInterval(tick, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - GL.at > 60000) glLoad(false); });
};
glInit();

// ===== Remote v33: tabs, whiteboard, poll, Game Match, goal step, push rewards, XC and total boards =====
// The class screen still shows no names. A first name appears only when the host ticks the reveal box on purpose.
// Rewards and game results go to the db doc bridge/outbox as ttt.event.v1 events with status pending.
// The TTT Prototype bridge (PFLX, X-Coin, Trellis) picks them up later; nothing here talks to those apps directly.
window.__glHost = GL_PORTAL + '?page=host';
// the same 5 character join code the Growth Log portal gives students for a live run (copied from the portal's joinCodeOf)
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const joinCodeOf = (runId) => {
  let h = 5381; const s = String(runId || '');
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  let out = '';
  for (let j = 0; j < 5; j++) { out += CODE_ALPHA[h % CODE_ALPHA.length]; h = (Math.imul(h, 1103515245) + 12345) >>> 0; }
  return out;
};
window.__joinCodeOf = joinCodeOf;
window.__rxJoinEl = (E) => {
  const x = SCR.follow ? E.x : window.__rxNorm(window.__rxPay());
  if (!x || !x.join) return null;
  const j = el('div', 'rx-join sm'); j.append(el('span', '', 'Growth Log join code'), el('b', '', x.join)); return j;
};
const RX_SITES = ['Gimkit', 'Blooket', 'Kahoot', 'Quizizz', 'Other'];
const RX_TIERS = {'': 'No badge', primary: 'Primary badge', premium: 'Premium badge'};
const RX_PRE = [
  {t: 'Collaboration', xc: 10, tier: 'primary'}, {t: 'Helping a peer', xc: 10, tier: 'primary'}, {t: 'Leadership', xc: 15, tier: 'primary'},
  {t: 'Persistence', xc: 10, tier: ''}, {t: 'Creativity', xc: 15, tier: 'primary'}, {t: 'Goal met', xc: 5, tier: ''}, {t: 'Game Match win', xc: 25, tier: 'premium'}
];
const RX_COLORS = ['#FFFFFF', '#4FA3E3', '#C8102E', '#F2C14E', '#5BD08A', '#0B1D33'];
const RX_MAXPTS = 6000;
const RX = {
  tab: 'run', tool: 'wb',
  wb: {s: [], bg: 'dark', c: '#FFFFFF', w: 6},
  poll: {q: 'Which one?', o: [{t: 'Yes', n: 0}, {t: 'No', n: 0}], show: false, id: '', correct: -1, std: '', ans: [], msg: ''},
  match: {title: 'Game Match', site: 'Gimkit', code: '', a: HELM_CLS()[0], b: HELM_CLS()[1] || HELM_CLS()[0], sa: 0, sb: 0, min: 10, end: 0},
  goal: {p: 'Set one goal for today', s: ['Today I will finish ...', 'I will test ...', 'I will ask a classmate about ...']},
  cheer: null,
  lb: {v: 'class', wl: 50, wx: 50, rv: false},
  rw: {pick: [], pre: 0, xc: 10, tier: 'primary', show: true, name: false, msg: ''},
  pres: RX_PRE.slice(), out: [], edit: false
};
window.__rxLbl = {wb: 'Whiteboard', poll: 'Poll', match: 'Game Match', goal: 'Goal step', cheer: 'Reward', board: 'Leaderboard'};
['wb', 'poll', 'match', 'goal', 'cheer'].forEach((k) => { SCENES[k] = {big: 1}; });
const rxStr = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);
const rxInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0));
try { const t = localStorage.getItem('glRmTab'); if (t) { const o = JSON.parse(t); if (['run', 'screen', 'tools', 'rewards'].indexOf(o.tab) >= 0) RX.tab = o.tab; if (['wb', 'poll', 'match', 'goal'].indexOf(o.tool) >= 0) RX.tool = o.tool; } } catch (e) { /* not saved */ }
const rxSaveUi = () => { try { localStorage.setItem('glRmTab', JSON.stringify({tab: RX.tab, tool: RX.tool})); } catch (e) { /* not saved */ } };

// ---- what goes to the screen ----
window.__rxPay = () => {
  const sc = SCR.scene, x = {lb: {v: RX.lb.v, wl: RX.lb.wl, wx: RX.lb.wx, rv: RX.lb.rv ? 1 : 0}};
  { const run = GS.runs && GS.runs[SCR.cls]; if (run && String(run.status) === 'live' && run.runId && (sc === 'today' || sc === 'goal')) x.join = joinCodeOf(run.runId); }
  if (sc === 'wb') x.wb = {bg: RX.wb.bg, s: RX.wb.s};
  if (sc === 'poll') x.poll = {q: RX.poll.q, o: RX.poll.o.map((o) => ({t: o.t, n: o.n + (o.p || 0)})), show: RX.poll.show ? 1 : 0};
  if (sc === 'match') { const m = RX.match; x.match = {title: m.title, site: m.site, code: m.code, a: m.a, b: m.b, sa: m.sa, sb: m.sb, dur: m.end > Date.now() ? m.end - Date.now() : 0}; }
  if (sc === 'goal') x.goal = {p: RX.goal.p, s: RX.goal.s.slice(0, 4)};
  if (sc === 'cheer' && RX.cheer) x.cheer = RX.cheer;
  return x;
};
window.__rxNorm = (d) => {
  if (!d || typeof d !== 'object') return null;
  const x = {};
  if (typeof d.join === 'string' && /^[A-Z0-9]{5}$/.test(d.join)) x.join = d.join;
  const lb = d.lb && typeof d.lb === 'object' ? d.lb : {};
  x.lb = {v: ['class', 'xc', 'total', 'teams'].indexOf(lb.v) >= 0 ? lb.v : 'class', wl: rxInt(lb.wl === undefined ? 50 : lb.wl, 0, 100), wx: rxInt(lb.wx === undefined ? 50 : lb.wx, 0, 100), rv: !!lb.rv};
  if (d.wb && typeof d.wb === 'object') {
    const s = [];
    let pts = 0;
    (Array.isArray(d.wb.s) ? d.wb.s : []).slice(0, 400).forEach((k) => {
      if (!k || !Array.isArray(k.p)) return;
      const p = k.p.slice(0, 2 * RX_MAXPTS).map((v, i) => rxInt(v, 0, i % 2 ? 900 : 1600));
      if (p.length % 2) p.pop();
      pts += p.length / 2; if (pts > RX_MAXPTS || p.length < 2) return;
      s.push({c: /^#[0-9A-Fa-f]{6}$/.test(k.c) ? k.c : '#FFFFFF', w: rxInt(k.w, 1, 40), p});
    });
    x.wb = {bg: d.wb.bg === 'light' ? 'light' : 'dark', s};
  }
  if (d.poll && typeof d.poll === 'object') x.poll = {q: rxStr(d.poll.q, 120), o: (Array.isArray(d.poll.o) ? d.poll.o : []).slice(0, 4).map((o) => ({t: rxStr(o && o.t, 40), n: rxInt(o && o.n, 0, 999)})), show: !!d.poll.show};
  if (d.match && typeof d.match === 'object') { const m = d.match; x.match = {title: rxStr(m.title, 60), site: RX_SITES.indexOf(m.site) >= 0 ? m.site : 'Other', code: rxStr(m.code, 24), a: rxStr(m.a, 30), b: rxStr(m.b, 30), sa: rxInt(m.sa, 0, 99999), sb: rxInt(m.sb, 0, 99999), end: Number(m.dur) > 0 ? Date.now() + Math.min(Number(m.dur), 7200000) : 0}; }
  if (d.goal && typeof d.goal === 'object') x.goal = {p: rxStr(d.goal.p, 120), s: (Array.isArray(d.goal.s) ? d.goal.s : []).slice(0, 4).map((t) => rxStr(t, 80)).filter(Boolean)};
  if (d.cheer && typeof d.cheer === 'object') { const c = d.cheer; x.cheer = {id: rxStr(c.id, 40), r: rxStr(c.r, 40), xc: rxInt(c.xc, 0, 9999), tier: RX_TIERS[c.tier] !== undefined ? c.tier : '', who: rxStr(c.who, 40), cls: PJ_CLASSES.indexOf(c.cls) >= 0 ? c.cls : '', n: rxInt(c.n, 0, 99)}; }
  return x;
};
// the host preview runs the same cleaning as the projector, so what you see is what the room sees
const rxEff = (E) => (SCR.follow ? E.x : window.__rxNorm(window.__rxPay())) || {};
const rxCrest = () => { const crest = document.querySelector('.gl-crest'); const ci = el('img', 'gl-pj-crest'); if (crest) ci.src = crest.src; ci.alt = ''; ci.setAttribute('aria-hidden', 'true'); return ci; };
const rxClock = (box, end, done) => {
  const c = el('div', 'gl-pj-clock sm', ''); box.append(c);
  const tk = () => {
    if (!document.body.contains(c)) { pjClear(); return; }
    const ms = end - Date.now(), sec = Math.max(0, Math.ceil(ms / 1000));
    c.textContent = ms > 0 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : done;
    c.classList.toggle('done', ms <= 0);
  };
  tk(); PJ_T = setInterval(tk, 500);
};
let RX_CHEERED = '';
window.__rxScene = (w, E, sc) => {
  if (['wb', 'poll', 'match', 'goal', 'cheer'].indexOf(sc) < 0) return false;
  const x = rxEff(E);
  if (sc === 'wb') {
    const b = x.wb || {bg: 'dark', s: []};
    w.classList.add('rx-wbw');
    const s = sv('svg', {viewBox: '0 0 1600 900', class: 'rx-wb ' + b.bg, role: 'img', 'aria-label': 'Whiteboard'});
    b.s.forEach((k) => {
      if (k.p.length === 2) { s.append(sv('circle', {cx: k.p[0], cy: k.p[1], r: k.w / 2, fill: k.c})); return; }
      const pts = []; for (let i = 0; i < k.p.length; i += 2) pts.push(k.p[i] + ',' + k.p[i + 1]);
      s.append(sv('polyline', {points: pts.join(' '), fill: 'none', stroke: k.c, 'stroke-width': k.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
    });
    w.append(s);
  } else if (sc === 'poll') {
    const p = x.poll || {q: '', o: [], show: false};
    w.append(el('p', 'gl-pj-msgsm', 'Class ' + E.cls + ' · Quick poll'), el('p', 'gl-pj-msg sm', p.q || 'Quick poll'));
    const tot = p.o.reduce((a, o) => a + o.n, 0);
    const ol = el('ol', 'rx-poll' + (p.show ? ' show' : ''));
    p.o.forEach((o, i) => {
      const li = el('li', 'rx-po');
      li.append(el('b', 'rx-pl', 'ABCD'.charAt(i)), el('span', 'rx-pt', o.t || 'Option ' + 'ABCD'.charAt(i)));
      if (p.show) {
        const pct = tot ? Math.round(o.n / tot * 100) : 0;
        const bar = el('span', 'rx-pb'); const fi = el('i'); fi.style.width = pct + '%'; bar.append(fi);
        li.append(bar, el('span', 'rx-pn', o.n + ' · ' + pct + '%'));
      }
      ol.append(li);
    });
    w.append(ol, el('p', 'gl-pj-msgsm', p.show ? tot + ' votes' : 'Hands up for your answer'));
  } else if (sc === 'match') {
    const m = x.match || {title: 'Game Match', site: 'Other', code: '', a: '', b: '', sa: 0, sb: 0, end: 0};
    w.append(el('p', 'gl-pj-msgsm', 'Game Match challenge'), el('p', 'gl-pj-msg sm', m.title || 'Game Match'));
    if (m.code) { const j = el('div', 'rx-join'); j.append(el('span', '', 'Join on ' + m.site), el('b', '', m.code)); w.append(j); }
    else w.append(el('p', 'gl-pj-msgsm', 'Played on ' + m.site));
    const vs = el('div', 'rx-vs');
    const side = (n, sc2, win) => { const d = el('div', 'rx-side' + (win ? ' win' : '')); d.append(el('span', 'rx-tn', n || 'Team'), el('b', 'rx-ts', String(sc2))); return d; };
    vs.append(side(m.a, m.sa, m.sa > m.sb), el('span', 'rx-v', 'vs'), side(m.b, m.sb, m.sb > m.sa));
    w.append(vs);
    if (m.end) rxClock(w, m.end, 'Time');
  } else if (sc === 'goal') {
    const g = x.goal || {p: 'Set one goal for today', s: []};
    w.append(el('p', 'gl-pj-msgsm', 'Class ' + E.cls + ' · Starting State'), el('p', 'gl-pj-msg sm', g.p || 'Set one goal for today'));
    if (g.s.length) { const ul = el('ul', 'rx-starters'); g.s.forEach((t) => ul.append(el('li', '', t))); w.append(ul); }
    { const j = window.__rxJoinEl(E); if (j) w.append(j); }
    const L = TD.doc && TD.doc.classes[E.cls];
    w.append(el('p', 'gl-pj-msgsm', L && L.enrolled ? L.started + ' of ' + L.enrolled + ' have written a goal in the Growth Log' : 'Write it in the Starting State of your Growth Log'));
  } else if (sc === 'cheer') {
    const c = x.cheer;
    if (!c) { w.append(rxCrest(), el('p', 'gl-pj-msg', 'Well done')); return true; }
    const bd = el('div', 'rx-badge ' + (c.tier || 'none')); bd.setAttribute('aria-hidden', 'true'); bd.append(el('span', '', '★'));
    w.classList.add('rx-cheerw');
    w.append(bd, el('p', 'gl-pj-msgsm', c.tier ? RX_TIERS[c.tier] : 'Reward'), el('p', 'gl-pj-msg sm', c.r || 'Well done'));
    if (c.xc) w.append(el('p', 'rx-xc', '+' + c.xc + ' XC'));
    w.append(el('p', 'gl-pj-msgsm', c.who ? c.who + (c.cls ? ', class ' + c.cls : '') : (c.n > 1 ? c.n + ' students in class ' + c.cls : 'Class ' + c.cls)));
    if (SCR.follow && RX_CHEERED !== c.id) { RX_CHEERED = c.id; try { sfx('chime'); } catch (e) { /* no sound here */ } }
  }
  return true;
};

// ---- XC and total score boards. XC comes from PFLX (data/pflx.json) plus rewards pushed here and still pending in the bridge outbox ----
const rxXcMap = () => {
  const m = {}, p = rowsOf('pflx') || [];
  p.forEach((r) => { m[r.id] = {xc: Number(r.xc) || 0, b: (Number(r.bp) || 0) + (Number(r.bs) || 0) + (Number(r.be) || 0), brand: typeof r.brand === 'string' ? r.brand.slice(0, 24) : ''}; });
  RX.out.forEach((ev) => {
    if (ev.status !== 'pending' || ev.type !== 'reward.push' || !ev.data) return;
    (ev.data.helmTargets || ev.data.targets || []).forEach((t) => { if (!t || typeof t !== 'object') return; const o = m[t.helmId] || (m[t.helmId] = {xc: 0, b: 0, brand: ''}); o.xc += Number(ev.data.xc) || 0; if (ev.data.tier) o.b += 1; });
  });
  return m;
};
const rxPlayers = (L, lb) => {
  const st = rowsOf('students') || [], xm = rxXcMap();
  const maxXc = Math.max(1, ...st.map((r) => (xm[r.id] ? xm[r.id].xc : 0)));
  return st.filter((r) => PJ_CLASSES.indexOf(r['class']) >= 0).map((r) => {
    const o = (L.per || {})[r['class'] + '|' + r.student] || {open: 0, prev: 0};
    const log = 100 * Math.max(Math.min(LB_GOAL, o.open), Math.min(LB_GOAL, o.prev)) / LB_GOAL;
    const x = xm[r.id] || {xc: 0, b: 0, brand: ''};
    const tw = Math.max(1, lb.wl + lb.wx);
    return {id: r.id, cls: r['class'], name: String(r.student || '').split(' ')[0], brand: x.brand, xc: x.xc, b: x.b, log, xcN: 100 * x.xc / maxXc, total: (lb.wl * log + lb.wx * 100 * x.xc / maxXc) / tw};
  });
};
const rxRank = (a, key) => { a.sort((x, y) => (y[key] - x[key]) || String(x.cls).localeCompare(String(y.cls))); a.forEach((r, i) => { r.rank = i > 0 && Math.round(r[key] * 10) === Math.round(a[i - 1][key] * 10) ? a[i - 1].rank : i + 1; }); return a; };
const rxBoardList = (rows, label, score, bars) => {
  const ol = el('ol', 'gl-lb gl-lb-pj rx-compact');
  rows.forEach((r) => {
    const li = el('li', 'gl-lb-row' + (r.rank === 1 ? ' r1' : ''));
    li.append(el('span', 'gl-lb-rank', String(r.rank)));
    const m = el('div', 'gl-lb-main'), top = el('div', 'gl-lb-top');
    top.append(el('b', 'gl-lb-name', label(r)), el('span', 'gl-lb-score', score(r)));
    const bs = el('div', 'gl-lb-bars'); bars(r).forEach((b) => bs.append(b));
    m.append(top, bs); li.append(m); ol.append(li);
  });
  return ol;
};
window.__rxBoard = (w, E) => {
  const lb = (E.x && E.x.lb) || RX.lb;
  const L = lbCompute();
  const hl = el('div', 'gl-lb-pjh'); hl.append(rxCrest());
  const ttl = {xc: 'XC leaders', total: 'Total score leaders', teams: 'Class teams'}[lb.v] || 'Leaderboard';
  hl.append(el('h3', '', ttl)); w.append(hl);
  if (L.state !== 'ok' || !rowsOf('students')) { w.append(el('p', 'gl-pj-msgsm', 'Loading the scores')); return; }
  const P = rxPlayers(L, lb);
  const who = (r) => (lb.rv && r.name ? r.name + ' · ' + r.cls : (r.brand ? r.brand + ' · ' + r.cls : 'Class ' + r.cls + ' player'));
  const wt = 'Growth Log ' + lb.wl + ' percent, XC ' + lb.wx + ' percent.';
  if (lb.v === 'xc') {
    const top = rxRank(P.slice(), 'xc').filter((r) => r.rank <= 8).slice(0, 8);
    const mx = Math.max(1, ...top.map((r) => r.xc));
    w.append(rxBoardList(top, who, (r) => pflxNum(r.xc) + ' XC', (r) => [lbBar('lg', (r.b ? r.b + ' badges' : 'XC'), 100 * r.xc / mx)]));
    w.append(el('p', 'gl-pj-msgsm', 'XC from PFLX plus rewards given in class today.'));
  } else if (lb.v === 'total') {
    const top = rxRank(P.slice(), 'total').filter((r) => r.rank <= 8).slice(0, 8);
    w.append(rxBoardList(top, who, (r) => r.total.toFixed(1), (r) => [lbBar('mk', 'Growth Log ' + Math.round(r.log) + '%', r.log), lbBar('lg', pflxNum(r.xc) + ' XC', r.xcN)]));
    w.append(el('p', 'gl-pj-msgsm', wt + ' Checkpoint ' + L.open + '.'));
  } else {
    const T = PJ_CLASSES.map((cn) => {
      const rs = P.filter((r) => r.cls === cn); if (!rs.length) return null;
      return {cls: cn, log: avg(rs.map((r) => r.log)), xc: avg(rs.map((r) => r.xc)), xcN: avg(rs.map((r) => r.xcN)), total: avg(rs.map((r) => r.total)), N: rs.length};
    }).filter(Boolean);
    rxRank(T, 'total');
    w.append(rxBoardList(T, (r) => 'Class ' + r.cls, (r) => r.total.toFixed(1), (r) => [lbBar('mk', 'Growth Log ' + Math.round(r.log) + '%', r.log), lbBar('lg', 'XC avg ' + pflxNum(Math.round(r.xc)), r.xcN)]));
    w.append(el('p', 'gl-pj-msgsm', wt + ' Class averages, no names.'));
  }
};

// ---- the bridge outbox: ttt.event.v1 events the TTT Prototype bridge reads later ----
const rxOutListen = async () => {
  try {
    const db = await claude.use('db'); if (!db) return;
    db.doc('bridge/outbox').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null;
      RX.out = d && Array.isArray(d.items) ? d.items.filter((e) => e && typeof e === 'object').slice(-300) : [];
      if (RX.tab === 'rewards') dash.draw('rmrewards');
      if (PJ_SHOWN === 'board') dash.draw('projection');
    }, () => {});
    db.doc('ops/rewardset').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null;
      if (d && Array.isArray(d.items) && d.items.length) RX.pres = d.items.slice(0, 16).map((o) => ({t: rxStr(o.t, 40) || 'Reward', xc: rxInt(o.xc, 0, 9999), tier: RX_TIERS[o.tier] !== undefined ? o.tier : ''}));
      if (RX.tab === 'rewards' && !RX.edit) dash.draw('rmrewards');
    }, () => {});
    db.doc('ops/lbview').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null;
      if (d) { const n = window.__rxNorm({lb: d}).lb; RX.lb = n; }
      if (RX.tab === 'rewards') dash.draw('rmrewards');
    }, () => {});
  } catch (e) { /* the remote still works without the outbox */ }
};
const rxId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// the shared TTT envelope; status and at are Helm's own bookkeeping (the bridge sets status to sent once it accepts)
const rxEnv = (type, data) => { const now = Date.now(); return {schema: 'ttt.event.v1', id: rxId(), app: 'helm', type, classKey: SCR.cls, seasonId: null, playerId: null, occurredAt: now, by: 'host', data, status: 'pending', at: now}; };
const rxOutPut = async (fn) => {
  const db = await claude.use('db'); if (!db) throw new Error('nodb');
  const ref = db.doc('bridge/outbox');
  let items = RX.out.slice();
  try { const g = await ref.get(); if (g && g.exists) { const d = g.data(); if (d && Array.isArray(d.items)) items = d.items; } } catch (e) { /* use what we have */ }
  items = fn(items).slice(-300);
  await ref.set({v: 'ttt.event.v1', updatedAt: Date.now(), items});
  RX.out = items;
};
const rxSaveSet = async () => { try { const db = await claude.use('db'); if (db) await db.doc('ops/rewardset').set({items: RX.pres, savedAt: Date.now()}); } catch (e) { /* kept for this visit */ } };
const rxSaveLb = async () => { try { const db = await claude.use('db'); if (db) await db.doc('ops/lbview').set(Object.assign({savedAt: Date.now()}, RX.lb)); } catch (e) { /* kept for this visit */ } };

// ---- remote helpers ----
let rxT = 0;
const rxSoft = (sc) => {
  if (SCR.scene !== sc) return;
  dash.draw('projection');
  if (SCR.live && CAN_EDIT) { clearTimeout(rxT); rxT = setTimeout(() => pjSend(), 350); }
};
const rxShow = (sc) => { SCR.scene = sc; SCR.step = -1; SCR.off = false; rmSync(); rmRedraw(); if (CAN_EDIT) pjSend(); };
const rxBtn = (txt, cls, fn, on) => { const b = el('button', cls || 'gl-chip', txt); b.type = 'button'; if (on) b.classList.add('on'); if (fn) b.addEventListener('click', fn); return b; };
const rxRow = (label, ...kids) => { const r = el('div', 'gl-rm-row'); if (label) r.append(el('span', 'gl-rm-l', label)); kids.forEach((k) => k && r.append(k)); return r; };
const rxIn = (val, ph, max, fn, lbl) => { const i = el('input', 'gl-rm-in'); i.type = 'text'; i.value = val; i.placeholder = ph; i.maxLength = max; i.autocomplete = 'off'; i.setAttribute('aria-label', lbl || ph); i.addEventListener('input', () => fn(i.value)); return i; };
const rxShowBtn = (sc, txt) => { const b = rxBtn(txt || 'Show on screen', 'gl-btn rx-show', () => rxShow(sc)); if (SCR.scene === sc && !SCR.off) b.classList.add('live'); b.disabled = !CAN_EDIT; return b; };

// whiteboard: draw on the remote, strokes go to the screen as numbers (1600 by 900), never as an image
const rxWbPaint = (cv) => {
  const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
  const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = cv.getContext('2d'); if (!c) return;
  c.setTransform(W / 1600, 0, 0, H / 900, 0, 0);
  c.fillStyle = RX.wb.bg === 'light' ? '#F4F7FA' : '#0B1D33'; c.fillRect(0, 0, 1600, 900);
  c.lineCap = 'round'; c.lineJoin = 'round';
  RX.wb.s.forEach((k) => {
    c.strokeStyle = k.c; c.fillStyle = k.c; c.lineWidth = k.w;
    if (k.p.length === 2) { c.beginPath(); c.arc(k.p[0], k.p[1], k.w / 2, 0, 7); c.fill(); return; }
    c.beginPath(); c.moveTo(k.p[0], k.p[1]); for (let i = 2; i < k.p.length; i += 2) c.lineTo(k.p[i], k.p[i + 1]); c.stroke();
  });
};
const rxPts = () => RX.wb.s.reduce((a, k) => a + k.p.length / 2, 0);
const rxWb = (f) => {
  const tb = el('div', 'gl-rm-row rx-wbtools');
  RX_COLORS.forEach((c) => { const b = rxBtn('', 'rx-sw', () => { RX.wb.c = c; dash.draw('rmtools'); }, RX.wb.c === c); b.style.background = c; b.setAttribute('aria-label', 'Pen colour ' + c); b.setAttribute('aria-pressed', RX.wb.c === c ? 'true' : 'false'); tb.append(b); });
  [['S', 3], ['M', 6], ['L', 14]].forEach((x) => tb.append(rxBtn(x[0], 'gl-chip', () => { RX.wb.w = x[1]; dash.draw('rmtools'); }, RX.wb.w === x[1])));
  f.append(tb);
  const wrap = el('div', 'rx-wbwrap');
  const cv = el('canvas', 'rx-wbc'); cv.setAttribute('aria-label', 'Whiteboard. Draw with a finger, pen or mouse.'); cv.setAttribute('role', 'img');
  wrap.append(cv); f.append(wrap);
  const full = el('p', 'gl-muted rx-wbmsg', ''); f.append(full);
  let cur = null, last = 0;
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [rxInt((e.clientX - r.left) / r.width * 1600, 0, 1600), rxInt((e.clientY - r.top) / r.height * 900, 0, 900)]; };
  cv.addEventListener('pointerdown', (e) => {
    if (!CAN_EDIT) return;
    if (rxPts() >= RX_MAXPTS) { full.textContent = 'The board is full. Undo or clear to keep drawing.'; return; }
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    cur = {c: RX.wb.c, w: RX.wb.w, p: pt(e)}; RX.wb.s.push(cur); rxWbPaint(cv);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!cur) return;
    const p = pt(e), n = cur.p.length;
    if (Math.abs(p[0] - cur.p[n - 2]) + Math.abs(p[1] - cur.p[n - 1]) < 4) return;
    if (rxPts() >= RX_MAXPTS) { full.textContent = 'The board is full. Undo or clear to keep drawing.'; return; }
    cur.p.push(p[0], p[1]); rxWbPaint(cv);
    if (Date.now() - last > 400) { last = Date.now(); rxSoft('wb'); }
  });
  const up = () => { if (!cur) return; cur = null; rxSoft('wb'); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  requestAnimationFrame(() => rxWbPaint(cv));
  f.append(rxRow('', rxBtn('Undo', 'gl-chip', () => { RX.wb.s.pop(); dash.draw('rmtools'); rxSoft('wb'); }), rxBtn('Clear', 'gl-chip', () => { RX.wb.s = []; dash.draw('rmtools'); rxSoft('wb'); }),
    rxBtn(RX.wb.bg === 'light' ? 'Dark board' : 'Light board', 'gl-chip', () => { RX.wb.bg = RX.wb.bg === 'light' ? 'dark' : 'light'; dash.draw('rmtools'); rxSoft('wb'); }), rxShowBtn('wb')));
};
const rxPoll = (f) => {
  const P = RX.poll;
  const fresh = () => { P.id = ''; P.ans = []; P.o.forEach((o) => { o.p = 0; }); P.msg = ''; };
  f.append(rxRow('Ready made', ...[['Yes or no', ['Yes', 'No']], ['A to D', ['A', 'B', 'C', 'D']], ['Got it?', ['Got it', 'Almost', 'Not yet']]].map((x) => rxBtn(x[0], 'gl-chip', () => { P.o = x[1].map((t) => ({t, n: 0})); P.correct = -1; fresh(); dash.draw('rmtools'); rxSoft('poll'); }))));
  f.append(rxRow('Question', rxIn(P.q, 'Ask the class something', 120, (v) => { P.q = v; if (P.id) fresh(); rxSoft('poll'); }, 'Poll question')));
  const tot = P.o.reduce((a, o) => a + o.n + (o.p || 0), 0);
  P.o.forEach((o, i) => {
    const n = el('b', 'rx-cnt', String(o.n + (o.p || 0))); n.title = o.n + ' by hand, ' + (o.p || 0) + ' on phones';
    const r = rxRow('ABCD'.charAt(i), rxIn(o.t, 'Answer ' + 'ABCD'.charAt(i), 40, (v) => { o.t = v; if (P.id) fresh(); rxSoft('poll'); }, 'Answer ' + 'ABCD'.charAt(i)),
      rxBtn('−', 'gl-chip rx-pm', () => { o.n = Math.max(0, o.n - 1); dash.draw('rmtools'); rxSoft('poll'); }), n,
      rxBtn('+', 'gl-btn rx-pm', () => { o.n += 1; dash.draw('rmtools'); rxSoft('poll'); }),
      rxBtn(P.correct === i ? 'Correct' : 'Mark correct', 'gl-chip rx-ok' + (P.correct === i ? ' on' : ''), () => { P.correct = P.correct === i ? -1 : i; dash.draw('rmtools'); }));
    r.querySelectorAll('.rx-pm').forEach((b) => b.setAttribute('aria-label', (b.textContent === '+' ? 'Add a vote to ' : 'Take a vote from ') + 'ABCD'.charAt(i)));
    f.append(r);
  });
  f.append(rxRow('', P.o.length < 4 ? rxBtn('Add answer', 'gl-chip', () => { P.o.push({t: '', n: 0}); dash.draw('rmtools'); rxSoft('poll'); }) : null,
    P.o.length > 2 ? rxBtn('Remove last', 'gl-chip', () => { P.o.pop(); dash.draw('rmtools'); rxSoft('poll'); }) : null,
    rxBtn('New round', 'gl-chip', () => { P.o.forEach((o) => { o.n = 0; }); fresh(); dash.draw('rmtools'); rxSoft('poll'); }),
    rxBtn(P.show ? 'Hide results' : 'Reveal results', 'gl-chip' + (P.show ? ' on' : ''), () => { P.show = !P.show; dash.draw('rmtools'); rxSoft('poll'); })));
  f.append(el('p', 'gl-muted', tot + ' votes counted. Students signed in to the Student app answer on their device while the poll is on screen; count any hands and tap +. Results stay hidden on the screen until you reveal them.'));
  f.append(rxRow('', rxShowBtn('poll')));
  if (window.__pollPanel) window.__pollPanel(f, P);
};
const rxMatch = (f) => {
  const M = RX.match;
  f.append(rxRow('Title', rxIn(M.title, 'Game Match', 60, (v) => { M.title = v; rxSoft('match'); }, 'Match title')));
  f.append(rxRow('Game', ...RX_SITES.map((s) => rxBtn(s, 'gl-chip', () => { M.site = s; dash.draw('rmtools'); rxSoft('match'); }, M.site === s))));
  f.append(rxRow('Join code', rxIn(M.code, 'Game code for the screen', 24, (v) => { M.code = v; rxSoft('match'); }, 'Join code')));
  const team = (k, lbl) => {
    const r = rxRow(lbl, rxIn(M[k], 'Team or class', 30, (v) => { M[k] = v; rxSoft('match'); }, lbl + ' name'));
    const sk = k === 'a' ? 'sa' : 'sb';
    const n = el('b', 'rx-cnt', String(M[sk]));
    [[-1, '−1'], [1, '+1'], [10, '+10']].forEach((x, i) => { if (i === 1) r.append(n); r.append(rxBtn(x[1], x[0] > 0 ? 'gl-btn q rx-pm' : 'gl-chip rx-pm', () => { M[sk] = Math.max(0, M[sk] + x[0]); dash.draw('rmtools'); rxSoft('match'); })); });
    return r;
  };
  f.append(team('a', 'Side A'), team('b', 'Side B'));
  f.append(rxRow('Quick sides', rxBtn('Two classes', 'gl-chip', () => { M.a = SCR.cls; M.b = PJ_CLASSES[(PJ_CLASSES.indexOf(SCR.cls) + 1) % PJ_CLASSES.length]; dash.draw('rmtools'); rxSoft('match'); }),
    rxBtn('Two teams', 'gl-chip', () => { M.a = 'Team 1'; M.b = 'Team 2'; dash.draw('rmtools'); rxSoft('match'); }), rxBtn('Reset scores', 'gl-chip', () => { M.sa = 0; M.sb = 0; dash.draw('rmtools'); rxSoft('match'); })));
  f.append(rxRow('Clock', ...[5, 10, 15, 20].map((m) => rxBtn(m + ' min', 'gl-chip', () => { M.min = m; M.end = Date.now() + m * 60000; dash.draw('rmtools'); rxSoft('match'); }, M.min === m && M.end > Date.now())),
    rxBtn('No clock', 'gl-chip', () => { M.end = 0; dash.draw('rmtools'); rxSoft('match'); })));
  const msg = el('p', 'gl-muted', RX.match.msg || 'Gimkit and Blooket results will come in from their reports once the Chrome extension is ready. For now, type the scores.');
  const save = rxBtn('Save result for rewards', 'gl-btn q', async () => {
    if (!CAN_EDIT) return;
    const win = M.sa === M.sb ? '' : (M.sa > M.sb ? M.a : M.b);
    try {
      await rxOutPut((it) => it.concat([rxEnv('match.result', {title: M.title, site: M.site, cls: SCR.cls, a: M.a, b: M.b, sa: M.sa, sb: M.sb, winner: win})]));
      RX.match.msg = 'Saved. ' + (win ? win + ' won.' : 'A draw.') + ' It waits in the outbox for the PFLX link.';
    } catch (e) { RX.match.msg = 'Could not save the result here.'; }
    dash.draw('rmtools');
  });
  save.disabled = !CAN_EDIT;
  f.append(msg, rxRow('', save, rxShowBtn('match')));
};
const rxGoal = (f) => {
  const G = RX.goal;
  f.append(rxRow('Prompt', rxIn(G.p, 'Set one goal for today', 120, (v) => { G.p = v; rxSoft('goal'); }, 'Goal prompt')));
  [0, 1, 2, 3].forEach((i) => f.append(rxRow(i ? '' : 'Starters', rxIn(G.s[i] || '', 'Sentence starter ' + (i + 1), 80, (v) => { G.s[i] = v; G.s = G.s.slice(0, 4); rxSoft('goal'); }, 'Sentence starter ' + (i + 1)))));
  const L = TD.doc && TD.doc.classes[SCR.cls];
  f.append(el('p', 'gl-muted', 'Students write the goal in the Starting State of the Growth Log. ' + (L && L.enrolled ? L.started + ' of ' + L.enrolled + ' in ' + SCR.cls + ' have started today.' : 'The count shows once the run is live.')));
  f.append(rxRow('', rxBtn('Copy the class link', 'gl-chip', () => { const u = typeof glLink === 'function' ? glLink(SCR.cls) : ''; try { navigator.clipboard.writeText(u); } catch (e) { /* no clipboard */ } }), rxShowBtn('goal')));
};
dash.draw('rmtools', (box) => {
  document.querySelectorAll('[data-rm-tool]').forEach((b) => { const on = b.dataset.rmTool === RX.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  const f = el('div', 'rx-tool');
  ({wb: rxWb, poll: rxPoll, match: rxMatch, goal: rxGoal}[RX.tool] || rxWb)(f);
  box.replaceChildren(f);
});

// ---- rewards: pick students, pick a reward, push. Then the leaderboard views ----
const rxPush = async () => {
  const R = RX.rw, pre = RX.pres[R.pre] || {t: 'Reward'};
  const st = (rowsOf('students') || []).filter((r) => r['class'] === SCR.cls);
  const ids = R.pick.indexOf('*') >= 0 ? st.map((r) => r.id) : R.pick.filter((id) => st.some((r) => r.id === id));
  if (!ids.length) { R.msg = 'Pick a student first, or Whole class.'; dash.draw('rmrewards'); return; }
  const pm = {}; (rowsOf('pflx') || []).forEach((r) => { if (r.playerId) pm[r.id] = String(r.playerId); });
  const ev = rxEnv('reward.push', {reason: pre.t, xc: R.xc, tier: R.tier, badgeId: null, cls: SCR.cls,
    targets: ids.map((id) => pm[id]).filter(Boolean), helmTargets: ids.map((id) => ({helmId: id, cls: SCR.cls})), team: R.pick.indexOf('*') >= 0 ? 'class:' + SCR.cls : null});
  try { await rxOutPut((it) => it.concat([ev])); R.msg = 'Pushed ' + pre.t + (R.xc ? ', ' + R.xc + ' XC' : '') + (R.tier ? ', ' + RX_TIERS[R.tier] : '') + ' to ' + (ids.length === 1 ? '1 student' : ids.length + ' students') + '. Waiting for PFLX.'; }
  catch (e) { R.msg = 'Could not save the reward here.'; dash.draw('rmrewards'); return; }
  if (R.show && CAN_EDIT) {
    const one = ids.length === 1 && R.pick.indexOf('*') < 0 ? st.find((r) => r.id === ids[0]) : null;
    RX.cheer = {id: ev.id, r: pre.t, xc: R.xc, tier: R.tier, who: one && R.name ? String(one.student).split(' ')[0] : '', cls: SCR.cls, n: ids.length};
    const back = SCR.scene === 'cheer' ? 'overview' : SCR.scene, bStep = SCR.step;
    rxShow('cheer');
    setTimeout(() => { if (SCR.scene === 'cheer' && RX.cheer && RX.cheer.id === ev.id) { SCR.scene = back; SCR.step = bStep; rmSync(); rmRedraw(); pjSend(); } }, 8000);
  }
  R.pick = []; dash.draw('rmrewards');
};
dash.draw('rmrewards', (box) => {
  const f = el('div', 'rx-tool');
  if (!CAN_EDIT) { f.append(el('p', 'gl-muted', 'Only the dashboard owner can push rewards.')); box.replaceChildren(f); return; }
  const R = RX.rw;
  const st = (rowsOf('students') || []).filter((r) => r['class'] === SCR.cls).sort((a, b) => String(a.student).localeCompare(String(b.student)));
  f.append(el('h3', 'rx-h', 'Push a reward'));
  const who = el('div', 'gl-rm-chips rx-who'); who.setAttribute('role', 'group'); who.setAttribute('aria-label', 'Students in ' + SCR.cls);
  const tog = (id) => { const i = R.pick.indexOf(id); if (id === '*') R.pick = i >= 0 ? [] : ['*']; else { R.pick = R.pick.filter((x) => x !== '*'); if (i >= 0) R.pick.splice(i, 1); else R.pick.push(id); } dash.draw('rmrewards'); };
  who.append(rxBtn('Whole class', 'gl-chip', () => tog('*'), R.pick.indexOf('*') >= 0));
  st.forEach((r) => { const b = rxBtn(String(r.student).split(' ')[0], 'gl-chip', () => tog(r.id), R.pick.indexOf(r.id) >= 0); b.setAttribute('aria-pressed', R.pick.indexOf(r.id) >= 0 ? 'true' : 'false'); who.append(b); });
  if (!st.length) who.append(el('span', 'gl-muted', 'No students loaded for ' + SCR.cls + '.'));
  f.append(rxRow('Who', who));
  const rs = el('div', 'gl-rm-chips');
  RX.pres.forEach((p, i) => rs.append(rxBtn(p.t, 'gl-chip', () => { R.pre = i; R.xc = p.xc; R.tier = p.tier; dash.draw('rmrewards'); }, R.pre === i)));
  f.append(rxRow('For', rs));
  f.append(rxRow('XC', ...[0, 5, 10, 25, 50].map((v) => rxBtn(v ? '+' + v : 'None', 'gl-chip', () => { R.xc = v; dash.draw('rmrewards'); }, R.xc === v))));
  f.append(rxRow('Badge', ...Object.keys(RX_TIERS).map((k) => rxBtn(RX_TIERS[k], 'gl-chip', () => { R.tier = k; dash.draw('rmrewards'); }, R.tier === k))));
  const ck = (lbl, key) => { const l = el('label', 'gl-rm-live'); const c = el('input'); c.type = 'checkbox'; c.checked = !!R[key]; c.addEventListener('change', () => { R[key] = c.checked; }); l.append(c, document.createTextNode(lbl)); return l; };
  f.append(rxRow('', ck('Celebrate on the class screen', 'show'), ck('Show the first name (one student only)', 'name')));
  f.append(rxRow('', rxBtn('Push reward', 'gl-btn rx-push', rxPush)));
  if (R.msg) { const m = el('p', 'gl-muted', R.msg); m.setAttribute('role', 'status'); f.append(m); }
  // presets the host can change
  if (RX.edit) {
    const ed = el('div', 'rx-edit');
    RX.pres.forEach((p, i) => {
      const t = rxIn(p.t, 'Reward name', 40, (v) => { p.t = v; }, 'Reward name');
      const x = el('input', 'gl-rm-in rx-num'); x.type = 'number'; x.min = '0'; x.max = '9999'; x.value = String(p.xc); x.setAttribute('aria-label', 'XC for ' + p.t); x.addEventListener('input', () => { p.xc = rxInt(x.value, 0, 9999); });
      const s = el('select', 'gl-rm-in rx-sel'); s.setAttribute('aria-label', 'Badge for ' + p.t);
      Object.keys(RX_TIERS).forEach((k) => { const o = el('option', '', RX_TIERS[k]); o.value = k; if (p.tier === k) o.selected = true; s.append(o); });
      s.addEventListener('change', () => { p.tier = s.value; });
      ed.append(rxRow('', t, x, s, rxBtn('Remove', 'gl-chip', () => { RX.pres.splice(i, 1); if (R.pre >= RX.pres.length) R.pre = 0; dash.draw('rmrewards'); })));
    });
    ed.append(rxRow('', RX.pres.length < 16 ? rxBtn('Add a reward', 'gl-chip', () => { RX.pres.push({t: 'New reward', xc: 10, tier: ''}); dash.draw('rmrewards'); }) : null,
      rxBtn('Save rewards', 'gl-btn', () => { RX.edit = false; RX.pres = RX.pres.filter((p) => p.t.trim()); if (!RX.pres.length) RX.pres = RX_PRE.slice(); rxSaveSet(); dash.draw('rmrewards'); }),
      rxBtn('Back to defaults', 'gl-chip', () => { RX.pres = RX_PRE.map((o) => Object.assign({}, o)); dash.draw('rmrewards'); })));
    f.append(ed);
  } else f.append(rxRow('', rxBtn('Set rewards', 'gl-chip', () => { RX.edit = true; RX.pres = RX.pres.map((o) => Object.assign({}, o)); dash.draw('rmrewards'); })));
  // recent pushes
  const recent = RX.out.slice(-6).reverse();
  if (recent.length) {
    const ul = el('ul', 'rx-recent');
    const nm = {}; (rowsOf('students') || []).forEach((r) => { nm[r.id] = String(r.student).split(' ')[0]; });
    recent.forEach((ev) => {
      const d = ev.data || {};
      const txt = (ev.type === 'match.result' || ev.type === 'game.result') ? 'Game Match ' + (d.a || '') + ' ' + (d.sa || 0) + ', ' + (d.b || '') + ' ' + (d.sb || 0)
        : (d.reason || 'Reward') + (d.xc ? ' +' + d.xc + ' XC' : '') + (d.tier ? ', ' + d.tier : '') + ' · ' + (d.team ? 'class ' + d.cls : (d.helmTargets || d.targets || []).map((t) => (t && t.helmId ? nm[t.helmId] || t.helmId : String(t))).join(', '));
      const li = el('li', '', clk(ev.at) + '  ' + txt + '  ');
      li.append(el('span', 'rx-st ' + (ev.status || ''), ev.status || 'pending'));
      if (ev.status === 'pending') li.append(rxBtn('Undo', 'gl-chip rx-undo', async () => { try { await rxOutPut((it) => it.filter((e) => e.id !== ev.id)); } catch (e) { /* stays */ } dash.draw('rmrewards'); }));
      ul.append(li);
    });
    f.append(el('h4', 'rx-h4', 'Recent'), ul);
  }
  if (window.__brPane) window.__brPane(f);
  else f.append(el('p', 'gl-muted', 'Rewards wait in the Helm outbox as pending until the TTT Prototype bridge sends them to PFLX and X-Coin. Pending XC already counts on the XC boards.'));
  // leaderboard views
  f.append(el('h3', 'rx-h', 'Leaderboard on screen'));
  const V = [['class', 'Classes'], ['teams', 'Class teams'], ['xc', 'XC lead'], ['total', 'Total score']];
  f.append(rxRow('View', ...V.map((v) => rxBtn(v[1], 'gl-chip', () => { RX.lb.v = v[0]; rxSaveLb(); dash.draw('rmrewards'); rxSoft('board'); }, RX.lb.v === v[0]))));
  const sl = el('input'); sl.type = 'range'; sl.min = '0'; sl.max = '100'; sl.step = '10'; sl.value = String(RX.lb.wl); sl.setAttribute('aria-label', 'Growth Log share of the total score');
  const sv0 = el('span', 'gl-muted rx-wt', 'Growth Log ' + RX.lb.wl + '%, XC ' + RX.lb.wx + '%');
  sl.addEventListener('input', () => { RX.lb.wl = Number(sl.value); RX.lb.wx = 100 - RX.lb.wl; sv0.textContent = 'Growth Log ' + RX.lb.wl + '%, XC ' + RX.lb.wx + '%'; rxSoft('board'); });
  sl.addEventListener('change', rxSaveLb);
  f.append(rxRow('Total mix', sl, sv0));
  const rv = el('label', 'gl-rm-live'); const rc = el('input'); rc.type = 'checkbox'; rc.checked = RX.lb.rv; rc.addEventListener('change', () => { RX.lb.rv = rc.checked; rxSaveLb(); rxSoft('board'); }); rv.append(rc, document.createTextNode('Show first names on XC lead and Total score'));
  f.append(rxRow('', rv));
  f.append(rxRow('', rxShowBtn('board', 'Show leaderboard on screen')));
  box.replaceChildren(f);
});

// ---- tabs ----
const rxTabs = () => {
  document.querySelectorAll('[data-rm-tab]').forEach((b) => { const on = b.dataset.rmTab === RX.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('[data-rm-pane]').forEach((p) => { p.hidden = p.dataset.rmPane !== RX.tab; });
  if (RX.tab === 'tools') dash.draw('rmtools');
  if (RX.tab === 'rewards') dash.draw('rmrewards');
};
document.querySelectorAll('[data-rm-tab]').forEach((b) => {
  b.addEventListener('click', () => { RX.tab = b.dataset.rmTab; rxTabs(); rxSaveUi(); });
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const all = Array.from(document.querySelectorAll('[data-rm-tab]')); const i = all.indexOf(b);
    const n = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; RX.tab = n.dataset.rmTab; rxTabs(); rxSaveUi(); n.focus(); e.preventDefault();
  });
});
document.querySelectorAll('[data-rm-tool]').forEach((b) => b.addEventListener('click', () => { RX.tool = b.dataset.rmTool; rxSaveUi(); dash.draw('rmtools'); }));
// Game Match launch tile in the Screen tab. With a join code set it goes straight to the class screen. Without one it opens the Game Match setup first.
{
  const tiles = document.querySelector('[data-rm-pane="screen"] .gl-rm-tiles');
  if (tiles && !document.getElementById('gl-rm-matchtile')) {
    const t = el('button', 'gl-rm-tile'); t.type = 'button'; t.id = 'gl-rm-matchtile';
    const ic = el('i', '', '\uD83C\uDFAE'); ic.setAttribute('aria-hidden', 'true');
    t.append(ic, el('span', '', 'Game Match'));
    t.addEventListener('click', () => {
      if (!CAN_EDIT) return;
      RX.tool = 'match';
      if (RX.match && String(RX.match.code || '').trim()) { rxShow('match'); }
      else { RX.tab = 'tools'; rxTabs(); }
      rxSaveUi();
      if (RX.tab === 'tools') dash.draw('rmtools');
    });
    tiles.append(t);
  }
}
document.querySelectorAll('[data-rm-class]').forEach((b) => b.addEventListener('click', () => { RX.rw.pick = []; if (RX.tab === 'rewards') dash.draw('rmrewards'); if (RX.tab === 'tools' && RX.tool === 'goal') dash.draw('rmtools'); }));
window.addEventListener('resize', () => { const cv = document.querySelector('.rx-wbc'); if (cv) rxWbPaint(cv); });
rxTabs(); rxOutListen();

// ===== Growth Log console inside Helm (v34) =====
// Everything the portal's host console did on the Sheet, done here on the school Sheet (see the portal thread's host-console-contract.md):
// check, comment, review and growth override on a Sessions row; launch settings in Config; extra entries in Roster; class runs in Runs.
// Single cell writes only (students save Sessions rows under a lock). Never reads or writes PIN columns.
// Still on Apps Script: per-student timer controls, Classroom (roster import, posting, grade sync, due-date patch), PINs, Drive.
const GLC = {tab: 'live', sRow: {}, sHead: [], cRow: {}, cLast: 1, rRow: {}, rHead: [], rExtra: {}, filt: 'flagged', open: '', busy: false, msg: '', cfgDraft: null, tick: 0};
const glcCol = (i) => { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const glcIso = () => new Date().toISOString();
window.__glcRows = async (cfg, ro, se) => {
  GLC.cRow = {}; (cfg || []).forEach((r, i) => { if (r && glStr(r[0])) GLC.cRow[glStr(r[0])] = i + 1; }); GLC.cLast = (cfg || []).length;
  GLC.sHead = se && se[0] ? se[0].map(glStr) : []; GLC.sRow = {}; (se || []).forEach((r, i) => { if (i && r && glStr(r[0])) GLC.sRow[glStr(r[0])] = i + 1; });
  GLC.rRow = {}; (ro || []).forEach((r, i) => { if (i && r && glStr(r[0])) GLC.rRow[glStr(r[0]).toLowerCase()] = i + 1; });
  // the Roster header row tells where extraEntries and extraLaunch sit; only those two columns are read beyond A:F
  try {
    const h = (await gsRead('Roster!A1:AZ1'))[0] || []; GLC.rHead = h.map(glStr);
    const xe = GLC.rHead.indexOf('extraEntries'), xl = GLC.rHead.indexOf('extraLaunch'); GLC.rExtra = {};
    if (xe >= 0 && !/pin/i.test(GLC.rHead[xe])) {
      const v = await gsRead('Roster!' + glcCol(xe) + '1:' + glcCol(xe) + '500');
      const l = xl >= 0 ? await gsRead('Roster!' + glcCol(xl) + '1:' + glcCol(xl) + '500') : [];
      Object.keys(GLC.rRow).forEach((id) => { const n = GLC.rRow[id] - 1; GLC.rExtra[id] = {n: Number((v[n] || [])[0]) || 0, launch: glStr((l[n] || [])[0])}; });
    }
  } catch (e) { /* extra entries stay hidden */ }
  if (window.__glcAnnLoad) await window.__glcAnnLoad();
};
// write one Sessions row's cells, after checking the row still holds that entry
const glcSessWrite = async (id, cells) => {
  const row = GLC.sRow[id]; if (!row) throw gsErr('norow2', 'That entry was not found. Read the Sheet again.');
  const a = await gsRead('Sessions!A' + row + ':A' + row);
  if (glStr((a[0] || [])[0]) !== id) throw gsErr('moved', 'The Sheet changed under this entry. Read it again, then save.');
  const col = (name) => GLC.sHead.indexOf(name);
  // group the cells into runs of adjacent columns, one write per run
  const ks = Object.keys(cells).map((k) => [col(k), k]).filter((x) => x[0] >= 0).sort((x, y) => x[0] - y[0]);
  let i = 0;
  while (i < ks.length) {
    let j = i; while (j + 1 < ks.length && ks[j + 1][0] === ks[j][0] + 1) j++;
    const vals = ks.slice(i, j + 1).map((x) => cells[x[1]]);
    await gsWrite('Sessions!' + glcCol(ks[i][0]) + row + ':' + glcCol(ks[j][0]) + row, [vals]);
    i = j + 1;
  }
  const s = GL.sessions.find((x) => glStr(x.id) === id); if (s) Object.assign(s, cells);
};
const glcCfgWrite = async (pairs) => {
  const fresh = await gsRead('Config!A1:B120');
  GLC.cRow = {}; fresh.forEach((r, i) => { if (r && glStr(r[0])) GLC.cRow[glStr(r[0])] = i + 1; }); GLC.cLast = fresh.length;
  for (const k of Object.keys(pairs)) {
    let row = GLC.cRow[k];
    if (!row) { row = ++GLC.cLast; GLC.cRow[k] = row; await gsWrite('Config!A' + row + ':B' + row, [[k, String(pairs[k])]]); }
    else await gsWrite('Config!B' + row, [[String(pairs[k])]]);
    GL.cfg[k] = String(pairs[k]);
  }
};
const glcDo = async (fn, ok) => {
  if (GLC.busy || !CAN_EDIT) return;
  GLC.busy = true; GLC.msg = 'Saving…'; dash.draw('glconsole');
  try { await fn(); GLC.msg = ok || 'Saved ' + clk(Date.now()) + '.'; }
  catch (e) { gsFail(e); GLC.msg = e && (e.code === 'moved' || e.code === 'norow2') ? e.message : 'Not saved. ' + (GS.msg || ''); }
  GLC.busy = false; dash.draw('glconsole');
};
const glcName = (sid) => { const r = GL.roster.find((x) => x.id === glStr(sid).toLowerCase()); return r ? r.name : glStr(sid); };
const glcClassOfStudent = (sid) => { const r = GL.roster.find((x) => x.id === glStr(sid).toLowerCase()); return r ? glClassOf(r.courseName) : ''; };
// live class: everyone in the picked class and where they are in the current launch
const glcLive = (f) => {
  const k = SCR.cls;
  const chips = el('div', 'gl-rm-chips'); GL.classes.forEach((c) => chips.append(rxBtn(c, 'gl-chip', () => { SCR.cls = c; dash.setParams({pjClass: c}); rmSync(); rmRedraw(); dash.draw('glconsole'); }, c === k))); f.append(chips);
  const run = GS.runs && GS.runs[k]; const live = !!(run && String(run.status) === 'live' && run.runId);
  f.append(el('p', 'gl-muted', live ? 'Run live, ' + (GS_LABEL[String(run.phase)] || run.phase) + '. Join code ' + joinCodeOf(run.runId) + '. Start, Next, +5 min and End are in the Remote, Run tab.' : 'No run live for ' + k + '. Start one from the Remote, Run tab.'));
  const st = GL.roster.filter((r) => glClassOf(r.courseName) === k).sort((a, b) => a.name.localeCompare(b.name));
  if (!st.length) { f.append(el('p', 'gl-msg', 'No students in ' + k + ' in the school roster.')); return; }
  const lid = glStr(GL.cfg.launchId), req = Number(GL.cfg.sessionsRequired) || 3;
  const tb = el('div', 'gl-gp glc-live');
  const h = el('div', 'gl-head gl-gp-r'); ['Student', 'Now', 'Done this launch', 'Flags', 'Extra entries', ''].forEach((t) => h.append(el('span', '', t))); tb.append(h);
  st.forEach((r) => {
    const ss = GL.sessions.filter((s) => glStr(s.studentId).toLowerCase() === r.id && (!lid || glStr(s.launchId) === lid)).sort((a, b) => (Number(a.entryNo) || 0) - (Number(b.entryNo) || 0));
    const cur = ss.filter((s) => !glDone(s) && glStr(s.status) !== 'terminated').pop();
    const done = ss.filter(glDone).length, fl = ss.reduce((t, s) => t + ((glJson(s.flags, []) || []).length && !glStr(s.checkedAt) ? 1 : 0), 0);
    const ex = GLC.rExtra[r.id] || {n: 0, launch: ''}; const exN = ex.launch && ex.launch === lid ? ex.n : 0;
    const row = el('div', 'gl-gp-r');
    const exBox = el('span', 'glc-ex');
    const setEx = (n) => glcDo(async () => {
      const xe = GLC.rHead.indexOf('extraEntries'), xl = GLC.rHead.indexOf('extraLaunch'), rr = GLC.rRow[r.id];
      if (xe < 0 || xl < 0 || !rr) throw gsErr('layout');
      await gsWrite('Roster!' + glcCol(xe) + rr, [[String(n)]]); await gsWrite('Roster!' + glcCol(xl) + rr, [[n ? lid : '']]);
      GLC.rExtra[r.id] = {n, launch: n ? lid : ''};
    }, r.name + ' now has ' + (req + n) + ' entries this launch.');
    if (GLC.rHead.indexOf('extraEntries') >= 0) { exBox.append(rxBtn('−', 'gl-chip', () => setEx(Math.max(0, exN - 1))), el('b', '', String(exN)), rxBtn('+', 'gl-chip', () => setEx(Math.min(Math.max(0, 6 - req), exN + 1)))); exBox.querySelectorAll('button').forEach((b) => { b.disabled = GLC.busy; b.setAttribute('aria-label', (b.textContent === '+' ? 'Add an extra entry for ' : 'Remove an extra entry for ') + r.name); }); }
    const op = el('button', 'gl-chip', 'Entries'); op.type = 'button'; op.addEventListener('click', () => { GLC.tab = 'review'; GLC.filt = 'student:' + r.id; dash.draw('glconsole'); });
    row.append(el('span', '', r.name), el('span', 'gl-pe-st st-' + (cur ? glStr(cur.status) : 'none'), cur ? glStatus(cur) + (cur.entryNo ? ', entry ' + cur.entryNo : '') : (done >= req + exN ? 'All done' : 'Not started')), el('span', '', done + ' of ' + (req + exN)), el('span', '', fl ? fl + ' to check' : ''), exBox, op);
    tb.append(row);
  });
  f.append(tb);
  f.append(el('p', 'gl-muted', 'Pause, suspend, add time or end one student\'s session: still on the portal console for now, because those use the portal\'s own clock maths.'));
};
// review: check, comment, scores, growth override
const glcReview = (f) => {
  const fl = el('div', 'gl-rm-chips');
  [['queue', 'Priority queue'], ['flagged', 'Flagged, not checked'], ['unchecked', 'Not checked'], ['unreviewed', 'Not reviewed'], ['all', 'All complete'], ['revisions', 'Revisions'], ['peer', 'Peer pins']].forEach((x) => fl.append(rxBtn(x[1] + (window.__glcSubCount ? window.__glcSubCount(x[0]) : ''), 'gl-chip', () => { GLC.filt = x[0]; dash.draw('glconsole'); }, GLC.filt === x[0])));
  const cc = el('div', 'gl-rm-chips'); [''].concat(GL.classes).forEach((c) => cc.append(rxBtn(c || 'All classes', 'gl-chip', () => { GLC.cls = c; dash.draw('glconsole'); }, (GLC.cls || '') === c)));
  f.append(fl, cc);
  if (window.__glcSub && window.__glcSub(f, GLC.filt)) return;
  let list = GL.sessions.filter((s) => glDone(s) || GLC.filt.indexOf('student:') === 0);
  if (GLC.filt.indexOf('entry:') === 0) { const eid = GLC.filt.slice(6); list = GL.sessions.filter((s) => glStr(s.id) === eid); GLC.open = eid; f.append(el('p', 'gl-muted', 'One entry from the queue.')); }
  else if (GLC.filt.indexOf('student:') === 0) { const sid = GLC.filt.slice(8); list = GL.sessions.filter((s) => glStr(s.studentId).toLowerCase() === sid); f.append(el('p', 'gl-muted', 'All entries for ' + glcName(sid) + '.')); }
  else if (GLC.filt === 'flagged') list = list.filter((s) => (glJson(s.flags, []) || []).length && !glStr(s.checkedAt));
  else if (GLC.filt === 'unchecked') list = list.filter((s) => !glStr(s.checkedAt));
  else if (GLC.filt === 'unreviewed') list = list.filter((s) => !glStr(s.reviewedAt));
  if (GLC.cls) list = list.filter((s) => glcClassOfStudent(s.studentId) === GLC.cls);
  list = list.slice().sort((a, b) => Date.parse(glStr(b.completedAt || b.updatedAt)) - Date.parse(glStr(a.completedAt || a.updatedAt)) || 0);
  f.append(el('p', 'gl-muted', list.length + ' entr' + (list.length === 1 ? 'y' : 'ies') + (list.length > 25 ? ', newest 25 shown.' : '.')));
  list.slice(0, 25).forEach((s) => {
    const id = glStr(s.id), sid = glStr(s.studentId).toLowerCase(), nm = glcName(sid), cls = glcClassOfStudent(sid);
    const d = el('details', 'glc-e'); if (GLC.open === id) d.open = true;
    d.addEventListener('toggle', () => { if (d.open) GLC.open = id; else if (GLC.open === id) GLC.open = ''; });
    const flags = glJson(s.flags, []) || [];
    const sm = el('summary', ''); sm.append(el('b', '', nm), el('span', 'gl-muted', ' ' + cls + ', entry ' + (glStr(s.entryNo) || '?') + ', ' + glWhen(s.completedAt || s.updatedAt)));
    if (flags.length) sm.append(el('span', 'gl-pe-flag', flags.length + ' flag' + (flags.length === 1 ? '' : 's')));
    sm.append(el('span', 'gl-pe-st ' + (glStr(s.reviewedAt) ? 'st-complete' : glStr(s.checkedAt) ? 'st-working' : 'st-none'), glStr(s.reviewedAt) ? 'Reviewed' : glStr(s.checkedAt) ? 'Checked' : 'New'));
    d.append(sm);
    const hk = Object.keys(GL.byKey).find((k) => GL.byKey[k] === sid);
    d.append(glEntry(s, {cls: hk ? hk.split('|')[0] : cls, student: hk ? hk.split('|')[1] : nm.split(' ')[0], name: nm}));
    // the host's part
    const fm = el('div', 'glc-form');
    const num = (lbl, v) => { const l = el('label', 'glc-f'); l.append(el('span', 'gl-rm-l', lbl)); const i = el('input', 'gl-rm-in rx-num'); i.type = 'number'; i.min = '0'; i.max = '100'; i.value = glStr(v); l.append(i); return [l, i]; };
    const txt = (lbl, v, max) => { const l = el('label', 'glc-f glc-wide'); l.append(el('span', 'gl-rm-l', lbl)); const i = el('textarea', 'gl-rm-in'); i.maxLength = max; i.rows = 2; i.value = glStr(v); l.append(i); return [l, i]; };
    const [l1, iq] = num('Evidence (0 to 100)', s.reviewQ), [l2, ii] = num('Growth (0 to 100)', s.reviewImp), [l3, io] = num('Override growth score', s.growthOverride);
    const [l4, inote] = txt('Review note', s.reviewNote, 600), [l5, icom] = txt('Comment to the student', s.checkComment, 1000);
    const has = (k) => GLC.sHead.indexOf(k) >= 0;
    if (has('reviewQ') && has('reviewImp')) fm.append(l1, l2);
    if (has('growthOverride')) fm.append(l3);
    if (has('reviewNote')) fm.append(l4);
    fm.append(l5);
    if (!has('reviewQ') || !has('growthOverride')) fm.append(el('p', 'gl-muted glc-wide', 'Review scores and the growth override show here once the portal adds those columns to the Sessions tab.'));
    const clamp = (v) => { const t = String(v).trim(); if (t === '') return ''; const n = Math.round(Number(t)); return isFinite(n) ? String(Math.max(0, Math.min(100, n))) : ''; };
    const save = rxBtn('Save and mark checked', 'gl-btn', () => glcDo(async () => {
      const q = clamp(iq.value), im = clamp(ii.value);
      await glcSessWrite(id, {checkedAt: glcIso(), checkComment: icom.value.trim().slice(0, 1000)});
      const rv = {};
      if (GLC.sHead.indexOf('reviewQ') >= 0 && GLC.sHead.indexOf('reviewImp') >= 0 && GLC.sHead.indexOf('reviewedAt') >= 0) Object.assign(rv, {reviewQ: q, reviewImp: im, reviewedAt: q !== '' || im !== '' ? glcIso() : ''});
      if (GLC.sHead.indexOf('reviewNote') >= 0) rv.reviewNote = inote.value.trim().slice(0, 600);
      if (GLC.sHead.indexOf('growthOverride') >= 0) rv.growthOverride = clamp(io.value);
      if (Object.keys(rv).length) await glcSessWrite(id, rv);
    }, nm + ', entry ' + (glStr(s.entryNo) || '?') + ' saved and checked.'));
    const chk = rxBtn(glStr(s.checkedAt) ? 'Mark not checked' : 'Mark checked only', 'gl-chip', () => glcDo(() => glcSessWrite(id, {checkedAt: glStr(s.checkedAt) ? '' : glcIso()})));
    [save, chk].forEach((b) => { b.disabled = GLC.busy || !CAN_EDIT; });
    fm.append(rxRow('', save, chk));
    d.append(fm); if (window.__glcAnn) d.append(window.__glcAnn(s)); f.append(d);
  });
};
// launch settings: Config keys, new launch, reset projects
const GLC_KEYS = [
  ['className', 'Class name', 'text'], ['launchName', 'Launch name', 'text'], ['launchDue', 'Due (date and time)', 'date'], ['launchOpen', 'Launch open', 'bool'],
  ['sessionsRequired', 'Entries required (3 to 6)', 'num', 3, 6], ['sessionMinutes', 'Session minutes', 'num', 5, 180], ['minMinutes', 'Minimum minutes', 'num', 0, 180],
  ['runStartMin', 'Run: Starting State minutes', 'num', 1, 30], ['runMidMin', 'Run: Mid State minutes', 'num', 1, 30], ['runEndMin', 'Run: End State minutes', 'num', 1, 30],
  ['allowAddTime', 'Students may add time', 'bool'], ['addTimeStep', 'Add time step (min)', 'num', 1, 60], ['maxAddMinutes', 'Most added minutes', 'num', 0, 180],
  ['onePerDay', 'One entry a day', 'bool'], ['liveEntries', 'Live entries (0 to 6)', 'num', 0, 6], ['growthQuota', 'Growth quota (1 to 100)', 'num', 1, 100], ['gradeIntensity', 'Grade intensity (1 to 10)', 'num', 1, 10]
];
const glcDueIn = (v) => { const t = Date.parse(glStr(v)); if (!isFinite(t)) return ''; const d = new Date(t + 7 * 3600000); return d.toISOString().slice(0, 16); };
const glcDueOut = (v) => (v ? new Date(Date.parse(v + ':00Z') - 7 * 3600000).toISOString() : '');
const glcLaunch = (f) => {
  const c = GL.cfg; const ins = {};
  f.append(el('p', 'gl-muted', 'Current launch: ' + (glStr(c.launchName) || 'none') + (glStr(c.launchDue) ? ', due ' + glWhen(c.launchDue) : '') + (glStr(c.launchOpen) === 'false' ? ', closed' : ', open') + '.'));
  const g = el('div', 'glc-form');
  GLC_KEYS.forEach((k) => {
    const l = el('label', 'glc-f' + (k[2] === 'text' ? ' glc-wide' : '')); l.append(el('span', 'gl-rm-l', k[1]));
    let i;
    if (k[2] === 'bool') { i = el('input'); i.type = 'checkbox'; i.checked = glStr(c[k[0]]) === 'true' || c[k[0]] === true; }
    else if (k[2] === 'date') { i = el('input', 'gl-rm-in'); i.type = 'datetime-local'; i.value = glcDueIn(c[k[0]]); }
    else if (k[2] === 'num') { i = el('input', 'gl-rm-in rx-num'); i.type = 'number'; i.min = String(k[3]); i.max = String(k[4]); i.value = glStr(c[k[0]]); }
    else { i = el('input', 'gl-rm-in'); i.type = 'text'; i.maxLength = 80; i.value = glStr(c[k[0]]); }
    ins[k[0]] = [i, k, k[2] === 'bool' ? i.checked : i.value]; l.append(i); g.append(l);
  });
  f.append(g);
  const vals = () => { const o = {}; Object.keys(ins).forEach((key) => { const [i, k] = ins[key]; if (k[2] === 'bool') o[key] = i.checked ? 'true' : 'false'; else if (k[2] === 'date') o[key] = glcDueOut(i.value); else if (k[2] === 'num') { const t = i.value.trim(); if (t !== '') o[key] = String(Math.max(k[3], Math.min(k[4], Math.round(Number(t)) || k[3]))); } else o[key] = i.value.trim(); }); return o; };
  // only what you touched: a key the Sheet does not have yet is never written just because the form shows a default
  const changed = (o) => { const d = {}; Object.keys(o).forEach((k) => { const [i, kk, v0] = ins[k]; const now = kk[2] === 'bool' ? i.checked : i.value; if (now !== v0 && glStr(GL.cfg[k]) !== o[k]) d[k] = o[k]; }); return d; };
  const save = rxBtn('Save settings', 'gl-btn', () => { const d = changed(vals()); if (!Object.keys(d).length) { GLC.msg = 'Nothing changed.'; dash.draw('glconsole'); return; } glcDo(() => glcCfgWrite(d), 'Settings saved.' + (d.launchDue !== undefined ? ' The Classroom due date is not changed from Helm; change it in Classroom if needed.' : '')); });
  const nl = rxBtn(GLC.armNew ? 'Press again to start a new launch' : 'Start a new launch', 'gl-chip', () => {
    if (!GLC.armNew) { GLC.armNew = true; dash.draw('glconsole'); setTimeout(() => { GLC.armNew = false; dash.draw('glconsole'); }, 5000); return; }
    GLC.armNew = false;
    const o = vals(); const p = {launchId: 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), launchStartedAt: glcIso(), launchName: o.launchName || 'New launch', launchOpen: 'true', launchDue: o.launchDue || ''};
    if (o.sessionsRequired) p.sessionsRequired = o.sessionsRequired;
    if (GLC.resetToo) p.projectResetAt = glcIso();
    glcDo(() => glcCfgWrite(p), 'New launch "' + p.launchName + '" started. Students now count entries toward it. Post it to Classroom yourself if you want it there.');
  });
  const rp = rxBtn(GLC.armReset ? 'Press again to reset projects' : 'Reset projects', 'gl-chip', () => {
    if (!GLC.armReset) { GLC.armReset = true; dash.draw('glconsole'); setTimeout(() => { GLC.armReset = false; dash.draw('glconsole'); }, 5000); return; }
    GLC.armReset = false; glcDo(() => glcCfgWrite({projectResetAt: glcIso()}), 'Projects reset: students start a new project on their next entry.');
  });
  const rl = el('label', 'gl-rm-live'); const rc = el('input'); rc.type = 'checkbox'; rc.checked = !!GLC.resetToo; rc.addEventListener('change', () => { GLC.resetToo = rc.checked; }); rl.append(rc, document.createTextNode('Also reset projects with the new launch'));
  [save, nl, rp].forEach((b) => { b.disabled = GLC.busy || !CAN_EDIT; });
  f.append(rxRow('', save), rxRow('', nl, rl, rp));
  f.append(el('p', 'gl-muted', 'Still on the portal: importing the roster, posting to Classroom, grade sync and PINs.'));
};
dash.draw('glconsole', (box) => {
  const f = el('div', 'rx-tool');
  if (!CAN_EDIT) { f.append(el('p', 'gl-muted', 'Only the dashboard owner can use the console.')); box.replaceChildren(f); return; }
  const tabs = el('div', 'gl-rm-sub'); [['live', 'Live class'], ['review', 'Check and review'], ['launch', 'Launch settings']].forEach((t) => tabs.append(rxBtn(t[1], 'gl-chip', () => { GLC.tab = t[0]; if (t[0] === 'review' && GLC.filt.indexOf('student:') === 0) GLC.filt = 'flagged'; dash.draw('glconsole'); }, GLC.tab === t[0])));
  const rd = rxBtn(GL.busy ? 'Reading…' : 'Read now', 'gl-chip', () => { GS.stopped = false; GS.srv = ''; glLoad(true); }); rd.disabled = GL.busy;
  tabs.append(rd); f.append(tabs);
  const st = el('p', 'gl-muted', (GL.state === 'ok' && GS.via === 'cx' ? 'School Sheet, read ' + clk(GL.at) + '. ' : GL.state === 'err' || GS.stopped ? (GS.msg || GL.msg || 'The school Sheet could not be read.') + ' ' : GL.state === 'ok' ? 'Reading from ' + (GS.via === 'gs' ? 'the feed Sheet (counts only). ' : 'the last refresh run. ') : 'Reading the school Sheet… ') + (GLC.msg || ''));
  st.setAttribute('role', 'status'); f.append(st);
  if (GL.state === 'ok' && GL.roster.length && GS.via === 'cx') ({live: glcLive, review: glcReview, launch: glcLaunch}[GLC.tab] || glcLive)(f);
  else if (GL.state === 'ok' && GS.via !== 'cx') f.append(el('p', 'gl-muted', 'The console needs the Composio connector allowed on this page, which reaches the school Sheet as your school account.'));
  box.replaceChildren(f);
});
// redraw the console whenever the portal data reloads, and read every 20 s while the Live class view is on screen
{
  window.__glcTick = setInterval(() => { const c = document.getElementById('gl-glcon'); if (c && !document.hidden && c.offsetParent && GLC.tab === 'live' && !GL.busy && Date.now() - GL.at > 20000 && GS.via === 'cx') glLoad(true); }, 5000);
}

// ===== Annotations for the Student Dashboard (v35) =====
// One row per entry in the school Sheet's "Annotations" tab (contract: growth-log-portal/dashboard/ANNOTATIONS.md).
// Helm saves drafts; a student sees a row only once the teacher presses Release. Helm creates the tab on its first save.
const ANN_HEAD = ['id', 'sessionId', 'studentId', 'status', 'feedForward', 'marks', 'writing', 'by', 'createdAt', 'releasedAt'];
const ANN_KINDS = [['glow', 'Glow'], ['grow', 'Grow'], ['fix', 'Fix'], ['question', 'Question']];
const ANN_FIELDS = [['startDetails', 'Starting State'], ['midDetails', 'Mid State'], ['endDetails', 'Ending State'], ['goalsToday', 'Goal today'], ['goalsNext', 'Next goal']];
const ANN_PUSH = [['pinpoint', 'Pinpoint: what you noticed'], ['unpack', 'Unpack: why it matters'], ['strategize', 'Strategize: what to try next'], ['harness', 'Harness: the strength to build on']];
const ANN = {tab: null, head: [], rows: {}, last: 1, draft: {}, arm: '', kind: 'glow', err: ''};
const annCol = (k) => ANN.head.indexOf(k);
window.__glcAnnLoad = async () => {
  if (window.__glcSubLoad) await window.__glcSubLoad();
  try {
    const v = await gsRead('Annotations!A1:J3000');
    ANN.tab = true; ANN.err = ''; ANN.head = v[0] ? v[0].map(glStr) : []; ANN.last = Math.max(1, v.length); ANN.rows = {};
    v.slice(1).forEach((r, i) => {
      const o = {}; ANN.head.forEach((h, j) => { o[h] = r[j] === undefined ? '' : r[j]; }); o._row = i + 2;
      const sid = glStr(o.sessionId); if (!sid) return;
      const cur = ANN.rows[sid]; if (!cur || glStr(o.createdAt) >= glStr(cur.createdAt)) ANN.rows[sid] = o;
    });
  } catch (e) {
    const m = String(e && e.message || '');
    if (/unable to parse range|available worksheets|not found/i.test(m)) { ANN.tab = false; ANN.rows = {}; ANN.err = ''; }
    else { ANN.tab = null; ANN.err = 'Annotations could not be read.'; }
  }
};
// the draft being edited for one entry: from the unsaved draft, else from the saved row
const annGet = (sid) => {
  if (ANN.draft[sid]) return ANN.draft[sid];
  const r = ANN.rows[sid];
  let ff = r ? glJson(r.feedForward, null) : null;
  if (r && !ff && glStr(r.feedForward)) ff = {pinpoint: glStr(r.feedForward)};
  return {ff: Object.assign({pinpoint: '', unpack: '', strategize: '', harness: ''}, ff || {}), marks: r ? (glJson(r.marks, []) || []) : [], writing: r ? (glJson(r.writing, []) || []) : [], dirty: false};
};
const annTouch = (sid, a) => { a.dirty = true; ANN.draft[sid] = a; };
const annPics = (s) => {
  const out = [];
  [['startMedia', 'Start'], ['midMedia', 'Mid'], ['endMedia', 'End']].forEach((x) => {
    const ml = glJson(s[x[0]], []); if (!Array.isArray(ml)) return;
    ml.forEach((m, i) => { if (m && m.type !== 'video' && /^[A-Za-z0-9_-]{10,}$/.test(glStr(m.id))) out.push({id: glStr(m.id), label: x[1] + ' picture ' + (i + 1)}); });
  });
  return out;
};
// save the annotation row; create the tab with its header first if it is missing
const annSave = async (s, status) => {
  const sid = glStr(s.id), a = annGet(sid), saved = ANN.rows[sid];
  if (ANN.tab === null) throw gsErr('anntab', 'Annotations could not be read. Press Read now, then save again.');
  if (ANN.tab === false) {
    const mcp = await gsServer();
    await gsCx(mcp, 'GOOGLESHEETS_ADD_SHEET', {spreadsheet_id: GS.id, title: 'Annotations', force_unique: false, properties: {gridProperties: {rowCount: 1000, columnCount: 10, frozenRowCount: 1}}});
    await gsWrite('Annotations!A1:J1', [ANN_HEAD]); ANN.tab = true; ANN.head = ANN_HEAD.slice(); ANN.last = 1;
  }
  if (ANN_HEAD.some((h) => annCol(h) < 0)) throw gsErr('anntab', 'The Annotations tab header is not the expected one. Check row 1 of that tab.');
  const ff = a.ff; const hasFF = Object.keys(ff).some((k) => glStr(ff[k]).trim());
  const now = glcIso();
  const o = {
    id: saved ? glStr(saved.id) : 'an-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    sessionId: sid, studentId: glStr(s.studentId).toLowerCase(), status,
    feedForward: hasFF ? JSON.stringify(ff) : '', marks: JSON.stringify(a.marks.slice(0, 12)), writing: JSON.stringify(a.writing.slice(0, 12)),
    by: 'Helm', createdAt: saved ? glStr(saved.createdAt) || now : now,
    releasedAt: status === 'released' ? (saved && glStr(saved.status) === 'released' ? glStr(saved.releasedAt) || now : now) : ''
  };
  const line = ANN.head.map((h) => (o[h] === undefined ? '' : String(o[h])));
  const endCol = glcCol(ANN.head.length - 1);
  let row = saved && saved._row;
  if (row) {
    // make sure the row still belongs to this entry before writing over it
    const chk = await gsRead('Annotations!' + glcCol(annCol('sessionId')) + row + ':' + glcCol(annCol('sessionId')) + row);
    if (glStr((chk[0] || [])[0]) !== sid) row = 0;
  }
  if (!row) { const colA = await gsRead('Annotations!A1:A3000'); row = Math.max(colA.length, 1) + 1; await gsWrite('Annotations!A' + row + ':' + endCol + row, [line]); }
  else await gsWrite('Annotations!A' + row + ':' + endCol + row, [line]);
  o._row = row; ANN.rows[sid] = o; ANN.last = Math.max(ANN.last, row); delete ANN.draft[sid];
};
// the annotation editor under one entry in Check and review
window.__glcAnn = (s) => {
  const sid = glStr(s.id), a = annGet(sid), saved = ANN.rows[sid];
  const box = el('div', 'glc-ann');
  const st = saved ? (glStr(saved.status) === 'released' ? 'Released to the student ' + glWhen(saved.releasedAt) : 'Draft, the student does not see it yet') : 'No annotation yet';
  const hd = el('div', 'glc-ann-hd'); hd.append(el('b', '', 'Annotation for the student dashboard'), el('span', 'gl-pe-st ' + (saved && glStr(saved.status) === 'released' ? 'st-complete' : saved ? 'st-working' : 'st-none'), st + (a.dirty ? ' (unsaved changes)' : '')));
  box.append(hd);
  if (ANN.err) box.append(el('p', 'gl-msg', ANN.err));
  // feed-forward, PUSH
  const ffw = el('div', 'glc-form');
  ANN_PUSH.forEach((x) => { const l = el('label', 'glc-f glc-wide'); l.append(el('span', 'gl-rm-l', x[1])); const t = el('textarea', 'gl-rm-in'); t.rows = 2; t.maxLength = 600; t.value = glStr(a.ff[x[0]]); t.addEventListener('input', () => { a.ff[x[0]] = t.value; annTouch(sid, a); }); l.append(t); ffw.append(l); });
  box.append(el('h5', 'glc-ann-h', 'Feed-forward'), ffw);
  // marks on the entry's pictures
  const pics = annPics(s);
  box.append(el('h5', 'glc-ann-h', 'Marks on pictures'));
  if (!pics.length) box.append(el('p', 'gl-muted', 'This entry has no pictures.'));
  else {
    const kr = el('div', 'gl-rm-chips'); kr.append(el('span', 'gl-rm-l', 'Next mark'));
    ANN_KINDS.forEach((k) => kr.append(rxBtn(k[1], 'gl-chip', () => { ANN.kind = k[0]; dash.draw('glconsole'); }, ANN.kind === k[0])));
    box.append(kr, el('p', 'gl-muted', 'Tap a picture to place a numbered mark there, then write what it means. At most 12.'));
    const grid = el('div', 'glc-pics');
    pics.forEach((pc) => {
      const fig = el('figure', 'glc-pic');
      const stage = el('div', 'glc-stage'); stage.setAttribute('role', 'button'); stage.tabIndex = 0; stage.setAttribute('aria-label', 'Place a mark on ' + pc.label);
      const img = el('img'); img.alt = pc.label; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      img.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(pc.id) + '&sz=w1000';
      img.addEventListener('error', () => { stage.classList.add('noimg'); img.remove(); stage.prepend(el('span', 'glc-noimg', 'The picture could not load here. Open it in Drive to look, then place marks by position.')); });
      stage.append(img);
      a.marks.forEach((m, i) => { if (m.media !== pc.id) return; const dot = el('span', 'glc-dot k-' + glStr(m.kind), String(i + 1)); dot.style.left = (Number(m.x) * 100) + '%'; dot.style.top = (Number(m.y) * 100) + '%'; stage.append(dot); });
      const place = (x, y) => { if (a.marks.length >= 12) { GLC.msg = 'At most 12 marks on one entry.'; dash.draw('glconsole'); return; } a.marks.push({media: pc.id, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, kind: ANN.kind, text: ''}); annTouch(sid, a); GLC.open = sid; dash.draw('glconsole'); };
      stage.addEventListener('click', (ev) => { if (ev.target.closest('.glc-dot')) return; const r = stage.getBoundingClientRect(); place(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))); });
      stage.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); place(0.5, 0.5); } });
      const cap = el('figcaption', 'gl-muted'); cap.append(document.createTextNode(pc.label + ' · ')); const lk = el('a', '', 'Open in Drive'); lk.href = 'https://drive.google.com/file/d/' + pc.id + '/view'; lk.target = '_blank'; lk.rel = 'noopener'; cap.append(lk);
      fig.append(stage, cap); grid.append(fig);
    });
    box.append(grid);
    if (a.marks.length) {
      const ml = el('ol', 'glc-list');
      a.marks.forEach((m, i) => {
        const li = el('li', '');
        const sel = el('select', 'gl-rm-in'); sel.setAttribute('aria-label', 'Kind of mark ' + (i + 1)); ANN_KINDS.forEach((k) => { const o = el('option', '', k[1]); o.value = k[0]; if (m.kind === k[0]) o.selected = true; sel.append(o); });
        sel.addEventListener('change', () => { m.kind = sel.value; annTouch(sid, a); GLC.open = sid; dash.draw('glconsole'); });
        const t = el('input', 'gl-rm-in'); t.type = 'text'; t.maxLength = 300; t.placeholder = 'What this mark means for the student'; t.value = glStr(m.text); t.setAttribute('aria-label', 'Text for mark ' + (i + 1));
        t.addEventListener('input', () => { m.text = t.value; annTouch(sid, a); });
        const rm = rxBtn('Remove', 'gl-chip', () => { a.marks.splice(i, 1); annTouch(sid, a); GLC.open = sid; dash.draw('glconsole'); });
        li.append(sel, t, rm); ml.append(li);
      });
      box.append(ml);
    }
  }
  // writing notes on the student's own words
  box.append(el('h5', 'glc-ann-h', 'Notes on the writing'));
  const wl = el('ol', 'glc-list');
  a.writing.forEach((w, i) => {
    const li = el('li', 'glc-wn');
    const fs = el('select', 'gl-rm-in'); fs.setAttribute('aria-label', 'Field for note ' + (i + 1)); ANN_FIELDS.forEach((x) => { const o = el('option', '', x[1]); o.value = x[0]; if (w.field === x[0]) o.selected = true; fs.append(o); });
    const ks = el('select', 'gl-rm-in'); ks.setAttribute('aria-label', 'Kind of note ' + (i + 1)); ANN_KINDS.slice(0, 3).forEach((k) => { const o = el('option', '', k[1]); o.value = k[0]; if (w.kind === k[0]) o.selected = true; ks.append(o); });
    const q = el('input', 'gl-rm-in'); q.type = 'text'; q.maxLength = 300; q.placeholder = 'Exact words from that box'; q.value = glStr(w.quote); q.setAttribute('aria-label', 'Quote for note ' + (i + 1));
    const tip = el('input', 'gl-rm-in'); tip.type = 'text'; tip.maxLength = 300; tip.placeholder = 'Tip for the student'; tip.value = glStr(w.tip); tip.setAttribute('aria-label', 'Tip for note ' + (i + 1));
    const warn = el('span', 'gl-muted glc-warn');
    const check = () => { const src = glStr(s[w.field]); warn.textContent = w.quote && src.indexOf(w.quote) < 0 ? 'These words are not in the ' + (ANN_FIELDS.find((x) => x[0] === w.field) || ['', 'box'])[1] + ' text, so they will not be highlighted.' : ''; };
    fs.addEventListener('change', () => { w.field = fs.value; annTouch(sid, a); check(); });
    ks.addEventListener('change', () => { w.kind = ks.value; annTouch(sid, a); });
    q.addEventListener('input', () => { w.quote = q.value; annTouch(sid, a); check(); });
    tip.addEventListener('input', () => { w.tip = tip.value; annTouch(sid, a); });
    const rm = rxBtn('Remove', 'gl-chip', () => { a.writing.splice(i, 1); annTouch(sid, a); GLC.open = sid; dash.draw('glconsole'); });
    li.append(fs, ks, q, tip, rm, warn); check(); wl.append(li);
  });
  if (a.writing.length) box.append(wl);
  const addW = rxBtn('Add a note', 'gl-chip', () => {
    if (a.writing.length >= 12) { GLC.msg = 'At most 12 writing notes on one entry.'; dash.draw('glconsole'); return; }
    // start from words selected in the entry above, when there are some
    let quote = String((window.getSelection && window.getSelection().toString()) || '').trim().slice(0, 300), field = 'endDetails';
    const hit = quote && ANN_FIELDS.find((x) => glStr(s[x[0]]).indexOf(quote) >= 0);
    if (hit) field = hit[0]; else quote = '';
    a.writing.push({field, quote, kind: 'grow', tip: ''}); annTouch(sid, a); GLC.open = sid; dash.draw('glconsole');
  });
  box.append(rxRow('', addW, el('span', 'gl-muted', 'Tip: select words in the entry first and they fill the quote.')));
  // save, release, take back
  const isRel = saved && glStr(saved.status) === 'released';
  const btns = [];
  if (!isRel) {
    btns.push(rxBtn('Save draft', 'gl-btn q', () => glcDo(() => annSave(s, 'draft'), 'Draft saved. The student does not see it yet.')));
    const armed = ANN.arm === sid;
    btns.push(rxBtn(armed ? 'Press again to release' : 'Release to the student', 'gl-btn', () => {
      if (!armed) { ANN.arm = sid; GLC.open = sid; dash.draw('glconsole'); setTimeout(() => { if (ANN.arm === sid) { ANN.arm = ''; dash.draw('glconsole'); } }, 6000); return; }
      ANN.arm = ''; glcDo(() => annSave(s, 'released'), 'Released. The student sees it on their dashboard.');
    }));
  } else {
    btns.push(rxBtn('Save changes', 'gl-btn', () => glcDo(() => annSave(s, 'released'), 'Saved. The student sees the change.')));
    btns.push(rxBtn('Take back to draft', 'gl-btn q', () => glcDo(() => annSave(s, 'draft'), 'Taken back. The student no longer sees it.')));
  }
  if (a.dirty) btns.push(rxBtn('Discard changes', 'gl-chip', () => { delete ANN.draft[sid]; GLC.open = sid; dash.draw('glconsole'); }));
  btns.forEach((b) => { b.disabled = GLC.busy || !CAN_EDIT; });
  box.append(rxRow('', ...btns));
  return box;
};

// ===== Submissions from the Student Dashboard: priority queue, revisions, peer pins (v35) =====
// Tabs written by the dashboard (contract: growth-log-portal/dashboard/SUBMISSIONS.md). Helm only sets status, reviewedAt and by.
const SUB = {q: null, rev: null, pins: null, showAll: false};
const subTab = async (name, range) => {
  try {
    const v = await gsRead(name + '!' + range);
    const head = v[0] ? v[0].map(glStr) : [];
    return {head, rows: v.slice(1).map((r, i) => { const o = {_row: i + 2}; head.forEach((h, j) => { o[h] = r[j] === undefined ? '' : r[j]; }); return o; })};
  } catch (e) {
    if (/unable to parse range|available worksheets|not found/i.test(String(e && e.message || ''))) return {head: [], rows: [], none: true};
    return {head: [], rows: [], err: true};
  }
};
window.__glcSubLoad = async () => {
  SUB.q = await subTab('DocQueue', 'A1:N1500');
  SUB.rev = await subTab('Revisions', 'A1:K3000');
  SUB.pins = await subTab('PeerPins', 'A1:N5000');
};
const subOpen = (t) => (t && t.rows ? t.rows : []);
window.__glcSubCount = (k) => {
  const n = k === 'revisions' ? subOpen(SUB.rev).filter((r) => glStr(r.status) === 'submitted').length : k === 'peer' ? subOpen(SUB.pins).filter((r) => glStr(r.status) === 'pending').length : k === 'queue' ? subOpen(SUB.q).length : 0;
  return n ? ' (' + n + ')' : '';
};
// set some cells on one row of a dashboard tab, after checking the row still holds that id
const subWrite = async (tab, t, o, cells) => {
  const ci = t.head.indexOf('id'); if (ci < 0) throw gsErr('anntab', 'The ' + tab + ' tab has no id column.');
  const a = await gsRead(tab + '!' + glcCol(ci) + o._row + ':' + glcCol(ci) + o._row);
  if (glStr((a[0] || [])[0]) !== glStr(o.id)) throw gsErr('moved', 'The ' + tab + ' tab changed. Read it again, then try.');
  for (const k of Object.keys(cells)) { const c = t.head.indexOf(k); if (c < 0) continue; await gsWrite(tab + '!' + glcCol(c) + o._row, [[String(cells[k])]]); o[k] = cells[k]; }
};
const subMissing = (t, what) => (t && t.none ? el('p', 'gl-muted', 'The ' + what + ' tab is not in the school Sheet yet. The student dashboard creates it the first time it has something to put there.') : t && t.err ? el('p', 'gl-msg', 'The ' + what + ' tab could not be read. Press Read now.') : null);
const subCls = (r) => glStr(r.classKey) || glcClassOfStudent(r.studentId || r.toId);
window.__glcSub = (f, filt) => {
  if (filt === 'queue') {
    const m = subMissing(SUB.q, 'DocQueue'); if (m) { f.append(m); return true; }
    let rows = subOpen(SUB.q).slice(); if (GLC.cls) rows = rows.filter((r) => subCls(r) === GLC.cls);
    rows.sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
    const up = rows.reduce((t, r) => (glStr(r.updatedAt) > t ? glStr(r.updatedAt) : t), '');
    f.append(el('p', 'gl-muted', rows.length + ' entr' + (rows.length === 1 ? 'y' : 'ies') + ' to annotate, thinnest first.' + (up ? ' Queue worked out ' + glWhen(up) + '.' : '')));
    if (!rows.length) return true;
    const tb = el('div', 'gl-gp glc-q');
    const h = el('div', 'gl-head gl-gp-r'); ['Student', 'Entry', 'Checks passed', 'Missing', 'Status', ''].forEach((t) => h.append(el('span', '', t))); tb.append(h);
    rows.slice(0, 60).forEach((r) => {
      const row = el('div', 'gl-gp-r');
      const miss = (() => { const j = glJson(r.missing, null); return Array.isArray(j) ? j.join(', ') : glStr(r.missing); })();
      const tags = [];
      tags.push(glStr(r.annotation) === 'draft' ? 'Draft annotation' : glStr(r.annotation) === 'released' ? 'Released' : 'No annotation');
      if (glStr(r.revision) && !/^(none|false|0)$/i.test(glStr(r.revision))) tags.push('Revision: ' + glStr(r.revision));
      if (Number(r.peerPending)) tags.push(r.peerPending + ' peer pin' + (Number(r.peerPending) === 1 ? '' : 's') + ' to check');
      const op = rxBtn('Annotate', 'gl-chip', () => { GLC.filt = 'entry:' + glStr(r.sessionId); GLC.open = glStr(r.sessionId); dash.draw('glconsole'); });
      if (!GL.sessions.some((s) => glStr(s.id) === glStr(r.sessionId))) op.disabled = true;
      row.append(el('span', '', glStr(r.name) || glcName(r.studentId)), el('span', '', subCls(r) + ', entry ' + (glStr(r.entryNo) || '?')), el('span', '', glStr(r.done) + ' of ' + glStr(r.total)), el('span', 'gl-muted', miss || 'Nothing missing'), el('span', 'gl-muted', tags.join('. ')), op);
      tb.append(row);
    });
    f.append(tb);
    if (rows.length > 60) f.append(el('p', 'gl-muted', (rows.length - 60) + ' more in the queue.'));
    return true;
  }
  if (filt === 'revisions') {
    const m = subMissing(SUB.rev, 'Revisions'); if (m) { f.append(m); return true; }
    const tg = rxBtn(SUB.showAll ? 'Show waiting only' : 'Show accepted and returned too', 'gl-chip', () => { SUB.showAll = !SUB.showAll; dash.draw('glconsole'); });
    f.append(rxRow('', tg));
    let rows = subOpen(SUB.rev).filter((r) => SUB.showAll || glStr(r.status) === 'submitted');
    if (GLC.cls) rows = rows.filter((r) => glcClassOfStudent(r.studentId) === GLC.cls);
    rows.sort((a, b) => (glStr(b.createdAt) > glStr(a.createdAt) ? 1 : -1));
    f.append(el('p', 'gl-muted', rows.length ? rows.length + ' revision' + (rows.length === 1 ? '' : 's') + '.' : 'No revisions waiting.'));
    rows.slice(0, 30).forEach((r) => {
      const s = GL.sessions.find((x) => glStr(x.id) === glStr(r.sessionId)) || {};
      const d = el('details', 'glc-e'); const key = 'rev:' + glStr(r.id); if (GLC.open === key) d.open = true;
      d.addEventListener('toggle', () => { if (d.open) GLC.open = key; else if (GLC.open === key) GLC.open = ''; });
      const sm = el('summary', ''); sm.append(el('b', '', glcName(r.studentId)), el('span', 'gl-muted', ' ' + glcClassOfStudent(r.studentId) + ', entry ' + (glStr(s.entryNo) || '?') + ', sent ' + glWhen(r.createdAt)), el('span', 'gl-pe-st ' + (glStr(r.status) === 'accepted' ? 'st-complete' : glStr(r.status) === 'returned' ? 'st-working' : 'st-none'), {submitted: 'Waiting', accepted: 'Accepted', returned: 'Returned'}[glStr(r.status)] || glStr(r.status)));
      d.append(sm);
      const fields = glJson(r.fields, {}) || {};
      ANN_FIELDS.forEach((x) => {
        if (fields[x[0]] === undefined) return;
        const ba = el('div', 'glc-ba'); ba.append(el('span', 'gl-rm-l', x[1]));
        const b1 = el('div', 'glc-ba-c'); b1.append(el('span', 'gl-muted', 'Before'), el('p', '', glStr(s[x[0]]) || 'Nothing written.'));
        const b2 = el('div', 'glc-ba-c'); b2.append(el('span', 'gl-muted', 'After'), el('p', '', glStr(fields[x[0]]) || 'Nothing written.'));
        ba.append(b1, b2); d.append(ba);
      });
      const media = glJson(r.media, []) || [];
      if (Array.isArray(media) && media.length) { const mr = el('div', 'gl-pe-media'); mr.append(el('span', 'gl-muted', 'New pictures: ')); media.forEach((m2, i) => { const u = glDrive(m2); if (u) { const a = el('a', 'gl-chip', glStr(m2.stage || 'picture') + ' ' + (i + 1)); a.href = u; a.target = '_blank'; a.rel = 'noopener'; mr.append(a); } }); d.append(mr); }
      if (glStr(r.note)) { const p2 = el('p', 'gl-muted'); p2.append(el('b', '', 'Student note: '), document.createTextNode(glStr(r.note))); d.append(p2); }
      const hasReply = SUB.rev.head.indexOf('reply') >= 0;
      let rep = null;
      if (hasReply) { const l = el('label', 'glc-f glc-wide'); l.append(el('span', 'gl-rm-l', 'Your reply to the student')); rep = el('textarea', 'gl-rm-in'); rep.rows = 2; rep.maxLength = 600; rep.value = glStr(r.reply); l.append(rep); const fm = el('div', 'glc-form'); fm.append(l); d.append(fm); }
      else d.append(el('p', 'gl-muted', 'To say why you return it, write it in the entry\'s annotation (feed-forward).'));
      const act = (st) => glcDo(() => subWrite('Revisions', SUB.rev, r, Object.assign({status: st, reviewedAt: glcIso(), by: 'Helm'}, rep ? {reply: rep.value.trim().slice(0, 600)} : {})), st === 'accepted' ? 'Revision accepted.' : 'Revision returned to the student.');
      const b1 = rxBtn('Accept', 'gl-btn', () => act('accepted')), b2 = rxBtn('Return', 'gl-btn q', () => act('returned'));
      const b3 = rxBtn('Open the entry', 'gl-chip', () => { GLC.filt = 'entry:' + glStr(r.sessionId); dash.draw('glconsole'); });
      [b1, b2].forEach((b) => { b.disabled = GLC.busy || !CAN_EDIT; });
      d.append(rxRow('', b1, b2, b3), el('p', 'gl-muted', 'Accepting does not change the score.'));
      f.append(d);
    });
    return true;
  }
  if (filt === 'peer') {
    const m = subMissing(SUB.pins, 'PeerPins'); if (m) { f.append(m); return true; }
    const tg = rxBtn(SUB.showAll ? 'Show waiting only' : 'Show approved and hidden too', 'gl-chip', () => { SUB.showAll = !SUB.showAll; dash.draw('glconsole'); });
    f.append(rxRow('', tg));
    let rows = subOpen(SUB.pins).filter((r) => SUB.showAll || glStr(r.status) === 'pending');
    if (GLC.cls) rows = rows.filter((r) => glcClassOfStudent(r.toId) === GLC.cls);
    rows.sort((a, b) => (glStr(b.createdAt) > glStr(a.createdAt) ? 1 : -1));
    f.append(el('p', 'gl-muted', rows.length ? rows.length + ' peer pin' + (rows.length === 1 ? '' : 's') + '. The student who receives a pin sees it only once you approve it.' : 'No peer pins waiting.'));
    const tb = el('div', 'gl-gp glc-pp');
    if (rows.length) { const h = el('div', 'gl-head gl-gp-r'); ['From', 'To', 'Pin', 'Where', 'Status', ''].forEach((t) => h.append(el('span', '', t))); tb.append(h); }
    rows.slice(0, 80).forEach((r) => {
      const row = el('div', 'gl-gp-r');
      const pin = el('span', ''); pin.append(el('b', 'glc-k k-' + glStr(r.kind), glStr(r.kind) === 'grow' ? 'Grow' : 'Glow'), document.createTextNode(' ' + glStr(r.text)));
      const where = el('span', 'gl-muted'); const u = /^[A-Za-z0-9_-]{10,}$/.test(glStr(r.media)) ? 'https://drive.google.com/file/d/' + glStr(r.media) + '/view' : '';
      if (u) { const a = el('a', '', 'Picture'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; where.append(a); }
      where.append(document.createTextNode(' at ' + Math.round((Number(r.x) || 0) * 100) + '% across, ' + Math.round((Number(r.y) || 0) * 100) + '% down'));
      const set = (st) => glcDo(() => subWrite('PeerPins', SUB.pins, r, {status: st, reviewedAt: glcIso(), by: 'Helm'}), st === 'approved' ? 'Pin approved. The student now sees it.' : 'Pin hidden.');
      const ok = rxBtn('Approve', 'gl-chip', () => set('approved')), hide = rxBtn('Hide', 'gl-chip', () => set('hidden'));
      [ok, hide].forEach((b) => { b.disabled = GLC.busy || !CAN_EDIT; });
      const acts = el('span', 'glc-ex'); acts.append(ok, hide);
      row.append(el('span', '', glcName(r.fromId)), el('span', '', glcName(r.toId)), pin, where, el('span', 'gl-muted', {pending: 'Waiting', approved: 'Approved', hidden: 'Hidden'}[glStr(r.status)] || glStr(r.status)), acts);
      tb.append(row);
    });
    if (rows.length) f.append(tb);
    return true;
  }
  return false;
};

// ===== Live counts and Student view (v36) =====
// Light counts read often during a run, straight from the school Sheet: signed in, active now, and how many reached each state.
// Columns only (no writing, no names, no PINs). Growth maths and annotations stay in the check-ins.
const LC = {at: 0, busy: false, by: {}, err: ''};
const lcCols = {studentId: 'C', status: 'F', startedAt: 'L', lastSeenAt: 'Y', runId: 'AH', startSavedAt: 'AI', midAt: 'AM'};
const gsReadMany = async (ranges) => {
  const mcp = await gsServer();
  if (GS.via !== 'cx') { const out = []; for (const r of ranges) out.push(await gsRead(r)); return out; }
  const d = await gsCx(mcp, 'GOOGLESHEETS_BATCH_GET', {spreadsheet_id: GS.id, ranges, valueRenderOption: 'UNFORMATTED_VALUE'});
  const vr = Array.isArray(d.valueRanges) ? d.valueRanges : [];
  return ranges.map((r, i) => (vr[i] && Array.isArray(vr[i].values) ? vr[i].values : []));
};
const lcPoll = async (force) => {
  if (LC.busy || GS.via !== 'cx' || !CAN_EDIT || (document.hidden && !force)) return;
  const liveKeys = Object.keys(GS.runs || {}).filter((k) => String(GS.runs[k].status) === 'live' && GS.runs[k].runId);
  if (!liveKeys.length && !force) return;
  LC.busy = true;
  try {
    // the Sessions header tells where each column sits; fall back to the contract letters
    const head = GLC.sHead && GLC.sHead.length ? GLC.sHead : null;
    const col = (k) => (head && head.indexOf(k) >= 0 ? glcCol(head.indexOf(k)) : lcCols[k]);
    const keys = Object.keys(lcCols);
    const v = await gsReadMany(keys.map((k) => 'Sessions!' + col(k) + ':' + col(k)).concat(['Logins!A:B', 'Logins!E:E']));
    const n = Math.max(...v.slice(0, keys.length).map((x) => x.length));
    const S = []; for (let i = 1; i < n; i++) { const o = {}; keys.forEach((k, j) => { o[k] = glStr(((v[j] || [])[i] || [])[0]); }); S.push(o); }
    const logA = v[keys.length] || [], logE = v[keys.length + 1] || [];
    const cls = {}; (GL.roster || []).forEach((r) => { cls[r.id] = glClassOf(r.courseName); });
    const by = {};
    Object.keys(GS.runs || {}).forEach((k) => {
      const run = GS.runs[k]; const rid = String(run.runId || ''); const live = String(run.status) === 'live' && rid;
      const enrolled = (GL.roster || []).filter((r) => glClassOf(r.courseName) === k).length;
      const o = {enrolled, signedIn: 0, active: 0, started: 0, mid: 0, ended: 0};
      if (live) {
        const ss = S.filter((x) => x.runId === rid && cls[x.studentId.toLowerCase()] === k);
        const who = (f) => new Set(ss.filter(f).map((x) => x.studentId.toLowerCase())).size;
        o.started = who((x) => x.startSavedAt || x.startedAt);
        o.mid = who((x) => x.midAt);
        o.ended = who((x) => x.status === 'complete');
        o.active = who((x) => x.status !== 'complete' && x.status !== 'terminated' && Date.now() - Date.parse(x.lastSeenAt) < 120000);
        const since = gsNum(run.startedAt) || 0; const ins = new Set(ss.map((x) => x.studentId.toLowerCase()));
        logA.forEach((r, i) => { if (!i || !r) return; const id = glStr(r[1]).toLowerCase(); if (cls[id] === k && glStr((logE[i] || [])[0]) === 'ok' && Date.parse(glStr(r[0])) >= since) ins.add(id); });
        o.signedIn = ins.size;
      }
      by[k] = o;
    });
    LC.by = by; LC.at = Date.now(); LC.err = '';
  } catch (e) { LC.err = 'Live counts could not be read.'; }
  LC.busy = false; dash.draw('rmrun'); svDraw();
};
window.__lcLine = (batch, rid) => {
  if (!rid || !LC.at) return '';
  const t = {enrolled: 0, signedIn: 0, active: 0, started: 0, mid: 0, ended: 0};
  batch.forEach((k) => { const o = LC.by[k]; if (o) Object.keys(t).forEach((x) => { t[x] += o[x]; }); });
  return 'Signed in ' + t.signedIn + ' · Active ' + t.active + ' · Start ' + t.started + ' · Mid ' + t.mid + ' · End ' + t.ended + ' of ' + t.enrolled;
};
setInterval(() => lcPoll(false), 15000);
// Student view: the portal as the Test student sees it, in a phone-sized window over Helm
const SV = {open: false, el: null, frame: null, info: null};
const svUrl = () => GL_PORTAL + '?cls=' + encodeURIComponent(GS_ALWAYS);
const svDraw = () => {
  if (!SV.open || !SV.info) return;
  const run = GS.runs && GS.runs[GS_ALWAYS]; const live = !!(run && String(run.status) === 'live' && run.runId);
  const o = LC.by[GS_ALWAYS];
  const t = live ? (GS_LABEL[String(run.phase)] || run.phase) + (window.__joinCodeOf ? ' · join code ' + window.__joinCodeOf(run.runId) : '') : 'No run live for the Test class. Start one from the Remote.';
  const batch = live ? gsBatchKeys(GS_ALWAYS) : [];
  const c = live ? window.__lcLine(batch.filter((k) => k !== GS_ALWAYS), String(run.runId)) : '';
  SV.info.textContent = t + (c ? '. Class: ' + c + '.' : '') + (LC.at ? ' Counts ' + clk(LC.at) + '.' : '');
};
const svOpen = (on) => {
  SV.open = on;
  if (!on) { if (SV.el) SV.el.hidden = true; return; }
  if (!SV.el) {
    const w = el('aside', 'gl-sv'); w.setAttribute('aria-label', 'Student view');
    const hd = el('div', 'gl-sv-hd'); hd.append(el('b', '', 'Student view'), el('span', 'gl-muted', 'Test class'));
    const pop = el('button', 'gl-chip', 'Open in a window'); pop.type = 'button'; pop.addEventListener('click', () => { window.open(svUrl(), 'helm-student-view', 'popup,width=420,height=860'); });
    const rl = el('button', 'gl-chip', 'Reload'); rl.type = 'button'; rl.addEventListener('click', () => { SV.frame.src = svUrl(); });
    const x = el('button', 'gl-chip', 'Close'); x.type = 'button'; x.addEventListener('click', () => svOpen(false));
    hd.append(rl, pop, x);
    const info = el('p', 'gl-muted gl-sv-info'); info.setAttribute('role', 'status');
    const fr = el('iframe', 'gl-sv-frame'); fr.title = 'Daily Growth Log, as the Test student sees it'; fr.src = svUrl(); fr.setAttribute('allow', 'camera; microphone; clipboard-write');
    const note = el('p', 'gl-muted gl-sv-note', 'Sign in once as the Test student; this device remembers it. If the page stays blank, use Open in a window.');
    w.append(hd, info, fr, note); document.body.append(w);
    SV.el = w; SV.frame = fr; SV.info = info;
  }
  SV.el.hidden = false; svDraw(); lcPoll(true);
};
window.__svBtn = () => { const b = el('button', 'gl-chip gl-sv-btn' + (SV.open ? ' on' : ''), SV.open ? 'Hide student view' : 'Student view'); b.type = 'button'; b.setAttribute('aria-pressed', SV.open ? 'true' : 'false'); b.addEventListener('click', () => { svOpen(!SV.open); dash.draw('rmrun'); }); return b; };

// ===== v37 Host settings: school and colours (4 Dec 2026) =====
// One shared doc, ops/school, read by every device that opens Helm (the class screen too).
// It holds the school name lines, a small logo (resized here, stored as a data URL) and five colours.
// The Beam colour is kept apart from the school colours so Send to screen always stands out.
const SC_DEF = (() => { const B = window.HELM_DEF_BRAND || {}; return {name: B.name || '', dept: B.dept || '', short: B.short || '', crest: '',
  c: Object.assign({deep: '#05080F', navy: '#101826', red: '#3D8BFF', sky: '#7FD4FF', beam: '#FFB21E'}, B.c || {})}; })();
const SC_PRESETS = [
  ['Helm', {deep: '#05080F', navy: '#101826', red: '#3D8BFF', sky: '#7FD4FF', beam: '#FFB21E'}],
  ['Navy and red', {deep: '#061018', navy: '#0B1D33', red: '#C8102E', sky: '#4FA3E3', beam: '#FFB21E'}],
  ['Forest', {deep: '#06130D', navy: '#0E2A1C', red: '#D4A017', sky: '#5FBF8F', beam: '#FFB21E'}],
  ['Maroon and gold', {deep: '#12060A', navy: '#2B0D16', red: '#C9A227', sky: '#E07A86', beam: '#FFC94A'}],
  ['Royal', {deep: '#0B0718', navy: '#1E1440', red: '#F2C14E', sky: '#8E7CFF', beam: '#FF9F43'}],
  ['Ocean', {deep: '#04121A', navy: '#0A2A3A', red: '#FF6B4A', sky: '#3FC1C9', beam: '#FFD23F'}],
  ['Slate and crimson', {deep: '#0B0D10', navy: '#1B2128', red: '#E63946', sky: '#9FB3C8', beam: '#FFB21E'}]
];
const SC = {saved: null, draft: null, crest0: ''};
const scHex = (h) => /^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).toUpperCase() : '';
const scRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const scLum = (h) => { const v = scRgb(h).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const scMix = (h, t, k) => { const a = scRgb(h), b = scRgb(t); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * k).toString(16).padStart(2, '0')).join('').toUpperCase(); };
// keep the backgrounds dark enough for Helm's light text
const scSafeDark = (h, max) => { let x = h, n = 0; while (scLum(x) > max && n < 20) { x = scMix(x, '#000000', 0.15); n++; } return x; };
const scClean = (o) => {
  const d = JSON.parse(JSON.stringify(SC_DEF)); if (!o || typeof o !== 'object') return d;
  ['name', 'dept', 'short'].forEach((k) => { if (typeof o[k] === 'string') d[k] = o[k].slice(0, 120); });
  if (typeof o.crest === 'string' && /^data:image\/(png|webp|jpeg|gif|svg\+xml);base64,/.test(o.crest) && o.crest.length < 400000) d.crest = o.crest;
  if (o.c) Object.keys(d.c).forEach((k) => { const v = scHex(o.c[k]); if (v) d.c[k] = v; });
  return d;
};
const scApply = (o) => {
  const d = scClean(o), c = d.c;
  const deep = scSafeDark(c.deep, 0.02), navy = scSafeDark(c.navy, 0.05);
  const tgt = [document.documentElement].concat(Array.from(document.querySelectorAll('.gl')));
  tgt.forEach((t) => {
    t.style.setProperty('--gl-deep', deep); t.style.setProperty('--gl-navy', navy);
    t.style.setProperty('--gl-red', c.red); t.style.setProperty('--gl-sky', c.sky); t.style.setProperty('--gl-beam', c.beam);
    t.style.setProperty('--gl-beam-ink', scLum(c.beam) > 0.35 ? '#1b1000' : '#ffffff');
    t.style.setProperty('--gl-red-ink', scLum(c.red) > 0.4 ? '#140a00' : '#ffffff');
    t.style.setProperty('--color-bg', deep); t.style.setProperty('--color-panel', navy);
  });
  const e1 = document.querySelector('.gl-hero .gl-eyebrow'), e2 = document.querySelector('.gl-hero .gl-eyebrow2');
  if (e1) e1.textContent = d.name; if (e2) { e2.textContent = d.dept; e2.hidden = !d.dept; }
  const cr = document.querySelector('.gl-crest');
  if (cr) { if (!SC.crest0) SC.crest0 = cr.src; cr.src = d.crest || SC.crest0; cr.alt = d.name + ' logo'; }
  document.querySelectorAll('.gl-pj-crest').forEach((im) => { im.src = cr ? cr.src : im.src; });
  if (typeof dash !== 'undefined' && dash.draw) { try { dash.draw('projection'); } catch (e) { /* redrawn on the next change */ } }
  document.title = BRAND.name + (BRAND.desc ? ' | ' + BRAND.desc : '') + (d.short ? ' · ' + d.short : '');
};
// resize a picked logo to at most 320 px so the shared doc stays small
const scReadLogo = (file) => new Promise((res, rej) => {
  if (!file || !/^image\//.test(file.type)) { rej(new Error('Pick an image file: PNG, JPG, WebP or SVG.')); return; }
  if (file.size > 8e6) { rej(new Error('That image is over 8 MB. Pick a smaller one.')); return; }
  const fr = new FileReader();
  fr.onerror = () => rej(new Error('Could not read that file.'));
  fr.onload = () => {
    const im = new Image();
    im.onerror = () => rej(new Error('Could not open that image.'));
    im.onload = () => {
      const k = Math.min(1, 512 / Math.max(im.naturalWidth || 512, im.naturalHeight || 512));
      const w = Math.max(1, Math.round((im.naturalWidth || 320) * k)), h = Math.max(1, Math.round((im.naturalHeight || 320) * k));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
      let url = cv.toDataURL('image/webp', 0.9); if (!/^data:image\/webp/.test(url)) url = cv.toDataURL('image/png');
      // colours from the logo: the two most common strong colours
      let pal = [];
      try {
        const px = cx.getImageData(0, 0, w, h).data, B = {};
        for (let i = 0; i < px.length; i += 16) {
          const a = px[i + 3]; if (a < 200) continue;
          const r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          if (mx - mn < 60 || mx < 60) continue;
          const key = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5); const o = B[key] || (B[key] = {n: 0, r: 0, g: 0, b: 0}); o.n++; o.r += r; o.g += g; o.b += b;
        }
        pal = Object.values(B).sort((x, y) => y.n - x.n).slice(0, 2).map((o) => '#' + [o.r, o.g, o.b].map((v) => Math.round(v / o.n).toString(16).padStart(2, '0')).join('').toUpperCase());
      } catch (e) { pal = []; }
      res({url, pal});
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
});
dash.draw('school', (box) => {
  if (!SC.draft) SC.draft = scClean(SC.saved);
  const D = SC.draft, frag = document.createDocumentFragment(), wrap = el('div', 'sc-wrap');
  const left = el('div', 'sc-col'), right = el('div', 'sc-col');
  const touch = () => { scApply(D); drawPrev(); dirty(); };
  // names
  const field = (id, lab, key, ph) => { const f = el('div', 'sc-f'); const l = el('label', '', lab); l.htmlFor = id; const i = el('input'); i.type = 'text'; i.id = id; i.value = D[key]; i.placeholder = ph; i.maxLength = 120; i.autocomplete = 'off'; i.addEventListener('input', () => { D[key] = i.value; touch(); }); f.append(l, i); return f; };
  left.append(field('sc-name', 'School name', 'name', 'Like: Riverside International School'), field('sc-dept', 'Second line', 'dept', 'Like: Design and Technology'), field('sc-short', 'Short name (browser tab)', 'short', 'Like: RIS'));
  // logo
  const lg = el('div', 'sc-f'); lg.append(el('span', 'sc-l', 'Logo or crest'));
  const row = el('div', 'sc-logo'), drop = el('label', 'sc-drop'); drop.htmlFor = 'sc-file'; drop.title = 'Pick or drop a logo';
  const pic = el('img'); pic.alt = 'Logo preview'; pic.src = D.crest || SC.crest0 || ''; drop.append(pic);
  const fi = el('input'); fi.type = 'file'; fi.id = 'sc-file'; fi.accept = 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif'; fi.hidden = true;
  const lgNote = el('span', 'sc-note', 'PNG with a clear background works best. It shows on the header and the class screen.');
  const take = async (file) => {
    try {
      const r = await scReadLogo(file); D.crest = r.url; pic.src = r.url;
      if (r.pal.length) { lgNote.className = 'sc-note'; lgNote.textContent = 'Logo added. Press Use logo colours to match the theme to it.'; useBtn.hidden = false; useBtn.onclick = () => { D.c.red = r.pal[0]; D.c.sky = r.pal[1] || scMix(r.pal[0], '#FFFFFF', 0.45); D.c.navy = scSafeDark(scMix(r.pal[0], '#0B1D33', 0.75), 0.05); D.c.deep = scSafeDark(scMix(D.c.navy, '#000000', 0.45), 0.02); redraw(); }; }
      else { lgNote.className = 'sc-note'; lgNote.textContent = 'Logo added.'; }
      touch();
    } catch (e) { lgNote.className = 'sc-note warn'; lgNote.textContent = e.message; }
  };
  fi.addEventListener('change', () => { if (fi.files && fi.files[0]) take(fi.files[0]); fi.value = ''; });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) take(f); });
  const lbtns = el('div', 'sc-bar');
  const pickBtn = el('button', 'gl-chip', 'Upload logo'); pickBtn.type = 'button'; pickBtn.addEventListener('click', () => fi.click());
  const useBtn = el('button', 'gl-chip', 'Use logo colours'); useBtn.type = 'button'; useBtn.hidden = true;
  const clrBtn = el('button', 'gl-chip', 'Use the default logo'); clrBtn.type = 'button'; clrBtn.addEventListener('click', () => { D.crest = ''; pic.src = SC.crest0 || ''; touch(); });
  lbtns.append(pickBtn, useBtn, clrBtn);
  const lcol = el('div', 'sc-col'); lcol.append(lbtns, lgNote);
  row.append(drop, fi, lcol); lg.append(row); left.append(lg);
  // presets
  const pf = el('div', 'sc-f'); pf.append(el('span', 'sc-l', 'Colour themes'));
  const pr = el('div', 'sc-presets');
  SC_PRESETS.forEach(([nm, c]) => {
    const on = Object.keys(c).every((k) => D.c[k] === c[k]);
    const b = el('button', 'sc-pre' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const dots = el('span', 'sc-dots'); ['navy', 'red', 'sky', 'beam'].forEach((k) => { const i = el('i'); i.style.background = c[k]; dots.append(i); });
    b.append(dots, document.createTextNode(nm)); b.addEventListener('click', () => { D.c = Object.assign({}, c); redraw(); });
    pr.append(b);
  });
  pf.append(pr); right.append(pf);
  // colours
  const cf = el('div', 'sc-f'); cf.append(el('span', 'sc-l', 'Or pick each colour'));
  const cols = el('div', 'sc-cols');
  const warn = el('p', 'sc-note');
  [['deep', 'Background', 'Behind everything'], ['navy', 'Panels', 'Cards and headers'], ['red', 'Accent', 'Buttons and marks'], ['sky', 'Highlight', 'Chosen items and links'], ['beam', 'Beam', 'Send to screen only']].forEach(([k, nm, hint]) => {
    const c = el('label', 'sc-c'); const i = el('input'); i.type = 'color'; i.value = D.c[k].toLowerCase(); i.setAttribute('aria-label', nm + ' colour');
    i.addEventListener('input', () => { D.c[k] = i.value.toUpperCase(); touch(); checkWarn(); });
    const t = el('span'); t.append(el('b', '', nm), el('span', '', hint)); c.append(i, t); cols.append(c);
  });
  const checkWarn = () => {
    const light = scLum(D.c.deep) > 0.02 || scLum(D.c.navy) > 0.05;
    warn.className = 'sc-note' + (light ? ' warn' : '');
    warn.textContent = light ? 'Background or Panels is light, so Helm darkens it a little to keep the white text readable.' : 'Text stays white on these colours.';
  };
  checkWarn(); cf.append(cols, warn); right.append(cf);
  // preview
  const prev = el('div', 'sc-prev'); prev.setAttribute('aria-label', 'Preview of the header and buttons');
  const drawPrev = () => {
    prev.style.setProperty('--p-deep', scSafeDark(D.c.deep, 0.02)); prev.style.setProperty('--p-navy', scSafeDark(D.c.navy, 0.05));
    prev.style.setProperty('--p-red', D.c.red); prev.style.setProperty('--p-sky', D.c.sky); prev.style.setProperty('--p-beam', D.c.beam);
    prev.style.setProperty('--gl-beam-ink', scLum(D.c.beam) > 0.35 ? '#1b1000' : '#ffffff');
    const ph = el('div', 'ph'), pb = el('div', 'pb'), im = el('img'); im.alt = ''; im.src = D.crest || SC.crest0 || '';
    const tx = el('div'); tx.append(el('div', 'pe', D.name || 'School name'), el('div', 'pt', D.dept || ''));
    pb.append(im, tx); ph.append(pb);
    const pc = el('div', 'pc'), pk = el('div', 'pk'); pk.append(el('span', 'a', 'Start session'), el('span', 'h', HELM_CLS()[0]), el('span', '', HELM_CLS()[1] || ''));
    pc.append(pk, el('div', 'pbeam', 'Beam'));
    prev.replaceChildren(ph, pc);
  };
  drawPrev(); right.append(prev);
  // save bar
  const bar = el('div', 'sc-bar'), st = el('span', 'sc-note', '');
  const save = el('button', 'gl-btn', 'Save for every screen'); save.type = 'button';
  const undo = el('button', 'gl-btn q', 'Undo changes'); undo.type = 'button';
  const reset = el('button', 'gl-btn q', 'Back to the school default'); reset.type = 'button';
  const dirty = () => { const ch = JSON.stringify(scClean(D)) !== JSON.stringify(scClean(SC.saved)); save.disabled = !ch || !CAN_EDIT; undo.disabled = !ch; st.textContent = !CAN_EDIT ? 'Only the dashboard owner can save.' : ch ? 'Not saved yet. Other screens still show the saved look.' : 'Saved. Every screen shows this.'; };
  save.addEventListener('click', async () => {
    if (!CAN_EDIT) return; save.disabled = true; st.textContent = 'Saving';
    const out = scClean(D); out.at = Date.now();
    try { const db = await claude.use('db'); if (!db) throw new Error('no db'); await db.doc('ops/school').set(out); SC.saved = out; dirty(); }
    catch (e) { st.textContent = 'Could not save. Check your connection and try again.'; save.disabled = false; }
  });
  undo.addEventListener('click', () => { SC.draft = scClean(SC.saved); scApply(SC.draft); redraw(); });
  reset.addEventListener('click', () => { SC.draft = scClean(null); scApply(SC.draft); redraw(); });
  bar.append(save, undo, reset, st);
  wrap.append(left, right); frag.append(wrap, bar);
  box.replaceChildren(frag); dirty();
  function redraw() { scApply(SC.draft); dash.draw('school'); }
});
{
  scApply(null);
  claude.use('db').then((db) => {
    if (!db) return;
    db.doc('ops/school').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null;
      const wasClean = !SC.draft || JSON.stringify(scClean(SC.draft)) === JSON.stringify(scClean(SC.saved));
      SC.saved = d; if (wasClean) SC.draft = scClean(d);
      scApply(SC.draft || d); dash.draw('school');
    }, () => {});
  }).catch(() => {});
}

// ===== v37 sounds and toolbar (4 Dec 2026) =====
// Button sounds are made in the browser (no audio files) and play only on the device that was tapped.
// Each device can turn them off from the speaker button in the toolbar.
const SFX = {on: true, ctx: null};
try { const v = localStorage.getItem('helmSfx'); if (v) SFX.on = v === '1'; } catch (e) { /* default on */ }
const sfxAc = () => { if (!SFX.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) SFX.ctx = new C(); } if (SFX.ctx && SFX.ctx.state === 'suspended') SFX.ctx.resume(); return SFX.ctx; };
const sfxTone = (f, t0, dur, type, vol, f2) => { const a = sfxAc(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0; o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.1, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02); };
const sfxNoise = (t0, dur, vol, from, to) => { const a = sfxAc(); if (!a) return; const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; const t = a.currentTime + t0; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(a.destination); s.start(t); };
const SFX_PLAY = {
  beam: () => { sfxNoise(0, 0.45, 0.16, 400, 5200); sfxTone(330, 0, 0.35, 'triangle', 0.07, 990); sfxTone(660, 0.12, 0.5, 'sine', 0.06, 1320); sfxTone(1320, 0.22, 0.6, 'sine', 0.035); },
  next: () => { sfxTone(880, 0, 0.07, 'square', 0.03); sfxTone(1320, 0.03, 0.09, 'sine', 0.045); },
  back: () => { sfxTone(1100, 0, 0.07, 'square', 0.03); sfxTone(740, 0.03, 0.09, 'sine', 0.045); },
  key: () => { sfxTone(1800, 0, 0.03, 'square', 0.02); sfxNoise(0, 0.04, 0.035, 3000, 2000); },
  tab: () => { sfxNoise(0, 0.14, 0.05, 900, 2600); sfxTone(1040, 0.02, 0.08, 'sine', 0.03); },
  toggle: () => sfxTone(620, 0, 0.08, 'sine', 0.06, 930),
  good: () => [523, 659, 784, 1047].forEach((f, i) => sfxTone(f, i * 0.07, 0.35, 'sine', 0.06)),
  notq: () => { sfxTone(392, 0, 0.22, 'triangle', 0.07); sfxTone(330, 0.12, 0.3, 'triangle', 0.06); },
  eyes: () => { sfxTone(784, 0, 0.5, 'sine', 0.08); sfxTone(1175, 0, 0.5, 'sine', 0.045); }
};
const uiSfx = (k) => { if (!SFX.on || !SFX_PLAY[k]) return; try { SFX_PLAY[k](); } catch (e) { /* no audio here */ } };
window.__sfx = uiSfx;
const BEAM_SEL = '#gl-rm-send,#gl-hm-here,.cal-go,#gl-pj-full';
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest ? e.target.closest('button,[role=tab],a.gl-chip') : null;
  if (!b || b.disabled || !b.closest('.gl')) return;
  if (b.id === 'gl-tb-sfx' || b.id === 'gl-rm-sfx') return;
  if (b.matches(BEAM_SEL)) {
    uiSfx('beam');
    if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { const r = document.createElement('span'); r.className = 'gl-beam-rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.append(r); setTimeout(() => r.remove(), 850); }
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch (er) { /* no buzz */ } }
  } else if (b.id === 'gl-rm-next') uiSfx('next');
  else if (b.id === 'gl-rm-prev') uiSfx('back');
  else if (b.dataset && b.dataset.rmScene === 'pause') uiSfx('eyes');
  else if (b.classList.contains('gl-tab')) uiSfx('tab');
  else if (/strong example|exemplar/i.test(b.textContent || '')) uiSfx('good');
  else if (/not quite|not yet/i.test(b.textContent || '')) uiSfx('notq');
  else uiSfx('key');
}, true);
{
  const sb = document.getElementById('gl-tb-sfx');
  const ui = () => { if (sb) sb.setAttribute('aria-pressed', SFX.on ? 'true' : 'false'); };
  ui();
  if (sb) sb.addEventListener('click', () => { SFX.on = !SFX.on; ui(); try { localStorage.setItem('helmSfx', SFX.on ? '1' : '0'); } catch (e) { /* this visit only */ } uiSfx('toggle'); });
  const lg = document.querySelector('.gl-tb-logo');
  if (lg) lg.addEventListener('click', (e) => { e.preventDefault(); showPage('home'); window.scrollTo({top: 0, behavior: 'smooth'}); });
}
// on air pill: the live class and step, from the same state the remote uses
dash.draw('tbair', (p) => {
  const live = SCR && !SCR.off && SCR.step >= 0 && FLOW && FLOW[SCR.step];
  p.hidden = !live; if (!live) return;
  const i = el('i'); i.setAttribute('aria-hidden', 'true');
  p.replaceChildren(i, document.createTextNode('On air · Step ' + (SCR.step + 1) + ' of ' + FLOW.length));
});
{ const _rr = rmRedraw; window.__tbAir = () => dash.draw('tbair'); setInterval(() => dash.draw('tbair'), 4000); }

// ===== v38 Remote: Beam dial, monitors, Console layout, number pad, pop out (4 Dec 2026) =====
// The dial reuses the remote's own controls (Back, Next, Send, Eyes up, +1 min), so nothing about how a send works changed.
const RM2 = {air: null, buf: ''};
const rmLabel = (i) => {
  if (i !== undefined) { const f = FLOW[i]; return f ? {t: f.label, s: 'Step ' + (i + 1) + ' of ' + FLOW.length} : {t: 'End of the plan', s: 'No more steps'}; }
  if (SCR.off) return {t: 'Screen paused', s: 'Nothing showing'};
  if (SCR.step >= 0 && FLOW[SCR.step]) return {t: FLOW[SCR.step].label, s: 'Step ' + (SCR.step + 1) + ' of ' + FLOW.length};
  if (SCR.scene === 'timer' || SCR.scene === 'breathe') return {t: (SCR.min || 0) + ':00', s: PJ_PER_LBL[SCR.scene], timer: 1};
  if (SCR.scene === 'message') return {t: SCR.msg || 'Message', s: 'Message'};
  if (SCR.scene === 'pause') return {t: 'Eyes up', s: 'Pause'};
  if (SCR.scene === 'work') return {t: 'Student work', s: 'Name hidden'};
  return {t: PJ_PER_LBL[SCR.scene] || 'Class screen', s: 'Class ' + SCR.cls};
};
const rmMonEl = (cls, lab, cap, flash) => {
  const m = el('div', 'gl-rm-mon ' + cls), sc = el('div', 'scr' + (flash ? ' flash' : '')), d = el('div');
  const t = el(lab.timer ? 'span' : 'b', lab.timer ? 't' : '', lab.t); d.append(t, el('small', '', lab.s)); sc.append(d);
  const c = el('div', 'cap'); c.append(el('i'), document.createTextNode(cap)); m.append(sc, c); return m;
};
dash.draw('rmmon', (box) => {
  const live = SCR.live && !SCR.off;
  const air = live ? rmLabel() : RM2.air;
  const nx = SCR.step >= 0 ? rmLabel(SCR.step + 1) : (FLOW.length ? rmLabel(0) : null);
  const queued = !live && RM2.air && JSON.stringify(rmLabel()) !== JSON.stringify(RM2.air) ? rmLabel() : null;
  box.replaceChildren(
    rmMonEl('pgm', air || {t: 'Nothing sent yet', s: 'Press Beam'}, 'On screen now', RM2.flash),
    rmMonEl('pvw', queued || nx || {t: 'No steps', s: 'Plan one on Agenda'}, queued ? 'Ready to beam' : 'Up next')
  );
  RM2.flash = false;
});
dash.draw('rmarc', (c) => {
  const n = FLOW.length || 1, k = SCR.step >= 0 ? (SCR.step + 1) / n : 0;
  c.style.strokeDasharray = (301.6 * k).toFixed(1) + ' 301.6';
});
dash.draw('rmair', (p) => {
  const live = !SCR.off && (SCR.step >= 0 || RM2.air);
  p.replaceChildren(); if (!live) { p.textContent = 'Class ' + SCR.cls; return; }
  const i = el('i'); i.setAttribute('aria-hidden', 'true');
  p.append(i, document.createTextNode(SCR.cls + ' · '), el('b', '', SCR.step >= 0 ? 'Step ' + (SCR.step + 1) + ' of ' + FLOW.length : 'On air'));
});
dash.draw('rmtdisp', (p) => {
  const now = Date.now(), run = SCR.end > now && (SCR.scene === 'timer' || SCR.scene === 'breathe' || SCR.scene === 'slide');
  let big, small;
  if (RM2.buf) { big = RM2.buf + ':00'; small = 'press Start'; }
  else if (run) { const r = Math.ceil((SCR.end - now) / 1000); big = Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); small = 'running'; }
  else { big = (SCR.min || 10) + ':00'; small = 'type minutes'; }
  p.replaceChildren(el('b', '', big), el('span', '', small));
});
setInterval(() => { const r = document.getElementById('gl-remote') || (window.__helmPopDoc && window.__helmPopDoc.getElementById('gl-remote')); if (r && !r.hidden && r.classList.contains('rm-adv')) dash.draw('rmtdisp'); }, 1000);
{
  const rmEl = () => document.getElementById('gl-remote') || (window.__helmPopDoc && window.__helmPopDoc.getElementById('gl-remote'));
  const rm = rmEl();
  const q = (sel) => rm ? Array.from(rm.querySelectorAll(sel)) : [];
  // Beam: remember what went to the screen for the On screen monitor
  const send = document.getElementById('gl-rm-send');
  if (send) send.addEventListener('click', () => { RM2.air = rmLabel(); RM2.flash = true; dash.draw('rmmon'); dash.draw('rmair'); });
  const plus = document.getElementById('gl-rm-dplus'); if (plus) plus.addEventListener('click', () => tmPlus());
  // swipe the ring: left goes back, right goes next
  const dial = document.getElementById('gl-rm-dial');
  if (dial) {
    let x0 = null, y0 = 0;
    dial.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; x0 = e.clientX; y0 = e.clientY; });
    dial.addEventListener('pointerup', (e) => {
      if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (!CAN_EDIT || Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)) return;
      const b = document.getElementById(dx > 0 ? 'gl-rm-next' : 'gl-rm-prev') || (window.__helmPopDoc && window.__helmPopDoc.getElementById(dx > 0 ? 'gl-rm-next' : 'gl-rm-prev'));
      if (b) b.click(); if (navigator.vibrate) { try { navigator.vibrate(10); } catch (er) { /* no buzz */ } }
    });
  }
  // layout: Remote or Console (Console is the old Advanced switch, laid out like a keyboard when wide)
  const adv = document.getElementById('gl-rm-adv');
  const laySync = () => { const r = rmEl(); const on = !!(r && r.classList.contains('rm-adv')); q('[data-rm-lay]').forEach((b) => { const o = (b.dataset.rmLay === 'console') === on; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o ? 'true' : 'false'); }); };
  q('[data-rm-lay]').forEach((b) => b.addEventListener('click', () => { const r = rmEl(); const want = b.dataset.rmLay === 'console'; if (r && adv && r.classList.contains('rm-adv') !== want) adv.click(); laySync(); dash.draw('rmtdisp'); }));
  laySync();
  // sound switch mirrors the toolbar one
  const rs = document.getElementById('gl-rm-sfx'), ts = document.getElementById('gl-tb-sfx');
  const sSync = () => { if (rs && ts) rs.setAttribute('aria-pressed', ts.getAttribute('aria-pressed')); };
  if (rs) rs.addEventListener('click', () => { if (ts) ts.click(); sSync(); });
  if (ts) ts.addEventListener('click', () => setTimeout(sSync, 0));
  sSync();
  // number pad: type minutes, then Start
  q('[data-rm-num]').forEach((b) => b.addEventListener('click', () => {
    if (!CAN_EDIT) return;
    const k = b.dataset.rmNum;
    if (/^\d$/.test(k)) { RM2.buf = (RM2.buf + k).replace(/^0+/, '').slice(-3); }
    else if (k === 'c') RM2.buf = '';
    else if (k === '+') tmPlus();
    else if (k === '-') { const now = Date.now(); if (SCR.end > now) { SCR.end = Math.max(now + 5000, SCR.end - 60000); rmTouch(); } }
    else if (k === 'go') { const m = Math.max(1, Math.min(180, Number(RM2.buf || SCR.min || 10))); RM2.buf = ''; tmStart(m); uiSfx('beam'); }
    dash.draw('rmtdisp');
  }));
  // keys on a keyboard: digits and Enter run the pad while Console is open; Space beams
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !CAN_EDIT) return;
    const r = rmEl(); if (!r || r.hidden || SCR.follow) return;
    const t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
    if (e.key === ' ' && (!t || !t.closest || !t.closest('button'))) { const b = r.querySelector('#gl-rm-send'); if (b && !b.disabled) { b.click(); e.preventDefault(); } return; }
    if (!r.classList.contains('rm-adv')) return;
    const map = {Enter: 'go', Backspace: 'c', Escape: 'c', '+': '+', '-': '-'};
    const k = /^\d$/.test(e.key) ? e.key : map[e.key];
    if (k && k !== 'c' || (k === 'c' && RM2.buf)) { const b = r.querySelector('[data-rm-num="' + k + '"]'); if (b) { b.click(); e.preventDefault(); } }
  });
  // pop out: an always-on-top window where Chrome allows it, else a separate window, else the floating remote
  const win = document.getElementById('gl-rm-win');
  const copyLook = (d) => {
    document.querySelectorAll('link[rel=stylesheet],style').forEach((n) => d.head.append(n.cloneNode(true)));
    const st = document.documentElement.getAttribute('style'); if (st) d.documentElement.setAttribute('style', st);
  };
  const note = (txt) => { const s = rmEl() && rmEl().querySelector('.gl-rm-status'); if (s) { s.textContent = txt; } };
  if (win) win.addEventListener('click', async () => {
    const r = rmEl(); if (!r) return;
    if (window.__helmPopDoc) return;
    if (window.documentPictureInPicture && window.top === window) {
      try {
        const w = await documentPictureInPicture.requestWindow({width: 460, height: 860});
        copyLook(w.document);
        const ph = document.createComment('remote'); r.before(ph);
        const g = w.document.createElement('div'); g.className = 'gl'; const gs = document.querySelector('.gl'); if (gs && gs.getAttribute('style')) g.setAttribute('style', gs.getAttribute('style'));
        w.document.body.className = 'gl-rmonly'; g.append(r); w.document.body.append(g);
        window.__helmPopDoc = w.document; r.hidden = false; rmRedraw();
        const fab = document.getElementById('gl-rm-fab'); if (fab) fab.hidden = false;
        w.addEventListener('pagehide', () => { ph.replaceWith(r); window.__helmPopDoc = null; rmLayout(); rmRedraw(); });
        return;
      } catch (e) { /* fall through to a window */ }
    }
    let w = null;
    try { w = window.open(location.href.split('#')[0] + '#remote', 'helmRemote', 'popup,width=460,height=880'); } catch (e) { w = null; }
    if (w) { note('The remote is open in its own window. This one still works too.'); return; }
    // the page frame often blocks pop-up windows, so open the remote on its own link in a new tab instead
    try {
      const a = document.createElement('a');
      a.href = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs#remote'; a.target = '_blank'; a.rel = 'noopener';
      a.style.display = 'none'; document.body.append(a); a.click(); a.remove();
      rmMode = 'dock'; rmLayout();
      note('The remote opened in a new tab. Drag that tab out to make its own window. It runs the class screen from there.');
      return;
    } catch (e) { /* fall back to the floating remote */ }
    rmMode = 'float'; rmLayout();
    note('This browser kept the remote in the page, so it floats here instead. For its own window or a phone home screen, open Helm with #remote at the end of the link.');
  });
  // #remote opens the remote on its own, for a phone home screen or a second window
  if (/^#remote\b/.test(location.hash)) { document.body.classList.add('gl-rmonly'); rmMode = 'float'; rmLayout(); }
}

// ---- v39: live ink, laser, camera, voice, one hand, phone extras, class tools, Guide hook ----
(() => {
  const HELM_URL = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs';
  const LV = {tool: 'pen', col: '#FFFFFF', w: 2, strokes: [], cur: null, buf: [], sendT: 0, saveT: 0, inkAt: 0, photo: '', photoAt: 0, laser: null, laserT: 0, penSeen: false, dict: null, sr: null, micOn: false, heard: '', vmsg: '', wake: null, buzz: true, buzzed: 0, autoClear: true, st: '', ov: null, ovAt: 0};
  const $ = (id) => document.getElementById(id) || (window.__helmPopDoc && window.__helmPopDoc.getElementById(id));
  const room = () => claude.use('room').catch(() => null);
  const dbP = () => claude.use('db').catch(() => null);
  const emit = (t, d) => room().then((r) => { if (r) return r.emit(t, d); }).catch(() => {});
  const buzz = (p) => { if (navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* no buzz */ } } };
  const colOf = (c) => c === 'beam' ? (getComputedStyle(document.documentElement).getPropertyValue('--gl-beam').trim() || '#FFB020') : c;
  const okCol = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : '#FFFFFF';
  const num = (v) => { const n = Number(v); return isFinite(n) ? Math.min(1.2, Math.max(-0.2, n)) : 0; };
  const cleanStroke = (s) => s && typeof s === 'object' && typeof s.id === 'string' ? {id: s.id.slice(0, 24), c: okCol(s.c), w: Math.min(0.08, Math.max(0.001, Number(s.w) || 0.006)), a: Math.min(1, Math.max(0.1, Number(s.a) || 1)), p: Array.isArray(s.p) ? s.p.slice(0, 6000).map(num) : []} : null;

  // ---------- ink drawing ----------
  const drawInk = (cv, withPhoto) => {
    if (!cv) return;
    const r = cv.getBoundingClientRect(); const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
    if (withPhoto && LV.photoImg && LV.photoImg.complete && LV.photoImg.naturalWidth) {
      const im = LV.photoImg, k = Math.min(W / im.naturalWidth, H / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
      g.globalAlpha = 0.85; g.drawImage(im, (W - iw) / 2, (H - ih) / 2, iw, ih); g.globalAlpha = 1;
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    LV.strokes.forEach((s) => {
      const p = s.p; if (p.length < 2) return;
      g.globalAlpha = s.a; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = Math.max(1, s.w * W);
      if (p.length === 2) { g.beginPath(); g.arc(p[0] * W, p[1] * H, g.lineWidth / 2, 0, 7); g.fill(); return; }
      g.beginPath(); g.moveTo(p[0] * W, p[1] * H);
      for (let i = 2; i < p.length - 2; i += 2) { const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2; g.quadraticCurveTo(p[i] * W, p[i + 1] * H, mx * W, my * H); }
      g.lineTo(p[p.length - 2] * W, p[p.length - 1] * H); g.stroke();
    });
    g.globalAlpha = 1;
    if (cv.id === 'lv-pad' && LV.laser && LV.laser.on) { g.fillStyle = '#FF3355'; g.shadowColor = '#FF3355'; g.shadowBlur = 18; g.beginPath(); g.arc(LV.laser.x * W, LV.laser.y * H, 9 * dpr, 0, 7); g.fill(); g.shadowBlur = 0; }
  };
  let rq = 0;
  const redraw = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; drawInk($('lv-pad'), true); drawInk($('gl-lv-ink'), false); const tip = $('lv-tip'); if (tip) tip.hidden = !!(LV.strokes.length || LV.photo); }); };
  const saveInk = () => {
    clearTimeout(LV.saveT);
    LV.saveT = setTimeout(async () => {
      let total = 0; const keep = [];
      for (let i = LV.strokes.length - 1; i >= 0 && total < 14000; i--) { total += LV.strokes[i].p.length; keep.unshift(LV.strokes[i]); }
      LV.inkAt = Date.now();
      const db = await dbP(); if (db) db.doc('screen/ink').set({v: 1, at: LV.inkAt, s: keep}).catch(() => {});
    }, 500);
  };
  const flush = () => {
    if (!LV.cur || !LV.buf.length) return;
    emit('ink', {k: 'a', id: LV.cur.id, p: LV.buf}); LV.buf = [];
  };
  const inkApply = (d) => {
    if (!d || typeof d !== 'object') return;
    if (d.k === 's') { const s = cleanStroke(d.s); if (s && !LV.strokes.some((x) => x.id === s.id)) LV.strokes.push(s); }
    else if (d.k === 'a') { const s = LV.strokes.find((x) => x.id === d.id); if (s && Array.isArray(d.p) && s.p.length < 6000) d.p.slice(0, 400).forEach((v) => s.p.push(num(v))); }
    else if (d.k === 'u') LV.strokes = LV.strokes.filter((x) => x.id !== d.id);
    else if (d.k === 'c') LV.strokes = [];
    redraw();
  };
  const lvUndo = () => { const s = LV.strokes.pop(); if (!s) return; emit('ink', {k: 'u', id: s.id}); redraw(); saveInk(); };
  const lvClear = () => { if (!LV.strokes.length) return; LV.strokes = []; emit('ink', {k: 'c'}); redraw(); saveInk(); };
  window.__helmInkClear = lvClear;

  // ---------- laser ----------
  const laserShow = (d) => {
    const dot = $('gl-lv-laser'); if (!dot) return;
    if (!d || !d.on) { dot.hidden = true; return; }
    dot.hidden = false; dot.style.left = (num(d.x) * 100) + '%'; dot.style.top = (num(d.y) * 100) + '%';
    clearTimeout(LV.laserHide); LV.laserHide = setTimeout(() => { dot.hidden = true; }, 1500);
  };

  // ---------- pad input ----------
  const padXY = (cv, e) => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 10000) / 10000, Math.round(((e.clientY - r.top) / r.height) * 10000) / 10000]; };
  const bindPad = () => {
    const cv = $('lv-pad'); if (!cv || cv.__lv) return; cv.__lv = 1;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => {
      if (!CAN_EDIT) return;
      if (e.pointerType === 'pen') LV.penSeen = true;
      if (LV.penSeen && e.pointerType === 'touch' && LV.tool !== 'laser') return; // palm on iPad while using a Pencil
      cv.setPointerCapture(e.pointerId); const [x, y] = padXY(cv, e);
      if (LV.tool === 'laser') { LV.laser = {x, y, on: 1}; emit('laser', LV.laser); laserShow(LV.laser); redraw(); return; }
      const base = LV.w * 0.003 * (e.pointerType === 'pen' && e.pressure > 0 ? 0.6 + e.pressure * 0.9 : 1);
      const hi = LV.tool === 'hi';
      LV.cur = {id: Math.random().toString(36).slice(2, 10), c: colOf(LV.col), w: hi ? base * 4 : base, a: hi ? 0.35 : 1, p: [x, y]};
      LV.strokes.push(LV.cur); emit('ink', {k: 's', s: LV.cur}); LV.buf = []; redraw();
    });
    cv.addEventListener('pointermove', (e) => {
      if (LV.tool === 'laser') {
        if (!(e.buttons || e.pointerType === 'touch') || !LV.laser) return;
        const [x, y] = padXY(cv, e); LV.laser = {x, y, on: 1}; redraw();
        const now = Date.now(); if (now - LV.laserT > 33) { LV.laserT = now; emit('laser', LV.laser); laserShow(LV.laser); }
        return;
      }
      if (!LV.cur) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      evs.forEach((ev) => {
        const [x, y] = padXY(cv, ev); const p = LV.cur.p; const lx = p[p.length - 2], ly = p[p.length - 1];
        if (Math.hypot(x - lx, (y - ly) * 9 / 16) < 0.0018) return;
        p.push(x, y); LV.buf.push(x, y);
      });
      redraw();
      const now = Date.now(); if (now - LV.sendT > 40) { LV.sendT = now; flush(); }
    });
    const end = () => {
      if (LV.tool === 'laser') { if (LV.laser) { LV.laser = {x: LV.laser.x, y: LV.laser.y, on: 0}; emit('laser', LV.laser); LV.laser = null; redraw(); } return; }
      if (!LV.cur) return; flush(); emit('ink', {k: 'e', id: LV.cur.id}); LV.cur = null; saveInk();
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    if (window.ResizeObserver) new ResizeObserver(redraw).observe(cv);
  };
  const toolSync = () => {
    document.querySelectorAll('[data-lv-tool]').forEach((b) => { const o = b.dataset.lvTool === LV.tool; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o ? 'true' : 'false'); });
    document.querySelectorAll('[data-lv-col]').forEach((b) => b.classList.toggle('on', b.dataset.lvCol === LV.col));
    document.querySelectorAll('[data-lv-w]').forEach((b) => { const o = Number(b.dataset.lvW) === LV.w; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o ? 'true' : 'false'); });
    const w = document.querySelector('.lv-padw'); if (w) w.classList.toggle('laser', LV.tool === 'laser');
  };
  document.querySelectorAll('[data-lv-tool]').forEach((b) => b.addEventListener('click', () => { LV.tool = b.dataset.lvTool; toolSync(); }));
  document.querySelectorAll('[data-lv-col]').forEach((b) => b.addEventListener('click', () => { LV.col = b.dataset.lvCol; if (LV.tool === 'laser') LV.tool = 'pen'; toolSync(); }));
  document.querySelectorAll('[data-lv-w]').forEach((b) => b.addEventListener('click', () => { LV.w = Number(b.dataset.lvW) || 2; toolSync(); }));
  const on = (id, f) => { const b = $(id); if (b) b.addEventListener('click', f); };
  on('lv-undo', lvUndo); on('lv-clear', lvClear);

  // ---------- camera to screen ----------
  const setSt = (t) => { LV.st = t; dash.draw('lvst'); };
  dash.draw('lvst', (p) => { p.textContent = LV.st; });
  const shrink = (file) => new Promise((res, rej) => {
    const u = URL.createObjectURL(file); const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(u);
      let side = 1400, q = 0.74, out = '';
      for (let i = 0; i < 6; i++) {
        const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q);
        if (out.length < 300000) break; side = Math.round(side * 0.8); q = Math.max(0.5, q - 0.06);
      }
      res(out);
    };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); };
    im.src = u;
  });
  const photoSet = (img, at) => {
    LV.photo = typeof img === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(img) ? img : ''; LV.photoAt = at || Date.now();
    const box = $('gl-lv-photo'); if (box) { box.hidden = !LV.photo; const i = box.querySelector('img'); if (i) { if (LV.photo) i.src = LV.photo; else i.removeAttribute('src'); } }
    if (LV.photo) { LV.photoImg = new Image(); LV.photoImg.onload = redraw; LV.photoImg.src = LV.photo; } else LV.photoImg = null;
    redraw();
  };
  const sendPhoto = async (file) => {
    if (!file || !CAN_EDIT) return;
    setSt('Getting the photo ready...');
    try {
      const img = await shrink(file); photoSet(img, Date.now());
      const db = await dbP(); if (!db) throw new Error('nodb');
      await db.doc('screen/photo').set({v: 1, on: 1, img, at: LV.photoAt});
      emit('photo', {at: LV.photoAt}); setSt('Photo on the class screen. Draw on it above.'); uiSfx('beam'); buzz(15);
    } catch (e) { setSt('The photo did not send. Try again, or a smaller photo.'); }
  };
  ['lv-cam', 'lv-pic'].forEach((id) => { const i = $(id); if (i) i.addEventListener('change', () => { const f = i.files && i.files[0]; i.value = ''; sendPhoto(f); }); });
  const photoOff = async () => { photoSet('', Date.now()); const db = await dbP(); if (db) db.doc('screen/photo').set({v: 1, on: 0, img: '', at: LV.photoAt}).catch(() => {}); emit('photo', {at: LV.photoAt}); setSt('Photo taken off the screen.'); };
  on('lv-photo-off', photoOff);

  // ---------- one-hand mode ----------
  const rmEl = () => $('gl-remote');
  document.querySelectorAll('[data-rm-proxy]').forEach((b) => b.addEventListener('click', () => { const t = $(b.dataset.rmProxy); if (t) t.click(); dash.draw('rm1h'); }));
  dash.draw('rm1h', (box) => {
    box.replaceChildren();
    const lbl = typeof rmLabel === 'function' ? rmLabel() : null;
    box.append(el('b', '', lbl && lbl.t ? lbl.t : 'Ready'), el('span', '', SCR.step >= 0 ? 'Step ' + (SCR.step + 1) + ' of ' + FLOW.length + ' · ' + SCR.cls : 'Class ' + SCR.cls));
  });
  const oneH = document.querySelector('.gl-rm-1h');
  if (oneH) {
    let sy = null;
    oneH.addEventListener('pointerdown', (e) => { sy = e.clientY; }, {passive: true});
    oneH.addEventListener('pointerup', (e) => { if (sy === null) return; const dy = e.clientY - sy; sy = null; if (Math.abs(dy) < 60) return; const t = $(dy < 0 ? 'gl-rm-next' : 'gl-rm-prev'); if (t) { t.click(); buzz(10); dash.draw('rm1h'); } });
  }
  const layKey = 'helmRmLay';
  const handSync = () => {
    const r = rmEl(); const hand = !!(r && r.classList.contains('rm-hand')); const adv = !!(r && r.classList.contains('rm-adv'));
    const cur = hand ? 'hand' : adv ? 'console' : 'remote';
    document.querySelectorAll('[data-rm-lay]').forEach((b) => { const o = b.dataset.rmLay === cur; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o ? 'true' : 'false'); });
  };
  document.querySelectorAll('[data-rm-lay]').forEach((b) => b.addEventListener('click', () => {
    const r = rmEl(); if (!r) return; const want = b.dataset.rmLay;
    r.classList.toggle('rm-hand', want === 'hand');
    if (want === 'hand' && r.classList.contains('rm-adv')) { const a = $('gl-rm-adv'); if (a) a.click(); }
    try { localStorage.setItem(layKey, want); } catch (e) { /* not saved */ }
    setTimeout(() => { handSync(); dash.draw('rm1h'); }, 0);
  }));
  try { if (localStorage.getItem(layKey) === 'hand') { const r = rmEl(); if (r) r.classList.add('rm-hand'); } } catch (e) { /* storage blocked */ }
  setTimeout(handSync, 0);

  // ---------- phone extras: wake lock, timer buzz, auto clear ----------
  const wk = $('lv-wake');
  const wakeOn = async () => {
    try { LV.wake = await navigator.wakeLock.request('screen'); LV.wake.addEventListener('release', () => { LV.wake = null; }); setSt('This screen stays awake while Helm is open.'); }
    catch (e) { if (wk) wk.checked = false; setSt('This browser does not allow keeping the screen awake here. Turn off Auto-Lock in Settings instead.'); }
  };
  if (wk) wk.addEventListener('change', () => { if (wk.checked) wakeOn(); else if (LV.wake) { LV.wake.release().catch(() => {}); LV.wake = null; } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wk && wk.checked && !LV.wake) wakeOn(); });
  const bz = $('lv-buzz'); if (bz) bz.addEventListener('change', () => { LV.buzz = bz.checked; });
  setInterval(() => {
    if (SCR.end > 0 && Date.now() >= SCR.end && LV.buzzed !== SCR.end) { LV.buzzed = SCR.end; if (LV.buzz && !SCR.follow) { buzz([400, 150, 400, 150, 600]); uiSfx('good'); } }
    if (rmEl() && rmEl().classList.contains('rm-hand')) dash.draw('rm1h');
  }, 1000);

  // ---------- copy link ----------
  on('lv-copy', async () => {
    const st = $('lv-copy-st'); const url = HELM_URL;
    try { await navigator.clipboard.writeText(url); if (st) st.textContent = 'Copied. Open it in Safari or Chrome on the phone.'; }
    catch (e) { if (st) st.textContent = url; }
  });

  // ---------- voice ----------
  const WORDN = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30};
  const click = (sel) => { const b = sel.charAt(0) === '[' ? document.querySelector(sel) : $(sel); if (b) { b.click(); return true; } return false; };
  const command = (raw) => {
    const t = String(raw || '').toLowerCase().replace(/[.,!?]/g, ' ');
    let done = '';
    const m = /timer(?: for)? (\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)\s*(minute|min)?/.exec(t) || /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty) minute timer/.exec(t);
    if (m) { const n = Number(m[1]) || WORDN[m[1]] || 5; tmStart(Math.min(180, Math.max(1, n))); done = 'Timer ' + n + ' min'; }
    else if (/\b(add|plus|one more) (a |one )?minute\b/.test(t)) { tmPlus(); done = '+1 minute'; }
    else if (/\b(next|forward|go on)\b/.test(t)) { click('gl-rm-next'); done = 'Next'; }
    else if (/\b(back|previous|go back)\b/.test(t)) { click('gl-rm-prev'); done = 'Back'; }
    else if (/\b(beam|send it|show it|project)\b/.test(t)) { click('gl-rm-send'); done = 'Beam'; }
    else if (/\b(eyes up|attention|pause)\b/.test(t)) { click('[data-rm-scene="pause"]'); done = 'Eyes up'; }
    else if (/\bbreathe\b/.test(t)) { click('[data-rm-scene="breathe"]'); done = 'Breathe'; }
    else if (/\b(clear|wipe|erase)\b/.test(t)) { lvClear(); done = 'Ink cleared'; }
    else if (/\bphoto off\b|\bhide (the )?photo\b/.test(t)) { photoOff(); done = 'Photo off'; }
    else if (/\b(pick|choose) (a |someone|somebody|student)/.test(t)) { if (window.__helmPick) window.__helmPick(); done = 'Picked a student'; }
    else if (/\bstop listening\b/.test(t)) { micStop(); done = 'Stopped'; }
    LV.heard = String(raw || '').slice(0, 80); LV.vmsg = done ? 'Did: ' + done : 'Heard "' + LV.heard + '" but no command matched.';
    if (done) { uiSfx('key'); buzz(12); }
    dash.draw('lvvoice');
  };
  dash.draw('lvvoice', (p) => { p.textContent = LV.micOn ? (LV.vmsg || 'Listening...') : LV.vmsg; });
  const micSync = () => { const b = $('lv-mic'); if (!b) return; b.setAttribute('aria-pressed', LV.micOn ? 'true' : 'false'); b.classList.toggle('on', LV.micOn); b.querySelector('.rm-a').hidden = LV.micOn; b.querySelector('.rm-b').hidden = !LV.micOn; dash.draw('lvvoice'); };
  const micStop = () => {
    if (LV.dict) LV.dict.stop().catch(() => {});
    if (LV.sr) { try { LV.sr.stop(); } catch (e) { /* already stopped */ } }
    LV.micOn = false; micSync();
  };
  claude.use('dictation').then((d) => {
    LV.dict = d; if (!d) return;
    d.onFinal(({text}) => command(text));
    d.onState(({state, reason}) => { LV.micOn = state === 'listening'; if (!LV.micOn && reason && reason !== 'stopped' && reason !== 'viewer_stopped') LV.vmsg = 'Listening stopped (' + reason + '). Press Start to listen again.'; micSync(); });
  }).catch(() => {});
  on('lv-mic', () => {
    if (LV.micOn) { micStop(); return; }
    if (LV.dict) {
      LV.vmsg = ''; LV.dict.start().catch((e) => { LV.micOn = false; LV.vmsg = e && e.code === 'not_granted' ? 'Microphone not allowed for Helm. You can allow it in the page Permissions menu.' : 'Voice did not start. Try again.'; micSync(); });
      LV.micOn = true; micSync(); return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { LV.vmsg = 'Voice is not available in this browser. Chrome on a computer or the Claude app works best.'; dash.draw('lvvoice'); return; }
    try {
      const sr = new SR(); sr.continuous = true; sr.interimResults = false; sr.lang = 'en-US';
      sr.onresult = (e) => { const r = e.results[e.results.length - 1]; if (r && r.isFinal) command(r[0].transcript); };
      sr.onend = () => { if (LV.micOn) { try { sr.start(); } catch (er) { LV.micOn = false; micSync(); } } };
      sr.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { LV.micOn = false; LV.vmsg = 'Microphone not allowed here.'; micSync(); } };
      LV.sr = sr; sr.start(); LV.micOn = true; LV.vmsg = ''; micSync();
    } catch (e) { LV.vmsg = 'Voice did not start here.'; dash.draw('lvvoice'); }
  });

  // ---------- class tools: picker, groups, link, Guide ----------
  const CT = {pick: '', picked: {}, norep: true, groups: null, gmode: 'size', gn: 4, away: {}, link: '', label: '', show: false, gcp: ''};
  window.__ctAway = () => CT.away; window.__ctSetGroups = (g) => { CT.groups = Array.isArray(g) && g.length ? g : null; uiSfx('good'); dash.draw('rmclass'); }; // seating.js
  window.__ctGroups = () => CT.groups; // push-out (pacing block at the end) sends a screen to one of these groups
  const roster = () => { const d = dash.data('students'); const rows = d && d.status === 'ok' && Array.isArray(d.data) ? d.data : []; return rows.filter((r) => String(r.class) === String(SCR.cls) && r.student).map((r) => String(r.student)); };
  const here = () => roster().filter((n) => !CT.away[SCR.cls + '|' + n]);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ovSend = async (o) => {
    if (!CAN_EDIT) return;
    const doc = Object.assign({v: 1, at: Date.now()}, o); LV.ov = doc; LV.ovAt = doc.at; dash.draw('screenov');
    emit('ov', doc); const db = await dbP(); if (db) db.doc('screen/ov').set(doc).catch(() => {});
    dash.draw('rmclass');
  };
  const pick = () => {
    const list = here(); if (!list.length) { CT.pick = ''; dash.draw('rmclass'); return; }
    const key = SCR.cls; const done = CT.picked[key] || (CT.picked[key] = []);
    let pool = CT.norep ? list.filter((n) => done.indexOf(n) < 0) : list;
    if (!pool.length) { CT.picked[key] = []; pool = list; }
    CT.pick = pool[Math.floor(Math.random() * pool.length)]; (CT.picked[key] = CT.picked[key] || []).push(CT.pick);
    uiSfx('good'); buzz(20);
    if (CT.show) ovSend({k: 'pick', name: CT.pick, pool: shuffle(list).slice(0, 24), cls: SCR.cls});
    dash.draw('rmclass');
  };
  window.__helmPick = pick;
  const makeGroups = () => {
    const list = shuffle(here()); if (!list.length) { CT.groups = []; dash.draw('rmclass'); return; }
    const k = CT.gmode === 'size' ? Math.max(1, Math.round(list.length / CT.gn)) : Math.min(list.length, CT.gn);
    const g = Array.from({length: k}, () => []); list.forEach((n, i) => g[i % k].push(n));
    CT.groups = g; uiSfx('good'); dash.draw('rmclass');
  };
  const GD = {open: false, cp: 'CP12', step: 0, dest: 'screen'};
  const gdSend = async () => {
    const doc = {open: GD.open, cp: GD.cp, step: GD.step, dest: GD.dest, at: Date.now()};
    emit('guide', doc); const db = await dbP(); if (db) db.doc('ops/guide').set(doc).catch(() => {});
    dash.draw('rmclass'); dash.draw('rmair');
  };
  window.__helmGuide = GD;
  const gdMax = () => (typeof window.__helmGuideMax === 'function' ? window.__helmGuideMax(GD.cp) : 99);
  window.__helmGuideSend = (o) => { Object.assign(GD, o || {}); GD.step = Math.max(0, Math.min(gdMax(), Number(GD.step) || 0)); gdSend(); };
  dbP().then((db) => { if (db) db.doc('ops/guide').onSnapshot((s) => { if (!s.exists) return; const d = s.data() || {}; GD.open = !!d.open; if (typeof d.cp === 'string') GD.cp = d.cp.slice(0, 8); GD.step = Math.max(0, Number(d.step) || 0); GD.dest = d.dest === 'students' ? 'students' : 'screen'; dash.draw('rmclass'); }, () => {}); });
  // while Guide is open, Next and Back move through the Guide steps
  document.addEventListener('click', (e) => {
    if (!GD.open) return;
    const b = e.target && e.target.closest ? e.target.closest('#gl-rm-next,#gl-rm-prev') : null; if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    GD.step = Math.max(0, Math.min(gdMax(), GD.step + (b.id === 'gl-rm-next' ? 1 : -1))); uiSfx(b.id === 'gl-rm-next' ? 'next' : 'back'); gdSend();
  }, true);
  window.addEventListener('keydown', (e) => {
    if (!GD.open || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
    const d = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0; if (!d || SCR.follow) return;
    e.stopImmediatePropagation(); e.preventDefault(); GD.step = Math.max(0, Math.min(gdMax(), GD.step + d)); gdSend();
  }, true);

  const sec = (title, ...kids) => { const s = el('section', 'ct-sec'); s.append(el('h3', 'gl-rm-ph', title), ...kids); return s; };
  const btn = (t, f, cls) => { const b = el('button', cls || 'gl-btn q', t); b.type = 'button'; b.addEventListener('click', f); return b; };
  const chip = (t, onp, f) => { const b = el('button', 'gl-chip' + (onp ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', onp ? 'true' : 'false'); b.addEventListener('click', f); return b; };
  const row = (...k) => { const r = el('div', 'lv-row'); r.append(...k); return r; };
  const tick = (label, val, f) => { const l = el('label', 'gl-rm-live'); const i = el('input'); i.type = 'checkbox'; i.checked = !!val; i.addEventListener('change', () => f(i.checked)); l.append(i, document.createTextNode(label)); return l; };
  dash.draw('rmclass', (box) => {
    const all = roster(), list = here();
    const out = [];
    // Guide
    const cps = (typeof window.__helmGuideCps === 'function' && window.__helmGuideCps().length) ? window.__helmGuideCps() : []; if (!cps.length) for (let i = 3; i <= 12; i++) cps.push('CP' + i);
    const gRow = el('div', 'lv-row'); cps.forEach((c) => gRow.append(chip(c.replace('CP', 'CP '), GD.cp === c, () => { GD.cp = c; GD.step = 0; if (GD.open) gdSend(); else dash.draw('rmclass'); })));
    out.push(sec('Guide',
      el('p', 'gl-muted lv-note', 'Tap a checkpoint, then open it on the class screen. While the Guide is open, Next and Back move through its steps.'),
      gRow,
      row(chip('Class screen', GD.dest === 'screen', () => { GD.dest = 'screen'; if (GD.open) gdSend(); else dash.draw('rmclass'); }), chip('Student screens', GD.dest === 'students', () => { GD.dest = 'students'; if (GD.open) gdSend(); else dash.draw('rmclass'); })),
      row(GD.open ? btn('Close the Guide', () => { GD.open = false; gdSend(); }, 'gl-btn q') : btn('Open ' + GD.cp.replace('CP', 'Checkpoint ') + ' in the Guide', () => { GD.open = true; gdSend(); uiSfx('beam'); }, 'gl-btn lv-go'),
        el('span', 'lv-st', GD.open ? 'Open: ' + GD.cp.replace('CP', 'Checkpoint ') + ', step ' + (GD.step + 1) : ''))));
    // Picker
    const pk = el('div', 'ct-pick' + (CT.pick ? ' on' : ''), CT.pick || (list.length ? 'Nobody picked yet' : 'No class list for ' + SCR.cls));
    out.push(sec('Pick a student',
      pk,
      row(btn(CT.pick ? 'Pick again' : 'Pick at random', pick, 'gl-btn lv-go'), tick('No repeats this lesson', CT.norep, (v) => { CT.norep = v; }), tick('Show the name on the class screen', CT.show, (v) => { CT.show = v; dash.draw('rmclass'); })),
      el('p', 'gl-muted lv-note', CT.show ? 'The class screen spins through names and stops on the pick.' : 'Only you see the name. Turn on the box above to show it on the class screen.')));
    // Groups
    const gsz = el('div', 'lv-row');
    gsz.append(chip('Groups of', CT.gmode === 'size', () => { CT.gmode = 'size'; dash.draw('rmclass'); }), chip('Number of groups', CT.gmode === 'count', () => { CT.gmode = 'count'; dash.draw('rmclass'); }));
    const gn = el('div', 'lv-row'); [2, 3, 4, 5, 6, 8].forEach((n) => gn.append(chip(String(n), CT.gn === n, () => { CT.gn = n; dash.draw('rmclass'); })));
    const gl = el('div', 'ct-groups');
    (CT.groups || []).forEach((g, i) => { const c = el('div', 'ct-g'); c.append(el('b', '', 'Group ' + (i + 1))); const ul = el('ul'); g.forEach((n) => ul.append(el('li', '', n))); c.append(ul); gl.append(c); });
    const awayD = el('details', 'lv-inst'); awayD.append(el('summary', '', 'Who is away today (' + (all.length - list.length) + ')'));
    const aw = el('div', 'lv-row'); all.forEach((n) => { const k = SCR.cls + '|' + n; aw.append(chip(n, !!CT.away[k], () => { CT.away[k] = !CT.away[k]; dash.draw('rmclass'); })); }); awayD.append(aw);
    if (CT.awayOpen) awayD.open = true; awayD.addEventListener('toggle', () => { CT.awayOpen = awayD.open; });
    out.push(sec('Groups', gsz, gn, row(btn(CT.groups ? 'Shuffle again' : 'Make groups', makeGroups, 'gl-btn lv-go'), CT.groups && CT.groups.length ? btn('Show groups on the class screen', () => ovSend({k: 'groups', g: CT.groups, cls: SCR.cls})) : el('span')), gl, awayD,
      el('p', 'gl-muted lv-note', 'Groups use the ' + list.length + ' students marked here in ' + SCR.cls + '. Showing them puts names on the class screen.')));
    if (window.__seatRm) out.push(window.__seatRm(sec, btn));
    // Link
    const li = el('input', 'gl-rm-in'); li.type = 'url'; li.placeholder = 'https://...'; li.value = CT.link; li.setAttribute('aria-label', 'Link to share');
    li.addEventListener('input', () => { CT.link = li.value.trim(); });
    const ll = el('input', 'gl-rm-in'); ll.type = 'text'; ll.maxLength = 80; ll.placeholder = 'What it is (optional)'; ll.value = CT.label; ll.setAttribute('aria-label', 'Link label');
    ll.addEventListener('input', () => { CT.label = ll.value; });
    const lst = el('span', 'lv-st');
    out.push(sec('Push a link',
      li, ll,
      row(btn('Show on the class screen with a QR code', () => { if (!/^https:\/\/\S+$/.test(CT.link)) { lst.textContent = 'Use a full link that starts with https://'; return; } ovSend({k: 'link', url: CT.link.slice(0, 600), label: CT.label.slice(0, 80)}); uiSfx('beam'); }, 'gl-btn lv-go'), lst),
      el('p', 'gl-muted lv-note', 'Students scan the code or type the short link. Sending a link straight to student devices needs the Growth Log student page; that part is being added there.')));
    // Overlay status
    if (LV.ov && LV.ov.k) out.unshift(row(el('span', 'lv-st', 'On the class screen now: ' + ({pick: 'random pick', groups: 'groups', link: 'link and QR code'}[LV.ov.k] || LV.ov.k)), btn('Take it off the screen', () => ovSend({k: ''}))));
    box.replaceChildren(...out);
  });

  // ---------- class screen overlay ----------
  const qrSvg = (txt) => {
    if (typeof qrcode !== 'function') return null;
    const q = qrcode(0, 'M'); q.addData(txt); q.make(); const n = q.getModuleCount();
    let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 2) + ' ' + (r + 2) + 'h1v1h-1z';
    const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 ' + (n + 4) + ' ' + (n + 4)); s.setAttribute('class', 'ov-qr'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'QR code');
    const bg = document.createElementNS(ns, 'rect'); bg.setAttribute('width', n + 4); bg.setAttribute('height', n + 4); bg.setAttribute('fill', '#fff');
    const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); p.setAttribute('fill', '#061018'); s.append(bg, p); return s;
  };
  window.__helmQr = qrSvg;
  let spinT = 0;
  dash.draw('screenov', (box) => {
    const o = LV.ov;
    if (o && o.k && box.__at === o.at && box.childNodes.length) return;
    clearInterval(spinT); box.__at = o ? o.at : 0;
    if (!o || !o.k) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false; box.replaceChildren();
    const card = el('div', 'ov-card ov-is-' + o.k);
    if (o.k === 'pick') {
      const nm = el('div', 'ov-name', '...'); card.append(el('div', 'ov-k', 'Random pick'), nm);
      const pool = Array.isArray(o.pool) && o.pool.length ? o.pool.map(String) : [String(o.name || '')];
      const fresh = Date.now() - (o.at || 0) < 4000; let i = 0, n = fresh ? 18 : 0;
      const land = () => { nm.textContent = String(o.name || ''); nm.classList.add('land'); if (fresh && SCR.follow) { try { sfx('chime'); } catch (e) { /* no sound */ } } };
      if (!n) land(); else spinT = setInterval(() => { nm.textContent = pool[i++ % pool.length]; if (--n <= 0) { clearInterval(spinT); land(); } }, 90);
    } else if (o.k === 'groups') {
      card.append(el('div', 'ov-k', 'Groups · ' + String(o.cls || '')));
      const gw = el('div', 'ov-groups'); (Array.isArray(o.g) ? o.g : []).slice(0, 16).forEach((g, i) => { const c = el('div', 'ov-g'); c.append(el('b', '', 'Group ' + (i + 1))); const ul = el('ul'); (Array.isArray(g) ? g : []).slice(0, 12).forEach((n) => ul.append(el('li', '', String(n)))); c.append(ul); gw.append(c); });
      card.append(gw);
    } else if (o.k === 'link') {
      const url = typeof o.url === 'string' && /^https:\/\//.test(o.url) ? o.url : '';
      card.append(el('div', 'ov-k', o.label ? String(o.label) : 'Open this link'));
      const q = url ? qrSvg(url) : null; if (q) card.append(q);
      card.append(el('div', 'ov-url', url.replace(/^https:\/\//, '')));
    }
    box.append(card);
  });

  // ---------- listeners (every device) ----------
  room().then((r) => {
    if (!r) return;
    r.on('ink', (m) => { if (m && !m.isMe) inkApply(m.data); });
    r.on('laser', (m) => { if (m && !m.isMe) laserShow(m.data); });
    r.on('ov', (m) => { if (m && !m.isMe && m.data && typeof m.data === 'object' && (m.data.at || 0) >= LV.ovAt) { LV.ov = m.data; LV.ovAt = m.data.at || 0; dash.draw('screenov'); dash.draw('rmclass'); } });
    r.on('guide', (m) => { if (m && !m.isMe && m.data) { GD.open = !!m.data.open; if (typeof m.data.cp === 'string') GD.cp = m.data.cp.slice(0, 8); GD.step = Math.max(0, Number(m.data.step) || 0); GD.dest = m.data.dest === 'students' ? 'students' : 'screen'; dash.draw('rmclass'); } });
  });
  dbP().then((db) => {
    if (!db) return;
    db.doc('screen/ink').onSnapshot((s) => { if (!s.exists || LV.cur) return; const d = s.data() || {}; if ((d.at || 0) <= LV.inkAt) return; LV.inkAt = d.at || 0; LV.strokes = (Array.isArray(d.s) ? d.s : []).map(cleanStroke).filter(Boolean); redraw(); }, () => {});
    db.doc('screen/photo').onSnapshot((s) => { if (!s.exists) return; const d = s.data() || {}; if ((d.at || 0) < LV.photoAt) return; photoSet(d.on ? d.img : '', d.at || 0); }, () => {});
    db.doc('screen/ov').onSnapshot((s) => { if (!s.exists) return; const d = s.data() || {}; if ((d.at || 0) < LV.ovAt) return; LV.ov = d; LV.ovAt = d.at || 0; dash.draw('screenov'); dash.draw('rmclass'); }, () => {});
  });

  // clear the ink when moving a step, if the box is ticked
  const ac = el('label', 'gl-rm-live'); const aci = el('input'); aci.type = 'checkbox'; aci.checked = true; aci.id = 'lv-autoclear'; aci.addEventListener('change', () => { LV.autoClear = aci.checked; });
  ac.append(aci, document.createTextNode('Clear the ink on Next and Back'));
  const undoRow = $('lv-undo'); if (undoRow && undoRow.parentNode) undoRow.parentNode.after(ac);
  document.addEventListener('click', (e) => { const b = e.target && e.target.closest ? e.target.closest('#gl-rm-next,#gl-rm-prev') : null; if (b && LV.autoClear && !GD.open && LV.strokes.length) lvClear(); });

  // tabs: size the pad and draw the class tools when shown
  document.querySelectorAll('[data-rm-tab]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.rmTab === 'live') { bindPad(); setTimeout(redraw, 30); } if (b.dataset.rmTab === 'class') dash.draw('rmclass'); }));
  bindPad(); toolSync(); dash.draw('rmclass'); dash.draw('rm1h'); redraw();
  const fr = $('gl-lv-frame'); if (fr && window.ResizeObserver) new ResizeObserver(redraw).observe(fr);
})();


// ===== v43 Student app link (9 Dec 2026) =====
// Host-only card on the Host desk. Opens student.html (generic Helm student dashboard, demo data) in a new tab.
// The school name, logo and colours from ops/school go to it through localStorage helmStudentCfg (same origin).
{
  const card = document.getElementById('gl-stuapp');
  const btn = document.getElementById('gl-stuapp-open');
  const hideIfViewer = () => { if (card && !CAN_EDIT) card.hidden = true; };
  hideIfViewer(); setTimeout(hideIfViewer, 4000);
  if (btn) btn.addEventListener('click', () => {
    try {
      const sc = scClean(SC.saved);
      localStorage.setItem('helmStudentCfg', JSON.stringify({title: 'Helm \u00b7 Student', school: sc.name, crest: sc.crest || '', colors: sc.c}));
    } catch (e) { /* storage full or blocked: the page keeps its defaults */ }
    const w = window.open('student.html', '_blank');
    if (!w) location.href = 'student.html';
  });
}
// Student sign in link: the Host desk shows it, with a copy button. Students type their own PIN there. No PIN is ever read or shown here.
{
  const open = document.getElementById('gl-stuapp-open');
  if (open && !document.getElementById('gl-stuapp-link')) {
    const LINK = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs#student';
    const row = el('p', 'gl-muted'); row.id = 'gl-stuapp-link';
    row.append('Student sign in link (each student types their own PIN): ');
    const code = el('code', '', LINK); row.append(code, ' ');
    const cp = el('button', 'gl-btn', 'Copy link'); cp.type = 'button';
    cp.addEventListener('click', () => {
      const done = () => { cp.textContent = 'Copied'; setTimeout(() => { cp.textContent = 'Copy link'; }, 1800); };
      try { navigator.clipboard.writeText(LINK).then(done, () => { const r = document.createRange(); r.selectNodeContents(code); const g = getSelection(); g.removeAllRanges(); g.addRange(r); }); } catch (e) { const r = document.createRange(); r.selectNodeContents(code); const g = getSelection(); g.removeAllRanges(); g.addRange(r); }
    });
    row.append(cp);
    const note = el('p', 'gl-muted', 'Until the school portal is connected, that link shows a "not switched on yet" message. No demo student ever opens from it.');
    if (open.parentElement && open.parentElement.parentNode) { open.parentElement.after(row, note); }
  }
}

// ===== 12 Dec: live pacing and push-out (Morpheus live-class study: PUSH-OUT and TIMING) =====
// Pacing: Timer soft (count down only) or strict (student answers lock at zero). When time ends: wait for the teacher, or move to the next step.
// The settings ride on every timed student screen (cgame.js paced()). Next step happens here, in the host tab, a moment after zero.
// Push-out: the screen on now goes to one group (Class tab groups) or one student; everyone else keeps the class screen.
{
  const PACE = {timer: 'soft', onEnd: 'wait', adv: 0};
  try { const o = JSON.parse(localStorage.getItem('helmPace') || '{}'); if (o.timer === 'strict') PACE.timer = 'strict'; if (o.onEnd === 'next') PACE.onEnd = 'next'; } catch (e) { /* defaults */ }
  window.__helmPace = PACE;
  const paceSave = () => { try { localStorage.setItem('helmPace', JSON.stringify({timer: PACE.timer, onEnd: PACE.onEnd})); } catch (e) { /* not saved */ } };
  const chip = (txt, on, fn, title) => { const b = el('button', 'gl-chip' + (on ? ' on' : ''), txt); b.type = 'button'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (title) b.title = title; b.addEventListener('click', fn); return b; };
  const resend = () => { if (window.__sceneSync && CAN_EDIT) window.__sceneSync(); };
  dash.draw('rmpace', (p) => {
    p.replaceChildren(
      chip('Soft timer', PACE.timer === 'soft', () => { PACE.timer = 'soft'; paceSave(); dash.draw('rmpace'); resend(); }, 'The clock counts down. Students can still answer after zero.'),
      chip('Strict timer', PACE.timer === 'strict', () => { PACE.timer = 'strict'; paceSave(); dash.draw('rmpace'); resend(); }, 'At zero, student answers lock.'),
      el('span', 'gl-muted', 'At zero:'),
      chip('Wait for me', PACE.onEnd === 'wait', () => { PACE.onEnd = 'wait'; paceSave(); dash.draw('rmpace'); resend(); }, 'Students see Time is up until you move on.'),
      chip('Next step', PACE.onEnd === 'next', () => { PACE.onEnd = 'next'; paceSave(); dash.draw('rmpace'); resend(); }, 'Helm moves to the next agenda step by itself.'));
  });
  // -1 min: cuts a running timer, never below 5 seconds left
  const tmMinus = () => { const now = Date.now(); if (SCR.end > now) { SCR.end = Math.max(now + 5000, SCR.end - 60000); rmTouch(); } };
  window.__tmMinus = tmMinus;
  { const b = document.getElementById('gl-rm-minus1'); if (b) b.addEventListener('click', tmMinus); }
  // auto next: only on agenda steps with their own minutes, never on the Growth Log run (it has its own Auto next) or a game.
  // A short random wait, then a re-check, so two host tabs that both saw zero move on once (the other adopts the new step).
  setInterval(() => {
    if (PACE.onEnd !== 'next' || !SCR.live || SCR.follow || !CAN_EDIT || SCR.off) return;
    const i = SCR.step, end = SCR.end, now = Date.now();
    if (i < 0 || i >= FLOW.length - 1 || !end || now < end || PACE.adv === end) return;
    const st = FLOW[i]; if (!st || !st.min || st.gl || st.cg) return;
    PACE.adv = end;
    setTimeout(() => { if (SCR.step === i && SCR.end === end && SCR.live && !SCR.follow) stepFlow(1); }, 400 + Math.floor(Math.random() * 1200));
  }, 1000);

  // ----- push-out -----
  const PU = {to: 'group', g: 0, sid: '', busy: false, msg: '', ids: null, idsCls: '', n: 0};
  const roster = () => { const d = dash.data('students'); const rows = d && d.status === 'ok' && Array.isArray(d.data) ? d.data : []; return rows.filter((r) => String(r.class) === String(SCR.cls) && r.student && r.id); };
  const loadIds = () => {
    if (PU.idsCls === SCR.cls || !window.__scenePflxIds) return;
    PU.idsCls = SCR.cls; PU.ids = null;
    window.__scenePflxIds().then((a) => { if (PU.idsCls === SCR.cls) { PU.ids = new Set(a); dash.draw('rmpush'); } }, () => { PU.ids = null; dash.draw('rmpush'); });
  };
  const targets = () => {
    const ro = roster();
    if (PU.to === 'student') return ro.filter((r) => String(r.id) === PU.sid);
    const gs = (window.__ctGroups && window.__ctGroups()) || [], g = gs[PU.g] || [];
    const byName = {}; ro.forEach((r) => { byName[String(r.student)] = r; });
    return g.map((n) => byName[n]).filter(Boolean);
  };
  const doPush = async () => {
    const t = targets(); if (!t.length || PU.busy) return;
    const ok = PU.ids ? t.filter((r) => PU.ids.has(String(r.id))) : t;
    PU.busy = true; PU.msg = 'Pushing…'; dash.draw('rmpush');
    try {
      const r = await window.__scenePushTo(ok.map((x) => x.id), PU.to);
      const n = (r && r.n) || 0, miss = t.length - ok.length;
      PU.n += n; uiSfx('good');
      PU.msg = 'Sent to ' + n + (n === 1 ? ' student' : ' students') + (miss ? '. ' + miss + ' not signed in with PFLX, so they keep the class screen.' : '.') + ' The class screen did not change.';
    } catch (e) { PU.msg = e && e.code === 'nobody' ? 'Nobody there is signed in with PFLX yet.' : 'Push did not go through. Try again.'; }
    PU.busy = false; dash.draw('rmpush');
  };
  const doClear = async () => {
    if (PU.busy) return; PU.busy = true; PU.msg = 'Taking pushes off…'; dash.draw('rmpush');
    try { const r = await window.__scenePushClear(); PU.n = 0; PU.msg = ((r && r.n) || 0) + ' pushed screens taken off. Everyone follows the class screen.'; }
    catch (e) { PU.msg = 'That did not go through. Try again.'; }
    PU.busy = false; dash.draw('rmpush');
  };
  dash.draw('rmpush', (p) => {
    if (!window.__scenePushTo) { p.replaceChildren(); return; }
    loadIds();
    const ro = roster(), gs = (window.__ctGroups && window.__ctGroups()) || [];
    const head = el('div', 'gl-rm-row'); head.append(el('span', 'gl-rm-l', 'Push out'),
      chip('A group', PU.to === 'group', () => { PU.to = 'group'; PU.msg = ''; dash.draw('rmpush'); }),
      chip('One student', PU.to === 'student', () => { PU.to = 'student'; PU.msg = ''; dash.draw('rmpush'); }));
    const pick = el('div', 'gl-rm-row');
    if (PU.to === 'group') {
      if (!gs.length) pick.append(el('span', 'gl-muted', 'Make groups in the Class tab first.'));
      else { if (PU.g >= gs.length) PU.g = 0; gs.forEach((g, i) => pick.append(chip('Group ' + (i + 1), PU.g === i, () => { PU.g = i; dash.draw('rmpush'); }, g.join(', ')))); }
    } else {
      const sel = el('select', 'gl-rm-in'); sel.setAttribute('aria-label', 'Student to push to');
      const o0 = el('option', '', ro.length ? 'Pick a student' : 'No roster for ' + SCR.cls); o0.value = ''; sel.append(o0);
      ro.slice().sort((a, b) => String(a.student).localeCompare(String(b.student))).forEach((r) => {
        const o = el('option', '', String(r.student) + (PU.ids && !PU.ids.has(String(r.id)) ? ' (no PFLX sign-in)' : '')); o.value = String(r.id); if (o.value === PU.sid) o.selected = true; sel.append(o); });
      sel.addEventListener('change', () => { PU.sid = sel.value; dash.draw('rmpush'); });
      pick.append(sel);
    }
    const go = el('button', 'gl-btn lv-go', 'Push the screen on now'); go.type = 'button'; go.disabled = PU.busy || !targets().length || !CAN_EDIT; go.addEventListener('click', doPush);
    const off = el('button', 'gl-btn q', 'Everyone back to the class screen'); off.type = 'button'; off.disabled = PU.busy || !CAN_EDIT; off.addEventListener('click', doClear);
    const act = el('div', 'gl-rm-row'); act.append(go, off);
    const note = el('p', 'gl-muted', PU.msg || 'Sends what is on the class screen now to the students you pick. Moving the class to a new step brings everyone back.');
    note.setAttribute('role', 'status');
    p.replaceChildren(head, pick, act, note);
  });
  // redraw when the class changes or the roster arrives
  setInterval(() => { if (PU.idsCls !== SCR.cls) dash.draw('rmpush'); }, 1500);
  setTimeout(() => { dash.draw('rmpace'); dash.draw('rmpush'); }, 0);
}

// ===== 12 Dec: the outbox goes to the TTT Prototype bridge (PFLX, X-Coin) =====
// helm.bridge_send (PFLX Supabase) posts up to 50 events to the ttt-bridge function with Helm's own key, kept in Vault.
// Each event waits 20 s first, so Undo still works. The bridge ignores an id it has seen, so two host tabs never double-award.
// Events from before this build stay pending until the host chooses to send them (they may be tests).
// Sent to the bridge: the envelope with PFLX player ids only. Helm's own ids (helmTargets) and class names stay in Helm.
{
  const BR_SINCE = Date.parse('2026-12-12T18:00:00Z'), BR_WAIT = 20000;
  const BR = {busy: false, msg: '', missing: false, sentN: 0, last: 0, old: false};
  const iso = (ms) => new Date(Number(ms) || Date.now()).toISOString();
  const clean = (e) => {
    const d = e.data || {}; let data;
    if (e.type === 'reward.push') data = {reason: String(d.reason || 'Host reward').slice(0, 80), xc: Math.max(0, Math.min(1000, Math.round(Number(d.xc) || 0))), badgeId: d.badgeId || null, tier: d.tier || null,
      targets: (Array.isArray(d.targets) ? d.targets : []).map(String).filter((x) => x && !/@/.test(x)), team: d.team || null};
    else if (e.type === 'match.result') data = {title: String(d.title || '').slice(0, 80), site: String(d.site || '').slice(0, 30), a: String(d.a || '').slice(0, 40), b: String(d.b || '').slice(0, 40), sa: Number(d.sa) || 0, sb: Number(d.sb) || 0, winner: String(d.winner || '').slice(0, 40)};
    else data = d;
    return {schema: 'ttt.event.v1', id: String(e.id), app: 'helm', type: e.type, classKey: e.classKey || null, seasonId: e.seasonId || null, playerId: e.playerId || null, teamId: null, occurredAt: iso(e.occurredAt || e.at), by: 'host', data};
  };
  const due = (old) => (RX.out || []).filter((e) => e && e.status === 'pending' && e.id && (old ? Number(e.at) < BR_SINCE : Number(e.at) >= BR_SINCE && Date.now() - Number(e.at) >= BR_WAIT));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const send = async (list) => {
    if (BR.busy || !list.length || !window.__helmSql) return;
    BR.busy = true; BR.msg = 'Sending ' + list.length + ' to PFLX…'; if (RX.tab === 'rewards') dash.draw('rmrewards');
    const batch = list.slice(0, 50), body = JSON.stringify(batch.map(clean)).replace(/\$br\$/g, '');
    try {
      const r = await window.__helmSql('select helm.bridge_send($br$' + body + '$br$::jsonb) as r');
      const rid = r && r[0] && r[0].r; if (!rid) throw new Error('norid');
      let res = null;
      for (let i = 0; i < 8 && !res; i++) { await sleep(1200 + i * 400); const q = await window.__helmSql('select helm.bridge_result(' + Number(rid) + ') as r'); res = q && q[0] && q[0].r; }
      if (!res) { BR.msg = 'PFLX has not answered yet. Helm tries again shortly.'; return; }
      const out = res.body && Array.isArray(res.body.results) ? res.body.results : null;
      if (res.code !== 200 || !out) { BR.msg = 'The bridge said no (' + (res.code || res.err || 'no answer') + '). Rewards stay pending.'; BR.last = Date.now(); return; }
      const by = {}; out.forEach((x) => { if (x && x.id) by[x.id] = x; });
      let ok = 0, bad = 0;
      await rxOutPut((items) => items.map((e) => {
        const x = e && by[e.id]; if (!x) return e;
        if (x.accepted) { ok++; return Object.assign({}, e, {status: 'sent', sentAt: Date.now(), awards: Number(x.awards) || 0}); }
        bad++; return Object.assign({}, e, {status: 'error', note: String(x.error || 'refused').slice(0, 80)});
      }));
      BR.sentN += ok; BR.msg = ok + ' sent to PFLX and X-Coin' + (bad ? ', ' + bad + ' refused (see the list)' : '') + '.';
    } catch (e) {
      const m = String(e && (e.message || e.code) || '');
      if (/bridge_send|does not exist|no helm bridge key/i.test(m) || (e && e.code === 'sql')) { BR.missing = true; BR.msg = 'The bridge link is not switched on yet, so rewards stay pending here.'; }
      else BR.msg = 'Could not reach PFLX. Helm tries again shortly.';
      BR.last = Date.now();
    } finally { BR.busy = false; if (RX.tab === 'rewards') dash.draw('rmrewards'); }
  };
  // the host tab sends; a class-screen tab (follow) never does
  setInterval(() => {
    if (BR.busy || SCR.follow || !CAN_EDIT || !window.__helmSql) return;
    if ((BR.missing || BR.last) && Date.now() - BR.last < (BR.missing ? 600000 : 30000)) return;
    const d = due(false); if (d.length) send(d);
  }, 5000);
  window.__brPane = (f) => {
    const old = due(true);
    f.append(el('p', 'gl-muted', BR.msg || 'Rewards and game results go to PFLX and X-Coin about 20 seconds after you push them. Undo works until then.'));
    if (old.length) {
      const r = el('div', 'gl-rm-row');
      r.append(el('span', 'gl-muted', old.length + (old.length === 1 ? ' reward' : ' rewards') + ' from before 12 Dec are still pending (maybe tests).'));
      const b = el('button', 'gl-chip', 'Send them to PFLX'); b.type = 'button'; b.disabled = BR.busy || !CAN_EDIT; b.addEventListener('click', () => send(old));
      r.append(b); f.append(r);
    }
  };
  window.__brState = () => Object.assign({}, BR);
}

// ===== Markup layer (12 Dec 2026): Helm's own pen, highlight and pins on an entry's pictures, with replies =====
// the teacher chose Helm's own tool over tldraw. Saved in PFLX Supabase (helm.markup) through the same Supabase connector:
// only the marks (strokes, pins, replies). Pictures and writing stay in school Google; x,y are 0-1 on the Drive picture.
// The pins are the annotation's marks; Save draft / Release / Save changes / Take back also save the layer with the same status.
(() => {
  const MK = {tool: 'pin', color: '#f5a524', rows: {}, asked: {}, strokes: {}, dirty: {}, msg: {}, reply: {}};
  const COLORS = [['#f5a524', 'Amber'], ['#43d69a', 'Green'], ['#6cc4ff', 'Sky'], ['#ff5c7a', 'Red'], ['#ffffff', 'White']];
  const sql = (q) => (window.__helmSql ? window.__helmSql(q) : Promise.reject(new Error('nosql')));
  const lit = (v) => (v == null || v === '' ? 'null' : "'" + String(v).replace(/'/g, "''") + "'");
  const okId = (v) => /^[A-Za-z0-9._:-]{1,80}$/.test(String(v || ''));
  const redraw = () => dash.draw('glconsole');
  // students dataset id for an entry's student (same id the PFLX link uses)
  const sidOf = (s) => {
    const d = dash.data('students'); const rows = d && d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
    const em = glStr(s.studentId).toLowerCase(), nm = glcName(em).trim().toLowerCase(), cls = glcClassOfStudent(em);
    const hit = rows.find((r) => String(r.student || '').trim().toLowerCase() === nm && (!cls || String(r.class) === String(cls)));
    return hit ? String(hit.id) : '';
  };
  const load = (id) => {
    if (MK.asked[id] || !okId(id)) return; MK.asked[id] = 1;
    sql('select helm.markup_get(array[' + lit(id) + ']::text[]) as r').then((r) => {
      const list = (r && r[0] && r[0].r) || []; const row = list.find((x) => x.sessionId === id) || null;
      MK.rows[id] = row; if (!MK.dirty[id]) MK.strokes[id] = row && row.layer && Array.isArray(row.layer.strokes) ? row.layer.strokes : [];
      redraw();
    }).catch(() => { MK.rows[id] = null; MK.msg[id] = 'The markup layer could not load (Supabase connector).'; redraw(); });
  };
  const clean = (st) => (st || []).slice(0, 200).map((k) => ({m: String(k.m), t: k.t === 'hl' ? 'hl' : 'pen', c: /^#[0-9a-f]{6}$/i.test(k.c) ? k.c : '#f5a524',
    w: k.t === 'hl' ? 14 : 3, p: (k.p || []).slice(0, 400).map((q) => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000])})).filter((k) => k.p.length > 1);
  const save = async (s, status) => {
    const id = glStr(s.id); if (!okId(id)) return;
    const a = annGet(id);
    const pins = (a.marks || []).slice(0, 12).map((m) => ({media: String(m.media), x: Number(m.x), y: Number(m.y), kind: glStr(m.kind), text: glStr(m.text).slice(0, 300)}));
    const layer = JSON.stringify({strokes: clean(MK.strokes[id]), pins}).replace(/\$mk\$/g, '');
    const cls = glcClassOfStudent(glStr(s.studentId));
    try {
      const r = await sql('select helm.markup_put(' + lit(id) + ',' + lit(sidOf(s)) + ',' + lit(/^[A-Za-z0-9._-]{1,16}$/.test(cls) ? cls : '') + ',$mk$' + layer + '$mk$::jsonb,' + lit(status) + ",'helm') as r");
      const o = r && r[0] && r[0].r;
      MK.dirty[id] = false; MK.rows[id] = Object.assign({}, MK.rows[id] || {replies: []}, {status, layer: JSON.parse(layer), releasedAt: o && o.releasedAt});
      MK.msg[id] = status === 'released' ? 'Markup released. It shows on the student’s dashboard.' : 'Markup saved as a draft.';
      if (status === 'released') sql('select helm.evidence_markup(' + lit(id) + ',null) as r').catch(() => { /* evidence is a copy; the markup itself saved */ });
    } catch (e) { MK.msg[id] = 'The markup layer did not save. Try again.'; }
    redraw();
  };
  // draw strokes as SVG over a picture
  const paint = (svg, list, media) => {
    svg.replaceChildren();
    list.forEach((k) => {
      if (k.m !== media || !k.p || k.p.length < 2) return;
      const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      pl.setAttribute('points', k.p.map((q) => (q[0] * 1000).toFixed(1) + ',' + (q[1] * 1000).toFixed(1)).join(' '));
      pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', k.c); pl.setAttribute('stroke-linecap', 'round'); pl.setAttribute('stroke-linejoin', 'round');
      pl.setAttribute('stroke-width', k.t === 'hl' ? 14 : 3); pl.setAttribute('vector-effect', 'non-scaling-stroke');
      if (k.t === 'hl') pl.setAttribute('stroke-opacity', '0.38');
      svg.append(pl);
    });
  };
  const orig = window.__glcAnn;
  window.__glcAnn = (s) => {
    const box = orig(s); const id = glStr(s.id);
    if (!okId(id)) return box;
    load(id);
    if (!MK.strokes[id]) MK.strokes[id] = [];
    const pics = annPics(s), stages = box.querySelectorAll('.glc-stage');
    // the toolbar goes above the pictures
    if (pics.length && stages.length) {
      const bar = el('div', 'gl-rm-chips glc-mk-bar'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Markup tools');
      bar.append(el('span', 'gl-rm-l', 'Tool'));
      [['pin', 'Pin'], ['pen', 'Pen'], ['hl', 'Highlight']].forEach((t) => bar.append(rxBtn(t[1], 'gl-chip', () => { MK.tool = t[0]; GLC.open = id; redraw(); }, MK.tool === t[0])));
      if (MK.tool !== 'pin') COLORS.forEach((c) => { const b = rxBtn('', 'gl-chip glc-mk-sw', () => { MK.color = c[0]; GLC.open = id; redraw(); }, MK.color === c[0]); b.style.setProperty('--sw', c[0]); b.setAttribute('aria-label', c[1] + ' ink'); b.title = c[1]; bar.append(b); });
      bar.append(rxBtn('Undo line', 'gl-chip', () => { MK.strokes[id].pop(); MK.dirty[id] = true; annTouch(id, annGet(id)); GLC.open = id; redraw(); }));
      bar.append(rxBtn('Clear lines', 'gl-chip', () => { MK.strokes[id] = []; MK.dirty[id] = true; annTouch(id, annGet(id)); GLC.open = id; redraw(); }));
      const grid = stages[0].closest('.glc-pics'); if (grid) { grid.before(bar); if (MK.tool !== 'pin') grid.before(el('p', 'gl-muted', 'Draw on a picture with your finger, pen or mouse. Lines save with the annotation.')); }
    }
    stages.forEach((stage, i) => {
      const pc = pics[i]; if (!pc) return;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 1000 1000'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'glc-mk-svg' + (MK.tool === 'pin' ? '' : ' on'));
      svg.setAttribute('aria-hidden', 'true');
      paint(svg, MK.strokes[id], pc.id); stage.append(svg);
      if (MK.tool === 'pin') return;
      stage.classList.add('glc-mk-draw');
      let cur = null;
      const pt = (ev) => { const r = stage.getBoundingClientRect(); return [Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))]; };
      svg.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (MK.strokes[id].length >= 200) return; svg.setPointerCapture(ev.pointerId); cur = {m: pc.id, t: MK.tool, c: MK.color, p: [pt(ev)]}; MK.strokes[id].push(cur); });
      svg.addEventListener('pointermove', (ev) => { if (!cur) return; const q = pt(ev), l = cur.p[cur.p.length - 1]; if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) < 0.004 || cur.p.length >= 400) return; cur.p.push(q); paint(svg, MK.strokes[id], pc.id); });
      const end = () => { if (!cur) return; if (cur.p.length < 2) MK.strokes[id].pop(); cur = null; MK.dirty[id] = true; annTouch(id, annGet(id)); paint(svg, MK.strokes[id], pc.id); };
      svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
      svg.addEventListener('click', (ev) => ev.stopPropagation());
    });
    // replies under the annotation
    const row = MK.rows[id];
    const rp = el('div', 'glc-mk-replies');
    rp.append(el('h5', 'glc-ann-h', 'Replies'));
    const reps = row && Array.isArray(row.replies) ? row.replies : [];
    if (!reps.length) rp.append(el('p', 'gl-muted', row && row.status === 'released' ? 'No replies yet. The student can reply from their dashboard.' : 'Replies open once the markup is released.'));
    else { const ul = el('ul', 'glc-mk-thread'); reps.forEach((x) => { const li = el('li', x.who === 'student' ? 'is-student' : 'is-teacher'); li.append(el('b', '', x.who === 'student' ? 'Student' : 'You'), el('span', '', ' ' + glStr(x.text)), el('small', 'gl-muted', ' ' + glWhen(x.at))); ul.append(li); }); rp.append(ul); }
    if (row) {
      const inp = el('input', 'gl-rm-in'); inp.type = 'text'; inp.maxLength = 400; inp.placeholder = 'Reply to the student'; inp.value = MK.reply[id] || ''; inp.setAttribute('aria-label', 'Reply to the student');
      inp.addEventListener('input', () => { MK.reply[id] = inp.value; });
      const send = rxBtn('Send reply', 'gl-chip', async () => {
        const t = String(MK.reply[id] || '').trim(); if (!t) return;
        try { const r = await sql('select helm.markup_reply(' + lit(id) + ",'teacher','Teacher',$mr$" + t.replace(/\$mr\$/g, '') + '$mr$) as r'); const o = r && r[0] && r[0].r; if (!o || !o.ok) throw new Error('no');
          MK.reply[id] = ''; MK.asked[id] = 0; MK.msg[id] = 'Reply sent.'; load(id); }
        catch (e) { MK.msg[id] = 'The reply did not send. Try again.'; redraw(); }
      });
      send.disabled = !CAN_EDIT; rp.append(rxRow('', inp, send));
    }
    const st = el('p', 'gl-muted glc-mk-st', (row ? (row.status === 'released' ? 'Markup layer: released.' : 'Markup layer: draft.') : 'Markup layer: not saved yet.') + (MK.dirty[id] ? ' Unsaved lines.' : '') + (MK.msg[id] ? ' ' + MK.msg[id] : ''));
    st.setAttribute('role', 'status');
    const btnRow = [...box.querySelectorAll('button')].find((b) => /^(Save draft|Save changes)$/.test(b.textContent));
    const anchor = btnRow ? btnRow.parentElement : null;
    if (anchor) anchor.before(rp, st); else box.append(rp, st);
    // save the layer with the same status when the annotation is saved
    box.querySelectorAll('button').forEach((b) => {
      const tx = b.textContent;
      const status = tx === 'Save draft' || tx === 'Take back to draft' ? 'draft' : tx === 'Press again to release' || tx === 'Save changes' ? 'released' : '';
      if (status) b.addEventListener('click', () => { save(s, status); });
    });
    return box;
  };
  window.__mkState = MK; // for tests
})();


// ===== Live poll answers + evidence for Trellis (13 Dec 2026) =====
// The Poll tool now goes to signed-in students' devices (cgame.js beam: kind 'poll'). Their answers (helm doc pollans/<id>/<player>)
// are counted here every 2 s while the poll is on screen. The class screen only ever shows counts. "Save to Trellis" writes one
// evidence row per student who answered (trellis.evidence, by learner id, no names), scored when an answer is marked correct.
(() => {
  const sql = (q) => (window.__helmSql ? window.__helmSql(q) : Promise.reject(new Error('nosql')));
  const lit = (v) => (v == null || v === '' ? 'null' : "'" + String(v).replace(/'/g, "''") + "'");
  const okCls = (c) => /^[A-Za-z0-9._-]{1,16}$/.test(String(c || ''));
  const P = RX.poll;
  window.__pollId = () => { if (!P.id) P.id = 'P' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); return P.id; };
  const roster = () => {
    const d = dash.data('students'); const rows = d && d.status === 'ok' && Array.isArray(d.data) ? d.data : [];
    return rows.filter((r) => String(r.class) === String(SCR.cls));
  };
  let sig = '', busy = false;
  const tick = async () => {
    if (busy || typeof SCR === 'undefined' || !SCR.live || SCR.off || SCR.scene !== 'poll' || !P.id || !okCls(SCR.cls)) return;
    busy = true;
    try {
      const r = await sql('select helm.poll_tally(' + lit(P.id) + ',' + lit(SCR.cls) + ') as r');
      const t = (r && r[0] && r[0].r) || {n: 0, answers: []};
      const ans = (t.answers || []).filter((x) => Number.isInteger(x.a) && x.a >= 0 && x.a < P.o.length);
      const s2 = P.id + '|' + JSON.stringify(ans);
      if (s2 === sig) return;
      sig = s2; P.ans = ans;
      P.o.forEach((o, i) => { o.p = ans.filter((x) => x.a === i).length; });
      rxSoft('poll');
      const ae = document.activeElement;
      if (!(ae && ae.closest && ae.closest('.gl-rm-in, input, textarea'))) dash.draw('rmtools');
    } catch (e) { /* connector busy; next tick */ } finally { busy = false; }
  };
  setInterval(tick, 2000);
  window.__pollTick = tick;
  window.__pollPanel = (f, P2) => {
    const box = el('div', 'rx-live');
    const ros = roster(), got = new Set((P2.ans || []).map((x) => String(x.sid)));
    const onPh = (P2.o || []).reduce((a, o) => a + (o.p || 0), 0);
    box.append(el('p', 'gl-rm-l', 'On phones'));
    if (!P2.id || SCR.scene !== 'poll') box.append(el('p', 'gl-muted', 'Show the poll on screen and students signed in to the Student app can answer on their device.'));
    else {
      const right = P2.correct >= 0 ? (P2.ans || []).filter((x) => x.a === P2.correct).length : -1;
      box.append(el('p', 'rx-live-n', onPh + ' answered' + (ros.length ? ' of ' + ros.length : '') + (right >= 0 && onPh ? ' · ' + Math.round(100 * right / onPh) + '% correct' : '')));
      const not = ros.filter((r) => !got.has(String(r.id))).map((r) => glStr(r.student).split(' ')[0]);
      if (ros.length) box.append(el('p', 'gl-muted rx-live-not', not.length ? 'Not yet: ' + not.slice(0, 30).join(', ') + (not.length > 30 ? ' and ' + (not.length - 30) + ' more' : '') : 'Everyone has answered.'));
    }
    const std = rxIn(P2.std || '', 'Standard or objective code (optional)', 40, (v) => { P2.std = v; }, 'Standard or objective code');
    const save = rxBtn('Save to Trellis', 'gl-btn', async () => {
      if (!P2.id || !onPh) { P2.msg = 'No phone answers to save yet.'; dash.draw('rmtools'); return; }
      save.disabled = true;
      try {
        const opts = JSON.stringify(P2.o.map((o) => o.t)).replace(/\$po\$/g, '');
        const r = await sql('select helm.evidence_poll(' + lit(P2.id) + ',' + lit(SCR.cls) + ',$pq$' + String(P2.q || '').replace(/\$pq\$/g, '') + '$pq$,$po$' + opts + '$po$::jsonb,' + (P2.correct >= 0 ? P2.correct : 'null') + ',' + lit((P2.std || '').trim()) + ",'helm') as r");
        const o = r && r[0] && r[0].r;
        P2.msg = o && o.ok ? 'Saved for Trellis: ' + o.rows + ' student' + (o.rows === 1 ? '' : 's') + (P2.correct >= 0 ? ', scored' : '') + '.' : 'Not saved. Try again.';
      } catch (e) { P2.msg = 'Not saved (Supabase connector).'; }
      dash.draw('rmtools');
    });
    save.disabled = !CAN_EDIT || !P2.id || !onPh;
    box.append(rxRow('Standard', std), rxRow('', save));
    if (P2.msg) box.append(el('p', 'gl-muted', P2.msg));
    f.append(box);
  };
})();
