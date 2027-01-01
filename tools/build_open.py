#!/usr/bin/env python3
"""Build Helm Open, the school-free Helm, from the Helm source files.

    python3 tools/build_open.py <helm source folder> [out folder, default helm-open]

The source folder holds the live Helm files (the claude.ai Helm artifact). The build:
- leaves out data/, slides/, img/s*.jpg, the ASBGV crest and cf-shim.js (school data, student work, school branding)
- removes every ASBGV name, the school portal and Sheet ids, Classroom links, PlusPortals and the Bangkok time zone
- reads the class list, time zone and branding from the school's own settings (helm-open.js)
- gives the page an app shell (side rail on a laptop, tab bar on a phone) and a first-run setup (helm-open-post.js)
- replaces the ASBGV Activity Guide with a sample guide
- adds the Projection mode (helm-project.js): Canva, Google Slides, Drive, video or a picture on the class screen
- adds Student of the week (helm-star.js): pick and celebrate one student for the week or the checkpoint
- adds Projects and checkpoints (helm-checkpoints.js): the school's map, lined up with Mission Control, and results sent to Trellis

Every replacement must match: if the Helm source changes so that one no longer fits, the build stops and says which.
A last scan fails the build if any school-specific word is left.
"""
import json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else sys.exit(__doc__)
OUT = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(ROOT, 'helm-open')
GEN = os.path.join(ROOT, 'helm-open-src')

SKIP_DIRS = ('data/', 'slides/')
SKIP_FILES = {'asbgv-crest.png', 'cf-shim.js', 'student.html'}
CLS6 = "['6.1', '6.2', '7.1', '7.2', '8.1', '8.2']"


def rel_files(src):
    for r, ds, fs in os.walk(src):
        ds[:] = [d for d in ds if d not in ('.git', 'node_modules')]
        for n in fs:
            yield os.path.relpath(os.path.join(r, n), src).replace(os.sep, '/')


def sub(text, old, new, count=1, name=''):
    """Replace exactly `count` matches (None = at least one) of a plain string."""
    n = text.count(old)
    if (count is None and n == 0) or (count is not None and n != count):
        sys.exit('build_open: expected %s x %r in %s, found %d' % (count or '1+', old[:70], name, n))
    return text.replace(old, new)


def resub(text, pat, new, count=1, name='', flags=0):
    out, n = re.subn(pat, new, text, flags=flags)
    if (count is None and n == 0) or (count is not None and n != count):
        sys.exit('build_open: expected %s x /%s/ in %s, found %d' % (count or '1+', pat[:70], name, n))
    return out


ICONS = {
    'home': '<path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/>',
    'today': '<circle cx="12" cy="12" r="8"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/><path d="m12 12 3-3"/>',
    'screen': '<rect x="3" y="5" width="18" height="11" rx="2"/><path d="M9 20h6M12 16v4"/>',
    'agenda': '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    'guide': '<path d="M12 3 20 7v10l-8 4-8-4V7z"/><path d="m12 8 2 4-2 4-2-4z"/>',
    'seating': '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
}
SHORT = {'today': 'Host', 'screen': 'Screen'}
DROP_TABS = ('flags', 'leader', 'charts', 'classes', 'students', 'grades')


def build_index(s):
    n = 'index.html'
    s = re.sub(r'\n<meta name="claude:search"[^>]*>', '', s)  # the source's own description names its school
    s = sub(s, '<title>Helm | Learning Console · ASBGV Growth</title>', '<title>Helm | Learning Console</title>\n<meta name="claude:search" content="Helm is a live teaching console for any school. A teacher sets up their school name, logo, colours and classes, then runs class sessions on a projector screen with a remote, an agenda, timers, seating and an activity guide. Dark app layout with a side rail of icons, like a classroom control panel.">', name=n)
    s = resub(s, r'<img class="gl-crest" src="asbgv-crest\.png" alt="[^"]*"', '<img class="gl-crest" src="helm-mark-white.png" alt="School logo"', name=n)
    s = resub(s, r'<span class="gl-eyebrow">[^<]*</span><span class="gl-eyebrow2">[^<]*</span>',
              '<span class="gl-eyebrow"></span><span class="gl-eyebrow2" hidden></span>', name=n)
    s = resub(s, r'<p class="gl-foot-note">.*?</p>', '<p class="gl-foot-note">Helm, Learning Console. Take the helm of learning. Made by The Tomorrow Teacher.</p>', name=n, flags=re.S)
    s = sub(s, 'PlusPortals', 'the gradebook', count=None, name=n)
    s = sub(s, 'Only the dashboard owner can save. Classes and students still come from the school Sheet.',
            'Only the Helm owner can save. Class lists are in Classes and students. With a Trellis account, your school name and colours come from Trellis until you save here.', name=n)
    s = resub(s, r'<p class="gl-lead" data-draw="lead">—</p>', '<p class="gl-lead"></p>', name=n)
    # tabs: keep the live-teaching pages, give each an icon and a short label for the rail
    for p in DROP_TABS:
        s = resub(s, r'\s*<button class="gl-tab"[^>]*data-page="%s"[^>]*>[^<]*</button>' % p, '', name=n)
    for p, d in ICONS.items():
        s = resub(s, r'(<button class="gl-tab[^"]*"[^>]*data-page="%s"[^>]*>)([^<]*)(</button>)' % p,
                  lambda m, d=d, p=p: m.group(1) + '<svg class="ho-ti" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + d +
                  '</svg><span class="ho-tl">' + m.group(2) + '</span><span class="ho-ts" aria-hidden="true">' + SHORT.get(p, m.group(2)) + '</span>' + m.group(3), name=n)
    s = sub(s, '<span class="gl-tb-air"', '<button class="ho-gear" id="ho-setup-btn" type="button" aria-label="School, classes and colours" title="School, classes and colours">'
            '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/>'
            '<path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg></button>\n    <span class="gl-tb-air"', name=n)
    # styles and scripts
    s = sub(s, '<link rel="stylesheet" href="guide.css">', '<link rel="stylesheet" href="guide.css">\n<link rel="stylesheet" href="helm-open.css">', name=n)
    s = sub(s, '<script src="shim.js"></script>', '<script src="helm-open.js"></script>\n<script src="shim.js"></script>', name=n)
    s = s.replace('<script src="helm-project.js"></script>\n', '')  # newer Helm sources load it already; Helm Open places it here
    s = sub(s, '<script src="intro.js"></script>', '<script src="helm-project.js"></script>\n<script src="helm-star.js"></script>\n<script src="helm-open-post.js"></script>\n<script src="helm-checkpoints.js"></script>\n<script src="intro.js"></script>', name=n)
    s = sub(s, '<body>', '<body class="ho-app">', name=n)
    return s


def build_app(s):
    n = 'app.js'
    s = sub(s, CLS6, 'HELM_CLS()', count=None, name=n)
    s = sub(s, "const CLASS_OPTS = [['', 'All classes'], ['6.1', 'Class 6.1'], ['6.2', 'Class 6.2'], ['7.1', 'Class 7.1'], ['7.2', 'Class 7.2'], ['8.1', 'Class 8.1'], ['8.2', 'Class 8.2']];",
            "const CLASS_OPTS = [['', 'All classes']].concat(HELM_CLS().map((c) => [c, c]));", name=n)
    s = sub(s, "const order = ['All', '6.1', '6.2', '7.1', '7.2', '8.1', '8.2'];", "const order = ['All'].concat(HELM_CLS());", name=n)
    s = resub(s, r"(\? (?:dash\.params\(\)\.pjClass|d\.cls|E\.cls|c)) : '6\.1'", r"\1 : HELM_CLS()[0]", count=None, name=n)
    s = sub(s, "a: '6.1', b: '6.2'", "a: HELM_CLS()[0], b: HELM_CLS()[1] || HELM_CLS()[0]", name=n)
    s = sub(s, "el('span', 'h', '6.1'), el('span', '', '7.1')", "el('span', 'h', HELM_CLS()[0]), el('span', '', HELM_CLS()[1] || '')", name=n)
    s = sub(s, "not only 6.1 style", "not only short class names", name=n)
    # time zone
    s = sub(s, "timeZone: 'Asia/Bangkok'", 'timeZone: HELM_TZ()', count=5, name=n)
    s = sub(s, "hour12: false}) + ' Bangkok';", "hour12: false});", name=n)
    s = sub(s, "minute: '2-digit'}) + ' Bangkok time';", "minute: '2-digit'});", name=n)
    s = sub(s, ". Times are Bangkok time.'", ".'", name=n)
    # school links and accounts: none in the build; a school's own setup (Trellis school/setup/helm) fills them in
    s = resub(s, r"const GL_PORTAL = '[^']*';", "const GL_PORTAL = HELM_SET('growthLog.portal');", name=n)
    s = resub(s, r" \(ejohnson@asb\.ac\.th, alias asb-school\)", "", name=n)
    s = resub(s, r"const GL_SCHOOL_ID = '[^']*', GL_CX_ACCOUNT = 'asb-school';", "const GL_SCHOOL_ID = HELM_SET('growthLog.sheet'), GL_CX_ACCOUNT = HELM_SET('growthLog.connector');", name=n)
    s = sub(s, "the school account (asb-school)", "the school account", name=n)
    s = resub(s, r"const REFRESH_TRIGGER = '[^']*';", "const REFRESH_TRIGGER = HELM_SET('growthLog.refreshTrigger');", name=n)
    s = sub(s, "PlusPortals", 'gradebook', count=None, name=n)
    s = sub(s, "' · ASBGV Growth'", "''", name=n)
    # branding: Trellis passes the school's own branding through (helm-open.js), else Helm's
    s = resub(s, r"const SC_DEF = \{name: 'American School of Bangkok Green Valley'.*?\}\};",
              "const SC_DEF = (() => { const B = window.HELM_DEF_BRAND || {}; return {name: B.name || '', dept: B.dept || '', short: B.short || '', crest: B.crest || '',\n"
              "  c: Object.assign({deep: '#05080F', navy: '#101826', red: '#3D8BFF', sky: '#7FD4FF', beam: '#FFB21E'}, B.c || {})}; })();", name=n, flags=re.S)
    s = sub(s, "['School default', {deep: '#061018', navy: '#0B1D33', red: '#C8102E', sky: '#4FA3E3', beam: '#FFB21E'}],",
            "['Helm', {deep: '#05080F', navy: '#101826', red: '#3D8BFF', sky: '#7FD4FF', beam: '#FFB21E'}],\n  ['Navy and red', {deep: '#061018', navy: '#0B1D33', red: '#C8102E', sky: '#4FA3E3', beam: '#FFB21E'}],", name=n)
    # links to this Helm: the page's own address, never another Helm's
    s = sub(s, "const REPORT_DOC = 'https://claude.ai/artifact/3df7frtCzHD7zVawYHQZSV';", "const REPORT_DOC = '';", name=n)
    s = sub(s, "const PJ_SELF = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs';", "const PJ_SELF = location.href.split('#')[0];", name=n)
    s = sub(s, "a.href = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs#remote';", "a.href = location.href.split('#')[0] + '#remote';", name=n)
    s = sub(s, "const HELM_URL = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs';", "const HELM_URL = location.href.split('#')[0];", name=n)
    s = sub(s, "const LINK = 'https://claude.ai/artifact/MwNg4k5PXhzjderpaihsHs#student';", "const LINK = new URL('student.html', location.href).href;", name=n)
    s = sub(s, "'Student sign in link (each student types their own PIN): '", "'Student join page (students type the join code and their first name): '", name=n)
    s = sub(s, "'Until the school portal is connected, that link shows a \"not switched on yet\" message. No demo student ever opens from it.'",
            "'Make a join code for a class in Student devices and phone remote.'", name=n)
    # student devices: the class key on the shared tables, the screen overlay for the join code, guests counted by first name
    s = sub(s, "window.__helmPick = pick;", "window.__helmPick = pick; window.__helmOvSend = ovSend;", name=n)
    s = sub(s, "SCR.scene !== 'poll' || !P.id || !okCls(SCR.cls)) return;", "SCR.scene !== 'poll' || !P.id || !okCls(HELM_CK(SCR.cls))) return;", name=n)
    s = sub(s, "'select helm.poll_tally(' + lit(P.id) + ',' + lit(SCR.cls) + ') as r'", "'select helm.poll_tally(' + lit(P.id) + ',' + lit(HELM_CK(SCR.cls)) + ') as r'", name=n)
    s = sub(s, "got = new Set((P2.ans || []).map((x) => String(x.sid)));", "got = new Set((P2.ans || []).flatMap((x) => [String(x.sid), String(x.n || '').toLowerCase()]));", name=n)
    s = sub(s, "const not = ros.filter((r) => !got.has(String(r.id)))", "const not = ros.filter((r) => !got.has(String(r.id)) && !got.has(glStr(r.student).split(' ')[0].toLowerCase()))", name=n)
    s = sub(s, "'Show the poll on screen and students signed in to the Student app can answer on their device.'",
            "'Show the poll on screen. Students who joined with the class code answer on their device.'", name=n)
    return comments_only(s)


def build_cgame(s):
    n = 'cgame.js'
    s = sub(s, ",'Design & Innovation','quizlet',", ",'Class decks','quizlet',", name=n)
    # students play on this Helm's own student page (student.html), with the game code and a first name
    s = sub(s, "const JOIN='helm-class-games.netlify.app/?play';", "const JOIN=location.host+location.pathname.replace(/[^/]*$/,'')+'student.html';", name=n)
    s = sub(s, "[['1','Open the Student app, or '+ju],['2','Sign in with your PFLX brand name and PIN'],['3','The game opens by itself']]",
            "[['1','Open '+ju],['2','Type the game code and your first name'],['3','The game opens by itself']]", name=n)
    s = sub(s, "const q=qrPath('https://'+ju);", "const q=qrPath('https://'+ju+(V.jc?'#g='+V.jc:''));", name=n)
    s = sub(s, "students: Student app or ${JOIN}", "students: ${JOIN}", name=n)
    s = sub(s, "helm.game_new('${cls.replace(/[^A-Za-z0-9._-]/g,'')}'", "helm.game_new('${HELM_CK(cls)}'", name=n)
    s = sub(s, "const cls=typeof SCR!=='undefined'?SCR.cls:'';", "const cls=typeof SCR!=='undefined'?HELM_CK(SCR.cls):'';", count=3, name=n)
    s = sub(s, "d=paced(),cls=typeof SCR!=='undefined'?SCR.cls:'';", "d=paced(),cls=typeof SCR!=='undefined'?HELM_CK(SCR.cls):'';", name=n)
    s = sub(s, "'Could not start the game. Check the Supabase connector, then press Restart.'",
            "(e&&e.code==='signin'?'Sign in with your Prototype Suite account, then press Restart.':'Could not start the game. Press Restart to try again.')", name=n)
    s = sub(s, "'Connectors are not available in this view.'", "'Class games need a Prototype Suite sign-in.'", count=2, name=n)
    return comments_only(s)


def build_student(s):
    n = 'student.html'
    s = sub(s, "CFG.tz || 'Asia/Bangkok'", "CFG.tz || (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'UTC'; } })()", name=n)
    s = resub(s, r'"url": "https://docs\.google\.com/presentation/d/[^"]*"', '"url": ""', name=n)
    return s


def comments_only(s):
    """Notes in the code that name the teacher or the school (no user-visible text is left with them by now)."""
    s = re.sub(r"\bEnnis's\b", "the teacher's", s)
    s = re.sub(r"\bEnnis\b", "the teacher", s)
    return re.sub(r"\bASBGV\b", "school", s)


BAD = re.compile(r"ASBGV|asbgv|Bangkok|Green Valley|asb\.ac|asb-school|PlusPortals|classroom\.google\.com|script\.google\.com|"
                 r"docs\.google\.com/presentation/d/e/|13FQzhBZTc4sV69ylsrlhRXAw07VVUk4x0hcrSwa|trig_01XM4L|Ennis|ejohnson|RM Design|Design & Innovation|Design &amp; Innovation|"
                 r"MwNg4k5|3df7frtCzHD7zVawYHQZSV|helm-class-games")


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    for p in rel_files(SRC):
        if p.startswith(SKIP_DIRS) or p in SKIP_FILES or re.match(r'img/s\d+\.jpg$', p) or p.startswith('guide/'):
            continue
        d = os.path.join(OUT, p)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copyfile(os.path.join(SRC, p), d)
    edit = {'index.html': build_index, 'app.js': build_app, 'cgame.js': build_cgame,
            'xfx.js': comments_only, 'intro.js': comments_only, 'seating.js': comments_only, 'mc.js': comments_only, 'guide.js': comments_only, 'style.css': comments_only}
    for f, fn in edit.items():
        p = os.path.join(OUT, f)
        if not os.path.exists(p):
            sys.exit('build_open: missing ' + f)
        s = open(p, encoding='utf8').read()
        open(p, 'w', encoding='utf8').write(fn(s))
    seat = os.path.join(OUT, 'seating.js')
    s = open(seat, encoding='utf8').read()
    open(seat, 'w', encoding='utf8').write(sub(s, ": ['6.1']);", ": HELM_CLS());", name='seating.js'))
    for f in ('helm-open.js', 'helm-project.js', 'helm-star.js', 'helm-open-post.js', 'helm-checkpoints.js', 'helm-open.css', 'student.html'):
        shutil.copyfile(os.path.join(GEN, f), os.path.join(OUT, f))
    os.makedirs(os.path.join(OUT, 'guide'))
    shutil.copyfile(os.path.join(GEN, 'guide-sample.json'), os.path.join(OUT, 'guide', 'data.json'))
    json.load(open(os.path.join(OUT, 'guide', 'data.json')))
    # nothing school-specific may be left in any text file
    left = []
    for p in rel_files(OUT):
        if not re.search(r'\.(js|html|css|json|md|txt)$', p) or p in ('xfx-snd.js', 'helm-project.js'):  # helm-project.js only turns any share link into an embed link
            continue
        for m in BAD.finditer(open(os.path.join(OUT, p), encoding='utf8', errors='replace').read()):
            left.append('%s: %s' % (p, m.group(0)))
    if left:
        sys.exit('build_open: school-specific text left:\n  ' + '\n  '.join(sorted(set(left))[:60]))
    print('built', OUT, sum(1 for _ in rel_files(OUT)), 'files')


if __name__ == '__main__':
    main()
