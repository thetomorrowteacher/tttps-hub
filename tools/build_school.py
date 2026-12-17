#!/usr/bin/env python3
"""Build a school edition of Helm: Helm Open (the school-free Helm) with one school's setup layered on top.

    python3 tools/build_school.py <helm source folder> <school setup .json> <out folder>

The school's setup is a helm.setup.v1 file (branding, classes, time zone, gradebook and Growth Log links, features).
It is never kept in this repository: it lives with the school (Trellis school/setup/helm) and in the school's own
Helm. The edition is Helm Open's pages, app shell and code, plus:
- the setup, shipped in the page as window.HELM_SCHOOL_PRESET (school-setup.js), so it needs no sign-in
- the school's own files from the source, left out of Helm Open: data/, slides/, img/s*.jpg, guide/, student.html, crest
- the school's extra pages (Flags, Leaderboard, Charts, Classes, Students, Grades) and cards, when features.full is on
"""
import json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) < 4:
    sys.exit(__doc__)
SRC, PACK, OUT = (os.path.abspath(a) for a in sys.argv[1:4])

EXTRA_TABS = ('flags', 'leader', 'charts', 'classes', 'students', 'grades')
ICONS = {
    'flags': '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    'leader': '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
    'charts': '<path d="M4 20h16"/><rect x="6" y="11" width="3" height="7"/><rect x="11" y="7" width="3" height="11"/><rect x="16" y="13" width="3" height="5"/>',
    'classes': '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/><path d="M7 9h6M7 13h10"/>',
    'students': '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15 15a5 5 0 0 1 6 5"/>',
    'grades': '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h5"/>',
}
SHORT = {'leader': 'Leaders'}


def sub(text, old, new, name):
    if text.count(old) != 1:
        sys.exit('build_school: expected 1 x %r in %s, found %d' % (old[:70], name, text.count(old)))
    return text.replace(old, new)


def main():
    setup = json.load(open(PACK, encoding='utf8'))
    if setup.get('format') != 'helm.setup.v1' or not setup.get('school'):
        sys.exit('build_school: %s is not a helm.setup.v1 file' % PACK)
    full = bool((setup.get('features') or {}).get('full'))
    subprocess.run([sys.executable, os.path.join(HERE, 'build_open.py'), SRC, OUT], check=True)

    # the school's own files, which Helm Open leaves out
    for r, ds, fs in os.walk(SRC):
        for n in fs:
            p = os.path.relpath(os.path.join(r, n), SRC).replace(os.sep, '/')
            if p.startswith(('data/', 'slides/', 'guide/')) or re.match(r'img/s\d+\.jpg$', p) or p in ('student.html',) or p.endswith('-crest.png'):
                d = os.path.join(OUT, p)
                os.makedirs(os.path.dirname(d), exist_ok=True)
                shutil.copyfile(os.path.join(SRC, p), d)

    # the setup, in the page; the Activity Guide comes from the school's guide/ files, not from the setup
    pre = {k: v for k, v in setup.items() if k != 'guide'}
    pre['data'] = 'bundled'
    js = ('/* ' + (setup.get('brand') or {}).get('name', setup['school']) + ': this school\'s Helm setup (helm.setup.v1), built into its own edition. */\n'
          'window.HELM_SCHOOL_PRESET = ' + json.dumps(pre, ensure_ascii=False, separators=(',', ':')) + ';\n'
          + ("document.documentElement.setAttribute('data-ho-full', '');\n" if full else ''))
    open(os.path.join(OUT, 'school-setup.js'), 'w', encoding='utf8').write(js)

    n = 'index.html'
    p = os.path.join(OUT, n)
    s = open(p, encoding='utf8').read()
    s = sub(s, '<script src="helm-open.js"></script>', '<script src="school-setup.js"></script>\n<script src="helm-open.js"></script>', n)
    short = (setup.get('brand') or {}).get('short') or setup['school'].upper()
    s = sub(s, '<title>Helm | Learning Console</title>', '<title>Helm | Learning Console · %s</title>' % short, n)
    if full:
        src = open(os.path.join(SRC, n), encoding='utf8').read()
        add = []
        for t in EXTRA_TABS:
            m = re.search(r'<button class="gl-tab"[^>]*data-page="%s"[^>]*>([^<]*)</button>' % t, src)
            if not m:
                sys.exit('build_school: the source has no %s tab' % t)
            b = m.group(0)
            b = b.replace('>' + m.group(1) + '</button>', '><svg class="ho-ti" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICONS[t] +
                          '</svg><span class="ho-tl">' + m.group(1) + '</span><span class="ho-ts" aria-hidden="true">' + SHORT.get(t, m.group(1)) + '</span></button>')
            add.append(b)
        m = re.search(r'<button class="gl-tab"[^>]*data-page="agenda"[^>]*>.*?</button>', s, re.S)
        if not m:
            sys.exit('build_school: no agenda tab in Helm Open')
        s = s[:m.end()] + '\n' + '\n'.join(add) + s[m.end():]
    open(p, 'w', encoding='utf8').write(s)

    if full:
        # Helm Open hides the school-only cards; a full school edition shows them again
        p = os.path.join(OUT, 'helm-open.css')
        c = open(p, encoding='utf8').read()
        old = '#gl-stuapp,#gl-glcon,#gl-glhost,#gl-glreport,#gl-attn,#gl-today,#gl-pflx-home,#gl-hm-glance,#gl-mc,#gl-glstu,#gl-glgr,#gl-alerts,#gl-spv,#gl-pflx,.gl-foot{display:none !important}'
        new = ','.join('html:not([data-ho-full]) ' + x for x in old.split('{')[0].split(',')) + '{display:none !important}'
        c = sub(c, old, new, 'helm-open.css')
        c += '\n/* school edition: the rail holds more pages, so it scrolls */\nhtml[data-ho-full] body.ho-app .gl-tabs{overflow-y:auto}\n'
        open(p, 'w', encoding='utf8').write(c)
    print('built school edition', setup['school'], OUT)


if __name__ == '__main__':
    main()
