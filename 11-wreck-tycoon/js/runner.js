(function () {
'use strict';
// "Wreck Run": a demolition truck drives down the street on its own. Drag in any direction to swing the
// wrecking ball that way, tap to slam it down, and fire a charged special. Knock buildings down before
// the truck reaches them.
var M = window.Matter;
var Engine = M.Engine, Bodies = M.Bodies, Body = M.Body, Composite = M.Composite, Events = M.Events, Sleeping = M.Sleeping;

var GROUND = 820, STEP = 1000 / 120, SAVE_KEY = 'wreck-tycoon-run-v1';
var VIEW_TOP = GROUND - 600, VIEW_BOT = GROUND + 16;

var MAT = {
  wood: { hp: 1.6, d: 0.0016, val: 0.5, col: '#d39a5e', dark: '#9c6a3c' },
  roof: { hp: 1.6, d: 0.0012, val: 0.5, col: '#e0604a', dark: '#a8402f' },
  brick: { hp: 4.2, d: 0.0026, val: 0.8, col: '#c75b40', dark: '#8f3a28' },
  conc: { hp: 8, d: 0.003, val: 1.5, col: '#b3bcc7', dark: '#7b8794' },
  glass: { hp: 0.5, d: 0.001, val: 0.6, col: '#a8e2ff', dark: '#5fb6e0' },
  steel: { hp: 16, d: 0.004, val: 2.5, col: '#6f7d93', dark: '#46536a' },
  stone: { hp: 6, d: 0.0028, val: 1.2, col: '#e6d6b0', dark: '#b09d72' }
};
var HARD = { wood: 0.15, roof: 0.1, brick: 0.5, conc: 0.75, glass: 0.05, steel: 1, stone: 0.65 };

var UPG = [
  { id: 'weight', base: 15, mul: 1.55, max: 60, color: '#ff5e57' },
  { id: 'chain', base: 20, mul: 1.75, max: 12, color: '#ff9f43' },
  { id: 'fuel', base: 12, mul: 1.6, max: 40, color: '#4fc3f7' },
  { id: 'value', base: 25, mul: 1.65, max: 80, color: '#ffd23f' }
];
var ICONS = {
  weight: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 3a7 7 0 11-4 0z" fill="#fff"/><circle cx="12" cy="14" r="2.2" fill="#ff5e57"/></svg>',
  chain: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><rect x="3" y="9" width="9" height="6" rx="3"/><rect x="12" y="9" width="9" height="6" rx="3"/></svg>',
  fuel: '<svg viewBox="0 0 24 24"><path d="M5 4h9v16H5z" fill="#fff"/><path d="M7 7h5v4H7z" fill="#4fc3f7"/><path d="M14 9l3 2v7a1.5 1.5 0 003 0V8l-3-3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  value: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#fff"/><path d="M12 6.5v11M15 8.8c-.7-.9-1.8-1.3-3-1.3-1.8 0-3 .9-3 2.2 0 3.3 6.2 1.6 6.2 5 0 1.3-1.3 2.3-3.2 2.3-1.3 0-2.5-.5-3.2-1.4" fill="none" stroke="#2c3550" stroke-width="2" stroke-linecap="round"/></svg>',
  mega: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="9" fill="#fff"/><path d="M12 1v4M4 4l3 3M20 4l-3 3" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
  bomb: '<svg viewBox="0 0 24 24"><circle cx="11" cy="14" r="8" fill="#fff"/><path d="M15 7l3-3" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M19 2l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#ffd23f"/></svg>',
  spin: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M20 12a8 8 0 11-3-6.2"/><path d="M17 2v4h-4"/><circle cx="12" cy="12" r="2.5" fill="#fff"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#c48a00" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#c48a00" stroke-width="2"/></svg>',
  musicOn: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M9 17V5l11-2v12" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="15.5" r="3"/></svg>',
  musicOff: '<svg viewBox="0 0 24 24" fill="#fff" opacity=".55"><path d="M9 17V5l11-2v12" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="15.5" r="3"/><path d="M3 3l18 18" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>'
};

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function fmt(n) {
  n = Math.floor(n);
  if (n < 1000) return '' + n;
  var u = ['K', 'M', 'B', 'T', 'Qa', 'Qi'], i = -1;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i];
}
function shade(hex) {
  var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 'rgb(' + Math.round(r * 0.68) + ',' + Math.round(g * 0.68) + ',' + Math.round(b * 0.68) + ')';
}

// ---------- state ----------
var S = null;
var engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
engine.gravity.y = 2.2;
var world = engine.world;
var ground = Bodies.rectangle(0, GROUND + 100, 400000, 200, { isStatic: true, friction: 1, label: 'ground' });
Composite.add(world, ground);

var truck = { x: 0, v: 0, wheel: 0, bump: 0 };
var ball = null, holding = false, held = 0;
// drag-to-swing input: drag vector from where the finger went down (screen px)
var drag = { on: false, sx: 0, sy: 0, x: 0, y: 0, keys: {} };
var slamT = 0, slamCool = 0, slamHit = false, ropeMul = 1;
var energy = 0, spType = 'mega', spEnd = 0, spActive = '', ballScale = 1, bombArmed = false;
var SP_TYPES = ['mega', 'bomb', 'spin'];
var bldgs = [], debris = [], dusts = [], pops = [], kills = [], queue = [];
var nextX = 0, now = 0, freeze = 0, freezeCool = 0, trauma = 0, flash = 0, cashBump = 0;
var run = null; // { state: 'ready'|'go'|'over', fuel, coins, built, cleared, best, combo, feverT }
var comboN = 0, comboT = 0, popAcc = 0, popT = 0, popX = 0, popY = 0;
var boostUntil = 0, started = false;
var earnSec = 0, earnHist = [], earnClock = 0;

function lv(id) { return S.lv[id] || 0; }
function stat() {
  var L = 250 + 16 * lv('chain');
  return {
    r: Math.min(52, 34 + 0.5 * lv('weight')),
    dmg: Math.pow(1.25, lv('weight')),
    dens: 0.03 * Math.pow(1.17, lv('weight')),
    L: L,
    fuel: 100 * (1 + 0.15 * lv('fuel')),
    value: Math.pow(1.18, lv('value'))
  };
}
function ballR() { return stat().r * ballScale; }
function ropeL() { return stat().L * ropeMul; }
function cost(u) { return Math.ceil(u.base * Math.pow(u.mul, lv(u.id))); }
function pivot() { var st = stat(); return { x: truck.x + 165, y: GROUND - st.L - st.r - 40 }; }
function level() { return 1 + Math.floor(truck.x / 2600); }
function lvMul(l) { return { hp: Math.pow(1.45, l - 1), mass: Math.pow(1.2, l - 1), val: Math.pow(1.35, l - 1) }; }

// ---------- ball & rope ----------
function makeBall() {
  var st = stat(), p = pivot();
  var x = ball ? ball.position.x : p.x, y = ball ? ball.position.y : p.y + st.L;
  var v = ball ? ball.velocity : { x: 0, y: 0 };
  if (ball) Composite.remove(world, ball);
  ball = Bodies.circle(x, y, st.r * ballScale, { density: st.dens * (ballScale > 1 ? 1.6 : 1), frictionAir: 0.004, restitution: 0.1, friction: 0.4, label: 'ball' });
  ball.sleepThreshold = Infinity;
  Body.setVelocity(ball, v);
  Composite.add(world, ball);
}
// dragging steers the ball around the hook toward the drag direction, like a motor on the boom
function dragVec() {
  var k = drag.keys, kx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), ky = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0);
  if (kx || ky) return { x: kx, y: ky, s: 1 };
  if (!holding) return null;
  var dx = drag.x - drag.sx, dy = drag.y - drag.sy, d = Math.hypot(dx, dy);
  if (d < 14) return null;
  return { x: dx / d, y: dy / d, s: clamp(d / (CH * 0.15), 0.5, 1) };
}
function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function swingForce() {
  if (run.state === 'over') return;
  var p = pivot(), dx = ball.position.x - p.x, dy = ball.position.y - p.y;
  var th = Math.atan2(dx, dy); // 0 = hanging straight down, positive = forward
  var t = { x: Math.cos(th), y: -Math.sin(th) }, g = ball.mass * engine.gravity.y * engine.gravity.scale;
  var k = 0;
  if (spActive === 'spin') k = 3.2;
  else {
    var v = dragVec();
    if (!v) return;
    var e = angDiff(Math.atan2(v.x, v.y), th);
    k = clamp(e * 2.2, -1, 1) * 1.7 * v.s;
  }
  Body.applyForce(ball, ball.position, { x: t.x * g * k, y: t.y * g * k });
}
function ropeStep() {
  var L = ropeL(), p = pivot();
  var dx = ball.position.x - p.x, dy = ball.position.y - p.y, d = Math.hypot(dx, dy) || 1;
  if (d <= L) return;
  var nx = dx / d, ny = dy / d;
  Body.setPosition(ball, { x: p.x + nx * L, y: p.y + ny * L });
  var tvx = truck.v * STEP / 1000;
  var rvx = ball.velocity.x - tvx, rvy = ball.velocity.y;
  var radial = rvx * nx + rvy * ny;
  if (radial > 0) Body.setVelocity(ball, { x: ball.velocity.x - nx * radial, y: ball.velocity.y - ny * radial });
}

// ---------- slam & specials ----------
// tap: let the chain out and drive the ball straight down; the first thing it hits gets a shockwave
function slam() {
  if (run.state !== 'go' || now < slamCool) return;
  slamCool = now + 0.8; slamT = now + 0.7; slamHit = false;
  var tv = truck.v * STEP / 1000;
  Body.setVelocity(ball, { x: tv + (ball.velocity.x - tv) * 0.35, y: Math.max(0, ball.velocity.y) + 11 });
  S.tutSlam = true;
  SFX.pop();
}
function slamming() { return now < slamT; }
function shockwave(x, y, R, power) {
  var st = stat();
  bldgs.forEach(function (B) {
    if (B.x1 < x - R || B.x0 > x + R) return;
    var hit = false;
    B.blocks.forEach(function (b) {
      var d = Math.hypot(b.position.x - x, b.position.y - y);
      if (d > R || b.wt.dead) return;
      hit = true;
      var f = 1 - d / R;
      damage(b, power * f * st.dmg * (b.wt.cap ? 2 : 1), null);
      Body.applyForce(b, b.position, { x: (b.position.x - x) / (d || 1) * b.mass * 0.02 * f, y: -b.mass * 0.03 * f });
    });
    if (hit) { wakeBuilding(B); if (now - B.lastHit > 0.5) { B.hits++; B.lastHit = now; } }
  });
  dusts.push({ x: x, y: y, r: R * 0.35, vr: R * 1.6, life: 0.45, t: 0 });
  trauma = Math.min(1, trauma + 0.3 + power * 0.01); vibrate(35);
}
function addEnergy(n) {
  if (!run || run.state !== 'go' || spActive) return;
  var was = energy;
  energy = Math.min(1, energy + n);
  if (energy >= 1 && was < 1) { spType = SP_TYPES[Math.floor(Math.random() * SP_TYPES.length)]; SFX.upgrade(); }
}
function fireSpecial() {
  if (energy < 1 || spActive || !run || run.state !== 'go') return;
  energy = 0; spActive = spType; S.tutSp = true;
  banner(t('sp_' + spType)); flash = 0.2; SFX.fanfare();
  if (spType === 'mega') { ballScale = 1.6; makeBall(); spEnd = now + 6; }
  else if (spType === 'bomb') { bombArmed = true; spEnd = now + 6; }
  else { spEnd = now + 4; }
}
function endSpecial() {
  if (spActive === 'mega') { ballScale = 1; makeBall(); }
  bombArmed = false; spActive = '';
}
function explode(x, y) {
  bombArmed = false; spEnd = now + 0.3;
  shockwave(x, y, 300, 40);
  for (var i = 0; i < 14; i++) debris.push({ x: x, y: y, vx: rand(-500, 500), vy: rand(-700, -100), s: rand(8, 14), rot: 0, vr: rand(-10, 10), c: i % 2 ? '#ff8a3d' : '#ffd23f', age: 0, delay: 0.5, mag: false, val: 0 });
  flash = 0.45; SFX.collapse(1.6); freeze = 0.08;
}
function updateSlam(dt) {
  // chain lets out during a slam, then reels back in
  var want = slamming() ? 1.4 : 1;
  ropeMul += (want - ropeMul) * Math.min(1, dt * (want > ropeMul ? 20 : 3));
  if (slamming() && !slamHit && ball.position.y + ballR() >= GROUND - 4) { slamHit = true; slamT = now + 0.1; shockwave(ball.position.x, GROUND - 10, 170, 9); SFX.collapse(0.8); }
  if (bombArmed && ball.position.y + ballR() >= GROUND - 4) explode(ball.position.x, GROUND - 20);
  if (spActive && now > spEnd) endSpecial();
}

// ---------- buildings ----------
function blk(B, x, y, w, h, m, opts) {
  var mm = lvMul(B.lvl), mat = MAT[m];
  var o = { density: mat.d * 2.5 * mm.mass, friction: 0.9, frictionStatic: 1.4, restitution: 0.02 };
  var body = opts && opts.trap ? Bodies.trapezoid(x, y, w, h, opts.trap, o) : Bodies.rectangle(x, y, w, h, Object.assign(o, { chamfer: { radius: 1 } }));
  body.label = 'block';
  body.wt = { m: m, hp: mat.hp * mm.hp * (B.boss ? 1.8 : 1), mhp: 0, b: B, w: w, h: h, val: mat.val * mm.val, hitT: -9, col: (opts && opts.col) || mat.col, dark: (opts && opts.dark) || mat.dark, seed: Math.random() * 1000 };
  body.wt.mhp = body.wt.hp;
  B.blocks.push(body);
  return body;
}
var ROOFS = ['#e0604a', '#4f8fd6', '#5aa85a', '#d7a13a', '#9b6bd1'];
function bHouse(B, cx) {
  var w = 200, fh = 70, sh = 10, y = GROUND, rc = ROOFS[Math.floor(Math.random() * ROOFS.length)];
  for (var f = 0; f < 2; f++) {
    var cy = y - fh / 2;
    blk(B, cx - w / 2 + 7, cy, 14, fh, 'wood'); blk(B, cx, cy, 14, fh, 'wood'); blk(B, cx + w / 2 - 7, cy, 14, fh, 'wood');
    blk(B, cx - w / 4 - 1, cy + fh / 2 - 22, 66, 44, 'glass'); blk(B, cx + w / 4 + 1, cy + fh / 2 - 22, 66, 44, 'glass');
    y -= fh; blk(B, cx, y - sh / 2, w + 10, sh, 'wood', { col: '#b97c47', dark: '#83552d' }); y -= sh;
  }
  blk(B, cx, y - 26, w + 30, 52, 'roof', { trap: 0.9, col: rc, dark: shade(rc) });
  B.w = w + 30;
}
function bBrick(B, cx) {
  var w = 230, fh = 66, sh = 12, y = GROUND, bw = 30, bh = fh / 3;
  for (var f = 0; f < 3; f++) {
    var xs = [cx - w / 2 + bw / 2, cx, cx + w / 2 - bw / 2];
    for (var k = 0; k < 3; k++) for (var r = 0; r < 3; r++) blk(B, xs[k], y - bh * r - bh / 2, bw, bh, 'brick');
    var gw = (w - 3 * bw) / 2 - 4;
    blk(B, cx - (bw / 2 + gw / 2 + 2), y - 26, gw, 52, 'glass'); blk(B, cx + (bw / 2 + gw / 2 + 2), y - 26, gw, 52, 'glass');
    y -= fh; blk(B, cx, y - sh / 2, w + 8, sh, 'conc'); y -= sh;
  }
  B.w = w + 8;
}
function bOffice(B, cx, floors) {
  var w = 250, fh = 60, sh = 12, y = GROUND, cw = 16;
  for (var f = 0; f < floors; f++) {
    var xs = [cx - w / 2 + cw / 2, cx - w / 6, cx + w / 6, cx + w / 2 - cw / 2];
    xs.forEach(function (x) { blk(B, x, y - fh / 2, cw, fh, 'conc'); });
    for (var k = 0; k < 3; k++) { var gx = (xs[k] + xs[k + 1]) / 2, gw = xs[k + 1] - xs[k] - cw - 4; blk(B, gx, y - fh / 2 + 4, gw, fh - 8, 'glass'); }
    y -= fh; blk(B, cx, y - sh / 2, w + 10, sh, 'conc', { col: '#9aa5b2' }); y -= sh;
  }
  if (floors === 3 && B.lvl >= 2 && Math.random() < 0.6) {
    // armored roof: side hits barely scratch it, a slam from above cracks it
    var cap = blk(B, cx, y - 14, w + 10, 28, 'steel', { col: '#f2b632', dark: '#7a5a10' });
    cap.wt.cap = true; B.capped = true;
  }
  B.w = w + 10;
}
function pickKind(l) {
  var r = Math.random();
  if (l <= 1) return r < 0.7 ? 'house' : 'brick';
  if (l === 2) return r < 0.35 ? 'house' : r < 0.75 ? 'brick' : 'office3';
  if (l === 3) return r < 0.2 ? 'house' : r < 0.55 ? 'brick' : r < 0.85 ? 'office3' : 'office4';
  return r < 0.35 ? 'brick' : r < 0.7 ? 'office3' : 'office4';
}
function spawnBuilding(x) {
  var l = level(), kind = pickKind(l);
  var B = { kind: kind, lvl: Math.max(1, 1 + Math.floor(x / 2600)), blocks: [], hits: 0, lastHit: -9, cleared: false, total: 0, w: 220 };
  var cx = x + 130;
  if (kind === 'house') bHouse(B, cx); else if (kind === 'brick') bBrick(B, cx); else bOffice(B, cx, kind === 'office3' ? 3 : 4);
  B.cx = cx; B.x0 = cx - B.w / 2; B.x1 = cx + B.w / 2;
  B.total = B.blocks.length; B.value = 0;
  B.top = Math.min.apply(null, B.blocks.map(function (b) { return b.bounds.min.y; }));
  B.blocks.forEach(function (b) { B.value += b.wt.val; b.wt.ox = b.position.x; b.wt.oy = b.position.y; Sleeping.set(b, true); });
  Composite.add(world, B.blocks);
  bldgs.push(B);
  return B.x1;
}
function wakeBuilding(B) { B.blocks.forEach(function (b) { if (b.isSleeping) Sleeping.set(b, false); }); }
function fillStreet() {
  var ahead = truck.x + (CW / view.s) + 600;
  while (nextX < ahead) {
    var gap = rand(260, 420) - Math.min(120, level() * 12);
    nextX = spawnBuilding(nextX + gap);
  }
}

// ---------- collisions & damage ----------
var hitBuf = [];
Events.on(engine, 'collisionStart', function (e) {
  for (var i = 0; i < e.pairs.length; i++) {
    var p = e.pairs[i], a = p.bodyA, b = p.bodyB, n = p.collision.normal;
    var rv = Math.abs((b.velocity.x - a.velocity.x) * n.x + (b.velocity.y - a.velocity.y) * n.y);
    hitBuf.push([a, b, rv]);
  }
});
function processHits() {
  if (!hitBuf.length) return;
  var st = stat(), broke = 0, hard = 0, maxRv = 0;
  for (var i = 0; i < hitBuf.length; i++) {
    var a = hitBuf[i][0], b = hitBuf[i][1], rv = hitBuf[i][2];
    if (a.label === 'ball' || b.label === 'ball') {
      var o = a.label === 'ball' ? b : a;
      if (o.label !== 'block' || !o.wt) continue;
      var B = o.wt.b;
      wakeBuilding(B);
      if (rv > 1.2 && now - B.lastHit > 0.5) { B.hits++; B.lastHit = now; }
      maxRv = Math.max(maxRv, rv);
      if (bombArmed && rv > 1) { explode(ball.position.x, ball.position.y); continue; }
      var mul = (slamming() ? 1.6 : 1) * (spActive === 'mega' ? 2.5 : 1) * (spActive === 'spin' ? 1.5 : 1);
      if (o.wt.cap) mul *= slamming() && ball.position.y < o.position.y ? 3 : 0.25;
      if (slamming() && !slamHit && rv > 2) { slamHit = true; slamT = now + 0.15; queue.push({ t: now, fn: (function (x, y) { return function () { shockwave(x, y, 130, 7); }; })(ball.position.x, ball.position.y + ballR()) }); pops.push({ x: ball.position.x, y: ball.position.y - 50, text: t('slam'), c: '#ff8a3d', size: 26, t: 0, life: 0.7, vy: -40 }); }
      if (damage(o, rv * st.dmg * mul, null)) { broke++; hard = Math.max(hard, HARD[o.wt.m]); }
      else if (rv > 1) { SFX.thud(); trauma = Math.min(1, trauma + 0.08); }
    } else {
      if (rv < 4) continue;
      var e2 = (rv - 4) * 0.8;
      if (a.label === 'block' && a.wt) damage(a, e2 * mf(a, b), b);
      if (b.label === 'block' && b.wt) damage(b, e2 * mf(b, a), a);
    }
  }
  hitBuf.length = 0;
  if (broke) {
    SFX.crunch(hard, broke > 2);
    if (freezeCool <= 0) { freeze = Math.min(0.08, 0.03 + broke * 0.01 + hard * 0.02); freezeCool = 0.2; }
    trauma = Math.min(1, trauma + 0.12 + broke * 0.05 + maxRv * 0.02);
    vibrate(broke > 2 ? 30 : 12);
  }
}
function mf(self, other) { if (other.isStatic) return 1.2; if (!other.wt) return 1; return clamp(Math.sqrt(other.mass / self.mass), 0.3, 2.5); }
function damage(body, dmg, other) {
  var w = body.wt;
  if (!w || w.dead || dmg <= 0.05) return false;
  w.hp -= dmg; w.hitT = now;
  if (w.hp > 0) return false;
  w.dead = true;
  kills.push({ body: body, chain: other && other.wt && other.wt.b !== w.b && !other.isStatic });
  return true;
}
function fever() { return run && run.feverT > now; }
function processKills() {
  if (!kills.length) return;
  var st = stat();
  for (var i = 0; i < kills.length; i++) {
    var k = kills[i], body = k.body, w = body.wt, B = w.b;
    Composite.remove(world, body);
    var idx = B.blocks.indexOf(body); if (idx >= 0) B.blocks.splice(idx, 1);
    wakeBuilding(B);
    var mult = st.value * (now < boostUntil ? 2 : 1) * (fever() ? 2 : 1) * (k.chain ? 2 : 1) * (k.bonus || 1);
    var val = w.val * mult;
    spawnDebris(body, val);
    popAcc += val; popX = body.position.x; popY = body.position.y;
    comboN++; comboT = 1.6;
    if (!k.swept) addEnergy(0.012);
    if (k.chain && Math.random() < 0.5) pops.push({ x: body.position.x, y: body.position.y - 20, text: t('chain'), c: '#ff8a3d', size: 22, t: 0, life: 0.9, vy: -40 });
  }
  if (kills.length > 1) SFX.crunch(0.4, kills.length > 4);
  kills.length = 0;
}
function spawnDebris(body, value) {
  var w = body.wt, n = clamp(Math.round(w.w * w.h / 260), 3, 9);
  var vx = body.velocity.x * 60, vy = body.velocity.y * 60;
  for (var i = 0; i < n; i++) {
    debris.push({ x: body.position.x + rand(-w.w / 3, w.w / 3), y: body.position.y + rand(-w.h / 3, w.h / 3), vx: vx * 0.6 + rand(-160, 160), vy: vy * 0.6 + rand(-260, -40), s: rand(10, 18), rot: rand(0, 6.3), vr: rand(-10, 10), c: i % 2 ? w.col : w.dark, age: 0, delay: rand(0.45, 0.8), mag: false, val: value / n });
  }
  dusts.push({ x: body.position.x, y: body.position.y, r: Math.max(w.w, w.h) * 0.4, vr: 60, life: 0.6, t: 0 });
}

// loose rubble that has come to rest turns into cash; the truck crushes rubble it drives over
function sweepRubble(dt) {
  var front = truck.x + 95;
  bldgs.forEach(function (B) {
    B.blocks.forEach(function (b) {
      var w = b.wt;
      if (w.dead) return;
      if (!w.loose && (b.position.y - w.oy > 40 || Math.abs(b.angle) > 0.7 || Math.abs(b.position.x - w.ox) > 120)) w.loose = true;
      var behind = b.bounds.max.x < truck.x - 60;
      var underTruck = b.bounds.min.x < front && b.bounds.max.x > truck.x - 80 && (w.loose || b.bounds.min.y > GROUND - 40);
      if (behind || underTruck) { w.dead = true; kills.push({ body: b, swept: true }); return; }
      if (!w.loose) return;
      w.rest = b.speed < 0.4 ? (w.rest || 0) + dt : 0;
      if (w.rest > 0.9) { w.dead = true; kills.push({ body: b, swept: true }); }
    });
  });
}
function checkBuildings() {
  for (var i = bldgs.length - 1; i >= 0; i--) {
    var B = bldgs[i];
    if (!B.blocks.length && (B.cleared || B.x1 < truck.x - 400)) { if (!B.cleared) clearBuilding(B); bldgs.splice(i, 1); continue; }
    if (B.cleared) continue;
    var top = GROUND;
    B.blocks.forEach(function (b) { if (!b.wt.loose) top = Math.min(top, b.bounds.min.y); });
    var standing = B.blocks.filter(function (b) { return !b.wt.loose; }).length;
    if (standing <= B.total * 0.35 || GROUND - top <= (GROUND - B.top) * 0.4) clearBuilding(B);
  }
}
function clearBuilding(B) {
  B.cleared = true;
  B.blocks.slice().forEach(function (b, i) {
    queue.push({ t: now + 0.05 + i * 0.02, fn: function () { if (!b.wt.dead) { b.wt.dead = true; kills.push({ body: b, swept: true }); } } });
  });
  if (!run || run.state !== 'go') return;
  run.cleared++;
  var perfect = B.hits <= 1;
  addEnergy(perfect ? 0.22 : 0.12);
  run.fuel = Math.min(stat().fuel, run.fuel + (perfect ? 10 : 6));
  run.combo++;
  if (run.combo >= 3 && !fever()) { run.feverT = now + 6; banner(t('fever')); SFX.fanfare(); flash = 0.25; }
  else if (fever()) run.feverT = Math.max(run.feverT, now + 3);
  var bonus = B.value * stat().value * (perfect ? 1.5 : 0.4) * (fever() ? 2 : 1);
  queue.push({ t: now + 0.4, fn: function () { S.coins += bonus; S.earned += bonus; run.coins += bonus; earnSec += bonus; cashBump = 0.3; } });
  var y = Math.max(B.top + 40, GROUND - 300);
  if (perfect) pops.push({ x: B.cx, y: y - 40, text: t('perfect'), c: '#ffd23f', size: 40, t: 0, life: 1.4, vy: -20 });
  pops.push({ x: B.cx, y: y, text: '+' + fmt(bonus), c: '#fff', size: 26, t: -0.2, life: 1.3, vy: -20 });
  pops.push({ x: B.cx, y: y + 34, text: '+' + t('fuel'), c: '#7fd4ff', size: 20, t: -0.3, life: 1.2, vy: -20 });
  SFX.collapse(1);
  trauma = Math.min(1, trauma + 0.35); vibrate(40);
}

// ---------- debris → cash ----------
function cashTarget() { var r = document.getElementById('cash').getBoundingClientRect(); return screenToWorld(r.left + r.height * 0.5, r.top + r.height * 0.5); }
function updateDebris(dt) {
  var tg = null;
  for (var k = debris.length - 1; k >= 0; k--) {
    var d = debris[k];
    d.age += dt;
    if (!d.mag) {
      d.vy += 1400 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
      if (d.y > GROUND - d.s / 2) { d.y = GROUND - d.s / 2; d.vy *= -0.3; d.vx *= 0.6; d.vr *= 0.5; }
      if (d.age > d.delay) { d.mag = true; d.ma = 0; }
    } else {
      if (!tg) tg = cashTarget();
      d.ma += dt;
      var dx = tg.x - d.x, dy = tg.y - d.y, dist = Math.hypot(dx, dy) || 1, sp = 400 + d.ma * 3000;
      d.vx += (dx / dist * sp - d.vx) * Math.min(1, dt * 7); d.vy += (dy / dist * sp - d.vy) * Math.min(1, dt * 7);
      d.x += d.vx * dt; d.y += d.vy * dt; d.rot += 14 * dt;
      if (dist < 30 || d.ma > 2.5) {
        S.coins += d.val; S.earned += d.val; earnSec += d.val; cashBump = 0.12;
        if (run) run.coins += d.val;
        SFX.coin(Math.min(24, comboN));
        debris[k] = debris[debris.length - 1]; debris.pop();
      }
    }
  }
}

// ---------- truck ----------
function updateTruck(dt) {
  if (run.state !== 'go') { truck.v *= Math.exp(-4 * dt); truck.x += truck.v * dt; return; }
  var target = 170 * (fever() ? 1.35 : 1);
  // blocked by a standing building in front of the bumper?
  var front = truck.x + 95, blocked = false;
  for (var i = 0; i < bldgs.length && !blocked; i++) {
    var B = bldgs[i];
    if (B.x0 > front + 40 || B.x1 < truck.x) continue;
    for (var j = 0; j < B.blocks.length; j++) {
      var b = B.blocks[j];
      if (b.wt.dead || b.wt.loose) continue;
      if (b.bounds.min.x < front + 2 && b.bounds.max.x > front - 30 && b.bounds.max.y > GROUND - 160 && b.bounds.min.y < GROUND - 30) { blocked = true; break; }
    }
  }
  if (blocked) {
    if (truck.v > 60) { truck.bump = 1; trauma = Math.min(1, trauma + 0.25); SFX.thud(); vibrate(20); }
    truck.v = 0;
    run.fuel -= 12 * dt;
    run.combo = 0; run.blockedT = (run.blockedT || 0) + dt;
  } else {
    run.blockedT = 0;
    truck.v += (target - truck.v) * Math.min(1, dt * 2.5);
  }
  truck.x += truck.v * dt;
  truck.wheel += truck.v * dt / 22;
  truck.bump = Math.max(0, truck.bump - dt * 4);
  run.fuel -= 4 * dt;
  run.dist = Math.max(run.dist, truck.x / 10);
  if (run.fuel <= 0) endRun();
}

// ---------- run flow ----------
function newRun() {
  bldgs.forEach(function (B) { B.blocks.forEach(function (b) { Composite.remove(world, b); }); });
  bldgs = []; debris.length = 0; kills.length = 0; queue.length = 0; hitBuf.length = 0;
  truck.x = 0; truck.v = 0;
  energy = 0; spActive = ''; bombArmed = false; ballScale = 1; slamT = 0; ropeMul = 1;
  run = { state: 'ready', fuel: stat().fuel, coins: 0, cleared: 0, combo: 0, feverT: 0, dist: 0 };
  ball = null; makeBall();
  nextX = 380;
  fillStreet();
  $('modal').hidden = true;
}
function endRun() {
  if (run.state === 'over') return;
  run.state = 'over'; run.fuel = 0; holding = false;
  if (spActive) endSpecial();
  var best = S.best || 0, isBest = run.dist > best;
  if (isBest) S.best = run.dist;
  S.runs = (S.runs || 0) + 1;
  save();
  Platform.gameplayStop();
  setTimeout(function () { showSummary(isBest); }, 1100);
}
function showSummary(isBest) {
  var m = $('modal');
  m.innerHTML = '<div class="card"><h2></h2><p class="rs"></p><div class="amt">' + ICONS.coin + '<span></span></div><p class="rb"></p><div><button class="big" id="again"></button></div></div>';
  m.querySelector('h2').textContent = isBest ? t('new_best') : t('run_over');
  m.querySelector('.rs').textContent = t('run_stats', { m: Math.floor(run.dist), n: run.cleared });
  m.querySelector('.amt span').textContent = '+' + fmt(run.coins);
  m.querySelector('.rb').textContent = t('best', { m: Math.floor(S.best || 0) });
  $('again').textContent = t('again');
  m.hidden = false;
  m.onpointerdown = function (e) { e.stopPropagation(); };
  $('again').onclick = function () { SFX.init(); Platform.ads.showInterstitial('run_end'); newRun(); };
  updateHud(true);
}

// ---------- canvas & camera ----------
var cv = document.getElementById('game'), ctx = cv.getContext('2d');
var DPR = 1, CW = 0, CH = 0, view = { s: 1, ox: 0, oy: 0 }, camX = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  CW = window.innerWidth; CH = window.innerHeight;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  var hud = clamp(CH * 0.19, 58, 96);
  view.s = (CH - hud) / (VIEW_BOT - VIEW_TOP);
  view.oy = (CH - hud) - VIEW_BOT * view.s;
}
window.addEventListener('resize', resize);
resize();
function screenToWorld(x, y) { return { x: (x - view.ox) / view.s, y: (y - view.oy) / view.s }; }
function updateCam(dt) {
  var want = truck.x - (CW / view.s) * 0.22;
  camX += (want - camX) * Math.min(1, dt * 6);
  view.ox = -camX * view.s;
}

// ---------- drawing ----------
var skyline = [];
(function () { var x = 0; while (x < 3000) { var w = rand(50, 110); skyline.push([x, w, rand(90, 280)]); x += w + rand(4, 20); } })();
function draw() {
  var sh = trauma * trauma, sx = (Math.random() * 2 - 1) * sh * 16, sy = (Math.random() * 2 - 1) * sh * 16;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  var g = ctx.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, fever() ? '#ff9e6b' : '#79c6f2'); g.addColorStop(0.75, fever() ? '#ffe0b8' : '#cfeefe');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  ctx.setTransform(view.s * DPR, 0, 0, view.s * DPR, (view.ox + sx) * DPR, (view.oy + sy) * DPR);
  var L = camX - 40, R = camX + CW / view.s + 40;
  // parallax skyline
  var px = camX * 0.6;
  ctx.fillStyle = 'rgba(150,190,215,0.55)';
  skyline.forEach(function (s) { var x = s[0] + Math.floor((px - s[0]) / 3000 + 1) * 3000 - 3000 + px * 0; var bx = ((s[0] - camX * 0.4) % 3000 + 3000) % 3000 + camX - 300; ctx.fillRect(bx, GROUND - s[2], s[1], s[2]); });
  // road
  ctx.fillStyle = '#7cc35a'; ctx.fillRect(L, GROUND, R - L, 10);
  ctx.fillStyle = '#5b6170'; ctx.fillRect(L, GROUND + 10, R - L, 40);
  ctx.fillStyle = '#f4e9a6'; for (var x = Math.floor(L / 80) * 80; x < R; x += 80) ctx.fillRect(x, GROUND + 28, 40, 5);
  ctx.fillStyle = '#a77b52'; ctx.fillRect(L, GROUND + 50, R - L, 400);
  bldgs.forEach(function (B) { B.blocks.forEach(drawBlock); });
  drawTruck();
  drawBall();
  dusts.forEach(function (d) { var a = 1 - d.t / d.life; ctx.fillStyle = 'rgba(240,232,215,' + (a * 0.55).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill(); });
  debris.forEach(function (d) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    var gold = d.mag && d.ma > 0.12;
    ctx.fillStyle = gold ? '#ffd23f' : d.c; ctx.fillRect(-d.s / 2, -d.s / 2, d.s, d.s);
    if (gold) { ctx.fillStyle = '#c48a00'; ctx.fillRect(-d.s / 2, d.s / 5, d.s, d.s * 0.3); }
    ctx.restore();
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  pops.forEach(function (p) {
    if (p.t < 0) return;
    var a = p.t < 0.1 ? p.t / 0.1 : 1 - Math.max(0, (p.t - p.life * 0.6) / (p.life * 0.4));
    var s = p.size * (p.t < 0.12 ? 0.6 + p.t / 0.12 * 0.6 : 1.2 - Math.min(0.2, p.t - 0.12));
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = Math.round(s) + 'px "Lilita One", system-ui, sans-serif';
    ctx.lineWidth = s * 0.2; ctx.strokeStyle = '#1d2333'; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.c; ctx.fillText(p.text, p.x, p.y);
  });
  ctx.globalAlpha = 1;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,250,230,' + (flash * 0.6).toFixed(3) + ')'; ctx.fillRect(0, 0, CW, CH); }
  drawHint();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawTruck() {
  var x = truck.x, y = GROUND, p = pivot(), bump = truck.bump * 4;
  ctx.save(); ctx.translate(x, y - bump);
  ctx.fillStyle = 'rgba(30,40,30,0.3)'; ctx.beginPath(); ctx.ellipse(0, bump + 2, 120, 10, 0, 0, 6.283); ctx.fill();
  // chassis + bed
  ctx.fillStyle = '#e8a714'; rr(-110, -62, 170, 34, 6); ctx.fill();
  ctx.fillStyle = '#f6b91b'; rr(-110, -66, 170, 30, 6); ctx.fill();
  ctx.fillStyle = '#23262f'; for (var s = 0; s < 6; s++) ctx.fillRect(-104 + s * 26, -60, 12, 8);
  // cab
  ctx.fillStyle = '#f6b91b'; rr(56, -104, 62, 76, 10); ctx.fill();
  ctx.fillStyle = '#2b3550'; rr(70, -96, 40, 30, 6); ctx.fill();
  ctx.fillStyle = '#7fd4ff'; rr(76, -92, 30, 22, 4); ctx.fill();
  ctx.fillStyle = '#c9c9c9'; ctx.fillRect(112, -46, 10, 18);
  // wheels
  [-80, -20, 90].forEach(function (wx) {
    ctx.save(); ctx.translate(wx, -20); ctx.rotate(truck.wheel);
    ctx.fillStyle = '#23262f'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#8d96a8'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#23262f'; ctx.fillRect(-2, -9, 4, 18);
    ctx.restore();
  });
  ctx.restore();
  // boom: from the bed up to the hook point
  var bx = x - 40, by = y - 66 - bump;
  ctx.strokeStyle = '#f6b91b'; ctx.lineWidth = 14; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(p.x, p.y); ctx.stroke();
  ctx.strokeStyle = '#c98d00'; ctx.lineWidth = 3;
  var n = 7; ctx.beginPath();
  for (var i = 0; i < n; i++) { var a = i / n, b2 = (i + 1) / n; ctx.moveTo(bx + (p.x - bx) * a - 5, by + (p.y - by) * a); ctx.lineTo(bx + (p.x - bx) * b2 + 5, by + (p.y - by) * b2); }
  ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = '#3a3f4d'; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#3a3f4d'; ctx.beginPath(); ctx.arc(bx, by, 12, 0, 6.283); ctx.fill();
}
function drawBall() {
  var p = ball.position, r = ballR(), q = pivot(), spd = Math.hypot(ball.velocity.x - truck.v * STEP / 1000, ball.velocity.y);
  var d = Math.hypot(p.x - q.x, p.y - q.y), slack = Math.max(0, ropeL() - d);
  ctx.strokeStyle = '#2b2f3a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(q.x, q.y);
  if (slack > 2) ctx.quadraticCurveTo((q.x + p.x) / 2, (q.y + p.y) / 2 + slack * 0.7, p.x, p.y); else ctx.lineTo(p.x, p.y);
  ctx.stroke();
  var heat = clamp((spd - 2.5) / 5, 0, 1);
  if (heat > 0.05) {
    for (var i = 1; i <= 4; i++) {
      ctx.fillStyle = 'rgba(255,' + Math.round(220 - heat * 150) + ',' + Math.round(120 - heat * 100) + ',' + (0.22 * heat * (1 - i / 5)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x - (ball.velocity.x - truck.v * STEP / 1000) * i * 2.2, p.y - ball.velocity.y * i * 2.2, r * (1 - i * 0.08), 0, 6.283); ctx.fill();
    }
  }
  if (spActive === 'spin' || slamming()) { ctx.strokeStyle = 'rgba(255,170,80,0.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x, p.y, r + 8, 0, 6.283); ctx.stroke(); }
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ball.angle);
  ctx.fillStyle = bombArmed ? '#c0392b' : spActive === 'mega' ? '#5b2a86' : '#2f3440'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#4a5162'; ctx.beginPath(); ctx.arc(-r * 0.15, -r * 0.15, r * 0.8, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, 6.283); ctx.fill();
  ctx.restore();
}
function drawBlock(b) {
  var w = b.wt, v = b.vertices;
  if (b.bounds.max.x < camX - 50 || b.bounds.min.x > camX + CW / view.s + 50) return;
  ctx.save();
  var jit = now - w.hitT < 0.12 ? (1 - (now - w.hitT) / 0.12) * 2.5 : 0;
  if (jit) ctx.translate(rand(-jit, jit), rand(-jit, jit));
  ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y);
  for (var i = 1; i < v.length; i++) ctx.lineTo(v[i].x, v[i].y);
  ctx.closePath();
  ctx.fillStyle = w.col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = w.dark; ctx.stroke();
  ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
  var hw = w.w / 2, hh = w.h / 2;
  if (w.m === 'glass') { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-hw * 0.6, hh * 0.5); ctx.lineTo(-hw * 0.1, -hh * 0.6); ctx.moveTo(-hw * 0.2, hh * 0.6); ctx.lineTo(hw * 0.2, -hh * 0.1); ctx.stroke(); }
  else if (w.m === 'brick') { ctx.strokeStyle = 'rgba(80,30,20,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.moveTo(0, -hh); ctx.lineTo(0, 0); ctx.moveTo(-hw / 2, 0); ctx.lineTo(-hw / 2, hh); ctx.moveTo(hw / 2, 0); ctx.lineTo(hw / 2, hh); ctx.stroke(); }
  else if (w.cap) { ctx.strokeStyle = 'rgba(30,25,10,0.7)'; ctx.lineWidth = 6; ctx.beginPath(); for (var sx2 = -hw + 8; sx2 < hw; sx2 += 22) { ctx.moveTo(sx2, hh); ctx.lineTo(sx2 + 14, -hh); } ctx.stroke(); }
  else if (w.m === 'conc' || w.m === 'stone') { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-hw + 2, -hh + 2, w.w - 4, Math.min(4, w.h / 4)); }
  var dmg = 1 - w.hp / w.mhp;
  if (dmg > 0.03) {
    ctx.strokeStyle = 'rgba(30,20,20,' + (0.4 + dmg * 0.5).toFixed(2) + ')'; ctx.lineWidth = 1.6;
    var s = w.seed; ctx.beginPath();
    ctx.moveTo(-hw + (s % 7) / 7 * w.w * 0.5, -hh); ctx.lineTo(((s * 3) % 10 - 5) / 10 * hw, 0); ctx.lineTo(-hw + ((s * 7) % 9) / 9 * w.w, hh);
    ctx.stroke();
  }
  if (jit) { ctx.fillStyle = 'rgba(255,255,255,' + (jit / 5).toFixed(2) + ')'; ctx.fillRect(-hw, -hh, w.w, w.h); }
  ctx.restore();
}
// first-run hints, no words needed: a hand dragging forward; later a hand tapping when a steel roof shows up
var handEl = document.getElementById('hand'), capHintShown = false;
function drawHint() {
  var mode = '';
  if (!S.tutHold || run.state === 'ready') mode = 'drag';
  else if (!S.tutSlam && run.state === 'go' && bldgs.some(function (B) { return B.capped && !B.cleared && B.x0 - truck.x < 700; })) {
    mode = 'tap';
    if (!capHintShown) { capHintShown = true; banner(t('steel_roof')); }
  }
  if (!mode && !handTarget) { handEl.hidden = true; return; }
  var x, y;
  if (mode === 'drag') {
    var ph = (now * 0.8) % 1, e = ph < 0.7 ? ph / 0.7 : 1;
    x = CW * 0.45 + e * CW * 0.2; y = CH * 0.55 - e * CH * 0.12;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - Math.max(0, ph - 0.7) / 0.3)).toFixed(2) + ')'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CW * 0.45, CH * 0.55 - 8); ctx.lineTo(x, y - 8); ctx.stroke(); ctx.lineCap = 'butt';
  } else if (mode === 'tap') {
    var ph2 = (now * 1.6) % 1;
    x = CW * 0.6; y = CH * 0.4 + (ph2 < 0.5 ? ph2 * 20 : (1 - ph2) * 20);
    if (ph2 < 0.5) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x, y - 8, 16 + ph2 * 30, 0, 6.283); ctx.fill(); }
  } else {
    var rc = handTarget.getBoundingClientRect();
    x = rc.left + rc.height * 0.4; y = rc.top + rc.height * 0.45 - Math.abs(Math.sin(now * 5)) * 12;
  }
  handEl.hidden = false;
  handEl.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
}

// ---------- HUD ----------
var $ = function (id) { return document.getElementById(id); };
var cashEl = $('cashv'), cashBox = $('cash'), progEl = $('prog'), stageLbl = $('stagelbl');
var upgEls = {}, handTarget = null, lastCash = '';
function buildUpgrades() {
  var wrap = $('upgrades');
  wrap.innerHTML = UPG.map(function (u) {
    return '<button class="upg" id="u-' + u.id + '"><span class="ic" style="background:' + u.color + '">' + ICONS[u.id] + '</span><span><div class="nm"></div><div class="lv"></div><div class="cost"></div></span><span class="free" hidden></span></button>';
  }).join('');
  UPG.forEach(function (u) {
    var el = $('u-' + u.id);
    upgEls[u.id] = { el: el, nm: el.querySelector('.nm'), lv: el.querySelector('.lv'), cost: el.querySelector('.cost'), free: el.querySelector('.free') };
    upgEls[u.id].nm.textContent = t('upg_' + u.id);
    el.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    el.addEventListener('click', function (e) { e.stopPropagation(); buy(u); });
  });
}
function buy(u) {
  SFX.init();
  if (lv(u.id) >= u.max) return;
  var c = cost(u);
  if (S.coins < c) { SFX.thud(); return; }
  S.coins -= c; S.lv[u.id] = lv(u.id) + 1; S.tutUpg = true;
  SFX.upgrade();
  if (u.id === 'weight') makeBall();
  if (u.id === 'fuel' && run.state !== 'over') run.fuel = Math.min(stat().fuel, run.fuel + 15);
  pops.push({ x: truck.x, y: pivot().y - 30, text: t('upg_' + u.id) + ' +1', c: u.color, size: 22, t: 0, life: 0.9, vy: -40 });
  updateHud(true); save();
}
var hudT = 0;
function updateHud(force) {
  var cs = fmt(S.coins);
  if (cs !== lastCash) { cashEl.textContent = cs; lastCash = cs; }
  cashBox.classList.toggle('bump', cashBump > 0);
  if (!force && --hudT > 0) return;
  hudT = 4;
  var f = clamp(run.fuel / stat().fuel, 0, 1);
  progEl.style.width = (f * 100).toFixed(1) + '%';
  progEl.style.background = f < 0.25 ? 'linear-gradient(#ff7a6b,#d8322a)' : '';
  stageLbl.textContent = Math.floor(run.dist) + ' m' + (fever() ? '   ' + t('fever') : '') + ((S.best || 0) > 0 ? '   ' + t('best', { m: Math.floor(S.best) }) : '');
  var cheapest = null;
  UPG.forEach(function (u) {
    var e = upgEls[u.id], l = lv(u.id), max = l >= u.max, c = cost(u), can = !max && S.coins >= c;
    e.lv.textContent = t('lv', { n: l + 1 });
    var ct = max ? t('max') : fmt(c);
    if (e._c !== ct) { e.cost.innerHTML = (max ? '' : ICONS.coin) + '<span></span>'; e.cost.lastChild.textContent = ct; e._c = ct; }
    e.el.classList.toggle('can', can); e.el.classList.toggle('pulse', can);
    if (can && (!cheapest || c < cost(cheapest))) cheapest = u;
    e.free.hidden = true;
  });
  handTarget = (!S.tutUpg && S.tutHold && cheapest && run.state === 'over') ? upgEls[cheapest.id].el : null;
  $('boost').hidden = !Platform.ads.rewardedAvailable();
  var sp = $('sp'); if (spActive || energy > 0.3 || run.cleared >= 2) run.spSeen = true;
  var showSp = run.state !== 'over' && (S.runs > 0 || run.spSeen);
  sp.hidden = !showSp;
  if (showSp) {
    var full = energy >= 1 && !spActive, ic = spActive || (full ? spType : 'mega');
    sp.style.setProperty('--e', (spActive ? 100 * Math.max(0, spEnd - now) / (spActive === 'spin' ? 4 : 6) : energy * 100).toFixed(1) + '%');
    sp.classList.toggle('full', full);
    if (sp._ic !== ic) { sp.firstChild.innerHTML = ICONS[ic]; sp._ic = ic; }
    sp.style.opacity = full || spActive ? 1 : 0.75;
  }
}
var bannerTimer = null;
function banner(main, sub) {
  var el = $('banner'); el.textContent = main;
  if (sub) { var s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  el.classList.add('on'); clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { el.classList.remove('on'); }, 1600);
}
function setMuteIcon() { $('mute').innerHTML = SFX.isMuted() ? ICONS.soundOff : ICONS.soundOn; $('music').innerHTML = SFX.isMusicOn() ? ICONS.musicOn : ICONS.musicOff; }
function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

// ---------- save ----------
function defaults() { return { v: 1, coins: 0, earned: 0, lv: {}, best: 0, runs: 0, lastSeen: Date.now(), rate: 0, muted: false, tutHold: false, tutUpg: false, tutSlam: false, tutSp: false }; }
function load() {
  var raw = Platform.storage.get(SAVE_KEY), d = defaults();
  if (raw) { try { var o = JSON.parse(raw); for (var k in o) d[k] = o[k]; } catch (e) {} }
  return d;
}
function save() { if (!S) return; S.lastSeen = Date.now(); S.muted = SFX.isMuted(); Platform.storage.set(SAVE_KEY, JSON.stringify(S)); }

// ---------- input: drag to swing, tap to slam ----------
function start() {
  if (!$('modal').hidden) return false;
  SFX.init();
  if (!started) { started = true; Platform.gameplayStart(); }
  if (run.state === 'ready') { run.state = 'go'; }
  return run.state === 'go';
}
function press(e) {
  if (!start()) return;
  holding = true; held = 0;
  var x = e && e.clientX != null ? e.clientX : 0, y = e && e.clientY != null ? e.clientY : 0;
  drag.sx = drag.x = x; drag.sy = drag.y = y; drag.max = 0;
  if (e && e.pointerId != null) { try { cv.setPointerCapture(e.pointerId); } catch (er) {} }
  if (e && e.preventDefault) e.preventDefault();
}
function move(e) {
  if (!holding) return;
  drag.x = e.clientX; drag.y = e.clientY;
  var d = Math.hypot(drag.x - drag.sx, drag.y - drag.sy);
  drag.max = Math.max(drag.max || 0, d);
  // drift the anchor so a long drag can change direction without lifting the finger
  var lim = CH * 0.22;
  if (d > lim) { drag.sx = drag.x - (drag.x - drag.sx) / d * lim; drag.sy = drag.y - (drag.y - drag.sy) / d * lim; }
}
function release() {
  if (!holding) return;
  holding = false;
  if ((drag.max || 0) < 14 && held < 0.3) slam();
  else if (held > 0.2) S.tutHold = true;
}
cv.addEventListener('pointerdown', press);
cv.addEventListener('pointermove', move);
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', function () { holding = false; });
var MOVE_KEYS = { ArrowRight: 1, ArrowLeft: 1, ArrowUp: 1, ArrowDown: 1, KeyA: 1, KeyD: 1, KeyW: 1, KeyS: 1 };
window.addEventListener('keydown', function (e) {
  if (MOVE_KEYS[e.code]) { if (start()) { drag.keys[e.code] = true; S.tutHold = true; } e.preventDefault(); }
  else if (e.code === 'Space') { if (!e.repeat && start()) slam(); e.preventDefault(); }
  else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (start()) fireSpecial(); }
});
window.addEventListener('keyup', function (e) { if (MOVE_KEYS[e.code]) drag.keys[e.code] = false; });
window.addEventListener('blur', function () { holding = false; drag.keys = {}; });
$('sp').addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); fireSpecial(); });
$('mute').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('music').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('music').addEventListener('click', function () { SFX.init(); SFX.setMusic(!SFX.isMusicOn()); setMuteIcon(); });
$('mute').addEventListener('click', function () { SFX.init(); SFX.setMuted(!SFX.isMuted()); setMuteIcon(); save(); });
document.addEventListener('visibilitychange', function () { if (document.hidden) { save(); holding = false; drag.keys = {}; } });
window.addEventListener('pagehide', save);

// ---------- loop ----------
var SIM = 1;
try { SIM = Math.max(1, Math.min(20, parseInt(new URLSearchParams(location.search).get('sim'), 10) || 1)); } catch (e) {}
var last = 0, acc = 0, saveT = 0, checkT = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  var rdt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  if (document.hidden) return;
  for (var n = 0; n < SIM; n++) tick(SIM > 1 ? 1 / 60 : rdt);
  draw(); updateHud();
}
function tick(rdt) {
  flash = Math.max(0, flash - rdt * 2.5); cashBump -= rdt; freezeCool -= rdt;
  trauma = Math.max(0, trauma - rdt * 1.8);
  if (freeze > 0) { freeze -= rdt; return; }
  now += rdt;
  if (window.__bot) window.__bot(rdt);
  if (holding) held += rdt;
  updateTruck(rdt);
  if (run.state !== 'over') updateSlam(rdt);
  fillStreet();
  acc += rdt * 1000;
  var steps = 0;
  while (acc >= STEP && steps < 6) { swingForce(); Engine.update(engine, STEP); ropeStep(); processHits(); processKills(); acc -= STEP; steps++; }
  if (steps >= 6) acc = 0;
  for (var q = queue.length - 1; q >= 0; q--) if (queue[q].t <= now) { var f = queue[q].fn; queue.splice(q, 1); f(); }
  processKills();
  updateDebris(rdt);
  for (var k = dusts.length - 1; k >= 0; k--) { var d = dusts[k]; d.t += rdt; d.r += d.vr * rdt; d.vr *= Math.exp(-3 * rdt); if (d.t >= d.life) dusts.splice(k, 1); }
  for (k = pops.length - 1; k >= 0; k--) { var p = pops[k]; p.t += rdt; p.y += p.vy * rdt; if (p.t >= p.life) pops.splice(k, 1); }
  comboT -= rdt; if (comboT <= 0) comboN = 0;
  popT -= rdt;
  if (popAcc > 0 && popT <= 0) { pops.push({ x: popX, y: popY - 30, text: '+' + fmt(Math.max(1, popAcc)), c: '#ffe066', size: 26 + Math.min(16, Math.log10(popAcc + 1) * 5), t: 0, life: 0.9, vy: -60 }); popAcc = 0; popT = 0.3; }
  checkT -= rdt;
  if (checkT <= 0) { checkT = 0.2; sweepRubble(0.2); checkBuildings(); }
  updateCam(rdt);
  earnClock += rdt;
  if (earnClock >= 1) {
    earnClock -= 1; earnHist.push(earnSec); earnSec = 0;
    if (earnHist.length > 60) earnHist.shift();
    if (earnHist.length >= 20) { var sum = 0; earnHist.forEach(function (v) { sum += v; }); S.rate = Math.max(S.rate * 0.995, sum / earnHist.length); }
  }
  saveT += rdt; if (saveT > 5) { saveT = 0; save(); }
}

function boot() {
  Platform.loadingStart();
  S = load();
  SFX.setMuted(!!S.muted); setMuteIcon();
  buildUpgrades();
  newRun();
  camX = truck.x - (CW / view.s) * 0.22;
  updateHud(true);
  Platform.loadingStop();
  requestAnimationFrame(function (ts) { last = ts; frame(ts); });
}

window.__WT = {
  get S() { return S; }, get run() { return run; }, truck: truck, get ball() { return ball; }, get bldgs() { return bldgs; },
  press: function () { press(null); }, release: release, get holding() { return holding; }, pivot: pivot, stat: stat,
  buy: function (id) { buy(UPG.filter(function (u) { return u.id === id; })[0]); }, cost: function (id) { return cost(UPG.filter(function (u) { return u.id === id; })[0]); },
  again: function () { newRun(); }, get now() { return now; },
  drag: drag, slam: slam, fire: fireSpecial, get energy() { return energy; }, set energy(v) { energy = v; }, get sp() { return spActive; },
  setDrag: function (x, y) { if (x == null) { holding = false; return; } start(); holding = true; var n = Math.hypot(x, y) || 1; drag.sx = 0; drag.sy = 0; drag.x = x / n * CH * 0.2; drag.y = y / n * CH * 0.2; drag.max = 99; }
};

boot();
})();
