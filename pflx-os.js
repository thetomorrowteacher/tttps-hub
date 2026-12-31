/* PFLX OS bridge (pflx_os v1, 15 Dec 2026). Connects a suite app to PFLX's Universal Command, the Master Host's
   dashboard inside Prototype FLX. When the app runs inside it, PFLX says hello and this answers, so PFLX shows
   the app as connected. Standalone (not inside PFLX), it does nothing.
   Loaded for you by tttps.js and tttps-signin.js, or on its own:
     <script src="https://hub.thetomorrowteacher.org/pflx-os.js" async></script>
   Add a button to the X-Bot Universal Remote:
     PFLX_OS_BRIDGE.control('next', 'Next slide', () => goNext(), 'Class screen')   // returns a remove function
   Show a line of status under the app on the remote:
     PFLX_OS_BRIDGE.status('Checkpoint Beta, 12 of 18 turned in')
   Only PFLX's own site can talk to it, and nothing private is sent back to PFLX.

   Phase 2 (15 Dec): built-in adapters give Helm, Trellis and Nexus Studio their remote buttons here, by pressing
   each app's own buttons or calling its own navigation, so the apps' builds only need to load this file.
   Sign-in handoff (Helm only): Helm accepts a PFLX sign-in pass. When Helm inside PFLX has nobody signed in,
   PFLX sends the Master Host's pass (pflx_os_signin) and Helm signs in with it, once.

   Phase 3 (16 Dec): X-Bot Universal Remote on a phone. When this page is signed in to the suite (or to PFLX) and the
   person has paired a phone (hub remote.html, or the iPhone/iPad widget), the page also reports its controls, its
   status and a little live info to the xbot-remote relay, and carries out the taps the phone queued for it.
   While no phone is paired it checks in only every 20 seconds, and the relay keeps nothing. Apps can add live info for the phone:
     PFLX_OS_BRIDGE.info({title, sub, next, up: [..], end: ms, step, steps, main: 'next', back: 'prev'}) */
(function () {
  if (window.PFLX_OS_BRIDGE) return;
  var ORIGINS = ['https://www.prototypeflx.com', 'https://prototypeflx.com'];
  var os = { parent: null, origin: '', appId: '', controls: new Map(), statusText: '', timer: 0, adapter: null };
  function send(m) {
    if (!os.parent) return;
    m.v = 1; m.appId = os.appId;
    try { os.parent.postMessage(m, os.origin); } catch (e) { /* PFLX tab closed */ }
  }
  function ready() {
    var list = [];
    os.controls.forEach(function (c, id) { list.push({ id: id, label: c.label, group: c.group }); });
    var m = { type: 'pflx_os_ready', controls: list };
    if (os.adapter && os.adapter.signedIn) { try { m.signedIn = !!os.adapter.signedIn(); } catch (e) { /* unknown */ } }
    send(m);
  }
  function announce() { clearTimeout(os.timer); os.timer = setTimeout(ready, 50); }
  function control(id, label, run, group) {
    id = String(id); os.controls.set(id, { label: String(label), run: run, group: group || '' }); announce();
    return function () { os.controls.delete(id); announce(); };
  }
  function status(text) {
    text = String(text || '').slice(0, 120);
    if (text === os.statusText) return;
    os.statusText = text; send({ type: 'pflx_os_status', text: text });
  }
  if (window.parent !== window) window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent || ORIGINS.indexOf(ev.origin) < 0) return;
    var d = ev.data; if (!d || d.v !== 1 || typeof d.type !== 'string') return;
    if (d.type === 'pflx_os_hello') {
      os.parent = ev.source; os.origin = ev.origin; os.appId = String(d.appId || '');
      ready(); if (os.statusText) send({ type: 'pflx_os_status', text: os.statusText });
    } else if (d.type === 'pflx_os_command') {
      var c = os.controls.get(String(d.control));
      if (c) { try { c.run(); } catch (e) { console.warn('[pflx-os] control failed', d.control, e); } }
      setTimeout(tick, 300);
    } else if (d.type === 'pflx_os_signin') {
      if (os.adapter && os.adapter.signIn) { try { os.adapter.signIn(String(d.pass || '')); } catch (e) { /* stay signed out */ } }
    }
  });
  window.PFLX_OS_BRIDGE = {
    get embedded() { return !!os.parent; },
    control: control,
    status: status,
    info: function (o) { os.info = o && typeof o === 'object' ? o : null; },
    get remote() { return { linked: rl.devices > 0, screen: rl.screen }; }
  };

  /* ---------- built-in adapters ---------- */
  var $ = function (s) { return document.querySelector(s); };
  function press(sel) { return function () { var b = $(sel); if (b && !b.disabled) b.click(); }; }
  function has(sel) { return !!$(sel); }
  var path = location.pathname;
  var ADAPTERS = [
    { // Helm: the class-screen remote. Each button presses Helm's own remote button, so Helm sends to the class screen as usual.
      name: 'Helm', match: /\/tttps-hub\/helm\//,
      controls: [
        ['next', 'Next step', '#gl-rm-next', 'Class screen'],
        ['prev', 'Back', '#gl-rm-prev', 'Class screen'],
        ['send', 'Send to screen', '#gl-rm-send', 'Class screen'],
        ['eyes', 'Eyes up', '#gl-rm-eyes', 'Class screen'],
        ['overview', 'Overview', '.gl-rm-tile[data-rm-scene="overview"]', 'Scenes'],
        ['today', 'Today', '.gl-rm-tile[data-rm-scene="today"]', 'Scenes'],
        ['goal', 'Goal', '.gl-rm-tile[data-rm-scene="goal"]', 'Scenes'],
        ['board', 'Board', '.gl-rm-tile[data-rm-scene="board"]', 'Scenes'],
        ['grades', 'Grades', '.gl-rm-tile[data-rm-scene="grades"]', 'Scenes'],
        ['countdown', 'Countdown', '.gl-rm-tile[data-rm-scene="countdown"]', 'Scenes'],
        ['breathe', 'Breathe', '.gl-rm-tile[data-rm-scene="breathe"]', 'Scenes'],
        ['timer', 'Timer', '.gl-rm-tile[data-rm-scene="timer"]', 'Timer'],
        ['t5', '5 min', '[data-rm-min="5"]', 'Timer'],
        ['t10', '10 min', '[data-rm-min="10"]', 'Timer'],
        ['plus1', '+1 min', '#gl-rm-plus1', 'Timer'],
        ['minus1', '\u22121 min', '#gl-rm-minus1', 'Timer'],
        ['music', 'Room music', '#gl-rm-music', 'Room'],
        ['loadtoday', "Load today's setup", '#gl-rm-today', 'Room']
      ],
      status: function () {
        // SCR is Helm's own screen state (a top-level const in its app.js)
        if (typeof SCR === 'undefined' || !SCR) return '';
        var s = SCR.off ? 'Screen off' : 'On screen: ' + String(SCR.scene || '');
        return s + (SCR.cls ? ' \u00B7 class ' + SCR.cls : '');
      },
      info: function () {
        // live info for the phone remote: what is on the class screen, the timer, what comes next
        if (typeof SCR === 'undefined' || !SCR) return null;
        var lab = { t: '', s: '' }, flow = typeof FLOW !== 'undefined' && Array.isArray(FLOW) ? FLOW : [];
        try { lab = rmLabel(); } catch (e) { /* the remote is not built yet */ }
        var at = SCR.step >= 0 ? SCR.step : -1, up = flow.slice(at + 1, at + 5).map(function (f) { return String(f.label || ''); });
        return { title: lab.t || 'Class screen', sub: (lab.s || '') + (SCR.cls && String(lab.s || '').indexOf(SCR.cls) < 0 ? ' \u00B7 Class ' + SCR.cls : ''), next: up[0] || '', up: up,
          end: SCR.end > Date.now() ? SCR.end : 0, step: at + 1, steps: flow.length, main: 'next', back: 'prev' };
      },
      signedIn: function () {
        try { if (localStorage.getItem('helmHostToken')) return true; } catch (e) { /* storage blocked */ }
        try { if (sessionStorage.getItem('ttt.session') || localStorage.getItem('ttt.session')) return true; } catch (e) { /* storage blocked */ }
        return false;
      },
      signIn: function (pass) {
        if (!/^[A-Za-z0-9._-]{20,4096}$/.test(pass) || this.signedIn()) return;
        try {
          var last = Number(sessionStorage.getItem('pflx_os_signin_at') || 0);
          if (Date.now() - last < 60000) return; // one try a minute, never a reload loop
          sessionStorage.setItem('pflx_os_signin_at', String(Date.now()));
          localStorage.setItem('helmHostToken', pass); // the same place Helm keeps a PFLX sign-in (cf-shim.js)
        } catch (e) { return; }
        location.reload();
      }
    },
    { // Trellis: jump to its main views with its own nav()
      name: 'Trellis', match: /\/trellis(-beta)?\//,
      views: [['host', 'Master host'], ['hub', 'Portals'], ['home', 'Curriculum home'], ['builder', 'Course builder'], ['classes', 'Classes and gradebook'],
              ['attendance', 'Attendance'], ['ews', 'Early warning'], ['wellbeing', 'Wellbeing'], ['events', 'School events'], ['fb-inbox', 'Feedback inbox']],
      status: function () {
        if (typeof S === 'undefined' || typeof VIEWS === 'undefined' || !S || !VIEWS[S.view]) return '';
        return 'Showing: ' + VIEWS[S.view].t;
      }
    },
    { // Nexus Studio: its own ribbon buttons
      name: 'Nexus Studio', match: /\/nexus-studio(-beta)?\//,
      controls: [
        ['play', 'Play', '#ribbon-play', 'Studio'],
        ['save', 'Save', '#btn-save', 'Studio'],
        ['undo', 'Undo', '#t-undo', 'Studio'],
        ['redo', 'Redo', '#t-redo', 'Studio'],
        ['export', 'Export', '#btn-export', 'Studio']
      ]
    }
  ];
  function tick() {
    var a = os.adapter; if (!a) return;
    if (a.controls) a.controls.forEach(function (c) {
      // only touch the buttons the adapter added, never one the app registered itself
      var on = has(c[2]), mine = os.controls.has(c[0]) && os.controls.get(c[0]).adapter;
      if (on && !os.controls.has(c[0])) { control(c[0], c[1], press(c[2]), c[3]); os.controls.get(c[0]).adapter = true; }
      else if (!on && mine) { os.controls.delete(c[0]); announce(); }
    });
    if (a.views && typeof nav === 'function' && typeof VIEWS !== 'undefined') a.views.forEach(function (v) {
      if (VIEWS[v[0]] && !os.controls.has('go-' + v[0])) control('go-' + v[0], v[1], function () { nav(v[0]); }, 'Go to'); // eslint-disable-line no-undef
    });
    if (a.status) { try { status(a.status()); } catch (e) { /* app not ready */ } }
  }
  for (var i = 0; i < ADAPTERS.length; i++) if (ADAPTERS[i].match.test(path)) { os.adapter = ADAPTERS[i]; break; }
  var ticking = false;
  function startTick() { if (ticking || !os.adapter) return; ticking = true; setTimeout(tick, 400); setInterval(tick, 2500); }
  if (os.adapter && window.parent !== window) startTick();

  /* ---------- Phase 3: the X-Bot Universal Remote relay (a paired phone) ---------- */
  var RELAY = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/xbot-remote';
  var rl = { screen: '', devices: -1, busy: false, last: 0, timer: 0, sent: '' };
  function token() {
    try { if (window.TTTPS_SIGNIN && window.TTTPS_SIGNIN.session) { var one = window.TTTPS_SIGNIN.session(); if (one && /^[0-9a-f]{64}$/.test(one.token || '')) return one.token; } } catch (e) { /* not loaded */ }
    var read = function (st, k) { try { return JSON.parse(st.getItem(k) || 'null'); } catch (e) { return null; } };
    var t = read(localStorage, 'ttt.session') || read(sessionStorage, 'ttt.session');
    if (t && /^[0-9a-f]{64}$/.test(t.token || '')) return t.token;
    try { var h = localStorage.getItem('helmHostToken'); if (h && /^[A-Za-z0-9._-]{20,4096}$/.test(h)) return h; } catch (e) { /* storage blocked */ }
    return '';
  }
  function screenId() {
    if (rl.screen) return rl.screen;
    try { rl.screen = sessionStorage.getItem('xbot.screen') || ''; } catch (e) { /* storage blocked */ }
    if (!/^[A-Za-z0-9]{6,24}$/.test(rl.screen)) {
      var a = 'abcdefghijkmnpqrstuvwxyz23456789', b = new Uint8Array(12); crypto.getRandomValues(b); rl.screen = '';
      for (var i = 0; i < b.length; i++) rl.screen += a[b[i] % a.length];
      try { sessionStorage.setItem('xbot.screen', rl.screen); } catch (e) { /* this tab only */ }
    }
    return rl.screen;
  }
  function appName() { return (os.adapter && os.adapter.name) || String(document.title || location.hostname).split(/[|\u2013\u2014-]/)[0].trim().slice(0, 40) || 'App'; }
  function relaySync() {
    clearTimeout(rl.timer);
    var tok = token();
    if (!tok) { rl.timer = setTimeout(relaySync, 15000); return; }
    startTick();
    if (rl.busy) { rl.timer = setTimeout(relaySync, 1000); return; }
    var list = []; os.controls.forEach(function (c, id) { list.push({ id: id, label: c.label, group: c.group }); });
    var inf = os.info; if (!inf && os.adapter && os.adapter.info) { try { inf = os.adapter.info(); } catch (e) { inf = null; } }
    rl.busy = true; rl.last = Date.now();
    fetch(RELAY + '/v1/screen/sync', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok },
      body: JSON.stringify({ screen: screenId(), app: appName(), title: String(document.title || '').slice(0, 80), status: os.statusText, info: inf, controls: list }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        rl.devices = j && j.devices ? 1 : 0;
        var ops = j && Array.isArray(j.ops) ? j.ops : [];
        ops.forEach(function (id) { var c = os.controls.get(String(id)); if (c) { try { c.run(); } catch (e) { console.warn('[pflx-os] remote control failed', id, e); } } });
        return ops.length;
      })
      .catch(function () { return 0; })
      .then(function (n) {
        rl.busy = false;
        var gap = n ? 600 : rl.devices === 0 ? 20000 : document.hidden ? 10000 : 2500;
        rl.timer = setTimeout(relaySync, gap);
      });
  }
  window.addEventListener('pagehide', function () {
    var tok = token(); if (!tok || rl.devices !== 1) return;
    try { fetch(RELAY + '/v1/screen/bye', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ screen: screenId() }) }); } catch (e) { /* closing */ }
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && rl.devices === 1 && Date.now() - rl.last > 3000) relaySync(); });
  window.addEventListener('xbot:paired', function () { rl.devices = 1; relaySync(); });
  setTimeout(relaySync, 1500);
})();
