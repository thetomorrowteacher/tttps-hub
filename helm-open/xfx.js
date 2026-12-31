// X-Live show FX and gameshow countdown (PflxFx), copied from the PFLX Platform so Helm games look and sound like X-Live.
// Source: thetomorrowteacher/pflx-platform preview.html, "PflxFx -- shared gameshow countdown + show-FX engine" (11 Dec 2026).
// Changes for Helm: sound root is audio/xfx/, and the show banner has no emoji icon.
    (function (root) {
      if (root.PflxFx) return;
      var CFG = {
        soundRoot: 'audio/xfx/',
        shakeSelector: 'body',
        isMuted: function () { return false; },
        volume: function () { return 1; },
        onDuck: null,
        pillTop: '12px',
        alarmRepeats: 6        // the teacher: "The alarm sound in the timer should repeat about 5-7 times."
      };
      var FILES = {
        c1: 'countdown/count_1.mp3', c2: 'countdown/count_2.mp3', c3: 'countdown/count_3.mp3',
        c4: 'countdown/count_4.mp3', c5: 'countdown/count_5.mp3', c6: 'countdown/count_6.mp3',
        c7: 'countdown/count_7.mp3', c8: 'countdown/count_8.mp3', c9: 'countdown/count_9.mp3',
        c10: 'countdown/count_10.mp3', go: 'countdown/count_go.mp3', timesup: 'countdown/count_timesup.mp3',
        alarm: 'countdown/fx_alarm.mp3', ring: 'countdown/fx_alarm_ring.mp3', drop: 'countdown/fx_drop.mp3', riser: 'countdown/fx_riser.mp3',
        tickHi: 'countdown/fx_tick_hi.mp3', tickLo: 'countdown/fx_tick_lo.mp3',
        heart: 'countdown/fx_heartbeat.mp3', alert: 'countdown/fx_alert.mp3'
      };
      var RISER_LEN = 5.17; // fx_riser.mp3 peaks at its very end
      // PATCH X-LIVE v0.60 -- hoisted out of playShow() so the new slam()
      // helper below can share the exact same tint palette (added: crit).
      var TINT_COLORS = { cyan: 'rgba(0,240,255,0.28)', win: 'rgba(255,214,0,0.3)', fail: 'rgba(255,0,60,0.3)', boom: 'rgba(255,255,255,0.35)', go: 'rgba(60,255,160,0.3)', pulse: 'rgba(168,85,247,0.22)', alarm: 'rgba(255,0,40,0.4)', sweep: 'rgba(0,240,255,0.15)', glitch: 'rgba(255,0,200,0.18)', crit: 'rgba(255,170,0,0.4)' };
      var RING_MS = 1780;    // one fx_alarm_ring.mp3 ring
      // Host "show FX" pad -- every sound is a PFLX Sound Library clip.
      var SHOWS = {
        intro:    { label: 'Intro',     icon: '🎬', file: 'pflx-library/09_Music_Stingers/sting_intro_orbit_arcade.mp3', vis: 'sweep' },
        drumroll: { label: 'Drumroll',  icon: '🥁', file: 'pflx-library/05_Risers/riser_009.mp3', vis: 'pulse' },
        hit:      { label: 'Big Hit',   icon: '💥', file: 'pflx-library/09_Music_Stingers/sting_hit_midnight_mission_run.mp3', vis: 'cyan' },
        boom:     { label: 'Boom',      icon: '🔊', file: 'pflx-library/04_Impacts_Hits/impact_019.mp3', vis: 'boom' },
        glitch:   { label: 'Glitch',    icon: '👾', file: 'pflx-library/03_Glitch_Data_Pulses/glitch_009.mp3', vis: 'glitch' },
        win:      { label: 'Winner',    icon: '🏆', file: 'pflx-library/09_Music_Stingers/sting_outro_orbit_arcade.mp3', vis: 'win' },
        fail:     { label: 'Fail',      icon: '💀', file: 'pflx-library/06_Power_Downs/powerdown_005.mp3', vis: 'fail' },
        alarm:    { label: 'Alarm',     icon: '🚨', file: 'countdown/fx_alarm.mp3', vis: 'alarm' },
        go:       { label: 'GO!',       icon: '🚀', file: 'countdown/count_go.mp3', vis: 'go' }
      };
      var GAIN = { tickHi: 0.5, tickLo: 0.45, heart: 0.85, riser: 0.75, alarm: 0.8, ring: 0.85, drop: 1, alert: 0.7 };
      function finaleMs() { var n = Math.max(1, Math.min(12, CFG.alarmRepeats | 0)); return 350 + n * RING_MS + 250; }

      var cache = {};
      var live = {};          // id -> countdown state
      var cancelled = {};     // id -> when it was cancelled
      var finished = {};      // id -> endsAt of its finale (never replay it)
      var ivl = null, finaleUntil = 0, ducked = false, layer = null;

      function reducedMotion() {
        try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
      }
      function url(path) { var S = root.__XFX_SND; return (S && S[path]) || (CFG.soundRoot + path); }
      function vol() { var v = +CFG.volume(); return isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; }
      function muted() { try { return !!CFG.isMuted(); } catch (e) { return false; } }
      function play(path, gain, offset, owner) {
        if (muted() || typeof Audio === 'undefined') return null;
        if (owner && owner.silent) return null;
        var a;
        try {
          a = cache[path] ? cache[path].cloneNode(true) : new Audio(url(path));
          a.volume = Math.max(0, Math.min(1, vol() * (gain == null ? 1 : gain)));
          if (offset > 0) { try { a.currentTime = offset; } catch (e) {} }
          var p = a.play(); if (p && p.catch) p.catch(function () {});
        } catch (e) { return null; }
        if (owner) { owner.sounds.push(a); }
        return a;
      }
      function stopSounds(cd) {
        (cd.sounds || []).forEach(function (a) { try { a.pause(); } catch (e) {} });
        cd.sounds = [];
      }
      function preload() {
        if (typeof Audio === 'undefined') return;
        Object.keys(FILES).forEach(function (k) {
          var p = FILES[k]; if (cache[p]) return;
          try { var a = new Audio(); a.preload = 'auto'; a.src = url(p); cache[p] = a; } catch (e) {}
        });
      }

      // ── visuals ──
      var CSS = '' +
        '#pflx-fx-layer{position:fixed;inset:0;z-index:210000;pointer-events:none;overflow:hidden;font-family:"Orbitron","Audiowide",sans-serif;}' +
        '#pflx-fx-layer .pfx-pill{position:absolute;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:8px;padding:5px 14px 5px 10px;border-radius:999px;background:rgba(6,10,24,0.86);border:1px solid rgba(0,240,255,0.45);box-shadow:0 0 18px rgba(0,240,255,0.25);color:#bff6ff;font-size:12px;letter-spacing:1.5px;white-space:nowrap;}' +
        '#pflx-fx-layer .pfx-pill.on{display:flex;}' +
        '#pflx-fx-layer .pfx-pill b{font-size:15px;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:1px;}' +
        '#pflx-fx-layer .pfx-pill i{width:8px;height:8px;border-radius:50%;background:#ff2e63;box-shadow:0 0 8px #ff2e63;animation:pfxBlink 1s steps(2) infinite;}' +
        '#pflx-fx-layer.pfx-final .pfx-pill{border-color:#ffd600;color:#ffe680;box-shadow:0 0 22px rgba(255,214,0,0.5);}' +
        '@keyframes pfxBlink{50%{opacity:0.2}}' +
        '#pflx-fx-layer .pfx-flash{position:absolute;inset:0;opacity:0;}' +
        '#pflx-fx-layer .pfx-flash.y{background:radial-gradient(ellipse at center,rgba(255,214,0,0.10) 0%,rgba(255,214,0,0.32) 70%,rgba(255,170,0,0.55) 100%);box-shadow:inset 0 0 120px 30px rgba(255,214,0,0.75);}' +
        '#pflx-fx-layer .pfx-flash.y.go{animation:pfxFlashY 0.85s ease-out;}' +
        '#pflx-fx-layer .pfx-flash.y.go.hot{background:radial-gradient(ellipse at center,rgba(255,150,0,0.16) 0%,rgba(255,110,0,0.4) 70%,rgba(255,60,0,0.62) 100%);box-shadow:inset 0 0 140px 40px rgba(255,120,0,0.85);}' +
        '@keyframes pfxFlashY{0%{opacity:1}100%{opacity:0}}' +
        '#pflx-fx-layer .pfx-flash.r{background:rgba(255,0,40,0.38);box-shadow:inset 0 0 160px 60px rgba(255,0,40,0.9);}' +
        '#pflx-fx-layer .pfx-flash.r.go{animation:pfxStrobe 0.3s steps(2) infinite;}' +
        '@keyframes pfxStrobe{0%{opacity:1}100%{opacity:0.05}}' +
        '#pflx-fx-layer .pfx-big{position:absolute;left:50%;top:50%;width:min(46vmin,420px);height:min(46vmin,420px);transform:translate(-50%,-50%);display:none;align-items:center;justify-content:center;}' +
        '#pflx-fx-layer .pfx-big.on{display:flex;}' +
        '#pflx-fx-layer .pfx-big svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);filter:drop-shadow(0 0 14px rgba(255,214,0,0.8));}' +
        '#pflx-fx-layer .pfx-big circle{fill:none;stroke-width:5;}' +
        '#pflx-fx-layer .pfx-big .bg{stroke:rgba(255,255,255,0.10);}' +
        '#pflx-fx-layer .pfx-big .fg{stroke:#ffd600;stroke-linecap:round;transition:stroke-dashoffset 0.2s linear,stroke 0.3s;}' +
        '#pflx-fx-layer .pfx-big .tk{stroke:rgba(255,214,0,0.35);stroke-width:2;stroke-dasharray:1.2 5.08;}' +
        '#pflx-fx-layer .pfx-num{position:relative;font-size:min(30vmin,280px);font-weight:900;line-height:1;color:#fff4b0;text-shadow:0 0 18px #ffd600,0 0 44px rgba(255,170,0,0.9),3px 0 0 rgba(255,0,80,0.55),-3px 0 0 rgba(0,240,255,0.55);font-variant-numeric:tabular-nums;}' +
        '#pflx-fx-layer .pfx-num.pop{animation:pfxPop 0.9s cubic-bezier(.2,1.6,.4,1);}' +
        '#pflx-fx-layer .pfx-num.hot{color:#ffd0c0;text-shadow:0 0 18px #ff5a00,0 0 50px rgba(255,40,0,0.95),4px 0 0 rgba(255,0,80,0.7),-4px 0 0 rgba(0,240,255,0.6);}' +
        '@keyframes pfxPop{0%{transform:scale(1.9);opacity:0;filter:blur(6px)}35%{transform:scale(0.92);opacity:1;filter:blur(0)}55%{transform:scale(1.05)}100%{transform:scale(1)}}' +
        '#pflx-fx-layer .pfx-lab{position:absolute;bottom:-12%;left:50%;transform:translateX(-50%);font-size:clamp(11px,1.6vmin,16px);letter-spacing:4px;color:#ffe680;white-space:nowrap;text-shadow:0 0 10px rgba(255,214,0,0.8);}' +
        '#pflx-fx-layer .pfx-wave{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;border:3px solid rgba(255,214,0,0.9);opacity:0;}' +
        '#pflx-fx-layer .pfx-wave.go{animation:pfxWave 0.9s ease-out;}' +
        '@keyframes pfxWave{0%{opacity:0.95;transform:scale(1)}100%{opacity:0;transform:scale(90)}}' +
        '#pflx-fx-layer .pfx-scan{position:absolute;left:0;right:0;height:22vh;top:-22vh;background:linear-gradient(180deg,transparent,rgba(255,214,0,0.16),transparent);display:none;}' +
        '#pflx-fx-layer.pfx-final .pfx-scan{display:block;animation:pfxScan 1s linear infinite;}' +
        '@keyframes pfxScan{to{transform:translateY(130vh)}}' +
        '#pflx-fx-layer .pfx-slam{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;text-align:center;white-space:nowrap;font-size:min(13vw,150px);font-weight:900;letter-spacing:0.06em;color:#fff;text-shadow:0 0 20px #ff0033,0 0 60px rgba(255,0,51,0.9),6px 0 0 rgba(0,240,255,0.7),-6px 0 0 rgba(255,0,120,0.8);}' +
        '#pflx-fx-layer .pfx-slam small{display:block;font-size:0.16em;letter-spacing:0.5em;margin-top:0.4em;color:#ffb3c0;}' +
        '#pflx-fx-layer .pfx-slam.on{display:block;animation:pfxSlam 0.55s cubic-bezier(.2,1.8,.35,1),pfxJitter 0.12s steps(2) 0.55s infinite;}' +
        '@keyframes pfxSlam{0%{transform:translate(-50%,-50%) scale(3.2);opacity:0}60%{transform:translate(-50%,-50%) scale(0.9);opacity:1}100%{transform:translate(-50%,-50%) scale(1)}}' +
        '@keyframes pfxJitter{0%{transform:translate(-50.6%,-49.4%)}100%{transform:translate(-49.4%,-50.6%)}}' +
        '#pflx-fx-layer .pfx-slam2{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;text-align:center;white-space:nowrap;font-size:min(13vw,150px);font-weight:900;letter-spacing:0.06em;color:#fff;text-shadow:0 0 20px #ff0033,0 0 60px rgba(255,0,51,0.9),6px 0 0 rgba(0,240,255,0.7),-6px 0 0 rgba(255,0,120,0.8);}' +
        '#pflx-fx-layer .pfx-slam2 small{display:block;font-size:0.16em;letter-spacing:0.5em;margin-top:0.4em;color:#ffb3c0;}' +
        '#pflx-fx-layer .pfx-slam2.on{display:block;animation:pfxSlamInOut 2.1s cubic-bezier(.22,1,.36,1) forwards;}' +
    '@keyframes pfxSlamInOut{0%{transform:translate(-50%,-50%) scale(3.2);opacity:0}16%{transform:translate(-50%,-50%) scale(.92);opacity:1}26%{transform:translate(-50%,-50%) scale(1)}72%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(.82)}}' +
    '#pflx-fx-layer .pfx-vignette{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at center,transparent 38%,var(--vig-c,rgba(255,0,51,.55)) 145%);}' +
    '#pflx-fx-layer .pfx-vignette.go{animation:pfxVignette 2.1s ease-out;}' +
    '@keyframes pfxVignette{0%{opacity:0}16%{opacity:1}70%{opacity:.8}100%{opacity:0}}' +
        '#pflx-fx-layer .pfx-show{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);display:none;font-size:min(12vw,120px);font-weight:900;color:#fff;white-space:nowrap;text-align:center;}' +
        '#pflx-fx-layer .pfx-show.on{display:block;animation:pfxShow 1.6s ease-out forwards;}' +
        '@keyframes pfxShow{0%{transform:translate(-50%,-50%) scale(0.3);opacity:0}18%{transform:translate(-50%,-50%) scale(1.12);opacity:1}30%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-60%) scale(1.05)}}' +
        '#pflx-fx-layer .pfx-tint{position:absolute;inset:0;opacity:0;}' +
        '#pflx-fx-layer .pfx-tint.go{animation:pfxFlashY 1.2s ease-out;}' +
        '#pflx-fx-layer .pfx-sweep{position:absolute;top:0;bottom:0;width:40vw;left:-45vw;background:linear-gradient(90deg,transparent,rgba(0,240,255,0.35),rgba(255,255,255,0.5),rgba(255,0,200,0.3),transparent);transform:skewX(-18deg);}' +
        '#pflx-fx-layer .pfx-sweep.go{animation:pfxSweep 1.1s ease-in-out;}' +
        '@keyframes pfxSweep{to{left:110vw}}' +
        '#pflx-fx-layer .pfx-bit{position:absolute;top:-4vh;width:10px;height:16px;border-radius:2px;opacity:0.95;animation:pfxFall linear forwards;}' +
        '@keyframes pfxFall{to{transform:translateY(112vh) rotate(720deg);opacity:0.9}}' +
        '.pfx-shaking{animation:pfxShake 0.09s linear infinite !important;}' +
        '.pfx-bump{animation:pfxShake 0.07s linear 5 !important;}' +
    '.pfx-bump-soft{animation:pfxShakeSoft 0.09s linear 3 !important;}' +
    '.pfx-bump-crit{animation:pfxShakeCrit 0.08s linear 7 !important;}' +
        '.pfx-glitching{animation:pfxGlitch 0.12s steps(2) 8 !important;}' +
        '@keyframes pfxShake{0%{translate:0 0}20%{translate:-9px 4px}40%{translate:8px -6px}60%{translate:-6px -3px}80%{translate:7px 5px}100%{translate:0 0}}' +
    '@keyframes pfxShakeSoft{0%{translate:0 0}25%{translate:-3px 1px}50%{translate:3px -2px}75%{translate:-2px 2px}100%{translate:0 0}}' +
    '@keyframes pfxShakeCrit{0%{translate:0 0}20%{translate:-15px 8px}40%{translate:14px -11px}60%{translate:-12px -7px}80%{translate:13px 9px}100%{translate:0 0}}' +
        '@keyframes pfxGlitch{0%{translate:-6px 0;filter:hue-rotate(80deg) saturate(2)}100%{translate:6px 0;filter:none}}' +
        '@media (prefers-reduced-motion:reduce){#pflx-fx-layer .pfx-flash.r.go{animation:none;opacity:0.6}.pfx-shaking,.pfx-bump,.pfx-bump-soft,.pfx-bump-crit,.pfx-glitching{animation:none !important}#pflx-fx-layer.pfx-final .pfx-scan{display:none}}';

      function ensureLayer() {
        if (typeof document === 'undefined') return null;
        if (layer && layer.isConnected) return layer;
        if (!document.getElementById('pflx-fx-style')) {
          var st = document.createElement('style'); st.id = 'pflx-fx-style'; st.textContent = CSS;
          (document.head || document.documentElement).appendChild(st);
        }
        layer = document.getElementById('pflx-fx-layer');
        if (!layer) {
          layer = document.createElement('div');
          layer.id = 'pflx-fx-layer';
          layer.setAttribute('aria-live', 'polite');
          layer.innerHTML =
            '<div class="pfx-flash y"></div><div class="pfx-flash r"></div><div class="pfx-tint"></div><div class="pfx-vignette"></div><div class="pfx-scan"></div>' +
            '<div class="pfx-sweep"></div><div class="pfx-wave"></div>' +
            '<div class="pfx-big"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="45"/><circle class="tk" cx="50" cy="50" r="40"/><circle class="fg" cx="50" cy="50" r="45" stroke-dasharray="282.74" stroke-dashoffset="0"/></svg><div class="pfx-num"></div><div class="pfx-lab"></div></div>' +
            '<div class="pfx-slam">TIME’S UP<small></small></div><div class="pfx-slam2"><b></b><small></small></div><div class="pfx-show"></div>' +
            '<div class="pfx-pill" style="top:' + CFG.pillTop + '"><i></i><span class="pfx-pl"></span><b class="pfx-pt"></b></div>';
          // Outside <body> on purpose: the shake moves <body>, never this layer.
          document.documentElement.appendChild(layer);
        }
        return layer;
      }
      function q(sel) { var l = ensureLayer(); return l ? l.querySelector(sel) : null; }
      function retrigger(el, cls) {
        if (!el) return;
        el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
      }
      function shakeTargets() {
        try { return Array.prototype.slice.call(document.querySelectorAll(CFG.shakeSelector)); } catch (e) { return []; }
      }
      function setShake(on, cls) {
        cls = cls || 'pfx-shaking';
        if (on && reducedMotion()) return;
        shakeTargets().forEach(function (el) { el.classList.toggle(cls, !!on); });
      }
      function bump(cls, ms) {
        if (reducedMotion()) return;
        var t = shakeTargets();
        t.forEach(function (el) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); });
        setTimeout(function () { t.forEach(function (el) { el.classList.remove(cls); }); }, ms);
      }
      function fmt(sec) {
        sec = Math.max(0, Math.ceil(sec));
        var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
      }
      function duck(on) {
        if (on === ducked) return;
        ducked = on;
        if (typeof CFG.onDuck === 'function') { try { CFG.onDuck(on); } catch (e) {} }
      }

      // ── core loop ──
      function primary(now) {
        var best = null;
        Object.keys(live).forEach(function (id) {
          var cd = live[id];
          if (cd.done) return;
          if (!best || cd.endsAt < best.endsAt) best = cd;
        });
        return best;
      }
      function beat(cd, sec) {
        var hot = sec <= 3;
        play('countdown/count_' + sec + '.mp3', 1, 0, cd);
        play(sec % 2 ? FILES.tickHi : FILES.tickLo, GAIN[sec % 2 ? 'tickHi' : 'tickLo'], 0, cd);
        if (sec === 10) play(FILES.alert, GAIN.alert, 0, cd);
        if (hot) play(FILES.heart, GAIN.heart, 0, cd);
        var f = q('.pfx-flash.y'); if (f) { f.classList.toggle('hot', hot); retrigger(f, 'go'); }
        retrigger(q('.pfx-wave'), 'go');
        var n = q('.pfx-num');
        if (n) { n.textContent = String(sec); n.classList.toggle('hot', hot); retrigger(n, 'pop'); }
        if (hot) bump('pfx-bump', 380);
      }
      function finale(cd) {
        cd.done = true;
        finished[cd.id] = cd.endsAt;
        play(FILES.drop, GAIN.drop, 0, cd);
        play(FILES.timesup, 1, 0, cd);
        // The alarm rings alarmRepeats times back to back; the shake and red
        // strobe last exactly as long as the alarm does.
        var rings = Math.max(1, Math.min(12, CFG.alarmRepeats | 0));
        cd.ringTimers = [];
        for (var r = 0; r < rings; r++) {
          cd.ringTimers.push(setTimeout(function () { if (live[cd.id] === cd) play(FILES.ring, GAIN.ring, 0, cd); }, 350 + r * RING_MS));
        }
        var big = q('.pfx-big'); if (big) big.classList.remove('on');
        var l = ensureLayer(); if (l) l.classList.remove('pfx-final');
        var slam = q('.pfx-slam');
        if (slam) { slam.querySelector('small').textContent = cd.label || ''; retrigger(slam, 'on'); }
        var r = q('.pfx-flash.r'); if (r) r.classList.add('go');
        setShake(true);
        var dur = finaleMs();
        finaleUntil = Date.now() + dur;
        cd.finaleTimer = setTimeout(function () { endFinale(cd); }, dur);
        if (typeof CFG.onFinale === 'function') { try { CFG.onFinale(cd.id); } catch (e) {} }
      }
      function endFinale(cd) {
        if (cd.finaleTimer) { clearTimeout(cd.finaleTimer); cd.finaleTimer = null; }
        (cd.ringTimers || []).forEach(function (t) { clearTimeout(t); });
        cd.ringTimers = [];
        if (live[cd.id] === cd) delete live[cd.id];
        if (finaleUntil && Date.now() >= finaleUntil - 50) finaleUntil = 0;
        var anyFinale = Object.keys(live).some(function (id) { return live[id].finaleTimer; });
        if (!anyFinale) {
          finaleUntil = 0;
          var slam = q('.pfx-slam'); if (slam) slam.classList.remove('on');
          var r = q('.pfx-flash.r'); if (r) r.classList.remove('go');
          setShake(false);
        }
        stopSounds(cd);
        tick();
      }
      function tick() {
        var now = Date.now();
        var l = ensureLayer();
        var p = primary(now);
        var pill = q('.pfx-pill'), big = q('.pfx-big');
        var anyFinal = false;
        Object.keys(live).forEach(function (id) {
          var cd = live[id];
          if (cd.done) return;
          var rem = (cd.endsAt - now) / 1000;
          if (rem <= 0) {
            if (now - cd.endsAt <= 3000) finale(cd);
            else { cd.done = true; delete live[id]; }
            return;
          }
          if (rem <= 10) anyFinal = true;
          var sec = Math.ceil(rem);
          if (sec <= 10 && sec !== cd.lastBeat) {
            cd.lastBeat = sec;
            // Fresh boundary only (<=600ms late); a stale load just shows the number.
            if (sec - rem <= 0.6) { if (cd === p) beat(cd, sec); }
            else if (cd === p) { var n = q('.pfx-num'); if (n) n.textContent = String(sec); }
          }
          if (!cd.riserFired && rem <= RISER_LEN && rem > 2.5 && cd === p) {
            cd.riserFired = true;
            play(FILES.riser, GAIN.riser, Math.max(0, RISER_LEN - rem), cd);
          }
        });
        p = primary(now);
        if (p && pill) {
          var rem = (p.endsAt - now) / 1000;
          pill.classList.add('on');
          pill.querySelector('.pfx-pl').textContent = '⏱ ' + (p.label || 'TIMER').toUpperCase();
          pill.querySelector('.pfx-pt').textContent = fmt(rem);
          if (big) {
            var show = rem <= 10 && rem > 0;
            big.classList.toggle('on', show);
            if (show) {
              var fg = big.querySelector('.fg');
              if (fg) {
                fg.setAttribute('stroke-dashoffset', String((282.74 * (1 - rem / 10)).toFixed(2)));
                fg.style.stroke = rem <= 3 ? '#ff4d1a' : '#ffd600';
              }
              var lab = big.querySelector('.pfx-lab'); if (lab) lab.textContent = (p.label || '').toUpperCase();
              var num = big.querySelector('.pfx-num'); if (num && !num.textContent) num.textContent = String(Math.ceil(rem));
            } else {
              var num2 = big.querySelector('.pfx-num'); if (num2) num2.textContent = '';
            }
          }
        } else {
          if (pill) pill.classList.remove('on');
          if (big) big.classList.remove('on');
        }
        if (l) l.classList.toggle('pfx-final', anyFinal);
        duck(anyFinal || !!finaleUntil);
        var busy = Object.keys(live).length > 0;
        if (!busy && ivl) { clearInterval(ivl); ivl = null; }
        if (busy && !ivl) ivl = setInterval(tick, 100);
      }

      function startCountdown(o) {
        if (!o || !o.id || !isFinite(+o.endsAt)) return false;
        var endsAt = +o.endsAt, now = Date.now();
        // One finale per timer id: the same timer re-announced from a second
        // source (with a slightly different clock) never plays it again.
        if (finished[o.id] != null && Math.abs(finished[o.id] - endsAt) < 10000) return false;
        if (endsAt - now <= -3000) return false;
        // A timer the host just stopped is not revived by a lagging re-render.
        if (o.soft && cancelled[o.id] && now - cancelled[o.id] < 8000) return false;
        var cd = live[o.id];
        if (cd && !cd.done) {
          // Already running: a soft start (a re-render re-announcing the same
          // timer) never moves it; a hard start (host action / relay) re-times
          // it in place so beats that already played are not replayed.
          if (o.label) cd.label = o.label;
          if (o.soft || Math.abs(cd.endsAt - endsAt) < 400) return true;
          cd.endsAt = endsAt;
          var remUpd = (endsAt - now) / 1000;
          if (cd.lastBeat !== null && Math.ceil(remUpd) > cd.lastBeat) cd.lastBeat = null;
          if (remUpd > RISER_LEN) { cd.riserFired = false; stopSounds(cd); }
          tick();
          return true;
        }
        if (cd) endFinale(cd);
        preload();
        live[o.id] = { id: String(o.id), endsAt: endsAt, label: o.label || '', lastBeat: null, riserFired: false, done: false, sounds: [], silent: !!o.silent };
        var remNow = (endsAt - now) / 1000;
        if (remNow < RISER_LEN - 0.4) live[o.id].riserFired = true; // too late to line it up
        if (o.announce && remNow > 10.5) play(FILES.go, 1, 0, live[o.id]);
        tick();
        return true;
      }
      function cancel(id) {
        cancelled[id] = Date.now();
        var cd = live[id]; if (!cd) return false;
        if (cd.finaleTimer) { endFinale(cd); return true; }
        stopSounds(cd); delete live[id];
        var n = q('.pfx-num'); if (n) n.textContent = '';
        tick();
        return true;
      }
      function cancelAll() { Object.keys(live).forEach(cancel); }
      // PATCH X-LIVE v0.60 -- generalized big-title "slam" banner, extracted
      // from the countdown finale's TIME'S UP treatment so any PFLX game (Archive
      // Battle first) can reuse the exact same shake/tint/slam-in visual
      // language via one call: PflxFx.slam(text, {sub, tint, shake, sfxKey}).
      // Renders on its own DOM node (.pfx-slam2), so it never conflicts with or
      // interrupts the countdown's own .pfx-slam finale, which is untouched.
      function slamShow(text, opts) {
        opts = opts || {};
        var el = q('.pfx-slam2'); if (!el) return false;
        var b = el.querySelector('b'), sm = el.querySelector('small');
        if (b) b.textContent = text || '';
        if (sm) sm.textContent = opts.sub || '';
        // PATCH X-LIVE v0.69 -- the teacher: the banner was staying on screen (the
        // old CSS added .on but nothing ever removed it, and the jitter
        // animation looped forever). The CSS animation now always ends at
        // opacity:0 on its own (see pfxSlamInOut) -- no JS timer needed to
        // hide it. animation-duration is set explicitly so a caller can sync
        // the popup's total on-screen time to a voice clip's real length via
        // opts.ms (default 2100ms).
        var dur = opts.ms || 2100;
        el.style.animationDuration = dur + 'ms';
        retrigger(el, 'on');
        if (opts.tint) {
          var tint = q('.pfx-tint');
          if (tint) { tint.style.background = TINT_COLORS[opts.tint] || opts.tint; retrigger(tint, 'go'); }
          // PATCH X-LIVE v0.69 -- the teacher: "a vignette animation of the same
          // color to add more dramatic effect," timed with the same popup.
          var vig = q('.pfx-vignette');
          if (vig) { vig.style.setProperty('--vig-c', TINT_COLORS[opts.tint] || opts.tint); vig.style.animationDuration = dur + 'ms'; retrigger(vig, 'go'); }
        }
        // PATCH X-LIVE v0.69 -- the teacher: "a slight vibration as well" on every
        // hit, not just a crit -- every slam now bumps the screen, softly by
        // default and harder when opts.shake (a real crit) is set.
        bump(opts.shake ? 'pfx-bump-crit' : 'pfx-bump-soft', opts.shake ? 650 : 320);
        if (opts.sfxKey && FILES[opts.sfxKey]) play(FILES[opts.sfxKey], opts.gain, 0, null);
        return true;
      }
      function playShow(name) {
        var s = SHOWS[name]; if (!s) return false;
        var l = ensureLayer();
        play(s.file, name === 'drumroll' ? 0.85 : 1, 0, null);
        var box = q('.pfx-show');
        if (box && name !== 'drumroll' && name !== 'glitch') { box.textContent = (name === 'go' ? 'GO!' : s.label.toUpperCase()); retrigger(box, 'on'); }
        var tint = q('.pfx-tint');
        if (tint) { tint.style.background = TINT_COLORS[s.vis] || TINT_COLORS.cyan; retrigger(tint, 'go'); }
        if (s.vis === 'sweep') retrigger(q('.pfx-sweep'), 'go');
        if (s.vis === 'boom') bump('pfx-bump', 400);
        if (s.vis === 'glitch') bump('pfx-glitching', 1000);
        if (s.vis === 'alarm') { var r = q('.pfx-flash.r'); if (r) { r.classList.add('go'); setShake(true); setTimeout(function () { if (!finaleUntil) { r.classList.remove('go'); setShake(false); } }, 2600); } }
        if (s.vis === 'win' && l && !reducedMotion()) {
          var pal = ['#ffd600', '#00f0ff', '#ff2e97', '#7dffb8', '#a855f7'];
          for (var i = 0; i < 70; i++) {
            var b = document.createElement('div');
            b.className = 'pfx-bit';
            b.style.left = (Math.random() * 100) + 'vw';
            b.style.background = pal[i % pal.length];
            b.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
            b.style.animationDelay = (Math.random() * 0.4) + 's';
            l.appendChild(b);
            setTimeout((function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; })(b), 3800);
          }
        }
        return true;
      }
      function configure(o) {
        o = o || {};
        Object.keys(o).forEach(function (k) { if (o[k] !== undefined) CFG[k] = o[k]; });
        if (layer && o.pillTop) { var pl = layer.querySelector('.pfx-pill'); if (pl) pl.style.top = o.pillTop; }
      }
      function active() {
        return Object.keys(live).map(function (id) { var c = live[id]; return { id: c.id, endsAt: c.endsAt, label: c.label, done: c.done }; });
      }
      root.PflxFx = {
        version: 1, configure: configure, startCountdown: startCountdown, cancel: cancel, cancelAll: cancelAll,
        playShow: playShow, slam: slamShow, shows: SHOWS, files: FILES, active: active, preload: preload,
        isRunning: function (id) { return !!(live[id] && !live[id].done); },
        _tick: tick
      };
    })(typeof window !== 'undefined' ? window : this);

