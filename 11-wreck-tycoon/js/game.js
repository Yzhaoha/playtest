(function () {
'use strict';

// ---------- constants ----------
var CELL = 12;
var BW = 22, BH = 16, ROAD = 3;          // city block pitch (cells) and road width
var GW = 5 * BW + ROAD, GH = 4 * BH + ROAD;
var N = GW * GH;
var SAVE_KEY = 'wreck-tycoon-dozer-v2';
// 3/4 view: the ground is squashed vertically and heights are stretched, like a tilted camera
var VK = 0.66, ZS = 1.75;
function zh(H) { return H * ZS / VK; }

// materials: hp, value per block, chunks, hardness (sound/slowdown)
var M_NONE = 0, M_WOOD = 1, M_BRICK = 2, M_GLASS = 3, M_CONC = 4, M_STEEL = 5, M_TREE = 6, M_FENCE = 7;
var MAT = [
  null,
  { hp: 0.6, val: 2, chunks: 3, hard: 0.1 },
  { hp: 2.2, val: 4, chunks: 3, hard: 0.45 },
  { hp: 0.5, val: 3, chunks: 2, hard: 0.05 },
  { hp: 6, val: 6, chunks: 4, hard: 0.75 },
  { hp: 18, val: 10, chunks: 4, hard: 1 },
  { hp: 0.2, val: 1, chunks: 2, hard: 0 },
  { hp: 0.25, val: 0.3, chunks: 1, hard: 0 }
];

var UPG = [
  { id: 'size', base: 20, mul: 1.7, max: 30, color: '#ff9f43' },
  { id: 'power', base: 25, mul: 1.65, max: 80, color: '#ff5e57' },
  { id: 'speed', base: 15, mul: 1.7, max: 20, color: '#4fc3f7' },
  { id: 'value', base: 30, mul: 1.75, max: 80, color: '#ffd23f' }
];

var ICONS = {
  size: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8.5" y="8.5" width="7" height="7" rx="1.5" fill="#fff"/></svg>',
  power: '<svg viewBox="0 0 24 24"><path d="M12 2l2.6 6.2L21 7l-4 5 4 5-6.4-1.2L12 22l-2.6-6.2L3 17l4-5-4-5 6.4 1.2z" fill="#fff"/></svg>',
  speed: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l6 6-6 6M12 6l6 6-6 6"/></svg>',
  value: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#fff"/><path d="M12 6.5v11M15 8.8c-.7-.9-1.8-1.3-3-1.3-1.8 0-3 .9-3 2.2 0 3.3 6.2 1.6 6.2 5 0 1.3-1.3 2.3-3.2 2.3-1.3 0-2.5-.5-3.2-1.4" fill="none" stroke="#2c3550" stroke-width="2" stroke-linecap="round"/></svg>',
  crew: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="8" cy="7" r="3.2"/><circle cx="16.5" cy="7" r="3.2"/><path d="M2 19c0-3.6 2.7-6 6-6s6 2.4 6 6zM12 19c.3-2.4-.4-4.4-1.7-5.6.9-.4 1.9-.6 3-.6 3.4 0 6.2 2.4 6.2 6.2z"/></svg>',
  garage: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M2 10L12 3l10 7v11h-3v-8H5v8H2z"/><rect x="6.5" y="14" width="11" height="2.2" rx="1"/><rect x="6.5" y="17.6" width="11" height="2.2" rx="1"/></svg>',
  bp: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="#3d7bd9"/><path d="M7 8h10M7 12h6M7 16h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  wrench: '<svg viewBox="0 0 24 24"><path d="M14.5 3a5.5 5.5 0 00-5.2 7.3L3 16.6 7.4 21l6.3-6.3A5.5 5.5 0 0021 9.5l-3.2 3.2-3.3-.8-.8-3.3L17 5.4A5.5 5.5 0 0014.5 3z" fill="#fff"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path d="M6 3h12l4 6-10 12L2 9z" fill="#5ee0ff" stroke="#1d6b8a" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 9h20M8 3l4 18 4-18" fill="none" stroke="#1d6b8a" stroke-width="1.2"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#c48a00" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#c48a00" stroke-width="2"/></svg>',
  musicOn: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M9 17V5l11-2v12" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="15.5" r="3"/></svg>',
  musicOff: '<svg viewBox="0 0 24 24" fill="#fff" opacity=".55"><path d="M9 17V5l11-2v12" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="15.5" r="3"/><path d="M3 3l18 18" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>'
};

var VEH = [
  { id: 'loader', stage: 1, cost: 0, spd: 1, pow: 1, R: 1 },
  { id: 'dozer', stage: 3, cost: 1500, spd: 0.9, pow: 1.1, R: 1.05, blade: true, push: true },
  { id: 'crane', stage: 4, cost: 9000, spd: 0.85, pow: 0.9, R: 0.95, ball: true },
  { id: 'drill', stage: 6, cost: 60000, spd: 1.15, pow: 1, R: 0.9, drill: true, push: true }
];
function vehDef(id) { for (var k = 0; k < VEH.length; k++) if (VEH[k].id === id) return VEH[k]; return VEH[0]; }
var CREW_UNLOCK = 2, CREW_MAX_BASE = 10;
function crewMax() { return CREW_MAX_BASE + (gear().army ? 3 : 0); }
function crewCost() { return Math.ceil(120 * Math.pow(2.6, S.crew)); }
function bpGain() { return Math.floor(Math.sqrt((S.runEarned || 0) / 20000)); }
function bpMul() { return 1 + 0.25 * (S.bpTotal || 0); }

// ---------- helpers ----------
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function shade(h, k) {
  var c = hexToRgb(h);
  for (var i = 0; i < 3; i++) c[i] = Math.round(k < 0 ? c[i] * (1 + k) : c[i] + (255 - c[i]) * k);
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}
function fmt(n) {
  n = Math.floor(n);
  if (n < 1000) return '' + n;
  var u = ['K', 'M', 'B', 'T', 'Qa', 'Qi'], i = -1;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i];
}
function wrapAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

// ---------- world state ----------
var mat = new Uint8Array(N), hp = new Float32Array(N), mhp = new Float32Array(N);
var bid = new Int16Array(N), vari = new Uint8Array(N), spawnT = new Float32Array(N), hitT = new Float32Array(N), cool = new Float32Array(N);
var buildings = [];
var stageTotal = 0, stageBroken = 0;
var area = { cols: 0, rows: 0, w: 0, h: 0 };
var boss = null;

var S = null; // save data
var now = 0;  // game clock (seconds)
var truck = { x: 0, y: 0, a: 0, spd: 0, R: 9, squash: 0, gulp: 0 };
var chunks = [], dusts = [], pops = [], queue = [];
var cam = { x: 0, y: 0, scale: 1, kx: 0, ky: 0 };
var trauma = 0, freeze = 0, freezeCool = 0, flash = 0;
var combo = 0, comboT = 0, popAcc = 0, popT = 0, coinStep = 0, coinStepT = 0;
var stageState = 'play', stageTimer = 0;
var boostUntil = 0;
var driveTime = 0;
var earnSec = 0, earnHist = [], earnClock = 0;

// ---------- canvas ----------
var cv = document.getElementById('game'), ctx = cv.getContext('2d');
var DPR = 1, CW = 0, CH = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  CW = window.innerWidth; CH = window.innerHeight;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
}
window.addEventListener('resize', resize);
resize();

// ---------- stats ----------
function lv(id) { return S.lv[id] || 0; }
function stat() {
  var V = vehDef(S.veh), G = gear();
  return {
    R: (10 + 1.6 * lv('size')) * V.R * (1 + G.size),
    power: Math.pow(1.18, lv('power')) * V.pow * (1 + G.power),
    maxSpd: (118 + 11 * lv('speed')) * V.spd * (1 + G.speed) * (nitroOn() ? 1.3 : 1),
    value: Math.pow(1.15, lv('value')) * bpMul() * (1 + G.value) * (nitroOn() ? 1.3 : 1)
  };
}
function cost(u) { return Math.ceil(u.base * Math.pow(u.mul, lv(u.id))); }
function stageCfg(s) {
  var sizes = [[2, 2], [3, 2], [3, 3], [4, 3], [4, 3]];
  var sz = sizes[Math.min(s, 5) - 1];
  var mixes = [
    { shed: 0.45, house: 0.55, dens: 0.6, trees: 0.5 },
    { shed: 0.2, house: 0.55, brick: 0.25, dens: 0.72, trees: 0.4 },
    { house: 0.3, brick: 0.45, shop: 0.25, dens: 0.78, trees: 0.35 },
    { house: 0.15, brick: 0.3, shop: 0.3, apt: 0.25, dens: 0.82, trees: 0.3 },
    { brick: 0.35, shop: 0.3, apt: 0.35, dens: 0.85, trees: 0.25 },
    { brick: 0.2, shop: 0.25, apt: 0.3, factory: 0.25, dens: 0.86, trees: 0.2 },
    { shop: 0.2, apt: 0.3, factory: 0.3, tower: 0.2, dens: 0.88, trees: 0.15 }
  ];
  var m = mixes[Math.min(s <= 5 ? s : s <= 8 ? 6 : 7, 7) - 1];
  return { nbx: sz[0], nby: sz[1], mix: m, boss: s % 5 === 0, hpMul: Math.pow(1.35, s - 1) * (s > 5 ? Math.pow(1.3, s - 5) : 1), valMul: Math.pow(1.35, s - 1) };
}

var KINDS = {
  shed: { w: [3, 4], h: [3, 3], mat: M_WOOD, H: 7, tops: ['#c99560', '#b98552', '#d2a46c'] },
  house: { w: [4, 6], h: [4, 5], mat: M_WOOD, H: 9, tops: ['#ff8a65', '#4fc3f7', '#ffd54f', '#81c784', '#f48fb1', '#a5b4ff'] },
  brick: { w: [5, 7], h: [4, 5], mat: M_BRICK, H: 12, tops: ['#c65a3e', '#b9503b', '#d47252'] },
  shop: { w: [7, 9], h: [4, 5], mat: M_CONC, H: 12, glass: true, tops: ['#b8c4d2', '#c9bfae', '#a9b8c9'] },
  apt: { w: [6, 8], h: [5, 6], mat: M_CONC, core: M_BRICK, H: 18, tops: ['#8ea0b8', '#9db0a4', '#b3a3c4'] },
  factory: { w: [8, 10], h: [5, 6], mat: M_CONC, core: M_STEEL, coreP: 0.25, H: 14, tops: ['#9aa6a0', '#a7a08f', '#8f9aa8'] },
  tower: { w: [5, 6], h: [5, 6], mat: M_CONC, core: M_STEEL, coreP: 0.5, H: 26, glassRing: true, tops: ['#6f8fb8', '#7c9db0', '#8a86b8'] }
};

function pickKind(mix, r) {
  var x = r(), acc = 0;
  for (var k in KINDS) { if (mix[k]) { acc += mix[k]; if (x <= acc) return k; } }
  return 'house';
}

function addBuilding(kind, x, y, w, h, r, isBoss) {
  var K = KINDS[kind];
  var gold = !isBoss && buildings.length > 2 && Math.random() < goldChance();
  var top = isBoss ? '#e8d8b0' : gold ? '#ffd23f' : K.tops[Math.floor(r() * K.tops.length)];
  var b = {
    id: buildings.length, kind: kind, gold: gold, x: x, y: y, w: w, h: h, total: 0, alive: 0, collapsed: false, boss: !!isBoss,
    H: isBoss ? 22 : K.H, top: top, side: shade(top, -0.3), edge: shade(top, -0.45), vars: [shade(top, -0.06), shade(top, 0), shade(top, 0.06), shade(top, 0.12)]
  };
  buildings.push(b);
  for (var cy = y; cy < y + h; cy++) for (var cx = x; cx < x + w; cx++) {
    var m = K.mat;
    var edge = cx === x || cx === x + w - 1 || cy === y || cy === y + h - 1;
    if (K.glass && cy === y + h - 1 && cx > x && cx < x + w - 1) m = M_GLASS;
    if (K.core && !edge && (!K.coreP || r() < K.coreP)) m = K.core;
    if (K.glassRing && edge && (cx + cy) % 2 === 0) m = M_GLASS;
    if (isBoss) {
      m = edge ? M_CONC : M_BRICK;
      var mx = x + w / 2, my = y + h / 2;
      if (Math.abs(cx + 0.5 - mx) < 2.6 && Math.abs(cy + 0.5 - my) < 2.1) m = M_STEEL;
    }
    setCell(cx, cy, m, b.id);
    b.total++;
  }
  b.alive = b.total;
  return b;
}

function setCell(cx, cy, m, b) {
  var i = cy * GW + cx;
  var cfg = curCfg;
  mat[i] = m; bid[i] = b;
  var bossMul = (b >= 0 && buildings[b] && buildings[b].boss) ? 2.2 : 1;
  hp[i] = mhp[i] = MAT[m].hp * cfg.hpMul * bossMul;
  vari[i] = (cx * 7 + cy * 13 + (cx * cy) % 5) & 3;
  hitT[i] = -9; cool[i] = 0;
}

var curCfg = null;
function genStage(s, popIn) {
  curCfg = stageCfg(s);
  var cfg = curCfg;
  mat.fill(0); bid.fill(-1);
  buildings = []; boss = null; chunks.length = 0; queue.length = 0;
  area.cols = cfg.nbx * BW + ROAD; area.rows = cfg.nby * BH + ROAD;
  area.w = area.cols * CELL; area.h = area.rows * CELL;
  var r = mulberry(s * 9973 + 17);
  var bossBx = Math.floor(cfg.nbx / 2), bossBy = Math.floor((cfg.nby - 1) / 2);
  for (var by = 0; by < cfg.nby; by++) for (var bx = 0; bx < cfg.nbx; bx++) {
    var ux0 = bx * BW + ROAD + 1, uy0 = by * BH + ROAD + 1;
    var ux1 = ux0 + BW - ROAD - 2, uy1 = uy0 + BH - ROAD - 2;
    if (cfg.boss && bx === bossBx && by === bossBy) {
      boss = addBuilding('brick', ux0, uy0, ux1 - ux0, uy1 - uy0, r, true);
      continue;
    }
    var y = uy0;
    while (y < uy1) {
      var x = ux0, rowH = 0;
      while (x < ux1) {
        var k = pickKind(cfg.mix, r), K = KINDS[k];
        var w = K.w[0] + Math.floor(r() * (K.w[1] - K.w[0] + 1));
        var h = K.h[0] + Math.floor(r() * (K.h[1] - K.h[0] + 1));
        if (x + w > ux1) w = ux1 - x;
        if (y + h > uy1) h = uy1 - y;
        if (w < 3 || h < 3) {
          for (var tx = x; tx < ux1; tx++) if (r() < cfg.mix.trees * 0.6) setCell(tx, y + Math.floor(r() * Math.max(1, uy1 - y)), M_TREE, -1);
          break;
        }
        if (r() < cfg.mix.dens) { addBuilding(k, x, y, w, h, r); }
        else {
          for (var ty = y; ty < y + h; ty += 2) for (var tx2 = x; tx2 < x + w; tx2 += 2) if (r() < cfg.mix.trees) setCell(tx2, ty, M_TREE, -1);
        }
        rowH = Math.max(rowH, h);
        x += w + 1;
      }
      y += Math.max(rowH, 3) + 1;
    }
  }
  // fences along a few sidewalks for extra things to smash
  stageTotal = 0; stageBroken = 0;
  for (var b2 = 0; b2 < buildings.length; b2++) stageTotal += buildings[b2].total;
  // spawn animation timing
  var tx0 = truck.x / CELL, ty0 = truck.y / CELL;
  for (var i = 0; i < N; i++) {
    if (!mat[i]) continue;
    var cx = i % GW, cy = (i / GW) | 0;
    spawnT[i] = popIn ? now + 0.15 + Math.hypot(cx - tx0, cy - ty0) * 0.012 : -9;
  }
}

function clearAroundTruck() {
  var R = truck.R + 6;
  forCells(truck.x, truck.y, R, function (i) { if (mat[i]) { origMat[i] = 0; var b = bid[i]; if (b >= 0) { buildings[b].alive--; buildings[b].total--; stageTotal--; } mat[i] = 0; } });
}

function forCells(x, y, R, fn) {
  var c0 = Math.max(0, Math.floor((x - R) / CELL)), c1 = Math.min(area.cols - 1, Math.floor((x + R) / CELL));
  var r0 = Math.max(0, Math.floor((y - R) / CELL)), r1 = Math.min(area.rows - 1, Math.floor((y + R) / CELL));
  for (var cy = r0; cy <= r1; cy++) for (var cx = c0; cx <= c1; cx++) {
    var px = clamp(x, cx * CELL, cx * CELL + CELL), py = clamp(y, cy * CELL, cy * CELL + CELL);
    var dx = x - px, dy = y - py;
    if (dx * dx + dy * dy < R * R) fn(cy * GW + cx);
  }
}

// ---------- breaking ----------
function cellH(i) { var b = bid[i]; return b >= 0 ? buildings[b].H : (mat[i] === M_TREE ? 10 : 3); }
function cellColors(i) {
  var m = mat[i];
  if (m === M_TREE) return ['#4caf50', '#2e7d32'];
  if (m === M_FENCE) return ['#d7a86e', '#a0703e'];
  if (m === M_GLASS) return ['#9fe3ff', '#e8fbff'];
  if (m === M_STEEL) return ['#6b7a92', '#46536a'];
  var b = buildings[bid[i]];
  return [b.top, b.side];
}

function breakCell(i, dx, dy, force, opts) {
  var m = mat[i];
  if (!m) return;
  opts = opts || {};
  var cx = (i % GW) * CELL + CELL / 2, cy = ((i / GW) | 0) * CELL + CELL / 2;
  var H = cellH(i), cols = cellColors(i), M = MAT[m];
  var b = bid[i];
  var gb = b >= 0 && buildings[b].gold ? 5 : 1;
  if (b >= 0) bump('blocks', 1);
  var mult = curCfg.valMul * stat().value * (opts.bonus || 1) * gb * (opts.owner ? 1 : 1 + Math.min(combo, 50) * 0.01);
  var total = M.val * mult;
  mat[i] = 0;
  var n = chunks.length > 900 ? 1 : M.chunks;
  var base = Math.atan2(dy, dx);
  for (var k = 0; k < n; k++) {
    var a = base + (Math.random() - 0.5) * (opts.spread || 1.7);
    var sp = (35 + Math.random() * 125) * (force || 1);
    chunks.push({
      x: cx + rand(-3, 3), y: cy + rand(-3, 3), z: H * rand(0.4, 1), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rand(60, 170) * (0.6 + 0.4 * (force || 1)),
      s: rand(3.6, 6.4), rot: rand(0, 6.28), vr: rand(-10, 10), c: cols[0], c2: cols[1], age: 0, delay: rand(0.45, 0.85) + (opts.delay || 0), mag: false, val: total / n, owner: opts.owner || null
    });
  }
  dusts.push({ x: cx, y: cy - zh(H) * 0.5, r: 5, vr: 38, life: 0.45, t: 0, c: m === M_TREE ? 'rgba(120,200,110,' : 'rgba(235,228,214,' });
  if (b >= 0) {
    var B = buildings[b];
    B.alive--; stageBroken++;
    var thr = B.boss ? 0.4 : 0.5;
    if (!B.collapsed && B.alive / B.total < thr) collapse(B, cx, cy);
  }
  if (!opts.owner) { combo++; comboT = 1.3; if (combo > (S.st.combo || 0)) S.st.combo = combo; orderProgress('combo', combo, true); }
  if (gb > 1 && !opts.owner && Math.random() < 0.3) pops.push({ x: cx, y: cy - zh(H) / 1, text: 'x5', c: '#ffd23f', size: 12, t: 0, life: 0.6, vy: -40 });
  return M;
}

function collapse(B, hx, hy) {
  B.collapsed = true;
  var cx = (B.x + B.w / 2) * CELL, cy = (B.y + B.h / 2) * CELL;
  var est = 0, cnt = 0;
  for (var y = B.y; y < B.y + B.h; y++) for (var x = B.x; x < B.x + B.w; x++) {
    var i = y * GW + x;
    if (!mat[i] || bid[i] !== B.id) continue;
    var d = Math.hypot(x * CELL + 6 - hx, y * CELL + 6 - hy) / CELL;
    queue.push({ i: i, t: now + 0.06 + d * (B.boss ? 0.05 : 0.035) + Math.random() * 0.06, cx: cx, cy: cy, bonus: 1.5 });
    est += MAT[mat[i]].val; cnt++;
  }
  var val = est * 1.5 * curCfg.valMul * stat().value * (B.gold ? 5 : 1);
  for (var dc = 0; dc < Math.min(14, 4 + cnt / 4); dc++) {
    dusts.push({ x: (B.x + Math.random() * B.w) * CELL, y: (B.y + Math.random() * B.h) * CELL, r: 6 + Math.random() * 6, vr: 30 + Math.random() * 30, life: 0.7 + Math.random() * 0.5, t: -Math.random() * 0.3, c: 'rgba(235,228,214,' });
  }
  onCollapse(B, cx, cy);
  var big = B.boss ? 2 : Math.min(1.6, 0.6 + B.total / 40);
  trauma = Math.min(1, trauma + (B.boss ? 0.9 : 0.35 + B.total / 160));
  freeze = Math.max(freeze, B.boss ? 0.16 : 0.07);
  flash = Math.max(flash, B.boss ? 0.5 : 0.18);
  SFX.collapse(big);
  vibrate(B.boss ? [60, 40, 120] : 35);
  pops.push({ x: cx, y: cy - zh(B.H) - 6, text: '+' + fmt(val), c: '#ffd23f', size: B.boss ? 34 : 18 + Math.min(10, cnt / 6), t: 0, life: 1.3, vy: -26 });
  // shockwave: damage neighbours within 2 cells
  var shockAt = now + 0.12;
  queue.push({ shock: B, t: shockAt });
  if (B.boss) {
    setTimeout(function () { banner(t('landmark', { name: t('boss_townhall') })); }, 400);
    if (S.collection.indexOf('townhall') < 0) S.collection.push('townhall');
    Platform.happyTime();
  }
}

function shock(B) {
  var rr2 = gear().shock ? 4 : 2;
  var x0 = Math.max(0, B.x - rr2), x1 = Math.min(area.cols - 1, B.x + B.w + rr2 - 1);
  var y0 = Math.max(0, B.y - rr2), y1 = Math.min(area.rows - 1, B.y + B.h + rr2 - 1);
  var p = stat().power * (gear().shock ? 2.5 : 1);
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
    var i = y * GW + x;
    if (!mat[i] || bid[i] === B.id) continue;
    var dmg = (B.boss ? 2.5 : 0.9) * p;
    hp[i] -= dmg; hitT[i] = now;
    if (hp[i] <= 0) {
      var cxx = x * CELL + 6, cyy = y * CELL + 6;
      breakCell(i, cxx - (B.x + B.w / 2) * CELL, cyy - (B.y + B.h / 2) * CELL, 0.8);
    }
  }
}

function vibrate(p) { try { if (navigator.vibrate && S.vib !== false) navigator.vibrate(p); } catch (e) {} }

// ---------- truck & collisions ----------
var input = { active: false, sx: 0, sy: 0, keys: {} };
var ball = { x: 0, y: 0, a: 0, on: false };
var crews = [];
var stamp = new Int32Array(N), stampN = 1;

function updateTruck(dt) {
  var st = stat();
  truck.R += (st.R - truck.R) * Math.min(1, dt * 6);
  var dirx = 0, diry = 0, thr = 0;
  if (input.active) {
    var ts = worldToScreen(truck.x, truck.y);
    var dx = input.sx - ts.x, dy = input.sy - ts.y, d = Math.hypot(dx, dy);
    var dead = 6, full = Math.max(60, Math.min(CW, CH) * 0.16);
    if (d > dead) { var wy = dy / VK, wd = Math.hypot(dx, wy); dirx = dx / wd; diry = wy / wd; thr = clamp((d - dead) / full, 0, 1); }
  }
  var kx = (input.keys.ArrowRight || input.keys.KeyD ? 1 : 0) - (input.keys.ArrowLeft || input.keys.KeyA ? 1 : 0);
  var ky = (input.keys.ArrowDown || input.keys.KeyS ? 1 : 0) - (input.keys.ArrowUp || input.keys.KeyW ? 1 : 0);
  if (kx || ky) { var kd = Math.hypot(kx, ky); dirx = kx / kd; diry = ky / kd; thr = 1; }
  if (thr > 0) {
    driveTime += dt;
    if (Math.random() < dt * 14) dusts.push({ x: truck.x - Math.cos(truck.a) * truck.R * 1.1, y: truck.y - Math.sin(truck.a) * truck.R * 1.1, r: truck.R * 0.25, vr: 10, life: 0.5, t: 0, c: 'rgba(90,90,90,', smoke: true });
  }
  moveEnt(truck, dirx, diry, thr, dt, st, true);
  truck.squash = Math.max(0, truck.squash - dt * 5);
  truck.gulp = Math.max(0, truck.gulp - dt * 6);
  updateBall(dt, st);
}

function moveEnt(e, dirx, diry, thr, dt, st, isPlayer) {
  var V = vehDef(isPlayer ? S.veh : 'loader');
  if (thr > 0) {
    var want = Math.atan2(diry, dirx);
    var diff = wrapAng(want - e.a);
    var turn = 8.5 * dt;
    e.a += clamp(diff, -turn, turn);
    var align = Math.max(0.25, Math.cos(Math.min(Math.abs(diff), 1.4)));
    var target = st.maxSpd * thr * align;
    e.spd += (target - e.spd) * Math.min(1, dt * (e.spd < 0 ? 6 : 3.2));
  } else e.spd *= Math.exp(-3.5 * dt);
  var dist = Math.abs(e.spd) * dt;
  var steps = Math.max(1, Math.ceil(dist / (CELL * 0.35)));
  for (var s = 0; s < steps; s++) {
    var mx = Math.cos(e.a) * e.spd * dt / steps, my = Math.sin(e.a) * e.spd * dt / steps;
    var nx = clamp(e.x + mx, e.R, area.w - e.R), ny = clamp(e.y + my, e.R, area.h - e.R);
    var res = collide(e, nx, ny, st, isPlayer);
    if (res.blocked) {
      if (res.damaged && Math.abs(e.spd) > 25 && !V.push) {
        e.spd = -Math.abs(e.spd) * 0.32 * Math.sign(e.spd || 1);
        if (isPlayer) { e.squash = 1; SFX.thud(); trauma = Math.min(1, trauma + 0.12); }
      } else e.spd *= V.push ? 0.75 : 0.5;
      e.stuckT = (e.stuckT || 0) + dt;
      break;
    }
    e.stuckT = 0;
    e.x = nx; e.y = ny;
    if (res.broke) e.spd *= Math.max(0.7, 1 - res.slow * (V.push ? 0.4 : 1));
  }
}

function gatherHits(e, nx, ny, isPlayer) {
  stampN++;
  var hits = [];
  function add(i) { if (mat[i] && spawnT[i] <= now && stamp[i] !== stampN) { stamp[i] = stampN; hits.push(i); } }
  forCells(nx, ny, e.R * 0.92, add);
  if (isPlayer && vehDef(S.veh).blade) {
    var ca = Math.cos(e.a), sa = Math.sin(e.a), R = e.R;
    var fx = nx + ca * R * 0.95, fy = ny + sa * R * 0.95;
    forCells(fx - sa * R * 0.85, fy + ca * R * 0.85, R * 0.55, add);
    forCells(fx + sa * R * 0.85, fy - ca * R * 0.85, R * 0.55, add);
    forCells(fx, fy, R * 0.55, add);
  }
  return hits;
}

function collide(e, nx, ny, st, isPlayer) {
  var hits = gatherHits(e, nx, ny, isPlayer);
  if (!hits.length) return { blocked: false };
  var V = vehDef(isPlayer ? S.veh : 'loader');
  var spdF = clamp(Math.abs(e.spd) / st.maxSpd, 0, 1);
  var dmg = st.power * (0.35 + 0.65 * spdF);
  var broke = 0, slow = 0, damaged = false, hardest = 0;
  var ddx = Math.cos(e.a), ddy = Math.sin(e.a);
  for (var k = 0; k < hits.length; k++) {
    var i = hits[k];
    if (cool[i] > now) continue;
    cool[i] = now + (V.drill ? 0.1 : 0.16);
    var M0 = MAT[mat[i]];
    hp[i] -= dmg * (V.drill ? 1 + 2.5 * M0.hard : 1) * (gear().crusher && M0.hard >= 0.7 ? 2 : 1); hitT[i] = now;
    if (hp[i] <= 0) {
      breakCell(i, ddx, ddy, 0.7 + spdF * 0.6, isPlayer ? null : { owner: e });
      broke++; slow += 0.02 + M0.hard * 0.06; hardest = Math.max(hardest, M0.hard);
    } else damaged = true;
  }
  if (broke && isPlayer) hitFx(broke, hardest, ddx, ddy);
  var blocked = false;
  for (var j = 0; j < hits.length; j++) if (mat[hits[j]]) { blocked = true; break; }
  return { blocked: blocked, damaged: damaged, broke: broke, slow: slow };
}

function hitFx(broke, hardest, ddx, ddy) {
  SFX.crunch(hardest, broke > 3);
  if (freezeCool <= 0) { freeze = Math.max(freeze, Math.min(0.07, 0.022 + broke * 0.008 + hardest * 0.02)); freezeCool = 0.14; }
  trauma = Math.min(0.75, trauma + 0.06 + broke * 0.025 + hardest * 0.08);
  cam.kx += ddx * (3 + broke); cam.ky += ddy * (3 + broke);
  if (broke >= 2 || hardest > 0.4) vibrate(12);
}

// wrecking ball: swings around the crane truck and smashes what it touches
function updateBall(dt, st) {
  ball.on = S.veh === 'crane';
  if (!ball.on) { ball.x = truck.x; ball.y = truck.y; return; }
  var L = truck.R * 3.1;
  ball.a += dt * (4.2 + Math.min(3, lv('speed') * 0.15));
  var tx = truck.x + Math.cos(ball.a) * L, ty = truck.y + Math.sin(ball.a) * L;
  var ox = ball.x, oy = ball.y;
  ball.x += (tx - ball.x) * Math.min(1, dt * 12);
  ball.y += (ty - ball.y) * Math.min(1, dt * 12);
  var rb = truck.R * 0.62, broke = 0, hardest = 0;
  var vx = ball.x - ox, vy = ball.y - oy, vl = Math.hypot(vx, vy) || 1;
  forCells(ball.x, ball.y, rb, function (i) {
    if (!mat[i] || spawnT[i] > now || cool[i] > now) return;
    cool[i] = now + 0.18;
    var M0 = MAT[mat[i]];
    hp[i] -= st.power * 1.25; hitT[i] = now;
    if (hp[i] <= 0) { breakCell(i, vx / vl, vy / vl, 1.2); broke++; hardest = Math.max(hardest, M0.hard); }
  });
  if (broke) hitFx(broke, hardest, vx / vl * 0.5, vy / vl * 0.5);
}

// auto wrecking crew: small trucks that find the nearest block and ram it
function crewStat(st) { var g = gear(); return { R: 7 + Math.min(5, lv('size') * 0.25), power: st.power * 0.3 * (g.army ? 3 : 1) * (1 + 0.2 * perk('crew')), maxSpd: st.maxSpd * 0.55 }; }
function syncCrews() {
  while (crews.length < S.crew) crews.push({ x: truck.x + rand(-20, 20), y: truck.y + rand(-20, 20), a: rand(0, 6.28), spd: 0, R: 7, tgt: null, rt: Math.random(), wig: 0 });
  if (crews.length > S.crew) crews.length = S.crew;
}
function updateCrews(dt) {
  if (!crews.length) return;
  var cs = crewStat(stat());
  for (var k = 0; k < crews.length; k++) {
    var e = crews[k];
    e.R = cs.R;
    e.rt -= dt;
    if (e.rt <= 0 || (e.tgt && !mat[e.tgt[2]])) { e.tgt = nearestCellFrom(e.x, e.y, k); e.rt = 1 + Math.random(); }
    var thr = 0, dx = 0, dy = 0;
    if (e.tgt) {
      var ang = Math.atan2(e.tgt[1] - e.y, e.tgt[0] - e.x);
      if (e.stuckT > 0.5) { e.wig = 0.8; e.stuckT = 0; e.wa = ang + (Math.random() < 0.5 ? 2.2 : -2.2); }
      if (e.wig > 0) { e.wig -= dt; ang = e.wa; }
      dx = Math.cos(ang); dy = Math.sin(ang); thr = 1;
    }
    moveEnt(e, dx, dy, thr, dt, cs, false);
  }
}
function nearestCellFrom(x, y, salt) {
  // sample cells within a growing window around (x, y)
  var cx0 = Math.floor(x / CELL), cy0 = Math.floor(y / CELL);
  for (var r = 4; r < 120; r *= 2) {
    var best = -1, bd = 1e9;
    for (var cy = Math.max(0, cy0 - r); cy <= Math.min(area.rows - 1, cy0 + r); cy++) for (var cx = Math.max(0, cx0 - r); cx <= Math.min(area.cols - 1, cx0 + r); cx++) {
      var i = cy * GW + cx;
      if (!mat[i] || bid[i] < 0 || spawnT[i] > now) continue;
      var d = (cx - cx0) * (cx - cx0) + (cy - cy0) * (cy - cy0) + ((i * 31 + salt * 17) % 7);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) return [(best % GW) * CELL + 6, ((best / GW) | 0) * CELL + 6, best];
  }
  return null;
}

// ---------- chunks / coins ----------
function updateChunks(dt) {
  var st = null;
  for (var k = chunks.length - 1; k >= 0; k--) {
    var c = chunks[k];
    c.age += dt;
    if (!c.mag) {
      c.vz -= 900 * dt; c.z += c.vz * dt;
      if (c.z <= 0) { c.z = 0; if (c.vz < -40) { c.vz = -c.vz * 0.35; c.vx *= 0.6; c.vy *= 0.6; } else c.vz = 0; }
      var fr = c.z <= 0 ? Math.exp(-5 * dt) : Math.exp(-0.6 * dt);
      c.vx *= fr; c.vy *= fr;
      c.rot += c.vr * dt * (c.z > 0 ? 1 : 0.2);
      if (c.age > c.delay) { c.mag = true; c.vz = 0; c.ma = 0; }
    } else {
      c.ma += dt;
      var tg = c.owner || truck;
      var dx = tg.x - c.x, dy = tg.y - c.y, d = Math.hypot(dx, dy) || 1;
      var acc = 1400 + c.ma * 4000;
      c.vx += dx / d * acc * dt; c.vy += dy / d * acc * dt;
      var damp = Math.exp(-3 * dt); c.vx *= damp; c.vy *= damp;
      c.z += (10 - c.z) * Math.min(1, dt * 8);
      c.rot += 12 * dt;
      if (d < tg.R + 4 || c.ma > 3) { collect(c); chunks[k] = chunks[chunks.length - 1]; chunks.pop(); continue; }
    }
    c.x += c.vx * dt; c.y += c.vy * dt;
  }
}

function collect(c) {
  var v = c.val * (now < boostUntil ? 2 : 1);
  S.coins += v; S.earned += v; S.runEarned = (S.runEarned || 0) + v; earnSec += v; S.st.earned = (S.st.earned || 0) + v;
  cashBump = 0.12;
  if (c.owner) return;
  popAcc += v;
  truck.gulp = 1;
  if (coinStepT > 0) coinStep++; else coinStep = 0;
  coinStepT = 0.18;
  SFX.coin(coinStep);
  cashBump = 0.12;
}

// ---------- stage flow ----------
function progress() { return stageTotal ? stageBroken / stageTotal : 0; }

function checkStage() {
  if (stageState !== 'play') return;
  var bossDown = !boss || boss.collapsed;
  if (progress() >= 0.85 && bossDown) {
    stageState = 'clearing';
    var maxT = now;
    for (var i = 0; i < N; i++) {
      if (!mat[i]) continue;
      var cx = (i % GW) * CELL + 6, cy = ((i / GW) | 0) * CELL + 6;
      var t0 = now + 0.3 + Math.hypot(cx - truck.x, cy - truck.y) * 0.0016;
      queue.push({ i: i, t: t0, cx: truck.x, cy: truck.y, bonus: 1, sweep: true });
      maxT = Math.max(maxT, t0);
    }
    stageTimer = maxT + 1.6;
    SFX.fanfare();
    bump('stages', 1); orderProgress('stages', 1);
    var s = S.stage;
    if (curCfg.boss && !S.bossBeaten) { S.bossBeaten = true; S.garageNew = true; banner(t('district_clear'), t('relocate_unlocked')); }
    else if (curCfg.boss && s === 5) banner(t('district_clear'), t('next_district', { name: t('district_factory') }));
    else banner(t('stage_clear'));
    trauma = Math.min(1, trauma + 0.4);
  }
}

function nextStage() {
  S.stage++;
  S.st.maxStage = Math.max(S.st.maxStage || 1, S.stage);
  S.broken = '';
  var prev = area.cols;
  Platform.ads.showInterstitial('stage_end');
  genStage(S.stage, true);
  clearAroundTruck();
  stageState = 'play';
  var cfg = curCfg;
  crews.forEach(function (e) { e.x = truck.x + rand(-15, 15); e.y = truck.y + rand(-15, 15); e.tgt = null; });
  var newVeh = null;
  VEH.forEach(function (V) { if (V.stage === S.stage && S.owned.indexOf(V.id) < 0) newVeh = V; });
  if (S.stage === CREW_UNLOCK && !S.crewSeen) { S.crewSeen = true; setTimeout(function () { banner(t('crew_unlocked'), t('crew_hint')); SFX.fanfare(); }, 900); }
  else if (newVeh) { S.garageNew = true; setTimeout(function () { banner(t('veh_unlocked'), t('veh_' + newVeh.id)); SFX.fanfare(); }, 900); }
  else if (cfg.boss) setTimeout(function () { banner(t('boss_incoming'), t('boss_townhall')); }, 700);
  if (newVeh || S.stage === CREW_UNLOCK) {}
  else if (cfg.boss) {}
  else if (area.cols > prev) setTimeout(function () { banner(t('stage', { n: S.stage }), t('new_area')); }, 500);
  else banner(t('stage', { n: S.stage }));
  save();
}

function runQueue() {
  if (!queue.length) return;
  var did = 0, hard = 0;
  for (var k = queue.length - 1; k >= 0; k--) {
    var q = queue[k];
    if (q.t > now) continue;
    queue[k] = queue[queue.length - 1]; queue.pop();
    if (q.shock) { shock(q.shock); continue; }
    if (!mat[q.i]) continue;
    var cx = (q.i % GW) * CELL + 6, cy = ((q.i / GW) | 0) * CELL + 6;
    var M = breakCell(q.i, cx - q.cx, cy - q.cy, q.sweep ? 0.7 : 1.1, { bonus: q.bonus, spread: 1.2, delay: q.sweep ? 0.2 : 0.1 });
    if (M) { did++; hard = Math.max(hard, M.hard); }
  }
  if (did) { SFX.crunch(hard, false); trauma = Math.min(0.8, trauma + 0.015 * did); }
}

// ---------- camera ----------
function updateCam(dt) {
  var viewH = 170 + truck.R * 5;
  var viewArea = viewH * viewH * 16 / 9;
  cam.scale = Math.sqrt(CW * CH / viewArea);
  var vw = CW / cam.scale, vh = CH / cam.scale / VK;
  var lx = truck.x + Math.cos(truck.a) * truck.spd * 0.28, ly = truck.y + Math.sin(truck.a) * truck.spd * 0.28;
  // keep truck a bit above the bottom HUD
  ly += vh * 0.04;
  cam.x += (lx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ly - cam.y) * Math.min(1, dt * 5);
  var pad = 40;
  if (area.w + pad * 2 < vw) cam.x = area.w / 2; else cam.x = clamp(cam.x, vw / 2 - pad, area.w + pad - vw / 2);
  if (area.h + pad * 2 < vh) cam.y = area.h / 2; else cam.y = clamp(cam.y, vh / 2 - pad - zh(26), area.h + pad + vh * 0.18 - vh / 2);
  cam.kx *= Math.exp(-10 * dt); cam.ky *= Math.exp(-10 * dt);
  trauma = Math.max(0, trauma - dt * 1.6);
}
var shakeX = 0, shakeY = 0;
function worldToScreen(x, y) {
  return { x: (x - cam.x) * cam.scale + CW / 2, y: (y - cam.y) * VK * cam.scale + CH / 2 };
}

// ---------- rendering ----------
function draw() {
  var sh = trauma * trauma;
  shakeX = (Math.random() * 2 - 1) * sh * 16 + cam.kx;
  shakeY = (Math.random() * 2 - 1) * sh * 16 + cam.ky;
  var sc = cam.scale * DPR;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#5a9a47';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(sc, 0, 0, sc * VK, (CW / 2 - cam.x * cam.scale + shakeX) * DPR, (CH / 2 - cam.y * VK * cam.scale + shakeY) * DPR);
  var vw = CW / cam.scale, vh = CH / cam.scale / VK;
  var x0 = cam.x - vw / 2 - 30, x1 = cam.x + vw / 2 + 30, y0 = cam.y - vh / 2 - 40, y1 = cam.y + vh / 2 + 40;

  drawGround(x0, y0, x1, y1);

  var c0 = Math.max(0, Math.floor(x0 / CELL)), c1 = Math.min(area.cols - 1, Math.ceil(x1 / CELL));
  var r0 = Math.max(0, Math.floor(y0 / CELL)), r1 = Math.min(area.rows - 1, Math.ceil(y1 / CELL) + Math.ceil(zh(24) / CELL));

  // shadows
  ctx.fillStyle = 'rgba(20,40,20,0.22)';
  for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
    var i = r * GW + c;
    if (!mat[i] || mat[i] === M_TREE) continue;
    var sp = spawnK(i); if (sp <= 0) continue;
    var H = cellH(i);
    ctx.fillRect(c * CELL + 3, r * CELL + 2, CELL + H * 0.55, CELL + H * 0.25);
  }
  // chunk shadows
  ctx.fillStyle = 'rgba(20,30,20,0.25)';
  for (var k = 0; k < chunks.length; k++) { var ch = chunks[k]; if (ch.x < x0 || ch.x > x1 || ch.y < y0 || ch.y > y1) continue; ctx.fillRect(ch.x - ch.s / 2 + ch.z * 0.25, ch.y - ch.s / 4, ch.s, ch.s / 2); }

  var ents = [truck].concat(crews).map(function (e) { return { e: e, row: Math.floor((e.y + e.R * 0.3) / CELL) }; }).sort(function (a, b) { return a.row - b.row; });
  var ei = 0;
  function drawE(o) { if (o.e === truck) { drawTruck(); drawBall(); } else drawEnt(o.e, 'loader', 0, true); }
  for (r = r0; r <= r1; r++) {
    while (ei < ents.length && r > ents[ei].row) drawE(ents[ei++]);
    for (c = c0; c <= c1; c++) {
      i = r * GW + c;
      if (mat[i]) drawCell(i, c, r);
    }
  }
  while (ei < ents.length) drawE(ents[ei++]);

  // chunks
  for (k = 0; k < chunks.length; k++) {
    ch = chunks[k];
    if (ch.x < x0 || ch.x > x1 || ch.y < y0 || ch.y > y1) continue;
    var gold = ch.mag ? Math.min(1, ch.ma * 4) : 0;
    ctx.fillStyle = gold > 0.5 ? '#ffd23f' : ch.c;
    var cs = Math.cos(ch.rot), sn = Math.sin(ch.rot), s2 = ch.s * (1 - gold * 0.25);
    ctx.setTransform(sc * cs, sc * sn, -sc * sn, sc * cs, (CW / 2 + (ch.x - cam.x) * cam.scale + shakeX) * DPR, (CH / 2 + ((ch.y - cam.y) * VK - ch.z * ZS) * cam.scale + shakeY) * DPR);
    ctx.fillRect(-s2 / 2, -s2 / 2, s2, s2);
    ctx.fillStyle = gold > 0.5 ? '#c48a00' : ch.c2; ctx.fillRect(-s2 / 2, s2 / 5, s2, s2 * 0.3);
  }
  ctx.setTransform(sc, 0, 0, sc * VK, (CW / 2 - cam.x * cam.scale + shakeX) * DPR, (CH / 2 - cam.y * VK * cam.scale + shakeY) * DPR);

  // gold buildings twinkle
  for (k = 0; k < buildings.length; k++) {
    var gB = buildings[k];
    if (!gB.gold || gB.collapsed) continue;
    var ph = (now * 1.3 + k * 0.37) % 1;
    var sx = (gB.x + ((k * 7 + Math.floor(now * 1.3 + k * 0.37)) % gB.w) + 0.5) * CELL, sy = (gB.y + ((k * 3 + Math.floor(now * 1.3)) % gB.h) + 0.5) * CELL - zh(gB.H);
    var ss = Math.sin(ph * Math.PI) * 5;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(sx, sy - ss); ctx.lineTo(sx + ss * 0.3, sy); ctx.lineTo(sx, sy + ss); ctx.lineTo(sx - ss * 0.3, sy); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx - ss, sy); ctx.lineTo(sx, sy + ss * 0.3); ctx.lineTo(sx + ss, sy); ctx.lineTo(sx, sy - ss * 0.3); ctx.closePath(); ctx.fill();
  }
  // dust
  for (k = 0; k < dusts.length; k++) {
    var d = dusts[k]; if (d.t < 0) continue; var a = 1 - d.t / d.life;
    ctx.fillStyle = d.c + (a * (d.smoke ? 0.3 : 0.5)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
  }

  // ghost of the truck when it drives behind tall buildings
  ctx.globalAlpha = 0.32; drawTruck(); drawBall(); ctx.globalAlpha = 1;

  // popups (screen space, so text is not squashed)
  ctx.setTransform(DPR, 0, 0, DPR, shakeX * DPR, shakeY * DPR);
  drawLoot();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  var ps0 = Math.max(1.1, cam.scale * 1.15);
  for (k = 0; k < pops.length; k++) {
    var p = pops[k], pa = p.t < 0.1 ? p.t / 0.1 : 1 - Math.max(0, (p.t - p.life * 0.6) / (p.life * 0.4));
    var ps = p.size * ps0 * (p.t < 0.12 ? 0.6 + p.t / 0.12 * 0.6 : 1.2 - Math.min(0.2, (p.t - 0.12) * 0.8));
    var pp = worldToScreen(p.x, p.y);
    ctx.globalAlpha = clamp(pa, 0, 1);
    ctx.font = Math.round(ps) + 'px "Lilita One", system-ui, sans-serif';
    ctx.lineWidth = ps * 0.22; ctx.strokeStyle = '#1d2333';
    ctx.strokeText(p.text, pp.x, pp.y); ctx.fillStyle = p.c; ctx.fillText(p.text, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;
  if (combo >= 6 && comboT > 0) {
    var cfs = Math.round((11 + Math.min(10, combo / 6)) * ps0);
    ctx.font = cfs + 'px "Lilita One", system-ui, sans-serif';
    var tp = worldToScreen(truck.x, truck.y + truck.R * 2.2);
    ctx.lineWidth = cfs * 0.3; ctx.strokeStyle = '#1d2333';
    ctx.strokeText(t('combo', { n: combo }), tp.x, tp.y); ctx.fillStyle = combo >= 30 && gear().nitro ? '#7fe3ff' : '#fff'; ctx.fillText(t('combo', { n: combo }), tp.x, tp.y);
  }

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,250,230,' + (flash * 0.6).toFixed(3) + ')'; ctx.fillRect(0, 0, CW, CH); }
  drawHand();
}

function spawnK(i) {
  var s = spawnT[i];
  if (s <= now - 0.35) return 1;
  if (s > now) return 0;
  var k = (now - s) / 0.35;
  return 1 + Math.sin(k * Math.PI) * 0.25 * (1 - k) - (1 - k) * (1 - k) * 0;
}

function drawGround(x0, y0, x1, y1) {
  // playable area
  ctx.fillStyle = '#8fd16a';
  ctx.fillRect(0, 0, area.w, area.h);
  // roads
  ctx.fillStyle = '#5b6170';
  for (var bx = 0; bx <= curCfg.nbx; bx++) ctx.fillRect(bx * BW * CELL, 0, ROAD * CELL, area.h);
  for (var by = 0; by <= curCfg.nby; by++) ctx.fillRect(0, by * BH * CELL, area.w, ROAD * CELL);
  // sidewalks
  ctx.fillStyle = '#d6d0c0';
  for (by = 0; by < curCfg.nby; by++) for (bx = 0; bx < curCfg.nbx; bx++) {
    var x = (bx * BW + ROAD) * CELL, y = (by * BH + ROAD) * CELL, w = (BW - ROAD) * CELL, h = (BH - ROAD) * CELL;
    if (x > x1 || y > y1 || x + w < x0 || y + h < y0) continue;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#8fd16a'; ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
    ctx.fillStyle = '#9bd975';
    for (var gy = y + 6; gy < y + h - 12; gy += 24) for (var gx = x + 6 + ((gy / 24) % 2) * 12; gx < x + w - 12; gx += 24) ctx.fillRect(gx, gy, 12, 12);
    ctx.fillStyle = '#d6d0c0';
  }
  // lane dashes
  ctx.fillStyle = '#f4e9a6';
  for (bx = 0; bx <= curCfg.nbx; bx++) { var lx = bx * BW * CELL + ROAD * CELL / 2 - 1; for (var yy = 0; yy < area.h; yy += 24) if (yy > y0 && yy < y1) ctx.fillRect(lx, yy, 2, 10); }
  for (by = 0; by <= curCfg.nby; by++) { var ly = by * BH * CELL + ROAD * CELL / 2 - 1; for (var xx = 0; xx < area.w; xx += 24) if (xx > x0 && xx < x1) ctx.fillRect(xx, ly, 10, 2); }
  // border
  ctx.strokeStyle = '#3d6a2f'; ctx.lineWidth = 4;
  ctx.strokeRect(-2, -2, area.w + 4, area.h + 4);
  ctx.strokeStyle = '#c9a26a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  ctx.strokeRect(-6, -6, area.w + 12, area.h + 12); ctx.setLineDash([]);
}

function drawCell(i, c, r) {
  var sp = spawnK(i);
  if (sp <= 0) return;
  var m = mat[i], x = c * CELL, y = r * CELL;
  var jit = now - hitT[i] < 0.14 ? (1 - (now - hitT[i]) / 0.14) * 1.8 : 0;
  if (jit) { x += (Math.random() - 0.5) * jit * 2; y += (Math.random() - 0.5) * jit * 2; }
  if (sp !== 1) {
    var drop = spawnT[i] > now - 0.35 ? (1 - (now - spawnT[i]) / 0.35) : 0;
    y -= drop * drop * 30;
  }
  if (m === M_TREE) {
    ctx.fillStyle = 'rgba(20,40,20,0.25)'; ctx.beginPath(); ctx.ellipse(x + 9, y + 9, 7, 4, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x + 5, y - 6, 2.4, 16);
    ctx.fillStyle = '#2f8f3e'; ctx.beginPath(); ctx.ellipse(x + 6, y - 14, 7 * sp, 7 * sp / VK, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#4fbf5a'; ctx.beginPath(); ctx.ellipse(x + 4.5, y - 16, 4.5 * sp, 4.5 * sp / VK, 0, 0, 6.283); ctx.fill();
    return;
  }
  var b = buildings[bid[i]], H = zh(b ? b.H : 3);
  var top, side;
  if (m === M_GLASS) { top = '#a8e6ff'; side = '#5fb6e0'; }
  else if (m === M_STEEL) { top = '#7e8ca3'; side = '#4b576c'; }
  else { top = b.vars[vari[i]]; side = b.side; }
  var below = i + GW;
  var exposed = !(mat[below] && bid[below] === bid[i]);
  var ty = y - H;
  if (exposed) {
    ctx.fillStyle = side;
    ctx.fillRect(x, ty + CELL, CELL, H);
    if (H >= 18 && m !== M_GLASS) { ctx.fillStyle = 'rgba(200,235,255,0.75)'; for (var wy2 = ty + CELL + 4; wy2 < y + CELL - 9; wy2 += 13) ctx.fillRect(x + 3.5, wy2, 5, 7); }
    if (m === M_GLASS) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x + 1, ty + CELL + 1, 3, H - 2); }
  }
  ctx.fillStyle = top;
  if (sp !== 1) { var g = (sp - 1) * CELL; ctx.fillRect(x - g / 2, ty - g / 2, CELL + g, CELL + g); }
  else ctx.fillRect(x, ty, CELL, CELL);
  // edges where neighbour differs
  var bb = bid[i];
  ctx.fillStyle = b ? b.edge : '#333';
  if (!(mat[i - GW] && bid[i - GW] === bb)) ctx.fillRect(x, ty, CELL, 1.5);
  if (!(mat[i - 1] && bid[i - 1] === bb)) ctx.fillRect(x, ty, 1.5, CELL);
  if (!(mat[i + 1] && bid[i + 1] === bb)) ctx.fillRect(x + CELL - 1.5, ty, 1.5, CELL);
  if (exposed) ctx.fillRect(x, ty + CELL - 1, CELL, 1);
  if (b && b.boss && m === M_STEEL) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, ty + 2, 3, 3); }
  // cracks
  var dmg = 1 - hp[i] / mhp[i];
  if (dmg > 0.02) {
    ctx.strokeStyle = 'rgba(30,20,20,' + (0.35 + dmg * 0.5).toFixed(2) + ')'; ctx.lineWidth = 1;
    var h1 = (i * 2654435761) >>> 0;
    ctx.beginPath();
    ctx.moveTo(x + (h1 % 9) + 1, ty + 1);
    ctx.lineTo(x + 6 + ((h1 >> 3) % 4) - 2, ty + 6);
    ctx.lineTo(x + ((h1 >> 6) % 9) + 1, ty + CELL - 1);
    if (dmg > 0.45) { ctx.moveTo(x + 1, ty + 4 + ((h1 >> 9) % 5)); ctx.lineTo(x + 6, ty + 6); ctx.lineTo(x + CELL - 1, ty + 3 + ((h1 >> 12) % 6)); }
    ctx.stroke();
  }
}

function tier() { var s = lv('size') + lv('power') + lv('speed') + lv('value'); return Math.min(3, Math.floor(s / 10)); }

function drawTruck() { drawEnt(truck, S.veh, tier(), false); }

function drawEnt(e, type, T, isCrew) {
  var R = e.R;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = 'rgba(20,30,20,0.3)';
  ctx.beginPath(); ctx.ellipse(R * 0.25, R * 0.3, R * 1.25, R * 0.95, 0, 0, 6.283); ctx.fill();
  var lift = R * 0.55 / VK;
  ctx.save(); ctx.translate(0, -lift * 0.35); ctx.rotate(e.a); ctx.filter = 'brightness(0.55)'; drawVeh(type, R, T, isCrew); ctx.filter = 'none'; ctx.restore();
  ctx.translate(0, -lift);
  ctx.rotate(e.a);
  if (!isCrew) { var sx = 1 - e.squash * 0.14 + e.gulp * 0.05, sy = 1 + e.squash * 0.1 + e.gulp * 0.05; ctx.scale(sx, sy); }
  drawVeh(type, R, T, isCrew);
  ctx.restore();
}

var VCOL = {
  loader: [['#ffc21a', '#d99a00'], ['#ff9f1a', '#cf7600'], ['#ff6a3d', '#c9441f'], ['#e83f6f', '#a8204c']],
  dozer: [['#ffb300', '#c98400'], ['#ff8f00', '#c26300'], ['#f4511e', '#b33a12'], ['#d81b60', '#9c1145']],
  crane: [['#ef5350', '#b9302d'], ['#e53935', '#a8231f'], ['#c62828', '#8e1b1b'], ['#8e24aa', '#5e1673']],
  drill: [['#26c6da', '#1592a1'], ['#00acc1', '#00788a'], ['#3949ab', '#26307a'], ['#5e35b1', '#3d1f7f']],
  crew: [['#64b5f6', '#3d8bd0'], ['#64b5f6', '#3d8bd0'], ['#64b5f6', '#3d8bd0'], ['#64b5f6', '#3d8bd0']]
};

function drawVeh(type, R, T, isCrew) {
  var col = VCOL[isCrew ? 'crew' : type][T], body = col[0], bodyD = col[1];
  var k;
  if (type === 'dozer' && !isCrew) {
    ctx.fillStyle = '#23262f';
    ctx.fillRect(-R * 1.0, -R * 0.85, R * 1.6, R * 0.34); ctx.fillRect(-R * 1.0, R * 0.51, R * 1.6, R * 0.34);
    ctx.fillStyle = '#4a4f5c';
    for (k = 0; k < 6; k++) { ctx.fillRect(-R * 0.95 + k * R * 0.27, -R * 0.83, R * 0.08, R * 0.3); ctx.fillRect(-R * 0.95 + k * R * 0.27, R * 0.53, R * 0.08, R * 0.3); }
    ctx.fillStyle = '#3a3f4d'; ctx.fillRect(R * 0.3, -R * 0.35, R * 0.7, R * 0.12); ctx.fillRect(R * 0.3, R * 0.23, R * 0.7, R * 0.12);
    ctx.fillStyle = bodyD; rr(-R * 0.9, -R * 0.55, R * 1.3, R * 1.12, R * 0.18); ctx.fill();
    ctx.fillStyle = body; rr(-R * 0.9, -R * 0.58, R * 1.26, R * 1.06, R * 0.18); ctx.fill();
    ctx.fillStyle = '#2b3550'; rr(-R * 0.6, -R * 0.36, R * 0.55, R * 0.72, R * 0.1); ctx.fill();
    ctx.fillStyle = '#7fd4ff'; ctx.fillRect(-R * 0.15, -R * 0.28, R * 0.1, R * 0.56);
    // wide curved blade
    ctx.fillStyle = '#6f7889';
    ctx.beginPath(); ctx.moveTo(R * 0.95, -R * 1.55); ctx.quadraticCurveTo(R * 1.35, 0, R * 0.95, R * 1.55); ctx.lineTo(R * 1.2, R * 1.55); ctx.quadraticCurveTo(R * 1.6, 0, R * 1.2, -R * 1.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8c0ce'; ctx.fillRect(R * 1.28, -R * 0.9, R * 0.1, R * 1.8);
  } else if (type === 'drill' && !isCrew) {
    ctx.fillStyle = '#23262f';
    ctx.fillRect(-R * 0.95, -R * 0.78, R * 1.3, R * 0.3); ctx.fillRect(-R * 0.95, R * 0.48, R * 1.3, R * 0.3);
    ctx.fillStyle = bodyD; rr(-R * 0.95, -R * 0.55, R * 1.35, R * 1.12, R * 0.3); ctx.fill();
    ctx.fillStyle = body; rr(-R * 0.95, -R * 0.58, R * 1.3, R * 1.06, R * 0.3); ctx.fill();
    ctx.fillStyle = '#2b3550'; rr(-R * 0.55, -R * 0.32, R * 0.5, R * 0.64, R * 0.1); ctx.fill();
    // spinning cone
    var sp = (now * 14) % 1;
    ctx.fillStyle = '#9aa4b5';
    ctx.beginPath(); ctx.moveTo(R * 0.3, -R * 0.62); ctx.lineTo(R * 1.75, 0); ctx.lineTo(R * 0.3, R * 0.62); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#59627a'; ctx.lineWidth = R * 0.09;
    ctx.beginPath();
    for (k = 0; k < 4; k++) { var u = (k + sp) / 4, x = R * 0.3 + u * R * 1.45, h = R * 0.62 * (1 - u); ctx.moveTo(x, -h); ctx.lineTo(x + R * 0.18, h); }
    ctx.stroke();
  } else {
    ctx.fillStyle = '#23262f';
    var tw = R * (0.55 + T * 0.04), th = R * (0.32 + T * 0.03);
    [[-0.55, -0.78], [-0.55, 0.46], [0.22, -0.78], [0.22, 0.46]].forEach(function (p) { ctx.fillRect(R * p[0] - tw / 2, R * p[1] - (p[1] < 0 ? 0.04 * R : 0), tw, th); });
    if (type !== 'crane' || isCrew) { ctx.fillStyle = '#3a3f4d'; ctx.fillRect(R * 0.2, -R * 0.5, R * 0.6, R * 0.16); ctx.fillRect(R * 0.2, R * 0.34, R * 0.6, R * 0.16); }
    ctx.fillStyle = bodyD; rr(-R * 1.0, -R * 0.62, R * 1.4, R * 1.3, R * 0.22); ctx.fill();
    ctx.fillStyle = body; rr(-R * 1.0, -R * 0.66, R * 1.36, R * 1.24, R * 0.22); ctx.fill();
    ctx.fillStyle = '#2b3550'; rr(-R * 0.55, -R * 0.42, R * 0.62, R * 0.84, R * 0.12); ctx.fill();
    ctx.fillStyle = '#7fd4ff'; rr(-R * 0.12, -R * 0.34, R * 0.14, R * 0.68, R * 0.05); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-R * 0.5, -R * 0.36, R * 0.3, R * 0.1);
    if (type === 'crane' && !isCrew) {
      ctx.fillStyle = '#3a3f4d'; ctx.beginPath(); ctx.arc(R * 0.25, 0, R * 0.38, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(R * 0.25, 0, R * 0.2, 0, 6.283); ctx.fill();
    } else {
      var sw = R * (0.95 + (isCrew ? 0 : T * 0.06));
      ctx.fillStyle = '#6f7889'; rr(R * 0.72, -sw, R * 0.38, sw * 2, R * 0.08); ctx.fill();
      ctx.fillStyle = '#a3acbd'; ctx.fillRect(R * 0.98, -sw, R * 0.12, sw * 2);
      if (T >= 2 && !isCrew) {
        ctx.fillStyle = '#d7dde8';
        for (k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(R * 1.1, k * sw * 0.4 - R * 0.1); ctx.lineTo(R * 1.32, k * sw * 0.4); ctx.lineTo(R * 1.1, k * sw * 0.4 + R * 0.1); ctx.fill(); }
      }
    }
  }
  if (T >= 1 && !isCrew) { ctx.fillStyle = '#23262f'; for (k = 0; k < 3; k++) ctx.fillRect(-R * 0.98, -R * 0.5 + k * R * 0.38, R * 0.16, R * 0.2); }
  if (T >= 3 && !isCrew) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-R * 0.75, 0, R * 0.12, 0, 6.283); ctx.fill(); }
}

function drawBall() {
  if (!ball.on) return;
  var rb = truck.R * 0.62;
  ctx.fillStyle = 'rgba(20,30,20,0.28)';
  ctx.beginPath(); ctx.ellipse(ball.x + 4, ball.y + 4, rb, rb * 0.7, 0, 0, 6.283); ctx.fill();
  var by = ball.y - truck.R * 1.3 / VK;
  ctx.strokeStyle = '#3a3f4d'; ctx.lineWidth = Math.max(1.5, truck.R * 0.12); ctx.setLineDash([truck.R * 0.25, truck.R * 0.12]);
  ctx.beginPath(); ctx.moveTo(truck.x + Math.cos(truck.a) * truck.R * 0.25, truck.y - truck.R * 0.85 / VK + Math.sin(truck.a) * truck.R * 0.25); ctx.lineTo(ball.x, by); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#2f3440'; ctx.beginPath(); ctx.ellipse(ball.x, by, rb, rb / VK, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#5b6273'; ctx.beginPath(); ctx.ellipse(ball.x - rb * 0.3, by - rb * 0.3 / VK, rb * 0.45, rb * 0.45 / VK, 0, 0, 6.283); ctx.fill();
}

// small vehicle portrait for the garage
function vehPreview(type) {
  var c = document.createElement('canvas'); c.width = 160; c.height = 120;
  var save = ctx; ctx = c.getContext('2d');
  ctx.translate(type === 'drill' ? 70 : 76, 62); ctx.rotate(-0.35);
  drawVeh(type, 26, 0, false);
  if (type === 'crane') { ctx.strokeStyle = '#3a3f4d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(56, 18); ctx.stroke(); ctx.fillStyle = '#2f3440'; ctx.beginPath(); ctx.arc(60, 20, 13, 0, 6.283); ctx.fill(); }
  ctx = save;
  return c.toDataURL();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// tutorial hand (no text): shows the drag gesture, then points at the first affordable upgrade
var handMode = 0; // 0 none, 1 drag, 2 upgrade
function drawHand() {
  var hx, hy, press;
  if (!S.tutDrive) {
    var ts = worldToScreen(truck.x, truck.y);
    var tgt = nearestBuilding();
    var tx = tgt ? worldToScreen(tgt[0], tgt[1]) : { x: ts.x + 120, y: ts.y };
    var ph = (now * 0.7) % 1;
    var k = clamp((ph - 0.15) / 0.6, 0, 1); k = k * k * (3 - 2 * k);
    hx = ts.x + (tx.x - ts.x) * k * 0.8; hy = ts.y + (tx.y - ts.y) * k * 0.8;
    press = ph > 0.1 && ph < 0.85;
    if (press) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 4; ctx.setLineDash([2, 8]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ts.x, ts.y); ctx.lineTo(hx, hy); ctx.stroke(); ctx.setLineDash([]); }
  } else if (handTarget) {
    var rc = handTarget.getBoundingClientRect();
    hx = rc.left + rc.height * 0.4; hy = rc.top + rc.height * 0.45 - Math.abs(Math.sin(now * 5)) * 12;
    press = false;
  } else { handEl.hidden = true; return; }
  if (press) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(hx, hy, 16, 0, 6.283); ctx.fill(); }
  handEl.hidden = false;
  handEl.style.transform = 'translate(' + hx.toFixed(1) + 'px,' + hy.toFixed(1) + 'px)';
}
var handEl = document.getElementById('hand');
function nearestBuilding() {
  var best = null, bd = 1e9;
  for (var k = 0; k < buildings.length; k++) {
    var b = buildings[k]; if (b.collapsed) continue;
    var cx = (b.x + b.w / 2) * CELL, cy = (b.y + b.h / 2) * CELL, d = Math.hypot(cx - truck.x, cy - truck.y);
    if (d < bd) { bd = d; best = [cx, cy]; }
  }
  return best;
}

// ---------- HUD ----------
var $ = function (id) { return document.getElementById(id); };
var cashEl = $('cashv'), cashBox = $('cash'), progEl = $('prog'), stageLbl = $('stagelbl'), bossBox = $('bossbox'), bossLbl = $('bosslbl'), bossProg = $('bossprog');
var upgEls = {}, handTarget = null, cashBump = 0, lastCash = '';
function buildUpgrades() {
  var wrap = $('upgrades');
  wrap.innerHTML = UPG.map(function (u) {
    return '<button class="upg" id="u-' + u.id + '"><span class="ic" style="background:' + u.color + '">' + ICONS[u.id] + '</span>' +
      '<span><div class="nm"></div><div class="lv"></div><div class="cost"></div></span><span class="free" hidden></span></button>';
  }).join('');
  wrap.insertAdjacentHTML('beforeend', '<button class="upg crew" id="u-crew" hidden><span class="ic" style="background:#3d8bd0">' + ICONS.crew + '</span><span><div class="nm"></div><div class="lv"></div><div class="cost"></div></span></button>');
  var ce = $('u-crew');
  upgEls.crew = { el: ce, nm: ce.querySelector('.nm'), lv: ce.querySelector('.lv'), cost: ce.querySelector('.cost') };
  upgEls.crew.nm.textContent = t('crew');
  ce.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  ce.addEventListener('click', function (e) { e.stopPropagation(); hireCrew(); });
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
  var oldTier = tier();
  S.lv[u.id] = lv(u.id) + 1;
  S.tutUpg = true;
  SFX.upgrade();
  truck.gulp = 1.5;
  var ts = truck;
  pops.push({ x: ts.x, y: ts.y - ts.R * 2, text: t('upg_' + u.id) + ' +1', c: u.color, size: 14, t: 0, life: 0.9, vy: -30 });
  if (tier() > oldTier) { banner(t('truck_tier')); SFX.fanfare(); flash = 0.3; }
  updateHud(true);
  save();
}
function hireCrew() {
  SFX.init();
  if (S.crew >= crewMax()) return;
  var c = crewCost();
  if (S.coins < c) { SFX.thud(); return; }
  S.coins -= c; S.crew++;
  syncCrews();
  var e = crews[crews.length - 1]; e.x = truck.x; e.y = truck.y;
  SFX.upgrade();
  pops.push({ x: truck.x, y: truck.y - truck.R * 2, text: t('crew') + ' +1', c: '#64b5f6', size: 14, t: 0, life: 0.9, vy: -30 });
  updateHud(true); save();
}

// garage: vehicles + relocate
var garageEl = $('garage'), previews = {};
function openGarage() {
  SFX.init();
  S.garageNew = false;
  renderGarage();
  garageEl.hidden = false;
}
function renderGarage() {
  var h = '<div class="gcard"><div class="ghead"><h2></h2>' + (S.bp ? '<span class="bp">' + ICONS.bp + '<b></b></span>' : '') + '<button class="x" id="gclose" aria-label="Close">&times;</button></div><div class="vrow">';
  VEH.forEach(function (V) {
    if (!previews[V.id]) previews[V.id] = vehPreview(V.id);
    h += '<div class="veh" data-v="' + V.id + '"><img alt="" src="' + previews[V.id] + '"><div class="vn"></div><div class="vt"></div><button class="vb"></button></div>';
  });
  h += '</div><div class="reloc"><div class="rt"><b></b><span></span></div><button class="big" id="rbtn"></button></div></div>';
  garageEl.innerHTML = h;
  garageEl.querySelector('h2').textContent = t('garage');
  if (S.bp) garageEl.querySelector('.bp b').textContent = S.bp + '  (+' + Math.round((bpMul() - 1) * 100) + '%)';
  VEH.forEach(function (V) {
    var el = garageEl.querySelector('[data-v="' + V.id + '"]'), b = el.querySelector('.vb');
    el.querySelector('.vn').textContent = t('veh_' + V.id);
    el.querySelector('.vt').textContent = t('vt_' + V.id);
    var owned = S.owned.indexOf(V.id) >= 0, open = S.stage >= V.stage || owned || S.maxStage >= V.stage;
    el.classList.toggle('on', S.veh === V.id);
    el.classList.toggle('lock', !open);
    if (S.veh === V.id) { b.textContent = t('equipped'); b.disabled = true; }
    else if (owned) { b.textContent = t('use'); b.onclick = function () { S.veh = V.id; SFX.upgrade(); save(); renderGarage(); }; }
    else if (open) {
      b.innerHTML = ICONS.coin + '<span></span>'; b.lastChild.textContent = fmt(V.cost);
      b.classList.toggle('can', S.coins >= V.cost);
      b.onclick = function () { if (S.coins < V.cost) { SFX.thud(); return; } S.coins -= V.cost; S.owned.push(V.id); S.veh = V.id; SFX.fanfare(); flash = 0.3; save(); renderGarage(); };
    } else { b.textContent = t('reach_stage', { n: V.stage }); b.disabled = true; }
  });
  var rt = garageEl.querySelector('.rt'), rb = $('rbtn'), g = bpGain();
  rt.querySelector('b').textContent = t('relocate');
  if (!S.bossBeaten) { rt.querySelector('span').textContent = t('relocate_locked'); rb.hidden = true; }
  else {
    rt.querySelector('span').textContent = t('relocate_desc', { n: g });
    rb.textContent = g > 0 ? t('relocate_go', { n: g }) : t('relocate_more');
    rb.disabled = g <= 0;
    var armed = false;
    rb.onclick = function () {
      if (!armed) { armed = true; rb.textContent = t('relocate_sure'); return; }
      relocate();
    };
  }
  $('gclose').onclick = function () { garageEl.hidden = true; };
}
function relocate() {
  var g = bpGain();
  S.bp = (S.bp || 0) + g; S.bpTotal = (S.bpTotal || 0) + g;
  bump('relocs', 1);
  S.coins = 0; S.lv = {}; S.crew = 0; S.runEarned = 0; S.stage = 1 + 2 * perk('skip'); S.broken = '';
  crews.length = 0;
  garageEl.hidden = true;
  genStage(S.stage, true);
  truck.x = (Math.round(curCfg.nbx / 2) * BW + ROAD / 2) * CELL;
  truck.y = (Math.round(curCfg.nby / 2) * BH + ROAD / 2) * CELL;
  truck.spd = 0; stageState = 'play';
  cam.x = truck.x; cam.y = truck.y;
  SFX.fanfare(); flash = 0.6;
  banner(t('relocated'), t('relocated_sub', { n: Math.round((bpMul() - 1) * 100) }));
  updateHud(true); save();
}
garageEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('gbtn').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('gbtn').addEventListener('click', openGarage);

var hudT = 0;
function updateHud(force) {
  var cs = fmt(S.coins);
  if (cs !== lastCash) { cashEl.textContent = cs; lastCash = cs; }
  cashBox.classList.toggle('bump', cashBump > 0);
  hudT -= 1;
  if (!force && hudT > 0) return;
  hudT = 6;
  progEl.style.width = (Math.min(1, progress() / 0.85) * 100).toFixed(1) + '%';
  stageLbl.textContent = t('stage', { n: S.stage }) + (boss ? '  ' + t('boss') : '');
  if (boss) {
    bossBox.hidden = boss.collapsed;
    bossLbl.textContent = t('boss_townhall');
    bossProg.style.width = (Math.max(0, (boss.alive / boss.total - 0.4) / 0.6) * 100).toFixed(1) + '%';
  } else bossBox.hidden = true;
  var cheapest = null;
  UPG.forEach(function (u) {
    var e = upgEls[u.id], l = lv(u.id), max = l >= u.max, c = cost(u), can = !max && S.coins >= c;
    e.lv.textContent = t('lv', { n: l + 1 });
    var ct = max ? t('max') : fmt(c);
    if (e._c !== ct) { e.cost.innerHTML = (max ? '' : ICONS.coin) + '<span></span>'; e.cost.lastChild.textContent = ct; e._c = ct; }
    e.el.classList.toggle('can', can);
    e.el.classList.toggle('pulse', can);
    if (can && (!cheapest || c < cost(cheapest))) cheapest = u;
    e.free.hidden = true;
  });
  var ce = upgEls.crew;
  ce.el.hidden = S.stage < CREW_UNLOCK && !S.crew;
  if (!ce.el.hidden) {
    var cmax = S.crew >= crewMax(), cc = crewCost(), ccan = !cmax && S.coins >= cc;
    ce.lv.textContent = 'x' + S.crew;
    var cct = cmax ? t('max') : fmt(cc);
    if (ce._c !== cct) { ce.cost.innerHTML = (cmax ? '' : ICONS.coin) + '<span></span>'; ce.cost.lastChild.textContent = cct; ce._c = cct; }
    ce.el.classList.toggle('can', ccan); ce.el.classList.toggle('pulse', ccan && S.crew === 0);
  }
  var gnew = S.garageNew;
  VEH.forEach(function (V) { if (S.owned.indexOf(V.id) < 0 && S.stage >= V.stage && S.coins >= V.cost) gnew = true; });
  $('gdot').hidden = !gnew;
  $('gbtn').classList.toggle('pulse', !!gnew);
  handTarget = (!S.tutUpg && S.tutDrive && cheapest) ? upgEls[cheapest.id].el : null;
  metaHud();
  // rewarded entries: only when an ad can actually be shown
  var adOk = Platform.ads.rewardedAvailable();
  var boostEl = $('boost');
  boostEl.hidden = !adOk;
  if (adOk) boostEl.textContent = now < boostUntil ? t('boost_x2') + ' ' + Math.ceil(boostUntil - now) + 's' : t('boost_x2');
  if (adOk) {
    var pricey = null;
    UPG.forEach(function (u) { if (lv(u.id) < u.max && S.coins < cost(u) && (!pricey || cost(u) < cost(pricey))) pricey = u; });
    if (pricey) { upgEls[pricey.id].free.hidden = false; upgEls[pricey.id].free.textContent = t('free'); }
  }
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

// ---------- save / load ----------
function defaults() { return { v: 1, coins: 0, earned: 0, lv: {}, stage: 1, broken: '', lastSeen: Date.now(), rate: 0, muted: false, tutDrive: false, tutUpg: false, collection: [], veh: 'loader', owned: ['loader'], crew: 0, bp: 0, bpTotal: 0, runEarned: 0, bossBeaten: false, garageNew: false, maxStage: 1, gems: 0, shards: {}, parts: {}, eq: {}, st: {}, ach: {}, coll: {}, orders: null, lab: {}, shardSeen: false, seenTabs: {} }; }
function load() {
  var raw = Platform.storage.get(SAVE_KEY), d = defaults();
  if (raw) { try { var o = JSON.parse(raw); for (var k in o) d[k] = o[k]; } catch (e) {} }
  return d;
}
function save() {
  if (!S) return;
  var br = [];
  if (stageState === 'play') for (var i = 0; i < N; i++) if (!mat[i] && origMat[i]) br.push(i.toString(36));
  S.broken = stageState === 'play' ? br.join(',') : '';
  if (stageState !== 'play') S.stagePending = true; else delete S.stagePending;
  S.lastSeen = Date.now();
  S.maxStage = Math.max(S.maxStage || 1, S.stage);
  S.muted = SFX.isMuted();
  Platform.storage.set(SAVE_KEY, JSON.stringify(S));
}
var origMat = new Uint8Array(N);
function snapshotOrig() { origMat.set(mat); }
function applyBroken(str) {
  if (!str) return;
  str.split(',').forEach(function (s) {
    var i = parseInt(s, 36);
    if (i >= 0 && i < N && mat[i]) {
      var b = bid[i];
      mat[i] = 0;
      if (b >= 0) { buildings[b].alive--; stageBroken++; }
    }
  });
  buildings.forEach(function (B) {
    if (B.alive / B.total < (B.boss ? 0.4 : 0.5)) {
      B.collapsed = true;
      for (var y = B.y; y < B.y + B.h; y++) for (var x = B.x; x < B.x + B.w; x++) { var i = y * GW + x; if (mat[i] && bid[i] === B.id) { mat[i] = 0; B.alive--; stageBroken++; } }
    }
  });
}

function showOffline(amount) {
  var m = $('modal');
  var adOk = Platform.ads.rewardedAvailable();
  m.innerHTML = '<div class="card"><h2></h2><p></p><div class="amt">' + ICONS.coin + '<span></span></div><div><button class="big" id="oc"></button>' + (adOk ? '<button class="big ad" id="oc2"></button>' : '') + '</div></div>';
  m.querySelector('h2').textContent = t('welcome_back');
  m.querySelector('p').textContent = t('offline_earned');
  m.querySelector('.amt span').textContent = fmt(amount);
  $('oc').textContent = t('collect');
  m.hidden = false;
  function done(mult) { S.coins += amount * mult; S.earned += amount * mult; S.runEarned = (S.runEarned || 0) + amount * mult; m.hidden = true; SFX.init(); SFX.upgrade(); cashBump = 0.3; save(); }
  m.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  $('oc').onclick = function () { done(1); };
  if (adOk) { $('oc2').textContent = t('collect_x2'); $('oc2').onclick = function () { Platform.ads.showRewarded('offline_x2').then(function (ok) { done(ok ? 2 : 1); }); }; }
}

// ---------- input ----------
function pdown(e) {
  if (!$('modal').hidden) return;
  SFX.init();
  if (!started) { started = true; Platform.gameplayStart(); }
  input.active = true; input.sx = e.clientX; input.sy = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  e.preventDefault();
}
function pmove(e) { if (input.active) { input.sx = e.clientX; input.sy = e.clientY; } }
function pup() { input.active = false; }
var started = false;
cv.addEventListener('pointerdown', pdown);
cv.addEventListener('pointermove', pmove);
cv.addEventListener('pointerup', pup);
cv.addEventListener('pointercancel', pup);
window.addEventListener('keydown', function (e) { if (Keys.isDrive(e.code)) input.active = false; input.keys[e.code] = true; SFX.init(); if (e.code.indexOf('Arrow') === 0) e.preventDefault(); });
window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });
window.addEventListener('blur', function () { input.keys = {}; input.active = false; });
$('mute').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('music').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('music').addEventListener('click', function () { SFX.init(); SFX.setMusic(!SFX.isMusicOn()); setMuteIcon(); });
$('mute').addEventListener('click', function () { SFX.init(); SFX.setMuted(!SFX.isMuted()); setMuteIcon(); save(); });
$('boost').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('boost').addEventListener('click', function () {
  Platform.ads.showRewarded('boost_x2').then(function (ok) { if (ok) boostUntil = Math.max(now, boostUntil) + 120; });
});
document.addEventListener('visibilitychange', function () { if (document.hidden) { save(); Platform.gameplayStop(); } else if (started) Platform.gameplayStart(); });
window.addEventListener('pagehide', save);

// ---------- main loop ----------
var last = 0, saveT = 0;
var SIM = 1;
try { SIM = Math.max(1, Math.min(20, parseInt(new URLSearchParams(location.search).get('sim'), 10) || 1)); } catch (e) {}
function frame(ts) {
  requestAnimationFrame(frame);
  var rdt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  if (document.hidden) return;
  if (SIM > 1) { for (var n = 0; n < SIM; n++) step(1 / 60); }
  else step(rdt);
  draw();
  updateHud();
}
function step(rdt) {
  flash = Math.max(0, flash - rdt * 2.5);
  cashBump -= rdt;
  freezeCool -= rdt;
  if (freeze > 0) {
    freeze -= rdt;
    trauma = Math.max(0, trauma - rdt * 0.5);
    return;
  }
  var dt = rdt;
  now += dt;
  if (window.__bot) window.__bot(dt);
  updateTruck(dt);
  updateCrews(dt);
  runQueue();
  updateChunks(dt);
  updateLoot(dt);
  for (var k = dusts.length - 1; k >= 0; k--) { var d = dusts[k]; d.t += dt; d.r += d.vr * dt; d.vr *= Math.exp(-3 * dt); if (d.t >= d.life) { dusts[k] = dusts[dusts.length - 1]; dusts.pop(); } }
  for (k = pops.length - 1; k >= 0; k--) { var p = pops[k]; p.t += dt; p.y += p.vy * dt; p.vy *= Math.exp(-2 * dt); if (p.t >= p.life) pops.splice(k, 1); }
  comboT -= dt; if (comboT <= 0) combo = 0;
  coinStepT -= dt;
  popT -= dt;
  if (popAcc > 0 && popT <= 0) {
    pops.push({ x: truck.x + rand(-6, 6), y: truck.y - truck.R * 1.4, text: '+' + fmt(Math.max(1, popAcc)), c: '#ffe066', size: 13 + Math.min(9, Math.log10(popAcc + 1) * 3), t: 0, life: 0.8, vy: -45 });
    popAcc = 0; popT = 0.28;
  }
  if (!S.tutDrive && driveTime > 1.2) { S.tutDrive = true; save(); }
  // earnings rate (for offline income)
  earnClock += dt;
  if (earnClock >= 1) {
    earnClock -= 1; earnHist.push(earnSec); earnSec = 0;
    if (earnHist.length > 60) earnHist.shift();
    if (earnHist.length >= 20) { var sum = 0; earnHist.forEach(function (v) { sum += v; }); S.rate = Math.max(S.rate * 0.995, sum / earnHist.length); }
  }
  if (stageState === 'play') checkStage();
  else if (stageState === 'clearing' && now >= stageTimer && !chunks.length) nextStage();
  else if (stageState === 'clearing' && now >= stageTimer + 3) nextStage();
  updateCam(dt);
  saveT += dt;
  if (saveT > 5) { saveT = 0; save(); }
}

// ---------- progression: parts & sets, achievements, collection, daily orders, lab ----------
var SLOTS = [
  { id: 'blade', stat: 'power', per: 0.06 },
  { id: 'engine', stat: 'speed', per: 0.03 },
  { id: 'tracks', stat: 'size', per: 0.025 },
  { id: 'plate', stat: 'value', per: 0.06 }
];
// tier = when the set's shards start dropping (by best stage reached); legend only drops from landmark bosses
var SETS = [
  { id: 'wrecker', col: '#ff8a3d', from: 1, b2: { power: 0.2 }, b4: 'shock' },
  { id: 'gold', col: '#ffd23f', from: 1, b2: { value: 0.2 }, b4: 'goldrush' },
  { id: 'titan', col: '#9fb0c8', from: 4, b2: { size: 0.12 }, b4: 'crusher' },
  { id: 'turbo', col: '#4fc3f7', from: 4, b2: { speed: 0.15 }, b4: 'nitro' },
  { id: 'magnet', col: '#c07bff', from: 7, b2: { shard: 0.5 }, b4: 'magnet' },
  { id: 'legend', col: '#ff4d6d', from: 99, boss: true, b2: { value: 0.3, power: 0.1 }, b4: 'army' }
];
var NEED = [6, 12, 25, 50, 100]; // shards to craft star 1..5
var MAXSTAR = 5;
var ACH = [
  { id: 'blocks', tiers: [100, 1000, 10000, 100000, 1000000] },
  { id: 'collapses', tiers: [10, 50, 250, 1000, 5000] },
  { id: 'gold', tiers: [1, 10, 50, 200, 1000] },
  { id: 'combo', tiers: [20, 50, 100, 200, 400] },
  { id: 'maxStage', tiers: [3, 5, 10, 15, 25] },
  { id: 'stages', tiers: [1, 5, 20, 50, 100] },
  { id: 'bosses', tiers: [1, 3, 10, 25, 50] },
  { id: 'crafts', tiers: [1, 5, 15, 40, 80] },
  { id: 'sets', tiers: [1, 2, 3, 4, 6] },
  { id: 'stars', tiers: [4, 12, 30, 60, 120] },
  { id: 'vehicles', tiers: [2, 3, 4] },
  { id: 'crewMax', tiers: [1, 3, 6, 10, 13] },
  { id: 'relocs', tiers: [1, 3, 5, 10, 20] },
  { id: 'orders', tiers: [1, 10, 30, 100, 300] },
  { id: 'earned', tiers: [1e4, 1e6, 1e8, 1e10, 1e12] }
];
var GEMS = [5, 10, 20, 40, 80];
var COLL = ['shed', 'house', 'brick', 'shop', 'apt', 'factory', 'tower', 'gold', 'townhall'];
var COLL_T = [5, 25, 100, 400, 1500];
var LAB = [{ id: 'cash', max: 10 }, { id: 'shard', max: 5 }, { id: 'crew', max: 5 }, { id: 'gold', max: 5 }, { id: 'offline', max: 5 }, { id: 'skip', max: 3 }];
var CRATE = 20;

function perk(id) { return (S && S.lab && S.lab[id]) || 0; }
function bump(k, n) { S.st[k] = (S.st[k] || 0) + n; if (k === 'blocks' || k === 'collapses' || k === 'gold' || k === 'stages') orderProgress(k, n); }
function partKey(set, slot) { return set + '.' + slot; }
function starOf(set, slot) { return S.parts[partKey(set, slot)] || 0; }
function setDef(id) { for (var k = 0; k < SETS.length; k++) if (SETS[k].id === id) return SETS[k]; return null; }
function setOpen(st) { return st.boss ? (S.shards && Object.keys(S.shards).some(function (k) { return k.indexOf('legend.') === 0; })) || S.bossBeaten : (S.maxStage || 1) >= st.from || S.stage >= st.from; }
var gearCache = null;
function dirty() { gearCache = null; }
function collTier(kind) { var c = S.coll[kind] || 0, n = 0; while (n < COLL_T.length && c >= COLL_T[n]) n++; return n; }
function collBonus() { var t2 = 0; COLL.forEach(function (k) { t2 += collTier(k); }); return t2 * 0.02; }
function achClaimed() { var n = 0; for (var k in S.ach) n += S.ach[k]; return n; }
function gear() {
  if (gearCache) return gearCache;
  var g = { power: 0, speed: 0, size: 0, value: 0, shard: 0, gold: 0, cnt: {} };
  if (!S) return g;
  SLOTS.forEach(function (sl) {
    var set = S.eq[sl.id], st = set ? starOf(set, sl.id) : 0;
    if (!st) return;
    g[sl.stat] += sl.per * st;
    g.cnt[set] = (g.cnt[set] || 0) + 1;
  });
  SETS.forEach(function (st) {
    var n = g.cnt[st.id] || 0;
    if (n >= 2) for (var k in st.b2) g[k] += st.b2[k];
    if (n >= 4) g[st.b4] = true;
  });
  g.value += collBonus() + achClaimed() * 0.01 + 0.1 * perk('cash');
  g.shard += 0.15 * perk('shard');
  g.gold += 0.03 * perk('gold');
  gearCache = g;
  return g;
}
function goldChance() { var g = gear(); return 0.07 * (g.goldrush ? 3 : 1) + g.gold; }
function nitroOn() { return combo >= 30 && gear().nitro; }
function statVal(id) {
  if (id === 'vehicles') return S.owned.length;
  if (id === 'sets') { var n = 0; SETS.forEach(function (st) { if (SLOTS.every(function (sl) { return starOf(st.id, sl.id) > 0; })) n++; }); return n; }
  if (id === 'stars') { var t3 = 0; for (var k in S.parts) t3 += S.parts[k]; return t3; }
  if (id === 'maxStage') return Math.max(S.st.maxStage || 1, S.maxStage || 1, S.stage);
  if (id === 'crewMax') return Math.max(S.st.crewMax || 0, S.crew);
  return S.st[id] || 0;
}

// --- shards: dropped by collapsing buildings, fly to the truck
var loot = [];
function rollSet(legendOk) {
  var pool = [], w = 0;
  SETS.forEach(function (st) {
    if (st.boss) { if (legendOk) { pool.push([st, 0.4]); w += 0.4; } return; }
    if (!((S.maxStage || 1) >= st.from || S.stage >= st.from)) return;
    var ww = st.from === 1 ? 6 : st.from === 4 ? 3 : 1.5;
    pool.push([st, ww]); w += ww;
  });
  var x = Math.random() * w;
  for (var k = 0; k < pool.length; k++) { x -= pool[k][1]; if (x <= 0) return pool[k][0].id; }
  return pool[0][0].id;
}
function dropShard(set, x, y, z, delay) {
  var slot = SLOTS[Math.floor(Math.random() * SLOTS.length)].id;
  loot.push({ set: set, slot: slot, x: x, y: y, z: z, vx: rand(-60, 60), vy: rand(-60, 60), vz: rand(120, 200), t: -(delay || 0), mag: false });
}
function onCollapse(B, cx, cy) {
  var kind = B.boss ? 'townhall' : B.kind;
  bump('collapses', 1);
  orderProgress('kind:' + kind, 1);
  var before = collTier(kind);
  S.coll[kind] = (S.coll[kind] || 0) + 1;
  if (B.gold) { S.coll.gold = (S.coll.gold || 0) + 1; bump('gold', 1); }
  if (B.boss) bump('bosses', 1);
  if (collTier(kind) > before) { dirty(); setTimeout(function () { banner(t('coll_up', { name: t('k_' + kind) }), t('coll_bonus', { n: 2 })); }, 500); }
  var g = gear(), z = zh(B.H);
  if (B.boss) {
    for (var k = 0; k < 3; k++) dropShard('legend', cx, cy, z, k * 0.08);
    for (k = 0; k < 4; k++) dropShard(rollSet(false), cx, cy, z, 0.3 + k * 0.08);
    return;
  }
  if (!S.firstDrop) {
    // first collapse: enough Wrecker Blade parts to craft right away
    S.firstDrop = true;
    for (k = 0; k < NEED[0]; k++) { dropShard('wrecker', cx, cy, z, k * 0.06); loot[loot.length - 1].slot = 'blade'; }
    return;
  }
  var chance = 0.3 * (1 + g.shard) * (B.gold ? 3 : 1);
  if (Math.random() < chance) {
    var n = 1 + (B.total >= 30 ? 1 : 0) + (g.magnet ? 1 : 0);
    for (k = 0; k < n; k++) dropShard(rollSet(false), cx, cy, z, k * 0.1);
  }
}
function updateLoot(dt) {
  for (var k = loot.length - 1; k >= 0; k--) {
    var L = loot[k];
    L.t += dt;
    if (L.t < 0) continue;
    if (!L.mag) {
      L.vz -= 700 * dt; L.z += L.vz * dt; L.x += L.vx * dt; L.y += L.vy * dt;
      if (L.z <= 0) { L.z = 0; L.vz = Math.abs(L.vz) * 0.3; L.vx *= 0.7; L.vy *= 0.7; }
      if (L.t > 0.9) L.mag = true;
    } else {
      var dx = truck.x - L.x, dy = truck.y - L.y, d = Math.hypot(dx, dy) || 1, sp = 200 + (L.t - 0.9) * 900;
      L.x += dx / d * sp * dt; L.y += dy / d * sp * dt; L.z += (8 - L.z) * Math.min(1, dt * 6);
      if (d < truck.R + 6 || L.t > 4) {
        var key = partKey(L.set, L.slot);
        S.shards[key] = (S.shards[key] || 0) + 1;
        if (!S.shardSeen) { S.shardSeen = true; setTimeout(function () { banner(t('shard_first'), t('shard_first_sub')); SFX.fanfare(); }, 300); }
        pops.push({ x: truck.x, y: truck.y - truck.R * 3, text: '+1 ' + t('set_' + L.set) + ' ' + t('slot_' + L.slot), c: setDef(L.set).col, size: 11, t: 0, life: 1.1, vy: -30 });
        SFX.pop();
        loot.splice(k, 1);
      }
    }
  }
}
function drawLoot() {
  for (var k = 0; k < loot.length; k++) {
    var L = loot[k]; if (L.t < 0) continue;
    var p = worldToScreen(L.x, L.y), sy = p.y - L.z * ZS * cam.scale, r = Math.max(6, 5 * cam.scale);
    var col = setDef(L.set).col, spin = now * 4 + k;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.5, 0, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(p.x, sy); ctx.rotate(spin);
    ctx.fillStyle = col; ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < 12; i++) { var a = i / 12 * 6.283, rr3 = i % 2 ? r : r * 1.35; ctx.lineTo(Math.cos(a) * rr3, Math.sin(a) * rr3); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, 6.283); ctx.fill();
    ctx.restore();
  }
}

// --- daily orders
function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function kindsOpen() { var s = S.maxStage || 1, k = ['shed', 'house']; if (s >= 2) k.push('brick'); if (s >= 3) k.push('shop'); if (s >= 4) k.push('apt'); if (s >= 6) k.push('factory'); if (s >= 9) k.push('tower'); return k; }
function ensureOrders() {
  if (S.orders && S.orders.day === dayKey()) return;
  var r = mulberry(Date.now() % 100000 + (S.maxStage || 1) * 31), s = S.maxStage || 1;
  var kinds = kindsOpen(), kind = kinds[Math.floor(r() * kinds.length)];
  var pool = [
    { type: 'kind:' + kind, n: 6 + Math.floor(r() * 10) },
    { type: 'blocks', n: Math.round((300 + s * 150) * (1 + r()) / 50) * 50 },
    { type: 'gold', n: 2 + Math.floor(r() * 3) },
    { type: 'combo', n: 30 + Math.floor(r() * 4) * 15 + s * 5 },
    { type: 'stages', n: 2 + Math.floor(r() * 2) },
    { type: 'collapses', n: 15 + Math.floor(r() * 4) * 5 }
  ];
  for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp; }
  S.orders = { day: dayKey(), list: pool.slice(0, 3).map(function (o, i) { o.prog = 0; o.done = false; o.claimed = false; o.gems = 10 + i * 5; o.shards = 3; return o; }) };
}
function orderProgress(type, n, isMax) {
  if (!S || !S.orders || (S.maxStage || 1) < 3) return;
  S.orders.list.forEach(function (o) {
    if (o.done || o.type !== type) return;
    o.prog = isMax ? Math.max(o.prog, n) : o.prog + n;
    if (o.prog >= o.n) { o.prog = o.n; o.done = true; setTimeout(function () { banner(t('order_done')); SFX.upgrade(); }, 200); }
  });
}
function orderText(o) {
  if (o.type.indexOf('kind:') === 0) return t('o_kind', { n: o.n, name: t('k_' + o.type.slice(5)) });
  return t('o_' + o.type, { n: fmt(o.n) });
}

// --- crafting
function craftCost(set, slot) {
  var st = starOf(set, slot);
  if (st >= MAXSTAR) return null;
  return { shards: NEED[st], coins: Math.ceil(80 * Math.pow(3.2, st) * Math.pow(1.6, Math.max(0, (S.maxStage || 1) - 1))) };
}
function canCraft(set, slot) { var c = craftCost(set, slot); return c && (S.shards[partKey(set, slot)] || 0) >= c.shards && S.coins >= c.coins; }
function craft(set, slot) {
  var c = craftCost(set, slot), key = partKey(set, slot);
  if (!c || (S.shards[key] || 0) < c.shards || S.coins < c.coins) { SFX.thud(); return; }
  S.shards[key] -= c.shards; S.coins -= c.coins;
  S.parts[key] = starOf(set, slot) + 1;
  bump('crafts', 1);
  if (!S.eq[slot] || starOf(S.eq[slot], slot) === 0) S.eq[slot] = set;
  dirty(); SFX.fanfare(); flash = 0.2;
  var cnt = gear().cnt[set] || 0;
  if (S.eq[slot] === set && (cnt === 2 || cnt === 4) && S.parts[key] === 1) setTimeout(function () { banner(t('set_on', { name: t('set_' + set), n: cnt })); }, 200);
  save();
}
function equip(set, slot) { if (!starOf(set, slot)) return; S.eq[slot] = set; dirty(); SFX.upgrade(); save(); }
function openCrate() {
  if (S.gems < CRATE) { SFX.thud(); return; }
  S.gems -= CRATE;
  var got = {};
  for (var k = 0; k < 6; k++) {
    var set = Math.random() < 0.05 && S.bossBeaten ? 'legend' : rollSet(false), slot = SLOTS[Math.floor(Math.random() * 4)].id, key = partKey(set, slot);
    S.shards[key] = (S.shards[key] || 0) + 1; got[key] = (got[key] || 0) + 1;
  }
  SFX.fanfare(); save();
  return got;
}
function claimAch(a) {
  var c = S.ach[a.id] || 0;
  if (c >= a.tiers.length || statVal(a.id) < a.tiers[c]) return;
  S.ach[a.id] = c + 1; S.gems += GEMS[c]; dirty(); SFX.upgrade(); save();
}
function claimOrder(o) {
  if (!o.done || o.claimed) return;
  o.claimed = true; S.gems += o.gems; bump('orders', 1);
  for (var k = 0; k < o.shards; k++) { var set = rollSet(false), slot = SLOTS[Math.floor(Math.random() * 4)].id; S.shards[partKey(set, slot)] = (S.shards[partKey(set, slot)] || 0) + 1; }
  SFX.fanfare(); save();
}
function buyPerk(P) {
  var l = perk(P.id); if (l >= P.max || (S.bp || 0) < l + 1) { SFX.thud(); return; }
  S.bp -= l + 1; S.lab[P.id] = l + 1; dirty(); SFX.upgrade(); save();
}
function pending() {
  var n = { parts: 0, ach: 0, orders: 0, lab: 0 };
  SETS.forEach(function (st) { SLOTS.forEach(function (sl) { if (canCraft(st.id, sl.id)) n.parts++; }); });
  ACH.forEach(function (a) { var c = S.ach[a.id] || 0; if (c < a.tiers.length && statVal(a.id) >= a.tiers[c]) n.ach++; });
  if (S.orders && (S.maxStage || 1) >= 3) S.orders.list.forEach(function (o) { if (o.done && !o.claimed) n.orders++; });
  LAB.forEach(function (P) { if (perk(P.id) < P.max && (S.bp || 0) >= perk(P.id) + 1) n.lab++; });
  return n;
}

// --- workshop panel
var bookEl = $('book'), bookTab = 'parts', selPart = null, crateMsg = '';
var SLOT_ICON = {
  blade: '<svg viewBox="0 0 24 24"><path d="M4 5h4v14H4zM9 7l11-2v14L9 17z" fill="#fff"/></svg>',
  engine: '<svg viewBox="0 0 24 24"><path d="M4 9h3V6h8v3h2l3 3v5h-3v2H7v-3H4z" fill="#fff"/><circle cx="12" cy="13" r="2.4" fill="#1d2333"/></svg>',
  tracks: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="5" fill="#fff"/><circle cx="7" cy="12" r="2.4" fill="#1d2333"/><circle cx="12" cy="12" r="2.4" fill="#1d2333"/><circle cx="17" cy="12" r="2.4" fill="#1d2333"/></svg>',
  plate: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#fff"/><path d="M12 6v12M7 10h10" stroke="#1d2333" stroke-width="2"/></svg>'
};
function stars(n) { var h = ''; for (var k = 0; k < MAXSTAR; k++) h += k < n ? '★' : '☆'; return h; }
function openBook(tab) {
  SFX.init();
  if (tab) bookTab = tab;
  renderBook();
  bookEl.hidden = false;
}
function tabsOpen() {
  var tabs = ['parts', 'ach', 'coll'];
  if ((S.maxStage || 1) >= 3) tabs.push('orders');
  if (S.bossBeaten || S.bpTotal) tabs.push('lab');
  return tabs;
}
function renderBook() {
  ensureOrders();
  var pend = pending(), tabs = tabsOpen();
  if (tabs.indexOf(bookTab) < 0) bookTab = 'parts';
  var h = '<div class="gcard book"><div class="ghead"><h2>' + t('workshop') + '</h2><span class="gem">' + ICONS.gem + '<b>' + fmt(S.gems) + '</b></span>' +
    (S.bpTotal ? '<span class="bp">' + ICONS.bp + '<b>' + (S.bp || 0) + '</b></span>' : '') + '<button class="x" id="bclose" aria-label="Close">&times;</button></div><div class="tabs">';
  tabs.forEach(function (tb) { h += '<button class="tab' + (tb === bookTab ? ' on' : '') + '" data-t="' + tb + '">' + t('tab_' + tb) + (pend[tb] ? '<i class="dot"></i>' : '') + '</button>'; });
  h += '</div><div class="bbody">' + (bookTab === 'parts' ? partsHtml() : bookTab === 'ach' ? achHtml() : bookTab === 'coll' ? collHtml() : bookTab === 'orders' ? ordersHtml() : labHtml()) + '</div></div>';
  bookEl.innerHTML = h;
  $('bclose').onclick = function () { bookEl.hidden = true; };
  bookEl.querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { bookTab = b.getAttribute('data-t'); crateMsg = ''; renderBook(); }; });
  bookEl.querySelectorAll('[data-act]').forEach(function (b) {
    b.onclick = function () {
      var a = b.getAttribute('data-act'), arg = b.getAttribute('data-arg');
      if (a === 'sel') selPart = arg;
      else if (a === 'craft') { var q = arg.split('.'); craft(q[0], q[1]); }
      else if (a === 'equip') { var q2 = arg.split('.'); equip(q2[0], q2[1]); }
      else if (a === 'crate') { var got = openCrate(); crateMsg = got ? Object.keys(got).map(function (k) { var q3 = k.split('.'); return '+' + got[k] + ' ' + t('set_' + q3[0]) + ' ' + t('slot_' + q3[1]); }).join(', ') : ''; }
      else if (a === 'ach') claimAch(ACH.filter(function (x) { return x.id === arg; })[0]);
      else if (a === 'order') claimOrder(S.orders.list[+arg]);
      else if (a === 'perk') buyPerk(LAB.filter(function (x) { return x.id === arg; })[0]);
      renderBook(); updateHud(true);
    };
  });
}
function bonusText(st) {
  var b2 = [];
  for (var k in st.b2) b2.push('+' + Math.round(st.b2[k] * 100) + '% ' + t('st_' + k));
  return { b2: b2.join(', '), b4: t('b4_' + st.b4) };
}
function partsHtml() {
  var g = gear(), h = '<div class="eqrow">';
  SLOTS.forEach(function (sl) {
    var set = S.eq[sl.id], st = set ? starOf(set, sl.id) : 0, col = st ? setDef(set).col : '#3b4566';
    h += '<div class="eq"><span class="si" style="background:' + col + '">' + SLOT_ICON[sl.id] + '</span><span><b>' + t('slot_' + sl.id) + '</b><small>' + (st ? t('set_' + set) + ' ' + stars(st) : t('empty')) + '</small></span></div>';
  });
  h += '</div><div class="sets">';
  SETS.forEach(function (st) {
    var open = setOpen(st), n = g.cnt[st.id] || 0, bt = bonusText(st);
    h += '<div class="setrow' + (open ? '' : ' lock') + '"><div class="sh"><b style="color:' + st.col + '">' + t('set_' + st.id) + '</b>' +
      '<small class="' + (n >= 2 ? 'act' : '') + '">2: ' + bt.b2 + '</small><small class="' + (n >= 4 ? 'act' : '') + '">4: ' + bt.b4 + '</small>' +
      (open ? '' : '<small>' + (st.boss ? t('boss_only') : t('reach_stage', { n: st.from })) + '</small>') + '</div>';
    SLOTS.forEach(function (sl) {
      var key = partKey(st.id, sl.id), sv = starOf(st.id, sl.id), sh = S.shards[key] || 0, c = craftCost(st.id, sl.id);
      var on = S.eq[sl.id] === st.id && sv > 0, cls = 'pc' + (sv ? ' own' : '') + (on ? ' on' : '') + (selPart === key ? ' sel' : '') + (canCraft(st.id, sl.id) ? ' can' : '');
      h += '<button class="' + cls + '" data-act="sel" data-arg="' + key + '"' + (open ? '' : ' disabled') + '><span class="si" style="background:' + (sv ? st.col : '#3b4566') + '">' + SLOT_ICON[sl.id] + '</span>' +
        '<span class="st">' + stars(sv) + '</span><span class="bar"><i style="width:' + (c ? Math.min(100, sh / c.shards * 100) : 100).toFixed(0) + '%"></i></span><span class="n">' + (c ? sh + '/' + c.shards : t('max')) + '</span></button>';
    });
    h += '</div>';
  });
  h += '</div><div class="detail">';
  if (selPart) {
    var q = selPart.split('.'), sd = setDef(q[0]), slot = SLOTS.filter(function (x) { return x.id === q[1]; })[0], sv2 = starOf(q[0], q[1]), cc = craftCost(q[0], q[1]);
    h += '<span class="si" style="background:' + sd.col + '">' + SLOT_ICON[q[1]] + '</span><div class="dt"><b>' + t('set_' + q[0]) + ' ' + t('slot_' + q[1]) + ' ' + stars(sv2) + '</b><small>+' + Math.round(slot.per * Math.max(1, sv2 + (cc ? 1 : 0)) * 100) + '% ' + t('st_' + slot.stat) + (cc && sv2 ? ' (' + t('next') + ')' : '') + '</small></div>';
    if (cc) h += '<button class="act' + (canCraft(q[0], q[1]) ? ' can' : '') + '" data-act="craft" data-arg="' + selPart + '">' + (sv2 ? t('upgrade') : t('craft')) + ' · ' + cc.shards + ' ' + t('shards') + ' + ' + ICONS.coin + fmt(cc.coins) + '</button>';
    if (sv2 && S.eq[q[1]] !== q[0]) h += '<button class="act can" data-act="equip" data-arg="' + selPart + '">' + t('equip') + '</button>';
    else if (sv2) h += '<span class="tagon">' + t('equipped') + '</span>';
  } else h += '<div class="dt"><small>' + t('parts_hint') + '</small></div>';
  h += '<button class="act crate' + (S.gems >= CRATE ? ' can' : '') + '" data-act="crate">' + t('crate') + ' · ' + ICONS.gem + CRATE + '</button></div>';
  if (crateMsg) h += '<div class="msg">' + crateMsg + '</div>';
  return h;
}
var ROMAN = ['I', 'II', 'III', 'IV', 'V'];
function achHtml() {
  var h = '<div class="note">' + t('ach_bonus', { n: achClaimed() }) + '</div><div class="list">';
  ACH.forEach(function (a) {
    var c = S.ach[a.id] || 0, done = c >= a.tiers.length, goal = done ? a.tiers[a.tiers.length - 1] : a.tiers[c], v = statVal(a.id), ready = !done && v >= goal;
    h += '<div class="row' + (ready ? ' ready' : '') + '"><div class="rt2"><b>' + t('a_' + a.id) + ' ' + ROMAN[Math.min(c, a.tiers.length - 1)] + '</b><small>' + t('ad_' + a.id, { n: fmt(goal) }) + '</small><span class="bar"><i style="width:' + Math.min(100, v / goal * 100).toFixed(0) + '%"></i></span></div>' +
      (done ? '<span class="tagon">' + t('max') + '</span>' : '<button class="act' + (ready ? ' can' : '') + '" data-act="ach" data-arg="' + a.id + '"' + (ready ? '' : ' disabled') + '>' + ICONS.gem + GEMS[c] + '</button>') + '</div>';
  });
  return h + '</div>';
}
function collHtml() {
  var h = '<div class="note">' + t('coll_note', { n: Math.round(collBonus() * 100) }) + '</div><div class="cgrid">';
  COLL.forEach(function (k) {
    var c = S.coll[k] || 0, tr = collTier(k), next = COLL_T[Math.min(tr, COLL_T.length - 1)], seen = c > 0;
    h += '<div class="cc' + (seen ? '' : ' lock') + '"><b>' + (seen ? t('k_' + k) : '???') + '</b><span class="st">' + stars(tr) + '</span><small>' + fmt(c) + (tr < COLL_T.length ? ' / ' + fmt(next) : '') + '</small><span class="bar"><i style="width:' + (tr >= COLL_T.length ? 100 : Math.min(100, c / next * 100)).toFixed(0) + '%"></i></span></div>';
  });
  return h + '</div>';
}
function ordersHtml() {
  var h = '<div class="note">' + t('orders_note') + '</div><div class="list">';
  S.orders.list.forEach(function (o, i) {
    h += '<div class="row' + (o.done && !o.claimed ? ' ready' : '') + '"><div class="rt2"><b>' + orderText(o) + '</b><small>' + fmt(o.prog) + ' / ' + fmt(o.n) + ' · ' + t('order_reward', { n: o.shards }) + '</small><span class="bar"><i style="width:' + Math.min(100, o.prog / o.n * 100).toFixed(0) + '%"></i></span></div>' +
      (o.claimed ? '<span class="tagon">✓</span>' : '<button class="act' + (o.done ? ' can' : '') + '" data-act="order" data-arg="' + i + '"' + (o.done ? '' : ' disabled') + '>' + ICONS.gem + o.gems + '</button>') + '</div>';
  });
  return h + '</div>';
}
function labHtml() {
  var h = '<div class="note">' + t('lab_note', { n: Math.round((bpMul() - 1) * 100) }) + '</div><div class="list">';
  LAB.forEach(function (P) {
    var l = perk(P.id), max = l >= P.max, can = !max && (S.bp || 0) >= l + 1;
    h += '<div class="row"><div class="rt2"><b>' + t('lab_' + P.id) + ' ' + l + '/' + P.max + '</b><small>' + t('labd_' + P.id) + '</small></div>' +
      (max ? '<span class="tagon">' + t('max') + '</span>' : '<button class="act' + (can ? ' can' : '') + '" data-act="perk" data-arg="' + P.id + '">' + ICONS.bp + (l + 1) + '</button>') + '</div>';
  });
  return h + '</div>';
}
bookEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('wbtn').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
$('wbtn').addEventListener('click', function () { openBook(); });
function metaHud() {
  var p = pending(), any = p.parts + p.ach + p.orders + p.lab;
  var show = S.shardSeen || (S.st.collapses || 0) >= 3;
  $('wbtn').hidden = !show;
  $('wdot').hidden = !any;
  $('wbtn').classList.toggle('pulse', any > 0 && bookEl.hidden);
  $('gemv').textContent = fmt(S.gems);
  $('gems').hidden = !S.gems && !achClaimed();
  $('gbtn').hidden = !(S.stage >= 3 || S.maxStage >= 3 || S.owned.length > 1 || S.bossBeaten);
  if ((S.crew || 0) > (S.st.crewMax || 0)) S.st.crewMax = S.crew;
}

// ---------- boot ----------
function boot() {
  Platform.loadingStart();
  S = load();
  SFX.setMuted(!!S.muted);
  setMuteIcon();
  $('gico').innerHTML = ICONS.garage;
  $('wico').innerHTML = ICONS.wrench;
  buildUpgrades();
  ensureOrders();
  if (S.owned.indexOf(S.veh) < 0) S.veh = 'loader';
  ['shards', 'parts', 'eq', 'st', 'ach', 'coll', 'lab'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
  if (S.bpTotal == null) S.bpTotal = S.bp || 0;
  truck.R = stat().R;
  genStage(S.stage, false);
  snapshotOrig();
  // start the truck on the road crossing nearest the middle
  truck.x = (Math.round(curCfg.nbx / 2) * BW + ROAD / 2) * CELL;
  truck.y = (Math.round(curCfg.nby / 2) * BH + ROAD / 2) * CELL;
  truck.a = 0;
  if (S.stagePending) { S.broken = ''; }
  applyBroken(S.broken);
  cam.x = truck.x; cam.y = truck.y;
  ball.x = truck.x; ball.y = truck.y;
  syncCrews();
  var away = (Date.now() - (S.lastSeen || Date.now())) / 1000;
  if (away > 60 && S.rate > 0) {
    var amt = S.rate * Math.min(0.9, 0.15 + 0.08 * S.crew) * Math.min(away, 7200 + 1800 * S.crew + 3600 * perk('offline'));
    if (amt >= 1) showOffline(amt);
  }
  if (S.stagePending) { delete S.stagePending; stageBroken = stageTotal; stageState = 'clearing'; stageTimer = 0; }
  updateHud(true);
  Platform.loadingStop();
  requestAnimationFrame(function (ts) { last = ts; frame(ts); });
}

// keep the snapshot of original materials in sync when a new stage is generated
var _gen = genStage;
genStage = function (s, p) { _gen(s, p); snapshotOrig(); };

// debug/test hook
window.__WT = { gear: function () { return gear(); }, book: openBook, craft: craft, pending: pending, get loot() { return loot.length; }, hire: function () { hireCrew(); }, crewCost: function () { return crewCost(); }, buyVeh: function (id) { var V = vehDef(id); if (S.coins >= V.cost && S.owned.indexOf(id) < 0) { S.coins -= V.cost; S.owned.push(id); S.veh = id; return true; } return false; }, garage: function () { openGarage(); }, relocate: function () { relocate(); },  nearestCell: function () { var best = null, bd = 1e9; for (var i = 0; i < N; i++) { if (!mat[i] || bid[i] < 0) continue; var x = (i % GW) * CELL + 6, y = ((i / GW) | 0) * CELL + 6, d = Math.hypot(x - truck.x, y - truck.y); if (d < bd) { bd = d; best = [x, y]; } } return best; },  input: input, w2s: function (x, y) { return worldToScreen(x, y); }, get now() { return now; }, nearest: function () { return nearestBuilding(); },  get S() { return S; }, truck: truck, progress: progress, get buildings() { return buildings; }, stat: stat, buy: function (id) { buy(UPG.filter(function (u) { return u.id === id; })[0]); }, get stageState() { return stageState; }, get chunks() { return chunks.length; } };

boot();
})();
