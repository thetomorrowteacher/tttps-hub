/* Helm Open (16 Dec 2026), loaded after app.js and the other Helm scripts.
 * - First-run setup: school name, logo, colours, classes, time zone. Saved in db docs ops/school and ops/classes.
 * - Host desk card "Classes and students": class names and class lists (db doc ops/roster). Names stay in this school's Helm.
 * - Branding passes through from Trellis: a Prototype Suite sign-in carries the school name (and logo and colours once
 *   Trellis sends them); Host settings saved in Helm win over it.
 */
(function () {
  'use strict';
  var H = window.HELM_OPEN; if (!H) return;
  var esc = window.__helmOpenEsc;
  var $ = function (id) { return document.getElementById(id); };
  var mk = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var useDb = function () { return window.claude.use('db'); };
  var canEdit = function () { return window.claude.use('user').then(function (u) { return u ? u.canEdit() : false; }).catch(function () { return false; }); };

  var PRESETS = [
    ['Helm', {deep: '#05080F', navy: '#101826', red: '#3D8BFF', sky: '#7FD4FF', beam: '#FFB21E'}],
    ['Navy and red', {deep: '#061018', navy: '#0B1D33', red: '#C8102E', sky: '#4FA3E3', beam: '#FFB21E'}],
    ['Forest', {deep: '#06130D', navy: '#0E2A1C', red: '#D4A017', sky: '#5FBF8F', beam: '#FFB21E'}],
    ['Maroon and gold', {deep: '#12060A', navy: '#2B0D16', red: '#C9A227', sky: '#E07A86', beam: '#FFC94A'}],
    ['Royal', {deep: '#0B0718', navy: '#1E1440', red: '#F2C14E', sky: '#8E7CFF', beam: '#FF9F43'}],
    ['Ocean', {deep: '#04121A', navy: '#0A2A3A', red: '#FF6B4A', sky: '#3FC1C9', beam: '#FFD23F'}]
  ];

  var trellisBrand = function () { var B = window.HELM_DEF_BRAND; return B && B.from === 'trellis' ? B : null; };

  /* ---------- settings sync: ops/classes ---------- */
  var takeClasses = function (d) {
    if (!d) return;
    var changed = H.keep(d);
    if (changed) {
      var k = 'helmOpen.reloaded', n = 0; try { n = Number(sessionStorage.getItem(k) || 0); } catch (e) { n = 0; }
      if (n < 3) { try { sessionStorage.setItem(k, String(n + 1)); } catch (e) { /* ignore */ } location.reload(); }
    }
  };
  useDb().then(function (db) {
    if (!db) return;
    db.doc('ops/classes').onSnapshot(function (s) { if (s.exists) takeClasses(s.data()); }, function () {});
  }).catch(function () {});

  /* ---------- the setup sheet (first run, and "Set up Helm" later) ---------- */
  var sheet = null;
  var readLogo = function (file) {
    if (typeof scReadLogo === 'function') return scReadLogo(file);
    return Promise.reject(new Error('Logo upload is not available here.'));
  };
  var tzList = function () {
    var l = []; try { l = Intl.supportedValuesOf('timeZone'); } catch (e) { l = []; }
    if (l.indexOf(H.localTz) < 0) l.unshift(H.localTz);
    return l;
  };
  var openSetup = function (first) {
    if (sheet) { sheet.hidden = false; return; }
    var cur = (typeof SC !== 'undefined' && SC.saved) ? scClean(SC.saved) : null;
    var tb = trellisBrand();
    var D = {
      name: cur ? cur.name : (tb ? tb.name : ''),
      dept: cur ? cur.dept : '',
      short: cur ? cur.short : (tb ? tb.short : ''),
      crest: cur ? cur.crest : '',
      c: Object.assign({}, cur ? cur.c : (tb ? tb.c : PRESETS[0][1])),
      classes: H.cfg().classes && H.cfg().classes.length ? H.cfg().classes : H.defClasses,
      tz: H.cfg().tz || H.localTz
    };
    sheet = mk('div', 'ho-sheet'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'ho-sh-h');
    var card = mk('form', 'ho-sh-card'); card.noValidate = true;
    var head = mk('div', 'ho-sh-head');
    var mark = mk('img'); mark.src = 'helm-mark-white.png'; mark.alt = ''; mark.width = 40; mark.height = 45;
    var ht = mk('div'); ht.append(mk('h2', '', first ? 'Set up Helm for your class' : 'School and classes'), mk('p', 'ho-sh-sub', first ? 'Four quick things. You can change any of them later in Host desk.' : 'Changes show on every screen that has Helm open.'));
    ht.firstChild.id = 'ho-sh-h';
    head.append(mark, ht);
    if (tb) { var tag = mk('p', 'ho-sh-from', 'Name and colours came from ' + tb.name + ' in Trellis.'); head.append(tag); }
    var body = mk('div', 'ho-sh-body');
    var step = function (n, title) { var s = mk('fieldset', 'ho-step'); var lg = mk('legend'); lg.append(mk('span', 'ho-n', String(n)), document.createTextNode(title)); s.append(lg); return s; };
    var field = function (id, label, val, ph, max) {
      var f = mk('div', 'ho-f'), l = mk('label', '', label), i = mk('input'); l.htmlFor = id; i.id = id; i.type = 'text'; i.value = val || ''; i.placeholder = ph || ''; i.maxLength = max || 120; i.autocomplete = 'off';
      f.append(l, i); return {f: f, i: i};
    };
    // 1 school
    var s1 = step(1, 'Your school');
    var fn = field('ho-name', 'School or organisation', D.name, 'Like: Riverside International School');
    var fd = field('ho-dept', 'Second line (optional)', D.dept, 'Like: Design and Technology');
    var fs = field('ho-short', 'Short name (optional)', D.short, 'Like: RIS', 16);
    var row = mk('div', 'ho-row'); row.append(fd.f, fs.f);
    s1.append(fn.f, row);
    // 2 logo and colours
    var s2 = step(2, 'Logo and colours');
    var lr = mk('div', 'ho-logo');
    var pic = mk('img'); pic.alt = 'Logo preview'; pic.src = D.crest || 'helm-mark-white.png';
    var fi = mk('input'); fi.type = 'file'; fi.accept = 'image/png,image/jpeg,image/webp,image/svg+xml'; fi.id = 'ho-logo-file'; fi.className = 'ho-vh';
    var lb = mk('label', 'gl-chip', 'Upload logo'); lb.htmlFor = 'ho-logo-file';
    var ln = mk('span', 'ho-note', 'PNG with a clear background works best.');
    var lcol = mk('div', 'ho-col'); lcol.append(lb, ln);
    lr.append(pic, fi, lcol);
    var pr = mk('div', 'ho-presets'); pr.setAttribute('role', 'radiogroup'); pr.setAttribute('aria-label', 'Colour theme');
    var drawPresets = function () {
      pr.replaceChildren();
      PRESETS.forEach(function (p) {
        var on = Object.keys(p[1]).every(function (k) { return D.c[k] === p[1][k]; });
        var b = mk('button', 'ho-pre' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on ? 'true' : 'false');
        var dots = mk('span', 'ho-dots'); ['navy', 'red', 'sky', 'beam'].forEach(function (k) { var i = mk('i'); i.style.background = p[1][k]; dots.append(i); });
        b.append(dots, document.createTextNode(p[0]));
        b.addEventListener('click', function () { D.c = Object.assign({}, p[1]); drawPresets(); preview(); });
        pr.append(b);
      });
    };
    fi.addEventListener('change', function () {
      var f = fi.files && fi.files[0]; fi.value = ''; if (!f) return;
      readLogo(f).then(function (r) {
        D.crest = r.url; pic.src = r.url; ln.className = 'ho-note'; ln.textContent = 'Logo added.';
        if (r.pal && r.pal.length) {
          D.c = Object.assign({}, D.c, {red: r.pal[0], sky: r.pal[1] || D.c.sky});
          ln.textContent = 'Logo added. Accent colours now match it.'; drawPresets();
        }
        preview();
      }).catch(function (e) { ln.className = 'ho-note warn'; ln.textContent = e.message; });
    });
    drawPresets();
    s2.append(lr, pr);
    // 3 classes
    var s3 = step(3, 'Your classes');
    var cf = mk('div', 'ho-f'), cl = mk('label', '', 'One class per line, up to 12. Short names fit best on the screen.'), ct = mk('textarea');
    cl.htmlFor = 'ho-classes'; ct.id = 'ho-classes'; ct.rows = 4; ct.value = D.classes.join('\n'); ct.placeholder = 'Period 1\nPeriod 2\nGrade 7 Science';
    cf.append(cl, ct); s3.append(cf);
    // 4 time zone
    var s4 = step(4, 'Time zone');
    var tf = mk('div', 'ho-f'), tl = mk('label', '', 'Timers and session times use this.'), ts = mk('select');
    tl.htmlFor = 'ho-tz'; ts.id = 'ho-tz';
    tzList().forEach(function (z) { var o = mk('option', '', z.replace(/_/g, ' ')); o.value = z; if (z === D.tz) o.selected = true; ts.append(o); });
    tf.append(tl, ts); s4.append(tf);
    body.append(s1, s2, s3, s4);
    // live preview bar
    var pv = mk('div', 'ho-prev'); pv.setAttribute('aria-hidden', 'true');
    var preview = function () {
      D.name = fn.i.value.trim(); D.dept = fd.i.value.trim(); D.short = fs.i.value.trim();
      pv.style.setProperty('--p-navy', D.c.navy); pv.style.setProperty('--p-deep', D.c.deep); pv.style.setProperty('--p-red', D.c.red); pv.style.setProperty('--p-beam', D.c.beam);
      pv.innerHTML = '<img src="' + esc(D.crest || 'helm-mark-white.png') + '" alt=""><span><b>' + esc(D.name || 'Your school') + '</b><small>' + esc(D.dept) + '</small></span><i class="a">Start session</i><i class="b">Send to screen</i>';
    };
    [fn.i, fd.i, fs.i].forEach(function (i) { i.addEventListener('input', preview); });
    preview();
    var msg = mk('p', 'ho-msg'); msg.setAttribute('role', 'status');
    var bar = mk('div', 'ho-sh-bar');
    var later = mk('button', 'gl-chip', first ? 'Skip for now' : 'Close'); later.type = 'button';
    var save = mk('button', 'gl-btn', first ? 'Start using Helm' : 'Save'); save.type = 'submit';
    bar.append(msg, later, save);
    card.append(head, pv, body, bar);
    sheet.append(card);
    document.body.append(sheet);
    var close = function () { sheet.hidden = true; try { localStorage.setItem('helmOpen.setupSeen', '1'); } catch (e) { /* ignore */ } };
    later.addEventListener('click', close);
    sheet.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    card.addEventListener('submit', function (e) {
      e.preventDefault();
      preview();
      if (!D.name) { msg.textContent = 'Add your school or organisation name.'; fn.i.focus(); return; }
      var cls = H.clean(ct.value.split(/\n|,/));
      if (!cls.length) { msg.textContent = 'Add at least one class.'; ct.focus(); return; }
      save.disabled = true; msg.textContent = 'Saving';
      var school = scClean({name: D.name, dept: D.dept, short: D.short, crest: D.crest, c: D.c}); school.at = Date.now();
      useDb().then(function (db) {
        return Promise.all([db.doc('ops/school').set(school), db.doc('ops/classes').set({classes: cls, tz: ts.value, at: Date.now()})]);
      }).then(function () {
        SC.saved = school; SC.draft = scClean(school); scApply(school);
        try { localStorage.setItem('helmOpen.setupSeen', '1'); } catch (e2) { /* ignore */ }
        if (H.keep({classes: cls, tz: ts.value})) { location.reload(); return; }
        close(); save.disabled = false; msg.textContent = '';
        try { dash.draw('school'); } catch (e3) { /* ignore */ }
      }).catch(function () { save.disabled = false; msg.textContent = 'Could not save. Try again.'; });
    });
    setTimeout(function () { fn.i.focus(); }, 30);
  };
  window.__helmOpenSetup = openSetup;

  /* ---------- Host desk card: classes and students ---------- */
  var rosterCard = function () {
    var anchor = $('gl-school'); if (!anchor || $('ho-roster')) return;
    var sec = mk('section', 'gl-card'); sec.id = 'ho-roster'; sec.setAttribute('aria-labelledby', 'ho-roster-h');
    var h = mk('h2', '', 'Classes and students'); h.id = 'ho-roster-h';
    var p = mk('p', 'gl-muted', 'Type or paste each class list, one name per line. The picker, groups and seating use these. Names stay in this school’s Helm.');
    var tabs = mk('div', 'gl-rm-row'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Class');
    var ta = mk('textarea', 'ho-ta'); ta.rows = 8; ta.setAttribute('aria-label', 'Class list');
    var bar = mk('div', 'ho-sh-bar'), note = mk('p', 'ho-msg'); note.setAttribute('role', 'status');
    var edit = mk('button', 'gl-chip', 'School, classes and time zone'); edit.type = 'button'; edit.addEventListener('click', function () { openSetup(false); });
    var save = mk('button', 'gl-btn', 'Save class list'); save.type = 'button';
    bar.append(note, edit, save);
    sec.append(h, p, tabs, ta, bar);
    anchor.parentNode.insertBefore(sec, anchor);
    var R = {classes: {}}, cur = window.HELM_CLS()[0];
    var draw = function () {
      tabs.replaceChildren();
      window.HELM_CLS().forEach(function (c) {
        var n = (R.classes[c] || []).length;
        var b = mk('button', 'gl-chip' + (c === cur ? ' on' : ''), c + (n ? ' · ' + n : '')); b.type = 'button'; b.setAttribute('aria-pressed', c === cur ? 'true' : 'false');
        b.addEventListener('click', function () { keepText(); cur = c; draw(); });
        tabs.append(b);
      });
      ta.value = (R.classes[cur] || []).join('\n');
      ta.placeholder = 'Names for ' + cur + ', one per line';
    };
    var keepText = function () { R.classes[cur] = ta.value.split('\n').map(function (x) { return x.trim().slice(0, 60); }).filter(Boolean).slice(0, 60); };
    save.addEventListener('click', function () {
      keepText(); save.disabled = true; note.textContent = 'Saving';
      useDb().then(function (db) { return db.doc('ops/roster').set({classes: R.classes, at: Date.now()}); })
        .then(function () { note.textContent = 'Saved.'; save.disabled = false; draw(); try { dash.refresh('students'); } catch (e) { /* ignore */ } })
        .catch(function () { note.textContent = 'Could not save. Try again.'; save.disabled = false; });
    });
    useDb().then(function (db) {
      db.doc('ops/roster').onSnapshot(function (s) {
        var d = s.exists ? s.data() : null;
        R = {classes: d && d.classes && typeof d.classes === 'object' ? d.classes : {}};
        draw(); try { dash.refresh('students'); } catch (e) { /* ignore */ }
      }, function () {});
    }).catch(function () {});
    draw();
    canEdit().then(function (ok) { if (!ok) sec.hidden = true; });
  };

  /* ---------- app shell: the page in view is named on <body>, so the Class session card shows on Home only ---------- */
  var pageMark = function () {
    var on = Array.prototype.find.call(document.querySelectorAll('.gl-pages > .gl-page'), function (x) { return !x.hidden; });
    document.body.setAttribute('data-ho-page', on ? on.id.replace(/^pg-/, '') : 'home');
  };
  var watchPages = function () {
    pageMark();
    var mo = new MutationObserver(pageMark);
    document.querySelectorAll('.gl-pages > .gl-page').forEach(function (x) { mo.observe(x, {attributes: true, attributeFilter: ['hidden']}); });
  };

  /* ---------- start ---------- */
  var start = function () {
    rosterCard();
    watchPages();
    var lead = document.querySelector('.gl-hero .gl-lead'); if (lead) lead.textContent = '';
    canEdit().then(function (ok) {
      if (!ok) return;
      useDb().then(function (db) { return db.doc('ops/school').get(); }).then(function (s) {
        var seen = false; try { seen = localStorage.getItem('helmOpen.setupSeen') === '1'; } catch (e) { seen = false; }
        if (s.exists || seen || /#(remote|screen)/.test(location.hash)) return;
        // wait for Helm's opening scene to finish, so the setup sheet is the first thing the teacher can use
        var tries = 0, wait = function () { if (document.querySelector('.hi-ov') && tries++ < 40) { setTimeout(wait, 400); return; } openSetup(true); };
        setTimeout(wait, 300);
      }).catch(function () {});
    });
    var gear = document.getElementById('ho-setup-btn');
    if (gear) gear.addEventListener('click', function () { openSetup(false); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
