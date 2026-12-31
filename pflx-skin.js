/* PFLX Reality Warp skin receiver for apps embedded in PFLX (X-Coin, Battle Arena, Core Pathways,
 * DarkCampus, X-Live). Load with:
 *   <script src="https://thetomorrowteacher.github.io/tttps-hub/pflx-skin.js" data-app="xcoin" async></script>
 * PFLX (www.prototypeflx.com) posts { type:'pflx_os_skin', v:1, skin:{id,name,tokens} | null } to the
 * frame. This script:
 *   - accepts it only from the parent window and only from a PFLX origin,
 *   - accepts only plain colour / gradient / shadow values (no url(), var(), expressions),
 *   - sets the app's own CSS variables from the tokens, and
 *   - repaints the app's hard-coded brand colours (stylesheets + inline styles), keeping alpha,
 *     and puts every original back when the skin returns to default (skin: null).
 * The skin code reads and sends nothing about the player; its only message out is a request for the
 * current skin, sent to the parent. It also loads seen.js, which has its own note on what it sends.
 */
(function () {
  'use strict';
  if (window.__pflxSkin) return;
  var me = document.currentScript;
  // the Master Host's People list (see seen.js), embedded or on its own
  if (me && me.getAttribute('data-app') && !window.__tttSeen) try {
    var sn = document.createElement('script'); sn.async = true; sn.src = new URL('seen.js', me.src).href;
    sn.setAttribute('data-app', me.getAttribute('data-app')); document.head.appendChild(sn);
  } catch (e) { /* the app carries on without it */ }
  if (window.parent === window) return; // only when embedded
  var APP = (me && me.getAttribute('data-app')) || window.PFLX_APP_KEY || '';
  var ORIGINS = ['https://www.prototypeflx.com', 'https://prototypeflx.com'];

  // Per-app: vars = CSS variable -> token; remap = brand hex -> token ('tok>w30' mixes 30% white,
  // 'tok>b30' 30% black); skip = skin ids the app already paints itself.
  var CONF = {
    xcoin: {
      vars: { '--bg': 'bg', '--bg-card': 's1', '--cyan': 'ac', '--purple': 'vi', '--violet': 'vi>w25', '--gold': 'warn', '--green': 'go', '--red': 'bad', '--xp-blue': 'ai', '--text': 'tx', '--border': 'line', '--border-bright': 'line2' },
      remap: { '00d4ff': 'ac', '00f0ff': 'ac', '06d6a0': 'go', 'a78bfa': 'vi>w25', '8b5cf6': 'vi', '7c3aed': 'vi', 'a855f7': 'vi', 'f472b6': 'mag>w20', 'f5c842': 'warn', 'f59e0b': 'warn', 'f97316': 'warn>b10', 'ef4444': 'bad', 'ff6464': 'bad>w20', '22c55e': 'go', '4ade80': 'go>w20', '4f8ef7': 'ai', '06090d': 'bg', '0a0a0f': 'void', '16161f': 's1', 'ffffff': 'tx', 'f0f0ff': 'tx', 'e0e8ff': 'tx', 'e0e6ff': 'tx', 'e0e0ff': 'tx', '8a92b0': 'mute' }
    },
    arena: {
      vars: { '--pflx-cyan': 'ac', '--pflx-blue': 'ai', '--pflx-dark': 'bg', '--pflx-darker': 'void', '--pflx-gold': 'warn', '--pflx-green': 'go', '--pflx-magenta': 'mag', '--pflx-purple': 'vi', '--pflx-red': 'bad', '--pflx-teal': 'ac>w20' },
      remap: { '00e5ff': 'ac', '00d4ff': 'ac', 'ffd740': 'warn', 'ffd166': 'warn>w20', 'ffab00': 'warn', 'ff1744': 'bad', 'ff4d6d': 'bad>w15', 'ff8fa3': 'bad>w40', '00e676': 'go', '7c4dff': 'vi', 'b388ff': 'vi>w35', 'e040fb': 'mag', '2979ff': 'ai', '4f8ef7': 'ai', '4488ff': 'ai', '0a0e17': 'bg', 'ffffff': 'tx', 'e6f8ff': 'tx', 'ccd6f6': 'tx', '8892b0': 'mute', '8a9ab8': 'mute', '7a8db0': 'mute', '8a92b0': 'mute', '5a6a8a': 'dim' }
    },
    pathways: {
      vars: { '--pflx-cyan': 'ac', '--pflx-dark': 'bg', '--pflx-darker': 'void', '--pflx-magenta': 'mag', '--pflx-purple': 'vi', '--pflx-teal': 'ac>w20', '--pflx-yellow': 'warn' },
      remap: { '00d4ff': 'ac', '7df9ff': 'ac>w40', 'cfeefe': 'tx', 'a78bfa': 'vi>w25', '8b5cf6': 'vi', '7c3aed': 'vi', 'a050ff': 'vi', 'a078ff': 'vi>w15', 'c4b5fd': 'vi>w50', 'ff00ff': 'mag', 'f5c842': 'warn', 'ffc800': 'warn', 'ffa000': 'warn>b10', 'f59e0b': 'warn', '00ff78': 'go', '00dc78': 'go', '4ade80': 'go>w20', 'ff5050': 'bad', 'ff3c3c': 'bad', 'ff3c50': 'bad', 'ff6b6b': 'bad>w20', '060a12': 'bg', '050810': 'void', 'ffffff': 'tx', '646e82': 'dim' }
    },
    lite: {
      vars: { '--cyan': 'ac', '--gold': 'warn', '--lime': 'go', '--green': 'go', '--red': 'bad', '--ink': 'tx', '--line': 'line', '--muted': 'mute', '--dim': 'dim' },
      remap: { 'ffd166': 'warn', 'ffd600': 'warn', '7de9ff': 'ac>w40', '39c0ff': 'ac', '00f0ff': 'ac', '7dffb8': 'go>w30', 'ff0064': 'mag', 'ff6ec7': 'mag>w25', 'b400ff': 'vi', 'b388ff': 'vi>w35', 'ff4d6d': 'bad', 'ff5d7a': 'bad>w10', 'ff8ba0': 'bad>w40', '4f8ef7': 'ai', '070b16': 'bg', '04050d': 'void', '0a0f1e': 's1', 'ffffff': 'tx', 'eef2ff': 'tx', 'eaf0ff': 'tx', 'e8ecff': 'tx', '8a93b8': 'mute', 'aeb6d8': 'mute', '6f789c': 'dim', '5c6488': 'dim' }
    },
    darkcampus: {
      // DarkCampus paints these skins itself (skins.css); the rest come from the tokens.
      skip: ['afrofuturistic', 'cyberpunk', 'voidwalker', 'clouddesk', 'mechanical', 'collage', 'neonpulse', 'allblack', 'vadervoid', 'corporate', 'retrofuturistic', 'nintendored', 'metroidprime', 'splatoon', 'ps1classic', 'ps5cosmic', 'bloodborne', 'bloomberg', 'frutigeraero', 'vaporwave', 'solarpunk', 'wackypromo', 'dorfic', 'steampunk'],
      vars: { '--dc-bg': 'bg', '--dc-bg-deep': 'void', '--dc-surface': 's1', '--dc-surface-2': 's1', '--dc-panel': 's2', '--dc-panel-2': 's3', '--dc-elev': 's4', '--dc-border': 'line', '--dc-border-bright': 'line2', '--dc-text': 'tx', '--dc-text-bright': 'tx', '--dc-text-mid': 'mute', '--dc-text-dim': 'dim', '--dc-text-mute': 'dim', '--dc-cyan': 'ac', '--dc-cyan-hi': 'ac>w30', '--dc-neon': 'ac>w30', '--dc-teal': 'ai', '--dc-purple': 'vi', '--dc-purple-2': 'vi', '--dc-violet': 'vi>w30', '--dc-gold': 'warn', '--dc-amber': 'warn', '--dc-green': 'go', '--dc-red': 'bad', '--dc-danger': 'bad', '--dc-glow': 'glow2' },
      remap: {}
    }
  };
  var C = CONF[APP];
  if (!C) return;
  window.__pflxSkin = { app: APP };

  // ── value checks ──
  var SAFE = /^[a-zA-Z0-9#(),.%\/ \-]{1,400}$/;
  function safe(v) { return typeof v === 'string' && SAFE.test(v) && !/url|var|expression|attr|image/i.test(v); }
  var RGB = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([0-9.]+)\s*)?\)$/;
  function parse(v) { var m = RGB.exec(v || ''); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; }
  function mix(c, spec) { // spec like 'w30' / 'b10'
    if (!spec) return c;
    var t = spec[0] === 'w' ? 255 : 0, p = Math.max(0, Math.min(100, parseInt(spec.slice(1), 10) || 0)) / 100;
    return [Math.round(c[0] + (t - c[0]) * p), Math.round(c[1] + (t - c[1]) * p), Math.round(c[2] + (t - c[2]) * p), c[3]];
  }
  function tok(tokens, ref) {
    var parts = ref.split('>'), raw = tokens[parts[0]];
    if (!raw || !safe(raw)) return null;
    var c = parse(raw);
    if (!c) return parts[1] ? null : raw; // gradients / shadows pass through as-is
    return mix(c, parts[1]);
  }
  function css(c, a) {
    var al = Math.round(Math.max(0, Math.min(1, c[3] * (a === undefined ? 1 : a))) * 1000) / 1000;
    return al >= 1 ? 'rgb(' + c[0] + ', ' + c[1] + ', ' + c[2] + ')' : 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + al + ')';
  }

  // ── state ──
  var map = null;            // 'r,g,b' -> [r,g,b,a]
  var varStyle = null;
  var ruleOrig = new Map();  // CSSStyleDeclaration -> {prop: [value, priority]}
  var elOrig = new WeakMap(); // element -> original style attribute
  var elDone = new WeakMap(); // element -> style attribute we wrote
  var tracked = new Set();   // elements we changed (to restore)
  var doneSheets = new WeakSet();

  var COLOR = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([0-9.]+%?)\s*)?\)|#([0-9a-fA-F]{6})\b/g;
  function swap(str) {
    if (!map || !str || str.indexOf('rgb') < 0 && str.indexOf('#') < 0) return str;
    return str.replace(COLOR, function (all, r, g, b, a, hex) {
      var key, al;
      if (hex) { key = parseInt(hex.slice(0, 2), 16) + ',' + parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16); al = 1; }
      else { key = r + ',' + g + ',' + b; al = a === undefined ? 1 : (a.slice(-1) === '%' ? parseFloat(a) / 100 : parseFloat(a)); }
      var t = map[key];
      return t ? css(t, al) : all;
    });
  }

  function eachRule(list, fn) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.style) fn(r.style);
      if (r.cssRules) { try { eachRule(r.cssRules, fn); } catch (e) {} }
    }
  }
  function doDecl(st) {
    for (var i = 0; i < st.length; i++) {
      var p = st[i], v = st.getPropertyValue(p), nv = swap(v);
      if (nv !== v) {
        var o = ruleOrig.get(st); if (!o) { o = {}; ruleOrig.set(st, o); }
        if (!(p in o)) o[p] = [v, st.getPropertyPriority(p)];
        st.setProperty(p, nv, st.getPropertyPriority(p));
      }
    }
  }
  function doSheets() {
    if (!map) return;
    for (var i = 0; i < document.styleSheets.length; i++) {
      var sh = document.styleSheets[i];
      if (doneSheets.has(sh) || (sh.ownerNode && sh.ownerNode.id === 'pflx-skin-vars')) continue;
      var rules; try { rules = sh.cssRules; } catch (e) { continue; } // other-origin sheet (fonts)
      doneSheets.add(sh);
      eachRule(rules, doDecl);
    }
  }
  function doEl(el) {
    if (!map || !el.getAttribute) return;
    var s = el.getAttribute('style');
    if (!s || elDone.get(el) === s) return;
    var ns = swap(s);
    if (ns === s) return;
    if (!elOrig.has(el)) elOrig.set(el, s);
    tracked.add(el);
    el.setAttribute('style', ns);
    elDone.set(el, el.getAttribute('style'));
  }
  function doTree(root) {
    if (!root || root.nodeType !== 1) return;
    doEl(root);
    var list = root.querySelectorAll('[style]');
    for (var i = 0; i < list.length; i++) doEl(list[i]);
  }

  function restore() {
    ruleOrig.forEach(function (o, st) { Object.keys(o).forEach(function (p) { try { st.setProperty(p, o[p][0], o[p][1]); } catch (e) {} }); });
    ruleOrig.clear();
    tracked.forEach(function (el) {
      var s = elOrig.get(el);
      if (el.isConnected && s !== undefined) el.setAttribute('style', s);
      elOrig.delete(el); elDone.delete(el);
    });
    tracked.clear();
    doneSheets = new WeakSet();
    if (varStyle) { varStyle.remove(); varStyle = null; }
    document.documentElement.removeAttribute('data-pflx-embed-skin');
    map = null;
  }

  var current = '';
  function apply(skin) {
    var key = skin ? JSON.stringify(skin) : '';
    if (key === current) return;
    current = key;
    restore();
    if (!skin || typeof skin !== 'object' || !skin.tokens || typeof skin.tokens !== 'object') return;
    var id = String(skin.id || '').slice(0, 40);
    if (C.skip && C.skip.indexOf(id) >= 0) return; // the app has its own design for this skin
    var tokens = skin.tokens;
    // CSS variables
    var decl = [];
    Object.keys(C.vars || {}).forEach(function (v) {
      var t = tok(tokens, C.vars[v]);
      if (t) decl.push(v + ':' + (Array.isArray(t) ? css(t) : t) + ' !important');
    });
    varStyle = document.createElement('style');
    varStyle.id = 'pflx-skin-vars';
    varStyle.textContent = 'html:root{' + decl.join(';') + '}' +
      (tokens.bg && safe(tokens.bg) ? 'html:root body{background-color:' + tokens.bg + '}' : '');
    // brand colour remap
    map = {};
    Object.keys(C.remap || {}).forEach(function (hex) {
      var t = tok(tokens, C.remap[hex]);
      if (Array.isArray(t)) map[parseInt(hex.slice(0, 2), 16) + ',' + parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16)] = t;
    });
    if (!Object.keys(map).length) map = null;
    doSheets();
    (document.head || document.documentElement).appendChild(varStyle);
    if (document.body) doTree(document.body);
    document.documentElement.setAttribute('data-pflx-embed-skin', id);
  }

  // keep repainting what React / the app adds later
  var pending = [], queued = false;
  function flush() {
    queued = false;
    var list = pending; pending = [];
    if (!map) return;
    doSheets();
    for (var i = 0; i < list.length; i++) doTree(list[i]);
  }
  new MutationObserver(function (recs) {
    if (!map) return;
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (r.type === 'attributes') pending.push(r.target);
      else for (var j = 0; j < r.addedNodes.length; j++) if (r.addedNodes[j].nodeType === 1) pending.push(r.addedNodes[j]);
    }
    if (pending.length && !queued) { queued = true; (window.requestAnimationFrame || setTimeout)(flush); }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent || ORIGINS.indexOf(ev.origin) < 0) return;
    var d = ev.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
    if (!d || d.type !== 'pflx_os_skin' || d.v !== 1) return;
    apply(d.skin || null);
  });
  function ask() { ORIGINS.forEach(function (o) { try { window.parent.postMessage({ type: 'pflx_os_skin_request', v: 1, app: APP }, o); } catch (e) {} }); }
  ask();
  if (document.readyState !== 'complete') window.addEventListener('load', ask);
})();
