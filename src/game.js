// ===== Clay Brigade: 2D matte-clay diorama edition =====
(() => {
  const W = E.W; let H = E.H;
  const MARCH = 55;           // stage march length before the boss (seconds)
  const SCROLL = 120;         // world scroll px/s
  const FIXED = [1, 0, 0, 1]; // boss kinds that are buildings: they stand still and the march halts (siege)
  const GATE_H = 72;
  let G;

  // ---------- gate kinds (calibrated so 0-upgrade clears negative -> neutral; Toy Box upgrades flip -> positive!) ----------
  const KINDS = {
    shots:   { name: 'SHOTS',     per: 19,  step: 1,   cap: 2,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 50 },
    rate:    { name: 'FIRE RATE', per: 9.5, step: 5,   cap: 40,  fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v) + '%', good: v => v > 0, util: v => v * 1.2 },
    dmg:     { name: 'DAMAGE',    per: 9.5, step: 1,   cap: 40,  fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v / Math.max(1, G.st.dmg) * 100 },
    ally:    { name: 'TEAM',      per: 20,  step: 1,   cap: 3,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 45 },
    pierce:  { name: 'PIERCE',    per: 30,  step: 1,   cap: 3,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 30 },
    bounce:  { name: 'BOUNCE',    per: 28,  step: 1,   cap: 3,   fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 34 },
    mult:    { name: 'DAMAGE',    per: 12,  step: 0.1, cap: 1.6, mul: 1, fmt: v => '×' + v.toFixed(1), good: v => v > 1.001, util: v => (v - 1) * 100 },
    armyAdd: { name: 'ARMY',      per: 6.5, step: 10,  cap: 150, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 2 },
    armyMul: { name: 'ARMY',      per: 145, step: 1,   cap: 3,   mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * Math.max(30, G.army) * 2 },
    breach:  { name: 'BREACH',    per: 99,  step: 0,   cap: 0,   fmt: () => '', good: () => false, util: () => -60 },
    // Beta Mode: Roster / Composition & Fuel Surge Gates
    recRifle:  { name: 'RIFLE SQD',  per: 15, step: 1, cap: 3, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 52, betaRec: 'rifle' },
    recRocket: { name: 'ROCKET SQD', per: 18, step: 1, cap: 3, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 60, betaRec: 'rocket' },
    recTank:   { name: 'CLAY TANK',  per: 22, step: 1, cap: 3, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 78, betaRec: 'tank' },
    recBike:   { name: 'RECON BIKE', per: 15, step: 1, cap: 3, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 54, betaRec: 'bike' },
    recJeep:   { name: 'SUPP JEEP',  per: 19, step: 1, cap: 3, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 65, betaRec: 'jeep' },
    recHeli:   { name: 'ATK HELI',   per: 23, step: 1, cap: 3, fmt: v => (v >= 0 ? '+' : '−') + Math.abs(v), good: v => v > 0, util: v => v * 80, betaRec: 'heli' },
    fuelSurge: { name: 'FUEL SURGE', per: 16, step: 1, cap: 2, fmt: v => v > 0 ? 'MAX+' : 'LOW', good: v => v > 0, util: v => v > 0 ? 75 : -20, betaFuel: 1 },
    // Beta Stage 4: Mini-Squad Battalion Growth & Multiplier Gates!
    mulRifle:  { name: 'RIFLE SQD',  per: 38, step: 1, cap: 3, mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * 90, betaMul: 'rifle' },
    mulRocket: { name: 'ROCKET SQD', per: 42, step: 1, cap: 3, mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * 95, betaMul: 'rocket' },
    mulTank:   { name: 'CLAY TANK',  per: 48, step: 1, cap: 3, mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * 110, betaMul: 'tank' },
    mulBike:   { name: 'RECON BIKE', per: 38, step: 1, cap: 3, mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * 88, betaMul: 'bike' },
    mulJeep:   { name: 'SUPP JEEP',  per: 42, step: 1, cap: 3, mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * 95, betaMul: 'jeep' },
    mulHeli:   { name: 'ATK HELI',   per: 48, step: 1, cap: 3, mul: 1, fmt: v => '×' + v, good: v => v > 1, util: v => (v - 1) * 115, betaMul: 'heli' },
  };
  const BETA_BRANCHES = {
    flak:    { k: 'flak',    tier: 2, name: 'Suppressive Flak',  col: '#ffd23d', desc: 'Wide explosive clay shells · splash + heavy knockback' },
    rail:    { k: 'rail',    tier: 2, name: 'Piercing Rail',     col: '#b07bff', desc: 'High-velocity penetrating bolts (+3 pierce, shreds armor)' },
    mortar:  { k: 'mortar',  tier: 4, name: 'Siege Mortar Rig',  col: '#e88a38', desc: 'Colossal lobbed mortar shells (+25% dmg vs bosses & towers)' },
    cluster: { k: 'cluster', tier: 4, name: 'Cluster Rockets',   col: '#ff6648', desc: 'Each volley releases homing micro-rockets that swarm foes' },
  };
  const START = () => ({ dmg: 12, rate: 4.5, shots: 1, pierce: 0, bounce: 0 });
  const LV = [1, 1, 1.3, 1.7];

  // ---------- evolution tracks (pure power spikes, no stat penalties!) ----------
  const GUNS = [
    { name: 'Pistol',  rate: 1,    dmg: 1,   pierce: 0, capD: 80,   capR: 8,  col: '#ffe14d', len: 22, wid: 8 },
    { name: 'SMG',     rate: 1.2,  dmg: 1.05,pierce: 0, capD: 160,  capR: 9.5,col: '#ffb03d', len: 26, wid: 9 },
    { name: 'Minigun', rate: 1.38, dmg: 1.15,pierce: 1, capD: 420,  capR: 11.5,col: '#ff7a3d', len: 30, wid: 14 },
    { name: 'Plasma',  rate: 1.5,  dmg: 1.28,pierce: 2, capD: 1100, capR: 13, col: '#7df9ff', len: 34, wid: 12 },
    { name: 'Rockets', rate: 1.6,  dmg: 1.48,pierce: 2, capD: 2600, capR: 15, col: '#ff5a3d', len: 30, wid: 18, boom: 1 },
  ];
  const VEH = [
    { name: 'On foot',    hp: 100, spd: 430, r: 18, take: 1,   capS: 4, capT: 2 },
    { name: 'Bike',       hp: 135, spd: 540, r: 20, take: .85, capS: 5, capT: 3 },
    { name: 'Jeep',       hp: 180, spd: 465, r: 26, take: .7,  turret: 1, capS: 6, capT: 5 },
    { name: 'Tank',       hp: 245, spd: 390, r: 32, take: .55, turret: 1, cannon: 1, capS: 7, capT: 6 },
    { name: 'Helicopter', hp: 320, spd: 505, r: 30, take: .45, turret: 1, cannon: 1, fly: 1, capS: 8, capT: 8 },
  ];
  const TEAM = [
    { name: 'Recruits',     hp: 34,  dmg: .52, shots: 1, gun: 0, veh: 0, sp: 24, col: '#7a9a4a' },
    { name: 'Riflemen',     hp: 68,  dmg: .72, shots: 1, gun: 1, veh: 0, sp: 24, col: '#8fb25a' },
    { name: 'Bike gunners', hp: 120, dmg: .85, shots: 2, gun: 2, veh: 1, sp: 26, col: '#a8c86a' },
    { name: 'Jeep crews',   hp: 195, dmg: 1.0, shots: 2, gun: 2, veh: 2, sp: 34, col: '#c2d67a' },
    { name: 'Tank crews',   hp: 300, dmg: 1.25,shots: 3, gun: 3, veh: 3, sp: 42, col: '#e0ec8a' },
  ];
  const RELICS = [
    { k: 'ricochet', label: 'RELIC: Bouncing Shells', sub: 'Lead Rig bullets bounce +1 time to a nearby enemy', cost: 28, col: '#78b8e8' },
    { k: 'pinball',  label: 'RELIC: Pinball Alloy',   sub: 'Lead & Squad bullets gain +1 bounce & wider range', cost: 32, col: '#58c8f0' },
    { k: 'shatter',  label: 'RELIC: Shatter Core',    sub: 'Defeated foes explode in a concussive clay AOE ring', cost: 30, col: '#e88242' },
    { k: 'medic',    label: 'RELIC: Medic Drone',     sub: 'Steady HP repair for you & your squad', cost: 26, col: '#69b86b' },
    { k: 'gate2x',   label: 'RELIC: Clay Hammer',     sub: 'Math gates charge 2× faster when shot', cost: 30, col: '#e5b43c' },
    { k: 'knock',    label: 'RELIC: Heavy Impact',    sub: 'Bullets knock clay enemies backward',   cost: 24, col: '#d47c48' },
  ];

  const capD = () => GUNS[G.gun].capD, capR = () => GUNS[G.gun].capR, capS = () => VEH[G.veh].capS, capT = () => G.beta ? G.rosterCap : VEH[G.veh].capT;
  // Beta Mode: 1 unit = 1 rear formation slot (so 3 matching units can always merge cleanly into ★ -> ★★ -> ★★★!)
  const unitSlot = () => 1;
  const rosterUsed = () => G.allies.length;
  const capOf = k => k === 'dmg' || k === 'mult' ? G.st.dmg >= capD() - .5 : k === 'rate' ? G.st.rate >= capR() - .01 : k === 'shots' ? G.st.shots >= capS() : k === 'ally' ? (G.beta ? (!G.rallied && rosterUsed() >= G.rosterCap) : G.allies.length >= capT()) : false;
  function clampStats() { const s = G.st; s.dmg = Math.min(capD(), s.dmg); s.rate = Math.min(capR(), s.rate); s.shots = Math.min(capS(), s.shots); }
  const STAR_DMG = [1, 2.4, 5.8, 14.0];
  const STAR_HP = [1, 2.2, 4.8, 10.0];
  const STAR_ROF = [1, 1.16, 1.34, 1.55];
  const STAR_SCALE = [1, 1.14, 1.28, 1.42];
  const STAR_BATTALION = [2, 6, 16, 42];
  function unitStats(kind, star) {
    const s = Math.max(0, Math.min(3, star || 0));
    const A = E.ARCHETYPES[kind] || E.ARCHETYPES.rifle;
    const arm = (E.meta.armory && E.meta.armory[kind]) || 0;
    const cm = G.cmdr || E.cmdrObj();
    const aff = (cm.aff && cm.aff[kind]) || 1;
    // Squad units inherit 26% of in-run Lead Rig growth; 10-rank Armory + 3-of-a-kind Star Merges + Commander doctrine drive ceiling!
    const inherit = Math.max(0, gunDmg() - 12) * 0.26;
    const dmg = (A.dmg * (1 + 0.26 * arm) + inherit) * aff * (1 + (G.munitionsBoost || 0)) * STAR_DMG[s];
    const gHp = (kind !== 'heli' && kind !== 'jet' && cm.groundHpMul) ? cm.groundHpMul : 1;
    const stageArm = 1 + 0.25 * (G.stage || 0);
    const hp = Math.round(A.hp * (1 + 0.34 * arm) * gHp * stageArm * STAR_HP[s]);
    const mb = E.archBonus ? E.archBonus(kind, arm) : { pierce: A.pierce || 0, bounce: 0, splash: 0, cluster: 0, twinHomers: 0, extraJets: 0, repairMul: 1 };
    const pasRic = (G.build && G.build.passives && G.build.passives.ricochet) || 0;
    const squadBnc = (pasRic >= 2 ? (pasRic - 1) : 0) + (G.relics && G.relics.pinball ? 1 : 0) + (G.st && G.st.bounce >= 2 ? 1 : 0);
    return {
      A, arm, aff, star: s, dmg, hp, rate: A.rate * (1 + 0.08 * arm) * STAR_ROF[s],
      extraShots: s >= 3 ? 2 : s >= 2 ? 1 : 0,
      pierce: mb.pierce + (s >= 3 ? 1 : 0),
      bounce: (kind === 'tank' || kind === 'rocket' ? 0 : mb.bounce + squadBnc),
      splash: mb.splash, cluster: mb.cluster + (kind === 'rocket' && s >= 2 ? 1 : 0), twinHomers: mb.twinHomers || (kind === 'heli' && s >= 2 ? 1 : 0), extraJets: mb.extraJets, repairMul: mb.repairMul * (1 + s * 0.25),
    };
  }
  const chargeMul = () => 1 + 0.08 * (E.meta.up.strike || 0);  // Signal Flare upgrade
  const ARMY_DMG = 0.08;
  const MAX_ARMY = 999;

  // Smoother, fairer 4-stage escalation (still climbs to epic Fortress siege); specRes = Boss Strike Armor (Command Strike damage reduction)
  const STAGES = [
    { name: 'Outskirts', boss: 'BUNKER',        hp: 26000,   specRes: 0.55, news: 'Grunts, runners & fuel carriers. Shoot gates up and smash the Bunker!' },
    { name: 'Pine Road', boss: 'GUNSHIP',       hp: 250000,  specRes: 0.62, news: 'NEW: wind-up bomb carts & bombing helicopters. Watch the red circles!' },
    { name: 'Badlands',  boss: 'HEAVY TANK',    hp: 1500000, specRes: 0.68, news: 'NEW: clay shield-bearers, mortar teams, and armored APCs.' },
    { name: 'Fortress',  boss: 'FORTRESS GATE', hp: 9800000, specRes: 0.74, news: 'Shoot the RALLY crate to muster an ARMY & storm the brick Fortress!' },
  ];
  const stageIdx = () => G.stage % 4;
  const loopMul = () => Math.pow(1.85, Math.floor(G.stage / 4));
  const diff = () => (G.stage === 0 ? G.sT * 0.48 : G.stage * 45 + G.sT * 0.9);
  const HARD = [1.0, 1.72, 3.1, 5.2];
  // Beta Mode scaling curve: calibrated for non-linear Doctrine & Roster army growth across Stages 2-4!
  const BETA_HARD = [1.0, 1.32, 1.85, 2.55];
  const BETA_BOSS = [1.0, 0.56, 0.36, 0.28];
  const stageHard = st => (G && G.beta ? BETA_HARD[st] : HARD[st]);
  const EVO_AT = [[10.5], [26.5], [42.5]];

  const offerItem0 = E.offerItem;
  const UPSUB = {
    rifle: ['', '', 'Main gun +30% damage', 'Main gun +70% damage'],
    fire:  ['', '', 'Burn 50% of hit damage', 'Burn 75% of hit damage'],
    ice:   ['', '', 'Slow 45%', 'Slow 55%'],
    tesla: ['', '', 'Arcs to 2 foes (55% dmg)', 'Arcs to 3 foes (75% dmg)'],
  };
  E.offerItem = (o, b) => {
    if (o.kind === 'heal') return { label: '+35 HP', sub: 'Everything is maxed', col: '#699944' };
    const it = offerItem0(o, b);
    if (o.kind === 'up' && UPSUB[o.k]) it.sub = UPSUB[o.k][b.types[o.k] + 1];
    return it;
  };
  const fx = () => {
    const t = G.build.types, f = { burn: 0, slow: 0, boom: 0, cloud: 0, pierce: 0, chain: 0, chainDmg: 0, gun: LV[t.rifle || 0] || 1, col: '#ffe14d' };
    if (t.fire)  { f.burn = 0.25 * t.fire; f.col = '#ff8a3d'; }
    if (t.ice)   { f.slow = 0.25 + 0.1 * t.ice; f.col = t.fire ? '#ffd0f0' : '#7ae6ff'; }
    if (t.tesla) { f.chain = t.tesla >= 3 ? 3 : 2; f.chainDmg = 0.35 + 0.13 * t.tesla; f.col = '#ffe666'; }
    if (t.steam) { f.burn = .75; f.slow = .55; f.cloud = 1; f.col = '#f0ecff'; }
    if (t.flak)  { f.gun = LV[3]; f.burn = .5; f.boom = 1; f.col = '#ffd23d'; }
    if (t.rail)  { f.gun = LV[3]; f.slow = .6; f.pierce = 2; f.col = '#b07bff'; }
    if (t.storm) { f.chain = 3; f.chainDmg = .8; f.slow = .6; f.col = '#78e2ff'; }
    if (t.arc)   { f.chain = 3; f.chainDmg = .85; f.burn = .65; f.boom = 1; f.col = '#ff9842'; }
    if (GUNS[G.gun].boom) f.boom = 1;
    return f;
  };

  const game = {
    title: 'A matte-clay toy army shooter',
    blurb: '4 stages, then rally an army for the Fortress',
    howto: 'Drag to move · Auto-fire · Tap BARRAGE when full\nShoot gates blue, evolve your squad & storm the Fortress!',
    wantsStick: true,
    isBoss: () => !!(G && G.boss && !G.won),
    isWon: () => !!(G && G.won),
    stageIndex: () => G ? G.stage : 0,
    init() {
      H = E.H;
      const m = E.meta, up = m.up || {}, df = E.diffObj(), beta = !!m.beta;
      const diffIdx = Math.max(0, E.DIFFS.findIndex(x => x.k === df.k));
      const cmdr = beta ? E.cmdrObj() : null;
      const startVeh = beta ? cmdr.startVeh : (m.kit === 'general' ? 2 : m.kit === 'scout' ? 1 : 0);
      const rawHp = VEH[startVeh].hp + (!beta && m.kit === 'infantry' ? 15 : 0) + 12 * (up.hp || 0);
      const startHp = beta ? Math.round(rawHp * (cmdr.hpMul || 1)) : rawHp;
      const startTypes = beta ? { rifle: 1 } : (m.kit === 'general' ? { rifle: 2 } : m.kit === 'pyro' ? { rifle: 1, fire: 1 } : { rifle: 1 });
      const st = START();
      st.dmg = Math.round(st.dmg * (1 + 0.10 * (up.dmg || 0)));
      st.rate = +(st.rate * (1 + 0.05 * (up.rate || 0))).toFixed(2);
      G = {
        hero: { x: W / 2, y: 0, hp: startHp, max: startHp, inv: 0, fireCd: 0, flash: 0, tilt: 0, recoil: 0, turAng: -Math.PI / 2, turRec: 0, treadT: 0 },
        st, df, diffIdx, beta, cmdr,
        rosterCap: beta ? Math.min(9, cmdr.slotCap + (up.ally || 0)) : 2,
        squadMode: 'roles', focusTarget: null,
        squads: null, squadPods: [], squadFireT: {},
        branches: {}, branchMul: 1, munitionsBoost: 0, fuelBonus: 0,
        jets: [], jetWing: beta && (cmdr.k === 'air' || (m.armory && m.armory.jet > 0)) ? 1 : 0,
        jetCd: beta && cmdr.jetBaseCd ? cmdr.jetBaseCd * 0.65 : (beta && m.armory && m.armory.jet > 0 ? 11 : 0),
        repairPulses: [], camZoom: 1, targetZoom: 1, armyMix: null,
        bullets: [], enemies: [], rows: [], crates: [], orbs: [], gems: [], clouds: [], arcs: [], heals: [], decals: [], props: [],
        airstrikes: [], salvos: [], supportHeli: null, battleship: null, cameo: null, homers: [],
        build: { types: startTypes, passives: {}, maxTypes: 3 },
        relics: {},
        gun: 0, veh: startVeh, team: 0, allies: [], evoI: 0, stage: 0, sT: 0, army: 0, rallied: false, rallyT: 0, armyPeak: 0,
        dots: [], coins: 0, coinsTotal: 0, marks: [], banner: 3.2, turretT: 0, cannonT: 0, shells: [], evos: 0,
        xp: 0, lvl: 1, next: 8, fusions: 0, fx: null,
        gateT: 2.2, gateN: 0, waveT: 0.9, bruteT: 13, crateT: 13.5, bombT: 6.0, barT: 13, specT: 10,
        boss: null, kills: 0, gatesTaken: 0, gateHits: 0, streak: 0, shopBuys: 2 + (E.meta.up.supply || 0),
        charge: 35, overclock: 0, barrageCount: 0,
        shake: 0, flash: 0, flashCol: null, stripes: 0, scroll: 0, propScroll: 0, won: false, tip: 6.5,
        endless: m.mode === 'endless' && m.endlessUnlocked,
        starsEarned: 0, winT: 0, winBoomT: 0, winStarShown: 0, winName: '', winBonus: 0,
        log: [],
      };
      if (beta) {
        // Spawn Commander's asymmetric starting roster
        for (const uk of cmdr.startSquad) addBetaUnit(uk, true);
      } else {
        // Classic Toy Box starting recruits
        const startAllies = up.ally || 0;
        for (let i = 0; i < startAllies; i++) {
          const T = TEAM[0];
          G.allies.push({ x: W / 2 + (i ? 28 : -28), y: H * 0.8 + 18, inv: 0, hp: T.hp, max: T.hp, hitT: 0 });
        }
      }
      seedProps();
      if (/stress/.test(location.search) || E.test.stress) { G.stress = true; G.st = { dmg: 40, rate: 14, shots: 6, pierce: 2 }; }
    },
    resize() { H = E.H; },
    update, draw, bot,
    onRunEnd(win) {
      const m = E.meta, df = G.df || E.diffObj();
      // Only a share of run coins is banked (was 100%): a Recruit win banks ~300, an early loss ~10-20.
      // A loss banks 80% of the win share, plus a bounty for damage done to the boss you fell to.
      let bankGain = Math.max(0, Math.round(G.coinsTotal * 0.3 * df.coins * (win ? 1.0 : 0.8)));
      if (!win && G.boss && G.boss.max > 0) {
        const frac = Math.max(0, Math.min(1, 1 - G.boss.hp / G.boss.max));
        G.bossBounty = Math.round(30 * frac * (Math.min(4, G.stage) + 1) * df.coins);
        bankGain += G.bossBounty;
      }
      m.bank += bankGain;
      const ms = m.stats; ms.runs++; ms.kills += G.kills; ms.gates += G.gatesTaken; ms.evos += G.evos;
      ms.bosses += win && !G.endless ? 4 : G.stage;
      m.bestStage = Math.max(m.bestStage, Math.min(4, G.stage + (win ? 1 : 0)));
      m.bestArmy = Math.max(m.bestArmy, G.armyPeak);
      m.bestDps = Math.max(m.bestDps, Math.round(dps()));
      if (win) {
        m.clears++;
        m.endlessUnlocked = true;
        m.diffClears[df.k] = (m.diffClears[df.k] || 0) + 1;
      }
      E.saveMeta();
      return bankGain;
    },
    drawLaunchHero: (ctx, x, y) => {
      const xs = [-180, -60, 60, 180];
      [[0, 0], [1, 2], [3, 3], [4, 4]].forEach(([gn, vh], i) => drawHero(ctx, x + xs[i], y + 26, 0.88, gn, vh, -Math.PI / 2, 0));
      for (const i of [0, 1, 2]) E.textOutline('→', x + xs[i] + 60, y + 26, 24, '#fff4cf', '#5a3d14');
    },
    summary: () => (G.beta && G.cmdr ? G.cmdr.name + ' · ' : '') + (G.armyPeak ? 'Army ' + G.armyPeak + ' · ' : '') + 'Stage ' + (G.stage + 1) + ' · coins ' + G.coinsTotal + (G.bossBounty ? ' (+' + G.bossBounty + ' boss bounty)' : '') + ' · kills ' + G.kills + ' · ' + GUNS[G.gun].name + ' · ' + VEH[G.veh].name,
    summaryObj: () => ({ t: +E.t.toFixed(1), beta: !!G.beta, cmdr: G.cmdr && G.cmdr.k, hp: Math.round(G.hero.hp), st: { dmg: +G.st.dmg.toFixed(1), rate: +G.st.rate.toFixed(2), shots: G.st.shots, pierce: G.st.pierce }, dps: Math.round(dps()), kills: G.kills, gates: G.gatesTaken, gateHits: G.gateHits, streak: G.streak, charge: Math.round(G.charge), boss: G.boss && Math.round(G.boss.hp), bossMax: G.boss && G.boss.max, bossSpecRes: G.boss && +G.boss.specRes.toFixed(2), enemies: G.enemies.length, bullets: G.bullets.length, marks: G.marks.length, stage: G.stage + 1, coins: G.coinsTotal, army: Math.round(G.army), armyPeak: G.armyPeak, rallied: G.rallied, camZoom: +(G.camZoom || 1).toFixed(2), won: G.won, gun: GUNS[G.gun].name, veh: VEH[G.veh].name, allies: G.allies.length, rosterUsed: +rosterUsed().toFixed(1), rosterCap: G.rosterCap, branches: Object.keys(G.branches || {}), evos: G.evos, lvl: G.lvl, fusions: G.fusions, relics: Object.keys(G.relics), types: JSON.stringify(G.build.types), pas: JSON.stringify(G.build.passives), log: G.log.slice(-20) }),
  };

  const heroY = () => G && G.hero.y ? G.hero.y : H * (G && G.beta ? 0.66 : 0.8);
  const yMin = () => H * 0.44, yMax = () => (G && G.beta ? H - 185 - E.safeBot : H - 72 - E.safeBot);
  const rateNow = () => Math.min(44, G.st.rate * GUNS[G.gun].rate * (1 + 0.2 * (G.build.passives.rate || 0)) * (G.overclock > 0 ? 1.35 : 1));
  const gunDmg = () => G.st.dmg * (G.fx ? G.fx.gun : 1) * GUNS[G.gun].dmg * (G.branchMul || 1);
  const dps = () => {
    const heroDps = gunDmg() * (1 + (G.fx ? G.fx.burn * 2 : 0)) * rateNow() * G.st.shots;
    if (G.beta) {
      let sqDps = 0;
      for (const a of G.allies) { const us = unitStats(a.kind, a.star); sqDps += us.dmg * us.rate * (1 + us.extraShots * 0.6) * (a.kind === 'heli' ? 1.4 : 1); }
      if (G.rallied && G.squads) {
        for (const k in G.squads) {
          const cnt = G.squads[k] || 0;
          if (cnt > 0) { const us = unitStats(k, 0); sqDps += us.dmg * us.rate * Math.pow(cnt, 0.82) * 0.75; }
        }
        return heroDps + sqDps;
      }
      return heroDps + sqDps + gunDmg() * rateNow() * G.army * ARMY_DMG * 0.85;
    }
    return gunDmg() * (1 + (G.fx ? G.fx.burn * 2 : 0)) * rateNow() * (G.st.shots + G.allies.length * TEAM[G.team].dmg * TEAM[G.team].shots + G.army * ARMY_DMG);
  };
  const statLine = () => 'DMG ' + Math.round(G.st.dmg) + ', ' + G.st.rate.toFixed(1) + '/s, ' + G.st.shots + ' shot' + (G.st.shots > 1 ? 's' : '') + (G.st.pierce ? ', pierce ' + G.st.pierce : '') + (G.st.bounce ? ', bounce ' + G.st.bounce : '');
  const hpMul = t => (G && G.beta ? (1 + t / 13 + Math.pow(t / 46, 2) + Math.pow(t / 105, 3)) : (1 + t / 11 + Math.pow(t / 32, 2) + Math.pow(t / 46, 3))) * loopMul();

  // ---------- decals & roadside props ----------
  function addDecal(kind, x, y, r, col) {
    G.decals.push({ kind, x, y, r: r || 18, col: col || '#b84237', a: 1 });
    if (G.decals.length > 48) G.decals.shift();
  }
  function pickPropKind(st) {
    const sets = [
      ['tree', 'tree', 'bush', 'pine', 'tuft', 'rock', 'sandbag', 'fence'],
      ['pine', 'pine', 'pine', 'bush', 'rock', 'tuft', 'sandbag', 'crates'],
      ['rock', 'rock', 'sandbag', 'tuft', 'crates', 'wire', 'fence', 'sandbag'],
      ['sandbag', 'sandbag', 'wire', 'crates', 'rock', 'pine', 'tree', 'bush'],
    ];
    const k = E.pick(sets[st % 4]);
    return PROPS[k] || sprOk('prop_' + k) ? k : 'rock';
  }
  function decorKind(st) {
    return E.pick([['dec_ruts', 'dec_ruts', 'dec_puddle', 'dec_cracks'], ['dec_ruts', 'dec_puddle', 'dec_ruts', 'dec_cracks'],
      ['dec_cracks', 'dec_cracks', 'dec_ruts', 'dec_crater'], ['dec_cracks', 'dec_crater', 'dec_cracks', 'dec_cracks']][st % 4]);
  }
  function placeDecor(d, y) {
    d.k = decorKind(stageIdx()); d.y = y;
    d.w = d.k === 'dec_ruts' ? 58 : d.k === 'dec_puddle' ? 66 : d.k === 'dec_crater' ? 70 : 62;
    d.x = E.rr(70, W - 70); d.a = d.k === 'dec_ruts' ? 0.55 : 0.8;
  }
  function seedProps() {
    G.props.length = 0;
    G.roadDecor = [];
    for (let y = -60; y < H + 120; y += 300) { const d = {}; placeDecor(d, y + E.rr(-60, 60)); G.roadDecor.push(d); }
    for (let y = -40; y < H + 80; y += 74) {
      for (const side of [-1, 1]) {
        if (E.rnd() < 0.78) {
          G.props.push({
            side, kind: pickPropKind(stageIdx()),
            x: side < 0 ? E.rr(10, 32) : W - E.rr(10, 32),
            y: y + E.rr(-24, 24),
            s: E.rr(0.82, 1.16),
          });
        }
      }
    }
  }

  // ---------- unlockable Command Support Strikes (Mortar, Airstrike, Battleship Battery, Allied Gunship) ----------
  function barrageBtnRect() {
    const right = E.settings.side === 'right';
    return { x: right ? W - 92 : 14, y: H - 110 - E.safeBot, w: 78, h: 78 };
  }
  function stanceBtnRect() {
    const br = barrageBtnRect();
    return { x: br.x, y: br.y - 68, w: br.w, h: 56 };
  }
  function toggleSquadMode() {
    if (!G || !G.beta || G.won || G.rallied) return;
    G.squadMode = G.squadMode === 'focus' ? 'roles' : 'focus';
    E.sfx('flip');
    const isF = G.squadMode === 'focus';
    E.pop(W / 2, heroY() - 56, isF ? 'SQUAD: FOCUS FIRE!' : 'SQUAD: ROLE TARGETS!', isF ? '#ff9d70' : '#9be0ff', 22);
  }
  // Where the two gates of a row meet: sliding rows sway, GROW rows lean toward the gate you shoot
  const splitOf = r => W / 2 + (r.slide ? Math.sin(r.ph * 2.1) * 42 * r.slide : 0) + (r.shift || 0);
  // Strike charge: nothing charges while a strike is still running, and every gain is x0.7 (needs ~1.4x the work)
  const STRIKE_LOCK = { mortar: 1.5, howitzer: 1.6, mlrs: 2.3, airstrike: 1.5, battleship: 1.8, gunship: 4.8 };
  function addCharge(v) {
    const g = G;
    if (g.strikeLock > 0 || g.supportHeli || g.battleship || (g.airstrikes && g.airstrikes.length)) return;
    g.charge = Math.min(100, g.charge + v * 0.7 * chargeMul());
  }
  const K0 = o => KINDS[o.kind];
  function triggerBarrage() {
    const g = G, h = g.hero;
    if (g.charge < 100 || g.won) return;
    const st = E.strikeObj();
    g.charge = 0; g.barrageCount++; g.strikeLock = STRIKE_LOCK[st.k] || 1.5;
    E.sfx('barrage'); g.shake = 0.34; g.flash = 0.25; g.flashCol = 'rgba(255,214,94,1)';

    const targets = [];
    if (g.boss) targets.push({ x: g.boss.x, y: g.boss.y });
    for (const c of g.crates) if (c.y > 40 && c.y < heroY() - 50) targets.push({ x: c.x, y: c.y });
    for (const e of g.enemies) if (e.y > 40 && e.y < heroY() - 30) targets.push({ x: e.x, y: e.y });

    if (st.k === 'howitzer') {
      E.pop(W / 2, H * 0.46, 'FIELD HOWITZER!', '#d9ff9c', 36);
      E.sfx('boom'); g.shake = 0.42;
      g.cameo = { key: 'howitzer_fire', t: 0, life: 1.35, h: 126 };
      const dmg = Math.max(gunDmg() * 11, dps() * 0.8);
      for (let i = 0; i < 5; i++) {
        const bx = 95 + i * ((W - 190) / 4);
        g.bullets.push({ x: bx, y: H - 24, vx: 0, vy: -1080, dmg, pierce: 99, bounce: 0, hitSet: null, kind: 'rocket', arty: 1, special: 1 });
        E.puff(bx, H - 36, 14, '#efe4cc', 3);
      }
    } else if (st.k === 'mlrs') {
      E.pop(W / 2, H * 0.46, 'ROCKET BATTERY!', '#ffd485', 36);
      g.cameo = { key: 'mlrs_fire', t: 0, life: 1.5, h: 132 };
      const dmg = Math.max(gunDmg() * 6.5, dps() * 0.38);
      for (let i = 0; i < 10; i++) {
        g.homers.push({ x: W / 2 + E.rr(-55, 55), y: H - 30, vx: E.rr(-180, 180), vy: -420, t: -i * 0.06, life: 2.0, dmg });
      }
    } else if (st.k === 'airstrike') {
      E.pop(W / 2, H * 0.46, 'CARPET AIRSTRIKE!', '#9be0ff', 38);
      g.airstrikes.push({ t: 0, life: 1.15, dropped: 0, dmg: Math.max(gunDmg() * 9.5, dps() * 0.85) });
    } else if (st.k === 'battleship') {
      E.pop(W / 2, H * 0.46, 'BATTLESHIP BATTERY!', '#ffad85', 36);
      E.sfx('boom'); g.shake = 0.45;
      g.battleship = { t: 0, life: 1.55 };
      const dmg = Math.max(gunDmg() * 19, dps() * 1.15);
      for (let i = 0; i < 3; i++) {
        const pick = targets.length ? targets[i % targets.length] : null;
        const tx = pick ? Math.max(70, Math.min(W - 70, pick.x + E.rr(-24, 24))) : 110 + i * 160;
        const ty = pick ? Math.max(120, Math.min(heroY() - 100, pick.y + E.rr(-20, 20))) : 220 + i * 85;
        g.salvos.push({ x: tx, y: ty, t: -i * 0.16, life: 0.58, r: 148, dmg, specPierce: 0.12 });
      }
    } else if (st.k === 'gunship') {
      E.pop(W / 2, H * 0.46, 'ALLIED GUNSHIP INBOUND!', '#c8ff8a', 34);
      g.supportHeli = { x: -70, y: heroY() - 165, t: 0, life: 4.6, fireT: 0.12, rocketT: 0.65 };
    } else {
      // Mortar Salvo (default starter strike)
      g.overclock = 2.4;
      g.cameo = { key: 'mortar_fire', t: 0, life: 1.35, h: 118 };
      E.pop(W / 2, H * 0.46, 'MORTAR SALVO!', '#ffe875', 38);
      const dmg = Math.max(gunDmg() * 8.5, dps() * 0.72);
      for (let i = 0; i < 4; i++) {
        const pick = targets.length ? targets[i % targets.length] : null;
        const tx = pick ? Math.max(55, Math.min(W - 55, pick.x + E.rr(-35, 35))) : 90 + i * 120;
        const ty = pick ? Math.max(110, Math.min(heroY() - 90, pick.y + E.rr(-25, 25))) : E.rr(160, heroY() - 140);
        g.shells.push({ x: h.x + E.rr(-20, 20), y: heroY() - 28, tx, ty, t: -i * 0.08, life: 0.42, dmg, big: 1, special: 1 });
      }
    }
    g.log.push(Math.round(E.t) + 's STRIKE:' + st.k);
  }

  // ---------- spawning ----------
  function gateOpt(kind, n) {
    const K = KINDS[kind]; let v;
    const tier = Math.min(4, Math.floor(n / 4) + G.stage);
    const late = G.stage >= 1;
    // Keep negative starting values shallow (1-2 steps below neutral) so unupgraded play can neutralize them,
    // while Toy Box upgrades (Clay Wax / Boot Camp / Recruit Tent) let you flip them cleanly into positive blue!
    if (kind === 'shots') v = E.pick(late ? [-1, -1, 0] : [-1, 0, 1]);
    else if (kind === 'ally') v = E.pick(late ? [-1, 0, 1] : [-1, 0, 1]);
    else if (K.betaRec) v = G.rallied ? E.pick(kind === 'recTank' || kind === 'recHeli' ? [2, 3, 4] : [3, 4, 6]) : E.pick(kind === 'recTank' || kind === 'recHeli' ? [0, 1, 1] : [0, 1, 1, 2]);
    else if (K.betaMul) v = E.pick([1, 2, 2]);
    else if (K.betaFuel) v = 1;
    else if (kind === 'rate') v = E.pick(late ? [-15, -10, -5, 5] : [-10, -10, -5, 5]);
    else if (kind === 'dmg') v = E.pick(late ? [-3, -2, -1, 1] : [-2, -2, -1, 1]) * (1 + tier);
    else if (kind === 'pierce') v = E.pick([0, 0, 1]);
    else if (kind === 'bounce') v = E.pick([0, 0, 1]);
    else if (kind === 'armyAdd') v = E.pick([-20, -10, 10, 20]);
    else if (kind === 'armyMul') v = E.pick([1, 1, 2]);
    else v = E.pick(late ? [0.8, 0.8, 0.9, 1.0] : [0.8, 0.9, 1.0, 1.1]);
    const step = kind === 'dmg' ? K.step * (1 + tier) : K.step;
    const cap = kind === 'dmg' ? 10 * (1 + tier) : K.cap;
    const allyVol = G.beta ? G.allies.length * 0.45 : G.allies.length * TEAM[G.team].shots * 0.7;
    const vol = Math.max(1, G.st.shots + allyVol + (G.army > 0 ? Math.min(24, G.army / 6) * 0.75 : 0));
    const rateFac = Math.max(1, rateNow() / 5.5);
    // Smooth gate ramp (capped run ramp + linear stage growth instead of double-dipped n * stage^2 explosion!)
    const nRamp = 1 + Math.min(10, n) * 0.10;
    const stageScale = (1 + G.stage * (G.beta ? 0.38 : 0.52)) * (G.df ? G.df.gate : 1);
    const per = Math.max(1, Math.round(K.per * nRamp * stageScale * (0.65 + 0.35 * Math.sqrt(vol)) * Math.pow(rateFac, 0.42)));
    return { kind, v, step, cap, per, hits: 0, bump: 0, flipped: 0 };
  }
  function breachOpt(heavy) {
    // Smooth Breach/Vault gate scaling across Stages 1-4 (fair in Beta Mode's non-linear army!)
    const stAdd = Math.min(0.85, G.stage * (G.beta ? 0.18 : 0.28) + (G.diffIdx || 0) * 0.14);
    const floorHp = (G.stage === 0 ? (heavy ? 125 : 78) : (heavy ? 135 : 92)) * hpMul(diff()) * stageHard(stageIdx()) * (G.df ? G.df.hp : 1);
    const baseHp = Math.max(floorHp, dps() * ((heavy ? (G.beta ? 1.75 : 1.95) : (G.beta ? 1.18 : 1.30)) + stAdd));
    const hp = Math.round(baseHp);
    const dmg = heavy ? 34 : 24;
    const bonus = heavy ? E.pick([
      { label: 'VAULT +6 COINS', apply: (x, y) => { dropCoins(x, y, 6); dropGems(x, y, 4); addCharge(18); } },
      { label: 'VAULT +20% DMG', apply: (x, y) => { G.st.dmg = Math.min(capD(), G.st.dmg * 1.2); dropCoins(x, y, 4); } },
      { label: 'VAULT +20% RATE', apply: (x, y) => { G.st.rate = Math.min(capR(), G.st.rate * 1.2); dropCoins(x, y, 4); } },
    ]) : { label: 'BREACHED!', apply: (x, y) => { dropCoins(x, y, 2); dropGems(x, y, 2); addCharge(10); } };
    return { kind: 'breach', breach: 1, heavy: heavy ? 1 : 0, hp, max: hp, dmg, broken: false, bonus, bump: 0 };
  }
  function pickRosterKind() {
    const bw = (G.cmdr && G.cmdr.bias) || { rifle: 2, rocket: 2, tank: 2, bike: 2, jeep: 2, heli: 2 };
    const aff = (G.cmdr && G.cmdr.aff) || {};
    const keys = ['rifle', 'rocket', 'tank', 'bike', 'jeep', 'heli'];
    const weights = keys.map(k => (bw[k] || 1) * (aff[k] || 1) * (k === 'heli' && G.stage === 0 && (!G.cmdr || G.cmdr.k !== 'air') ? 0.45 : 1));
    const tot = weights.reduce((a, b) => a + b, 0);
    let r = E.rnd() * tot;
    for (let i = 0; i < keys.length; i++) { r -= weights[i]; if (r <= 0) return keys[i]; }
    return 'rifle';
  }
  const REC_GATE_MAP = { rifle: 'recRifle', rocket: 'recRocket', tank: 'recTank', bike: 'recBike', jeep: 'recJeep', heli: 'recHeli' };
  const MUL_GATE_MAP = { rifle: 'mulRifle', rocket: 'mulRocket', tank: 'mulTank', bike: 'mulBike', jeep: 'mulJeep', heli: 'mulHeli' };
  function spawnRow() {
    const n = G.gateN++;
    // Beta Stage 4: Every gate row grows your Grouped Mini-Squads into a massive battalion for the Fortress Showdown!
    if (G.beta && G.rallied && G.squads) {
      const owned = Object.keys(G.squads).filter(k => (G.squads[k] || 0) > 0);
      const k1 = (owned.length && E.rnd() < 0.72) ? E.pick(owned) : pickRosterKind();
      let k2 = pickRosterKind(), guard = 0;
      while (k2 === k1 && guard++ < 8) k2 = pickRosterKind();
      const useMul1 = (G.squads[k1] || 0) >= 3 && E.rnd() < 0.45;
      const useMul2 = (G.squads[k2] || 0) >= 3 && E.rnd() < 0.35;
      const gA = useMul1 ? MUL_GATE_MAP[k1] : REC_GATE_MAP[k1];
      const gB = E.rnd() < 0.24 ? (E.rnd() < 0.5 ? 'armyMul' : 'armyAdd') : (useMul2 ? MUL_GATE_MAP[k2] : REC_GATE_MAP[k2]);
      const optA = gateOpt(gA, n), optB = gateOpt(gB, n);
      if (KINDS[gA].betaRec) optA.cap = Math.max(optA.cap, 10);
      if (KINDS[gB].betaRec) optB.cap = Math.max(optB.cap, 10);
      G.rows.push({ y: -GATE_H, L: optA, R: optB, used: false, side: null, n, slide: 0, grow: false, shift: 0, ph: 0, flex: 0 });
      return;
    }
    // Paired Breach Gates: always come in pairs (Light vs Heavy Vault) — bust through with damage or lose HP!
    if (n >= 2 && !G.rallied && E.rnd() < (n === 2 ? 0.55 : 0.28)) {
      const heavyLeft = E.rnd() < 0.5;
      G.rows.push({
        y: -GATE_H,
        L: breachOpt(heavyLeft),
        R: breachOpt(!heavyLeft),
        used: false, side: null, n, slide: 0, ph: 0, flex: 0, isBreach: true,
      });
      return;
    }
    // Beta Mode (Stages 1-3): Composition / Roster Merge Gates woven right into the gate rhythm!
    if (G.beta && !G.rallied && n >= 1 && E.rnd() < 0.48) {
      // Bias slightly toward units the player already has 1-2 of so 3-of-a-kind merges feel exciting and achievable!
      const pairKinds = E.ARCH_ORDER.filter(k => k !== 'jet' && G.allies.filter(a => a.kind === k && (a.star || 0) === 0).length >= 1);
      const k1 = (pairKinds.length && E.rnd() < 0.55) ? E.pick(pairKinds) : pickRosterKind();
      let k2 = pickRosterKind(), guard = 0;
      while (k2 === k1 && guard++ < 8) k2 = pickRosterKind();
      const hasAir = G.allies.some(a => a.kind === 'heli') || G.jetWing > 0;
      const gA = REC_GATE_MAP[k1] || 'recRifle';
      const gB = hasAir && E.rnd() < 0.22 ? 'fuelSurge' : (REC_GATE_MAP[k2] || 'recBike');
      const slide = G.stage >= 1 && E.rnd() < 0.2 ? (E.rnd() < .5 ? 1 : -1) : 0;
      G.rows.push({ y: -GATE_H, L: gateOpt(gA, n), R: gateOpt(gB, n), used: false, side: null, n, slide, grow: false, shift: 0, ph: 0, flex: 0 });
      return;
    }
    let pool = n < 1 ? ['shots', 'rate', 'dmg'] : n < 5 ? ['shots', 'rate', 'dmg', 'ally'] : ['shots', 'rate', 'dmg', 'ally', 'mult'];
    if (n >= 2 && E.rnd() < 0.48) pool.push('pierce'); // reliable pierce gates from early run
    if (n >= 2 && E.rnd() < 0.42) pool.push('bounce'); // bouncing AOE shots gate!
    { const open = pool.filter(k => !capOf(k)); if (open.length >= 2) pool.splice(0, pool.length, ...open); }
    const a = E.pick(pool); let b = E.pick(pool); let guard = 0; while (b === a && guard++ < 10) b = E.pick(pool);
    const slide = G.stage >= 1 && !G.rallied && E.rnd() < 0.22 ? (E.rnd() < .5 ? 1 : -1) : 0;
    const grow = !slide && n >= 2 && !G.rallied && E.rnd() < 0.24; // GROW row: the gate you shoot gets wider
    const row = { y: -GATE_H, L: gateOpt(a, n), R: gateOpt(b, n), used: false, side: null, n, slide, grow, shift: 0, ph: 0, flex: 0 };
    if (G.army > 0 || G.rallied) {
      const ak = E.rnd() < .45 ? 'armyMul' : 'armyAdd', side = E.rnd() < .5 ? 'L' : 'R';
      row[side] = gateOpt(ak, n);
      if (E.rnd() < .35) row[side === 'L' ? 'R' : 'L'] = gateOpt(ak === 'armyMul' ? 'armyAdd' : 'armyMul', n);
    }
    if (n >= 3 && !G.rallied && !slide && !grow && E.rnd() < 0.2) { if (E.rnd() < .5) row.L = null; else row.R = null; }
    G.rows.push(row);
  }
  const FOE_STATS = {
    grunt:    { r: 17, hp: 22,  sp: 42,  dmg: 16, col: '#d84540' },
    runner:   { r: 13, hp: 13,  sp: 138, dmg: 11, col: '#e87838' },
    brute:    { r: 30, hp: 195, sp: 19,  dmg: 34, col: '#a32c35' },
    heli:     { r: 24, hp: 100, sp: 0,   dmg: 0,  col: '#b8363a' },
    mortar:   { r: 18, hp: 68,  sp: 0,   dmg: 16, col: '#c04434' },
    apc:      { r: 30, hp: 245, sp: 23,  dmg: 34, col: '#962832' },
    // v5 Progressive Reveal Matte-Clay Enemies:
    fuel:     { r: 19, hp: 30,  sp: 35,  dmg: 16, col: '#e85d38' },
    bombcart: { r: 20, hp: 38,  sp: 148, dmg: 26, col: '#d99828' },
    shield:   { r: 23, hp: 78,  sp: 27,  dmg: 24, col: '#7a8a5e' },
    para:     { r: 17, hp: 26,  sp: 42,  dmg: 15, col: '#d6a45c' },
    sniper:   { r: 18, hp: 56,  sp: 0,   dmg: 24, col: '#e03c52' },
    medic:    { r: 24, hp: 110, sp: 24,  dmg: 16, col: '#5aa864' },
    commando: { r: 19, hp: 92,  sp: 54,  dmg: 22, col: '#8c2230' },
    sapper:   { r: 21, hp: 98,  sp: 34,  dmg: 20, col: '#a87d48' },
  };
  E.FOE_STATS = FOE_STATS;
  function spawnEnemy(kind, x, y, extra) {
    const m = hpMul(diff()) * (G.df ? G.df.hp : 1), st = stageIdx();
    const turbo = !!(extra && extra.turbo);
    const d = turbo && kind === 'bombcart' ? { r: 20, hp: 56, sp: 188, dmg: 34, col: '#d99828' } : FOE_STATS[kind];
    if (!d) return;
    E.discoverFoe(kind);
    const maxHp = d.hp * m * stageHard(st);
    G.enemies.push({
      kind, x, y, r: d.r, hp: maxHp, max: maxHp, sp: d.sp,
      dmg: d.dmg * (G.stage ? (G.beta ? 1 + G.stage * 0.28 : 1 + G.stage * 0.48) : 0.72),
      col: d.col, hitT: 0,
      vx: kind === 'heli' ? (x < W / 2 ? 90 : -90) : kind === 'commando' ? (x < W / 2 ? 95 : -95) : 0,
      fireT: kind === 'sniper' ? 1.4 : kind === 'medic' ? 2.4 : kind === 'commando' ? 1.5 : E.rr(1, 2),
      shieldHp: kind === 'shield' ? maxHp * 0.9 : 0, shieldMax: kind === 'shield' ? maxHp * 0.9 : 0,
      z: kind === 'para' ? 135 : 0,
      turbo,
      aimT: 0, aimX: x,
      plantT: 0, planted: false,
    });
  }
  function spawnSpecialThreat() {
    // Progressive enemy reveal pool gated by stage + difficulty tier (and deep Endless stages!)
    const st = G.stage, di = G.diffIdx || 0;
    const pool = [];
    if (st >= 0 && G.sT >= 18) pool.push('fuel');                       // Recruit S1+
    if (st >= 1 || di >= 1) pool.push('bombcart');                      // Recruit S2+ / Veteran+
    if (st >= 2 || di >= 2) pool.push('shield');                        // Recruit S3+ / Commander+
    if (st >= 3 || (di >= 1 && st >= 1)) pool.push('para');             // Recruit S4+ / Veteran S2+
    if (di >= 1 || st >= 4) pool.push('sniper');                        // Veteran+ / Endless S5+
    if ((di >= 1 && st >= 1) || st >= 4) pool.push('medic');            // Veteran S2+ / Endless S5+
    if (di >= 3 || st >= 6) pool.push('commando');                      // Toy General / Endless S7+
    if ((di >= 3 && st >= 1) || st >= 7) pool.push('sapper');           // Toy General S2+ / Endless S8+
    if (!pool.length) return;
    const pick = E.pick(pool);
    if (pick === 'para') {
      const cnt = st >= 3 || di >= 2 ? 3 : 2;
      for (let i = 0; i < cnt; i++) spawnEnemy('para', E.rr(105, W - 105), E.rr(150, 320));
    } else if (pick === 'bombcart') {
      const turbo = di >= 2 || st >= 4;
      spawnEnemy('bombcart', Math.max(95, Math.min(W - 95, G.hero.x + E.rr(-80, 80))), -30, { turbo });
      if (turbo && E.rnd() < 0.45) spawnEnemy('bombcart', E.rr(110, W - 110), -68, { turbo });
    } else if (pick === 'shield') {
      const cx = E.rr(140, W - 140);
      spawnEnemy('shield', cx, -30);
      if (di >= 2 || st >= 3) {
        spawnEnemy('shield', Math.max(95, Math.min(W - 95, cx + 52)), -30);
        spawnEnemy(di >= 2 ? 'sniper' : 'grunt', cx + 26, -78);
      }
    } else if (pick === 'sniper') {
      spawnEnemy('sniper', E.rr(95, W - 95), -26);
    } else if (pick === 'medic') {
      spawnEnemy('medic', E.rr(125, W - 125), -36);
    } else if (pick === 'fuel') {
      const cx = E.rr(130, W - 130);
      spawnEnemy('fuel', cx, -32);
      spawnEnemy('grunt', cx - 34, -54); spawnEnemy('grunt', cx + 34, -54);
    } else {
      spawnEnemy(pick, E.rr(110, W - 110), -30);
    }
  }
  function spawnWave() {
    const t = diff(), st = G.stage, k = stageIdx(), pat = E.rnd();
    // Wave density scales strongly with stage (3-5 on S1 -> 6-10 on S2 -> 8-12 on S3 -> 10-15 on S4+)
    const n = Math.min(15, 3 + st * 2 + Math.floor(t / 16));
    const heavyKind = k >= 2 || st >= 4 ? (E.rnd() < 0.5 ? 'apc' : 'brute') : 'brute';
    const hasElites = st >= 1 || G.sT >= 26;

    if (pat < 0.24 && hasElites) { // Armored Phalanx: 1-2 Brutes/APCs leading a dense squad behind them
      const cx = E.rr(160, W - 160);
      const leads = st >= 2 ? 2 : 1;
      for (let i = 0; i < leads; i++) spawnEnemy(heavyKind, Math.max(105, Math.min(W - 105, cx + (leads === 2 ? (i ? 52 : -52) : 0))), -36);
      const esc = Math.min(10, n);
      for (let i = 0; i < esc; i++) {
        const row = Math.floor(i / 4), col = (i % 4) - 1.5;
        spawnEnemy(i % 3 === 0 ? 'runner' : 'grunt', Math.max(95, Math.min(W - 95, cx + col * 38)), -84 - row * 34);
      }
    } else if (pat < 0.48) { // center V-wedge advancing straight down the road (+ elite spearhead on late S1/S2+)
      const cx = E.rr(175, W - 175), cnt = Math.min(9, n);
      if (hasElites && E.rnd() < 0.55) spawnEnemy(heavyKind, cx, -26);
      for (let i = 0; i < cnt; i++) {
        const off = i - (cnt - 1) / 2;
        spawnEnemy('grunt', Math.max(95, Math.min(W - 95, cx + off * 38)), -44 - Math.abs(off) * 24);
      }
    } else if (pat < 0.72) { // twin mid-lane fireteams across left-center and right-center
      const per = Math.max(2, Math.min(7, Math.ceil(n / 2)));
      for (let i = 0; i < per; i++) {
        spawnEnemy('grunt', 115 + (i % 3) * 42, -30 - Math.floor(i / 3) * 38 - (i % 3) * 14);
        spawnEnemy('grunt', W - 115 - (i % 3) * 42, -44 - Math.floor(i / 3) * 38 - (i % 3) * 14);
      }
      if (st >= 1 && E.rnd() < 0.5) spawnEnemy(heavyKind, E.rnd() < 0.5 ? 165 : W - 165, -36);
    } else if (pat < 0.88) { // dense squad column aimed near hero's lane
      const x = Math.max(115, Math.min(W - 115, G.hero.x + E.rr(-45, 45)));
      const cnt = Math.min(10, n);
      for (let i = 0; i < cnt; i++) spawnEnemy('grunt', x + ((i % 3) - 1) * 24, -30 - i * 28);
    } else { // aggressive homing runner pack from mid-road
      const cnt = Math.max(3, Math.min(10, n - 1));
      for (let i = 0; i < cnt; i++) spawnEnemy('runner', E.rr(105, W - 105), -30 - i * 24);
    }
  }
  function syncBetaArmy() {
    const g = G;
    if (!g.squads) return;
    let tot = 0;
    for (const k in g.squads) tot += Math.max(0, Math.round(g.squads[k] || 0));
    g.army = Math.min(MAX_ARMY, tot);
    g.armyPeak = Math.max(g.armyPeak || 0, g.army);
  }
  function simulateBetaMerge(kind, addCount) {
    const g = G;
    if (!g || !g.beta || g.rallied || !addCount || addCount <= 0) return { merges: 0, topStar: 0, finalCount: g ? g.allies.length : 0, fits: false };
    const c = [0, 0, 0, 0];
    let other = 0;
    for (const a of g.allies) {
      if (a.kind === kind) c[Math.max(0, Math.min(3, a.star || 0))]++;
      else other++;
    }
    c[0] += addCount;
    let merges = 0, topStar = 0;
    for (let s = 0; s < 3; s++) {
      while (c[s] >= 3) {
        c[s] -= 3;
        c[s + 1] += 1;
        merges++;
        if (s + 1 > topStar) topStar = s + 1;
      }
    }
    const finalCount = other + c[0] + c[1] + c[2] + c[3];
    return { merges, topStar, finalCount, fits: finalCount <= g.rosterCap };
  }
  function bestFitBatch(kind, count) {
    // Pick the largest batch k <= count that fits into rear slots AFTER cascading 3-of-a-kind merges!
    for (let k = Math.max(0, Math.floor(count || 0)); k >= 1; k--) {
      const sim = simulateBetaMerge(kind, k);
      if (sim.fits) return { k, sim };
    }
    return { k: 0, sim: simulateBetaMerge(kind, Math.max(1, count || 1)) };
  }
  function canMergeKind(kind, count) {
    const bf = bestFitBatch(kind, Math.max(1, count || 1));
    return bf.k > 0 && bf.sim.merges > 0;
  }
  function tryMergeBeta(kind, silent) {
    const g = G;
    let didMerge = false;
    for (let st = 0; st < 3; st++) {
      while (true) {
        const idx = [];
        for (let i = 0; i < g.allies.length; i++) {
          if (g.allies[i].kind === kind && (g.allies[i].star || 0) === st) idx.push(i);
          if (idx.length === 3) break;
        }
        if (idx.length < 3) break;
        const keep = g.allies[idx[0]];
        // Remove the other 2 matching units (descending index order)
        g.allies.splice(idx[2], 1);
        g.allies.splice(idx[1], 1);
        keep.star = st + 1;
        keep.mergePop = 1.0;
        const us = unitStats(kind, keep.star);
        keep.max = us.hp; keep.hp = us.hp;
        didMerge = true;
        if (!silent) {
          const stars = '★'.repeat(keep.star);
          const title = keep.star === 3 ? ' LEGEND!' : keep.star === 2 ? ' ELITE!' : ' MERGE!';
          E.burst(keep.x, keep.y, '#ffe159', 16 + st * 8);
          E.puff(keep.x, keep.y, 18 + st * 4, '#fff4cc', 4);
          E.sfx(st >= 1 ? 'fuse' : 'gateGood');
          E.pop(keep.x, keep.y - 36, stars + ' ' + us.A.short + title, '#ffe875', 22 + st * 3);
        }
      }
    }
    return didMerge;
  }
  function betaLineCenter() { return E.settings.side === 'right' ? 236 : 304; }
  function pushBetaUnitRaw(kind) {
    const g = G, us = unitStats(kind, 0), cm = g.cmdr || E.cmdrObj();
    const maxFuel = kind === 'heli' ? 11 * (cm.fuelMul || 1) * (1 + (g.fuelBonus || 0)) : 0;
    g.allies.push({
      kind, star: 0, mergePop: 0,
      x: betaLineCenter() + E.rr(-44, 44), y: H - (kind === 'heli' ? 172 : 76) - E.safeBot,
      vx: 0, vy: 0, bank: 0, rec: 0, treadT: 0, inv: 0, hp: us.hp, max: us.hp, hitT: 0,
      fireCd: E.rr(0.05, 0.3), auxCd: E.rr(1.0, 2.2), turAng: -Math.PI / 2,
      state: 'form', fuel: maxFuel, maxFuel, tetherT: 0,
    });
  }
  function addBetaUnitBatch(kind, count, silent) {
    const g = G;
    count = Math.max(1, Math.floor(count || 1));
    if (g.rallied && g.squads) {
      g.squads[kind] = Math.min(250, (g.squads[kind] || 0) + count);
      syncBetaArmy();
      return true;
    }
    // Pre-merge incoming batch with existing units BEFORE enforcing the rear slot cap!
    // E.g. full slots + two ★ Tanks + picking up +3 Tanks -> 3 base merge to ★, then 3×★ merge to ★★ (fits & frees a slot!).
    const { k } = bestFitBatch(kind, count);
    if (k > 0) {
      for (let i = 0; i < k; i++) pushBetaUnitRaw(kind);
      const merged = tryMergeBeta(kind, silent);
      const us = unitStats(kind, 0);
      if (!merged && !silent) E.pop(g.hero.x, heroY() - 40, '+' + k + ' ' + us.A.short, us.A.col, 21);
      const overflow = count - k;
      if (overflow > 0 && !silent) dropCoins(g.hero.x, heroY() - 24, overflow * 2);
      return true;
    }
    // Truly cannot fit or merge any unit -> heal Lead Rig slightly & grant bonus coins!
    if (g.hero.hp < g.hero.max) g.hero.hp = Math.min(g.hero.max, g.hero.hp + g.hero.max * 0.08);
    if (!silent) { dropCoins(g.hero.x, heroY() - 24, 3); E.pop(g.hero.x, heroY() - 36, 'SLOTS FULL · MERGE 3! +3●', '#ffe875', 17); }
    return false;
  }
  function addBetaUnit(kind, silent) {
    return addBetaUnitBatch(kind, 1, silent);
  }
  function enterBetaFinale() {
    const g = G;
    if (!g.beta) return;
    g.rallied = true;
    const rMul = g.cmdr ? (g.cmdr.rallyMul || 1) : 1;
    const sq = { rifle: 0, rocket: 0, tank: 0, bike: 0, jeep: 0, heli: 0 };
    for (const a of g.allies) {
      const add = Math.round((STAR_BATTALION[a.star || 0] || 2) * rMul);
      sq[a.kind] = (sq[a.kind] || 0) + add;
    }
    // Ensure a lively starting battalion even if player limped into Stage 4
    let tot = Object.values(sq).reduce((s, v) => s + v, 0);
    if (tot < 8) {
      const mainK = g.cmdr ? (g.cmdr.k === 'armor' ? 'tank' : g.cmdr.k === 'recon' ? 'bike' : g.cmdr.k === 'air' ? 'heli' : 'rifle') : 'rifle';
      sq[mainK] = (sq[mainK] || 0) + Math.max(4, 8 - tot);
      if (mainK !== 'rifle') sq.rifle = Math.max(sq.rifle, 4);
    }
    g.squads = sq;
    g.allies.length = 0;
    syncBetaArmy();
    g.targetZoom = 0.76;
    g.jetWing = Math.max(1, g.jetWing);
    launchJetSortie(2);
    E.sfx('fuse'); g.flash = 0.38; g.flashCol = 'rgba(130,205,95,1)'; g.shake = 0.25;
    E.pop(W / 2, H * 0.40, 'FINAL SHOWDOWN: GROW MINI-SQUADS!', '#ffe875', 26);
  }
  function launchJetSortie(count) {
    const g = G;
    const us = unitStats('jet');
    const n = count || Math.max(1, g.jetWing + (us.extraJets || 0) + (g.rallied ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const fromLeft = (g.jets.length + i) % 2 === 0;
      const sx = fromLeft ? -70 - i * 45 : W + 70 + i * 45;
      const sy = H * 0.82 - i * 30;
      const ex = fromLeft ? W + 90 : -90;
      const ey = -90;
      g.jets.push({ sx, sy, ex, ey, x: sx, y: sy, t: -i * 0.22, life: 1.05, dropped: 0, dmg: us.dmg * (1 + g.stage * 0.45) });
    }
    E.sfx('flip');
    if (g.jets.length <= n) E.pop(W / 2, H * 0.36, 'JET SORTIE!', '#c8a8ff', 24);
  }
  function addAlly(kind) {
    if (G.beta) { addBetaUnit(kind || pickRosterKind()); return; }
    if (G.allies.length < capT()) {
      const T = TEAM[G.team];
      G.allies.push({ x: G.hero.x, y: heroY(), inv: 0, hp: T.hp, max: T.hp, hitT: 0 });
      E.pop(G.hero.x, heroY() - 40, '+1 TEAM', '#8ce0ff', 24);
    }
  }
  function allySlot(i) {
    if (G.beta && G.allies[i]) {
      const a = G.allies[i], cx = betaLineCenter();
      // Flying Helicopters patrol cleanly across the lower sky above the bottom firing line
      if (a.kind === 'heli') {
        let hi = 0, hn = 0;
        for (let j = 0; j < G.allies.length; j++) if (G.allies[j].kind === 'heli') { if (j < i) hi++; hn++; }
        const span = Math.min(92, 260 / Math.max(1, hn));
        const x = cx + (hi - (hn - 1) / 2) * span;
        const y = H - 172 - E.safeBot - Math.floor(hi / 3) * 34;
        return { abs: true, x, y };
      }
      // Ground army marches steadily along the BOTTOM of the screen (independent of Lead Rig steering!)
      let gi = 0, gn = 0;
      for (let j = 0; j < G.allies.length; j++) if (G.allies[j].kind !== 'heli') { if (j < i) gi++; gn++; }
      const cols = 4;
      const row = Math.floor(gi / cols);
      const col = gi % cols;
      const inRow = Math.min(cols, gn - row * cols);
      const colSp = inRow >= 4 ? 82 : 90;
      const x = cx + (col - (inRow - 1) / 2) * colSp;
      const y = gn <= 4 ? (H - 76 - E.safeBot) : (H - 122 - E.safeBot + row * 62);
      return { abs: true, x, y };
    }
    const sp = TEAM[G.team].sp, row = Math.floor(i / 4), j = i % 4, side = j % 2 ? 1 : -1, d = (j >> 1) + 1;
    return { dx: side * (VEH[G.veh].r - 6 + d * sp - row * sp / 2), dy: 16 + row * (sp + 8) };
  }
  function allyHurt(j, d) {
    const g = G, a = g.allies[j]; if (!a) return;
    if (g.beta) return; // Beta Mode: bottom-line army acts like collected skills/equipment (no unit HP loss!)
    a.hp -= d; a.hitT = .15; E.sfx('hurt');
    if (a.hp <= 0) {
      const lbl = g.beta && E.ARCHETYPES[a.kind] ? '−1 ' + E.ARCHETYPES[a.kind].short : '−1 TEAM';
      E.burst(a.x, a.y, '#6d8a45', 10); E.popPiece(a.x, a.y, 'helmet', '#6d8a45'); E.pop(a.x, a.y - 20, lbl, '#ff8c7a', 22); g.allies.splice(j, 1);
    }
  }
  function spawnEvo(track) {
    const tier = track === 'gun' ? G.gun + 1 : track === 'team' ? G.team + 1 : G.veh + 1;
    if (tier > 4) return;
    const name = track === 'gun' ? GUNS[tier].name : track === 'team' ? TEAM[tier].name : VEH[tier].name;
    const hp = 38 * Math.pow(hpMul(diff()), 1.25) * (1 + tier * .45);
    const x = E.rnd() < .5 ? W * .27 : W * .73;
    G.crates.push({
      x, y: -50, w: 170, h: 76, hp, max: hp, evo: track, hitT: 0,
      sub: track === 'gun' ? 'DMG ' + GUNS[tier].capD + ' · RATE ' + GUNS[tier].capR + ' max' : track === 'team' ? 'TEAM: ' + GUNS[TEAM[tier].gun].name + (TEAM[tier].veh ? ' + ' + VEH[TEAM[tier].veh].name : '') + ' · HP ' + TEAM[tier].hp : 'SHOTS ' + VEH[tier].capS + ' · TEAM ' + VEH[tier].capT + ' max',
      reward: { label: 'EVOLVE: ' + name.toUpperCase(), apply: () => evolve(track) },
    });
  }
  const POD_LAYOUT = {
    rifle:  { ox: 0,    oy: -10, maxVis: 14, sp: 16, col: '#7a9a4a', short: 'RIFLE' },
    tank:   { ox: -148, oy: -22, maxVis: 7,  sp: 26, col: '#6b8540', short: 'TANK' },
    rocket: { ox: 148,  oy: -22, maxVis: 8,  sp: 18, col: '#c95c3c', short: 'ROCKET' },
    bike:   { ox: -148, oy: 48,  maxVis: 9,  sp: 18, col: '#d99828', short: 'BIKE' },
    jeep:   { ox: 148,  oy: 48,  maxVis: 6,  sp: 24, col: '#5aa864', short: 'JEEP' },
    heli:   { ox: 0,    oy: -86, maxVis: 5,  sp: 34, col: '#3d8ed9', short: 'HELI', air: 1 },
  };
  function layoutArmy(hy) {
    const g = G;
    if (g.beta && g.rallied && g.squads) {
      // Stage 4 Beta Mode: Distinct Grouped Mini-Squad Pods marching steadily across the bottom of the screen!
      g.dots.length = 0; g.squadPods = [];
      const baseCx = W / 2, baseCy = H - 94 - E.safeBot;
      let minX = 999, maxX = -999, minY = 999, maxY = -999;
      for (const k of ['rifle', 'tank', 'rocket', 'bike', 'jeep', 'heli']) {
        const cnt = Math.round(g.squads[k] || 0);
        if (cnt <= 0) continue;
        const P = POD_LAYOUT[k];
        const cx = Math.max(48, Math.min(W - 48, baseCx + P.ox));
        const cy = Math.max(120, Math.min(H - 36 - E.safeBot, baseCy + P.oy));
        const vis = Math.min(P.maxVis, cnt);
        const cols = Math.min(5, Math.max(2, Math.ceil(Math.sqrt(vis * 1.4))));
        const rows = Math.ceil(vis / cols);
        const pw = (cols - 1) * P.sp, ph = (rows - 1) * (P.sp * 0.85);
        g.squadPods.push({ kind: k, count: cnt, x: cx, y: cy, w: pw + 40, h: ph + 34, air: !!P.air, col: P.col, short: P.short });
        if (!P.air) {
          minX = Math.min(minX, cx - pw / 2 - 22); maxX = Math.max(maxX, cx + pw / 2 + 22);
          minY = Math.min(minY, cy - ph / 2 - 18); maxY = Math.max(maxY, cy + ph / 2 + 18);
        }
        for (let i = 0; i < vis; i++) {
          const r = Math.floor(i / cols), c = i % cols;
          const inR = Math.min(cols, vis - r * cols);
          const dx = (c - (inR - 1) / 2) * P.sp;
          const dy = (r - (rows - 1) / 2) * (P.sp * 0.85);
          g.dots.push({ x: cx + dx, y: cy + dy, ph: (i * 1.7 + k.length) % 6.28, role: k, air: !!P.air });
        }
      }
      g.dots.sort((p, q) => (p.air ? 1 : 0) - (q.air ? 1 : 0) || p.y - q.y);
      g.box = minX < maxX ? { x0: minX, x1: maxX, y0: minY, y1: maxY } : null;
      syncBetaArmy();
      return;
    }
    const n = Math.min(130, Math.ceil(g.army)); g.armyPeak = Math.max(g.armyPeak, Math.round(g.army));
    if (n <= 0) { g.dots.length = 0; g.box = null; return; }
    const cols = Math.min(16, Math.max(4, Math.ceil(Math.sqrt(n * 2.1)))), rows = Math.ceil(n / cols), sp = 14;
    const bw = cols * sp, cx = Math.max(30 + bw / 2, Math.min(W - 30 - bw / 2, g.hero.x)), top = hy - 34;
    g.dots.length = 0;
    for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols, off = (r % 2) * sp / 2; g.dots.push({ x: cx - bw / 2 + c * sp + off + sp / 2, y: top + r * sp, ph: (i * 1.7) % 6.28 }); }
    g.box = { x0: cx - bw / 2 - 6, x1: cx + bw / 2 + 6, y0: top - 8, y1: top + rows * sp };
  }
  function armyLoss(n, x, y) {
    const g = G;
    if (g.beta && g.rallied && g.squads) {
      // Trim troops from the nearest ground mini-squad pod!
      const pods = (g.squadPods || []).filter(p => !p.air && (g.squads[p.kind] || 0) > 0);
      if (!pods.length) return;
      pods.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      const p = pods[0];
      const lost = Math.min(g.squads[p.kind], Math.max(1, Math.round(n)));
      g.squads[p.kind] = Math.max(0, g.squads[p.kind] - lost);
      syncBetaArmy();
      E.pop(p.x, p.y - 20, '−' + lost + ' ' + p.short, '#ff8c7a', 20);
      E.burst(x, y, p.col, 6);
      return;
    }
    if (g.army <= 0) return;
    g.army = Math.max(0, g.army - n);
    E.pop(x, y - 20, '−' + Math.round(n), '#ff8c7a', 22);
    E.burst(x, y, '#6b8540', 6);
  }
  const inBox = (x, y, r) => G.box && x > G.box.x0 - r && x < G.box.x1 + r && y > G.box.y0 - r && y < G.box.y1 + r;
  function spawnRally() {
    const hp = 28 * Math.pow(hpMul(diff()), 1.25), x = E.rnd() < .5 ? W * .27 : W * .73;
    G.crates.push({ x, y: -50, w: 170, h: 76, hp, max: hp, evo: 'army', hitT: 0, reward: { label: 'RALLY THE ARMY', apply: () => evolve('army') } });
  }
  function claySurge() {
    const g = G, h = g.hero, hy = heroY();
    h.inv = Math.max(h.inv, 1.5);
    E.puff(h.x, hy, 22, '#fff0c2', 8);
    E.triggerHitstop(0.035);
    for (const e of g.enemies) {
      const d = Math.hypot(e.x - h.x, e.y - hy);
      if (d < 190) { e.hp -= gunDmg() * 4; e.y -= 35; e.hitT = 0.12; }
    }
  }
  function openBranchEvo(tier) {
    const g = G, cm = g.cmdr || E.cmdrObj();
    const pair = tier === 2 ? [BETA_BRANCHES.flak, BETA_BRANCHES.rail] : [BETA_BRANCHES.mortar, BETA_BRANCHES.cluster];
    const pickBranch = br => {
      const fav = cm.favBranch && cm.favBranch.includes(br.k);
      g.branches[br.k] = true;
      if (fav) g.branchMul = +(g.branchMul * 1.2).toFixed(2);
      if (br.k === 'rail') g.st.pierce = Math.min(4, g.st.pierce + 2);
      E.sfx('fuse'); g.flash = 0.35; g.flashCol = 'rgba(255,220,120,1)';
      E.pop(W / 2, H * 0.42, br.name.toUpperCase() + (fav ? ' ★' : '!'), br.col, 34);
      g.log.push('S' + (g.stage + 1) + ' BRANCH:' + br.k + (fav ? '(fav)' : ''));
    };
    if (E.test.autopick) {
      const fav = pair.find(b => cm.favBranch && cm.favBranch.includes(b.k)) || pair[0];
      pickBranch(fav); return;
    }
    E.openMenu({
      title: 'EVOLUTION BRANCH',
      titleCol: '#ffe875',
      sub: cm.name + ' doctrine · choose how your Lead Rig evolves',
      confirmTouch: true,
      items: pair.map(br => {
        const fav = cm.favBranch && cm.favBranch.includes(br.k);
        return {
          label: br.name + (fav ? '  ★ DOCTRINE +20%' : ''),
          sub: br.desc, col: br.col, h: 78,
          act: () => pickBranch(br),
        };
      }),
    });
  }
  function evolve(track) {
    const g = G, h = g.hero;
    if (track === 'army') {
      if (g.beta) {
        enterBetaFinale();
        g.evos++; claySurge();
        g.log.push('S' + (g.stage + 1) + ' FINALE squads ' + g.army); return;
      }
      g.rallied = true;
      g.army = Math.max(g.army, 45 + g.allies.length * 12); g.allies.length = 0;
      g.evos++;
      g.flash = .45; g.flashCol = 'rgba(130,205,95,1)'; g.shake = .32; E.sfx('fuse'); claySurge();
      E.pop(W / 2, H * .44, 'ARMY ×' + g.army + '!', '#c7ff85', 52);
      g.log.push('S' + (g.stage + 1) + ' RALLY army ' + g.army); return;
    }
    if (track === 'team') {
      if (g.beta) {
        g.rosterCap = Math.min(9, g.rosterCap + 1);
        addBetaUnit(pickRosterKind());
        g.evos++; g.flash = .4; g.flashCol = 'rgba(255,216,80,1)'; E.sfx('fuse'); claySurge();
        E.pop(W / 2, H * .44, 'REAR SLOTS ' + g.rosterCap + '!', '#ffe670', 40);
        return;
      }
      g.team = Math.min(4, g.team + 1); const T = TEAM[g.team];
      for (const a of g.allies) { a.max = T.hp; a.hp = T.hp; }
      g.evos++; g.flash = .4; g.flashCol = 'rgba(255,216,80,1)'; E.sfx('fuse'); claySurge();
      E.pop(W / 2, H * .44, T.name.toUpperCase() + '!', '#ffe670', 46);
      E.pop(W / 2, H * .44 + 48, 'FULL HP ' + T.hp + ' · ' + T.shots + ' SHOTS EACH', '#c8ff8a', 20);
      g.log.push('S' + (g.stage + 1) + ' EVOLVE ' + T.name); return;
    }
    if (track === 'gun') {
      g.gun = Math.min(4, g.gun + 1);
      g.st.dmg = Math.min(capD(), g.st.dmg * 1.08);
    } else {
      g.veh = Math.min(4, g.veh + 1);
      const v = VEH[g.veh], tgtMax = g.beta && g.cmdr ? Math.round(v.hp * (g.cmdr.hpMul || 1)) : v.hp;
      const gain = Math.max(25, tgtMax - h.max);
      h.max = Math.max(h.max, tgtMax); h.hp = Math.min(h.max, h.hp + gain);
      if (g.beta) g.rosterCap = Math.min(9, g.rosterCap + 1);
    }
    g.evos++; g.flash = .42; g.flashCol = 'rgba(255,216,80,1)'; g.shake = .26; E.sfx('fuse'); claySurge();
    E.pop(W / 2, H * .44, (track === 'gun' ? GUNS[g.gun].name : VEH[g.veh].name).toUpperCase() + '!', '#ffe670', 50);
    E.pop(W / 2, H * .44 + 48, track === 'gun' ? 'NEW CEILING: DMG ' + capD() + ' · RATE ' + capR() : 'NEW CEILING: SHOTS ' + capS() + (g.beta ? ' · ROSTER +1' : ' · TEAM ' + capT()), '#c8ff8a', 21);
    g.log.push('S' + (g.stage + 1) + ' EVOLVE ' + (track === 'gun' ? GUNS[g.gun].name : VEH[g.veh].name));
    // Beta Mode: Divergent Branching Evolutions at Gun Tier 2 and Tier 4!
    if (g.beta && track === 'gun' && (g.gun === 2 || g.gun === 4)) openBranchEvo(g.gun);
  }
  function spawnBarricade() {
    // Bias barricade into the player's current lane to punish camping in one spot
    const left = E.rnd() < 0.65 ? G.hero.x < W / 2 : E.rnd() < .5;
    const w = W / 2 - 34, hp = 68 * Math.pow(hpMul(diff()), 1.15);
    G.crates.push({ x: left ? W / 4 : W * .75, y: -40, w, h: 48, hp, max: hp, bar: 1, hitT: 0, reward: { label: 'BARRICADE', apply: () => {} } });
  }
  function mark(x, life, r, dmg, sx, sy, y) {
    dmg *= 1 + G.stage * 0.5;
    G.marks.push({ x: Math.max(32, Math.min(W - 32, x)), y: y === undefined ? heroY() + E.rr(-20, 20) : y, t: 0, life: life + 0.6, r, dmg, sx, sy });
    E.sfx('move');
  }
  function spawnCrate() {
    const rewards = [
      { label: '+35 HP', apply: () => { G.hero.hp = Math.min(G.hero.max, G.hero.hp + 35); } },
      { label: '+1 SHOT', apply: () => { G.st.shots = Math.min(capS(), G.st.shots + 1); } },
      { label: '+25% RATE', apply: () => { G.st.rate = Math.min(capR(), G.st.rate * 1.25); } },
      { label: '+2 TEAM', apply: () => { addAlly(); addAlly(); } },
    ];
    // Place bonus crate on the opposite side of the road to pull the player across lanes
    const oppX = G.hero.x < W / 2 ? E.rr(W * 0.58, W - 64) : E.rr(64, W * 0.42);
    const r = E.pick(rewards), hp = 50 * hpMul(diff());
    G.crates.push({ x: oppX, y: -40, w: 64, h: 52, hp, max: hp, reward: r, hitT: 0 });
  }
  // Boss Special-Ability Damage Reduction (Strike Armor) helper — keeps strikes explosive vs waves while preventing boss melts
  function bossSpecMul(bs, pierce) {
    const effRes = Math.max(0, (bs && bs.specRes ? bs.specRes : 0) - (pierce || 0));
    return Math.max(0.18, 1 - effRes);
  }
  function hitBossSpec(bs, raw, x, y, pierce) {
    if (!bs || G.won) return 0;
    const mul = bossSpecMul(bs, pierce);
    const dealt = raw * mul;
    bs.hp -= dealt;
    bs.hitT = Math.max(bs.hitT, 0.08);
    bs.resT = 0.4;
    if (bs.resPopT <= 0 && mul < 0.99) {
      bs.resPopT = 0.65;
      E.pop(x !== undefined ? x : bs.x, (y !== undefined ? y : bs.y) - 18, 'STRIKE ARMOR −' + Math.round((1 - mul) * 100) + '%', '#d0e2f7', 16);
    }
    return dealt;
  }

  function spawnBoss() {
    const k = stageIdx(), S = STAGES[k], betaMul = G.beta ? (BETA_BOSS[k] || 1) : 1;
    const hp = Math.round(S.hp * betaMul * loopMul() * (G.df ? G.df.hp : 1));
    const loop = Math.floor(G.stage / 4);
    const specRes = Math.min(0.82, (S.specRes || 0.55) + (G.diffIdx || 0) * 0.03 + loop * 0.03);
    const dims = [[250, 100], [200, 84], [190, 126], [W - 26, 134]][k];
    const towers = FIXED[k] ? [
      { ox: k === 3 ? -154 : -108, oy: k === 3 ? -8 : 8, r: k === 3 ? 34 : 26, hp: Math.round(hp * 0.22), max: Math.round(hp * 0.22), hitT: 0, dead: false },
      { ox: k === 3 ? 154 : 108,   oy: k === 3 ? -8 : 8, r: k === 3 ? 34 : 26, hp: Math.round(hp * 0.22), max: Math.round(hp * 0.22), hitT: 0, dead: false },
    ] : [];
    if (!E.meta.bossSeen.includes(k)) { E.meta.bossSeen.push(k); E.saveMeta(); }
    G.boss = { kind: k, name: S.boss + (G.stage >= 4 ? ' MK' + (loop + 1) : ''), x: W / 2, y: -90, ty: E.safeTop + (k === 3 ? 255 : k === 0 ? 235 : 195), w: dims[0], h: dims[1], hp, max: hp, specRes, resT: 0, resPopT: 0, fireT: 2.1, spawnT: 4.2, markT: 3, hitT: 0, ph: 0, slit: 0, slitT: [0, 0, 0], turAng: Math.PI / 2, towers, vx: 0, bank: 0, muzzleT: 0, washT: 0, smokeT: 0, dead: false, chargeState: 'idle', chargeCd: 5.5, chargeT: 0, chargeDur: 1.5, awayDur: 1.4, chargeX: W / 2, chargeW: 168, offMap: false, chargeHitHero: false, chargeHitAllies: null };
    if (FIXED[k]) E.pop(W / 2, H * 0.42 + 54, 'HALT! Smash the towers!', '#ffe875', 26);
    G.rows.length = 0; G.crates.length = 0; E.sfx('boom'); G.shake = .4;
    E.pop(W / 2, H * 0.42, G.boss.name + '!', '#ff8570', k === 3 ? 42 : 52);
  }

  // ---------- stage flow & Supply Stop (with Reroll + Rare Relics) ----------
  function awardStageStars() {
    const k = stageIdx(), g = G;
    if (k < 4) {
      let s = 1;
      if ((g.sT2 || 99) < 28) s++;
      if (g.hero.hp / g.hero.max >= 0.72) s++;
      E.meta.stars[k] = Math.max(E.meta.stars[k] || 0, s);
      E.meta.bestStage = Math.max(E.meta.bestStage, k + 1);
      E.saveMeta();
      g.starsEarned = s;
    }
  }
  function stageClear() {
    const g = G;
    if (!g.starsEarned) awardStageStars();
    g.log.push('S' + (g.stage + 1) + ' clear boss ' + Math.round(g.sT2 || 0) + 's hp=' + Math.round(g.hero.hp) + ' dps=' + Math.round(dps()));
    if (!g.endless && g.stage >= STAGES.length - 1) {
      E.endRun(true, 'The Fortress Gate has fallen');
      return;
    }
    g.shopBuys = 2 + (E.meta.up.supply || 0);
    if (E.meta.up.medic) { const h = g.hero; h.hp = Math.min(h.max, h.hp + h.max * 0.15 * E.meta.up.medic); E.pop(h.x, heroY() - 40, 'FIELD MEDIC +' + Math.round(15 * E.meta.up.medic) + '% HP', '#9cff9c', 18); }
    openShop(shopOffers());
  }
  function shopOffers() {
    const g = G, pool = [
      { label: '+2 TEAM', sub: 'Two squadmates join', cost: 24, ok: () => !g.beta && g.allies.length < capT() && !g.rallied, buy: () => { addAlly(); addAlly(); } },
      { label: '+25 ARMY', sub: 'Reinforce your clay army', cost: 26, ok: () => g.rallied, buy: () => { g.army = Math.min(MAX_ARMY, g.army + 25); } },
      { label: 'Field repair', sub: g.beta ? 'Restore 60% Lead Rig HP' : 'Restore 60% HP & heal the team', icon: 'jeep_n', col: '#6b8c42', cost: 18, ok: () => g.hero.hp < g.hero.max, buy: () => { g.hero.hp = Math.min(g.hero.max, g.hero.hp + g.hero.max * .6); for (const a of g.allies) a.hp = a.max; } },
      { label: '+1 SHOT', sub: 'One more bullet per volley', icon: 'smg_0', cost: 36, ok: () => g.st.shots < capS(), buy: () => { g.st.shots = Math.min(capS(), g.st.shots + 1); } },
      { label: 'AP Rounds (+1 Pierce)', sub: 'Lead Rig shots punch through +1 more enemy', icon: 'smg_0', cost: 30, col: '#b07bff', ok: () => g.st.pierce < 4, buy: () => { g.st.pierce = Math.min(4, g.st.pierce + 1); } },
      { label: 'Ricochet Kit (+1 Bounce)', sub: 'Lead Rig shots bounce to +1 more enemy', icon: 'smg_0', cost: 28, col: '#78b8e8', ok: () => (g.st.bounce || 0) < 4, buy: () => { g.st.bounce = Math.min(4, (g.st.bounce || 0) + 1); } },
      { label: '+30% FIRE RATE', sub: 'Up to your gun ceiling', icon: 'smg_0', cost: 28, ok: () => g.st.rate < capR(), buy: () => { g.st.rate = Math.min(capR(), g.st.rate * 1.3); } },
      { label: '+30% DAMAGE', sub: 'Up to your gun ceiling', icon: 'smg_0', cost: 28, ok: () => g.st.dmg < capD(), buy: () => { g.st.dmg = Math.min(capD(), g.st.dmg * 1.3); } },
      { label: 'Evolve gun now', sub: 'Raises gun ceiling + Clay Surge', icon: 'crate_evo', cost: 56, ok: () => g.gun < 4, buy: () => evolve('gun') },
      { label: 'Evolve ride now', sub: 'Raises shots & team ceiling + HP', icon: 'crate_evo', cost: 56, ok: () => g.veh < 4, buy: () => evolve('veh') },
      { label: 'Evolve team now', sub: 'Tougher squad with more shots', cost: 50, ok: () => !g.beta && g.team < 4 && g.allies.length > 0, buy: () => evolve('team') },
    ].filter(o => o.ok());
    // Beta Mode: Roster Recruits (triggers 3-of-a-kind merges!), Rear Slot Expansion, Jet Sortie Wing & Fuel Pack!
    if (g.beta && !g.rallied) {
      const pairKinds = E.ARCH_ORDER.filter(k => k !== 'jet' && canMergeKind(k));
      const rk = (pairKinds.length && E.rnd() < 0.7) ? E.pick(pairKinds) : pickRosterKind();
      const A = E.ARCHETYPES[rk], willMerge = canMergeKind(rk);
      if (g.allies.length < g.rosterCap || willMerge) {
        pool.push({ label: (willMerge ? '★ MERGE: ' : 'Recruit: ') + A.name, sub: willMerge ? 'Completes 3-of-a-kind ★ star merge!' : A.desc, icon: A.icon, recruitKind: rk, cost: willMerge ? 34 : 28, col: willMerge ? '#e8b938' : A.col, buy: () => addBetaUnit(rk) });
      } else if (g.rosterCap < 9) {
        pool.push({ label: '+1 Rear Slot & ' + A.short, sub: 'Expand formation cap (' + g.rosterCap + '→' + (g.rosterCap + 1) + ') & recruit', icon: A.icon, cost: 36, col: '#6b8c42', buy: () => { g.rosterCap = Math.min(9, g.rosterCap + 1); addBetaUnit(rk); } });
      }
      pool.push({
        label: 'Fuel & Munitions Pack',
        sub: '+15% squad DMG, +35% Heli fuel & full refuel',
        icon: 'heli_s', cost: 28, col: '#d99828',
        buy: () => { g.munitionsBoost += 0.15; g.fuelBonus += 0.35; for (const a of g.allies) if (a.kind === 'heli') { a.maxFuel *= 1.35; a.fuel = a.maxFuel; a.state = 'form'; } },
      });
      if (g.jetWing < 2) {
        pool.push({
          label: g.jetWing ? '+1 Jet Sortie Wing' : 'Unlock Jet Sorties',
          sub: 'Periodic Clay Strike Jet strafe passes every stage',
          icon: 'jet_s', cost: 42, col: '#8a5cc4',
          buy: () => { g.jetWing++; if (!g.jetCd) g.jetCd = 7; },
        });
      }
    }
    // Prices follow coin income (~2x per stage): roughly one good pick per stop, a second needs saving (Dec 19 rebalance)
    const priceMul = 1.8 * Math.pow(2.1, Math.min(4, g.stage));
    for (const o of pool) o.cost = Math.round(o.cost * priceMul);
    const out = [];
    const relPool = RELICS.filter(r => !g.relics[r.k]);
    if (relPool.length) {
      const r = E.pick(relPool);
      out.push({ label: r.label, sub: r.sub, icon: 'crate_evo', cost: Math.round((r.cost + 14) * 1.7 * Math.pow(2.1, Math.min(4, g.stage))), col: r.col, buy: () => { g.relics[r.k] = true; } });
    }
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(E.rnd() * pool.length), 1)[0]);
    return out;
  }
  function routePayout(a) {
    const starMul = [1, 2.6, 6.0, 12.0];
    const baseVal = (a.kind === 'tank' || a.kind === 'heli') ? 17 : (a.kind === 'rocket' || a.kind === 'jeep') ? 15 : 13;
    const priceMul = 1.8 * Math.pow(2.1, Math.min(4, G.stage));
    return Math.round(baseVal * priceMul * (starMul[a.star || 0] || 1));
  }
  function openShop(offers, tab, scrollY, noDelay) {
    const g = G, nextIdx = (g.stage + 1) % 4, next = STAGES[nextIdx];
    if (E.test.autopick) {
      for (const o of offers.slice().sort((a, b) => b.cost - a.cost)) if (g.shopBuys > 0 && g.coins >= o.cost) { g.coins -= o.cost; g.shopBuys--; o.buy(); g.log.push('shop ' + o.label); }
      nextStage(); return;
    }
    const maxBuys = 2 + (E.meta.up.supply || 0);
    const rerollCost = Math.round(15 * Math.pow(1.8, Math.min(4, g.stage))), capped = g.shopBuys <= 0;
    const starTxt = g.starsEarned ? ' · ' + '★'.repeat(g.starsEarned) + '☆'.repeat(3 - g.starsEarned) : '';

    // Beta Mode Supply Stop: tabbed SUPPLY ⇄ ROUTE menu so players can route troops to HQ for coins & free slots!
    if (g.beta && !g.rallied) {
      const isRoute = tab === 'route';
      const menuRef = {};
      let items;
      if (isRoute) {
        const sorted = g.allies.map((a, idx) => ({ a, idx })).sort((x, y) => ((x.a.star || 0) - (y.a.star || 0)) || (E.ARCH_ORDER.indexOf(x.a.kind) - E.ARCH_ORDER.indexOf(y.a.kind)));
        items = sorted.length ? sorted.map(({ a, idx }) => {
          const A = E.ARCHETYPES[a.kind], st = a.star || 0, pay = routePayout(a);
          const sameN = g.allies.filter(u => u.kind === a.kind && (u.star || 0) === st).length;
          const tierTxt = ['', 'Veteran', 'Elite', 'Ace'][st];
          const isPair = st < 3 && sameN >= 2;
          return {
            label: A.name + (st > 0 ? '  ' + '★'.repeat(st) : ''),
            tag: isPair
              ? ('PAIR (' + sameN + '/3 → ' + '★'.repeat(st + 1) + ') · Frees 1 slot')
              : ((tierTxt ? tierTxt + ' · ' : 'Base troop · ') + 'Frees 1 slot · No pick used'),
            tagCol: isPair ? '#a66b12' : '#3b6e28',
            sub: 'Route back to HQ for instant run coins',
            icon: A.icon, col: st >= 2 ? '#e5b43c' : A.col,
            badge: '+' + pay + ' ●', badgeTone: 'gold', badgeW: 96,
            confirmLabel: 'TAP AGAIN TO ROUTE  (+' + pay + ' ●)',
            h: 82,
            act: () => {
              g.allies.splice(idx, 1);
              g.coins += pay; g.coinsTotal += pay;
              E.sfx('gateGood');
              openShop(offers, 'route', menuRef.scrollY || 0, true);
            },
          };
        }) : [{
          info: true, label: 'No troops in formation',
          sub: 'All slots are open — switch to SUPPLY to buy upgrades or march on.',
          col: '#9c927d', h: 76,
        }];
      } else {
        items = offers.map((o, i) => {
          const recA = o.recruitKind ? E.ARCHETYPES[o.recruitKind] : null;
          const willMerge = recA ? canMergeKind(o.recruitKind) : false;
          const slotsFull = recA ? (g.allies.length >= g.rosterCap && !willMerge) : false;
          const lbl = recA ? ((willMerge ? '★ MERGE: ' : 'Recruit: ') + recA.name) : o.label;
          const baseSub = recA ? (willMerge ? 'Completes 3-of-a-kind ★ star merge!' : recA.desc) : o.sub;
          const cantBuy = capped || slotsFull || g.coins < o.cost;
          return {
            label: lbl,
            sub: capped ? 'Supply limit reached' : slotsFull ? 'Formation full — Route a troop to free a slot' : g.coins >= o.cost ? baseSub : 'Need ' + (o.cost - g.coins) + ' more ● (Route troops for coins)',
            icon: o.icon,
            col: cantBuy ? '#9c927d' : (willMerge ? '#e8b938' : (o.col || '#e5b43c')),
            badge: '● ' + o.cost, badgeTone: cantBuy ? 'muted' : 'gold', badgeW: 92,
            disabled: cantBuy, h: 76,
            act: () => { g.coins -= o.cost; g.shopBuys--; o.buy(); E.sfx('gateGood'); offers.splice(i, 1); openShop(offers, 'supply', menuRef.scrollY || 0, true); },
          };
        });
        items.push({
          label: 'Reroll crates',
          sub: capped ? 'Supply limit reached' : g.coins >= rerollCost ? 'Fresh offers, recruits & relics' : 'Need ' + (rerollCost - g.coins) + ' more coins',
          icon: 'crate_evo', col: capped ? '#9c927d' : '#7898b8',
          badge: '● ' + rerollCost, badgeTone: (capped || g.coins < rerollCost) ? 'muted' : 'warm', badgeW: 92,
          disabled: capped || g.coins < rerollCost, h: 72,
          act: () => { g.coins -= rerollCost; E.sfx('flip'); openShop(shopOffers(), 'supply', 0, true); },
        });
      }
      Object.assign(menuRef, {
        title: isRoute ? 'ROUTE TROOPS' : 'SUPPLY STOP',
        sub: isRoute
          ? ('Coins: ● ' + g.coins + ' · Slots: ' + g.allies.length + '/' + g.rosterCap + ' · Send units to HQ for instant coins (free!)')
          : ('Coins: ● ' + g.coins + ' · Picks: ' + g.shopBuys + '/' + maxBuys + ' · Slots: ' + g.allies.length + '/' + g.rosterCap + starTxt),
        scrollable: true, scrollY: scrollY || 0, noDelay: !!noDelay,
        confirmTouch: !isRoute, confirmAll: isRoute,
        confirmLabel: isRoute ? 'TAP AGAIN TO ROUTE' : 'TAP AGAIN TO BUY',
        itemH: isRoute ? 82 : 76, gap: 9, items,
        tabs: [
          { icon: 'crate_evo', label: 'SUPPLY', sub: g.shopBuys + ' picks left', count: g.shopBuys, active: !isRoute, act: () => { E.sfx('flip'); openShop(offers, 'supply', 0, true); } },
          { icon: 'tank_34', label: 'ROUTE', sub: g.allies.length + '/' + g.rosterCap + ' slots', count: g.allies.length, active: isRoute, act: () => { E.sfx('flip'); openShop(offers, 'route', 0, true); } },
        ],
        footer: { label: 'March to Stage ' + (g.stage + 2) + ': ' + next.name, key: 'C', tone: 'olive', h: 52, act: () => nextStage() },
      });
      E.openMenu(menuRef);
      return;
    }

    const items = offers.map((o, i) => ({
      label: o.label + '   ● ' + o.cost,
      sub: capped ? 'Supply limit reached' : g.coins >= o.cost ? o.sub : 'Need ' + (o.cost - g.coins) + ' more coins',
      col: capped ? '#9c927d' : (o.col || (g.coins >= o.cost ? '#e5b43c' : '#9c927d')),
      disabled: capped || g.coins < o.cost,
      act: () => { g.coins -= o.cost; g.shopBuys--; o.buy(); E.sfx('gateGood'); offers.splice(i, 1); openShop(offers); },
    }));
    items.push({
      label: 'Reroll crates   ● ' + rerollCost,
      sub: capped ? 'Supply limit reached' : g.coins >= rerollCost ? 'Fresh offers & relics' : 'Need ' + (rerollCost - g.coins) + ' more coins',
      col: capped ? '#9c927d' : '#7898b8', disabled: capped || g.coins < rerollCost,
      act: () => { g.coins -= rerollCost; E.sfx('flip'); openShop(shopOffers()); },
    });
    items.push({
      label: 'March to Stage ' + (g.stage + 2) + ': ' + next.name,
      sub: next.news, key: 'C', tone: 'olive',
      act: () => nextStage(),
    });
    E.openMenu({
      title: 'SUPPLY STOP',
      sub: 'Coins: ' + g.coins + ' · Picks left: ' + g.shopBuys + '/' + maxBuys + starTxt,
      confirmTouch: true, confirmLabel: 'TAP AGAIN TO BUY', itemH: 72, gap: 10,
      items,
    });
  }
  function nextStage() {
    const g = G; g.stage++; g.sT = 0; g.evoI = 0; g.won = false; g.boss = null; g.endT = 0; g.scr = SCROLL; g.starsEarned = 0;
    g.winT = 0; g.winBoomT = 0; g.winStarShown = 0; g.winName = ''; g.winBonus = 0;
    g.rows.length = 0; g.enemies.length = 0; g.crates.length = 0; g.orbs.length = 0; g.marks.length = 0; g.shells.length = 0; g.bullets.length = 0; g.decals.length = 0;
    g.airstrikes.length = 0; g.salvos.length = 0; g.supportHeli = null; g.battleship = null; g.cameo = null; g.homers.length = 0;
    if (g.beta) {
      g.jets.length = 0; g.repairPulses.length = 0;
      if (stageIdx() === 3 && !g.rallied) {
        // Stage 4 Final Level: immediately convert merged squad into Grouped Mini-Squads & zoom out for the growing showdown!
        enterBetaFinale();
      } else {
        g.targetZoom = (stageIdx() === 3 && g.rallied) ? 0.76 : 1;
        for (const a of g.allies) {
          const us = unitStats(a.kind, a.star);
          const gain = Math.max(0, us.hp - a.max);
          a.max = Math.max(a.max, us.hp);
          a.hp = Math.min(a.max, a.hp + gain + a.max * (E.meta.up.medic ? 0.65 : 0.35));
          if (a.kind === 'heli') { a.fuel = a.maxFuel; a.state = 'form'; }
          a.tetherT = 0;
        }
      }
    }
    // Snappier Stage 2+ opening pressure so Pine Road hits the ground running!
    g.rallyT = 0; g.gateT = 2.0; g.waveT = 0.6; g.bruteT = 7.5; g.crateT = 15; g.bombT = 4.2; g.heliT = 3.5; g.mortarT = 5.5; g.barT = 6.5; g.specT = 4.0; g.banner = 3.0;
    // Roadside props are not reshuffled here (they used to swap in place); the new stage's props roll in as old ones scroll off.
  }

  // ---------- Beta Mode: 7 Tactical Unit Archetypes AI, Auto-Dodge, Role/Focus Targeting & Separation Physics ----------
  const UNIT_RAD = { rifle: 19, rocket: 21, bike: 24, jeep: 28, tank: 34, heli: 36 };
  function pickFocusTarget(hy) {
    const g = G, h = g.hero;
    if (g.boss && g.boss.hp > 0 && !g.boss.offMap) {
      const liveTw = g.boss.towers && g.boss.towers.filter(tw => tw.hp > 0);
      if (liveTw && liveTw.length) {
        return liveTw.slice().sort((a, b) => Math.abs((g.boss.x + a.ox) - h.x) - Math.abs((g.boss.x + b.ox) - h.x))
          .map(tw => ({ x: g.boss.x + tw.ox, y: g.boss.y + tw.oy, r: tw.r || 28, hp: tw.hp, max: tw.max, z: 0 }))[0];
      }
      return g.boss;
    }
    let best = null, bestScore = 1e9;
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.y < 10 || e.y > hy + 24) continue;
      const score = Math.abs(e.x - h.x) * 1.45 + Math.max(0, hy - e.y) * 0.42 - (e.max > 120 ? 36 : 0);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }
  function pickBetaTarget(a, focusTgt) {
    const g = G;
    if (g.squadMode === 'focus') return focusTgt;
    const cands = g.enemies.filter(e => e.hp > 0 && e.y > 0 && e.y < a.y + 45);
    if (a.kind === 'rifle') {
      const gateAhead = g.rows.some(r => !r.used && r.y > 30 && r.y < a.y - 36);
      let near = null, nd = 1e9;
      for (const e of cands) {
        const pri = (e.kind === 'runner' || e.kind === 'bombcart') ? 0.72 : 1;
        const d = Math.hypot(e.x - a.x, e.y - a.y) * pri;
        if (d < nd) { nd = d; near = e; }
      }
      if (gateAhead && (!near || nd > 175)) return null; // keep firing straight up into approaching gates!
      return near || g.boss;
    }
    if (a.kind === 'rocket') {
      if (g.boss && g.boss.hp > 0 && !g.boss.offMap && cands.every(e => e.kind !== 'brute' && e.kind !== 'apc' && e.kind !== 'shield')) return g.boss;
      let best = null, bestW = -1;
      for (const e of cands) {
        const w = e.max * (e.kind === 'brute' || e.kind === 'apc' || e.kind === 'shield' ? 1.65 : 1);
        if (w > bestW) { bestW = w; best = e; }
      }
      return best || g.boss;
    }
    if (a.kind === 'tank') {
      let best = null, bestScore = -1;
      for (const e of cands) {
        let cluster = 1;
        for (const o of cands) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 82) cluster++;
        const sc = cluster * 100 + e.max * 0.35;
        if (sc > bestScore) { bestScore = sc; best = e; }
      }
      return best || g.boss;
    }
    if (a.kind === 'bike') {
      let best = null, bd = 1e9;
      for (const e of cands) {
        const spec = (e.kind === 'sniper' || e.kind === 'medic' || e.kind === 'bombcart' || e.kind === 'fuel' || e.kind === 'para' || e.kind === 'runner') ? 0.45 : 1;
        const d = Math.hypot(e.x - a.x, e.y - a.y) * spec;
        if (d < bd) { bd = d; best = e; }
      }
      return best || g.boss;
    }
    if (a.kind === 'heli') {
      let best = null, bd = 1e9;
      for (const e of cands) {
        const pri = (e.kind === 'heli' || e.kind === 'mortar' || e.kind === 'sniper' || e.kind === 'medic' || e.kind === 'para') ? 0.42 : 1;
        const d = Math.hypot(e.x - a.x, e.y - a.y) * pri;
        if (d < bd) { bd = d; best = e; }
      }
      return best || g.boss;
    }
    // Support Jeep: closest mid-lane skirmisher
    let best = null, bd = 1e9;
    for (const e of cands) { const d = Math.hypot(e.x - a.x, e.y - a.y); if (d < bd) { bd = d; best = e; } }
    return best || g.boss;
  }
  function updateBetaAllies(dt, hy) {
    const g = G, h = g.hero, cm = g.cmdr || E.cmdrObj();
    const huntBase = 240 * (cm.huntMul || 1);
    const focusTgt = pickFocusTarget(hy);
    g.focusTarget = g.squadMode === 'focus' ? focusTgt : null;
    const claimedGems = new Set();
    let refuelIdx = 0;

    for (let i = 0; i < g.allies.length; i++) {
      const a = g.allies[i], sl = allySlot(i), us = unitStats(a.kind, a.star);
      if (a.inv > 0) a.inv -= dt; if (a.hitT > 0) a.hitT -= dt;
      if (a.mergePop > 0) a.mergePop = Math.max(0, a.mergePop - dt * 2.8);
      if (a.rec > 0) a.rec = Math.max(0, a.rec - dt * 14);
      const prevX = a.x, prevY = a.y;
      const homeX = Math.max(40, Math.min(W - 40, sl.abs ? sl.x : h.x + sl.dx));
      const homeY = Math.max(125, Math.min(H - 42 - E.safeBot, sl.abs ? sl.y : hy + sl.dy));

      // 1. Steady, shake-free Rear Formation Movement (auto-dodge removed so units march smoothly behind Lead Rig!)
      if (a.kind === 'heli') {
        if (a.state === 'refuel') {
          const side = (refuelIdx % 2 ? 1 : -1), tier = Math.floor(refuelIdx / 2);
          refuelIdx++;
          const rx = Math.max(52, Math.min(W - 52, h.x + side * (66 + tier * 42)));
          const ry = Math.max(120, hy - 34 - tier * 34);
          a.x += (rx - a.x) * Math.min(1, dt * 6);
          a.y += (ry - a.y) * Math.min(1, dt * 6);
          a.fuel = Math.min(a.maxFuel, a.fuel + (a.maxFuel / (3.4 / (cm.refuelMul || 1))) * dt);
          if (a.fuel >= a.maxFuel) {
            a.state = 'form';
            E.pop(a.x, a.y - 26, 'HELI FUELED!', '#9be0ff', 15);
            E.sfx('flip');
          }
          a.vx = (a.x - prevX) / Math.max(0.001, dt);
          a.bank += (Math.max(-0.22, Math.min(0.22, a.vx * 0.001)) - (a.bank || 0)) * Math.min(1, dt * 10);
          continue; // does not fire while refueling
        }
        const sweepX = Math.max(54, Math.min(W - 54, homeX + Math.sin(E.t * 1.8 + i * 2.1) * 44));
        const sweepY = Math.max(115, homeY + Math.cos(E.t * 2.3 + i) * 12);
        a.x += (sweepX - a.x) * Math.min(1, dt * 5.5);
        a.y += (sweepY - a.y) * Math.min(1, dt * 5.5);
        a.fuel -= dt;
        if (a.fuel <= 0) {
          a.fuel = 0; a.state = 'refuel';
          E.pop(a.x, a.y - 24, 'REFUELING…', '#ffd066', 15);
          E.sfx('move');
          continue;
        }
      } else if (a.kind === 'bike') {
        // Recon Bike gently scoops rear/flank coins & XP without ever clipping forward into the Lead Rig!
        const rHunt = huntBase * 0.70 * (g.squadMode === 'focus' ? 0.5 : 1);
        let tx = homeX, ty = homeY, chasing = false;
        if (a.tetherT > 2.0) {
          a.tetherT = Math.max(0, a.tetherT - dt * 2.5);
        } else {
          let bestGem = null, bd = rHunt;
          for (const q of g.gems) {
            if (claimedGems.has(q) || q.y < hy + 28 || q.y > H - 46 - E.safeBot || q.x < 36 || q.x > W - 36) continue;
            const d = Math.hypot(q.x - a.x, q.y - a.y);
            if (d < bd) { bd = d; bestGem = q; }
          }
          if (bestGem) {
            claimedGems.add(bestGem);
            tx = bestGem.x; ty = bestGem.y; chasing = true;
          }
          if (chasing) a.tetherT += dt; else a.tetherT = Math.max(0, a.tetherT - dt * 1.8);
        }
        const txC = Math.max(38, Math.min(W - 38, tx)), tyC = Math.max(H - 150 - E.safeBot, Math.min(H - 42 - E.safeBot, ty));
        const ddx = txC - a.x, ddy = tyC - a.y, dd = Math.hypot(ddx, ddy);
        const reconBoost = cm.k === 'recon' ? 1.12 : 1.0;
        const maxSpd = 255 * reconBoost;
        if (dd > 1) {
          const step = Math.min(dd, Math.min(dd * 6.5, maxSpd) * dt);
          a.x += (ddx / dd) * step;
          a.y += (ddy / dd) * step;
        }
        for (let gi = g.gems.length - 1; gi >= 0; gi--) {
          const q = g.gems[gi];
          if (Math.hypot(q.x - a.x, q.y - a.y) < 36) {
            g.gems.splice(gi, 1);
            if (q.coin) { g.coins++; g.coinsTotal++; } else g.xp += q.v;
            E.sfx('gem');
          }
        }
      } else {
        const sp = a.kind === 'tank' ? 7.5 : a.kind === 'jeep' ? 8.5 : 9.5;
        a.x += (homeX - a.x) * Math.min(1, dt * sp);
        a.y += (homeY - a.y) * Math.min(1, dt * sp);
      }

      // Support Jeep Field Repair pulse: repairs your Lead Rig (+45% at Armory Lv 7+, scales with star tier!)
      if (a.kind === 'jeep' && (a.auxCd -= dt) <= 0 && !g.won) {
        a.auxCd = 3.1;
        const rMul = us.repairMul || 1;
        if (h.hp < h.max) {
          h.hp = Math.min(h.max, h.hp + h.max * 0.09 * rMul);
          g.repairPulses.push({ x: a.x, y: a.y, t: 0 });
          g.heals.push({ x1: a.x, y1: a.y - 8, x2: h.x, y2: hy, t: 0.35 });
          E.puff(h.x, hy, 10, '#a8f0a8', 2);
        }
      }

      if ((a.kind === 'tank' || a.kind === 'jeep') && (g.scr || 0) > 25 && ((a.treadT = (a.treadT || 0) - dt) <= 0)) {
        a.treadT = 0.18;
        addDecal('tread', a.x, a.y + 16, a.kind === 'tank' ? 16 : 12);
      }
      a.vx = (a.x - prevX) / Math.max(0.001, dt);
      a.vy = (a.y - prevY) / Math.max(0.001, dt);
      const maxBank = a.kind === 'heli' ? 0.20 : a.kind === 'bike' ? 0.20 : 0.08;
      a.bank = (a.bank || 0) + (Math.max(-maxBank, Math.min(maxBank, a.vx * 0.0008)) - (a.bank || 0)) * Math.min(1, dt * 10);

      // 2. Role-Distinct Weapon Fire (honors FOCUS vs ROLES stance + 1/2/3-Star extra volleys!)
      if (g.won) continue;
      const aimTgt = pickBetaTarget(a, focusTgt);
      const wantAng = aimTgt ? Math.atan2(aimTgt.y - a.y, aimTgt.x - a.x) : -Math.PI / 2;
      let da = wantAng - (a.turAng || -Math.PI / 2);
      while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
      a.turAng = (a.turAng || -Math.PI / 2) + da * Math.min(1, dt * 10);

      if ((a.fireCd -= dt) <= 0) {
        a.fireCd = 1 / Math.max(0.4, us.rate);
        a.rec = 1;
        const nVol = 1 + (us.extraShots || 0);
        const baseAng = aimTgt ? Math.atan2(aimTgt.y - a.y, aimTgt.x - a.x) : -Math.PI / 2;
        if (a.kind === 'rifle') {
          for (let vi = 0; vi < nVol; vi++) {
            const ang = baseAng + (vi - (nVol - 1) / 2) * 0.07;
            g.bullets.push({ x: a.x, y: a.y - 14, vx: Math.cos(ang) * 920, vy: Math.sin(ang) * 920, dmg: us.dmg / (1 + us.extraShots * 0.35), pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'std', gateBonus: 0.35 });
          }
        } else if (a.kind === 'rocket') {
          const nR = Math.min(2, nVol);
          for (let vi = 0; vi < nR; vi++) {
            const ang = baseAng + (vi - (nR - 1) / 2) * 0.11;
            g.bullets.push({ x: a.x, y: a.y - 16, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760, dmg: us.dmg / (nR > 1 ? 1.45 : 1), pierce: us.pierce, bounce: 0, hitSet: null, kind: 'rocket', splash: (us.splash || 68) + (a.star || 0) * 8, cluster: us.cluster || 0, antiArmor: 1.4 });
          }
        } else if (a.kind === 'tank') {
          if (aimTgt) {
            const bigAoe = cm.k === 'armor' || (us.splash || 1) >= 1.24 || (a.star || 0) >= 2 ? 1 : 0;
            g.shells.push({ x: a.x, y: a.y - 16, tx: aimTgt.x, ty: aimTgt.y + 10, t: 0, life: 0.44, dmg: us.dmg * 1.45, big: bigAoe, radMul: (us.splash || 1) * (1 + (a.star || 0) * 0.12) });
          } else {
            g.bullets.push({ x: a.x, y: a.y - 20, vx: 0, vy: -860, dmg: us.dmg, pierce: us.pierce, bounce: 0, hitSet: null, kind: 'rocket', splash: Math.round(56 * (us.splash || 1)) });
          }
        } else if (a.kind === 'bike') {
          for (let vi = 0; vi < nVol; vi++) {
            const ang = baseAng + (vi - (nVol - 1) / 2) * 0.08;
            g.bullets.push({ x: a.x, y: a.y - 12, vx: Math.cos(ang) * 940, vy: Math.sin(ang) * 940, dmg: us.dmg / (1 + us.extraShots * 0.35), pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'mini' });
          }
        } else if (a.kind === 'jeep') {
          for (let vi = 0; vi < nVol; vi++) {
            const ang = baseAng + (vi - (nVol - 1) / 2) * 0.07;
            g.bullets.push({ x: a.x, y: a.y - 14, vx: Math.cos(ang) * 920, vy: Math.sin(ang) * 920, dmg: us.dmg / (1 + us.extraShots * 0.35), pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'mini' });
          }
        } else if (a.kind === 'heli') {
          const hvx = Math.cos(baseAng) * 960, hvy = Math.sin(baseAng) * 960;
          for (const ox of [-14, 14]) g.bullets.push({ x: a.x + ox, y: a.y - 12, vx: hvx, vy: hvy, dmg: us.dmg * 0.65, pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'mini' });
          if ((a.auxCd -= 1 / Math.max(0.4, us.rate)) <= 0 && aimTgt) {
            a.auxCd = 1.4;
            const nH = us.twinHomers ? 2 : 1;
            for (let hi = 0; hi < nH; hi++) g.homers.push({ x: a.x + (hi ? 12 : -12), y: a.y - 14, vx: E.rr(-90, 90), vy: -420, t: 0, life: 1.5, dmg: us.dmg * 1.9, nonSpecial: 1 });
          }
        }
      }
    }
  }
  function updateBetaMiniSquads(dt, hy) {
    const g = G, h = g.hero;
    if (!g.rallied || !g.squads || !g.squadPods || g.won) return;
    const focusTgt = pickFocusTarget(hy);
    for (const pod of g.squadPods) {
      const k = pod.kind, cnt = pod.count;
      if (cnt <= 0) continue;
      const us = unitStats(k, 0);
      const scale = Math.pow(cnt, 0.84);
      const cdKey = k;
      g.squadFireT[cdKey] = (g.squadFireT[cdKey] || 0) - dt;
      if (g.squadFireT[cdKey] > 0) continue;
      const fake = { kind: k, x: pod.x, y: pod.y };
      const aimTgt = pickBetaTarget(fake, focusTgt);
      const ang = aimTgt ? Math.atan2(aimTgt.y - pod.y, aimTgt.x - pod.x) : -Math.PI / 2;
      if (k === 'rifle') {
        g.squadFireT[cdKey] = 0.22;
        const shots = Math.min(7, Math.max(1, Math.ceil(cnt / 4)));
        const dm = us.dmg * scale * 0.26 / shots * us.rate;
        for (let i = 0; i < shots; i++) {
          const ox = (i - (shots - 1) / 2) * 10;
          g.bullets.push({ x: pod.x + ox, y: pod.y - 12, vx: Math.cos(ang) * 940, vy: Math.sin(ang) * 940, dmg: dm, pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'std', gateBonus: 0.35 });
        }
      } else if (k === 'rocket') {
        g.squadFireT[cdKey] = 0.72;
        const shots = Math.min(4, Math.max(1, Math.ceil(cnt / 5)));
        const dm = us.dmg * scale * 0.72 / shots * us.rate;
        for (let i = 0; i < shots; i++) {
          const a = ang + (i - (shots - 1) / 2) * 0.08;
          g.bullets.push({ x: pod.x + (i - (shots - 1) / 2) * 12, y: pod.y - 14, vx: Math.cos(a) * 780, vy: Math.sin(a) * 780, dmg: dm, pierce: us.pierce, bounce: 0, hitSet: null, kind: 'rocket', splash: us.splash || 72, cluster: us.cluster || 0, antiArmor: 1.4 });
        }
      } else if (k === 'tank') {
        g.squadFireT[cdKey] = 0.85;
        const shells = Math.min(3, Math.max(1, Math.ceil(cnt / 5)));
        const dm = us.dmg * scale * 0.95 / shells * us.rate;
        for (let i = 0; i < shells; i++) {
          if (aimTgt) g.shells.push({ x: pod.x + (i - (shells - 1) / 2) * 16, y: pod.y - 14, tx: aimTgt.x + E.rr(-24, 24), ty: aimTgt.y + E.rr(-12, 16), t: -i * 0.07, life: 0.44, dmg: dm * 1.35, big: cnt >= 6 ? 1 : 0, radMul: us.splash || 1 });
          else g.bullets.push({ x: pod.x + (i - (shells - 1) / 2) * 16, y: pod.y - 16, vx: 0, vy: -880, dmg: dm, pierce: us.pierce, bounce: 0, hitSet: null, kind: 'rocket', splash: 60 });
        }
      } else if (k === 'bike') {
        g.squadFireT[cdKey] = 0.24;
        const shots = Math.min(5, Math.max(1, Math.ceil(cnt / 4)));
        const dm = us.dmg * scale * 0.28 / shots * us.rate;
        for (let i = 0; i < shots; i++) {
          const a = ang + (i - (shots - 1) / 2) * 0.07;
          g.bullets.push({ x: pod.x + (i - (shots - 1) / 2) * 9, y: pod.y - 10, vx: Math.cos(a) * 960, vy: Math.sin(a) * 960, dmg: dm, pierce: us.pierce, bounce: Math.max(1, us.bounce), hitSet: null, kind: 'mini' });
        }
      } else if (k === 'jeep') {
        g.squadFireT[cdKey] = 0.30;
        const shots = Math.min(4, Math.max(1, Math.ceil(cnt / 4)));
        const dm = us.dmg * scale * 0.32 / shots * us.rate;
        for (let i = 0; i < shots; i++) {
          const a = ang + (i - (shots - 1) / 2) * 0.07;
          g.bullets.push({ x: pod.x + (i - (shots - 1) / 2) * 11, y: pod.y - 12, vx: Math.cos(a) * 940, vy: Math.sin(a) * 940, dmg: dm, pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'mini' });
        }
        // Convoy passive repair on Lead Rig!
        if (h.hp < h.max) h.hp = Math.min(h.max, h.hp + h.max * 0.012 * Math.min(3, Math.sqrt(cnt)));
      } else if (k === 'heli') {
        g.squadFireT[cdKey] = 0.25;
        const shots = Math.min(4, Math.max(2, Math.ceil(cnt / 2)));
        const dm = us.dmg * scale * 0.28 / shots * us.rate;
        for (let i = 0; i < shots; i++) {
          g.bullets.push({ x: pod.x + (i - (shots - 1) / 2) * 16, y: pod.y - 10, vx: Math.cos(ang) * 980, vy: Math.sin(ang) * 980, dmg: dm, pierce: us.pierce, bounce: us.bounce, hitSet: null, kind: 'mini' });
        }
        if (aimTgt && E.rnd() < 0.35 && g.homers.length < 18) {
          g.homers.push({ x: pod.x, y: pod.y - 12, vx: E.rr(-90, 90), vy: -420, t: 0, life: 1.5, dmg: us.dmg * Math.sqrt(cnt) * 1.4, nonSpecial: 1 });
        }
      }
    }
  }
  function updateJets(dt) {
    const g = G;
    if (!g.won && (g.jetWing > 0 || g.rallied)) {
      const cdBase = g.rallied ? 4.8 : (g.cmdr && g.cmdr.jetBaseCd ? g.cmdr.jetBaseCd : 12.5);
      if (g.jetCd <= 0) g.jetCd = cdBase;
      if ((g.jetCd -= dt) <= 0) {
        g.jetCd = cdBase;
        launchJetSortie();
      }
    }
    for (let i = g.jets.length - 1; i >= 0; i--) {
      const j = g.jets[i]; j.t += dt;
      if (j.t < 0) continue;
      const f = j.t / j.life;
      j.x = j.sx + (j.ex - j.sx) * f;
      j.y = j.sy + (j.ey - j.sy) * f;
      const want = Math.min(5, Math.floor(f * 6));
      while (j.dropped < want) {
        j.dropped++;
        const dx = Math.max(45, Math.min(W - 45, j.x + E.rr(-18, 18)));
        const dy = Math.max(90, Math.min(heroY() - 50, j.y + E.rr(-14, 14)));
        E.burst(dx, dy, '#9be0ff', 9); E.puff(dx, dy, 14, '#f2e8d4', 3); E.sfx('boom');
        for (const e of g.enemies) if (Math.hypot(e.x - dx, e.y - dy) < 92 + e.r) { e.hp -= j.dmg; e.hitT = 0.1; }
        for (const c of g.crates) if (Math.hypot(c.x - dx, c.y - dy) < 92) { c.hp -= j.dmg * 0.7; c.hitT = 0.1; }
        if (g.boss && Math.hypot(g.boss.x - dx, g.boss.y - dy) < 115 + g.boss.w * 0.35) hitBossSpec(g.boss, j.dmg * 0.85, dx, dy);
      }
      if (j.t >= j.life) g.jets.splice(i, 1);
    }
  }

  // ---------- update ----------
  function update(dt) {
    const g = G, h = g.hero; H = E.H;
    const hy = heroY();
    const siege = g.boss && FIXED[g.boss.kind];
    g.scr = (g.scr == null ? SCROLL : g.scr) + ((siege ? 0 : SCROLL) - (g.scr == null ? SCROLL : g.scr)) * Math.min(1, dt * 1.5);
    const SCR = g.scr;
    g.stripes = (g.stripes + SCR * dt) % 80;
    g.scroll = ((g.scroll || 0) + SCR * dt) % 2880; // LCM of the 360 road and 192 tile repeats, so tiles never jump
    g.propScroll = (g.propScroll || 0) + SCR * dt;
    if (g.tip > 0) g.tip -= dt; if (g.banner > 0) g.banner -= dt;
    if (g.overclock > 0) g.overclock -= dt;
    if (!g.boss) { g.sT += dt; g.sT2 = 0; } else if (!g.won) g.sT2 = (g.sT2 || 0) + dt;

    // scroll roadside props & malleable clay decals
    for (const d of g.roadDecor || []) { d.y += SCR * dt; if (d.y > H + 120) placeDecor(d, -120 - E.rr(0, 120)); }
    for (let i = g.props.length - 1; i >= 0; i--) {
      g.props[i].y += SCR * dt;
      if (g.props[i].y > H + 70) {
        g.props[i].y = -60 - E.rr(0, 40);
        g.props[i].kind = pickPropKind(stageIdx());
        g.props[i].x = g.props[i].side < 0 ? E.rr(10, 32) : W - E.rr(10, 32);
        g.props[i].s = E.rr(0.82, 1.16);
      }
    }
    for (let i = g.decals.length - 1; i >= 0; i--) {
      g.decals[i].y += SCR * dt;
      if (g.decals[i].y > H + 60) g.decals.splice(i, 1);
    }
    for (let i = g.arcs.length - 1; i >= 0; i--) {
      g.arcs[i].t -= dt;
      if (g.arcs[i].t <= 0) g.arcs.splice(i, 1);
    }
    for (let i = g.heals.length - 1; i >= 0; i--) {
      g.heals[i].t -= dt;
      if (g.heals[i].t <= 0) g.heals.splice(i, 1);
    }

    // command ability hotkey
    if ((E.keyPressed('Space') || E.keyPressed('ShiftLeft') || E.keyPressed('ShiftRight') || E.keyPressed('KeyE') || E.keyPressed('Pad2') || E.keyPressed('Pad5')) && g.charge >= 100) {
      triggerBarrage();
    }
    if (g.beta && !g.rallied && (E.keyPressed('KeyF') || E.keyPressed('KeyT') || E.keyPressed('Pad3'))) {
      toggleSquadMode();
    }

    // move & steering bank
    const V = VEH[g.veh];
    const moveSpd = V.spd * (g.beta && g.cmdr ? (g.cmdr.moveMul || 1) : 1);
    h.x = Math.max(V.r + 14, Math.min(W - V.r - 14, h.x + E.input.ax * moveSpd * dt));
    if (!h.y) h.y = H * (g.beta ? 0.66 : 0.8);
    h.y = Math.max(yMin(), Math.min(yMax(), h.y + E.input.ay * moveSpd * 0.75 * dt));
    if (g.beta) {
      g.camZoom += ((g.targetZoom || 1) - g.camZoom) * Math.min(1, dt * 2.2);
      for (let i = g.repairPulses.length - 1; i >= 0; i--) { g.repairPulses[i].t += dt; if (g.repairPulses[i].t >= 0.55) g.repairPulses.splice(i, 1); }
    }
    const targetTilt = E.input.ax * (g.veh === 4 ? 0.14 : g.veh === 1 ? 0.12 : g.veh >= 2 ? 0.06 : 0.05);
    h.tilt += (targetTilt - h.tilt) * Math.min(1, dt * 12);
    if (h.recoil > 0) h.recoil = Math.max(0, h.recoil - dt * 18);
    if (h.turRec > 0) h.turRec = Math.max(0, h.turRec - dt * 14);
    // pressed clay tread marks behind Jeep & Tank
    if ((g.veh === 2 || g.veh === 3) && SCR > 25 && (h.treadT -= dt) <= 0) {
      h.treadT = 0.12;
      addDecal('tread', h.x, hy + 18, g.veh === 3 ? 22 : 16);
    }
    // medic relic passive repair
    if (g.relics.medic && !g.won) {
      h.hp = Math.min(h.max, h.hp + 2.5 * dt);
      for (const a of g.allies) a.hp = Math.min(a.max, a.hp + 4 * dt);
    }

    layoutArmy(hy); clampStats();
    if (g.beta) {
      if (g.rallied && g.squads) updateBetaMiniSquads(dt, hy);
      else updateBetaAllies(dt, hy);
      updateJets(dt);
    } else {
      for (let i = 0; i < g.allies.length; i++) {
        const a = g.allies[i], sl = allySlot(i);
        a.x += (h.x + sl.dx - a.x) * Math.min(1, dt * 10);
        a.y = hy + sl.dy;
        if (a.inv > 0) a.inv -= dt; if (a.hitT > 0) a.hitT -= dt;
      }
    }
    if (h.inv > 0) h.inv -= dt; if (h.flash > 0) h.flash -= dt;

    // auto-fire
    h.fireCd -= dt; g.fx = fx(); const F = g.fx;
    let guard = 0;
    while (h.fireCd <= 0 && guard++ < 4) {
      h.fireCd += 1 / rateNow();
      const n = g.st.shots, gap = Math.min(16, 90 / n), GN = GUNS[g.gun], dm = gunDmg();
      const brRail = g.beta && g.branches.rail ? 3 : 0;
      const brFlak = g.beta && g.branches.flak ? 1 : 0;
      const pc = g.st.pierce + F.pierce + GN.pierce + brRail;
      const bnc = (g.st.bounce || 0) + (g.build.passives.ricochet || 0) + (g.relics.ricochet ? 1 : 0) + (g.relics.pinball ? 1 : 0);
      const swLv = g.build.passives.shockwave || 0;
      g.shotN = (g.shotN || 0) + 1;
      const swBurst = swLv > 0 && (g.shotN % Math.max(2, 5 - swLv) === 0);
      const jit = g.gun === 2 ? 0.055 : 0;
      const bkind = g.gun === 4 ? 'rocket' : (g.gun === 3 || brRail) ? 'plasma' : g.gun === 2 ? 'mini' : 'std';
      for (let i = 0; i < n; i++) {
        const o = i - (n - 1) / 2, ang = o * (brFlak ? 0.052 : 0.036) + (jit ? E.rr(-jit, jit) : 0);
        g.bullets.push({ x: h.x + o * gap, y: hy - 26, vx: Math.sin(ang) * (brRail ? 1120 : 920), vy: -Math.cos(ang) * (brRail ? 1120 : 920), dmg: dm, pierce: pc, bounce: bnc, hitSet: null, kind: bkind, flak: brFlak || (swBurst ? 1 : 0), splash: swBurst ? (72 + swLv * 14) : 0, antiArmor: g.beta && g.branches.mortar ? 1.25 : 1 });
      }
      // Beta Branch: Cluster Rockets spawns homing micro-rockets on hero bursts!
      if (g.beta && g.branches.cluster && g.homers.length < 18 && E.rnd() < 0.34) {
        g.homers.push({ x: h.x + E.rr(-18, 18), y: hy - 24, vx: E.rr(-140, 140), vy: -380, t: 0, life: 1.5, dmg: dm * 1.4, nonSpecial: 1 });
      }
      if (!g.beta) {
        const T = TEAM[g.team];
        for (const a of g.allies) for (let q = 0; q < T.shots; q++) g.bullets.push({ x: a.x + (q - (T.shots - 1) / 2) * 7, y: a.y - 16, vx: 0, vy: -900, dmg: dm * T.dmg, pierce: pc, bounce: 0, hitSet: null, kind: 'std' });
      }
      if (g.army > 0 && g.dots.length && !(g.beta && g.squads)) {
        const kk = Math.min(24, Math.ceil(g.army / 6));
        for (let i = 0; i < kk; i++) {
          const d = g.dots[Math.floor(E.rnd() * g.dots.length)];
          const isRkt = d.role === 'rocket' || d.role === 'tank';
          g.bullets.push({ x: d.x, y: d.y - 8, vx: 0, vy: -900, dmg: dm * ARMY_DMG * g.army / kk * (isRkt ? 1.2 : 1), pierce: pc, bounce: 0, hitSet: null, army: 1, kind: isRkt ? 'rocket' : 'std' });
        }
      }
      h.flash = 0.026; h.recoil = Math.min(1, h.recoil + 0.55); E.sfx('shoot');
    }

    // aiming tank turret & vehicle weapons
    const aimTgt = g.boss || g.enemies.filter(e => e.y < hy - 20 && e.y > 0).sort((a, b) => Math.hypot(a.x - h.x, a.y - hy) - Math.hypot(b.x - h.x, b.y - hy))[0];
    const desiredAng = aimTgt ? Math.atan2(aimTgt.y - hy, aimTgt.x - h.x) : -Math.PI / 2;
    let dAng = desiredAng - h.turAng;
    while (dAng > Math.PI) dAng -= 6.283; while (dAng < -Math.PI) dAng += 6.283;
    h.turAng += dAng * Math.min(1, dt * 10);

    if (V.turret && (g.turretT -= dt) <= 0 && aimTgt) {
      g.turretT = 0.25; const d = Math.hypot(aimTgt.x - h.x, aimTgt.y - hy) || 1;
      g.bullets.push({ x: h.x, y: hy - 10, vx: (aimTgt.x - h.x) / d * 920, vy: (aimTgt.y - hy) / d * 920, dmg: gunDmg() * .65, pierce: 0, bounce: 0, hitSet: null, tur: 1, kind: 'mini' });
    }
    if ((V.cannon || (g.beta && g.branches.mortar)) && (g.cannonT -= dt) <= 0) {
      const t = g.boss || g.enemies.filter(e => e.y < hy - 60 && e.y > 0).sort((a, b) => b.max - a.max)[0];
      if (t) {
        const cMul = (g.beta && g.cmdr ? (g.cmdr.cannonMul || 1) : 1) * (g.beta && g.branches.mortar ? 1.4 : 1);
        g.cannonT = g.beta && g.branches.mortar ? 1.05 : 1.25; h.turRec = 1;
        g.shells.push({ x: h.x, y: hy - 22, tx: t.x, ty: t.y + 20, t: 0, life: .48, dmg: gunDmg() * 6.5 * cMul, big: g.beta && g.branches.mortar ? 1 : 0 });
        E.sfx('flip');
      }
    }
    // arcing friendly shells (tank cannon + Clay Barrage)
    for (let i = g.shells.length - 1; i >= 0; i--) {
      const sh = g.shells[i]; sh.t += dt; if (sh.t < 0) continue; if (sh.t < sh.life) continue;
      g.shells.splice(i, 1);
      const rad = (sh.big ? 115 : 85) * (sh.radMul || 1);
      addDecal('crater', sh.tx, sh.ty, sh.big ? 28 : 20);
      E.burst(sh.tx, sh.ty, '#d99a4a', sh.big ? 18 : 12);
      E.puff(sh.tx, sh.ty, sh.big ? 20 : 14, '#efe4cc', sh.big ? 6 : 4);
      E.sfx('boom');
      for (const e of g.enemies) if (Math.hypot(e.x - sh.tx, e.y - sh.ty) < rad + e.r) { e.hp -= sh.dmg; e.hitT = .1; }
      for (const c of g.crates) if (Math.hypot(c.x - sh.tx, c.y - sh.ty) < rad + c.w * .4) { c.hp -= sh.dmg * 0.7; c.hitT = .1; }
      if (g.boss && Math.abs(g.boss.x - sh.tx) < g.boss.w / 2 + rad * .5 && Math.abs(g.boss.y - sh.ty) < g.boss.h / 2 + rad * .7) {
        if (sh.special) hitBossSpec(g.boss, sh.dmg, sh.tx, sh.ty, sh.specPierce);
        else { g.boss.hp -= sh.dmg; g.boss.hitT = .09; }
      }
    }
    // Carpet Airstrike bomber sweeps diagonally dropping 7 carpet bombs
    for (let i = g.airstrikes.length - 1; i >= 0; i--) {
      const as = g.airstrikes[i]; as.t += dt;
      const f = as.t / as.life;
      const bx = -60 + (W + 120) * f, by = H * 0.72 - H * 0.62 * f;
      const want = Math.min(7, Math.floor(f * 8));
      while (as.dropped < want) {
        as.dropped++;
        const dx = Math.max(55, Math.min(W - 55, bx + E.rr(-24, 24))), dy = Math.max(95, Math.min(heroY() - 60, by + E.rr(-18, 18)));
        addDecal('crater', dx, dy, 26);
        E.burst(dx, dy, '#e87a38', 14); E.puff(dx, dy, 20, '#f0e2c8', 5); E.sfx('boom'); g.shake = Math.max(g.shake, 0.28);
        for (const e of g.enemies) if (Math.hypot(e.x - dx, e.y - dy) < 115 + e.r) { e.hp -= as.dmg; e.hitT = 0.1; }
        for (const c of g.crates) if (Math.hypot(c.x - dx, c.y - dy) < 115) { c.hp -= as.dmg * 0.75; c.hitT = 0.1; }
        if (g.boss && Math.hypot(g.boss.x - dx, g.boss.y - dy) < 140 + g.boss.w * 0.35) hitBossSpec(g.boss, as.dmg * 0.85, dx, dy);
      }
      if (as.t >= as.life) g.airstrikes.splice(i, 1);
    }
    // Bottom-edge firing support unit cameo (Mortar, Howitzer, MLRS)
    if (g.cameo) { g.cameo.t += dt; if (g.cameo.t >= g.cameo.life) g.cameo = null; }
    // MLRS homing clay rockets curving smoothly onto enemies & bosses!
    for (let i = g.homers.length - 1; i >= 0; i--) {
      const hr = g.homers[i]; hr.t += dt; if (hr.t < 0) continue;
      const tgt = g.boss || g.enemies.filter(e => e.hp > 0 && e.y > 0).sort((a, b) => Math.hypot(a.x - hr.x, a.y - hr.y) - Math.hypot(b.x - hr.x, b.y - hr.y))[0];
      if (tgt) {
        const dx = tgt.x - hr.x, dy = tgt.y - hr.y, d = Math.hypot(dx, dy) || 1;
        hr.vx += (dx / d * 760 - hr.vx) * Math.min(1, dt * 8);
        hr.vy += (dy / d * 760 - hr.vy) * Math.min(1, dt * 8);
      }
      hr.x += hr.vx * dt; hr.y += hr.vy * dt;
      if (E.rnd() < 0.45) E.puff(hr.x, hr.y, 5, '#efe4cc', 1);
      let boom = hr.t >= hr.life || hr.y < -20;
      if (tgt && Math.hypot(tgt.x - hr.x, tgt.y - hr.y) < (tgt.r || tgt.w * 0.35) + 18) boom = true;
      if (boom) {
        g.homers.splice(i, 1);
        addDecal('crater', hr.x, hr.y, 16);
        E.burst(hr.x, hr.y, '#e87a38', 10); E.puff(hr.x, hr.y, 14, '#efe4cc', 3); E.sfx('boom');
        for (const e of g.enemies) if (Math.hypot(e.x - hr.x, e.y - hr.y) < 76 + e.r) { e.hp -= hr.dmg; e.hitT = 0.1; }
        if (g.boss && Math.hypot(g.boss.x - hr.x, g.boss.y - hr.y) < 90 + g.boss.w * 0.35) {
          if (hr.nonSpecial) { g.boss.hp -= hr.dmg; g.boss.hitT = 0.08; }
          else hitBossSpec(g.boss, hr.dmg, hr.x, hr.y);
        }
      }
    }
    // Battleship broadside cameo timer
    if (g.battleship) { g.battleship.t += dt; if (g.battleship.t >= g.battleship.life) g.battleship = null; }
    // Battleship Battery naval broadside salvos (massive delayed shockwave blasts!)
    for (let i = g.salvos.length - 1; i >= 0; i--) {
      const sv = g.salvos[i]; sv.t += dt; if (sv.t < sv.life) continue;
      g.salvos.splice(i, 1);
      addDecal('crater', sv.x, sv.y, 38);
      E.burst(sv.x, sv.y, '#ff9838', 26); E.puff(sv.x, sv.y, 32, '#f5ebd6', 9);
      E.sfx('boom'); g.shake = 0.55; E.triggerHitstop(0.035);
      for (const e of g.enemies) if (Math.hypot(e.x - sv.x, e.y - sv.y) < sv.r + e.r) { e.hp -= sv.dmg; e.hitT = 0.14; }
      for (const c of g.crates) if (Math.hypot(c.x - sv.x, c.y - sv.y) < sv.r) { c.hp -= sv.dmg * 0.8; c.hitT = 0.12; }
      if (g.boss && Math.abs(g.boss.x - sv.x) < g.boss.w / 2 + sv.r * 0.65 && Math.abs(g.boss.y - sv.y) < g.boss.h / 2 + sv.r * 0.65) hitBossSpec(g.boss, sv.dmg, sv.x, sv.y, sv.specPierce);
    }
    // Allied Gunship sweeping overhead firing twin cannons + rockets!
    if (g.supportHeli) {
      const sh = g.supportHeli; sh.t += dt;
      if (sh.t < 0.6) sh.x += (W * 0.28 - sh.x) * Math.min(1, dt * 6);
      else if (sh.t > sh.life - 0.6) sh.x += 480 * dt;
      else sh.x = W / 2 + Math.sin((sh.t - 0.6) * 2.4) * (W * 0.34);
      sh.y = heroY() - 165 + Math.sin(sh.t * 4) * 8;
      if ((sh.fireT -= dt) <= 0 && sh.t < sh.life - 0.4) {
        sh.fireT = 0.11;
        for (const ox of [-22, 22]) g.bullets.push({ x: sh.x + ox, y: sh.y - 18, vx: 0, vy: -960, dmg: gunDmg() * 0.9, pierce: 1, bounce: 0, hitSet: null, kind: 'mini', special: 1 });
        E.sfx('shoot');
      }
      if ((sh.rocketT -= dt) <= 0 && sh.t < sh.life - 0.5) {
        sh.rocketT = 0.72;
        const tgt = g.boss || g.enemies.filter(e => e.y < sh.y && e.y > 0).sort((a, b) => b.max - a.max)[0];
        if (tgt) { g.shells.push({ x: sh.x, y: sh.y - 20, tx: tgt.x, ty: tgt.y, t: 0, life: 0.36, dmg: gunDmg() * 5.5, special: 1 }); E.sfx('flip'); }
      }
      if (sh.t >= sh.life) g.supportHeli = null;
    }

    // spawns
    if (!g.boss) {
      const st = g.sT, k = stageIdx();
      if (!g.beta && k === 3 && !g.rallied && st >= 3 && (g.rallyT -= dt) <= 0 && st < MARCH - 10) { spawnRally(); g.rallyT = 14; }
      if (g.evoI < EVO_AT.length && st >= EVO_AT[g.evoI][0]) {
        g.evoI++;
        const tr = [['gun', g.gun], ['veh', g.veh]];
        if (g.allies.length && g.team < 4) tr.push(['team', g.team - .5]);
        const open = tr.filter(t => t[1] < 4).sort((a, b) => a[1] - b[1]);
        if (open.length) spawnEvo(open[0][0]);
      }
      if (st >= MARCH) spawnBoss();
      if ((g.gateT -= dt) <= 0 && st < MARCH - 6) { spawnRow(); g.gateT = 6; }
      if ((g.waveT -= dt) <= 0) {
        spawnWave();
        const dWave = g.df ? g.df.wave : 1;
        const minW = Math.max(0.62, (1.18 - g.stage * 0.16) * dWave);
        const baseW = Math.max(minW, ((1.78 - g.stage * 0.19) - st * 0.01) * dWave);
        g.waveT = baseW;
      }
      if (st < MARCH - 4 && ((g.specT = (g.specT === undefined ? 10 : g.specT) - dt) <= 0)) {
        spawnSpecialThreat();
        g.specT = Math.max(4.2, (9.8 - g.stage * 1.1 - (g.diffIdx || 0) * 1.1) * (g.df ? g.df.wave : 1));
      }
      if ((diff() > 8 || g.stage >= 1) && (g.bruteT -= dt) <= 0) {
        const cnt = g.stage >= 2 && E.rnd() < 0.45 ? 2 : 1;
        for (let bi = 0; bi < cnt; bi++) spawnEnemy(k >= 2 && E.rnd() < .5 ? 'apc' : 'brute', E.rr(115, W - 115), -40 - bi * 32);
        g.bruteT = Math.max(3.2, 9.8 - g.stage * 1.5 - st * 0.05);
      }
      if ((g.crateT -= dt) <= 0 && st < MARCH - 8) { spawnCrate(); g.crateT = 18; }
      // Early-game anti-camp lobbed artillery/grenade warnings from 6s into Stage 1!
      if (st >= 6 && st < MARCH - 2 && ((g.bombT = (g.bombT === undefined ? 6 : g.bombT) - dt) <= 0)) {
        mark(h.x + E.rr(-16, 16), 1.15, 42, 16, h.x < W / 2 ? W - 40 : 40, -10, hy + E.rr(-16, 16));
        g.bombT = Math.max(3.0, 5.2 - g.stage * 0.5);
      }
      if ((k >= 1 || g.stage >= 4) && st < MARCH - 3 && ((g.heliT = (g.heliT === undefined ? 5.5 : g.heliT) - dt) <= 0)) {
        spawnEnemy('heli', E.rnd() < .5 ? 60 : W - 60, -30);
        if (g.stage >= 2 && E.rnd() < 0.35) spawnEnemy('heli', E.rnd() < .5 ? 120 : W - 120, -64);
        g.heliT = Math.max(4.4, 8.2 - g.stage * 1.2);
      }
      if ((k >= 2 || g.stage >= 4) && st < MARCH - 3 && ((g.mortarT = (g.mortarT === undefined ? 6.5 : g.mortarT) - dt) <= 0)) {
        spawnEnemy('mortar', E.rnd() < .5 ? 78 : W - 78, -30);
        g.mortarT = Math.max(3.8, 5.8 - g.stage * 0.5);
      }
      if (st >= 14 && st < MARCH - 6 && ((g.barT = (g.barT === undefined ? 14 : g.barT) - dt) <= 0)) { spawnBarricade(); g.barT = k >= 3 ? 8.0 : 12.5; }
    }
    if (g.stress) { while (g.enemies.length < 120) spawnEnemy(E.pick(['grunt', 'runner', 'brute']), E.rr(30, W - 30), E.rr(-400, 0)); }

    // bullets
    const gateMult = (1 + 0.25 * (g.build.passives.gates || 0)) * (1 + 0.10 * (E.meta.up.gate || 0)) * (g.relics.gate2x ? 2 : 1) * (g.beta && g.cmdr ? (g.cmdr.gateMul || 1) : 1);
    for (let i = g.bullets.length - 1; i >= 0; i--) {
      const b = g.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.kind === 'rocket' && E.rnd() < 0.35) E.puff(b.x, b.y + 8, 5, '#ede3cf', 1);
      if (b.y < -20 || b.y > H + 20 || b.x < -20 || b.x > W + 20) { g.bullets.splice(i, 1); continue; }
      let dead = false;
      // gates: breach gates absorb real bullet damage until shattered; math gates charge up on hit
      for (const r of g.rows) {
        if (r.used || b.gr === r || b.y > r.y + GATE_H / 2 || b.y < r.y - GATE_H / 2) continue;
        const splitX = splitOf(r);
        const side = b.x < splitX ? 'L' : 'R', o = r[side];
        if (!o) continue;
        if (o.breach) {
          if (o.broken) continue; // shattered arch lets bullets fly right through!
          o.hp -= b.dmg; o.bump = Math.max(o.bump, 0.08);
          E.sfx('hit');
          if (o.hp <= 0) {
            o.hp = 0; o.broken = true; o.bump = 0.28;
            const gx = side === 'L' ? splitX / 2 : (splitX + W) / 2;
            E.sfx('boom'); E.triggerHitstop(0.03); g.shake = Math.max(g.shake, 0.22);
            E.burst(gx, r.y, o.heavy ? '#c96842' : '#b89f78', 16);
            E.puff(gx, r.y, 16, '#efe4cc', 5);
            for (let k = 0; k < 4; k++) E.popPiece(gx + E.rr(-40, 40), r.y, 'brick', o.heavy ? '#c4603e' : '#9c8b72');
            o.bonus.apply(gx, r.y);
            E.pop(gx, r.y - 36, o.bonus.label, o.heavy ? '#ffe875' : '#b8ff8a', 22);
          }
          dead = true; break;
        }
        const dmgBonus = Math.min(0.85, Math.max(0, Math.sqrt(Math.max(1, b.dmg) / 24) - 1));
        o.hits += (1 + dmgBonus) * (1 + (b.gateBonus || 0)); g.gateHits++; o.bump = Math.max(o.bump, 0.09); o.hitT = 0.07;
        if (!o.sparkT || E.t > o.sparkT) { // impact splash where the round smacks the pane (throttled)
          o.sparkT = E.t + 0.06; o.hx = b.x; o.hy = r.y - 30 + E.rr(-8, 8); o.ringT = 0.22;
          E.burst(b.x, r.y - 26, K0(o).good(o.v) ? '#9fd6ff' : '#ffb2a4', 3);
        }
        if (r.grow) r.shift = Math.max(-82, Math.min(82, (r.shift || 0) + (side === 'L' ? 2.4 : -2.4)));
        // The pane soaks up pierce: half of it (rounded up) is lost, but at least 1 always gets through
        if (b.pierce > 1) b.pierce = Math.max(1, Math.floor(b.pierce / 2));
        const per = Math.max(1, Math.round(o.per / gateMult));
        if (o.hits >= per) {
          o.hits -= per;
          const K = KINDS[o.kind];
          const wasGood = K.good(o.v);
          const nv = o.kind === 'mult' ? Math.round((o.v + o.step) * 10) / 10 : o.v + o.step;
          if (o.v < o.cap) {
            o.v = Math.min(o.cap, nv);
            if (!wasGood && K.good(o.v)) {
              o.flipped = 0.4; o.bump = 0.28; addCharge(10);
              E.sfx('gateFlip'); E.triggerHitstop(0.022);
              const gx = side === 'L' ? splitX / 2 : (splitX + W) / 2;
              E.burst(gx, r.y, '#5aa4eb', 10);
              E.pop(gx, r.y - 36, 'FLIPPED!', '#ffe875', 20);
            } else {
              E.blip(8 + Math.min(20, Math.round(o.v / o.step)));
            }
          }
        }
        b.gr = r; break;
      }
      if (dead) { g.bullets.splice(i, 1); continue; }
      // crates
      for (const c of g.crates) {
        if (Math.abs(b.x - c.x) < c.w / 2 && Math.abs(b.y - c.y) < c.h / 2) { c.hp -= b.dmg; c.hitT = .08; dead = true; break; }
      }
      if (dead) { g.bullets.splice(i, 1); continue; }
      // boss + destructible siege towers
      const bs = g.boss;
      if (bs && !bs.offMap) {
        let hitTower = false;
        for (const tw of bs.towers) {
          if (tw.dead) continue;
          const tx = bs.x + tw.ox, ty = bs.y + tw.oy;
          if (Math.hypot(b.x - tx, b.y - ty) < tw.r + 6) {
            const baseDealt = b.arty ? b.dmg : b.dmg * (1 + F.burn);
            const dealt = b.special ? baseDealt * bossSpecMul(bs, b.specPierce) : baseDealt;
            tw.hp -= dealt; tw.hitT = .08; bs.hp -= dealt * 0.45; bs.hitT = .04;
            if (b.special) bs.resT = 0.4;
            if (F.boom) E.puff(b.x, b.y, 10, '#f2d085', 2);
            if (tw.hp <= 0) {
              tw.dead = true; bs.hp = Math.max(1, bs.hp - bs.max * 0.14);
              E.sfx('boom'); E.triggerHitstop(0.04); g.shake = 0.38;
              E.burst(tx, ty, '#c96b4b', 22); E.puff(tx, ty, 24, '#efe4cc', 7);
              for (let k = 0; k < 4; k++) E.popPiece(tx, ty, 'brick', '#c66848');
              dropCoins(tx, ty, 6); dropGems(tx, ty, 4);
              E.pop(tx, ty - 24, 'TOWER DOWN!', '#ffe875', 26);
            } else E.sfx('hit');
            hitTower = true; break;
          }
        }
        if (hitTower) { g.bullets.splice(i, 1); continue; }
        if (Math.abs(b.x - bs.x) < bs.w / 2 && Math.abs(b.y - bs.y) < bs.h / 2) {
          const bossDmg = (b.arty ? b.dmg : b.dmg * (1 + F.burn)) * (b.antiArmor || 1);
          if (b.special) hitBossSpec(bs, bossDmg, b.x, b.y, b.specPierce);
          else { bs.hp -= bossDmg; bs.hitT = .06; }
          if (F.boom || b.flak) E.puff(b.x, b.y, 9, '#f2d085', 2);
          g.bullets.splice(i, 1); E.sfx('hit'); continue;
        }
      }
      // enemies (Clay Shield-Bearer frontal deflection + Paratrooper mid-air vulnerability!)
      for (const e of g.enemies) {
        if (e.hp <= 0) continue;
        const ey = e.y - (e.z || 0);
        const dx = b.x - e.x, dy = b.y - ey;
        if (dx * dx + dy * dy < (e.r + 6) * (e.r + 6)) {
          if (b.hitSet && b.hitSet.includes(e)) continue;
          let dealt = b.dmg;
          if (b.antiArmor && (e.kind === 'brute' || e.kind === 'apc' || e.kind === 'shield')) dealt *= b.antiArmor;
          if (e.kind === 'para' && e.z > 6) dealt *= 1.5; // crisp bonus for shooting paratroopers mid-air!
          if (e.kind === 'shield' && e.shieldHp > 0) {
            const bypass = b.pierce > 0 || b.kind === 'rocket' || b.kind === 'plasma' || F.boom || F.chain > 0 || b.flak;
            if (!bypass) {
              e.shieldHp -= dealt; dealt *= 0.3;
              if (e.shieldHp <= 0) {
                e.shieldHp = 0; E.sfx('boom'); E.popPiece(e.x, e.y, 'brick', '#7a8a5e'); E.pop(e.x, e.y - 24, 'SHIELD CRACKED!', '#ffe875', 16);
              }
            }
          }
          e.hp -= dealt; e.hitT = .09; E.sfx('hit'); applyFx(e, b, F);
          if (b.flak || b.splash) {
            const sr = b.splash || 58;
            for (const o of g.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < sr) { o.hp -= dealt * 0.55; o.hitT = 0.08; }
            E.puff(e.x, e.y, 12, '#f2d085', 2);
            if (b.flak && e.kind !== 'heli') e.y -= 10;
            if (b.cluster > 0) {
              for (let ci = 0; ci < b.cluster; ci++) {
                const cx = e.x + E.rr(-44, 44), cy = e.y + E.rr(-36, 36);
                E.puff(cx, cy, 10, '#ffae66', 2); E.burst(cx, cy, '#e87838', 5);
                for (const o of g.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - cx, o.y - cy) < 56) { o.hp -= dealt * 0.42; o.hitT = 0.08; }
              }
            }
          }
          if (g.relics.knock && e.kind !== 'heli') e.y -= 7;
          if (b.pierce > 0) {
            b.pierce--; (b.hitSet || (b.hitSet = [])).push(e);
          } else if (b.bounce > 0) {
            b.bounce--; (b.hitSet || (b.hitSet = [])).push(e);
            const bRange = g.relics.pinball ? 255 : 205;
            let nxt = null, bd = bRange;
            for (const o of g.enemies) {
              if (o === e || o.hp <= 0 || (b.hitSet && b.hitSet.includes(o))) continue;
              const d = Math.hypot(o.x - e.x, o.y - e.y);
              if (d < bd) { bd = d; nxt = o; }
            }
            if (nxt) {
              const d = Math.hypot(nxt.x - e.x, nxt.y - e.y) || 1;
              b.vx = (nxt.x - e.x) / d * 900; b.vy = (nxt.y - e.y) / d * 900;
            } else { dead = true; break; }
          } else { dead = true; break; }
        }
      }
      if (dead) g.bullets.splice(i, 1);
    }

    // enemies
    const streakCoinMul = (1 + Math.min(4, g.streak) * 0.15 + 0.06 * (E.meta.up.magnet || 0)) * (g.beta && g.cmdr ? (g.cmdr.coinMul || 1) : 1);
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burn * dt; }
      if (e.slowT > 0) e.slowT -= dt;
      if (e.hp <= 0) {
        g.kills++;
        E.meta.kills[e.kind] = (E.meta.kills[e.kind] || 0) + 1;  // Field Guide tally (saved at run end)
        const big = e.kind === 'brute' || e.kind === 'apc' || e.kind === 'heli' || e.kind === 'medic' || e.kind === 'shield';
        addCharge(big ? 11 : 3.5);
        E.burst(e.x, e.y, e.col, big ? 14 : 6);
        if (big) { E.puff(e.x, e.y, 16, '#efe4cc', 4); E.popPiece(e.x, e.y, 'helmet', e.col); }
        else if (E.rnd() < 0.35) E.popPiece(e.x, e.y, 'helmet', e.col);
        if (e.kind !== 'heli' && E.rnd() < 0.55) addDecal('splat', e.x, e.y, big ? 13 : 8, e.col);
        // Fuel Carrier & Bomb Cart chain-blast nearby clay enemies!
        if (e.kind === 'fuel' || e.kind === 'bombcart') {
          const rad = e.kind === 'fuel' ? 112 : (e.turbo ? 95 : 75);
          const blast = Math.max(gunDmg() * 4, e.max * 0.9);
          addDecal('crater', e.x, e.y, 24);
          E.puff(e.x, e.y, 22, '#f5d288', 6); E.burst(e.x, e.y, '#e86832', 16); E.sfx('boom');
          E.pop(e.x, e.y - 24, e.kind === 'fuel' ? 'CHAIN BLAST!' : 'DEFUSED!', '#ffe875', 20);
          for (const o of g.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < rad + o.r) { o.hp -= blast; o.hitT = .12; }
        } else {
          E.sfx('kill');
        }
        // Clay Shrapnel passive & Shatter Core relic: defeated foes burst in an AOE shockwave!
        const shLv = (g.build.passives.shrapnel || 0), hasShat = !!g.relics.shatter;
        if (shLv > 0 || hasShat) {
          const rad = (hasShat ? 106 : 80) + shLv * 14;
          const sdmg = gunDmg() * ((hasShat ? 1.35 : 0) + (shLv ? 0.65 + shLv * 0.45 : 0));
          E.puff(e.x, e.y, 14, '#f2c878', 3);
          for (const o of g.enemies) {
            if (o === e || o.hp <= 0) continue;
            const od = Math.hypot(o.x - e.x, o.y - e.y);
            if (od < rad + o.r) {
              o.hp -= sdmg; o.hitT = 0.09;
              if (hasShat && o.kind !== 'heli') o.y -= 10;
            }
          }
        }
        dropGems(e.x, e.y, big ? 5 : 1);
        const coinDrop = big ? Math.round(2 * streakCoinMul) : (E.rnd() < 0.16 * streakCoinMul ? 1 : 0);
        if (coinDrop > 0) dropCoins(e.x, e.y, coinDrop);
        if (e.kind === 'apc') for (let j = 0; j < 3; j++) spawnEnemy('grunt', e.x + (j - 1) * 30, e.y);
        g.enemies.splice(i, 1); continue;
      }
      const slow = e.slowT > 0 ? 1 - e.slowAmt : 1;
      if (e.kind === 'heli') {
        e.y += 28 * dt; e.x += e.vx * slow * dt; if (e.x < 44 || e.x > W - 44) e.vx = -e.vx;
        if (e.y > 60 && (e.fireT -= dt) <= 0) { e.fireT = 2.2; mark(h.x + E.rr(-30, 30), 1.1, 46, 18, e.x, e.y); }
        if (e.hitT > 0) e.hitT -= dt; if (e.y > hy - 60) e.y = hy - 60;
        continue;
      }
      if (e.kind === 'para' && e.z > 0) {
        e.z = Math.max(0, e.z - 54 * dt);
        if (e.z === 0) e.landT = 0.7;
        e.x += Math.sin(E.t * 3 + e.y) * 18 * dt;
        e.y += SCR * 0.25 * dt;
        if (e.hitT > 0) e.hitT -= dt;
        continue;
      }
      if (e.landT > 0) e.landT -= dt;
      if (e.kind === 'sniper') {
        if (e.y < 155) e.y += 95 * dt;
        else {
          if (e.aimT > 0) {
            e.aimT -= dt;
            if (e.aimT <= 0) {
              const dx = e.aimX - e.x, dy = hy - e.y, d = Math.hypot(dx, dy) || 1;
              g.orbs.push({ x: e.x, y: e.y + 12, vx: dx / d * 520, vy: dy / d * 520, fast: 1 });
              E.sfx('bump'); e.fireT = 2.6;
            }
          } else if ((e.fireT -= dt) <= 0) {
            e.aimT = 1.35; e.aimX = h.x; E.sfx('move');
          }
        }
        if (e.hitT > 0) e.hitT -= dt;
        continue;
      }
      if (e.kind === 'medic') {
        e.y += (SCR * 0.42 + e.sp * slow) * dt;
        if (e.y > 60 && e.y < hy - 80 && (e.fireT -= dt) <= 0) {
          e.fireT = 2.8;
          let healed = 0;
          for (const o of g.enemies) {
            if (o !== e && o.hp > 0 && o.hp < o.max && Math.hypot(o.x - e.x, o.y - e.y) < 190 && healed < 4) {
              o.hp = Math.min(o.max, o.hp + o.max * 0.14);
              g.heals.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, t: 0.45 });
              healed++;
            }
          }
          if (healed) E.puff(e.x, e.y, 14, '#a8f0a8', 3);
        }
      } else if (e.kind === 'sapper') {
        if (!e.planted && e.y >= 220) {
          e.plantT += dt;
          if (e.plantT >= 1.65) {
            e.planted = true;
            const bHp = 58 * hpMul(diff()) * (G.df ? G.df.hp : 1);
            G.crates.push({ x: e.x < W / 2 ? W / 4 : W * 0.75, y: e.y + 24, w: W / 2 - 34, h: 48, hp: bHp, max: bHp, bar: 1, sand: 1, hitT: 0, reward: { label: 'BARRICADE', apply: () => {} } });
            E.puff(e.x, e.y + 20, 16, '#dfd0b0', 4); E.sfx('bump');
          }
        } else {
          e.y += (SCR * 0.45 + e.sp * slow) * dt;
        }
      } else if (e.kind === 'commando') {
        e.y += (SCR * 0.42 + e.sp * slow) * dt;
        e.x += e.vx * slow * dt; if (e.x < 75 || e.x > W - 75) e.vx = -e.vx;
        if (e.y > 70 && e.y < hy - 110 && (e.fireT -= dt) <= 0) {
          e.fireT = 1.85;
          const dx = h.x - e.x, dy = hy - e.y, d = Math.hypot(dx, dy) || 1;
          for (const off of [-0.1, 0.1]) {
            const a = Math.atan2(dy, dx) + off;
            g.orbs.push({ x: e.x, y: e.y + 10, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235 });
          }
        }
      } else if (e.kind === 'mortar') {
        e.y += SCR * dt;
        if (e.y > 80 && e.y < hy - 80 && (e.fireT -= dt) <= 0) { e.fireT = 2.6; mark(h.x + E.rr(-40, 40), 1.3, 52, 20, e.x, e.y); E.sfx('flip'); }
      } else {
        e.y += (SCR * 0.5 + e.sp * slow) * dt;
      }
      if (e.kind === 'runner' && e.y < hy - 50) e.x += Math.sign(h.x - e.x) * Math.min(Math.abs(h.x - e.x), 115 * dt);
      else if (e.kind === 'bombcart' && e.y < hy - 35) e.x += Math.sign(h.x - e.x) * Math.min(Math.abs(h.x - e.x), 68 * dt);
      else if ((e.kind === 'grunt' || e.kind === 'para') && e.y > 40 && e.y < hy - 70) e.x += Math.sign(h.x - e.x) * Math.min(Math.abs(h.x - e.x), 24 * dt);
      // Brutes & occasional frontline grunts fire aimed clay shots to keep the player moving!
      if ((e.kind === 'brute' || (e.kind === 'grunt' && g.sT > 10)) && e.y > 65 && e.y < hy - 140 && (e.fireT -= dt) <= 0) {
        e.fireT = e.kind === 'brute' ? 2.4 : 3.8;
        if (e.kind === 'brute' || E.rnd() < 0.35) {
          const dx = h.x - e.x, dy = hy - e.y, d = Math.hypot(dx, dy) || 1, sp = 175;
          g.orbs.push({ x: e.x, y: e.y + 10, vx: dx / d * sp, vy: dy / d * sp });
        }
      }
      if (e.hitT > 0) e.hitT -= dt;
      // Lead Rig is at the front — check Lead Rig collision FIRST so standing still gets punished!
      if (Math.abs(e.y - hy) < e.r + V.r && Math.abs(e.x - h.x) < e.r + V.r) { hurt(e.dmg * V.take); E.burst(e.x, e.y, '#e8d8b5', 8); g.kills++; dropGems(e.x, e.y, 1); g.enemies.splice(i, 1); continue; }
      if (g.army > 0 && inBox(e.x, e.y, e.r)) { armyLoss({ grunt: 3, runner: 2, brute: 8, apc: 10, mortar: 3 }[e.kind] || 3, e.x, e.y); g.kills++; dropGems(e.x, e.y, 1); g.enemies.splice(i, 1); continue; }
      if (!g.beta) {
        let ai = -1; for (let j = 0; j < g.allies.length; j++) { const a = g.allies[j]; if (Math.abs(e.y - a.y) < e.r + 10 + g.team * 2 && Math.abs(e.x - a.x) < e.r + 10 + g.team * 2) { ai = j; break; } }
        if (ai >= 0) { E.burst(e.x, e.y, '#e8d8b5', 6); allyHurt(ai, e.dmg); if (e.hp > 0) { g.kills++; dropGems(e.x, e.y, 1); } g.enemies.splice(i, 1); continue; }
      }
      if (e.y > H + 40) g.enemies.splice(i, 1);
    }

    // crates & barricades
    for (let i = g.crates.length - 1; i >= 0; i--) {
      const c = g.crates[i]; c.y += SCR * dt; if (c.hitT > 0) c.hitT -= dt;
      if (c.bar && c.hp > 0 && c.y > hy - 6) {
        if (Math.abs(h.x - c.x) < c.w / 2 + V.r) { hurt(28 * V.take); E.burst(h.x, hy, '#d4b483', 14); }
        for (let j = g.allies.length - 1; j >= 0; j--) if (Math.abs(g.allies[j].x - c.x) < c.w / 2) allyHurt(j, 28 * (1 + g.stage * .35));
        if (g.army > 0 && g.box) { const ov = Math.max(0, Math.min(g.box.x1, c.x + c.w / 2) - Math.max(g.box.x0, c.x - c.w / 2)) / (g.box.x1 - g.box.x0); if (ov > 0) armyLoss(Math.ceil(g.army * 0.32 * ov), c.x, hy); }
        g.crates.splice(i, 1); continue;
      }
      if (c.hp <= 0) {
        c.reward.apply(); dropGems(c.x, c.y, 3); dropCoins(c.x, c.y, 2);
        if (!c.evo && !c.bar) E.pop(c.x, c.y, c.reward.label, '#9aff8a', 30);
        if (c.bar) for (let k = 0; k < 3; k++) E.popPiece(c.x + E.rr(-30, 30), c.y, 'sandbag', '#cdb384');
        E.burst(c.x, c.y, c.bar ? '#cdb384' : '#e5b43c', 14); E.puff(c.x, c.y, 14, '#efe4cc', 4);
        E.sfx('gateGood'); E.triggerHitstop(0.025);
        g.log.push(Math.round(E.t) + 's crate ' + c.reward.label);
        g.crates.splice(i, 1); continue;
      }
      if (c.y > H + 60) g.crates.splice(i, 1);
    }

    if (g.strikeLock > 0) g.strikeLock -= dt;
    // gate rows
    for (let i = g.rows.length - 1; i >= 0; i--) {
      const r = g.rows[i]; r.y += SCR * dt; r.ph += dt;
      if (r.grow && !r.used && r.shift) r.shift *= Math.max(0, 1 - dt * 0.2); // slowly settles back
      if (r.flex > 0) r.flex = Math.max(0, r.flex - dt * 3.5);
      for (const s of ['L', 'R']) if (r[s]) { if (r[s].bump > 0) r[s].bump -= dt; if (r[s].flipped > 0) r[s].flipped -= dt; if (r[s].hitT > 0) r[s].hitT -= dt; if (r[s].ringT > 0) r[s].ringT -= dt; }
      if (!r.used) {
        const splitX = splitOf(r);
        const side = h.x < splitX ? 'L' : 'R';
        const o = r[side];
        const hasOpen = !r.L || !r.R;
        if (r.isBreach) {
          if (r.y > hy) {
            r.used = true; r.side = side; r.flex = 1;
            const gx = side === 'L' ? splitX / 2 : (splitX + W) / 2;
            if (o && !o.broken) {
              // Slammed into an unbusted Breach Gate -> lose HP!
              const hitDmg = o.dmg * (1 + g.stage * 0.25);
              hurt(hitDmg * V.take);
              for (let j = g.allies.length - 1; j >= 0; j--) allyHurt(j, hitDmg * 0.65);
              if (g.army > 0) armyLoss(Math.ceil(g.army * 0.22), gx, hy);
              o.broken = true; o.hp = 0; g.streak = 0;
              E.burst(gx, hy, '#c85038', 16); E.puff(gx, hy, 18, '#e8d8b8', 5);
              for (let k = 0; k < 4; k++) E.popPiece(gx + E.rr(-35, 35), hy, 'brick', '#b85038');
              E.pop(g.hero.x, hy - 68, 'SMASHED! −' + Math.round(hitDmg * V.take) + ' HP', '#ff8c7a', 26);
            } else {
              // Clean pass through a busted Breach Gate!
              g.gatesTaken++; g.streak++;
              E.sfx('gateGood');
              E.pop(g.hero.x, hy - 64, 'CLEAN BREACH!', '#9ce0ff', 24);
            }
          }
        } else if (hasOpen) {
          // Passing through an OPEN LANE does NOT clear the other gate — you can still swoop back & collect it!
          if (o && Math.abs(r.y - hy) < 34) {
            r.used = true; r.side = side; r.flex = 1;
            takeGate(o, side === 'L' ? splitX / 2 : (splitX + W) / 2, r.y);
          }
        } else if (r.y > hy) {
          r.used = true; r.side = side; r.flex = 1;
          if (o) takeGate(o, side === 'L' ? splitX / 2 : (splitX + W) / 2, r.y);
        }
      }
      if (r.y > H + 90) g.rows.splice(i, 1);
    }

    // warning circles (enemy bombs & mortar shells -> dent clay craters!)
    for (let i = g.marks.length - 1; i >= 0; i--) {
      const m = g.marks[i]; m.t += dt; if (m.t < m.life) continue;
      g.marks.splice(i, 1);
      addDecal('crater', m.x, m.y, Math.min(30, m.r * 0.55));
      E.burst(m.x, m.y, '#d87a42', 12); E.puff(m.x, m.y, 18, '#e8dac0', 5); E.sfx('boom');
      const md = Math.hypot(h.x - m.x, hy - m.y);
      if (md < m.r + V.r * .5 && !V.fly) hurt(m.dmg * V.take);
      else if (V.fly && md < m.r * .6) hurt(m.dmg * V.take * .5);
      if (g.army > 0 && g.box && m.x + m.r > g.box.x0 && m.x - m.r < g.box.x1 && m.y + m.r > g.box.y0 && m.y - m.r < g.box.y1) armyLoss(Math.ceil(g.army * 0.1) + 2, m.x, m.y);
      for (let j = g.allies.length - 1; j >= 0; j--) if (Math.hypot(g.allies[j].x - m.x, g.allies[j].y - m.y) < m.r + (g.beta ? 3 : 8)) allyHurt(j, m.dmg);
    }

    // boss
    const bs = g.boss;
    if (bs && !g.won) {
      bs.ph += dt; if (bs.hitT > 0) bs.hitT -= dt;
      if (bs.resT > 0) bs.resT -= dt;
      if (bs.resPopT > 0) bs.resPopT -= dt;
      if (bs.muzzleT > 0) bs.muzzleT -= dt;
      for (const tw of bs.towers) if (tw.hitT > 0) tw.hitT -= dt;
      bs.turAng = Math.atan2(hy - bs.y, h.x - bs.x);
      const angry = bs.hp < bs.max * (g.df ? g.df.angry : 0.5);
      for (let i = 0; i < 3; i++) if (bs.slitT[i] > 0) bs.slitT[i] -= dt;
      const prevX = bs.x;

      // Gunship Boss (Stage 2): Lane Dive-Charge Skill (telegraph lane -> dive charge off bottom -> loop back in from top!)
      let gunshipBusy = false;
      if (bs.kind === 1) {
        if (bs.chargeState === 'idle') {
          bs.y += (bs.ty - bs.y) * Math.min(1, dt * 2);
          bs.x = W / 2 + Math.sin(bs.ph * 1.15) * (W / 2 - bs.w / 2 - 14);
          if (Math.abs(bs.y - bs.ty) < 28 && (bs.chargeCd -= dt) <= 0) {
            bs.chargeState = 'telegraph';
            bs.chargeT = 0;
            bs.chargeDur = angry ? 1.25 : 1.55;
            bs.chargeX = Math.max(106, Math.min(W - 106, h.x));
            E.sfx('move');
            E.pop(bs.chargeX, bs.y + 64, '⚠ GUNSHIP DIVE!', '#ff8a6b', 24);
          }
        } else if (bs.chargeState === 'telegraph') {
          gunshipBusy = true;
          bs.chargeT += dt;
          bs.x += (bs.chargeX - bs.x) * Math.min(1, dt * 7.5);
          bs.y += (bs.ty - 28 - bs.y) * Math.min(1, dt * 4.5);
          if (bs.chargeT >= bs.chargeDur) {
            bs.chargeState = 'charge';
            bs.chargeT = 0;
            bs.chargeHitHero = false;
            bs.chargeHitAllies = new Set();
            g.shake = 0.28; E.sfx('boom');
            E.puff(bs.x - 42, bs.y + 24, 16, '#efe2c4', 4);
            E.puff(bs.x + 42, bs.y + 24, 16, '#efe2c4', 4);
          }
        } else if (bs.chargeState === 'charge') {
          gunshipBusy = true;
          bs.chargeT += dt;
          const diveSpd = (angry ? 1240 : 1080) + bs.chargeT * 260;
          bs.x += (bs.chargeX - bs.x) * Math.min(1, dt * 10);
          bs.y += diveSpd * dt;
          // Swirling dive dust wake
          if ((bs.washT -= dt) <= 0) {
            bs.washT = 0.05;
            E.puff(bs.x + E.rr(-56, 56), bs.y - 16, 15, 'rgba(235,216,180,0.9)', 2);
          }
          // Devastating ramming damage to Lead Rig & squad caught in the telegraphed dive lane!
          const halfW = bs.chargeW * 0.5;
          if (!bs.chargeHitHero && Math.abs(h.x - bs.x) < halfW + V.r && Math.abs(hy - bs.y) < 76) {
            const rawRam = Math.max(h.max * (angry ? 0.80 : 0.65), 110 * (1 + g.stage * 0.3)) * (g.df ? Math.max(1, g.df.dmg || 1) : 1);
            const dealt = hurt(rawRam, { bypassInv: true, minFrac: angry ? 0.62 : 0.50, inv: 0.78 });
            g.shake = 0.56; g.flash = 0.45; g.flashCol = 'rgba(225,35,25,1)';
            E.sfx('boom'); E.burst(h.x, hy, '#ff6838', 28);
            if (dealt > 0) E.pop(h.x, hy - 36, 'CRUSHED! −' + Math.round(dealt), '#ff4838', 32);
            bs.chargeHitHero = true;
          }
          for (let j = g.allies.length - 1; j >= 0; j--) {
            const a = g.allies[j];
            if (bs.chargeHitAllies && bs.chargeHitAllies.has(a)) continue;
            if (Math.abs(a.x - bs.x) < halfW + 18 && Math.abs(a.y - bs.y) < 56) {
              if (bs.chargeHitAllies) bs.chargeHitAllies.add(a);
              allyHurt(j, 30 * (1 + g.stage * 0.25));
            }
          }
          if (g.army > 0 && g.box && bs.x + halfW > g.box.x0 && bs.x - halfW < g.box.x1 && Math.abs(bs.y - (g.box.y0 + g.box.y1) / 2) < 60 && !bs.chargeHitArmy) {
            bs.chargeHitArmy = true;
            armyLoss(Math.ceil(g.army * 0.14) + 2, bs.x, bs.y);
          }
          if (bs.y > H + 150) {
            bs.chargeState = 'away';
            bs.chargeT = 0;
            bs.awayDur = angry ? 1.1 : 1.5;
            bs.offMap = true;
            bs.chargeHitArmy = false;
            bs.x = W / 2 + E.rr(-90, 90);
            bs.y = -170;
          }
        } else if (bs.chargeState === 'away') {
          gunshipBusy = true;
          bs.chargeT += dt;
          bs.y = -170;
          if (bs.chargeT >= bs.awayDur) {
            bs.chargeState = 'return';
            bs.chargeT = 0;
            bs.offMap = false;
            E.sfx('flip');
          }
        } else if (bs.chargeState === 'return') {
          gunshipBusy = true;
          bs.chargeT += dt;
          bs.y += (bs.ty - bs.y) * Math.min(1, dt * 4.4);
          if (Math.abs(bs.y - bs.ty) < 6) {
            bs.y = bs.ty;
            bs.chargeState = 'idle';
            bs.chargeCd = angry ? 6.2 : 8.5;
            // Sync patrol phase to current X so strafing resumes seamlessly with zero snap!
            const amp = Math.max(1, W / 2 - bs.w / 2 - 14);
            bs.ph = Math.asin(Math.max(-1, Math.min(1, (bs.x - W / 2) / amp))) / 1.15;
          }
        }
      } else {
        bs.y += (bs.ty - bs.y) * Math.min(1, dt * 2);
        if (FIXED[bs.kind]) bs.x = W / 2;
        else bs.x = W / 2 + Math.sin(bs.ph * (bs.kind === 2 ? 0.45 : 0.7)) * (W / 2 - bs.w / 2 - 14);
      }
      bs.vx = (bs.x - prevX) / Math.max(0.001, dt);
      bs.bank += (Math.max(-0.22, Math.min(0.22, bs.vx * 0.0011)) - (bs.bank || 0)) * Math.min(1, dt * 8);

      // Gunship Boss ambient effects: sandy rotor downwash puffs + damaged engine smoke when below 50% HP
      if (bs.kind === 1 && !bs.offMap) {
        if (bs.chargeState !== 'charge' && (bs.washT -= dt) <= 0) {
          bs.washT = bs.chargeState === 'telegraph' ? 0.11 : 0.22;
          const a = E.rr(0, 6.28);
          E.puff(bs.x + 22 + Math.cos(a) * 32, bs.y + 62 + Math.sin(a) * 14, 11, 'rgba(232,212,175,0.85)', 1);
        }
        if (angry && (bs.smokeT -= dt) <= 0) {
          bs.smokeT = 0.14;
          E.puff(bs.x + E.rr(-16, 16), bs.y - 8, 12, '#6c655c', 1);
          if (E.rnd() < 0.45) E.burst(bs.x + E.rr(-14, 14), bs.y - 4, '#ff9638', 2);
        }
      }

      if (!gunshipBusy && (bs.fireT -= dt) <= 0) {
        bs.fireT = angry ? 1.55 : 2.1; bs.muzzleT = 0.22;
        const n = angry ? 6 : 5;
        if (bs.kind === 0) {
          const activeSlits = [0, 1, 2].filter(si => si === 1 || !(bs.towers[si === 0 ? 0 : 1] && bs.towers[si === 0 ? 0 : 1].dead));
          const si = activeSlits[bs.slit++ % activeSlits.length];
          const sx = bs.x + (si - 1) * 80, sy = bs.y + bs.h / 2 - 14, base = Math.atan2(hy - sy, h.x - sx), m = angry ? 4 : 3;
          for (let i = 0; i < m; i++) { const a = base + (i - (m - 1) / 2) * 0.2; g.orbs.push({ x: sx, y: sy, vx: Math.cos(a) * 185, vy: Math.sin(a) * 185 }); }
          bs.slitT[si] = .25; bs.fireT = angry ? 1.35 : 1.85;
        } else if (bs.kind === 1) {
          // Wing-pod twin bursts from left & right rocket pods
          const cnt = angry ? 5 : 3;
          for (let i = 0; i < cnt; i++) {
            const podX = bs.x + (i % 2 ? 36 : -36), podY = bs.y + 18;
            const dx = h.x - podX, dy = hy - podY, d = Math.hypot(dx, dy) || 1, sp = 235 + i * 24;
            g.orbs.push({ x: podX, y: podY, vx: dx / d * sp, vy: dy / d * sp });
          }
          E.puff(bs.x - 36, bs.y + 18, 8, '#f5e2b8', 2); E.puff(bs.x + 36, bs.y + 18, 8, '#f5e2b8', 2);
          bs.fireT = angry ? 1.15 : 1.65;
        } else if (bs.kind === 3) {
          const srcs = [];
          if (!bs.towers[0] || !bs.towers[0].dead) srcs.push(bs.x + bs.towers[0].ox);
          if (!bs.towers[1] || !bs.towers[1].dead) srcs.push(bs.x + bs.towers[1].ox);
          if (!srcs.length) srcs.push(bs.x);
          for (const sx of srcs) for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.22; g.orbs.push({ x: sx, y: bs.y + bs.h / 2, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195 }); }
        } else {
          for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.22; g.orbs.push({ x: bs.x, y: bs.y + bs.h / 2, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200 }); }
        }
        E.sfx('bump');
      }
      if (!gunshipBusy && (bs.markT -= dt) <= 0) {
        bs.markT = bs.kind === 2 ? 2.5 : bs.kind === 0 ? 3.8 : 3.0;
        const m = bs.kind === 2 ? 3 : bs.kind === 3 ? 2 : (bs.kind === 1 && angry ? 2 : 1);
        for (let i = 0; i < m; i++) mark(h.x + (i - (m - 1) / 2) * 110 + E.rr(-20, 20), 1.3, 46, 20, bs.x, bs.y);
      }
      if (!gunshipBusy && (bs.spawnT -= dt) <= 0) {
        bs.spawnT = 5.2;
        for (let i = 0; i < 3; i++) spawnEnemy(i === 1 ? 'runner' : 'grunt', bs.x + (i - 1) * (bs.kind === 0 ? 24 : 60), bs.y + bs.h / 2 + 10);
      }
      if (bs.hp <= 0) {
        g.won = true; bs.hp = 0;
        awardStageStars();
        g.winT = 0; g.winBoomT = 0; g.winStarShown = 0;
        g.winName = ['BUNKER DESTROYED!', 'GUNSHIP SHOT DOWN!', 'HEAVY TANK WRECKED!', 'FORTRESS BREACHED!'][bs.kind];
        g.winBonus = 12 + g.starsEarned * 4;
        g.endT = 2.85;
        E.triggerHitstop(0.06);
        g.shake = 0.72; g.flash = 0.45; g.flashCol = 'rgba(255,226,120,1)';
        E.sfx('boom');
        g.orbs.length = 0; g.marks.length = 0;
        // Clear remaining enemy minions in celebratory pops
        for (const e of g.enemies) { E.burst(e.x, e.y, e.col, 6); E.popPiece(e.x, e.y, 'helmet', e.col); }
        g.enemies.length = 0;
      }
    }

    // clouds (steam)
    for (let i = g.clouds.length - 1; i >= 0; i--) {
      const c = g.clouds[i]; c.t += dt; c.y += SCR * 0.5 * dt;
      if (c.t > c.life) { g.clouds.splice(i, 1); continue; }
      for (const e of g.enemies) if (Math.hypot(e.x - c.x, e.y - c.y) < c.r + e.r) { e.hp -= c.dps * dt; e.slowT = Math.max(e.slowT || 0, .4); e.slowAmt = Math.max(e.slowAmt || 0, .5); }
    }

    // XP gems & coins
    const mag = 155 * (1 + 0.6 * (g.build.passives.magnet || 0) + 0.2 * (E.meta.up.magnet || 0)) * (g.beta && g.cmdr ? (g.cmdr.magMul || 1) : 1);
    for (let i = g.gems.length - 1; i >= 0; i--) {
      const q = g.gems[i], dx = h.x - q.x, dy = hy - q.y, d = Math.hypot(dx, dy);
      if (g.won) q.pull = true;
      if (d < mag || q.pull) { q.pull = true; const sp = 720 * dt / Math.max(1, d); q.x += dx * Math.min(1, sp); q.y += dy * Math.min(1, sp); }
      else { q.y += SCR * dt; q.x += q.vx * dt; q.vx *= .95; }
      if (d < 26) { g.gems.splice(i, 1); if (q.coin) { g.coins++; g.coinsTotal++; } else g.xp += q.v; E.sfx('gem'); continue; }
      if (q.y > H + 20) g.gems.splice(i, 1);
    }

    // level up (progressively scaled XP curve so power ramps across all 4 stages instead of peaking on S2)
    if (g.xp >= g.next && !g.won && E.scene === 'play' && !E.menu) {
      g.xp -= g.next; g.lvl++; g.next = Math.round(g.next * 1.32 + 4);
      E.levelUp(g.build, o => {
        if (o.kind === 'fuse') { g.fusions++; g.flash = .4; g.flashCol = 'rgba(200,145,255,1)'; E.sfx('fuse'); E.pop(W / 2, H * .44, 'FUSION: ' + E.TYPES[o.k].name.toUpperCase() + '!', '#f2d6ff', 42); }
        if (o.kind === 'heal') { g.hero.hp = Math.min(g.hero.max, g.hero.hp + 35); }
        g.log.push(Math.round(E.t) + 's L' + g.lvl + ' ' + o.kind + ':' + (o.k || ''));
      }, { fusionCards: true, favTypes: g.beta && g.cmdr ? g.cmdr.favTypes : null });
      if (E.menu) return;
    }

    // enemy orbs: Lead Rig takes hits directly (Beta army units act like equipment pods & don't block orbs)
    for (let i = g.orbs.length - 1; i >= 0; i--) {
      const o = g.orbs[i]; o.x += o.vx * dt; o.y += o.vy * dt;
      if (Math.hypot(o.x - h.x, o.y - hy) < V.r + 8) { hurt(12 * V.take); g.orbs.splice(i, 1); continue; }
      if (!g.beta) {
        let hit = -1;
        for (let j = 0; j < g.allies.length; j++) {
          const a = g.allies[j];
          if (Math.hypot(o.x - a.x, o.y - a.y) < 16) { hit = j; break; }
        }
        if (hit >= 0) { allyHurt(hit, 12 * (1 + g.stage * .38)); g.orbs.splice(i, 1); continue; }
      }
      if (g.army > 0 && inBox(o.x, o.y, 6)) { armyLoss(2, o.x, o.y); g.orbs.splice(i, 1); continue; }
      if (o.y > H + 20 || o.x < -20 || o.x > W + 20) g.orbs.splice(i, 1);
    }

    if (g.won) {
      g.winT += dt;
      // Phase 1 (0..1.05s): dramatic chain-reaction explosions across the dying boss!
      if (bs && !bs.dead) {
        if (g.winT < 1.0) {
          if ((g.winBoomT -= dt) <= 0) {
            g.winBoomT = 0.14;
            const ex = bs.x + E.rr(-bs.w * 0.42, bs.w * 0.42), ey = bs.y + E.rr(-bs.h * 0.38, bs.h * 0.38);
            E.burst(ex, ey, E.pick(['#e87838', '#f2c844', '#c9543c']), 14);
            E.puff(ex, ey, 20, '#f0e2c8', 4);
            E.popPiece(ex, ey, E.pick(['brick', 'sandbag', 'helmet']), '#c65e3e');
            addDecal('crater', ex, ey + 24, 18);
            g.shake = Math.max(g.shake, 0.35);
            E.sfx('boom');
          }
        } else {
          // Big final kaboom + coin/confetti fountain + victory fanfare!
          bs.dead = true;
          E.triggerHitstop(0.05);
          g.shake = 0.78; g.flash = 0.48; g.flashCol = 'rgba(255,244,190,1)';
          E.burst(bs.x, bs.y, '#f2c844', 36);
          E.burst(bs.x, bs.y, '#e0683c', 26);
          E.puff(bs.x, bs.y, 38, '#f5ebda', 12);
          for (let k = 0; k < 8; k++) E.popPiece(bs.x + E.rr(-70, 70), bs.y + E.rr(-24, 24), k % 2 ? 'brick' : 'shard', E.pick(['#e8b838', '#4a98e0', '#d85844', '#72b852']));
          addDecal('crater', bs.x, bs.y + 18, 38);
          // Physical coin & XP fountain that vacuums straight into the hero!
          dropCoins(bs.x, bs.y, g.winBonus);
          dropGems(bs.x, bs.y, 8);
          E.sfx('win');
        }
      }
      // Phase 2 (1.15s..2.85s): pop in earned stage medals one by one with ascending chimes + celebratory confetti
      if (g.winT > 1.2) {
        const wantStars = Math.min(g.starsEarned, Math.floor((g.winT - 1.2) / 0.28) + 1);
        while (g.winStarShown < wantStars) {
          g.winStarShown++;
          E.blip(8 + g.winStarShown * 4, 'triangle');
          E.burst(W / 2 + (g.winStarShown - 2) * 54, H * 0.44 + 8, '#ffe259', 10);
        }
      }
      if ((g.endT -= dt) <= 0 && E.scene === 'play' && !E.menu) { g.endT = 99; stageClear(); }
    }
    if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt;
    if (g.bullets.length > 600) g.bullets.splice(0, g.bullets.length - 600);
  }

  function applyFx(e, b, F) {
    if (F.burn) { e.burn = Math.max(e.burn || 0, b.dmg * F.burn); e.burnT = 2; }
    if (F.slow) { e.slowAmt = Math.max(e.slowT > 0 ? e.slowAmt : 0, F.slow); e.slowT = 1.5; }
    if (F.boom) {
      for (const o of G.enemies) if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 64) { o.hp -= b.dmg * .5; o.hitT = .08; }
      E.puff(e.x, e.y, 12, '#f2d085', 2);
    }
    if (F.cloud && G.clouds.length < 24 && E.rnd() < .35) G.clouds.push({ x: e.x, y: e.y, r: 46, t: 0, life: 1.2, dps: b.dmg * 1.5 });
    if (F.chain > 0) {
      let cur = e, used = [e];
      for (let c = 0; c < F.chain; c++) {
        let best = null, bd = 145;
        for (const o of G.enemies) {
          if (o.hp <= 0 || used.includes(o)) continue;
          const d = Math.hypot(o.x - cur.x, o.y - cur.y);
          if (d < bd) { bd = d; best = o; }
        }
        if (!best) break;
        used.push(best);
        best.hp -= b.dmg * F.chainDmg; best.hitT = 0.08;
        if (F.slow) { best.slowAmt = Math.max(best.slowAmt || 0, F.slow); best.slowT = 1.3; }
        if (F.burn) { best.burn = Math.max(best.burn || 0, b.dmg * F.burn * 0.7); best.burnT = 1.6; }
        G.arcs.push({ x1: cur.x, y1: cur.y, x2: best.x, y2: best.y, col: F.col, t: 0.11 });
        cur = best;
      }
    }
  }
  function dropCoins(x, y, n) { for (let i = 0; i < n; i++) G.gems.push({ x: x + E.rr(-14, 14), y: y + E.rr(-14, 14), vx: E.rr(-80, 80), v: 0, coin: 1 }); }
  function dropGems(x, y, n) { for (let i = 0; i < n; i++) G.gems.push({ x: x + E.rr(-10, 10), y: y + E.rr(-10, 10), vx: E.rr(-60, 60), v: 1 }); }
  function hurt(d, opts) {
    const g = G, h = g.hero; if ((h.inv > 0 && !(opts && opts.bypassInv)) || g.won) return 0;
    // Beta Mode: Clay Tanks in your firing line grant a passive Lead Rig armor aura (up to -45%!)
    let tankArm = 0;
    if (g.beta && !g.rallied) {
      const aVals = [0.05, 0.09, 0.14, 0.20];
      for (const a of g.allies) if (a.kind === 'tank') tankArm += aVals[Math.max(0, Math.min(3, a.star || 0))];
      tankArm = Math.min(0.45, tankArm);
    } else if (g.beta && g.rallied && g.squads && g.squads.tank > 0) {
      tankArm = Math.min(0.35, g.squads.tank * 0.025);
    }
    d *= (1 - 0.25 * (g.build.passives.armor || 0)) * (1 - tankArm) * (g.beta && g.cmdr ? (g.cmdr.takeMul || 1) : 1);
    if (opts && opts.minFrac) d = Math.max(d, h.max * opts.minFrac);
    h.hp -= d; h.inv = (opts && opts.inv) || 0.52; g.flash = .25; g.flashCol = null; g.shake = .2; E.sfx('hurt');
    if (h.hp <= 0) { h.hp = 0; E.endRun(false, 'The hero fell in Stage ' + (g.stage + 1) + ', ' + STAGES[stageIdx()].name); }
    return d;
  }
  function takeGate(o, gx, gy) {
    const g = G, s = g.st, K = KINDS[o.kind]; const before = statLine();
    if (K.betaRec) {
      if (o.v > 0) addBetaUnitBatch(K.betaRec, o.v);
      else if (g.allies.length) g.allies.pop();
    } else if (K.betaMul) {
      if (g.rallied && g.squads) {
        const cur = g.squads[K.betaMul] || 0;
        g.squads[K.betaMul] = Math.min(250, cur > 0 ? Math.round(cur * o.v) : Math.max(2, Math.round(o.v * 2)));
        syncBetaArmy();
      }
    } else if (K.betaFuel) {
      if (o.v > 0) {
        g.overclock = Math.max(g.overclock, 3.2);
        for (const a of g.allies) if (a.kind === 'heli') { a.fuel = a.maxFuel; a.state = 'form'; }
        if (g.jetWing > 0 || (g.cmdr && g.cmdr.k === 'air')) launchJetSortie(1);
        E.pop(g.hero.x, heroY() - 96, 'FUEL & AMMO SURGE!', '#ffe875', 22);
      }
    } else if (o.kind === 'shots') s.shots = Math.max(1, Math.min(capS(), s.shots + o.v));
    else if (o.kind === 'rate') s.rate = Math.max(1, Math.min(capR(), s.rate * (1 + o.v / 100)));
    else if (o.kind === 'dmg') s.dmg = Math.max(1, Math.min(capD(), s.dmg + o.v));
    else if (o.kind === 'ally') {
      if (o.v > 0) {
        if (g.beta) addBetaUnitBatch(pickRosterKind(), o.v);
        else for (let i = 0; i < o.v; i++) addAlly();
      } else for (let i = 0; i < -o.v && g.allies.length; i++) g.allies.pop();
    }
    else if (o.kind === 'armyAdd') {
      const add = Math.round(o.v * (g.beta && g.cmdr ? (g.cmdr.rallyMul || 1) : 1));
      if (g.beta && g.rallied && g.squads) {
        const keys = Object.keys(g.squads).filter(k => (g.squads[k] || 0) > 0);
        const tgt = keys.length ? keys : ['rifle'];
        const each = Math.max(1, Math.round(add / tgt.length));
        for (const k of tgt) g.squads[k] = Math.max(0, Math.min(250, (g.squads[k] || 0) + (add >= 0 ? each : -Math.max(1, Math.round(-add / tgt.length)))));
        syncBetaArmy();
      } else g.army = Math.min(MAX_ARMY, Math.max(0, g.army + add));
    } else if (o.kind === 'armyMul') {
      if (g.beta && g.rallied && g.squads) {
        for (const k in g.squads) if (g.squads[k] > 0) g.squads[k] = Math.min(250, Math.round(g.squads[k] * o.v));
        syncBetaArmy();
      } else g.army = Math.min(MAX_ARMY, g.army * o.v);
    }
    else if (o.kind === 'pierce') s.pierce = Math.max(0, Math.min(4, s.pierce + o.v));
    else if (o.kind === 'bounce') s.bounce = Math.max(0, Math.min(4, (s.bounce || 0) + o.v));
    else s.dmg = Math.max(1, Math.min(capD(), s.dmg * o.v));
    const good = K.good(o.v), neutral = KINDS[o.kind].mul ? Math.abs(o.v - 1) < .001 : o.v === 0;
    g.gatesTaken++;
    if (good) g.streak++; else if (!neutral) g.streak = 0;
    // Shatter frosted gate pane into matte tinted shards!
    const shardCol = neutral ? '#b0b8c8' : good ? '#6ab4f0' : '#e06658';
    for (let k = 0; k < 6; k++) E.popPiece((gx || g.hero.x) + E.rr(-55, 55), gy || heroY(), 'shard', shardCol);
    E.pop(g.hero.x, heroY() - 70, K.name + ' ' + K.fmt(o.v), neutral ? '#e8e0cc' : good ? '#9ce0ff' : '#ff9485', 30);
    E.sfx(good || neutral ? 'gateGood' : 'gateBad');
    if (!good && !neutral) { g.flash = .28; g.flashCol = 'rgba(220,70,55,1)'; } else { g.flash = .18; g.flashCol = 'rgba(95,180,245,1)'; }
    g.log.push(Math.round(E.t) + 's ' + K.name + ' ' + K.fmt(o.v) + ' (' + before + ' -> ' + statLine() + ')');
  }

  // ---------- bot (automated tests) ----------
  function bot() {
    const g = G, h = g.hero, hy = heroY(); let tx = h.x;
    if (g.charge >= 100 && (g.boss || g.enemies.length >= 6)) triggerBarrage();
    const row = g.rows.filter(r => !r.used && r.y < hy - 10).sort((a, b) => b.y - a.y)[0];
    const score = o => o ? (capOf(o.kind) && KINDS[o.kind].good(o.v) ? 0 : KINDS[o.kind].util(o.v)) + 15 : 0;
    const want = k => k === 'army' || (k === 'gun' ? g.st.dmg >= capD() * .65 || g.st.rate >= capR() * .8 : g.st.shots >= capS());
    const evo = g.crates.filter(c => c.evo && want(c.evo) && c.y < hy - 80).sort((a, b) => b.y - a.y)[0];
    if (evo && (!row || row.y < evo.y || hy - row.y > 650)) tx = evo.x;
    else if (row && hy - row.y < 650) {
      const splitX = splitOf(row);
      if (row.isBreach) {
        const pickL = row.L.broken || (!row.R.broken && row.L.hp <= row.R.hp);
        tx = pickL ? splitX * 0.5 : (splitX + W) * 0.5;
      } else {
        tx = score(row.L) >= score(row.R) ? splitX * 0.5 : (splitX + W) * 0.5;
      }
    } else {
      const tgt = g.crates.filter(c => !c.bar && c.y < hy - 50).sort((a, b) => b.y - a.y)[0] || g.boss || g.enemies.filter(e => e.y < hy - 20 && e.y > 0).sort((a, b) => b.y - a.y)[0];
      if (tgt) tx = tgt.x;
    }
    if (!(row && hy - row.y < 650)) { const q = g.gems.filter(q => !q.pull && q.y < hy && q.y > hy - 300).sort((a, b) => b.y - a.y)[0]; if (q && !g.boss && !g.enemies.some(e => e.y < hy - 40 && e.y > 0)) tx = q.x; }
    for (const e of g.enemies) { const dy = hy - e.y; if (dy > 0 && dy < 110 && Math.abs(e.x - h.x) < e.r + VEH[g.veh].r + 8) tx = e.x < h.x ? e.x + e.r + 50 : e.x - e.r - 50; }
    for (const o of g.orbs) { const dy = hy - o.y; if (dy > 0 && dy < 160 && Math.abs(o.x + o.vx * dy / Math.max(1, o.vy) - h.x) < 34) tx = h.x + (o.x < h.x ? 70 : -70); }
    for (const c of g.crates) if (c.bar && c.y < hy && c.y > hy - 200 && c.hp > 0 && Math.abs(h.x - c.x) < c.w / 2 + 20) tx = c.x < W / 2 ? W * .75 : W * .25;
    for (const m of g.marks) if (Math.abs(tx - m.x) < m.r + 30) tx = m.x + (h.x < m.x ? -(m.r + 40) : m.r + 40);
    if (tx < 36) tx = 140; if (tx > W - 36) tx = W - 140;
    tx = Math.max(36, Math.min(W - 36, tx));
    let ty = H * 0.8; for (const m of g.marks) if (Math.abs(h.x - m.x) < m.r + 30 && Math.abs(hy - m.y) < m.r + 30) ty = m.y < hy ? m.y + m.r + 50 : m.y - m.r - 50;
    ty = Math.max(yMin(), Math.min(yMax(), ty));
    return { x: Math.max(-1, Math.min(1, (tx - h.x) / 40)), y: Math.max(-1, Math.min(1, (ty - hy) / 40)) };
  }

  // ---------- sprites, cached red-tints, procedural matte-clay props & studio lighting ----------
  const SPR = {};
  if (typeof SPRITE_DATA !== 'undefined') for (const k in SPRITE_DATA) { const im = new Image(); im.src = SPRITE_DATA[k]; SPR[k] = im; }
  const sprOk = k => { const im = SPR[k]; return !!(im && im.complete && im.naturalWidth); };
  function spr(ctx, k, x, y, h) { const im = SPR[k]; const w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); }
  function sprW(ctx, k, x, y, w) { const im = SPR[k]; const h = w * im.naturalHeight / im.naturalWidth; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); return h; }
  // Damage stage sprite: <base>_0 healthy, _1 damaged, _2 nearly destroyed (Gemini batch 3)
  const dmgKey = (base, frac) => base + '_' + (frac > 0.6 ? 0 : frac > 0.25 ? 1 : 2);

  const TINT = {};
  function redTint(key) {
    if (TINT[key]) return TINT[key];
    if (!sprOk(key)) return null;
    const im = SPR[key], c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.filter = 'brightness(1.38)'; x.drawImage(im, 0, 0); x.filter = 'none';
    x.globalCompositeOperation = 'color'; x.fillStyle = '#d4483d'; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
    return (TINT[key] = c);
  }

  // Two-layer directional matte-clay shadow (top-left studio light -> down-right umber shadow)
  function clayShadow(ctx, x, y, rx, ry, air) {
    const ox = air ? 16 : 5, oy = air ? 46 : 7;
    ctx.fillStyle = air ? 'rgba(42,27,12,.16)' : 'rgba(48,30,14,.26)';
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx * (air ? 0.88 : 1.05), ry * (air ? 0.88 : 1.0), 0, 0, 7); ctx.fill();
    if (!air) {
      ctx.fillStyle = 'rgba(35,20,8,.22)';
      ctx.beginPath(); ctx.ellipse(x, y + 2, rx * 0.72, ry * 0.65, 0, 0, 7); ctx.fill();
    }
  }

  // Pre-rendered procedural matte-clay roadside prop stamps (zero external assets, 60fps mobile)
  const PROPS = {};
  function makePropStamps() {
    const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
    const blob = (x, cx, cy, r, c1, c2) => {
      const g = x.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    };
    PROPS.tree = mk(68, 68, (x) => {
      x.fillStyle = 'rgba(48,30,14,.25)'; x.beginPath(); x.ellipse(40, 42, 22, 17, 0, 0, 7); x.fill();
      blob(x, 24, 38, 15, '#729e4a', '#486b2c');
      blob(x, 42, 36, 15, '#78a54e', '#4c7030');
      blob(x, 32, 24, 17, '#84b258', '#517833');
      blob(x, 31, 33, 14, '#7dab52', '#4f7531');
    });
    PROPS.pine = mk(64, 64, (x) => {
      x.fillStyle = 'rgba(48,30,14,.25)'; x.beginPath(); x.ellipse(38, 39, 20, 16, 0, 0, 7); x.fill();
      for (const [r, c1, c2] of [[21, '#4f7d3c', '#2e5222'], [15, '#5e8f48', '#386129'], [9, '#72a558', '#447232']]) {
        x.fillStyle = c2; x.beginPath();
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, rr = i % 2 ? r * .76 : r; x[i ? 'lineTo' : 'moveTo'](30 + Math.cos(a) * rr, 30 + Math.sin(a) * rr); }
        x.closePath(); x.fill();
        blob(x, 29, 29, r * .72, c1, c2);
      }
    });
    PROPS.rock = mk(52, 44, (x) => {
      x.fillStyle = 'rgba(48,30,14,.24)'; x.beginPath(); x.ellipse(29, 27, 17, 11, 0, 0, 7); x.fill();
      blob(x, 21, 22, 12, '#cbb899', '#8f7d63');
      blob(x, 33, 25, 8, '#bfa989', '#827058');
    });
    PROPS.sandbag = mk(56, 42, (x) => {
      x.fillStyle = 'rgba(48,30,14,.24)'; x.beginPath(); x.ellipse(31, 26, 21, 12, 0, 0, 7); x.fill();
      const bag = (bx, by) => {
        x.fillStyle = '#a38d62'; x.beginPath(); x.ellipse(bx, by + 2, 11, 6, 0, 0, 7); x.fill();
        x.fillStyle = '#d6c196'; x.beginPath(); x.ellipse(bx, by, 10.5, 5.5, 0, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,250,235,.32)'; x.beginPath(); x.ellipse(bx - 2, by - 1.5, 6, 2.2, 0, 0, 7); x.fill();
      };
      bag(19, 22); bag(35, 22); bag(27, 16);
    });
    PROPS.tuft = mk(36, 32, (x) => {
      x.fillStyle = 'rgba(48,30,14,.18)'; x.beginPath(); x.ellipse(20, 21, 10, 5, 0, 0, 7); x.fill();
      for (const [dx, ang] of [[-5, -.4], [0, 0], [5, .4]]) {
        x.save(); x.translate(18 + dx, 20); x.rotate(ang);
        x.fillStyle = '#5c8a3b'; x.beginPath(); x.ellipse(0, -5, 3, 7, 0, 0, 7); x.fill();
        x.restore();
      }
    });
    // Cached mini clay-soldier stamp for Stage 4 Army (replaces 160 flat green dots!)
    PROPS.mini = mk(22, 24, (x) => {
      x.fillStyle = 'rgba(42,27,12,.26)'; x.beginPath(); x.ellipse(13, 18, 6.5, 3.8, 0, 0, 7); x.fill();
      x.fillStyle = '#b99c6e'; x.beginPath(); x.roundRect(6, 11, 10, 6, 3); x.fill(); // backpack
      blob(x, 11, 9, 6.8, '#8ab058', '#4b6829'); // matte olive helmet
      x.fillStyle = 'rgba(255,250,232,.38)'; x.beginPath(); x.arc(9, 7, 2.2, 0, 7); x.fill();
    });
    // Cached Beta Mixed-Army silhouettes (Tanks, Rocket Squads, Bikes, Jeeps) for 60fps Zoom-Out Rally!
    PROPS.miniRocket = mk(24, 24, (x) => {
      x.fillStyle = 'rgba(42,27,12,.26)'; x.beginPath(); x.ellipse(13, 18, 7, 4, 0, 0, 7); x.fill();
      x.fillStyle = '#5c4b3a'; x.fillRect(15, 2, 4, 16);
      x.fillStyle = '#d9543c'; x.beginPath(); x.arc(17, 2, 2.6, 0, 7); x.fill();
      blob(x, 10, 10, 6.8, '#c96842', '#7d341c');
    });
    PROPS.miniTank = mk(34, 38, (x) => {
      x.fillStyle = 'rgba(42,27,12,.28)'; x.beginPath(); x.ellipse(19, 25, 13, 10, 0, 0, 7); x.fill();
      x.fillStyle = '#3f4538'; x.beginPath(); x.roundRect(5, 10, 5, 22, 2); x.roundRect(24, 10, 5, 22, 2); x.fill();
      x.fillStyle = '#6c8744'; x.beginPath(); x.roundRect(8, 11, 18, 20, 5); x.fill();
      x.fillStyle = '#4e632f'; x.fillRect(15, 2, 4, 14);
      blob(x, 17, 20, 7, '#89a858', '#526b30');
    });
    PROPS.miniBike = mk(20, 26, (x) => {
      x.fillStyle = 'rgba(42,27,12,.25)'; x.beginPath(); x.ellipse(11, 18, 6, 8, 0, 0, 7); x.fill();
      x.fillStyle = '#3c362e'; x.fillRect(8, 4, 4, 18);
      x.fillStyle = '#d99828'; x.beginPath(); x.roundRect(5, 8, 10, 11, 4); x.fill();
      blob(x, 10, 12, 4.5, '#f0c458', '#9e6816');
    });
    PROPS.miniJeep = mk(28, 32, (x) => {
      x.fillStyle = 'rgba(42,27,12,.26)'; x.beginPath(); x.ellipse(15, 20, 10, 9, 0, 0, 7); x.fill();
      x.fillStyle = '#3b3732'; x.fillRect(4, 7, 4, 7); x.fillRect(20, 7, 4, 7); x.fillRect(4, 19, 4, 7); x.fillRect(20, 19, 4, 7);
      x.fillStyle = '#6b9450'; x.beginPath(); x.roundRect(7, 6, 14, 21, 5); x.fill();
      x.fillStyle = '#c8e0f0'; x.fillRect(9, 10, 10, 4);
    });
  }
  makePropStamps();

  // Cached per-stage studio lighting + tabletop vignette overlays
  const LIGHTS = {};
  function stageLight(st) {
    const key = st + '_' + Math.round(H);
    if (LIGHTS[key]) return LIGHTS[key];
    const c = document.createElement('canvas'); c.width = W; c.height = Math.round(H);
    const x = c.getContext('2d');
    const tints = [
      ['rgba(255,246,214,.14)', 'rgba(62,42,18,.22)'], // Outskirts: crisp morning studio
      ['rgba(218,248,210,.12)', 'rgba(28,46,24,.24)'], // Pine Road: lush woodland daylight
      ['rgba(255,204,140,.16)', 'rgba(72,38,14,.26)'], // Badlands: warm terracotta afternoon
      ['rgba(255,196,138,.18)', 'rgba(64,28,16,.28)'], // Fortress: golden-hour siege
    ][st % 4];
    const sun = x.createRadialGradient(W * 0.14, H * 0.12, 20, W * 0.14, H * 0.12, H * 0.78);
    sun.addColorStop(0, tints[0]); sun.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = sun; x.fillRect(0, 0, W, H);
    const vig = x.createRadialGradient(W / 2, H * 0.52, W * 0.34, W / 2, H * 0.52, H * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, tints[1]);
    x.fillStyle = vig; x.fillRect(0, 0, W, H);
    return (LIGHTS[key] = c);
  }

  function bar3(ctx, im, x, cy, w, h) {
    const iw = im.naturalWidth, ih = im.naturalHeight, cap = Math.round(iw * .2), dc = cap * h / ih, y = cy - h / 2;
    ctx.drawImage(im, 0, 0, cap, ih, x, y, dc, h);
    ctx.drawImage(im, cap, 0, iw - 2 * cap, ih, x + dc, y, w - 2 * dc, h);
    ctx.drawImage(im, iw - cap, 0, cap, ih, x + w - dc, y, dc, h);
  }
  // Per-stage clay tile sets (tiles_s1..s4): road A/B, left edge (verge | lip | road from ~33%), verge.
  const EDGE_CACHE = {};
  function edgeStrip(n) { // verge + lip part of the edge tile, fading out into the road so it blends with the road tiles
    if (EDGE_CACHE[n]) return EDGE_CACHE[n];
    const im = SPR['t' + n + '_edge'], S = im.naturalWidth, cw = Math.round(S * 0.48);
    const c = document.createElement('canvas'); c.width = cw; c.height = S;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, cw, S, 0, 0, cw, S);
    x.globalCompositeOperation = 'destination-in';
    const gr = x.createLinearGradient(0, 0, cw, 0); gr.addColorStop(0, '#000'); gr.addColorStop(0.76, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, cw, S);
    return (EDGE_CACHE[n] = c);
  }
  const tileSet = () => { const n = (stageIdx() % 4) + 1; return sprOk('t' + n + '_roada') && sprOk('t' + n + '_roadb') && sprOk('t' + n + '_edge') && sprOk('t' + n + '_verge') ? n : 0; };
  function drawGroundSet(ctx, g, n) {
    const TG = 192, sc = g.scroll || 0, goff = Math.floor(sc % TG), row0 = Math.floor(sc / TG);
    const verge = SPR['t' + n + '_verge'], ra = SPR['t' + n + '_roada'], rb = SPR['t' + n + '_roadb'];
    const RL = 24, RR = W - 24; // road edges (gameplay uses the full width; the verge is a border)
    const zoomed = g.beta && g.camZoom < 0.99;
    const yStart = zoomed ? -TG * 2 + goff : -TG + goff, yEnd = zoomed ? H + TG * 2 : H + 2;
    for (let j = zoomed ? -1 : 0, y = yStart; y < yEnd; y += TG, j++) {
      const wr = j - row0; // world row index, stable while scrolling
      if (zoomed) {
        ctx.drawImage(verge, -TG * 2 + RL + 40, y, TG, TG + 1);
        ctx.drawImage(verge, RR - 40 + TG, y, TG, TG + 1);
      }
      ctx.drawImage(verge, -TG + RL + 40, y, TG, TG + 1);
      ctx.drawImage(verge, RR - 40, y, TG, TG + 1);
      for (let i = 0, x = RL; x < RR; x += TG, i++) {
        const h = ((wr * 73856093) ^ (i * 19349663)) >>> 0;
        const img = h % 3 === 0 ? rb : ra;
        const dw = Math.min(TG, RR - x);
        // 9-arg source crop avoids horizontally squishing the 108px right-most road column!
        const sw = Math.round(img.naturalWidth * (dw / TG));
        ctx.drawImage(img, 0, 0, sw, img.naturalHeight, x, y, dw + 1, TG + 1);
      }
    }
    // Edges: the lip sits where the road starts (33% into the tile); the right side is mirrored
    const es = edgeStrip(n), ew = TG * es.width / es.height, lip = TG * 0.33;
    for (let y = yStart; y < yEnd; y += TG) {
      ctx.drawImage(es, RL - lip, y, ew, TG + 1);
      ctx.save(); ctx.translate(RR + lip, 0); ctx.scale(-1, 1); ctx.drawImage(es, 0, y, ew, TG + 1); ctx.restore();
    }
    // Road decor (ruts, puddles, cracks) scrolls with the ground
    for (const d of g.roadDecor || []) if (sprOk(d.k)) { ctx.globalAlpha = d.a; sprW(ctx, d.k, d.x, d.y, d.w); }
    ctx.globalAlpha = 1;
    if (n !== 4) { // chalky centre dashes (not on cobbles)
      ctx.fillStyle = 'rgba(255,246,220,.2)';
      for (let y = -80 + g.stripes; y < yEnd; y += 80) { E.roundRect(W / 2 - 3, y, 6, 32, 3); ctx.fill(); }
    }
  }
  function drawGround(ctx, g) {
    const tsN = tileSet(); if (tsN) { drawGroundSet(ctx, g, tsN); return; }
    const TH = 360, off = Math.floor(g.scroll || 0), st = stageIdx();
    const road = SPR[st === 2 ? 'tile_dirt' : 'tile_road'];
    const TG = 192, goff = Math.floor((g.scroll || 0) % TG);
    for (let y = -TG + goff; y < H + 2; y += TG) {
      ctx.drawImage(SPR.tile_grass, 0, y, TG, TG + 1);
      ctx.drawImage(SPR.tile_grass, W - TG, y, TG, TG + 1);
    }
    // Single wide clay road strip with 1px integer overlap to eliminate subpixel horizontal seams
    for (let y = -TH + off; y < H + 2; y += TH) {
      ctx.drawImage(road, 24, y, W - 48, TH + 1);
    }
    for (let y = -TG + goff; y < H + 2; y += TG) {
      ctx.drawImage(SPR.tile_edge, 64, 0, 192, 256, W - 24 - TG * .22, y, TG * .72, TG + 1);
      ctx.save(); ctx.translate(24 + TG * .22, 0); ctx.scale(-1, 1); ctx.drawImage(SPR.tile_edge, 64, 0, 192, 256, 0, y, TG * .72, TG + 1); ctx.restore();
    }
    // Subtle chalky clay road center dashes
    ctx.fillStyle = 'rgba(255,246,220,.26)';
    for (let y = -80 + g.stripes; y < H; y += 80) { E.roundRect(W / 2 - 3, y, 6, 32, 3); ctx.fill(); }
  }
  function drawDecals(ctx, g) {
    for (const d of g.decals) {
      if (d.kind === 'crater' && sprOk('dec_crater')) {
        ctx.globalAlpha = 0.8; sprW(ctx, 'dec_crater', d.x, d.y, d.r * 2.3); ctx.globalAlpha = 1;
      } else if (d.kind === 'crater') {
        ctx.fillStyle = 'rgba(246,232,202,.32)';
        ctx.beginPath(); ctx.ellipse(d.x + 2.5, d.y + 3, d.r * 1.08, d.r * 0.78, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(72,48,24,.34)';
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 0.88, d.r * 0.62, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(42,26,12,.26)';
        ctx.beginPath(); ctx.ellipse(d.x - 1.5, d.y - 1.5, d.r * 0.56, d.r * 0.38, 0, 0, 7); ctx.fill();
      } else if (d.kind === 'tread') {
        ctx.fillStyle = 'rgba(78,56,30,.15)';
        ctx.fillRect(d.x - d.r, d.y - 3, 7, 5);
        ctx.fillRect(d.x + d.r - 7, d.y - 3, 7, 5);
      } else if (d.kind === 'splat') {
        ctx.globalAlpha = 0.42; ctx.fillStyle = d.col;
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.7, 0.3, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  function rotorBlur(ctx, r, big) {
    const a = (performance.now() / (big ? 28 : 34)) % 6.283;
    // Subtle translucent motion-blur sweep (no loud pale outer ring!)
    const dg = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    dg.addColorStop(0, 'rgba(35,34,30,.04)');
    dg.addColorStop(0.75, 'rgba(42,40,36,.09)');
    dg.addColorStop(1, 'rgba(42,40,36,0)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();

    // Soft sweeping motion-blur arcs trailing the tips
    ctx.strokeStyle = 'rgba(70,68,62,.20)'; ctx.lineWidth = big ? 3.5 : 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.88, a - 0.55, a); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.88, a + Math.PI - 0.55, a + Math.PI); ctx.stroke();

    // 4 crisp fast-spinning tapered matte-clay rotor blades + motion-blur ghosts
    const bw = big ? 9 : 6.5;
    for (let g = 1; g >= 0; g--) {
      ctx.save(); ctx.rotate(a - g * 0.22);
      ctx.globalAlpha = g ? 0.24 : 0.92;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#383a39';
        E.roundRect(-bw / 2, -r, bw, r, bw / 2); ctx.fill();
        if (!g) {
          ctx.fillStyle = '#686b66';
          ctx.fillRect(-bw * 0.24, -r + 5, bw * 0.45, r - 10);
          ctx.fillStyle = '#e5b83c'; // yellow safety tip stripe
          ctx.fillRect(-bw * 0.42, -r + 3, bw * 0.84, big ? 7 : 5);
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Sculpted 3D matte-clay central rotor hub cap
    const hr = big ? 13 : 8.5;
    ctx.fillStyle = '#2e2d28'; ctx.beginPath(); ctx.arc(0, 0, hr, 0, 7); ctx.fill();
    ctx.fillStyle = '#5c5a52'; ctx.beginPath(); ctx.arc(-1, -1.5, hr * 0.78, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,252,240,.42)'; ctx.beginPath(); ctx.arc(-hr * 0.28, -hr * 0.3, hr * 0.32, 0, 7); ctx.fill();
  }
  function drawClayGunOverlay(ctx, gun, veh) {
    if (gun < 2 || veh >= 3) return;
    const y0 = -24;
    if (gun === 2) { // Minigun rotary barrel
      ctx.fillStyle = '#4e544b'; E.roundRect(-8, y0 - 20, 16, 22, 4); ctx.fill();
      ctx.fillStyle = '#7b8276'; for (const bx of [-5, 0, 5]) ctx.fillRect(bx - 1.5, y0 - 22, 3, 20);
      ctx.fillStyle = '#d9a43b'; ctx.fillRect(-8, y0 - 8, 16, 4);
    } else if (gun === 3) { // Plasma clay coil
      ctx.fillStyle = '#4d5c66'; E.roundRect(-7, y0 - 24, 14, 24, 5); ctx.fill();
      ctx.fillStyle = '#7df9ff'; E.roundRect(-4, y0 - 21, 8, 16, 3); ctx.fill();
      ctx.fillStyle = '#e5ffff'; ctx.fillRect(-2, y0 - 20, 4, 14);
    } else { // Twin clay rocket pod
      ctx.fillStyle = '#5a6e3e'; E.roundRect(-12, y0 - 22, 24, 22, 6); ctx.fill();
      ctx.fillStyle = '#d95338'; ctx.beginPath(); ctx.arc(-5, y0 - 22, 4.5, 0, 7); ctx.arc(5, y0 - 22, 4.5, 0, 7); ctx.fill();
    }
  }

  // ---------- draw ----------
  function drawHero(ctx, x, y, s, gun, veh, turAng, tilt, recoil, turRec) {
    s = s || 1; gun = gun === undefined ? (G ? G.gun : 0) : gun; veh = veh === undefined ? (G ? G.veh : 0) : veh;
    turAng = turAng === undefined ? (G ? G.hero.turAng : -Math.PI / 2) : turAng;
    tilt = tilt || 0; recoil = recoil || 0; turRec = turRec || 0;
    const stepT = Math.floor(E.t * 12) / 12;
    const waddle = veh === 0 ? Math.sin(stepT * 14) * 0.06 : 0;
    const bob = veh === 4 ? Math.sin(stepT * 6) * 3 : 0;

    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    clayShadow(ctx, 0, 14, veh === 0 ? 15 : veh === 1 ? 16 : 29, veh === 0 ? 7 : 12, veh === 4);
    ctx.translate(0, bob + recoil * 3);
    ctx.rotate(tilt + waddle);

    const fr8 = Math.floor(E.t * 8) & 3;
    let soldier = ['pistol_', 'smg_', 'mini_', 'plasma_', 'rocket_'][Math.min(4, gun)] + fr8;
    const gunSpr = gun >= 2 && sprOk(soldier);
    if (!sprOk(soldier)) soldier = (gun === 0 ? 'pistol_' : 'smg_') + fr8;
    const ride = ['', 'bike_n', 'jeep_n', 'tank_hull', 'heli_n'][veh];
    if (sprOk(soldier) && (!ride || sprOk(ride))) {
      if (!gunSpr) drawClayGunOverlay(ctx, gun, veh);
      if (veh === 1) spr(ctx, 'bike_n', 0, -2, 66);
      else if (veh === 2) {
        spr(ctx, 'jeep_n', 0, 0, 80);
        // Sculpted matte-clay driver in the left driver's seat gripping the steering wheel!
        ctx.fillStyle = '#5c7538'; E.roundRect(-17, -6, 15, 11, 5); ctx.fill(); // shoulders
        ctx.strokeStyle = '#6c8744'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-14, -12); ctx.moveTo(-5, -4); ctx.lineTo(-6, -12); ctx.stroke(); // arms on wheel
        ctx.fillStyle = '#4b632c'; ctx.beginPath(); ctx.arc(-10, -2, 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#7ea34c'; ctx.beginPath(); ctx.arc(-10.5, -3, 6.5, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,232,.36)'; ctx.beginPath(); ctx.arc(-12.5, -5, 2.4, 0, 7); ctx.fill();
        // Gunner riding in the right passenger seat
        spr(ctx, soldier, 9, 4, 32);
      }
      else if (veh === 3 && sprOk('tank_hull') && sprOk('tank_turret')) {
        spr(ctx, 'tank_hull', 0, 0, 90);
        // Rotating clay turret pivoting cleanly on the hull turret ring!
        ctx.save(); ctx.translate(0, -2); ctx.rotate(turAng + Math.PI / 2);
        const im = SPR.tank_turret, th = 82, tw = th * im.naturalWidth / im.naturalHeight;
        ctx.drawImage(im, -tw / 2, -th * 0.69 + turRec * 4, tw, th);
        ctx.restore();
      } else if (veh === 3) {
        spr(ctx, 'tank_n', 0, -8, 92);
      } else if (veh === 4) {
        spr(ctx, sprOk('heli_n_body') ? 'heli_n_body' : 'heli_n', 0, 0, 104);
        // Spinning tail-rotor blur + true spinning 4-blade main rotor centered right on the mast!
        ctx.fillStyle = 'rgba(45,44,40,.32)';
        ctx.beginPath(); ctx.ellipse(-5, 36, 3, 10 + Math.sin(E.t * 42) * 2.5, 0, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(0, -31); rotorBlur(ctx, 48, false); ctx.restore();
      } else {
        spr(ctx, soldier, 0, gunSpr ? -6 : -4, gunSpr ? 60 : 54);
      }
      ctx.restore(); return;
    }
    // Fallback vector shapes while sprites decode
    ctx.fillStyle = '#5f7d3a'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawGate(ctx, r, side, splitX) {
    const o = r[side];
    const x = side === 'L' ? 24 : splitX + 6;
    const w = (side === 'L' ? splitX - 30 : W - splitX - 30);
    const baseY = r.y + 22; // where the clay arch feet plant onto the sandy road
    const archH = 82;
    const topY = baseY - archH;
    const cx = x + w / 2;

    if (!o) {
      ctx.globalAlpha = r.used ? .14 : .42; ctx.setLineDash([8, 8]); ctx.strokeStyle = '#6b5332'; ctx.lineWidth = 2.5;
      E.roundRect(x + 8, r.y - 26, w - 16, 52, 14); ctx.stroke(); ctx.setLineDash([]);
      E.text('OPEN LANE', cx, r.y, 14, '#5c4628'); ctx.globalAlpha = 1; return;
    }

    // Breach Gate (always paired: sealed clay/timber barricade arch — bust through or lose HP!)
    if (o.breach) {
      const sc = 1 + Math.max(0, o.bump) * 1.1;
      const lx = x + 14, rx = x + w - 14, curveR = Math.min(44, (rx - lx) * 0.34);
      const pal = o.broken
        ? { dark: '#5e564a', main: '#8c8375', hi: '#b5ac9c', wall: 'rgba(0,0,0,0)', txtOut: '#2d4a1e' }
        : o.heavy
        ? { dark: '#6e2e18', main: '#b85a32', hi: '#e89668', wall: '#8f4726', txtOut: '#4d1b0b' }
        : { dark: '#594b3a', main: '#8c785f', hi: '#bfab90', wall: '#9e7d54', txtOut: '#3b2c1a' };
      const archPath = () => {
        ctx.beginPath();
        ctx.moveTo(lx, baseY - 4); ctx.lineTo(lx, topY + curveR);
        ctx.quadraticCurveTo(lx, topY, lx + curveR, topY);
        ctx.lineTo(rx - curveR, topY);
        ctx.quadraticCurveTo(rx, topY, rx, topY + curveR);
        ctx.lineTo(rx, baseY - 4);
      };
      ctx.save();
      ctx.translate(cx, baseY); ctx.scale(sc, 2 - sc); ctx.translate(-cx, -baseY);
      ctx.globalAlpha = r.used ? .38 : 1;
      // Ground shadow
      ctx.fillStyle = 'rgba(48,30,14,.28)';
      ctx.beginPath(); ctx.ellipse(lx + 7, baseY + 5, 19, 8, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(rx + 7, baseY + 5, 19, 8, 0, 0, 7); ctx.fill();
      if (!o.broken) {
        ctx.fillStyle = 'rgba(48,30,14,.18)';
        E.roundRect(lx + 6, baseY - 2, rx - lx, 12, 5); ctx.fill();
        // Sealed timber/clay wall inside the arch + progressive damage cracks
        ctx.save(); archPath(); ctx.closePath(); ctx.clip();
        ctx.fillStyle = pal.wall; ctx.fillRect(lx, topY, rx - lx, archH);
        // Horizontal sculpted planks / clay masonry seams
        ctx.strokeStyle = 'rgba(45,26,12,.38)'; ctx.lineWidth = 3;
        for (let py = topY + 18; py < baseY; py += 16) { ctx.beginPath(); ctx.moveTo(lx, py); ctx.lineTo(rx, py); ctx.stroke(); }
        // Diagonal timber cross-brace
        ctx.strokeStyle = o.heavy ? '#d49a38' : '#6e5232'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(lx + 16, baseY - 8); ctx.lineTo(rx - 16, topY + 14); ctx.moveTo(rx - 16, baseY - 8); ctx.lineTo(lx + 16, topY + 14); ctx.stroke();
        // Cracks appear as HP drops
        const frac = o.hp / o.max;
        if (frac < 0.7) {
          ctx.strokeStyle = '#2d1c0e'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx - 18, topY + 14); ctx.lineTo(cx - 4, topY + 40); ctx.lineTo(cx - 14, baseY - 12); ctx.stroke();
        }
        if (frac < 0.4) {
          ctx.beginPath(); ctx.moveTo(cx + 22, topY + 16); ctx.lineTo(cx + 6, topY + 46); ctx.lineTo(cx + 24, baseY - 10); ctx.stroke();
        }
        // HP progress bar along base
        ctx.fillStyle = 'rgba(30,18,8,.55)'; ctx.fillRect(lx + 8, baseY - 12, rx - lx - 16, 7);
        ctx.fillStyle = o.heavy ? '#f2c844' : '#ff8a5c'; ctx.fillRect(lx + 8, baseY - 12, (rx - lx - 16) * Math.max(0, frac), 7);
        ctx.restore();
      }
      // Sculpted clay arch frame + feet
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      archPath(); ctx.strokeStyle = pal.dark; ctx.lineWidth = 20; ctx.stroke();
      ctx.save(); ctx.translate(-1, -2); archPath(); ctx.strokeStyle = pal.main; ctx.lineWidth = 15; ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(-2.5, -4); archPath(); ctx.strokeStyle = pal.hi; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
      for (const fx of [lx, rx]) E.clayRect(fx - 14, baseY - 11, 28, 15, 7, pal.main, pal.dark, pal.hi, false);
      // Crown tag + HP / CLEAR label
      const tag = o.broken ? 'CLEAR' : o.heavy ? 'VAULT ★' : 'BREACH';
      const lblW = 90;
      E.clayRect(cx - lblW / 2, topY - 13, lblW, 22, 10, o.broken ? '#6b9440' : o.heavy ? '#d99c28' : '#b85038', pal.dark, pal.hi, false);
      E.text(tag, cx, topY - 2, 11.5, '#fffdf5', 'center', 900);
      if (o.broken) {
        E.textOutline('OPEN!', cx, baseY - archH * 0.44, 24, '#c7ff85', '#2a4514');
      } else {
        E.textOutline(Math.ceil(o.hp) + '', cx, baseY - archH * 0.48, 30, '#fffdf5', pal.txtOut);
        E.textOutline('−' + Math.round(o.dmg * (1 + G.stage * 0.25)) + ' HP IF HIT', cx, baseY - 20, 10.5, '#ffd9c2', '#4a1b10');
      }
      ctx.restore(); ctx.globalAlpha = 1; return;
    }

    const K = KINDS[o.kind], good = K.good(o.v), neutral = KINDS[o.kind].mul ? Math.abs(o.v - 1) < .001 : o.v === 0;
    const atCap = !r.used && good && capOf(o.kind);
    const sc = 1 + Math.max(0, o.bump) * 1.1;
    const flexX = r.flex && r.side === side ? Math.sin(r.flex * Math.PI) * 0.08 : 0;

    // Color palettes matching the sculpted matte-clay arches in docs/cover.jpg
    const pal = r.used
      ? { dark: '#66615a', main: '#969088', hi: '#bcb6ad', pane: 'rgba(130,126,120,.14)', txtOut: '#47433e' }
      : atCap
      ? { dark: '#9e7312', main: '#e8b838', hi: '#ffe382', pane: 'rgba(242,196,66,.36)', txtOut: '#6b4908' }
      : neutral
      ? { dark: '#546175', main: '#8293ad', hi: '#b5c3d6', pane: 'rgba(130,150,175,.32)', txtOut: '#354052' }
      : good
      ? { dark: '#235a96', main: '#3d8ed9', hi: '#82c4f8', pane: 'rgba(65,160,242,.40)', txtOut: '#1c4878' }
      : { dark: '#942c22', main: '#dc503f', hi: '#f48d7e', pane: 'rgba(232,84,68,.40)', txtOut: '#6e1e16' };

    const lx = x + 14, rx = x + w - 14;
    const curveR = Math.min(44, (rx - lx) * 0.34);
    const archPath = () => {
      ctx.beginPath();
      ctx.moveTo(lx, baseY - 4);
      ctx.lineTo(lx, topY + curveR);
      ctx.quadraticCurveTo(lx, topY, lx + curveR, topY);
      ctx.lineTo(rx - curveR, topY);
      ctx.quadraticCurveTo(rx, topY, rx, topY + curveR);
      ctx.lineTo(rx, baseY - 4);
    };

    ctx.save();
    ctx.translate(cx, baseY); ctx.scale(sc + flexX, sc - flexX * 0.5); ctx.translate(-cx, -baseY);
    ctx.globalAlpha = r.used ? (r.side === side ? .42 : .32) : 1;

    // 1. Directional cast shadow on the clay road beneath both pedestal feet & arch
    ctx.fillStyle = 'rgba(48,30,14,.25)';
    ctx.beginPath(); ctx.ellipse(lx + 7, baseY + 5, 19, 8, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(rx + 7, baseY + 5, 19, 8, 0, 0, 7); ctx.fill();
    if (!r.used) {
      ctx.fillStyle = 'rgba(48,30,14,.11)';
      E.roundRect(lx + 8, baseY - 2, rx - lx, 11, 5); ctx.fill();
    }

    // 2. Frosted translucent tinted glass pane inside the clay arch (just like docs/cover.jpg!)
    if (!r.used) {
      ctx.save();
      archPath(); ctx.closePath();
      const pg = ctx.createLinearGradient(0, topY, 0, baseY);
      pg.addColorStop(0, pal.pane); pg.addColorStop(1, pal.pane.replace(/[\d.]+\)$/, '0.24)'));
      ctx.fillStyle = pg; ctx.fill();
      ctx.clip();
      // Diagonal studio reflection bands across the translucent pane
      ctx.fillStyle = 'rgba(255,253,245,.22)';
      ctx.beginPath(); ctx.moveTo(lx + 24, topY); ctx.lineTo(lx + 62, topY); ctx.lineTo(lx + 28, baseY); ctx.lineTo(lx - 10, baseY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,253,245,.12)';
      ctx.beginPath(); ctx.moveTo(lx + 74, topY); ctx.lineTo(lx + 90, topY); ctx.lineTo(lx + 56, baseY); ctx.lineTo(lx + 40, baseY); ctx.closePath(); ctx.fill();
      // Charge progress glow along bottom threshold of pane
      if (o.v < o.cap) {
        const gateMult = (1 + 0.25 * (G.build.passives.gates || 0)) * (1 + 0.10 * (E.meta.up.gate || 0)) * (G.relics.gate2x ? 2 : 1);
        const per = Math.max(1, Math.round(o.per / gateMult));
        ctx.fillStyle = 'rgba(42,27,12,.38)'; ctx.fillRect(lx + 6, baseY - 12, rx - lx - 12, 7);
        ctx.fillStyle = '#ffe66d'; ctx.fillRect(lx + 6, baseY - 12, (rx - lx - 12) * Math.min(1, o.hits / per), 7);
      }
      // Hit feedback: the pane flashes and a ripple spreads from where the shot landed
      if (o.hitT > 0) { archPath(); ctx.closePath(); ctx.fillStyle = 'rgba(255,252,235,' + (0.32 * o.hitT / 0.07).toFixed(3) + ')'; ctx.fill(); }
      if (o.ringT > 0 && o.hx !== undefined) {
        const k = 1 - o.ringT / 0.22;
        ctx.strokeStyle = 'rgba(255,255,245,' + (0.75 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 3 - k * 2;
        ctx.beginPath(); ctx.ellipse(o.hx, o.hy, 6 + k * 22, 4 + k * 14, 0, 0, 7); ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Sculpted tubular matte-clay arch frame (3-pass shading: base shadow, clay body, top-left highlight)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    archPath(); ctx.strokeStyle = pal.dark; ctx.lineWidth = 20; ctx.stroke();
    ctx.save(); ctx.translate(-1, -2); archPath(); ctx.strokeStyle = pal.main; ctx.lineWidth = 15; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(-2.5, -4); archPath(); ctx.strokeStyle = pal.hi; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();

    // 4. Chunky sculpted clay pedestal feet anchored on the road
    for (const fx of [lx, rx]) {
      E.clayRect(fx - 14, baseY - 11, 28, 15, 7, pal.main, pal.dark, pal.hi, false);
    }

    // 5. Sculpted matte-clay label pill on the crown of the arch + bold 3D value in the pane
    const lblW = Math.min(w - 36, Math.max(78, K.name.length * 9 + 24));
    E.clayRect(cx - lblW / 2, topY - 13, lblW, 22, 10, pal.main, pal.dark, pal.hi, false);
    E.text(K.name, cx, topY - 2, 11.5, '#fffdf5', 'center', 900);
    const bf = (G.beta && !G.rallied && K.betaRec && o.v > 0) ? bestFitBatch(K.betaRec, o.v) : null;
    const willMerge = !!(bf && bf.k > 0 && bf.sim.merges > 0);
    const slotsFull = !!(G.beta && !G.rallied && K.betaRec && o.v > 0 && bf && bf.k === 0);
    if (willMerge && !r.used) {
      const mp = 1 + Math.sin(E.t * 10) * 0.06;
      const stTxt = '★'.repeat(Math.max(1, bf.sim.topStar)) + ' MERGE!';
      const mw = Math.max(66, stTxt.length * 7.5 + 14);
      ctx.save(); ctx.translate(rx - mw * 0.48, topY - 21); ctx.scale(mp, mp);
      E.clayRect(-mw / 2, -9, mw, 18, 7, '#f2c844', '#9e7312', null, false);
      E.text(stTxt, 0, 1, 9.5, '#3d2804', 'center', 900);
      ctx.restore();
    } else if (slotsFull && !r.used) {
      E.clayRect(rx - 40, topY - 22, 40, 17, 6, '#b8a88c', '#7c6e54', null, false);
      E.text('FULL', rx - 20, topY - 13, 9.5, '#3b2e1a', 'center', 900);
    } else if (atCap) {
      E.clayRect(cx + lblW / 2 - 10, topY - 22, 54, 17, 6, '#f2c844', '#9e7312', null, false);
      E.text('AT CAP', cx + lblW / 2 + 17, topY - 13, 9.5, '#3d2804', 'center', 900);
    } else if (!r.used && o.v >= o.cap) {
      E.clayRect(rx - 36, topY - 10, 36, 17, 6, '#f2c844', '#9e7312', null, false);
      E.text('MAX', rx - 18, topY - 1, 9.5, '#3d2804', 'center', 900);
    }

    if (r.grow && !r.used) { // GROW row tag
      E.clayRect(cx - 36, baseY + 6, 72, 16, 7, '#f2e6ce', '#a8946c', null, false);
      E.text('◀ GROWS ▶', cx, baseY + 14, 9, '#5a4320', 'center', 900);
    }
    // Bold cream-white sculpted value floating inside the frosted pane
    E.textOutline(K.fmt(o.v), cx + 1.5, baseY - archH * 0.44 + 2.5, 34, pal.txtOut, pal.txtOut);
    E.textOutline(K.fmt(o.v), cx, baseY - archH * 0.44, 34, o.flipped > 0 ? '#fff29c' : '#fffdf5', pal.txtOut);

    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawBoss(ctx, bs) {
    if (bs.dead) return;
    const dying = G.won && G.winT < 1.05;
    const jx = dying ? E.rr(-7, 7) : 0, jy = dying ? E.rr(-5, 5) : 0;
    const X = bs.x - bs.w / 2 + jx, Y = bs.y - bs.h / 2 + jy;
    const sq = bs.hitT > 0 ? 1.03 : 1;
    ctx.save(); ctx.translate(bs.x + jx, bs.y + jy); ctx.scale(sq, 2 - sq); ctx.translate(-(bs.x + jx), -(bs.y + jy));
    const frac = Math.max(0, bs.hp / bs.max);
    if (bs.kind === 3 && sprOk('fort_0')) { // Gemini clay fortress, 3 damage stages
      clayShadow(ctx, bs.x, bs.y + bs.h * 0.5, bs.w * 0.49, 18, false);
      sprW(ctx, dmgKey('fort', frac), bs.x, bs.y - 24, 440);
      for (const tw of bs.towers) {
        const tx = bs.x + tw.ox, ty = bs.y + tw.oy;
        if (tw.dead) {  // knocked-out tower: dark rubble scar + drifting smoke
          ctx.fillStyle = 'rgba(60,30,22,.55)'; ctx.beginPath(); ctx.ellipse(tx, ty + 6, tw.r * 0.95, tw.r * 1.2, 0, 0, 7); ctx.fill();
          for (let q = 0; q < 3; q++) { const f = (E.t * 0.6 + q / 3) % 1; ctx.fillStyle = 'rgba(70,64,58,' + (0.45 * (1 - f)) + ')'; ctx.beginPath(); ctx.arc(tx + Math.sin(q * 2 + E.t) * 6, ty - 10 - f * 48, 9 + f * 14, 0, 7); ctx.fill(); }
        } else {
          if (tw.hitT > 0) { ctx.fillStyle = 'rgba(255,248,225,.3)'; ctx.beginPath(); ctx.ellipse(tx, ty, tw.r, tw.r * 1.4, 0, 0, 7); ctx.fill(); }
          ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(tx - 24, ty + 40, 48, 6);
          ctx.fillStyle = '#ffe159'; ctx.fillRect(tx - 24, ty + 40, 48 * Math.max(0, tw.hp / tw.max), 6);
        }
      }
      E.clayRect(bs.x - 84, Y - 46, 168, 26, 8, '#7a4524', '#4f2b14', null, false);
      E.text('FORTRESS GATE', bs.x, Y - 33, 13, '#ffe9b8');
    } else if (bs.kind === 3) { // Terracotta Clay Fortress Gate (echoing docs/cover.jpg)
      clayShadow(ctx, bs.x, bs.y + bs.h * 0.44, bs.w * 0.49, 20, false);
      // Warm terracotta brick main wall
      E.clayRect(X + 18, Y, bs.w - 36, bs.h, 12, '#c86048', '#8d3b29', 'rgba(255,220,190,.28)', false);
      const cols = ['#cf6850', '#bc553e', '#d6755a', '#b64f3a'];
      for (let r = 0; r < 6; r++) for (let c = 0; c < 12; c++) {
        ctx.fillStyle = cols[(r * 3 + c * 5) % 4];
        E.roundRect(X + 24 + c * ((bs.w - 48) / 12) + (r % 2) * 4, Y + 6 + r * ((bs.h - 12) / 6), (bs.w - 48) / 12 - 3, (bs.h - 12) / 6 - 3, 3); ctx.fill();
      }
      // Arched wooden gate door
      ctx.fillStyle = '#6c3e20'; E.roundRect(bs.x - 46, Y + 44, 92, bs.h - 44, 34); ctx.fill();
      ctx.fillStyle = '#8b532c'; E.roundRect(bs.x - 38, Y + 52, 76, bs.h - 52, 28); ctx.fill();
      ctx.fillStyle = '#4f2c14'; ctx.fillRect(bs.x - 2, Y + 54, 4, bs.h - 54);
      // Center keep battlement & fluttering red flag
      E.clayRect(bs.x - 62, Y - 24, 124, 34, 10, '#cf664d', '#8e3b28', 'rgba(255,225,195,.3)', false);
      ctx.fillStyle = '#5e3d24'; ctx.fillRect(bs.x - 2, Y - 64, 4, 42);
      ctx.fillStyle = '#d8453a'; ctx.beginPath(); ctx.moveTo(bs.x + 2, Y - 64); ctx.lineTo(bs.x + 34, Y - 56 + Math.sin(E.t * 8) * 3); ctx.lineTo(bs.x + 2, Y - 46); ctx.closePath(); ctx.fill();
      // 2 destructible terracotta flanking towers
      for (const tw of bs.towers) {
        const tx = bs.x + tw.ox, ty = bs.y + tw.oy;
        if (tw.dead) {
          ctx.fillStyle = '#7d3a2a'; ctx.beginPath(); ctx.arc(tx, ty + 10, tw.r * 0.72, 0, 7); ctx.fill();
          ctx.fillStyle = '#4a241a'; ctx.beginPath(); ctx.arc(tx, ty + 10, tw.r * 0.42, 0, 7); ctx.fill();
        } else {
          const ts = tw.hitT > 0 ? 1.09 : 1;
          ctx.save(); ctx.translate(tx, ty); ctx.scale(ts, 2 - ts);
          E.clayRect(-32, -52, 64, bs.h + 12, 16, '#d66c52', '#8f3c2a', 'rgba(255,228,200,.34)', false);
          for (let b = -24; b <= 16; b += 18) { E.clayRect(b, -62, 14, 14, 4, '#de775d', '#9c4330', null, false); }
          ctx.fillStyle = '#2d1a10'; E.roundRect(-14, -10, 28, 12, 5); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-22, 34, 44, 5);
          ctx.fillStyle = '#ffe159'; ctx.fillRect(-22, 34, 44 * Math.max(0, tw.hp / tw.max), 5);
          ctx.restore();
        }
      }
      E.clayRect(bs.x - 84, Y - 20, 168, 26, 8, '#7a4524', '#4f2b14', null, false);
      E.text('FORTRESS GATE', bs.x, Y - 7, 13, '#ffe9b8');
    } else if (bs.kind === 1) { // Gunship Boss — 3D hover bob, banking, rotor downwash rings, wing pods, & spinning clay rotor!
      const bob = Math.sin(bs.ph * 4.5) * 6;
      const hoverScale = 1 + Math.sin(bs.ph * 4.5) * 0.03;
      const shX = bs.x + jx + 22, shY = bs.y + jy + 62;
      // Expanding sandy rotor downwash rings on the road far below
      for (let ri = 0; ri < 2; ri++) {
        const rf = ((E.t * 1.4 + ri * 0.5) % 1);
        ctx.strokeStyle = 'rgba(245,232,198,' + ((1 - rf) * 0.34) + ')';
        ctx.lineWidth = 3.5 * (1 - rf) + 1;
        ctx.beginPath(); ctx.ellipse(shX, shY, 26 + rf * 66, 12 + rf * 28, 0, 0, 7); ctx.stroke();
      }
      // Deep soft altitude shadow far below the hovering gunship
      ctx.fillStyle = 'rgba(42,27,12,.19)';
      ctx.beginPath(); ctx.ellipse(shX, shY, 72 / hoverScale, 28 / hoverScale, bs.bank * 0.5, 0, 7); ctx.fill();

      ctx.save();
      ctx.translate(bs.x + jx, bs.y + jy + bob);
      ctx.rotate(bs.bank + (dying ? Math.sin(G.winT * 18) * 0.14 : 0));
      ctx.scale(hoverScale, hoverScale);

      if (sprOk('gunship_0')) {  // Gemini twin-rotor gunship, 3 damage stages, rotors baked in
        const gk = dmgKey('gunship', frac);
        if (sprOk(gk + '_body')) { // rotor-less body (tools/strip_rotors.py) + live spinning props on the wing pods
          spr(ctx, gk + '_body', 0, 6, 206);
          for (const [hx, hy, dir] of [[-65, -2.7, 1], [64.3, -2.6, -1]]) {
            ctx.save(); ctx.translate(hx, hy); ctx.scale(dir, 1); rotorBlur(ctx, 44, true); ctx.restore();
            ctx.fillStyle = '#b8403a'; ctx.beginPath(); ctx.arc(hx, hy, 7, 0, 7); ctx.fill();
            ctx.fillStyle = 'rgba(255,235,220,.45)'; ctx.beginPath(); ctx.arc(hx - 2, hy - 2, 2.6, 0, 7); ctx.fill();
          }
        } else {
          spr(ctx, gk, 0, 6, 206);
          ctx.globalAlpha = 0.5; ctx.save(); ctx.translate(-62, -40); rotorBlur(ctx, 48, false); ctx.restore(); ctx.save(); ctx.translate(62, -40); rotorBlur(ctx, 48, false); ctx.restore(); ctx.globalAlpha = 1;
        }
        if (bs.muzzleT > 0) for (const px of [-44, 44]) { ctx.fillStyle = '#ffe875'; ctx.beginPath(); ctx.arc(px, 46, 8, 0, 7); ctx.fill(); }
        if (bs.hp < bs.max / 2 && Math.floor(E.t * 10) % 2) { ctx.fillStyle = '#ffdf59'; ctx.beginPath(); ctx.arc(0, 30, 6, 0, 7); ctx.fill(); }
        ctx.restore();
      } else {
      // Sculpted matte-clay stub wings + twin rocket pods
      E.clayRect(-58, -4, 116, 18, 8, '#9e332c', '#631d18', 'rgba(255,215,200,.25)', false);
      for (const px of [-40, 40]) {
        E.clayRect(px - 10, -8, 20, 30, 7, '#4a4741', '#292723', 'rgba(255,250,235,.28)', false);
        ctx.fillStyle = bs.muzzleT > 0 ? '#ffe875' : '#e05038';
        ctx.beginPath(); ctx.arc(px, 21, bs.muzzleT > 0 ? 7 : 4.5, 0, 7); ctx.fill();
      }
      // Red-tinted clay helicopter fuselage (rotorless body so spinning blades have zero frozen ghost blades!)
      const rh = redTint('heli_s_body') || redTint('heli_s');
      if (rh) {
        const hh = 152, ww = hh * rh.width / rh.height;
        ctx.drawImage(rh, -ww / 2, -hh / 2, ww, hh);
      } else {
        E.clayRect(-48, -44, 96, 88, 28, '#c2433a', '#7c251f', 'rgba(255,215,205,.3)', false);
      }
      // Spinning tail-rotor blur at top of tail boom
      ctx.fillStyle = 'rgba(45,44,40,.35)';
      ctx.beginPath(); ctx.ellipse(10, -64, 4, 14 + Math.sin(E.t * 40) * 3, 0, 0, 7); ctx.fill();
      // Blinking warning beacon when below 50% HP
      if (bs.hp < bs.max / 2 && Math.floor(E.t * 10) % 2) {
        ctx.fillStyle = '#ffdf59'; ctx.beginPath(); ctx.arc(0, 14, 6, 0, 7); ctx.fill();
      }
      // Prominent fast-spinning 4-blade clay main rotor centered directly on the mast!
      ctx.translate(0, -14);
      rotorBlur(ctx, 84, true);
      ctx.restore();
      }
    } else if (bs.kind === 2 && sprOk('htank_0')) { // Gemini twin-barrel heavy tank, 3 damage stages (faces the player)
      clayShadow(ctx, bs.x, bs.y + 30, 80, 46, false);
      spr(ctx, dmgKey('htank', frac), bs.x, bs.y + 16, 192);
      if (bs.muzzleT > 0) for (const px of [-12, 12]) { ctx.fillStyle = '#ffe875'; ctx.beginPath(); ctx.arc(bs.x + px, bs.y + 112, 9, 0, 7); ctx.fill(); }
    } else if (bs.kind === 2) { // Heavy Tank Boss — uses cached red-tinted tank_hull + aiming tank_turret!
      clayShadow(ctx, bs.x, bs.y + 22, 74, 44, false);
      const rHull = redTint('tank_hull'), rTur = redTint('tank_turret');
      if (rHull && rTur) {
        const hh = 156, hw = hh * rHull.width / rHull.height;
        ctx.save(); ctx.translate(bs.x, bs.y); ctx.rotate(Math.PI);
        ctx.drawImage(rHull, -hw / 2, -hh / 2, hw, hh);
        ctx.restore();
        ctx.save(); ctx.translate(bs.x, bs.y + 4); ctx.rotate(bs.turAng + Math.PI / 2);
        const th = 136, tw = th * rTur.width / rTur.height;
        ctx.drawImage(rTur, -tw / 2, -th * 0.69, tw, th);
        ctx.restore();
      } else {
        E.clayRect(X, Y, bs.w, bs.h, 14, '#b83c34', '#74221d', 'rgba(255,215,205,.3)', false);
      }
    } else if (sprOk('bunker_0')) { // Gemini round clay bunker, 3 damage stages, + 2 destructible side gun nests
      clayShadow(ctx, bs.x, bs.y + 70, 96, 22, false);
      spr(ctx, dmgKey('bunker', frac), bs.x, bs.y + 4, 190);
      if (bs.slitT[1] > 0) { ctx.fillStyle = 'rgba(255,225,89,.85)'; E.roundRect(bs.x - 26, bs.y + 30, 52, 10, 5); ctx.fill(); }
      for (let ti = 0; ti < bs.towers.length; ti++) {
        const tw = bs.towers[ti], tx = bs.x + tw.ox, ty = bs.y + tw.oy;
        if (sprOk('nest_0') && sprOk('nest_2')) { // Gemini clay gun nest: intact / firing / damaged / rubble
          const NW = 84, top = ty - 36; // same width + top edge for every state so the dome doesn't jump
          const firing = !tw.dead && bs.slitT[ti === 0 ? 0 : 2] > 0;
          const k = tw.dead ? 'nest_2' : firing && sprOk('nest_fire') ? 'nest_fire' : tw.hp < tw.max * 0.5 && sprOk('nest_1') ? 'nest_1' : 'nest_0';
          const im = SPR[k], w = k === 'nest_1' ? NW * 1.08 : k === 'nest_2' ? NW * 1.07 : NW, h = w * im.naturalHeight / im.naturalWidth;
          if (!tw.dead) clayShadow(ctx, tx, ty + 26, 34, 9, false);
          ctx.save(); ctx.translate(tx, top);
          if (!tw.dead && tw.hitT > 0) ctx.scale(1.06, 0.95);
          ctx.drawImage(im, -w / 2, 0, w, h);
          ctx.restore();
          if (!tw.dead) {
            ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(tx - 18, ty + 54, 36, 5);
            ctx.fillStyle = '#ffe159'; ctx.fillRect(tx - 18, ty + 54, 36 * Math.max(0, tw.hp / tw.max), 5);
          }
          continue;
        }
        if (tw.dead) { ctx.fillStyle = '#474239'; ctx.beginPath(); ctx.arc(tx, ty, 20, 0, 7); ctx.fill(); continue; }
        const ts = tw.hitT > 0 ? 1.1 : 1;
        ctx.save(); ctx.translate(tx, ty); ctx.scale(ts, 2 - ts);
        if (sprOk('sandwall')) spr(ctx, 'sandwall', 0, 14, 36);
        E.clayRect(-22, -22, 44, 40, 14, '#a69e8a', '#6d6758', 'rgba(255,250,235,.32)', false);
        ctx.fillStyle = bs.slitT[ti === 0 ? 0 : 2] > 0 ? '#ffe159' : '#261e16';
        E.roundRect(-14, -6, 28, 10, 5); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-18, 22, 36, 5);
        ctx.fillStyle = '#ffe159'; ctx.fillRect(-18, 22, 36 * Math.max(0, tw.hp / tw.max), 5);
        ctx.restore();
      }
    } else { // Clay Pillbox Bunker with sandbags & 2 destructible side gun nests
      clayShadow(ctx, bs.x, bs.y + bs.h * 0.48, bs.w * 0.52, 20, false);
      E.clayRect(X + 12, Y, bs.w - 24, bs.h, 20, '#968f7d', '#625c4e', 'rgba(255,250,235,.28)', false);
      E.clayRect(X + 28, Y - 16, bs.w - 56, 30, 14, '#aba492', '#736d5d', 'rgba(255,250,235,.32)', false);
      // Center slit + wooden door
      ctx.fillStyle = bs.slitT[1] > 0 ? '#ffe159' : '#261e16';
      E.roundRect(bs.x - 24, Y + 34, 48, 13, 6); ctx.fill();
      E.clayRect(bs.x - 18, Y + bs.h - 26, 36, 26, 6, '#5c3c22', '#3a2412', null, false);
      // 2 destructible side gun nests
      for (let ti = 0; ti < bs.towers.length; ti++) {
        const tw = bs.towers[ti], tx = bs.x + tw.ox, ty = bs.y + tw.oy;
        if (tw.dead) {
          ctx.fillStyle = '#474239'; ctx.beginPath(); ctx.arc(tx, ty, 20, 0, 7); ctx.fill();
        } else {
          const ts = tw.hitT > 0 ? 1.1 : 1;
          ctx.save(); ctx.translate(tx, ty); ctx.scale(ts, 2 - ts);
          E.clayRect(-26, -24, 52, 48, 14, '#a69e8a', '#6d6758', 'rgba(255,250,235,.32)', false);
          ctx.fillStyle = bs.slitT[ti === 0 ? 0 : 2] > 0 ? '#ffe159' : '#261e16';
          E.roundRect(-16, -6, 32, 11, 5); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-18, 14, 36, 5);
          ctx.fillStyle = '#ffe159'; ctx.fillRect(-18, 14, 36 * Math.max(0, tw.hp / tw.max), 5);
          ctx.restore();
        }
      }
      // Sculpted clay sandbag row
      for (let i = 0; i < 9; i++) {
        const sx = X - 6 + i * (bs.w + 12) / 9;
        if (Math.abs(sx + 14 - bs.x) < 28) continue;
        E.clayRect(sx, Y + bs.h - 6, (bs.w + 12) / 9 - 3, 14, 7, '#d8c296', '#9e885d', 'rgba(255,252,240,.35)', false);
      }
      ctx.fillStyle = '#5e3d24'; ctx.fillRect(bs.x - 2, Y - 50, 4, 36);
      ctx.fillStyle = '#d8453a'; ctx.beginPath(); ctx.moveTo(bs.x + 2, Y - 50); ctx.lineTo(bs.x + 28, Y - 43 + Math.sin(E.t * 8) * 2.5); ctx.lineTo(bs.x + 2, Y - 35); ctx.closePath(); ctx.fill();
    }
    if (bs.hitT > 0 && bs.kind !== 1 && !sprOk(['bunker_0', '', 'htank_0', 'fort_0'][bs.kind])) { ctx.fillStyle = 'rgba(255,248,225,.24)'; E.roundRect(X, Y, bs.w, bs.h, 16); ctx.fill(); }
    if (bs.resT > 0 && !dying) {
      ctx.strokeStyle = 'rgba(175,212,248,' + Math.min(0.85, bs.resT * 2.2) + ')';
      ctx.lineWidth = 4;
      E.roundRect(X - 4, Y - 4, bs.w + 8, bs.h + 8, 18); ctx.stroke();
    }
    if (!dying) E.textOutline(Math.max(0, Math.ceil(bs.hp)) + '', bs.x + jx, bs.kind === 3 ? Y + 24 : bs.kind === 1 ? bs.y + jy - 62 : bs.y + jy, 28, '#fff4cf', '#4a1b14');
    ctx.restore();
  }

  function drawClayJet(ctx, j) {
    if (j.t < 0) return;
    const ang = Math.atan2(j.ey - j.sy, j.ex - j.sx) + Math.PI / 2;
    // Soft contrails + altitude shadow
    ctx.save();
    ctx.strokeStyle = 'rgba(255,250,236,.42)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const dx = j.ex - j.sx, dy = j.ey - j.sy, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, px = -uy, py = ux;
    for (const s of [-22, 22]) {
      ctx.beginPath();
      ctx.moveTo(j.x + px * s - ux * 16, j.y + py * s - uy * 16);
      ctx.lineTo(j.x + px * s - ux * 115, j.y + py * s - uy * 115);
      ctx.stroke();
    }
    ctx.translate(j.x + 28, j.y + 64); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(42,27,12,.17)';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(36, 18); ctx.lineTo(0, 10); ctx.lineTo(-36, 18); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Sculpted matte-clay delta-wing Strike Jet
    ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(ang);
    // Swept wings
    ctx.fillStyle = '#4e5d6b';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(38, 16); ctx.lineTo(34, 24); ctx.lineTo(0, 12); ctx.lineTo(-34, 24); ctx.lineTo(-38, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6c7e8f';
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(34, 15); ctx.lineTo(0, 8); ctx.lineTo(-34, 15); ctx.closePath(); ctx.fill();
    // Fuselage + cockpit canopy + star roundels + amber afterburners
    E.clayRect(-7, -34, 14, 58, 7, '#7e90a1', '#465461', 'rgba(255,252,240,.35)', false);
    ctx.fillStyle = '#8ce6ff'; ctx.beginPath(); ctx.ellipse(0, -14, 4, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe875'; ctx.beginPath(); ctx.arc(-4, 26, 4 + Math.sin(E.t * 45), 0, 7); ctx.arc(4, 26, 4 + Math.sin(E.t * 45 + 1), 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawBetaUnit(ctx, a, hy, stepT) {
    const g = G, h = g.hero;
    const star = a.star || 0;
    const stSc = STAR_SCALE[star] || 1;
    const popSc = a.mergePop > 0 ? 1 + Math.sin(a.mergePop * Math.PI) * 0.28 : 1;
    const totSc = stSc * popSc;
    if (a.kind === 'heli') {
      if (a.state === 'refuel') {
        ctx.strokeStyle = 'rgba(255,204,76,.88)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(h.x, hy - 10); ctx.lineTo(a.x, a.y + 8); ctx.stroke(); ctx.setLineDash([]);
      }
      const bob = Math.sin(E.t * 5.2 + a.x * 0.04) * 4;
      const rf = (E.t * 1.3 + a.x * 0.01) % 1;
      ctx.strokeStyle = 'rgba(245,232,198,' + ((1 - rf) * 0.22).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(a.x + 14, a.y + 44, 12 + rf * 24, 5 + rf * 10, 0, 0, 7); ctx.stroke();
      const asq = a.hitT > 0 ? 1.12 : 1;
      ctx.save(); ctx.translate(a.x, a.y);
      clayShadow(ctx, 0, 6, 26 * stSc, 11 * stSc, true);
      ctx.translate(0, bob); ctx.rotate(a.bank || 0); ctx.scale(asq * totSc, (2 - asq) * totSc);
      const hk = sprOk('heli_n_body') ? 'heli_n_body' : 'heli_n';
      if (sprOk(hk)) spr(ctx, hk, 0, 0, 76);
      ctx.save(); ctx.translate(0, -22.5); rotorBlur(ctx, 36, false); ctx.restore();
      ctx.restore();
      if (star > 0) E.textOutline('★'.repeat(star), a.x, a.y - 36 * stSc + bob, 13 + star, '#ffe45e', '#5a3608');
      if (a.maxFuel > 0) {
        const by = 26 * stSc + bob * 0.4;
        const ff = Math.max(0, a.fuel / a.maxFuel);
        ctx.fillStyle = 'rgba(42,27,12,.52)'; E.roundRect(a.x - 16, a.y + by, 32, 4.5, 2); ctx.fill();
        ctx.fillStyle = a.state === 'refuel' ? '#ffd058' : ff < 0.28 ? '#ff8a42' : '#7ad8ff';
        E.roundRect(a.x - 16, a.y + by, 32 * ff, 4.5, 2); ctx.fill();
        if (a.state === 'refuel') E.textOutline('REFUEL', a.x, a.y - 52 + bob, 11, '#ffe47a', '#5a3608');
      }
      return;
    }

    // Ground squad figurine: sculpted contact plinth + Star Merge scale & golden aura!
    const arch = E.ARCHETYPES[a.kind] || E.ARCHETYPES.rifle;
    const plinthR = (a.kind === 'tank' ? 24 : a.kind === 'jeep' ? 20 : a.kind === 'bike' ? 17 : 14) * stSc;
    ctx.fillStyle = 'rgba(42,27,12,.15)';
    ctx.beginPath(); ctx.ellipse(a.x + 3, a.y + (a.kind === 'tank' ? 18 : 13) * stSc, plinthR, plinthR * 0.48, 0, 0, 7); ctx.fill();
    if (star >= 3) {
      ctx.strokeStyle = 'rgba(255,222,76,' + (0.65 + Math.sin(E.t * 8) * 0.25) + ')'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(a.x, a.y + (a.kind === 'tank' ? 15 : 11) * stSc, plinthR * 1.06, plinthR * 0.52, 0, 0, 7); ctx.stroke();
    }
    ctx.strokeStyle = star >= 1 ? '#f2c844' : arch.col; ctx.globalAlpha = star >= 1 ? 0.78 : 0.42; ctx.lineWidth = star >= 1 ? 2.6 : 2;
    ctx.beginPath(); ctx.ellipse(a.x, a.y + (a.kind === 'tank' ? 15 : 11) * stSc, plinthR * 0.88, plinthR * 0.42, 0, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;

    const asq = a.hitT > 0 ? 1.12 : 1;
    const rec = (a.rec || 0) * 0.7;
    ctx.save(); ctx.translate(a.x, a.y); ctx.scale(asq * totSc, (2 - asq) * totSc);
    if (a.kind === 'tank') drawHero(ctx, 0, 0, 0.74, 3, 3, a.turAng, a.bank || 0, rec * 0.4, rec);
    else if (a.kind === 'jeep') drawHero(ctx, 0, 0, 0.70, 1, 2, a.turAng, a.bank || 0, rec * 0.5, 0);
    else if (a.kind === 'bike') drawHero(ctx, 0, 0, 0.66, 1, 1, a.turAng, a.bank || 0, rec * 0.5, 0);
    else if (a.kind === 'rocket') drawHero(ctx, 0, 0, 0.66, 4, 0, a.turAng, a.bank || 0, rec * 0.6, 0);
    else drawHero(ctx, 0, 0, 0.62, 1, 0, a.turAng, a.bank || 0, rec * 0.5, 0);
    ctx.restore();

    if (star > 0) {
      const sy = a.y - (a.kind === 'tank' ? 30 : 24) * stSc;
      E.textOutline('★'.repeat(star), a.x, sy, 13 + star, '#ffe45e', '#5a3608');
    }
  }
  function drawBetaSquadAndHero(ctx, hy, stepT) {
    const g = G, h = g.hero;
    // 1. Support Jeep field repair rings on the ground
    for (const rp of g.repairPulses) {
      const f = rp.t / 0.55;
      ctx.strokeStyle = 'rgba(118,224,122,' + (0.7 * (1 - f)).toFixed(3) + ')';
      ctx.lineWidth = 4 - f * 2;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, 18 + f * 96, 0, 7); ctx.stroke();
    }
    // 2. Ground layer: true 2.5D painter's-order Y-sort across Lead Rig (when ground) + all ground squad units!
    const ground = [];
    if (g.veh < 4) ground.push({ y: hy, hero: true });
    for (const a of g.allies) if (a.kind !== 'heli') ground.push({ y: a.y, a });
    ground.sort((p, q) => p.y - q.y);
    for (const item of ground) {
      if (item.hero) {
        if (g.overclock > 0) {
          ctx.strokeStyle = 'rgba(255,224,84,.65)'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(h.x, hy, VEH[g.veh].r + 14 + Math.sin(E.t * 16) * 3, 0, 7); ctx.stroke();
        }
        drawHero(ctx, h.x, hy, 1, g.gun, g.veh, h.turAng, h.tilt, h.recoil, h.turRec);
      } else {
        drawBetaUnit(ctx, item.a, hy, stepT);
      }
    }
    // 3. Air layer: always hovers cleanly ABOVE all ground figurines!
    const air = [];
    if (g.veh === 4) air.push({ y: hy, hero: true });
    for (const a of g.allies) if (a.kind === 'heli') air.push({ y: a.y, a });
    air.sort((p, q) => p.y - q.y);
    for (const item of air) {
      if (item.hero) {
        if (g.overclock > 0) {
          ctx.strokeStyle = 'rgba(255,224,84,.65)'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(h.x, hy, VEH[g.veh].r + 14 + Math.sin(E.t * 16) * 3, 0, 7); ctx.stroke();
        }
        drawHero(ctx, h.x, hy, 1, g.gun, g.veh, h.turAng, h.tilt, h.recoil, h.turRec);
      } else {
        drawBetaUnit(ctx, item.a, hy, stepT);
      }
    }
  }

  function draw(ctx) {
    const g = G; H = E.H; const hy = heroY(), h = g.hero;
    const stepT = Math.floor(E.t * 12) / 12;
    ctx.save();
    if (g.beta && g.camZoom && g.camZoom < 0.998) {
      // Smooth Stage 4 Mixed-Army Rally Zoom-Out around the battlefield focal point!
      ctx.translate(W / 2, H * 0.56);
      ctx.scale(g.camZoom, g.camZoom);
      ctx.translate(-W / 2, -H * 0.56);
    }
    if (g.shake > 0) ctx.translate(E.rr(-5, 5) * g.shake * 4, E.rr(-5, 5) * g.shake * 4);

    // 1. Ground + malleable clay decals + sculpted roadside props
    if (tileSet() || (sprOk('tile_road') && sprOk('tile_grass') && sprOk('tile_edge') && sprOk('tile_dirt'))) drawGround(ctx, g);
    else { ctx.fillStyle = '#759c4e'; ctx.fillRect(-20, -20, W + 40, H + 40); ctx.fillStyle = '#d6b682'; ctx.fillRect(24, -20, W - 48, H + 40); }
    drawDecals(ctx, g);
    const PW = { tree: 62, pine: 58, bush: 52, rock: 44, tuft: 34, sandbag: 54, fence: 70, crates: 48, wire: 70 };
    for (const p of g.props) {
      const pk = 'prop_' + p.kind;
      if (sprOk(pk)) { // Gemini clay props; fence + wire turn to run along the road
        if (p.kind === 'fence' || p.kind === 'wire') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 2); sprW(ctx, pk, 0, 0, PW[p.kind] * p.s); ctx.restore(); }
        else sprW(ctx, pk, p.x, p.y, PW[p.kind] * p.s);
        continue;
      }
      const stamp = PROPS[p.kind];
      if (stamp) ctx.drawImage(stamp, p.x - stamp.width * p.s / 2, p.y - stamp.height * p.s / 2, stamp.width * p.s, stamp.height * p.s);
    }

    // 2. Telegraphed strike rings (bombs / mortars) + Gunship Boss Dive-Lane Telegraph!
    if (g.boss && g.boss.kind === 1 && !g.won) {
      const bs = g.boss;
      if (bs.chargeState === 'telegraph' || bs.chargeState === 'charge') {
        const lx = bs.chargeX - bs.chargeW / 2, lw = bs.chargeW;
        const prog = bs.chargeState === 'telegraph' ? Math.min(1, bs.chargeT / Math.max(0.1, bs.chargeDur)) : 1;
        const blink = bs.chargeState === 'telegraph' && prog > 0.65 && Math.floor(E.t * 16) % 2;
        ctx.save();
        ctx.fillStyle = bs.chargeState === 'charge' ? 'rgba(218,54,38,.22)' : ('rgba(218,54,38,' + (0.12 + prog * 0.22).toFixed(3) + ')');
        ctx.fillRect(lx, 0, lw, H);
        // Rising countdown fill bar inside the dive corridor during telegraph
        if (bs.chargeState === 'telegraph') {
          ctx.fillStyle = 'rgba(255,105,58,.18)';
          ctx.fillRect(lx, 0, lw, H * prog);
        }
        // Dashed danger rails along both sides of the dive lane
        ctx.strokeStyle = blink ? '#fff5c8' : '#d63626';
        ctx.lineWidth = 4; ctx.setLineDash([14, 9]);
        ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, H); ctx.moveTo(lx + lw, 0); ctx.lineTo(lx + lw, H); ctx.stroke();
        ctx.setLineDash([]);
        // Scrolling warning chevrons pointing down the lane
        ctx.strokeStyle = blink ? '#fff5c8' : 'rgba(255,212,102,.85)';
        ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const scrollC = (E.t * 280) % 72;
        for (let cy = -72 + scrollC; cy < H + 40; cy += 72) {
          ctx.beginPath();
          ctx.moveTo(bs.chargeX - 30, cy - 12); ctx.lineTo(bs.chargeX, cy + 12); ctx.lineTo(bs.chargeX + 30, cy - 12);
          ctx.stroke();
        }
        if (bs.chargeState === 'telegraph') {
          E.clayRect(bs.chargeX - 66, H * 0.50 - 15, 132, 30, 10, blink ? '#e85a38' : '#b83024', '#6b1810', 'rgba(255,235,200,.35)', false);
          E.text('⚠ DIVE LANE ⚠', bs.chargeX, H * 0.50 + 1, 13, '#fff9e6', 'center', 900);
        }
        ctx.restore();
      } else if (bs.chargeState === 'away' && bs.chargeT > bs.awayDur * 0.45) {
        const blink = Math.floor(E.t * 14) % 2;
        const iy = E.safeTop + 132;
        E.clayRect(bs.x - 58, iy - 13, 116, 26, 9, blink ? '#e85a38' : '#b83024', '#6b1810', null, false);
        E.text('▼ INCOMING ▼', bs.x, iy + 1, 12, '#fff9e6', 'center', 900);
      }
    }
    for (const m of g.marks) {
      const f = m.t / m.life, blink = f > .72 && Math.floor(m.t * 12) % 2;
      ctx.fillStyle = 'rgba(208,58,42,.15)'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.fill();
      ctx.strokeStyle = blink ? '#fff8e0' : '#cc3828'; ctx.lineWidth = 4; ctx.setLineDash([10, 6]); ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(208,58,42,' + (.2 + f * .38) + ')'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * f, 0, 7); ctx.fill();
      E.textOutline('!', m.x, m.y, 28, '#ffe875', '#6b140c');
      if (m.sx !== undefined) {
        ctx.strokeStyle = 'rgba(180,48,34,.4)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(m.sx, m.sy); ctx.lineTo(m.x, m.y); ctx.stroke(); ctx.setLineDash([]);
        const bx = m.sx + (m.x - m.sx) * f, by = m.sy + (m.y - m.sy) * f - Math.sin(f * Math.PI) * 52;
        ctx.fillStyle = '#38302a'; ctx.beginPath(); ctx.arc(bx, by, 7.5, 0, 7); ctx.fill();
        ctx.fillStyle = '#c85038'; ctx.beginPath(); ctx.arc(bx - 2, by - 2, 2.5, 0, 7); ctx.fill();
      }
    }

    // 3. Sculpted matte-clay arched math gates (matching docs/cover.jpg, standing side by side)
    for (const r of g.rows) {
      const splitX = splitOf(r);
      drawGate(ctx, r, 'L', splitX); drawGate(ctx, r, 'R', splitX);
    }

    // 4. Crates & sculpted sandbag barricades
    for (const c of g.crates) {
      const sq = c.hitT > 0 ? 1.09 : 1;
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(sq, 2 - sq);
      if (c.bar && sprOk('barr_0')) {  // Gemini target barricade (cracks below half HP) or sapper sandbag wall
        clayShadow(ctx, 0, 12, c.w * 0.46, 12, false);
        if (c.sand && sprOk('sandwall')) { sprW(ctx, 'sandwall', -c.w * 0.25, 0, c.w * 0.52); sprW(ctx, 'sandwall', c.w * 0.25, 0, c.w * 0.52); }
        else { const k = c.hp < c.max * 0.5 ? 'barr_1' : 'barr_0'; sprW(ctx, k, -c.w * 0.25, 0, c.w * 0.5); sprW(ctx, k, c.w * 0.25, 0, c.w * 0.5); }
        E.textOutline(Math.ceil(Math.max(0, c.hp)) + '', 0, -34, 20, '#ffdfd4', '#5c1f16');
      } else if (c.bar) {
        clayShadow(ctx, 0, 12, c.w * 0.48, 12, false);
        const nb = 5, bw = c.w / nb;
        for (let i = 0; i < nb; i++) {
          const bx = -c.w / 2 + i * bw;
          E.clayRect(bx + 1, -10, bw - 2, 24, 9, '#d6bf92', '#9c855b', 'rgba(255,252,240,.38)', false);
          if (i < nb - 1) E.clayRect(bx + bw * .45, -20, bw - 4, 18, 8, '#dec99e', '#a48d62', 'rgba(255,252,240,.35)', false);
        }
        ctx.strokeStyle = '#704926'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-c.w * .32, -24); ctx.lineTo(-c.w * .22, 16); ctx.moveTo(c.w * .32, -24); ctx.lineTo(c.w * .22, 16); ctx.stroke();
        E.textOutline(Math.ceil(Math.max(0, c.hp)) + '', 0, -32, 20, '#ffdfd4', '#5c1f16');
      } else if (c.evo && sprOk('crate_evo')) {
        const k = c.evo === 'army' ? 'crate_rally' : 'crate_evo';
        clayShadow(ctx, 0, 32, 42, 12, false);
        spr(ctx, k, 0, Math.sin(stepT * 7) * 2, 88);
        ctx.fillStyle = 'rgba(42,27,12,.48)'; E.roundRect(-44, 44, 88, 7, 3); ctx.fill();
        ctx.fillStyle = '#f2c844'; E.roundRect(-44, 44, 88 * Math.max(0, c.hp / c.max), 7, 3); ctx.fill();
        E.textOutline(c.reward.label, 0, -56, 15, '#ffe875', '#4a310a');
        if (c.sub) E.textOutline(c.sub, 0, 64, 11, '#d9ff9c', '#2a3d14');
        E.textOutline(Math.ceil(Math.max(0, c.hp)) + '', 0, 4, 23, '#fffdf4', '#4a310a');
      } else if (sprOk('crate_evo')) {
        clayShadow(ctx, 0, 22, 28, 9, false);
        spr(ctx, 'crate_evo', 0, 0, 58);
        E.textOutline(c.reward.label, 0, -40, 13, '#ffe875', '#4a310a');
        E.textOutline(Math.ceil(c.hp) + '', 0, 2, 16, '#fffdf4', '#4a310a');
      }
      ctx.restore();
    }

    // 5. Boss (when Gunship is diving at full speed, render it in air layer AFTER units so it sweeps right overhead!)
    if (g.boss && !g.boss.offMap && !(g.boss.kind === 1 && g.boss.chargeState === 'charge')) drawBoss(ctx, g.boss);

    // 6. Enemies (squash-and-stretch on hit, red-tinted clay APC/Heli, sculpted mortar, cleaner HP)
    for (const e of g.enemies) {
      const sq = e.hitT > 0 ? 1.13 : 1;
      const kb = e.hitT > 0 ? -3 : 0;
      ctx.save(); ctx.translate(e.x, e.y + kb);
      if (e.kind === 'heli') {
        clayShadow(ctx, 0, 0, 24, 10, true);
        ctx.scale(sq, 2 - sq);
        const rh = sprOk('eheli_body') ? null : (redTint('heli_s_body') || redTint('heli_s'));
        if (sprOk('eheli_body')) {  // Gemini red helicopter + separately spinning rotor
          spr(ctx, 'eheli_body', 0, 0, 86);
          ctx.save(); ctx.translate(0, -12); ctx.rotate(E.t * 22 + e.x); ctx.globalAlpha = 0.85; spr(ctx, 'eheli_rotor', 0, 0, 78); ctx.restore();
          if (e.hp < e.max * 0.5) { const f = (E.t * 1.5) % 1; ctx.fillStyle = 'rgba(70,64,58,' + (0.5 * (1 - f)) + ')'; ctx.beginPath(); ctx.arc(6, -18 - f * 26, 6 + f * 10, 0, 7); ctx.fill(); }
        } else if (rh) {
          const hh = 84, ww = hh * rh.width / rh.height;
          ctx.drawImage(rh, -ww / 2, -hh / 2, ww, hh);
          ctx.save(); ctx.translate(0, -8); rotorBlur(ctx, 40, false); ctx.restore();
        } else {
          E.clayRect(-16, -20, 32, 40, 12, e.col, '#7a221d', null, false);
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -46, 13, '#fff6e0', '#4a1b14');
      } else if (e.kind === 'apc') {
        clayShadow(ctx, 0, 20, 28, 12, false);
        ctx.scale(sq, 2 - sq);
        const rj = sprOk('apc_0') ? null : redTint('jeep_s');
        if (sprOk('apc_0')) {  // Gemini six-wheel red APC, damaged below half HP
          spr(ctx, e.hp < e.max * 0.5 ? 'apc_1' : 'apc_0', 0, 0, 92);
        } else if (rj) {
          const hh = 78, ww = hh * rj.width / rj.height;
          ctx.drawImage(rj, -ww / 2, -hh / 2, ww, hh);
          // Red clay driver in the south-facing jeep's driver seat!
          ctx.fillStyle = '#8c2620'; ctx.beginPath(); ctx.arc(9, -1, 7.5, 0, 7); ctx.fill();
          ctx.fillStyle = '#d64c40'; ctx.beginPath(); ctx.arc(8.5, -2, 6, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,235,220,.32)'; ctx.beginPath(); ctx.arc(6.5, -3.5, 2.2, 0, 7); ctx.fill();
        } else {
          E.clayRect(-24, -26, 48, 52, 10, e.col, '#641c20', null, false);
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -44, 14, '#fff6e0', '#4a1b14');
      } else if (e.kind === 'mortar') {
        clayShadow(ctx, 0, 14, 26, 12, false);
        ctx.scale(sq, 2 - sq);
        const rm = redTint('mortar_nest');
        if (rm) {
          const hh = 72, ww = hh * rm.width / rm.height;
          ctx.drawImage(rm, -ww / 2, -hh / 2, ww, hh);
        } else {
          for (let a = 0; a < 6; a++) {
            const ang = a * Math.PI / 3;
            E.clayRect(Math.cos(ang) * 14 - 8, Math.sin(ang) * 10 - 5, 16, 10, 5, '#d6be90', '#968055', null, false);
          }
          ctx.fillStyle = '#c84238'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill();
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -40, 12, '#fff6e0', '#4a1b14');
      } else if (e.kind === 'fuel') {
        clayShadow(ctx, 0, 14, 18, 8, false);
        ctx.scale(sq, 2 - sq);
        if (sprOk('fuel_0')) spr(ctx, 'fuel_' + (Math.floor(E.t * 6 + e.x * .01) & 3), 0, -2, 66);
        else {
          if (sprOk('grunt_0')) spr(ctx, 'grunt_' + (Math.floor(E.t * 6 + e.x) & 3), -4, 0, 62);
          E.clayRect(6, -18, 18, 26, 6, '#e0422e', '#8c2216', 'rgba(255,220,190,.42)', false);
          ctx.fillStyle = '#ffd84d'; ctx.fillRect(7, -8, 16, 6);
        }
      } else if (e.kind === 'bombcart') {
        clayShadow(ctx, 0, 12, 22, 10, false);
        ctx.scale(sq, 2 - sq);
        const flashRed = e.y > hy - 180 && Math.floor(E.t * 14) % 2;
        if (sprOk('cart_0')) {
          const ck = e.turbo && sprOk('cart_turbo') ? 'cart_turbo' : 'cart_' + (Math.floor(E.t * (e.turbo ? 10 : 6)) & 1);
          spr(ctx, ck, 0, 0, e.turbo ? 56 : 50);
          if (flashRed) { // fuse warning: red glow pulse over the bomb
            ctx.fillStyle = 'rgba(255,70,40,.38)'; ctx.beginPath(); ctx.arc(0, 0, e.turbo ? 22 : 18, 0, 7); ctx.fill();
          }
        } else {
          // Rolling wooden clay wheels + chassis
          ctx.fillStyle = '#3d342b'; for (const [wx, wy] of [[-18, -10], [12, -10], [-18, 6], [12, 6]]) E.roundRect(wx, wy, 6, 11, 2); ctx.fill();
          E.clayRect(-15, -14, 30, 30, 8, e.turbo ? '#b83e2e' : '#a87d4b', '#5e4020', 'rgba(255,245,220,.3)', false);
          // Round matte-clay bomb + flashing fuse + spinning brass wind-up key!
          ctx.fillStyle = flashRed ? '#ff5038' : '#322f2c'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,248,230,.32)'; ctx.beginPath(); ctx.arc(-3, -3, 3.5, 0, 7); ctx.fill();
          const kSpin = Math.sin(E.t * (e.turbo ? 24 : 14));
          ctx.fillStyle = '#e8b838'; E.roundRect(-10 * Math.abs(kSpin) - 2, -22, 20 * Math.abs(kSpin) + 4, 7, 3); ctx.fill();
          ctx.fillStyle = '#ffe875'; ctx.beginPath(); ctx.arc(7, -11, 3.5 + Math.sin(E.t * 30), 0, 7); ctx.fill();
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -30, 12, '#ffe875', '#4a1b10');
      } else if (e.kind === 'shield') {
        clayShadow(ctx, 0, 16, 24, 10, false);
        ctx.scale(sq, 2 - sq);
        const shSpr = sprOk('shield_0');
        if (shSpr) spr(ctx, 'shield_' + (Math.floor(E.t * 5 + e.x * .01) & 3), 0, -4, 72);
        else if (sprOk('grunt_0')) spr(ctx, 'grunt_' + (Math.floor(E.t * 5 + e.x) & 3), 0, -4, 70);
        if (e.shieldHp > 0 && shSpr) {
          ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-20, 30, 40, 4);
          ctx.fillStyle = '#9be0ff'; ctx.fillRect(-20, 30, 40 * Math.max(0, e.shieldHp / e.shieldMax), 4);
        } else if (e.shieldHp > 0) {
          // Curved matte-clay tower shield in front of the soldier
          E.clayRect(-24, 4, 48, 17, 8, '#7a8a5e', '#495437', 'rgba(245,250,232,.35)', false);
          ctx.fillStyle = '#474f38'; for (const rx of [-16, 0, 16]) { ctx.beginPath(); ctx.arc(rx, 12, 2.3, 0, 7); ctx.fill(); }
          ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(-20, 23, 40, 4);
          ctx.fillStyle = '#9be0ff'; ctx.fillRect(-20, 23, 40 * Math.max(0, e.shieldHp / e.shieldMax), 4);
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -40, 13, '#fff6e0', '#3a2814');
      } else if (e.kind === 'para') {
        const z = e.z || 0;
        const shSc = Math.max(0.45, 1 - z / 220);
        ctx.fillStyle = 'rgba(48,30,14,' + (0.24 * shSc) + ')';
        ctx.beginPath(); ctx.ellipse(4, 14, 18 * shSc, 8 * shSc, 0, 0, 7); ctx.fill();
        ctx.translate(0, -z);
        ctx.scale(sq, 2 - sq);
        if (sprOk('para_chute')) {
          const pk = z > 30 ? 'para_chute' : z > 0 ? 'para_fold' : e.landT > 0.35 ? 'para_land' : 'para_walk';
          spr(ctx, pk, 0, pk === 'para_chute' ? -22 : 0, pk === 'para_chute' ? 92 : pk === 'para_walk' ? 62 : 70);
        } else {
          if (z > 4) {
            // Puffy cream matte-clay parachute + rigging strings
            ctx.strokeStyle = 'rgba(85,68,46,.7)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(-16, -24); ctx.lineTo(-4, -2); ctx.moveTo(16, -24); ctx.lineTo(4, -2); ctx.moveTo(0, -26); ctx.lineTo(0, -2); ctx.stroke();
            ctx.fillStyle = '#f2e6ce'; ctx.beginPath(); ctx.arc(0, -24, 22, Math.PI, 0); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#d95440'; ctx.beginPath(); ctx.arc(0, -24, 22, Math.PI * 1.32, Math.PI * 1.68); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
          }
          if (sprOk('grunt_0')) spr(ctx, 'grunt_' + (Math.floor(E.t * 6 + e.x) & 3), 0, 0, 58);
        }
      } else if (e.kind === 'sniper') {
        // Dotted red laser targeting beam before firing!
        if (e.aimT > 0) {
          const blink = e.aimT < 0.38 && Math.floor(E.t * 22) % 2;
          ctx.strokeStyle = blink ? '#fff5d6' : 'rgba(232,48,68,.85)';
          ctx.lineWidth = e.aimT < 0.38 ? 4 : 2.5;
          ctx.setLineDash([10, 7]);
          ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(e.aimX - e.x, hy - e.y); ctx.stroke();
          ctx.setLineDash([]);
        }
        clayShadow(ctx, 0, 14, 18, 8, false);
        ctx.scale(sq, 2 - sq);
        if (sprOk('rplasma')) spr(ctx, 'rplasma', 0, 0, 66);  // glowing-tip clay rifle
        else {
          if (sprOk('grunt_0')) spr(ctx, 'grunt_0', 0, 0, 62);
          ctx.fillStyle = '#a81e30'; ctx.beginPath(); ctx.arc(0, -16, 10, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#383430'; E.roundRect(-2.5, 4, 5, 24, 2); ctx.fill();
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -36, 12, '#ffd4dc', '#52101a');
      } else if (e.kind === 'medic') {
        clayShadow(ctx, 0, 18, 26, 11, false);
        ctx.scale(sq, 2 - sq);
        E.clayRect(-22, -26, 44, 52, 12, '#f2e8d4', '#b8ab92', 'rgba(255,253,245,.5)', false);
        ctx.fillStyle = '#3b3732'; for (const [wx, wy] of [[-26, -18], [20, -18], [-26, 8], [20, 8]]) E.roundRect(wx, wy, 6, 14, 2); ctx.fill();
        ctx.fillStyle = '#d8453a'; ctx.fillRect(-10, -4, 20, 8); ctx.fillRect(-4, -10, 8, 20);
        E.textOutline(Math.ceil(e.hp) + '', 0, -38, 13, '#d4ffd6', '#1e4a22');
      } else if (e.kind === 'commando') {
        clayShadow(ctx, 0, 15, 20, 9, false);
        ctx.scale(sq, 2 - sq);
        if (sprOk('rmini')) { ctx.rotate(Math.sin(E.t * 9 + e.x) * 0.06); spr(ctx, 'rmini', 0, 0, 74); }  // minigun commando
        else {
          if (sprOk('grunt_0')) spr(ctx, 'grunt_' + (Math.floor(E.t * 10 + e.x) & 3), 0, 0, 72);
          ctx.fillStyle = '#6e1624'; ctx.beginPath(); ctx.ellipse(0, -20, 13, 6, -0.2, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffe159'; ctx.beginPath(); ctx.arc(4, -20, 2.5, 0, 7); ctx.fill();
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -40, 13, '#ffd9a8', '#4a1414');
      } else if (e.kind === 'sapper') {
        clayShadow(ctx, 0, 15, 22, 9, false);
        ctx.scale(sq, 2 - sq);
        if (sprOk('brute_0')) spr(ctx, 'brute_' + (Math.floor(E.t * 6 + e.x) & 3), 0, 0, 74);
        E.clayRect(-16, 4, 32, 12, 6, '#d6be90', '#968055', null, false);
        if (!e.planted && e.plantT > 0) {
          ctx.strokeStyle = '#ffe875'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (e.plantT / 1.65)); ctx.stroke();
        }
        E.textOutline(Math.ceil(e.hp) + '', 0, -40, 13, '#ffe8ba', '#4a3214');
      } else if ((e.kind === 'grunt' || e.kind === 'runner' || e.kind === 'brute') && sprOk('grunt_0') && sprOk('brute_0')) {
        const br = e.kind === 'brute', run = e.kind === 'runner';
        const hh = br ? e.r * 3.4 : run ? e.r * 3.8 : e.r * 4.1;
        const fr = Math.floor(E.t * (run ? 12 : 6) + e.x * .01) & 3;
        clayShadow(ctx, 0, hh * .35, hh * .26, hh * .1, false);
        ctx.rotate(Math.sin(stepT * (run ? 16 : 9) + e.x) * 0.06);
        ctx.scale(sq, 2 - sq);
        const rs = run && sprOk('runner_0');
        spr(ctx, (br ? 'brute_' : rs ? 'runner_' : 'grunt_') + fr, 0, 0, hh);
        if (run && !rs) { // bright orange clay headband/chevron so runners read distinctly!
          ctx.fillStyle = '#ff9838'; E.roundRect(-9, -hh * .24, 18, 5, 2.5); ctx.fill();
        }
        if (e.burnT > 0 || e.slowT > 0) {
          ctx.fillStyle = e.burnT > 0 ? 'rgba(255,140,56,.32)' : 'rgba(115,205,245,.32)';
          ctx.beginPath(); ctx.arc(0, 0, e.r + 3, 0, 7); ctx.fill();
        }
        // Cleaner diegetic HP: always show numbers on brutes; on fodder grunts/runners show a compact clay bar once hit
        if (br) {
          E.textOutline(Math.ceil(e.hp) + '', 0, -hh * .5 - 6, 15, '#fff6e0', '#4a1b14');
        } else if (e.hp < e.max * 0.99) {
          ctx.fillStyle = 'rgba(42,27,12,.55)'; E.roundRect(-14, -hh * .48 - 4, 28, 5, 2.5); ctx.fill();
          ctx.fillStyle = '#ff7a5c'; E.roundRect(-14, -hh * .48 - 4, 28 * Math.max(0, e.hp / e.max), 5, 2.5); ctx.fill();
        }
      }
      ctx.restore();
    }

    // 7. Steam clouds + Tesla lightning arcs
    for (const c of g.clouds) {
      ctx.globalAlpha = .4 * (1 - c.t / c.life) + .1;
      ctx.fillStyle = '#f2ece0'; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(c.x - c.r * .25, c.y - c.r * .25, c.r * .45, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const a of g.arcs) {
      ctx.strokeStyle = a.col; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      const mx = (a.x1 + a.x2) / 2 + E.rr(-14, 14), my = (a.y1 + a.y2) / 2 + E.rr(-14, 14);
      ctx.beginPath(); ctx.moveTo(a.x1, a.y1); ctx.lineTo(mx, my); ctx.lineTo(a.x2, a.y2); ctx.stroke();
      ctx.strokeStyle = '#fffef0'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    for (const hl of g.heals) {
      ctx.globalAlpha = Math.min(1, hl.t * 2.5);
      ctx.strokeStyle = '#75db78'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hl.x1, hl.y1); ctx.lineTo(hl.x2, hl.y2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 8. Pickups (coins & cropped gem sprite without stray corner artifact)
    for (const q of g.gems) {
      ctx.fillStyle = 'rgba(48,30,14,.2)'; ctx.beginPath(); ctx.ellipse(q.x + 2, q.y + 8, 7, 3.5, 0, 0, 7); ctx.fill();
      if (q.coin && sprOk('coin')) {
        spr(ctx, 'coin', q.x, q.y + Math.sin(stepT * 8 + q.x) * 2, 19);
      } else if (!q.coin && sprOk('gem')) {
        const im = SPR.gem, gh = 18, iw = im.naturalWidth, ih = Math.round(im.naturalHeight * 0.84), gw = gh * iw / ih;
        ctx.drawImage(im, 0, 0, iw, ih, q.x - gw / 2, q.y - gh / 2 + Math.sin(stepT * 8 + q.x) * 2, gw, gh);
      } else {
        ctx.fillStyle = q.coin ? '#f0c43c' : '#69c96b'; ctx.beginPath(); ctx.arc(q.x, q.y, 7, 0, 7); ctx.fill();
      }
    }

    // 9. Distinct matte-clay styled projectiles & shaded enemy cannonballs
    const bCol = g.fx && g.fx.col !== '#ffe14d' ? g.fx.col : GUNS[g.gun].col;
    for (const b of g.bullets) {
      if (b.kind === 'rocket') {
        ctx.fillStyle = '#5e6b46'; E.roundRect(b.x - 4, b.y - 10, 8, 18, 4); ctx.fill();
        ctx.fillStyle = '#e05038'; ctx.beginPath(); ctx.arc(b.x, b.y - 9, 4.2, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe875'; ctx.beginPath(); ctx.arc(b.x, b.y + 9, 3.5, 0, 7); ctx.fill();
      } else if (b.kind === 'plasma') {
        ctx.fillStyle = 'rgba(125,249,255,.38)'; E.roundRect(b.x - 5.5, b.y - 13, 11, 26, 5); ctx.fill();
        ctx.fillStyle = bCol; E.roundRect(b.x - 3, b.y - 11, 6, 22, 3); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(b.x - 1.2, b.y - 9, 2.4, 16);
      } else {
        const bw = b.kind === 'mini' ? 4.5 : 5.5, bh = b.kind === 'mini' ? 14 : 16;
        ctx.fillStyle = '#4a3216'; E.roundRect(b.x - bw / 2 - 1, b.y - bh / 2 - 1, bw + 2, bh + 2, 4); ctx.fill();
        ctx.fillStyle = bCol; E.roundRect(b.x - bw / 2, b.y - bh / 2, bw, bh, 3); ctx.fill();
        ctx.fillStyle = '#fff9df'; ctx.fillRect(b.x - 1.2, b.y - bh / 2 + 2, 2.4, bh * .5);
      }
    }
    for (const o of g.orbs) {
      ctx.fillStyle = 'rgba(42,27,12,.22)'; ctx.beginPath(); ctx.ellipse(o.x + 3, o.y + 8, 8, 4.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4a231c'; ctx.beginPath(); ctx.arc(o.x, o.y, 9.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#e85a38'; ctx.beginPath(); ctx.arc(o.x - 1.5, o.y - 1.5, 6.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe588'; ctx.beginPath(); ctx.arc(o.x - 3, o.y - 3, 2.6, 0, 7); ctx.fill();
    }

    // 10. Hero, squad, & cached mini clay-soldier / mixed-army stamps!
    ctx.globalAlpha = h.inv > 0 && Math.floor(h.inv * 20) % 2 ? .52 : 1;
    if (g.dots.length) {
      // Ground mini-squad figurines first, then hovering Air Wing choppers above!
      for (const d of g.dots) {
        if (d.air) continue;
        const by = Math.sin(stepT * 10 + d.ph) * 2;
        if (d.role === 'tank' && PROPS.miniTank) ctx.drawImage(PROPS.miniTank, d.x - 17, d.y - 19 + by * 0.4);
        else if (d.role === 'rocket' && PROPS.miniRocket) ctx.drawImage(PROPS.miniRocket, d.x - 12, d.y - 12 + by);
        else if (d.role === 'bike' && PROPS.miniBike) ctx.drawImage(PROPS.miniBike, d.x - 10, d.y - 13 + by);
        else if (d.role === 'jeep' && PROPS.miniJeep) ctx.drawImage(PROPS.miniJeep, d.x - 14, d.y - 16 + by * 0.6);
        else ctx.drawImage(PROPS.mini, d.x - 11, d.y - 12 + by);
      }
    }
    if (g.beta) {
      drawBetaSquadAndHero(ctx, hy, stepT);
      if (g.rallied && g.dots.length) {
        // Hovering Air Wing Helis for Stage 4 Mini-Squad Pod!
        const hk = sprOk('heli_n_body') ? 'heli_n_body' : 'heli_n';
        for (const d of g.dots) {
          if (!d.air) continue;
          const bob = Math.sin(E.t * 5 + d.ph) * 3;
          ctx.save(); ctx.translate(d.x, d.y + bob);
          clayShadow(ctx, 0, 8, 16, 7, true);
          if (sprOk(hk)) spr(ctx, hk, 0, 0, 48);
          ctx.save(); ctx.translate(0, -14); rotorBlur(ctx, 22, false); ctx.restore();
          ctx.restore();
        }
      }
      if (g.rallied && g.squadPods && g.squadPods.length) {
        // Crisp platoon count pills (above Air Wing Helis, below ground Mini-Squad Pods!)
        let maxBotY = hy + 80;
        for (const p of g.squadPods) {
          const py = p.air ? (p.y - p.h * 0.5 - 12) : (p.y + p.h * 0.5 + 6);
          if (!p.air) maxBotY = Math.max(maxBotY, py + 16);
          E.clayRect(p.x - 36, py - 9, 72, 18, 8, p.col, 'rgba(0,0,0,.28)', 'rgba(255,255,245,.32)', false);
          E.text(p.short + ' ×' + p.count, p.x, py + 1, 10.5, '#fffdf5', 'center', 900);
        }
        E.textOutline('BATTALION ×' + Math.round(g.army), W / 2, Math.min(H - 18, maxBotY + 12), 20, '#ffe875', '#384c20');
      } else if (g.army > 0 && g.box) {
        E.textOutline('ARMY ' + Math.round(g.army), (g.box.x0 + g.box.x1) / 2, g.box.y0 - 38, 30, '#fffef4', '#384c20');
      }
    } else {
      if (g.overclock > 0) {
        ctx.strokeStyle = 'rgba(255,224,84,.65)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(h.x, hy, VEH[g.veh].r + 14 + Math.sin(E.t * 16) * 3, 0, 7); ctx.stroke();
      }
      drawHero(ctx, h.x, hy, 1, g.gun, g.veh, h.turAng, h.tilt, h.recoil, h.turRec);
      if (g.army > 0 && g.box) E.textOutline(Math.round(g.army) + '', (g.box.x0 + g.box.x1) / 2, g.box.y0 - 44, 34, '#fffef4', '#384c20');
      const T = TEAM[g.team];
      for (const a of g.allies) {
        ctx.fillStyle = 'rgba(42,27,12,.45)'; E.roundRect(a.x - 13, a.y + 15, 26, 5, 2.5); ctx.fill();
        ctx.fillStyle = a.hp / a.max > .35 ? '#75c458' : '#e05a48'; E.roundRect(a.x - 13, a.y + 15, 26 * Math.max(0, a.hp / a.max), 5, 2.5); ctx.fill();
        const asq = a.hitT > 0 ? 1.12 : 1;
        ctx.save(); ctx.translate(a.x, a.y); ctx.scale(asq, 2 - asq);
        drawHero(ctx, 0, 0, .55, T.gun, T.veh, h.turAng, h.tilt * 0.7);
        ctx.restore();
      }
    }
    // Beta Mode: Crisp pulsing target reticle when Squad Stance is FOCUS FIRE
    if (g.beta && g.squadMode === 'focus' && g.focusTarget && g.focusTarget.hp > 0) {
      const ft = g.focusTarget, fy = ft.y - (ft.z || 0), fr = (ft.r || (ft.w ? ft.w * 0.35 : 24)) + 10 + Math.sin(E.t * 9) * 3;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,115,65,.92)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ft.x, fy, fr, 0, 7); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + E.t * 1.4;
        ctx.beginPath();
        ctx.moveTo(ft.x + Math.cos(a) * (fr - 5), fy + Math.sin(a) * (fr - 5));
        ctx.lineTo(ft.x + Math.cos(a) * (fr + 6), fy + Math.sin(a) * (fr + 6));
        ctx.stroke();
      }
      ctx.restore();
    }
    // Beta Mode: High-speed Clay Strike Jet Sorties streaking overhead!
    if (g.boss && !g.boss.offMap && g.boss.kind === 1 && g.boss.chargeState === 'charge') drawBoss(ctx, g.boss);
    if (g.beta && g.jets.length) for (const j of g.jets) drawClayJet(ctx, j);
    for (const sh of g.shells) {
      if (sh.t < 0) continue;
      const f = sh.t / sh.life, sx = sh.x + (sh.tx - sh.x) * f, sy = sh.y + (sh.ty - sh.y) * f - Math.sin(f * Math.PI) * (sh.big ? 95 : 64);
      ctx.fillStyle = 'rgba(42,27,12,.2)'; ctx.beginPath(); ctx.ellipse(sh.x + (sh.tx - sh.x) * f, sh.y + (sh.ty - sh.y) * f, 8, 4.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4a3520'; ctx.beginPath(); ctx.arc(sx, sy, sh.big ? 10 : 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2a83b'; ctx.beginPath(); ctx.arc(sx - 2, sy - 2, sh.big ? 6 : 5, 0, 7); ctx.fill();
    }
    // Bottom-edge firing support unit cameo (Mortar crew, Field Howitzer, MLRS Rocket Truck)
    if (g.cameo && sprOk(g.cameo.key)) {
      const cm = g.cameo, p = cm.t / cm.life;
      const slide = p < 0.18 ? p / 0.18 : p > 0.78 ? (1 - p) / 0.22 : 1;
      const cy = H + 40 - slide * 108;
      ctx.save(); ctx.globalAlpha = Math.min(1, slide * 1.4);
      clayShadow(ctx, W / 2, cy + 28, 42, 14, false);
      spr(ctx, cm.key, W / 2, cy, cm.h);
      ctx.restore();
    }
    // MLRS homing clay rockets
    for (const hr of g.homers) {
      if (hr.t < 0) continue;
      ctx.save(); ctx.translate(hr.x, hr.y); ctx.rotate(Math.atan2(hr.vy, hr.vx) + Math.PI / 2);
      ctx.fillStyle = '#5e6b46'; E.roundRect(-4.5, -11, 9, 20, 4); ctx.fill();
      ctx.fillStyle = '#e05038'; ctx.beginPath(); ctx.arc(0, -10, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe875'; ctx.beginPath(); ctx.arc(0, 10, 4, 0, 7); ctx.fill();
      ctx.restore();
    }
    // Battleship Battery broadside cameo along the left shoreline when firing!
    if (g.battleship && sprOk('ship_fire')) {
      const b = g.battleship, p = b.t / b.life;
      const slide = p < 0.2 ? p / 0.2 : p > 0.78 ? (1 - p) / 0.22 : 1;
      const sx = -44 + slide * 86, sy = heroY() - 110 - p * 40;
      ctx.save();
      ctx.globalAlpha = Math.min(1, slide * 1.4);
      ctx.fillStyle = 'rgba(65,148,205,.38)';
      ctx.beginPath(); ctx.ellipse(sx - 6, sy + 8, 56, 128, 0, 0, 7); ctx.fill();
      spr(ctx, 'ship_fire', sx, sy, 210);
      ctx.restore();
    }
    // Battleship Battery giant naval target reticles + incoming colossal shells
    for (const sv of g.salvos) {
      if (sv.t < 0) continue;
      const f = sv.t / sv.life;
      ctx.strokeStyle = '#ff9838'; ctx.lineWidth = 4; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(sv.x, sv.y, sv.r * 0.68, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(240,120,40,' + (0.14 + f * 0.24) + ')';
      ctx.beginPath(); ctx.arc(sv.x, sv.y, sv.r * 0.68 * f, 0, 7); ctx.fill();
      const sy = sv.y - (1 - f) * 340;
      ctx.fillStyle = '#38322c'; ctx.beginPath(); ctx.ellipse(sv.x, sy, 10, 18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffdf59'; ctx.beginPath(); ctx.arc(sv.x, sy - 14, 6, 0, 7); ctx.fill();
    }
    // Carpet Airstrike real matte-clay B-17 Heavy Bomber (bomber_fire) roaring diagonally across the road!
    for (const as of g.airstrikes) {
      const f = as.t / as.life, bx = -75 + (W + 150) * f, by = H * 0.74 - H * 0.64 * f;
      const ang = Math.atan2(-H * 0.64, W + 150) + Math.PI / 2;
      ctx.save(); ctx.translate(bx + 28, by + 68); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(42,27,12,.18)';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 46, 0, 0, 7); ctx.ellipse(0, -6, 66, 16, 0, 0, 7); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
      if (sprOk('bomber_fire')) {
        spr(ctx, 'bomber_fire', 0, 0, 152);
      } else {
        E.clayRect(-56, -14, 112, 26, 10, '#6b8540', '#485c29', 'rgba(255,252,240,.32)', false);
        E.clayRect(-12, -36, 24, 74, 12, '#7a964b', '#4d632c', 'rgba(255,252,240,.35)', false);
      }
      ctx.restore();
    }
    // Allied Gunship sweeping overhead
    if (g.supportHeli) {
      const sh = g.supportHeli;
      clayShadow(ctx, sh.x, sh.y, 44, 18, true);
      ctx.save(); ctx.translate(sh.x, sh.y);
      const hk = sprOk('heli_n_body') ? 'heli_n_body' : 'heli_n';
      if (sprOk(hk)) spr(ctx, hk, 0, 0, 96);
      ctx.translate(0, -28.6);
      rotorBlur(ctx, 44, false);
      ctx.restore();
    }
    // Crisp, vehicle-accurate fading muzzle sparks (replaces the floating solid circle in front of Tank & Helicopter!)
    if (h.flash > 0) {
      const ff = Math.min(1, h.flash / 0.026);
      ctx.globalAlpha = ff * 0.85;
      if (g.veh === 3) {
        // Tiny hull MG spark; main turret cannon flare appears at the actual rotating barrel tip on cannon recoil
        ctx.fillStyle = '#fff5b8'; ctx.beginPath(); ctx.arc(h.x + 11, hy - 33, 2.6 * ff, 0, 7); ctx.fill();
      } else if (g.veh === 4) {
        // Twin stub-wing weapon pod sparks on the helicopter
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath(); ctx.arc(h.x - 25, hy - 6, 3.2 * ff, 0, 7); ctx.arc(h.x + 25, hy - 6, 3.2 * ff, 0, 7); ctx.fill();
      } else {
        const my = hy - 22 - GUNS[g.gun].len * 0.45;
        ctx.fillStyle = '#ffe680'; ctx.beginPath(); ctx.arc(h.x, my, 4.2 * ff, 0, 7); ctx.fill();
        ctx.fillStyle = '#fffef0'; ctx.beginPath(); ctx.arc(h.x, my, 2.1 * ff, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (g.veh === 3 && h.turRec > 0.55) {
      const cf = (h.turRec - 0.55) / 0.45;
      const mx = h.x + Math.cos(h.turAng) * 54, my = hy - 2 + Math.sin(h.turAng) * 54;
      ctx.globalAlpha = cf * 0.9;
      ctx.fillStyle = '#ffd258'; ctx.beginPath(); ctx.arc(mx, my, 6.5 * cf, 0, 7); ctx.fill();
      ctx.fillStyle = '#fffef0'; ctx.beginPath(); ctx.arc(mx, my, 3.2 * cf, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 11. Cached warm directional studio lighting + stage atmosphere
    ctx.drawImage(stageLight(stageIdx()), 0, 0);

    if (g.flash > 0) { ctx.fillStyle = g.flashCol || 'rgba(220,70,55,1)'; ctx.globalAlpha = g.flash * .32; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (g.banner > 0) {
      ctx.globalAlpha = Math.min(1, g.banner);
      E.clayRect(24, H * .36, W - 48, 108, 18, 'rgba(244,232,206,.95)', '#bfa880', 'rgba(255,252,240,.55)');
      E.textOutline('STAGE ' + (g.stage + 1) + ': ' + STAGES[stageIdx()].name.toUpperCase(), W / 2, H * .36 + 34, 28, '#ffd64d', '#4a3010');
      const stNews = (g.beta && stageIdx() === 3) ? 'Grow your grouped mini-squads into a giant battalion and crush the Fortress Gate!' : STAGES[stageIdx()].news;
      E.wrap(stNews, W / 2, H * .36 + 70, W - 82, 20, 15, '#473623');
      ctx.globalAlpha = 1;
    }
    if (g.tip > 0 && g.banner <= 0 && g.rows.length && !g.boss) {
      ctx.globalAlpha = Math.min(1, g.tip);
      E.textOutline('Shoot a gate to flip it blue!', W / 2, H * 0.56, 24, '#ffe875', '#4a3010');
      ctx.globalAlpha = 1;
    }
    if (g.won && g.winT > 1.05) {
      const pop = Math.min(1, (g.winT - 1.05) / 0.22);
      const sc = 0.72 + Math.sin(pop * Math.PI * 0.5) * 0.28 + (pop < 1 ? Math.sin(pop * Math.PI) * 0.08 : 0);
      ctx.save();
      ctx.translate(W / 2, H * 0.42); ctx.scale(sc, sc);
      E.clayRect(-210, -76, 420, 152, 22, 'rgba(246,235,210,.97)', '#bfa678', 'rgba(255,253,245,.6)');
      E.clayRect(-154, -92, 308, 34, 14, '#6b8c40', '#486028', 'rgba(255,255,240,.35)');
      E.text('STAGE ' + (g.stage + 1) + ' CLEAR!', 0, -75, 16, '#fffdf4', 'center', 900);
      E.textOutline(g.winName || 'BOSS DEFEATED!', 0, -34, 28, '#ffd84d', '#54350b');
      // 3-Star Stage Medal Reveal
      for (let si = 0; si < 3; si++) {
        const earned = si < g.winStarShown;
        const sx = (si - 1) * 56, sy = 14;
        E.textOutline('★', sx, sy, 42, earned ? '#ffd84d' : '#c9bda2', earned ? '#7a520c' : '#968a72');
      }
      E.text('+' + g.winBonus + ' BONUS COINS · HEADING TO SUPPLY STOP', 0, 56, 12.5, '#59442b', 'center', 900);
      ctx.restore();
    }
    hud(ctx);
  }

  function hud(ctx) {
    const g = G, h = g.hero, top = E.safeTop + 10, left = E.settings.side === 'right' ? 12 : 76, bw = W - 88;
    // Compact floating matte-clay HUD panel (frees ~75px more vertical playfield vs the old 180px black bar!)
    E.clayRect(left, top, bw, 56, 14, 'rgba(244,232,206,.94)', '#bfa982', 'rgba(255,252,240,.55)');
    // HP bar
    const hpW = bw * 0.54;
    ctx.fillStyle = '#c4b392'; E.roundRect(left + 10, top + 8, hpW, 20, 7); ctx.fill();
    ctx.fillStyle = h.hp / h.max > .35 ? '#6ba342' : '#d64c3c';
    E.roundRect(left + 10, top + 8, hpW * Math.max(0, h.hp / h.max), 20, 7); ctx.fill();
    E.text('HP ' + Math.ceil(h.hp) + '/' + Math.round(h.max), left + 18, top + 18, 12, '#fffdf5', 'left', 900);
    // Coins + Stage pill
    ctx.fillStyle = '#e5b43c'; ctx.beginPath(); ctx.arc(left + bw - 56, top + 18, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9c7316'; ctx.lineWidth = 2; ctx.stroke();
    E.text(g.coins + '', left + bw - 44, top + 18, 14, '#4a3414', 'left', 900);
    // Stage progress / boss HP bar
    const bs = g.boss;
    ctx.fillStyle = '#c4b392'; E.roundRect(left + 10, top + 34, bw - 20, 12, 5); ctx.fill();
    if (bs) { ctx.fillStyle = '#cf483a'; E.roundRect(left + 10, top + 34, (bw - 20) * Math.max(0, bs.hp / bs.max), 12, 5); ctx.fill(); }
    else { ctx.fillStyle = '#d88c3a'; E.roundRect(left + 10, top + 34, (bw - 20) * Math.min(1, g.sT / MARCH), 12, 5); ctx.fill(); }
    E.text('S' + (g.stage + 1) + ' ' + STAGES[stageIdx()].name + ' · ' + (g.df ? g.df.badge : '★'), left + 14, top + 40, 10, '#fffdf5', 'left', 900);
    E.text(bs ? bs.name + ' · 🛡-' + Math.round((bs.specRes || 0) * 100) + '%' : 'BOSS ' + Math.max(0, Math.ceil(MARCH - g.sT)) + 's', left + bw - 14, top + 40, 10, bs && bs.resT > 0 ? '#d8eeff' : '#4a2c14', 'right', 900);

    // 4 compact clay stat chips
    const slotTxt = g.beta ? (+rosterUsed().toFixed(1)) + '/' + g.rosterCap : g.allies.length + '/' + capT();
    const chips = [
      ['DMG', Math.round(g.st.dmg) + '/' + capD(), capOf('dmg')],
      ['RATE', g.st.rate.toFixed(1) + '/' + capR(), capOf('rate')],
      ['SHOTS', g.st.shots + '/' + capS(), capOf('shots')],
      [g.army > 0 ? 'ARMY' : g.beta ? 'SLOTS' : 'TEAM', g.army > 0 ? Math.round(g.army) : slotTxt, g.army === 0 && capOf('ally')],
    ];
    let x = left; const cw = (bw - 18) / 4;
    for (const [k, v, capped] of chips) {
      E.clayRect(x, top + 64, cw, 34, 10, capped ? '#f2cc52' : 'rgba(244,232,206,.92)', capped ? '#b08618' : '#c2ad86', null, false);
      E.text(k, x + cw / 2, top + 73, 10, capped ? '#593b08' : '#7a6549', 'center', 900);
      E.text(v + '', x + cw / 2, top + 87, 13, '#2f2316', 'center', 900);
      x += cw + 6;
    }

    // Slim XP + loadout strip
    const y3 = top + 104;
    ctx.fillStyle = 'rgba(42,27,12,.45)'; E.roundRect(left, y3, bw, 14, 6); ctx.fill();
    ctx.fillStyle = '#73b848'; E.roundRect(left, y3, bw * Math.min(1, g.xp / g.next), 14, 6); ctx.fill();
    const betaTag = g.beta && g.cmdr ? '★ ' + g.cmdr.short + ' · ' : '';
    E.text(betaTag + 'Lv ' + g.lvl + ' · ' + GUNS[g.gun].name + ' · ' + VEH[g.veh].name + (g.streak >= 2 ? ' · 🔥' + g.streak : ''), left + 8, y3 + 7, 10, '#fffdf5', 'left', 900);
    E.text('DPS ' + Math.round(dps()), left + bw - 8, y3 + 7, 10, '#ffe875', 'right', 900);

    // Active element badges (+ Beta evolution branch tags!)
    let bx = left;
    for (const k in g.build.types) {
      const lv = g.build.types[k];
      E.clayRect(bx, y3 + 18, 72, 18, 6, E.TYPES[k].col, 'rgba(0,0,0,.22)', null, false);
      E.text(E.TYPES[k].name + ' ' + '★'.repeat(lv), bx + 36, y3 + 27, 10, '#2a1d10', 'center', 900);
      bx += 76;
    }
    if (g.beta) {
      for (const bk in g.branches) {
        const br = BETA_BRANCHES[bk]; if (!br) continue;
        E.clayRect(bx, y3 + 18, 68, 18, 6, br.col, 'rgba(0,0,0,.25)', null, false);
        E.text(bk.toUpperCase(), bx + 34, y3 + 27, 9.5, '#2a1d10', 'center', 900);
        bx += 72;
      }
    }

    // Beta Mode: Squad Tactical Stance button (ROLES vs FOCUS) perched neatly above Command Strike!
    if (g.beta && !g.rallied) {
      const sr = stanceBtnRect(), isFocus = g.squadMode === 'focus';
      E.buttons.push({ id: 'stance', ...sr, pad: 4, onUp: toggleSquadMode });
      E.clayRect(sr.x, sr.y, sr.w, sr.h, 16, isFocus ? '#d45a36' : '#3d7fa8', isFocus ? '#8c321a' : '#255270', 'rgba(255,252,240,.42)');
      E.text(isFocus ? '◎ FOCUS' : '✦ ROLES', sr.x + sr.w / 2, sr.y + 20, 12.5, '#fffdf4', 'center', 900);
      E.text(isFocus ? 'MY LANE' : 'OWN TGT', sr.x + sr.w / 2, sr.y + 39, 9.5, isFocus ? '#ffe3cc' : '#d6f0ff', 'center', 800);
    }
    // Tactile Command Strike thumb button (label matches equipped Toy Box strike!)
    const br = barrageBtnRect(), ready = g.charge >= 100, st = E.strikeObj();
    E.buttons.push({ id: 'barrage', ...br, onUp: triggerBarrage });
    const pulse = ready ? 1 + Math.sin(E.t * 9) * 0.05 : 1;
    ctx.save(); ctx.translate(br.x + br.w / 2, br.y + br.h / 2); ctx.scale(pulse, pulse);
    E.clayRect(-br.w / 2, -br.h / 2, br.w, br.h, 22, ready ? '#e8a832' : 'rgba(232,218,190,.82)', ready ? '#9c6812' : '#b29d78', 'rgba(255,252,240,.45)');
    ctx.strokeStyle = ready ? '#fff9d6' : st.col; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, br.w * .38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, g.charge / 100)); ctx.stroke();
    E.text(ready ? 'FIRE!' : Math.round(g.charge) + '%', 0, -5, ready ? 17 : 15, ready ? '#3d2404' : '#4a3824', 'center', 900);
    E.text(st.btn, 0, 14, 9.5, ready ? '#593408' : '#756044', 'center', 900);
    ctx.restore();
  }

  game.applyScenario = cfg => {
    const g = G, h = g.hero;
    if (!g || !cfg) return;
    if (typeof cfg.stage === 'number' && cfg.stage >= 1) {
      g.stage = Math.max(0, Math.floor(cfg.stage) - 1);
      if (g.stage >= 4) g.endless = true;
      for (const p of g.props) p.kind = pickPropKind(stageIdx());
      for (const d of g.roadDecor || []) d.k = decorKind(stageIdx());
    }
    if (typeof cfg.gun === 'number') g.gun = Math.max(0, Math.min(4, Math.floor(cfg.gun)));
    if (typeof cfg.veh === 'number') {
      g.veh = Math.max(0, Math.min(4, Math.floor(cfg.veh)));
      const up = E.meta.up || {}, rawHp = VEH[g.veh].hp + 12 * (up.hp || 0);
      h.max = g.beta && g.cmdr ? Math.round(rawHp * (g.cmdr.hpMul || 1)) : rawHp;
      h.hp = h.max;
    }
    if (typeof cfg.slots === 'number') g.rosterCap = Math.max(1, Math.min(12, Math.floor(cfg.slots)));
    if (typeof cfg.dmg === 'number') g.st.dmg = cfg.dmg;
    if (typeof cfg.rate === 'number') g.st.rate = cfg.rate;
    if (typeof cfg.shots === 'number') g.st.shots = Math.max(1, Math.floor(cfg.shots));
    if (typeof cfg.pierce === 'number') g.st.pierce = Math.max(0, Math.min(4, Math.floor(cfg.pierce)));
    if (typeof cfg.bounce === 'number') g.st.bounce = Math.max(0, Math.min(4, Math.floor(cfg.bounce)));
    if (typeof cfg.coins === 'number') { g.coins = cfg.coins; g.coinsTotal = Math.max(g.coinsTotal, cfg.coins); }
    if (typeof cfg.charge === 'number') g.charge = Math.max(0, Math.min(100, cfg.charge));
    if (cfg.types && typeof cfg.types === 'object') {
      g.build.types = {};
      for (const k in cfg.types) if (E.TYPES[k]) g.build.types[k] = Math.max(1, Math.min(3, Math.floor(cfg.types[k])));
    }
    if (cfg.passives && typeof cfg.passives === 'object') {
      for (const k in cfg.passives) if (E.PASSIVES[k]) g.build.passives[k] = Math.max(0, Math.min(3, Math.floor(cfg.passives[k])));
    }
    if (Array.isArray(cfg.relics)) {
      for (const r of cfg.relics) if (RELICS.some(x => x.k === r)) g.relics[r] = true;
    }
    if (Array.isArray(cfg.branches) && g.beta) {
      const cm = g.cmdr || E.cmdrObj();
      for (const bk of cfg.branches) {
        if (!BETA_BRANCHES[bk]) continue;
        g.branches[bk] = true;
        if (cm.favBranch && cm.favBranch.includes(bk)) g.branchMul = +(g.branchMul * 1.2).toFixed(2);
        if (bk === 'rail') g.st.pierce = Math.min(4, g.st.pierce + 2);
      }
    }
    clampStats();
    g.fx = fx();
    h.y = H * (g.beta ? 0.66 : 0.8);
    const hy = heroY();
    if (g.beta && stageIdx() === 3) {
      // Stage 4 Beta Finale: Grouped Mini-Squads!
      enterBetaFinale();
      if (cfg.squad) {
        g.squads = { rifle: 0, rocket: 0, tank: 0, bike: 0, jeep: 0, heli: 0 };
        if (Array.isArray(cfg.squad)) {
          for (const item of cfg.squad) {
            const [k, nStr] = String(item).split(':');
            if (E.ARCHETYPES[k] && k !== 'jet') g.squads[k] = Math.min(250, (g.squads[k] || 0) + (nStr != null ? Number(nStr) : 6));
          }
        } else if (typeof cfg.squad === 'object') {
          for (const k in cfg.squad) if (E.ARCHETYPES[k] && k !== 'jet') g.squads[k] = Math.min(250, Math.max(0, Number(cfg.squad[k]) || 0));
        }
        syncBetaArmy();
      }
      g.camZoom = g.targetZoom;
      layoutArmy(hy);
    } else if (g.beta && cfg.squad) {
      g.allies.length = 0;
      const list = Array.isArray(cfg.squad) ? cfg.squad : Object.entries(cfg.squad).flatMap(([k, n]) => Array.from({ length: Number(n) || 0 }, () => k + ':0'));
      if (list.length > g.rosterCap) g.rosterCap = Math.min(12, list.length);
      const cm = g.cmdr || E.cmdrObj();
      for (const entry of list) {
        const isObj = entry && typeof entry === 'object';
        const parts = isObj ? [entry.kind, entry.star] : String(entry).split(':');
        const k = parts[0], star = Math.max(0, Math.min(3, Number(parts[1]) || 0));
        if (!E.ARCHETYPES[k] || k === 'jet') continue;
        const us = unitStats(k, star);
        const maxFuel = k === 'heli' ? 11 * (cm.fuelMul || 1) * (1 + (g.fuelBonus || 0)) : 0;
        g.allies.push({
          kind: k, star, mergePop: 0, x: h.x, y: hy + (k === 'heli' ? -24 : 64),
          vx: 0, vy: 0, bank: 0, rec: 0, treadT: 0, inv: 0, hp: us.hp, max: us.hp, hitT: 0,
          fireCd: E.rr(0.05, 0.3), auxCd: E.rr(1.0, 2.2), turAng: -Math.PI / 2,
          state: 'form', fuel: maxFuel, maxFuel, tetherT: 0,
        });
      }
      // Snap each spawned unit directly into its bottom firing-line slot
      for (let i = 0; i < g.allies.length; i++) {
        const sl = allySlot(i);
        g.allies[i].x = Math.max(40, Math.min(W - 40, sl.abs ? sl.x : h.x + sl.dx));
        g.allies[i].y = Math.max(125, Math.min(H - 42 - E.safeBot, sl.abs ? sl.y : hy + sl.dy));
      }
    } else if (g.beta) {
      for (const a of g.allies) { const us = unitStats(a.kind, a.star); a.max = us.hp; a.hp = us.hp; }
    }
    if (typeof cfg.sT === 'number') g.sT = Math.max(0, cfg.sT);
    g.banner = 1.6;
    if (cfg.boss) {
      g.enemies.length = 0; g.rows.length = 0;
      spawnBoss();
      if (g.boss) g.boss.y = g.boss.ty;
    }
    if (cfg.shop) stageClear();
  };

  E.test.game = () => G;
  E.test.spawn = (k, x, y, extra) => spawnEnemy(k, x, y, extra);
  E.test.boss = k => { G.stage = k; G.enemies.length = 0; spawnBoss(); G.boss.y = G.boss.ty; };
  E.test.rally = () => { G.stage = 3; evolve('army'); };
  E.test.branch = t => openBranchEvo(t || 2);
  E.boot(game);
})();
