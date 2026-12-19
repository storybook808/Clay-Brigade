# Clay Brigade — Hidden Testing & Scenario Triggers

Both **in-game 2× speed** and **hidden scenario triggers** are built in so agents (Claude / Gemini) and developers can jump straight to any stage, boss, Commander, squad build, star tier, or upgrade combo **without touching the player's `localStorage` save**.

---

## 1. In-Game 2× Speed Toggle
- **HUD button:** Tap **`1×`** / **`2× ▸▸`** directly below the Pause (`||`) button in the top-right HUD.
- **Keyboard:** Press **`X`** or `` ` `` (backtick) during play.
- **JS API:** `window.__cg.speed(2)` or `window.__cg.speed(1)`.

---

## 2. Hidden URL Query Triggers (Works in Any Browser, No `eval` Needed)

Opening `index.html` with `stage`, `squad`, `boss`, or `scenario` in the query string automatically skips the splash screen, enables isolated test mode (`E.testMode = true`, so `localStorage` is never modified), and launches straight into the build.

### Concise Query Parameters
| Param | Example | Meaning |
|---|---|---|
| `beta` | `beta=1` | `1` = Beta Mode (auto-enabled if `cmdr`/`armory`/`squad`/`branches` is set), `0` = Classic |
| `stage` | `stage=3` | 1-based stage (`1` Outskirts, `2` Pine Road, `3` Badlands, `4` Fortress, `5+` Endless) |
| `boss` | `boss=1` | Spawn that stage's boss immediately (in position) |
| `shop` | `shop=1` | Open the between-stage Supply Stop immediately (including Beta `ROUTE` tab) |
| `sT` | `sT=48` | Jump to elapsed stage time in seconds (`55` triggers boss) |
| `speed` | `speed=2` | Start at `2×` game speed |
| `cmdr` | `cmdr=armor` | `armor`, `infantry`, `recon`, or `air` |
| `diff` | `diff=veteran` | `recruit`, `veteran`, `commander`, `general` |
| `gun`, `veh` | `gun=2&veh=2` | Lead Rig Gun (`0`–`4`) & Vehicle (`0`–`4`) tiers |
| `dmg`, `rate`, `shots`, `pierce`, `bounce` | `dmg=60&shots=4&pierce=2&bounce=1` | Direct Lead Rig stats |
| `armory` | `armory=5` or `armory=tank:8,rifle:6` | Set all 7 Armory unit ranks (`0`–`10`) or per-unit ranks |
| `up` | `up=3` or `up=dmg:4,hp:4` | Set all Character perks or specific perks |
| `squad` | **S1–S3:** `squad=tank:2,tank:1,rifle:1,jeep:0`<br>**S4:** `squad=rifle:24,tank:10,rocket:12,bike:8,jeep:6,heli:4` | In Stages 1–3: `kind:star` (`0`–`3` stars).<br>In Stage 4 Beta: `kind:count` for Grouped Mini-Squad pods |
| `types` | `types=rifle:3,fire:2,ice:2` | Active elemental/fusion types (`rifle`, `fire`, `ice`, `tesla`, `flak`, `rail`, `steam`, `storm`, `arc`) |
| `passives` | `passives=ricochet:2,shrapnel:1,shockwave:1` | Passive perk ranks (`rate`, `magnet`, `gates`, `armor`, `ricochet`, `shrapnel`, `shockwave`) |
| `relics` | `relics=pinball,shatter` | Active Supply Stop relics (`ricochet`, `pinball`, `shatter`, `medic`, `gate2x`, `knock`) |
| `branches` | `branches=flak,cluster` | Beta evolution branches (`flak`, `rail`, `mortar`, `cluster`) |
| `slots`, `coins`, `charge`, `strike`, `autopick`, `seed` | `slots=7&charge=100&strike=airstrike` | Rear slot cap, coins, Command Strike charge (`0`–`100`), equipped strike, auto-pick level-ups, RNG seed |

### Example Test URLs
- **Stage 3 Badlands with Merged Star Squad + Bouncing/Shrapnel AOE at 2×:**
  `http://127.0.0.1:8765/?beta=1&stage=3&cmdr=armor&speed=2&gun=2&veh=2&armory=5&squad=tank:2,tank:1,rifle:1,jeep:1,rocket:1&passives=ricochet:2,shrapnel:1&relics=pinball&pierce=2&bounce=1`
- **Stage 4 Fortress Grouped Mini-Squad Showdown vs Boss at 2×:**
  `http://127.0.0.1:8765/?beta=1&stage=4&cmdr=infantry&speed=2&gun=3&veh=3&armory=6&squad=rifle:24,tank:10,rocket:12,bike:8,jeep:6,heli:4&boss=1&charge=100`
- **JSON Param (`?scenario=...`):**
  `http://127.0.0.1:8765/?scenario=%7B%22beta%22%3Atrue%2C%22stage%22%3A2%2C%22speed%22%3A2%2C%22squad%22%3A%5B%22bike%3A2%22%2C%22jeep%3A1%22%5D%7D`

---

## 3. JS Console / Playwright API (`window.__cg.loadScenario`)
```js
window.__cg.loadScenario({
  beta: true,
  cmdr: 'armor',
  stage: 3,
  boss: false,
  speed: 2,
  gun: 2,
  veh: 2,
  armory: 5,
  squad: ['tank:2', 'tank:1', 'rifle:1', 'jeep:1'],
  passives: { ricochet: 2, shrapnel: 1 },
  relics: ['pinball'],
  pierce: 2,
  bounce: 1,
});
```
