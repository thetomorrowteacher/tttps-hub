// TTT Prototype Suite sign-in: the same school email + 4-digit PIN as Trellis.
// Talks to the trellis-api edge function in the PFLX Applications Supabase project.
// Works in the Chrome extension (chrome.storage) and on a web page (localStorage).

export const API = "https://hyxiagexyptzvetqjmnj.supabase.co/functions/v1/trellis-api";
export const PORTALS = [
  ["educator", "Educator"],
  ["student", "Student"],
  ["admin", "Admin"],
  ["parent", "Parent"]
];
// Same key and shape as tttps.js ({token, me} in sessionStorage "ttt.session"), so a hub sign-in
// carries into every suite app opened in the same tab. The session ends when the browser or tab closes,
// which suits shared classroom computers. The extension keeps it in chrome.storage.session for the same reason.
const KEY = "ttt.session";

const ext = !!(globalThis.chrome && chrome.storage && chrome.storage.session);
const store = {
  async get() {
    if (ext) return (await chrome.storage.session.get(KEY))[KEY] || null;
    try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; }
  },
  async set(v) {
    if (ext) return v ? chrome.storage.session.set({ [KEY]: v }) : chrome.storage.session.remove(KEY);
    try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch {}
  }
};

async function call(path, { method = "GET", body, token } = {}) {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = "Bearer " + token;
  let r;
  try {
    r = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    const e = new Error("The suite couldn't reach its server. Check your internet connection and try again.");
    e.status = 0; throw e;
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || "Sign-in didn't work just now. Try again in a moment."); e.status = r.status; throw e; }
  return j;
}

export async function signIn(email, pin, portal) {
  email = String(email || "").trim().toLowerCase();
  pin = String(pin || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter the email address your school used.");
  if (!/^\d{4}$/.test(pin)) throw new Error("Enter the 4-digit PIN from your email.");
  const j = await call("/v1/login", { method: "POST", body: { email, pin, portal } });
  const s = { token: j.token, me: j.me || { email } };
  await store.set(s);
  return s;
}

// Returns the session if it is still good on the server, or null.
// If the server can't be reached, the saved session is kept so the tray still opens offline.
export async function current() {
  const s = await store.get();
  if (!s || !s.token) return null;
  try {
    const j = await call("/v1/me", { token: s.token });
    const next = { ...s, me: j.me || s.me };
    await store.set(next);
    return next;
  } catch (e) {
    if (e.status === 401 || e.status === 403) { await store.set(null); return null; }
    return { ...s, offline: true };
  }
}

export async function signOut() {
  const s = await store.get();
  await store.set(null);
  if (s && s.token) { try { await call("/v1/logout", { method: "POST", token: s.token }); } catch {} }
}
