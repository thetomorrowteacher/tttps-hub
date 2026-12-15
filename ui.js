// Shared UI for the Chrome tray (popup.html) and the web hub (index.html).
import { APPS, SUITE_URL, REQUEST_URL } from "./apps.js";
import { PORTALS, signIn, current, signOut, handoffUrl } from "./suite-auth.js";

const $ = (s, r = document) => r.querySelector(s);
const inExt = !!(globalThis.chrome && chrome.tabs && chrome.tabs.create);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = { portal: localStorage.getItem("tttps.portal") || "educator", msg: "", busy: false, session: null };
const view = $("#view");

async function open(url) {
  // Same site: the sign-in is already shared. Another address (and always from the tray): pass a one-time hand-off code.
  let sameSite = false; try { sameSite = !inExt && new URL(url).origin === location.origin; } catch {}
  if (!sameSite) url = await handoffUrl(url);
  if (inExt) { chrome.tabs.create({ url }); window.close(); }
  else location.href = url; // same tab
}

function renderLoading() {
  view.innerHTML = `<p class="note" role="status">Checking your sign-in…</p>`;
}

function renderSignIn() {
  // On the web hub: the one suite sign-in screen (tttps-signin.js, PFLX look). The Chrome tray keeps the small form below.
  if (!inExt && globalThis.TTTPS_SIGNIN) {
    view.innerHTML = "";
    TTTPS_SIGNIN.mount({ app: "hub", logo: "tt-prototype.svg", logoAlt: "The Tomorrow Teacher Prototype Suite", logoWidth: 680, credit: false, tagline: "Sign in once for every app" })
      .then((s) => { state.session = s; renderTray(); });
    return;
  }
  view.innerHTML = `
  <form class="signin" novalidate>
    <h1>Sign in to the suite</h1>
    <p class="sub">Use your Trellis school email and PIN.</p>
    <fieldset class="portals">
      <legend>I am signing in as</legend>
      ${PORTALS.map(([k, l]) => `<label><input type="radio" name="portal" value="${k}" ${k === state.portal ? "checked" : ""}><span>${l}</span></label>`).join("")}
    </fieldset>
    <label class="field"><span>School email</span>
      <input name="email" type="email" autocomplete="username" placeholder="you@school.org" required></label>
    <label class="field"><span>PIN</span>
      <input name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="4" pattern="\\d{4}" placeholder="4 digits" required></label>
    <p class="msg" role="alert">${esc(state.msg)}</p>
    <button class="primary" type="submit" ${state.busy ? "disabled" : ""}>${state.busy ? "Signing in…" : "Sign in"}</button>
    <p class="alt">No PIN yet? <a href="${REQUEST_URL}" data-ext>Ask for access</a></p>
  </form>
  <ul class="tray locked" aria-label="Apps, locked until you sign in">
    ${APPS.map((a) => `<li><span class="tile"><span class="logo"><img src="${a.logo}" alt="${esc(a.name)}" style="height:${a.logoHeight}px"></span><span class="lock" aria-hidden="true">Locked</span></span></li>`).join("")}
  </ul>`;
  const f = $(".signin");
  f.portal.forEach((r) => r.addEventListener("change", () => { state.portal = r.value; localStorage.setItem("tttps.portal", r.value); }));
  f.pin.addEventListener("input", () => { f.pin.value = f.pin.value.replace(/\D/g, "").slice(0, 4); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    state.busy = true; state.msg = "";
    const email = f.email.value, pin = f.pin.value;
    $(".primary").disabled = true; $(".primary").textContent = "Signing in…"; $(".msg").textContent = "";
    try {
      state.session = await signIn(email, pin, state.portal);
      state.busy = false; renderTray();
    } catch (err) {
      state.busy = false; state.msg = err.message;
      $(".msg").textContent = err.message; $(".primary").disabled = false; $(".primary").textContent = "Sign in";
      f.pin.value = ""; f.pin.focus();
    }
  });
  (f.email.value ? f.pin : f.email).focus();
}

function renderTray() {
  const me = (state.session && state.session.me) || {};
  const who = me.name || me.email || "Signed in";
  view.innerHTML = `
  <div class="who">
    <span class="avatar" aria-hidden="true">${esc((who[0] || "?").toUpperCase())}</span>
    <span class="whotext"><b>${esc(who)}</b><small>${esc([me.schoolName, me.portal].filter(Boolean).join(" · "))}</small></span>
    <button class="ghost" type="button" id="out">Sign out</button>
  </div>
  ${state.session.offline ? `<p class="note">You're offline. The apps will check your sign-in when they open.</p>` : ""}
  <ul class="tray" aria-label="Apps">
    ${APPS.map((a) => `<li><a class="tile" href="${a.url}" style="--accent:${a.accent}" aria-label="Open ${esc(a.name)}">
      <span class="logo"><img src="${a.logo}" alt="" style="height:${a.logoHeight}px"></span>
      <span class="line">${esc(a.line)}</span>
      <span class="go" aria-hidden="true">&#8599;</span></a></li>`).join("")}
  </ul>`;
  const tiles = [...view.querySelectorAll("a.tile")];
  tiles.forEach((t) => t.addEventListener("click", (e) => { e.preventDefault(); open(t.href); }));
  $(".tray").addEventListener("keydown", (e) => {
    const i = tiles.indexOf(document.activeElement); if (i < 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); tiles[(i + 1) % tiles.length].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); tiles[(i - 1 + tiles.length) % tiles.length].focus(); }
  });
  $("#out").addEventListener("click", async () => { await signOut(); state.session = null; state.msg = ""; renderSignIn(); });
}

document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[data-ext], #suite");
  if (!a) return;
  if (inExt) { e.preventDefault(); chrome.tabs.create({ url: a.id === "suite" ? SUITE_URL : a.href }); window.close(); }
});
const sl = $("#suite"); if (sl) sl.href = SUITE_URL;

renderLoading();
current().then((s) => { state.session = s; s ? renderTray() : renderSignIn(); });
