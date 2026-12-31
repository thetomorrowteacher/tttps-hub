/* TTT Prototype Suite access: which plan the signed-in person has and what each app may open.
   Load after tttps.js (or on its own):   <script src="https://thetomorrowteacher.github.io/tttps-hub/tttps-access.js"></script>
     const a = await TTTPS_ACCESS.check('helm')   -> {allowed, level, tier, name, owner, enforce, limits}
     TTTPS_ACCESS.gate('helm', el)                 -> resolves true, or draws a "choose a plan" panel in el and resolves false
   It reads the suite session ({token, me} under 'ttt.session', localStorage or sessionStorage) that the shared sign-in writes,
   and asks the ttt-billing edge function. The master host (owner) always gets everything.
   While the master host has checks switched off (the beta), allowed is always true and apps can still read the tier. */
(function () {
  if (window.TTTPS_ACCESS) return;
  const API = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/ttt-billing';
  const PLANS = 'https://thetomorrowteacher.github.io/subscribe/';
  const cache = new Map();
  function token() {
    for (const st of [sessionStorage, localStorage]) {
      try { const s = JSON.parse(st.getItem('ttt.session') || 'null'); if (s && /^[0-9a-f]{64}$/.test(s.token || '')) return s.token; } catch (e) { /* private mode */ }
    }
    return null;
  }
  async function check(app) {
    const tok = token();
    if (!tok) return { allowed: false, signedIn: false };
    const k = tok.slice(0, 12) + ':' + app, hit = cache.get(k);
    if (hit && Date.now() - hit.at < 60000) return hit.v;
    let v;
    try {
      const r = await fetch(API + '/v1/check?app=' + encodeURIComponent(app), { headers: { authorization: 'Bearer ' + tok } });
      if (r.status === 401) return { allowed: false, signedIn: false };
      v = await r.json();
      if (!r.ok) throw new Error(v.error || 'HTTP ' + r.status);
    } catch (e) {
      // Can't reach the plan check: let the person in rather than lock a class out mid-lesson.
      v = { allowed: true, offline: true };
    }
    v.signedIn = true; cache.set(k, { at: Date.now(), v });
    return v;
  }
  async function gate(app, el, opts) {
    const a = await check(app);
    if (a.allowed || !a.signedIn) return a.allowed;
    const name = (opts && opts.appName) || app;
    if (el) el.innerHTML = '<div style="max-width:420px;margin:12vh auto;padding:28px;text-align:center;font-family:inherit;border:1px solid rgba(124,144,229,.3);background:rgba(8,10,22,.85);color:#E7EBFC">' +
      '<p style="letter-spacing:.18em;text-transform:uppercase;font-size:12px;color:#0CAECF;margin:0 0 10px">' + (a.name ? 'Your plan: ' + String(a.name).replace(/[<>&"]/g, '') : 'Plan needed') + '</p>' +
      '<h2 style="margin:0 0 10px;font-size:24px">' + String(name).replace(/[<>&"]/g, '') + ' isn’t in your plan yet</h2>' +
      '<p style="color:#8E97BE;margin:0 0 18px">Choose a plan to open it, or ask your school about a school plan.</p>' +
      '<a href="' + PLANS + '" style="display:inline-block;padding:.8em 1.4em;background:#FDB102;color:#160E00;text-decoration:none;letter-spacing:.16em;text-transform:uppercase;font-size:13px">See plans</a></div>';
    return false;
  }
  window.TTTPS_ACCESS = { check, gate, PLANS, clear: () => cache.clear() };
})();
