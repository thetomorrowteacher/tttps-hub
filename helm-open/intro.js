/* Helm opening animation (15 Dec 2026).
 * Self-contained: injects its own CSS and SVG, synthesizes every sound with Web Audio (no audio files).
 * Usage:  HelmIntro.mount()            -> starts on its own once per tab session; sound joins on the first tap if the browser blocked it
 *         HelmIntro.play({force:true}) -> replay now (e.g. from a menu)
 * Settings: localStorage helmSfx '0' = silent (Helm's sound toggle), helmIntro 'off' = never show.
 * Respects prefers-reduced-motion (static fade, one soft chord). Esc, Space, Enter, click or Skip ends it.
 */
(function () {
  'use strict';
  if (window.HelmIntro) return;
  var NS = 'http://www.w3.org/2000/svg';
  var C = {deep: '#061018', navy: '#0B1D33', sky: '#4FA3E3', ink: '#F4F8FC', dim: '#B6C7D6', red: '#C8102E'};
  /* global BRAND */
  var BR = window.BRAND || (typeof BRAND !== 'undefined' && BRAND && BRAND.name ? BRAND : null) || {name: 'Helm', desc: 'Learning Console', tagline: 'Take the helm of learning.'};

  var CSS = '' +
    '.hi-ov{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;' +
    'background:radial-gradient(120% 90% at 50% 45%,' + C.navy + ' 0%,' + C.deep + ' 70%);color:' + C.ink + ';' +
    'font-family:"Montserrat","Avenir Next","Futura","Segoe UI",system-ui,sans-serif;transition:opacity .5s ease,filter .5s ease}' +
    '.hi-ov.hi-out{opacity:0;filter:blur(6px);pointer-events:none}' +
    '.hi-grid{position:absolute;inset:-10%;opacity:0;background-image:linear-gradient(rgba(79,163,227,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(79,163,227,.07) 1px,transparent 1px);background-size:48px 48px;' +
    '-webkit-mask-image:radial-gradient(circle at 50% 45%,#000 0,transparent 60%);mask-image:radial-gradient(circle at 50% 45%,#000 0,transparent 60%)}' +
    '.hi-scan{position:absolute;left:0;right:0;height:2px;top:-4px;opacity:0;background:linear-gradient(90deg,transparent,' + C.sky + ',transparent);box-shadow:0 0 18px ' + C.sky + '}' +
    '.hi-stage{position:relative;display:flex;flex-direction:column;align-items:center;gap:clamp(10px,2vh,22px);transform:translateY(-2vh)}' +
    '.hi-mark{width:clamp(160px,30vmin,320px);height:auto;overflow:visible}' +
    '.hi-mark .glow{filter:drop-shadow(0 0 10px rgba(79,163,227,.55))}' +
    '.hi-word{font-weight:800;font-size:clamp(52px,11vmin,128px);line-height:.9;letter-spacing:-.02em;display:flex}' +
    '.hi-word span{display:inline-block;opacity:0}' +
    '.hi-desc{font-weight:600;font-size:clamp(12px,2.1vmin,22px);letter-spacing:.32em;text-transform:uppercase;color:' + C.dim + ';opacity:0;padding-left:.32em}' +
    '.hi-tag{font-family:"Source Serif 4",Georgia,serif;font-style:italic;font-size:clamp(14px,2.4vmin,24px);color:' + C.sky + ';opacity:0;margin-top:clamp(4px,1vh,10px)}' +
    '.hi-ping{position:absolute;left:50%;top:44%;width:140vmax;height:140vmax;margin:-70vmax;border-radius:50%;border:2px solid ' + C.sky + ';opacity:0;pointer-events:none}' +
    '.hi-skip{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));font:600 13px/1 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;' +
    'color:' + C.dim + ';background:rgba(255,255,255,.06);border:1px solid rgba(182,199,214,.25);border-radius:999px;padding:10px 16px;cursor:pointer;backdrop-filter:blur(8px)}' +
    '.hi-skip:hover,.hi-skip:focus-visible{color:' + C.ink + ';border-color:' + C.sky + ';outline:none}' +
    '.hi-gate{margin-top:clamp(18px,4vh,40px);font:700 clamp(14px,1.9vmin,18px)/1 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:' + C.navy + ';background:' + C.ink + ';' +
    'border:0;border-radius:999px;padding:16px 30px;cursor:pointer;box-shadow:0 0 0 0 rgba(79,163,227,.6);animation:hi-breathe 2.2s ease-in-out infinite;display:inline-flex;align-items:center;gap:10px}' +
    '.hi-gate:focus-visible{outline:3px solid ' + C.sky + ';outline-offset:4px}' +
    '.hi-gate svg{width:18px;height:18px}' +
    '.hi-mute{position:absolute;left:max(16px,env(safe-area-inset-left));bottom:max(16px,env(safe-area-inset-bottom));font:600 12px/1 system-ui,sans-serif;color:' + C.dim + ';opacity:.8;letter-spacing:.06em}' +
    '@keyframes hi-breathe{0%,100%{box-shadow:0 0 0 0 rgba(79,163,227,.55)}50%{box-shadow:0 0 0 14px rgba(79,163,227,0)}}' +
    '@media (prefers-reduced-motion:reduce){.hi-gate{animation:none}.hi-ov{transition:opacity .3s linear}.hi-ov.hi-out{filter:none}}';

  /* ---------- the mark, redrawn as separate parts so each can move ---------- */
  var CX = 100, CY = 118;
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pol(r, deg) { var a = deg * Math.PI / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; }
  function arcBand(r1, r2, a1, a2) {
    var p1 = pol(r2, a1), p2 = pol(r2, a2), p3 = pol(r1, a2), p4 = pol(r1, a1), big = (a2 - a1) > 180 ? 1 : 0;
    return 'M' + p1 + ' A' + r2 + ' ' + r2 + ' 0 ' + big + ' 1 ' + p2 + ' L' + p3 + ' A' + r1 + ' ' + r1 + ' 0 ' + big + ' 0 ' + p4 + ' Z';
  }
  function buildMark() {
    var svg = el('svg', {viewBox: '0 0 200 210', class: 'hi-mark', role: 'img', 'aria-label': BR.name + ' logo'});
    var g = el('g', {class: 'glow', fill: C.ink}, svg);
    // ring: drawn as a thick stroke with a small notch at the bottom (like the logo)
    var R = 74, circ = 2 * Math.PI * R;
    var ring = el('circle', {cx: CX, cy: CY, r: R, fill: 'none', stroke: C.ink, 'stroke-width': 11, 'stroke-linecap': 'butt',
      transform: 'rotate(94 ' + CX + ' ' + CY + ')', 'stroke-dasharray': (circ - 8) + ' ' + circ, 'stroke-dashoffset': circ - 8}, g);
    // compass point
    var point = el('path', {d: 'M' + CX + ' 18 L' + (CX + 13) + ' 42 L' + (CX - 13) + ' 42 Z'}, g);
    // five gauge segments over the top arc
    var segs = [], spans = [[198, 222], [226, 252], [256, 284], [288, 314], [318, 342]];
    spans.forEach(function (s, i) {
      var thick = (i === 0 || i === 4) ? 20 : 14;
      segs.push(el('path', {d: arcBand(56 - thick, 56, s[0], s[1])}, g));
    });
    // needle (points up-right) + hub
    var needle = el('g', {}, g);
    var tip = pol(60, -48), l = pol(6, -48 - 90), rr = pol(6, -48 + 90);
    el('path', {d: 'M' + l + ' L' + tip + ' L' + rr + ' Z'}, needle);
    var hub = el('circle', {cx: CX, cy: CY, r: 10}, g);
    return {svg: svg, ring: ring, circ: circ, point: point, segs: segs, needle: needle, hub: hub};
  }

  /* ---------- sound: everything synthesized, nothing licensed ---------- */
  var AC = null;
  function audio() {
    if (AC) return AC;
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try { AC = new Ctor(); } catch (e) { AC = null; }
    return AC;
  }
  function soundOn() { try { return localStorage.getItem('helmSfx') !== '0'; } catch (e) { return true; } }
  function Synth(ctx) {
    var out = ctx.createDynamicsCompressor();
    out.threshold.value = -16; out.ratio.value = 4;
    var master = ctx.createGain(); master.gain.value = 0.55;
    out.connect(master); master.connect(ctx.destination);
    // small generated reverb so the lock chord has a room
    var verb = ctx.createConvolver(), len = ctx.sampleRate * 1.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
    var wet = ctx.createGain(); wet.gain.value = 0.35; verb.connect(wet); wet.connect(out);
    var noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = noiseBuf.getChannelData(0);
    for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    function env(g, t, a, peak, dcy) {
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy);
    }
    function tone(type, f, t, a, peak, dcy, f2, toVerb) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + dcy);
      env(g, t, a, peak, dcy); o.connect(g); g.connect(out); if (toVerb) g.connect(verb);
      o.start(t); o.stop(t + a + dcy + 0.05);
    }
    function noise(t, dur, type, f1, f2, q, peak, toVerb) {
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; f.type = type; f.Q.value = q || 1;
      f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
      env(g, t, dur * 0.35, peak, dur * 0.65); s.connect(f); f.connect(g); g.connect(out); if (toVerb) g.connect(verb);
      s.start(t); s.stop(t + dur + 0.05);
    }
    return {
      boot: function (t) {          // power-up: low hum opening through a filter + air
        var o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = 55; o2.type = 'sawtooth'; o2.frequency.value = 55.4;
        f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(120, t); f.frequency.exponentialRampToValueAtTime(1400, t + 0.9);
        f.frequency.exponentialRampToValueAtTime(300, t + 1.4);
        env(g, t, 0.5, 0.16, 0.9); o.connect(f); o2.connect(f); f.connect(g); g.connect(out);
        o.start(t); o2.start(t); o.stop(t + 1.5); o2.stop(t + 1.5);
        noise(t, 0.9, 'bandpass', 300, 2400, 2, 0.06);
      },
      snap: function (t) { tone('sine', 2200, t, 0.004, 0.22, 0.12, 1500, true); noise(t, 0.05, 'highpass', 3000, 6000, 1, 0.12); },
      tick: function (t, i) { tone('square', 740 * Math.pow(1.122, i), t, 0.003, 0.07, 0.06); tone('sine', 1480 * Math.pow(1.122, i), t, 0.002, 0.05, 0.05); },
      sweep: function (t) { noise(t, 0.45, 'bandpass', 500, 3600, 4, 0.12); tone('triangle', 180, t, 0.05, 0.08, 0.4, 420); },
      lock: function (t) {          // arrival: sub thump + open D chord with a bright top
        tone('sine', 70, t, 0.005, 0.5, 0.45, 38);
        noise(t, 0.12, 'lowpass', 1800, 200, 1, 0.2);
        [146.83, 220, 293.66, 369.99, 440].forEach(function (f, i) {
          tone(i < 2 ? 'triangle' : 'sine', f, t + i * 0.025, 0.04, i < 2 ? 0.11 : 0.07, 1.9, null, true);
        });
      },
      shimmer: function (t) { [1174.66, 1479.98, 1760, 2349.32].forEach(function (f, i) { tone('sine', f, t + i * 0.07, 0.01, 0.035, 0.5, null, true); }); },
      soft: function (t) { [293.66, 440, 587.33].forEach(function (f) { tone('sine', f, t, 0.15, 0.06, 1.4, null, true); }); }
    };
  }

  /* ---------- the sequence ---------- */
  var cur = null;
  function reduced() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function injectCss() {
    if (document.getElementById('hi-css')) return;
    var s = document.createElement('style'); s.id = 'hi-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function build() {
    injectCss();
    var ov = document.createElement('div');
    ov.className = 'hi-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', BR.name + ' is starting');
    ov.innerHTML = '<div class="hi-grid"></div><div class="hi-scan"></div><div class="hi-ping"></div><div class="hi-ping"></div>' +
      '<div class="hi-stage"></div><button type="button" class="hi-skip">Skip</button>';
    var stage = ov.querySelector('.hi-stage');
    var m = buildMark(); stage.appendChild(m.svg);
    var word = document.createElement('div'); word.className = 'hi-word';
    String(BR.name).split('').forEach(function (ch) { var s = document.createElement('span'); s.textContent = ch; word.appendChild(s); });
    var desc = document.createElement('div'); desc.className = 'hi-desc'; desc.textContent = BR.desc;
    var tag = document.createElement('div'); tag.className = 'hi-tag'; tag.textContent = BR.tagline;
    stage.appendChild(word); stage.appendChild(desc); stage.appendChild(tag);
    document.body.appendChild(ov);
    return {ov: ov, stage: stage, m: m, word: word, desc: desc, tag: tag};
  }
  function hideParts(v) {
    var m = v.m;
    m.point.style.opacity = 0; m.hub.style.opacity = 0; m.needle.style.opacity = 0;
    m.segs.forEach(function (s) { s.style.opacity = 0; });
  }

  function run(v, opts) {
    var anims = [], timers = [], done = false, ease = 'cubic-bezier(.2,.8,.2,1)';
    var A = function (node, kf, o) { var a = node.animate(kf, Object.assign({fill: 'forwards', easing: ease}, o)); anims.push(a); return a; };
    // Sound cues are queued by time. If the browser has not allowed audio yet (no tap on the page),
    // the visuals still run and the remaining cues start the moment the person taps or presses a key.
    var cues = [], startMs = performance.now(), ctx = opts.sound ? audio() : null, sx = null, armed = false;
    var S = function (name, at, arg) { cues.push({name: name, at: at, arg: arg}); };
    function flush() {
      if (armed || !ctx || ctx.state !== 'running') return false;
      armed = true;
      try { sx = Synth(ctx); } catch (e) { return false; }
      var el = (performance.now() - startMs) / 1000, base = ctx.currentTime + 0.04;
      cues.forEach(function (c) { if (c.at >= el - 0.08) try { sx[c.name](base + Math.max(0, c.at - el), c.arg); } catch (e) { /* audio blocked */ } });
      return true;
    }
    function tryAudio() { if (!ctx || armed) return; try { var r = ctx.resume(); if (r && r.then) r.then(flush, function () {}); } catch (e) { /* blocked */ } flush(); }
    var m = v.m, ov = v.ov, total;

    if (opts.reduced) {
      total = 1900;
      m.ring.style.strokeDashoffset = 0;
      [m.point, m.hub, m.needle].concat(m.segs).forEach(function (n) { n.style.opacity = 1; });
      A(v.stage, [{opacity: 0}, {opacity: 1}], {duration: 400, easing: 'linear'});
      [v.word.children, [v.desc, v.tag]].forEach(function (list) { Array.prototype.forEach.call(list, function (n) { n.style.opacity = 1; }); });
      S('soft', 0);
    } else {
      total = 4300;
      hideParts(v);
      m.ring.style.strokeDashoffset = m.circ - 8;
      var grid = ov.querySelector('.hi-grid'), scan = ov.querySelector('.hi-scan'), pings = ov.querySelectorAll('.hi-ping');
      A(grid, [{opacity: 0, transform: 'scale(1.08)'}, {opacity: 1, transform: 'scale(1)'}], {duration: 1400});
      A(scan, [{top: '-4px', opacity: 0}, {opacity: 1, offset: 0.15}, {top: '100%', opacity: 0}], {duration: 1100, easing: 'ease-in-out'});
      S('boot', 0);
      // 0.10s ring draws on
      A(m.ring, [{strokeDashoffset: m.circ - 8}, {strokeDashoffset: 0}], {duration: 800, delay: 100, easing: 'cubic-bezier(.65,0,.35,1)'});
      // 0.75s compass point drops in
      A(m.point, [{opacity: 0, transform: 'translateY(-26px)'}, {opacity: 1, transform: 'translateY(2px)', offset: 0.7}, {opacity: 1, transform: 'translateY(0)'}], {duration: 260, delay: 750});
      S('snap', 0.86);
      // 1.0s gauge segments light left to right
      m.segs.forEach(function (s, i) {
        var d = 1000 + i * 110;
        A(s, [{opacity: 0, fill: C.sky}, {opacity: 1, fill: C.sky, offset: 0.4}, {opacity: 1, fill: C.ink}], {duration: 380, delay: d, easing: 'ease-out'});
        S('tick', d / 1000, i);
      });
      // 1.6s needle sweeps from the far left, overshoots, settles
      var hubO = CX + 'px ' + CY + 'px';
      m.needle.style.transformOrigin = hubO; m.needle.style.transformBox = 'view-box';
      A(m.needle, [{opacity: 0, transform: 'rotate(-122deg)'}, {opacity: 1, transform: 'rotate(-122deg)', offset: 0.05},
        {opacity: 1, transform: 'rotate(14deg)', offset: 0.62}, {opacity: 1, transform: 'rotate(-5deg)', offset: 0.82}, {opacity: 1, transform: 'rotate(0deg)'}],
        {duration: 720, delay: 1600, easing: 'cubic-bezier(.3,.7,.2,1)'});
      m.hub.style.transformOrigin = hubO; m.hub.style.transformBox = 'view-box';
      A(m.hub, [{opacity: 0, transform: 'scale(0)'}, {opacity: 1, transform: 'scale(1.35)', offset: 0.6}, {opacity: 1, transform: 'scale(1)'}],
        {duration: 300, delay: 1550});
      S('sweep', 1.6);
      // 2.1s lock: pulse rings out of the mark, glow flash
      S('lock', 2.12);
      Array.prototype.forEach.call(pings, function (p, i) {
        A(p, [{opacity: 0.9, transform: 'scale(.06)'}, {opacity: 0, transform: 'scale(' + (0.55 + i * 0.25) + ')'}], {duration: 1300, delay: 2120 + i * 180, easing: 'cubic-bezier(.1,.6,.3,1)'});
      });
      A(m.svg, [{filter: 'drop-shadow(0 0 0 rgba(79,163,227,0))'}, {filter: 'drop-shadow(0 0 28px rgba(79,163,227,.9))', offset: 0.25}, {filter: 'drop-shadow(0 0 6px rgba(79,163,227,.3))'}], {duration: 900, delay: 2100});
      // 2.3s wordmark letters rise in, then descriptor tracks in, then tagline
      Array.prototype.forEach.call(v.word.children, function (s, i) {
        A(s, [{opacity: 0, transform: 'translateY(.35em)', filter: 'blur(6px)'}, {opacity: 1, transform: 'translateY(0)', filter: 'blur(0)'}], {duration: 420, delay: 2280 + i * 70});
      });
      A(v.desc, [{opacity: 0, letterSpacing: '.9em'}, {opacity: 1, letterSpacing: '.32em'}], {duration: 650, delay: 2600});
      S('shimmer', 2.62);
      A(v.tag, [{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'translateY(0)'}], {duration: 500, delay: 3000});
    }

    var hint = null;
    if (ctx) {
      tryAudio();
      if (!armed) setTimeout(function () {
        if (armed || done) return;
        hint = document.createElement('div'); hint.className = 'hi-mute'; hint.textContent = 'Tap for sound'; ov.appendChild(hint);
      }, 250);
    }
    var justUnlocked = false;
    var unlock = function () { if (!ctx || armed) return false; tryAudio(); if (hint) hint.remove(); justUnlocked = true; return true; };
    document.addEventListener('pointerdown', unlock, true);

    function finish(skipped) {
      if (done) return; done = true;
      timers.forEach(clearTimeout);
      anims.forEach(function (a) { try { a.finish(); } catch (e) { /* gone */ } });
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', unlock, true);
      ov.classList.add('hi-out');
      setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); cur = null; if (opts.onDone) opts.onDone({skipped: !!skipped}); }, 520);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); finish(true); return; }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!unlock()) finish(true); }
    }
    document.addEventListener('keydown', onKey, true);
    ov.querySelector('.hi-skip').addEventListener('click', function () { finish(true); });
    // first tap while sound is still locked turns sound on; after that a tap skips
    ov.addEventListener('click', function (e) { if (e.target.closest('.hi-skip')) return; if (justUnlocked) { justUnlocked = false; return; } finish(true); });
    ov.querySelector('.hi-skip').focus({preventScroll: true});
    timers.push(setTimeout(function () { finish(false); }, total));
    return {finish: finish};
  }

  function audioUnlocked() {
    if (AC && AC.state === 'running') return true;
    var ua = navigator.userActivation;
    return !!(ua && ua.isActive);
  }

  // Inside PFLX (Universal Command), PFLX shows its own loading screen first. the teacher (16 Dec): the app's
  // opening scene should still play once that loading is done, so hold it until PFLX sends
  // {type:'pflx_os_reveal'} from the parent window (PFLX origins only), or 9 s at most.
  var PFLX_ORIGINS = ['https://www.prototypeflx.com', 'https://prototypeflx.com', 'https://pflx.thetomorrowteacher.org'];
  function pflxParent() {
    if (window.parent === window) return null;
    var o = ''; try { o = (location.ancestorOrigins && location.ancestorOrigins[0]) || new URL(document.referrer).origin; } catch (e) { /* no referrer */ }
    return PFLX_ORIGINS.indexOf(o) >= 0 ? o : null;
  }
  var revealed = !pflxParent(), waiting = [];
  if (!revealed) {
    var release = function () { if (revealed) return; revealed = true; window.removeEventListener('message', onMsg); var w = waiting; waiting = []; w.forEach(function (f) { f(); }); };
    var onMsg = function (ev) { var d = ev.data; if (ev.source === window.parent && PFLX_ORIGINS.indexOf(ev.origin) >= 0 && d && d.type === 'pflx_os_reveal') release(); };
    window.addEventListener('message', onMsg);
    setTimeout(release, 9000);
  }

  function play(opts) {
    opts = opts || {};
    if (cur) return cur;
    if (!revealed && !opts.force) { waiting.push(function () { play(opts); }); return null; }
    if (!opts.force) {
      try { if (localStorage.getItem('helmIntro') === 'off' || sessionStorage.getItem('helmIntroSeen') === '1') return null; } catch (e) { /* storage blocked: still play */ }
    }
    try { sessionStorage.setItem('helmIntroSeen', '1'); } catch (e) { /* fine */ }
    var v = build(), wantSound = opts.sound !== undefined ? opts.sound : soundOn();
    var rm = opts.reduced !== undefined ? opts.reduced : reduced();
    cur = {finish: function () { if (v.ov.parentNode) v.ov.parentNode.removeChild(v.ov); cur = null; }};
    var go = function () { cur = run(v, {sound: wantSound, reduced: rm, onDone: opts.onDone}); };
    // Browsers only allow sound after a tap/click/key. If we already have one, start at once; otherwise
    // show the mark with a "Take the helm" button, and its click both starts the animation and unlocks audio.
    if (!opts.forceGate) { go(); return cur; }
    // standby: faint full mark behind the button
    v.m.ring.style.strokeDashoffset = 0; v.m.svg.style.opacity = 0.16;
    v.word.style.opacity = 0; v.desc.style.opacity = 0;
    v.ov.querySelector('.hi-skip').textContent = 'Skip intro';
    var gate = document.createElement('button');
    gate.type = 'button'; gate.className = 'hi-gate';
    gate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 15 8H9z" fill="currentColor"/><circle cx="12" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 14l4-4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>Take the helm';
    v.stage.appendChild(gate);
    var skipGate = function () { document.removeEventListener('keydown', gk, true); if (v.ov.parentNode) v.ov.parentNode.removeChild(v.ov); cur = null; if (opts.onDone) opts.onDone({skipped: true}); };
    var start = function () {
      document.removeEventListener('keydown', gk, true);
      audio(); if (AC && AC.state !== 'running') AC.resume();
      gate.remove(); v.ov.querySelector('.hi-skip').textContent = 'Skip';
      v.word.style.opacity = ''; v.desc.style.opacity = ''; v.m.svg.style.opacity = '';
      go();
    };
    var gk = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } else if (e.key === 'Escape') { e.preventDefault(); skipGate(); } };
    document.addEventListener('keydown', gk, true);
    gate.addEventListener('click', function (e) { e.stopPropagation(); start(); });
    v.ov.querySelector('.hi-skip').onclick = skipGate;
    gate.focus({preventScroll: true});
    return cur;
  }

  window.HelmIntro = {
    play: play,
    mount: function (opts) {
      var f = function () { play(opts); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f();
    },
    skip: function () { if (cur) cur.finish(true); },
    setEnabled: function (on) { try { localStorage.setItem('helmIntro', on ? 'on' : 'off'); } catch (e) { /* this visit only */ } }
  };
})();
