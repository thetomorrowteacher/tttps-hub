/* Helm on Cloudflare (12 Dec 2026): stands in for the claude.ai artifact runtime (window.claude.use).
 * Loaded before shim.js / app.js / cgame.js. Everything goes to the helm-api function in PFLX Supabase after a teacher
 * sign-in: the TTT Prototype Suite (school email + PIN through trellis-api, 14 Dec) or PFLX (brand name + PIN through pflx-auth). Nothing here holds student data; the data/ folder is not deployed:
 * data/<name>.json is answered from helm-api /v1/dataset/<name>.
 *   db       -> helm.docs under c/<path>   (get, set, onSnapshot; one poll of /v1/docs every 1.5 s)
 *   room     -> docs c/room/<event>        (emit/on; presence and peers are local only)
 *   mcp      -> only "Supabase execute_sql", and only the queries Helm itself sends, turned into typed /v1/rpc calls
 *   user     -> canEdit true for a signed-in Helm teacher
 *   dictation-> not offered (the page falls back to typing)
 */
(function () {
  'use strict';
  var BASE = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/';
  var API = BASE + 'helm-api';
  var ANON = (window.HELM_CF && window.HELM_CF.anonKey) || '';
  var TK = 'helmHostToken';
  var TAB = Math.random().toString(36).slice(2, 10);
  var token = '';
  /* TTT Prototype Suite (TTTPS) sign-in, 14 Dec: the suite's school email + PIN (trellis-api), kept for this tab in
     sessionStorage 'ttt.session' exactly like the suite hub's tttps.js, so a sign-in on the hub or Trellis in this tab counts here.
     The older PFLX brand name + PIN sign-in stays as a second way in (localStorage helmHostToken). */
  var SK = 'ttt.session';
  function ssGet(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function suiteToken() {
    if (window.TTTPS_SIGNIN) { var one = window.TTTPS_SIGNIN.session(); return one ? one.token : ''; }
    var st = (function () { try { return JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { return null; } })() || ssGet(SK); if (st && /^[0-9a-f]{64}$/.test(st.token || '')) return st.token;
    var t = ssGet('trellis.auth'); if (t && t.api && /^[0-9a-f]{64}$/.test(t.token || '')) return t.token;
    return '';
  }
  token = suiteToken();
  if (!token) { try { token = localStorage.getItem(TK) || ''; } catch (e) { /* private mode */ } }

  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function call(method, path, body) {
    var h = { 'content-type': 'application/json' };
    if (token) h.authorization = 'Bearer ' + token;
    return fetch(API + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.status === 401) { signOut(); throw err('signin', 'Sign in again'); }
          if (!r.ok) throw err(r.status === 403 ? 'not_granted' : 'tool_error', j.error || ('HTTP ' + r.status));
          return j;
        });
      });
  }

  /* ---------- sign-in gate ---------- */
  var ready, setReady;
  ready = new Promise(function (res) { setReady = res; });
  var ME = null;
  function signOut() { token = ''; try { localStorage.removeItem(TK); } catch (e) { /* ignore */ } if (window.TTTPS_SIGNIN) window.TTTPS_SIGNIN.signOut(); else { try { sessionStorage.removeItem(SK); localStorage.removeItem(SK); } catch (e) { /* ignore */ } } }
  var mode = 'suite';
  function gate() {
    if (!token) return showGate('');
    call('GET', '/v1/me').then(function (j) {
      var m = j && j.me;
      if (!m || (m.role !== 'owner' && m.role !== 'teacher')) { token = ''; try { localStorage.removeItem(TK); } catch (e) { /* ignore */ } return showGate('This account is not a Helm teacher yet. Ask the Helm owner to add you.'); }
      ME = m; hideGate(); if (window.TTTPS_SIGNIN) window.TTTPS_SIGNIN.hide(); setReady(true);
    }).catch(function (e) { showGate(e.code === 'signin' ? '' : 'Can’t reach Helm right now. Check your connection and try again.'); });
  }
  var box = null;
  /* 14 Dec: the one suite sign-in screen (tttps-signin.js from the suite hub, PFLX look, Helm logo large at the top).
     The old in-page form below is only used if that script could not load. */
  var HELM_SI = { app: 'helm', logo: 'helm-lockup-white.png', logoAlt: 'Helm', tagline: 'Take the helm of learning' };
  function suiteGate(msg) {
    var S = window.TTTPS_SIGNIN;
    HELM_SI.extra = [{ label: 'Sign in with PFLX instead', onClick: pflxGate }];
    S.mount(HELM_SI).then(function (s) { token = s ? s.token : ''; gate(); });
    if (msg) setTimeout(function () { var m = document.querySelector('#tttps-si .si-msg'); if (m) m.textContent = msg; }, 60);
  }
  function pflxGate() {
    window.TTTPS_SIGNIN.form({
      label: 'PFLX sign in', idLabel: 'Brand name', idPlaceholder: 'Your PFLX brand name', pinLen: 6, noRequest: true, dividerText: 'Or',
      extra: [{ label: 'Use school email instead', onClick: function () { suiteGate(''); } }],
      submit: function (who, pin, keep) {
        var h = { 'content-type': 'application/json' };
        if (ANON) { h.apikey = ANON; h.authorization = 'Bearer ' + ANON; }
        return fetch(BASE + 'pflx-auth', { method: 'POST', headers: h, body: JSON.stringify({ action: 'login', who: who, pin: pin }) })
          .then(function (r) { return r.json(); })
          .then(function (r) {
            if (!r || !r.ok || !r.token) { var M = { wrong_pin: 'That brand name and PIN don’t match. Try again.', too_many_attempts: 'Too many tries. Wait 15 minutes, then try again.' }; return M[r && r.error] || 'Sign-in didn’t work. Try again.'; }
            token = r.token; if (keep) { try { localStorage.setItem(TK, token); } catch (e) { /* this visit only */ } }
            return null;
          })
          .catch(function () { return 'Can’t reach Helm. Check your connection and try again.'; });
      },
      done: function () { window.TTTPS_SIGNIN.hide(); gate(); }
    });
  }
  function showGate(msg) {
    if (window.TTTPS_SIGNIN) return suiteGate(msg);
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { showGate(msg); }); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'cf-gate';
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'cf-gate-h');
      box.innerHTML = '<form class="cf-card" autocomplete="off">'
        + '<img src="helm-mark-white.png" alt="" class="cf-mark" onerror="this.remove()">'
        + '<h1 id="cf-gate-h">Sign in to Helm</h1>'
        + '<p class="cf-sub"></p>'
        + '<label for="cf-who"></label><input id="cf-who" name="who" required>'
        + '<label for="cf-pin">PIN</label><input id="cf-pin" name="pin" required inputmode="numeric" type="password" autocomplete="current-password">'
        + '<p class="cf-msg" role="alert"></p>'
        + '<button type="submit">Sign in</button>'
        + '<button type="button" class="cf-alt"></button></form>';
      var st = document.createElement('style');
      st.textContent = '#cf-gate{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,#1d3a6e,#0a1630 70%);font-family:inherit}'
        + '#cf-gate .cf-card{width:min(360px,92vw);padding:28px;border-radius:20px;background:rgba(255,255,255,.08);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.18);color:#fff;display:grid;gap:8px}'
        + '#cf-gate .cf-mark{width:48px;height:48px}#cf-gate h1{margin:4px 0 0;font-size:1.5rem}#cf-gate .cf-sub{margin:0 0 8px;opacity:.8}'
        + '#cf-gate label{font-size:.85rem;opacity:.85}#cf-gate input{padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.25);color:#fff;font:inherit}'
        + '#cf-gate input:focus-visible,#cf-gate button:focus-visible{outline:2px solid #6cc4ff;outline-offset:2px}'
        + '#cf-gate .cf-msg{min-height:1.2em;margin:4px 0;color:#ffb4b4;font-size:.9rem}'
        + '#cf-gate button{padding:12px;border:0;border-radius:12px;background:#d7263d;color:#fff;font:inherit;font-weight:700;cursor:pointer}#cf-gate button[disabled]{opacity:.6;cursor:wait}'
        + '#cf-gate .cf-alt{background:none;padding:6px;font-weight:500;opacity:.85;text-decoration:underline}';
      document.head.appendChild(st);
      document.body.appendChild(box);
      box.querySelector('form').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var who = box.querySelector('#cf-who').value.trim(), pin = box.querySelector('#cf-pin').value.trim(), b = box.querySelector('button');
        if (!who || !pin) return;
        b.disabled = true; box.querySelector('.cf-msg').textContent = '';
        if (mode === 'suite') { suiteLogin(who, pin, 'educator', b); return; }
        var h = { 'content-type': 'application/json' };
        if (ANON) { h.apikey = ANON; h.authorization = 'Bearer ' + ANON; }
        fetch(BASE + 'pflx-auth', { method: 'POST', headers: h, body: JSON.stringify({ action: 'login', who: who, pin: pin }) })
          .then(function (r) { return r.json(); })
          .then(function (r) {
            b.disabled = false;
            if (!r || !r.ok || !r.token) {
              var M = { wrong_pin: 'That brand name and PIN don’t match. Try again.', too_many_attempts: 'Too many tries. Wait 15 minutes, then try again.' };
              box.querySelector('.cf-msg').textContent = M[r && r.error] || 'Sign-in didn’t work. Try again.'; return;
            }
            token = r.token; try { localStorage.setItem(TK, token); } catch (e) { /* this visit only */ }
            box.querySelector('#cf-pin').value = '';
            gate();
          })
          .catch(function () { b.disabled = false; box.querySelector('.cf-msg').textContent = 'Can’t reach Helm. Check your connection and try again.'; });
      });
      box.querySelector('.cf-alt').addEventListener('click', function () { mode = mode === 'suite' ? 'pflx' : 'suite'; setMode(); box.querySelector('.cf-msg').textContent = ''; box.querySelector('#cf-who').focus(); });
      setMode();
    }
    box.hidden = false;
    box.querySelector('.cf-msg').textContent = msg || '';
    setTimeout(function () { var i = box.querySelector('#cf-who'); if (i) i.focus(); }, 30);
  }
  function setMode() {
    var su = mode === 'suite', w = box.querySelector('#cf-who'), p = box.querySelector('#cf-pin');
    box.querySelector('.cf-sub').textContent = su ? 'Use your TTT Prototype Suite sign-in: school email and 4-digit PIN.' : 'Use your PFLX brand name and PIN.';
    box.querySelector('label[for="cf-who"]').textContent = su ? 'School email' : 'Brand name';
    w.type = su ? 'email' : 'text'; w.autocomplete = su ? 'email' : 'username'; w.value = '';
    p.setAttribute('pattern', su ? '[0-9]{4}' : '[0-9]{4,6}'); p.maxLength = su ? 4 : 6; p.value = '';
    box.querySelector('.cf-alt').textContent = su ? 'Sign in with PFLX instead' : 'Sign in with the Prototype Suite instead';
  }
  function suiteLogin(email, pin, portal, b) {
    fetch(BASE + 'trellis-api/v1/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email, pin: pin, portal: portal }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        var j = x.j;
        if (x.r.status === 403 && portal === 'educator' && Array.isArray(j.roles) && j.roles.indexOf('admin') >= 0) return suiteLogin(email, pin, 'admin', b);
        b.disabled = false;
        if (!x.r.ok || !/^[0-9a-f]{64}$/.test(j.token || '')) { box.querySelector('.cf-msg').textContent = j.error || 'Sign-in didn’t work. Try again.'; return; }
        try { sessionStorage.setItem(SK, JSON.stringify({ token: j.token, me: j.me })); } catch (e) { /* this page only */ }
        token = j.token; box.querySelector('#cf-pin').value = '';
        gate();
      })
      .catch(function () { b.disabled = false; box.querySelector('.cf-msg').textContent = 'Can’t reach the Prototype Suite. Check your connection and try again.'; });
  }
  function hideGate() { if (box) box.hidden = true; }
  window.__helmSignOut = function () { signOut(); location.reload(); };

  /* ---------- db: helm.docs under c/ ---------- */
  var CACHE = {}, SUBS = {}, since = '', polling = false;
  function snap(p) { var d = CACHE[p]; return { id: p, exists: !!d, data: function () { return d ? JSON.parse(JSON.stringify(d)) : undefined; } }; }
  function fire(p) { (SUBS[p] || []).forEach(function (s) { try { s.cb(snap(p)); } catch (e) { console.error(e); } }); }
  function take(rows) {
    (rows || []).forEach(function (r) {
      var p = String(r.path || '').replace(/^c\//, '');
      var before = JSON.stringify(CACHE[p]);
      CACHE[p] = r.data;
      if (before !== JSON.stringify(r.data)) { fire(p); roomFire(p, r.data); }
    });
  }
  function poll() {
    if (polling || !ME) return; polling = true;
    call('GET', '/v1/docs?prefix=c/' + (since ? '&since=' + encodeURIComponent(since) : ''))
      .then(function (j) { take(j.docs); if (j.docs && j.docs.length) since = j.docs[j.docs.length - 1].updatedAt; else if (!since) since = j.now; })
      .catch(function () { /* next tick */ })
      .then(function () { polling = false; });
  }
  ready.then(function () { poll(); setInterval(poll, 1500); });
  var db = {
    doc: function (p) {
      p = String(p);
      return {
        get: function () { return ready.then(function () { return call('GET', '/v1/doc?path=' + encodeURIComponent('c/' + p)); }).then(function (j) { if (j.exists) CACHE[p] = j.data; else delete CACHE[p]; return snap(p); }); },
        set: function (data, opt) {
          var merge = opt && opt.merge;
          if (!merge) { CACHE[p] = JSON.parse(JSON.stringify(data)); fire(p); }
          return ready.then(function () { return call('POST', '/v1/doc', { path: 'c/' + p, op: merge ? 'merge' : 'set', data: data }); })
            .then(function (j) { if (merge && j.data) { CACHE[p] = j.data; fire(p); } });
        },
        delete: function () { delete CACHE[p]; fire(p); return ready.then(function () { return call('POST', '/v1/doc', { path: 'c/' + p, op: 'delete' }); }); },
        onSnapshot: function (cb, onErr) {
          var s = { cb: cb }; (SUBS[p] = SUBS[p] || []).push(s);
          ready.then(function () { return db.doc(p).get(); }).then(function () { cb(snap(p)); }).catch(function (e) { if (onErr) onErr(e); });
          return function () { SUBS[p] = (SUBS[p] || []).filter(function (x) { return x !== s; }); };
        }
      };
    }
  };

  /* ---------- room: events ride on docs c/room/<event> ---------- */
  var RH = {}, seenAt = {};
  function roomFire(p, d) {
    var m = /^room\/(.+)$/.exec(p); if (!m || !d) return;
    if (seenAt[p] && d.at <= seenAt[p]) return; seenAt[p] = d.at;
    if (d.by === TAB) return;
    (RH[m[1]] || []).forEach(function (cb) { try { cb({ data: d.data, isMe: false, from: d.by }); } catch (e) { console.error(e); } });
  }
  var room = {
    emit: function (ev, data) { var p = 'room/' + String(ev).replace(/[^A-Za-z0-9_-]/g, ''); var d = { data: data, by: TAB, at: Date.now() }; seenAt[p] = d.at; return db.doc(p).set(d); },
    on: function (ev, cb) { (RH[ev] = RH[ev] || []).push(cb); return function () { RH[ev] = RH[ev].filter(function (x) { return x !== cb; }); }; },
    presence: function () { return Promise.resolve(); },
    onPeers: function (cb) { try { cb([]); } catch (e) { /* ignore */ } return function () {}; }
  };

  /* ---------- mcp: Helm's own Supabase queries -> typed rpc ---------- */
  function rpc(fn, args) { return ready.then(function () { return call('POST', '/v1/rpc', { fn: fn, args: args }); }).then(function (j) { return j.rows; }); }
  function between(q, tag) { var a = q.indexOf(tag), b = q.indexOf(tag, a + tag.length); return a < 0 || b < 0 ? null : q.slice(a + tag.length, b); }
  function lit(s) { return s === 'null' || s == null ? null : String(s).replace(/^'|'$/g, ''); }
  function route(q) {
    var m, one = function (fn, args) { return rpc(fn, args).then(function (r) { return [{ r: r }]; }); };
    if (/jsonb_array_length\(d->'cards'\)/.test(q)) return rpc('q_decks', []);
    if ((m = /dk->>'id'='([^']*)'/.exec(q))) return rpc('q_deck', [m[1]]);
    if ((m = /from public\.pflx_school_links where school_class='([^']*)'/.exec(q))) return rpc('q_pflx_ids', [m[1]]);
    if ((m = /helm\.ba_deck_put\('([^']*)',\$n\$([\s\S]*?)\$n\$,'([^']*)','([^']*)',/.exec(q))) return one('ba_deck_put', [m[1], m[2], m[3], m[4], JSON.parse(between(q, '$d$'))]);
    if ((m = /helm\.game_poll\('(\d{6})'\)/.exec(q))) return one('game_poll', [m[1]]);
    if ((m = /helm\.game_new\('([^']*)'/.exec(q))) return one('game_new', [m[1], JSON.parse(between(q, '$cg$'))]);
    if ((m = /helm\.game_cmd\('(\d{6})'/.exec(q))) return one('game_cmd', [m[1], JSON.parse(between(q, '$cg$'))]);
    if ((m = /helm\.game_current\('([^']*)'\)/.exec(q))) return one('game_current', [m[1]]);
    if ((m = /helm\.xlive_fx\('([^']*)',(null|'[^']*'),(?:null|\$xl\$[\s\S]*?\$xl\$),(null|\d+),/.exec(q))) return one('xlive_fx', [m[1], lit(m[2]), between(q, '$xl$'), m[3] === 'null' ? null : Number(m[3])]);
    if ((m = /helm\.scene_clear_to\('([^']*)'\)/.exec(q))) return one('scene_clear_to', [m[1]]);
    if ((m = /helm\.scene_to\('([^']*)',array\[([^\]]*)\]::text\[\],[\s\S]*,'(group|student)'\)/.exec(q))) {
      var ids = m[2].split(',').map(function (s) { return s.trim().replace(/^'|'$/g, ''); }).filter(Boolean);
      return one('scene_to', [m[1], ids, JSON.parse(between(q, '$sc$')), m[3]]);
    }
    if ((m = /helm\.scene_set\('([^']*)',\s*(?:\$sc\$|')/.exec(q))) { var j = between(q, '$sc$'); if (j == null) { var k = /'(\{[^']*\})'::jsonb/.exec(q); j = k ? k[1] : '{}'; } return one('scene_set', [m[1], JSON.parse(j)]); }
    if (/helm\.bridge_send\(\$br\$/.test(q)) return one('bridge_send', [JSON.parse(between(q, '$br$'))]);
    if ((m = /helm\.bridge_result\((\d+)\)/.exec(q))) return one('bridge_result', [Number(m[1])]);
    var Q = "'((?:[^']|'')*)'", unq = function (x) { return x == null ? null : x.replace(/''/g, "'"); };
    if ((m = new RegExp('helm\\.markup_get\\(array\\[([^\\]]*)\\]::text\\[\\]\\)').exec(q))) {
      var mids = (m[1].match(/'((?:[^']|'')*)'/g) || []).map(function (s) { return unq(s.slice(1, -1)); });
      return one('markup_get', [mids]);
    }
    if ((m = new RegExp('helm\\.markup_put\\(' + Q + ',(null|' + Q + '),(null|' + Q + '),\\$mk\\$').exec(q))) {
      var st = /\$mk\$::jsonb,'(draft|released)'/.exec(q);
      return one('markup_put', [unq(m[1]), m[2] === 'null' ? null : unq(m[3]), m[4] === 'null' ? null : unq(m[5]), JSON.parse(between(q, '$mk$')), st ? st[1] : 'draft']);
    }
    if ((m = new RegExp('helm\\.markup_reply\\(' + Q + ",'teacher','Teacher',\\$mr\\$").exec(q))) return one('markup_reply', [unq(m[1]), between(q, '$mr$')]);
    if ((m = new RegExp('helm\\.poll_tally\\(' + Q + ',' + Q + '\\)').exec(q))) return one('poll_tally', [unq(m[1]), unq(m[2])]);
    if ((m = new RegExp('helm\\.evidence_poll\\(' + Q + ',' + Q + ',\\$pq\\$').exec(q))) {
      var ev = /\$po\$::jsonb,(null|-?\d+),(null|'(?:[^']|'')*'),'helm'\)/.exec(q);
      return one('evidence_poll', [unq(m[1]), unq(m[2]), between(q, '$pq$'), JSON.parse(between(q, '$po$')), ev && ev[1] !== 'null' ? Number(ev[1]) : null, ev && ev[2] !== 'null' ? unq(ev[2].slice(1, -1)) : null]);
    }
    if ((m = new RegExp('helm\\.evidence_markup\\(' + Q + ',null\\)').exec(q))) return one('evidence_markup', [unq(m[1]), null]);
    return Promise.reject(err('blocked_by_policy', 'This query is not offered on the Cloudflare Helm'));
  }
  var mcp = {
    listTools: function () { return Promise.resolve({ servers: [{ server: 'Supabase', tools: [{ name: 'execute_sql' }] }] }); },
    callTool: function (server, tool, args) {
      if (!/supabase/i.test(String(server)) || tool !== 'execute_sql') return Promise.reject(err('server_not_connected', 'Only Helm’s own data calls work on the Cloudflare Helm'));
      return route(String(args && args.query || '')).then(function (rows) {
        return { content: [{ type: 'text', text: '<untrusted-data-cf>' + JSON.stringify(rows == null ? [] : rows) + '</untrusted-data-cf>' }] };
      });
    }
  };
  window.__helmCfRoute = route; // for tests

  /* ---------- user ---------- */
  var user = {
    canEdit: function () { return ready.then(function () { return true; }); },
    me: function () { return ready.then(function () { return ME; }); }
  };

  window.claude = window.claude || {};
  window.claude.use = function (name) {
    if (name === 'db') return Promise.resolve(db);
    if (name === 'room') return Promise.resolve(room);
    if (name === 'mcp') return Promise.resolve(mcp);
    if (name === 'user') return Promise.resolve(user);
    return Promise.resolve(null);
  };
  window.__helmCf = { tab: TAB, ready: ready, me: function () { return ME; } };

  /* ---------- data/<name>.json -> /v1/dataset/<name> ---------- */
  var realFetch = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var s = typeof u === 'string' ? u : (u && u.url) || '';
    var m = /^(?:\.\/)?data\/([a-z0-9_-]+)\.json(?:\?.*)?$/.exec(s);
    if (!m) return realFetch(u, o);
    return ready.then(function () { return call('GET', '/v1/dataset/' + m[1]); })
      .then(function (j) { return new Response(JSON.stringify(j.data), { status: 200, headers: { 'content-type': 'application/json' } }); })
      .catch(function () { return new Response('{}', { status: 404 }); });
  };
  window.fetch.__real = realFetch;

  gate();
})();

/* Student slide pictures (slides/) and the data/ folder are not on the Cloudflare site: they hold student work and names.
 * Hide a slide picture that fails to load instead of showing a broken image. */
document.addEventListener('error', function (e) {
  var t = e.target;
  if (t && t.tagName === 'IMG' && /(^|\/)slides\//.test(t.getAttribute('src') || '')) { t.style.visibility = 'hidden'; t.setAttribute('data-cf-missing', '1'); }
}, true);
