/* TTT Prototype Suite (TTTPS): one login and one set of classes for every suite app
   (Nexus Studio, Trellis, Helm, MORPHEUS, PFLX).
   The login is Trellis's: the school email and 4-digit PIN that Trellis gives each person, for one portal
   (student, educator, parent, admin), checked by the trellis-api edge function. Classes are kept by the
   ttt-classes edge function. Both live in the shared "PFLX Applications" Supabase project.
   Any app loads this one file:   <script src="tttps.js"></script>   then   await TTTPS.ready('nexus-studio')
   It runs where the app is hosted by The Tomorrow Teacher (GitHub Pages now, Cloudflare later). Inside Claude
   (window.claude) the app keeps using Claude's own storage, because Claude pages can't reach other servers.
   Single sign-on: every app on the same site shares one sign-in. The sign-in screen is tttps-signin.js (PFLX look);
   "Keep me signed in on this device" keeps it in localStorage, otherwise sessionStorage (a shared classroom computer
   forgets it when the tab closes). A Trellis sign-in in this tab counts too. */
/* single sign-on across the suite's addresses (sso.js) */
if (!window.TTT_SSO && document.readyState === 'loading' && !document.querySelector('script[src*="tttps-hub/sso.js"],script[src$="hub.thetomorrowteacher.org/sso.js"],script[src="sso.js"]')) document.write('<script src="https://hub.thetomorrowteacher.org/sso.js"><\/script>');

(function () {
  if (window.TTTPS) return;
  const FN = 'https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/';
  const KEY = 'ttt.session';
  const inClaude = () => !!(window.claude && typeof window.claude.use === 'function');
  let app = null, st = null; const subs = new Set();
  // One session for the whole site (14 Dec): localStorage when "Keep me signed in on this device" was ticked on the
  // suite sign-in screen (tttps-signin.js), otherwise sessionStorage. Reads both; writes back where it found it.
  const rd = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch (e) { return null; } };
  const ss = { get(k) { return rd(localStorage, k) || rd(sessionStorage, k); }, set(k, v) { try { const keep = !!rd(localStorage, k); localStorage.removeItem(k); sessionStorage.removeItem(k); if (v) (keep ? localStorage : sessionStorage).setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
  function adopt() {
    st = ss.get(KEY);
    if (!st) { const t = ss.get('trellis.auth'); if (t && t.api && /^[0-9a-f]{64}$/.test(t.token || '')) st = { token: t.token, me: { id: t.id, name: t.name, email: t.email, roles: t.roles || [], portal: t.via || (t.roles || [])[0], school: t.school, schoolName: t.schoolName } }; }
    return st;
  }
  function set(v) { st = v; ss.set(KEY, v); subs.forEach(f => { try { f(api.me()); } catch (e) { /* a listener's own error */ } }); }
  async function call(fn, path, o = {}) {
    const h = { 'content-type': 'application/json' }; if (st && st.token && !o.anon) h.authorization = 'Bearer ' + st.token;
    let r; try { r = await fetch(FN + fn + path, { method: o.method || 'GET', headers: h, body: o.body !== undefined ? JSON.stringify(o.body) : undefined }); }
    catch (e) { throw Object.assign(new Error('Could not reach the suite. Check your internet connection.'), { status: 0 }); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && st && !o.anon) set(null);
    if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status, body: j });
    return j;
  }
  const C = (path, o) => call('ttt-classes', path, o);

  const api = {
    get available() { return !inClaude(); },
    async ready(appSlug) { app = appSlug || app; if (inClaude()) return null; adopt(); if (st) { try { const j = await call('trellis-api', '/v1/me'); st.me = j.me; ss.set(KEY, st); } catch (e) { if (e.status === 401) st = null; } } return api; },
    me() { return st && st.me ? { ...st.me, isStaff: (st.me.roles || []).some(r => r === 'educator' || r === 'admin') } : null; },
    onAuth(fn) { subs.add(fn); return () => subs.delete(fn); },
    PORTALS: [['student', 'Student'], ['educator', 'Educator'], ['parent', 'Parent'], ['admin', 'Admin']],
    async signIn(email, pin, portal) { const j = await call('trellis-api', '/v1/login', { method: 'POST', body: { email, pin, portal }, anon: true }); set({ token: j.token, me: j.me }); return api.me(); },
    async signOut() { try { await call('trellis-api', '/v1/logout', { method: 'POST' }); } catch (e) { /* already out */ } set(null); },

    /* ---------- classes, shared by every app ---------- */
    classes: {
      mine: () => C('/v1/classes').then(j => j.classes),
      create: name => C('/v1/classes', { method: 'POST', body: { name } }).then(j => j.class),
      join: code => C('/v1/join', { method: 'POST', body: { code } }).then(j => j.class),
      get: code => C('/v1/classes/' + encodeURIComponent(code)),            // {class, assignments, members?, work}
      leave: id => C('/v1/classes/' + id + '/leave', { method: 'POST' }),
      remove: id => C('/v1/classes/' + id, { method: 'DELETE' }),
    },
    assignments: {
      add: (classId, a) => C('/v1/classes/' + classId + '/assignments', { method: 'POST', body: { ...a, app: a.app || app } }).then(j => j.assignment),
      remove: id => C('/v1/assignments/' + id, { method: 'DELETE' }),
    },
    work: {
      start: aid => C('/v1/work/' + aid, { method: 'PUT', body: { status: 'working' } }),
      turnIn: (aid, work, meta) => C('/v1/work/' + aid, { method: 'PUT', body: { status: 'submitted', work, meta } }),
      takeBack: aid => C('/v1/work/' + aid, { method: 'PUT', body: { status: 'working' } }),
      load: (aid, uid) => C('/v1/work/' + aid + '/' + uid).then(j => j.work),
      giveBack: (aid, uid, feedback) => C('/v1/work/' + aid + '/' + uid + '/return', { method: 'POST', body: { feedback } }),
    },
    live: {
      beat: (classId, d) => C('/v1/live/' + classId, { method: 'PUT', body: { ...d, app: d.app || app } }),
      list: classId => C('/v1/live/' + classId).then(j => j.live),
    },
  };
  Object.defineProperty(api, 'os', { get() { return window.PFLX_OS_BRIDGE || null; } }); // PFLX OS bridge, see pflx-os.js
  window.TTTPS = api;
})();
/* PFLX OS bridge: lets PFLX's Universal Command see this app as connected (pflx-os.js). */
(function () { if (window.PFLX_OS_BRIDGE || document.querySelector('script[data-pflx-os]')) return; var s = document.createElement('script'); s.src = 'https://hub.thetomorrowteacher.org/pflx-os.js'; s.async = true; s.setAttribute('data-pflx-os', ''); (document.head || document.documentElement).appendChild(s); })();
