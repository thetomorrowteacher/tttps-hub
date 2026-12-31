/* Helm projection (17 Dec 2026): put a Canva design, a Google Slides deck, a Drive file, a video or a picture on the
 * class screen, close to full screen.
 * - Remote, Screen tab: a "Projection" tile. Remote, Tools tab: a "Projection" tool to paste a link or upload a picture,
 *   name it, keep it in a saved list and show it.
 * - Agenda: a "Projection" slide type, so a link can be one step of a session.
 * - Share links become embed links here (Google Slides /embed, Canva /view?embed, Drive /preview, YouTube /embed).
 * - Uploaded pictures are shrunk on this device and kept in this Helm's own storage (doc pj/img/<id>); only the id
 *   travels to the class screen. Saved links are in doc ops/projections.
 * Generic: no school data. Loads after app.js (it uses app.js globals: SCR, RX, SCENES, AG_KINDS, dash, el, rxShow ...)
 * and does nothing if they are missing, so it can be added to any Helm build with one script tag.
 */
(function () {
  'use strict';
  if (typeof SCR === 'undefined' || typeof SCENES === 'undefined' || typeof dash === 'undefined' || !window.__rxPay || !window.__rxNorm || !window.__rxScene) return;
  if (window.__helmProjection) return;
  window.__helmProjection = true;

  var mk = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var str = function (v, n) { return (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, n); };
  var canEdit = function () { return typeof CAN_EDIT === 'undefined' || !!CAN_EDIT; };
  var useDb = function () { try { return window.claude.use('db'); } catch (e) { return Promise.resolve(null); } };

  /* ---------- icons (line icons, no emoji) ---------- */
  var IC = {
    proj: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="m10 8 4 2-4 2z"/>',
    slides: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M7 9h10M7 12h6"/>',
    canva: '<circle cx="12" cy="12" r="9"/><path d="M15.5 9.5a4 4 0 1 0 0 5"/>',
    img: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 8"/>',
    up: '<path d="M12 16V5M7 10l5-5 5 5"/><path d="M5 19h14"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    page: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  var svg = function (k, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.setAttribute('class', 'hp-ic' + (cls ? ' ' + cls : '')); s.innerHTML = IC[k] || IC.page; return s;
  };
  var KIND = {slides: ['slides', 'Google Slides'], canva: ['canva', 'Canva'], drive: ['file', 'Google Drive'], doc: ['file', 'Google file'],
    video: ['video', 'Video'], img: ['img', 'Picture'], up: ['up', 'Uploaded picture'], page: ['page', 'Web page']};

  /* ---------- links: share link in, embed link out ---------- */
  var IMG_RE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;
  var IMG_HOSTS = /(^|\.)(googleusercontent\.com|images\.unsplash\.com|i\.imgur\.com|upload\.wikimedia\.org)$/i;
  var parse = function (raw) {
    var s = String(raw || '').trim();
    if (!s) return {err: 'Paste a link first.'};
    if (/^(www\.|docs\.|drive\.|canva\.)/i.test(s)) s = 'https://' + s;
    var u; try { u = new URL(s); } catch (e) { return {err: 'That does not look like a link. Copy it again from the address bar or the Share box.'}; }
    if (u.protocol !== 'https:') return {err: 'Only https links can go on the class screen.'};
    if (u.username || u.password) return {err: 'That link has a sign-in inside it. Use the plain share link.'};
    var h = u.hostname.toLowerCase(), p = u.pathname, m;
    if (h === 'docs.google.com') {
      var sl = (u.hash.match(/slide=(id\.[\w-]+)/) || u.search.match(/slide=(id\.[\w-]+)/) || [])[1];
      var tail = '/embed?start=false&loop=false&delayms=3000' + (sl ? '&slide=' + sl : '');
      if ((m = p.match(/^\/presentation\/(?:u\/\d+\/)?d\/e\/([\w-]{10,})/))) return {k: 'slides', u: 'https://docs.google.com/presentation/d/e/' + m[1] + tail};
      if ((m = p.match(/^\/presentation\/(?:u\/\d+\/)?d\/([\w-]{10,})/))) return {k: 'slides', u: 'https://docs.google.com/presentation/d/' + m[1] + tail};
      if ((m = p.match(/^\/(document|spreadsheets|drawings)\/(?:u\/\d+\/)?d\/(e\/)?([\w-]{10,})/))) {
        var pub = {document: '/pub?embedded=true', spreadsheets: '/pubhtml?widget=true&headers=false', drawings: '/pub?w=1920'}[m[1]];
        return {k: 'doc', u: 'https://docs.google.com/' + m[1] + '/d/' + (m[2] || '') + m[3] + (m[2] ? pub : '/preview')};
      }
      return {err: 'Open the deck in Google Slides and copy its link from the address bar or the Share box.'};
    }
    if (h === 'drive.google.com') {
      var id = (p.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/) || [])[1] || (/^\/(open|uc)$/.test(p) ? u.searchParams.get('id') : '');
      if (id && /^[\w-]{10,}$/.test(id)) return {k: 'drive', u: 'https://drive.google.com/file/d/' + id + '/preview'};
      return {err: 'Use the link of one file in Drive (Share, then Copy link).'};
    }
    if (h === 'canva.com' || h === 'www.canva.com') {
      if ((m = p.match(/^\/design\/([\w-]{6,})\/([\w-]{6,})\//))) return {k: 'canva', u: 'https://www.canva.com/design/' + m[1] + '/' + m[2] + '/view?embed'};
      if ((m = p.match(/^\/design\/([\w-]{6,})\/(view|watch|edit)/))) return {k: 'canva', u: 'https://www.canva.com/design/' + m[1] + '/view?embed'};
      return {err: 'In Canva, open Share, then More, then Embed (or Public view link), and paste that link.'};
    }
    if (h === 'canva.link') return {err: 'Short canva.link links cannot be opened here. In Canva use Share, then More, then Embed, and paste that long link.'};
    if (h === 'youtu.be' && (m = p.match(/^\/([\w-]{11})/))) return {k: 'video', u: 'https://www.youtube-nocookie.com/embed/' + m[1]};
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) {
      var v = u.searchParams.get('v') || (p.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/) || [])[1];
      if (v && /^[\w-]{11}$/.test(v)) return {k: 'video', u: 'https://www.youtube-nocookie.com/embed/' + v};
    }
    if (IMG_RE.test(p) || IMG_HOSTS.test(h)) return {k: 'img', u: u.href};
    return {k: 'page', u: u.href};
  };
  window.__helmProjParse = parse;

  /* what goes to the screen: {k, u, t} for a link, {k: 'up', id, t} for an upload */
  var clean = function (d) {
    if (!d || typeof d !== 'object') return null;
    var t = str(d.t, 80);
    if (d.k === 'up') return /^[a-z0-9]{6,24}$/.test(d.id) ? {k: 'up', id: d.id, t: t} : null;
    var r = parse(d.u);
    return r.err ? null : {k: r.k, u: r.u, t: t};
  };

  /* ---------- state: the item on deck, the saved list (doc ops/projections), uploads (doc pj/img/<id>) ---------- */
  var PX = {cur: null, list: [], msg: '', err: false, busy: false};
  try { var keep = JSON.parse(localStorage.getItem('helmProj.cur') || 'null'); PX.cur = clean(keep); } catch (e) { PX.cur = null; }
  var saveCur = function () { try { localStorage.setItem('helmProj.cur', JSON.stringify(PX.cur)); } catch (e) { /* ignore */ } };
  var IMGS = {}, WANT = {};
  var imgFor = function (id, cb) {
    if (IMGS[id]) { cb(IMGS[id]); return; }
    (WANT[id] = WANT[id] || []).push(cb);
    if (WANT[id].length > 1) return;
    useDb().then(function (db) {
      if (!db) return;
      var stop = db.doc('pj/img/' + id).onSnapshot(function (s) {
        var d = s && s.exists ? s.data() : null;
        if (!d || typeof d.d !== 'string' || !/^data:image\/(png|jpeg|gif|webp);base64,/.test(d.d)) return;
        IMGS[id] = d.d; (WANT[id] || []).forEach(function (f) { try { f(d.d); } catch (e) { /* ignore */ } }); WANT[id] = [];
        if (typeof stop === 'function') stop();
      }, function () {});
    }).catch(function () {});
  };
  var listDoc = null;
  useDb().then(function (db) {
    if (!db) return;
    listDoc = db.doc('ops/projections');
    listDoc.onSnapshot(function (s) {
      var d = s && s.exists ? s.data() : {};
      PX.list = (Array.isArray(d.items) ? d.items : []).map(function (x) { var c = clean(x); if (c && x && typeof x.at === 'number') c.at = x.at; return c; }).filter(Boolean).slice(0, 16);
      if (RX.tool === 'pj') dash.draw('rmtools');
    }, function () {});
  }).catch(function () {});
  var saveList = function () { if (listDoc && canEdit()) listDoc.set({items: PX.list.slice(0, 16)}).catch(function () {}); };
  var same = function (a, b) { return !!(a && b && a.k === b.k && (a.k === 'up' ? a.id === b.id : a.u === b.u)); };
  var keepInList = function (it) {
    PX.list = [Object.assign({}, it, {at: Date.now()})].concat(PX.list.filter(function (x) { return !same(x, it); })).slice(0, 16);
    saveList();
  };

  /* ---------- app.js hooks: the scene, its payload and its label ---------- */
  SCENES.embed = {big: 1};
  if (window.__rxLbl) window.__rxLbl.embed = 'Projection';
  var oPay = window.__rxPay, oNorm = window.__rxNorm, oScene = window.__rxScene;
  window.__rxPay = function (a) {
    var x = oPay.apply(this, arguments) || {};
    if (SCR.scene === 'embed' && PX.cur) x.pj = PX.cur.k === 'up' ? {k: 'up', id: PX.cur.id, t: PX.cur.t} : {k: PX.cur.k, u: PX.cur.u, t: PX.cur.t};
    return x;
  };
  window.__rxNorm = function (d) {
    var x = oNorm.apply(this, arguments);
    if (x && d && d.pj) { var c = clean(d.pj); if (c) x.pj = c; }
    return x;
  };
  window.__rxScene = function (w, E, sc) {
    if (sc !== 'embed') return oScene.apply(this, arguments);
    var x = (typeof rxEff === 'function' ? rxEff(E) : (E && E.x)) || {};
    w.classList.add('hp-ph');
    w.append(mk('p', 'gl-pj-msgsm', x.pj ? 'Loading the projection' : 'Nothing to project yet'));
    return true;
  };

  /* ---------- agenda: a Projection slide type (title + link) ---------- */
  if (typeof AG_KINDS !== 'undefined' && !AG_KINDS.embed) {
    AG_KINDS.embed = {name: 'Projection (Canva, Google Slides or picture link)', f: ['title', 'text']};
    var kindSel = document.getElementById('ag-kind');
    if (kindSel && !kindSel.querySelector('option[value="embed"]')) {
      var op = mk('option', '', AG_KINDS.embed.name); op.value = 'embed'; kindSel.append(op);
      var lab = document.querySelector('label[for="ag-text"]'), labWas = lab ? lab.textContent : '';
      var relabel = function () {
        if (!lab) return;
        var on = kindSel.value === 'embed'; lab.textContent = on ? 'Link to project' : labWas;
        var ta = document.getElementById('ag-text'); if (ta) ta.placeholder = on ? 'Paste a Canva, Google Slides or picture link' : '';
      };
      kindSel.addEventListener('change', relabel); kindSel.addEventListener('input', relabel);
      new MutationObserver(relabel).observe(kindSel, {attributes: true});
      setInterval(function () { if (lab && (kindSel.value === 'embed') !== (lab.textContent === 'Link to project')) relabel(); }, 800);
    }
  }

  /* ---------- the class screen: one layer over the stage that is not redrawn, so a deck keeps its place ---------- */
  var LAY = null, SHOWN = '';
  var layer = function () {
    var stage = document.getElementById('gl-proj'); if (!stage) return null;
    if (LAY && LAY.isConnected) return LAY;
    LAY = mk('div', 'hp-lay'); LAY.hidden = true;
    var box = stage.querySelector('[data-draw="projection"]');
    if (box && box.nextSibling) stage.insertBefore(LAY, box.nextSibling); else stage.append(LAY);
    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';
    return LAY;
  };
  var active = function () {
    var E = typeof pjEff === 'function' ? pjEff() : null; if (!E) return null;
    if (E.scene === 'embed') { var x = (typeof rxEff === 'function' ? rxEff(E) : E.x) || {}; return x.pj || null; }
    if (E.scene === 'slide' && E.slide && E.slide.kind === 'embed') { var r = parse(E.slide.text); return r.err ? null : {k: r.k, u: r.u, t: str(E.slide.title, 80)}; }
    return null;
  };
  var place = function (box) {
    var L = layer(); if (!L || !box) return;
    var stage = L.parentNode, sr = stage.getBoundingClientRect(), br = box.getBoundingClientRect();
    L.style.left = (br.left - sr.left + stage.scrollLeft) + 'px'; L.style.top = (br.top - sr.top + stage.scrollTop) + 'px';
    L.style.width = br.width + 'px'; L.style.height = br.height + 'px';
  };
  var chipT = 0, BLOCK = null;
  var NOFR = 'helmProj.noFrames';
  var blocked = function () { try { return localStorage.getItem(NOFR) === '1'; } catch (e) { return false; } };
  /* A Helm hosted where other sites may not load (a sandboxed page) reports it here: show a card with the link instead. */
  document.addEventListener('securitypolicyviolation', function (e) {
    if (!BLOCK || SHOWN !== BLOCK.key || !/^(frame-src|child-src|img-src|default-src)/.test(e.effectiveDirective || e.violatedDirective || '')) return;
    var host = ''; try { host = new URL(BLOCK.it.u).hostname; } catch (x) { return; }
    if (String(e.blockedURI || '').indexOf(host) < 0 && e.blockedURI !== 'inline') return;
    try { localStorage.setItem(NOFR, '1'); } catch (x) { /* ignore */ }
    var card = mk('div', 'hp-oops');
    var inner = mk('div', 'hp-oops-in');
    inner.append(svg(KIND[BLOCK.it.k][0], 'big'), mk('p', '', 'This copy of Helm cannot show other sites inside it.'),
      mk('small', '', 'Upload a picture of the slide instead (in Canva or Google Slides: Download as PNG), or open the link here.'));
    var a = mk('a', 'gl-btn', 'Open ' + (BLOCK.it.t || KIND[BLOCK.it.k][1])); a.href = BLOCK.it.u; a.target = '_blank'; a.rel = 'noopener noreferrer';
    inner.append(a); card.append(inner);
    BLOCK.fr.replaceChildren(card); BLOCK = null;
    if (RX.tool === 'pj') dash.draw('rmtools');
  });
  var sync = function (box) {
    var L = layer(); if (!L) return;
    var it = active();
    if (!it) { if (!L.hidden) { L.hidden = true; var f = L.querySelector('iframe'); if (f) f.remove(); SHOWN = ''; L.replaceChildren(); } return; }
    place(box);
    var key = it.k + '|' + (it.k === 'up' ? it.id : it.u);
    L.hidden = false;
    if (key !== SHOWN) {
      SHOWN = key;
      var fr = mk('div', 'hp-frame'), media;
      if (it.k === 'img' || it.k === 'up') {
        media = mk('img', 'hp-img'); media.alt = it.t || 'Projected picture'; media.decoding = 'async';
        if (it.k === 'img') { media.referrerPolicy = 'no-referrer'; media.src = it.u; }
        else imgFor(it.id, function (src) { if (SHOWN === key) media.src = src; });
        media.addEventListener('error', function () { if (SHOWN === key) fr.replaceChildren(mk('p', 'hp-oops', 'This picture could not load. Check that the link opens for anyone.')); });
      } else {
        media = mk('iframe', 'hp-if'); media.src = it.u; media.title = it.t || KIND[it.k][1];
        media.setAttribute('allow', 'fullscreen; autoplay; encrypted-media; picture-in-picture');
        media.setAttribute('allowfullscreen', ''); media.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        media.setAttribute('loading', 'eager');
      }
      fr.append(media);
      if (it.k !== 'up') BLOCK = {key: key, fr: fr, it: it};
      var chip = mk('div', 'hp-chip'); chip.append(svg(KIND[it.k][0]), mk('span', '', it.t || KIND[it.k][1]));
      L.replaceChildren(fr, chip);
      clearTimeout(chipT); chipT = setTimeout(function () { chip.classList.add('gone'); }, 5000);
    } else {
      var c = L.querySelector('.hp-chip span'); if (c && c.textContent !== (it.t || KIND[it.k][1])) c.textContent = it.t || KIND[it.k][1];
    }
  };
  /* wrap the projection draw: same steps as app.js, then the layer */
  dash.draw('projection', function (box) {
    pjDraw(box); pjWallFit(box, pjEff()); pjFit169(box);
    try { sync(box); } catch (e) { if (window.console) console.warn('projection layer:', e); }
  });
  var resync = function () { var b = document.querySelector('#gl-proj [data-draw="projection"]'); if (b && LAY && !LAY.hidden) place(b); };
  window.addEventListener('resize', resync);
  document.addEventListener('fullscreenchange', function () { setTimeout(resync, 60); setTimeout(resync, 400); });
  if (window.ResizeObserver) { var bx = document.querySelector('#gl-proj [data-draw="projection"]'); if (bx) new ResizeObserver(resync).observe(bx); }

  /* ---------- uploads: shrink to at most 1920 px, JPEG (PNG if it has see-through parts and stays small) ---------- */
  var readImage = function (file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\/(png|jpeg|gif|webp)$/.test(file.type)) { no(new Error('Pick a PNG, JPG, GIF or WebP picture.')); return; }
      if (file.size > 25 * 1024 * 1024) { no(new Error('That picture is over 25 MB. Pick a smaller one.')); return; }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var s = Math.min(1, 1920 / Math.max(im.naturalWidth, im.naturalHeight));
          var w = Math.max(1, Math.round(im.naturalWidth * s)), h = Math.max(1, Math.round(im.naturalHeight * s));
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          var c = cv.getContext('2d'); c.drawImage(im, 0, 0, w, h);
          var out = file.type === 'image/png' ? cv.toDataURL('image/png') : '';
          if (!out || out.length > 900000) {
            c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#0B1220'; c.fillRect(0, 0, w, h);
            var q = 0.86; out = cv.toDataURL('image/jpeg', q);
            while (out.length > 900000 && q > 0.45) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
          }
          URL.revokeObjectURL(url);
          if (out.length > 1200000) { no(new Error('That picture is still too big after shrinking it.')); return; }
          ok(out);
        } catch (e) { URL.revokeObjectURL(url); no(new Error('That picture could not be read.')); }
      };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error('That picture could not be read.')); };
      im.src = url;
    });
  };
  var newId = function () { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 18); };

  /* ---------- the remote: Projection tool ---------- */
  var onScreen = function () { return SCR.scene === 'embed' && !SCR.off; };
  var setCur = function (it, msg) {
    PX.cur = it; PX.msg = msg || ''; PX.err = false; saveCur();
    if (onScreen() && canEdit()) rxShow('embed'); else dash.draw('projection');
    dash.draw('rmtools');
  };
  var show = function () {
    if (!canEdit()) return;
    if (!PX.cur) { RX.tool = 'pj'; RX.tab = 'tools'; if (typeof rxTabs === 'function') rxTabs(); dash.draw('rmtools'); return; }
    keepInList(PX.cur); rxShow('embed');
  };
  var tool = function (f) {
    f.classList.add('hp-tool');
    var linkRow = mk('div', 'gl-rm-row');
    linkRow.append(mk('span', 'gl-rm-l', 'Link'));
    var inp = mk('input', 'gl-rm-in'); inp.type = 'url'; inp.placeholder = 'Paste a Canva, Google Slides or picture link'; inp.autocomplete = 'off';
    inp.setAttribute('aria-label', 'Link to project'); inp.maxLength = 600;
    var go = function () {
      var r = parse(inp.value);
      if (r.err) { PX.msg = r.err; PX.err = true; dash.draw('rmtools'); return; }
      inp.value = ''; setCur({k: r.k, u: r.u, t: ''}, r.k === 'page' ? 'Loaded. Some sites do not allow embedding; if the screen stays blank, the site blocks it.' : 'Loaded. Tap Show on screen.');
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    var load = mk('button', 'gl-btn', 'Load'); load.type = 'button'; load.addEventListener('click', go);
    var upIn = mk('input'); upIn.type = 'file'; upIn.accept = 'image/png,image/jpeg,image/gif,image/webp'; upIn.hidden = true;
    var upB = mk('button', 'gl-chip hp-upb'); upB.type = 'button'; upB.append(svg('up'), document.createTextNode(PX.busy ? 'Uploading…' : 'Upload a picture'));
    upB.disabled = PX.busy || !canEdit();
    upB.addEventListener('click', function () { upIn.click(); });
    upIn.addEventListener('change', function () {
      var file = upIn.files && upIn.files[0]; if (!file) return;
      PX.busy = true; PX.msg = ''; dash.draw('rmtools');
      readImage(file).then(function (data) {
        var id = newId(); IMGS[id] = data;
        return useDb().then(function (db) {
          if (!db) throw new Error('This Helm has no storage to keep the picture in.');
          return db.doc('pj/img/' + id).set({d: data, n: str(file.name, 80), at: Date.now()});
        }).then(function () {
          PX.busy = false;
          var it = {k: 'up', id: id, t: str(file.name.replace(/\.[a-z0-9]+$/i, ''), 80)};
          keepInList(it); setCur(it, 'Uploaded. Tap Show on screen.');
        });
      }).catch(function (e) { PX.busy = false; PX.msg = (e && e.message) || 'The upload did not work.'; PX.err = true; dash.draw('rmtools'); });
    });
    linkRow.append(inp, load);
    f.append(linkRow, (function () { var r = mk('div', 'gl-rm-row'); r.append(mk('span', 'gl-rm-l', 'Or'), upB, upIn); return r; })());

    var card = mk('div', 'hp-card');
    if (PX.cur) {
      var K = KIND[PX.cur.k] || KIND.page;
      var hd = mk('div', 'hp-cardh'); hd.append(svg(K[0], 'big'));
      var meta = mk('div', 'hp-meta'); meta.append(mk('b', '', K[1]));
      var src = PX.cur.k === 'up' ? 'Kept in this Helm' : (function () { try { return new URL(PX.cur.u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })();
      meta.append(mk('small', '', src)); hd.append(meta);
      if (onScreen()) hd.append(mk('span', 'hp-live', 'On screen'));
      card.append(hd);
      var tr = mk('div', 'gl-rm-row'); tr.append(mk('span', 'gl-rm-l', 'Name'));
      var ti = mk('input', 'gl-rm-in'); ti.type = 'text'; ti.maxLength = 80; ti.value = PX.cur.t || ''; ti.placeholder = 'Shown for a moment on the screen, like: Lesson 3 slides';
      ti.setAttribute('aria-label', 'Name for this projection');
      ti.addEventListener('change', function () { PX.cur.t = str(ti.value, 80); saveCur(); PX.list = PX.list.map(function (x) { return same(x, PX.cur) ? Object.assign({}, x, {t: PX.cur.t}) : x; }); saveList(); if (onScreen()) rxShow('embed'); });
      tr.append(ti); card.append(tr);
      var act = mk('div', 'gl-rm-row');
      var sb = mk('button', 'gl-btn rx-show' + (onScreen() ? ' live' : ''), onScreen() ? 'On the screen' : 'Show on screen'); sb.type = 'button'; sb.disabled = !canEdit();
      sb.addEventListener('click', show);
      act.append(sb);
      if (onScreen()) { var dn = mk('button', 'gl-chip', 'Take it down'); dn.type = 'button'; dn.addEventListener('click', function () { rxShow('pause'); dash.draw('rmtools'); }); act.append(dn); }
      var sv2 = mk('button', 'gl-chip', 'Save to my list'); sv2.type = 'button'; sv2.disabled = !canEdit() || PX.list.some(function (x) { return same(x, PX.cur); });
      sv2.addEventListener('click', function () { keepInList(PX.cur); PX.msg = 'Saved.'; PX.err = false; dash.draw('rmtools'); });
      act.append(sv2);
      if (PX.cur.k !== 'up') { var op2 = mk('a', 'gl-chip', 'Open'); op2.href = PX.cur.u; op2.target = '_blank'; op2.rel = 'noopener noreferrer'; act.append(op2); }
      card.append(act);
    } else {
      card.classList.add('empty'); card.append(svg('proj', 'big'), mk('p', '', 'Paste a link or upload a picture. It fills the class screen until you change the screen.'));
    }
    f.append(card);
    if (PX.msg) { var m = mk('p', 'hp-msg' + (PX.err ? ' err' : ''), PX.msg); m.setAttribute('role', 'status'); f.append(m); }

    if (PX.list.length) {
      f.append(mk('p', 'gl-rm-l hp-lh', 'Saved'));
      var ul = mk('div', 'hp-list');
      PX.list.forEach(function (it) {
        var K = KIND[it.k] || KIND.page;
        var row = mk('div', 'hp-li' + (same(it, PX.cur) ? ' on' : ''));
        var pick = mk('button', 'hp-pick'); pick.type = 'button'; pick.append(svg(K[0]), mk('span', '', it.t || K[1]));
        pick.addEventListener('click', function () { setCur(Object.assign({}, it)); });
        var del = mk('button', 'hp-del'); del.type = 'button'; del.append(svg('x')); del.setAttribute('aria-label', 'Remove ' + (it.t || K[1]) + ' from the list'); del.disabled = !canEdit();
        del.addEventListener('click', function () {
          PX.list = PX.list.filter(function (x) { return !same(x, it); }); saveList();
          if (it.k === 'up' && !same(it, PX.cur)) useDb().then(function (db) { if (db) db.doc('pj/img/' + it.id).delete(); }).catch(function () {});
          dash.draw('rmtools');
        });
        row.append(pick, del); ul.append(row);
      });
      f.append(ul);
    }
    if (blocked()) f.append(mk('p', 'hp-msg err', 'This copy of Helm cannot show other sites inside it, so links show a button to open them. Uploaded pictures work: download the slide as a PNG and upload it.'));
    f.append(mk('p', 'gl-muted', 'Google Slides: share it as Anyone with the link, or use File, Share, Publish to web. Canva: Share, then More, then Embed, or a Public view link. Click the deck\u2019s own arrows on the class screen to move through slides. A picture you upload stays in this Helm\u2019s storage.'));
  };
  /* re-register the Tools pane with Projection added; the other four tools draw as before */
  dash.draw('rmtools', function (box) {
    document.querySelectorAll('[data-rm-tool]').forEach(function (b) { var on = b.dataset.rmTool === RX.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var f = el('div', 'rx-tool');
    if (RX.tool === 'pj') tool(f);
    else ({wb: rxWb, poll: rxPoll, match: rxMatch, goal: rxGoal}[RX.tool] || rxWb)(f);
    box.replaceChildren(f);
  });
  /* the Tools chip and the Screen tile */
  var chips = document.querySelector('[data-rm-tool]');
  if (chips && !document.querySelector('[data-rm-tool="pj"]')) {
    var c = mk('button', 'gl-chip', 'Projection'); c.type = 'button'; c.dataset.rmTool = 'pj';
    c.addEventListener('click', function () { RX.tool = 'pj'; dash.draw('rmtools'); });
    chips.parentNode.append(c);
  }
  var tiles = document.querySelector('[data-rm-pane="screen"] .gl-rm-tiles');
  if (tiles && !document.getElementById('hp-tile')) {
    var t = mk('button', 'gl-rm-tile'); t.type = 'button'; t.id = 'hp-tile';
    var ti2 = mk('i'); ti2.setAttribute('aria-hidden', 'true'); ti2.append(svg('proj'));
    t.append(ti2, mk('span', '', 'Projection')); t.title = 'Canva, Google Slides or a picture, close to full screen';
    t.addEventListener('click', show);
    tiles.insertBefore(t, tiles.firstChild);
    setInterval(function () { t.classList.toggle('on', onScreen()); }, 700);
  }

  /* ---------- styles ---------- */
  var css = mk('style'); css.id = 'hp-css';
  css.textContent = [
    '#gl-proj>.hp-lay,.hp-lay{position:absolute!important;z-index:3!important;margin:0!important;display:flex;align-items:center;justify-content:center;padding:1.2%;box-sizing:border-box;background:radial-gradient(120% 90% at 50% 0%,rgba(127,212,255,.10),transparent 60%),var(--deep,#05080F)}',
    '#gl-proj>.hp-lay[hidden],.hp-lay[hidden]{display:none!important}',
    '.hp-frame{position:relative;width:100%;height:100%;border-radius:clamp(8px,1.1vmin,16px);overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.10)}',
    '.hp-if{position:absolute;inset:0;width:100%;height:100%;border:0;background:#0B1220}',
    '.hp-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}',
    '.hp-oops{position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:8%;text-align:center;color:#fff;font-size:clamp(14px,2.4vmin,28px)}',
    '.hp-oops-in{display:flex;flex-direction:column;align-items:center;gap:.6em;max-width:36em}.hp-oops-in p{margin:0;font-weight:600}.hp-oops-in small{opacity:.8}.hp-oops-in .hp-ic.big{width:2.4em;height:2.4em}',
    '.hp-chip{position:absolute;left:2.4%;bottom:3%;display:flex;align-items:center;gap:.5em;max-width:60%;padding:.45em .9em;border-radius:999px;color:#fff;font-size:clamp(11px,1.7vmin,20px);',
    'background:rgba(10,16,28,.55);border:1px solid rgba(255,255,255,.18);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);transition:opacity .6s ease,transform .6s ease;pointer-events:none}',
    '.hp-chip span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.hp-chip.gone{opacity:0;transform:translateY(8px)}',
    '.hp-ic{width:1.15em;height:1.15em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '.hp-ic.big{width:28px;height:28px;color:var(--sky,#7FD4FF)}',
    '.gl-rm-tile .hp-ic{width:22px;height:22px}',
    '.hp-ph{display:grid;place-items:center;min-height:100%}',
    '.hp-tool .gl-rm-in[type=url]{flex:1;min-width:0}',
    '.hp-upb{display:inline-flex;align-items:center;gap:.45em}',
    '.hp-card{margin:.6em 0;padding:.8em;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}',
    '.hp-card.empty{display:flex;align-items:center;gap:.8em}.hp-card.empty p{margin:0;opacity:.8}',
    '.hp-cardh{display:flex;align-items:center;gap:.7em;margin-bottom:.4em}.hp-meta{display:flex;flex-direction:column;min-width:0;flex:1}.hp-meta small{opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.hp-live{padding:.2em .7em;border-radius:999px;font-size:.8em;background:rgba(61,214,140,.18);border:1px solid rgba(61,214,140,.5)}',
    '.hp-msg{margin:.3em 0;font-size:.92em}.hp-msg.err{color:#FFB4A8}',
    '.hp-lh{margin:.8em 0 .3em}',
    '.hp-list{display:flex;flex-direction:column;gap:.35em}',
    '.hp-li{display:flex;align-items:stretch;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.10)}.hp-li.on{border-color:var(--sky,#7FD4FF)}',
    '.hp-pick{flex:1;display:flex;align-items:center;gap:.55em;min-width:0;padding:.5em .7em;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer}',
    '.hp-pick span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.hp-del{display:grid;place-items:center;width:2.4em;background:none;border:0;border-left:1px solid rgba(255,255,255,.10);color:inherit;opacity:.7;cursor:pointer}.hp-del:hover{opacity:1}',
    '@media (prefers-reduced-motion:reduce){.hp-chip{transition:none}}'
  ].join('');
  document.head.append(css);

  if (RX.tab === 'tools') dash.draw('rmtools');
  dash.draw('projection');
})();
