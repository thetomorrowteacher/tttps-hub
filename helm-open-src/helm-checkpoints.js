/* Helm projects and checkpoints (1 Jan 2027): the school's own map, lined up with PFLX Mission Control and passed to Trellis.
 * Host desk card "Projects and checkpoints":
 * - Class results: pick a class and a checkpoint. Each student's approved Mission Control work is shown next to a level,
 *   1 to 4. The teacher sets the levels and sends them to Trellis. Nothing is graded or sent by itself.
 * - Project map (school admins): projects and their checkpoints. Each checkpoint keeps the number grades refer to and links to
 *   its Mission Control project, checkpoint and tasks, and to the standards Trellis files it under. Checkpoints can be
 *   brought in from the Activity Guide.
 * - Storage: the map is in the school's Trellis setup (school/setup/checkpoints), through trellis-school /v1/rpc cp_*.
 *   Levels go straight to Trellis; Helm keeps none and sends seat ids only, never names.
 * - Helm and PFLX checkpoints share the same windows: Helm shows the number, PFLX the Greek letter (the linked Mission Control
 *   checkpoint's name). The checkpoint whose dates hold today is chosen first. PFLX is optional: numbers work without it.
 * - Work Trellis already counts from Mission Control gets no second level from Helm.
 * Generic: no school data. Loads after helm-open.js and app.js. window.__helmCheckpoints() gives the map to other Helm scripts.
 */
(function () {
  'use strict';
  var H = window.HELM_OPEN; if (!H || !H.api || window.__helmCheckpoints) return;
  var $ = function (id) { return document.getElementById(id); };
  var mk = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var rpc = function (fn, args) { return H.api('/v1/rpc', {fn: fn, args: args || []}).then(function (j) { return j.r; }); };
  var S = {st: null, busy: false, err: '', view: 'class', cls: '', cp: '', rows: null, lv: {}, msg: '', draft: null, rm: '', seq: 0};
  window.__helmCheckpoints = function () { return S.st ? S.st.map : null; };
  var say = function (e) {
    if (e && e.code === 'signin') return 'Sign in again, then try once more.';
    var m = String(e && e.message || '');
    return m === 'unknown_fn' ? 'Projects and checkpoints are not switched on for this Helm yet.' : /[a-z] [a-z].*\.$/i.test(m) ? m : 'That did not work. Try again.';
  };

  var css = mk('style');
  css.textContent = [
    '#ho-cps .cp-body{display:flex;flex-direction:column;gap:12px;margin-top:10px}',
    '#ho-cps .cp-body>p{margin:0}',
    '#ho-cps .ho-f input{min-height:44px}',
    '#ho-cps .cp-lv .gl-chip:disabled{opacity:.35;cursor:default}',
    '#ho-cps .cp-tbl{width:100%;border-collapse:collapse}',
    '#ho-cps .cp-tbl th{text-align:left;font-size:13px;font-weight:600;color:#B6C7D6;padding:6px 10px 6px 0}',
    '#ho-cps .cp-tbl td{border-top:1px solid rgba(255,255,255,.1);padding:8px 10px 8px 0;vertical-align:middle}',
    '#ho-cps .cp-lv{display:flex;gap:6px}',
    '#ho-cps .cp-lv .gl-chip{min-width:40px;min-height:40px;justify-content:center;text-align:center}',
    '#ho-cps .cp-pick{max-width:520px}',
    '#ho-cps .cp-one{border-top:1px solid rgba(255,255,255,.1);padding-top:12px;display:flex;flex-direction:column;gap:10px}',
    '#ho-cps .cp-num{flex:0 0 96px}',
    '#ho-cps .cp-tasks{display:flex;flex-direction:column;gap:6px;font-size:14px}',
    '#ho-cps .cp-tasks label{display:flex;gap:8px;align-items:center;min-height:28px}',
    '#ho-cps .cp-tasks input{width:18px;height:18px;flex:0 0 auto}',
    '#ho-cps input[readonly]{opacity:.7}',
    '@media (max-width:760px){#ho-cps .cp-tbl thead{display:none}#ho-cps .cp-tbl tr{display:grid;grid-template-columns:1fr auto;border-top:1px solid rgba(255,255,255,.1);padding:8px 0}',
    '#ho-cps .cp-tbl td{border:0;padding:2px 0}#ho-cps .cp-tbl td:last-child{grid-column:1/-1}}'
  ].join('\n');
  document.head.append(css);

  /* ---------- small builders ---------- */
  var chip = function (text, on, fn) {
    var b = mk('button', 'gl-chip' + (on ? ' on' : ''), text); b.type = 'button';
    if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.addEventListener('click', fn); return b;
  };
  var nId = 0;
  var field = function (label, input, cls) {
    var f = mk('div', 'ho-f' + (cls ? ' ' + cls : '')), l = mk('label', '', label); input.id = 'ho-cp-' + (++nId); l.htmlFor = input.id; f.append(l, input); return f;
  };
  var text = function (val, max, ph, fn) {
    var i = mk('input'); i.type = 'text'; i.value = val || ''; i.maxLength = max; i.placeholder = ph || ''; i.autocomplete = 'off';
    i.addEventListener('input', function () { fn(i.value); }); return i;
  };
  var select = function (opts, val, fn) {
    var s = mk('select');
    opts.forEach(function (o) { var x = mk('option', '', o[1]); x.value = o[0]; s.append(x); });
    if (val && !opts.some(function (o) { return o[0] === val; })) { var g = mk('option', '', 'No longer in Mission Control'); g.value = val; s.append(g); }
    s.value = val || ''; s.addEventListener('change', function () { fn(s.value); }); return s;
  };
  var day = function (d) { var t = Date.parse(d || ''); return t ? new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}) : ''; };
  var find = function (id) {
    var out = null;
    S.st.map.projects.forEach(function (p) { p.cps.forEach(function (c) { if (c.id === id) out = {p: p, c: c}; }); });
    return out;
  };
  var nameOf = function (kind, id) { var r = S.st.mc[kind].filter(function (x) { return x.id === id; })[0]; return r ? r.name : ''; };
  var students = function (cls) {
    var r = []; try { r = typeof rowsOf === 'function' ? rowsOf('students') || [] : []; } catch (e) { r = []; }
    return r.filter(function (x) { return x['class'] === cls && x.id; });
  };

  /* ---------- class results ---------- */
  var today = function () { // the number whose two weeks we are in
    var d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), id = '';
    S.st.map.projects.forEach(function (p) { p.cps.forEach(function (c) { if (!id && c.start && c.end && c.start <= t && t <= c.end) id = c.id; }); });
    return id;
  };
  var idsOf = function () { return students(S.cls).map(function (x) { return x.id; }).join(); };
  var loadClass = function () {
    var q = ++S.seq; S.rows = null; S.lv = {};
    if (!S.cp) { draw(); return; }
    S.ids = idsOf(); draw();
    rpc('cp_class', [S.cp, students(S.cls).map(function (x) { return x.id; })]).then(function (r) { if (q === S.seq) { S.rows = r; draw(); } })
      .catch(function (e) { if (q === S.seq) { S.msg = say(e); draw(); } });
  };
  var classView = function (box) {
    var map = S.st.map, list = [];
    map.projects.forEach(function (p) { p.cps.forEach(function (c) { list.push(c.id); }); });
    if (!list.length) { box.append(mk('p', 'gl-muted', S.st.admin ? 'No checkpoints yet. Open Project map to add them.' : 'No checkpoints yet. A school admin adds them in the project map.')); return; }
    var tabs = mk('div', 'gl-rm-row'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Class');
    window.HELM_CLS().forEach(function (c) { tabs.append(chip(c, c === S.cls, function () { S.cls = c; S.msg = ''; loadClass(); })); });
    var sel = mk('select'), none = mk('option', '', 'Choose a checkpoint'); none.value = ''; sel.append(none);
    map.projects.forEach(function (p) {
      if (!p.cps.length) return;
      var g = mk('optgroup'); g.label = p.name;
      p.cps.forEach(function (c) { var o = mk('option', '', c.id + (c.title ? ' · ' + c.title : '')); o.value = c.id; g.append(o); });
      sel.append(g);
    });
    sel.value = S.cp; sel.addEventListener('change', function () { S.cp = sel.value; S.msg = ''; loadClass(); });
    box.append(tabs, field('Checkpoint', sel, 'cp-pick'));
    var F = S.cp ? find(S.cp) : null; if (!F) return;
    var mcp = F.c.mc.cp ? nameOf('checkpoints', F.c.mc.cp) : '';
    box.append(mk('p', 'gl-muted', [F.c.phase, [day(F.c.start), day(F.c.end)].filter(Boolean).join(' to '), F.c.type === 'summative' ? 'Summative' : 'Formative', F.c.std.length ? 'Standards: ' + F.c.std.join(', ') : 'No standard yet',
      mcp ? 'PFLX: ' + mcp : ''].filter(Boolean).join(' · ')));
    var st = students(S.cls);
    if (!st.length) { box.append(mk('p', 'gl-muted', 'No class list for ' + S.cls + ' yet.')); return; }
    if (!S.rows) { if (!S.msg) box.append(mk('p', 'gl-muted', 'Loading ' + S.cls)); return; }
    var n = S.rows.tasks, t = mk('table', 'cp-tbl'), hd = mk('thead'), hr = mk('tr'), tb = mk('tbody');
    ['Student', 'Mission Control', 'Level'].forEach(function (x) { var th = mk('th', '', x); th.scope = 'col'; hr.append(th); });
    hd.append(hr); t.append(hd, tb);
    st.forEach(function (x) {
      var r = S.rows.seats[x.id], tr = mk('tr');
      tr.append(mk('td', '', x.student));
      tr.append(mk('td', 'gl-muted', !r ? 'Not linked in Trellis' : r.auto ? 'Trellis counts this from Mission Control' : !n ? 'No tasks linked' : r.done + ' of ' + n + ' approved' + (r.waiting ? ', ' + r.waiting + ' to review' : '')));
      var td = mk('td'), lv = mk('div', 'cp-lv'); lv.setAttribute('role', 'group'); lv.setAttribute('aria-label', 'Level for ' + x.student);
      [1, 2, 3, 4].forEach(function (k) {
        var b = chip(String(k), r ? (S.lv[x.id] || r.lvl) === k : false, function () {
          S.lv[x.id] = k; if (r.lvl === k) delete S.lv[x.id]; S.msg = '';
          lv.querySelectorAll('button').forEach(function (y, i) { var on = i + 1 === k; y.classList.toggle('on', on); y.setAttribute('aria-pressed', on ? 'true' : 'false'); });
          foot();
        });
        b.setAttribute('aria-label', 'Level ' + k); b.disabled = !r || r.auto; lv.append(b);
      });
      td.append(lv); tr.append(td); tb.append(tr);
    });
    box.append(t);
    var bar = mk('div', 'ho-sh-bar'), note = mk('p', 'ho-msg'); note.setAttribute('role', 'status');
    var full = st.filter(function (x) { var r = S.rows.seats[x.id]; return r && !r.auto && n && r.done >= n && !r.lvl && !S.lv[x.id]; });
    var fill = chip('Set level 3 for finished work', null, function () { full.forEach(function (x) { S.lv[x.id] = 3; }); S.msg = ''; draw(); });
    fill.title = 'For students with every linked task approved and no level yet'; fill.hidden = !full.length;
    var go = mk('button', 'gl-btn', 'Send to Trellis'); go.type = 'button';
    var foot = function () {
      var k = Object.keys(S.lv).length;
      go.disabled = S.busy || !k || !S.st.on || !F.c.std.length;
      note.textContent = S.msg || (!S.st.on ? 'Trellis is not taking results from Helm yet. A school admin turns Helm on in Trellis.'
        : !F.c.std.length ? 'Add a standard to ' + F.c.id + ' in the project map to send results.'
          : k ? k + (k === 1 ? ' new level' : ' new levels') + ' to send.' : 'Choose levels, then send them.');
    };
    go.addEventListener('click', function () {
      var rows = Object.keys(S.lv).map(function (id) { return {seat: id, lvl: S.lv[id]}; }), q = S.seq;
      S.busy = true; S.msg = 'Sending'; foot();
      rpc('cp_send', [S.cp, S.cls, rows]).then(function (r) {
        S.busy = false; if (q !== S.seq) return;
        rows.forEach(function (x) { if (r.unlinked.indexOf(x.seat) < 0) { S.rows.seats[x.seat].lvl = x.lvl; delete S.lv[x.seat]; } });
        S.msg = r.sent + (r.sent === 1 ? ' level is' : ' levels are') + ' in Trellis.' + (r.unlinked.length ? ' ' + r.unlinked.length + ' could not be sent: not linked in Trellis.' : '');
        draw();
      }).catch(function (e) { S.busy = false; if (q !== S.seq) return; S.msg = say(e); foot(); });
    });
    bar.append(note, fill, go); box.append(bar); foot();
  };

  /* ---------- project map (admins) ---------- */
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  var freshId = function () { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); };
  var blankCp = function () { return {id: '', title: '', phase: '', start: '', end: '', type: 'formative', std: [], mc: {cp: '', tasks: []}, fresh: true}; };
  var remove = function (key, label, fn) { // two taps, because a number that grades use should stay
    return chip(S.rm === key ? 'Tap again to remove ' + label : 'Remove ' + label, null, function () { if (S.rm === key) { S.rm = ''; fn(); } else S.rm = key; draw(); });
  };
  var cpRow = function (p, c, i) {
    var mc = S.st.mc, one = mk('div', 'cp-one'), r1 = mk('div', 'ho-row'), r2 = mk('div', 'ho-row');
    var num = text(c.id, 24, 'CP1', function (v) { c.id = v.trim(); }); num.readOnly = !c.fresh;
    if (!c.fresh) num.title = 'Saved numbers stay the same, because grades refer to them.';
    var kind = select([['formative', 'Formative'], ['summative', 'Summative']], c.type, function (v) { c.type = v; });
    r1.append(field('Number', num, 'cp-num'), field('Title', text(c.title, 120, '', function (v) { c.title = v; })), field('Phase', text(c.phase, 80, '', function (v) { c.phase = v; })));
    var date = function (k) { var i = mk('input'); i.type = 'date'; i.value = c[k] || ''; i.addEventListener('change', function () { c[k] = i.value; }); return i; };
    r2.append(field('Starts', date('start')), field('Ends', date('end')), field('Type', kind), field('Standards, with commas', text(c.std.join(', '), 400, '', function (v) { c.std = v.split(',').map(function (x) { return x.trim(); }).filter(Boolean); })));
    if (S.st.linked) r2.append(field('Mission Control checkpoint', select([['', 'None']].concat(mc.checkpoints.map(function (x) { return [x.id, x.name + (day(x.start) ? ', from ' + day(x.start) : '')]; })), c.mc.cp, function (v) { c.mc.cp = v; draw(); })));
    one.append(r1, r2);
    var ts = mc.tasks.filter(function (t) { return c.mc.tasks.indexOf(t.id) >= 0 || (p.mc && t.project === p.mc); });
    if (ts.length) {
      var d = mk('details'), sm = mk('summary', '', 'Mission Control tasks · ' + (c.mc.tasks.length || (c.mc.cp ? 'all from its checkpoint' : 'none'))), l = mk('div', 'cp-tasks');
      d.open = S.open === p.id + i; d.addEventListener('toggle', function () { if (d.open) S.open = p.id + i; else if (S.open === p.id + i) S.open = ''; });
      ts.forEach(function (t) {
        var lb = mk('label'), x = mk('input'); x.type = 'checkbox'; x.checked = c.mc.tasks.indexOf(t.id) >= 0;
        x.addEventListener('change', function () {
          c.mc.tasks = c.mc.tasks.filter(function (y) { return y !== t.id; }).concat(x.checked ? [t.id] : []);
          sm.textContent = 'Mission Control tasks · ' + (c.mc.tasks.length || (c.mc.cp ? 'all from its checkpoint' : 'none'));
        });
        lb.append(x, document.createTextNode(t.name)); l.append(lb);
      });
      d.append(sm, l); one.append(d);
    }
    var rr = mk('div', 'gl-rm-row'); rr.append(remove(p.id + ':' + i, c.id || 'this checkpoint', function () { p.cps.splice(i, 1); })); one.append(rr);
    return one;
  };
  var fromGuide = function (p) {
    fetch('guide/data.json').then(function (r) { return r.json(); }).then(function (g) {
      if (!g || g.format !== 'helm.guide.v1' || (g.source || {}).kind === 'sample') { S.msg = 'This Helm still has the sample Activity Guide, so there is nothing to bring in.'; draw(); return; }
      var have = {}, n = 0; S.draft.projects.forEach(function (q) { q.cps.forEach(function (c) { have[c.id.toLowerCase()] = 1; }); });
      (g.checkpoints || []).forEach(function (c) {
        if (!c.id || have[String(c.id).toLowerCase()]) return;
        var b = blankCp(); b.id = String(c.id); b.title = String(c.name || ''); b.phase = String(c.phase || ''); p.cps.push(b); n += 1;
      });
      S.msg = n ? n + (n === 1 ? ' checkpoint' : ' checkpoints') + ' added from the Activity Guide. Save to keep them.' : 'Every checkpoint in the Activity Guide is already here.'; draw();
    }).catch(function () { S.msg = 'Could not open the Activity Guide. Try again.'; draw(); });
  };
  var mapView = function (box) {
    if (!S.draft) S.draft = copy(S.st.map);
    var D = S.draft, mc = S.st.mc;
    if (!S.st.linked) box.append(mk('p', 'gl-muted', 'This school is not linked to a PFLX organization yet, so there is no Mission Control to line up with. The map still works without it.'));
    D.projects.forEach(function (p, pi) {
      var s = mk('fieldset', 'ho-step'), r = mk('div', 'ho-row'); s.append(mk('legend', '', p.name || 'New project'));
      r.append(field('Project', text(p.name, 120, '', function (v) { p.name = v; })));
      if (S.st.linked) r.append(field('Mission Control project', select([['', 'None']].concat(mc.projects.map(function (x) { return [x.id, x.name]; })), p.mc, function (v) { p.mc = v; draw(); })));
      s.append(r);
      p.cps.forEach(function (c, i) { s.append(cpRow(p, c, i)); });
      var b = mk('div', 'gl-rm-row');
      b.append(chip('Add a checkpoint', null, function () { p.cps.push(blankCp()); draw(); }), chip('Bring in the Activity Guide', null, function () { fromGuide(p); }),
        remove(p.id, p.name || 'this project', function () { D.projects.splice(pi, 1); }));
      s.append(b); box.append(s);
    });
    var bar = mk('div', 'ho-sh-bar'), note = mk('p', 'ho-msg', S.msg); note.setAttribute('role', 'status');
    var save = mk('button', 'gl-btn', 'Save project map'); save.type = 'button'; save.disabled = S.busy;
    save.addEventListener('click', function () {
      S.busy = true; save.disabled = true; note.textContent = 'Saving';
      rpc('cp_put', [D, S.st.at]).then(function (r) { S.busy = false; S.st.map = r.map; S.st.at = r.at; S.draft = null; if (!find(S.cp)) S.cp = ''; S.rows = null; S.msg = 'Saved.'; draw(); })
        .catch(function (e) { S.busy = false; save.disabled = false; S.msg = note.textContent = say(e); });
    });
    bar.append(note, chip('Add a project', null, function () { D.projects.push({id: freshId(), name: '', mc: '', cps: []}); draw(); }), save); box.append(bar);
  };

  /* ---------- the card ---------- */
  var body = null;
  var draw = function () {
    if (!body) return;
    var f = document.createDocumentFragment();
    if (!S.st) f.append(mk('p', 'gl-muted', S.err || 'Loading projects and checkpoints'));
    else {
      if (S.st.admin) {
        var v = mk('div', 'gl-rm-row'); v.setAttribute('role', 'group'); v.setAttribute('aria-label', 'View');
        v.append(chip('Class results', S.view === 'class', function () { S.view = 'class'; S.msg = ''; if (S.cp && !S.rows) loadClass(); else draw(); }),
          chip('Project map', S.view === 'map', function () { S.view = 'map'; S.msg = ''; draw(); }));
        f.append(v);
      }
      if (S.view === 'map') mapView(f);
      else { classView(f); if (S.msg && S.cp && !S.rows) { var m = mk('p', 'ho-msg', S.msg); m.setAttribute('role', 'status'); f.append(m); } }
    }
    body.replaceChildren(f);
  };
  var load = function () {
    rpc('cp_state').then(function (r) { S.st = r; S.cls = S.cls || window.HELM_CLS()[0] || ''; S.cp = S.cp || today(); if (S.cp) loadClass(); else draw(); }).catch(function (e) { S.err = say(e); draw(); });
  };
  var start = function () {
    var anchor = $('ho-devices') || $('ho-roster') || $('gl-school'); if (!anchor || $('ho-cps')) return;
    var sec = mk('section', 'gl-card'); sec.id = 'ho-cps'; sec.setAttribute('aria-labelledby', 'ho-cps-h');
    var h = mk('h2', '', 'Projects and checkpoints'); h.id = 'ho-cps-h';
    sec.append(h, mk('p', 'gl-muted', H.signedIn() ? 'Your projects and checkpoints, lined up with PFLX Mission Control. Set a level for each student and send it to Trellis.'
      : 'Sign in with your Prototype Suite account to line up projects and checkpoints with Mission Control and send results to Trellis.'));
    anchor.parentNode.insertBefore(sec, anchor);
    window.claude.use('user').then(function (u) { return u ? u.canEdit() : false; }).then(function (ok) { if (!ok) sec.hidden = true; }).catch(function () { sec.hidden = true; });
    if (!H.signedIn()) return;
    body = mk('div', 'cp-body'); sec.append(body); draw();
    // ask the server only when a teacher opens the page with this card
    var io = new IntersectionObserver(function (x) { if (x.some(function (y) { return y.isIntersecting; })) { io.disconnect(); load(); } });
    io.observe(sec);
    // class lists can load after the card, or change while it is open
    setInterval(function () { if (S.st && S.view === 'class' && S.cp && !S.busy && !Object.keys(S.lv).length && !sec.closest('[hidden]') && idsOf() !== S.ids) loadClass(); }, 2000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
