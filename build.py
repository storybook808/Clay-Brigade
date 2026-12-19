# Builds index.html from src/ (template + sprites.js + core.js + game.js). No dependencies: python3 build.py
import os
d=os.path.dirname(os.path.abspath(__file__))
s=lambda f: open(os.path.join(d,'src',f)).read()
out=s('template.html').replace('__TITLE__','Clay Brigade').replace('__CORE__',s('sprites.js')+s('core.js')).replace('__GAME__',s('game.js'))
open(os.path.join(d,'index.html'),'w').write(out)
print('index.html', len(out), 'bytes')
