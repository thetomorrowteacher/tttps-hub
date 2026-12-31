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
   It also loads seen.js (the Master Host's People list), which has its own note on what it sends.

   Phase 2 (15 Dec): built-in adapters give Helm, Trellis and Nexus Studio their remote buttons here, by pressing
   each app's own buttons or calling its own navigation, so the apps' builds only need to load this file.
   Sign-in handoff (Helm only): Helm accepts a PFLX sign-in pass. When Helm inside PFLX has nobody signed in,
   PFLX sends the Master Host's pass (pflx_os_signin) and Helm signs in with it, once. */
(function () {
  if (window.PFLX_OS_BRIDGE) return;
  // the Master Host's People list (see seen.js): which suite app is this?
  (function () {
    var me = document.currentScript, at = location.hostname + location.pathname;
    var app = /^helm\.|\/helm\//.test(at) ? 'helm' : /^trellis\.|\/trellis(-beta)?\//.test(at) ? 'trellis'
      : /^nexusstudio\.|\/nexus-studio(-beta)?\//.test(at) ? 'nexus' : /^hub\.|\/tttps-hub\/(index\.html)?$/.test(at) ? 'hub' : '';
    if (!app || !me || window.__tttSeen) return;
    try {
      var s = document.createElement('script'); s.async = true; s.src = new URL('seen.js', me.src).href;
      s.setAttribute('data-app', app); document.head.appendChild(s);
    } catch (e) { /* the app carries on without it */ }
  })();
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
    status: status
  };

  /* ---------- built-in adapters ---------- */
  var $ = function (s) { return document.querySelector(s); };
  function press(sel) { return function () { var b = $(sel); if (b && !b.disabled) b.click(); }; }
  function has(sel) { return !!$(sel); }
  var path = location.pathname;
  var ADAPTERS = [
    { // Helm: the class-screen remote. Each button presses Helm's own remote button, so Helm sends to the class screen as usual.
      match: /\/tttps-hub\/helm\//,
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
      match: /\/trellis(-beta)?\//,
      views: [['host', 'Master host'], ['hub', 'Portals'], ['home', 'Curriculum home'], ['builder', 'Course builder'], ['classes', 'Classes and gradebook'],
              ['attendance', 'Attendance'], ['ews', 'Early warning'], ['wellbeing', 'Wellbeing'], ['events', 'School events'], ['fb-inbox', 'Feedback inbox']],
      status: function () {
        if (typeof S === 'undefined' || typeof VIEWS === 'undefined' || !S || !VIEWS[S.view]) return '';
        return 'Showing: ' + VIEWS[S.view].t;
      }
    },
    { // Nexus Studio: its own ribbon buttons
      match: /\/nexus-studio(-beta)?\//,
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
  if (os.adapter && window.parent !== window) { setTimeout(tick, 400); setInterval(tick, 2500); }
})();
