#!/usr/bin/env python3
"""Builds index.html, sw.js and version.json from src/."""
import json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda f: open(os.path.join(R, 'src', f), encoding='utf-8').read()
def wr(f, s): open(os.path.join(R, f), 'w', encoding='utf-8').write(s)
html = re.sub(r'/\*\{\{([\w.]+)\}\}\*/', lambda m: rd(m[1]).strip(), rd('app.html'))
v = re.search(r'VERSION = "([\d.]+)"', html)[1]
wr('index.html', html)
wr('version.json', json.dumps({'version': v}) + '\n')
wr('sw.js', rd('sw.js').replace('{{VERSION}}', v))
print('built ERGGrind', v, len(html) // 1024, 'KB')
