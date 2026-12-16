/* Helm Open (16 Dec 2026): the school-free Helm. Loaded before shim.js and app.js.
 * 1. Classes and time zone come from this school's own settings (localStorage cache of db doc ops/classes).
 * 2. When the page is not inside the claude.ai runtime, window.claude.use is served on this device:
 *    db docs in localStorage, live sync between tabs and windows with BroadcastChannel (class screen + remote).
 * 3. data/<name>.json is never fetched from the server: students comes from the school's own class lists
 *    (db doc ops/roster), every other dataset is empty. No school ships its data inside Helm.
 */
(function () {
  'use strict';
  var CK = 'helmOpen.cfg';
  var C = {};
  try { C = JSON.parse(localStorage.getItem(CK) || 'null') || {}; } catch (e) { C = {}; }
  var DEF_CLS = ['Class 1', 'Class 2', 'Class 3'];
  var clean = function (a) {
    var seen = {};
    return (Array.isArray(a) ? a : []).map(function (x) { return String(x || '').replace(/[<>"'`]/g, '').trim().slice(0, 24); })
      .filter(function (x) { if (!x || seen[x.toLowerCase()]) return false; seen[x.toLowerCase()] = 1; return true; }).slice(0, 12);
  };
  var LIST = clean(C.classes); if (!LIST.length) LIST = DEF_CLS.slice();
  var okTz = function (z) { try { new Date().toLocaleString('en-GB', {timeZone: z}); return true; } catch (e) { return false; } };
  var here = 'UTC'; try { here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* old browser */ }
  window.HELM_CLS = function () { return LIST.slice(); };
  window.HELM_TZ = function () { return C.tz && okTz(C.tz) ? C.tz : here; };
  window.HELM_OPEN = {
    cfg: function () { return JSON.parse(JSON.stringify(C)); },
    clean: clean, okTz: okTz, localTz: here, defClasses: DEF_CLS.slice(),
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
  var me = null;
  ['localStorage', 'sessionStorage'].forEach(function (k) { if (me) return; try { var r = JSON.parse(window[k].getItem('ttt.session') || 'null'); if (r && r.me && r.me.schoolName) me = r.me; } catch (e) { /* none */ } });
  var B = {name: '', dept: '', short: '', crest: '', c: Object.assign({}, HELM_C), from: ''};
  if (me) {
    var b = me.brand && typeof me.brand === 'object' ? me.brand : {};
    B.name = String(me.schoolName).slice(0, 120); B.short = String(b.short || '').slice(0, 16); B.from = 'trellis';
    if (hex(b.primary)) B.c.red = hex(b.primary);
    if (hex(b.secondary)) B.c.sky = hex(b.secondary);
    if (/^https:\/\/[^\s"'<>]+$/.test(String(b.logo || ''))) B.logo = String(b.logo);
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
    var heard = function (m) {
      if (!m || m.from === TAB) return;
      if (m.t === 'doc') fire(m.p);
      else if (m.t === 'room') (RH[m.ev] || []).slice().forEach(function (cb) { try { cb({data: m.data, isMe: false, from: m.from}); } catch (e) { console.error(e); } });
    };
    if (bc) bc.onmessage = function (e) { heard(e.data); };
    if (!bc) window.addEventListener('storage', function (e) { if (e.key && e.key.indexOf(PFX) === 0) fire(e.key.slice(PFX.length)); });
    var isObj = function (x) { return x && typeof x === 'object' && !Array.isArray(x); };
    var merge = function (a, b) { var o = isObj(a) ? JSON.parse(JSON.stringify(a)) : {}; Object.keys(b || {}).forEach(function (k) { o[k] = isObj(b[k]) && isObj(o[k]) ? merge(o[k], b[k]) : b[k]; }); return o; };
    var db = {
      doc: function (p) {
        p = String(p);
        return {
          get: function () { return Promise.resolve(snap(p)); },
          set: function (data, opt) {
            var d = JSON.parse(JSON.stringify(data === undefined ? null : data));
            write(p, opt && opt.merge ? merge(get(p), d) : d);
            fire(p); tell({t: 'doc', p: p, from: TAB});
            return Promise.resolve();
          },
          delete: function () { write(p, undefined); delete MEM[p]; fire(p); tell({t: 'doc', p: p, from: TAB}); return Promise.resolve(); },
          onSnapshot: function (cb) {
            (SUBS[p] = SUBS[p] || []).push(cb);
            setTimeout(function () { try { cb(snap(p)); } catch (e) { console.error(e); } }, 0);
            return function () { SUBS[p] = (SUBS[p] || []).filter(function (x) { return x !== cb; }); };
          }
        };
      }
    };
    var room = {
      emit: function (ev, data) { tell({t: 'room', ev: String(ev), data: data, from: TAB}); return Promise.resolve(); },
      on: function (ev, cb) { (RH[ev] = RH[ev] || []).push(cb); return function () { RH[ev] = (RH[ev] || []).filter(function (x) { return x !== cb; }); }; },
      presence: function () { return Promise.resolve(); },
      onPeers: function (cb) { try { cb([]); } catch (e) { /* ignore */ } return function () {}; }
    };
    var no = function (code, msg) { var e = new Error(msg); e.code = code; return e; };
    var mcp = {
      listTools: function () { return Promise.resolve({servers: []}); },
      callTool: function () { return Promise.reject(no('server_not_connected', 'Class games and live student devices need a Helm school account.')); }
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
    if (m[1] !== 'students') return Promise.resolve(ok([]));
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
})();
