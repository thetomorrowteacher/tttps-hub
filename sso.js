/* TTT Prototype Suite single sign-on (sso.js), 15 Dec 2026.
   Sign in once (hub, Helm, Trellis, any suite app) and every suite app opens signed in. Sign out anywhere, out everywhere.

   Load it FIRST in <head>, as a plain (not module, not async) script, before the app's own scripts:
     <script src="https://hub.thetomorrowteacher.org/sso.js" data-app="trellis"></script>
   data-app picks the adapter that hands the suite sign-in to that app's own sign-in:
     trellis  writes Trellis's own session (trellis.auth) from the suite sign-in, and the other way round
     nexus    turns the suite sign-in into the PFLX player sign-in Nexus Studio uses (nexus.pflx.token);
              the first time, it asks once for the PFLX brand name + PIN to link the player to the school account
     (none)   only shares the suite session (hub, Helm: they already read ttt.session)

   How the session travels:
   - Same origin (one app address): localStorage / sessionStorage "ttt.session", as before.
   - Across subdomains (trellis., nexusstudio., helm., morpheus.thetomorrowteacher.org): a cookie "ttt_sso" for the
     whole thetomorrowteacher.org domain mirrors it. Once a page has used the cookie, the cookie decides: no cookie
     means someone signed out, so this page signs out too.
   - Another address (the Chrome tray, prototypeflx.com): the opener asks ttt-sso for a one-time code and adds
     #ttt=<code> to the link; this file swaps it for the sign-in and removes it from the address bar.
   Nothing here sees or stores a PIN except the one-time link form, which sends it straight to ttt-sso. */
(function () {
  'use strict';
  if (window.TTT_SSO) return;
  var SSO = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/ttt-sso';
  var TAPI = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-api';
  var KEY = 'ttt.session', CK = 'ttt_sso';
  var me = document.currentScript, APP = (me && me.getAttribute('data-app')) || '';
  var host = location.hostname, DOMAIN = /(^|\.)thetomorrowteacher\.org$/.test(host) ? 'thetomorrowteacher.org' : '';
  var LS = null, SS = null; try { LS = window.localStorage; SS = window.sessionStorage; } catch (e) { /* storage blocked */ }
  var P = window.Storage && Storage.prototype, rawSet = P && P.setItem, rawRemove = P && P.removeItem, rawGet = P && P.getItem;
  var quiet = 0; // our own writes don't trigger the mirrors

  function rd(s, k) { try { return s ? JSON.parse(rawGet.call(s, k) || 'null') : null; } catch (e) { return null; } }
  function wr(s, k, v) { if (!s) return; quiet++; try { v == null ? rawRemove.call(s, k) : rawSet.call(s, k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* full or blocked */ } quiet--; }
  function okTok(t) { return /^[0-9a-f]{64}$/.test(String(t || '')); }

  /* ---------- the cookie for the whole domain ---------- */
  function ckGet() {
    if (!DOMAIN) return null;
    var m = document.cookie.match(/(?:^|;\s*)ttt_sso=([^;]*)/);
    if (!m) return null;
    try { var v = JSON.parse(decodeURIComponent(m[1])); return v && okTok(v.t) ? v : null; } catch (e) { return null; }
  }
  function ckSet(sess, keep) {
    if (!DOMAIN) return;
    var base = '; Domain=' + DOMAIN + '; Path=/; Secure; SameSite=Lax';
    if (!sess || !okTok(sess.token)) { document.cookie = CK + '=' + base + '; Max-Age=0'; return; }
    var m = sess.me || {}, slim = { id: m.id, email: m.email, name: m.name, roles: m.roles, portal: m.portal, school: m.school, schoolName: m.schoolName };
    document.cookie = CK + '=' + encodeURIComponent(JSON.stringify({ t: sess.token, k: keep ? 1 : 0, m: slim })) + base + (keep ? '; Max-Age=2592000' : '');
  }

  /* ---------- the suite session (same key every suite file uses) ---------- */
  function where() { return rd(LS, KEY) ? LS : SS; }
  function getS() { return rd(LS, KEY) || rd(SS, KEY); }
  function putS(sess, keep) {
    wr(LS, KEY, null); wr(SS, KEY, null);
    if (sess) wr(keep ? LS : SS, KEY, sess);
    ckSet(sess, keep);
    if (DOMAIN) wr(LS, 'ttt.sso.ck', sess ? '1' : null);
  }

  // 1. a hand-off code from the hub or the tray (#ttt=<code>): swap it for the sign-in, then tidy the address bar
  var hm = location.hash.match(/(^#|&)ttt=([0-9a-f]{32})(&|$)/);
  if (hm) {
    try { history.replaceState(null, '', location.pathname + location.search + location.hash.replace(/(^#|&)ttt=[0-9a-f]{32}/, '$1').replace(/&$/, '').replace(/^#&/, '#').replace(/^#$/, '')); } catch (e) { /* */ }
    try {
      var x = new XMLHttpRequest(); x.open('POST', SSO + '/v1/redeem', false); x.setRequestHeader('content-type', 'application/json');
      x.send(JSON.stringify({ code: hm[2] }));
      var j = JSON.parse(x.responseText || '{}');
      if (x.status === 200 && okTok(j.token)) putS({ token: j.token, me: j.me }, false);
    } catch (e) { /* offline: the app's own sign-in shows */ }
  }
  // 2. the cookie, on thetomorrowteacher.org: it carries the sign-in between subdomains and wins over this page's copy
  if (DOMAIN) {
    var c = ckGet(), s = getS();
    if (c && (!s || s.token !== c.t)) putS({ token: c.t, me: c.m || null }, !!c.k);
    else if (!c && s && rawGet.call(LS, 'ttt.sso.ck')) putS(null);        // signed out on another subdomain
    else if (!c && s) ckSet(s, where() === LS);                              // first visit since this file arrived
  }

  /* ---------- mirror the app's own writes: any page that signs in or out updates the cookie ---------- */
  var watchers = {};
  if (P && !P.__tttSso) {
    P.__tttSso = 1;
    P.setItem = function (k, v) { var o = watchers[k] ? rawGet.call(this, k) : null; rawSet.call(this, k, v); if (!quiet && watchers[k]) try { watchers[k](v, this, o); } catch (e) { /* */ } };
    P.removeItem = function (k) { var o = watchers[k] ? rawGet.call(this, k) : null; rawRemove.call(this, k); if (!quiet && watchers[k]) try { watchers[k](null, this, o); } catch (e) { /* */ } };
  }
  watchers[KEY] = function (v, store) {
    var sess = null; try { sess = v ? JSON.parse(v) : null; } catch (e) { /* */ }
    if (sess && okTok(sess.token)) { ckSet(sess, store === LS); if (DOMAIN) wr(LS, 'ttt.sso.ck', '1'); }
    else setTimeout(function () { if (!getS()) { ckSet(null); adapterOut(); } }, 0); // a sign-in rewrites by removing first
  };
  function signOutAll() { var s = getS(); putS(null); adapterOut(); if (s && okTok(s.token)) try { fetch(TAPI + '/v1/logout', { method: 'POST', headers: { authorization: 'Bearer ' + s.token }, keepalive: true }); } catch (e) { /* */ } }

  /* ---------- adapters ---------- */
  var adapterOut = function () {};
  function api(path, body, sync) {
    var s = getS(); if (!s || !okTok(s.token)) return null;
    var x = new XMLHttpRequest(); x.open('POST', SSO + path, !sync); x.setRequestHeader('content-type', 'application/json'); x.setRequestHeader('authorization', 'Bearer ' + s.token);
    if (sync) { try { x.send(JSON.stringify(body || {})); return { status: x.status, body: JSON.parse(x.responseText || '{}') }; } catch (e) { return null; } }
    return new Promise(function (ok) { x.onload = function () { var b = {}; try { b = JSON.parse(x.responseText || '{}'); } catch (e) { /* */ } ok({ status: x.status, body: b }); }; x.onerror = function () { ok({ status: 0, body: { error: 'Could not reach the suite. Check your internet connection.' } }); }; x.send(JSON.stringify(body || {})); });
  }

  if (APP === 'trellis') {
    // Trellis keeps {mode:"invite", api:true, token, ...} in sessionStorage "trellis.auth" (and "trellis.auth.keep" when kept).
    var TK = 'trellis.auth';
    var t = rd(SS, TK) || rd(LS, 'trellis.auth.keep'), s = getS();
    if (s && okTok(s.token) && s.me && s.me.id && (!t || !t.api || t.token !== s.token)) {
      var m = s.me, st = { mode: 'invite', api: true, token: s.token, id: m.id, roles: m.roles || [m.portal], name: m.name || String(m.email || '').split('@')[0], email: m.email || '', school: m.school || '', schoolName: m.schoolName || '', via: m.portal || (m.roles || [])[0], sso: 1 };
      wr(SS, TK, st); if (where() === LS) wr(LS, 'trellis.auth.keep', st);
    } else if (!s && t && t.api && okTok(t.token)) {
      putS({ token: t.token, me: { id: t.id, email: t.email, name: t.name, roles: t.roles || [], portal: t.via, school: t.school, schoolName: t.schoolName } }, !!rd(LS, 'trellis.auth.keep'));
    }
    watchers[TK] = function (v) {
      var x = null; try { x = v ? JSON.parse(v) : null; } catch (e) { /* */ }
      if (x && x.api && okTok(x.token)) { var cur = getS(); if (!cur || cur.token !== x.token) putS({ token: x.token, me: { id: x.id, email: x.email, name: x.name, roles: x.roles || [], portal: x.via, school: x.school, schoolName: x.schoolName } }, !!rd(LS, 'trellis.auth.keep')); }
      else if (!x && getS()) signOutAll();
    };
    adapterOut = function () { wr(SS, TK, null); wr(LS, 'trellis.auth.keep', null); };
  }

  var link = null;
  if (APP === 'nexus') {
    // Nexus Studio signs in as a PFLX player: localStorage nexus.pflx.token / nexus.pflx.player (ttt-bridge.js).
    var NT = 'nexus.pflx.token', NP = 'nexus.pflx.player', NS = 'nexus.pflx.sso';
    var s2 = getS();
    if (!s2 && rawGet.call(LS, NS)) { wr(LS, NT, null); wr(LS, NP, null); wr(LS, NS, null); }  // signed out of the suite
    if (s2 && okTok(s2.token) && !rawGet.call(LS, NT)) {
      var r = api('/v1/pflx', {}, true);
      if (r && r.status === 200 && r.body.token) {
        var p = r.body.player || {};
        wr(LS, NT, r.body.token); wr(LS, NP, { id: p.id, name: p.brand || p.name || 'Player', host: !!p.host }); wr(LS, NS, '1');
      } else if (r && r.status === 404 && r.body.needLink) link = { hint: r.body.hint || '' };
    }
    // Nexus drops its token on "Sign out" and when the token runs out (it lasts 12 hours). Ran out: fetch a fresh one
    // and reload. Signed out: sign out of the whole suite.
    var expOf = function (tok) { try { var b = String(tok || '').split('.')[0].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(b + '==='.slice((b.length + 3) % 4))).exp || 0; } catch (e) { return 0; } };
    watchers[NT] = function (v, store, old) {
      if (v || !rawGet.call(LS, NS)) return;
      if (getS() && expOf(old) && expOf(old) < Date.now() + 60e3) {
        var r2 = api('/v1/pflx', {}, true);
        if (r2 && r2.status === 200 && r2.body.token) { wr(LS, NT, r2.body.token); setTimeout(function () { location.reload(); }, 50); return; }
      }
      wr(LS, NS, null); if (getS()) signOutAll();
    };
    adapterOut = function () { if (rawGet.call(LS, NS)) { wr(LS, NT, null); wr(LS, NP, null); wr(LS, NS, null); } };
  }

  /* ---------- the one-time "link your PFLX player" form (Nexus Studio, first visit only) ---------- */
  function linkForm(hint) {
    var css = '.tsso-scrim{position:fixed;inset:0;z-index:2147483600;background:rgba(3,6,18,.72);display:grid;place-items:center;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '.tsso-card{width:min(400px,calc(100vw - 32px));background:#0b1226;color:#e8edf7;border:1px solid rgba(0,212,255,.35);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.5);padding:24px;display:grid;gap:12px}' +
      '.tsso-card h2{margin:0;font-size:20px;font-weight:600}.tsso-card p{margin:0;color:#aab4c8}.tsso-card label{display:grid;gap:4px;font-size:12px;color:#aab4c8}' +
      '.tsso-card input{font:inherit;font-size:15px;padding:9px 11px;border:1px solid #2b3a5c;border-radius:8px;background:#050a19;color:#fff}' +
      '.tsso-card input:focus-visible,.tsso-card button:focus-visible{outline:2px solid #00d4ff;outline-offset:2px}' +
      '.tsso-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.tsso-card button{font:inherit;padding:9px 16px;border-radius:8px;border:1px solid #2b3a5c;background:transparent;color:#e8edf7;cursor:pointer}' +
      '.tsso-card button.pri{border:0;background:linear-gradient(90deg,#0e7490,#7c3aed);color:#fff}.tsso-card button[disabled]{opacity:.55;cursor:default}.tsso-err{color:#ff8a9a!important}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var wrap = document.createElement('div'); wrap.className = 'tsso-scrim';
    wrap.innerHTML = '<form class="tsso-card" role="dialog" aria-modal="true" aria-labelledby="tsso-h"><h2 id="tsso-h">Link your PFLX player</h2>' +
      '<p>You only do this once. Enter the brand name (or email) and PIN you use on PFLX, and Nexus Studio and PFLX will open signed in from now on.</p>' +
      '<label>PFLX brand name or email<input name="who" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>' +
      '<p class="tsso-msg" aria-live="polite"></p><div class="tsso-row"><button type="button" data-later>Not now</button><button class="pri" type="submit">Link and open</button></div></form>';
    var f = wrap.querySelector('form'), msg = wrap.querySelector('.tsso-msg'), go = wrap.querySelector('.pri');
    f.who.value = hint || '';
    wrap.querySelector('[data-later]').onclick = function () { wrap.remove(); };
    f.onsubmit = function (e) {
      e.preventDefault(); go.disabled = true; msg.className = 'tsso-msg'; msg.textContent = 'Linking…';
      api('/v1/link', { who: f.who.value.trim(), pin: f.pin.value.trim() }).then(function (r) {
        f.pin.value = '';
        if (r && r.status === 200) { msg.textContent = 'Linked. Opening…'; location.reload(); return; }
        go.disabled = false; msg.className = 'tsso-msg tsso-err'; msg.textContent = (r && r.body && r.body.error) || 'That did not work. Try again in a moment.';
      });
    };
    document.body.appendChild(wrap); (hint ? f.pin : f.who).focus();
  }
  if (link) { if (document.body) linkForm(link.hint); else document.addEventListener('DOMContentLoaded', function () { linkForm(link.hint); }); }

  /* ---------- public helpers (hub, tray, any app) ---------- */
  window.TTT_SSO = {
    app: APP,
    session: getS,
    signOut: signOutAll,
    // a link that carries the sign-in to another address: await TTT_SSO.handoffUrl('https://…')
    handoffUrl: function (url) {
      return api('/v1/handoff', {}).then(function (r) {
        if (!r || r.status !== 200 || !r.body.code) return url;
        var u = url.split('#'); return u[0] + '#' + (u[1] ? u[1] + '&' : '') + 'ttt=' + r.body.code;
      }, function () { return url; });
    },
    status: function () { var s = getS(); if (!s) return Promise.resolve(null); return new Promise(function (ok) { var x = new XMLHttpRequest(); x.open('GET', SSO + '/v1/status'); x.setRequestHeader('authorization', 'Bearer ' + s.token); x.onload = function () { try { ok(JSON.parse(x.responseText)); } catch (e) { ok(null); } }; x.onerror = function () { ok(null); }; x.send(); }); },
    linkPflx: function () { var s = getS(); if (s) linkForm(''); },
  };
})();
