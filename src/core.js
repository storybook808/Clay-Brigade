// ===== Clay Brigade core: canvas, matte clay UI, input, menus, audio + BGM, meta, upgrades, test hook =====
'use strict';
const E = (() => {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const W = 540;
  let H = 900, scale = 1, ox = 0, oy = 0, dpr = 1, safeTop = 0, safeBot = 0;
  const DEBUG = /[?&]debug\b/.test(location.search);
  const E = { W, get H() { return H; }, ctx, cv, t: 0, tick: 0, game: null, menu: null, scene: 'launch',
    version: '__VERSION__', cache: '__CACHE__',
    perf: { avg: 0, max: 0, last: 0, samples: [] },
    settings: { stick: 'floating', stickSize: 1, side: 'right', sfx: 0.7, bgm: 0.3, track: 'auto', speed: 1 } };
  try { Object.assign(E.settings, JSON.parse(localStorage.getItem('claybrigade.settings') || '{}')); } catch (e) {}
  if (typeof E.settings.bgm !== 'number') E.settings.bgm = 0.3;
  if (!E.settings.track) E.settings.track = 'auto';
  E.settings.speed = E.settings.speed === 2 ? 2 : 1;
  E.testMode = false;
  E.saveSettings = () => { if (E.testMode) return; try { localStorage.setItem('claybrigade.settings', JSON.stringify(E.settings)); } catch (e) {} };
  E.toggleSpeed = () => {
    E.settings.speed = E.settings.speed === 2 ? 1 : 2;
    E.saveSettings();
    E.sfx('flip');
    if (E.scene === 'play') E.pop(W / 2, H * 0.36, E.settings.speed === 2 ? 'SPEED 2× ▸▸' : 'SPEED 1×', E.settings.speed === 2 ? '#ffe875' : '#e8e0cc', 24);
  };

  // ---------- persistent meta progression (Toy Box, Difficulty Tiers & Field Guide) ----------
  const META_DEF = () => ({
    bank: 0, bestStage: 0, clears: 0, bestArmy: 0, bestDps: 0, bestWave: 0,
    stars: [0, 0, 0, 0],
    up: { dmg: 0, ally: 0, gate: 0, magnet: 0, hp: 0, rate: 0, strike: 0, medic: 0, supply: 0 },
    kit: 'infantry', // infantry | pyro | scout | general
    strike: 'mortar', // mortar | airstrike | battleship | gunship
    strikes: ['mortar'],
    diff: 'recruit', // recruit | veteran | commander | general
    diffClears: { recruit: 0, veteran: 0, commander: 0, general: 0 },
    seen: [],
    kills: {},     // enemy kind -> defeated count (Field Guide)
    bossSeen: [],  // boss kinds 0-3 met at least once (Field Guide)
    endlessUnlocked: false, mode: 'campaign',
    beta: false,          // false = Classic Mode, true = Beta: Doctrine & Roster
    cmdr: 'armor',        // armor | infantry | recon | air
    armory: { rifle: 0, rocket: 0, tank: 0, bike: 0, jeep: 0, heli: 0, jet: 0 },
    stats: { kills: 0, gates: 0, evos: 0, bosses: 0, runs: 0 }, // lifetime totals (Missions)
    missions: [0, 0, 0], // current step in each mission track
  });
  E.meta = META_DEF();
  try {
    const raw = JSON.parse(localStorage.getItem('claybrigade.meta') || 'null');
    if (raw) {
      Object.assign(E.meta, raw);
      E.meta.up = Object.assign({ dmg: 0, ally: 0, gate: 0, magnet: 0, hp: 0, rate: 0, strike: 0, medic: 0, supply: 0 }, raw.up || {});
      E.meta.armory = Object.assign({ rifle: 0, rocket: 0, tank: 0, bike: 0, jeep: 0, heli: 0, jet: 0 }, raw.armory || {});
      if (typeof E.meta.beta !== 'boolean') E.meta.beta = false;
      if (!['armor', 'infantry', 'recon', 'air'].includes(E.meta.cmdr)) E.meta.cmdr = 'armor';
      E.meta.diffClears = Object.assign({ recruit: 0, veteran: 0, commander: 0, general: 0 }, raw.diffClears || {});
      if (!Array.isArray(E.meta.seen)) E.meta.seen = [];
      if (!E.meta.kills || typeof E.meta.kills !== 'object' || Array.isArray(E.meta.kills)) E.meta.kills = {};
      if (!Array.isArray(E.meta.bossSeen)) E.meta.bossSeen = [];
      if (!Array.isArray(E.meta.strikes) || !E.meta.strikes.length) E.meta.strikes = ['mortar'];
      if (!E.meta.strikes.includes(E.meta.strike)) E.meta.strike = 'mortar';
      if (!Array.isArray(E.meta.stars) || E.meta.stars.length < 4) E.meta.stars = [0, 0, 0, 0];
      E.meta.stats = Object.assign({ kills: 0, gates: 0, evos: 0, bosses: 0, runs: 0 }, raw.stats || {});
      if (!Array.isArray(E.meta.missions) || E.meta.missions.length !== 3) E.meta.missions = [0, 0, 0];
    }
  } catch (e) {}
  E.saveMeta = () => { if (E.testMode) return; try { localStorage.setItem('claybrigade.meta', JSON.stringify(E.meta)); } catch (e) {} };
  E.DIFFS = [
    { k: 'recruit',   name: 'Recruit',     badge: '★',   col: '#6b8c42', hp: 1.0,  wave: 1.0,  coins: 1.0, angry: 0.50, gate: 1.0,  desc: 'Standard campaign · 1.0× coins', req: () => true, reqTxt: '' },
    { k: 'veteran',   name: 'Veteran',     badge: '★★',  col: '#3d8ed9', hp: 1.38, wave: 0.88, coins: 1.4, angry: 0.60, gate: 1.18, desc: 'Laser Spotters & Repair Jeeps · 1.4× coins', req: () => E.meta.bestStage >= 2 || E.meta.clears >= 1, reqTxt: 'Reach Stage 2 or clear Recruit' },
    { k: 'commander', name: 'Commander',   badge: '★★★', col: '#d98828', hp: 1.80, wave: 0.78, coins: 1.8, angry: 0.65, gate: 1.38, desc: 'Shield Phalanxes & Turbo Carts · 1.8× coins', req: () => (E.meta.diffClears.veteran || 0) >= 1, reqTxt: 'Clear Veteran to unlock' },
    { k: 'general',   name: 'Toy General', badge: '♛',   col: '#c84238', hp: 2.30, wave: 0.70, coins: 2.5, angry: 0.70, gate: 1.60, desc: 'Commandos & Siege Sappers · 2.5× coins', req: () => (E.meta.diffClears.commander || 0) >= 1, reqTxt: 'Clear Commander to unlock' },
  ];
  E.diffObj = () => {
    const d = E.DIFFS.find(x => x.k === E.meta.diff);
    return (d && d.req()) ? d : E.DIFFS[0];
  };
  E.FOES = [
    { k: 'grunt',    name: 'Red Grunt',           tier: 'Stage 1',            col: '#d84540', tip: 'Frontline clay infantry advancing down the road.' , beat: 'Any gun works. Keep firing up the road and they melt.' },
    { k: 'runner',   name: 'Clay Runner',         tier: 'Stage 1',            col: '#e87838', tip: 'Fast orange-band sprinter that tracks your lane.' , beat: 'Low HP but very fast. Extra shots or squadmates catch it before it reaches you.' },
    { k: 'brute',    name: 'Heavy Brute',         tier: 'Stage 1',            col: '#a32c35', tip: 'Tough juggernaut that lobs aimed clay shots.' , beat: 'Sidestep its aimed clay shots. Pierce and Fire chew through its bulk.' },
    { k: 'fuel',     name: 'Fuel Carrier',        tier: 'Stage 1 (NEW)',      col: '#e85d38', tip: 'Shoot the red drum to trigger a chain-blast!' , beat: 'Shoot the drum when other foes are close: the chain-blast hits them all.' },
    { k: 'heli',     name: 'Scout Helicopter',    tier: 'Stage 2',            col: '#b8363a', tip: 'Patrols overhead and drops telegraphed bombs.' , beat: 'Step out of the red circles before the bombs land. Turret rides and Tesla reach it.' },
    { k: 'bombcart', name: 'Wind-Up Bomb Cart',   tier: 'Stage 2 (NEW)',      col: '#d99828', tip: 'Clockwork bomb sled—shoot it before it blasts!' , beat: 'Kill it at range. If it reaches your line, it blows up in your face.' },
    { k: 'mortar',   name: 'Clay Mortar Team',    tier: 'Stage 3',            col: '#c04434', tip: 'Sandbag emplacement shelling your position.' , beat: 'It never moves, so focus it down. Keep moving so the shells miss.' },
    { k: 'apc',      name: 'Armored APC',         tier: 'Stage 3',            col: '#962832', tip: 'Heavy troop carrier that deploys 3 grunts on break.' , beat: 'Burst it down fast, and be ready for the 3 grunts that jump out.' },
    { k: 'shield',   name: 'Clay Shield-Bearer',  tier: 'Stage 3 (NEW)',      col: '#7a8a5e', tip: 'Blocks 70% frontal hits—crack or use Pierce/Tesla/Flak!' , beat: 'The front blocks 70% of hits. Pierce, Tesla and Flak get around the shield.' },
    { k: 'para',     name: 'Paratrooper',         tier: 'Stage 4 / Veteran',  col: '#d6a45c', tip: 'Floats in on a clay chute—takes 1.5× damage mid-air!' , beat: 'Shoot it while it is still in the air for 1.5x damage.' },
    { k: 'sniper',   name: 'Clay Laser Spotter',  tier: 'Veteran / Endless',  col: '#e03c52', tip: 'Projects a red laser sightline before snapping a bolt.' , beat: 'Watch for the red laser line and sidestep before the bolt fires.' },
    { k: 'medic',    name: 'Field Repair Jeep',   tier: 'Veteran / Endless',  col: '#5aa864', tip: 'Heals nearby elites with repair pulses—focus it first!' , beat: 'Kill it first, or the elites around it keep healing.' },
    { k: 'commando', name: 'Red Clay Commando',   tier: 'Toy General / S7+',  col: '#8c2230', tip: 'Beret elite that weaves lanes while firing bursts.' , beat: 'It weaves between lanes. Wide spreads and homing rockets pin it down.' },
    { k: 'sapper',   name: 'Siege Sapper',        tier: 'Toy General / S8+',  col: '#a87d48', tip: 'Halts mid-road to drop a live sandbag barricade!' , beat: 'Stop it before it plants a sandbag barricade in your lane.' },
  ];
  E.BOSSES = [
    { name: 'Bunker',        stage: 'Stage 1 · Outskirts', col: '#8d8a80', tip: 'A siege: the march stops at its walls. Break the side towers, then pound the bunker itself.' },
    { name: 'Gunship',       stage: 'Stage 2 · Pine Road', col: '#b8363a', tip: 'A flying boss that strafes the road and drops bombs. Watch the red circles and keep moving.' },
    { name: 'Heavy Tank',    stage: 'Stage 3 · Badlands',  col: '#962832', tip: 'Thick armour and a turret that tracks you. Keep strafing and save your Command Strike for it.' },
    { name: 'Fortress Gate', stage: 'Stage 4 · Fortress',  col: '#a8503a', tip: 'Shoot the RALLY crate to raise your army, break the towers, then storm the gate.' },
  ];
  E.FOE_ICON = { grunt: 'grunt_0', brute: 'brute_0', apc: 'apc_0', heli: 'eheli_body', commando: 'rmini', sniper: 'rplasma', runner: 'runner_0', fuel: 'fuel_0', bombcart: 'cart_0', shield: 'shield_0', para: 'para_chute' };
  E.BOSS_ICON = ['bunker_0', 'gunship_0', 'htank_0', 'fort_0'];
  let newThreat = null;
  E.discoverFoe = kind => {
    const f = E.FOES.find(x => x.k === kind);
    if (!f) return;
    if (!E.meta.seen.includes(kind)) {
      E.meta.seen.push(kind);
      E.saveMeta();
      // Show exciting NEW THREAT callout for special / newly revealed foes (skip basic starting grunt)
      if (kind !== 'grunt') {
        newThreat = { name: f.name, tip: f.tip, col: f.col, t: 0, life: 4.2 };
        E.sfx('gateFlip');
      }
    }
  };
  E.KITS = {
    infantry: { name: 'Infantry', desc: 'Balanced rifle start (+15 HP)', req: () => true },
    pyro:     { name: 'Demolitions', desc: 'Start with Fire Lv 1 bullets', req: () => true },
    scout:    { name: 'Scout Rider', desc: 'Start on the Clay Bike', req: () => true },
    general:  { name: 'Toy General', desc: 'Start on Clay Jeep + Rifle Lv 2', req: () => (E.meta.diffClears.commander || 0) >= 1 || (E.meta.diffClears.general || 0) >= 1 },
  };
  E.STRIKES = [
    { k: 'mortar',     name: 'Mortar Salvo',       btn: 'MORTAR',    cost: 0,   col: '#d99838', icon: 'mortar_34',   desc: '4 clay mortar shells + 2.4s Overclock' },
    { k: 'howitzer',   name: 'Field Howitzer',     btn: 'HOWITZER',  cost: 135,  col: '#7e8f48', icon: 'howitzer_34', desc: '5 piercing heavy artillery blasts' },
    { k: 'mlrs',       name: 'Rocket Battery',     btn: 'ROCKETS',   cost: 210,  col: '#c96b38', icon: 'mlrs_34',     desc: '10 homing clay rockets swarm foes' },
    { k: 'airstrike',  name: 'Carpet Airstrike',   btn: 'AIRSTRIKE', cost: 285,  col: '#3d8ed9', icon: 'bomber_34',   desc: 'Heavy clay bomber drops 7 bombs' },
    { k: 'battleship', name: 'Battleship Battery', btn: 'BATTERY',   cost: 375, col: '#c84b3a', icon: 'ship_34',     desc: '3 colossal naval blasts (+12% boss pierce)' },
    { k: 'gunship',    name: 'Allied Gunship',     btn: 'GUNSHIP',   cost: 465, col: '#6b8c42', icon: 'heli_s',      desc: 'Allied clay chopper sweeps for 4.5s' },
  ];
  E.strikeObj = () => E.STRIKES.find(s => s.k === E.meta.strike) || E.STRIKES[0];
  const UI_SPR = {};
  E.uiSpr = k => {
    if (!k || typeof SPRITE_DATA === 'undefined' || !SPRITE_DATA[k]) return null;
    if (!UI_SPR[k]) { const im = new Image(); im.src = SPRITE_DATA[k]; UI_SPR[k] = im; }
    const im = UI_SPR[k];
    return (im.complete && im.naturalWidth > 0) ? im : null;
  };
  // Permanent Toy Box / Character upgrades. costs[i] = price of rank i+1 (rebalanced Dec 19: a full Recruit win banks ~300).
  E.META_UPS = [
    { k: 'dmg',    name: 'Boot Camp',     icon: 'mini_0',    col: '#c95c3c', desc: 'Boosts Lead Rig base shot damage',        stat: lv => '+' + (lv * 10) + '% start DMG',   costs: [40, 70, 110, 170, 250] },
    { k: 'hp',     name: 'Thick Clay',    icon: 'shield_0',  col: '#6b8540', desc: 'Adds extra starting HP to Lead Rig',      stat: lv => '+' + (lv * 12) + ' max HP',      costs: [35, 60, 95, 150, 220] },
    { k: 'rate',   name: 'Drill Yard',    icon: 'plasma_0',  col: '#d99828', desc: 'Increases Lead Rig starting fire rate',   stat: lv => '+' + (lv * 5) + '% fire rate',    costs: [40, 70, 110, 170, 250] },
    { k: 'gate',   name: 'Clay Wax',      icon: 'gate_blue', col: '#3d8ed9', desc: 'Flip math & roster gates faster',         stat: lv => '+' + (lv * 10) + '% gate charge', costs: [30, 55, 90, 140, 210] },
    { k: 'magnet', name: 'Magnet Boots',  icon: 'coin',      col: '#e5b43c', desc: 'Wider loot pull & extra coin payout',     stat: lv => '+' + (lv * 20) + '% pull · +' + (lv * 6) + '% coins', costs: [30, 55, 90, 140, 210] },
    { k: 'strike', name: 'Signal Flare',  icon: 'mortar_34', col: '#c84b3a', desc: 'Charges Command Strikes faster',          stat: lv => '+' + (lv * 8) + '% strike charge',costs: [45, 80, 125, 190, 280] },
    { k: 'ally',   name: 'Recruit Tent',  icon: 'smg_0',     col: '#7a9a4a', desc: 'More squad slots & starting troops',      stat: lv => '+' + lv + ' squad cap',           costs: [120, 260] },
    { k: 'medic',  name: 'Field Medic',   icon: 'jeep_n',    col: '#5aa864', desc: 'Auto-heals Lead Rig between stages',      stat: lv => (lv * 15) + '% stage heal',        costs: [60, 120, 200] },
    { k: 'supply', name: 'Supply Line',   icon: 'crate_evo', col: '#8a5cc4', desc: 'Extra buys at every Supply Stop',         stat: lv => '+' + lv + ' shop pick' + (lv === 1 ? '' : 's'), costs: [150, 320] },
  ];
  E.META_UPS.forEach(u => { u.max = u.costs.length; });

  // ---------- Beta Mode: Doctrine & Roster (Commanders, 7 Unit Archetypes, 10-Rank Armory Investments) ----------
  E.ARCHETYPES = {
    rifle:  { k: 'rifle',  name: 'Rifle Squad',    short: 'RIFLE',  icon: 'smg_0',      col: '#7a9a4a', slot: 1,   hp: 64,  dmg: 11,  rate: 3.0, pierce: 1, costs: [30, 50, 80, 120, 170, 230, 300, 380, 480, 600],  desc: 'Piercing lane DPS & +35% gate charge (Prc 2@Lv3, 3@Lv7)' },
    rocket: { k: 'rocket', name: 'Rocket Squad',   short: 'ROCKET', icon: 'rocket_0',   col: '#c95c3c', slot: 1,   hp: 52,  dmg: 30,  rate: 0.95,pierce: 0, costs: [35, 60, 95, 140, 195, 260, 340, 430, 540, 670],  desc: 'Anti-armor splash rockets (Wide AOE@Lv3, Cluster@Lv6)' },
    tank:   { k: 'tank',   name: 'Clay Tank',      short: 'TANK',   icon: 'tank_n',     col: '#6b8540', slot: 2,   hp: 235, dmg: 40,  rate: 0.85,pierce: 2, costs: [45, 75, 115, 165, 225, 300, 390, 490, 610, 750], desc: 'Heavy AOE shells & Lead Rig armor aura (+AOE@Lv4/8)' },
    bike:   { k: 'bike',   name: 'Recon Bike',     short: 'BIKE',   icon: 'bike_n',     col: '#d99828', slot: 1,   hp: 58,  dmg: 15,  rate: 2.8, pierce: 0, costs: [35, 55, 85, 125, 175, 235, 310, 395, 500, 620],  desc: 'Hunts specials & loot · Bouncing SMG (Bnc 1@Lv2, 2@Lv6)' },
    jeep:   { k: 'jeep',   name: 'Support Jeep',   short: 'JEEP',   icon: 'jeep_n',     col: '#5aa864', slot: 1.5, hp: 145, dmg: 17,  rate: 2.3, pierce: 1, costs: [40, 65, 100, 145, 200, 270, 350, 445, 560, 700], desc: 'Piercing MG + Field Repair (Bounce@Lv4, +Heal@Lv7)' },
    heli:   { k: 'heli',   name: 'Attack Heli',    short: 'HELI',   icon: 'heli_s',     col: '#3d8ed9', slot: 2,   hp: 165, dmg: 22,  rate: 3.2, pierce: 1, costs: [50, 85, 130, 185, 250, 330, 425, 535, 665, 820], desc: 'Twin piercing guns + rockets (Prc 2@Lv3, Twin Salvo@Lv7)' },
    jet:    { k: 'jet',    name: 'Strike Jet',     short: 'JET',    icon: 'bomber_34',  col: '#8a5cc4', slot: 0,   hp: 999, dmg: 56,  rate: 1.0, pierce: 0, costs: [60, 95, 145, 205, 280, 370, 475, 595, 740, 900], desc: 'Carpet strafe sorties (2-Jet Wing@Lv5)' },
  };
  E.ARCH_ORDER = ['rifle', 'rocket', 'tank', 'bike', 'jeep', 'heli', 'jet'];
  E.ARCH_ORDER.forEach(k => { E.ARCHETYPES[k].max = E.ARCHETYPES[k].costs.length; });
  E.archBonus = (k, lv) => {
    lv = lv || 0;
    const A = E.ARCHETYPES[k] || E.ARCHETYPES.rifle;
    let pierce = A.pierce || 0, bounce = 0, splash = 0, cluster = 0, twinHomers = 0, extraJets = 0, repairMul = 1;
    if (k === 'rifle')  { pierce = lv >= 7 ? 3 : lv >= 3 ? 2 : 1; }
    if (k === 'bike')   { bounce = lv >= 6 ? 2 : lv >= 2 ? 1 : 0; }
    if (k === 'jeep')   { pierce = lv >= 8 ? 2 : 1; bounce = lv >= 4 ? 1 : 0; repairMul = lv >= 7 ? 1.45 : 1; }
    if (k === 'rocket') { splash = lv >= 3 ? 86 : 68; cluster = lv >= 6 ? 2 : 0; }
    if (k === 'tank')   { pierce = 2; splash = lv >= 8 ? 1.4 : lv >= 4 ? 1.24 : 1; }
    if (k === 'heli')   { pierce = lv >= 3 ? 2 : 1; twinHomers = lv >= 7 ? 1 : 0; }
    if (k === 'jet')    { extraJets = lv >= 5 ? 1 : 0; }
    return { pierce, bounce, splash, cluster, twinHomers, extraJets, repairMul };
  };

  E.COMMANDERS = {
    armor: {
      k: 'armor', name: 'Armor Cmdr', short: 'ARMOR', icon: 'tank_n', col: '#6b8540',
      biasTxt: 'Unit Bias: Tanks, Rockets & Jeeps', biasShort: 'Tanks & Rockets',
      rule: '5 rear slots, start w/ 2 Tanks, +35% Tank DMG/AOE, −25% dmg taken',
      trade: 'Trade-off: −16% movement speed',
      startVeh: 2, startSquad: ['tank', 'tank'],
      slotCap: 5, moveMul: 0.84, takeMul: 0.75, hpMul: 1.15, gateMul: 1.0, rallyMul: 1.0,
      huntMul: 1.0, magMul: 1.0, coinMul: 1.0, cannonMul: 1.2, fuelMul: 1.0, refuelMul: 1.0, jetBaseCd: 0,
      tankSlot: 1,
      bias: { rifle: 1.5, rocket: 3.0, tank: 5.5, bike: 1.0, jeep: 2.2, heli: 1.0 },
      aff: { rifle: 0.95, rocket: 1.0, tank: 1.35, bike: 0.9, jeep: 1.1, heli: 0.95, jet: 1.0 },
      favBranch: ['flak', 'mortar'], favTypes: ['fire', 'rifle'],
    },
    infantry: {
      k: 'infantry', name: 'Infantry Cmdr', short: 'INFANTRY', icon: 'rocket_0', col: '#c95c3c',
      biasTxt: 'Unit Bias: Rifle & Rocket Squads', biasShort: 'Rifles & Rockets',
      rule: '7 rear slots (easy merges), +35% gate flip & +40% S4 growth, +32% Rifle/Rocket',
      trade: 'Trade-off: −20% lead cannon burst',
      startVeh: 0, startSquad: ['rifle', 'rifle', 'rocket'],
      slotCap: 7, moveMul: 1.04, takeMul: 1.0, hpMul: 1.0, gateMul: 1.35, rallyMul: 1.4,
      huntMul: 1.0, magMul: 1.05, coinMul: 1.0, cannonMul: 0.8, fuelMul: 1.0, refuelMul: 1.0, jetBaseCd: 0,
      tankSlot: 1,
      bias: { rifle: 5.5, rocket: 4.5, tank: 1.0, bike: 1.5, jeep: 1.8, heli: 1.0 },
      aff: { rifle: 1.32, rocket: 1.32, tank: 0.85, bike: 1.0, jeep: 1.05, heli: 0.9, jet: 0.95 },
      favBranch: ['flak', 'cluster'], favTypes: ['tesla', 'fire'],
    },
    recon: {
      k: 'recon', name: 'Recon Cmdr', short: 'RECON', icon: 'bike_n', col: '#d99828',
      biasTxt: 'Unit Bias: Recon Bikes & Repair Jeeps', biasShort: 'Bikes & Jeeps',
      rule: '6 rear slots, start w/ 2 Bikes + Jeep, +55% hunt range, +20% coins',
      trade: 'Trade-off: −20% lead max HP',
      startVeh: 1, startSquad: ['bike', 'bike', 'jeep'],
      slotCap: 6, moveMul: 1.08, takeMul: 1.0, hpMul: 0.8, gateMul: 1.05, rallyMul: 1.05,
      huntMul: 1.55, magMul: 1.45, coinMul: 1.2, cannonMul: 1.0, fuelMul: 1.0, refuelMul: 1.0, jetBaseCd: 0,
      tankSlot: 1,
      bias: { rifle: 1.8, rocket: 1.2, tank: 1.0, bike: 5.5, jeep: 4.5, heli: 1.4 },
      aff: { rifle: 0.9, rocket: 0.95, tank: 0.85, bike: 1.38, jeep: 1.32, heli: 1.05, jet: 1.05 },
      favBranch: ['rail', 'cluster'], favTypes: ['ice', 'tesla'],
    },
    air: {
      k: 'air', name: 'Air Wing Cmdr', short: 'AIR WING', icon: 'heli_s', col: '#3d8ed9',
      biasTxt: 'Unit Bias: Attack Helis, Jets & Rockets', biasShort: 'Helis & Jets',
      rule: '5 rear slots, start w/ 2 Helis & S1 Jet sorties, +40% Air DMG & fuel',
      trade: 'Trade-off: −12% lead max HP',
      startVeh: 0, startSquad: ['heli', 'heli'],
      slotCap: 5, moveMul: 1.05, takeMul: 1.0, hpMul: 0.88, gateMul: 1.0, rallyMul: 1.1,
      huntMul: 1.1, magMul: 1.1, coinMul: 1.05, cannonMul: 1.0, fuelMul: 1.35, refuelMul: 1.45, jetBaseCd: 9.0,
      tankSlot: 1,
      bias: { rifle: 1.5, rocket: 2.5, tank: 1.0, bike: 1.8, jeep: 1.8, heli: 5.5 },
      aff: { rifle: 0.88, rocket: 1.0, tank: 0.85, bike: 0.95, jeep: 0.95, heli: 1.4, jet: 1.45 },
      favBranch: ['rail', 'cluster'], favTypes: ['tesla', 'ice'],
    },
  };
  E.CMDR_ORDER = ['armor', 'infantry', 'recon', 'air'];
  E.cmdrObj = () => E.COMMANDERS[E.meta.cmdr] || E.COMMANDERS.armor;

  // ---------- seeded RNG ----------
  let seed = 12345;
  E.seed = s => { seed = s >>> 0; };
  E.rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  E.rr = (a, b) => a + (b - a) * E.rnd();
  E.ri = (a, b) => Math.floor(E.rr(a, b + 1));
  E.pick = a => a[Math.floor(E.rnd() * a.length)];

  // ---------- layout ----------
  const probe = document.getElementById('safe');
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const iw = innerWidth, ih = innerHeight;
    cv.width = Math.round(iw * dpr); cv.height = Math.round(ih * dpr);
    const cs = getComputedStyle(probe);
    safeTop = parseFloat(cs.paddingTop) || 0; safeBot = parseFloat(cs.paddingBottom) || 0;
    const portrait = ih >= iw;
    H = portrait ? Math.max(760, Math.min(1170, W * ih / iw)) : 960;
    scale = Math.min(iw / W, ih / H);
    ox = (iw - W * scale) / 2; oy = (ih - H * scale) / 2;
    E.safeTop = Math.max(0, (safeTop - oy) / scale); E.safeBot = Math.max(0, (safeBot - oy) / scale);
    if (E.game && E.game.resize) E.game.resize();
  }
  addEventListener('resize', resize);
  E.toLogical = (cx, cy) => [(cx - ox) / scale, (cy - oy) / scale];

  // ---------- audio (SFX + Multi-Track Crossfading Web Audio BGM) ----------
  let ac = null, master = null, budget = 0; const lastPlay = {};
  let bgmGain = null, bgmFilter = null, bgmCur = null, bgmNode = null, bgmNodeGain = null;
  let nowPlaying = null; // { title, img, t }
  const trackArt = {};
  const BGM_TRACKS = {
    menu:      { url: './music/menu.mp3',      title: "The General's Toy Box",       cover: './docs/cover.jpg',      raw: null, buf: null, bounds: null, fetching: false },
    main:      { url: './music/main.mp3',      title: 'March of the Clay Battalion', cover: './docs/cover.jpg',      raw: null, buf: null, bounds: null, fetching: false },
    clockwork: { url: './music/clockwork.mp3', title: 'Clockwork March',             cover: './music/clockwork.jpg', raw: null, buf: null, bounds: null, fetching: false },
    siege:     { url: './music/siege.mp3',     title: 'The Nursery Siege',           cover: './music/siege.jpg',     raw: null, buf: null, bounds: null, fetching: false },
    boss:      { url: './music/boss.mp3',      title: 'Gears of the Clay Titan',     cover: './docs/cover.jpg',      raw: null, buf: null, bounds: null, fetching: false },
  };
  function getTrackArt(k) {
    const tr = BGM_TRACKS[k]; if (!tr) return null;
    if (!trackArt[tr.cover]) { const im = new Image(); im.src = tr.cover; trackArt[tr.cover] = im; }
    return trackArt[tr.cover];
  }

  function prefetchTrack(k) {
    const tr = BGM_TRACKS[k];
    if (!tr || tr.fetching || tr.raw || tr.buf || location.protocol === 'file:') return;
    tr.fetching = true;
    fetch(tr.url).then(r => r.ok ? r.arrayBuffer() : null).then(ab => {
      if (!ab) return;
      tr.raw = ab;
      if (ac) decodeTrack(k);
    }).catch(() => {});
  }
  function prefetchBgm() { prefetchTrack('menu'); prefetchTrack('main'); prefetchTrack('clockwork'); prefetchTrack('siege'); prefetchTrack('boss'); getTrackArt('clockwork'); getTrackArt('siege'); }
  function trimBounds(buf) {
    const ch = buf.getChannelData(0), sr = buf.sampleRate, th = 0.002;
    let s = 0, e = ch.length - 1;
    while (s < e && Math.abs(ch[s]) < th) s++;
    while (e > s && Math.abs(ch[e]) < th) e--;
    const t0 = s / sr, t1 = (e + 1) / sr;
    return t1 - t0 > 4 ? [t0, t1] : [0, buf.duration];
  }
  function decodeTrack(k) {
    const tr = BGM_TRACKS[k];
    if (!ac || !tr || !tr.raw || tr.buf) return;
    const copy = tr.raw.slice(0); tr.raw = null;
    ac.decodeAudioData(copy).then(buf => {
      tr.buf = buf; tr.bounds = trimBounds(buf);
      if (desiredTrack() === k && bgmCur !== k) startBgm(k);
    }).catch(() => {});
  }
  function desiredTrack() {
    if (E.scene === 'splash') return null;
    if (E.scene === 'play') {
      const st = E.game && E.game.stageIndex ? E.game.stageIndex() : 0;
      if (E.game && E.game.isBoss && E.game.isBoss()) return (st % 2 === 0) ? 'siege' : 'boss'; // S1/S3 Nursery Siege, S2/S4 Clay Titan
      if (E.settings.track === 'main') return 'main';
      if (E.settings.track === 'clockwork') return 'clockwork';
      return (st % 2 === 1) ? 'clockwork' : 'main'; // S1/S3 Clay Battalion, S2/S4 Clockwork March
    }
    if (E.scene === 'launch') return 'menu';
    return null;
  }
  function startBgm(k) {
    const tr = k && BGM_TRACKS[k];
    if (!ac || !tr || !tr.buf) return;
    if (bgmCur === k && bgmNode) { updateBgm(); return; }
    try {
      const now = ac.currentTime;
      // Smoothly crossfade out the previous track if one is playing
      if (bgmNode && bgmNodeGain) {
        const oldNode = bgmNode, oldGain = bgmNodeGain;
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        setTimeout(() => { try { oldNode.stop(); oldNode.disconnect(); oldGain.disconnect(); } catch (_) {} }, 420);
      }
      const src = ac.createBufferSource();
      const ng = ac.createGain();
      const [t0, t1] = tr.bounds || [0, tr.buf.duration];
      src.buffer = tr.buf; src.loop = true; src.loopStart = t0; src.loopEnd = t1;
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.exponentialRampToValueAtTime(1.0, now + 0.35);
      src.connect(ng); ng.connect(bgmFilter);
      src.start(0, t0);
      bgmNode = src; bgmNodeGain = ng; bgmCur = k;
      if (E.settings.bgm > 0.01) nowPlaying = { title: tr.title, img: getTrackArt(k), t: 0, life: 4.0 };
      updateBgm(true);
    } catch (_) {}
  }
  function updateBgm(snap) {
    if (!ac || !bgmGain || !bgmFilter) return;
    const want = desiredTrack();
    if (want && want !== bgmCur) {
      if (BGM_TRACKS[want].buf) startBgm(want);
      else if (BGM_TRACKS[want].raw) decodeTrack(want);
    }
    const now = ac.currentTime, tau = snap ? 0.02 : 0.09;
    const base = E.settings.bgm * 0.72; // gentle headroom underneath gameplay SFX
    let targetG = base, targetF = 20000;
    if (E.scene === 'splash' || E.scene === 'over') { targetG = 0.0001; targetF = 900; }
    else if (E.scene === 'play' && E.game && E.game.isWon && E.game.isWon()) { targetG = 0.0001; targetF = 1000; }
    else if (E.scene === 'launch') {
      const inSubmenu = E.menu && !E.menu.noDim;
      targetG = inSubmenu ? base * 0.55 : base;
      targetF = inSubmenu ? 1200 : 20000;
    } else if (E.menu) { targetG = base * 0.35; targetF = 700; }
    else if (E.game && E.game.isBoss && E.game.isBoss()) { targetG = Math.min(1, base * 1.1); targetF = 20000; }
    if (targetG <= 0.001) targetG = 0.0001;
    bgmGain.gain.setTargetAtTime(targetG, now, tau);
    bgmFilter.frequency.setTargetAtTime(targetF, now, tau);
  }
  E.updateBgm = updateBgm;
  E.bgmState = () => ({ track: bgmCur, menuLoaded: !!BGM_TRACKS.menu.buf, mainLoaded: !!BGM_TRACKS.main.buf, clockworkLoaded: !!BGM_TRACKS.clockwork.buf, siegeLoaded: !!BGM_TRACKS.siege.buf, bossLoaded: !!BGM_TRACKS.boss.buf, vol: E.settings.bgm, mode: E.settings.track });

  function unlockAudio() {
    if (document.hidden) return; // never wake audio while the app is going away
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.connect(ac.destination);
        bgmFilter = ac.createBiquadFilter(); bgmFilter.type = 'lowpass'; bgmFilter.frequency.value = 20000;
        bgmGain = ac.createGain(); bgmGain.gain.value = 0.0001;
        bgmFilter.connect(bgmGain); bgmGain.connect(ac.destination);
      } catch (e) { return; }
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    prefetchBgm();
    for (const k in BGM_TRACKS) if (BGM_TRACKS[k].raw && !BGM_TRACKS[k].buf) decodeTrack(k);
    const want = desiredTrack();
    if (want && BGM_TRACKS[want].buf && bgmCur !== want) startBgm(want);
  }
  E.audioState = () => ac ? ac.state : 'none';
  function tone(f, d, type, v, f2, delay) {
    const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function noise(d, ff, v, q) {
    const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = ff; f.Q.value = q || 1; g.gain.value = v;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  const SFX = {
    gateGood: () => { tone(523, .12, 'triangle', .18, 1046); tone(784, .12, 'triangle', .11, 1568, .06); },
    gateFlip: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, .09, 'triangle', .14, f * 1.06, i * .035)); },
    gateBad: () => tone(293, .22, 'sawtooth', .16, 98),
    shoot: () => tone(880, .038, 'square', .035, 480),
    hit: () => noise(.045, 1750, .18, 2),
    kill: () => { noise(.08, 880, .24); tone(220, .06, 'triangle', .1, 110); },
    gem: () => tone(1046 + Math.random() * 280, .05, 'sine', .08),
    level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .12, 'triangle', .14, 0, i * .07)),
    pick: () => tone(659, .08, 'triangle', .14, 988),
    move: () => tone(440, .03, 'triangle', .06),
    fuse: () => { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .18, 'triangle', .14, 0, i * .05)); noise(.45, 600, .14, .5); },
    barrage: () => { tone(261, .28, 'sawtooth', .16, 523); tone(392, .25, 'triangle', .16, 784, .08); noise(.35, 320, .26, .6); },
    hurt: () => { tone(165, .2, 'sawtooth', .19, 65); noise(.15, 400, .18); },
    boom: () => { noise(.55, 210, .46, .7); tone(92, .45, 'sine', .28, 32); },
    flip: () => tone(196, .05, 'triangle', .12, 130),
    bump: () => tone(698, .06, 'triangle', .13, 349),
    win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .25, 'triangle', .15, 0, i * .1)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .3, 'sawtooth', .12, 0, i * .15)),
  };
  // pitched blip for combo ladders: n = semitones above A4
  E.blip = (n, type) => {
    if (!ac || ac.state !== 'running' || budget <= 0 || document.hidden) return; budget--; master.gain.value = E.settings.sfx;
    const f = 440 * Math.pow(2, Math.min(36, n) / 12); try { tone(f, .09, type || 'triangle', .15, f * 1.4); } catch (e) {}
  };
  E.sfx = name => {
    if (!ac || ac.state !== 'running' || budget <= 0 || document.hidden) return;
    const now = performance.now(); if (lastPlay[name] && now - lastPlay[name] < 45) return;
    lastPlay[name] = now; budget--; master.gain.value = E.settings.sfx;
    try { SFX[name] && SFX[name](); } catch (e) {}
  };

  // ---------- hitstop ----------
  let hitstop = 0;
  E.triggerHitstop = sec => { hitstop = Math.max(hitstop, Math.min(0.06, sec || 0.03)); };

  // ---------- input ----------
  const keys = {}; const pressed = {};
  E.input = { ax: 0, ay: 0, mode: 'touch', stick: null, pad: null, padType: 'xbox' };
  const setMode = m => { if (E.input.mode !== m) { E.input.mode = m; } };
  const PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab'];
  addEventListener('keydown', e => {
    if (PREVENT.includes(e.code)) e.preventDefault();
    setMode('keyboard');
    if (E.scene === 'splash') { enterMainMenu(); return; }
    if (!keys[e.code]) pressed[e.code] = true;
    keys[e.code] = true;
  });
  addEventListener('keyup', e => { keys[e.code] = false; unlockAudio(); });
  E.key = c => !!keys[c];
  E.keyPressed = c => { if (pressed[c]) { pressed[c] = false; return true; } return false; };

  const ptrs = new Map();
  E.buttons = [];
  E.held = {};
  function hitBtn(x, y) { for (const b of E.buttons) { const pad = b.pad != null ? b.pad : 10; if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) return b; } return null; }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    window.focus(); cv.focus();
    setMode(e.pointerType === 'mouse' ? 'mouse' : 'touch');
    const [x, y] = E.toLogical(e.clientX, e.clientY);
    const p = { x, y, sx: x, sy: y, t: performance.now(), moved: false, isStick: false, btn: null, dragScroll: false };
    ptrs.set(e.pointerId, p);
    if (E.menu) {
      const m = E.menu;
      if (m.scrollable && y >= m.viewTop && y <= m.viewBot) {
        p.dragScroll = true; p.lastY = y; p.lastT = performance.now(); p.vy = 0;
        m.scrollVel = 0;
      }
      return;
    }
    const b = hitBtn(x, y);
    if (b) { p.btn = b; E.held[b.id] = true; b.onDown && b.onDown(); return; }
    if (E.scene === 'play' && E.game.wantsStick && E.settings.stick !== 'off' && !E.input.stick) {
      const fixed = E.settings.stick !== 'floating';
      const sr = 70 * E.settings.stickSize;
      const cx = fixed ? (E.settings.stick === 'fixed-left' ? 110 : W - 110) : x;
      const cy = fixed ? H - 140 - E.safeBot : y;
      if (fixed && Math.hypot(x - cx, y - cy) > sr * 1.8) { E.game.onPointer && E.game.onPointer('down', x, y, p); return; }
      p.isStick = true; E.input.stick = { id: e.pointerId, cx, cy, x, y, r: sr };
    } else if (E.game && E.game.onPointer) E.game.onPointer('down', x, y, p);
  });
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const [x, y] = E.toLogical(e.clientX, e.clientY);
    p.x = x; p.y = y;
    if (p.dragScroll && E.menu && E.menu.scrollable) {
      const m = E.menu, now = performance.now();
      const dy = y - p.lastY, dtMs = Math.max(4, now - (p.lastT || now));
      p.lastY = y; p.lastT = now;
      if (m.maxScroll > 0 && Math.abs(y - p.sy) > 8) p.moved = true;
      else if (Math.hypot(x - p.sx, y - p.sy) > 12) p.moved = true;
      if (p.moved && m.maxScroll > 0) {
        m.scrollY = Math.max(0, Math.min(m.maxScroll, (m.scrollY || 0) - dy));
        p.vy = (p.vy || 0) * 0.35 + (-dy / dtMs * 1000) * 0.65;
      }
      return;
    }
    if (Math.hypot(x - p.sx, y - p.sy) > 12) p.moved = true;
    if (p.isStick && E.input.stick) { E.input.stick.x = x; E.input.stick.y = y; }
    else if (!E.menu && E.game && E.game.onPointer && !p.btn) E.game.onPointer('move', x, y, p);
  });
  function up(e) {
    const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
    // A cancelled touch (iOS home/app-switcher swipe, system gesture) is not a tap: clean up silently.
    // It used to count as a tap and play the 'pick' blip right as the app closed.
    if (e.type === 'pointercancel' || document.hidden) {
      if (p.isStick) E.input.stick = null;
      if (p.btn) E.held[p.btn.id] = false;
      return;
    }
    unlockAudio();
    if (p.isStick) { E.input.stick = null; return; }
    if (E.scene === 'splash') { enterMainMenu(); return; }
    if (p.btn) { E.held[p.btn.id] = false; p.btn.onUp && p.btn.onUp(); return; }
    if (E.menu) {
      if (p.dragScroll && p.moved) {
        if (E.menu.scrollable && E.menu.maxScroll > 0) E.menu.scrollVel = Math.max(-1400, Math.min(1400, p.vy || 0));
        return;
      }
      if (!p.moved) menuTap(p.x, p.y);
      return;
    }
    if (E.game && E.game.onPointer) E.game.onPointer('up', p.x, p.y, p);
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  addEventListener('click', unlockAudio); addEventListener('touchend', e => { if (!document.hidden) unlockAudio(); });
  cv.addEventListener('wheel', e => {
    if (E.menu) {
      e.preventDefault();
      if (E.menu.scrollable && E.menu.maxScroll > 0) {
        E.menu.scrollY = Math.max(0, Math.min(E.menu.maxScroll, (E.menu.scrollY || 0) + e.deltaY * 0.8));
        E.menu.scrollVel = 0;
      }
    }
  }, { passive: false });

  const padPrev = [];
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null; for (const g of pads) if (g && g.connected) { gp = g; break; }
    E.input.pad = gp; if (!gp) return { x: 0, y: 0 };
    const id = gp.id.toLowerCase();
    E.input.padType = /054c|playstation|dualsense|dualshock/.test(id) ? 'ps' : /057e|switch|nintendo/.test(id) ? 'switch' : 'xbox';
    let x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    if (Math.hypot(x, y) < 0.2) { x = 0; y = 0; }
    const b = i => gp.buttons[i] && gp.buttons[i].pressed;
    if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
    let any = x !== 0 || y !== 0;
    for (let i = 0; i < gp.buttons.length; i++) { const now = b(i); if (now && !padPrev[i]) { pressed['Pad' + i] = true; any = true; } padPrev[i] = now; E.held['Pad' + i] = now; }
    if (any) setMode('pad');
    const dir = y < -.5 ? 'U' : y > .5 ? 'D' : x < -.5 ? 'L' : x > .5 ? 'R' : '';
    if (dir && dir !== padPrev.dir) pressed['PadDir' + dir] = true; padPrev.dir = dir;
    return { x, y };
  }

  function readAxis() {
    const pad = pollPad();
    let x = 0, y = 0;
    if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
    if (keys.KeyW || keys.ArrowUp) y -= 1; if (keys.KeyS || keys.ArrowDown) y += 1;
    if (x || y) { const m = Math.hypot(x, y); x /= m; y /= m; }
    if (pad.x || pad.y) { x = pad.x; y = pad.y; }
    const s = E.input.stick;
    if (s) {
      let dx = s.x - s.cx, dy = s.y - s.cy; const m = Math.hypot(dx, dy);
      if (m > s.r && E.settings.stick === 'floating') { s.cx = s.x - dx / m * s.r; s.cy = s.y - dy / m * s.r; dx = s.x - s.cx; dy = s.y - s.cy; }
      x = dx / s.r; y = dy / s.r; const mm = Math.hypot(x, y); if (mm > 1) { x /= mm; y /= mm; }
    }
    E.input.ax = x; E.input.ay = y;
  }

  // ---------- drawing helpers (matte clay tablet aesthetic) ----------
  E.roundRect = (x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  E.clayRect = (x, y, w, h, r, fill, lip, hi, shadow) => {
    if (shadow !== false) {
      ctx.fillStyle = 'rgba(42,27,12,.26)';
      E.roundRect(x + 3, y + 6, w, h, r); ctx.fill();
    }
    if (lip) {
      ctx.fillStyle = lip;
      E.roundRect(x, y + 4, w, h, r); ctx.fill();
    }
    ctx.fillStyle = fill;
    E.roundRect(x, y, w, h, r); ctx.fill();
    if (hi) {
      ctx.save();
      E.roundRect(x, y, w, h, r); ctx.clip();
      ctx.fillStyle = hi;
      ctx.fillRect(x, y, w, Math.min(6, h * 0.22));
      ctx.restore();
    }
  };
  E.text = (s, x, y, size, col, align, weight, maxW) => { ctx.font = (weight || 800) + ' ' + size + 'px system-ui,-apple-system,Segoe UI,sans-serif'; ctx.fillStyle = col || '#fff'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; if (maxW) ctx.fillText(s, x, y, maxW); else ctx.fillText(s, x, y); };
  E.wrapLines = (s, maxW, size) => {
    ctx.font = '700 ' + size + 'px system-ui,-apple-system,Segoe UI,sans-serif'; const lines = [];
    for (const para of s.split('\n')) { let cur = ''; for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); }
    return lines;
  };
  E.wrap = (s, x, y, maxW, lh, size, col) => {
    const lines = E.wrapLines(s, maxW, size);
    lines.forEach((l, i) => E.text(l, x, y + i * lh, size, col, 'center', 700)); return lines.length;
  };
  E.textOutline = (s, x, y, size, col, out) => { ctx.font = '900 ' + size + 'px system-ui,-apple-system,Segoe UI,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = out || '#352618'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y); };

  // ---------- menus ----------
  const coverImg = new Image();
  coverImg.src = './docs/cover.jpg';
  function launchMetrics() {
    const m = E.meta, hasRec = m.bestStage > 0 || m.clears > 0;
    const topPad = E.safeTop + Math.max(16, H * 0.028);
    const ty = topPad + 26;
    const cardY = ty + (hasRec ? 106 : 74);
    const cardW = W - 56;
    const cardH = Math.round(Math.min(198, Math.max(150, H * 0.205)));
    // The how-to card only shows until the first finished run, so the bigger menu fits on short screens.
    const lines = E.game && !hasRec ? E.wrapLines(E.game.howto, W - 92, 13) : [];
    const lh = 19;
    const infoY = cardY + cardH + 10;
    const infoH = lines.length ? Math.max(48, lines.length * lh + 18) : 0;
    const btnTop = infoY + infoH + (lines.length ? 12 : 4);
    return { ty, hasRec, cardY, cardW, cardH, lines, lh, infoY, infoH, btnTop };
  }
  E.openMenu = m => {
    m.sel = m.sel || 0;
    if (m.items[m.sel] && m.items[m.sel].info) { const k = m.items.findIndex(it => !it.info && !it.disabled); if (k >= 0) m.sel = k; }
    m.openedAt = m.noDelay ? 0 : performance.now();
    m.armed = -1;
    m.scrollY = m.scrollY || 0;
    m.scrollVel = 0;
    E.menu = m; layoutMenu(m); updateBgm();
  };
  E.closeMenu = () => { E.menu = null; updateBgm(); };
  function ensureMenuVisible(m) {
    if (!m || !m.scrollable || !m.rects || !m.rects[m.sel]) return;
    const r = m.rects[m.sel];
    const topVis = m.viewTop + 8, botVis = m.viewBot - 8;
    const ry = r.y - (m.scrollY || 0);
    if (ry < topVis) m.scrollY = Math.max(0, r.y - topVis);
    else if (ry + r.h > botVis) m.scrollY = Math.min(m.maxScroll, r.y + r.h - botVis);
  }
  function layoutMenu(m) {
    const gap = m.gap || 12, ih = m.itemH || 84, w = W - 56;
    const hs = m.items.map(it => it.h || ih);
    if (m.scrollable) {
      const hintH = E.input.mode === 'touch' ? 0 : 44;
      const footerH = m.footer ? (m.footer.h || 50) + 18 : 12;
      m.titleY = E.safeTop + 36;
      m.subY = E.safeTop + 74;
      const subLines = m.sub ? E.wrapLines(m.sub, W - 44, 15.5).length : 0;
      const afterSub = m.title ? (m.sub ? m.subY + (subLines - 1) * 19 + 18 : m.titleY + 32) : E.safeTop + 24;
      if (m.tabs && m.tabs.length) {
        m.tabY = afterSub + 4;
        m.tabH = 54;
        m.viewTop = m.tabY + m.tabH + 12;
      } else {
        m.tabY = 0; m.tabH = 0;
        m.viewTop = afterSub + 6;
      }
      m.viewBot = H - E.safeBot - hintH - footerH;
      m.footerY = m.viewBot + 10;
      let y = m.viewTop + 6;
      const hg = 10, hw = (w - hg) / 2;
      m.rects = [];
      for (let i = 0; i < m.items.length; i++) {
        const it = m.items[i], nx = m.items[i + 1];
        if (it.half && nx && nx.half) {
          const rh = Math.max(hs[i], hs[i + 1]);
          m.rects.push({ x: 28, y, w: hw, h: rh }, { x: 28 + hw + hg, y, w: hw, h: rh });
          y += rh + gap; i++; continue;
        }
        m.rects.push({ x: 28, y, w, h: hs[i] }); y += hs[i] + gap;
      }
      const contentH = Math.max(0, y - (m.viewTop + 6) - (m.items.length ? gap : 0) + 14);
      m.maxScroll = Math.max(0, contentH - Math.max(100, m.viewBot - m.viewTop));
      m.scrollY = Math.max(0, Math.min(m.maxScroll, m.scrollY || 0));
      return;
    }
    let total = 0, rows = 0;
    for (let i = 0; i < hs.length; i++) { const pair = m.items[i].half && m.items[i + 1] && m.items[i + 1].half; total += pair ? Math.max(hs[i], hs[i + 1]) : hs[i]; rows++; if (pair) i++; }
    total += Math.max(0, rows - 1) * gap;
    const minTop = E.safeTop + (m.title ? (m.sub ? 136 : 96) : 40);
    const baseTop = typeof m.top === 'function' ? m.top() : m.top;
    const top = baseTop != null ? baseTop : Math.max(minTop, Math.min(H * 0.26, H - E.safeBot - 64 - total));
    let y = top;
    const hg = 10, hw = (w - hg) / 2;
    m.rects = [];
    for (let i = 0; i < m.items.length; i++) {
      const it = m.items[i], nx = m.items[i + 1];
      if (it.half && nx && nx.half) {  // two half-width buttons share one row
        const rh = Math.max(hs[i], hs[i + 1]);
        m.rects.push({ x: 28, y, w: hw, h: rh }, { x: 28 + hw + hg, y, w: hw, h: rh });
        y += rh + gap; i++; continue;
      }
      m.rects.push({ x: 28, y, w, h: hs[i] }); y += hs[i] + gap;
    }
  }
  function menuActivate(i, viaTouch) {
    const m = E.menu; if (!m) return; const it = m.items[i]; if (!it || it.disabled || it.info) return;
    if (performance.now() - m.openedAt < 300) return;
    if ((m.confirmAll || (viaTouch && m.confirmTouch)) && m.armed !== i) { m.armed = i; m.sel = i; E.sfx('move'); return; }
    E.sfx('pick'); const act = it.act; E.closeMenu(); act && act();
  }
  function menuTap(x, y) {
    const m = E.menu; if (!m) return;
    const b = hitBtn(x, y);
    if (b) { if (b.id !== 'secret') E.sfx('pick'); b.onUp && b.onUp(); return; }
    if (m.scrollable && (y < m.viewTop || y > m.viewBot)) return;
    const sy = m.scrollable ? (m.scrollY || 0) : 0;
    for (let i = 0; i < m.rects.length; i++) {
      const r = m.rects[i], ry = r.y - sy;
      if (x > r.x - 3 && x < r.x + r.w + 3 && y > ry - 3 && y < ry + r.h + 3) {
        m.sel = i; menuActivate(i, E.input.mode === 'touch'); return;
      }
    }
  }
  function menuKeys() {
    const m = E.menu; if (!m) return;
    const n = m.items.length;
    if (m.tabs && m.tabs.length >= 2) {
      const curT = Math.max(0, m.tabs.findIndex(t => t.active));
      if (E.keyPressed('ArrowLeft') | E.keyPressed('PadDirL') | E.keyPressed('KeyQ')) {
        const nt = m.tabs[(curT + m.tabs.length - 1) % m.tabs.length];
        if (nt && !nt.active && nt.act) { nt.act(); return; }
      }
      if (E.keyPressed('ArrowRight') | E.keyPressed('PadDirR') | E.keyPressed('KeyE') | E.keyPressed('Tab') | E.keyPressed('KeyG')) {
        const nt = m.tabs[(curT + 1) % m.tabs.length];
        if (nt && !nt.active && nt.act) { nt.act(); return; }
      }
    }
    if (n) {
      const mv = d => { m.sel = (m.sel + d + n) % n; m.armed = -1; ensureMenuVisible(m); E.sfx('move'); };
      if (E.keyPressed('ArrowUp') | E.keyPressed('KeyW') | E.keyPressed('PadDirU') | (!m.tabs && (E.keyPressed('ArrowLeft') | E.keyPressed('PadDirL')))) mv(-1);
      if (E.keyPressed('ArrowDown') | E.keyPressed('KeyS') | E.keyPressed('PadDirD') | (!m.tabs && (E.keyPressed('ArrowRight') | E.keyPressed('PadDirR')))) mv(1);
      if (E.keyPressed('Enter') | E.keyPressed('Space') | E.keyPressed('Pad0')) menuActivate(m.sel, false);
      for (let i = 0; i < Math.min(9, n); i++) if (E.keyPressed('Digit' + (i + 1))) menuActivate(i, false);
      for (let i = 0; i < n; i++) { const k = m.items[i].key; if (k && E.keyPressed('Key' + k)) menuActivate(i, false); }
    }
    if (m.footer && m.footer.key && E.keyPressed('Key' + m.footer.key)) { const f = m.footer.act; E.sfx('pick'); E.closeMenu(); f && f(); return; }
    if (m.secret && m.secretKey && E.keyPressed(m.secretKey)) { const f = m.secret; E.closeMenu(); f(); return; }
    if (E.scene === 'launch' && m.noDim && E.keyPressed('KeyB')) { E.meta.beta = !E.meta.beta; E.saveMeta(); E.sfx('flip'); showLaunch(); return; }
    if (m.back && (E.keyPressed('Escape') | E.keyPressed('KeyX') | E.keyPressed('Pad1') | E.keyPressed('Pad9'))) { const b = m.back; E.closeMenu(); b(); }
  }
  function drawMenuItem(m, it, i, r) {
    const sel = (i === m.sel && E.input.mode !== 'touch') || m.armed === i;
    if (it.heroBtn || (m.big && i === 0)) {
      E.clayRect(r.x, r.y, r.w, r.h, 20, '#e8b938', '#a87d14', 'rgba(255,250,225,.42)');
      if (sel) { ctx.lineWidth = 5; ctx.strokeStyle = '#fff9e6'; E.roundRect(r.x, r.y, r.w, r.h, 20); ctx.stroke(); }
      E.textOutline(it.label, r.x + r.w / 2, r.y + r.h / 2 - (it.sub ? 10 : 0), 38, '#fffdf4', '#6b4a0a');
      if (it.sub) E.text(it.sub, r.x + r.w / 2, r.y + r.h / 2 + 22, 14, '#593d08', 'center', 800);
      return;
    }
    const fill = it.tone === 'sage' ? '#e7f0dc' : it.disabled ? '#d3c8b2' : it.tone === 'olive' ? '#6b8540' : it.tone === 'rust' ? '#c84f3c' : '#f4e8ce';
    const lip = it.tone === 'sage' ? '#b6c9a0' : it.disabled ? '#ab9f86' : it.tone === 'olive' ? '#495d29' : it.tone === 'rust' ? '#8c3224' : '#c9b58e';
    const hi = it.disabled ? 'rgba(255,255,255,.15)' : 'rgba(255,252,240,.52)';
    const lightTxt = it.tone === 'olive' || it.tone === 'rust';
    E.clayRect(r.x, r.y, r.w, r.h, 16, fill, lip, hi);
    if (sel) {
      ctx.lineWidth = 4; ctx.strokeStyle = '#e69d20';
      E.roundRect(r.x, r.y, r.w, r.h, 16); ctx.stroke();
    }
    // Optional faint clay diorama watermark on the right side of showcase unlock cards
    const bgIm = it.bgIcon ? E.uiSpr(it.bgIcon) : null;
    if (bgIm) {
      ctx.save();
      E.roundRect(r.x, r.y, r.w, r.h, 16); ctx.clip();
      const bh = r.h * 1.15, bw = bh * bgIm.naturalWidth / bgIm.naturalHeight;
      ctx.globalAlpha = it.disabled ? 0.14 : 0.22;
      ctx.drawImage(bgIm, r.x + r.w - bw * 0.88, r.y + (r.h - bh) / 2, bw, bh);
      ctx.restore();
    }
    let tx = r.x + 22;
    const icIm = it.icon ? E.uiSpr(it.icon) : null;
    if (icIm) {
      const box = Math.min(76, r.h - 14);
      const bx = r.x + 10, by = r.y + (r.h - box) / 2;
      E.clayRect(bx, by, box, box, 12, it.col || '#d8c8a4', 'rgba(0,0,0,.22)', 'rgba(255,252,240,.35)', false);
      const pad = 5, sc = Math.min((box - pad * 2) / icIm.naturalWidth, (box - pad * 2) / icIm.naturalHeight);
      const dw = icIm.naturalWidth * sc, dh = icIm.naturalHeight * sc;
      ctx.save(); if (it.disabled && it.tone !== 'sage') ctx.globalAlpha = 0.72;
      ctx.drawImage(icIm, bx + (box - dw) / 2, by + (box - dh) / 2, dw, dh);
      ctx.restore();
      tx = bx + box + 14;
    } else if (it.col) {
      E.clayRect(r.x + 12, r.y + 12, 20, r.h - 24, 7, it.col, 'rgba(0,0,0,.22)', 'rgba(255,255,255,.35)', false);
      tx = r.x + 48;
    }
    if (m.armed === i) {
      const cTxt = it.confirmLabel || m.confirmLabel || 'TAP AGAIN TO PICK';
      E.textOutline(cTxt, r.x + r.w / 2, r.y + r.h / 2, cTxt.length > 22 ? 19 : 22, '#ffe896', '#5a3b08');
      return;
    }
    // Optional right-side price/status pill (for mobile-friendly Armory & Doctrine line items)
    let rightPad = E.input.mode === 'keyboard' ? 32 : 16;
    if (it.badge) {
      const bw = it.badgeW || 92, bh = it.badgeTop ? 30 : 40;
      const bx = r.x + r.w - bw - 12;
      const by = it.badgeTop ? r.y + 10 : r.y + (r.h - bh) / 2;
      const bt = it.badgeTone || 'gold';
      const bf = bt === 'olive' ? '#6b8540' : bt === 'gold' ? '#e8b938' : bt === 'warm' ? '#e2d2b2' : '#c4b89f';
      const bl = bt === 'olive' ? '#495d29' : bt === 'gold' ? '#a87d14' : bt === 'warm' ? '#b8a47e' : '#9c9078';
      const bc = bt === 'olive' ? '#fffdf4' : bt === 'gold' ? '#3b2504' : bt === 'warm' ? '#4a3824' : '#6e6452';
      E.clayRect(bx, by, bw, bh, 11, bf, bl, 'rgba(255,252,240,.38)', false);
      E.text(it.badge, bx + bw / 2, by + bh / 2 + 1, it.badgeTop ? 12.5 : 14.5, bc, 'center', 900, bw - 10);
      if (!it.badgeTop) rightPad = bw + 22;
    }
    const maxTW = r.x + r.w - tx - rightPad;
    const titleMaxW = it.badge && it.badgeTop ? (r.x + r.w - (it.badgeW || 92) - 22 - tx) : maxTW;
    const small = r.w < W * 0.6, ls = small ? 17 : 19, ss = small ? 12.5 : 13;
    const lc = (it.disabled && it.tone !== 'sage') ? '#746a58' : lightTxt ? '#fff9eb' : '#2f2418';
    const sc = (it.disabled && it.tone !== 'sage') ? '#827765' : lightTxt ? '#efe6cf' : '#5e4c36';
    if (it.wrapSub && it.sub) {  // tall info / doctrine card: title, optional colored tag line, wrapped body
      E.text(it.label, tx, r.y + 23, ls, lc, 'left', 900, titleMaxW);
      let bodyY = r.y + 46;
      if (it.tag) {
        E.text(it.tag, tx, r.y + 44, 13, it.tagCol || '#495d29', 'left', 900, maxTW);
        bodyY = r.y + 64;
      }
      const lines = E.wrapLines(it.sub, maxTW, ss);
      lines.forEach((l, j) => E.text(l, tx, bodyY + j * 18, ss, sc, 'left', 700, maxTW));
    } else if (it.tag) { // 3-row upgrade line item: Title, Stat delta tag, Description
      const tall = r.h >= 80;
      E.text(it.label, tx, r.y + (tall ? 21 : 20), ls, lc, 'left', 900, titleMaxW);
      E.text(it.tag, tx, r.y + (tall ? 44 : 41), 12.5, it.tagCol || '#6b5324', 'left', 800, maxTW);
      if (it.sub) E.text(it.sub, tx, r.y + (tall ? 65 : 60), 12, sc, 'left', 700, maxTW);
    } else {
      E.text(it.label, tx, r.y + (it.sub ? r.h * 0.36 : r.h / 2), ls, lc, 'left', 900, titleMaxW);
      if (it.sub) E.text(it.sub, tx, r.y + r.h * 0.72, ss, sc, 'left', 700, maxTW);
    }
    if (E.input.mode === 'keyboard' && !it.badge && i < 9) E.text(String(i + 1), r.x + r.w - 20, r.y + 20, 14, lightTxt ? 'rgba(255,255,255,.7)' : '#8d7a5e');
  }
  function drawMenu() {
    const m = E.menu; if (!m) return; layoutMenu(m);
    if (!m.noDim) {
      ctx.fillStyle = E.scene === 'launch' ? 'rgba(42,30,18,.9)' : 'rgba(42,30,18,.74)';  // launch art is busy: dim harder
      ctx.fillRect(-ox / scale, -oy / scale, innerWidth / scale, innerHeight / scale);
    }
    if (m.scrollable) {
      if (m.title) E.textOutline(m.title, W / 2, m.titleY, 36, m.titleCol || '#fff6de', '#3b2816');
      if (m.sub) E.wrap(m.sub, W / 2, m.subY, W - 44, 19, 15.5, '#f3e5c8');
      // Optional top switching icon tabs (e.g., Army <-> Character in Beta Armory)
      if (m.tabs && m.tabs.length) {
        const gap = 14, totalW = W - 56, tw = (totalW - gap * (m.tabs.length - 1)) / m.tabs.length;
        m.tabs.forEach((tb, ti) => {
          const tx = 28 + ti * (tw + gap), ty = m.tabY, th = m.tabH;
          const act = !!tb.active;
          E.buttons.push({ id: 'tab_' + ti, x: tx, y: ty, w: tw, h: th, pad: 3, onUp: () => { if (!act && tb.act) tb.act(); } });
          E.clayRect(tx, ty, tw, th, 15, act ? '#6b8540' : '#e4d6b8', act ? '#495d29' : '#b7a47e', act ? 'rgba(255,252,240,.42)' : 'rgba(255,252,240,.3)');
          if (act) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffe896'; E.roundRect(tx, ty, tw, th, 15); ctx.stroke(); }
          let lx = tx + 16;
          const ic = tb.icon ? E.uiSpr(tb.icon) : null;
          if (ic) {
            const bx = tx + 8, by = ty + 7, bs = th - 14;
            E.clayRect(bx, by, bs, bs, 10, act ? '#556e30' : '#cfc09e', 'rgba(0,0,0,.2)', 'rgba(255,255,245,.3)', false);
            const sc = Math.min((bs - 8) / ic.naturalWidth, (bs - 8) / ic.naturalHeight);
            const dw = ic.naturalWidth * sc, dh = ic.naturalHeight * sc;
            ctx.drawImage(ic, bx + (bs - dw) / 2, by + (bs - dh) / 2, dw, dh);
            lx = bx + bs + 12;
          }
          const badgeW = tb.count > 0 ? 34 : 0;
          E.text(tb.label, lx, ty + (tb.sub ? th * 0.37 : th / 2 + 1), 16.5, act ? '#fffdf4' : '#4a3824', 'left', 900, tx + tw - lx - badgeW - 10);
          if (tb.sub) E.text(tb.sub, lx, ty + th * 0.72, 11.5, act ? '#e8f0d0' : '#745f42', 'left', 700, tx + tw - lx - badgeW - 10);
          if (tb.count > 0) {
            const px = tx + tw - 34, py = ty + (th - 24) / 2;
            E.clayRect(px, py, 26, 24, 9, '#e8b938', '#a87d14', null, false);
            E.text(String(tb.count), px + 13, py + 13, 12.5, '#3b2504', 'center', 900);
          }
        });
        // Center swap glyph pill sitting cleanly between the two tabs
        if (m.tabs.length === 2) {
          const mx = W / 2, my = m.tabY + m.tabH / 2;
          E.clayRect(mx - 14, my - 14, 28, 28, 14, '#f4e8ce', '#b59f76', 'rgba(255,255,245,.5)', false);
          E.text('⇄', mx, my + 1, 15, '#4a3824', 'center', 900);
        }
      }
      // Scrollable list viewport
      const sy = m.scrollY || 0;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, m.viewTop, W, Math.max(1, m.viewBot - m.viewTop)); ctx.clip();
      m.items.forEach((it, i) => {
        const base = m.rects[i];
        const r = { x: base.x, y: base.y - sy, w: base.w, h: base.h };
        if (r.y + r.h < m.viewTop - 16 || r.y > m.viewBot + 16) return;
        drawMenuItem(m, it, i, r);
      });
      // Subtle top/bottom fade lips when more content is scrolled out of sight
      if (m.maxScroll > 2) {
        if (sy > 2) {
          const tg = ctx.createLinearGradient(0, m.viewTop, 0, m.viewTop + 22);
          tg.addColorStop(0, 'rgba(42,30,18,.58)'); tg.addColorStop(1, 'rgba(42,30,18,0)');
          ctx.fillStyle = tg; ctx.fillRect(0, m.viewTop, W, 22);
        }
        if (sy < m.maxScroll - 2) {
          const bg = ctx.createLinearGradient(0, m.viewBot - 24, 0, m.viewBot);
          bg.addColorStop(0, 'rgba(42,30,18,0)'); bg.addColorStop(1, 'rgba(42,30,18,.62)');
          ctx.fillStyle = bg; ctx.fillRect(0, m.viewBot - 24, W, 24);
        }
      }
      ctx.restore();
      // Sleek matte-clay scrollbar indicator along the right edge
      if (m.maxScroll > 2) {
        const trackX = W - 14, trackY = m.viewTop + 8, trackH = Math.max(40, m.viewBot - m.viewTop - 16);
        const viewH = m.viewBot - m.viewTop;
        const thumbH = Math.max(36, trackH * (viewH / (viewH + m.maxScroll)));
        const thumbY = trackY + (trackH - thumbH) * (sy / m.maxScroll);
        ctx.fillStyle = 'rgba(244,232,206,.18)'; E.roundRect(trackX, trackY, 6, trackH, 3); ctx.fill();
        ctx.fillStyle = 'rgba(244,232,206,.78)'; E.roundRect(trackX, thumbY, 6, thumbH, 3); ctx.fill();
      }
      // Pinned footer button (e.g., Back)
      if (m.footer) {
        const ft = m.footer, fr = { x: 28, y: m.footerY, w: W - 56, h: ft.h || 50 };
        E.buttons.push({ id: 'menuFooter', ...fr, pad: 3, onUp: () => { const fn = ft.act; E.closeMenu(); fn && fn(); } });
        const fFill = ft.tone === 'olive' ? '#6b8540' : ft.tone === 'rust' ? '#c84f3c' : '#f4e8ce';
        const fLip = ft.tone === 'olive' ? '#495d29' : ft.tone === 'rust' ? '#8c3224' : '#c9b58e';
        const fTxt = (ft.tone === 'olive' || ft.tone === 'rust') ? '#fff9eb' : '#2f2418';
        E.clayRect(fr.x, fr.y, fr.w, fr.h, 15, fFill, fLip, 'rgba(255,252,240,.45)');
        E.text(ft.label, fr.x + fr.w / 2, fr.y + fr.h / 2 + 1, 19, fTxt, 'center', 900);
      }
      drawHintBar();
      return;
    }
    const topY = m.rects.length ? m.rects[0].y : H * 0.46;
    const lift = m.subLift || 0; // menus with a long, multi-line sub raise title + sub to keep it above the buttons
    if (m.title) E.textOutline(m.title, W / 2, topY - (m.sub ? 86 : 48) - lift, 38, m.titleCol || '#fff6de', '#3b2816');
    if (m.sub) E.wrap(m.sub, W / 2, topY - 38 - lift, W - 44, 21, 17, '#f3e5c8');
    if (m.secret) E.buttons.push({ id: 'secret', x: 40, y: topY - 56, w: W - 80, h: 36, onUp: m.secret });  // hidden: tap the subtitle
    m.items.forEach((it, i) => drawMenuItem(m, it, i, m.rects[i]));
    drawHintBar();
  }
  function drawHintBar() {
    const mode = E.input.mode; if (mode === 'touch') return;
    const y = H - 28 - E.safeBot;
    ctx.fillStyle = 'rgba(42,30,18,.68)'; ctx.fillRect(0, y - 20, W, 40);
    let hints;
    if (mode === 'pad') { const g = { xbox: ['A', 'B'], ps: ['✕', '○'], switch: ['B', 'A'] }[E.input.padType]; hints = [['✥', 'move'], [g[0], 'select'], [g[1], 'back']]; }
    else hints = [['↑↓', 'move'], ['Space', 'select'], ['1-9', 'pick'], ['Esc', 'back']];
    let x = 20;
    for (const [k, l] of hints) {
      ctx.font = '800 15px system-ui'; const kw = ctx.measureText(k).width + 14;
      E.roundRect(x, y - 12, kw, 24, 6); ctx.fillStyle = '#f3e7cc'; ctx.fill(); E.text(k, x + kw / 2, y, 14, '#2f2418', 'center');
      x += kw + 6; ctx.font = '700 15px system-ui'; const lw = ctx.measureText(l).width; E.text(l, x, y, 14, '#f3e7cc', 'left', 700); x += lw + 16;
    }
  }

  // ---------- upgrades (shared model + Tesla element & fusions) ----------
  E.TYPES = {
    rifle: { name: 'Rifle', col: '#4a86d8', desc: 'Main gun: +30% / +70% damage' },
    fire: { name: 'Fire', col: '#e87838', desc: 'Bullets ignite clay enemies' },
    ice: { name: 'Ice', col: '#69c9e8', desc: 'Bullets chill and slow enemies' },
    tesla: { name: 'Tesla', col: '#f2c94c', desc: 'Arcs lightning to nearby foes' },
    steam: { name: 'Steam', col: '#dcd8e8', desc: 'FUSION: scalding cloud burns & slows', fusion: ['fire', 'ice'] },
    flak: { name: 'Flak', col: '#e8a832', desc: 'FUSION: exploding clay shells', fusion: ['rifle', 'fire'] },
    rail: { name: 'Rail', col: '#9b6ee8', desc: 'FUSION: piercing freeze lance', fusion: ['rifle', 'ice'] },
    storm: { name: 'Storm', col: '#78d8ff', desc: 'FUSION: freezing chain lightning', fusion: ['tesla', 'ice'] },
    arc: { name: 'Plasma Arc', col: '#ff9642', desc: 'FUSION: explosive lightning chains', fusion: ['tesla', 'fire'] },
  };
  E.PASSIVES = {
    rate:      { name: 'Drill Sergeant',   col: '#d99828', desc: '+20% fire rate' },
    magnet:    { name: 'Magnet',           col: '#e5b43c', desc: '+60% XP & coin pull range' },
    gates:     { name: 'Lucky Gates',      col: '#3d8ed9', desc: 'Gates charge 25% faster when shot' },
    armor:     { name: 'Clay Shields',     col: '#6b8540', desc: '-25% damage taken' },
    ricochet:  { name: 'Ricochet Rounds',  col: '#58b4e8', desc: 'AOE: Shots bounce +1 foe (Lv 2+: squad bounces too!)', w: 3 },
    shrapnel:  { name: 'Clay Shrapnel',    col: '#e87838', desc: 'AOE: Defeated foes burst, damaging nearby enemies', w: 3 },
    shockwave: { name: 'Shockwave Shells', col: '#d9a438', desc: 'AOE: Periodic explosive blast volleys knock back packs', w: 3 },
  };
  E.fusionOf = (a, b) => { for (const k in E.TYPES) { const f = E.TYPES[k].fusion; if (f && ((f[0] === a && f[1] === b) || (f[0] === b && f[1] === a))) return k; } return null; };
  E.offers = (build, opts) => {
    opts = opts || {};
    const pool = [];
    const fav = opts.favTypes || [];
    const ownedBase = Object.keys(build.types);
    if (ownedBase.length < (build.maxTypes || 4)) for (const k of ['rifle', 'fire', 'ice', 'tesla']) if (!build.types[k]) pool.push({ kind: 'new', k, w: fav.includes(k) ? 6 : 3 });
    for (const k of ownedBase) if (build.types[k] < 3) pool.push({ kind: 'up', k, w: fav.includes(k) ? 7 : 4 });
    if (!opts.noPassives) for (const k in E.PASSIVES) if ((build.passives[k] || 0) < 3) pool.push({ kind: 'pas', k, w: E.PASSIVES[k].w || 2 });
    if (opts.extra) for (const x of opts.extra) pool.push(x);
    const fus = [];
    if (opts.fusionCards) {
      for (let i = 0; i < ownedBase.length; i++) for (let j = i + 1; j < ownedBase.length; j++) {
        const a = ownedBase[i], b = ownedBase[j]; const f = E.fusionOf(a, b);
        if (f && build.types[a] >= 3 && build.types[b] >= 3) fus.push({ kind: 'fuse', k: f, a, b });
      }
    }
    const out = fus.slice(0, 1);
    while (out.length < 3 && pool.length) {
      let tot = pool.reduce((s, p) => s + p.w, 0), r = E.rnd() * tot, i = 0;
      for (; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) break; }
      out.push(pool.splice(Math.min(i, pool.length - 1), 1)[0]);
    }
    if (!out.length) out.push({ kind: 'heal' });
    return out;
  };
  E.offerItem = (o, build) => {
    if (o.kind === 'new') return { label: 'NEW: ' + E.TYPES[o.k].name, sub: E.TYPES[o.k].desc, col: E.TYPES[o.k].col };
    if (o.kind === 'up') return { label: E.TYPES[o.k].name + ' → Lv ' + (build.types[o.k] + 1) + (build.types[o.k] + 1 === 3 ? ' (MAX, can fuse)' : ''), sub: 'Stronger hits and effects', col: E.TYPES[o.k].col };
    if (o.kind === 'pas') return { label: E.PASSIVES[o.k].name + ' ' + ((build.passives[o.k] || 0) + 1) + '/3', sub: E.PASSIVES[o.k].desc, col: E.PASSIVES[o.k].col || '#8e846c' };
    if (o.kind === 'custom') return { label: o.label, sub: o.sub, col: o.col };
    if (o.kind === 'fuse') return { label: 'FUSE: ' + E.TYPES[o.a].name + ' + ' + E.TYPES[o.b].name + ' → ' + E.TYPES[o.k].name, sub: E.TYPES[o.k].desc, col: E.TYPES[o.k].col };
    return { label: '+30 HP', sub: 'Everything is maxed', col: '#699944' };
  };
  E.applyOffer = (o, build) => {
    if (o.kind === 'new') build.types[o.k] = 1;
    else if (o.kind === 'up') build.types[o.k]++;
    else if (o.kind === 'pas') build.passives[o.k] = (build.passives[o.k] || 0) + 1;
    else if (o.kind === 'custom') o.apply();
    else if (o.kind === 'fuse') { delete build.types[o.a]; delete build.types[o.b]; build.types[o.k] = 3; }
  };
  E.levelUp = (build, onPicked, opts) => {
    const offers = E.offers(build, opts);
    E.sfx('level');
    if (E.test.autopick) { const pr = { fuse: 0, up: 1, new: 2, custom: 3, pas: 3, heal: 4 }; const o = offers.slice().sort((a, b) => pr[a.kind] - pr[b.kind])[0]; E.applyOffer(o, build); onPicked(o); return; }
    E.openMenu({ title: 'LEVEL UP', sub: 'Choose a clay upgrade', confirmTouch: true, items: offers.map(o => Object.assign(E.offerItem(o, build), { act: () => { E.applyOffer(o, build); onPicked(o); } })) });
  };

  // ---------- floating text, matte clay crumbs, cotton puffs & tumbling toy pieces ----------
  E.fx = [];
  E.pop = (x, y, s, col, size) => E.fx.push({ x, y, s, col, size: size || 26, t: 0, life: 0.9, kind: 'text' });
  E.burst = (x, y, col, n) => {
    for (let i = 0; i < n; i++) {
      const a = E.rr(0, 6.28), sp = E.rr(55, 190);
      E.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: E.rr(4, 14), vz: E.rr(80, 175), r: E.rr(3.2, 6.2), col, t: 0, life: E.rr(.35, .62), kind: 'crumb' });
    }
  };
  E.puff = (x, y, r, col, n) => {
    n = n || 4; col = col || '#ebe1cc';
    for (let i = 0; i < n; i++) {
      const a = E.rr(0, 6.28), sp = E.rr(10, 46);
      E.fx.push({ x: x + E.rr(-r * .3, r * .3), y: y + E.rr(-r * .3, r * .3), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12, r: r * E.rr(.65, 1.15), col, t: 0, life: E.rr(.35, .6), kind: 'puff' });
    }
  };
  E.popPiece = (x, y, shape, col) => {
    const a = E.rr(0, 6.28), sp = E.rr(45, 120);
    E.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 12, vz: E.rr(125, 185), rot: E.rr(0, 6.28), vr: E.rr(-10, 10), shape: shape || 'helmet', col: col || '#c9453c', t: 0, life: 0.85, kind: 'piece' });
  };
  function updFx(dt) {
    for (let i = E.fx.length - 1; i >= 0; i--) {
      const f = E.fx[i]; f.t += dt;
      if (f.kind === 'crumb' || f.kind === 'piece') {
        f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96;
        f.vz -= 520 * dt; f.z += f.vz * dt;
        if (f.z < 0) { f.z = 0; f.vz = -f.vz * 0.45; f.vx *= 0.72; f.vy *= 0.72; }
        if (f.rot !== undefined) f.rot += f.vr * dt;
      } else if (f.kind === 'puff') {
        f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.92; f.vy *= 0.92;
      } else {
        f.y -= 42 * dt;
      }
      if (f.t > f.life) E.fx.splice(i, 1);
    }
    if (E.fx.length > 420) E.fx.splice(0, E.fx.length - 420);
  }
  function drawFx() {
    for (const f of E.fx) {
      const p = f.t / f.life, a = Math.max(0, 1 - p);
      if (f.kind === 'puff') {
        const sc = 0.7 + Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * 0.65;
        const rr = f.r * sc;
        ctx.globalAlpha = a * 0.78;
        ctx.fillStyle = 'rgba(65,48,28,.16)';
        ctx.beginPath(); ctx.arc(f.x + 3, f.y + 4, rr, 0, 7); ctx.fill();
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,252,240,.35)';
        ctx.beginPath(); ctx.arc(f.x - rr * .24, f.y - rr * .24, rr * .45, 0, 7); ctx.fill();
      } else if (f.kind === 'crumb') {
        const r = f.r * (1 - p * 0.45);
        ctx.globalAlpha = Math.min(1, a * 1.6);
        ctx.fillStyle = 'rgba(42,27,12,.22)';
        ctx.beginPath(); ctx.ellipse(f.x + 2, f.y + 3, r * 1.05, r * 0.6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.arc(f.x, f.y - f.z, r, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,235,.38)';
        ctx.beginPath(); ctx.arc(f.x - r * .28, f.y - f.z - r * .28, r * .4, 0, 7); ctx.fill();
      } else if (f.kind === 'piece') {
        ctx.globalAlpha = Math.min(1, a * 2);
        ctx.fillStyle = 'rgba(42,27,12,.24)';
        ctx.beginPath(); ctx.ellipse(f.x + 3, f.y + 4, 8, 4.5, 0, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(f.x, f.y - f.z); ctx.rotate(f.rot);
        if (f.shape === 'helmet') {
          ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(0, 0, 6.5, Math.PI, 0); ctx.lineTo(7.5, 2.5); ctx.lineTo(-7.5, 2.5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,248,230,.32)'; ctx.beginPath(); ctx.arc(-2, -2.5, 2.5, 0, 7); ctx.fill();
        } else if (f.shape === 'brick') {
          ctx.fillStyle = f.col; E.roundRect(-6, -4, 12, 8, 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,245,220,.28)'; ctx.fillRect(-5, -3, 10, 2);
        } else if (f.shape === 'shard') {
          ctx.fillStyle = f.col; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(5, 2); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = f.col; E.roundRect(-7, -4, 14, 8, 4); ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.globalAlpha = a;
        E.textOutline(f.s, f.x, f.y, f.size, f.col, '#352514');
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- scenes, Settings, Update & Toy Box ----------
  E.pauseBtnRect = () => ({ x: E.settings.side === 'right' ? W - 68 : 12, y: E.safeTop + 10, w: 56, h: 56 });

  async function pullUpdate(backFn) {
    const showMsg = (title, sub) => E.openMenu({
      title, sub, back: backFn,
      items: [{ label: 'Back', key: 'B', tone: 'olive', act: backFn }],
    });
    if (navigator.onLine === false) {
      showMsg('OFFLINE', 'Connect to the internet first to pull the newest version. Your offline copy is untouched.');
      return;
    }
    E.openMenu({ title: 'UPDATING…', sub: 'Checking server for the latest build (' + E.cache + ')', items: [] });
    try {
      // Verify the server is reachable BEFORE touching any offline cache. sw.js is never cached
      // (and ?upd bypasses the worker), so this fails when offline instead of answering from the cache.
      const res = await fetch('./sw.js?upd=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const body = await res.text();
      if (!/claybrigade-/.test(body)) throw new Error('unexpected reply');
      // Only clear this game's own caches (GitHub Pages shares origin across sites)
      if ('caches' in window) {
        const ks = await caches.keys();
        await Promise.all(ks.filter(k => k.startsWith('claybrigade-')).map(k => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) { try { await r.update(); await r.unregister(); } catch (_) {} }
      }
      // Hard-reload cleanly with cache-busting param (keeps localStorage Toy Box & settings intact)
      const url = new URL(location.href);
      url.searchParams.set('u', String(Date.now()));
      location.replace(url.toString());
    } catch (err) {
      showMsg('UPDATE FAILED', 'Could not reach the server (' + (err && err.message ? err.message : 'offline') + '). Your cached copy was kept.');
    }
  }
  E.pullUpdate = pullUpdate;

  // Easter egg for testing: tap the build line in Settings 5 times (or press J 5 times) -> unlock everything.
  let secretTaps = 0, secretT = 0;
  function secretTap(backFn) {
    const now = performance.now();
    secretTaps = now - secretT < 1500 ? secretTaps + 1 : 1; secretT = now;
    if (secretTaps >= 5) { secretTaps = 0; confirmUnlockAll(backFn); }
    else { if (secretTaps >= 3) E.sfx('move'); openSettings(backFn); }
  }
  function confirmUnlockAll(backFn) {
    E.openMenu({ title: 'Unlock everything?', titleCol: '#ffe875', sub: 'Testing cheat: maxes upgrades, unlocks all strikes, difficulties, kits, Endless and intel, +5000 coins.', top: Math.max(E.safeTop + 230, H * 0.32), back: () => openSettings(backFn), items: [
      { label: 'Cancel', key: 'K', tone: 'olive', act: () => openSettings(backFn) },
      { label: 'Unlock everything', key: 'Y', col: '#e5b43c', act: () => {
        const m = E.meta;
        E.META_UPS.forEach(u => { m.up[u.k] = u.max; });
        E.ARCH_ORDER.forEach(k => { m.armory[k] = E.ARCHETYPES[k].max; });
        m.strikes = E.STRIKES.map(x => x.k);
        m.diffClears = { recruit: Math.max(1, m.diffClears.recruit || 0), veteran: Math.max(1, m.diffClears.veteran || 0), commander: Math.max(1, m.diffClears.commander || 0), general: Math.max(1, m.diffClears.general || 0) };
        m.clears = Math.max(1, m.clears); m.bestStage = 4; m.endlessUnlocked = true;
        m.seen = E.FOES.map(f => f.k); m.bossSeen = [0, 1, 2, 3];
        m.bank += 5000; E.saveMeta(); E.sfx('win');
        if (E.scene === 'play') openSettings(backFn); else showLaunch();
      } },
    ] });
  }
  function openSettings(backFn) {
    const stickLabels = { floating: 'Floating', 'fixed-left': 'Fixed left', 'fixed-right': 'Fixed right', off: 'Off' };
    const order = ['floating', 'fixed-left', 'fixed-right', 'off'];
    E.openMenu({
      title: 'SETTINGS',
      sub: 'Current build: ' + E.version + ' (' + E.cache + ')',
      back: backFn,
      items: [
        { label: 'Stick: ' + stickLabels[E.settings.stick], sub: 'Tap to switch movement stick', key: 'S', act: () => { E.settings.stick = order[(order.indexOf(E.settings.stick) + 1) % 4]; E.saveSettings(); openSettings(backFn); } },
        { label: 'Stick size: ' + Math.round(E.settings.stickSize * 100) + '%', key: 'Z', act: () => { E.settings.stickSize = E.settings.stickSize >= 1.3 ? 0.7 : +(E.settings.stickSize + 0.15).toFixed(2); E.saveSettings(); openSettings(backFn); } },
        { label: 'Button side: ' + (E.settings.side === 'right' ? 'Right' : 'Left'), key: 'B', act: () => { E.settings.side = E.settings.side === 'right' ? 'left' : 'right'; E.saveSettings(); openSettings(backFn); } },
        { label: 'SFX: ' + Math.round(E.settings.sfx * 100) + '%', key: 'V', act: () => { E.settings.sfx = E.settings.sfx >= 1 ? 0 : +(E.settings.sfx + 0.25).toFixed(2); E.saveSettings(); openSettings(backFn); } },
        { label: 'Music: ' + Math.round(E.settings.bgm * 100) + '%', key: 'M', act: () => { E.settings.bgm = E.settings.bgm >= 1 ? 0 : +(E.settings.bgm + 0.25).toFixed(2); E.saveSettings(); updateBgm(); openSettings(backFn); } },
        { label: 'Update & reload  (' + E.version + ')', sub: 'Pull newest build & refresh cache (keeps saves)', key: 'U', col: '#3d8ed9', act: () => pullUpdate(() => openSettings(backFn)) },
        { label: 'Reset progress', sub: 'Start over: coins, upgrades, strikes, intel', key: 'R', tone: 'rust', act: () => confirmReset(backFn) },
        { label: 'Back', key: 'X', tone: 'olive', act: backFn },
      ],
      itemH: 56, gap: 8, top: Math.max(E.safeTop + 140, H * 0.19),
      secret: () => secretTap(backFn), secretKey: 'KeyJ',
    });
  }
  E.openSettings = openSettings;
  function confirmReset(backFn) {
    E.openMenu({ title: 'Reset all progress?', sub: 'Coins, upgrades, strikes, medals and Field Guide intel are wiped. Settings stay. This cannot be undone.', top: Math.max(E.safeTop + 230, H * 0.32), back: () => openSettings(backFn), items: [
      { label: 'Keep my progress', key: 'K', tone: 'olive', act: () => openSettings(backFn) },
      { label: 'Yes, reset everything', key: 'Y', tone: 'rust', act: () => { E.meta = META_DEF(); E.saveMeta(); E.sfx('lose'); showLaunch(); } },
    ] });
  }

  function openPause() {
    if (E.scene !== 'play' || E.menu) return;
    const trLabels = { auto: 'Auto (by stage)', main: 'Clay Battalion', clockwork: 'Clockwork March' };
    const trOrder = ['auto', 'main', 'clockwork'];
    E.openMenu({ title: 'PAUSED', sub: E.game.title + ' · ' + E.version + ' (' + E.cache + ')', back: () => {}, items: [
      { label: 'Resume', key: 'R', tone: 'olive', act: () => {} },
      { label: 'SFX: ' + Math.round(E.settings.sfx * 100) + '%', key: 'V', act: () => { E.settings.sfx = E.settings.sfx >= 1 ? 0 : +(E.settings.sfx + 0.25).toFixed(2); E.saveSettings(); openPause(); } },
      { label: 'Music: ' + Math.round(E.settings.bgm * 100) + '%', key: 'M', act: () => { E.settings.bgm = E.settings.bgm >= 1 ? 0 : +(E.settings.bgm + 0.25).toFixed(2); E.saveSettings(); updateBgm(); openPause(); } },
      { label: 'Track: ' + (trLabels[E.settings.track] || 'Auto'), sub: 'Tap to switch battle BGM', key: 'T', col: '#d99838', act: () => { E.settings.track = trOrder[(trOrder.indexOf(E.settings.track) + 1) % 3]; E.saveSettings(); updateBgm(); openPause(); } },
      { label: 'Settings & Update', sub: 'Controls, layout & pull latest version', key: 'S', col: '#3d8ed9', act: () => openSettings(openPause) },
      { label: 'Quit run', sub: 'Banks a smaller share of coins', key: 'Q', tone: 'rust', act: () => confirmQuit() },
    ], itemH: 66, gap: 10, top: Math.max(E.safeTop + 142, H * 0.20) });
  }
  function confirmQuit() {
    E.openMenu({ title: 'Quit this run?', sub: 'You still bank part of the coins you earned.', back: openPause, items: [
      { label: 'Keep playing', key: 'K', tone: 'olive', act: () => {} },
      { label: 'Quit run', key: 'Q', tone: 'rust', act: () => endRun(false, 'Retreated') },
    ] });
  }
  E.openPause = openPause;

  // ---------- Field Guide: enemies & bosses, each with a detail page ----------
  const dots = (v, steps) => { let n = 1; for (const t of steps) if (v > t) n++; return '●'.repeat(n) + '○'.repeat(steps.length + 1 - n); };
  function openFieldGuide() {
    const m = E.meta, bossKnown = E.BOSSES.filter((b, i) => m.bossSeen.includes(i)).length;
    const killTotal = Object.values(m.kills).reduce((a, b) => a + b, 0);
    E.openMenu({
      title: 'FIELD GUIDE',
      sub: 'Intel on everything you have met in battle',
      back: showLaunch,
      items: [
        { label: 'Enemies  (' + m.seen.length + '/' + E.FOES.length + ')', sub: 'Toughness, speed, how to beat them · ' + killTotal + ' defeated', key: 'E', col: '#c84238', icon: 'grunt_0', h: 72, act: () => openFoeList(0) },
        { label: 'Bosses  (' + bossKnown + '/' + E.BOSSES.length + ')', sub: 'The four stage bosses and how to break them', key: 'O', col: '#a8503a', h: 72, act: () => openBossList() },
        { label: 'Back', key: 'B', tone: 'olive', act: showLaunch },
      ],
      itemH: 60, gap: 10, top: Math.max(E.safeTop + 150, H * 0.22),
    });
  }
  E.openFieldGuide = openFieldGuide;
  function openFoeList(page) {
    const perPage = 6, totalPages = Math.ceil(E.FOES.length / perPage);
    page = Math.max(0, Math.min(totalPages - 1, page || 0));
    const items = E.FOES.slice(page * perPage, page * perPage + perPage).map(f => {
      const known = E.meta.seen.includes(f.k), kills = E.meta.kills[f.k] || 0;
      return {
        label: known ? f.name : '???',
        sub: known ? f.tier + ' · ' + kills + ' defeated · tap for intel' : f.tier + ' · meet it in battle to unlock',
        col: known ? f.col : '#9c927d', icon: known ? E.FOE_ICON[f.k] : null,
        disabled: !known, act: () => openFoe(f.k, page),
      };
    });
    if (totalPages > 1) items.push({ label: 'Next page  (' + (page + 1) + '/' + totalPages + ')', key: 'N', col: '#3d8ed9', h: 48, act: () => openFoeList((page + 1) % totalPages) });
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 48, act: openFieldGuide });
    E.openMenu({
      title: 'ENEMIES',
      sub: 'Intel discovered: ' + E.meta.seen.length + '/' + E.FOES.length,
      back: openFieldGuide,
      items, itemH: 58, gap: 8, top: Math.max(E.safeTop + 124, H * 0.17),
    });
  }
  function openFoe(k, page) {
    const f = E.FOES.find(x => x.k === k), st = (E.FOE_STATS || {})[k];
    if (!f) return openFoeList(page);
    const speed = !st ? '?' : k === 'heli' ? 'Flies' : st.sp === 0 ? 'Stays put' : dots(st.sp, [25, 40, 60, 130]);
    const hit = !st ? '?' : k === 'heli' ? 'Bombs' : dots(st.dmg, [14, 17, 22, 30]);
    E.openMenu({
      title: f.name.toUpperCase(), titleCol: '#ffe0c8',
      sub: f.tier + ' · ' + (E.meta.kills[k] || 0) + ' defeated',
      back: () => openFoeList(page),
      items: [
        { info: true, label: 'Intel', sub: f.tip, wrapSub: true, col: f.col, icon: E.FOE_ICON[k], h: 92 },
        { info: true, label: 'Toughness  ' + (st ? dots(st.hp, [20, 40, 80, 150]) : '?'), sub: 'Speed  ' + speed + '     Hits  ' + hit, col: f.col, h: 64 },
        { info: true, label: 'How to beat it', sub: f.beat || 'Keep shooting!', wrapSub: true, col: '#6b8c42', h: 92 },
        { label: 'Back', key: 'B', tone: 'olive', h: 52, act: () => openFoeList(page) },
      ],
      itemH: 60, gap: 9, top: Math.max(E.safeTop + 150, H * 0.2),
    });
  }
  E.openBossList = () => openBossList();
  function openBossList() {
    const m = E.meta;
    const items = E.BOSSES.map((b, i) => {
      const known = m.bossSeen.includes(i), beaten = m.bestStage > i;
      return {
        label: known ? b.name + (beaten ? '  ✓' : '') : '???',
        sub: known ? b.stage + (beaten ? ' · defeated · tap for intel' : ' · not beaten yet · tap for intel') : b.stage + ' · reach it to unlock',
        col: known ? b.col : '#9c927d', icon: known ? E.BOSS_ICON[i] : null, disabled: !known, act: () => openBoss(i),
      };
    });
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 50, act: openFieldGuide });
    E.openMenu({ title: 'BOSSES', sub: 'Stage bosses met: ' + E.BOSSES.filter((b, i) => m.bossSeen.includes(i)).length + '/4', back: openFieldGuide, items, itemH: 62, gap: 9, top: Math.max(E.safeTop + 140, H * 0.2) });
  }
  function openBoss(i) {
    const b = E.BOSSES[i], beaten = E.meta.bestStage > i;
    E.openMenu({
      title: b.name.toUpperCase(), titleCol: '#ffe0c8',
      sub: b.stage + (beaten ? ' · defeated' : ' · not beaten yet'),
      back: openBossList,
      items: [
        { info: true, label: 'How to beat it', sub: b.tip, wrapSub: true, col: b.col, icon: E.BOSS_ICON[i], h: 110 },
        { label: 'Back', key: 'B', tone: 'olive', h: 52, act: openBossList },
      ],
      itemH: 60, gap: 10, top: Math.max(E.safeTop + 150, H * 0.22),
    });
  }

  // ---------- Command Strikes shop (buy & equip) ----------
  function openStrikes() {
    const m = E.meta;
    const items = E.STRIKES.map(s => {
      const owned = m.strikes.includes(s.k), eq = m.strike === s.k;
      return {
        label: s.name + (eq ? '  ✓ EQUIPPED' : owned ? '' : '   ● ' + s.cost),
        sub: s.desc + (eq ? '' : owned ? ' · tap to equip' : m.bank < s.cost ? ' · need ' + (s.cost - m.bank) + ' more' : ' · tap to buy & equip'),
        col: eq ? '#6b8c42' : owned ? s.col : m.bank >= s.cost ? '#e5b43c' : '#b8ad96',
        icon: s.icon, bgIcon: s.icon,
        disabled: !owned && m.bank < s.cost,
        act: () => {
          if (!owned) { m.bank -= s.cost; m.strikes.push(s.k); E.sfx('fuse'); }
          else E.sfx('pick');
          m.strike = s.k; E.saveMeta(); openStrikes();
        },
      };
    });
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 48, act: showLaunch });
    E.openMenu({
      title: 'COMMAND STRIKES',
      sub: 'Bank: ● ' + m.bank + ' · buy once, equip one for your runs',
      back: showLaunch,
      items, itemH: 60, gap: 8, top: Math.max(E.safeTop + 116, H * 0.155),
    });
  }
  E.openStrikes = openStrikes;

  // ---------- Upgrades (permanent Toy Box perks) ----------
  function openToyBox(backFn) {
    const back = typeof backFn === 'function' ? backFn : showLaunch;
    const m = E.meta;
    const items = E.META_UPS.map(u => {
      const lv = Math.min(u.max, m.up[u.k] || 0), maxed = lv >= u.max, cost = maxed ? 0 : u.costs[lv];
      return {
        half: true,
        label: u.name + (maxed ? '  MAX' : '  ● ' + cost),
        sub: '★'.repeat(lv) + '☆'.repeat(u.max - lv) + '  ' + u.desc,
        col: maxed ? '#6b8c42' : m.bank >= cost ? '#e5b43c' : '#9c927d',
        disabled: maxed || m.bank < cost, h: 62,
        act: () => { m.bank -= cost; m.up[u.k] = lv + 1; E.saveMeta(); E.sfx('gateGood'); openToyBox(back); },
      };
    });
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 50, act: back });
    const stars = m.stars.reduce((a, b) => a + b, 0);
    E.openMenu({
      title: 'UPGRADES',
      sub: 'Bank: ● ' + m.bank + ' · Medals: ' + stars + '/12 · Clears: ' + m.clears,
      back,
      items, itemH: 62, gap: 8, top: Math.max(E.safeTop + 128, H * 0.17),
    });
  }
  E.openToyBox = openToyBox;

  // ---------- run setup pickers ----------
  function openDifficulty() {
    const m = E.meta, cur = E.diffObj();
    const items = E.DIFFS.map(d => {
      const ok = d.req();
      return {
        label: d.badge + '  ' + d.name + (d.k === cur.k ? '  ✓' : ''),
        sub: ok ? d.desc : '🔒 ' + d.reqTxt,
        col: ok ? d.col : '#9c927d', disabled: !ok,
        act: () => { m.diff = d.k; E.saveMeta(); showLaunch(); },
      };
    });
    if (m.endlessUnlocked) {
      items.push({
        label: 'Mode: ' + (m.mode === 'endless' ? 'Endless Siege' : '4-Stage Campaign'),
        sub: m.mode === 'endless' ? 'Infinite waves & deep enemy reveals · tap to switch' : 'March to the Fortress Gate · tap to switch',
        key: 'E', col: '#6b8c42', act: () => { m.mode = m.mode === 'endless' ? 'campaign' : 'endless'; E.saveMeta(); openDifficulty(); },
      });
    }
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 50, act: showLaunch });
    E.openMenu({ title: 'DIFFICULTY', sub: 'Harder levels pay more coins and bring new enemies', back: showLaunch, items, itemH: 62, gap: 9, top: Math.max(E.safeTop + 140, H * 0.2) });
  }
  const KIT_LOCK = { general: 'Clear Commander to unlock' };
  function openKits() {
    const m = E.meta;
    const items = Object.keys(E.KITS).map(k => {
      const kit = E.KITS[k], ok = kit.req();
      return {
        label: kit.name + (m.kit === k ? '  ✓' : ''),
        sub: ok ? kit.desc : '🔒 ' + (KIT_LOCK[k] || 'Locked'),
        col: ok ? '#c95c3c' : '#9c927d', disabled: !ok,
        act: () => { m.kit = k; E.saveMeta(); showLaunch(); },
      };
    });
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 50, act: showLaunch });
    E.openMenu({ title: 'STARTER KIT', sub: 'What you start each run with', back: showLaunch, items, itemH: 62, gap: 9, top: Math.max(E.safeTop + 140, H * 0.2) });
  }

  // ---------- Beta Mode: Commander Doctrine & Mobile-Friendly Armory / Character Upgrades ----------
  function openCommanders() {
    const m = E.meta;
    const items = E.CMDR_ORDER.map(k => {
      const c = E.COMMANDERS[k], eq = m.cmdr === k;
      return {
        label: c.name,
        tag: c.biasTxt,
        tagCol: eq ? '#495d29' : c.col,
        sub: c.rule + '\n' + c.trade,
        wrapSub: true, h: 126, col: eq ? '#6b8c42' : c.col, icon: c.icon,
        tone: eq ? 'sage' : null,
        badge: eq ? '✓ ACTIVE' : 'SELECT', badgeTop: true, badgeW: 86, badgeTone: eq ? 'olive' : 'warm',
        act: () => { m.cmdr = k; E.saveMeta(); E.sfx('gateGood'); showLaunch(); },
      };
    });
    E.openMenu({
      title: 'COMMANDER DOCTRINE',
      sub: 'Unit bias & rear slots · merge 3 matching troops into ★ → ★★ → ★★★',
      scrollable: true, back: showLaunch, items, itemH: 126, gap: 10,
      footer: { label: 'Back', key: 'B', tone: 'olive', h: 50, act: showLaunch },
    });
  }
  E.openCommanders = openCommanders;

  let armoryTab = 'army'; // 'army' | 'hero'
  function openArmory(backFn, tab, scrollY, noDelay) {
    const back = typeof backFn === 'function' ? backFn : showLaunch;
    if (tab === 'army' || tab === 'hero') armoryTab = tab;
    const m = E.meta, cmdr = E.cmdrObj();
    const armLeft = E.ARCH_ORDER.filter(k => (m.armory[k] || 0) < E.ARCHETYPES[k].max && m.bank >= E.ARCHETYPES[k].costs[m.armory[k] || 0]).length;
    const upsLeft = E.META_UPS.filter(u => (m.up[u.k] || 0) < u.max && m.bank >= u.costs[m.up[u.k] || 0]).length;
    const isHero = armoryTab === 'hero';
    const menuRef = {};
    const items = isHero ? E.META_UPS.map(u => {
      const lv = Math.min(u.max, m.up[u.k] || 0), maxed = lv >= u.max, cost = maxed ? 0 : u.costs[lv];
      const stars = '★'.repeat(lv) + '☆'.repeat(u.max - lv);
      const prog = maxed ? 'MAX · ' + u.stat(lv) : (lv > 0 ? u.stat(lv) + ' → ' + u.stat(lv + 1) : 'Next: ' + u.stat(1));
      return {
        label: u.name + '  ' + stars,
        tag: prog,
        tagCol: maxed ? '#495d29' : '#3b6e28',
        sub: u.desc,
        icon: u.icon, col: maxed ? '#6b8c42' : (u.col || '#e5b43c'),
        tone: maxed ? 'sage' : null,
        badge: maxed ? 'MAX ✓' : '● ' + cost,
        badgeTone: maxed ? 'olive' : m.bank >= cost ? 'gold' : 'muted',
        disabled: maxed || m.bank < cost, h: 82,
        act: () => { m.bank -= cost; m.up[u.k] = lv + 1; E.saveMeta(); E.sfx('gateGood'); openArmory(back, 'hero', menuRef.scrollY || 0, true); },
      };
    }) : E.ARCH_ORDER.map(k => {
      const u = E.ARCHETYPES[k];
      const lv = Math.min(u.max, m.armory[k] || 0), maxed = lv >= u.max, cost = maxed ? 0 : u.costs[lv];
      const aff = (cmdr.aff && cmdr.aff[k]) || 1;
      const dNow = Math.round(u.dmg * (1 + 0.26 * lv) * aff);
      const dNxt = Math.round(u.dmg * (1 + 0.26 * (lv + 1)) * aff);
      const rNow = Math.round(lv * 8), rNxt = Math.round((lv + 1) * 8);
      const bNow = E.archBonus(k, lv), bNxt = E.archBonus(k, Math.min(u.max, lv + 1));
      let mile = '';
      if (bNxt.pierce > bNow.pierce) mile = ' · Prc ' + bNow.pierce + '→' + bNxt.pierce;
      else if (bNxt.bounce > bNow.bounce) mile = ' · Bnc ' + bNow.bounce + '→' + bNxt.bounce;
      else if (bNxt.cluster > bNow.cluster) mile = ' · +Cluster!';
      else if (bNxt.twinHomers > bNow.twinHomers) mile = ' · Twin Salvo!';
      else if (bNxt.extraJets > bNow.extraJets) mile = ' · 2-Jet Wing!';
      else if (bNxt.repairMul > bNow.repairMul) mile = ' · +45% Heal!';
      else if (bNxt.splash > bNow.splash) mile = ' · +AOE!';
      else if (bNow.pierce > 0 || bNow.bounce > 0) mile = (bNow.pierce ? ' · Prc ' + bNow.pierce : '') + (bNow.bounce ? ' · Bnc ' + bNow.bounce : '');
      const syn = aff >= 1.15 ? ' (+' + Math.round((aff - 1) * 100) + '%)' : '';
      const lvTag = 'Lv ' + lv + '/' + u.max;
      const statLine = k === 'jet'
        ? (maxed ? 'MAX · Strike DMG ' + dNow + ' · 2-Jet Wing' : 'DMG ' + dNow + '→' + dNxt + (mile || ' · Freq +' + rNow + '→' + rNxt + '%'))
        : (maxed ? 'MAX · DMG ' + dNow + ' · ROF +' + rNow + '%' + mile : 'DMG ' + dNow + '→' + dNxt + ' · ROF +' + rNow + '→' + rNxt + '%' + mile);
      return {
        label: u.name + '  ' + lvTag + syn,
        tag: statLine,
        tagCol: maxed ? '#495d29' : aff >= 1.15 ? '#2d6e28' : '#7a5210',
        sub: u.desc,
        icon: u.icon, col: maxed ? '#6b8c42' : u.col,
        tone: maxed ? 'sage' : null,
        badge: maxed ? 'MAX ✓' : '● ' + cost,
        badgeTone: maxed ? 'olive' : m.bank >= cost ? 'gold' : 'muted',
        disabled: maxed || m.bank < cost, h: 82,
        act: () => { m.bank -= cost; m.armory[k] = lv + 1; E.saveMeta(); E.sfx('gateGood'); openArmory(back, 'army', menuRef.scrollY || 0, true); },
      };
    });
    Object.assign(menuRef, {
      title: isHero ? 'CHARACTER UPGRADES' : 'ARMY ARMORY',
      sub: 'Bank: ● ' + m.bank + (isHero ? ' · Lead Rig & permanent run perks' : ' · 10 Ranks · +26% DMG, +8% ROF & AOE milestones'),
      scrollable: true, scrollY: scrollY || 0, noDelay: !!noDelay,
      back, items, itemH: 82, gap: 9,
      tabs: [
        { icon: 'tank_34', label: 'ARMY', sub: 'Squad units', count: armLeft, active: !isHero, act: () => { E.sfx('flip'); openArmory(back, 'army', 0, true); } },
        { icon: 'smg_0', label: 'CHARACTER', sub: 'Lead & perks', count: upsLeft, active: isHero, act: () => { E.sfx('flip'); openArmory(back, 'hero', 0, true); } },
      ],
      footer: { label: 'Back', key: 'B', tone: 'olive', h: 50, act: back },
    });
    E.openMenu(menuRef);
  }
  E.openArmory = openArmory;

  // ---------- Missions: 3 tracks of goals that pay coins into the bank ----------
  // Progress counts lifetime totals, so every run (won or lost) moves them forward.
  const S = () => E.meta.stats, DC = k => E.meta.diffClears[k] || 0;
  E.MISSIONS = [
    { name: 'Combat', col: '#c95c3c', steps: [
      [80, 'Defeat 80 enemies', 20], [250, 'Defeat 250 enemies', 30], [600, 'Defeat 600 enemies', 45], [1200, 'Defeat 1,200 enemies', 60],
      [2500, 'Defeat 2,500 enemies', 85], [5000, 'Defeat 5,000 enemies', 120], [10000, 'Defeat 10,000 enemies', 170]].map(([n, t, r]) => ({ t, r, n, v: () => S().kills })) },
    { name: 'Field', col: '#3d8ed9', steps: [
      { t: 'Take 6 gates', n: 6, r: 20, v: () => S().gates },
      { t: 'Defeat a boss', n: 1, r: 35, v: () => S().bosses },
      { t: 'Evolve 8 times', n: 8, r: 45, v: () => S().evos },
      { t: 'Take 60 gates', n: 60, r: 55, v: () => S().gates },
      { t: 'Defeat 5 bosses', n: 5, r: 80, v: () => S().bosses },
      { t: 'Evolve 40 times', n: 40, r: 110, v: () => S().evos },
      { t: 'Defeat 15 bosses', n: 15, r: 160, v: () => S().bosses }] },
    { name: 'Campaign', col: '#6b8c42', steps: [
      { t: 'Reach the first boss', n: 1, r: 25, v: () => E.meta.bossSeen.length },
      { t: 'Reach Stage 2', n: 1, r: 40, v: () => E.meta.bestStage },
      { t: 'Reach Stage 3', n: 2, r: 55, v: () => E.meta.bestStage },
      { t: 'Clear Recruit', n: 1, r: 90, v: () => DC('recruit') },
      { t: 'Clear Veteran', n: 1, r: 150, v: () => DC('veteran') },
      { t: 'Clear Commander', n: 1, r: 220, v: () => DC('commander') },
      { t: 'Clear Toy General', n: 1, r: 300, v: () => DC('general') }] },
  ];
  E.missionNow = i => E.MISSIONS[i].steps[E.meta.missions[i]] || null;
  function checkMissions() {
    const m = E.meta, done = [];
    E.MISSIONS.forEach((tr, i) => {
      let st;
      while ((st = tr.steps[m.missions[i]]) && st.v() >= st.n) { m.bank += st.r; m.missions[i]++; done.push(st); }
    });
    if (done.length) E.saveMeta();
    return done;
  }
  E.checkMissions = checkMissions;
  function openMissions(backFn) {
    const back = typeof backFn === 'function' ? backFn : showLaunch;
    const m = E.meta;
    const items = E.MISSIONS.map((tr, i) => {
      const st = E.missionNow(i), step = m.missions[i], of = tr.steps.length;
      if (!st) return { info: true, label: tr.name + ' · all done ✓', sub: 'Every ' + tr.name.toLowerCase() + ' mission complete', col: '#6b8c42', h: 70 };
      const v = Math.min(st.n, st.v());
      return { info: true, label: st.t + '   ● ' + st.r, sub: tr.name + ' ' + (step + 1) + '/' + of + ' · progress ' + v.toLocaleString() + ' / ' + st.n.toLocaleString(), col: tr.col, h: 70 };
    });
    items.push({ label: 'Back', key: 'B', tone: 'olive', h: 50, act: back });
    const total = E.MISSIONS.reduce((a, tr) => a + tr.steps.length, 0), got = m.missions.reduce((a, b) => a + b, 0);
    E.openMenu({ title: 'MISSIONS', sub: 'Coins go straight to your bank · ' + got + '/' + total + ' done', back, items, itemH: 70, gap: 10, top: Math.max(E.safeTop + 140, H * 0.2) });
  }

  function endRun(win, reason) {
    E.scene = 'over'; E.sfx(win ? 'win' : 'lose');
    const bankGain = E.game && E.game.onRunEnd ? E.game.onRunEnd(win) : 0;
    updateBgm();
    const st = E.game.summary ? E.game.summary() : '';
    const done = checkMissions();
    const misTxt = done.map(d => '\n✓ ' + d.t + ' +' + d.r).join('');
    const sub = (reason ? reason + ' · ' : '') + st + (bankGain > 0 ? '\n+' + bankGain + ' coins banked' : '') + (done.length ? '\nMission' + (done.length > 1 ? 's' : '') + ' complete:' + misTxt : '');
    // Leave room for a long, wrapped summary so it never runs under the buttons
    const lines = sub.split('\n').reduce((a, ln) => a + Math.max(1, Math.ceil(ln.length * 8.7 / (W - 44))), 0);
    const endTop = Math.min(H - E.safeBot - 290, Math.max(H * 0.26, E.safeTop + 176 + Math.max(0, lines - 1) * 21));
    const bankBtn = E.meta.beta
      ? { label: 'Armory  ·  ● ' + E.meta.bank, key: 'U', col: '#e5b43c', act: () => openArmory() }
      : { label: 'Upgrades  ·  ● ' + E.meta.bank, key: 'U', col: '#e5b43c', act: () => openToyBox() };
    E.openMenu({
      top: endTop, subLift: Math.max(0, lines - 1) * 21,
      title: win ? 'VICTORY!' : 'GAME OVER',
      titleCol: win ? '#ffe875' : '#ff9885',
      sub,
      items: [
        { label: 'Play again', key: 'R', tone: 'olive', act: () => startRun() },
        bankBtn,
        { label: 'Title screen', key: 'T', act: () => { E.scene = 'launch'; showLaunch(); } },
      ],
    });
  }
  E.endRun = endRun;
  function startRun() {
    E.fx.length = 0; E.closeMenu(); E.seed(E.test.seed || Date.now()); E.tick = 0; E.t = 0; hitstop = 0;
    E.perf.max = 0; E.perf.samples.length = 0;
    E.game.init(); E.scene = 'play';
    unlockAudio();
    updateBgm();
  }
  E.startRun = startRun; E.showLaunch = () => showLaunch();
  function showSplash() {
    E.scene = 'splash';
    E.closeMenu();
    updateBgm();
  }
  function enterMainMenu() {
    if (E.scene !== 'splash') return;
    unlockAudio();
    window.focus(); cv.focus();
    E.sfx('pick');
    showLaunch();
  }
  function showLaunch() {
    E.scene = 'launch';
    updateBgm();
    const m = E.meta, df = E.diffObj(), beta = !!m.beta;
    const modeLabel = beta ? (m.mode === 'endless' ? 'BETA ENDLESS' : 'LAUNCH BETA') : (m.mode === 'endless' ? 'LAUNCH ENDLESS' : 'LAUNCH');
    const kit = E.KITS[m.kit] && E.KITS[m.kit].req() ? E.KITS[m.kit] : E.KITS.infantry;
    const cmdr = E.cmdrObj();
    const st = E.strikeObj(), bossKnown = E.BOSSES.filter((b, i) => m.bossSeen.includes(i)).length;
    const upsLeft = E.META_UPS.filter(u => (m.up[u.k] || 0) < u.max && m.bank >= u.costs[m.up[u.k] || 0]).length;
    const armLeft = E.ARCH_ORDER.filter(k => (m.armory[k] || 0) < E.ARCHETYPES[k].max && m.bank >= E.ARCHETYPES[k].costs[m.armory[k] || 0]).length;
    const betaReady = armLeft + upsLeft;
    const misAct = [0, 1, 2].map(E.missionNow).filter(Boolean), misLeft = misAct.length, misCoins = misAct.reduce((a, x) => a + x.r, 0);
    const strikeBuy = E.STRIKES.filter(s => !m.strikes.includes(s.k) && m.bank >= s.cost).length;
    const items = beta ? [
      { label: modeLabel, sub: df.badge + ' ' + df.name + ' · ' + cmdr.name + ' · ' + st.name, key: 'L', heroBtn: true, h: 74, act: () => { unlockAudio(); window.focus(); cv.focus(); startRun(); } },
      { half: true, label: df.badge + ' ' + df.name, sub: m.mode === 'endless' ? 'Difficulty · Endless' : 'Difficulty', key: 'D', col: df.col, h: 58, act: openDifficulty },
      { half: true, label: cmdr.name, sub: cmdr.biasShort || 'Commander doctrine', key: 'K', col: cmdr.col, icon: cmdr.icon, h: 58, act: openCommanders },
      { half: true, label: 'Armory  ● ' + m.bank, sub: betaReady ? betaReady + ' upgrades ready' : 'Army & Character', key: 'U', col: '#e5b43c', h: 58, act: () => openArmory() },
      { half: true, label: 'Strikes', sub: st.name + (strikeBuy ? ' · ' + strikeBuy + ' to buy' : ''), key: 'C', col: st.col, icon: st.icon, h: 58, act: openStrikes },
      { half: true, label: 'Field Guide', sub: 'Intel ' + m.seen.length + '/' + E.FOES.length + ' · Bosses ' + bossKnown + '/4', key: 'F', col: '#3d8ed9', h: 58, act: openFieldGuide },
      { half: true, label: 'Missions', sub: misLeft ? misLeft + ' active · ● ' + misCoins : 'All complete ✓', key: 'M', col: '#8a5cc4', h: 58, act: () => openMissions() },
    ] : [
      { label: modeLabel, sub: df.badge + ' ' + df.name + ' · ' + kit.name + ' · ' + st.name, key: 'L', heroBtn: true, h: 74, act: () => { unlockAudio(); window.focus(); cv.focus(); startRun(); } },
      { half: true, label: df.badge + ' ' + df.name, sub: m.mode === 'endless' ? 'Difficulty · Endless' : 'Difficulty', key: 'D', col: df.col, h: 58, act: openDifficulty },
      { half: true, label: kit.name, sub: 'Starter kit', key: 'K', col: '#c95c3c', h: 58, act: openKits },
      { half: true, label: 'Strikes', sub: st.name + (strikeBuy ? ' · ' + strikeBuy + ' to buy' : ''), key: 'C', col: st.col, icon: st.icon, h: 58, act: openStrikes },
      { half: true, label: 'Field Guide', sub: 'Intel ' + m.seen.length + '/' + E.FOES.length + ' · Bosses ' + bossKnown + '/4', key: 'F', col: '#3d8ed9', h: 58, act: openFieldGuide },
      { half: true, label: 'Upgrades  ● ' + m.bank, sub: upsLeft ? upsLeft + ' ready to buy' : 'Permanent perks', key: 'U', col: '#e5b43c', h: 58, act: () => openToyBox() },
      { half: true, label: 'Missions', sub: misLeft ? misLeft + ' active · ● ' + misCoins : 'All complete ✓', key: 'M', col: '#8a5cc4', h: 58, act: () => openMissions() },
    ];
    E.openMenu({ title: '', noDim: true, big: true, items, top: () => launchMetrics().btnTop, itemH: 60, gap: 10 });
  }

  // ---------- main loop ----------
  const DT = 1 / 60; let acc = 0, lastT = 0;
  function stepSim() {
    if (hitstop > 0) { hitstop -= DT; updFx(DT * 0.35); return; }
    const t0 = performance.now();
    E.game.update(DT); updFx(DT); E.tick++; E.t += DT;
    const ms = performance.now() - t0;
    const s = E.perf.samples; s.push(ms); if (s.length > 120) s.shift();
    E.perf.last = ms; E.perf.avg = s.reduce((a, b) => a + b, 0) / s.length; if (E.tick > 30) E.perf.max = Math.max(E.perf.max, ms);
    if ((E.tick & 15) === 0) updateBgm();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { lastT = now; return; }
    budget = 4;
    const el = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now;
    readAxis();
    if (E.scene === 'splash') {
      if (E.keyPressed('Pad0') || E.keyPressed('Pad9')) enterMainMenu();
    } else if (E.menu) {
      menuKeys();
      if (E.menu && E.menu.scrollable && E.menu.scrollVel) {
        const m = E.menu;
        m.scrollY = Math.max(0, Math.min(m.maxScroll, (m.scrollY || 0) + m.scrollVel * el));
        m.scrollVel *= Math.pow(0.05, el);
        if (Math.abs(m.scrollVel) < 12 || m.scrollY <= 0 || m.scrollY >= m.maxScroll) m.scrollVel = 0;
      }
    }
    else if (E.scene === 'play') {
      if (E.keyPressed('Escape') | E.keyPressed('Pad9') | E.keyPressed('KeyP')) openPause();
      else if (E.keyPressed('KeyX') | E.keyPressed('Backquote')) E.toggleSpeed();
      else {
        const spd = E.settings.speed === 2 ? 2 : 1;
        const maxSteps = spd === 2 ? 9 : 5;
        acc += el * spd;
        let n = 0;
        while (acc >= DT && n < maxSteps) { if (E.menu || E.scene !== 'play') { acc = 0; break; } stepSim(); acc -= DT; n++; }
        if (n >= maxSteps) acc = 0;
      }
    }
    if (nowPlaying) { nowPlaying.t += el; if (nowPlaying.t >= nowPlaying.life) nowPlaying = null; }
    if (newThreat) { newThreat.t += el; if (newThreat.t >= newThreat.life) newThreat = null; }
    for (const k in pressed) if (k.startsWith('Pad')) pressed[k] = false;
    const d0 = performance.now(); draw(); const dm = performance.now() - d0; E.perf.draw = (E.perf.draw || dm) * 0.95 + dm * 0.05;
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#2b241c'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    E.buttons = [];
    if (E.scene === 'splash') drawSplash();
    else if (E.scene === 'launch') drawLaunch();
    else { E.game.draw(ctx); drawFx(); if (E.scene === 'play') drawHUDCommon(); }
    ctx.restore();
    drawMenu();
    // Now Playing matte-clay mini album toast (shows track title & cover art when music starts/switches)
    if (nowPlaying && E.scene !== 'splash') {
      const np = nowPlaying;
      const a = np.t < 0.35 ? np.t / 0.35 : np.t > np.life - 0.5 ? Math.max(0, (np.life - np.t) / 0.5) : 1;
      const hintBar = E.menu && E.input.mode !== 'touch';  // keep clear of the keyboard / pad hint bar
      const ny = H - (E.scene === 'play' ? 76 : 62) - (hintBar ? 44 : 0) - E.safeBot;
      const nx = E.scene === 'play' && E.settings.side === 'left' ? W - 266 : 14;
      ctx.save();
      ctx.globalAlpha = a * 0.96;
      E.clayRect(nx, ny, 252, 54, 14, 'rgba(244,232,206,.95)', '#bfa880', 'rgba(255,252,240,.55)');
      const im = np.img;
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.save(); E.roundRect(nx + 7, ny + 7, 40, 40, 8); ctx.clip();
        const sc = Math.max(40 / im.naturalWidth, 40 / im.naturalHeight);
        const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
        ctx.drawImage(im, nx + 7 + (40 - dw) / 2, ny + 7 + (40 - dh) / 2, dw, dh);
        ctx.restore();
      }
      E.text('♪ NOW PLAYING', nx + 56, ny + 18, 10, '#7a6345', 'left', 900);
      E.text(np.title, nx + 56, ny + 36, 13, '#2f2316', 'left', 900);
      ctx.restore();
    }
    // First-sighting NEW THREAT discovery banner (non-blocking clay ribbon!)
    if (newThreat && E.scene === 'play') {
      const nt = newThreat;
      const a = nt.t < 0.25 ? nt.t / 0.25 : nt.t > nt.life - 0.5 ? Math.max(0, (nt.life - nt.t) / 0.5) : 1;
      const ny = E.safeTop + 150;
      ctx.save();
      ctx.globalAlpha = a * 0.96;
      E.clayRect(36, ny, W - 72, 54, 15, 'rgba(246,236,214,.96)', '#bfa678', 'rgba(255,253,245,.55)');
      E.clayRect(44, ny + 10, 12, 34, 5, nt.col, 'rgba(0,0,0,.22)', null, false);
      E.text('NEW THREAT: ' + nt.name.toUpperCase(), 66, ny + 19, 13, '#9a2c22', 'left', 900);
      E.text(nt.tip, 66, ny + 38, 11.5, '#473623', 'left', 700);
      ctx.restore();
    }
    const s = E.input.stick;
    if (E.scene === 'play' && !E.menu && E.game.wantsStick && E.settings.stick !== 'off') {
      const fixed = E.settings.stick !== 'floating', r = 70 * E.settings.stickSize;
      const cx = s ? s.cx : fixed ? (E.settings.stick === 'fixed-left' ? 110 : W - 110) : null, cy = s ? s.cy : H - 140 - E.safeBot;
      if (cx !== null) {
        ctx.globalAlpha = s ? .52 : .26; ctx.strokeStyle = '#fff6dc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
        ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(s ? cx + E.input.ax * r : cx, s ? cy + E.input.ay * r : cy, r * .4, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
  }
  function drawDioramaBg() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#a8d3e4'); sky.addColorStop(0.36, '#d9e9e2');
    sky.addColorStop(0.46, '#87a855'); sky.addColorStop(1, '#c8a774');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#759648';
    ctx.beginPath(); ctx.moveTo(0, H * 0.42); ctx.quadraticCurveTo(W * 0.25, H * 0.34, W * 0.55, H * 0.41); ctx.quadraticCurveTo(W * 0.82, H * 0.36, W, H * 0.42); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9a7a52';
    ctx.beginPath(); ctx.moveTo(0, H * 0.465); ctx.quadraticCurveTo(W * 0.5, H * 0.43, W, H * 0.465); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8bc8b';
    ctx.beginPath(); ctx.moveTo(0, H * 0.48); ctx.quadraticCurveTo(W * 0.5, H * 0.445, W, H * 0.48); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    const sun = ctx.createRadialGradient(W * 0.15, H * 0.08, 10, W * 0.15, H * 0.08, W * 0.9);
    sun.addColorStop(0, 'rgba(255,250,230,.36)'); sun.addColorStop(1, 'rgba(255,250,230,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  }
  function drawCoverCard(cx, cy, cw, ch) {
    const pad = 7;
    E.clayRect(cx, cy, cw, ch, 20, '#f5ebd4', '#bda77e', 'rgba(255,253,245,.55)');
    ctx.save();
    E.roundRect(cx + pad, cy + pad, cw - pad * 2, ch - pad * 2, 14);
    ctx.clip();
    if (coverImg.complete && coverImg.naturalWidth > 0) {
      const iw = coverImg.naturalWidth, ih = coverImg.naturalHeight;
      const bw = cw - pad * 2, bh = ch - pad * 2;
      const sc = Math.max(bw / iw, bh / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(coverImg, cx + pad + (bw - dw) / 2, cy + pad + (bh - dh) / 2, dw, dh);
      const sh = ctx.createLinearGradient(0, cy + pad, 0, cy + pad + 42);
      sh.addColorStop(0, 'rgba(255,252,240,.22)'); sh.addColorStop(1, 'rgba(255,252,240,0)');
      ctx.fillStyle = sh; ctx.fillRect(cx + pad, cy + pad, bw, 42);
    } else if (E.game && E.game.drawLaunchHero) {
      ctx.fillStyle = '#d8bc8b'; ctx.fillRect(cx + pad, cy + pad, cw - pad * 2, ch - pad * 2);
      E.game.drawLaunchHero(ctx, W / 2, cy + ch * 0.52);
    }
    ctx.restore();
  }
  function drawSplash() {
    drawDioramaBg();
    const ty = E.safeTop + H * 0.13;
    E.textOutline('CLAY BRIGADE', W / 2 + 2, ty + 6, 58, '#7a4d12', '#4a2e0b');
    E.textOutline('CLAY BRIGADE', W / 2, ty, 58, '#ffd84d', '#5a3a10');
    E.clayRect(W / 2 - 148, ty + 40, 296, 30, 14, '#6b8540', '#495d29', 'rgba(255,255,240,.3)');
    E.text(E.game.title.toUpperCase(), W / 2, ty + 55, 13, '#fff9e6', 'center', 900);

    const cw = W - 48, ch = Math.round(Math.min(242, Math.max(190, H * 0.26)));
    const cy = ty + 94;
    drawCoverCard(24, cy, cw, ch);

    // Gently pulsing TAP TO START matte-clay prompt (captures first gesture for Web Audio!)
    E.t += 1 / 60;
    const pulse = 1 + Math.sin(E.t * 4.2) * 0.035;
    const py = Math.min(H - 120 - E.safeBot, cy + ch + 74);
    ctx.save(); ctx.translate(W / 2, py); ctx.scale(pulse, pulse);
    E.clayRect(-182, -36, 364, 72, 22, '#e8b938', '#a87d14', 'rgba(255,250,225,.48)');
    E.textOutline('TAP TO START', 0, -5, 30, '#fffdf4', '#6b4a0a');
    E.text('Tap, click, or press any key · enables sound', 0, 20, 12, '#593d08', 'center', 800);
    ctx.restore();

    E.text(E.version + ' · cache ' + E.cache, W - 16, H - 18 - E.safeBot, 12, 'rgba(71,54,35,.72)', 'right', 800);
  }
  function drawLaunch() {
    drawDioramaBg();
    const L = launchMetrics(), ty = L.ty;
    E.textOutline('CLAY BRIGADE', W / 2 + 2, ty + 6, 54, '#7a4d12', '#4a2e0b');
    E.textOutline('CLAY BRIGADE', W / 2, ty, 54, '#ffd84d', '#5a3a10');
    const m = E.meta, beta = !!m.beta, stars = m.stars.reduce((a, b) => a + b, 0);
    // Interactive Game Mode Switcher Pill right below the title (Classic <-> Beta: Doctrine & Roster)
    const mr = { x: W / 2 - 178, y: ty + 35, w: 356, h: 32 };
    if (E.menu && E.menu.noDim) {
      E.buttons.push({
        id: 'modeToggle', ...mr,
        onUp: () => { m.beta = !m.beta; E.saveMeta(); E.sfx('flip'); showLaunch(); },
      });
    }
    E.clayRect(mr.x, mr.y, mr.w, mr.h, 15, beta ? '#2f73b0' : '#6b8540', beta ? '#1c4a75' : '#495d29', 'rgba(255,255,245,.34)');
    E.text(beta ? '★ BETA: DOCTRINE & ROSTER   ⇄ CLASSIC' : 'CLASSIC MODE   ⇄ TRY BETA DOCTRINE', W / 2, mr.y + 16, 12, '#fffdf4', 'center', 900);

    if (L.hasRec) {
      const rec = 'BEST STAGE ' + m.bestStage + '/4  ·  ★ ' + stars + '/12' + (m.bestArmy ? '  ·  ARMY ' + m.bestArmy : '');
      E.clayRect(W / 2 - 172, ty + 74, 344, 26, 12, 'rgba(244,232,206,.94)', '#c9b58e', null, false);
      E.text(rec, W / 2, ty + 87, 12, '#4a3824', 'center', 800);
    }

    drawCoverCard(28, L.cardY, L.cardW, L.cardH);
    E.t += 1 / 60;

    // Auto-sized matte-clay instructions card (never clips!)
    if (L.infoH) E.clayRect(28, L.infoY, W - 56, L.infoH, 14, 'rgba(244,232,206,.92)', '#c7b28a', 'rgba(255,255,245,.45)', false);
    const firstLineY = L.infoY + (L.infoH - (L.lines.length - 1) * L.lh) / 2;
    L.lines.forEach((l, i) => E.text(l, W / 2, firstLineY + i * L.lh, 13.5, '#473623', 'center', 700));

    // Cache version stamp at bottom of Launch screen (matches sw.js CACHE automatically)
    const verY = H - (E.input.mode === 'touch' ? 18 : 56) - E.safeBot;
    E.text(E.version + ' · cache ' + E.cache, W - 16, verY, 12, 'rgba(71,54,35,.72)', 'right', 800);

    // Top-right Settings gear button on Launch screen (only when on main launch menu)
    if (E.menu && E.menu.noDim) {
      const gr = { x: W - 62, y: E.safeTop + 12, w: 48, h: 48 };
      E.buttons.push({ id: 'settings', ...gr, onUp: () => openSettings(showLaunch) });
      E.clayRect(gr.x, gr.y, gr.w, gr.h, 13, '#f2e5c9', '#bfa982', 'rgba(255,252,240,.6)');
      E.text('⚙', gr.x + gr.w / 2, gr.y + gr.h / 2 + 1, 24, '#3d2e1e', 'center', 800);
    }
  }
  function drawHUDCommon() {
    const r = E.pauseBtnRect();
    E.buttons.push({ id: 'pause', ...r, onUp: openPause });
    E.clayRect(r.x, r.y, r.w, r.h, 14, '#f2e5c9', '#bfa982', 'rgba(255,252,240,.6)');
    ctx.fillStyle = '#3d2e1e'; ctx.fillRect(r.x + 18, r.y + 15, 7, 26); ctx.fillRect(r.x + 31, r.y + 15, 7, 26);
    // Compact 1x / 2x Speed Toggle button tucked cleanly right below Pause (aligned with the 4 stat chips!)
    const sr = { x: r.x, y: r.y + 64, w: 56, h: 34 };
    const fast = E.settings.speed === 2;
    E.buttons.push({ id: 'speed', ...sr, pad: 4, onUp: E.toggleSpeed });
    E.clayRect(sr.x, sr.y, sr.w, sr.h, 10, fast ? '#e8b938' : 'rgba(244,232,206,.92)', fast ? '#a87d14' : '#c2ad86', fast ? 'rgba(255,252,240,.48)' : null, false);
    E.text(fast ? '2× ▸▸' : '1×', sr.x + sr.w / 2, sr.y + sr.h / 2 + 1, fast ? 13 : 14, fast ? '#3b2404' : '#4a3824', 'center', 900);
    if (DEBUG) E.text('sim ' + E.perf.avg.toFixed(2) + ' ms (max ' + E.perf.max.toFixed(1) + ') · draw ' + (E.perf.draw || 0).toFixed(1) + ' ms', 10, H - 12 - E.safeBot, 12, 'rgba(255,248,230,.8)', 'left', 700);
  }

  // ---------- hidden test hook & URL scenario loader (for Claude / Gemini & dev playtesting) ----------
  function parsePairs(str) {
    const out = {};
    for (const part of String(str).split(',')) {
      const p = part.trim(); if (!p) continue;
      const [k, v] = p.split(':');
      if (k) out[k.trim()] = v != null ? Number(v) : 1;
    }
    return out;
  }
  function parseUrlScenario() {
    try {
      const sp = new URLSearchParams(location.search);
      if (sp.has('scenario')) {
        const raw = sp.get('scenario');
        return JSON.parse(raw.trim().startsWith('{') ? raw : atob(raw));
      }
      if (!sp.has('stage') && !sp.has('squad') && !sp.has('boss') && !sp.has('shop')) return null;
      const cfg = {};
      if (sp.has('beta')) cfg.beta = sp.get('beta') !== '0' && sp.get('beta') !== 'false';
      if (sp.has('cmdr')) cfg.cmdr = sp.get('cmdr');
      if (sp.has('diff')) cfg.diff = sp.get('diff');
      if (sp.has('strike')) cfg.strike = sp.get('strike');
      for (const nk of ['stage', 'sT', 'speed', 'gun', 'veh', 'dmg', 'rate', 'shots', 'pierce', 'bounce', 'coins', 'bank', 'charge', 'slots', 'seed']) {
        if (sp.has(nk)) cfg[nk] = Number(sp.get(nk));
      }
      if (sp.has('boss')) cfg.boss = sp.get('boss') !== '0' && sp.get('boss') !== 'false';
      if (sp.has('shop')) cfg.shop = sp.get('shop') !== '0' && sp.get('shop') !== 'false';
      if (sp.has('autopick')) cfg.autopick = sp.get('autopick') !== '0' && sp.get('autopick') !== 'false';
      if (sp.has('armory')) { const v = sp.get('armory'); cfg.armory = /^\d+$/.test(v) ? Number(v) : parsePairs(v); }
      if (sp.has('up')) { const v = sp.get('up'); cfg.up = /^\d+$/.test(v) ? Number(v) : parsePairs(v); }
      if (sp.has('squad')) cfg.squad = sp.get('squad').split(',').map(s => s.trim()).filter(Boolean);
      if (sp.has('types')) cfg.types = parsePairs(sp.get('types'));
      if (sp.has('passives')) cfg.passives = parsePairs(sp.get('passives'));
      if (sp.has('relics')) cfg.relics = sp.get('relics').split(',').map(s => s.trim()).filter(Boolean);
      if (sp.has('branches')) cfg.branches = sp.get('branches').split(',').map(s => s.trim()).filter(Boolean);
      return cfg;
    } catch (e) { console.warn('Scenario parse error:', e); return null; }
  }
  function loadScenario(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    E.testMode = true; // isolate test scenario so player's localStorage save is never overwritten
    const m = E.meta;
    if (cfg.beta !== undefined) m.beta = !!cfg.beta;
    else if (cfg.cmdr || cfg.armory || cfg.squad || cfg.branches) m.beta = true;
    if (cfg.cmdr && E.COMMANDERS[cfg.cmdr]) m.cmdr = cfg.cmdr;
    if (cfg.diff && E.DIFFS.some(d => d.k === cfg.diff)) { m.diff = cfg.diff; m.diffClears = { recruit: 1, veteran: 1, commander: 1, general: 1 }; }
    if (cfg.strike && E.STRIKES.some(s => s.k === cfg.strike)) { m.strike = cfg.strike; if (!m.strikes.includes(cfg.strike)) m.strikes.push(cfg.strike); }
    if (typeof cfg.bank === 'number') m.bank = cfg.bank;
    if (typeof cfg.armory === 'number') E.ARCH_ORDER.forEach(k => { m.armory[k] = Math.max(0, Math.min(E.ARCHETYPES[k].max, cfg.armory)); });
    else if (cfg.armory && typeof cfg.armory === 'object') for (const k in cfg.armory) if (E.ARCHETYPES[k]) m.armory[k] = Math.max(0, Math.min(E.ARCHETYPES[k].max, cfg.armory[k]));
    if (typeof cfg.up === 'number') E.META_UPS.forEach(u => { m.up[u.k] = Math.max(0, Math.min(u.max, cfg.up)); });
    else if (cfg.up && typeof cfg.up === 'object') for (const u of E.META_UPS) if (cfg.up[u.k] !== undefined) m.up[u.k] = Math.max(0, Math.min(u.max, cfg.up[u.k]));
    if (cfg.speed === 1 || cfg.speed === 2) E.settings.speed = cfg.speed;
    if (cfg.autopick !== undefined) E.test.autopick = !!cfg.autopick;
    if (cfg.seed) E.test.seed = cfg.seed;
    startRun();
    if (E.game && E.game.applyScenario) E.game.applyScenario(cfg);
    return E.test.state();
  }
  E.test = { autopick: false, seed: 0,
    start(seed) { E.test.seed = seed || 1; startRun(); },
    loadScenario,
    speed(s) { E.settings.speed = s === 2 ? 2 : 1; return E.settings.speed; },
    step(n) { const t0 = performance.now(); for (let i = 0; i < n && E.scene === 'play' && !E.menu; i++) { readAxisScripted(); stepSim(); } return performance.now() - t0; },
    perf: () => ({ avg: +E.perf.avg.toFixed(3), max: +E.perf.max.toFixed(3) }),
    drawMs(n) { const t0 = performance.now(); for (let i = 0; i < n; i++) draw(); return +((performance.now() - t0) / n).toFixed(3); },
    tickMs(n) { const t0 = performance.now(); let k = 0; for (; k < n && E.scene === 'play' && !E.menu; k++) { readAxisScripted(); stepSim(); } return +((performance.now() - t0) / Math.max(1, k)).toFixed(3); },
    state: () => E.game.summaryObj ? E.game.summaryObj() : {}, scene: () => E.scene, menu: () => E.menu && E.menu.title,
    script: null,
  };
  function readAxisScripted() { if (E.test.script) { const a = E.test.script === 'bot' ? E.game.bot() : E.test.script(E.tick); E.input.ax = a.x; E.input.ay = a.y; } }
  window.__cg = E.test;

  E.boot = game => {
    E.game = game; resize();
    cv.tabIndex = 0;
    prefetchBgm();
    const urlCfg = parseUrlScenario();
    if (urlCfg) loadScenario(urlCfg);
    else showSplash();
    requestAnimationFrame(frame);
    // Going to the background: mute at once, stop the music node, then suspend.
    // Suspending a context mid-buffer could leave iOS/WebKit squealing a stuck buffer.
    const goQuiet = () => {
      if (!ac) return;
      try {
        const now = ac.currentTime;
        for (const gn of [master, bgmGain]) if (gn) { gn.gain.cancelScheduledValues(now); gn.gain.setValueAtTime(0, now); }
        if (bgmNode) { try { bgmNode.stop(); bgmNode.disconnect(); } catch (_) {} }
        if (bgmNodeGain) { try { bgmNodeGain.disconnect(); } catch (_) {} }
        bgmNode = null; bgmNodeGain = null; bgmCur = null;
      } catch (_) {}
      setTimeout(() => { if (document.hidden && ac.state === 'running') ac.suspend().catch(() => {}); }, 60);
    };
    E.audioQuiet = goQuiet;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        openPause();
        goQuiet();
      } else if (ac) {
        const wake = () => { master.gain.value = E.settings.sfx; updateBgm(); };
        if (ac.state !== 'running') ac.resume().then(wake).catch(() => {}); else wake();
      }
    });
    addEventListener('pagehide', goQuiet);
    document.addEventListener('freeze', goQuiet);
  };
  return E;
})();
