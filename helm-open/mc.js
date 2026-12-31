// ===== Mission Control in Helm (15 Dec 2026, thread "Connect Helm with Mission Control and PFLX") =====
// the teacher: Helm pulls what is happening in PFLX Mission Control (tasks, entries) and can approve them.
// Reads come from helm.mc_feed (PFLX Supabase): brand names and ids only, no files, no real names.
// Approve / Send back go into helm.mc_reviews; a signed-in PFLX host tab applies them with Mission Control's own
// approve code, so XC, badges, rollups, emails and automations all run the normal way.
// Also adds the agenda slide type "Mission Control task" so a task can be put on the class screen and student screens.
(() => {
  const SQL = (q) => (window.__helmSql ? window.__helmSql(q) : Promise.reject(new Error('nosql')));
  const lit = (v) => (v == null || v === '' ? 'null' : "'" + String(v).replace(/'/g, "''") + "'");
  const okId = (v) => /^[A-Za-z0-9._:-]{1,100}$/.test(String(v || ''));
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const LS = 'helmMcCohort';
  const MC = {cohorts: [], cohort: '', feed: null, busy: false, msg: '', open: {}, note: {}, sent: {}, recent: [], filter: 'waiting'};
  try { MC.cohort = localStorage.getItem(LS) || ''; } catch (e) { /* storage blocked */ }
  window.__mcState = () => MC;

  // ---------- the Helm and PFLX marks (the teacher: show the Helm logo wherever something is a Helm connection) ----------
  const marks = () => {
    const w = mk('span', 'mc-marks');
    const h = mk('img', 'mc-mark mc-mark-helm'); h.src = 'helm-mark-white.png'; h.alt = 'Helm'; h.title = 'Helm';
    const link = mk('span', 'mc-link-dot', '↔');
    const p = mk('img', 'mc-mark mc-mark-pflx'); p.src = 'pflx-mark.png'; p.alt = 'PFLX'; p.title = 'Prototype FLX Mission Control';
    w.append(h, link, p); return w;
  };

  // ---------- styles ----------
  const css = document.createElement('style');
  css.textContent = [
    '#gl-mc .mc-hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '#gl-mc .mc-hd h2{margin:0}',
    '.mc-marks{display:inline-flex;align-items:center;gap:6px;background:#0B1D33;border:1px solid rgba(110,200,255,.35);border-radius:999px;padding:4px 10px}',
    '.mc-mark{height:20px;width:auto;display:block}',
    '.mc-link-dot{color:#6cc4ff;font-size:13px;line-height:1}',
    '.mc-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.mc-bar select{font:inherit;padding:5px 8px;border-radius:8px;border:1px solid var(--color-border-line);background:var(--color-panel);color:var(--color-fg)}',
    '.mc-stats{display:flex;gap:8px;flex-wrap:wrap}',
    '.mc-stat{border:1px solid var(--color-border-line);border-radius:12px;padding:6px 12px;min-width:84px}',
    '.mc-stat b{display:block;font-size:20px}',
    '.mc-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
    '.mc-task{border:1px solid var(--color-border-line);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}',
    '.mc-task-top{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}',
    '.mc-task-title{font-weight:600}',
    '.mc-pill{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;border:1px solid var(--color-border-line);margin-right:4px}',
    '.mc-pill.wait{border-color:#f5a524;color:#f5a524}',
    '.mc-pill.ok{border-color:#43d69a;color:#43d69a}',
    '.mc-sub{border-top:1px dashed var(--color-border-line);padding-top:6px;display:flex;flex-direction:column;gap:4px}',
    '.mc-sub-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
    '.mc-sub-text{white-space:pre-wrap;word-break:break-word}',
    '.mc-sub input{font:inherit;flex:1 1 180px;min-width:120px;padding:4px 8px;border-radius:8px;border:1px solid var(--color-border-line);background:var(--color-panel);color:var(--color-fg)}',
    '.mc-queued{color:#6cc4ff;font-size:12px}',
    '.mc-recent{font-size:12px}'
  ].join('\n');
  document.head.append(css);

  // ---------- the card on the Host desk (host only) ----------
  const card = mk('section', 'gl-card'); card.id = 'gl-mc'; card.setAttribute('aria-labelledby', 'gl-mc-h');
  const hd = mk('div', 'mc-hd'); const h2 = mk('h2', '', 'Mission Control'); h2.id = 'gl-mc-h'; hd.append(marks(), h2);
  const intro = mk('p', 'gl-muted', 'Live from PFLX Mission Control: the tasks, checkpoints and projects for one cohort, and the work players handed in. Approve or send back here and PFLX applies it the same way Mission Control does (XC, badges, checkpoint rewards). Brand names only.');
  const body = mk('div'); body.id = 'gl-mc-body';
  card.append(hd, intro, body);
  const anchor = document.getElementById('gl-stuapp') || document.getElementById('gl-school');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor); else document.body.append(card);
  const hideIfViewer = () => { if (typeof CAN_EDIT !== 'undefined' && !CAN_EDIT) card.hidden = true; };
  hideIfViewer(); setTimeout(hideIfViewer, 4000);

  const fmtDue = (d) => { if (!d) return ''; const t = Date.parse(d); if (!t) return d; return new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}); };
  const ago = (d) => { const t = Date.parse(d); if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

  const draw = () => {
    const f = document.createDocumentFragment();
    const bar = mk('div', 'mc-bar');
    const sel = mk('select'); sel.id = 'gl-mc-cohort'; sel.setAttribute('aria-label', 'Cohort');
    if (!MC.cohorts.length) sel.append(new Option(MC.busy ? 'Loading cohorts…' : 'No cohorts', ''));
    MC.cohorts.forEach((c) => sel.append(new Option(c.name || c.id, c.id)));
    sel.value = MC.cohort; sel.addEventListener('change', () => { MC.cohort = sel.value; try { localStorage.setItem(LS, MC.cohort); } catch (e) {} load(); });
    const fl = mk('select'); fl.setAttribute('aria-label', 'Show');
    [['waiting', 'Waiting for review'], ['open', 'Open tasks'], ['all', 'All tasks']].forEach((o) => fl.append(new Option(o[1], o[0])));
    fl.value = MC.filter; fl.addEventListener('change', () => { MC.filter = fl.value; draw(); });
    const rf = mk('button', 'gl-chip', MC.busy ? 'Loading…' : 'Refresh'); rf.type = 'button'; rf.disabled = MC.busy; rf.addEventListener('click', () => load());
    const op = mk('a', 'gl-chip', 'Open Mission Control'); op.href = 'https://prototypeflx.com'; op.target = '_blank'; op.rel = 'noopener';
    bar.append(sel, fl, rf, op); f.append(bar);
    if (MC.msg) f.append(mk('p', 'gl-muted', MC.msg));
    const fd = MC.feed;
    if (fd) {
      const tasks = fd.tasks || [];
      const waiting = tasks.reduce((n, t) => n + ((t.subs && t.subs.waiting) || 0), 0);
      const stats = mk('div', 'mc-stats');
      [[tasks.length, 'tasks'], [waiting, 'to review'], [(fd.checkpoints || []).length, 'checkpoints'], [(fd.projects || []).length, 'projects']].forEach((s) => {
        const b = mk('div', 'mc-stat'); b.append(mk('b', '', String(s[0])), mk('span', 'gl-muted', s[1])); stats.append(b);
      });
      f.append(stats);
      const shown = tasks.filter((t) => MC.filter === 'all' ? true : MC.filter === 'open' ? !/^(approved|closed|done)$/.test(String(t.status || '')) : (t.subs && t.subs.waiting > 0));
      if (!shown.length) f.append(mk('p', 'gl-muted', MC.filter === 'waiting' ? 'Nothing is waiting for review in this cohort.' : 'No tasks for this cohort.'));
      const ul = mk('ul', 'mc-list');
      shown.slice(0, 60).forEach((t) => ul.append(taskRow(t)));
      f.append(ul);
      if (MC.recent.length) {
        const r = mk('p', 'gl-muted mc-recent');
        const ST = {pending: 'waiting for PFLX', claimed: 'being applied', done: 'applied', skipped: 'skipped', failed: 'not applied'};
        const last = MC.recent.slice(0, 5).map((x) => (x.action === 'approve' ? 'Approve' : 'Send back') + ': ' + (ST[x.state] || x.state) + (x.result && x.state !== 'done' ? ' (' + x.result + ')' : '')).join(' · ');
        r.textContent = 'Last reviews sent from Helm: ' + last;
        f.append(r);
      }
      f.append(mk('p', 'gl-muted', 'Updated ' + ago(fd.at) + '. Reviews are applied when a PFLX host has Mission Control open.'));
    }
    body.replaceChildren(f);
  };

  const taskRow = (t) => {
    const li = mk('li', 'mc-task');
    const top = mk('div', 'mc-task-top');
    const left = mk('div');
    left.append(mk('div', 'mc-task-title', t.title || 'Task'));
    const meta = mk('div', 'gl-muted');
    if (t.due) meta.append(mk('span', 'mc-pill', 'Due ' + fmtDue(t.due)));
    if (t.xc) meta.append(mk('span', 'mc-pill', t.xc + ' XC'));
    if (t.badges) meta.append(mk('span', 'mc-pill', t.badges + (t.badges === 1 ? ' badge' : ' badges')));
    const s = t.subs || {};
    if (s.waiting) meta.append(mk('span', 'mc-pill wait', s.waiting + ' to review'));
    if (s.approved) meta.append(mk('span', 'mc-pill ok', s.approved + ' approved'));
    left.append(meta);
    const btns = mk('div', 'mc-bar');
    const launch = mk('button', 'gl-chip', 'Add to agenda'); launch.type = 'button'; launch.title = 'Adds a Mission Control task slide to the open session';
    launch.addEventListener('click', () => addToAgenda(t, launch));
    btns.append(launch);
    if (s.waiting) {
      const tg = mk('button', 'gl-chip', MC.open[t.id] ? 'Hide work' : 'Review work'); tg.type = 'button';
      tg.addEventListener('click', () => { MC.open[t.id] = !MC.open[t.id]; draw(); });
      btns.append(tg);
    }
    top.append(left, btns); li.append(top);
    if (MC.open[t.id]) (t.waiting || []).forEach((w) => li.append(subRow(t, w)));
    return li;
  };

  const subRow = (t, w) => {
    const key = t.id + '|' + w.playerId;
    const box = mk('div', 'mc-sub');
    const row = mk('div', 'mc-sub-row');
    row.append(mk('b', '', '@' + (w.brand || 'player')), mk('span', 'gl-muted', ago(w.at)));
    if (w.link) { const a = mk('a', 'gl-chip', 'Open link'); a.href = w.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a); }
    if (w.file) row.append(mk('span', 'gl-muted', 'File attached (open it in Mission Control)'));
    box.append(row);
    if (w.text) box.append(mk('div', 'mc-sub-text', w.text));
    const sent = MC.sent[key] || (w.queued ? 'queued' : '');
    if (sent) { box.append(mk('div', 'mc-queued', sent === 'queued' ? 'Sent to PFLX. Mission Control applies it when a host has it open.' : sent)); return box; }
    const act = mk('div', 'mc-sub-row');
    const note = mk('input'); note.type = 'text'; note.maxLength = 300; note.placeholder = 'Note to the player (needed to send back)'; note.value = MC.note[key] || '';
    note.addEventListener('input', () => { MC.note[key] = note.value; });
    const ap = mk('button', 'gl-btn', 'Approve'); ap.type = 'button';
    const rj = mk('button', 'gl-chip', 'Send back'); rj.type = 'button';
    ap.addEventListener('click', () => review(t, w, 'approve', note.value, [ap, rj]));
    rj.addEventListener('click', () => { if (!note.value.trim()) { note.focus(); note.placeholder = 'Write a short note first'; return; } review(t, w, 'reject', note.value, [ap, rj]); });
    act.append(note, ap, rj); box.append(act);
    return box;
  };

  const review = async (t, w, action, note, btns) => {
    if (!okId(t.id) || !okId(w.playerId)) return;
    btns.forEach((b) => { b.disabled = true; });
    const key = t.id + '|' + w.playerId;
    try {
      await SQL('select helm.mc_review_put(' + lit(t.id) + ',' + lit(w.playerId) + ',' + lit(action) + ',' + lit((note || '').slice(0, 300)) + ",'helm') as r");
      MC.sent[key] = 'queued';
      if (typeof uiSfx === 'function') { try { uiSfx('ok'); } catch (e) { /* sound off */ } }
    } catch (e) {
      MC.sent[key] = ''; MC.msg = 'That review was not sent (Supabase connector). Try again.';
      btns.forEach((b) => { b.disabled = false; });
    }
    draw(); recent();
  };

  const addToAgenda = (t, btn) => {
    if (typeof AG === 'undefined' || typeof agClean !== 'function') return;
    const s = agClean({kind: 'mctask', title: String(t.title || 'Mission Control task').slice(0, 80),
      text: String(t.desc || '').replace(/\s+/g, ' ').slice(0, 200), min: 0});
    if (!s) return;
    AG.slides.push(s);
    if (typeof agChanged === 'function') agChanged();
    btn.textContent = 'Added'; setTimeout(() => { btn.textContent = 'Add to agenda'; }, 1800);
  };

  const recent = () => SQL('select helm.mc_reviews_recent(10) as r').then((r) => { MC.recent = (r && r[0] && r[0].r) || []; draw(); }).catch(() => {});

  const load = async () => {
    if (MC.busy) return; MC.busy = true; MC.msg = ''; draw();
    try {
      if (!MC.cohorts.length) {
        const r = await SQL('select helm.mc_cohorts() as r');
        MC.cohorts = (r && r[0] && r[0].r) || [];
        if (!MC.cohorts.some((c) => c.id === MC.cohort)) MC.cohort = (MC.cohorts.find((c) => /seasonpass/i.test(c.id)) || MC.cohorts[0] || {}).id || '';
      }
      if (MC.cohort) {
        const r = await SQL('select helm.mc_feed(' + lit(MC.cohort) + ') as r');
        MC.feed = (r && r[0] && r[0].r) || null;
        MC.sent = {};
      }
    } catch (e) {
      MC.msg = e && e.code === 'nomcp' ? 'Mission Control needs the Supabase connector, which this view does not have.' : 'Mission Control could not load right now.';
    } finally { MC.busy = false; }
    draw(); recent();
  };
  window.__mcLoad = load;

  // ---------- agenda slide type: "Mission Control task" ----------
  if (typeof AG_KINDS !== 'undefined' && !AG_KINDS.mctask) {
    AG_KINDS.mctask = {name: 'Mission Control task', f: ['title', 'text', 'min', 'mc'], timed: 1};
    const kindSel = document.getElementById('ag-kind');
    if (kindSel && !kindSel.querySelector('option[value="mctask"]')) {
      const o = new Option('Mission Control task (from PFLX, with optional timer)', 'mctask');
      const before = kindSel.querySelector('option[value="scene"]');
      kindSel.insertBefore(o, before || null);
    }
    // a picker row under the slide form, shown only for this type: fills the title and text from the feed
    const titleRow = document.querySelector('[data-agf="title"]');
    if (titleRow && titleRow.parentNode) {
      const row = mk('div', 'gl-ag-f'); row.dataset.agf = 'mc'; row.hidden = true;
      const lb = mk('label', '', 'Task from Mission Control'); lb.setAttribute('for', 'ag-mc-pick');
      const pick = mk('select'); pick.id = 'ag-mc-pick';
      const fill = () => {
        const tasks = (MC.feed && MC.feed.tasks) || [];
        pick.replaceChildren(new Option(tasks.length ? 'Pick a task…' : 'Open Mission Control on the Host desk to list tasks', ''));
        tasks.forEach((t) => pick.append(new Option(t.title, t.id)));
      };
      pick.addEventListener('focus', fill);
      pick.addEventListener('change', () => {
        const t = ((MC.feed && MC.feed.tasks) || []).find((x) => x.id === pick.value); if (!t) return;
        const ti = document.getElementById('ag-title'), tx = document.getElementById('ag-text');
        if (ti) ti.value = String(t.title || '').slice(0, 80);
        if (tx) tx.value = String(t.desc || '').replace(/\s+/g, ' ').slice(0, 200);
      });
      fill(); row.append(lb, pick); titleRow.parentNode.insertBefore(row, titleRow);
    }
  }

  draw();
  // load once the page has settled (the Supabase connector answers after the runtime is up)
  setTimeout(() => { if (!card.hidden) load(); }, 2500);
  // keep the review counts fresh while the Host desk is open
  setInterval(() => { if (!document.hidden && !card.hidden && card.offsetParent && !MC.busy) load(); }, 90000);
})();
