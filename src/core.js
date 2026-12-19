// ===== Crowd Gate greybox core: canvas, input, menus, audio, upgrades, test hook =====
'use strict';
const E = (() => {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const W = 540;
  let H = 900, scale = 1, ox = 0, oy = 0, dpr = 1, safeTop = 0, safeBot = 0;
  const E = { W, get H() { return H; }, ctx, cv, t: 0, tick: 0, game: null, menu: null, scene: 'launch',
    perf: { avg: 0, max: 0, last: 0, samples: [] }, settings: { stick: 'floating', stickSize: 1, side: 'right', sfx: 0.7 } };
  try { Object.assign(E.settings, JSON.parse(localStorage.getItem('claybrigade.settings') || '{}')); } catch (e) {}
  E.saveSettings = () => { try { localStorage.setItem('claybrigade.settings', JSON.stringify(E.settings)); } catch (e) {} };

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

  // ---------- audio ----------
  let ac = null, master = null, budget = 0; const lastPlay = {};
  function unlockAudio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } catch (e) { return; } }
    if (ac.state === 'suspended') ac.resume();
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
    gateGood: () => { tone(520, .12, 'square', .18, 1040); tone(780, .12, 'square', .1, 1560, .06); },
    gateBad: () => tone(300, .25, 'sawtooth', .18, 90),
    shoot: () => tone(900, .04, 'square', .04, 500),
    hit: () => noise(.05, 1800, .2, 2),
    kill: () => { noise(.08, 900, .25); tone(220, .06, 'triangle', .1, 110); },
    gem: () => tone(1200 + Math.random() * 300, .05, 'sine', .08),
    level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .12, 'square', .12, 0, i * .07)),
    pick: () => tone(660, .08, 'square', .14, 990),
    move: () => tone(440, .03, 'square', .06),
    fuse: () => { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .18, 'triangle', .14, 0, i * .05)); noise(.5, 600, .15, .5); },
    hurt: () => { tone(160, .2, 'sawtooth', .2, 60); noise(.15, 400, .2); },
    boom: () => { noise(.6, 200, .5, .7); tone(90, .5, 'sine', .3, 30); },
    flip: () => tone(180, .05, 'square', .12, 120),
    bump: () => tone(700, .06, 'triangle', .14, 350),
    win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .25, 'square', .14, 0, i * .1)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .3, 'sawtooth', .12, 0, i * .15)),
  };
  // pitched blip for combo ladders: n = semitones above A4
  E.blip = (n, type) => {
    if (!ac || ac.state !== 'running' || budget <= 0) return; budget--; master.gain.value = E.settings.sfx;
    const f = 440 * Math.pow(2, Math.min(36, n) / 12); try { tone(f, .09, type || 'triangle', .16, f * 1.5); } catch (e) {}
  };
  E.sfx = name => {
    if (!ac || ac.state !== 'running' || budget <= 0) return;
    const now = performance.now(); if (lastPlay[name] && now - lastPlay[name] < 45) return;
    lastPlay[name] = now; budget--; master.gain.value = E.settings.sfx;
    try { SFX[name] && SFX[name](); } catch (e) {}
  };

  // ---------- input ----------
  const keys = {}; const pressed = {};
  E.input = { ax: 0, ay: 0, mode: 'touch', stick: null, pad: null, padType: 'xbox' };
  const setMode = m => { if (E.input.mode !== m) { E.input.mode = m; } };
  const PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'];
  addEventListener('keydown', e => {
    if (PREVENT.includes(e.code)) e.preventDefault();
    setMode('keyboard');
    if (!keys[e.code]) pressed[e.code] = true;
    keys[e.code] = true;
  });
  addEventListener('keyup', e => { keys[e.code] = false; unlockAudio(); });
  E.key = c => !!keys[c];
  E.keyPressed = c => { if (pressed[c]) { pressed[c] = false; return true; } return false; };

  const ptrs = new Map(); // id -> {x,y,sx,sy,t,moved,isStick,btn}
  E.buttons = []; // in-game buttons registered each frame by game: {id,x,y,w,h,label,onDown,onUp,held}
  E.held = {};
  function hitBtn(x, y) { for (const b of E.buttons) { const pad = 10; if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) return b; } return null; }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    window.focus(); cv.focus();
    setMode(e.pointerType === 'mouse' ? 'mouse' : 'touch');
    const [x, y] = E.toLogical(e.clientX, e.clientY);
    const p = { x, y, sx: x, sy: y, t: performance.now(), moved: false, isStick: false, btn: null };
    ptrs.set(e.pointerId, p);
    if (E.menu) return;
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
    p.x = x; p.y = y; if (Math.hypot(x - p.sx, y - p.sy) > 12) p.moved = true;
    if (p.isStick && E.input.stick) { E.input.stick.x = x; E.input.stick.y = y; }
    else if (!E.menu && E.game && E.game.onPointer && !p.btn) E.game.onPointer('move', x, y, p);
  });
  function up(e) {
    const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
    unlockAudio();
    if (p.isStick) { E.input.stick = null; return; }
    if (p.btn) { E.held[p.btn.id] = false; p.btn.onUp && p.btn.onUp(); return; }
    if (E.menu) { if (!p.moved) menuTap(p.x, p.y); return; }
    if (E.game && E.game.onPointer) E.game.onPointer('up', p.x, p.y, p);
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  addEventListener('click', unlockAudio); addEventListener('touchend', unlockAudio);
  cv.addEventListener('wheel', e => { if (E.menu) { e.preventDefault(); } }, { passive: false });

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
    // edge-detect directional presses for menu nav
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

  // ---------- menus ----------
  // menu: {title, sub, items:[{label, sub, col, act, key}], sel, confirmTouch, armed, openedAt, back}
  E.openMenu = m => { m.sel = m.sel || 0; m.openedAt = performance.now(); m.armed = -1; E.menu = m; layoutMenu(m); };
  E.closeMenu = () => { E.menu = null; };
  function layoutMenu(m) {
    const n = m.items.length, top = m.top || Math.max(E.safeTop + 150, H * 0.26), ih = m.itemH || 96, gap = 14, w = W - 60;
    m.rects = m.items.map((it, i) => ({ x: 30, y: top + i * (ih + gap), w, h: ih }));
  }
  function menuActivate(i, viaTouch) {
    const m = E.menu; if (!m) return; const it = m.items[i]; if (!it || it.disabled) return;
    if (performance.now() - m.openedAt < 350) return;
    if (viaTouch && m.confirmTouch && m.armed !== i) { m.armed = i; m.sel = i; E.sfx('move'); return; }
    E.sfx('pick'); const act = it.act; E.closeMenu(); act && act();
  }
  function menuTap(x, y) {
    const m = E.menu; if (!m) return;
    m.rects.forEach((r, i) => { if (x > r.x - 6 && x < r.x + r.w + 6 && y > r.y - 6 && y < r.y + r.h + 6) { m.sel = i; menuActivate(i, E.input.mode === 'touch'); } });
  }
  function menuKeys() {
    const m = E.menu; if (!m) return;
    const n = m.items.length; const mv = d => { m.sel = (m.sel + d + n) % n; m.armed = -1; E.sfx('move'); };
    if (E.keyPressed('ArrowUp') | E.keyPressed('KeyW') | E.keyPressed('PadDirU') | E.keyPressed('ArrowLeft') | E.keyPressed('PadDirL')) mv(-1);
    if (E.keyPressed('ArrowDown') | E.keyPressed('KeyS') | E.keyPressed('PadDirD') | E.keyPressed('ArrowRight') | E.keyPressed('PadDirR')) mv(1);
    if (E.keyPressed('Enter') | E.keyPressed('Space') | E.keyPressed('Pad0')) menuActivate(m.sel, false);
    for (let i = 0; i < n; i++) if (E.keyPressed('Digit' + (i + 1))) menuActivate(i, false);
    for (let i = 0; i < n; i++) { const k = m.items[i].key; if (k && E.keyPressed('Key' + k)) menuActivate(i, false); }
    if (m.back && (E.keyPressed('Escape') | E.keyPressed('KeyX') | E.keyPressed('Pad1') | E.keyPressed('Pad9'))) { const b = m.back; E.closeMenu(); b(); }
  }
  E.roundRect = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  E.text = (s, x, y, size, col, align, weight) => { ctx.font = (weight || 800) + ' ' + size + 'px system-ui,-apple-system,Segoe UI,sans-serif'; ctx.fillStyle = col || '#fff'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };
  E.wrap = (s, x, y, maxW, lh, size, col) => {
    ctx.font = '600 ' + size + 'px system-ui,-apple-system,Segoe UI,sans-serif'; const lines = [];
    for (const para of s.split('\n')) { let cur = ''; for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); }
    lines.forEach((l, i) => E.text(l, x, y + i * lh, size, col, 'center', 600)); return lines.length;
  };
  E.textOutline = (s, x, y, size, col, out) => { ctx.font = '900 ' + size + 'px system-ui,-apple-system,Segoe UI,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = out || '#0b1020'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y); };
  function drawMenu() {
    const m = E.menu; if (!m) return; layoutMenu(m);
    if (!m.noDim) ctx.fillStyle = 'rgba(8,12,28,.82)', ctx.fillRect(-ox / scale, -oy / scale, (innerWidth) / scale, innerHeight / scale);
    if (m.title) E.text(m.title, W / 2, m.rects[0].y - (m.sub ? 84 : 50), 38, m.titleCol || '#fff');
    if (m.sub) E.wrap(m.sub, W / 2, m.rects[0].y - 36, W - 40, 22, 18, '#b8c4e8');
    m.items.forEach((it, i) => {
      const r = m.rects[i], sel = i === m.sel && E.input.mode !== 'touch' || m.armed === i;
      E.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fillStyle = it.disabled ? '#1b2140' : '#222a52'; ctx.fill();
      ctx.lineWidth = sel ? 5 : 2; ctx.strokeStyle = sel ? '#ffe14d' : '#4a558c'; ctx.stroke();
      if (m.big) { E.roundRect(r.x, r.y, r.w, r.h, 18); ctx.fillStyle = '#ffd23d'; ctx.fill(); if (sel) { ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke(); } E.text(it.label, r.x + r.w / 2, r.y + r.h / 2, 44, '#1a1300'); return; }
      if (it.col) { ctx.fillStyle = it.col; E.roundRect(r.x + 14, r.y + 14, 22, r.h - 28, 6); ctx.fill(); }
      const tx = r.x + (it.col ? 52 : 24);
      if (m.armed === i) { E.text(m.confirmLabel || 'TAP AGAIN TO PICK', r.x + r.w / 2, r.y + r.h / 2, 24, '#ffe14d'); return; }
      E.text(it.label, tx, r.y + (it.sub ? r.h * 0.34 : r.h / 2), 24, it.disabled ? '#667' : '#fff', 'left');
      if (it.sub) E.text(it.sub, tx, r.y + r.h * 0.7, 16, '#aab6dd', 'left', 600);
      if (E.input.mode === 'keyboard') E.text(String(i + 1), r.x + r.w - 22, r.y + 22, 16, '#7f8bb8');
    });
    drawHintBar();
  }
  function drawHintBar() {
    const mode = E.input.mode; if (mode === 'touch') return;
    const y = H - 30 - E.safeBot;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, y - 22, W, 44);
    let hints;
    if (mode === 'pad') { const g = { xbox: ['A', 'B'], ps: ['✕', '○'], switch: ['B', 'A'] }[E.input.padType]; hints = [['✥', 'move'], [g[0], 'select'], [g[1], 'back']]; }
    else hints = [['↑↓', 'move'], ['Space', 'select'], ['1-3', 'quick pick'], ['Esc', 'back']];
    let x = 20;
    for (const [k, l] of hints) {
      ctx.font = '800 16px system-ui'; const kw = ctx.measureText(k).width + 16;
      E.roundRect(x, y - 13, kw, 26, 6); ctx.fillStyle = '#e8ecff'; ctx.fill(); E.text(k, x + kw / 2, y, 16, '#111', 'center');
      x += kw + 6; ctx.font = '600 16px system-ui'; const lw = ctx.measureText(l).width; E.text(l, x, y, 16, '#dde', 'left', 600); x += lw + 18;
    }
  }

  // ---------- upgrades (shared model) ----------
  E.TYPES = {
    rifle: { name: 'Rifle', col: '#4f7cff', desc: 'Fast straight shots' },
    fire: { name: 'Fire', col: '#ff8a3d', desc: 'Short flame, burns' },
    ice: { name: 'Ice', col: '#a6f6ff', desc: 'Slows what it hits' },
    steam: { name: 'Steam', col: '#e8e8ff', desc: 'FUSION: scalding cloud, slows + burns', fusion: ['fire', 'ice'] },
    flak: { name: 'Flak', col: '#ffd23d', desc: 'FUSION: exploding shells', fusion: ['rifle', 'fire'] },
    rail: { name: 'Rail', col: '#b07bff', desc: 'FUSION: piercing freeze beam', fusion: ['rifle', 'ice'] },
  };
  E.PASSIVES = {
    rate: { name: 'Drill Sergeant', desc: '+25% fire rate' },
    magnet: { name: 'Magnet', desc: '+60% XP pickup range' },
    gates: { name: 'Lucky Gates', desc: 'Good gates +25%' },
    armor: { name: 'Shields', desc: '-25% losses from hits' },
  };
  E.fusionOf = (a, b) => { for (const k in E.TYPES) { const f = E.TYPES[k].fusion; if (f && ((f[0] === a && f[1] === b) || (f[0] === b && f[1] === a))) return k; } return null; };
  // build: {types:{rifle:1}, passives:{}, maxTypes}
  E.offers = (build, opts) => {
    opts = opts || {};
    const pool = [];
    const ownedBase = Object.keys(build.types);
    if (ownedBase.length < (build.maxTypes || 4)) for (const k of ['rifle', 'fire', 'ice']) if (!build.types[k]) pool.push({ kind: 'new', k, w: 3 });
    for (const k of ownedBase) if (build.types[k] < 3) pool.push({ kind: 'up', k, w: 4 });
    if (!opts.noPassives) for (const k in E.PASSIVES) if ((build.passives[k] || 0) < 3) pool.push({ kind: 'pas', k, w: 2 });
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
    if (o.kind === 'up') return { label: E.TYPES[o.k].name + ' → Lv ' + (build.types[o.k] + 1) + (build.types[o.k] + 1 === 3 ? ' (MAX, can fuse)' : ''), sub: 'More damage and units', col: E.TYPES[o.k].col };
    if (o.kind === 'pas') return { label: E.PASSIVES[o.k].name + ' ' + ((build.passives[o.k] || 0) + 1) + '/3', sub: E.PASSIVES[o.k].desc, col: '#9aa3c7' };
    if (o.kind === 'custom') return { label: o.label, sub: o.sub, col: o.col };
    if (o.kind === 'fuse') return { label: 'FUSE: ' + E.TYPES[o.a].name + ' + ' + E.TYPES[o.b].name + ' → ' + E.TYPES[o.k].name, sub: E.TYPES[o.k].desc, col: E.TYPES[o.k].col };
    return { label: '+20 soldiers', sub: 'Everything is maxed', col: '#5f5' };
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
    E.openMenu({ title: 'LEVEL UP', sub: 'Pick one', confirmTouch: true, items: offers.map(o => Object.assign(E.offerItem(o, build), { act: () => { E.applyOffer(o, build); onPicked(o); } })) });
  };

  // ---------- floating text / particles ----------
  E.fx = [];
  E.pop = (x, y, s, col, size) => E.fx.push({ x, y, s, col, size: size || 28, t: 0, life: 0.9, kind: 'text' });
  E.burst = (x, y, col, n) => { for (let i = 0; i < n; i++) E.fx.push({ x, y, vx: E.rr(-1, 1) * 180, vy: E.rr(-1, 1) * 180, col, t: 0, life: E.rr(.25, .5), kind: 'p' }); };
  function updFx(dt) {
    for (let i = E.fx.length - 1; i >= 0; i--) { const f = E.fx[i]; f.t += dt; if (f.kind === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; } else f.y -= 40 * dt; if (f.t > f.life) E.fx.splice(i, 1); }
    if (E.fx.length > 400) E.fx.splice(0, E.fx.length - 400);
  }
  function drawFx() {
    for (const f of E.fx) {
      const a = 1 - f.t / f.life; ctx.globalAlpha = Math.max(0, a);
      if (f.kind === 'p') { ctx.fillStyle = f.col; ctx.fillRect(f.x - 3, f.y - 3, 6, 6); }
      else E.textOutline(f.s, f.x, f.y, f.size, f.col);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- scenes ----------
  E.pauseBtnRect = () => ({ x: E.settings.side === 'right' ? W - 78 : 14, y: E.safeTop + 12, w: 64, h: 64 });
  function openPause() {
    if (E.scene !== 'play' || E.menu) return;
    const stickLabels = { floating: 'Floating', 'fixed-left': 'Fixed left', 'fixed-right': 'Fixed right', off: 'Off' };
    const order = ['floating', 'fixed-left', 'fixed-right', 'off'];
    E.openMenu({ title: 'PAUSED', sub: E.game.title, back: () => {}, items: [
      { label: 'Resume', key: 'R', act: () => {} },
      { label: 'Stick: ' + stickLabels[E.settings.stick], sub: 'Tap to change', key: 'S', act: () => { E.settings.stick = order[(order.indexOf(E.settings.stick) + 1) % 4]; E.saveSettings(); openPause(); } },
      { label: 'Stick size: ' + Math.round(E.settings.stickSize * 100) + '%', key: 'Z', act: () => { E.settings.stickSize = E.settings.stickSize >= 1.3 ? 0.7 : +(E.settings.stickSize + 0.15).toFixed(2); E.saveSettings(); openPause(); } },
      { label: 'Button side: ' + (E.settings.side === 'right' ? 'Right' : 'Left'), key: 'B', act: () => { E.settings.side = E.settings.side === 'right' ? 'left' : 'right'; E.saveSettings(); openPause(); } },
      { label: 'Sound: ' + Math.round(E.settings.sfx * 100) + '%', key: 'V', act: () => { E.settings.sfx = E.settings.sfx >= 1 ? 0 : +(E.settings.sfx + 0.25).toFixed(2); E.saveSettings(); openPause(); } },
      { label: 'Quit run', sub: 'Counts as a game over', key: 'Q', act: () => confirmQuit() },
    ], itemH: 74, top: Math.max(E.safeTop + 140, H * 0.2) });
  }
  function confirmQuit() {
    E.openMenu({ title: 'Quit this run?', sub: 'It counts as a game over. Greybox: nothing is saved.', back: openPause, items: [
      { label: 'Keep playing', key: 'K', act: () => {} },
      { label: 'Quit run', key: 'Q', act: () => endRun(false, 'Quit') },
    ] });
  }
  E.openPause = openPause;
  function endRun(win, reason) {
    E.scene = 'over'; E.sfx(win ? 'win' : 'lose');
    const st = E.game.summary ? E.game.summary() : '';
    E.openMenu({ title: win ? 'STAGE CLEAR!' : 'GAME OVER', titleCol: win ? '#7dff9a' : '#ff6b6b', sub: (reason ? reason + ' · ' : '') + st,
      items: [
        { label: 'Play again', key: 'R', act: () => startRun() },
        { label: 'Title screen', key: 'T', act: () => { E.scene = 'launch'; showLaunch(); } },
      ] });
  }
  E.endRun = endRun;
  function startRun() {
    E.fx.length = 0; E.closeMenu(); E.seed(E.test.seed || Date.now()); E.tick = 0; E.t = 0;
    E.perf.max = 0; E.perf.samples.length = 0;
    E.game.init(); E.scene = 'play';
  }
  E.startRun = startRun; E.showLaunch = () => showLaunch();
  function showLaunch() {
    E.scene = 'launch';
    E.openMenu({ title: '', noDim: true, big: true, items: [{ label: 'LAUNCH', key: 'L', act: () => { unlockAudio(); window.focus(); cv.focus(); startRun(); } }], top: H * 0.66, itemH: 110 });
  }

  // ---------- main loop ----------
  const DT = 1 / 60; let acc = 0, lastT = 0;
  function stepSim() {
    const t0 = performance.now();
    E.game.update(DT); updFx(DT); E.tick++; E.t += DT;
    const ms = performance.now() - t0;
    const s = E.perf.samples; s.push(ms); if (s.length > 120) s.shift();
    E.perf.last = ms; E.perf.avg = s.reduce((a, b) => a + b, 0) / s.length; if (E.tick > 30) E.perf.max = Math.max(E.perf.max, ms);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { lastT = now; return; }
    budget = 4;
    const el = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now;
    readAxis();
    if (E.menu) menuKeys();
    else if (E.scene === 'play') {
      if (E.keyPressed('Escape') | E.keyPressed('Pad9') | E.keyPressed('KeyP')) openPause();
      else { acc += el; let n = 0; while (acc >= DT && n < 5) { if (E.menu || E.scene !== 'play') { acc = 0; break; } stepSim(); acc -= DT; n++; } if (n >= 5) acc = 0; }
    }
    for (const k in pressed) if (k.startsWith('Pad')) pressed[k] = false;
    const d0 = performance.now(); draw(); const dm = performance.now() - d0; E.perf.draw = (E.perf.draw || dm) * 0.95 + dm * 0.05;
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    E.buttons = [];
    if (E.scene === 'launch') drawLaunch();
    else { E.game.draw(ctx); drawFx(); if (E.scene === 'play') drawHUDCommon(); }
    ctx.restore();
    drawMenu();
    // stick
    const s = E.input.stick;
    if (E.scene === 'play' && !E.menu && E.game.wantsStick && E.settings.stick !== 'off') {
      const fixed = E.settings.stick !== 'floating', r = 70 * E.settings.stickSize;
      const cx = s ? s.cx : fixed ? (E.settings.stick === 'fixed-left' ? 110 : W - 110) : null, cy = s ? s.cy : H - 140 - E.safeBot;
      if (cx !== null) {
        ctx.globalAlpha = s ? .5 : .25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s ? cx + E.input.ax * r : cx, s ? cy + E.input.ay * r : cy, r * .42, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
  }
  function drawLaunch() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e1a3a'); g.addColorStop(1, '#1d0e2a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    E.textOutline('CROWD GATE', W / 2, H * 0.18, 64, '#ffe14d');
    E.text(E.game.title, W / 2, H * 0.18 + 56, 28, '#9fd0ff');
    E.text('Greybox prototype · ' + E.game.blurb, W / 2, H * 0.18 + 92, 16, '#aab', 'center', 600);
    // character: leader + little crowd
    const cx = W / 2, cy = H * 0.45;
    if (E.game.drawLaunchHero) E.game.drawLaunchHero(ctx, cx, cy); else {
    for (let i = 0; i < 40; i++) { const a = i * 2.4 + E.t, rr = 30 + (i % 7) * 12; ctx.fillStyle = ['#4da3ff', '#ff8a3d', '#7fe7ff'][i % 3]; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + 40 + Math.sin(a) * rr * .5, 9, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#4da3ff'; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.fill(); }
    E.t += 1 / 60;
    E.wrap(E.game.howto, W / 2, H * 0.57, W - 60, 24, 18, '#cfd6f5');
  }
  function drawHUDCommon() {
    const r = E.pauseBtnRect();
    E.buttons.push({ id: 'pause', ...r, onUp: openPause });
    E.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fillStyle = 'rgba(20,26,56,.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8ecff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(r.x + 21, r.y + 18, 8, 28); ctx.fillRect(r.x + 35, r.y + 18, 8, 28);
    E.text('sim ' + E.perf.avg.toFixed(2) + ' ms/tick (max ' + E.perf.max.toFixed(1) + ') · draw ' + (E.perf.draw || 0).toFixed(1) + ' ms', 10, H - 12 - E.safeBot, 13, 'rgba(255,255,255,.55)', 'left', 600);
  }

  // ---------- test hook ----------
  E.test = { autopick: false, seed: 0,
    start(seed) { E.test.seed = seed || 1; startRun(); },
    step(n) { const t0 = performance.now(); for (let i = 0; i < n && E.scene === 'play' && !E.menu; i++) { readAxisScripted(); stepSim(); } return performance.now() - t0; },
    perf: () => ({ avg: +E.perf.avg.toFixed(3), max: +E.perf.max.toFixed(3) }),
    drawMs(n) { const t0 = performance.now(); for (let i = 0; i < n; i++) draw(); return +((performance.now() - t0) / n).toFixed(3); },
    tickMs(n) { const t0 = performance.now(); let k = 0; for (; k < n && E.scene === 'play' && !E.menu; k++) { readAxisScripted(); stepSim(); } return +((performance.now() - t0) / Math.max(1, k)).toFixed(3); },
    state: () => E.game.summaryObj ? E.game.summaryObj() : {}, scene: () => E.scene, menu: () => E.menu && E.menu.title,
    script: null, // function(tick) -> {x,y}
  };
  function readAxisScripted() { if (E.test.script) { const a = E.test.script === 'bot' ? E.game.bot() : E.test.script(E.tick); E.input.ax = a.x; E.input.ay = a.y; } }
  window.__cg = E.test;

  E.boot = game => {
    E.game = game; resize();
    cv.tabIndex = 0;
    showLaunch();
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => { if (document.hidden) openPause(); });
  };
  return E;
})();
