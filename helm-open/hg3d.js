/* Helm game 3D layer (11 Dec 2026). A WebGL scene behind each class game screen, made with three.js (vendor/three.module.min.js, MIT).
   It is a backdrop: the game's own map and text stay on top. The scene reacts to what the class does together:
   answers, shared cells, revives, waypoints, items and storms, so teamwork and talk show up on the big screen.
   API: HG3D.mount(host) -> view {set(V), ev(kind, color), dispose()}. Falls back to nothing when WebGL is missing. */
window.HG3D = (function () {
  'use strict';
  let T = null, loading = null;
  const load = () => loading || (loading = import(new URL('vendor/three.module.min.js', document.baseURI).href).then((m) => { T = m; return m; }).catch(() => null));
  const ok = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } };
  const ACC = {pit: 0x4FA3E3, may: 0xFF5A6E, mut: 0xFFB21E, coo: 0x5FD39A};
  const NAVY = 0x061018, INK = 0xF4F8FC, SKY = 0x4FA3E3;
  const col = (c) => { try { return new T.Color(c); } catch (e) { return new T.Color(SKY); } };
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function mount(host) {
    const view = {set() {}, ev() {}, dispose() {}};
    if (!host || !ok()) return view;
    let dead = false, R = null, S = null, cam = null, raf = 0, last = 0, g = '', sk = '', scene = null, V = null, t0 = performance.now();
    const cv = document.createElement('canvas');
    cv.className = 'hg-3d'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:0;transition:opacity 1.2s ease';
    host.insertBefore(cv, host.firstChild ? host.firstChild.nextSibling : null);
    const fx = []; // short-lived effects {o, life, max, step}
    load().then((m) => {
      if (!m || dead) return;
      try {
        R = new T.WebGLRenderer({canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power'});
      } catch (e) { cv.remove(); return; }
      R.setPixelRatio(Math.min(1.25, window.devicePixelRatio || 1));
      R.setClearColor(0x000000, 0);
      cam = new T.PerspectiveCamera(50, 16 / 9, 0.1, 400);
      fit();
      cv.style.opacity = '0.72';
      build();
      raf = requestAnimationFrame(loop);
    });
    function fit() { if (!R) return; const w = host.clientWidth || 1600, h = host.clientHeight || 900; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(host);

    // ---------- shared pieces ----------
    function base(acc) {
      S = new T.Scene(); S.fog = new T.Fog(NAVY, 30, 140);
      S.add(new T.AmbientLight(0x9fb8d6, 0.55));
      const d = new T.DirectionalLight(0xffffff, 1.1); d.position.set(10, 30, 20); S.add(d);
      const p = new T.PointLight(acc, 2.4, 120, 1.4); p.position.set(0, 18, 0); S.add(p); S.userData.glow = p;
      // drifting console dust
      const n = 420, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 160; pos[i * 3 + 1] = Math.random() * 60; pos[i * 3 + 2] = (Math.random() - 0.5) * 160; }
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3));
      const dust = new T.Points(gg, new T.PointsMaterial({color: 0xB6C7D6, size: 0.35, transparent: true, opacity: 0.45, depthWrite: false}));
      S.add(dust); S.userData.dust = dust;
    }
    function ring(r, w, c, op) { return new T.Mesh(new T.RingGeometry(r - w, r, 96), new T.MeshBasicMaterial({color: c, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false})); }
    function burst(at, c, n, spd) { // particle burst, e.g. a correct answer or a shared cell
      n = n || 60; spd = spd || 14;
      const pos = new Float32Array(n * 3), vel = [];
      for (let i = 0; i < n; i++) { pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z; const v = new T.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(spd * (0.4 + Math.random() * 0.6)); vel.push(v); }
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3));
      const o = new T.Points(gg, new T.PointsMaterial({color: c, size: 0.8, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending}));
      S.add(o);
      fx.push({o, life: 0, max: 1.6, step(dt, k) { const a = o.geometry.attributes.position; for (let i = 0; i < n; i++) { vel[i].y -= 9 * dt; a.array[i * 3] += vel[i].x * dt; a.array[i * 3 + 1] += vel[i].y * dt; a.array[i * 3 + 2] += vel[i].z * dt; } a.needsUpdate = true; o.material.opacity = 1 - k; }});
    }
    function pulse(at, c, big) { // expanding ring on the floor, e.g. a waypoint locked or a lock held
      const m = ring(2, 0.5, c, 0.9); m.rotation.x = -Math.PI / 2; m.position.copy(at); S.add(m);
      fx.push({o: m, life: 0, max: 1.4, step(dt, k) { const s = 1 + k * (big ? 16 : 8); m.scale.set(s, s, s); m.material.opacity = 0.9 * (1 - k); }});
    }
    function beam(at, c) { // a column of light, e.g. a revive or an escape
      const m = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 60, 24, 1, true), new T.MeshBasicMaterial({color: c, transparent: true, opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}));
      m.position.set(at.x, 30, at.z); S.add(m);
      fx.push({o: m, life: 0, max: 2.2, step(dt, k) { m.material.opacity = Math.sin(k * Math.PI) * 0.6; m.scale.set(1 + k, 1, 1 + k); }});
    }
    function arc(a, b, c) { // a light passing between two points: a cell or a clue handed to a teammate
      const mid = a.clone().lerp(b, 0.5); mid.y += 14;
      const curve = new T.QuadraticBezierCurve3(a, mid, b);
      const orb = new T.Mesh(new T.SphereGeometry(0.9, 16, 12), new T.MeshBasicMaterial({color: c}));
      const line = new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(40)), new T.LineBasicMaterial({color: c, transparent: true, opacity: 0.5}));
      S.add(orb); S.add(line);
      fx.push({o: orb, extra: line, life: 0, max: 1.5, step(dt, k) { orb.position.copy(curve.getPoint(Math.min(1, k * 1.15))); line.material.opacity = 0.5 * (1 - k); }});
    }
    function flash(c, amt) { const L = S.userData.glow; if (!L) return; L.userData.kick = (L.userData.kick || 0) + (amt || 4); if (c != null) L.color = col(c); }

    // ---------- the four scenes ----------
    const B = {
      // Pit Crew: a lane rushing toward the camera. Speed rises with the class's correct answers; team gates fly through on boosts.
      pit() {
        base(ACC.pit); cam.position.set(0, 7, 26); cam.lookAt(0, 4, -40);
        const grid = new T.GridHelper(220, 88, SKY, SKY); grid.material.transparent = true; grid.material.opacity = 0.22; S.add(grid);
        const grid2 = grid.clone(); grid2.position.z = -220; S.add(grid2);
        const lane = new T.Group(); S.add(lane);
        for (const x of [-14, 14]) { const m = new T.Mesh(new T.BoxGeometry(0.25, 0.25, 400), new T.MeshBasicMaterial({color: SKY, transparent: true, opacity: 0.22})); m.position.set(x, 0.3, -150); lane.add(m); }
        const horizon = ring(60, 1.2, ACC.pit, 0.35); horizon.position.set(0, 18, -160); S.add(horizon);
        scene = {speed: 18, grid, grid2, horizon, gates: [],
          step(dt, tt) {
            this.speed += ((18 + (V && V.cc ? Math.min(30, V.cc / 3) : 0)) - this.speed) * Math.min(1, dt * 0.8);
            for (const gr of [this.grid, this.grid2]) { gr.position.z += this.speed * dt; if (gr.position.z > 110) gr.position.z -= 440; }
            const goal = V && V.goal ? Math.min(1, (V.cc || 0) / V.goal) : 0;
            this.horizon.material.opacity = 0.2 + goal * 0.6; this.horizon.scale.setScalar(1 + goal * 0.25 + Math.sin(tt * 1.5) * 0.02);
            for (let i = this.gates.length - 1; i >= 0; i--) { const q = this.gates[i]; q.position.z += (this.speed + 40) * dt; q.rotation.z += dt; if (q.position.z > 30) { S.remove(q); this.gates.splice(i, 1); } }
          },
          gate(c) { const q = ring(11, 1.1, c, 0.85); q.position.set((Math.random() - 0.5) * 6, 7, -150); S.add(q); this.gates.push(q); this.speed += 24; }
        };
      },
      // Mayday: the sea the class is crossing. The swell follows the storm clock and the ship's systems; the port light grows as the crew gets closer.
      may() {
        base(ACC.may); cam.position.set(0, 9, 34); cam.lookAt(0, 3, -20);
        const geo = new T.PlaneGeometry(220, 160, 56, 40); geo.rotateX(-Math.PI / 2);
        const sea = new T.Mesh(geo, new T.MeshStandardMaterial({color: 0x0d3557, roughness: 0.55, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.92}));
        S.add(sea);
        const wire = new T.Mesh(geo, new T.MeshBasicMaterial({color: SKY, wireframe: true, transparent: true, opacity: 0.12})); S.add(wire);
        const light = new T.Mesh(new T.SphereGeometry(1.6, 16, 12), new T.MeshBasicMaterial({color: 0xFFE7A8})); light.position.set(30, 6, -110); S.add(light);
        const halo = ring(6, 5.5, 0xFFE7A8, 0.25); halo.position.copy(light.position); S.add(halo);
        const rain = (() => { const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 140; p[i * 3 + 1] = Math.random() * 50; p[i * 3 + 2] = (Math.random() - 0.5) * 120; } const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(p, 3)); return new T.Points(gg, new T.PointsMaterial({color: 0x9fc4e8, size: 0.25, transparent: true, opacity: 0, depthWrite: false})); })();
        S.add(rain);
        const base0 = Float32Array.from(geo.attributes.position.array);
        scene = {amp: 1, sea, wire, light, halo, rain, base0,
          step(dt, tt) {
            const M = V && V.M; let storm = 0;
            if (M) { const low = Math.min(...Object.values(M.sys || {h: 80})); storm = (M.sl > 0 && M.sl < 9000 ? 1 - M.sl / 9000 : 0) * 0.7 + (1 - low / 100) * 0.6; }
            const want = 0.9 + storm * 2.6; this.amp += (want - this.amp) * Math.min(1, dt * 0.6);
            const a = geo.attributes.position.array;
            for (let i = 0; i < a.length; i += 3) { const x = base0[i], z = base0[i + 2]; a[i + 1] = this.amp * (Math.sin(x * 0.08 + tt * 1.1) * 0.9 + Math.sin(z * 0.11 + tt * 0.8) * 0.7 + Math.sin((x + z) * 0.05 + tt * 1.7) * 0.4); }
            geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
            
            const d = M ? Math.min(1, (M.d || 0) / 100) : 0;
            this.light.position.z = -110 + d * 55; this.halo.position.copy(this.light.position); this.halo.scale.setScalar(1 + d * 2 + Math.sin(tt * 3) * 0.1); this.halo.material.opacity = 0.2 + d * 0.5;
            this.rain.material.opacity = Math.min(0.8, storm); const r = this.rain.geometry.attributes.position.array; for (let i = 1; i < r.length; i += 3) { r[i] -= 40 * dt * (0.5 + storm); if (r[i] < 0) r[i] += 50; } this.rain.geometry.attributes.position.needsUpdate = true;
          }
        };
      },
      // Mutiny: the crew's lockers in a ring around the reactor. Lockers open as teams escape; hacks sweep a red scan; inspections bring spotlights.
      mut() {
        base(ACC.mut); cam.position.set(0, 16, 38); cam.lookAt(0, 3, 0);
        const floor = ring(30, 0.4, ACC.mut, 0.35); floor.rotation.x = -Math.PI / 2; S.add(floor);
        const floor2 = ring(18, 0.2, INK, 0.2); floor2.rotation.x = -Math.PI / 2; S.add(floor2);
        const core = new T.Mesh(new T.IcosahedronGeometry(3.4, 1), new T.MeshBasicMaterial({color: ACC.mut, wireframe: true, transparent: true, opacity: 0.8})); core.position.y = 5; S.add(core);
        const lockers = new T.Group(); lockers.position.set(0, 0, -6); lockers.scale.setScalar(0.65); S.add(lockers);
        const scan = new T.Mesh(new T.PlaneGeometry(70, 8), new T.MeshBasicMaterial({color: 0xFF5A6E, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false})); scan.rotation.x = -Math.PI / 2; scan.position.y = 0.4; S.add(scan);
        const spots = []; for (let i = 0; i < 3; i++) { const sp = new T.Mesh(new T.ConeGeometry(7, 30, 32, 1, true), new T.MeshBasicMaterial({color: 0xFFE7A8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide})); sp.position.y = 15; S.add(sp); spots.push(sp); }
        scene = {core, lockers, scan, spots, n: -1, scanT: 0,
          build(teams) {
            while (this.lockers.children.length) this.lockers.remove(this.lockers.children[0]);
            const n = teams.length; this.n = n;
            teams.forEach((tm, i) => { const a = i / n * Math.PI * 2; const grp = new T.Group(); grp.position.set(Math.cos(a) * 22, 0, Math.sin(a) * 22); grp.lookAt(0, 0, 0);
              const body = new T.Mesh(new T.BoxGeometry(5, 9, 3), new T.MeshStandardMaterial({color: 0x0b1d33, roughness: 0.6, metalness: 0.4})); body.position.y = 4.5; grp.add(body);
              const edge = new T.LineSegments(new T.EdgesGeometry(body.geometry), new T.LineBasicMaterial({color: col(tm.c)})); edge.position.copy(body.position); grp.add(edge);
              const door = new T.Mesh(new T.BoxGeometry(4.6, 8.4, 0.3), new T.MeshStandardMaterial({color: col(tm.c), emissive: col(tm.c), emissiveIntensity: 0.25})); door.geometry.translate(2.3, 0, 0); door.position.set(-2.3, 4.5, 1.6); grp.add(door);
              grp.userData = {door, c: tm.c}; this.lockers.add(grp); });
          },
          step(dt, tt) {
            const teams = (V && V.teams) || []; if (teams.length !== this.n) this.build(teams);
            this.core.rotation.y += dt * 0.6; this.core.rotation.x += dt * 0.2; this.core.scale.setScalar(1 + Math.sin(tt * 2.2) * 0.05);
            teams.forEach((tm, i) => { const L = this.lockers.children[i]; if (!L) return; const d = L.userData.door; const want = tm.done || tm.esc ? -1.9 : -Math.min(0.9, (tm.h || 0) * 0.3); d.rotation.y += (want - d.rotation.y) * Math.min(1, dt * 2); });
            if (this.scanT > 0) { this.scanT -= dt; this.scan.material.opacity = Math.min(0.5, this.scanT); this.scan.position.z = Math.sin(tt * 2.4) * 26; }
            const vote = V && V.sk === 'vote'; this.spots.forEach((sp, i) => { sp.material.opacity += ((vote ? 0.16 : 0) - sp.material.opacity) * Math.min(1, dt * 2); const a = tt * 0.5 + i * 2.1; sp.position.x = Math.cos(a) * 18; sp.position.z = Math.sin(a) * 18; });
            const alarm = teams.some((tm) => tm.al); const L = S.userData.glow; if (alarm) { L.color.setHex(0xFF5A6E); L.userData.kick = Math.max(L.userData.kick || 0, Math.abs(Math.sin(tt * 6)) * 4); }
          },
          hack() { this.scanT = 2.5; }
        };
      },
      // Coordinates: a holographic globe. Each waypoint a team plots lights a pin and draws its course line.
      coo() {
        base(ACC.coo); cam.position.set(0, 4, 40); cam.lookAt(0, 0, 0);
        const globe = new T.Group(); globe.position.set(0, 0, 0); S.add(globe);
        globe.add(new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(14, 2)), new T.LineBasicMaterial({color: ACC.coo, transparent: true, opacity: 0.35})));
        const eq = ring(16.5, 0.25, ACC.coo, 0.5); eq.rotation.x = Math.PI / 2; globe.add(eq);
        const pins = new T.Group(); globe.add(pins);
        scene = {globe, pins, key: '',
          pt(ti, w) { const lat = (ti * 37 % 140 - 70) * Math.PI / 180, lon = (w * 70 + ti * 53) * Math.PI / 180; return new T.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(14.3); },
          step(dt) {
            this.globe.rotation.y += dt * 0.12;
            const teams = (V && V.teams) || []; const key = teams.map((t) => (t.wp || t.ord || 0) + ':' + t.c).join('|');
            if (key !== this.key) { this.key = key; while (this.pins.children.length) this.pins.remove(this.pins.children[0]);
              teams.forEach((tm, ti) => { const c = col(tm.c); let prev = null;
                for (let w = 0; w < 4; w++) { const p = this.pt(ti, w); const on = w < (tm.wp || tm.ord || 0);
                  const m = new T.Mesh(new T.SphereGeometry(on ? 0.7 : 0.4, 12, 8), new T.MeshBasicMaterial({color: on ? c : 0x3a4a5c})); m.position.copy(p); this.pins.add(m);
                  if (on && prev) { const mid = prev.clone().add(p).multiplyScalar(0.5).normalize().multiplyScalar(17); const cv2 = new T.QuadraticBezierCurve3(prev, mid, p); this.pins.add(new T.Line(new T.BufferGeometry().setFromPoints(cv2.getPoints(24)), new T.LineBasicMaterial({color: c}))); }
                  if (on) prev = p; } }); }
          }
        };
      }
    };
    function build() { if (!R || !g) return; fx.length = 0; scene = null; (B[g] || B[{fp: 'coo', dok: 'may', tn: 'may', cs: 'pit'}[g]] || B.pit)(); }

    // ---------- loop ----------
    function loop(now) {
      if (dead) return; raf = requestAnimationFrame(loop);
      if (document.hidden || !S) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); if (now - last < 1000 / 40) return; last = now;
      const tt = (now - t0) / 1000;
      if (scene && scene.step) scene.step(reduce() ? dt * 0.3 : dt, tt);
      const L = S.userData.glow; if (L) { const k = L.userData.kick || 0; L.intensity = 2.4 + k; L.userData.kick = Math.max(0, k - dt * 6); }
      const dust = S.userData.dust; if (dust) dust.rotation.y += dt * 0.02;
      const calm = sk === 'break' || sk === 'rules' || sk === 'lobby';
      cam.position.x = Math.sin(tt * (calm ? 0.08 : 0.15)) * 3;
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life += dt; const k = Math.min(1, f.life / f.max); f.step(dt, k); if (k >= 1) { S.remove(f.o); if (f.extra) S.remove(f.extra); f.o.geometry && f.o.geometry.dispose(); fx.splice(i, 1); } }
      R.render(S, cam);
    }

    // ---------- events from the game ----------
    const near = () => new T.Vector3((Math.random() - 0.5) * 30, 4 + Math.random() * 6, -10 - Math.random() * 20);
    view.set = (v) => { V = v; if (!v) return; if (v.g !== g) { g = v.g; build(); } sk = v.sk; };
    view.ev = (kind, c) => {
      if (!S || !T) return; c = c != null ? c : (ACC[g] || SKY);
      const at = near();
      if (kind === 'correct') { burst(at, col(c), 40, 10); if (g === 'pit' && scene && scene.gate) scene.speed += 6; flash(null, 1.5); }
      else if (kind === 'boost' || kind === 'item') { if (scene && scene.gate) scene.gate(col(c)); burst(at, col(c), 80, 16); flash(c, 3); }
      else if (kind === 'share') { arc(near(), near(), col(c)); }
      else if (kind === 'revive') { beam(at, col(0x5FD39A)); burst(at, col(0x5FD39A), 50, 8); }
      else if (kind === 'repair') { pulse(new T.Vector3(at.x, 1, at.z), col(c)); }
      else if (kind === 'waypoint') { pulse(new T.Vector3(0, -2, 0), col(c), true); burst(new T.Vector3(0, 6, 0), col(c), 70, 14); flash(c, 4); }
      else if (kind === 'escape') { beam(at, col(c)); burst(at, col(c), 90, 18); flash(c, 5); }
      else if (kind === 'hack') { if (scene && scene.hack) scene.hack(); flash(0xFF5A6E, 3); }
      else if (kind === 'storm') { flash(0xffffff, 10); setTimeout(() => flash(0xffffff, 6), 160); }
      else if (kind === 'miss') { pulse(new T.Vector3(0, 0.5, -5), col(0xFF5A6E)); }
      else if (kind === 'radio') { pulse(new T.Vector3(at.x, 2, at.z), col(0xB6C7D6)); }
      else if (kind === 'win') { for (let i = 0; i < 5; i++) setTimeout(() => burst(near(), col([0x4FA3E3, 0xFFB21E, 0x5FD39A, 0xFF5A6E][i % 4]), 90, 18), i * 240); }
    };
    view.dispose = () => { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); try { R && R.dispose(); } catch (e) {} cv.remove(); };
    return view;
  }
  return {mount, load};
})();
