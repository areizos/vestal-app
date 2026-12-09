#!/usr/bin/env python3
"""Raise the build number by 1 in every place that needs it, before each deploy.
Places: version.json, APP_BUILD in app.js, BUILD in sw.js, ?v= on styles.css/app.js
and the small version label in index.html. Run from the repo root:
    python3 tools/bump-build.py
"""
import json, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
vj = root / 'version.json'
new = int(json.loads(vj.read_text())['build']) + 1
vj.write_text(json.dumps({'build': new}) + '\n')
edits = {
    'app.js':     [(r'const APP_BUILD = \d+;', f'const APP_BUILD = {new};')],
    'sw.js':      [(r'const BUILD = \d+;', f'const BUILD = {new};')],
    'index.html': [(r'styles\.css\?v=\d+', f'styles.css?v={new}'),
                   (r'app\.js\?v=\d+', f'app.js?v={new}'),
                   (r'<span class="menu__ver">v\d+</span>', f'<span class="menu__ver">v{new}</span>')],
}
for name, subs in edits.items():
    p = root / name; t = p.read_text()
    for pat, rep in subs:
        t, n = re.subn(pat, rep, t)
        if n == 0: raise SystemExit(f'Not found in {name}: {pat}')
    p.write_text(t)
print(f'Build is now {new}')
