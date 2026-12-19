# Builds index.html from src/ (template + sprites.js + core.js + game.js) and injects the sw.js CACHE version. No dependencies: python3 build.py
import os, re
d=os.path.dirname(os.path.abspath(__file__))
s=lambda f: open(os.path.join(d,'src',f)).read()
sw=open(os.path.join(d,'sw.js')).read()
m=re.search(r"CACHE\s*=\s*['\"]([^'\"]+)['\"]", sw)
cache=m.group(1) if m else 'claybrigade-dev'
ver=cache.split('-',1)[1] if '-' in cache else cache
out=(s('template.html')
     .replace('__TITLE__','Clay Brigade')
     .replace('__CORE__',s('sprites.js')+s('core.js'))
     .replace('__GAME__',s('game.js'))
     .replace('__VERSION__',ver)
     .replace('__CACHE__',cache))
open(os.path.join(d,'index.html'),'w').write(out)
print('index.html', len(out), 'bytes', f'({cache})')
