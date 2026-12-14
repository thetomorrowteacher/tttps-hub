/* Mission Control runtime: gives app.js the small dash API it was written against, in a plain page. */
(function () {
  'use strict';
  var DEFAULTS = {alertLevel: 'alert', alertStudent: '', barScope: 'school', curve: 'off', curveKeep0: false, docWeight: 50, fBand: '', fClass: '', fConcern: '', fTrend: '', graphView: 'bars', q: '', student: '61-06', studentView: false};
  var DATASETS = ['posted', 'students', 'entries', 'pflx'];
  var DS = {}, CALCS = {}, LOADERS = {}, DRAWS = {}, MADE = new WeakMap();
  var PARAMS = Object.assign({}, DEFAULTS), ver = 0, started = false, queued = false;

  var rowsFrom = function (a) {
    if (Array.isArray(a)) return a;
    if (a && typeof a === 'object') { var k = ['rows', 'data', 'results'].find(function (x) { return Array.isArray(a[x]); }); if (k) return a[k]; }
    return [];
  };
  var calcData = function (id, stack) {
    var c = CALCS[id];
    if (c.cache && c.cache.ver === ver) return c.cache.out;
    var out;
    if (stack.indexOf(id) >= 0) out = {status: 'error', data: null, message: 'loop'};
    else {
      stack = stack.concat(id);
      var ins = c.inputs.map(function (i) { return data(i, stack); });
      var bad = ins.find(function (x) { return x.status !== 'ok'; });
      if (bad) out = {status: bad.status === 'error' ? 'error' : 'loading', data: null, message: bad.message || ''};
      else {
        try { out = {status: 'ok', data: c.fn.apply(null, ins.map(function (x) { return x.data; })), message: ''}; }
        catch (e) { out = {status: 'error', data: null, message: String(e && e.message || e)}; }
      }
    }
    c.cache = {ver: ver, out: out};
    return out;
  };
  var data = function (id, stack) {
    if (CALCS[id]) return calcData(id, stack || []);
    var d = DS[id];
    if (!d) return {status: 'missing', data: [], message: 'No source named ' + id};
    return {status: d.status, data: d.status === 'ok' ? d.rows : [], message: d.message || '', columns: d.rows && d.rows[0] ? Object.keys(d.rows[0]) : []};
  };

  var runOne = function (name) {
    var def = DRAWS[name]; if (!def) return;
    var sel = '[data-draw="' + name + '"]', els = Array.prototype.slice.call(document.querySelectorAll(sel));
    if (window.__helmPopDoc) { try { els = els.concat(Array.prototype.slice.call(window.__helmPopDoc.querySelectorAll(sel))); } catch (e) { /* window closed */ } }
    Array.prototype.forEach.call(els, function (el) {
      try {
        if (typeof def === 'function') def(el);
        else {
          var made = MADE.get(el);
          if (!MADE.has(el)) { made = def.mount ? def.mount(el) : undefined; MADE.set(el, made === undefined ? null : made); }
          else if (def.update) def.update(el, made);
        }
      } catch (e) { if (window.console) console.warn('draw ' + name + ':', e); }
    });
  };
  var runAll = function () { Object.keys(DRAWS).forEach(runOne); };
  var later = function () {
    if (queued) return; queued = true;
    (window.requestAnimationFrame || setTimeout)(function () { queued = false; runAll(); });
  };

  var load = function (id) {
    DS[id] = {status: 'loading', rows: [], message: ''};
    fetch('data/' + id + '.json', {cache: 'no-cache'}).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (a) {
      var rows = LOADERS[id] ? LOADERS[id].fn({answer: a}) : rowsFrom(a);
      DS[id] = {status: 'ok', rows: rows, message: ''}; ver++; later();
    }).catch(function (e) { DS[id] = {status: 'error', rows: [], message: String(e && e.message || e)}; ver++; later(); });
  };

  window.dash = {
    data: function (id) { return data(id); },
    params: function () { return Object.assign({}, PARAMS); },
    setParams: function (p) { Object.assign(PARAMS, p || {}); ver++; later(); },
    resetParams: function () { PARAMS = Object.assign({}, DEFAULTS); ver++; later(); },
    calc: function (id, def) { CALCS[id] = {inputs: def.inputs || [], fn: def.fn, cache: null}; },
    loader: function (id, def) { LOADERS[id] = def; },
    draw: function (name, def) {
      if (def) { DRAWS[name] = def; return; }
      if (started) runOne(name);
    },
    refresh: function (id) { if (DS[id]) load(id); },
    setLink: function (name) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* sandboxed */ } },
    onData: function (fn) { var f = function () { try { fn(); } catch (e) { /* ignore */ } }; f(); }
  };

  var start = function () {
    started = true;
    DATASETS.forEach(load);
    runAll();
    var t = 0;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(later, 150); });
  };
  setTimeout(start, 0);
})();
