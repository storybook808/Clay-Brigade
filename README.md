# Clay Brigade

![Clay Brigade cover art](docs/cover.jpg)

A toy-army gate shooter. Your soldier fires on their own; you move around the road, shoot through math gates to power up, dodge telegraphed helicopter and mortar strikes, and evolve your gun, your ride and your squad. In the last stage you rally a whole army to storm the brick Fortress Gate.

**[Play it in your browser](https://storybook808.github.io/Clay-Brigade/)** (GitHub Pages).

This is the **2D edition**: a single `index.html` drawn on a matte-clay tabletop canvas with no frameworks (plus a cached BGM loop in `music/`). It plays with touch, keyboard, mouse or a game controller, is made portrait-first for iPad and phones, and installs to a Home Screen to run offline. A matte clay 3D mode is planned. Soldiers, enemies, vehicles, gates, crates, pickups and the road use clay-style sprites layered with directional tabletop shadows, malleable clay craters, roadside clay props, and a warm matte-clay UI.

## Features

- **4 stages + Endless Siege + 4 Difficulty Tiers** (Recruit, Veteran, Commander, Toy General): each tier scales waves, gate toughness, boss aggression, and coin payouts, progressively revealing **8 specialized matte-clay threats** (Explosive Fuel Carriers, Wind-Up Bomb Carts, Clay Shield-Bearers, Paratroopers, Clay Laser Spotters, Field Repair Jeeps, Red Clay Commandos, and Siege Sappers) tracked in your **Field Guide** (main menu), which also shows each enemy's toughness, speed, how to beat it, how many you've defeated, and the four stage bosses.
- **Math gates** you charge by shooting them (flipping red gates blue triggers a bonus pop and streak): damage, fire rate, extra shots, squad size and, in the last stage, army size (+N and xN), plus sliding gates on later stages.
- **Three evolution tracks** from supply crates: gun (Pistol to Rockets), ride (on foot to helicopter, including an aiming tank turret) and squad (Recruits to Tank crews). Each tier raises your stat ceilings and triggers a Clay Surge shockwave.
- **Level-up elements & fusions:** Rifle, Fire, Ice and Tesla chain lightning, fusing into Steam, Flak, Rail, Storm and Plasma Arc.
- **Unlockable Command Strikes:** Kills and gate flips charge your equipped active strike—unlock and equip **Mortar Salvo**, **Field Howitzer**, **Rocket Battery (MLRS)**, **Carpet Airstrike**, **Battleship Battery**, and **Allied Gunship** in the Toy Box, complete with custom clay unit art and live firing cameos.
- **Supply Stop & Toy Box:** Spend run coins on upgrades, rerolls and Rare Toy Relics between stages, and bank a share of your coins (30%, more on harder levels) for 9 permanent **Upgrades** (damage, HP, fire rate, gate charge, magnet, strike charge, squadmates, stage-clear healing, extra Supply Stop picks). Pick difficulty, mode and starter kit right on the main menu.
- **Missions:** Three mission tracks (Combat, Field, Campaign) with lifetime goals that pay coins into your bank, so even a lost run pushes you forward. A loss also pays a bounty for the damage you did to the boss.
- **Background music:** Processed main-menu (`music/menu.mp3`, *The General's Toy Box*), battle (`music/main.mp3`, *March of the Clay Battalion*, & `music/clockwork.mp3`, *Clockwork March*), and boss-battle (`music/siege.mp3`, *The Nursery Siege*, & `music/boss.mp3`, *Gears of the Clay Titan*) loops played via Web Audio with smooth crossfades, Now Playing cover art badges, automatic warm low-pass muffling during menus, and separate SFX/Music/Track controls.

## Play

Play it at **https://storybook808.github.io/Clay-Brigade/**, or open `index.html` from any static web server. Over plain `file://` the game runs, but the service worker (offline mode) needs `https:`.

### Install on an iPad or iPhone

1. Open https://storybook808.github.io/Clay-Brigade/ in Safari. (A fork can host its own copy with **Settings → Pages → Deploy from a branch → `main` / `(root)`**.)
2. Tap **Share → Add to Home Screen**.
3. **Launch it once from the new icon while you are online,** so it can cache itself. After that it plays offline.

The Home Screen app keeps its own storage, separate from Safari, so settings do not carry over between the two.

### Controls

| | Touch | Keyboard | Controller |
|---|---|---|---|
| Move | Floating stick (drag anywhere) | WASD / arrows | Left stick / D-pad |
| Clay Barrage | Tap BARRAGE button | Space / Shift / E | X / RB |
| Select | Tap | Space / Enter | Bottom face button |
| Pause | Pause button | Esc / P | Start |

Firing is automatic.

## Build

`index.html` is built from `src/` and committed, so the site needs no build step. After editing `src/`, run:

```sh
python3 build.py      # writes index.html from src/template.html + src/sprites.js + src/core.js + src/game.js
```

Sprites come from sprite sheets on a magenta key background. `python3 tools/cut_sprites.py SHEET_DIR` keys them out, saves the cut PNGs in `art/sprites/` and writes `src/sprites.js` (small WebP images inlined, so the game stays one file).

Background music lives in `music/main.mp3`. Run `python3 tools/make_bgm.py` to generate the built-in C-major toy-soldier march loop, or `python3 tools/make_bgm.py --input RAW.mp4 --start S --end E` to trim, crossfade and normalize a raw Gemini/Lyria export into `music/main.mp3`.

Bump `CACHE` in `sw.js` on every release so installed copies update.

## Repository layout

```
index.html              the whole web game (built from src/)
src/                    template.html, sprites.js (generated), core.js (engine, BGM, meta, clay UI), game.js (the game)
music/                  menu.mp3, main.mp3, clockwork.mp3, siege.mp3, boss.mp3 & album art (cached offline by sw.js)
build.py                stitches src/ into index.html
tools/cut_sprites.py    cuts sprite sheets into art/sprites/ and src/sprites.js
tools/make_bgm.py       synthesizes or processes raw music exports into music/main.mp3
art/sprites/            cut sprite PNGs (up to 512 px)
manifest.webmanifest    PWA manifest
sw.js                   offline service worker (bump CACHE on every release)
icon-*.png, apple-touch-icon.png
docs/                   cover art and the GitHub social preview image
.nojekyll               tells GitHub Pages to serve the files as-is
```

## Credits

- Game design, code and procedural clay props/FX made with AI coding assistants (Claude and Gemini).
- Cover art (`docs/`), clay sprites (`art/sprites/`, inlined in `src/sprites.js`), and background music (`music/main.mp3`) generated with Google Gemini.

### About AI-generated content

This game was made with AI tools. The code, UI and procedural effects were made with AI assistants, and the cover art, clay sprites and background music were generated with Google Gemini. None of it is presented as solely human-made.

## License

- **Code:** [MIT](LICENSE). Copyright (c) 2026 Steven.
