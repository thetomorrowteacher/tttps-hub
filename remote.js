/* X-Bot Remote web app (16 Dec 2026). Signed in with the suite's one sign-in; this browser pairs itself as a remote,
   lists the person's open suite screens (Helm, Trellis, Nexus Studio, ...) with their X-Bot controls, and sends taps
   through the xbot-remote relay. The same page pairs the iPhone/iPad widget by its code. */
(function () {
  'use strict';
  var RELAY = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/xbot-remote';
  var R = { tok: '', dev: '', screens: [], pick: '', err: '', busy: false, devs: null, last: 0, sent: {} };
  var $ = function (id) { return document.getElementById(id); };
  var el = function (t, a, kids) {
    var n = document.createElement(t);
    if (a) Object.keys(a).forEach(function (k) {
      if (k === 'text') n.textContent = a[k];
      else if (k === 'html') n.innerHTML = a[k];
      else if (k === 'on') Object.keys(a.on).forEach(function (e) { n.addEventListener(e, a.on[e]); });
      else n.setAttribute(k, a[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  };
  var ICON = {
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    screen: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 20h8M12 16v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  var newId = function (n) { var a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', b = new Uint8Array(n), s = ''; crypto.getRandomValues(b); for (var i = 0; i < n; i++) s += a[b[i] % 62]; return s; };
  var device = function () { var d = ''; try { d = localStorage.getItem('xbot.dev') || ''; } catch (e) { /* private mode */ } if (!/^[A-Za-z0-9]{32,64}$/.test(d)) { d = newId(40); try { localStorage.setItem('xbot.dev', d); } catch (e) { /* this visit only */ } } return d; };
  var asMe = function (m, path, body) {
    return fetch(RELAY + path, { method: m, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + R.tok }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401) throw new Error('signin'); return j; }); });
  };
  var asPhone = function (m, path, body) {
    return fetch(RELAY + path, { method: m, headers: { 'content-type': 'application/json', 'x-remote-device': R.dev }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  };
  var ownScreen = function () { try { return window.PFLX_OS_BRIDGE && window.PFLX_OS_BRIDGE.remote ? window.PFLX_OS_BRIDGE.remote.screen : ''; } catch (e) { return ''; } };

  /* ---------- the remote ---------- */
  var poll = function () {
    if (R.busy) return Promise.resolve();
    R.busy = true;
    return asPhone('GET', '/v1/remote/state').then(function (j) {
      if (j && j.paired === false && j.pair) {
        // this browser pairs itself: the person is signed in here
        return asMe('POST', '/v1/pair', { code: j.pair, label: /iPad/.test(navigator.userAgent) ? 'iPad web remote' : /iPhone|Android/.test(navigator.userAgent) ? 'Phone web remote' : 'Web remote' })
          .then(function () { window.dispatchEvent(new Event('xbot:paired')); loadDevs(); return asPhone('GET', '/v1/remote/state'); });
      }
      return j;
    }).then(function (j) {
      R.err = j && j.error ? 'The remote server is busy. Trying again.' : '';
      var own = ownScreen();
      R.screens = (j && Array.isArray(j.screens) ? j.screens : []).filter(function (s) { return s.id !== own && s.controls && s.controls.length; });
      if (!R.screens.some(function (s) { return s.id === R.pick; })) R.pick = R.screens.length ? R.screens[0].id : '';
      R.last = Date.now();
    }).catch(function () { R.err = 'Can’t reach the remote server. Check your connection.'; })
      .then(function () { R.busy = false; paint(); });
  };
  var tap = function (s, c, btn) {
    if (btn) btn.disabled = true;
    R.sent[s.id] = Date.now();
    asPhone('POST', '/v1/remote/cmd', { screen: s.id, control: c.id }).then(function (r) {
      if (r && r.ok === false) R.err = r.error || 'That did not go through.';
      if (navigator.vibrate) navigator.vibrate(10);
    }).catch(function () { R.err = 'That tap did not go through.'; })
      .then(function () { if (btn) btn.disabled = false; setTimeout(poll, 1200); paint(); });
  };
  var mmss = function (ms) { var t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  var paint = function () {
    var box = $('remote-body'); if (!box) return;
    box.textContent = '';
    if (R.err) box.appendChild(el('p', { class: 'msg bad', role: 'alert', text: R.err }));
    if (!R.screens.length) {
      box.appendChild(el('div', { class: 'empty' }, [el('span', { html: ICON.screen }), el('p', { class: 'mute', text: 'No screens open. Open Helm, Trellis or Nexus Studio on another screen, signed in as you, and it shows up here.' })]));
      return;
    }
    if (R.screens.length > 1) {
      box.appendChild(el('div', { class: 'tabs', role: 'group', 'aria-label': 'Screens' }, R.screens.map(function (s) {
        return el('button', { type: 'button', 'aria-pressed': s.id === R.pick ? 'true' : 'false', text: s.app, on: { click: function () { R.pick = s.id; paint(); } } });
      })));
    }
    var s = R.screens.filter(function (x) { return x.id === R.pick; })[0]; if (!s) return;
    var inf = s.info || {}, ctl = {}; s.controls.forEach(function (c) { ctl[c.id] = c; });
    var waiting = R.sent[s.id] && Date.now() - R.sent[s.id] < 8000 && s.pending > 0;
    var card = el('div', { class: 'scr on' }, [
      el('div', { class: 'scr-hd' }, [el('b', { text: s.app }), el('span', { class: 'live', text: waiting ? 'Sent, waiting for the screen' : 'Live' })]),
      inf.title && !(inf.end > Date.now() && /^\d+:\d\d$/.test(inf.title)) ? el('p', { class: 'now', text: inf.title }) : null,
      inf.sub || s.status ? el('p', { class: 'mute', text: inf.sub || s.status }) : null,
      inf.end && inf.end > Date.now() ? el('p', { class: 'timer', 'data-end': String(inf.end), text: mmss(inf.end - Date.now()) }) : null,
      inf.next ? el('p', { class: 'mute', text: 'Up next: ' + inf.next }) : null
    ]);
    var main = inf.main && ctl[inf.main], back = inf.back && ctl[inf.back];
    if (main) {
      var bb = back ? el('button', { type: 'button', 'aria-label': back.label, html: ICON.left }) : el('span');
      if (back) bb.addEventListener('click', function () { tap(s, back, bb); });
      var mb = el('button', { type: 'button', class: 'main', html: '<span>' + main.label.replace(/[<&>]/g, '') + '</span>' + ICON.right });
      mb.addEventListener('click', function () { tap(s, main, mb); });
      card.appendChild(el('div', { class: 'big' }, [bb, mb]));
    }
    var groups = {}, order = [];
    s.controls.forEach(function (c) { if (c === main || c === back) return; var g = c.group || 'Controls'; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(c); });
    order.forEach(function (g) {
      card.appendChild(el('div', { class: 'grp' }, [el('h3', { text: g }), el('div', { class: 'chips' }, groups[g].map(function (c) {
        var b = el('button', { type: 'button', text: c.label }); b.addEventListener('click', function () { tap(s, c, b); }); return b;
      }))]));
    });
    box.appendChild(card);
  };
  setInterval(function () { document.querySelectorAll('.timer[data-end]').forEach(function (t) { t.textContent = mmss(Number(t.getAttribute('data-end')) - Date.now()); }); }, 500);

  /* ---------- pairing a phone or widget ---------- */
  var ago = function (iso) { var t = Date.parse(iso || ''); if (!t) return 'never'; var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  var loadDevs = function () {
    asMe('GET', '/v1/devices').then(function (j) {
      var ul = $('devs'); ul.textContent = '';
      (j.devices || []).forEach(function (d) {
        var rm = el('button', { type: 'button', text: 'Remove', 'aria-label': 'Remove ' + d.label });
        rm.addEventListener('click', function () { asMe('POST', '/v1/unpair', { id: d.id }).then(loadDevs); });
        ul.appendChild(el('li', null, [el('b', { text: d.label }), el('span', { class: 'mute', text: 'Last seen ' + ago(d.seenAt) }), rm]));
      });
    }).catch(function () { /* the list stays as it was */ });
  };
  var pair = function () {
    var code = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), label = $('label').value.trim(), msg = $('pair-msg');
    if (code.length !== 6) { msg.className = 'msg bad'; msg.textContent = 'Type the 6 letters and numbers your phone shows.'; return; }
    msg.className = 'msg'; msg.textContent = 'Pairing…';
    asMe('POST', '/v1/pair', { code: code, label: label }).then(function (r) {
      if (r && r.ok) { msg.className = 'msg ok'; msg.textContent = 'Paired. Tap the widget, or wait a few minutes, and your screens show up there.'; $('code').value = ''; window.dispatchEvent(new Event('xbot:paired')); loadDevs(); }
      else { msg.className = 'msg bad'; msg.textContent = (r && r.error) || 'That code did not work.'; }
    }).catch(function () { msg.className = 'msg bad'; msg.textContent = 'Can’t reach the remote server.'; });
  };
  $('pair-go').addEventListener('click', pair);
  $('code').addEventListener('keydown', function (e) { if (e.key === 'Enter') pair(); });

  /* ---------- start ---------- */
  var loop = function () { if (!document.hidden) poll(); setTimeout(loop, document.hidden ? 8000 : 2000); };
  window.TTTPS_SIGNIN.require({ app: 'xbot', logoAlt: 'X-Bot Remote', tagline: 'X-Bot Remote' }).then(function (s) {
    R.tok = s.token; R.dev = device(); loadDevs(); loop();
  });
})();
