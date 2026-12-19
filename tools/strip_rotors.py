"""Make rotor-less gunship boss bodies so the game can draw spinning rotors on top.

Reads art/sprites/gunship_{0,1,2}.png (made by cut_sprites.py), removes the
baked-in rotor blades (grey X shapes on each wing pod), patches the wing under
them, and writes art/sprites/gunship_N_body.png plus gunship_N_body entries in
src/sprites.js. Run after cut_sprites.py:  python3 tools/strip_rotors.py
Needs: pillow, numpy, opencv-python-headless.
"""
import base64, io, os, re
import cv2, numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = 206 / 512                      # game draws the boss 206 px tall
HUBS = [(-65.0, -2.7), (64.3, -2.6)]  # rotor hubs in game px from the sprite centre (+6 y offset)
RPX = 41.6 / S                      # blade radius in 512-px art pixels


def strip(pil):
    im = np.array(pil).astype(np.int32); h, w = im.shape[:2]
    r, g, b, a = [im[..., i] for i in range(4)]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
    sat = (mx - mn) / np.maximum(mx, 1)
    grey = ((sat < 0.2) & (mx < 165) & (a > 40)).astype(np.uint8)
    yy, xx = np.mgrid[0:h, 0:w]; blade = np.zeros_like(grey)
    for ox, oy in HUBS:
        hx, hy = w / 2 + ox / S, h / 2 + (oy - 6) / S
        d = np.hypot(xx - hx, yy - hy); dx, dy = xx - hx, yy - hy
        band = ((np.abs(dx - dy) / 1.414 < 24) | (np.abs(dx + dy) / 1.414 < 24)).astype(np.uint8)  # blades sit on the diagonals
        cand = grey * (d < RPX + 10) * band
        nl, lb, st, _ = cv2.connectedComponentsWithStats(cand, 8)
        comp = np.zeros_like(grey)
        for i in range(1, nl):
            if st[i, cv2.CC_STAT_AREA] > 150 and d[lb == i].max() > RPX * 0.55: comp[lb == i] = 1
        near = cv2.dilate(comp, np.ones((25, 25), np.uint8))
        tips = near * (d > RPX * 0.6) * (d < RPX + 12) * (a > 40) * band
        blade |= cv2.dilate(comp | tips, np.ones((5, 5), np.uint8)) * (d < RPX + 12) * (d > 14)
    body = ((a > 40) & (blade == 0)).astype(np.uint8)
    closed = cv2.morphologyEx(body, cv2.MORPH_CLOSE, np.ones((31, 31), np.uint8))
    zone = (np.abs(xx - w / 2) <= 88).astype(np.uint8)
    tight = cv2.morphologyEx(body, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    blade = np.where(zone > 0, blade * (1 - tight), blade).astype(np.uint8)
    fill = blade * closed * (1 - zone)   # blade over the airframe: paint the wing back in
    rgb = np.ascontiguousarray(np.array(pil)[..., :3][..., ::-1])
    inp = cv2.inpaint(rgb, fill * 255, 7, cv2.INPAINT_TELEA)[..., ::-1]
    res = np.array(pil).copy(); res[..., :3] = np.where(fill[..., None] > 0, inp, res[..., :3])
    res[..., 3] = np.where((blade > 0) & (fill == 0), 0, res[..., 3])  # blade over the ground: just clear it
    al = (res[..., 3] > 40).astype(np.uint8)
    nl, lb, st2, _ = cv2.connectedComponentsWithStats(al, 8)
    big = max(range(1, nl), key=lambda i: st2[i, cv2.CC_STAT_AREA])
    for i in range(1, nl):
        if i != big and st2[i, cv2.CC_STAT_AREA] < 1500: res[..., 3][lb == i] = 0
    return Image.fromarray(res)


def main():
    js_path = os.path.join(ROOT, 'src', 'sprites.js'); js = open(js_path).read()
    for i in range(3):
        name = 'gunship_%d_body' % i
        out = strip(Image.open(os.path.join(ROOT, 'art', 'sprites', 'gunship_%d.png' % i)).convert('RGBA'))
        out.save(os.path.join(ROOT, 'art', 'sprites', name + '.png'), optimize=True)
        small = out.resize((round(out.width * 260 / out.height), 260), Image.LANCZOS)
        buf = io.BytesIO(); small.save(buf, 'WEBP', quality=82, method=6)
        line = "  %s: 'data:image/webp;base64,%s'," % (name, base64.b64encode(buf.getvalue()).decode())
        if re.search(r'^  %s: ' % name, js, re.M): js = re.sub(r'^  %s: .*$' % name, lambda m: line, js, flags=re.M)
        else: js = js.replace('\n};', '\n' + line + '\n};', 1)
        print(name, small.size, len(buf.getvalue()), 'bytes')
    open(js_path, 'w').write(js)


if __name__ == '__main__':
    main()
