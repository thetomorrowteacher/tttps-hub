// Helm Guide v1: game-style checkpoint guide (quest pop-up, Next marker, XP, ? button with 6 ways in, 3-level hints)
// Data: guide/data.json (format helm.guide.v1). Remote hook: window.__helmGuide (ops/guide) + window.__helmGuideSend.
(() => {
  'use strict';
  const root = document.getElementById('gd-root');
  const stage = document.getElementById('gl-proj');
  if (!root) return;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (m) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[m]));
  const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
  const safeImg = (u) => (typeof u === 'string' && /^guide\/[\w.-]+\.(jpg|png|webp)$/.test(u) ? u : '');
  const KEY = 'helmGuideV1';
  let G = null;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const saved = load();
  const ST = {cp: '', open: -1, more: -1, pop: null, hint: 0, coach: false, toast: '', term: '', big: false,
    done: saved.done || {}, ticks: saved.ticks || {}, xp: Number(saved.xp) || 0, seen: saved.seen || {}};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({done: ST.done, ticks: ST.ticks, xp: ST.xp, seen: ST.seen})); } catch (e) { /* private window */ } };
  const GD = () => window.__helmGuide || {open: false, cp: 'CP12', step: 0, dest: 'screen'};
  const send = (o) => { if (typeof window.__helmGuideSend === 'function') window.__helmGuideSend(o); };

  const cpById = (id) => (G ? G.checkpoints.find((c) => c.id === id) : null);
  const steps = (c) => {
    if (!c) return [];
    if (c.steps) return c.steps;
    const r = cpById(c.ref); const n = c.id.replace('CP', '');
    return (r && r.steps ? r.steps : []).map((s) => Object.assign({}, s, {
      title: String(s.title).replace(/Checkpoint \d+/, 'Checkpoint ' + n),
      text: String(s.text).replace(/\b(to|on) Checkpoint \d+/g, '$1 Checkpoint ' + n),
    }));
  };
  const cur = () => cpById(ST.cp) || (G && G.checkpoints[G.checkpoints.length - 1]);
  const isDone = (c, i) => !!ST.done[c.id + ':' + i];
  const nextI = (c) => steps(c).findIndex((s, i) => !isDone(c, i));
  const target = () => { const c = cur(), ss = steps(c); const i = ST.open >= 0 ? ST.open : Math.max(0, nextI(c)); return [ss[i] || ss[0], i]; };
  window.__helmGuideMax = (id) => Math.max(0, steps(cpById(id)).length - 1);

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dueTxt = (c) => { const m = c && /^(\d{4})-(\d\d)-(\d\d)$/.exec(c.due || ''); if (!m) return ''; const t = new Date(+m[1], +m[2] - 1, +m[3]); return 'Due ' + DAY[t.getDay()] + ' ' + t.getDate() + ' ' + MON[t.getMonth()]; };
  const myCls = () => { try { const q = new URLSearchParams(location.search).get('cls'); if (q) return q; return (window.dash && window.dash.params && window.dash.params().pjClass) || ''; } catch (e) { return ''; } };
  const qUrl = (x) => safeUrl((x.go && x.go[myCls()]) || (x.urls && x.urls[myCls()]) || x.url);
  const qPost = (x) => safeUrl(x.urls && x.urls[myCls()]);
  const qCode = (x) => { const m = /codehs\.com\/go\/([A-Za-z0-9]+)/.exec((x.go && x.go[myCls()]) || ''); return m ? m[1] : ''; };
  const qTile = (x) => { const u = qUrl(x), t = (x.titles && x.titles[myCls()]) || x.line, c = qCode(x), p = qPost(x);
    const inner = `<span>${esc(x.icon)}</span><b>${esc(x.name)}</b><small>${esc(t)}</small>${c ? `<small class="gd-sqc">Class code ${esc(c)}</small>` : ''}`;
    if (!u) return `<div class="gd-sqi">${inner}</div>`;
    return `<div class="gd-sqw"><a class="gd-sqi go" href="${esc(u)}" target="_blank" rel="noopener">${inner}<em>▶ Start</em></a>${p && p !== u ? `<a class="gd-sqp" href="${esc(p)}" target="_blank" rel="noopener">Turn in on Classroom ↗</a>` : ''}</div>`; };
  const SQ = () => (G && G.sidequests) || null;
  const sqBody = (q) => `<p class="gd-one">${esc(q.when)}</p><div class="gd-sq">${(q.quests || []).map(qTile).join('')}</div>
    <ol class="gd-sql">${(q.log || []).map((l, i) => `<li><span>${esc(l[0])}</span><b>${i + 1}. ${esc(l[1])}</b><small>${esc(l[2])}</small></li>`).join('')}</ol><p class="gl-muted">${esc(q.where)} ${esc(q.more || '')}</p>`;
  const say = (t) => { try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(t)); } catch (e) { /* no voice */ } };
  let tT = 0;
  const toast = (t) => { ST.toast = t; clearTimeout(tT); tT = setTimeout(() => { ST.toast = ''; draw(); }, 1800); };
  const termify = (t) => {
    let h = esc(t);
    Object.keys(G.terms || {}).forEach((k) => { const re = new RegExp('\\b(' + k.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + ')\\b'); h = h.replace(re, '<button class="gd-term" data-g="term" data-k="' + esc(k) + '">$1</button>'); });
    return h;
  };
  const ring = (p) => { const r = 30, c = 2 * Math.PI * r; return `<svg class="gd-ring" viewBox="0 0 76 76" role="img" aria-label="${Math.round(p * 100)}% done"><circle cx="38" cy="38" r="${r}" fill="none" stroke="var(--color-border-line)" stroke-width="8"/><circle cx="38" cy="38" r="${r}" fill="none" stroke="var(--gd-ok)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 38 38)"/><text x="38" y="44" text-anchor="middle" font-size="17" font-weight="600" fill="currentColor">${Math.round(p * 100)}%</text></svg>`; };

  // ---------- Guide page ----------
  function page() {
    const c = cur(), ss = steps(c), n = ss.length, d = ss.filter((s, i) => isDone(c, i)).length, nx = nextI(c), gd = GD();
    const live = gd.open && gd.cp === c.id;
    const rail = `<div class="gd-rail" role="tablist" aria-label="Checkpoints">${G.checkpoints.map((x) => { const xs = steps(x), all = xs.length && xs.every((s, i) => isDone(x, i)); return `<button class="gd-cp ${x.id === c.id ? 'on' : ''}" data-g="cp" data-cp="${esc(x.id)}" role="tab" aria-selected="${x.id === c.id}" title="${esc(x.name)}"><i class="${all ? 'ok' : gd.open && gd.cp === x.id ? 'now' : ''}">${all ? '✓' : ''}</i>${esc(x.id.replace('CP', ''))}</button>`; }).join('')}</div>`;
    const list = ss.map((s, i) => {
      const k = c.id + ':' + i, dn = isDone(c, i), op = ST.open === i, isN = i === nx, here = live && gd.step === i;
      return `<li class="gd-step ${dn ? 'done' : ''} ${op ? 'open' : ''} ${isN ? 'next' : ''}">${isN && ST.coach ? '<span class="gd-coach">👉 Start here</span>' : ''}
        <div class="gd-sh"><button class="gd-chk" data-g="done" data-i="${i}" aria-pressed="${dn}" aria-label="Done: ${esc(s.short)}"><span>${dn ? '✓' : ''}</span></button>
        <button class="gd-st" data-g="open" data-i="${i}" aria-expanded="${op}"><span class="gd-ic">${esc(s.icon)}</span>${esc(s.short)}</button>
        ${here ? '<span class="gd-tag sky">📽 On screen</span>' : isN ? '<span class="gd-tag">▶ Next</span>' : `<span class="gd-min">${Number(s.minutes) || ''}′</span>`}</div>
        ${op ? `<div class="gd-sb">${safeImg(s.img) ? `<img class="gd-shot" src="${safeImg(s.img)}" alt="${esc(s.short)}">` : ''}
          <p class="gd-one">${termify(s.line)}</p>
          <div class="gd-chips">${(s.tasks || []).map((t, j) => `<label class="gd-chip"><input type="checkbox" data-g="tick" data-k="${esc(k + ':' + j)}" ${ST.ticks[k + ':' + j] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>
          ${(s.links || []).length ? `<div class="gd-links">${s.links.filter((l) => safeUrl(l.url)).map((l) => `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>` : ''}
          <div class="gd-row"><button class="gd-ib sm" data-g="more" data-i="${i}" aria-expanded="${ST.more === i}">${ST.more === i ? 'Less' : 'More'}</button>
          <span class="gd-row"><button class="gd-ib" data-g="show" data-i="${i}" title="Show this step on the class screen">📽</button><button class="gd-ib" data-g="hint" aria-label="Hint">💡</button><button class="gd-ib" data-g="listen" aria-label="Listen">🔊</button></span></div>
          ${ST.more === i ? `<div class="gd-more"><p>${termify(s.text)}</p>${s.why ? `<p class="gd-why">${esc(s.why)}</p>` : ''}${safeImg(s.img2) ? `<img class="gd-shot" src="${safeImg(s.img2)}" alt="">` : ''}</div>` : ''}
        </div>` : ''}</li>`;
    }).join('');
    return `${rail}<div class="gd-grid"><article class="gl-card gd-main ${ST.big ? 'big' : ''}">
      <div class="gd-head"><div><div class="gl-muted">${esc(c.id.replace('CP', 'Checkpoint '))}${c.phase ? ' · ' + esc(c.phase) : ''}${dueTxt(c) ? ' · <b class="gd-due">📅 ' + esc(dueTxt(c)) + '</b>' : ''}</div><h2 class="gd-h">${esc(c.name)}</h2>
      <div class="gd-xp"><span>⭐ Lv ${Math.floor(ST.xp / 50) + 1}</span><i><b style="width:${(ST.xp % 50) * 2}%"></b></i><span>${ST.xp} XP</span></div></div>${ring(n ? d / n : 0)}</div>
      <div class="gd-tools"><button class="gd-ib" data-g="listen" aria-label="Listen">🔊</button><button class="gd-ib ${ST.big ? 'on' : ''}" data-g="big" aria-pressed="${ST.big}" aria-label="Bigger text">A+</button>${c.ican ? `<button class="gd-ib" data-g="goal" aria-label="Learning goal">🎯</button>` : ''}
      <span class="gd-sp"></span>${live ? `<button class="gl-btn q" data-g="close">Close on screen</button>` : `<button class="gl-btn" data-g="show" data-i="${Math.max(0, ST.open >= 0 ? ST.open : nx)}">📽 Show on class screen</button>`}</div>
      ${ST.term ? `<div class="gd-tip" role="status"><b>${esc(ST.term)}</b>: ${esc(G.terms[ST.term])}</div>` : ''}
      <ol class="gd-steps">${list}</ol>${SQ() ? `<button class="gd-sqb" data-g="side"><span>🗺️</span>${esc(SQ().when)}<b>Side quests ▶</b></button>` : ''}</article>
      <aside class="gl-card gd-side"><div class="gd-sig"><button class="gl-btn gd-big" data-g="menu">✋ Help</button><button class="gl-btn q gd-big" data-g="win">✅ Done</button></div>
      <h3 class="gd-h3">Stuck?</h3><div class="gd-faq">${(G.faq || []).map((f, i) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
      <p class="gl-muted">${esc(G.title)} · ticks and XP stay on this device</p></aside></div>
      <button class="gd-orb" data-g="menu" aria-label="Guide help (press ?)">?</button>${pop()}${ST.toast ? `<div class="gd-toast" role="status">${esc(ST.toast)}</div>` : ''}`;
  }
  const card = (icon, title, body, btns) => `<div class="gd-ov" data-g="bg"><div class="gd-pop" role="dialog" aria-modal="true" aria-label="${esc(title)}"><button class="gd-x" data-g="x" aria-label="Close">✕</button><div class="gd-gi">${icon}</div><h3>${esc(title)}</h3>${body}<div class="gd-gb">${btns || ''}</div></div></div>`;
  function pop() {
    const P = ST.pop; if (!P) return '';
    const c = cur(), [s] = target();
    if (P === 'quest') return card('🗺️', 'New quest', `<p class="gd-qn">${esc(c.name)}</p><div class="gd-qrow">${steps(c).map((x) => `<span>${esc(x.icon)}</span>`).join('')}</div>${dueTxt(c) ? `<p class="gl-muted">📅 ${esc(dueTxt(c))}</p>` : ''}<p class="gd-rw">⭐ +50 XP</p>`, '<button class="gl-btn gd-big" data-g="start">▶ Start</button>');
    if (P === 'menu') return card('🧭', 'Guide', `<div class="gd-tiles">${[['hint', '💡', 'Hint'], ['listen', '🔊', 'Listen'], ['watch', '🎬', 'Watch'], ['pic', '🖼️', 'Picture'], ['words', '📖', 'Words'], ['hand', '✋', 'Teacher'], ['side', '🗺️', 'Side quest']].map((t) => `<button class="gd-tile" data-g="${t[0]}"><span>${t[1]}</span>${t[2]}</button>`).join('')}</div><p class="gl-muted">${esc(s.icon)} ${esc(s.short)}</p>`);
    if (P === 'hint') { const h = ST.hint; const b = h === 0 ? `<p class="gd-one">${esc(s.line)}</p>` : h === 1 ? (safeImg(s.img) ? `<img class="gd-shot" src="${safeImg(s.img)}" alt="">` : `<p class="gd-one">${esc((s.tasks || [])[0] || s.line)}</p>`) : `<p>${esc(s.text)}</p>`; return card('💡', 'Hint ' + (h + 1) + ' of 3', `<p class="gl-muted">${esc(s.icon)} ${esc(s.short)}</p>${b}<div class="gd-dots">${[0, 1, 2].map((k) => `<i class="${k <= h ? 'on' : ''}"></i>`).join('')}</div>`, (h < 2 ? '<button class="gl-btn" data-g="morehint">Next hint</button>' : '') + '<button class="gl-btn q" data-g="x">Got it</button>'); }
    if (P === 'watch') return card('🎬', 'Watch', `<p class="gl-muted">${esc(s.icon)} ${esc(s.short)}</p>${safeImg(s.img) ? `<img class="gd-shot" src="${safeImg(s.img)}" alt="">` : ''}${safeImg(s.img2) ? `<img class="gd-shot" src="${safeImg(s.img2)}" alt="">` : ''}`, safeUrl(s.video) ? `<a class="gl-btn" href="${esc(safeUrl(s.video))}" target="_blank" rel="noopener">▶ Play video</a>` : '<span class="gl-muted">No video for this step yet.</span>');
    if (P === 'pic') return card('🖼️', s.short, safeImg(s.img) ? `<img class="gd-shot" src="${safeImg(s.img)}" alt="">` : `<p class="gd-one">${esc(s.line)}</p>`);
    if (P === 'words') return card('📖', 'Words', `<div class="gd-chips">${Object.keys(G.terms || {}).map((k) => `<button class="gd-chip" data-g="term" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>${ST.term ? `<div class="gd-tip"><b>${esc(ST.term)}</b>: ${esc(G.terms[ST.term])}</div>` : ''}`);
    if (P === 'hand') return card('✋', 'Raise your hand', '<p class="gd-one">Your teacher is on the way.</p><p class="gl-muted">Try a 💡 hint while you wait.</p>', '<button class="gl-btn" data-g="hint">💡 Hint</button>');
    if (P === 'side' && SQ()) return card('🗺️', SQ().title || 'Side quests', sqBody(SQ()), '<button class="gl-btn" data-g="x">Got it</button>');
    if (P === 'goal') return card('🎯', 'Goal', `<p class="gd-one">${esc(c.ican)}</p>`);
    if (P === 'win') { const all = steps(c).every((x, i) => isDone(c, i)); return all ? card('🏆', 'Quest complete!', '<p class="gd-rw">⭐ +50 XP</p>', '<button class="gl-btn gd-big" data-g="x">Nice!</button>') : card('✅', 'Almost!', `<p class="gd-one">${steps(c).length - steps(c).filter((x, i) => isDone(c, i)).length} steps left.</p>`, '<button class="gl-btn" data-g="gonext">▶ Go to Next</button>'); }
    return '';
  }
  function draw() {
    if (!G) return;
    const y = window.scrollY; root.innerHTML = page(); window.scrollTo(0, y);
  }

  const setCp = (id, quest) => {
    ST.cp = id; ST.open = -1; ST.more = -1; ST.term = ''; ST.coach = false;
    const c = cur(); ST.pop = quest && !ST.seen[id] && nextI(c) >= 0 ? 'quest' : null;
  };
  const act = (g, t) => {
    const c = cur(), i = Number(t.dataset.i);
    if (g === 'cp') { setCp(t.dataset.cp, true); }
    else if (g === 'open') { ST.open = ST.open === i ? -1 : i; ST.more = -1; ST.coach = false; }
    else if (g === 'more') { ST.more = ST.more === i ? -1 : i; }
    else if (g === 'done') {
      const k = c.id + ':' + i; ST.done[k] = !ST.done[k]; ST.coach = false;
      if (ST.done[k]) { ST.xp += 10; toast('✅ +10 XP'); if (steps(c).every((s, j) => isDone(c, j))) { ST.xp += 50; ST.pop = 'win'; } else if (ST.open === i) { ST.open = nextI(c); } }
      save();
    }
    else if (g === 'tick') { ST.ticks[t.dataset.k] = t.checked; save(); return; }
    else if (g === 'term') { ST.term = ST.term === t.dataset.k ? '' : t.dataset.k; if (ST.term) say(ST.term + '. ' + G.terms[ST.term]); }
    else if (g === 'big') { ST.big = !ST.big; }
    else if (g === 'start') { ST.pop = null; ST.seen[c.id] = 1; save(); ST.coach = true; ST.open = Math.max(0, nextI(c)); }
    else if (g === 'gonext') { ST.pop = null; ST.open = Math.max(0, nextI(c)); ST.coach = true; }
    else if (g === 'x' || g === 'bg') { if (ST.pop === 'quest') { ST.seen[c.id] = 1; save(); } ST.pop = null; ST.term = ''; }
    else if (g === 'hint') { ST.hint = 0; ST.pop = 'hint'; }
    else if (g === 'morehint') { ST.hint = Math.min(2, ST.hint + 1); }
    else if (g === 'listen') { const [s] = target(); say(s.title + '. ' + s.text); ST.pop = null; toast('🔊 Listening'); }
    else if (g === 'show') { send({open: true, cp: c.id, step: isNaN(i) ? 0 : i, dest: 'screen'}); toast('📽 On the class screen'); }
    else if (g === 'close') { send({open: false}); }
    else if (['menu', 'watch', 'pic', 'words', 'hand', 'goal', 'win', 'side'].indexOf(g) >= 0) { ST.pop = g; }
    draw();
  };
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-g]'); if (!t || !root.contains(t)) return;
    const g = t.dataset.g;
    if (g === 'bg' && e.target !== t) return; // clicks inside the pop-up card
    if (g === 'tick') { act(g, t); return; }
    if (t.tagName !== 'A') e.preventDefault();
    act(g, t);
  });
  document.addEventListener('keydown', (e) => {
    const pg = document.getElementById('pg-guide'); if (!G || !pg || pg.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (e.key === 'Escape' && ST.pop) { act('x', root); return; }
    if (e.key === '?') { act('menu', root); return; }
    if (e.key === 'h' || e.key === 'H') { ST.hint = 0; ST.pop = 'hint'; draw(); }
  });

  // ---------- class screen slide ----------
  let sov = null, lastKey = '';
  const screenDraw = () => {
    if (!G || !stage) return;
    if (!sov) { sov = document.createElement('div'); sov.className = 'gd-sov'; sov.hidden = true; stage.append(sov); }
    const gd = GD(); const c = cpById(gd.cp); const ss = steps(c);
    const key = JSON.stringify([gd.open, gd.cp, gd.step, gd.dest]);
    if (key === lastKey) return; lastKey = key;
    const sq = gd.cp === 'SQ' && SQ();
    const showIt = !!(gd.open && gd.dest === 'screen' && ((c && ss.length) || sq)); stage.classList.toggle('gd-on', showIt);
    if (!showIt) { sov.hidden = true; sov.innerHTML = ''; }
    else if (sq) {
      const q = SQ(); sov.hidden = false;
      sov.innerHTML = `<div class="gd-slide gd-slq"><div class="gd-sl-t"><div class="gd-sl-k">🗺️ ${esc(q.title || 'Side quests')}</div><h2>${esc(q.when)}</h2>
        <div class="gd-sq">${(q.quests || []).map(qTile).join('')}</div></div>
        <div class="gd-sl-p"><ol class="gd-sql">${(q.log || []).map((l, i) => `<li><span>${esc(l[0])}</span><b>${i + 1}. ${esc(l[1])}</b><small>${esc(l[2])}</small></li>`).join('')}</ol></div></div>`;
    }
    else {
      const k = Math.max(0, Math.min(ss.length - 1, Number(gd.step) || 0)), s = ss[k];
      sov.hidden = false;
      sov.innerHTML = `<div class="gd-slide"><div class="gd-sl-t"><div class="gd-sl-k">${esc(c.id.replace('CP', 'Checkpoint '))} · ${esc(c.name)}</div><div class="gd-sl-n"><span>${esc(s.icon)}</span>${k + 1}<small>/${ss.length}</small></div><h2>${esc(s.short)}</h2><p>${esc(s.line)}</p>
        <div class="gd-sl-bar">${ss.map((x, j) => `<i class="${j <= k ? 'on' : ''}"></i>`).join('')}</div></div>
        <div class="gd-sl-p">${safeImg(s.img) ? `<img src="${safeImg(s.img)}" alt="">` : `<div class="gd-sl-tasks">${(s.tasks || []).slice(0, 4).map((t) => `<span>☐ ${esc(t)}</span>`).join('')}</div>`}</div></div>`;
    }
    // students mode: this device's Guide page follows the teacher's checkpoint and step
    if (gd.open && gd.dest === 'students' && c && gd.cp !== ST.cp) { setCp(gd.cp, false); }
    if (gd.open && gd.dest === 'students' && c) { ST.open = Math.max(0, Math.min(ss.length - 1, Number(gd.step) || 0)); }
    draw();
  };

  // ---------- projection: Guide beside the other class-screen choices, by checkpoint ----------
  window.__helmGuideCps = () => (G ? G.checkpoints.map((c) => c.id) : []);
  const onScreen = () => { const gd = GD(); return !!(gd.open && gd.dest === 'screen'); };
  const project = (cp) => {
    const gd = GD(); const id = cp || gd.cp || (G && G.checkpoints[G.checkpoints.length - 1].id);
    send({open: true, dest: 'screen', cp: id, step: id === gd.cp ? (Number(gd.step) || 0) : 0});
  };
  document.addEventListener('click', (e) => {
    const g = e.target.closest && e.target.closest('[data-rm-guide],[data-gd-cp],[data-gd-off]');
    if (g) {
      e.preventDefault();
      if (g.hasAttribute('data-gd-off')) send({open: false});
      else if (g.hasAttribute('data-gd-cp')) project(g.getAttribute('data-gd-cp'));
      else if (onScreen()) send({open: false}); else project('');
      pickKey = ''; pickDraw();
      return;
    }
    // another screen choice replaces the Guide on the class screen
    const sc = e.target.closest && e.target.closest('[data-rm-scene]');
    if (sc && onScreen()) send({open: false});
  }, true);
  let pickKey = '';
  const pickDraw = () => {
    if (!G) return;
    const gd = GD(), on = onScreen();
    const key = JSON.stringify([on, gd.cp, gd.step]);
    if (key === pickKey) return; pickKey = key;
    document.querySelectorAll('[data-rm-guide]').forEach((b) => {
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const lab = on ? 'Guide · ' + (gd.cp === 'SQ' ? 'Side quests' : gd.cp.replace('CP', 'CP ')) : 'Guide';
      const sp = b.querySelector('span'); if (sp) sp.textContent = lab; else b.textContent = lab;
    });
    const chips = G.checkpoints.map((c) => {
      const p = on && gd.cp === c.id;
      return `<button class="gl-chip${p ? ' on' : ''}" type="button" data-gd-cp="${esc(c.id)}" aria-pressed="${p}" title="${esc(c.id.replace('CP', 'Checkpoint ') + ': ' + c.name)}">${esc(c.id.replace('CP', 'CP '))}</button>`;
    }).join('');
    const sqp = on && gd.cp === 'SQ';
    const sqc = SQ() ? `<button class="gl-chip${sqp ? ' on' : ''}" type="button" data-gd-cp="SQ" aria-pressed="${sqp}" title="Side quests: what to do when done or stuck">🗺️ Side quests</button>` : '';
    const st = on ? `<span class="gd-rm-st">${sqp ? 'Side quests on screen' : `Step ${(Number(gd.step) || 0) + 1}/${steps(cpById(gd.cp)).length} · Next and Back step through it`}</span><button class="gl-chip" type="button" data-gd-off="">Take it off</button>` : '';
    document.querySelectorAll('[data-gd-pick]').forEach((box) => {
      box.innerHTML = `<span class="gl-rm-l">${box.dataset.gdPick === 'run' ? 'Guide' : 'Guide by checkpoint'}</span>${chips}${sqc}${st}`;
      if (box.dataset.gdPick === 'run') box.hidden = !on;
    });
  };

  fetch('guide/data.json').then((r) => r.json()).then((d) => {
    if (!d || !Array.isArray(d.checkpoints)) throw new Error('bad guide');
    G = d; setCp((GD().cp && cpById(GD().cp)) ? GD().cp : G.checkpoints[G.checkpoints.length - 1].id, true);
    draw(); screenDraw(); pickDraw(); setInterval(() => { screenDraw(); pickDraw(); }, 300);
  }).catch(() => { root.innerHTML = '<p class="gl-muted">The Guide could not load. Refresh to try again.</p>'; });
})();
