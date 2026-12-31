/* seen.js (31 Dec 2026): tells the Master Host's People list which app a signed-in person is using.
   Loaded by pflx-skin.js (X-Coin, Battle Arena, Core Pathways, DarkCampus, X-Live), pflx-os.js (Trellis, Nexus Studio,
   Helm, the hub) and PFLX itself:
     <script src="https://thetomorrowteacher.github.io/tttps-hub/seen.js" data-app="pflx" async></script>
   It sends two things to the suite's own server (app-seen): the app's name and the sign-in the app already holds.
   The server checks the sign-in and keeps only: person, app, first seen, last seen, days used. Nobody signed in =
   nothing sent. It never sends pages, clicks, typing, device or location, and it sets nothing on the device. */
(function () {
  'use strict';
  if (window.__tttSeen) return;
  var me = document.currentScript, app = (me && me.getAttribute('data-app')) || '';
  var PFLX = ['pflx', 'pathways', 'arena', 'xcoin', 'darkcampus', 'xlive'];
  if (app === 'lite') app = 'xlive';
  if (PFLX.concat('nexus', 'helm', 'trellis', 'hub').indexOf(app) < 0) return;
  window.__tttSeen = app;
  var URL_ = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/app-seen/v1/seen', EVERY = 4 * 60 * 1000;
  var last = 0, lastTok = '', badTok = '';
  // PFLX loads some apps out of sight and keeps others open behind the page: inside a frame, only an app on screen counts
  var framed = window.parent !== window, shown = !framed;

  function get(k) { // either storage; blocked storage reads as empty
    var v = null;
    try { v = localStorage.getItem(k); } catch (e) { /* blocked */ }
    if (!v) try { v = sessionStorage.getItem(k); } catch (e) { /* blocked */ }
    return v || '';
  }
  function obj(k) { try { return JSON.parse(get(k)) || {}; } catch (e) { return {}; } }
  function token() { // each app's own place for its sign-in
    if (PFLX.indexOf(app) >= 0) return obj('pflx_auth_v1').token || '';
    if (app === 'nexus') return get('nexus.pflx.token');
    if (app === 'trellis') { var t = obj('trellis.auth'); if (!t.api) t = obj('trellis.auth.keep'); return (t.api && t.token) || obj('ttt.session').token || ''; }
    if (app === 'helm') return obj('ttt.session').token || get('helmHostToken');
    return obj('ttt.session').token || '';
  }
  function tick() {
    if (!shown || document.visibilityState === 'hidden') return;
    var t = token(), now = Date.now();
    if (!t || t === badTok || (t === lastTok && now - last < EVERY)) return;
    last = now; lastTok = t;
    try {
      fetch(URL_, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, body: JSON.stringify({ app: app, token: t }) })
        .then(function (r) { if (r.status === 401) badTok = t; }, function () { last = 0; /* offline: the next tick tries again */ });
    } catch (e) { /* never get in the app's way */ }
  }
  if (framed) {
    if (!window.IntersectionObserver) return;
    new IntersectionObserver(function (e) { shown = e[e.length - 1].isIntersecting; }).observe(document.documentElement);
  } else tick(); // in a frame the first send waits, so PFLX can hand over the new person's sign-in on a shared computer
  setInterval(tick, 20000); // cheap check, so a sign-in after loading counts; it sends at most every 4 minutes
  document.addEventListener('visibilitychange', tick);
})();
