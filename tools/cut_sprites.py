"""Cuts the Gemini sprite sheets (magenta key) into transparent sprites and writes src/sprites.js.

usage: python3 tools/cut_sprites.py SHEET_DIR
SHEET_DIR holds the sheet files named in SHEETS below (grid layout per sheet).
Writes art/sprites/*.png (cut, up to 512 px) and src/sprites.js (WebP data URIs at game size).
"""
import sys, os, io, re, base64
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# file, cols, rows, [(cell index, sprite name)], game height in px (per sprite), options
#   opts: tile=True -> whole cell, no key, square tile of that size;  sheet_h=N -> one scale for the whole sheet
#         (cell height N px), so parts like a hull and turret keep their relative size
SHEETS = [
    ('jeep.png', 4, 2, [(0, 'jeep_n'), (4, 'jeep_s')], 150, {}),
    ('heli.png', 4, 2, [(0, 'heli_n'), (4, 'heli_s')], 180, {}),
    ('soldier_pistol.png', 2, 2, [(i, 'pistol_%d' % i) for i in range(4)], 100, {}),
    ('soldier_smg.png', 2, 2, [(i, 'smg_%d' % i) for i in range(4)], 100, {}),
    ('enemy_grunt.jpg', 2, 2, [(i, 'grunt_%d' % i) for i in range(4)], 100, {}),
    ('enemy_brute.jpg', 2, 2, [(i, 'brute_%d' % i) for i in range(4)], 140, {}),
    ('bike.jpg', 4, 2, [(0, 'bike_n')], 130, {}),
    ('tank.jpg', 2, 2, [(0, 'tank_hull'), (1, 'tank_turret'), (2, 'tank_n'), (3, 'tank_34')], 0, {'sheet_h': 190}),
    ('pickups.jpg', 2, 2, [(0, 'coin'), (1, 'gem'), (2, 'crate_evo'), (3, 'crate_rally')], 110, {}),
    ('gates.jpg', 2, 2, [(0, 'gate_blue'), (1, 'gate_red'), (2, 'gate_gold'), (3, 'gate_grey')], 90, {}),
    ('battleship.jpg', 2, 2, [(0, 'ship_n'), (2, 'ship_fire'), (3, 'ship_34')], 180, {}),
    ('howitzer.jpg', 2, 2, [(2, 'howitzer_fire'), (3, 'howitzer_34')], 150, {}),
    ('mlrs.jpg', 2, 2, [(2, 'mlrs_fire'), (3, 'mlrs_34')], 155, {}),
    ('bomber.jpg', 2, 2, [(0, 'bomber_n'), (2, 'bomber_fire'), (3, 'bomber_34')], 175, {}),
    ('mortar.jpg', 2, 2, [(1, 'mortar_fire'), (2, 'mortar_nest'), (3, 'mortar_34')], 145, {}),
    # batch 3 (Dec 19): bosses with damage stages, APC, red helicopter with separate rotor, barricades, red gun soldiers
    ('boss_bunker.png', 2, 2, [(0, 'bunker_0'), (1, 'bunker_1'), (2, 'bunker_2')], 260, {}),
    ('boss_bunker_nest.png', 2, 2, [(0, 'nest_0'), (1, 'nest_fire'), (2, 'nest_1'), (3, 'nest_2')], 160, {}),
    ('boss_gunship.png', 2, 2, [(0, 'gunship_0'), (1, 'gunship_1'), (2, 'gunship_2')], 260, {}),
    ('boss_tank.png', 2, 2, [(0, 'htank_0'), (1, 'htank_1'), (2, 'htank_2')], 240, {}),
    ('boss_fortress.png', 2, 2, [(0, 'fort_0'), (1, 'fort_1'), (2, 'fort_2')], 220, {}),
    ('enemy_apc.png', 2, 2, [(0, 'apc_0'), (1, 'apc_1')], 130, {}),
    ('enemy_heli.png', 2, 2, [(0, 'eheli_body'), (1, 'eheli_rotor')], 130, {}),
    ('barricades.png', 2, 2, [(0, 'barr_0'), (1, 'barr_1'), (3, 'sandwall')], 90, {}),
    ('soldier_guns_red.png', 2, 2, [(0, 'rmini'), (1, 'rplasma'), (2, 'rrocket')], 110, {}),
    # batch 4 (Dec 19): enemies with walk frames, hero guns seen from behind
    ('enemy_bombcart.jpg', 2, 2, [(0, 'cart_0'), (1, 'cart_1'), (2, 'cart_turbo')], 90, {}),
    ('enemy_fuel.jpg', 2, 2, [(i, 'fuel_%d' % i) for i in range(4)], 100, {}),
    ('enemy_para.jpg', 2, 2, [(0, 'para_chute'), (1, 'para_fold'), (2, 'para_land'), (3, 'para_walk')], 110, {}),
    ('enemy_runner.jpg', 2, 2, [(i, 'runner_%d' % i) for i in range(4)], 100, {}),
    ('enemy_shield.jpg', 2, 2, [(i, 'shield_%d' % i) for i in range(4)], 100, {}),
    ('hero_minigun.jpg', 2, 2, [(i, 'mini_%d' % i) for i in range(4)], 110, {}),
    ('hero_plasma.jpg', 2, 2, [(i, 'plasma_%d' % i) for i in range(4)], 110, {}),
    ('hero_rockets.jpg', 2, 2, [(i, 'rocket_%d' % i) for i in range(4)], 110, {}),
    ('tiles.jpg', 2, 2, [(0, 'tile_road'), (1, 'tile_grass'), (2, 'tile_edge'), (3, 'tile_dirt')], 256, {'tile': True}),
    ('tiles_s1.jpg', 2, 2, [(0, 't1_roada'), (1, 't1_roadb'), (2, 't1_edge'), (3, 't1_verge')], 256, {'tile': True}),
    ('tiles_s2.jpg', 2, 2, [(0, 't2_roada'), (1, 't2_roadb'), (2, 't2_edge'), (3, 't2_verge')], 256, {'tile': True}),
    ('tiles_s3.jpg', 2, 2, [(0, 't3_roada'), (1, 't3_roadb'), (2, 't3_edge'), (3, 't3_verge')], 256, {'tile': True}),
    ('tiles_s4.jpg', 2, 2, [(0, 't4_roada'), (1, 't4_roadb'), (2, 't4_edge'), (3, 't4_verge')], 256, {'tile': True}),
    ('road_decals.jpg', 2, 2, [(0, 'dec_ruts'), (1, 'dec_crater'), (2, 'dec_puddle'), (3, 'dec_cracks')], 150, {}),
    ('props_side.jpg', 3, 3, [(0, 'prop_tree'), (1, 'prop_pine'), (2, 'prop_bush'), (3, 'prop_rock'), (4, 'prop_tuft'), (5, 'prop_sandbag'), (6, 'prop_fence'), (7, 'prop_crates'), (8, 'prop_wire')], 96, {}),
]

def key(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g                      # how magenta a pixel is
    alpha = np.clip((125 - m) / 75, 0, 1)         # m>=125 -> clear, m<=50 -> solid
    # stronger despill on semi-transparent and border pixels to prevent purple halos
    spill = np.clip(m - 12, 0, None) * np.clip(1.35 - alpha, 0.35, 1.0)
    r2 = np.clip(r - spill, 0, 255); b2 = np.clip(b - spill, 0, 255)
    out = np.dstack([r2, g, b2, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')

def seamless(im, vertical_only=False):
    """Make a tile wrap without seams: cross-fade it with a copy shifted by half a tile, using the copy near the edges."""
    a = np.asarray(im).astype(np.float32); n = a.shape[0]
    d = np.abs(np.linspace(-1, 1, n))
    if vertical_only:  # edge tiles: keep the road/grass split in place, only wrap top to bottom
        s = np.roll(a, n // 2, 0); w = np.clip((1 - d[:, None] + 0 * d[None, :]) * 3, 0, 1)[..., None]
    else:
        s = np.roll(np.roll(a, n // 2, 0), n // 2, 1)
        w = np.clip((1 - np.maximum(d[:, None], d[None, :])) * 3, 0, 1)[..., None]  # 1 in the middle, 0 at the edges
    return Image.fromarray((a * w + s * (1 - w)).astype(np.uint8))

def existing_entries():
    """Sprites already in src/sprites.js, so a sheet that is missing here (or a sprite added by hand) is kept, not lost."""
    path = os.path.join(ROOT, 'src', 'sprites.js')
    if not os.path.exists(path): return {}
    return dict(re.findall(r"^  (\w+): ('data:image/[^']*'),$", open(path).read(), re.M))

def main(src):
    old = existing_entries(); new = {}
    for file, cols, rows, cells, gh, opt in SHEETS:
        if not os.path.exists(os.path.join(src, file)):
            print('SKIP', file, '(not in', src + '); keeping the sprites already in src/sprites.js:', ', '.join(n for _, n in cells))
            continue
        raw = Image.open(os.path.join(src, file))
        im = raw.convert('RGBA') if opt.get('tile') else key(raw)
        cw, ch = im.width // cols, im.height // rows
        for idx, name in cells:
            c, r = idx % cols, idx // cols
            cell = im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            if opt.get('tile'):
                v_only = name.endswith(('edge', 'road', 'dirt'))  # keep vertical tire tracks & road edges crisp
                small = seamless(cell.convert('RGB').resize((gh, gh), Image.LANCZOS), v_only); q = 82
            else:
                bb = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
                cell = cell.crop(bb)
                f = opt['sheet_h'] / ch if 'sheet_h' in opt else gh / cell.height
                small = cell.resize((max(1, round(cell.width * f)), max(1, round(cell.height * f))), Image.LANCZOS); q = 82
            keep = cell.copy(); keep.thumbnail((512, 512), Image.LANCZOS)  # editable copy, capped at 512 px to keep the repo small
            keep.save(os.path.join(ROOT, 'art', 'sprites', name + '.png'), optimize=True)
            buf = io.BytesIO(); small.save(buf, 'WEBP', quality=q, method=6)
            new[name] = "'data:image/webp;base64,%s'" % base64.b64encode(buf.getvalue()).decode()
            print(name, cell.size, '->', small.size, len(buf.getvalue()), 'bytes')
    merged = dict(old); merged.update(new)  # new cuts replace old ones; hand-added sprites stay
    for name in old:
        if name not in new: print('kept', name)
    js = ['// Generated by tools/cut_sprites.py from the Gemini sprite sheets. Sprites whose sheet is missing are kept as they were.', 'const SPRITE_DATA = {']
    js += ["  %s: %s," % (k, v) for k, v in merged.items()]
    js.append('};')
    open(os.path.join(ROOT, 'src', 'sprites.js'), 'w').write('\n'.join(js) + '\n')

if __name__ == '__main__':
    main(sys.argv[1])
