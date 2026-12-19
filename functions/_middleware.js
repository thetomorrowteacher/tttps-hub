/* Helm's own address (16 Dec 2026). Pages Functions middleware for the tttps-hub project.
 *
 * On a Helm address (HELM_HOSTS, default helm.thetomorrowteacher.org) this serves Helm Open, the school-free Helm,
 * at the root of the address: /x is answered from /helm-open/x. Every other address of the project (the hub, the
 * pages.dev aliases) is left exactly as it was.
 *
 * A school can keep its own Helm build at the same address. When the suite sign-in cookie (ttt_sso, written by
 * sso.js for all of thetomorrowteacher.org) names a school that has one, the request goes to that build instead,
 * through a Pages service binding named HELM_SCHOOL_<SLUG> (slug in capitals, other characters as _), for example
 * HELM_SCHOOL_ASBGV -> the Worker that serves that school's Helm. No school is named in this file: a school gets its
 * own build only by adding that binding in the Cloudflare dashboard. Without a binding, its teachers get Helm Open,
 * which loads the school's own setup from Trellis after sign-in.
 *
 * The cookie only picks which build of the page to send. It grants nothing: every build still signs the teacher in
 * and every piece of school data still comes from the server after that check. Responses vary by cookie and are
 * revalidated each time, so one browser that signs in to another school never mixes the two builds' files.
 */
const DEFAULT_HOSTS = 'helm.thetomorrowteacher.org';
const PREFIX = '/helm-open';

export function helmHosts(env) {
  return String((env && env.HELM_HOSTS) || DEFAULT_HOSTS).split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
}

// the school slug in the suite sign-in cookie, or ''
export function cookieSchool(cookieHeader) {
  const m = /(?:^|;\s*)ttt_sso=([^;]*)/.exec(String(cookieHeader || ''));
  if (!m) return '';
  try {
    const v = JSON.parse(decodeURIComponent(m[1]));
    if (!v || !/^[0-9a-f]{64}$/.test(String(v.t || ''))) return '';
    const s = String((v.m && v.m.school) || '').toLowerCase();
    return /^[a-z0-9][a-z0-9-]{0,62}$/.test(s) ? s : '';
  } catch (e) {
    return '';
  }
}

export const bindingName = (slug) => 'HELM_SCHOOL_' + slug.toUpperCase().replace(/[^A-Z0-9]/g, '_');

function personal(res, build) {
  const r = new Response(res.body, res);
  const vary = r.headers.get('vary');
  r.headers.set('vary', vary ? vary + ', Cookie' : 'Cookie');
  r.headers.set('cache-control', 'private, no-cache');
  r.headers.set('x-helm-build', build);
  return r;
}

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  if (!helmHosts(env).includes(url.hostname.toLowerCase())) return next();

  // a school with its own Helm build, at this same address
  const school = cookieSchool(request.headers.get('cookie'));
  const own = school && env ? env[bindingName(school)] : null;
  if (own && typeof own.fetch === 'function') {
    try {
      return personal(await own.fetch(request), school);
    } catch (e) {
      // that build is unreachable: fall through to Helm Open, which still loads the school's setup from Trellis
    }
  }

  // everyone else: Helm Open at the root of the address
  if (url.pathname === PREFIX || url.pathname.startsWith(PREFIX + '/')) {
    url.pathname = url.pathname.slice(PREFIX.length) || '/';
    return Response.redirect(url.toString(), 301);
  }
  const inner = new URL(url);
  inner.pathname = PREFIX + url.pathname;
  const res = await env.ASSETS.fetch(new Request(inner.toString(), request));
  const loc = res.headers.get('location');
  if (loc && res.status >= 300 && res.status < 400) {
    // Pages' own tidy-URL redirects point inside /helm-open: show them without it
    const to = new URL(loc, inner);
    if (to.host === inner.host && (to.pathname === PREFIX || to.pathname.startsWith(PREFIX + '/'))) {
      to.pathname = to.pathname.slice(PREFIX.length) || '/';
      return new Response(null, { status: res.status, headers: { location: to.pathname + to.search + to.hash, 'cache-control': 'no-cache' } });
    }
  }
  return personal(res, 'open');
}
