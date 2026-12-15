/* TTT Prototype Suite: ONE sign-in screen for every suite app (14 Dec 2026).
   Looks like the Prototype FLX login (glowing logo large at the top, glass panel, gradient LOGIN button,
   "Keep me signed in on this device"), with each app's own logo.
   One session for the whole site: {token, me} under "ttt.session", in localStorage when "Keep me signed in"
   is ticked, otherwise in sessionStorage (this tab only, for shared classroom computers). tttps.js and the
   hub read both, so signing in once in any suite app on thetomorrowteacher.github.io signs you in to all of them.

   Load:   <script src="https://thetomorrowteacher.github.io/tttps-hub/tttps-signin.js"></script>
   Use:    TTTPS_SIGNIN.require({ app: 'helm', logo: 'https://…/helm-logo.png', logoAlt: 'Helm' }).then(session => …)
           TTTPS_SIGNIN.session()        -> {token, me} or null (no server check)
           TTTPS_SIGNIN.signOut()        -> ends the session everywhere on this site
           TTTPS_SIGNIN.mount(opts)      -> shows the screen; opts: logo, logoAlt, logoWidth (px, for wide logos), tagline,
                                            credit:false (hide the TTT footer), extra = [{label, onClick}] adds outline buttons,
                                            portal ('educator'|'admin'|'student'|'parent'): sign in to that portal only (no auto retry).
                                            Without portal it tries the last one used (default educator), then the person's own role.
           TTTPS_SIGNIN.form(opts)       -> the same look for another sign-in (e.g. PFLX brand + PIN):
                                            {label, idLabel, idType, idAuto, pinLen, submit(id, pin, keep) -> Promise<error text|null>}
*/
/* single sign-on across the suite's addresses (sso.js) */
if (!window.TTT_SSO && document.readyState === 'loading' && !document.querySelector('script[src*="tttps-hub/sso.js"],script[src="sso.js"]')) document.write('<script src="https://thetomorrowteacher.github.io/tttps-hub/sso.js"><\/script>');

(function () {
  if (window.TTTPS_SIGNIN) return;
  var HUB = 'https://thetomorrowteacher.github.io/tttps-hub/';
  var API = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-api';
  var KEY = 'ttt.session', PK = 'tttps.portal';
  var REQUEST = 'mailto:info@thetomorrowteacher.org?subject=Prototype%20Suite%20access';

  /* ---------- the one session ---------- */
  function rd(s) { try { return JSON.parse(s.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function session() {
    var v = rd(localStorage) || rd(sessionStorage);
    if (v && /^[0-9a-f]{64}$/.test(v.token || '')) return v;
    try { var t = JSON.parse(sessionStorage.getItem('trellis.auth') || 'null'); if (t && t.api && /^[0-9a-f]{64}$/.test(t.token || '')) return { token: t.token, me: { id: t.id, name: t.name, email: t.email, roles: t.roles || [] } }; } catch (e) { /* none */ }
    return null;
  }
  function save(v, keep) {
    try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) { /* private mode */ }
    if (!v) return;
    try { (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode */ }
  }
  function api(path, o) {
    o = o || {}; var h = { 'content-type': 'application/json' }; if (o.token) h.authorization = 'Bearer ' + o.token;
    return fetch(API + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); });
  }
  function check() {
    var s = session(); if (!s) return Promise.resolve(null);
    return api('/v1/me', { token: s.token }).then(function (x) {
      if (x.status === 401) { save(null); return null; }
      if (x.ok && x.j.me) { s.me = x.j.me; save(s, !!rd(localStorage)); }
      return s;
    }).catch(function () { return s; });
  }
  function signOut() {
    var s = session(); save(null);
    try { sessionStorage.removeItem('trellis.auth'); } catch (e) { /* none */ }
    if (s) return api('/v1/logout', { method: 'POST', token: s.token }).catch(function () {});
    return Promise.resolve();
  }
  function suiteLogin(email, pin, keep, fixedPortal) {
    email = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Promise.resolve('Enter the email address your school used.');
    if (!/^\d{4}$/.test(pin)) return Promise.resolve('Enter your 4-digit PIN.');
    var portal = fixedPortal || 'educator'; if (!fixedPortal) { try { portal = localStorage.getItem(PK) || 'educator'; } catch (e) { /* default */ } }
    function go(p, tried) {
      return api('/v1/login', { method: 'POST', body: { email: email, pin: pin, portal: p } }).then(function (x) {
        if (x.status === 403 && Array.isArray(x.j.roles) && x.j.roles.length && !tried && !fixedPortal) {
          var order = ['educator', 'admin', 'student', 'parent'], next = order.filter(function (r) { return x.j.roles.indexOf(r) >= 0; })[0] || x.j.roles[0];
          return go(next, true);
        }
        if (!x.ok || !/^[0-9a-f]{64}$/.test(x.j.token || '')) return x.j.error || 'Sign-in didn’t work. Try again.';
        try { localStorage.setItem(PK, p); if (keep) localStorage.setItem('tttps.email', email); else localStorage.removeItem('tttps.email'); } catch (e) { /* default next time */ }
        save({ token: x.j.token, me: x.j.me || { email: email } }, keep);
        return null;
      });
    }
    return go(portal, false).catch(function () { return 'The suite couldn’t reach its server. Check your connection and try again.'; });
  }

  /* ---------- the screen ---------- */
  var CSS = '@import url("https://fonts.googleapis.com/css2?family=Jura:wght@500;600;700&family=Orbitron:wght@600&family=Rajdhani:wght@500;600&family=Share+Tech+Mono&display=swap");'
    + '#tttps-si{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:safe center;overflow-y:auto;overflow-x:hidden;padding:24px 16px;'
    + 'background:radial-gradient(ellipse at 50% 40%,#141e3c 0%,#080c18 70%,#04060e 100%);color:#e0e6ff;font-family:Rajdhani,system-ui,sans-serif;box-sizing:border-box}'
    + '#tttps-si[hidden]{display:none!important}#tttps-si *{box-sizing:border-box}'
    + '#tttps-si::before{content:"";position:fixed;inset:0;pointer-events:none;background-image:linear-gradient(rgba(0,240,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(0,240,255,.035) 1px,transparent 1px);background-size:48px 48px}'
    + '#tttps-si .si-in{position:relative;width:min(720px,100%);display:flex;flex-direction:column;align-items:center}'
    + '#tttps-si .si-logo{width:min(400px,86vw);height:min(220px,32vh);display:flex;align-items:center;justify-content:center;margin:0 auto 6px;animation:siPulse 4s ease-in-out infinite}'
    + '#tttps-si .si-logo img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 0 22px rgba(0,240,255,.4));animation:siGlow 4s ease-in-out infinite}'
    + '@keyframes siPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}'
    + '@keyframes siGlow{0%,100%{filter:drop-shadow(0 0 18px rgba(0,240,255,.32))}50%{filter:drop-shadow(0 0 32px rgba(0,240,255,.58))}}'
    + '#tttps-si .si-tag{font-family:Jura,sans-serif;font-size:13px;font-weight:600;color:#00f0ff;text-transform:uppercase;letter-spacing:5px;text-align:center;margin:0 0 20px;text-shadow:0 0 15px rgba(0,240,255,.5)}'
    + '#tttps-si .si-panel{position:relative;width:100%;max-width:420px;padding:26px 32px;border-radius:16px;background:rgba(10,18,40,.7);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(0,240,255,.15);box-shadow:0 0 30px rgba(0,240,255,.05),inset 0 1px 0 rgba(0,240,255,.1)}'
    + '#tttps-si .si-label{font-family:Orbitron,sans-serif;font-size:12px;font-weight:600;color:#00f0ff;text-transform:uppercase;letter-spacing:3px;margin:0 0 12px;text-shadow:0 0 8px rgba(0,240,255,.3)}'
    + '#tttps-si .si-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}'
    + '#tttps-si input.si-f{display:block;width:100%;padding:14px 18px;margin:0 0 12px;background:rgba(10,18,40,.6);border:1px solid rgba(0,240,255,.15);border-radius:10px;color:#e0e6ff;font-family:Rajdhani,sans-serif;font-size:16px;transition:border-color .2s,box-shadow .2s,background .2s}'
    + '#tttps-si input.si-f::placeholder{color:rgba(138,146,176,.6)}'
    + '#tttps-si input.si-f:focus{outline:none;background:rgba(10,18,40,.8);border-color:rgba(0,240,255,.45);box-shadow:0 0 20px rgba(0,240,255,.15),0 0 40px rgba(95,91,205,.1)}'
    + '#tttps-si input.si-pin{font-family:"Share Tech Mono",monospace;letter-spacing:10px;text-align:center;font-size:20px;font-weight:700}'
    + '#tttps-si .si-btn{display:block;width:100%;padding:12px 16px;border:0;border-radius:8px;color:#fff;cursor:pointer;font-family:Jura,sans-serif;font-weight:700;font-size:13px;letter-spacing:2px;text-transform:uppercase;background:linear-gradient(126deg,#5f5bcd 24%,#0caecf 100%);box-shadow:0 0 20px rgba(0,240,255,.3);transition:box-shadow .2s,transform .2s}'
    + '#tttps-si .si-btn:hover{box-shadow:0 0 30px rgba(0,240,255,.5),0 0 60px rgba(95,91,205,.3);transform:translateY(-2px)}'
    + '#tttps-si .si-btn[disabled]{opacity:.65;cursor:wait;transform:none}'
    + '#tttps-si .si-out{display:block;width:100%;margin-top:8px;padding:13px 16px;background:transparent;border:1px solid rgba(0,240,255,.25);border-radius:8px;color:#00f0ff;cursor:pointer;font-family:Jura,sans-serif;font-weight:700;font-size:12px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;text-align:center;transition:background .2s,border-color .2s,box-shadow .2s}'
    + '#tttps-si .si-out:hover{background:rgba(0,240,255,.08);border-color:rgba(0,240,255,.5);box-shadow:0 0 20px rgba(0,240,255,.15)}'
    + '#tttps-si .si-btn:focus-visible,#tttps-si .si-out:focus-visible,#tttps-si .si-keep input:focus-visible,#tttps-si .si-forget:focus-visible{outline:2px solid #00f0ff;outline-offset:2px}'
    + '#tttps-si .si-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;font-family:Jura,sans-serif;font-size:11px;color:rgba(255,255,255,.55)}'
    + '#tttps-si .si-keep{display:flex;align-items:center;gap:6px;cursor:pointer}#tttps-si .si-keep input{accent-color:#00f0ff;margin:0}'
    + '#tttps-si .si-forget{background:none;border:0;padding:2px;color:rgba(255,255,255,.45);font:inherit;font-size:10px;letter-spacing:.06em;cursor:pointer}'
    + '#tttps-si .si-msg{min-height:1.2em;margin:10px 0 0;color:#ffb4c0;font-size:14px;font-weight:500}#tttps-si .si-msg:empty{margin:0;min-height:0}'
    + '#tttps-si .si-div{display:flex;align-items:center;gap:12px;margin:16px 0 6px;color:rgba(138,146,176,.7);font-family:Jura,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase}'
    + '#tttps-si .si-div::before,#tttps-si .si-div::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(0,240,255,.2),transparent)}'
    + '#tttps-si .si-credit{display:flex;align-items:center;gap:12px;margin-top:22px;opacity:.85;color:rgba(210,218,240,.78);text-decoration:none}'
    + '#tttps-si .si-credit img{height:38px;width:auto}'
    + '#tttps-si .si-credit span{font-family:Jura,sans-serif;font-size:12px;letter-spacing:4px;text-transform:uppercase;border-left:1px solid rgba(210,218,240,.3);padding-left:12px}'
    + '@media (max-width:480px){#tttps-si .si-panel{padding:20px 18px}#tttps-si .si-credit img{height:30px}}'
    + '@media (prefers-reduced-motion:reduce){#tttps-si .si-logo,#tttps-si .si-logo img{animation:none}#tttps-si .si-btn:hover{transform:none}}';

  var box = null, lastOpts = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function whenBody(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn); }

  function form(o) {
    whenBody(function () {
      if (!document.getElementById('tttps-si-css')) { var st = document.createElement('style'); st.id = 'tttps-si-css'; st.textContent = CSS; document.head.appendChild(st); }
      var base = lastOpts || {};
      if (!box) { box = document.createElement('div'); box.id = 'tttps-si'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); document.body.appendChild(box); }
      var pinLen = o.pinLen || 4, keepOn = true;
      try { keepOn = localStorage.getItem('tttps.keep') !== '0'; } catch (e) { /* default */ }
      box.setAttribute('aria-label', 'Sign in to ' + (base.logoAlt || 'the Prototype Suite'));
      box.innerHTML = '<div class="si-in">'
        + '<div class="si-logo"' + (base.logoWidth ? ' style="width:min(' + (+base.logoWidth) + 'px,92vw)"' : '') + '><img src="' + esc(base.logo || HUB + 'tt-mark.svg') + '" alt="' + esc(base.logoAlt || 'Prototype Suite') + '"></div>'
        + '<p class="si-tag">' + esc(base.tagline || 'The Tomorrow Teacher · Prototype Suite') + '</p>'
        + '<form class="si-panel" novalidate>'
        + '<h1 class="si-label" id="si-h">' + esc(o.label) + '</h1>'
        + '<label class="si-sr" for="si-id">' + esc(o.idLabel) + '</label>'
        + '<input class="si-f" id="si-id" name="id" type="' + (o.idType || 'text') + '" autocomplete="' + (o.idAuto || 'username') + '" placeholder="' + esc(o.idPlaceholder || o.idLabel) + '" required spellcheck="false" autocapitalize="off">'
        + '<label class="si-sr" for="si-pin">PIN</label>'
        + '<input class="si-f si-pin" id="si-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="' + pinLen + '" placeholder="' + '••••••'.slice(0, Math.min(pinLen, 6)) + '" required>'
        + '<button class="si-btn" type="submit">Login</button>'
        + '<p class="si-msg" role="alert"></p>'
        + '<div class="si-row"><label class="si-keep"><input type="checkbox" name="keep"' + (keepOn ? ' checked' : '') + '> Keep me signed in on this device</label>'
        + '<button type="button" class="si-forget">Forget me</button></div>'
        + ((o.extra || []).length ? '<div class="si-div">' + esc(o.dividerText || 'Or') + '</div>' : '')
        + (o.extra || []).map(function (x, i) { return '<button type="button" class="si-out" data-x="' + i + '">' + esc(x.label) + '</button>'; }).join('')
        + (o.noRequest ? '' : '<div class="si-div">No PIN yet?</div><a class="si-out" href="' + REQUEST + '">Ask for access</a>')
        + '</form>'
        + (base.credit === false ? '' : '<a class="si-credit" href="https://thetomorrowteacher.github.io/" target="_blank" rel="noopener"><img src="' + HUB + 'tt-mark.svg" alt="The Tomorrow Teacher"><span>Production</span></a>')
        + '</div>';
      box.hidden = false;
      var f = box.querySelector('form'), id = f.querySelector('#si-id'), pin = f.querySelector('#si-pin'), btn = f.querySelector('.si-btn'), msg = f.querySelector('.si-msg');
      pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, pinLen); });
      f.keep.addEventListener('change', function () { try { localStorage.setItem('tttps.keep', f.keep.checked ? '1' : '0'); } catch (e) { /* default */ } });
      if (o.idValue) id.value = o.idValue;
      box.querySelector('.si-forget').addEventListener('click', function () { signOut(); try { localStorage.removeItem('tttps.email'); } catch (e) { /* none */ } id.value = ''; pin.value = ''; msg.textContent = 'This device has forgotten your sign-in.'; id.focus(); });
      (o.extra || []).forEach(function (x, i) { box.querySelector('[data-x="' + i + '"]').addEventListener('click', x.onClick); });
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!id.value.trim() || !pin.value) { msg.textContent = 'Enter your ' + o.idLabel.toLowerCase() + ' and PIN.'; (id.value.trim() ? pin : id).focus(); return; }
        btn.disabled = true; btn.textContent = 'Signing in…'; msg.textContent = '';
        Promise.resolve(o.submit(id.value.trim(), pin.value, f.keep.checked)).then(function (err) {
          btn.disabled = false; btn.textContent = 'Login';
          if (err) { msg.textContent = err; pin.value = ''; pin.focus(); return; }
          pin.value = ''; if (o.done) o.done();
        });
      });
      setTimeout(function () { (id.value ? pin : id).focus(); }, 30);
    });
  }

  function hide() { if (box) { box.hidden = true; box.innerHTML = ''; } }

  function mount(opts) {
    lastOpts = opts || {};
    return new Promise(function (res) {
      form({
        idValue: (function () { try { return localStorage.getItem('tttps.email') || ''; } catch (e) { return ''; } })(),
        label: lastOpts.label || 'Sign in', idLabel: 'School email', idType: 'email', idAuto: 'email', idPlaceholder: 'School email', pinLen: 4,
        extra: lastOpts.extra, submit: function (id, pin, keep) { return suiteLogin(id, pin, keep, lastOpts.portal); },
        done: function () { var s = session(); hide(); if (lastOpts.onSignedIn) lastOpts.onSignedIn(s); res(s); }
      });
    });
  }
  function require_(opts) { return check().then(function (s) { return s || mount(opts); }); }

  window.TTTPS_SIGNIN = { session: session, check: check, signOut: signOut, mount: mount, require: require_, form: form, hide: hide, login: suiteLogin, save: save };
})();
/* PFLX OS bridge: lets PFLX's Universal Command see this app as connected (pflx-os.js). */
(function () { if (window.PFLX_OS_BRIDGE || document.querySelector('script[data-pflx-os]')) return; var s = document.createElement('script'); s.src = 'https://thetomorrowteacher.github.io/tttps-hub/pflx-os.js'; s.async = true; s.setAttribute('data-pflx-os', ''); (document.head || document.documentElement).appendChild(s); })();
