/* PFLX OS bridge (pflx_os v1, 15 Dec 2026). Connects a suite app to PFLX's Universal Command, the Master Host's
   dashboard inside Prototype FLX. When the app runs inside it, PFLX says hello and this answers, so PFLX shows
   the app as connected. Standalone (not inside PFLX), it does nothing.
   Loaded for you by tttps.js and tttps-signin.js, or on its own:
     <script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-os.js"></script>
   Add a button to the X-Bot Universal Remote:
     PFLX_OS_BRIDGE.control('next', 'Next slide', () => goNext(), 'Class screen')   // returns a remove function
   Show a line of status under the app on the remote:
     PFLX_OS_BRIDGE.status('Checkpoint Beta, 12 of 18 turned in')
   Only PFLX's own site can talk to it, and nothing private (no token, no names) is sent. */
(function () {
  if (window.PFLX_OS_BRIDGE) return;
  var ORIGINS = ['https://www.prototypeflx.com', 'https://prototypeflx.com'];
  var os = { parent: null, origin: '', appId: '', controls: new Map(), statusText: '', timer: 0 };
  function send(m) {
    if (!os.parent) return;
    m.v = 1; m.appId = os.appId;
    try { os.parent.postMessage(m, os.origin); } catch (e) { /* PFLX tab closed */ }
  }
  function ready() {
    var list = [];
    os.controls.forEach(function (c, id) { list.push({ id: id, label: c.label, group: c.group }); });
    send({ type: 'pflx_os_ready', controls: list });
  }
  function announce() { clearTimeout(os.timer); os.timer = setTimeout(ready, 50); }
  if (window.parent !== window) window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent || ORIGINS.indexOf(ev.origin) < 0) return;
    var d = ev.data; if (!d || d.v !== 1 || typeof d.type !== 'string') return;
    if (d.type === 'pflx_os_hello') {
      os.parent = ev.source; os.origin = ev.origin; os.appId = String(d.appId || '');
      ready(); if (os.statusText) send({ type: 'pflx_os_status', text: os.statusText });
    } else if (d.type === 'pflx_os_command') {
      var c = os.controls.get(String(d.control));
      if (c) { try { c.run(); } catch (e) { console.warn('[pflx-os] control failed', d.control, e); } }
    }
  });
  window.PFLX_OS_BRIDGE = {
    get embedded() { return !!os.parent; },
    control: function (id, label, run, group) {
      id = String(id); os.controls.set(id, { label: String(label), run: run, group: group || '' }); announce();
      return function () { os.controls.delete(id); announce(); };
    },
    status: function (text) { os.statusText = String(text || ''); send({ type: 'pflx_os_status', text: os.statusText }); }
  };
})();
