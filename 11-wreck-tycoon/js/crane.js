(function () {
'use strict';
var M = window.Matter;
var Engine = M.Engine, Bodies = M.Bodies, Body = M.Body, Composite = M.Composite, Constraint = M.Constraint, Events = M.Events, Sleeping = M.Sleeping;

// ---------- world layout (logical units) ----------
var W = 1320, H = 900, GROUND = 820, JIB_Y = 230, TOWER_X = 100;
var TROLLEY_MIN = 230, TROLLEY_MAX = 1300, ROPE_MIN = 120, ROPE_MAX = GROUND - JIB_Y - 40;
var SLOTS = [520, 820, 1130];
var SAVE_KEY = 'wreck-tycoon-crane-v1';
var STEP = 1000 / 120;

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
  { id: 'weight', base: 15, mul: 1.6, max: 60, color: '#ff5e57' },
  { id: 'size', base: 20, mul: 1.7, max: 14, color: '#ff9f43' },
  { id: 'speed', base: 12, mul: 1.6, max: 20, color: '#4fc3f7' },
  { id: 'value', base: 25, mul: 1.7, max: 80, color: '#ffd23f' }
];
var ICONS = {
  weight: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 3a7 7 0 11-4 0z" fill="#fff"/><circle cx="12" cy="14" r="2.2" fill="#ff5e57"/></svg>',
  size: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="3.6" fill="#fff"/></svg>',
  speed: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l6 6-6 6M12 6l6 6-6 6"/></svg>',
  value: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#fff"/><path d="M12 6.5v11M15 8.8c-.7-.9-1.8-1.3-3-1.3-1.8 0-3 .9-3 2.2 0 3.3 6.2 1.6 6.2 5 0 1.3-1.3 2.3-3.2 2.3-1.3 0-2.5-.5-3.2-1.4" fill="none" stroke="#2c3550" stroke-width="2" stroke-linecap="round"/></svg>',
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

// ---------- state ----------
var S = null;
var engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
engine.gravity.y = 2.2;
var world = engine.world;
var ball = null, rope = null;
var crane = { x: 300, tx: 300, len: 260, tlen: 260, vx: 0 };
var bldgs = [];
var debris = [], dusts = [], pops = [], kills = [], queue = [];
var now = 0, freeze = 0, freezeCool = 0, trauma = 0, flash = 0, cashBump = 0;
var siteState = 'play', siteTimer = 0;
var comboN = 0, comboT = 0, popAcc = 0, popT = 0, popX = 0, popY = 0;
var boostUntil = 0;
var moved = 0, started = false;
var earnSec = 0, earnHist = [], earnClock = 0;

// static ground and side walls
Composite.add(world, [
  Bodies.rectangle(W / 2, GROUND + 100, W * 3, 200, { isStatic: true, friction: 1, label: 'ground' }),
  Bodies.rectangle(-60, H / 2, 120, H * 3, { isStatic: true, label: 'wall' }),
  Bodies.rectangle(W + 60, H / 2, 120, H * 3, { isStatic: true, label: 'wall' })
]);

// ---------- stats ----------
function lv(id) { return S.lv[id] || 0; }
function stat() {
  return {
    r: Math.min(70, 34 + 2.6 * lv('size')),
    dmg: Math.pow(1.25, lv('weight')),
    dens: 0.03 * Math.pow(1.17, lv('weight')),
    speed: 800 * (1 + 0.1 * lv('speed')),
    value: Math.pow(1.18, lv('value'))
  };
}
function cost(u) { return Math.ceil(u.base * Math.pow(u.mul, lv(u.id))); }
function siteMul(s) { return { hp: Math.pow(1.5, s - 1), val: Math.pow(1.4, s - 1), mass: Math.pow(1.22, s - 1) }; }

// ---------- ball ----------
function makeBall() {
  var st = stat();
  var x = ball ? ball.position.x : crane.x, y = ball ? ball.position.y : JIB_Y + crane.len;
  var v = ball ? ball.velocity : { x: 0, y: 0 };
  if (ball) Composite.remove(world, ball);
  ball = Bodies.circle(x, y, st.r, { density: st.dens, frictionAir: CTRL === 'sling' ? 0.0015 : 0.008, restitution: 0.1, friction: 0.5, label: 'ball' });
  ball.sleepThreshold = Infinity;
  Body.setVelocity(ball, v);
  Composite.add(world, ball);
}
// a real rope: it can only pull. When the ball is closer than the rope length the rope goes slack.
var ropeTaut = true;
function ropeStep() {
  var ax = crane.x, ay = JIB_Y + 14, p = ball.position;
  var dx = p.x - ax, dy = p.y - ay, d = Math.hypot(dx, dy) || 1;
  ropeTaut = d >= crane.len - 0.5;
  if (d <= crane.len) return;
  var nx = dx / d, ny = dy / d;
  Body.setPosition(ball, { x: ax + nx * crane.len, y: ay + ny * crane.len });
  // trolley velocity in px/step, so a moving trolley drags the ball with it
  var tvx = crane.vx * STEP / 1000;
  var rvx = ball.velocity.x - tvx, rvy = ball.velocity.y;
  var radial = rvx * nx + rvy * ny;
  if (radial > 0) Body.setVelocity(ball, { x: ball.velocity.x - nx * radial, y: ball.velocity.y - ny * radial });
}
function ropeMax() { return GROUND - JIB_Y - 14 - stat().r - 4; }

// ---------- buildings ----------
function blk(B, x, y, w, h, m, opts) {
  var mm = siteMul(S.site), mat = MAT[m];
  var body = opts && opts.trap
    ? Bodies.trapezoid(x, y, w, h, opts.trap, { density: mat.d * 2.5 * mm.mass, friction: 0.9, frictionStatic: 1.4, restitution: 0.02 })
    : Bodies.rectangle(x, y, w, h, { density: mat.d * 2.5 * mm.mass, friction: 0.9, frictionStatic: 1.4, restitution: 0.02, chamfer: { radius: 1 } });
  body.label = 'block';
  body.wt = { m: m, hp: mat.hp * mm.hp * (B.boss ? 1.8 : 1), mhp: 0, b: B, w: w, h: h, val: mat.val * mm.val, hitT: -9, col: (opts && opts.col) || mat.col, dark: (opts && opts.dark) || mat.dark, seed: Math.random() * 1000 };
  body.wt.mhp = body.wt.hp;
  B.blocks.push(body);
  return body;
}

function bHouse(B, cx) {
  var w = 200, fh = 70, sh = 10, y = GROUND;
  var roofs = ['#e0604a', '#4f8fd6', '#5aa85a', '#d7a13a'];
  var rc = roofs[(S.site + B.slot) % roofs.length];
  for (var f = 0; f < 2; f++) {
    var cy = y - fh / 2;
    blk(B, cx - w / 2 + 7, cy, 14, fh, 'wood');
    blk(B, cx, cy, 14, fh, 'wood');
    blk(B, cx + w / 2 - 7, cy, 14, fh, 'wood');
    blk(B, cx - w / 4 - 1, cy + fh / 2 - 22, 66, 44, 'glass');
    blk(B, cx + w / 4 + 1, cy + fh / 2 - 22, 66, 44, 'glass');
    y -= fh;
    blk(B, cx, y - sh / 2, w + 10, sh, 'wood', { col: '#b97c47', dark: '#83552d' });
    y -= sh;
  }
  blk(B, cx, y - 26, w + 30, 52, 'roof', { trap: 0.9, col: rc, dark: shade(rc) });
  B.par = 2;
}
function bBrick(B, cx) {
  var w = 230, fh = 66, sh = 12, y = GROUND, bw = 30, bh = fh / 3;
  for (var f = 0; f < 3; f++) {
    var xs = [cx - w / 2 + bw / 2, cx, cx + w / 2 - bw / 2];
    for (var k = 0; k < 3; k++) for (var r = 0; r < 3; r++) blk(B, xs[k], y - bh * r - bh / 2, bw, bh, 'brick');
    var gw = (w - 3 * bw) / 2 - 4;
    blk(B, cx - (bw / 2 + gw / 2 + 2), y - 26, gw, 52, 'glass');
    blk(B, cx + (bw / 2 + gw / 2 + 2), y - 26, gw, 52, 'glass');
    y -= fh;
    blk(B, cx, y - sh / 2, w + 8, sh, 'conc');
    y -= sh;
  }
  blk(B, cx - w / 2 + 20, y - 9, 40, 18, 'brick');
  blk(B, cx + w / 2 - 20, y - 9, 40, 18, 'brick');
  B.par = 3;
}
function bOffice(B, cx, floors) {
  var w = 250, fh = 60, sh = 12, y = GROUND, cw = 16;
  for (var f = 0; f < floors; f++) {
    var xs = [cx - w / 2 + cw / 2, cx - w / 6, cx + w / 6, cx + w / 2 - cw / 2];
    xs.forEach(function (x) { blk(B, x, y - fh / 2, cw, fh, 'conc'); });
    for (var k = 0; k < 3; k++) { var gx = (xs[k] + xs[k + 1]) / 2, gw = xs[k + 1] - xs[k] - cw - 4; blk(B, gx, y - fh / 2 + 4, gw, fh - 8, 'glass'); }
    y -= fh;
    blk(B, cx, y - sh / 2, w + 10, sh, 'conc', { col: '#9aa5b2' });
    y -= sh;
  }
  B.par = 2 + Math.ceil(floors / 2);
}
function bTownHall(B, cx) {
  var w = 300, fh = 64, sh = 14, y = GROUND, cw = 22;
  for (var f = 0; f < 3; f++) {
    var xs = [cx - w / 2 + cw / 2, cx - w / 6, cx + w / 6, cx + w / 2 - cw / 2];
    xs.forEach(function (x) { blk(B, x, y - fh / 2, cw, fh, 'stone'); });
    for (var k = 0; k < 3; k++) { var gx = (xs[k] + xs[k + 1]) / 2, gw = xs[k + 1] - xs[k] - cw - 4; blk(B, gx, y - fh / 2 + 4, gw, fh - 8, 'glass'); }
    y -= fh;
    blk(B, cx, y - sh / 2, w + 16, sh, 'conc', { col: '#d8c79f', dark: '#a8956a' });
    y -= sh;
  }
  // clock tower
  var tw = 90;
  for (var t = 0; t < 3; t++) {
    blk(B, cx - tw / 2 + 9, y - 30, 18, 60, 'steel');
    blk(B, cx + tw / 2 - 9, y - 30, 18, 60, 'steel');
    blk(B, cx, y - 30, tw - 40, 56, t === 1 ? 'glass' : 'stone', t === 1 ? { col: '#fff4c2', dark: '#d1b45c' } : null);
    y -= 60;
    blk(B, cx, y - 6, tw + 10, 12, 'conc', { col: '#d8c79f', dark: '#a8956a' });
    y -= 12;
  }
  blk(B, cx, y - 30, tw + 20, 60, 'roof', { trap: 1.2, col: '#4a8a6a', dark: '#2f5e46' });
  B.par = 6;
}
function shade(hex) {
  var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 'rgb(' + Math.round(r * 0.68) + ',' + Math.round(g * 0.68) + ',' + Math.round(b * 0.68) + ')';
}

function sitePlan(s) {
  var plans = [
    ['house', 'house', 'brick'],
    ['house', 'brick', 'brick'],
    ['brick', 'office3', 'house'],
    ['office3', 'brick', 'office4'],
    ['house', 'townhall', 'office3']
  ];
  if (s <= 5) return plans[s - 1];
  var pool = ['brick', 'office3', 'office4', 'office4', 'brick'];
  if (s % 5 === 0) return [pool[s % 3], 'townhall', pool[(s + 1) % 5]];
  return [pool[s % 5], pool[(s * 3 + 1) % 5], pool[(s * 7 + 2) % 5]];
}

function buildSite() {
  bldgs.forEach(function (B) { B.blocks.forEach(function (b) { Composite.remove(world, b); }); });
  bldgs = [];
  var plan = sitePlan(S.site);
  plan.forEach(function (kind, i) {
    var B = { kind: kind, slot: i, cx: SLOTS[i], blocks: [], hits: 0, lastHit: -9, cleared: false, stars: 0, boss: kind === 'townhall', total: 0, spawnT: now + i * 0.12 };
    if (kind === 'house') bHouse(B, B.cx);
    else if (kind === 'brick') bBrick(B, B.cx);
    else if (kind === 'office3') bOffice(B, B.cx, 3);
    else if (kind === 'office4') bOffice(B, B.cx, 4);
    else bTownHall(B, B.cx);
    B.total = B.blocks.length;
    B.top = Math.min.apply(null, B.blocks.map(function (b) { return b.bounds.min.y; }));
    B.value = 0;
    B.blocks.forEach(function (b) { B.value += b.wt.val; b.wt.ox = b.position.x; b.wt.oy = b.position.y; Sleeping.set(b, true); });
    B.solid = false;
    Composite.add(world, B.blocks);
    bldgs.push(B);
  });
  siteState = 'play';
}

function wakeBuilding(B) { if (!B.solid) B.blocks.forEach(function (b) { if (b.isSleeping) Sleeping.set(b, false); }); }
// an intact building is rigid; once a structural piece is destroyed the whole thing becomes physical and can fall
function releaseBuilding(B) {
  if (!B.solid) return;
  B.solid = false;
  B.blocks.forEach(function (b) { if (!b.wt.dead) { Body.setStatic(b, false); Sleeping.set(b, false); } });
}

// ---------- collisions & damage ----------
var hitBuf = [];
Events.on(engine, 'collisionStart', function (e) {
  for (var i = 0; i < e.pairs.length; i++) {
    var p = e.pairs[i], a = p.bodyA, b = p.bodyB;
    var n = p.collision.normal;
    var rv = Math.abs((b.velocity.x - a.velocity.x) * n.x + (b.velocity.y - a.velocity.y) * n.y);
    hitBuf.push([a, b, rv]);
  }
});

function processHits() {
  if (!hitBuf.length) return;
  var st = stat(), ballBroke = 0, ballHard = 0, ballRv = 0;
  for (var i = 0; i < hitBuf.length; i++) {
    var a = hitBuf[i][0], b = hitBuf[i][1], rv = hitBuf[i][2];
    if (a.label === 'ball' || b.label === 'ball') {
      var blkB = a.label === 'ball' ? b : a;
      if (blkB.label !== 'block' || !blkB.wt) continue;
      var B = blkB.wt.b;
      wakeBuilding(B);
      if (CTRL === 'sling') { if (rv > 1.2 && B.lastShot !== sling.shot) { B.hits++; B.lastShot = sling.shot; } }
      else if (rv > 1.2 && now - B.lastHit > 0.45) { B.hits++; B.lastHit = now; }
      var dmg = rv * (CTRL === 'sling' ? 0.6 : 1.0) * st.dmg;
      ballRv = Math.max(ballRv, rv);
      if (damage(blkB, dmg, null)) { ballBroke++; ballHard = Math.max(ballHard, HARD[blkB.wt.m]); }
      else if (rv > 1) { SFX.thud(); trauma = Math.min(1, trauma + 0.08); }
    } else {
      if (rv < 4) continue;
      var e = (rv - 4) * 0.8;
      if (a.label === 'block' && a.wt) damage(a, e * massFactor(a, b), b);
      if (b.label === 'block' && b.wt) damage(b, e * massFactor(b, a), a);
    }
  }
  hitBuf.length = 0;
  if (ballBroke) {
    SFX.crunch(ballHard, ballBroke > 2);
    if (freezeCool <= 0) { freeze = Math.min(0.09, 0.03 + ballBroke * 0.012 + ballHard * 0.02); freezeCool = 0.2; }
    trauma = Math.min(1, trauma + 0.12 + ballBroke * 0.05 + ballRv * 0.02);
    vibrate(ballBroke > 2 ? 30 : 12);
  }
}
function massFactor(self, other) {
  if (other.isStatic) return 1.2;
  if (!other.wt) return 1;
  return clamp(Math.sqrt(other.mass / self.mass), 0.3, 2.5);
}

function damage(body, dmg, other) {
  var w = body.wt;
  if (!w || w.dead || dmg <= 0.05) return false;
  w.hp -= dmg; w.hitT = now;
  if (w.hp > 0) return false;
  w.dead = true;
  var chain = other && other.wt && other.wt.b !== w.b && !other.isStatic;
  kills.push({ body: body, chain: chain });
  return true;
}

function processKills() {
  if (!kills.length) return;
  var st = stat();
  for (var i = 0; i < kills.length; i++) {
    var k = kills[i], body = k.body, w = body.wt, B = w.b;
    Composite.remove(world, body);
    var idx = B.blocks.indexOf(body); if (idx >= 0) B.blocks.splice(idx, 1);
    if (w.m !== 'glass') releaseBuilding(B);
    wakeBuilding(B);
    var mult = st.value * (now < boostUntil ? 2 : 1) * (1 + Math.min(comboN, 30) * 0.01) * (k.chain ? 2 : 1) * (k.bonus || 1);
    spawnDebris(body, w.val * mult);
    popAcc += w.val * mult; popX = body.position.x; popY = body.position.y;
    comboN++; comboT = 1.6;
    if (k.chain && Math.random() < 0.5) pops.push({ x: body.position.x, y: body.position.y - 20, text: t('chain'), c: '#ff8a3d', size: 22, t: 0, life: 0.9, vy: -40 });
  }
  if (kills.length > 1) SFX.crunch(0.4, kills.length > 4);
  kills.length = 0;
}

function spawnDebris(body, value) {
  var w = body.wt, n = clamp(Math.round(w.w * w.h / 260), 3, 9);
  var vx = body.velocity.x * 60, vy = body.velocity.y * 60;
  for (var i = 0; i < n; i++) {
    var px = body.position.x + rand(-w.w / 3, w.w / 3), py = body.position.y + rand(-w.h / 3, w.h / 3);
    debris.push({ x: px, y: py, vx: vx * 0.6 + rand(-160, 160), vy: vy * 0.6 + rand(-260, -40), s: rand(10, 18), rot: rand(0, 6.3), vr: rand(-10, 10), c: i % 2 ? w.col : w.dark, age: 0, delay: rand(0.55, 1.0), mag: false, val: value / n });
  }
  dusts.push({ x: body.position.x, y: body.position.y, r: Math.max(w.w, w.h) * 0.4, vr: 60, life: 0.6, t: 0 });
}

// ---------- building clear & stars ----------
// loose rubble that has come to rest turns into cash, so piles never block progress
function sweepRubble(dt) {
  bldgs.forEach(function (B) {
    B.blocks.forEach(function (b) {
      var w = b.wt;
      if (w.dead) return;
      if (!w.loose) {
        if (b.position.y - w.oy > 40 || Math.abs(b.angle) > 0.7 || Math.abs(b.position.x - w.ox) > 120) w.loose = true;
      }
      if (!w.loose) return;
      if (b.position.x < TROLLEY_MIN - 70) { w.dead = true; kills.push({ body: b }); return; }
      if (b.speed < 0.4) w.rest = (w.rest || 0) + dt; else w.rest = 0;
      if (w.rest > 0.9) { w.dead = true; kills.push({ body: b }); }
    });
  });
}

function checkBuildings() {
  bldgs.forEach(function (B) {
    if (B.cleared) return;
    var alive = B.blocks.length, top = GROUND, sx = 0;
    for (var i = 0; i < B.blocks.length; i++) { top = Math.min(top, B.blocks[i].bounds.min.y); sx += B.blocks[i].position.x; }
    if (alive) B.cxNow = sx / alive;
    B.hNow = GROUND - top;
    if (alive <= B.total * 0.4 || B.hNow <= (GROUND - B.top) * 0.45) clearBuilding(B);
  });
  if (siteState === 'play' && bldgs.every(function (B) { return B.cleared; })) {
    siteState = 'done'; siteTimer = now + 2.6;
    var tot = 0; bldgs.forEach(function (B) { tot += B.stars; });
    SFX.fanfare();
    banner(t('site_clear'), starsText(tot, 9));
    S.stars = (S.stars || 0) + tot;
    Platform.happyTime();
  }
}
function starsText(n, max) { var s = ''; for (var i = 0; i < max; i++) s += i < n ? '★' : '☆'; return s; }

function clearBuilding(B) {
  B.cleared = true;
  B.stars = B.hits <= B.par ? 3 : B.hits <= B.par + 2 ? 2 : 1;
  var smul = [1, 1, 1.4, 2][B.stars];
  B.clearT = now;
  // crumble the rubble that is left
  B.blocks.slice().forEach(function (b, i) {
    queue.push({ t: now + 0.05 + i * 0.03, fn: function () { if (!b.wt.dead) { b.wt.dead = true; kills.push({ body: b, chain: false, bonus: 1 }); } } });
  });
  var bonus = B.value * stat().value * (smul - 1);
  if (bonus > 0) queue.push({ t: now + 0.5, fn: function () { S.coins += bonus; S.earned += bonus; earnSec += bonus; cashBump = 0.3; } });
  var topY = Math.max(B.top + 40, GROUND - 260);
  pops.push({ x: B.cx, y: topY, text: starsText(B.stars, 3), c: '#ffd23f', size: 40, t: 0, life: 1.8, vy: -20 });
  if (bonus > 0) pops.push({ x: B.cx, y: topY + 44, text: '+' + fmt(bonus), c: '#fff', size: 24, t: -0.25, life: 1.6, vy: -20 });
  SFX.collapse(B.boss ? 1.6 : 1);
  trauma = Math.min(1, trauma + (B.boss ? 0.8 : 0.35));
  flash = B.boss ? 0.5 : 0.2;
  vibrate(B.boss ? [60, 40, 120] : 40);
  if (B.boss && S.collection.indexOf('townhall') < 0) { S.collection.push('townhall'); setTimeout(function () { banner(t('landmark', { name: t('boss_townhall') })); }, 900); }
}

function nextSite() {
  S.site++;
  Platform.ads.showInterstitial('site_end');
  buildSite();
  var plan = sitePlan(S.site);
  if (plan.indexOf('townhall') >= 0) banner(t('boss_incoming'), t('boss_townhall'));
  else banner(t('site', { n: S.site }));
  save();
}

// ---------- debris, coins ----------
function cashTarget() {
  var r = document.getElementById('cash').getBoundingClientRect();
  return screenToWorld(r.left + r.height * 0.5, r.top + r.height * 0.5);
}
function updateDebris(dt) {
  var tg = null;
  for (var k = debris.length - 1; k >= 0; k--) {
    var d = debris[k];
    d.age += dt;
    if (!d.mag) {
      d.vy += 1400 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
      if (d.y > GROUND - d.s / 2) { d.y = GROUND - d.s / 2; d.vy *= -0.3; d.vx *= 0.6; d.vr *= 0.5; }
      if (d.age > d.delay) { d.mag = true; d.ma = 0; }
    } else {
      if (!tg) tg = cashTarget();
      d.ma += dt;
      var dx = tg.x - d.x, dy = tg.y - d.y, dist = Math.hypot(dx, dy) || 1;
      var sp = 300 + d.ma * 2600;
      d.vx += (dx / dist * sp - d.vx) * Math.min(1, dt * 7);
      d.vy += (dy / dist * sp - d.vy) * Math.min(1, dt * 7);
      d.x += d.vx * dt; d.y += d.vy * dt; d.rot += 14 * dt;
      if (dist < 30 || d.ma > 2.5) {
        S.coins += d.val; S.earned += d.val; earnSec += d.val; cashBump = 0.12;
        SFX.coin(Math.min(24, comboN));
        debris[k] = debris[debris.length - 1]; debris.pop();
      }
    }
  }
}

// ---------- canvas & camera ----------
var cv = document.getElementById('game'), ctx = cv.getContext('2d');
var DPR = 1, CW = 0, CH = 0, view = { s: 1, ox: 0, oy: 0 };
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  CW = window.innerWidth; CH = window.innerHeight;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  // fit the site; keep the ground above the upgrade bar
  var hud = clamp(CH * 0.19, 58, 96), top = JIB_Y - 80, bottom = GROUND + 16;
  view.s = Math.min(CW / W, (CH - hud) / (bottom - top));
  view.ox = (CW - W * view.s) / 2;
  view.oy = (CH - hud) - bottom * view.s;
}
window.addEventListener('resize', resize);
resize();
function screenToWorld(x, y) { return { x: (x - view.ox) / view.s, y: (y - view.oy) / view.s }; }

// ---------- drawing ----------
function draw() {
  var sh = trauma * trauma;
  var sx = (Math.random() * 2 - 1) * sh * 18, sy = (Math.random() * 2 - 1) * sh * 18;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  var g = ctx.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, '#79c6f2'); g.addColorStop(0.75, '#cfeefe');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  ctx.setTransform(view.s * DPR, 0, 0, view.s * DPR, (view.ox + sx) * DPR, (view.oy + sy) * DPR);
  var L = -view.ox / view.s - 20, R = (CW - view.ox) / view.s + 20, T = -view.oy / view.s - 20;
  drawBackdrop(L, R, T);
  // ground
  ctx.fillStyle = '#7cc35a'; ctx.fillRect(L, GROUND, R - L, 14);
  ctx.fillStyle = '#a77b52'; ctx.fillRect(L, GROUND + 14, R - L, 400);
  ctx.fillStyle = '#946a44'; for (var gx = Math.floor(L / 40) * 40; gx < R; gx += 40) ctx.fillRect(gx + ((gx / 40) % 2) * 20, GROUND + 30, 18, 6);
  if (CTRL === 'sling') drawSling(false); else drawCrane();
  bldgs.forEach(drawStars);
  bldgs.forEach(function (B) { B.blocks.forEach(drawBlock); });
  drawBall();
  // dust
  dusts.forEach(function (d) { var a = 1 - d.t / d.life; ctx.fillStyle = 'rgba(240,232,215,' + (a * 0.55).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill(); });
  // debris
  debris.forEach(function (d) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    var gold = d.mag && d.ma > 0.12;
    ctx.fillStyle = gold ? '#ffd23f' : d.c;
    ctx.fillRect(-d.s / 2, -d.s / 2, d.s, d.s);
    if (gold) { ctx.fillStyle = '#c48a00'; ctx.fillRect(-d.s / 2, d.s / 5, d.s, d.s * 0.3); }
    ctx.restore();
  });
  // popups
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  pops.forEach(function (p) {
    if (p.t < 0) return;
    var a = p.t < 0.1 ? p.t / 0.1 : 1 - Math.max(0, (p.t - p.life * 0.6) / (p.life * 0.4));
    var s = p.size * (p.t < 0.12 ? 0.6 + p.t / 0.12 * 0.6 : 1.2 - Math.min(0.2, (p.t - 0.12)));
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = Math.round(s) + 'px "Lilita One", system-ui, sans-serif';
    ctx.lineWidth = s * 0.2; ctx.strokeStyle = '#1d2333'; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.c; ctx.fillText(p.text, p.x, p.y);
  });
  ctx.globalAlpha = 1;
  if (comboN >= 4 && comboT > 0) {
    ctx.font = '30px "Lilita One", system-ui, sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#1d2333';
    var txt = t('combo', { n: comboN });
    ctx.strokeText(txt, ball.position.x, ball.position.y - stat().r - 30); ctx.fillStyle = '#fff'; ctx.fillText(txt, ball.position.x, ball.position.y - stat().r - 30);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,250,230,' + (flash * 0.6).toFixed(3) + ')'; ctx.fillRect(0, 0, CW, CH); }
  drawHand();
}

var skyline = null;
function drawBackdrop(L, R, T) {
  if (!skyline) { skyline = []; var x = -400; while (x < W + 400) { var w = rand(50, 110); skyline.push([x, w, rand(90, 260)]); x += w + rand(4, 20); } }
  ctx.fillStyle = 'rgba(150,190,215,0.55)';
  skyline.forEach(function (s) { ctx.fillRect(s[0], GROUND - s[2], s[1], s[2]); });
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  [[260, 120, 1], [820, 70, 1.3], [1330, 140, 0.9]].forEach(function (c) {
    var cx = (c[0] + now * 8 * c[2]) % (W + 300) - 150;
    ctx.beginPath(); ctx.arc(cx, c[1], 26 * c[2], 0, 6.283); ctx.arc(cx + 30 * c[2], c[1] - 10, 32 * c[2], 0, 6.283); ctx.arc(cx + 62 * c[2], c[1], 24 * c[2], 0, 6.283); ctx.fill();
  });
}

function drawCrane() {
  var Y = '#f6b91b', YD = '#c98d00';
  // tower lattice
  var tx = TOWER_X, tw = 44;
  ctx.fillStyle = '#5b6170'; ctx.fillRect(tx - 50, GROUND - 16, 100, 16);
  ctx.strokeStyle = Y; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(tx - tw / 2, GROUND - 16); ctx.lineTo(tx - tw / 2, JIB_Y); ctx.moveTo(tx + tw / 2, GROUND - 16); ctx.lineTo(tx + tw / 2, JIB_Y); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = YD; ctx.beginPath();
  for (var y = GROUND - 16; y > JIB_Y + 10; y -= 44) { ctx.moveTo(tx - tw / 2, y); ctx.lineTo(tx + tw / 2, y - 44); ctx.moveTo(tx - tw / 2, y); ctx.lineTo(tx + tw / 2, y); }
  ctx.stroke();
  // jib + counter jib
  var j0 = 20, j1 = TROLLEY_MAX + 30, jh = 26;
  ctx.strokeStyle = Y; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(j0, JIB_Y); ctx.lineTo(j1, JIB_Y); ctx.moveTo(tx - 60, JIB_Y - jh); ctx.lineTo(j1 - 20, JIB_Y - jh * 0.4); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.strokeStyle = YD; ctx.beginPath();
  for (var x = tx; x < j1 - 30; x += 40) { var ty = JIB_Y - jh + (x - tx) / (j1 - tx) * jh * 0.6; ctx.moveTo(x, JIB_Y); ctx.lineTo(x + 20, ty); ctx.lineTo(x + 40, JIB_Y); }
  ctx.stroke();
  // apex + ties
  ctx.strokeStyle = '#3a3f4d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tx, JIB_Y - 90); ctx.lineTo(j0 + 10, JIB_Y); ctx.moveTo(tx, JIB_Y - 90); ctx.lineTo(tx + 520, JIB_Y - jh * 0.75); ctx.stroke();
  ctx.fillStyle = Y; ctx.beginPath(); ctx.moveTo(tx - 16, JIB_Y - jh); ctx.lineTo(tx, JIB_Y - 96); ctx.lineTo(tx + 16, JIB_Y - jh); ctx.fill();
  // counterweight + cab
  ctx.fillStyle = '#8d96a8'; ctx.fillRect(j0, JIB_Y + 4, 70, 34); ctx.fillStyle = '#6f7889'; ctx.fillRect(j0, JIB_Y + 26, 70, 12);
  ctx.fillStyle = '#2b3550'; ctx.fillRect(tx + 8, JIB_Y + 6, 46, 36); ctx.fillStyle = '#7fd4ff'; ctx.fillRect(tx + 30, JIB_Y + 12, 20, 18);
  // trolley
  ctx.fillStyle = '#3a3f4d'; ctx.fillRect(crane.x - 22, JIB_Y - 4, 44, 18);
  ctx.fillStyle = '#23262f'; ctx.beginPath(); ctx.arc(crane.x - 12, JIB_Y - 4, 5, 0, 6.283); ctx.arc(crane.x + 12, JIB_Y - 4, 5, 0, 6.283); ctx.fill();
}

function drawAim() {
  if (!grab.on) return;
  var px = crane.x, py = JIB_Y + 14, p = ball.position;
  var L = Math.hypot(p.x - px, p.y - py), a = Math.atan2(p.y - py, p.x - px);
  var b = Math.PI - a, left = p.x < px;
  var power = clamp((GROUND - p.y) / 450 + Math.abs(p.x - px) / 600, 0, 1);
  ctx.save();
  ctx.setLineDash([10, 12]); ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,' + Math.round(240 - power * 170) + ',' + Math.round(200 - power * 180) + ',0.9)';
  ctx.beginPath(); ctx.arc(px, py, L, a, b, left); ctx.stroke();
  ctx.restore();
}
function drawBall() {
  drawAim();
  var p = ball.position, r = stat().r, spd = Math.hypot(ball.velocity.x, ball.velocity.y);
  var noRope = CTRL === 'sling';
  // rope
  ctx.strokeStyle = noRope ? 'rgba(0,0,0,0)' : '#2b2f3a'; ctx.lineWidth = 3;
  var d = Math.hypot(p.x - crane.x, p.y - JIB_Y - 14), slack = Math.max(0, crane.len - d);
  ctx.beginPath(); ctx.moveTo(crane.x, JIB_Y + 14);
  if (slack > 2) ctx.quadraticCurveTo((crane.x + p.x) / 2, (JIB_Y + 14 + p.y) / 2 + slack * 0.7, p.x, p.y);
  else ctx.lineTo(p.x, p.y);
  ctx.stroke();
  // speed trail: shows power without words
  var heat = clamp((spd - 2.5) / 5, 0, 1);
  if (heat > 0.05) {
    var vx = ball.velocity.x, vy = ball.velocity.y;
    for (var i = 1; i <= 4; i++) {
      ctx.fillStyle = 'rgba(255,' + Math.round(220 - heat * 150) + ',' + Math.round(120 - heat * 100) + ',' + (0.22 * heat * (1 - i / 5)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x - vx * i * 2.2, p.y - vy * i * 2.2, r * (1 - i * 0.08), 0, 6.283); ctx.fill();
    }
  }
  // shadow on the ground
  var gd = clamp(1 - (GROUND - p.y) / 600, 0.15, 0.6);
  ctx.fillStyle = 'rgba(30,40,30,' + (gd * 0.5).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(p.x, GROUND + 4, r * (0.6 + gd * 0.6), r * 0.18, 0, 0, 6.283); ctx.fill();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ball.angle);
  ctx.fillStyle = '#2f3440'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#4a5162'; ctx.beginPath(); ctx.arc(-r * 0.15, -r * 0.15, r * 0.8, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, 6.283); ctx.fill();
  ctx.restore();
  if (noRope) { drawSling(true); return; }
  // hook ring
  var ang = Math.atan2(p.y - JIB_Y, p.x - crane.x);
  ctx.strokeStyle = '#8d96a8'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.x - Math.cos(ang) * r, p.y - Math.sin(ang) * r, 7, 0, 6.283); ctx.stroke();
}

function drawBlock(b) {
  var w = b.wt, v = b.vertices;
  var pop = Math.max(0, w.b.spawnT - now + 0.35);
  if (w.b.spawnT > now) return;
  ctx.save();
  if (pop > 0) { var k = pop / 0.35; ctx.translate(0, -k * k * 120); }
  var jit = now - w.hitT < 0.12 ? (1 - (now - w.hitT) / 0.12) * 2.5 : 0;
  if (jit) ctx.translate(rand(-jit, jit), rand(-jit, jit));
  ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y);
  for (var i = 1; i < v.length; i++) ctx.lineTo(v[i].x, v[i].y);
  ctx.closePath();
  ctx.fillStyle = w.col; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = w.dark; ctx.stroke();
  // material detail in the body's own frame
  ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
  var hw = w.w / 2, hh = w.h / 2;
  if (w.m === 'glass') {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-hw * 0.6, hh * 0.5); ctx.lineTo(-hw * 0.1, -hh * 0.6); ctx.moveTo(-hw * 0.2, hh * 0.6); ctx.lineTo(hw * 0.2, -hh * 0.1); ctx.stroke();
  } else if (w.m === 'brick') {
    ctx.strokeStyle = 'rgba(80,30,20,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.moveTo(0, -hh); ctx.lineTo(0, 0); ctx.moveTo(-hw / 2, 0); ctx.lineTo(-hw / 2, hh); ctx.moveTo(hw / 2, 0); ctx.lineTo(hw / 2, hh); ctx.stroke();
  } else if (w.m === 'wood' && w.h > w.w) {
    ctx.strokeStyle = 'rgba(90,50,20,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -hh + 4); ctx.lineTo(0, hh - 4); ctx.stroke();
  } else if (w.m === 'conc' || w.m === 'stone') {
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-hw + 2, -hh + 2, w.w - 4, Math.min(4, w.h / 4));
  }
  var dmg = 1 - w.hp / w.mhp;
  if (dmg > 0.03) {
    ctx.strokeStyle = 'rgba(30,20,20,' + (0.4 + dmg * 0.5).toFixed(2) + ')'; ctx.lineWidth = 1.6;
    var s = w.seed;
    ctx.beginPath();
    ctx.moveTo(-hw + (s % 7) / 7 * w.w * 0.5, -hh);
    ctx.lineTo(((s * 3) % 10 - 5) / 10 * hw, 0);
    ctx.lineTo(-hw + ((s * 7) % 9) / 9 * w.w, hh);
    if (dmg > 0.5) { ctx.moveTo(-hw, ((s * 5) % 8 - 4) / 8 * hh); ctx.lineTo(0, 0); ctx.lineTo(hw, ((s * 11) % 8 - 4) / 8 * hh); }
    ctx.stroke();
  }
  if (jit) { ctx.fillStyle = 'rgba(255,255,255,' + (jit / 5).toFixed(2) + ')'; ctx.fillRect(-hw, -hh, w.w, w.h); }
  ctx.restore();
}

function drawStars(B) {
  if (B.spawnT > now) return;
  if (B.cleared) return;
  var y = B.top - 40, cx = B.cxNow || B.cx;
  // par: hollow ball icons, filled as hits are used; red when over par
  var n = Math.max(B.par, B.hits), sp = 22;
  for (var i = 0; i < n; i++) {
    var x = cx - (n - 1) * sp / 2 + i * sp;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.283);
    if (i < B.hits) { ctx.fillStyle = i < B.par ? '#2f3440' : '#e5484d'; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(47,52,64,0.6)'; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
  ctx.font = '22px "Lilita One", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  var st = B.hits <= B.par ? 3 : B.hits <= B.par + 2 ? 2 : 1;
  ctx.lineWidth = 4; ctx.strokeStyle = '#1d2333';
  var txt = starsText(st, 3);
  ctx.strokeText(txt, cx, y - 26); ctx.fillStyle = '#ffd23f'; ctx.fillText(txt, cx, y - 26);
}

// tutorial hand: shows the left-right drag until the player has moved the crane a bit
var handEl = document.getElementById('hand');
function drawHand() {
  if (S.tutDrag && !handTarget) { handEl.hidden = true; return; }
  var x, y;
  if (!S.tutDrag && CTRL === 'sling') {
    var ph3 = (now * 0.55) % 1, k3 = clamp((ph3 - 0.15) / 0.55, 0, 1); k3 = k3 * k3 * (3 - 2 * k3);
    x = view.ox + (SLING.x - k3 * 140) * view.s; y = view.oy + (SLING.y + k3 * 70) * view.s;
  } else if (!S.tutDrag && CTRL === 'grab') {
    var ph2 = (now * 0.55) % 1, k2 = clamp((ph2 - 0.15) / 0.55, 0, 1); k2 = k2 * k2 * (3 - 2 * k2);
    var bx = ball.position.x, by = ball.position.y;
    x = view.ox + (bx - k2 * 230) * view.s; y = view.oy + (by - k2 * 150) * view.s;
  } else if (!S.tutDrag) {
    var ph = (now * 0.6) % 1, k = Math.sin(ph * Math.PI * 2);
    var p = { x: view.ox + (360 + k * 160) * view.s, y: view.oy + (JIB_Y + 330) * view.s };
    x = p.x; y = p.y;
  } else {
    var rc = handTarget.getBoundingClientRect();
    x = rc.left + rc.height * 0.4; y = rc.top + rc.height * 0.45 - Math.abs(Math.sin(now * 5)) * 12;
  }
  handEl.hidden = false;
  handEl.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
}

// ---------- crane control ----------
var input = { active: false, sx: 0, sy: 0, keys: {} };
// control scheme: 'grab' = grab the ball, pull it back, let go (default); 'crane' = drive the trolley (previous version)
var CTRL = 'grab';
try { var cq = new URLSearchParams(location.search).get('ctrl'); if (cq === 'crane' || cq === 'sling') CTRL = cq; } catch (e) {}
var grab = { on: false, x: 0, y: 0, idleT: 0, pulled: 0 };
function grabTarget() {
  var p = screenToWorld(input.sx, input.sy), px = crane.x, py = JIB_Y + 14;
  var dx = Math.min(p.x - px, -20), dy = Math.max(10, p.y - py), d = Math.hypot(dx, dy);
  var L = clamp(d, ROPE_MIN, ropeMax());
  var tx = px + dx / d * L, ty = py + dy / d * L;
  var r = stat().r;
  if (ty > GROUND - r - 4) ty = GROUND - r - 4;
  return { x: tx, y: ty, L: Math.hypot(tx - px, ty - py) };
}
// ---------- slingshot mode ----------
var SLING = { x: 215, y: GROUND - 165, maxPull: 195 };
var sling = { state: 'ready', t: 0, still: 0, shot: 0, pull: { x: 0, y: 0 } };
function slingK() { return 0.11 * (1 + 0.03 * lv('speed')); }
function slingPocket() { return { x: SLING.x + sling.pull.x, y: SLING.y + sling.pull.y }; }
function updateSling(dt) {
  if (sling.state === 'ready' || sling.state === 'aim') {
    if (input.active) {
      sling.state = 'aim';
      var dx = (input.sx - input.ax) / view.s, dy = (input.sy - input.ay) / view.s, d = Math.hypot(dx, dy);
      if (d > SLING.maxPull) { dx *= SLING.maxPull / d; dy *= SLING.maxPull / d; }
      // keep the pulled ball above the ground
      var maxDy = GROUND - stat().r - 4 - SLING.y;
      if (dy > maxDy) dy = maxDy;
      sling.pull.x = dx; sling.pull.y = dy;
    } else if (sling.state === 'aim') {
      var pl = Math.hypot(sling.pull.x, sling.pull.y);
      if (pl > 25) {
        sling.state = 'fly'; sling.t = 0; sling.still = 0; sling.shot++;
        var k = slingK();
        Body.setVelocity(ball, { x: -sling.pull.x * k, y: -sling.pull.y * k });
        if (pl > 60) S.tutDrag = true;
        SFX.pop();
        sling.pull.x = sling.pull.y = 0;
        return;
      }
      sling.state = 'ready'; sling.pull.x = sling.pull.y = 0;
    }
    var pk = slingPocket();
    Body.setPosition(ball, pk); Body.setVelocity(ball, { x: 0, y: 0 }); Body.setAngularVelocity(ball, 0);
    return;
  }
  // flying: when the ball has come to rest, left the field or after a while, reload
  sling.t += dt;
  var spd = Math.hypot(ball.velocity.x, ball.velocity.y);
  sling.still = spd < 0.8 ? sling.still + dt : 0;
  var out = ball.position.x > W + 80 || ball.position.x < -80 || ball.position.y > H + 100;
  if (sling.still > 0.5 || out || sling.t > 5) { sling.state = 'ready'; sling.reloadT = now; }
}
function trajectory() {
  var k = slingK(), p = slingPocket(), vx = -sling.pull.x * k, vy = -sling.pull.y * k;
  var g = engine.gravity.y * engine.gravity.scale * STEP * STEP, pts = [];
  var x = p.x, y = p.y;
  for (var i = 0; i < 240; i++) {
    vy += g; vx *= 1 - ball.frictionAir; vy *= 1 - ball.frictionAir;
    x += vx; y += vy;
    if (i % 7 === 0) pts.push([x, y]);
    if (y > GROUND || x > W) break;
  }
  return pts;
}
function drawSling(front) {
  var bx = SLING.x, by = SLING.y, Y = '#f6b91b', YD = '#c98d00';
  var lp = { x: bx - 26, y: by - 8 }, rp = { x: bx + 26, y: by - 8 };
  var aiming = sling.state === 'aim' || sling.state === 'ready';
  var p = aiming ? slingPocket() : { x: bx, y: by };
  if (!front) {
    // base and fork
    ctx.fillStyle = '#5b6170'; ctx.fillRect(bx - 50, GROUND - 16, 100, 16);
    ctx.strokeStyle = Y; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, GROUND - 16); ctx.lineTo(bx, by + 60); ctx.lineTo(lp.x, lp.y); ctx.moveTo(bx, by + 60); ctx.lineTo(rp.x, rp.y); ctx.stroke();
    ctx.strokeStyle = YD; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx - 4, GROUND - 16); ctx.lineTo(bx - 4, by + 62); ctx.stroke();
    ctx.lineCap = 'butt';
    // back band
    ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(rp.x, rp.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  } else {
    ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(lp.x, lp.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    if (sling.state === 'aim') {
      var pts = trajectory(), power = clamp(Math.hypot(sling.pull.x, sling.pull.y) / SLING.maxPull, 0, 1);
      ctx.fillStyle = 'rgba(255,' + Math.round(240 - power * 170) + ',' + Math.round(200 - power * 180) + ',0.9)';
      pts.forEach(function (q, i) { ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2.5, 6 - i * 0.12), 0, 6.283); ctx.fill(); });
    }
  }
}

function nextTarget() {
  for (var i = 0; i < bldgs.length; i++) if (!bldgs[i].cleared && bldgs[i].blocks.length) return bldgs[i];
  return null;
}
function updateGrab(dt) {
  var spd = Math.hypot(ball.velocity.x, ball.velocity.y);
  if (input.active) {
    var g = grabTarget();
    grab.on = true; grab.x = g.x; grab.y = g.y;
    ball.collisionFilter.mask = 0;
    crane.len = crane.tlen = g.L;
    var vx = (g.x - ball.position.x) * 0.3, vy = (g.y - ball.position.y) * 0.3, vl = Math.hypot(vx, vy);
    if (vl > 16) { vx *= 16 / vl; vy *= 16 / vl; }
    Body.setVelocity(ball, { x: vx, y: vy });
    Body.setAngularVelocity(ball, 0);
    grab.pulled = Math.max(grab.pulled, Math.abs(ball.position.x - crane.x));
    grab.idleT = 0;
    return;
  }
  if (grab.on) { ball.collisionFilter.mask = 0xFFFFFFFF; grab.on = false; if (grab.pulled > 90) { S.tutDrag = true; } grab.pulled = 0; }
  // when the ball has settled, the trolley rolls over to just in front of the next building
  grab.idleT = spd < 1.2 ? grab.idleT + dt : 0;
  grab.auto = false;
  {
    var B = nextTarget();
    if (B) {
      var left = Infinity;
      B.blocks.forEach(function (b) { left = Math.min(left, b.bounds.min.x); });
      crane.tx = clamp(left - stat().r - 10, TROLLEY_MIN, TROLLEY_MAX);
      grab.auto = true;
      crane.tlen = ropeMax();
    }
  }
}
function updateCrane(dt) {
  var st = stat();
  var RMAX = ropeMax();
  if (CTRL === 'grab') updateGrab(dt);
  if (CTRL === 'sling') { updateSling(dt); return; }
  if (CTRL === 'crane' && input.active) {
    crane.tx = clamp(input.tx0 + (input.sx - input.ax) / view.s * 1.25, TROLLEY_MIN, TROLLEY_MAX);
    crane.tlen = clamp(input.len0 + (input.sy - input.ay) / view.s * 1.25, ROPE_MIN, RMAX);
  }
  var kx = (input.keys.ArrowRight || input.keys.KeyD ? 1 : 0) - (input.keys.ArrowLeft || input.keys.KeyA ? 1 : 0);
  var ky = (input.keys.ArrowDown || input.keys.KeyS ? 1 : 0) - (input.keys.ArrowUp || input.keys.KeyW ? 1 : 0);
  if (kx) crane.tx = clamp(crane.x + kx * 400, TROLLEY_MIN, TROLLEY_MAX);
  if (ky) crane.tlen = clamp(crane.len + ky * 60, ROPE_MIN, RMAX);
  crane.tlen = Math.min(crane.tlen, RMAX);
  var dx = crane.tx - crane.x;
  var maxV = (CTRL === 'grab' && grab.auto) ? 220 : st.speed;
  // motor: limited acceleration, brakes in time to stop at the target
  var brake = Math.sqrt(2 * 1600 * Math.abs(dx));
  var want = clamp(Math.sign(dx) * Math.min(maxV, brake), -maxV, maxV);
  if (Math.abs(dx) < 1 && Math.abs(crane.vx) < 30) { want = 0; crane.vx = 0; }
  var accel = 1900 * (1 + 0.05 * lv('speed'));
  crane.vx += clamp(want - crane.vx, -accel * dt, accel * dt);
  var ox = crane.x;
  crane.x = clamp(crane.x + crane.vx * dt, TROLLEY_MIN, TROLLEY_MAX);
  moved += Math.abs(crane.x - ox);
  if (!grab.on) crane.len += clamp(crane.tlen - crane.len, -300 * dt, 300 * dt);
  if (crane.x <= TROLLEY_MIN || crane.x >= TROLLEY_MAX) crane.vx = 0;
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
function buy(u, free) {
  SFX.init();
  if (lv(u.id) >= u.max) return;
  var c = cost(u);
  if (!free && S.coins < c) { SFX.thud(); return; }
  if (!free) S.coins -= c;
  S.lv[u.id] = lv(u.id) + 1;
  S.tutUpg = true;
  SFX.upgrade();
  if (u.id === 'size' || u.id === 'weight') makeBall();
  pops.push({ x: ball.position.x, y: ball.position.y - stat().r - 20, text: t('upg_' + u.id) + ' +1', c: u.color, size: 22, t: 0, life: 0.9, vy: -40 });
  updateHud(true); save();
}
var hudT = 0;
function updateHud(force) {
  var cs = fmt(S.coins);
  if (cs !== lastCash) { cashEl.textContent = cs; lastCash = cs; }
  cashBox.classList.toggle('bump', cashBump > 0);
  if (!force && --hudT > 0) return;
  hudT = 6;
  var done = bldgs.filter(function (B) { return B.cleared; }).length;
  progEl.style.width = (done / Math.max(1, bldgs.length) * 100).toFixed(0) + '%';
  var boss = bldgs.some(function (B) { return B.boss; });
  stageLbl.textContent = t('site', { n: S.site }) + (boss ? '  ' + t('boss') : '');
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
  handTarget = (!S.tutUpg && S.tutDrag && cheapest) ? upgEls[cheapest.id].el : null;
  var adOk = Platform.ads.rewardedAvailable();
  $('boost').hidden = !adOk;
  if (adOk) $('boost').textContent = now < boostUntil ? t('boost_x2') + ' ' + Math.ceil(boostUntil - now) + 's' : t('boost_x2');
}
var bannerTimer = null;
function banner(main, sub) {
  var el = $('banner');
  el.textContent = main;
  if (sub) { var s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  el.classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { el.classList.remove('on'); }, 2000);
}
function setMuteIcon() { $('mute').innerHTML = SFX.isMuted() ? ICONS.soundOff : ICONS.soundOn; $('music').innerHTML = SFX.isMusicOn() ? ICONS.musicOn : ICONS.musicOff; }
function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

// ---------- save ----------
function defaults() { return { v: 1, coins: 0, earned: 0, lv: {}, site: 1, stars: 0, lastSeen: Date.now(), rate: 0, muted: false, tutDrag: false, tutUpg: false, collection: [] }; }
function load() {
  var raw = Platform.storage.get(SAVE_KEY), d = defaults();
  if (raw) { try { var o = JSON.parse(raw); for (var k in o) d[k] = o[k]; } catch (e) {} }
  return d;
}
function save() {
  if (!S) return;
  S.lastSeen = Date.now(); S.muted = SFX.isMuted();
  Platform.storage.set(SAVE_KEY, JSON.stringify(S));
}
function showOffline(amount) {
  var m = $('modal'), adOk = Platform.ads.rewardedAvailable();
  m.innerHTML = '<div class="card"><h2></h2><p></p><div class="amt">' + ICONS.coin + '<span></span></div><div><button class="big" id="oc"></button>' + (adOk ? '<button class="big ad" id="oc2"></button>' : '') + '</div></div>';
  m.querySelector('h2').textContent = t('welcome_back');
  m.querySelector('p').textContent = t('offline_earned');
  m.querySelector('.amt span').textContent = fmt(amount);
  $('oc').textContent = t('collect');
  m.hidden = false;
  function done(mult) { S.coins += amount * mult; S.earned += amount * mult; m.hidden = true; SFX.init(); SFX.upgrade(); cashBump = 0.3; save(); }
  m.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  $('oc').onclick = function () { done(1); };
  if (adOk) { $('oc2').textContent = t('collect_x2'); $('oc2').onclick = function () { Platform.ads.showRewarded('offline_x2').then(function (ok) { done(ok ? 2 : 1); }); }; }
}

// ---------- input ----------
cv.addEventListener('pointerdown', function (e) {
  if (!$('modal').hidden) return;
  SFX.init();
  if (!started) { started = true; Platform.gameplayStart(); }
  input.active = true; input.sx = input.ax = e.clientX; input.sy = input.ay = e.clientY;
  input.tx0 = crane.tx; input.len0 = crane.tlen;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  e.preventDefault();
});
cv.addEventListener('pointermove', function (e) { if (input.active) { input.sx = e.clientX; input.sy = e.clientY; } });
cv.addEventListener('pointerup', function () { input.active = false; });
cv.addEventListener('pointercancel', function () { input.active = false; });
window.addEventListener('keydown', function (e) { input.keys[e.code] = true; SFX.init(); if (e.code.indexOf('Arrow') === 0) e.preventDefault(); });
window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });
window.addEventListener('blur', function () { input.keys = {}; input.active = false; });
$('mute').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('music').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('music').addEventListener('click', function () { SFX.init(); SFX.setMusic(!SFX.isMusicOn()); setMuteIcon(); });
$('mute').addEventListener('click', function () { SFX.init(); SFX.setMuted(!SFX.isMuted()); setMuteIcon(); save(); });
$('boost').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('boost').addEventListener('click', function () { Platform.ads.showRewarded('boost_x2').then(function (ok) { if (ok) boostUntil = Math.max(now, boostUntil) + 120; }); });
document.addEventListener('visibilitychange', function () { if (document.hidden) { save(); Platform.gameplayStop(); } else if (started) Platform.gameplayStart(); });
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
  draw();
  updateHud();
}
function tick(rdt) {
  flash = Math.max(0, flash - rdt * 2.5);
  cashBump -= rdt; freezeCool -= rdt;
  trauma = Math.max(0, trauma - rdt * 1.8);
  if (freeze > 0) { freeze -= rdt; return; }
  now += rdt;
  if (window.__bot) window.__bot(rdt);
  updateCrane(rdt);
  acc += rdt * 1000;
  var steps = 0;
  while (acc >= STEP && steps < 6) { Engine.update(engine, STEP); if (CTRL !== 'sling') ropeStep(); processHits(); processKills(); acc -= STEP; steps++; }
  if (steps >= 6) acc = 0;
  for (var q = queue.length - 1; q >= 0; q--) if (queue[q].t <= now) { var f = queue[q].fn; queue.splice(q, 1); f(); }
  processKills();
  updateDebris(rdt);
  for (var k = dusts.length - 1; k >= 0; k--) { var d = dusts[k]; d.t += rdt; d.r += d.vr * rdt; d.vr *= Math.exp(-3 * rdt); if (d.t >= d.life) dusts.splice(k, 1); }
  for (k = pops.length - 1; k >= 0; k--) { var p = pops[k]; p.t += rdt; p.y += p.vy * rdt; if (p.t >= p.life) pops.splice(k, 1); }
  comboT -= rdt; if (comboT <= 0) comboN = 0;
  popT -= rdt;
  if (popAcc > 0 && popT <= 0) { pops.push({ x: popX, y: popY - 30, text: '+' + fmt(Math.max(1, popAcc)), c: '#ffe066', size: 26 + Math.min(16, Math.log10(popAcc + 1) * 5), t: 0, life: 0.9, vy: -60 }); popAcc = 0; popT = 0.3; }
  if (CTRL === 'crane' && !S.tutDrag && moved > 500) { S.tutDrag = true; save(); }
  checkT -= rdt;
  if (checkT <= 0) { checkT = 0.25; sweepRubble(0.25); if (siteState === 'play') checkBuildings(); }
  if (siteState === 'done' && now >= siteTimer && !debris.length) nextSite();
  // blocks that tumble off-screen still pay out
  bldgs.forEach(function (B) { B.blocks.forEach(function (b) { if (!b.wt.dead && (b.position.y > H + 200)) { b.wt.dead = true; kills.push({ body: b }); } }); });
  earnClock += rdt;
  if (earnClock >= 1) {
    earnClock -= 1; earnHist.push(earnSec); earnSec = 0;
    if (earnHist.length > 60) earnHist.shift();
    if (earnHist.length >= 20) { var sum = 0; earnHist.forEach(function (v) { sum += v; }); S.rate = Math.max(S.rate * 0.995, sum / earnHist.length); }
  }
  saveT += rdt; if (saveT > 5) { saveT = 0; save(); }
}

// ---------- boot ----------
function boot() {
  Platform.loadingStart();
  S = load();
  SFX.setMuted(!!S.muted); setMuteIcon();
  buildUpgrades();
  crane.x = crane.tx = 300; crane.len = crane.tlen = 380;
  buildSite();
  if (CTRL === 'grab') { crane.x = crane.tx = SLOTS[0] - 115 - stat().r - 10; crane.len = crane.tlen = ropeMax(); }
  makeBall();
  var away = (Date.now() - (S.lastSeen || Date.now())) / 1000;
  if (away > 60 && S.rate > 0) { var amt = S.rate * 0.25 * Math.min(away, 7200); if (amt >= 1) showOffline(amt); }
  updateHud(true);
  Platform.loadingStop();
  requestAnimationFrame(function (ts) { last = ts; frame(ts); });
}

window.__WT = {
  get S() { return S; }, crane: crane, get ball() { return ball; }, get bldgs() { return bldgs; }, input: input, stat: stat,
  buy: function (id) { buy(UPG.filter(function (u) { return u.id === id; })[0]); }, cost: function (id) { return cost(UPG.filter(function (u) { return u.id === id; })[0]); },
  get now() { return now; }, grab: grab, sling: sling, SLING: SLING, slingK: slingK, get ctrl() { return CTRL; }, setCtrl: function (c) { CTRL = c; }, get siteState() { return siteState; }, w2s: function (x, y) { return { x: x * view.s + view.ox, y: y * view.s + view.oy }; }
};

boot();
})();
