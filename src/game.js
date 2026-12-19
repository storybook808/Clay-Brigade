// ===== Clay Brigade: 2D edition (from the Gate Shooter v9 prototype: v8 + building bosses stand still for a siege) =====
(() => {
  const W = E.W; let H = E.H;
  const MARCH = 55;           // stage march length before the boss (seconds)
  const SCROLL = 120;         // world scroll px/s
  const FIXED = [1, 0, 0, 1];   // boss kinds that are buildings: they stand still and the march halts (siege)
  const GATE_H = 70;
  const MAX_SHOTS = 6;
  let G;

  // ---------- gate kinds: each changes one weapon stat; shooting a gate raises its value ----------
  const KINDS = {
    shots:  { name: 'SHOTS',     per: 14, step: 1,   cap: 2,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 50 },
    rate:   { name: 'FIRE RATE', per: 3,  step: 5,   cap: 40,  fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v) + '%', good: v => v > 0, util: v => v * 1.2 },
    dmg:    { name: 'DAMAGE',    per: 3,  step: 1,   cap: 40,  fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v / Math.max(1, G.st.dmg) * 100 },
    ally:   { name: 'TEAM',      per: 16, step: 1,   cap: 3,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 45 },
    pierce: { name: 'PIERCE',    per: 18, step: 1,   cap: 2,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 30 },
    mult:   { name: 'DAMAGE',    per: 10, step: 0.1, cap: 1.6, mul: 1, fmt: v => '×' + v.toFixed(1), good: v => v > 1.001, util: v => (v - 1) * 100 },
    armyAdd: { name: 'ARMY',     per: 4,  step: 10,  cap: 150, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 2 },
    armyMul: { name: 'ARMY',     per: 120, step: 1,   cap: 3,   mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * Math.max(30, G.army) * 2 },
  };
  const START = () => ({ dmg: 12, rate: 4.5, shots: 1, pierce: 0 });
  const LV = [1, 1, 1.3, 1.7];
  // ---------- evolutions: break an EVOLVE crate to step up a track ----------
  const GUNS = [
    // capD / capR: the ceiling for DAMAGE and FIRE RATE while you hold this gun
    { name: 'Pistol', rate: 1, dmg: 1, pierce: 0, capD: 80, capR: 8, col: '#ffe14d', len: 22, wid: 8 },
    { name: 'SMG', rate: 1.2, dmg: 1, pierce: 0, capD: 150, capR: 9, col: '#ffb03d', len: 26, wid: 9 },
    { name: 'Minigun', rate: 1.35, dmg: 1.1, pierce: 0, capD: 400, capR: 11, col: '#ff7a3d', len: 30, wid: 14 },
    { name: 'Plasma', rate: 1.5, dmg: 1.2, pierce: 2, capD: 1000, capR: 13, col: '#7df9ff', len: 34, wid: 12 },
    { name: 'Rockets', rate: 1.6, dmg: 1.4, pierce: 2, capD: 2500, capR: 15, col: '#ff5a3d', len: 30, wid: 18, boom: 1 },
  ];
  const VEH = [
    // capS / capT: the ceiling for SHOTS and TEAM size while you ride this
    { name: 'On foot', hp: 100, spd: 430, r: 18, take: 1, capS: 4, capT: 2 },
    { name: 'Bike', hp: 130, spd: 540, r: 20, take: .85, capS: 5, capT: 3 },
    { name: 'Jeep', hp: 170, spd: 460, r: 26, take: .7, turret: 1, capS: 6, capT: 5 },
    { name: 'Tank', hp: 230, spd: 380, r: 32, take: .55, turret: 1, cannon: 1, capS: 7, capT: 6 },
    { name: 'Helicopter', hp: 300, spd: 500, r: 30, take: .45, turret: 1, cannon: 1, fly: 1, capS: 8, capT: 8 },
  ];
  const MAX_ALLY = 8;
  // team evolution track: every teammate has its own HP; evolving upgrades the whole team (they come back at half HP)
  const TEAM = [
    // gun / veh: which hero gun and ride each teammate is drawn with, so the squad visibly evolves too
    { name: 'Recruits', hp: 30, dmg: .5, shots: 1, gun: 0, veh: 0, sp: 24, col: '#7a9a4a' },
    { name: 'Riflemen', hp: 60, dmg: .7, shots: 1, gun: 1, veh: 0, sp: 24, col: '#8fb25a' },
    { name: 'Bike gunners', hp: 110, dmg: .8, shots: 2, gun: 2, veh: 1, sp: 26, col: '#a8c86a' },
    { name: 'Jeep crews', hp: 180, dmg: 1, shots: 2, gun: 2, veh: 2, sp: 34, col: '#c2d67a' },
    { name: 'Tank crews', hp: 280, dmg: 1.2, shots: 3, gun: 3, veh: 3, sp: 42, col: '#e0ec8a' },
  ];
  const capD = () => GUNS[G.gun].capD, capR = () => GUNS[G.gun].capR, capS = () => VEH[G.veh].capS, capT = () => VEH[G.veh].capT;
  const capOf = k => k === 'dmg' || k === 'mult' ? G.st.dmg >= capD() - .5 : k === 'rate' ? G.st.rate >= capR() - .01 : k === 'shots' ? G.st.shots >= capS() : k === 'ally' ? G.allies.length >= capT() : false;
  function clampStats() { const s = G.st; s.dmg = Math.min(capD(), s.dmg); s.rate = Math.min(capR(), s.rate); s.shots = Math.min(capS(), s.shots); }
  const ARMY_DMG = 0.08;
  const MAX_ARMY = 999; // each army soldier adds this many hero-shots of damage per volley
  const STAGES = [
    { name: 'Outskirts', boss: 'BUNKER', hp: 18000, news: 'Grunts and runners' },
    { name: 'Pine Road', boss: 'GUNSHIP', hp: 250000, news: 'NEW: helicopters drop bombs. Watch the red circles!' },
    { name: 'Badlands', boss: 'HEAVY TANK', hp: 2500000, news: 'NEW: mortar teams and armored APCs' },
    { name: 'Fortress', boss: 'FORTRESS GATE', hp: 30000000, news: 'Shoot the RALLY crate to turn your squad into an ARMY, then grow it with army gates. Barricades block a lane!' },
  ];
  const diff = () => G.stage === 0 ? G.sT * 0.45 : G.stage * 45 + G.sT * 0.85;
  const HARD = [1, 1.3, 2.2, 3]; // extra enemy HP from stage 3 on
  const EVO_AT = [[10.5], [26.5], [42.5]]; // per stage (stage clock)
  E.PASSIVES.rate.desc = '+20% fire rate';
  E.PASSIVES.gates.desc = 'Gates charge 25% faster when shot';
  E.PASSIVES.magnet.desc = '+60% XP pull range';
  E.PASSIVES.armor.desc = '-25% damage taken';
  E.TYPES.rifle.desc = 'Main gun: +30% / +70% damage';
  E.TYPES.fire.desc = 'Bullets set enemies burning';
  E.TYPES.ice.desc = 'Bullets slow enemies';
  E.TYPES.steam.desc = 'FUSION: hits leave a scalding cloud that burns and slows';
  E.TYPES.flak.desc = 'FUSION: bullets explode and burn';
  E.TYPES.rail.desc = 'FUSION: +2 pierce, freezing slow';
  const offerItem0 = E.offerItem;
  const UPSUB = { rifle: ['', '', 'Main gun +30% damage', 'Main gun +70% damage'], fire: ['', '', 'Burn 50% of hit damage', 'Burn 75% of hit damage'], ice: ['', '', 'Slow 45%', 'Slow 55%'] };
  E.offerItem = (o, b) => {
    if (o.kind === 'heal') return { label: '+30 HP', sub: 'Everything is maxed', col: '#5dff8f' };
    const it = offerItem0(o, b);
    if (o.kind === 'up' && UPSUB[o.k]) it.sub = UPSUB[o.k][b.types[o.k] + 1];
    return it;
  };
  // what each owned type adds to every bullet
  const has = k => !!G.build.types[k];
  const fx = () => {
    const t = G.build.types, f = { burn: 0, slow: 0, boom: 0, cloud: 0, pierce: 0, gun: LV[t.rifle || 0] || 1, col: '#ffe14d' };
    if (t.fire) { f.burn = 0.25 * t.fire; f.col = '#ff8a3d'; }
    if (t.ice) { f.slow = 0.25 + 0.1 * t.ice; f.col = t.fire ? '#ffd0f0' : '#a6f6ff'; }
    if (t.steam) { f.burn = .75; f.slow = .55; f.cloud = 1; f.col = '#e8e8ff'; }
    if (t.flak) { f.gun = LV[3]; f.burn = .5; f.boom = 1; f.col = '#ffd23d'; }
    if (t.rail) { f.gun = LV[3]; f.slow = .6; f.pierce = 2; f.col = '#b07bff'; }
    if (GUNS[G.gun].boom) f.boom = 1;
    return f;
  };

  const game = {
    title: 'A toy-army gate shooter', blurb: '4 stages, then rally an army for the Fortress',
    howto: 'Drag to move in any direction. You fire automatically.\nShoot gates up, evolve from foot soldier to helicopter, grow your squad, collect coins and storm the Fortress Gate.',
    wantsStick: true,
    init() {
      H = E.H;
      G = {
        hero: { x: W / 2, y: 0, hp: 100, max: 100, inv: 0, fireCd: 0, flash: 0 },
        st: START(),
        bullets: [], enemies: [], rows: [], crates: [], orbs: [], gems: [], clouds: [],
        build: { types: { rifle: 1 }, passives: {}, maxTypes: 3 }, gun: 0, veh: 0, team: 0, allies: [], evoI: 0, stage: 0, sT: 0, army: 0, rallied: false, rallyT: 0, armyPeak: 0, dots: [], coins: 0, coinsTotal: 0, marks: [], banner: 3, turretT: 0, cannonT: 0, shells: [], evos: 0, xp: 0, lvl: 1, next: 3, fusions: 0, fx: null,
        gateT: 2.5, gateN: 0, waveT: 1.5, bruteT: 22, crateT: 17.5,
        boss: null, kills: 0, gatesTaken: 0, gateHits: 0, shake: 0, flash: 0, flashCol: null, stripes: 0, won: false, tip: 7,
        log: [],
      };
      if (/stress/.test(location.search) || E.test.stress) { G.stress = true; G.st = { dmg: 40, rate: 18, shots: 6, pierce: 2 }; }
    },
    resize() { H = E.H; },
    update, draw, bot,
    drawLaunchHero: (ctx, x, y) => { const xs = [-180, -60, 60, 180]; [[0, 0], [1, 2], [3, 3], [4, 4]].forEach(([gn, vh], i) => drawHero(ctx, x + xs[i], y + 30, 0.9, gn, vh)); for (const i of [0, 1, 2]) E.text('→', x + xs[i] + 60, y + 30, 26, '#9fd0ff'); },
    summary: () => (G.armyPeak ? 'Army peak ' + G.armyPeak + ' · ' : '') + 'Stage ' + (G.stage + 1) + ' · coins ' + G.coinsTotal + ' · kills ' + G.kills + ' · level ' + G.lvl + ' · ' + GUNS[G.gun].name + ' · ' + VEH[G.veh].name + ' · team ' + G.allies.length,
    summaryObj: () => ({ t: +E.t.toFixed(1), hp: Math.round(G.hero.hp), st: { dmg: +G.st.dmg.toFixed(1), rate: +G.st.rate.toFixed(2), shots: G.st.shots, pierce: G.st.pierce }, dps: Math.round(dps()), kills: G.kills, gates: G.gatesTaken, gateHits: G.gateHits, boss: G.boss && Math.round(G.boss.hp), bossMax: G.boss && G.boss.max, enemies: G.enemies.length, bullets: G.bullets.length, marks: G.marks.length, stage: G.stage + 1, coins: G.coinsTotal, army: Math.round(G.army), armyPeak: G.armyPeak, rallied: G.rallied, won: G.won, gun: GUNS[G.gun].name, veh: VEH[G.veh].name, allies: G.allies.length, evos: G.evos, lvl: G.lvl, fusions: G.fusions, types: JSON.stringify(G.build.types), pas: JSON.stringify(G.build.passives), log: G.log.slice(-20) }),
  };
  const heroY = () => G && G.hero.y ? G.hero.y : H * 0.8;
  const yMin = () => H * 0.52, yMax = () => H - 70 - E.safeBot;
  const rateNow = () => Math.min(40, G.st.rate * GUNS[G.gun].rate * (1 + 0.2 * (G.build.passives.rate || 0)));
  const gunDmg = () => G.st.dmg * (G.fx ? G.fx.gun : 1) * GUNS[G.gun].dmg;
  const dps = () => gunDmg() * (1 + (G.fx ? G.fx.burn * 2 : 0)) * rateNow() * (G.st.shots + G.allies.length * TEAM[G.team].dmg * TEAM[G.team].shots + G.army * ARMY_DMG);
  const statLine = () => 'DMG ' + Math.round(G.st.dmg) + ', ' + G.st.rate.toFixed(1) + '/s, ' + G.st.shots + ' shot' + (G.st.shots > 1 ? 's' : '') + (G.st.pierce ? ', pierce ' + G.st.pierce : '');
  const hpMul = t => 1 + t / 12 + Math.pow(t / 36, 2) + Math.pow(t / 55, 3);

  // ---------- spawning ----------
  function gateOpt(kind, n) {
    const K = KINDS[kind]; let v;
    const tier = Math.min(3, Math.floor(n / 4));
    if (kind === 'shots') v = E.pick(n < 2 ? [0, 1] : [-1, 0, 1]);
    else if (kind === 'ally') v = E.pick(n < 3 ? [0, 1] : [-1, 0, 1]);
    else if (kind === 'rate') v = E.pick([-20, -10, 0, 10, 15]);
    else if (kind === 'dmg') v = E.pick([-3, -1, 1, 3]) * (1 + tier);
    else if (kind === 'pierce') v = E.pick([-1, 0]);
    else if (kind === 'armyAdd') v = E.pick([-20, -10, 10, 20, 30]);
    else if (kind === 'armyMul') v = E.pick([1, 2, 2]);
    else v = E.pick([0.5, 0.7, 0.9, 1.1]);
    const step = kind === 'dmg' ? K.step * (1 + tier) : K.step;
    const cap = kind === 'dmg' ? 10 * (1 + tier) : K.cap;
    return { kind, v, step, cap, per: Math.round(K.per * (1 + n * 0.4)), hits: 0, bump: 0 };
  }
  function spawnRow() {
    const n = G.gateN++;
    let pool = n < 1 ? ['shots', 'rate', 'dmg'] : n < 5 ? ['shots', 'rate', 'dmg', 'ally', 'pierce'] : ['shots', 'rate', 'dmg', 'ally', 'pierce', 'mult'];
    { const open = pool.filter(k => !capOf(k)); if (open.length >= 2) pool.splice(0, pool.length, ...open); } // capped stats rarely roll, so ceilings push you to evolve
    const a = E.pick(pool); let b = E.pick(pool); let guard = 0; while (b === a && guard++ < 10) b = E.pick(pool);
    const row = { y: -GATE_H, L: gateOpt(a, n), R: gateOpt(b, n), used: false, side: null, n };
    if (G.army > 0 || G.rallied) { const ak = E.rnd() < .45 ? 'armyMul' : 'armyAdd', side = E.rnd() < .5 ? 'L' : 'R'; row[side] = gateOpt(ak, n); if (E.rnd() < .35) row[side === 'L' ? 'R' : 'L'] = gateOpt(ak === 'armyMul' ? 'armyAdd' : 'armyMul', n); }
    // sometimes one side is an open lane (no gate): a safe skip past a bad gate
    if (n >= 3 && !G.rallied && E.rnd() < 0.2) { if (E.rnd() < .5) row.L = null; else row.R = null; }
    G.rows.push(row);
  }
  function spawnEnemy(kind, x, y) {
    const m = hpMul(diff());
    const d = { grunt: { r: 17, hp: 16, sp: 40, dmg: 15, col: '#e8424f' }, runner: { r: 12, hp: 8, sp: 140, dmg: 10, col: '#ff7a3d' }, brute: { r: 30, hp: 160, sp: 18, dmg: 35, col: '#a3263a' },
      heli: { r: 24, hp: 90, sp: 0, dmg: 0, col: '#b8323f' }, mortar: { r: 18, hp: 60, sp: 0, dmg: 15, col: '#c0392b' }, apc: { r: 30, hp: 220, sp: 22, dmg: 35, col: '#8e1f2c' } }[kind];
    G.enemies.push({ kind, x, y, r: d.r, hp: d.hp * m * HARD[G.stage], max: d.hp * m * HARD[G.stage], sp: d.sp, dmg: d.dmg * (G.stage ? 1 + G.stage * 0.6 : 0.7), col: d.col, hitT: 0, vx: kind === 'heli' ? (x < W / 2 ? 90 : -90) : 0, fireT: E.rr(1, 2) });
  }
  function spawnWave() {
    const t = diff(), pat = E.rnd();
    const n = Math.min(7, 2 + Math.floor(t / 15));
    if (pat < 0.45) { // line across one half
      const left = E.rnd() < .5, x0 = left ? 40 : W / 2 + 30;
      for (let i = 0; i < Math.ceil(n / 2) + 1; i++) spawnEnemy('grunt', x0 + i * ((W / 2 - 70) / Math.max(1, Math.ceil(n / 2))), -30);
    } else if (pat < 0.75) { // column
      const x = E.rr(50, W - 50); for (let i = 0; i < n; i++) spawnEnemy('grunt', x, -30 - i * 42);
    } else { // runners
      for (let i = 0; i < Math.max(2, n - 2); i++) spawnEnemy('runner', E.rr(40, W - 40), -30 - i * 30);
    }
  }
  function addAlly() { if (G.allies.length < capT()) { const T = TEAM[G.team]; G.allies.push({ x: G.hero.x, y: heroY(), inv: 0, hp: T.hp, max: T.hp }); E.pop(G.hero.x, heroY() - 40, '+1 TEAM', '#7dd3ff', 26); } }
  function allySlot(i) { const sp = TEAM[G.team].sp, row = Math.floor(i / 4), j = i % 4, side = j % 2 ? 1 : -1, d = (j >> 1) + 1; return { dx: side * (VEH[G.veh].r - 6 + d * sp - row * sp / 2), dy: 16 + row * (sp + 8) }; }
  function allyHurt(j, d) {
    const g = G, a = g.allies[j]; if (!a) return; a.hp -= d; a.hitT = .15; E.sfx('hurt');
    if (a.hp <= 0) { E.burst(a.x, a.y, '#5f7d3a', 10); E.pop(a.x, a.y - 20, '−1 TEAM', '#ff8080', 22); g.allies.splice(j, 1); }
  }
  function spawnEvo(track) {
    const tier = track === 'gun' ? G.gun + 1 : track === 'team' ? G.team + 1 : G.veh + 1;
    if (tier > 4) return;
    const name = track === 'gun' ? GUNS[tier].name : track === 'team' ? TEAM[tier].name : VEH[tier].name, hp = 40 * Math.pow(hpMul(diff()), 1.3) * (1 + tier * .5);
    const x = E.rnd() < .5 ? W * .27 : W * .73;
    G.crates.push({ x, y: -50, w: 170, h: 76, hp, max: hp, evo: track, hitT: 0, sub: track === 'gun' ? 'DMG ' + GUNS[tier].capD + ' · RATE ' + GUNS[tier].capR + ' max' : track === 'team' ? 'TEAM: ' + GUNS[TEAM[tier].gun].name + (TEAM[tier].veh ? ' + ' + VEH[TEAM[tier].veh].name : '') + ' · HP ' + TEAM[tier].hp : 'SHOTS ' + VEH[tier].capS + ' · TEAM ' + VEH[tier].capT + ' max', reward: { label: 'EVOLVE: ' + name.toUpperCase(), apply: () => evolve(track) } });
  }
  // army formation: up to 160 dots in a block around the hero; each dot stands for army/dots soldiers
  function layoutArmy(hy) {
    const g = G, n = Math.min(160, Math.ceil(g.army)); g.armyPeak = Math.max(g.armyPeak, Math.round(g.army));
    if (n <= 0) { g.dots.length = 0; g.box = null; return; }
    const cols = Math.min(18, Math.max(4, Math.ceil(Math.sqrt(n * 2.2)))), rows = Math.ceil(n / cols), sp = 12;
    const bw = cols * sp, cx = Math.max(30 + bw / 2, Math.min(W - 30 - bw / 2, g.hero.x)), top = hy - 34;
    g.dots.length = 0;
    for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols, off = (r % 2) * sp / 2; g.dots.push({ x: cx - bw / 2 + c * sp + off + sp / 2, y: top + r * sp }); }
    g.box = { x0: cx - bw / 2 - 6, x1: cx + bw / 2 + 6, y0: top - 8, y1: top + rows * sp };
  }
  function armyLoss(n, x, y) { const g = G; if (g.army <= 0) return; g.army = Math.max(0, g.army - n); E.pop(x, y - 20, '−' + Math.round(n), '#ff8080', 22); E.burst(x, y, '#5f7d3a', 6); }
  const inBox = (x, y, r) => G.box && x > G.box.x0 - r && x < G.box.x1 + r && y > G.box.y0 - r && y < G.box.y1 + r;
  function spawnRally() {
    const hp = 30 * Math.pow(hpMul(diff()), 1.3), x = E.rnd() < .5 ? W * .27 : W * .73;
    G.crates.push({ x, y: -50, w: 170, h: 76, hp, max: hp, evo: 'army', hitT: 0, reward: { label: 'RALLY THE ARMY', apply: () => evolve('army') } });
  }
  function evolve(track) {
    const g = G, h = g.hero;
    if (track === 'army') {
      g.rallied = true; g.army = 40 + g.allies.length * 10; g.allies.length = 0; g.evos++;
      g.flash = .5; g.flashCol = 'rgba(120,200,90,1)'; g.shake = .3; E.sfx('fuse'); E.pop(W / 2, H * .45, 'ARMY ×' + g.army + '!', '#b8ff7a', 54);
      g.log.push('S4 ' + Math.round(g.sT) + 's RALLY army ' + g.army); return;
    }
    if (track === 'team') {
      g.team = Math.min(4, g.team + 1); const T = TEAM[g.team];
      for (const a of g.allies) { a.max = T.hp; a.hp = T.hp * .5; }
      g.evos++; g.flash = .45; g.flashCol = 'rgba(255,210,61,1)'; E.sfx('fuse');
      E.pop(W / 2, H * .45, T.name.toUpperCase() + '!', '#ffe14d', 48); E.pop(W / 2, H * .45 + 50, 'TEAM HP ' + T.hp + ' · ' + T.shots + ' SHOTS EACH (half HP now)', '#b8ff7a', 20);
      g.log.push('S' + (g.stage + 1) + ' ' + Math.round(g.sT) + 's EVOLVE ' + T.name); return;
    }
    if (track === 'gun') { g.gun = Math.min(4, g.gun + 1); g.st.dmg = Math.max(10, g.st.dmg * 0.8); g.st.rate = Math.max(3, g.st.rate * 0.9); }
    else { g.veh = Math.min(4, g.veh + 1); if (g.st.shots >= 3) g.st.shots--; const v = VEH[g.veh], gain = v.hp - h.max; h.max = v.hp; h.hp = Math.min(h.max, h.hp + gain); }
    g.evos++; g.flash = .45; g.flashCol = 'rgba(255,210,61,1)'; g.shake = .25; E.sfx('fuse');
    E.pop(W / 2, H * .45, (track === 'gun' ? GUNS[g.gun].name : VEH[g.veh].name).toUpperCase() + '!', '#ffe14d', 52);
    E.pop(W / 2, H * .45 + 50, track === 'gun' ? 'CEILING: DMG ' + capD() + ' · RATE ' + capR() : 'CEILING: SHOTS ' + capS() + ' · TEAM ' + capT(), '#b8ff7a', 24);
    g.log.push('S' + (g.stage + 1) + ' ' + Math.round(g.sT) + 's EVOLVE ' + (track === 'gun' ? GUNS[g.gun].name : VEH[g.veh].name));
  }
  function spawnBarricade() {
    const left = E.rnd() < .5, w = W / 2 - 30, hp = 90 * Math.pow(hpMul(diff()), 1.2);
    G.crates.push({ x: left ? W / 4 : W * .75, y: -40, w, h: 46, hp, max: hp, bar: 1, hitT: 0, reward: { label: 'BARRICADE', apply: () => {} } });
  }
  // ground strike warning: a ring that fills up; sx/sy is where the shell comes from (drawn as a falling bomb + dashed line)
  function mark(x, life, r, dmg, sx, sy, y) { dmg *= 1 + G.stage * 0.6; G.marks.push({ x: Math.max(30, Math.min(W - 30, x)), y: y === undefined ? heroY() + E.rr(-20, 20) : y, t: 0, life: life + 0.6, r, dmg, sx, sy }); E.sfx('move'); }
  function spawnCrate() {
    const rewards = [
      { label: '+30 HP', apply: () => { G.hero.hp = Math.min(G.hero.max, G.hero.hp + 30); } },
      { label: '+1 SHOT', apply: () => { G.st.shots = Math.min(capS(), G.st.shots + 1); } },
      { label: '+25% RATE', apply: () => { G.st.rate = Math.min(12, G.st.rate * 1.25); } },
      { label: '+2 TEAM', apply: () => { addAlly(); addAlly(); } },
    ];
    const r = E.pick(rewards), hp = 60 * hpMul(diff());
    G.crates.push({ x: E.rr(70, W - 70), y: -40, w: 64, h: 52, hp, max: hp, reward: r, hitT: 0 });
  }
  function spawnBoss() {
    const S = STAGES[G.stage], hp = S.hp, k = G.stage;
    const dims = [[230, 96], [200, 80], [180, 120], [W - 30, 130]][k];
    G.boss = { kind: k, name: S.boss, x: W / 2, y: -80, ty: E.safeTop + (k === 3 ? 330 : k === 0 ? 300 : 220), w: dims[0], h: dims[1], hp, max: hp, fireT: 2.2, spawnT: 4, markT: 3, hitT: 0, ph: 0, slit: 0, slitT: [0, 0, 0] };
    if (FIXED[k]) E.pop(W / 2, H * 0.42 + 56, 'HALT! Siege it!', '#ffe14d', 30);
    G.rows.length = 0; G.crates.length = 0; E.sfx('boom'); G.shake = .4; E.pop(W / 2, H * 0.42, S.boss + '!', '#ff6b6b', k === 3 ? 46 : 56);
  }
  // ---------- stage flow ----------
  function stageClear() {
    const g = G; g.log.push('S' + (g.stage + 1) + ' clear boss ' + Math.round(g.sT2 || 0) + 's t=' + Math.round(E.t) + ' hp=' + Math.round(g.hero.hp) + ' dps=' + Math.round(dps()));
    if (g.stage >= STAGES.length - 1) { E.endRun(true, 'The Fortress Gate has fallen'); return; }
    openShop(shopOffers());
  }
  function shopOffers() {
    const g = G, pool = [
      { label: '+2 TEAM', sub: 'Two squadmates join', cost: 15, ok: () => g.allies.length < capT(), buy: () => { addAlly(); addAlly(); } },
      { label: 'Field repair', sub: 'Restore 60% HP, heal the team', cost: 12, ok: () => g.hero.hp < g.hero.max, buy: () => { g.hero.hp = Math.min(g.hero.max, g.hero.hp + g.hero.max * .6); for (const a of g.allies) a.hp = a.max; } },
      { label: '+1 SHOT', sub: 'One more bullet per volley', cost: 25, ok: () => g.st.shots < capS(), buy: () => { g.st.shots++; } },
      { label: '+30% FIRE RATE', sub: 'Up to your gun ceiling', cost: 20, ok: () => g.st.rate < capR(), buy: () => { g.st.rate = Math.min(12, g.st.rate * 1.3); } },
      { label: '+30% DAMAGE', sub: 'Up to your gun ceiling', cost: 20, ok: () => g.st.dmg < capD(), buy: () => { g.st.dmg *= 1.3; } },
      { label: 'Evolve gun now', sub: 'Higher damage and rate ceiling, damage dips now', cost: 45, ok: () => g.gun < 4, buy: () => evolve('gun') },
      { label: 'Evolve ride now', sub: 'Higher shots and team ceiling, lose 1 shot now', cost: 45, ok: () => g.veh < 4, buy: () => evolve('veh') },
      { label: 'Evolve team now', sub: 'Tougher teammates with more shots', cost: 40, ok: () => g.team < 4 && g.allies.length > 0, buy: () => evolve('team') },
    ].filter(o => o.ok());
    for (const o of pool) o.cost = Math.round(o.cost * (1 + g.stage * 0.5));
    const out = []; while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(E.rnd() * pool.length), 1)[0]);
    return out;
  }
  function openShop(offers) {
    const g = G, next = STAGES[g.stage + 1];
    if (E.test.autopick) {
      for (const o of offers.slice().sort((a, b) => b.cost - a.cost)) if (g.coins >= o.cost) { g.coins -= o.cost; o.buy(); g.log.push('shop ' + o.label); }
      nextStage(); return;
    }
    E.openMenu({ title: 'SUPPLY STOP', sub: 'Coins: ' + g.coins + '. Next: Stage ' + (g.stage + 2) + ', ' + next.name + '.', confirmTouch: true, confirmLabel: 'TAP AGAIN TO BUY', itemH: 80,
      items: offers.map((o, i) => ({ label: o.label + '   ● ' + o.cost, sub: g.coins >= o.cost ? o.sub : 'Need ' + (o.cost - g.coins) + ' more coins', col: g.coins >= o.cost ? '#ffd23d' : '#555b7a', disabled: g.coins < o.cost,
        act: () => { g.coins -= o.cost; o.buy(); E.sfx('gateGood'); offers.splice(i, 1); openShop(offers); } }))
        .concat([{ label: 'March on to Stage ' + (g.stage + 2), sub: next.news, key: 'C', col: '#5dff8f', act: () => nextStage() }]) });
  }
  function nextStage() {
    const g = G; g.stage++; g.sT = 0; g.evoI = 0; g.won = false; g.boss = null; g.endT = 0; g.scr = SCROLL;
    g.rows.length = 0; g.enemies.length = 0; g.crates.length = 0; g.orbs.length = 0; g.marks.length = 0; g.shells.length = 0; g.bullets.length = 0;
    g.rallyT = 0; g.gateT = 2.5; g.waveT = 1.5; g.bruteT = 14; g.crateT = 20; g.heliT = 6; g.mortarT = 8; g.barT = 7; g.banner = 3.5;
  }

  // ---------- update ----------
  function update(dt) {
    const g = G, h = g.hero; H = E.H;
    const hy = heroY();
    const siege = g.boss && FIXED[g.boss.kind];
    g.scr = (g.scr == null ? SCROLL : g.scr) + ((siege ? 0 : SCROLL) - (g.scr == null ? SCROLL : g.scr)) * Math.min(1, dt * 1.5);
    const SCR = g.scr;
    g.stripes = (g.stripes + SCR * dt) % 80; g.scroll = ((g.scroll || 0) + SCR * dt) % 192;
    if (g.tip > 0) g.tip -= dt; if (g.banner > 0) g.banner -= dt;
    if (!g.boss) { g.sT += dt; g.sT2 = 0; } else if (!g.won) g.sT2 = (g.sT2 || 0) + dt;
    // move (horizontal only)
    const V = VEH[g.veh]; h.x = Math.max(V.r + 6, Math.min(W - V.r - 6, h.x + E.input.ax * V.spd * dt));
    if (!h.y) h.y = H * 0.8; h.y = Math.max(yMin(), Math.min(yMax(), h.y + E.input.ay * V.spd * 0.75 * dt));
    layoutArmy(hy); clampStats();
    for (let i = 0; i < g.allies.length; i++) { const a = g.allies[i], sl = allySlot(i); a.x += (h.x + sl.dx - a.x) * Math.min(1, dt * 10); a.y = hy + sl.dy; if (a.inv > 0) a.inv -= dt; if (a.hitT > 0) a.hitT -= dt; }
    if (h.inv > 0) h.inv -= dt; if (h.flash > 0) h.flash -= dt;
    // fire
    h.fireCd -= dt; g.fx = fx(); const F = g.fx;
    let guard = 0;
    while (h.fireCd <= 0 && guard++ < 4) {
      h.fireCd += 1 / rateNow();
      const n = g.st.shots, gap = Math.min(16, 90 / n), GN = GUNS[g.gun], dm = gunDmg(), pc = g.st.pierce + F.pierce + GN.pierce;
      const jit = g.gun === 2 ? 0.05 : 0;
      for (let i = 0; i < n; i++) {
        const o = i - (n - 1) / 2, ang = o * 0.035 + (jit ? E.rr(-jit, jit) : 0);
        g.bullets.push({ x: h.x + o * gap, y: hy - 26, vx: Math.sin(ang) * 900, vy: -Math.cos(ang) * 900, dmg: dm, pierce: pc, hitSet: null });
      }
      // each teammate fires one shot per volley at half damage
      { const T = TEAM[g.team]; for (const a of g.allies) for (let q = 0; q < T.shots; q++) g.bullets.push({ x: a.x + (q - (T.shots - 1) / 2) * 7, y: a.y - 16, vx: 0, vy: -900, dmg: dm * T.dmg, pierce: pc, hitSet: null }); }
      if (g.army > 0 && g.dots.length) { const kk = Math.min(24, Math.ceil(g.army / 6)); for (let i = 0; i < kk; i++) { const d = g.dots[Math.floor(E.rnd() * g.dots.length)]; g.bullets.push({ x: d.x, y: d.y - 8, vx: 0, vy: -900, dmg: dm * ARMY_DMG * g.army / kk, pierce: pc, hitSet: null, army: 1 }); } }
      h.flash = 0.05; E.sfx('shoot');
    }
    // vehicle weapons: jeep/tank turret auto-aims, tank cannon lobs splash shells
    if (V.turret && (g.turretT -= dt) <= 0) {
      const t = g.boss || g.enemies.filter(e => e.y < hy - 30 && e.y > 0).sort((a, b) => Math.hypot(a.x - h.x, a.y - hy) - Math.hypot(b.x - h.x, b.y - hy))[0];
      if (t) { g.turretT = 0.25; const d = Math.hypot(t.x - h.x, t.y - hy) || 1; g.bullets.push({ x: h.x, y: hy - 10, vx: (t.x - h.x) / d * 900, vy: (t.y - hy) / d * 900, dmg: gunDmg() * .6, pierce: 0, hitSet: null, tur: 1 }); }
    }
    if (V.cannon && (g.cannonT -= dt) <= 0) {
      const t = g.boss || g.enemies.filter(e => e.y < hy - 60 && e.y > 0).sort((a, b) => b.max - a.max)[0];
      if (t) { g.cannonT = 1.3; g.shells.push({ x: h.x, y: hy - 30, tx: t.x, ty: t.y + 30, t: 0, life: .5, dmg: gunDmg() * 6 }); E.sfx('flip'); }
    }
    for (let i = g.shells.length - 1; i >= 0; i--) {
      const sh = g.shells[i]; sh.t += dt; if (sh.t < sh.life) continue;
      g.shells.splice(i, 1); E.burst(sh.tx, sh.ty, '#ffb03d', 18); E.sfx('boom');
      for (const e of g.enemies) if (Math.hypot(e.x - sh.tx, e.y - sh.ty) < 80 + e.r) { e.hp -= sh.dmg; e.hitT = .08; }
      if (g.boss && Math.abs(g.boss.x - sh.tx) < g.boss.w / 2 + 40) g.boss.hp -= sh.dmg;
    }
    // spawns
    if (!g.boss) {
      const st = g.sT, k = g.stage;
      if (k === 3 && !g.rallied && st >= 3 && (g.rallyT -= dt) <= 0 && st < MARCH - 10) { spawnRally(); g.rallyT = 14; }
      if (g.evoI < EVO_AT.length && st >= EVO_AT[g.evoI][0]) { g.evoI++; const tr = [['gun', g.gun], ['veh', g.veh]]; if (g.allies.length && g.team < 4) tr.push(['team', g.team - .5]); const open = tr.filter(t => t[1] < 4).sort((a, b) => a[1] - b[1]); if (open.length) spawnEvo(open[0][0]); }
      if (st >= MARCH) spawnBoss();
      if ((g.gateT -= dt) <= 0 && st < MARCH - 6) { spawnRow(); g.gateT = 6; }
      if ((g.waveT -= dt) <= 0) { spawnWave(); g.waveT = Math.max(k >= 2 ? 1.1 : 1.5, 2.7 - diff() / 60) * (k >= 2 ? .8 : 1); }
      if (diff() > 20 && (g.bruteT -= dt) <= 0) { spawnEnemy(k >= 2 && E.rnd() < .5 ? 'apc' : 'brute', E.rr(60, W - 60), -40); g.bruteT = Math.max(6, 13 - diff() / 15); }
      if ((g.crateT -= dt) <= 0 && st < MARCH - 8) { spawnCrate(); g.crateT = 24; }
      if (k >= 1 && st < MARCH - 3 && ((g.heliT = (g.heliT === undefined ? 6 : g.heliT) - dt) <= 0)) { spawnEnemy('heli', E.rnd() < .5 ? 40 : W - 40, -30); g.heliT = k >= 2 ? 6.5 : 10; }
      if (k >= 2 && st < MARCH - 3 && ((g.mortarT = (g.mortarT === undefined ? 8 : g.mortarT) - dt) <= 0)) { spawnEnemy('mortar', E.rnd() < .5 ? 34 : W - 34, -30); g.mortarT = k >= 3 ? 5.5 : 6.5; }
      if (k >= 3 && st < MARCH - 6 && ((g.barT = (g.barT === undefined ? 7 : g.barT) - dt) <= 0)) { spawnBarricade(); g.barT = 9; }
    }
    if (g.stress) { while (g.enemies.length < 120) spawnEnemy(E.pick(['grunt', 'runner', 'brute']), E.rr(30, W - 30), E.rr(-400, 0)); }
    // bullets
    for (let i = g.bullets.length - 1; i >= 0; i--) {
      const b = g.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > W + 20) { g.bullets.splice(i, 1); continue; }
      let dead = false;
      // gates: a bullet charges the gate it flies through (once per gate) and keeps going
      for (const r of g.rows) {
        if (r.used || b.gr === r || b.y > r.y + GATE_H / 2 || b.y < r.y - GATE_H / 2) continue;
        const side = b.x < W / 2 ? 'L' : 'R', o = r[side];
        if (!o) continue;
        o.hits++; g.gateHits++; o.bump = 0.08;
        const per = Math.max(1, Math.round(o.per / (1 + 0.25 * (g.build.passives.gates || 0))));
        if (o.hits >= per) {
          o.hits = 0;
          const nv = o.kind === 'mult' ? Math.round((o.v + o.step) * 10) / 10 : o.v + o.step;
          if (o.v < o.cap) { o.v = Math.min(o.cap, nv); E.blip(8 + Math.min(20, Math.round(o.v / o.step))); }
        }
        b.gr = r; break;
      }
      if (dead) { g.bullets.splice(i, 1); continue; }
      // crates
      for (const c of g.crates) {
        if (Math.abs(b.x - c.x) < c.w / 2 && Math.abs(b.y - c.y) < c.h / 2) { c.hp -= b.dmg; c.hitT = .06; dead = true; break; }
      }
      if (dead) { g.bullets.splice(i, 1); continue; }
      // boss
      const bs = g.boss;
      if (bs && Math.abs(b.x - bs.x) < bs.w / 2 && Math.abs(b.y - bs.y) < bs.h / 2) { bs.hp -= b.dmg * (1 + F.burn); bs.hitT = .05; if (F.boom) E.burst(b.x, b.y, '#ffd23d', 2); g.bullets.splice(i, 1); E.sfx('hit'); continue; }
      // enemies
      for (const e of g.enemies) {
        if (e.hp <= 0) continue;
        const dx = b.x - e.x, dy = b.y - e.y;
        if (dx * dx + dy * dy < (e.r + 5) * (e.r + 5)) {
          if (b.hitSet && b.hitSet.includes(e)) continue;
          e.hp -= b.dmg; e.hitT = .06; E.sfx('hit'); applyFx(e, b, F);
          if (b.pierce > 0) { b.pierce--; (b.hitSet || (b.hitSet = [])).push(e); }
          else { dead = true; break; }
        }
      }
      if (dead) g.bullets.splice(i, 1);
    }
    // enemies
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burn * dt; }
      if (e.slowT > 0) e.slowT -= dt;
      if (e.hp <= 0) { g.kills++; E.burst(e.x, e.y, e.col, e.kind === 'brute' ? 16 : 7); E.sfx('kill'); const big = e.kind === 'brute' || e.kind === 'apc' || e.kind === 'heli'; dropGems(e.x, e.y, big ? 5 : 1); dropCoins(e.x, e.y, big ? 2 : E.rnd() < .15 ? 1 : 0);
        if (e.kind === 'apc') for (let j = 0; j < 3; j++) spawnEnemy('grunt', e.x + (j - 1) * 30, e.y);
        g.enemies.splice(i, 1); continue; }
      const slow = e.slowT > 0 ? 1 - e.slowAmt : 1;
      if (e.kind === 'heli') {
        e.y += 28 * dt; e.x += e.vx * slow * dt; if (e.x < 40 || e.x > W - 40) e.vx = -e.vx;
        if (e.y > 60 && (e.fireT -= dt) <= 0) { e.fireT = 2.2; mark(h.x + E.rr(-30, 30), 1.1, 46, 18, e.x, e.y); }
        if (e.hitT > 0) e.hitT -= dt; if (e.y > hy - 60) e.y = hy - 60;
        continue;
      }
      if (e.kind === 'mortar') {
        e.y += SCR * dt;
        if (e.y > 80 && e.y < hy - 80 && (e.fireT -= dt) <= 0) { e.fireT = 2.6; mark(h.x + E.rr(-40, 40), 1.3, 52, 20, e.x, e.y); E.sfx('flip'); }
      } else
      e.y += (SCR * 0.5 + e.sp * slow) * dt;
      if (e.kind === 'runner' && e.y < hy - 60) e.x += Math.sign(h.x - e.x) * Math.min(Math.abs(h.x - e.x), 70 * dt);
      if (e.hitT > 0) e.hitT -= dt;
      if (g.army > 0 && inBox(e.x, e.y, e.r) && !(Math.abs(e.y - hy) < e.r + V.r && Math.abs(e.x - h.x) < e.r + V.r && e.y > hy)) { armyLoss({ grunt: 3, runner: 2, brute: 8, apc: 10, mortar: 3 }[e.kind] || 3, e.x, e.y); g.kills++; dropGems(e.x, e.y, 1); g.enemies.splice(i, 1); continue; }
      let ai = -1; for (let j = 0; j < g.allies.length; j++) { const a = g.allies[j]; if (Math.abs(e.y - a.y) < e.r + 10 + g.team * 2 && Math.abs(e.x - a.x) < e.r + 10 + g.team * 2) { ai = j; break; } }
      if (ai >= 0) { const a = g.allies[ai]; E.burst(e.x, e.y, '#fff', 6); allyHurt(ai, e.dmg); if (e.hp > 0) { g.kills++; dropGems(e.x, e.y, 1); } g.enemies.splice(i, 1); continue; }
      if (Math.abs(e.y - hy) < e.r + V.r && Math.abs(e.x - h.x) < e.r + V.r) { hurt(e.dmg * V.take); E.burst(e.x, e.y, '#fff', 8); g.kills++; dropGems(e.x, e.y, 1); g.enemies.splice(i, 1); continue; }
      if (e.y > H + 40) g.enemies.splice(i, 1);
    }
    // crates
    for (let i = g.crates.length - 1; i >= 0; i--) {
      const c = g.crates[i]; c.y += SCR * dt; if (c.hitT > 0) c.hitT -= dt;
      if (c.bar && c.hp > 0 && c.y > hy - 6) {
        if (Math.abs(h.x - c.x) < c.w / 2 + V.r) { hurt(30 * V.take); E.burst(h.x, hy, '#ff4d4d', 14); }
        for (let j = g.allies.length - 1; j >= 0; j--) if (Math.abs(g.allies[j].x - c.x) < c.w / 2) allyHurt(j, 30 * (1 + g.stage * .4));
        if (g.army > 0 && g.box) { const ov = Math.max(0, Math.min(g.box.x1, c.x + c.w / 2) - Math.max(g.box.x0, c.x - c.w / 2)) / (g.box.x1 - g.box.x0); if (ov > 0) armyLoss(Math.ceil(g.army * 0.35 * ov), c.x, hy); }
        g.crates.splice(i, 1); continue;
      }
      if (c.hp <= 0) { c.reward.apply(); dropGems(c.x, c.y, 3); dropCoins(c.x, c.y, 2); if (!c.evo && !c.bar) E.pop(c.x, c.y, c.reward.label, '#7dff9a', 34); E.burst(c.x, c.y, '#ffd23d', 16); E.sfx('gateGood'); g.log.push(Math.round(E.t) + 's crate ' + c.reward.label); g.crates.splice(i, 1); continue; }
      if (c.y > H + 60) g.crates.splice(i, 1);
    }
    // gate rows
    for (let i = g.rows.length - 1; i >= 0; i--) {
      const r = g.rows[i]; r.y += SCR * dt;
      for (const s of ['L', 'R']) if (r[s] && r[s].bump > 0) r[s].bump -= dt;
      if (!r.used && r.y > hy) {
        r.used = true; r.side = h.x < W / 2 ? 'L' : 'R';
        const o = r[r.side];
        if (o) takeGate(o);
      }
      if (r.y > H + 80) g.rows.splice(i, 1);
    }
    // warning circles (bombs, mortar shells)
    for (let i = g.marks.length - 1; i >= 0; i--) {
      const m = g.marks[i]; m.t += dt; if (m.t < m.life) continue;
      g.marks.splice(i, 1); E.burst(m.x, m.y, '#ff8a3d', 14); E.sfx('boom');
      const md = Math.hypot(h.x - m.x, hy - m.y);
      if (md < m.r + V.r * .5 && !V.fly) hurt(m.dmg * V.take);
      else if (V.fly && md < m.r * .6) hurt(m.dmg * V.take * .5);
      if (g.army > 0 && g.box && m.x + m.r > g.box.x0 && m.x - m.r < g.box.x1 && m.y + m.r > g.box.y0 && m.y - m.r < g.box.y1) armyLoss(Math.ceil(g.army * 0.1) + 2, m.x, m.y);
      for (let j = g.allies.length - 1; j >= 0; j--) if (Math.hypot(g.allies[j].x - m.x, g.allies[j].y - m.y) < m.r + 8) allyHurt(j, m.dmg);
    }
    // boss
    const bs = g.boss;
    if (bs) {
      bs.ph += dt; if (bs.hitT > 0) bs.hitT -= dt;
      bs.y += (bs.ty - bs.y) * Math.min(1, dt * 2);
      const angry = bs.hp < bs.max / 2;
      for (let i = 0; i < 3; i++) if (bs.slitT[i] > 0) bs.slitT[i] -= dt;
      if (FIXED[bs.kind]) bs.x = W / 2;
      else bs.x = W / 2 + Math.sin(bs.ph * (bs.kind === 1 ? 1.1 : bs.kind === 2 ? 0.45 : 0.7)) * (W / 2 - bs.w / 2 - 12);
      if ((bs.fireT -= dt) <= 0) {
        bs.fireT = angry ? 1.5 : 2.1;
        const n = angry ? 7 : 5;
        const srcs = bs.kind === 3 ? [W * .18, W * .82] : [bs.x];
        if (bs.kind === 0) { // bunker: aimed fans from one of three fixed gun slits, in turn
          const si = bs.slit++ % 3, sx = bs.x + (si - 1) * 72, sy = bs.y + bs.h / 2 - 14, base = Math.atan2(hy - sy, h.x - sx), m = angry ? 4 : 3;
          for (let i = 0; i < m; i++) { const a = base + (i - (m - 1) / 2) * 0.2; g.orbs.push({ x: sx, y: sy, vx: Math.cos(a) * 185, vy: Math.sin(a) * 185 }); }
          bs.slitT[si] = .25; bs.fireT = angry ? 1.3 : 1.8;
        } else if (bs.kind === 1) { for (let i = 0; i < (angry ? 5 : 3); i++) { const dx = h.x - bs.x, dy = hy - bs.y, d = Math.hypot(dx, dy), sp = 240 + i * 30; g.orbs.push({ x: bs.x, y: bs.y + bs.h / 2, vx: dx / d * sp, vy: dy / d * sp }); } bs.fireT = angry ? 1.1 : 1.6; }
        else for (const sx of srcs) for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.22; g.orbs.push({ x: sx, y: bs.y + bs.h / 2, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200 }); }
        E.sfx('bump');
      }
      if ((bs.kind === 1 || bs.kind >= 2) && (bs.markT -= dt) <= 0) { bs.markT = bs.kind === 2 ? 2.4 : 3.2; const m = bs.kind === 2 ? 3 : bs.kind === 3 ? 2 : 1; for (let i = 0; i < m; i++) mark(h.x + (i - (m - 1) / 2) * 110 + E.rr(-20, 20), 1.3, 50, 22); }
      if ((bs.spawnT -= dt) <= 0) { bs.spawnT = 5; for (let i = 0; i < 3; i++) spawnEnemy(i === 1 ? 'runner' : 'grunt', bs.x + (i - 1) * (bs.kind === 0 ? 22 : 60), bs.y + bs.h / 2 + 10); }
      if (bs.hp <= 0 && !g.won) { g.won = true; E.burst(bs.x, bs.y, '#ff4d4d', 60); E.sfx('boom'); g.shake = .6; g.endT = 1.2; dropCoins(bs.x, bs.y, 0); g.coins += 15; g.coinsTotal += 15; E.pop(W / 2, H * .5, '+15 coins', '#ffd23d', 34); }
    }
    // clouds (steam)
    for (let i = g.clouds.length - 1; i >= 0; i--) {
      const c = g.clouds[i]; c.t += dt; c.y += SCR * 0.5 * dt;
      if (c.t > c.life) { g.clouds.splice(i, 1); continue; }
      for (const e of g.enemies) if (Math.hypot(e.x - c.x, e.y - c.y) < c.r + e.r) { e.hp -= c.dps * dt; e.slowT = Math.max(e.slowT || 0, .4); e.slowAmt = Math.max(e.slowAmt || 0, .5); }
    }
    // XP gems: fall with the road, pulled in when close to the hero
    const mag = 150 * (1 + 0.6 * (g.build.passives.magnet || 0));
    for (let i = g.gems.length - 1; i >= 0; i--) {
      const q = g.gems[i], dx = h.x - q.x, dy = hy - q.y, d = Math.hypot(dx, dy);
      if (g.won) q.pull = true;
      if (d < mag || q.pull) { q.pull = true; const sp = 700 * dt / Math.max(1, d); q.x += dx * Math.min(1, sp); q.y += dy * Math.min(1, sp); }
      else { q.y += SCR * dt; q.x += q.vx * dt; q.vx *= .95; }
      if (d < 24) { g.gems.splice(i, 1); if (q.coin) { g.coins++; g.coinsTotal++; } else g.xp += q.v; E.sfx('gem'); continue; }
      if (q.y > H + 20) g.gems.splice(i, 1);
    }
    if (g.xp >= g.next && !g.won && E.scene === 'play' && !E.menu) {
      g.xp -= g.next; g.lvl++; g.next += 3;
      E.levelUp(g.build, o => {
        if (o.kind === 'fuse') { g.fusions++; g.flash = .4; g.flashCol = 'rgba(200,120,255,1)'; E.sfx('fuse'); E.pop(W / 2, H * .45, 'FUSION: ' + E.TYPES[o.k].name.toUpperCase() + '!', '#e0b0ff', 44); }
        if (o.kind === 'heal') { g.hero.hp = Math.min(g.hero.max, g.hero.hp + 30); }
        g.log.push(Math.round(E.t) + 's L' + g.lvl + ' ' + o.kind + ':' + (o.k || ''));
      }, { fusionCards: true });
      if (E.menu) return;
    }
    for (let i = g.orbs.length - 1; i >= 0; i--) {
      const o = g.orbs[i]; o.x += o.vx * dt; o.y += o.vy * dt;
      if (Math.hypot(o.x - h.x, o.y - hy) < V.r + 8) { hurt(12 * V.take); g.orbs.splice(i, 1); continue; }
      if (g.army > 0 && inBox(o.x, o.y, 6)) { armyLoss(2, o.x, o.y); g.orbs.splice(i, 1); continue; }
      { let hit = -1; for (let j = 0; j < g.allies.length; j++) if (Math.hypot(o.x - g.allies[j].x, o.y - g.allies[j].y) < 16) { hit = j; break; } if (hit >= 0) { allyHurt(hit, 12 * (1 + g.stage * .4)); g.orbs.splice(i, 1); continue; } }
      if (o.y > H + 20 || o.x < -20 || o.x > W + 20) g.orbs.splice(i, 1);
    }
    if (g.won) { g.boss.hp = 0; g.orbs.length = 0; g.enemies.length = 0; g.marks.length = 0; if ((g.endT -= dt) <= 0 && E.scene === 'play' && !E.menu) { g.endT = 99; stageClear(); } }
    if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt;
    if (g.bullets.length > 600) g.bullets.splice(0, g.bullets.length - 600);
  }
  function applyFx(e, b, F) {
    if (F.burn) { e.burn = Math.max(e.burn || 0, b.dmg * F.burn); e.burnT = 2; }
    if (F.slow) { e.slowAmt = Math.max(e.slowT > 0 ? e.slowAmt : 0, F.slow); e.slowT = 1.5; }
    if (F.boom) { for (const o of G.enemies) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 60) { o.hp -= b.dmg * .5; o.hitT = .06; } E.burst(e.x, e.y, '#ffd23d', 5); }
    if (F.cloud && G.clouds.length < 25 && E.rnd() < .35) G.clouds.push({ x: e.x, y: e.y, r: 46, t: 0, life: 1.2, dps: b.dmg * 1.5 });
  }
  function dropCoins(x, y, n) { for (let i = 0; i < n; i++) G.gems.push({ x: x + E.rr(-14, 14), y: y + E.rr(-14, 14), vx: E.rr(-80, 80), v: 0, coin: 1 }); }
  function dropGems(x, y, n) { for (let i = 0; i < n; i++) G.gems.push({ x: x + E.rr(-10, 10), y: y + E.rr(-10, 10), vx: E.rr(-60, 60), v: 1 }); }
  function hurt(d) {
    const g = G, h = g.hero; if (h.inv > 0 || g.won) return;
    d *= 1 - 0.25 * (g.build.passives.armor || 0);
    h.hp -= d; h.inv = 0.5; g.flash = .25; g.flashCol = null; g.shake = .2; E.sfx('hurt');
    if (h.hp <= 0) { h.hp = 0; E.endRun(false, 'The hero fell in stage ' + (g.stage + 1) + ', ' + STAGES[g.stage].name); }
  }
  function takeGate(o) {
    const g = G, s = g.st, K = KINDS[o.kind]; const before = statLine();
    if (o.kind === 'shots') s.shots = Math.max(1, Math.min(capS(), s.shots + o.v));
    else if (o.kind === 'rate') s.rate = Math.max(1, Math.min(12, s.rate * (1 + o.v / 100)));
    else if (o.kind === 'dmg') s.dmg = Math.max(1, s.dmg + o.v);
    else if (o.kind === 'ally') { if (o.v > 0) for (let i = 0; i < o.v; i++) addAlly(); else for (let i = 0; i < -o.v && g.allies.length; i++) g.allies.pop(); }
    else if (o.kind === 'armyAdd') g.army = Math.min(MAX_ARMY, Math.max(0, g.army + o.v));
    else if (o.kind === 'armyMul') g.army = Math.min(MAX_ARMY, g.army * o.v);
    else if (o.kind === 'pierce') s.pierce = Math.max(0, Math.min(4, s.pierce + o.v));
    else s.dmg = Math.max(1, s.dmg * o.v);
    const good = K.good(o.v), neutral = KINDS[o.kind].mul ? Math.abs(o.v - 1) < .001 : o.v === 0;
    g.gatesTaken++;
    E.pop(g.hero.x, heroY() - 70, K.name + ' ' + K.fmt(o.v), neutral ? '#ccd' : good ? '#7dd3ff' : '#ff8080', 32);
    E.sfx(good || neutral ? 'gateGood' : 'gateBad');
    if (!good && !neutral) { g.flash = .3; g.flashCol = 'rgba(255,60,60,1)'; } else { g.flash = .2; g.flashCol = 'rgba(80,170,255,1)'; }
    g.log.push(Math.round(E.t) + 's ' + K.name + ' ' + K.fmt(o.v) + ' (' + before + ' -> ' + statLine() + ')');
  }

  // ---------- bot (tests): pick the better gate and stand under it early so you shoot it up ----------
  function bot() {
    const g = G, h = g.hero, hy = heroY(); let tx = h.x;
    const row = g.rows.filter(r => !r.used && r.y < hy - 10).sort((a, b) => b.y - a.y)[0];
    const score = o => o ? (capOf(o.kind) && KINDS[o.kind].good(o.v) ? 0 : KINDS[o.kind].util(o.v)) + 15 : 0;
    const want = k => k === 'army' || (k === 'gun' ? g.st.dmg >= capD() * .7 || g.st.rate >= capR() * .85 : g.st.shots >= capS());
    const evo = g.crates.filter(c => c.evo && want(c.evo) && c.y < hy - 80).sort((a, b) => b.y - a.y)[0];
    if (evo && (!row || row.y < evo.y || hy - row.y > 650)) tx = evo.x;
    else if (row && hy - row.y < 650) tx = score(row.L) >= score(row.R) ? W * 0.25 : W * 0.75;
    else {
      const tgt = g.boss ? g.boss : g.enemies.filter(e => e.y < hy - 40).sort((a, b) => b.y - a.y)[0];
      if (tgt) tx = tgt.x;
    }
    if (!(row && hy - row.y < 650)) { const q = g.gems.filter(q => !q.pull && q.y < hy && q.y > hy - 300).sort((a, b) => b.y - a.y)[0]; if (q && !g.boss && !g.enemies.some(e => e.y < hy - 40 && e.y > 0)) tx = q.x; }
    // dodge whatever is about to hit
    for (const e of g.enemies) { const dy = hy - e.y; if (dy > 0 && dy < 110 && Math.abs(e.x - h.x) < e.r + VEH[g.veh].r + 8) tx = e.x < h.x ? e.x + e.r + 50 : e.x - e.r - 50; }
    for (const o of g.orbs) { const dy = hy - o.y; if (dy > 0 && dy < 160 && Math.abs(o.x + o.vx * dy / Math.max(1, o.vy) - h.x) < 34) tx = h.x + (o.x < h.x ? 70 : -70); }
    for (const c of g.crates) if (c.bar && c.y < hy && c.y > hy - 200 && c.hp > 0 && Math.abs(h.x - c.x) < c.w / 2 + 20) tx = c.x < W / 2 ? W * .75 : W * .25;
    for (const m of g.marks) if (Math.abs(tx - m.x) < m.r + 30) tx = m.x + (h.x < m.x ? -(m.r + 40) : m.r + 40);
    if (tx < 30) tx = 30 + 2 * 60; if (tx > W - 30) tx = W - 30 - 120;
    tx = Math.max(30, Math.min(W - 30, tx));
    let ty = H * 0.8; for (const m of g.marks) if (Math.abs(h.x - m.x) < m.r + 30 && Math.abs(hy - m.y) < m.r + 30) ty = m.y < hy ? m.y + m.r + 50 : m.y - m.r - 50;
    ty = Math.max(yMin(), Math.min(yMax(), ty));
    return { x: Math.max(-1, Math.min(1, (tx - h.x) / 40)), y: Math.max(-1, Math.min(1, (ty - hy) / 40)) };
  }

  // ---------- sprites (Gemini clay art, see src/sprites.js; shapes are the fallback while loading or where art is missing) ----------
  const SPR = {};
  if (typeof SPRITE_DATA !== 'undefined') for (const k in SPRITE_DATA) { const im = new Image(); im.src = SPRITE_DATA[k]; SPR[k] = im; }
  const sprOk = k => { const im = SPR[k]; return !!(im && im.complete && im.naturalWidth); };
  function spr(ctx, k, x, y, h) { const im = SPR[k]; const w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); }
  let redHeli = null; // enemy helicopter: the green heli tinted red once, on first use
  function enemyHeli() {
    if (redHeli || !sprOk('heli_s')) return redHeli;
    const im = SPR.heli_s, c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.filter = 'brightness(1.45)'; x.drawImage(im, 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'color'; x.fillStyle = '#d8483e'; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); return (redHeli = c);
  }
  function bar3(ctx, im, x, cy, w, h) { // 3-slice: keep the round posts, stretch the middle of the bar
    const iw = im.naturalWidth, ih = im.naturalHeight, cap = Math.round(iw * .2), dc = cap * h / ih, y = cy - h / 2;
    ctx.drawImage(im, 0, 0, cap, ih, x, y, dc, h); ctx.drawImage(im, cap, 0, iw - 2 * cap, ih, x + dc, y, w - 2 * dc, h); ctx.drawImage(im, iw - cap, 0, cap, ih, x + w - dc, y, dc, h);
  }
  function drawGround(ctx, g) { // clay tiles: grass outside, sand road (dirt in Badlands), wavy edges at the road sides
    const T = 192, off = g.scroll || 0, road = SPR[g.stage === 2 ? 'tile_dirt' : 'tile_road'];
    for (let y = -T + off; y < H; y += T) {
      for (let x = 0; x < W; x += T) ctx.drawImage(SPR.tile_grass, x, y, T, T);
      for (let x = 22; x < W - 22; x += T) ctx.drawImage(road, 0, 0, 256 * Math.min(1, (W - 22 - x) / T), 256, x, y, Math.min(T, W - 22 - x), T);
      ctx.drawImage(SPR.tile_edge, 64, 0, 192, 256, W - 22 - T * .2, y, T * .75, T); // road half on the left, grass half on the right
      ctx.save(); ctx.translate(22 + T * .2, 0); ctx.scale(-1, 1); ctx.drawImage(SPR.tile_edge, 64, 0, 192, 256, 0, y, T * .75, T); ctx.restore();
    }
  }
  function rotorBlur(ctx, r) { ctx.strokeStyle = 'rgba(40,44,40,.16)'; ctx.lineWidth = 5; const a = (performance.now() / 35) % 6.28; ctx.beginPath(); for (const o of [0, 1.57]) { ctx.moveTo(Math.cos(a + o) * r, Math.sin(a + o) * r); ctx.lineTo(-Math.cos(a + o) * r, -Math.sin(a + o) * r); } ctx.stroke(); }

  // ---------- draw ----------
  function drawHero(ctx, x, y, s, gun, veh) {
    s = s || 1; gun = gun === undefined ? (G ? G.gun : 0) : gun; veh = veh === undefined ? (G ? G.veh : 0) : veh;
    const GN = GUNS[gun];
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const soldier = (gun === 0 ? 'pistol_' : 'smg_') + (Math.floor(E.t * 8) & 3);
    const ride = ['', 'bike_n', 'jeep_n', 'tank_n', 'heli_n'][veh];
    if (sprOk(soldier) && (!ride || sprOk(ride))) {
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, veh === 4 ? 46 : 18, veh === 0 ? 16 : veh === 1 ? 14 : 28, veh === 0 ? 7 : 10, 0, 0, 7); ctx.fill();
      if (gun >= 2 && veh < 3) { ctx.fillStyle = GN.col; ctx.fillRect(-GN.wid / 2, -18 - GN.len, GN.wid, GN.len); } // minigun/plasma/rockets: no art yet
      if (veh === 1) spr(ctx, 'bike_n', 0, -2, 66);
      else if (veh === 2) { spr(ctx, 'jeep_n', 0, 0, 78); spr(ctx, soldier, 0, 6, 32); }
      else if (veh === 3) spr(ctx, 'tank_n', 0, -8, 92);
      else if (veh === 4) { spr(ctx, 'heli_n', 0, 0, 104); rotorBlur(ctx, 50); }
      else spr(ctx, soldier, 0, -4, 52);
      ctx.restore(); return;
    }
    if (veh === 1) { // bike
      ctx.fillStyle = '#222'; ctx.fillRect(-5, -30, 10, 14); ctx.fillRect(-5, 18, 10, 14);
      ctx.fillStyle = '#c8d2ff'; E.roundRect(-10, -20, 20, 42, 8); ctx.fill();
    } else if (veh === 2) { // jeep
      ctx.fillStyle = '#222'; for (const [wx, wy] of [[-27, -18], [19, -18], [-27, 10], [19, 10]]) ctx.fillRect(wx, wy, 8, 16);
      ctx.fillStyle = '#5f8a4a'; E.roundRect(-22, -30, 44, 62, 8); ctx.fill(); ctx.fillStyle = '#9fc58a'; ctx.fillRect(-16, -24, 32, 10);
    } else if (veh === 3) { // tank
      ctx.fillStyle = '#2b2f36'; ctx.fillRect(-36, -34, 12, 70); ctx.fillRect(24, -34, 12, 70);
      ctx.fillStyle = '#4c6a3a'; E.roundRect(-26, -30, 52, 62, 6); ctx.fill();
      ctx.fillStyle = '#3a5230'; ctx.fillRect(-5, -62, 10, 40); ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
    }
    // gun barrel (offset to the side when riding so the tank cannon stays visible)
    const gx = veh === 3 ? 14 : 0; if (veh === 4) { ctx.fillStyle = GN.col; ctx.fillRect(-26, -20, 8, 22); ctx.fillRect(18, -20, 8, 22); }
    ctx.fillStyle = GN.col; ctx.fillRect(gx - GN.wid / 2, -18 - GN.len, GN.wid, GN.len);
    if (gun === 2) { ctx.fillStyle = '#0b1020'; ctx.fillRect(gx - 1, -18 - GN.len, 2, GN.len); }
    if (veh === 4) { // helicopter: body + spinning rotor
      ctx.fillStyle = '#4c6a3a'; E.roundRect(-20, -26, 40, 56, 16); ctx.fill(); ctx.fillRect(-4, 28, 8, 30); ctx.fillRect(-12, 52, 24, 6);
      ctx.strokeStyle = 'rgba(30,30,30,.7)'; ctx.lineWidth = 5; const a = (performance.now() / 40) % 6.28; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 46, Math.sin(a) * 46); ctx.lineTo(-Math.cos(a) * 46, -Math.sin(a) * 46); ctx.moveTo(Math.cos(a + 1.57) * 46, Math.sin(a + 1.57) * 46); ctx.lineTo(-Math.cos(a + 1.57) * 46, -Math.sin(a + 1.57) * 46); ctx.stroke();
    }
    ctx.fillStyle = '#2f4520'; ctx.beginPath(); ctx.arc(gx, 0, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a9a4a'; ctx.beginPath(); ctx.arc(gx, 0, 10, 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawGate(ctx, r, side) {
    const o = r[side], x = side === 'L' ? 8 : W / 2 + 8, w = W / 2 - 16, y = r.y - GATE_H / 2;
    if (!o) { // open lane
      ctx.globalAlpha = r.used ? .15 : .35; ctx.setLineDash([8, 8]); ctx.strokeStyle = '#6b5a3a'; ctx.lineWidth = 2; E.roundRect(x, y, w, GATE_H, 10); ctx.stroke(); ctx.setLineDash([]);
      E.text('OPEN LANE', x + w / 2, r.y, 16, '#6b5a3a'); ctx.globalAlpha = 1; return;
    }
    const K = KINDS[o.kind], good = K.good(o.v), neutral = KINDS[o.kind].mul ? Math.abs(o.v - 1) < .001 : o.v === 0;
    const col = neutral ? '#7f8bb8' : good ? '#2d8cff' : '#e74c3c';
    const sc = 1 + Math.max(0, o.bump) * 1.2;
    ctx.save(); ctx.translate(x + w / 2, r.y); ctx.scale(sc, sc); ctx.translate(-(x + w / 2), -r.y);
    const atCap = !r.used && good && capOf(o.kind), gk = r.used ? 'gate_grey' : atCap ? 'gate_gold' : good || neutral ? 'gate_blue' : 'gate_red';
    if (sprOk(gk)) { ctx.globalAlpha = r.used ? (r.side === side ? .45 : .3) : neutral ? .7 : 1; bar3(ctx, SPR[gk], x - 4, r.y - 6, w + 8, GATE_H * .95); }
    else { ctx.globalAlpha = r.used ? (r.side === side ? .12 : .06) : .5; ctx.fillStyle = col; E.roundRect(x, y, w, GATE_H, 10); ctx.fill();
    ctx.globalAlpha = r.used ? .25 : 1; ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke(); }
    ctx.globalAlpha = r.used ? .25 : 1;
    E.textOutline(K.name, x + w / 2, y + 13, 15, '#e8ecff');
    if (!r.used && good && capOf(o.kind)) { ctx.fillStyle = '#ffd23d'; E.roundRect(x + 6, y - 10, 70, 18, 5); ctx.fill(); E.text('AT CAP', x + 41, y - 1, 11, '#1a1300'); }
    E.textOutline(K.fmt(o.v), x + w / 2, y + 42, 32, '#fff');
    // charge bar: how close the next shot-up is
    if (!r.used && o.v < o.cap) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x + 12, y + GATE_H - 9, w - 24, 5); ctx.fillStyle = '#ffe14d'; ctx.fillRect(x + 12, y + GATE_H - 9, (w - 24) * Math.min(1, o.hits / Math.max(1, Math.round(o.per / (1 + 0.25 * (G.build.passives.gates || 0))))), 5); }
    else if (!r.used) E.text('MAX', x + w - 26, y + 15, 12, '#ffe14d');
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function draw(ctx) {
    const g = G; H = E.H; const hy = heroY(), h = g.hero;
    ctx.save();
    if (g.shake > 0) ctx.translate(E.rr(-5, 5) * g.shake * 4, E.rr(-5, 5) * g.shake * 4);
    const pal = [['#7cb85a', '#d9b77a', '#cfab6c'], ['#4f8f45', '#c8a46a', '#bd985e'], ['#b5a05a', '#d8a066', '#cc935a'], ['#6b8f4a', '#bfae8f', '#b3a283']][g.stage];
    if (sprOk('tile_road') && sprOk('tile_grass') && sprOk('tile_edge') && sprOk('tile_dirt')) drawGround(ctx, g);
    else { ctx.fillStyle = pal[0]; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.fillStyle = pal[1]; ctx.fillRect(22, -20, W - 44, H + 40);
    ctx.fillStyle = pal[2]; for (let y = -80 + g.stripes; y < H; y += 80) ctx.fillRect(22, y, W - 44, 40); }
    ctx.fillStyle = 'rgba(80,60,30,.25)'; ctx.fillRect(W / 2 - 2, 0, 4, H);
    for (let y = -120 + (g.stripes * 1.5) % 120; y < H; y += 120) for (const x of [10, W - 10]) { ctx.fillStyle = '#2f6b34'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 10, y + 8); ctx.lineTo(x - 10, y + 8); ctx.fill(); }
    for (const m of g.marks) {
      const f = m.t / m.life, blink = f > .7 && Math.floor(m.t * 12) % 2;
      ctx.fillStyle = 'rgba(214,40,40,.12)'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.fill();
      ctx.strokeStyle = blink ? '#fff' : '#d62828'; ctx.lineWidth = 4; ctx.setLineDash([10, 6]); ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(214,40,40,' + (.2 + f * .4) + ')'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * f, 0, 7); ctx.fill();
      E.textOutline('!', m.x, m.y, 30, '#ffe14d', '#7a0000');
      if (m.sx !== undefined) { // falling bomb from its source
        ctx.strokeStyle = 'rgba(214,40,40,.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(m.sx, m.sy); ctx.lineTo(m.x, m.y); ctx.stroke(); ctx.setLineDash([]);
        const bx = m.sx + (m.x - m.sx) * f, by = m.sy + (m.y - m.sy) * f - Math.sin(f * Math.PI) * 50; ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(bx, by, 7, 0, 7); ctx.fill();
      }
    }
    for (const r of g.rows) { drawGate(ctx, r, 'L'); drawGate(ctx, r, 'R'); ctx.fillStyle = '#3a4470'; ctx.fillRect(W / 2 - 7, r.y - GATE_H / 2 - 6, 14, GATE_H + 12); }
    // crates
    for (const c of g.crates) {
      if (c.bar) {
        ctx.fillStyle = 'rgba(214,40,40,.25)'; ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
        ctx.fillStyle = c.hitT > 0 ? '#fff' : '#d62828'; ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2 - 10, 14, c.h + 20); ctx.fillRect(c.x + c.w / 2 - 14, c.y - c.h / 2 - 10, 14, c.h + 20); ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2 - 10, c.w, 10);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c.x, c.y, 20, 0, 7); ctx.fill(); ctx.fillStyle = '#d62828'; ctx.beginPath(); ctx.arc(c.x, c.y, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, 7); ctx.fill();
        E.textOutline(Math.ceil(Math.max(0, c.hp)) + '', c.x, c.y - c.h / 2 - 22, 22, '#ffd0d0');
        continue;
      }
      if (c.evo && sprOk('crate_evo')) { // sprite crate with its label above and HP on the lid
        const k = c.evo === 'army' ? 'crate_rally' : 'crate_evo';
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + 36, 46, 12, 0, 0, 7); ctx.fill();
        if (c.hitT > 0) ctx.globalAlpha = .6; spr(ctx, k, c.x, c.y, 88); ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(c.x - 44, c.y + 46, 88, 6); ctx.fillStyle = '#ffd23d'; ctx.fillRect(c.x - 44, c.y + 46, 88 * Math.max(0, c.hp / c.max), 6);
        E.textOutline(c.reward.label, c.x, c.y - 56, 16, '#ffe14d'); if (c.sub) E.textOutline(c.sub, c.x, c.y + 66, 12, '#b8ff7a');
        E.textOutline(Math.ceil(Math.max(0, c.hp)) + '', c.x, c.y + 4, 24, '#fff');
        continue;
      }
      if (c.evo) {
        ctx.fillStyle = c.hitT > 0 ? '#fff' : '#3b2a07'; E.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 10); ctx.fill();
        ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 5; ctx.stroke();
        ctx.fillStyle = '#ffd23d'; ctx.fillRect(c.x - c.w / 2 + 8, c.y + c.h / 2 - 12, (c.w - 16) * Math.max(0, c.hp / c.max), 5);
        E.text(c.reward.label, c.x, c.y - 22, 14, '#ffe14d'); if (c.sub) E.text(c.sub, c.x, c.y - 6, 11, '#b8ff7a', 'center', 700); E.textOutline(Math.ceil(Math.max(0, c.hp)) + '', c.x, c.y + 16, 24, '#fff');
        continue;
      }
      if (sprOk('crate_evo')) { if (c.hitT > 0) ctx.globalAlpha = .6; spr(ctx, 'crate_evo', c.x, c.y, 58); ctx.globalAlpha = 1; E.textOutline(c.reward.label, c.x, c.y - 40, 13, '#ffe14d'); E.textOutline(Math.ceil(c.hp) + '', c.x, c.y + 2, 16, '#fff'); continue; }
      ctx.fillStyle = c.hitT > 0 ? '#fff' : '#b8862b'; E.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 6); ctx.fill();
      ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3; ctx.stroke();
      E.text(c.reward.label, c.x, c.y - 9, 13, '#1a1300'); E.text(Math.ceil(c.hp) + '', c.x, c.y + 12, 16, '#1a1300');
    }
    // boss
    const bs = g.boss;
    if (bs) {
      const X = bs.x - bs.w / 2, Y = bs.y - bs.h / 2, hit = false;
      if (bs.kind === 3) { // Fortress Gate: brick wall, towers, gate door
        const cols = ['#d8b26a', '#c98a5a', '#8fb0c8', '#c8c070', '#b0826a'];
        for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) { ctx.fillStyle = hit ? '#fff' : cols[(r * 3 + c * 7) % 5]; ctx.fillRect(X + c * (bs.w / 14) + (r % 2) * 8 - 4, Y + r * (bs.h / 6), bs.w / 14 - 3, bs.h / 6 - 3); }
        for (const tx of [X + 10, X + bs.w - 70]) { ctx.fillStyle = hit ? '#fff' : '#c8a46a'; ctx.fillRect(tx, Y - 50, 60, bs.h + 40); ctx.fillStyle = '#9a4a2a'; ctx.beginPath(); ctx.moveTo(tx - 6, Y - 50); ctx.lineTo(tx + 30, Y - 84); ctx.lineTo(tx + 66, Y - 50); ctx.fill(); }
        ctx.fillStyle = '#6b3f1f'; E.roundRect(bs.x - 50, Y + 40, 100, bs.h - 40, 30); ctx.fill();
        E.roundRect(bs.x - 90, Y - 26, 180, 30, 6); ctx.fillStyle = '#7a4a26'; ctx.fill(); E.text('FORTRESS GATE', bs.x, Y - 11, 16, '#ffe9a8');
      } else if (bs.kind === 1) { // gunship
        ctx.fillStyle = hit ? '#fff' : '#8e1f2c'; E.roundRect(X + 30, Y, bs.w - 60, bs.h, 30); ctx.fill(); ctx.fillRect(bs.x - 6, Y - 40, 12, 44);
        ctx.strokeStyle = '#222'; ctx.lineWidth = 6; const a = E.t * 18; ctx.beginPath(); ctx.moveTo(bs.x + Math.cos(a) * 110, bs.y + Math.sin(a) * 30); ctx.lineTo(bs.x - Math.cos(a) * 110, bs.y - Math.sin(a) * 30); ctx.stroke();
      } else if (bs.kind === 2) { // heavy tank
        ctx.fillStyle = '#2b2f36'; ctx.fillRect(X - 8, Y, 22, bs.h); ctx.fillRect(X + bs.w - 14, Y, 22, bs.h);
        ctx.fillStyle = hit ? '#fff' : '#7a1f2b'; E.roundRect(X + 10, Y + 6, bs.w - 20, bs.h - 12, 10); ctx.fill(); ctx.fillStyle = '#5a1620'; ctx.beginPath(); ctx.arc(bs.x, bs.y, 36, 0, 7); ctx.fill(); ctx.fillRect(bs.x - 8, bs.y, 16, bs.h / 2 + 40);
      } else { // bunker: concrete pillbox behind sandbags, three gun slits and a troop door
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(X - 6, Y + bs.h - 4, bs.w + 12, 16);
        ctx.fillStyle = '#8c8676'; E.roundRect(X, Y, bs.w, bs.h, 18); ctx.fill();
        ctx.fillStyle = '#a39d8b'; E.roundRect(X + 12, Y - 16, bs.w - 24, 30, 14); ctx.fill();
        for (let i = 0; i < 3; i++) { const sx = bs.x + (i - 1) * 72; ctx.fillStyle = bs.slitT[i] > 0 ? '#ffd23d' : '#1e1a14'; E.roundRect(sx - 24, Y + bs.h / 2 - 22, 48, 14, 6); ctx.fill(); }
        ctx.fillStyle = '#3a2a1c'; E.roundRect(bs.x - 18, Y + bs.h - 26, 36, 28, 6); ctx.fill();
        ctx.fillStyle = '#c8b27a'; for (let i = 0; i < 9; i++) { const sx = X - 10 + i * (bs.w + 20) / 9; if (Math.abs(sx + 14 - bs.x) < 26) continue; E.roundRect(sx, Y + bs.h - 4, (bs.w + 20) / 9 - 3, 14, 6); ctx.fill(); }
        ctx.fillStyle = '#7a1f2b'; ctx.fillRect(bs.x - 2, Y - 50, 4, 36); ctx.fillStyle = '#c0392b'; ctx.fillRect(bs.x + 2, Y - 50, 26, 16);
      }
      if (bs.hitT > 0) { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(X, Y, bs.w, bs.h); }
      E.textOutline(Math.max(0, Math.ceil(bs.hp)) + '', bs.x, bs.kind === 3 ? Y + 22 : bs.y, 32, '#ffd0d0');
    }
    // enemies
    for (const e of g.enemies) {
      ctx.fillStyle = e.hitT > 0 ? '#fff' : e.burnT > 0 ? '#ff8a3d' : e.slowT > 0 ? '#7fb8e8' : e.col;
      if (e.kind === 'heli' && enemyHeli()) { const c = redHeli, hh = 84, ww = hh * c.width / c.height; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 46, 24, 9, 0, 0, 7); ctx.fill(); if (e.hitT > 0) ctx.globalAlpha = .55; ctx.drawImage(c, e.x - ww / 2, e.y - hh / 2, ww, hh); ctx.globalAlpha = 1; ctx.save(); ctx.translate(e.x, e.y); rotorBlur(ctx, 40); ctx.restore(); E.text(Math.ceil(e.hp) + '', e.x, e.y + 4, 13, '#fff'); continue; }
      if (e.kind === 'heli') { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + 40, 20, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = e.hitT > 0 ? '#fff' : e.col; E.roundRect(e.x - 16, e.y - 20, 32, 40, 12); ctx.fill(); ctx.fillRect(e.x - 3, e.y - 44, 6, 26); ctx.strokeStyle = '#333'; ctx.lineWidth = 4; const a = E.t * 20; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 34, e.y + Math.sin(a) * 34); ctx.lineTo(e.x - Math.cos(a) * 34, e.y - Math.sin(a) * 34); ctx.stroke(); E.text(Math.ceil(e.hp) + '', e.x, e.y, 13, '#fff'); continue; }
      if ((e.kind === 'grunt' || e.kind === 'runner' || e.kind === 'brute') && sprOk('grunt_0') && sprOk('brute_0')) {
        const br = e.kind === 'brute', hh = br ? e.r * 3.4 : e.r * 4.2, fr = Math.floor(E.t * (e.kind === 'runner' ? 12 : 6) + e.x * .01) & 3;
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + hh * .4, hh * .3, hh * .1, 0, 0, 7); ctx.fill();
        if (e.hitT > 0) ctx.globalAlpha = .55; spr(ctx, (br ? 'brute_' : 'grunt_') + fr, e.x, e.y, hh); ctx.globalAlpha = 1;
        if (e.burnT > 0 || e.slowT > 0) { ctx.fillStyle = e.burnT > 0 ? 'rgba(255,138,61,.35)' : 'rgba(127,184,232,.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, 7); ctx.fill(); }
        E.textOutline(Math.ceil(e.hp) + '', e.x, e.y - hh * .5 - 6, br ? 16 : 12, '#fff');
        continue;
      }
      if (e.kind === 'mortar') { ctx.fillStyle = '#8a7a5a'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, 7); ctx.fill(); ctx.fillStyle = e.hitT > 0 ? '#fff' : e.col; ctx.beginPath(); ctx.arc(e.x, e.y, e.r - 2, 0, 7); ctx.fill(); ctx.fillStyle = '#333'; ctx.fillRect(e.x - 4, e.y - 24, 8, 18); E.text(Math.ceil(e.hp) + '', e.x, e.y + 2, 12, '#fff'); continue; }
      if (e.kind === 'apc') { ctx.fillStyle = '#333'; ctx.fillRect(e.x - e.r - 6, e.y - e.r + 4, 8, e.r * 2 - 8); ctx.fillRect(e.x + e.r - 2, e.y - e.r + 4, 8, e.r * 2 - 8); }
      if (e.kind === 'runner') { ctx.beginPath(); ctx.moveTo(e.x, e.y + e.r + 4); ctx.lineTo(e.x + e.r + 2, e.y - e.r); ctx.lineTo(e.x - e.r - 2, e.y - e.r); ctx.fill(); }
      else { E.roundRect(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2, 6); ctx.fill(); }
      E.text(Math.ceil(e.hp) + '', e.x, e.kind === 'runner' ? e.y - 4 : e.y, e.kind === 'brute' ? 18 : 13, '#fff');
    }
    for (const c of g.clouds) { ctx.globalAlpha = .35 * (1 - c.t / c.life) + .08; ctx.fillStyle = '#e8e8ff'; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#5dff8f';
    if (sprOk('coin') && sprOk('gem')) for (const q of g.gems) spr(ctx, q.coin ? 'coin' : 'gem', q.x, q.y, q.coin ? 18 : 16);
    else for (const q of g.gems) { if (q.coin) { ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(q.x, q.y, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#a8790f'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#5dff8f'; continue; } ctx.beginPath(); ctx.moveTo(q.x, q.y - 7); ctx.lineTo(q.x + 6, q.y); ctx.lineTo(q.x, q.y + 7); ctx.lineTo(q.x - 6, q.y); ctx.fill(); }
    // bullets & orbs
    ctx.fillStyle = g.fx && g.fx.col !== '#ffe14d' ? g.fx.col : GUNS[g.gun].col; for (const b of g.bullets) ctx.fillRect(b.x - 2.5, b.y - 8, 5, 16);
    for (const o of g.orbs) { ctx.fillStyle = '#ff4dd2'; ctx.beginPath(); ctx.arc(o.x, o.y, 9, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    // hero
    ctx.globalAlpha = h.inv > 0 && Math.floor(h.inv * 20) % 2 ? .4 : 1;
    if (g.dots.length) { ctx.fillStyle = '#2f4520'; for (const d of g.dots) { ctx.beginPath(); ctx.arc(d.x, d.y, 5.5, 0, 7); ctx.fill(); } ctx.fillStyle = '#8fb25a'; for (const d of g.dots) { ctx.beginPath(); ctx.arc(d.x, d.y - 1, 3.5, 0, 7); ctx.fill(); } }
    drawHero(ctx, h.x, hy);
    if (g.army > 0 && g.box) E.textOutline(Math.round(g.army) + '', (g.box.x0 + g.box.x1) / 2, g.box.y0 - 46, 34, '#ffffff', '#2f4520');
    for (const a of g.allies) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(a.x - 12, a.y + 14, 24, 4); ctx.fillStyle = a.hp / a.max > .35 ? '#5dff8f' : '#ff6b6b'; ctx.fillRect(a.x - 12, a.y + 14, 24 * Math.max(0, a.hp / a.max), 4); }
    { const T = TEAM[g.team]; for (const a of g.allies) { ctx.globalAlpha = a.hitT > 0 ? .5 : 1; drawHero(ctx, a.x, a.y, .55, T.gun, T.veh); ctx.globalAlpha = 1; } }
    for (const sh of g.shells) { const f = sh.t / sh.life, sx = sh.x + (sh.tx - sh.x) * f, sy = sh.y + (sh.ty - sh.y) * f - Math.sin(f * Math.PI) * 60; ctx.fillStyle = '#ffb03d'; ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.fill(); }
    if (h.flash > 0) { ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(h.x + (g.veh === 3 ? 14 : 0), hy - 20 - GUNS[g.gun].len, 7, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (g.flash > 0) { ctx.fillStyle = g.flashCol || 'rgba(255,60,60,1)'; ctx.globalAlpha = g.flash * .35; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (g.banner > 0) { ctx.globalAlpha = Math.min(1, g.banner); ctx.fillStyle = 'rgba(20,30,15,.75)'; ctx.fillRect(0, H * .36, W, 110); E.textOutline('STAGE ' + (g.stage + 1) + ': ' + STAGES[g.stage].name.toUpperCase(), W / 2, H * .36 + 38, 34, '#ffe14d'); E.wrap(STAGES[g.stage].news, W / 2, H * .36 + 80, W - 60, 22, 17, '#fff'); ctx.globalAlpha = 1; }
    if (g.tip > 0 && g.banner <= 0 && g.rows.length && !g.boss) { ctx.globalAlpha = Math.min(1, g.tip); E.textOutline('Shoot a gate to raise it!', W / 2, H * 0.58, 26, '#ffe14d'); ctx.globalAlpha = 1; }
    hud(ctx);
  }
  function hud(ctx) {
    const g = G, h = g.hero, top = E.safeTop + 12, left = E.settings.side === 'right' ? 14 : 92, bw = W - 106;
    ctx.fillStyle = 'rgba(5,7,15,.9)'; ctx.fillRect(0, 0, W, top + 180);
    // HP
    ctx.fillStyle = 'rgba(0,0,0,.55)'; E.roundRect(left, top, bw, 26, 8); ctx.fill();
    ctx.fillStyle = h.hp > 35 ? '#5dff8f' : '#ff6b6b'; E.roundRect(left, top, bw * Math.max(0, h.hp / h.max), 26, 8); ctx.fill();
    E.text('HP ' + Math.ceil(h.hp), left + 10, top + 13, 16, '#0b1020', 'left');
    // stage progress / boss HP
    const bs = g.boss;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(left, top + 32, bw, 10);
    if (bs) { ctx.fillStyle = '#ff4d4d'; ctx.fillRect(left, top + 32, bw * Math.max(0, bs.hp / bs.max), 10); }
    else { ctx.fillStyle = '#ff9a6b'; ctx.fillRect(left, top + 32, bw * Math.min(1, g.sT / MARCH), 10); }
    E.text((bs ? bs.name : 'BOSS IN ' + Math.max(0, Math.ceil(MARCH - g.sT)) + 's'), left + bw - 4, top + 52, 13, '#ffb3b3', 'right', 700);
    E.text('STAGE ' + (g.stage + 1) + '/4 · ' + STAGES[g.stage].name, left, top + 52, 13, '#cfe6b0', 'left', 700);

    // weapon stat chips
    const chips = [['DMG', Math.round(g.st.dmg) + '/' + capD(), capOf('dmg')], ['RATE', g.st.rate.toFixed(1) + '/' + capR(), capOf('rate')], ['SHOTS', g.st.shots + '/' + capS(), capOf('shots')], ['PIERCE', g.st.pierce, false]];
    let x = left; const cw = (bw - 18) / 4;
    for (const [k, v, capped] of chips) { ctx.fillStyle = '#1b2348'; E.roundRect(x, top + 62, cw, 40, 8); ctx.fill(); if (capped) { ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3; ctx.stroke(); } E.text(k, x + cw / 2, top + 73, 11, '#9fb0e8'); E.text(v + '', x + cw / 2, top + 91, 17, '#fff'); x += cw + 6; }
    // XP bar + build
    ctx.fillStyle = 'rgba(0,0,0,.6)'; E.roundRect(left, top + 108, bw - 110, 14, 5); ctx.fill();
    ctx.fillStyle = '#5dff8f'; E.roundRect(left, top + 108, (bw - 110) * Math.min(1, g.xp / g.next), 14, 5); ctx.fill();
    E.text('Lv ' + g.lvl, left + 6, top + 115, 11, '#0b1020', 'left');
    let bx = left;
    for (const k in g.build.types) { const lv = g.build.types[k]; ctx.fillStyle = E.TYPES[k].col; E.roundRect(bx, top + 128, 80, 22, 6); ctx.fill(); E.text(E.TYPES[k].name + ' ' + '★'.repeat(lv), bx + 40, top + 139, 11, '#0b1020'); bx += 84; }
    E.text('DPS ' + Math.round(dps()), left + bw, top + 115, 13, '#ffe14d', 'right', 800);
    E.text(GUNS[g.gun].name + ' · ' + VEH[g.veh].name + (g.army > 0 ? ' · ARMY ' + Math.round(g.army) : ' · ' + TEAM[g.team].name + ' ' + g.allies.length + '/' + capT()), left, top + 166, 14, '#ffe9a8', 'left', 800);
    ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(left + bw - 60, top + 166, 7, 0, 7); ctx.fill(); E.text(g.coins + '', left + bw - 48, top + 166, 15, '#ffd23d', 'left', 800);
  }
  E.test.game = () => G; // test hook for headless screenshots
  E.boot(game);
})();
