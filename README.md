# Clay Brigade

![Clay Brigade cover art](docs/cover.jpg)

A toy-army gate shooter. Your soldier fires on their own; you move around the road, shoot through math gates to power up, dodge telegraphed helicopter and mortar strikes, and evolve your gun, your ride and your squad. In the last stage you rally a whole army to storm the brick Fortress Gate.

**[Play it in your browser](https://storybook808.github.io/Clay-Brigade/)** (GitHub Pages).

This is the **2D edition**: a single `index.html` drawn on a canvas with no frameworks. It plays with touch, keyboard, mouse or a game controller, is made portrait-first for iPad and phones, and installs to a Home Screen to run offline. A matte clay 3D mode is planned. Soldiers, enemies, vehicles, gates, crates, pickups and the road use clay-style sprites. Bosses, mortars, APCs and barricades are still placeholder shapes.

## Features

- **4 stages** (Outskirts, Pine Road, Badlands, Fortress), each a march through gates and enemy waves that ends in a boss: Bunker, Gunship, Heavy Tank and the Fortress Gate. The march halts for a siege at the Bunker and the Fortress Gate.
- **Math gates** you charge by shooting them: damage, fire rate, extra shots, squad size and, in the last stage, army size (+N and xN).
- **Three evolution tracks** from supply crates: gun (Pistol to Rockets), ride (on foot to helicopter) and squad (Recruits to Tank crews). Each tier has a stat ceiling; evolving costs some power now but raises the ceiling.
- **Squadmates with their own HP** who visibly upgrade their guns and vehicles.
- **Telegraphed strikes:** helicopter and mortar attacks warn you with rings, lines and falling bombs before they land.
- **Supply Stop** between stages to spend coins.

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
| Select | Tap | Space / Enter | Bottom face button |
| Pause | Pause button | Esc / P | Start |

Firing is automatic.

## Build

`index.html` is built from `src/` and committed, so the site needs no build step. After editing `src/`, run:

```sh
python3 build.py      # writes index.html from src/template.html + src/sprites.js + src/core.js + src/game.js
```

Sprites come from sprite sheets on a magenta key background. `python3 tools/cut_sprites.py SHEET_DIR` keys them out, saves the cut PNGs in `art/sprites/` and writes `src/sprites.js` (small WebP images inlined, so the game stays one file).

Bump `CACHE` in `sw.js` on every release so installed copies update.

## Repository layout

```
index.html              the whole web game (built from src/)
src/                    template.html, sprites.js (generated), core.js (engine, input, menus), game.js (the game)
build.py                stitches src/ into index.html
tools/cut_sprites.py    cuts sprite sheets into art/sprites/ and src/sprites.js
art/sprites/            cut sprite PNGs (up to 512 px)
manifest.webmanifest    PWA manifest
sw.js                   offline service worker (bump CACHE on every release)
icon-*.png, apple-touch-icon.png
docs/                   cover art and the GitHub social preview image
.nojekyll               tells GitHub Pages to serve the files as-is
```

## Credits

- Game design, code and placeholder art made with Claude (Anthropic).
- Cover art (`docs/`) and the clay sprites (`art/sprites/`, inlined in `src/sprites.js`) generated with Google Gemini.

### About AI-generated content

This game was made with AI tools. The code and placeholder art were made with Claude, and the cover art and sprites were generated with Google Gemini. None of it is presented as solely human-made.

## License

- **Code:** [MIT](LICENSE). Copyright (c) 2026 Steven.
