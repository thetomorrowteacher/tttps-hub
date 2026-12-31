/* Helm Open (16 Dec 2026): the school-free Helm. Loaded before shim.js and app.js.
 * 1. Classes and time zone come from this school's own settings (localStorage cache of db doc ops/classes).
 * 2. When the page is not inside the claude.ai runtime, window.claude.use is served on this device:
 *    db docs in localStorage, live sync between tabs and windows with BroadcastChannel (class screen + remote).
 * 3. data/<name>.json is never fetched from the server: students comes from the school's own class lists
 *    (db doc ops/roster), every other dataset is empty. No school ships its data inside Helm.
 */
(function () {
  'use strict';
  /* ---------- phone remote pairing: index.html#remote&pair=<6 digits> (QR from Host desk, "Phone remote") ----------
   * The code is one-time and lasts 10 minutes. trellis-school swaps it for this phone's own Prototype Suite session. */
  (function () {
    var m = /[#&]pair=(\d{6})\b/.exec(location.hash); if (!m) return;
    var clean = function () { try { history.replaceState(null, '', location.pathname + location.search + '#remote'); } catch (e) { location.hash = '#remote'; } };
    var note = function (t) { var show = function () { var n = document.createElement('p'); n.className = 'ho-pair-note'; n.setAttribute('role', 'status'); n.textContent = t; document.body.append(n); setTimeout(function () { n.remove(); }, 9000); }; if (document.body) show(); else document.addEventListener('DOMContentLoaded', show); };
    fetch('https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-school/v1/pair/claim', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({code: m[1]})})
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        clean();
        if (!j || !j.ok || !/^[0-9a-f]{64}$/.test(j.token || '')) { note((j && j.msg) || 'That code didn\u2019t work. Make a new one on the laptop.'); return; }
        try { localStorage.setItem('ttt.session', JSON.stringify({token: j.token, me: j.me})); } catch (e) { note('This browser would not keep the sign-in. Turn off private browsing and scan again.'); return; }
        location.reload();
      })
      .catch(function () { clean(); note('Can\u2019t reach Helm. Check the phone\u2019s connection and scan again.'); });
  })();
  var CK = 'helmOpen.cfg';
  var C = {};
  try { C = JSON.parse(localStorage.getItem(CK) || 'null') || {}; } catch (e) { C = {}; }
  var DEF_CLS = ['Class 1', 'Class 2', 'Class 3'];
  var clean = function (a) {
    var seen = {};
    return (Array.isArray(a) ? a : []).map(function (x) { return String(x || '').replace(/[<>"'`]/g, '').trim().slice(0, 24); })
      .filter(function (x) { if (!x || seen[x.toLowerCase()]) return false; seen[x.toLowerCase()] = 1; return true; }).slice(0, 12);
  };
  /* ---------- a school's own setup, kept in Trellis (school/setup/helm), never in this build ----------
   * Read with the teacher's Prototype Suite sign-in (ttt.session). It holds the school's branding, classes, time zone,
   * gradebook and Growth Log links. A copy is cached on this device so Helm starts with it; when Trellis has a newer one
   * the page reloads once. Settings the teacher saves in Helm after the school's setup win on this device. */
  var me = null, tok = '';
  ['localStorage', 'sessionStorage'].forEach(function (k) { if (me) return; try { var r = JSON.parse(window[k].getItem('ttt.session') || 'null'); if (r && r.me && r.me.schoolName) { me = r.me; tok = String(r.token || ''); } } catch (e) { /* none */ } });
  var SK = 'helmOpen.school';
  var S = null;
  try { S = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { S = null; }
  if (S && (!me || S.school !== me.school || !S.data || S.data.format !== 'helm.setup.v1')) S = null;
  /* A school edition (tools/build_school.py) ships its setup in the page as HELM_SCHOOL_PRESET: it always wins,
   * needs no sign-in, and the school's own data/ files are served as they are. */
  var PRE = window.HELM_SCHOOL_PRESET && window.HELM_SCHOOL_PRESET.format === 'helm.setup.v1' ? window.HELM_SCHOOL_PRESET : null;
  if (PRE) S = {school: PRE.school, at: Date.now(), data: PRE};
  var SD = S ? S.data : null;
  var useSchool = !!(SD && !(C.at && S.at && C.at > S.at));
  var LIST = clean(useSchool && SD.classes ? SD.classes : C.classes); if (!LIST.length) LIST = DEF_CLS.slice();
  var TZ0 = useSchool && SD.tz ? SD.tz : C.tz;
  var pick = function (o, path) { return String(path).split('.').reduce(function (x, k) { return x && typeof x === 'object' ? x[k] : undefined; }, o); };
  window.HELM_SETUP = SD ? JSON.parse(JSON.stringify(SD)) : null;
  window.HELM_SET = function (path) { var v = SD ? pick(SD, path) : ''; return typeof v === 'string' ? v : ''; };
  var okTz = function (z) { try { new Date().toLocaleString('en-GB', {timeZone: z}); return true; } catch (e) { return false; } };
  var here = 'UTC'; try { here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* old browser */ }
  window.HELM_CLS = function () { return LIST.slice(); };
  // a class name as a key on the shared Helm tables (games, beamed screens, join codes): letters, digits, . _ - only
  window.HELM_CK = function (c) { return String(c || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 16); };
  window.HELM_TZ = function () { return TZ0 && okTz(TZ0) ? TZ0 : here; };
  window.HELM_OPEN = {
    cfg: function () { var o = JSON.parse(JSON.stringify(C)); if (useSchool) { o.classes = LIST.slice(); o.tz = TZ0 || ''; } return o; },
    school: function () { return SD ? {name: (SD.brand && SD.brand.name) || (me && me.schoolName) || '', at: S.at} : null; },
    clean: clean, okTz: okTz, localTz: here, defClasses: DEF_CLS.slice(),
    signedIn: function () { return !!me && /^[0-9a-f]{64}$/.test(tok); },
    // keep the settings this device starts with; returns true when the class list changed (the page then reloads)
    keep: function (o) {
      var before = JSON.stringify(LIST);
      C = {classes: clean(o && o.classes), tz: o && okTz(o.tz) ? o.tz : '', at: (o && o.at) || Date.now()};
      try { localStorage.setItem(CK, JSON.stringify(C)); } catch (e) { /* private mode: this visit only */ }
      var next = C.classes.length ? C.classes : DEF_CLS;
      return JSON.stringify(next) !== before;
    }
  };


  /* ---------- default branding: Trellis passes the school's branding through, else Helm's own ----------
   * A Prototype Suite sign-in (ttt.session, written by tttps-signin.js) carries the school name, and its logo and
   * colours once Trellis sends them (me.brand {logo, primary, secondary, short}). Host settings saved in Helm win. */
  var hex = function (h) { return /^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).toUpperCase() : ''; };
  var HELM_C = {deep: '#05080F', navy: '#101826', red: '#3D8BFF', sky: '#7FD4FF', beam: '#FFB21E'};
  var B = {name: '', dept: '', short: '', crest: '', c: Object.assign({}, HELM_C), from: ''};
  if (me) {
    var cb = null; try { cb = JSON.parse(localStorage.getItem('helmOpen.brand') || 'null'); } catch (e) { cb = null; }
    var b = me.brand && typeof me.brand === 'object' ? me.brand : (cb && cb.school === me.school && cb.brand) || {};
    B.name = String(me.schoolName).slice(0, 120); B.short = String(b.short || '').slice(0, 16); B.from = 'trellis';
    if (hex(b.primary)) B.c.red = hex(b.primary);
    if (hex(b.secondary)) B.c.sky = hex(b.secondary);
    if (/^https:\/\/[^\s"'<>]+$/.test(String(b.logo || ''))) B.logo = String(b.logo);
  }
  if (SD && SD.brand) {
    var sb = SD.brand;
    ['name', 'dept', 'short'].forEach(function (k) { if (typeof sb[k] === 'string' && sb[k]) B[k] = sb[k].slice(0, 120); });
    if (sb.c) Object.keys(HELM_C).forEach(function (k) { if (hex(sb.c[k])) B.c[k] = hex(sb.c[k]); });
    if (/^https:\/\/[^\s"'<>]+$/.test(String(sb.crestUrl || ''))) B.logo = String(sb.crestUrl);
    if (/^data:image\/(png|webp|jpeg|svg\+xml);base64,/.test(String(sb.crest || '')) && sb.crest.length < 400000) { B.crest = sb.crest; B.logo = sb.crest; }
    B.from = 'trellis';
  }
  window.HELM_DEF_BRAND = B;
  var crest = document.querySelector('.gl-crest');
  if (crest && B.logo) crest.src = B.logo;
  if (B.from) document.documentElement.setAttribute('data-brand-from', B.from);

  /* ---------- this-device runtime (only when the page is not inside claude.ai) ---------- */
  var native = !!(window.claude && typeof window.claude.use === 'function');
  window.HELM_OPEN.mode = native ? 'claude' : 'device';
  if (!native) {
    var PFX = 'helmOpen.db:';
    var TAB = Math.random().toString(36).slice(2, 10);
    var bc = null; try { bc = new BroadcastChannel('helm-open'); } catch (e) { bc = null; }
    var SUBS = {}, RH = {};
    var read = function (p) { try { var s = localStorage.getItem(PFX + p); return s == null ? undefined : JSON.parse(s); } catch (e) { return undefined; } };
    var MEM = {};
    var write = function (p, d) {
      try { if (d === undefined) localStorage.removeItem(PFX + p); else localStorage.setItem(PFX + p, JSON.stringify(d)); }
      catch (e) { MEM[p] = d; }
    };
    var get = function (p) { var v = read(p); return v === undefined && p in MEM ? MEM[p] : v; };
    var snap = function (p) { var d = get(p); return {id: p, exists: d !== undefined, data: function () { return d === undefined ? undefined : JSON.parse(JSON.stringify(d)); }}; };
    var fire = function (p) { (SUBS[p] || []).slice().forEach(function (cb) { try { cb(snap(p)); } catch (e) { console.error(e); } }); };
    var tell = function (msg) { if (bc) { try { bc.postMessage(msg); } catch (e) { /* closed */ } } };
    var LOCAL = {};
    var heard = function (m) {
      if (!m || m.from === TAB) return;
      if (String(m.from).indexOf('cloud:') !== 0) LOCAL[m.from] = 1;
      if (m.t === 'doc') fire(m.p);
      else if (m.t === 'room') (RH[m.ev] || []).slice().forEach(function (cb) { try { cb({data: m.data, isMe: false, from: m.from}); } catch (e) { console.error(e); } });
    };
    if (bc) bc.onmessage = function (e) { heard(e.data); };
    if (!bc) window.addEventListener('storage', function (e) { if (e.key && e.key.indexOf(PFX) === 0) fire(e.key.slice(PFX.length)); });
    var isObj = function (x) { return x && typeof x === 'object' && !Array.isArray(x); };
    var merge = function (a, b) { var o = isObj(a) ? JSON.parse(JSON.stringify(a)) : {}; Object.keys(b || {}).forEach(function (k) { o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; }); return o; };
    /* Across devices: a teacher signed in to a school that has a Helm setup keeps the school's Helm docs in Trellis
     * (trellis-school /v1/helm/*). Writes go up as they happen; every 2 seconds this device asks what changed since. */
    var TS = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-school';
    var cloud = !!(me && /^[0-9a-f]{64}$/.test(tok));
    var rf = window.fetch.bind(window);
    var hdr = {authorization: 'Bearer ' + tok, 'content-type': 'application/json'};
    var okP = function (p) { return /^[A-Za-z0-9_\-.~:@+]{1,120}(\/[A-Za-z0-9_\-.~:@+]{1,120}){0,9}$/.test(p); };
    var up = function (p, d, mg) {
      if (!cloud || !okP(p)) return;
      (d === undefined ? rf(TS + '/v1/helm/doc?p=' + encodeURIComponent(p), {method: 'DELETE', headers: hdr})
        : rf(TS + '/v1/helm/doc', {method: 'PUT', headers: hdr, body: JSON.stringify({p: p, data: d, merge: mg})})).catch(function () { /* next change retries */ });
    };
    var upRoom = function (ev, data) {
      if (!cloud || !/^[A-Za-z0-9_\-.:]{1,60}$/.test(ev)) return;
      rf(TS + '/v1/helm/room', {method: 'POST', headers: hdr, body: JSON.stringify({ev: ev, data: data === undefined ? null : data, from: TAB})}).catch(function () { /* live only */ });
    };
    if (cloud) {
      var AK = 'helmOpen.syncAt:' + me.school, seen = {};
      var at = ''; try { at = localStorage.getItem(AK) || ''; } catch (e) { at = ''; }
      var roomSince = new Date(Date.now() - 5000).toISOString();
      var pull = function () {
        return rf(TS + '/v1/helm/changes?since=' + encodeURIComponent(at || new Date(0).toISOString()), {headers: hdr, cache: 'no-store'})
          .then(function (r) { if (r.status === 401) { cloud = false; } return r.ok ? r.json() : null; })
          .then(function (j) {
            if (!j) return;
            (j.docs || []).forEach(function (x) {
              var cur = JSON.stringify(get(x.p)), nx = x.gone ? undefined : x.data;
              if (JSON.stringify(nx) === cur) return;
              write(x.p, nx); fire(x.p); tell({t: 'doc', p: x.p, from: TAB});
            });
            (j.room || []).forEach(function (x) {
              if (seen[x.id] || x.from === TAB || LOCAL[x.from] || x.at < roomSince) return; seen[x.id] = 1;
              heard({t: 'room', ev: x.ev, data: x.data, from: 'cloud:' + (x.from || '')});
            });
            if (j.now) { at = j.now; try { localStorage.setItem(AK, at); } catch (e) { /* ignore */ } }
          })
          .catch(function () { /* offline: try again */ });
      };
      var tick = function () { pull().then(function () { setTimeout(tick, document.hidden ? 10000 : 2000); }); };
      tick();
    }
    var db = {
      doc: function (p) {
        p = String(p);
        return {
          get: function () { return Promise.resolve(snap(p)); },
          set: function (data, opt) {
            var d = JSON.parse(JSON.stringify(data === undefined ? null : data));
            write(p, opt && opt.merge ? merge(get(p), d) : d);
            fire(p); tell({t: 'doc', p: p, from: TAB});
            up(p, d, !!(opt && opt.merge));
            return Promise.resolve();
          },
          delete: function () { write(p, undefined); delete MEM[p]; fire(p); tell({t: 'doc', p: p, from: TAB}); up(p, undefined); return Promise.resolve(); },
          onSnapshot: function (cb) {
            (SUBS[p] = SUBS[p] || []).push(cb);
            setTimeout(function () { try { cb(snap(p)); } catch (e) { console.error(e); } }, 0);
            return function () { SUBS[p] = (SUBS[p] || []).filter(function (x) { return x !== cb; }); };
          }
        };
      }
    };
    var room = {
      emit: function (ev, data) { tell({t: 'room', ev: String(ev), data: data, from: TAB}); upRoom(String(ev), data); return Promise.resolve(); },
      on: function (ev, cb) { (RH[ev] = RH[ev] || []).push(cb); return function () { RH[ev] = (RH[ev] || []).filter(function (x) { return x !== cb; }); }; },
      presence: function () { return Promise.resolve(); },
      onPeers: function (cb) { try { cb([]); } catch (e) { /* ignore */ } return function () {}; }
    };
    var no = function (code, msg) { var e = new Error(msg); e.code = code; return e; };
    /* Class games and beaming to student devices: Helm sends the same SQL as on claude.ai; only Helm's own calls are
     * passed on, as typed calls to trellis-school /v1/rpc for this teacher's school (needs a Prototype Suite sign-in). */
    var rpc = function (fn, args) {
      if (!/^[0-9a-f]{64}$/.test(tok)) return Promise.reject(no('signin', 'Sign in with your Prototype Suite account to use class games and student devices.'));
      return rf(TS + '/v1/rpc', {method: 'POST', headers: hdr, body: JSON.stringify({fn: fn, args: args})})
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw no(r.status === 401 ? 'signin' : 'tool_error', j.error || ('HTTP ' + r.status)); return j.r; }); });
    };
    var between = function (q, t) { var a = q.indexOf(t), b = q.indexOf(t, a + t.length); return a < 0 || b < 0 ? null : q.slice(a + t.length, b); };
    var route = function (q) {
      var m, one = function (fn, a) { return rpc(fn, a).then(function (r) { return [{r: r}]; }); };
      if (/jsonb_array_length\(d->'cards'\)/.test(q) || /dk->>'id'=/.test(q) || /pflx_school_links/.test(q)) return Promise.resolve([]);
      if (/helm\.(ba_deck_put|xlive_fx|bridge_send|bridge_result|markup_|evidence_)/.test(q)) return Promise.reject(no('not_here', 'Not part of Helm Open.'));
      if ((m = /helm\.game_poll\('(\d{6})'\)/.exec(q))) return one('game_poll', [m[1]]);
      if ((m = /helm\.game_new\('([^']*)'/.exec(q))) return one('game_new', [m[1], JSON.parse(between(q, '$cg$'))]);
      if ((m = /helm\.game_cmd\('(\d{6})'/.exec(q))) return one('game_cmd', [m[1], JSON.parse(between(q, '$cg$'))]);
      if ((m = /helm\.game_current\('([^']*)'\)/.exec(q))) return one('game_current', [m[1]]);
      if ((m = /helm\.scene_clear_to\('([^']*)'\)/.exec(q))) return one('scene_clear_to', [m[1]]);
      if ((m = /helm\.scene_to\('([^']*)'/.exec(q))) return one('scene_to', [m[1]]);
      if ((m = /helm\.scene_set\('([^']*)',\s*(?:\$sc\$|')/.exec(q))) { var j = between(q, '$sc$'); if (j == null) { var k = /'(\{[^']*\})'::jsonb/.exec(q); j = k ? k[1] : '{}'; } return one('scene_set', [m[1], JSON.parse(j)]); }
      if ((m = /helm\.poll_tally\('((?:[^']|'')*)','((?:[^']|'')*)'\)/.exec(q))) return one('poll_tally', [m[1].replace(/''/g, "'"), m[2].replace(/''/g, "'")]);
      return Promise.reject(no('not_here', 'Not part of Helm Open.'));
    };
    var mcp = {
      listTools: function () { return Promise.resolve({servers: [{server: 'Supabase', tools: [{name: 'execute_sql'}]}]}); },
      callTool: function (server, tool, args) {
        if (!/supabase/i.test(String(server)) || tool !== 'execute_sql') return Promise.reject(no('server_not_connected', 'Not part of Helm Open.'));
        return route(String(args && args.query || '')).then(function (rows) {
          return {content: [{type: 'text', text: '<untrusted-data-ho>' + JSON.stringify(rows == null ? [] : rows) + '</untrusted-data-ho>'}]};
        });
      }
    };
    // Helm Open's own calls to trellis-school (join codes, phone pairing)
    window.HELM_OPEN.api = function (path, body) {
      if (!/^[0-9a-f]{64}$/.test(tok)) return Promise.reject(no('signin', 'Sign in first.'));
      return rf(TS + path, {method: 'POST', headers: hdr, body: JSON.stringify(body || {})})
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw no(r.status === 401 ? 'signin' : 'tool_error', j.error || ('HTTP ' + r.status)); return j; }); });
    };
    var user = {canEdit: function () { return Promise.resolve(true); }, me: function () { return Promise.resolve({name: 'Teacher'}); }};
    window.claude = window.claude || {};
    window.claude.use = function (name) {
      if (name === 'db') return Promise.resolve(db);
      if (name === 'room') return Promise.resolve(room);
      if (name === 'mcp') return Promise.resolve(mcp);
      if (name === 'user') return Promise.resolve(user);
      return Promise.resolve(null);
    };
    window.__helmOpenTab = TAB;
  }

  /* ---------- data/<name>.json: the school's own class lists, nothing else ---------- */
  var realFetch = window.fetch.bind(window);
  var ok = function (v) { return new Response(JSON.stringify(v), {status: 200, headers: {'content-type': 'application/json'}}); };
  window.HELM_OPEN.rosterRows = function (r) {
    var out = [], cl = r && r.classes && typeof r.classes === 'object' ? r.classes : {};
    Object.keys(cl).forEach(function (c) {
      (Array.isArray(cl[c]) ? cl[c] : []).forEach(function (n, i) {
        var s = String(n || '').trim().slice(0, 60); if (!s) return;
        out.push({id: c.replace(/[^A-Za-z0-9]/g, '') + '-' + String(i + 1).padStart(2, '0'), class: c, student: s});
      });
    });
    return out;
  };
  window.fetch = function (u, o) {
    var s = typeof u === 'string' ? u : (u && u.url) || '';
    var m = /(?:^|\/)data\/([a-z0-9_-]+)\.json(?:\?.*)?$/.exec(s);
    if (!m || /^https?:\/\//.test(s) && s.indexOf(location.origin) !== 0) return realFetch(u, o);
    // a school whose setup says its class data lives in helm-api (school members only) gets it from there
    if (PRE && PRE.data === 'bundled') return realFetch(u, o);
    if (SD && SD.roster && SD.roster.via === 'helm-api' && /^[0-9a-f]{64}$/.test(tok)) {
      return realFetch('https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/helm-api/v1/dataset/' + m[1], {headers: {authorization: 'Bearer ' + tok}, cache: 'no-store'})
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { return ok(j && j.data !== undefined ? j.data : []); })
        .catch(function () { return local(m[1]); });
    }
    return local(m[1]);
  };
  var local = function (name) {
    if (name !== 'students') return Promise.resolve(ok([]));
    return window.claude.use('db').then(function (db) { return db ? db.doc('ops/roster').get() : null; })
      .then(function (sn) { return ok(window.HELM_OPEN.rosterRows(sn && sn.exists ? sn.data() : null)); })
      .catch(function () { return ok([]); });
  };
  window.fetch.__real = realFetch;

  /* ---------- class chips in the page follow this school's class list ---------- */
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); };
  ['data-hm-class', 'data-rm-class', 'data-pclass'].forEach(function (attr) {
    var first = document.querySelector('[' + attr + ']'); if (!first) return;
    var box = first.parentNode, keep = Array.prototype.filter.call(box.querySelectorAll('[' + attr + ']'), function (b) { return !/^\d\.\d$/.test(b.getAttribute(attr)); });
    Array.prototype.forEach.call(box.querySelectorAll('[' + attr + ']'), function (b) { if (keep.indexOf(b) < 0) b.remove(); });
    var at = attr === 'data-pclass' ? null : (keep[0] || null);
    LIST.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gl-chip' + (i === 0 && attr !== 'data-pclass' ? ' on' : '');
      b.setAttribute(attr, c); b.textContent = c; box.insertBefore(b, at);
    });
  });
  window.__helmOpenEsc = esc;

  /* ---------- fetch the school's setup from Trellis (after the page has what it needs to start) ---------- */
  if (!PRE && me && me.school && /^[0-9a-f]{64}$/.test(tok) && window.fetch) {
    var API = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-api';
    var F = window.fetch.__real || window.fetch.bind(window);
    var again = function () { try { if (sessionStorage.getItem('helmOpen.schoolReload')) return; sessionStorage.setItem('helmOpen.schoolReload', '1'); } catch (e) { return; } location.reload(); };
    // the school's branding (Trellis institution, then its Helm setup), kept for the next start
    F('https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-school/v1/brand', {headers: {authorization: 'Bearer ' + tok}, cache: 'no-store'})
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.brand) return;
        var prev = null; try { prev = localStorage.getItem('helmOpen.brand'); } catch (e) { return; }
        var nx = JSON.stringify({school: me.school, brand: j.brand});
        if (prev === nx) return;
        try { localStorage.setItem('helmOpen.brand', nx); } catch (e) { return; }
        if (!SD && !prev) again();
      }).catch(function () { /* offline */ });
    F(API + '/v1/kv?p=' + encodeURIComponent('school/setup/helm'), {headers: {authorization: 'Bearer ' + tok}, cache: 'no-store'})
      .then(function (r) { return r.ok ? r.json() : (r.status === 401 || r.status === 403 ? {exists: false} : null); })
      .then(function (j) {
        if (!j) return;
        var d = j.exists && j.data && j.data.format === 'helm.setup.v1' ? j.data : null;
        var was = S ? JSON.stringify(S.data) : '';
        if (!d) { if (S) { try { localStorage.removeItem(SK); } catch (e) { /* ignore */ } again(); } return; }
        if (JSON.stringify(d) === was) return;
        try { localStorage.setItem(SK, JSON.stringify({school: me.school, at: Date.parse(j.updatedAt) || Date.now(), data: d})); } catch (e) { return; }
        again();
      })
      .catch(function () { /* offline: keep the cached setup */ });
  }
})();
