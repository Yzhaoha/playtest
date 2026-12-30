// Rush mode (default): timed demolition runs, pick 1 of 3 on level up, then spend the scrap in the yard.
(function () {
'use strict';

// ---------- constants ----------
var CELL = 12;
var BW = 22, BH = 16, ROAD = 3;          // city block pitch (cells) and road width
var GW = 5 * BW + ROAD, GH = 4 * BH + ROAD;
var N = GW * GH;
var SAVE_KEY = 'wreck-tycoon-rush-v1';
// 3/4 view: the ground is squashed vertically and heights are stretched, like a tilted camera
var VK = 0.66, ZS = 1.75, ZB = 2.4; // ZB: walls are drawn taller than flying things so faces fit on them
function zh(H) { return (H > 11 ? 11 + (H - 11) * 0.55 : H) * ZB / VK; } // tall ones are squeezed so they do not hide the street behind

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
  { id: 'power', base: 250, mul: 1.44, max: 60, color: '#ff5e57', mat: 'stone', per: '+12%' },
  { id: 'size', base: 400, mul: 1.75, max: 20, color: '#ff9f43', mat: 'brick', per: '+6%' },
  { id: 'speed', base: 250, mul: 1.75, max: 20, color: '#4fc3f7', mat: 'glass', per: '+5%' },
  { id: 'value', base: 350, mul: 1.55, max: 50, color: '#ffd23f', mat: 'wood', per: '+8%' },
  { id: 'time', base: 500, mul: 1.95, max: 15, color: '#5ee07a', mat: 'wood', per: '+2s' },
  { id: 'xp', base: 450, mul: 1.75, max: 20, color: '#c07bff', mat: 'steel', per: '+5%' }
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
  { id: 'loader', stage: 1, cost: {}, spd: 1, pow: 1, R: 1 },
  { id: 'dozer', stage: 2, cost: { coins: 15000, brick: 700, stone: 500 }, spd: 0.95, pow: 1.15, R: 1.05, blade: true, push: true },
  { id: 'crane', stage: 4, cost: { coins: 150000, stone: 3000, steel: 700 }, spd: 0.95, pow: 1.15, R: 1, ball: true },
  { id: 'drill', stage: 6, cost: { coins: 1500000, glass: 5000, steel: 3000 }, spd: 1.2, pow: 1.3, R: 0.95, drill: true, push: true }
];
function vehDef(id) { for (var k = 0; k < VEH.length; k++) if (VEH[k].id === id) return VEH[k]; return VEH[0]; }
var CREW_MAX_BASE = 8;
function crewMax() { return CREW_MAX_BASE + (gear().army ? 3 : 0); }
function bpMul() { return 1 + 0.03 * (S.bpTotal || 0); }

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
var driveTime = 0;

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
function P(id) { return (run && run.p[id]) || 0; }
var statCache = null, statT = -1;
function stat() {
  if (statCache && statT === now) return statCache;
  var V = vehDef(S.veh), G = gear(), k;
  statT = now;
  statCache = {
    R: (11 + 0.66 * lv('size')) * V.R * (1 + G.size) * (1 + 0.08 * P('size')) * (1 + Math.min(0.5, (run ? run.lvl - 1 : 0) * 0.015)) * (giantOn() ? 1.55 : 1),
    power: Math.pow(1.12, lv('power')) * V.pow * (1 + G.power) * (1 + 0.15 * P('power')) * (1 + 0.05 * perk('dmg')) * (giantOn() ? 1.5 : 1) * (rageOn() ? 1 + RAGE[ms('time') - 1] : 1) * (run ? 1 + 0.15 * run.hunt : 1),
    maxSpd: (150 + 7.5 * lv('speed')) * V.spd * (1 + G.speed) * (1 + 0.08 * P('engine')) * (nitroOn() ? 1.3 : 1),
    value: Math.pow(1.08, lv('value')) * bpMul() * (1 + G.value) * (1 + 0.15 * P('greed')) * (nitroOn() ? 1.3 : 1)
  };
  return statCache;
}
var HARD = 1.11, HARD2 = 1, LATE = 1.33, MATG = 1.165, ENDLESS = 1.235; // makes up for everything the garage now does; tuned with the bot runs
function stageCfg(s, wave) {
  var sizes = [[3, 2], [3, 3], [3, 3], [4, 3], [4, 3], [5, 3]];
  var sz = sizes[Math.min(s, 6) - 1];
  var mixes = [
    { shed: 0.25, house: 0.5, brick: 0.15, shop: 0.1, dens: 0.78, trees: 0.4 },
    { shed: 0.1, house: 0.4, brick: 0.3, shop: 0.2, dens: 0.82, trees: 0.35 },
    { house: 0.3, brick: 0.35, shop: 0.25, apt: 0.1, dens: 0.84, trees: 0.3 },
    { house: 0.2, brick: 0.3, shop: 0.25, apt: 0.25, dens: 0.86, trees: 0.3 },
    { house: 0.15, brick: 0.25, shop: 0.25, apt: 0.25, factory: 0.1, dens: 0.88, trees: 0.25 },
    { house: 0.12, brick: 0.2, shop: 0.2, apt: 0.23, factory: 0.25, dens: 0.88, trees: 0.2 },
    { house: 0.1, brick: 0.15, shop: 0.2, apt: 0.2, factory: 0.2, tower: 0.15, dens: 0.9, trees: 0.15 }
  ];
  return { nbx: sz[0], nby: sz[1], mix: mixes[Math.min(s, 7) - 1], boss: true, hpMul: 1.2 * Math.pow(1.72, Math.min(s - 1, 7)) * Math.pow(1.45, clamp(s - 8, 0, 4)) * Math.pow(LATE, clamp(s - 12, 0, 13)) * Math.pow(ENDLESS, Math.max(0, s - 25)) * Math.pow(1.36, clamp(s - 2, 0, 4)) * Math.pow(1.14, clamp(s - 6, 0, 2)) * Math.pow(HARD, clamp(s - 2, 0, 6)) * Math.pow(HARD2, clamp(s - 8, 0, 4)) * Math.pow(2.2, wave), valMul: 0.45 * Math.pow(1.4, Math.min(s - 1, 14)) * Math.pow(1.26, clamp(s - 15, 0, 15)) * Math.pow(1.53, Math.max(0, s - 30)) * Math.pow(1.1, wave) };
}
var LANDS = [{ id: 'townhall', top: '#e8d8b0' }, { id: 'bank', top: '#bfe3c0' }, { id: 'plant', top: '#d9b3a0' }, { id: 'stadium', top: '#b7c7ee' }, { id: 'castle', top: '#c9b8d8' }];
function landOf(s) { return LANDS[(s - 1) % LANDS.length]; }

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
  var top = isBoss ? landOf(run ? run.site : S.stage).top : gold ? '#ffd23f' : K.tops[Math.floor(r() * K.tops.length)];
  var b = {
    id: buildings.length, kind: kind, gold: gold, x: x, y: y, w: w, h: h, total: 0, alive: 0, collapsed: false, boss: !!isBoss, lm: isBoss ? landOf(run ? run.site : S.stage).id : null,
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
  // buildings near the start are softer: every run opens with something falling over
  var near = bossMul > 1 ? 1 : 0.45 / (1 + 0.14 * ((run ? run.site : S.stage) - 1)) + 0.55 * clamp((area.rows - cy) / (BH * 1.6) - 0.35, 0, 1);
  hp[i] = mhp[i] = MAT[m].hp * cfg.hpMul * bossMul * near;
  vari[i] = (cx * 7 + cy * 13 + (cx * cy) % 5) & 3;
  hitT[i] = -9; cool[i] = 0;
}

var curCfg = null;
function genStage(s, popIn, wave, seed) {
  curCfg = stageCfg(s, wave || 0);
  var cfg = curCfg;
  mat.fill(0); bid.fill(-1);
  buildings = []; boss = null; chunks.length = 0; queue.length = 0;
  area.cols = cfg.nbx * BW + ROAD; area.rows = cfg.nby * BH + ROAD;
  area.w = area.cols * CELL; area.h = area.rows * CELL;
  var r = mulberry(s * 9973 + 17 + (seed || 0) * 131);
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
  forCells(truck.x, truck.y, R, function (i) { if (mat[i]) { var b = bid[i]; if (b >= 0) { buildings[b].alive--; buildings[b].total--; stageTotal--; } mat[i] = 0; } });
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
  if (m === M_GLASS) SFX.fx('glass');
  gain(m, b, opts, clamp(hp[i] / mhp[i], 0, 1));
  var mult = curCfg.valMul * stat().value * (opts.bonus || 1) * gb * (1 + Math.min(combo, 100) * 0.005);
  var total = M.val * mult;
  mat[i] = 0;
  var n = chunks.length > 420 ? 1 : M.chunks;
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
  if (!opts.owner) { combo++; comboT = 1.6; if (combo > (S.st.combo || 0)) S.st.combo = combo; orderProgress('combo', combo, true); }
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
  for (var sl = 0; sl < (B.boss ? 26 : Math.min(9, 3 + B.total / 8)); sl++) {
    var sa = Math.random() * 6.283, sv = rand(40, 150);
    chunks.push({ x: cx + rand(-0.4, 0.4) * B.w * CELL, y: cy + rand(-0.4, 0.4) * B.h * CELL, z: B.H * rand(0.5, 1.2), vx: Math.cos(sa) * sv, vy: Math.sin(sa) * sv, vz: rand(150, 300), s: rand(8, B.boss ? 18 : 13), rot: rand(0, 6.28), vr: rand(-7, 7), c: B.top, c2: B.side, age: 0, delay: rand(0.8, 1.3), mag: false, val: 0, owner: null });
  }
  rings.push({ x: cx, y: cy, r: Math.max(B.w, B.h) * CELL * (B.boss ? 1.8 : 1.1), t: 0, dust: true });
  if (B.boss) slowmo = 0.9;
  heads.push({ x: cx, y: cy, z: B.H, t: 0, T: B.boss ? 1.8 : 0.9, mood: 'scream', s: B.boss ? 2 : 1, vx: rand(-25, 25), seed: B.seed, lm: B.lm });
  if (heads.length > 14) heads.shift();
  if (run) buildings.forEach(function (q) { if (!q.collapsed && !q.boss && Math.hypot(q.x + q.w / 2 - B.x - B.w / 2, q.y + q.h / 2 - B.y - B.h / 2) < 15) { q.panic = now + rand(0.9, 1.6); q.scareT = now + 1; } });
  jackpot(B, cx, cy, val); onCollapse(B, cx, cy);
  var big = B.boss ? 2 : Math.min(1.6, 0.6 + B.total / 40);
  trauma = B.boss ? 1 : Math.max(trauma, Math.min(0.62, trauma + 0.25 + B.total / 200));
  if (B.boss) freeze = 0.18; else if (freezeCool <= 0) { freeze = Math.max(freeze, 0.05); freezeCool = 0.5; }
  flash = Math.max(flash, B.boss ? 0.5 : 0.08);
  if (B.boss) SFX.fx('boss'); else SFX.collapse(big);
  SFX.fx('scream', B.boss ? 1.3 : near01(bdist(B)), voiceOf(B));
  vibrate(B.boss ? [60, 40, 120] : 35);
  // several buildings falling together share one number, so the screen stays readable
  var last = pops.filter(function (q) { return q.val && q.t < 0.45 && Math.hypot(q.x - cx, q.y - cy) < 150; })[0];
  if (last && !B.boss) { last.val += val; last.text = '+' + fmt(last.val); last.size = Math.min(30, last.size + 1.5); last.t = Math.min(last.t, 0.12); }
  else pops.push({ x: cx, y: cy - zh(B.H) - 6, val: val, text: '+' + fmt(val), c: '#ffd23f', size: B.boss ? 34 : 16 + Math.min(8, cnt / 7), t: 0, life: 1.1, vy: -26 });
  // shockwave: damage neighbours within 2 cells
  var shockAt = now + 0.12;
  queue.push({ shock: B, t: shockAt });
  if (B.boss) Platform.happyTime();
}

function shock(B) {
  var rr2 = gear().shock ? 4 : 2;
  if (gear().shock) { var sx0 = (B.x + B.w / 2) * CELL, sy0 = (B.y + B.h / 2) * CELL; rings.push({ x: sx0, y: sy0, r: Math.max(B.w, B.h) * CELL * 0.5 + 58, t: 0, c: '255,138,61' }, { x: sx0, y: sy0, r: Math.max(B.w, B.h) * CELL * 0.5 + 36, t: -0.07, c: '255,226,150' }); decal(sx0, sy0, 50, 'crack'); SFX.fx('stomp', 1.3, 0.8); }
  var x0 = Math.max(0, B.x - rr2), x1 = Math.min(area.cols - 1, B.x + B.w + rr2 - 1);
  var y0 = Math.max(0, B.y - rr2), y1 = Math.min(area.rows - 1, B.y + B.h + rr2 - 1);
  var p = stat().power * (gear().shock ? 2.5 : 1);
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
    var i = y * GW + x;
    if (!mat[i] || bid[i] === B.id) continue;
    var dmg = (B.boss ? 2.5 : 0.9) * p;
    hurt(i, dmg);
    if (hp[i] <= 0) {
      var cxx = x * CELL + 6, cyy = y * CELL + 6;
      breakCell(i, cxx - (B.x + B.w / 2) * CELL, cyy - (B.y + B.h / 2) * CELL, 0.8);
    }
  }
}

function vibrate(p) { try { if (navigator.vibrate && S.vib !== false) navigator.vibrate(p); } catch (e) {} }

// ---------- truck & collisions ----------
var input = { active: false, sx: 0, sy: 0, ox: 0, oy: 0, dx: 0, dy: 0, thr: 0, keys: {} };
var ball = { x: 0, y: 0, a: 0, on: false };
var crews = [];
var stamp = new Int32Array(N), stampN = 1;

var keyTime = 0;
function updateTruck(dt) {
  var st = stat();
  truck.R += (st.R - truck.R) * Math.min(1, dt * 6);
  var dirx = 0, diry = 0, thr = 0;
  if (input.thr > 0) { dirx = input.dx; diry = input.dy; thr = input.thr; }
  var kx = (input.keys.ArrowRight || input.keys.KeyD ? 1 : 0) - (input.keys.ArrowLeft || input.keys.KeyA ? 1 : 0);
  var ky = (input.keys.ArrowDown || input.keys.KeyS ? 1 : 0) - (input.keys.ArrowUp || input.keys.KeyW ? 1 : 0);
  if (kx || ky) { keyTime += dt; var kd = Math.hypot(kx, ky); dirx = kx / kd; diry = ky / kd; thr = 1; input.thr = 0; }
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
    if (e.spd < 0 && Math.abs(diff) > 0.7) e.spd = 0; // steering away ends the bounce at once
    var target = st.maxSpd * thr * align;
    e.spd += (target - e.spd) * Math.min(1, dt * (e.spd < 0 ? 6 : 3.2));
  } else e.spd *= Math.exp(-3.5 * dt);
  pushOut(e, dt);
  var dist = Math.abs(e.spd) * dt;
  var steps = Math.max(1, Math.ceil(dist / (CELL * 0.35)));
  for (var s = 0; s < steps; s++) {
    var mx = Math.cos(e.a) * e.spd * dt / steps, my = Math.sin(e.a) * e.spd * dt / steps;
    var nx = clamp(e.x + mx, e.R, area.w - e.R), ny = clamp(e.y + my, e.R, area.h - e.R);
    var res = collide(e, nx, ny, st, isPlayer);
    if (res.blocked) {
      // a wall met at an angle: slide along it instead of stopping
      var len = Math.hypot(mx, my) || 1, tryX = Math.abs(mx) / len > 0.35, tryY = Math.abs(my) / len > 0.35, sx = clamp(e.x + mx, e.R, area.w - e.R), sy = clamp(e.y + my, e.R, area.h - e.R), first = Math.abs(mx) > Math.abs(my), slid = false;
      for (var q = 0; q < 2 && !slid; q++) {
        if ((q === 0) === first) { if (tryX && !opposed(e, sx, e.y)) { e.x = sx; slid = true; } } else if (tryY && !opposed(e, e.x, sy)) { e.y = sy; slid = true; }
      }
      if (slid) { e.stuckT = 0; e.spd = Math.max(e.spd * (1 - 1.2 * dt / steps), Math.min(e.spd, st.maxSpd * 0.4)); if (isPlayer && res.damaged) trauma = Math.max(trauma, 0.12); continue; }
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

// The truck grows during a run and may end up overlapping a wall. A block stops us only if the move would bring
// it closer than the closest block already is, so sliding along a wall and backing out work every time.
function cellDist(i, x, y) { var cx = (i % GW) * CELL, cy = ((i / GW) | 0) * CELL; return Math.hypot(clamp(x, cx, cx + CELL) - x, clamp(y, cy, cy + CELL) - y); }
function solid(i) { return mat[i] && spawnT[i] <= now; }
function clearance(e) { var m = e.R * 0.92; forCells(e.x, e.y, m, function (i) { if (solid(i)) m = Math.min(m, cellDist(i, e.x, e.y)); }); return m; }
function opposed(e, nx, ny) {
  var hit = false, c = clearance(e) - 1e-3;
  forCells(nx, ny, e.R * 0.92, function (i) { if (!hit && solid(i) && cellDist(i, nx, ny) < c) hit = true; });
  return hit;
}
// overlapping after a growth spurt: ease out of the wall
function pushOut(e, dt) {
  var R = e.R * 0.92, px = 0, py = 0;
  forCells(e.x, e.y, R - 0.6, function (i) {
    if (!solid(i)) return; var cx = (i % GW) * CELL, cy = ((i / GW) | 0) * CELL, dx = e.x - clamp(e.x, cx, cx + CELL), dy = e.y - clamp(e.y, cy, cy + CELL), d = Math.hypot(dx, dy);
    if (d < 0.01) { dx = e.x - cx - CELL / 2; dy = e.y - cy - CELL / 2; d = Math.hypot(dx, dy) || 1; }
    px += dx / d * (R - d); py += dy / d * (R - d);
  });
  var l = Math.hypot(px, py); if (l < 0.3) return;
  var m = Math.min(110 * dt, l), nx = clamp(e.x + px / l * m, e.R, area.w - e.R), ny = clamp(e.y + py / l * m, e.R, area.h - e.R);
  if (!opposed(e, nx, ny)) { e.x = nx; e.y = ny; } else if (!opposed(e, nx, e.y)) e.x = nx; else if (!opposed(e, e.x, ny)) e.y = ny;
}
// ramming and the crew keep up with the weapons as the run goes on
function grown(k) { return run ? 1 + k * (run.lvl - 1) : 1; }
function collide(e, nx, ny, st, isPlayer) {
  var hits = gatherHits(e, nx, ny, isPlayer);
  if (!hits.length) return { blocked: false };
  SRC = isPlayer ? 'ram' : 'crew';
  var V = vehDef(isPlayer ? S.veh : 'loader');
  var spdF = clamp(Math.abs(e.spd) / st.maxSpd, 0, 1);
  var dmg = st.power * (0.35 + 0.65 * spdF) * (isPlayer ? 1 + 0.06 * lv('size') + 2 * gear().size : 1) * grown(isPlayer ? 0.45 : 0.3);
  var broke = 0, slow = 0, damaged = false, hardest = 0;
  var ddx = Math.cos(e.a), ddy = Math.sin(e.a);
  for (var k = 0; k < hits.length; k++) {
    var i = hits[k];
    if (cool[i] > now) continue;
    cool[i] = now + (V.drill ? 0.1 : 0.16);
    var M0 = MAT[mat[i]], hb = isPlayer && run && bid[i] >= 0 ? buildings[bid[i]] : null;
    if (hb && !hb.boss) {
      if (gear().goldrush && !hb.gold && !hb.touched) { hb.touched = true; if (Math.random() < 0.09) turnGold(hb); }
      if (nitroOn() && (hb.kind === 'shed' || hb.kind === 'house')) hurt(i, hp[i] + 1); // on fire: straight through the small ones
    }
    if (hp[i] > 0) hurt(i, dmg * (V.drill ? 1 + 2.5 * M0.hard : 1) * (gear().crusher && M0.hard >= 0.7 ? 1.5 : 1));
    if (hp[i] <= 0) {
      breakCell(i, ddx, ddy, 0.7 + spdF * 0.6, isPlayer ? null : { owner: e });
      broke++; slow += 0.02 + M0.hard * 0.06; hardest = Math.max(hardest, M0.hard);
    } else {
      damaged = true; if (isPlayer && M0.hard >= 1) SFX.fx('steel');
      if (isPlayer) for (var sk = 0; sk < 3; sk++) dusts.push({ x: nx + ddx * e.R + rand(-5, 5), y: ny + ddy * e.R + rand(-5, 5) - 6, r: rand(1.5, 3), vr: 6, life: 0.22, t: 0, c: M0.hard > 0.7 ? 'rgba(255,210,90,' : 'rgba(250,240,220,' });
    }
  }
  if (broke && isPlayer) { hitFx(broke, hardest, ddx, ddy); if (run) ramSkills(broke, ddx, ddy); }
  if (!isPlayer) SRC = 'ram';
  var blocked = false, clear = clearance(e) - 1e-3;
  for (var j = 0; j < hits.length && !blocked; j++) {
    var h = hits[j]; if (!mat[h]) continue;
    if (cellDist(h, nx, ny) < e.R * 0.92) blocked = cellDist(h, nx, ny) < clear;
    else blocked = cellDist(h, nx, ny) < cellDist(h, e.x, e.y) - 1e-6; // touched by the wide blade only
  }
  return { blocked: blocked, damaged: damaged, broke: broke, slow: slow };
}

function hitFx(broke, hardest, ddx, ddy) {
  SFX.crunch(hardest, broke > 3);
  if (freezeCool <= 0) { freeze = Math.max(freeze, Math.min(0.05, 0.016 + broke * 0.006 + hardest * 0.014)); freezeCool = 0.3; }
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
    hurt(i, st.power * 1.25 * grown(0.45));
    if (hp[i] <= 0) { breakCell(i, vx / vl, vy / vl, 1.2); broke++; hardest = Math.max(hardest, M0.hard); }
  });
  if (broke) { hitFx(broke, hardest, vx / vl * 0.5, vy / vl * 0.5); if (run) ramSkills(broke, vx / vl, vy / vl, ball); }
}

// auto wrecking crew: small trucks that find the nearest block and ram it
function crewStat(st) { var g = gear(); return { R: 7 + Math.min(5, lv('size') * 0.25), power: st.power * 4 * (g.army ? 3 : 1) * (1 + 0.2 * perk('crew')), maxSpd: st.maxSpd * 0.75 }; }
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
  var v = c.val;
  S.coins += v; S.st.earned = (S.st.earned || 0) + v; if (run) run.coins += v;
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
  if (progress() >= 0.85 && (!boss || boss.collapsed)) {
    stageState = 'clearing';
    var maxT = now;
    for (var i = 0; i < N; i++) {
      if (!mat[i]) continue;
      var cx = (i % GW) * CELL + 6, cy = ((i / GW) | 0) * CELL + 6;
      var t0 = now + 0.2 + Math.hypot(cx - truck.x, cy - truck.y) * 0.0012;
      queue.push({ i: i, t: t0, cx: truck.x, cy: truck.y, bonus: 1, sweep: true });
      maxT = Math.max(maxT, t0);
    }
    stageTimer = maxT + 0.9;
    SFX.fanfare();
    bump('stages', 1); orderProgress('stages', 1);
    run.cleared = true;
    banner(t('r_clear'), t('r_clear_sub', { n: waveTime(run.wave) }));
  }
}
function waveTime(w) { return Math.max(2, 9 - w * 2); }
function nextStage() {
  run.time += waveTime(run.wave); run.wave++;
  genStage(run.site, true, run.wave, S.st.runs || 0);
  clearAroundTruck(); markRunners();
  crews.forEach(function (e) { e.x = truck.x + rand(-15, 15); e.y = truck.y + rand(-15, 15); e.tgt = null; });
  stageState = 'play';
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
  var viewH = 215 + truck.R * 5;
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
  if (!Art.ready) ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(sc, 0, 0, sc * VK, (CW / 2 - cam.x * cam.scale + shakeX) * DPR, (CH / 2 - cam.y * VK * cam.scale + shakeY) * DPR);
  var vw = CW / cam.scale, vh = CH / cam.scale / VK;
  var x0 = cam.x - vw / 2 - 30, x1 = cam.x + vw / 2 + 30, y0 = cam.y - vh / 2 - 40, y1 = cam.y + vh / 2 + 40;

  drawGround(x0, y0, x1, y1); drawDecals();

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

  var ents = [truck].concat(crews, runners).map(function (e) { return { e: e, row: Math.floor((e.y + (e.b ? e.z * 4 : e.R * 0.3)) / CELL) }; }).sort(function (a, b) { return a.row - b.row; });
  var ei = 0;
  function drawE(o) { if (o.e === truck) { drawTruck(); drawBall(); } else if (o.e.b) drawRunner(o.e); else drawEnt(o.e, 'loader', 0, true); }
  for (r = r0; r <= r1; r++) {
    while (ei < ents.length && r > ents[ei].row) drawE(ents[ei++]);
    var lastB = -1;
    for (c = c0; c <= c1; c++) {
      i = r * GW + c;
      if (!mat[i]) continue;
      if (Art.ready && bid[i] >= 0) { if (bid[i] !== lastB) { lastB = bid[i]; drawStrip(buildings[lastB], r); } }
      else drawCell(i, c, r);
    }
    if (run || stageState === 'home') faceRow(r);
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
    if (Art.ready) { if (gold > 0.5) Art.prop(ctx, 2, -s2 * 0.8, -s2 * 0.8, s2 * 1.6, s2 * 1.6); else ctx.drawImage(Art.cube(ch.c), -s2 * 0.72, -s2 * 0.72, s2 * 1.44, s2 * 1.44); continue; }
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
  ctx.globalAlpha = Art.ready ? 0.6 : 0.32; drawTruck(); drawBall(); ctx.globalAlpha = 1;

  // popups (screen space, so text is not squashed)
  ctx.setTransform(DPR, 0, 0, DPR, shakeX * DPR, shakeY * DPR);
  drawFx(); drawSparks();
  // the player's own truck always stays readable on top of the fireworks
  if (run && (booms.length > 2 || twisters.length || giantOn() || rageOn())) { ctx.save(); ctx.setTransform(sc, 0, 0, sc * VK, (CW / 2 - cam.x * cam.scale + shakeX) * DPR, (CH / 2 - cam.y * VK * cam.scale + shakeY) * DPR); drawEnt(truck, S.veh, tier(), false); ctx.restore(); }
  if (run) drawHeads();
  drawLoot();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  var ps0 = Math.max(1.1, cam.scale * 1.15);
  for (k = 0; k < pops.length; k++) {
    var p = pops[k], pa = p.t < 0.1 ? p.t / 0.1 : 1 - Math.max(0, (p.t - p.life * 0.6) / (p.life * 0.4));
    var ps = p.size * ps0 * (p.t < 0.12 ? 0.6 + p.t / 0.12 * 0.6 : 1.2 - Math.min(0.2, (p.t - 0.12) * 0.8));
    var pp = worldToScreen(p.x, p.y);
    ctx.globalAlpha = clamp(pa, 0, 1);
    ctx.font = Math.round(ps) + 'px "Lilita One", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.lineWidth = ps * 0.22; ctx.strokeStyle = '#1d2333';
    ctx.strokeText(p.text, pp.x, pp.y); ctx.fillStyle = p.c; ctx.fillText(p.text, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,250,230,' + (flash * 0.6).toFixed(3) + ')'; ctx.fillRect(0, 0, CW, CH); }
  drawGuide();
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
  if (Art.ready) return artGround(x0, y0, x1, y1);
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

// ---------- drawn art: buildings are cached one row of cubes at a time and only redrawn when that row changes ----------
function drawStrip(b, r) {
  var mid = r * GW + b.x + (b.w >> 1), sp = spawnK(mid); if (sp <= 0) return;
  var sig = 7, hit = -9, x, i, H = zh(b.H), row = r - b.y;
  for (x = b.x; x < b.x + b.w; x++) {
    i = r * GW + x; var on = mat[i] && bid[i] === b.id;
    if (on && hitT[i] > hit) hit = hitT[i];
    sig = (sig * 31 + (on ? mat[i] + (mat[i + GW] && bid[i + GW] === b.id ? 8 : 0) + (mat[i - GW] && bid[i - GW] === b.id ? 16 : 0) + (Math.ceil((1 - hp[i] / mhp[i]) * 3) << 5) : 1)) | 0;
  }
  var st = b.strips || (b.strips = []), s = st[row];
  if (!s) { var q = ctx.getTransform().a > 3.3 ? 4 : 3; s = st[row] = { q: q, c: Art.canvas(Math.ceil(b.w * CELL * q), Math.ceil((CELL + H) * q * VK)), sig: 0 }; }
  if (s.sig !== sig) { s.sig = sig; paintStrip(b, r, s.c, H, s.q); }
  var j = now - hit < 0.14 ? (1 - (now - hit) / 0.14) * 1.6 : 0, drop = sp === 1 ? 0 : clamp(1 - (now - spawnT[mid]) / 0.35, 0, 1);
  ctx.drawImage(s.c, b.x * CELL + (Math.random() - 0.5) * j * 2, r * CELL - H - drop * drop * 30 + (Math.random() - 0.5) * j, b.w * CELL, CELL + H);
}
function paintStrip(b, r, c, H, SR) {
  var g = c.getContext('2d'), n = Math.max(2, Math.round(H * VK / CELL)), fh = H / n, INK = Art.INK;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(SR, 0, 0, SR * VK, 0, 0);
  for (var x = b.x; x < b.x + b.w; x++) {
    var i = r * GW + x; if (!mat[i] || bid[i] !== b.id) continue;
    var X = (x - b.x) * CELL, m = mat[i], k = Art.skin(b, m === M_GLASS ? 'glass' : m === M_STEEL ? 'steel' : '', vari[i], shade);
    var L = mat[i - 1] && bid[i - 1] === b.id && x > b.x, R = mat[i + 1] && bid[i + 1] === b.id && x < b.x + b.w - 1, U = mat[i - GW] && bid[i - GW] === b.id, D = mat[i + GW] && bid[i + GW] === b.id;
    g.drawImage(k.top, X, 0, CELL + 0.1, CELL);
    if (!D) {
      for (var f = 0; f < n; f++) g.drawImage(f > 0 && (n > 3 || (x - b.x) % 2 === 1) ? k.win : k.wall, X, CELL + f * fh, CELL + 0.1, fh + 0.2);
      var sh = g.createLinearGradient(0, CELL, 0, CELL + H); sh.addColorStop(0, 'rgba(20,24,50,0.30)'); sh.addColorStop(0.16, 'rgba(20,24,50,0.04)'); sh.addColorStop(1, 'rgba(20,24,50,0.22)'); g.fillStyle = sh; g.fillRect(X, CELL, CELL, H);
      g.fillStyle = INK; g.fillRect(X, CELL + H - 1.5, CELL, 1.5); g.fillRect(X, CELL - 0.7, CELL, 1.2);
    }
    g.fillStyle = INK; var hh = CELL + (D ? 0 : H);
    if (!L) g.fillRect(X, 0, 1, hh); if (!R) g.fillRect(X + CELL - 1, 0, 1, hh); if (!U) g.fillRect(X, 0, CELL, 1.5);
    var dm = 1 - hp[i] / mhp[i];
    if (dm > 0.02) {
      var h1 = (i * 2654435761) >>> 0; g.strokeStyle = 'rgba(29,22,40,' + (0.5 + dm * 0.4).toFixed(2) + ')'; g.lineWidth = 0.9 + dm * 0.7; g.beginPath();
      g.moveTo(X + (h1 % 9) + 1, 1); g.lineTo(X + 4 + ((h1 >> 3) % 4), 6); g.lineTo(X + ((h1 >> 6) % 9) + 1, CELL);
      if (!D) { g.lineTo(X + 3 + ((h1 >> 8) % 6), CELL + H * 0.35); g.lineTo(X + 2 + ((h1 >> 10) % 8), CELL + H * (0.45 + dm * 0.5)); }
      if (dm > 0.45) { g.moveTo(X + 1, 4 + ((h1 >> 9) % 5)); g.lineTo(X + 6, 6); g.lineTo(X + CELL - 1, 3 + ((h1 >> 12) % 6)); }
      g.stroke();
    }
  }
}
function runnerBody(r) {
  var b = r.b, cols = Math.max(2, Math.round(r.w / CELL)), rows = Math.max(2, Math.round(r.d / CELL)), fl = Math.max(2, Math.round(r.H * ZB / CELL)), U = 40, c = Art.canvas(cols * U, Math.round((rows * VK + fl) * U)), g = c.getContext('2d'), k = Art.skin(b, '', 0, shade), top = rows * U * VK;
  for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) g.drawImage(k.top, x * U, y * U * VK, U, U * VK);
  for (y = 0; y < fl; y++) for (x = 0; x < cols; x++) g.drawImage(y > 0 && (x === 0 || x === cols - 1) ? k.win : k.wall, x * U, top + y * U, U, U);
  g.fillStyle = 'rgba(20,24,50,0.25)'; g.fillRect(0, top, c.width, 5); g.strokeStyle = Art.INK; g.lineWidth = 6; g.strokeRect(3, 3, c.width - 6, c.height - 6); g.lineWidth = 3; g.beginPath(); g.moveTo(0, top); g.lineTo(c.width, top); g.stroke();
  return c;
}
// the whole district's ground is painted once and then only blitted; wrecked lots are stamped on as they fall
var gnd = null;
function artGround(x0, y0, x1, y1) {
  var P = 48;
  if (!gnd || gnd.of !== buildings) {
    var q = Math.min(2.7, Math.sqrt(6.5e6 / ((area.w + P * 2) * (area.h + P * 2) * VK))), old = gnd && gnd.c;
    gnd = { of: buildings, q: q, c: old || Art.canvas(1, 1), done: {} };
    gnd.c.width = Math.ceil((area.w + P * 2) * q); gnd.c.height = Math.ceil((area.h + P * 2) * q * VK);
    paintGround(gnd.c.getContext('2d'), q, P);
  }
  for (var k = 0; k < buildings.length; k++) {
    var b = buildings[k]; if (!b.collapsed || gnd.done[k]) continue;
    gnd.done[k] = 1; var g = gnd.c.getContext('2d'), keep = ctx; ctx = g;
    rr(b.x * CELL + 2, b.y * CELL + 2, b.w * CELL - 4, b.h * CELL - 4, 6); Art.fill(g, 3, 96); g.fill(); g.strokeStyle = 'rgba(70,35,15,0.5)'; g.lineWidth = 1.2; g.stroke(); ctx = keep;
    var rs = Math.min(b.w, b.h * 1.4) * CELL * (b.boss ? 0.5 : 0.62), rx = (b.x + b.w * (0.35 + (k * 7 % 4) * 0.1)) * CELL, ry = (b.y + b.h * 0.5) * CELL; g.drawImage(Art.im.cracks, 480, 0, 160, 160, rx - rs / 2, ry - rs / 2 / VK, rs, rs / VK);
  }
  if (x0 < -P || y0 < -P || x1 > area.w + P || y1 > area.h + P) { // open grass beyond the district, only the strips in view
    Art.fill(ctx, 0, 96); var X0 = x0 - 40, X1 = x1 + 40, Y0 = y0 - 40, Y1 = y1 + 40, L = -P + 1, T = -P + 1, R = area.w + P - 1, B = area.h + P - 1;
    for (var pass = 0; pass < 2; pass++) {
      if (Y0 < T) ctx.fillRect(X0, Y0, X1 - X0, T - Y0);
      if (Y1 > B) ctx.fillRect(X0, B, X1 - X0, Y1 - B);
      if (X0 < L) ctx.fillRect(X0, T, L - X0, B - T);
      if (X1 > R) ctx.fillRect(R, T, X1 - R, B - T);
      ctx.fillStyle = 'rgba(16,70,20,0.28)';
    }
  }
  var sx = Math.max(0, x0 + P - 4), sy = Math.max(0, y0 + P - 4), ex = Math.min(area.w + P * 2, x1 + P + 4), ey = Math.min(area.h + P * 2, y1 + P + 4), z = gnd.q;
  if (ex > sx && ey > sy) ctx.drawImage(gnd.c, sx * z, sy * z * VK, (ex - sx) * z, (ey - sy) * z * VK, sx - P, sy - P, ex - sx, ey - sy);
}
function paintGround(g, q, P) {
  var keep = ctx; ctx = g; g.setTransform(q, 0, 0, q * VK, P * q, P * q * VK);
  Art.fill(g, 0, 96); g.fillRect(-P, -P, area.w + P * 2, area.h + P * 2); g.fillStyle = 'rgba(16,70,20,0.28)'; g.fillRect(-P, -P, area.w + P * 2, area.h + P * 2);
  Art.fill(g, 1, 110); g.fillRect(0, 0, area.w, area.h);
  for (var by = 0; by < curCfg.nby; by++) for (var bx = 0; bx < curCfg.nbx; bx++) {
    var x = (bx * BW + ROAD) * CELL, y = (by * BH + ROAD) * CELL, w = (BW - ROAD) * CELL, h = (BH - ROAD) * CELL;
    rr(x, y, w, h, 11); Art.fill(g, 2, 48); g.fill(); g.strokeStyle = Art.INK; g.lineWidth = 1.4; g.stroke();
    rr(x + 6, y + 7, w - 12, h - 14, 7); Art.fill(g, 0, 96); g.fill(); g.strokeStyle = 'rgba(29,35,51,0.55)'; g.lineWidth = 1; g.stroke();
  }
  g.fillStyle = '#ffd21f';
  for (bx = 0; bx <= curCfg.nbx; bx++) for (var yy = 0; yy < area.h; yy += 26) g.fillRect(bx * BW * CELL + ROAD * CELL / 2 - 1.5, yy, 3, 13);
  for (by = 0; by <= curCfg.nby; by++) for (var xx = 0; xx < area.w; xx += 26) g.fillRect(xx, by * BH * CELL + ROAD * CELL / 2 - 2, 13, 3.6);
  g.strokeStyle = Art.INK; g.lineWidth = 2; g.strokeRect(0, 0, area.w, area.h); ctx = keep;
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
  if (m === M_TREE && Art.ready) {
    var bush = (c * 5 + r * 3) % 4 === 0, tw = (bush ? 17 : 24) * sp;
    ctx.fillStyle = 'rgba(20,40,20,0.25)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 9, tw * 0.36, tw * 0.22, 0, 0, 6.283); ctx.fill();
    Art.prop(ctx, bush ? 1 : 0, x + 6 - tw / 2, y + 11 - tw / VK, tw, tw / VK);
    return;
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

var TIERS = [8, 40, 100]; // garage levels in total that turn the truck into its next, meaner body
function tier() { var s = 0; for (var k in S.lv) s += S.lv[k]; return s >= TIERS[2] ? 3 : s >= TIERS[1] ? 2 : s >= TIERS[0] ? 1 : 0; }
function lvSum() { var s = 0; for (var k in S.lv) s += S.lv[k]; return s; }

function drawTruck() { truckGlow(truck, false); drawEnt(truck, S.veh, tier(), false); truckGlow(truck, true); }

function drawEnt(e, type, T, isCrew) {
  var R = e.R;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = 'rgba(20,30,20,0.3)';
  ctx.beginPath(); ctx.ellipse(R * 0.25, R * 0.3, R * 1.25, R * 0.95, 0, 0, 6.283); ctx.fill();
  if (Art.ready) {
    ctx.restore(); toScreen();
    var ts = worldToScreen(e.x, e.y), sq = isCrew ? 0 : e.squash, gu = isCrew ? 0 : e.gulp;
    Art.vehicle(ctx, isCrew ? 'crew' : type, T, ts.x, ts.y, R * cam.scale, e.a, now, 1 + sq * 0.08 + gu * 0.05, 1 - sq * 0.12 + gu * 0.05, isCrew ? null : partsOn());
    toWorld(); return;
  }
  var lift = R * 0.55 / VK;
  ctx.save(); ctx.translate(0, -lift * 0.35); ctx.rotate(e.a); ctx.fillStyle = '#2a2622'; ctx.fillRect(-R, -R * 0.75, R * 1.9, R * 1.5); ctx.restore();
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
  var bt = Art.ready ? 1.15 : 0.25; ctx.beginPath(); ctx.moveTo(truck.x + Math.cos(truck.a) * truck.R * bt, truck.y - truck.R * (Art.ready ? 1.55 : 0.85) / VK + Math.sin(truck.a) * truck.R * bt); ctx.lineTo(ball.x, by); ctx.stroke(); ctx.setLineDash([]);
  if (Art.ready) { toScreen(); var bp = worldToScreen(ball.x, by); Art.ball(ctx, bp.x, bp.y, rb * cam.scale); toWorld(); return; }
  ctx.fillStyle = '#2f3440'; ctx.beginPath(); ctx.ellipse(ball.x, by, rb, rb / VK, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#5b6273'; ctx.beginPath(); ctx.ellipse(ball.x - rb * 0.3, by - rb * 0.3 / VK, rb * 0.45, rb * 0.45 / VK, 0, 0, 6.283); ctx.fill();
}

// small vehicle portrait for the garage
function vehPreview(type) {
  var c = document.createElement('canvas'); c.width = 160; c.height = 120;
  var save = ctx; ctx = c.getContext('2d');
  if (Art.ready) { Art.vehicle(ctx, type, 0, 76, 70, 34, Math.PI / 4, 0, 1, 1, null); ctx = save; try { return c.toDataURL(); } catch (e) { return ''; } }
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
  if (!run || paused() || pcKeys()) { handEl.hidden = true; return; }
  if (!S.tutDrive) {
    var ts = worldToScreen(truck.x, truck.y);
    var tgt = nearestBuilding();
    var tx = tgt ? worldToScreen(tgt[0], tgt[1]) : { x: ts.x + 120, y: ts.y };
    var ph = (now * 0.7) % 1;
    var k = clamp((ph - 0.15) / 0.6, 0, 1); k = k * k * (3 - 2 * k);
    hx = ts.x + (tx.x - ts.x) * k * 0.8; hy = ts.y + (tx.y - ts.y) * k * 0.8;
    press = ph > 0.1 && ph < 0.85;
    if (press) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 4; ctx.setLineDash([2, 8]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ts.x, ts.y); ctx.lineTo(hx, hy); ctx.stroke(); ctx.setLineDash([]); }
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

// ---------- shared UI helpers ----------
var $ = function (id) { return document.getElementById(id); };
var run = null;            // the current run, null while in the yard
var cashBump = 0, bannerTimer = null;
function banner(main, sub) {
  var el = $('banner');
  el.textContent = main;
  if (sub) { var s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  el.classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { el.classList.remove('on'); }, 1700);
}
function setMuteIcon() { $('mute').innerHTML = SFX.isMuted() ? ICONS.soundOff : ICONS.soundOn; $('music').innerHTML = SFX.isMusicOn() ? ICONS.musicOn : ICONS.musicOff; }
function langPicker() { return '<label class="lng">' + svg('<circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" fill="none" stroke="#fff" stroke-width="1.6"/>') + '<select aria-label="' + t('r_lang') + '">' + Object.keys(LANGS).map(function (l) { return '<option value="' + l + '"' + (l === LANG ? ' selected' : '') + '>' + LANGS[l] + '</option>'; }).join('') + '</select></label>'; }
function bindLang(root, redraw) { var s = root.querySelector('.lng select'); if (s) s.onchange = function () { setLang(s.value); keyHint.querySelector('b').textContent = t('k_or'); redraw(); }; }
function pct(v) { return Math.round(v * 100); }
function svg(body) { return '<svg viewBox="0 0 24 24">' + body + '</svg>'; }

// ---------- materials: what buildings are made of is what they pay out ----------
var MATS = ['wood', 'brick', 'glass', 'stone', 'steel'];
var MATCOL = { wood: '#e0b25c', brick: '#d8503a', glass: '#8fe0ff', stone: '#aeb8c6', steel: '#7288ad' };
var MATOF = []; MATOF[M_WOOD] = 'wood'; MATOF[M_BRICK] = 'brick'; MATOF[M_GLASS] = 'glass'; MATOF[M_CONC] = 'stone'; MATOF[M_STEEL] = 'steel'; MATOF[M_TREE] = 'wood';
var XPOF = []; XPOF[M_WOOD] = 1; XPOF[M_BRICK] = 1.5; XPOF[M_GLASS] = 1.2; XPOF[M_CONC] = 2.2; XPOF[M_STEEL] = 4; XPOF[M_TREE] = 0.4; XPOF[M_FENCE] = 0.1;
MATS.forEach(function (m) {
  ICONS[m] = svg('<path d="M3 8l9-5 9 5v9l-9 5-9-5z" fill="' + MATCOL[m] + '" stroke="#10162a" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 8l9 5 9-5M12 13v9" fill="none" stroke="#10162a" stroke-width="1.4" opacity=".55"/>');
});
ICONS.coins = ICONS.coin; ICONS.gems = ICONS.gem;
ICONS.time = svg('<circle cx="12" cy="13" r="8.5" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M12 8v5l3.5 2M9 2h6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/>');
ICONS.xp = svg('<path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.800 21l1.400-7L2 9.300l7-.8z" fill="#fff"/>');
var MATQ = { wood: 1.4, brick: 1, glass: 1.5, stone: 0.9, steel: 1.8 };
// fewer wooden houses and more steel on later sites: keep all five materials worth about the same
function scarce(id) { var s = Math.max(0, run.site - 6); return id === 'wood' ? 1 + Math.min(1.6, 0.09 * s) : id === 'glass' ? 1 + Math.min(0.5, 0.05 * s) : id === 'steel' ? 1 / (1 + Math.min(1.2, 0.07 * s)) : 1; }
function matYield() { return Math.pow(1.1, run.site - 1) * Math.pow(1.05, run.wave) * (1 + 0.1 * fac('smelter')) * (1 + 0.15 * P('greed')) * (run.boost.scrap ? 2 : 1); }
// hitting a wall already pays part of its experience, so tough blocks never feel like wasted time
function hurt(i, dmg) {
  if (run && bid[i] >= 0 && hp[i] > 0) addXp((XPOF[mat[i]] || 0) * 0.5 * Math.min(dmg, hp[i]) / mhp[i]);
  if (run && run.by && hp[i] > 0) run.by[SRC] = (run.by[SRC] || 0) + Math.min(dmg, hp[i]);
  hp[i] -= dmg; hitT[i] = now;
  if (bid[i] >= 0) buildings[bid[i]].hitAt = now;
}
function gain(m, b, opts, left) {
  if (!run) return;
  var id = MATOF[m];
  if (id) {
    var q = matYield() * (m === M_TREE ? 0.5 : MATQ[id]) * scarce(id) * (opts.rich ? 2 : 1) * (b >= 0 && buildings[b].gold ? 2 : 1);
    S.mats[id] = (S.mats[id] || 0) + q; run.mats[id] = (run.mats[id] || 0) + q;
    S.st.mats = (S.st.mats || 0) + q;
  }
  if (b >= 0) run.blocks++;
  addXp((XPOF[m] || 0) * (0.5 + 0.5 * left));
}
function addXp(x) {
  run.xp += x * Math.pow(1.22, Math.min(run.site - 1, 24)) * (1 + 0.12 * P('xp')) * (1 + 0.05 * lv('xp'));
  run.xp = Math.min(run.xp, run.need * 1.5); // nothing piles up behind the pacing below
}
// Like other survivors-style games every level takes longer than the one before, whatever the site or the garage:
// a level needs its experience AND this many seconds since the last one.
function lvlGap(l) { return (5 + 0.3 * l) / (1 + 0.02 * lv('xp') + 0.08 * P('xp')); }
function tryLevel() {
  if (run.xp < run.need || (run.t || 0) < run.lvAt) return;
  run.xp -= run.need; run.lvl++; run.need = xpNeed(run.lvl); run.picks++; run.lvAt = run.t + lvlGap(run.lvl);
  if (run.extra > 0) { run.extra--; run.picks++; } // bonus picks bought for the start arrive with the first levels
}
function xpNeed(l) { return 20 + 10 * Math.pow(l - 1, 1.5) + 0.35 * Math.pow(l - 1, 2.7); }

// --- one price format for everything: { coins, gems, bp, wood, brick, ... }
function have(k) { return k === 'coins' ? S.coins : k === 'gems' ? S.gems : k === 'bp' ? S.bp : (S.mats[k] || 0); }
function can(c) { for (var k in c) if (Math.floor(have(k)) < c[k]) return false; return true; }
function pay(c) {
  if (!can(c)) { SFX.thud(); return false; }
  for (var k in c) { if (k === 'coins') S.coins -= c[k]; else if (k === 'gems') S.gems -= c[k]; else if (k === 'bp') S.bp -= c[k]; else S.mats[k] -= c[k]; }
  bump('spent', 1);
  return true;
}
function price(c) {
  var h = '';
  for (var k in c) h += '<span class="pr' + (Math.floor(have(k)) >= c[k] ? '' : ' no') + '">' + ICONS[k] + fmt(c[k]) + '</span>';
  return h || t('r_free');
}
function scaleCost(c, m) { var o = {}; for (var k in c) o[k] = Math.max(1, Math.round(c[k] * m)); return o; }

// ---------- weapons, passives, evolutions ----------
var WEP = [
  { id: 'rocket', col: '#ff6a3d', evo: 'area', cost: null, mats: ['wood', 'brick'], ic: '<path d="M14 3c4-1 7 0 7 0s1 3 0 7l-8 8-7-7z" fill="#fff"/><path d="M6 11l-4 1 3-5 5-1zM13 18l-1 4 5-3 1-5zM3 21l4-4" fill="#fff" stroke="#fff" stroke-width="1.5"/>' },
  { id: 'saw', col: '#9fb0c8', evo: 'size', cost: null, mats: ['wood', 'steel'], ic: '<path d="M12 1l2 4 4-2 0 5 5 1-3 3 3 4-5 1 0 5-4-2-2 4-2-4-4 2 0-5-5-1 3-4-3-3 5-1 0-5 4 2z" fill="#fff"/><circle cx="12" cy="12" r="3.2" fill="#1d2333"/>' },
  { id: 'quake', col: '#c98b4e', evo: 'power', cost: null, mats: ['brick', 'stone'], ic: '<path d="M7 2h10v8H7zM11 10h2v5h-2z" fill="#fff"/><path d="M2 18h5l2-3 3 6 3-6 2 3h5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>' },
  { id: 'tnt', col: '#e23b3b', evo: 'crit', cost: null, mats: ['wood', 'stone'], ic: '<rect x="3" y="9" width="5" height="12" rx="1" fill="#fff"/><rect x="9.500" y="9" width="5" height="12" rx="1" fill="#fff"/><rect x="16" y="9" width="5" height="12" rx="1" fill="#fff"/><path d="M12 9c0-4 2-6 6-6" fill="none" stroke="#fff" stroke-width="2"/>' },
  { id: 'zap', col: '#ffd23f', evo: 'xp', stage: 2, cost: { coins: 9000, brick: 500, glass: 200 }, mats: ['glass', 'brick'], ic: '<path d="M14 1L4 14h6l-2 9 11-14h-7z" fill="#fff"/>' },
  { id: 'drone', col: '#5ee07a', evo: 'greed', stage: 3, cost: { coins: 30000, wood: 1500, glass: 600 }, mats: ['glass', 'wood'], ic: '<rect x="8" y="9" width="8" height="6" rx="2" fill="#fff"/><path d="M8 10L4 7M16 10l4-3M8 14l-4 3M16 14l4 3" stroke="#fff" stroke-width="2"/><circle cx="4" cy="6" r="2.500" fill="#fff"/><circle cx="20" cy="6" r="2.500" fill="#fff"/><circle cx="4" cy="18" r="2.500" fill="#fff"/><circle cx="20" cy="18" r="2.500" fill="#fff"/>' },
  { id: 'laser', col: '#ff4dd2', evo: 'haste', stage: 4, cost: { coins: 110000, glass: 1500, steel: 500 }, mats: ['glass', 'steel'], ic: '<path d="M2 20L20 2l2 2L4 22z" fill="#fff"/><circle cx="19" cy="5" r="4" fill="#fff"/>' },
  { id: 'twister', col: '#7fd0e8', evo: 'engine', stage: 5, cost: { coins: 350000, stone: 4500, steel: 1200 }, mats: ['stone', 'steel'], ic: '<path d="M3 4h18M5 8h14M7 12h11M9 16h6M11 20h3" stroke="#fff" stroke-width="2.800" stroke-linecap="round"/>' }
];
var PAS = [
  { id: 'power', col: '#ff5e57', ic: ICONS.power }, { id: 'area', col: '#ff9f43', ic: ICONS.size },
  { id: 'haste', col: '#7b8cff', ic: ICONS.time }, { id: 'engine', col: '#4fc3f7', ic: ICONS.speed },
  { id: 'size', col: '#d98a4b', ic: svg('<path d="M12 2l5 6h-3v8h3l-5 6-5-6h3V8H7z" fill="#fff"/>') }, { id: 'greed', col: '#ffd23f', ic: ICONS.value },
  { id: 'xp', col: '#c07bff', ic: ICONS.xp }, { id: 'crit', col: '#e8447a', ic: svg('<circle cx="12" cy="12" r="8" fill="none" stroke="#fff" stroke-width="2.500"/><circle cx="12" cy="12" r="2.500" fill="#fff"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="#fff" stroke-width="2.500"/>') }
];
var WMAX = 5, PMAX = 5, SLOTW = 4, SLOTP = 4, MASTER = 10;
function wep(id) { for (var k = 0; k < WEP.length; k++) if (WEP[k].id === id) return WEP[k]; }
function pas(id) { for (var k = 0; k < PAS.length; k++) if (PAS[k].id === id) return PAS[k]; }
WEP.forEach(function (w) { ICONS['w_' + w.id] = svg(w.ic); });
function owned(id) { return !wep(id).cost || !!S.arms[id]; }
function mastery(id) { return S.mast[id] || 0; }
function masterCost(id) {
  var l = mastery(id), w = wep(id), c = { coins: Math.round(700 * Math.pow(2.1, l)) };
  c[w.mats[0]] = Math.round(150 * Math.pow(1.6, l)); if (l >= 2) c[w.mats[1]] = Math.round(45 * Math.pow(1.6, l));
  return c;
}
function codexBonus() { return 0.05 * Object.keys(S.codex).length; }

var missiles = [], bombs = [], rings = [], bolts = [], booms = [], twisters = [], beam = null, drones = [], wcool = new Float32Array(N), sawA = 0, beamA = 0;
function clearFx() { runners = []; heads = []; flames = []; waves = []; sparks = []; decals = []; fleeForced = now; slowmo = 0; comboLv = 0; missiles = []; bombs = []; rings = []; bolts = []; booms = []; twisters = []; drones = []; beam = null; wcool.fill(0); }
// ---------- truck skills: every garage upgrade grows an ability at levels 5, 10 and 15 ----------
var MSLV = [5, 10, 15], SKN = { size: [3, 4, 5], value: [8, 14, 20], time: [10, 12, 15] }, RAGE = [0.4, 0.7, 1];
function ms(id) { var l = lv(id); return l >= 15 ? 3 : l >= 10 ? 2 : l >= 5 ? 1 : 0; }
function skillText(id, tr) { return t('sd_' + id, { n: SKN[id] ? SKN[id][tr - 1] : '', m: Math.round(RAGE[tr - 1] * 100) }); }
function might() {
  var G = gear(), V = vehDef(S.veh), m = 0, k = 0; for (var a in S.mast) m += S.mast[a]; UPG.forEach(function (u) { k += ms(u.id); });
  return Math.round(100 * Math.pow(1.12, lv('power')) * V.pow * (1 + G.power) * (1 + 0.05 * perk('dmg')) * (1 + codexBonus()) * (1 + 0.04 * lv('size') + G.size) * (1 + 0.03 * lv('speed') + G.speed) * (1 + 0.02 * lv('time')) * (1 + 0.02 * lv('xp')) * (1 + 0.03 * m) * (1 + 0.06 * k) * (1 + 0.05 * S.crew));
}
var SRC = 'ram', flames = [], waves = [], sparks = [], decals = [];
function rageOn() { return !!run && !run.over && ms('time') > 0 && S.tutDrive && run.time <= SKN.time[ms('time') - 1]; }
function giantOn() { return !!run && run.giant > now; }
function ramSkills(broke, dx, dy, from) {
  var m = ms('power'), O = from || truck, OR = from ? truck.R * 0.62 : truck.R;
  if (m && broke >= 2 && now > (run.ramAt || 0)) {
    run.ramAt = now + 1.25 - 0.15 * m; var R = 22 + 9 * m, wx = O.x + dx * (OR + R * 0.7), wy = O.y + dy * (OR + R * 0.7);
    waves.push({ x: O.x, y: O.y, a: Math.atan2(dy, dx), r: OR + R * 1.6, t: 0, m: m }); decal(wx, wy, R * 0.8, 'crack'); spray(wx, wy, 6 + 3 * m, 190, '#ffb52e');
    SFX.fx('ram'); SRC = 'skill'; blast(wx, wy, R, stat().power * (0.7 + 0.25 * m), { force: 1.3 }); SRC = 'ram';
  }
  m = ms('size');
  if (m && !giantOn()) { run.gm = (run.gm || 0) + broke; if (run.gm >= 110) { run.gm = 0; run.giant = now + SKN.size[m - 1]; statCache = null; callout(t('sk_size') + '!', 3); SFX.fx('giant'); rings.push({ x: truck.x, y: truck.y, r: truck.R * 4, t: 0 }); flash = Math.max(flash, 0.2); } }
}
function updateSkills(dt) {
  var st = stat(), m = ms('speed'), k;
  if (m && truck.spd > st.maxSpd * 0.72 && now > (run.flAt || 0)) { run.flAt = now + 0.1; flames.push({ x: truck.x - Math.cos(truck.a) * truck.R, y: truck.y - Math.sin(truck.a) * truck.R, t: 0, T: 0.9 + 0.4 * m, r: 7 + 2.5 * m, s: Math.random() * 9 }); if (flames.length > 24) flames.shift(); }
  setPowers(dt, st);
  SRC = 'skill';
  for (k = flames.length - 1; k >= 0; k--) { var f = flames[k]; f.t += dt; if (f.t > f.T) { flames.splice(k, 1); continue; } blast(f.x, f.y, f.r, st.power * (0.18 + 0.07 * m), { gate: 0.25, force: 0.6 }); }
  SRC = 'ram';
  if (rageOn() && !run.raged) { run.raged = true; callout(t('sk_time') + '!', 4); SFX.fx('rage'); flash = Math.max(flash, 0.25); }
  if (rageOn() && Math.random() < dt * 40) sparks.push({ k: 'fire', x: truck.x + rand(-1, 1) * truck.R, y: truck.y + rand(-1, 1) * truck.R, z: 4, vx: 0, vy: 0, vz: rand(30, 70), t: 0, T: 0.5, s: rand(3, 6), c: '#ff5a2e' });
}
// ---------- what a complete set does ----------
var setT = 0, stride = 0;
function turnGold(b) {
  b.gold = true; b.top = '#ffd23f'; b.side = '#b38f1e'; b.strips = null; b.vars = null; b.wallTint = null; b.panic = now + 1;
  var x = (b.x + b.w / 2) * CELL, y = (b.y + b.h / 2) * CELL; rings.push({ x: x, y: y, r: Math.max(b.w, b.h) * CELL, t: 0, c: '255,210,63' }); spray(x, y, 16, 170, '#ffe27a', b.H);
  pops.push({ x: x, y: y - zh(b.H) - 8, text: t('k_gold') + '!', c: '#ffd23f', size: 17, t: 0, life: 1.1, vy: -22 }); SFX.fx('turngold');
}
function setPowers(dt, st) {
  var g = gear(), k, T, a; stride += Math.abs(truck.spd) * dt;
  if (g.crusher && stride > 62 && truck.spd > st.maxSpd * 0.4) { // titan: every heavy step shakes the street
    stride = 0; var R = truck.R * 2.2 + 20; decal(truck.x, truck.y, R * 0.62, 'crack'); rings.push({ x: truck.x, y: truck.y, r: R, t: 0, c: '190,205,230' }); SFX.fx('stomp'); trauma = Math.max(trauma, 0.22);
    SRC = 'skill'; blast(truck.x, truck.y, R, st.power * 0.25, { force: 0.8 }); SRC = 'ram';
  }
  if (g.magnet) { // magnet: pull loose rubble in, then fling it at the nearest buildings
    setT += dt;
    if (setT > 3.2 && setT < 3.9 && Math.random() < dt * 45) { a = Math.random() * 6.283; var q = rand(70, 130); room(1); sparks.push({ k: 'cube', x: truck.x + Math.cos(a) * q, y: truck.y + Math.sin(a) * q, z: rand(4, 30), vx: -Math.cos(a) * q / 0.42, vy: -Math.sin(a) * q / 0.42, vz: 0, t: 0, T: 0.4, s: rand(4, 7), c: ['#c98b4e', '#d8543a', '#b8c4d2'][Math.floor(Math.random() * 3)] }); }
    if (setT > 4) { setT = 0; SFX.fx('fling'); rings.push({ x: truck.x, y: truck.y, r: truck.R * 3.4, t: 0, c: '192,123,255' }); for (k = 0; k < 12; k++) { T = pickTarget(200); if (T) bombs.push({ src: 'skill', junk: k % 3, x: truck.x, y: truck.y, sx: truck.x, sy: truck.y, tx: T.x, ty: T.y, t: -k * 0.05, T: 0.42, r: 20 * warea(), d: st.power * 2.4 }); } }
  }
  if (nitroOn() !== !!run.nit) { run.nit = nitroOn(); if (run.nit) { SFX.fx('ignite'); flash = Math.max(flash, 0.15); rings.push({ x: truck.x, y: truck.y, r: truck.R * 4, t: 0, c: '80,190,255' }); spray(truck.x, truck.y, 14, 220, '#ff9a2e'); } }
  if (nitroOn() && Math.random() < dt * 50) { room(1); sparks.push({ k: 'fire', x: truck.x + rand(-1, 1) * truck.R, y: truck.y + rand(-1, 1) * truck.R, z: rand(2, 14), vx: -Math.cos(truck.a) * 60, vy: -Math.sin(truck.a) * 60, vz: rand(20, 60), t: 0, T: 0.45, s: rand(3, 6), c: '' }); }
}
function levelBlast() {
  var m = ms('xp'); if (!m) return; var R = 45 + 25 * m;
  rings.push({ x: truck.x, y: truck.y, r: R, t: 0, c: '192,123,255' }, { x: truck.x, y: truck.y, r: R * 0.7, t: -0.08, c: '255,255,255' }); spray(truck.x, truck.y, 10 + 5 * m, 260, '#d9a6ff'); SFX.fx('burst'); flash = Math.max(flash, 0.12);
  SRC = 'skill'; blast(truck.x, truck.y, R, stat().power * (1 + 0.5 * m), { force: 1.4 }); SRC = 'ram';
}
function jackpot(B, cx, cy, val) {
  var m = ms('value'); if (!m || !run || B.boss || Math.random() * 100 >= SKN.value[m - 1]) return;
  S.coins += val * 4; run.coins += val * 4; S.st.earned = (S.st.earned || 0) + val * 4; run.jack = (run.jack || 0) + 1;
  for (var k = 0; k < 22; k++) { var a = Math.random() * 6.283, v = rand(30, 130); sparks.push({ k: 'coin', x: cx, y: cy, z: B.H, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(150, 330), t: 0, T: rand(0.8, 1.3), s: rand(5, 8), c: '#ffd23f' }); }
  pops.push({ x: cx, y: cy - zh(B.H) - 22, text: t('sk_value') + '! +' + fmt(val * 4), c: '#ffd23f', size: 22, t: 0, life: 1.6, vy: -20 }); SFX.fx('jackpot'); flash = Math.max(flash, 0.12);
}
// ---------- effect particles ----------
function room(n) { if (sparks.length > 300 - n) sparks.splice(0, sparks.length + n - 300); }
function spray(x, y, n, v, c, z) { room(n); for (var k = 0; k < n; k++) { var a = Math.random() * 6.283, w = v * rand(0.35, 1); sparks.push({ k: 'spark', x: x, y: y, z: z || 5, vx: Math.cos(a) * w, vy: Math.sin(a) * w, vz: rand(40, 170), t: 0, T: rand(0.25, 0.55), s: rand(1.4, 2.8), c: c }); } }
function puff(x, y, z, s, c, T) { room(1); sparks.push({ k: 'smoke', x: x, y: y, z: z, vx: rand(-9, 9), vy: rand(-9, 9), vz: rand(10, 26), t: 0, T: T || 0.6, s: s, c: c || '90,86,96' }); }
function decal(x, y, r, k) { if (k === 'crack' && decals.some(function (d) { return d.k === k && d.t < 1.5 && Math.hypot(d.x - x, d.y - y) < 40; })) return; decals.push({ x: x, y: y, r: Math.min(r, 62), k: k, t: 0, a: Math.random() * 6.283 }); if (decals.length > 26) decals.shift(); }
function rank(id) { var m = mastery(id); return m >= MASTER ? 3 : m >= 7 ? 2 : m >= 3 ? 1 : 0; }
var RCOL = ['#f2f5fb', '#6fd3ff', '#c98bff', '#ffc02e'];
function wcol(id) { return run && run.evo[id] ? '#ffc02e' : RCOL[rank(id)]; }
function wa(id) { return warea() * (mastery(id) >= 3 ? 1.15 : 1); }
function more(id) { return mastery(id) >= 7 ? 1 : 0; }
function sawN() { return run.evo.saw ? 8 + 2 * more('saw') : run.w.saw + 1 + more('saw'); }
function tickSparks(dt) {
  var k, p; for (k = sparks.length - 1; k >= 0; k--) { p = sparks[k]; p.t += dt; if (p.t >= p.T) { sparks[k] = sparks[sparks.length - 1]; sparks.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.k === 'spark' || p.k === 'coin') { p.vz -= 480 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.4; } } }
  for (k = waves.length - 1; k >= 0; k--) { waves[k].t += dt; if (waves[k].t > 0.3) waves.splice(k, 1); }
  for (k = decals.length - 1; k >= 0; k--) { decals[k].t += dt; if (decals[k].t > 4) decals.splice(k, 1); }
}
// on the ground, under everything
function drawDecals() {
  for (var k = 0; k < decals.length; k++) {
    var d = decals[k], a = Math.min(1, (4 - d.t) / 2);
    if (d.k === 'scorch') { ctx.fillStyle = 'rgba(28,20,24,' + (0.24 * a).toFixed(2) + ')'; ctx.beginPath(); for (var i = 0; i < 14; i++) { var q = d.a + i / 14 * 6.283, rr2 = d.r * (i % 2 ? 0.68 : 1); ctx.lineTo(d.x + Math.cos(q) * rr2, d.y + Math.sin(q) * rr2); } ctx.fill(); }
    else if (Art.ready) { ctx.save(); ctx.globalAlpha = 0.8 * a; ctx.translate(d.x, d.y); ctx.rotate(d.a); var cq = d.r * 2.3; ctx.drawImage(Art.im.cracks, (d.r > 45 ? 2 : d.r > 26 ? 1 : 0) * 160, 0, 160, 160, -cq / 2, -cq / 2, cq, cq); ctx.restore(); }
    else { ctx.strokeStyle = 'rgba(26,20,30,' + (0.45 * a).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); for (i = 0; i < 7; i++) { q = d.a + i / 7 * 6.283; ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + Math.cos(q + 0.25) * d.r * 0.5, d.y + Math.sin(q + 0.25) * d.r * 0.5); ctx.lineTo(d.x + Math.cos(q) * d.r * (0.8 + (i % 3) * 0.15), d.y + Math.sin(q) * d.r * (0.8 + (i % 3) * 0.15)); } ctx.stroke(); }
  }
  for (k = 0; k < flames.length; k++) { var f = flames[k]; ctx.fillStyle = 'rgba(255,96,24,' + (0.4 * (1 - f.t / f.T)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.2, 0, 6.283); ctx.fill(); }
}
function tongue(p, w, h, c1, c2) { ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(p.x - w, p.y); ctx.quadraticCurveTo(p.x - w * 0.9, p.y - h * 0.5, p.x, p.y - h); ctx.quadraticCurveTo(p.x + w * 0.9, p.y - h * 0.5, p.x + w, p.y); ctx.quadraticCurveTo(p.x, p.y + w * 0.7, p.x - w, p.y); ctx.fill(); if (c2) tongue({ x: p.x, y: p.y }, w * 0.55, h * 0.6, c2); }
function drawSparks() {
  var s = cam.scale, k, p, q, u;
  for (k = 0; k < flames.length; k++) { var f = flames[k]; u = 1 - f.t / f.T; p = scr(f.x, f.y); tongue(p, f.r * 0.62 * s * u, f.r * 2 * s * u * (0.85 + 0.2 * Math.sin(now * 23 + f.s)), '#ff6a1f', '#ffd84a'); }
  for (k = 0; k < waves.length; k++) { var w = waves[k]; u = w.t / 0.3; p = scr(w.x, w.y, 5); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, VK); ctx.rotate(w.a); ctx.lineCap = 'round'; for (var z = 0; z < w.m; z++) { ctx.strokeStyle = ['rgba(255,240,190,', 'rgba(255,170,50,', 'rgba(255,90,40,'][z] + (1 - u).toFixed(2) + ')'; ctx.lineWidth = (9 - z) * (1 - u * 0.6) * s * 0.6; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, w.r * s * (0.45 + 0.6 * Math.sqrt(u)) - z * 7 * s), -0.85, 0.85); ctx.stroke(); } ctx.restore(); }
  for (k = 0; k < sparks.length; k++) {
    var a = sparks[k]; u = a.t / a.T; p = scr(a.x, a.y, a.z); if (p.x < -40 || p.x > CW + 40 || p.y < -40 || p.y > CH + 40) continue;
    if (a.k === 'spark') { q = scr(a.x - a.vx * 0.035, a.y - a.vy * 0.035, a.z - a.vz * 0.035); ctx.strokeStyle = a.c; ctx.globalAlpha = 1 - u * u; ctx.lineWidth = a.s * s * (1 - u * 0.5); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    else if (a.k === 'smoke') { ctx.globalAlpha = 0.34 * (1 - u); ctx.fillStyle = 'rgb(' + a.c + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, a.s * s * (0.6 + u), 0, 6.283); ctx.fill(); }
    else if (a.k === 'fire') { ctx.globalAlpha = 1 - u; ctx.fillStyle = u < 0.3 ? '#ffe27a' : u < 0.6 ? '#ff9a2e' : '#d8402a'; ctx.beginPath(); ctx.arc(p.x, p.y, a.s * s * (1.1 - u * 0.7), 0, 6.283); ctx.fill(); }
    else if (a.k === 'cube') { var cz = a.s * s * 1.5; if (Art.ready) ctx.drawImage(Art.cube(a.c), p.x - cz / 2, p.y - cz / 2, cz, cz); }
    else if (a.k === 'coin') { ctx.globalAlpha = Math.min(1, (1 - u) * 3); var cw = a.s * s * 2; if (Art.ready) Art.prop(ctx, 2, p.x - cw / 2, p.y - cw / 2, cw, cw); else { ctx.fillStyle = a.c; ctx.beginPath(); ctx.arc(p.x, p.y, cw / 2, 0, 6.283); ctx.fill(); } }
  }
  ctx.globalAlpha = 1;
}
// what the garage bolted on shows on the truck: set-coloured glow, exhaust and blade; skills light it up
// a complete set is recognisable without reading anything; n grows with the stars (1-5)
function star4(x, y, q) { ctx.beginPath(); for (var k = 0; k < 8; k++) { var a = k * 0.785, z = k % 2 ? q * 0.3 : q; ctx.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } ctx.closePath(); ctx.fill(); }
function setAura(e, over, F) {
  var R = e.R * cam.scale, n = F.star, id = F.id, p = scr(e.x, e.y), k, a, u, x, y, mv = clamp(Math.abs(e.spd) / 120, 0, 1), face = Math.atan2(Math.sin(e.a) * VK, Math.cos(e.a)), bx = p.x - Math.cos(face) * R * 1.5, by = p.y - Math.sin(face) * R * 1.5;
  toScreen(); ctx.lineCap = 'round';
  if (!over) {
    if (id === 'gold' || id === 'legend') for (k = 0; k < 7 + n; k++) { a = now * 0.7 + k * 6.283 / (7 + n); ctx.fillStyle = id === 'gold' ? 'rgba(255,214,70,0.34)' : 'rgba(255,77,109,0.32)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * R * (2.3 + n * 0.12), p.y + Math.sin(a) * R * (2.3 + n * 0.12) * VK); ctx.lineTo(p.x + Math.cos(a + 0.2) * R * (2.3 + n * 0.12), p.y + Math.sin(a + 0.2) * R * (2.3 + n * 0.12) * VK); ctx.fill(); }
    else if (id === 'wrecker' || id === 'titan') for (k = 0; k < 2; k++) { u = (now * 1.1 + k * 0.5) % 1; ctx.strokeStyle = id === 'titan' ? 'rgba(200,215,240,' + (0.75 * (1 - u)) + ')' : 'rgba(255,138,61,' + (0.85 * (1 - u)) + ')'; ctx.lineWidth = R * 0.2 * (1 - u * 0.5); ctx.beginPath(); ctx.ellipse(p.x, p.y, R * (1.2 + u * (1 + n * 0.12)), R * (1.2 + u * (1 + n * 0.12)) * VK, 0, 0, 6.283); ctx.stroke(); }
    else if (id === 'turbo' || id === 'runner') { // streaks behind, longer with speed and stars
      ctx.save(); ctx.translate(bx, by); ctx.rotate(face + Math.PI);
      for (k = -2; k <= 2; k++) { var len = R * (0.5 + n * 0.22 + mv * 1.6) * (0.7 + 0.3 * Math.sin(now * 21 + k * 2)); ctx.strokeStyle = id === 'turbo' ? k % 2 ? '#bff0ff' : '#35b9ff' : k % 2 ? '#ffffff' : '#5ee07a'; ctx.globalAlpha = 0.75; ctx.lineWidth = R * (k ? 0.12 : 0.2); ctx.beginPath(); ctx.moveTo(0, k * R * 0.36); ctx.lineTo(len, k * R * 0.36); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1;
    }
  } else {
    var cy = p.y - R * 0.55;
    if (id === 'gold') { ctx.fillStyle = '#fff6c4'; for (k = 0; k < 3 + n; k++) { u = (now * 0.9 + k * 0.37) % 1; a = k * 2.4 + Math.floor(now * 0.9 + k * 0.37) * 1.7; star4(p.x + Math.cos(a) * R * 1.25, cy + Math.sin(a) * R * 0.85, R * 0.34 * Math.sin(u * 3.14)); } if (mv > 0.3 && run && Math.random() < 0.05 * n) { room(1); sparks.push({ k: 'coin', x: e.x, y: e.y, z: 14, vx: rand(-40, 40), vy: rand(-40, 40), vz: 130, t: 0, T: 0.8, s: 4.5, c: '#ffd23f' }); } }
    else if (id === 'wrecker' || id === 'titan') { // debris circling the truck
      for (k = 0; k < 2 + n; k++) { a = now * (id === 'titan' ? 1.1 : 2.3) + k * 6.283 / (2 + n); x = p.x + Math.cos(a) * R * 1.85; y = cy + Math.sin(a) * R * 1.15 - Math.abs(Math.sin(now * 3 + k)) * R * 0.25; var z = R * (id === 'titan' ? 0.52 : 0.4); if (Art.ready) ctx.drawImage(Art.cube(id === 'titan' ? '#9fb0c8' : k % 2 ? '#d8543a' : '#ff8a3d'), x - z / 2, y - z / 2, z, z); }
    } else if (id === 'turbo') { for (k = -1; k <= 1; k += 2) { ctx.save(); ctx.translate(bx - Math.sin(face) * k * R * 0.5, by - R * 0.4 + Math.cos(face) * k * R * 0.5); ctx.rotate(face - 1.571); tongue({ x: 0, y: 0 }, R * 0.3, R * (0.7 + n * 0.16 + mv * 0.9) * (0.8 + 0.35 * Math.random()), nitroOn() ? '#ff6a1f' : '#2aa8ff', '#e8fbff'); ctx.restore(); } }
    else if (id === 'magnet') { // arcs jumping around the hull
      for (k = 0; k < 2 + n; k++) { var sd = Math.floor(now * 11) + k * 17; a = sd * 2.399; ctx.beginPath(); for (var j = 0; j <= 5; j++) { var an = a + j * 0.24, rr3 = R * (1.45 + 0.28 * Math.sin(sd * 3.1 + j * 5.3)); ctx.lineTo(p.x + Math.cos(an) * rr3, cy + Math.sin(an) * rr3 * 0.72); } ctx.strokeStyle = 'rgba(178,92,255,0.8)'; ctx.lineWidth = R * 0.17; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = R * 0.06; ctx.stroke(); }
    } else if (id === 'legend') { var cr = R * (1.15 + n * 0.08); if (Art.ready) ctx.drawImage(Art.im.land, 7 * 128, 256, 128, 128, p.x - cr / 2, p.y - R * 2.5 - cr / 2 + Math.sin(now * 3) * R * 0.08, cr, cr); ctx.fillStyle = '#ffe27a'; for (k = 0; k < n; k++) { a = now * 1.6 + k * 6.283 / n; star4(p.x + Math.cos(a) * R * 1.8, cy + Math.sin(a) * R * 1.1, R * 0.26); } }
    else if (id === 'runner') { ctx.fillStyle = '#eafff0'; ctx.strokeStyle = '#1d2333'; ctx.lineWidth = Math.max(1, R * 0.07); for (k = -1; k <= 1; k += 2) { ctx.save(); ctx.translate(p.x + k * R * 0.95, cy - R * 0.35); ctx.scale(k, 1); ctx.rotate(-0.35 + Math.sin(now * (7 + mv * 9)) * 0.35); for (j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(R * (0.5 - j * 0.1), -R * (0.3 - j * 0.22), R * (0.62 + n * 0.05 - j * 0.12), R * 0.17, -0.45 + j * 0.28, 0, 6.283); ctx.fill(); ctx.stroke(); } ctx.restore(); } }
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt'; toWorld();
}
// what the garage bought, strapped to the truck: fuel, money and know-how show at levels 5 / 10 / 15, one-run boosts all run long
var CARGO = [['time', 'u_time', -1.02, -0.86, 0.5], ['value', 'u_value', -1.02, 0.86, 0.5], ['xp', 'u_xp', -0.15, 0, 2]];
function cargo(e, over) {
  if (!Art.ready) return;
  var R = e.R, s = cam.scale, z = R * s, list = [], c = Math.cos(e.a), q = Math.sin(e.a);
  CARGO.forEach(function (g) { var m = ms(g[0]); if (m) list.push([g[1], g[2], g[3], g[4], 0.95 + 0.24 * m]); });
  if (run) { var b = Object.keys(run.boost); b.forEach(function (k, i) { var a = now * 0.9 + i / b.length * 6.283; list.push(['b_' + k, Math.cos(a) * 2.3, Math.sin(a) * 2.3, 1.1 + 0.15 * Math.sin(now * 3 + i), 1.35, true]); }); }
  toScreen();
  list.forEach(function (o) {
    var dx = o[5] ? o[1] : o[1] * c - o[2] * q, dy = o[5] ? o[2] : o[1] * q + o[2] * c; if ((dy > -0.05 || o[3] >= 2) !== over) return;
    var p = scr(e.x + dx * R, e.y + dy * R, o[3] * R * 0.62); Art.icon(ctx, o[0], p.x, p.y - (o[5] ? 0 : Math.abs(Math.sin(now * 11 + o[1])) * z * 0.03 * clamp(e.spd / 60, 0, 1)), o[4] * z);
  });
  toWorld();
}
function truckGlow(e, over) {
  cargo(e, over);
  var FS = fullSet(); if (FS) setAura(e, over, FS);
  var g = gear(), R = e.R, s = cam.scale, p, best = null, n = 0, k;
  for (k in g.cnt) if (g.cnt[k] > n) { n = g.cnt[k]; best = setDef(k); }
  function col(slot) { var q = S.eq[slot]; return q && starOf(q, slot) ? setDef(q).col : null; }
  function st(slot) { return S.eq[slot] ? starOf(S.eq[slot], slot) : 0; }
  if (!over) {
    if (best && n >= 2) {
      ctx.globalAlpha = 0.3; ctx.fillStyle = best.col; ctx.beginPath(); ctx.arc(e.x, e.y, R * (1.75 + 0.08 * Math.sin(now * 5)), 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      if (n >= 4) { ctx.strokeStyle = best.col; ctx.lineWidth = R * 0.17; for (k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(e.x, e.y, R * 2.05, now * 1.8 + k * 1.571, now * 1.8 + k * 1.571 + 1); ctx.stroke(); } }
    }
    if (run && ms('size') && !giantOn() && run.gm > 0) { ctx.strokeStyle = 'rgba(255,159,67,0.9)'; ctx.lineWidth = R * 0.14; ctx.beginPath(); ctx.arc(e.x, e.y, R * 1.6, -1.571, -1.571 + 6.283 * Math.min(1, run.gm / 110)); ctx.stroke(); }
    if (giantOn() || rageOn()) { ctx.fillStyle = rageOn() ? 'rgba(255,60,30,0.38)' : 'rgba(255,190,60,0.4)'; ctx.beginPath(); for (k = 0; k < 24; k++) { var a = k / 24 * 6.283 + now * 2, q = R * (k % 2 ? 1.6 : 2.3); ctx.lineTo(e.x + Math.cos(a) * q, e.y + Math.sin(a) * q); } ctx.fill(); }
    var sp = clamp(e.spd / stat().maxSpd, 0, 1), ec = col('engine');
    if ((ec || ms('speed')) && !(Art.ready && ec && st('engine') >= 3 && sp < 0.4)) {
      toScreen(); var len = R * (0.35 + sp * (0.7 + 0.16 * st('engine') + 0.25 * ms('speed'))) * s * (0.85 + 0.3 * Math.random());
      for (k = -1; k <= 1; k += 2) { var bx = e.x - Math.cos(e.a) * R * 1.15 - Math.sin(e.a) * k * R * 0.42, by = e.y - Math.sin(e.a) * R * 1.15 + Math.cos(e.a) * k * R * 0.42; p = scr(bx, by, R * 0.3); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(Math.sin(e.a) * VK, Math.cos(e.a)) - 1.571); tongue({ x: 0, y: 0 }, R * 0.24 * s, len, ec || '#ff8a2e', '#fff3c0'); ctx.restore(); }
      toWorld();
    }
  } else {
    var bc = col('blade'); toScreen(); p = scr(e.x, e.y, R * 0.35);
    if (!Art.ready && (bc || ms('power'))) { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, VK); ctx.rotate(e.a); ctx.lineCap = 'round'; ctx.globalAlpha = 0.9; ctx.strokeStyle = bc || '#ffb52e'; ctx.lineWidth = R * (0.13 + 0.035 * st('blade')) * s; ctx.beginPath(); ctx.arc(0, 0, R * 1.42 * s, -0.62, 0.62); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth *= 0.35; ctx.stroke(); ctx.restore(); }
    var pc = col('plate'), nst = st('plate'); // plate stars circle the truck as little shields
    if (pc && !Art.ready) for (k = 0; k < nst; k++) { var an = now * 1.4 + k / nst * 6.283, qx = p.x + Math.cos(an) * R * 1.5 * s, qy = p.y + Math.sin(an) * R * 1.5 * s * VK, z = R * 0.2 * s; ctx.fillStyle = pc; ctx.strokeStyle = '#1d2333'; ctx.lineWidth = Math.max(1, z * 0.28); ctx.beginPath(); ctx.moveTo(qx - z, qy - z); ctx.lineTo(qx + z, qy - z); ctx.lineTo(qx + z * 0.85, qy + z * 0.3); ctx.lineTo(qx, qy + z * 1.3); ctx.lineTo(qx - z * 0.85, qy + z * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = 1; toWorld();
  }
}
var EVOP = { saw: 1.9, tnt: 1.8, quake: 1.7, drone: 1.6 };
function wdmg(id, base, grow) {
  var L = run.w[id] || 1;
  return stat().power * base * 0.62 * (1 + grow * (L - 1)) * (1 + 0.1 * mastery(id)) * (1 + codexBonus()) * (run.evo[id] ? EVOP[id] || 1.35 : 1);
}
function warea() { return (1 + 0.12 * P('area')) * (1 + 0.03 * lv('size') + gear().size); }
function tempo() { return 1 + 0.035 * lv('speed') + 1.8 * gear().speed; }
// damage every block in a circle; gate > 0 limits how often one block can be hit by continuous weapons
function blast(x, y, R, dmg, o) {
  o = o || {};
  if (runners.length) hitRunners(x, y, R);
  if (Math.random() < 0.1 * P('crit')) dmg *= 3;
  var broke = 0, hard = 0, crush = gear().crusher;
  forCells(x, y, R, function (i) {
    if (!mat[i] || spawnT[i] > now) return;
    if (o.gate) { if (wcool[i] > now) return; wcool[i] = now + o.gate; }
    var M0 = MAT[mat[i]];
    hurt(i, dmg * (crush && M0.hard >= 0.7 ? 1.25 : 1));
    if (hp[i] <= 0) {
      var cx = (i % GW) * CELL + 6, cy = ((i / GW) | 0) * CELL + 6;
      breakCell(i, cx - x, cy - y, o.force || 1, { rich: o.rich, bonus: o.rich ? 3 : 1 }); broke++; hard = Math.max(hard, M0.hard);
    }
  });
  if (broke) { SFX.crunch(hard, broke > 6); trauma = Math.min(0.5, trauma + 0.01 * broke); }
  return broke;
}
function boom(x, y, R, dmg, o) {
  if (o && o.zap) booms.push({ x: x, y: y, r: R, t: 0, zap: true });
  else {
    booms.push({ x: x, y: y, r: R, t: 0, nuke: o && o.nuke, seed: Math.random() * 6 }); decal(x, y, R * 0.8, 'scorch');
    spray(x, y, Math.min(16, 3 + (R / 6 | 0)), R * 5, '#ffcf5a', 6); for (var q = 0; q < (o && o.nuke ? 9 : 2); q++) puff(x + rand(-0.5, 0.5) * R, y + rand(-0.5, 0.5) * R, o && o.nuke ? q * 6 : 8, R * (o && o.nuke ? 0.2 : 0.28), null, o && o.nuke ? 0.9 : 0.6);
  }
  if (!o || !o.quiet) SFX.fx('boom', clamp(R / 45, 0.4, 1.3), clamp(1.2 - R / 160, 0.6, 1.1));
  return blast(x, y, R, dmg, o);
}
// a random standing building near the truck (weighted towards close ones)
function pickTarget(range, ox, oy) {
  var c = [], x = ox == null ? truck.x : ox, y = oy == null ? truck.y : oy;
  for (var k = 0; k < buildings.length; k++) {
    var b = buildings[k]; if (b.collapsed) continue;
    var bx = clamp(x, b.x * CELL, (b.x + b.w) * CELL), by = clamp(y, b.y * CELL, (b.y + b.h) * CELL), d = Math.hypot(bx - x, by - y);
    if (d < range) c.push(b);
  }
  if (!c.length) return null;
  var B = c[Math.floor(Math.random() * c.length)];
  for (var n = 0; n < 12; n++) {
    var gx = B.x + Math.floor(Math.random() * B.w), gy = B.y + Math.floor(Math.random() * B.h);
    if (mat[gy * GW + gx]) return { x: gx * CELL + 6, y: gy * CELL + 6 };
  }
  return { x: (B.x + B.w / 2) * CELL, y: (B.y + B.h / 2) * CELL };
}
function ready(id, dt, cd) {
  cd *= Math.pow(0.92, P('haste')) * (mastery(id) >= 5 ? 0.9 : 1) / tempo();
  run.cd[id] = (run.cd[id] == null ? 0.4 : run.cd[id]) - dt;
  if (run.cd[id] > 0) return false;
  run.cd[id] = cd; return true;
}
function updateWeapons(dt) {
  var w = run.w, ev = run.evo, A = warea(), k, n, T;
  SRC = 'rocket'; A = wa('rocket');
  if (w.rocket && ready('rocket', dt, ev.rocket ? 0.9 : 1.5)) {
    n = (ev.rocket ? 6 : 1 + Math.floor(w.rocket / 2)) + more('rocket'); SFX.fx('rocket', ev.rocket ? 1.25 : 1, ev.rocket ? 0.8 : 1);
    for (k = 0; k < n; k++) { T = pickTarget(210); if (T) missiles.push({ x: truck.x, y: truck.y, sx: truck.x, sy: truck.y, tx: T.x, ty: T.y, t: -k * 0.07, T: 0.5 + Math.random() * 0.15 }); }
  }
  SRC = 'saw';
  if (w.saw) {
    sawA += dt * (ev.saw ? 5 : 3.8);
    n = sawN();
    for (k = 0; k < n; k++) { var sp = sawPos(k, n); if (blast(sp.x, sp.y, sp.r, wdmg('saw', 0.95, 0.24), { gate: 0.13, force: 0.8 })) { SFX.fx('saw'); if (Math.random() < 0.4) spray(sp.x, sp.y, 2, 150, wcol('saw'), 7); } }
  }
  SRC = 'quake'; A = wa('quake');
  if (run.after && now > run.after.t) { var af = run.after; run.after = null; rings.push({ x: af.x, y: af.y, r: af.r, t: 0, c: '201,139,255' }); decal(af.x, af.y, af.r * 0.7, 'crack'); SFX.fx('quake', 0.7, 0.85); blast(af.x, af.y, af.r, wdmg('quake', 0.8, 0.32), { force: 1.2 }); }
  if (w.quake && ready('quake', dt, ev.quake ? 1.7 : 2.8)) {
    var qr = (48 + 8 * w.quake + truck.R) * A * (ev.quake ? 1.6 : 1);
    rings.push({ x: truck.x, y: truck.y, r: qr, t: 0, c: ev.quake ? '255,120,40' : null }); if (ev.quake) rings.push({ x: truck.x, y: truck.y, r: qr * 0.65, t: -0.09, c: '255,226,120' }); decal(truck.x, truck.y, qr * (ev.quake ? 0.8 : 0.55), 'crack'); spray(truck.x, truck.y, ev.quake ? 22 : 6 + w.quake * 2, qr * 3, ev.quake ? '#ff8a2e' : '#e8dcc4'); if (more('quake')) run.after = { x: truck.x, y: truck.y, r: qr * 1.1, t: now + 0.45 }; SFX.fx('quake');
    blast(truck.x, truck.y, qr, wdmg('quake', 1.45, 0.32), { force: 1.2 }); trauma = Math.min(0.5, trauma + 0.15);
  }
  SRC = 'tnt'; A = wa('tnt');
  if (w.tnt && ready('tnt', dt, ev.tnt ? 2.6 : 2.3)) {
    n = (ev.tnt ? 1 : 1 + (w.tnt >= 3 ? 1 : 0) + (w.tnt >= 5 ? 1 : 0)) + more('tnt');
    for (k = 0; k < n; k++) { T = pickTarget(150) || { x: truck.x + rand(-90, 90), y: truck.y + rand(-90, 90) }; bombs.push({ src: 'tnt', x: truck.x, y: truck.y, sx: truck.x, sy: truck.y, tx: T.x, ty: T.y, t: -k * 0.12, T: 0.7, nuke: ev.tnt, r: (28 + 3 * w.tnt) * A * (ev.tnt ? 2.3 : 1), d: wdmg('tnt', 2.1, 0.32) * (ev.tnt ? 1.7 : 1) }); }
  }
  SRC = 'zap'; A = wa('zap');
  if (w.zap && ready('zap', dt, ev.zap ? 0.8 : 1.6)) {
    n = 1 + w.zap + (ev.zap ? 5 : 0) + 2 * more('zap'); var px = null;
    for (k = 0; k < n; k++) { T = pickTarget(230); if (!T) break; bolts.push({ x: T.x, y: T.y, fx: px && ev.zap ? px : null, t: 0, s: Math.random() * 99 }); boom(T.x, T.y, 13 * A, wdmg('zap', 4, 0.3), { quiet: true, zap: true }); spray(T.x, T.y, 3, 170, '#fff2a0', 10); px = T; }
    if (px) SFX.fx('zap', ev.zap ? 1.2 : 1, ev.zap ? 0.85 : 1);
  }
  A = wa('drone');
  if (w.drone) {
    n = (ev.drone ? 5 : 1 + Math.floor((w.drone + 1) / 2)) + more('drone');
    while (drones.length < n) drones.push({ x: truck.x, y: truck.y, cd: Math.random(), a: drones.length * 2.1 });
    drones.forEach(function (d, i) {
      d.a += dt * 1.1;
      var gx = truck.x + Math.cos(d.a + i * 6.283 / n) * (70 + truck.R), gy = truck.y + Math.sin(d.a + i * 6.283 / n) * (70 + truck.R);
      d.x += (gx - d.x) * Math.min(1, dt * 4); d.y += (gy - d.y) * Math.min(1, dt * 4);
      d.cd -= dt;
      if (d.cd <= 0) {
        var t2 = pickTarget(50, d.x, d.y);
        d.cd = t2 ? (ev.drone ? 0.5 : 0.95) * Math.pow(0.92, P('haste')) * (mastery('drone') >= 5 ? 0.9 : 1) / tempo() : 0.15;
        if (t2) bombs.push({ src: 'drone', x: d.x, y: d.y, sx: d.x, sy: d.y, tx: t2.x, ty: t2.y, t: 0, T: 0.35, mini: true, rich: ev.drone, r: (15 + w.drone) * A, d: wdmg('drone', 1.9, 0.28) });
      }
    });
  }
  SRC = 'laser'; A = wa('laser');
  if (w.laser) {
    if (ev.laser) { if (now > (run.lzT || 0)) { run.lzT = now + 1.6; SFX.fx('laser', 0.7); } beamA += dt * 2.4; beam = { a: beamA, two: true, t: 0, T: 1, L: 190 * A }; }
    else if (!beam && ready('laser', dt, 2) && (SFX.fx('laser'), 1)) beam = { t: 0, T: (0.55 + 0.06 * w.laser) * (more('laser') ? 1.45 : 1), L: (130 + 14 * w.laser) * A };
    if (beam) {
      if (!beam.two) { beam.a = truck.a; beam.t += dt; }
      for (var side = 0; side < (beam.two ? 2 : 1); side++) {
        var ca = Math.cos(beam.a + side * Math.PI), sa = Math.sin(beam.a + side * Math.PI);
        for (var q = truck.R; q < beam.L; q += 10) blast(truck.x + ca * q, truck.y + sa * q, 6 + w.laser * 0.8, wdmg('laser', 0.9, 0.28), { gate: 0.09, force: 0.8 });
        if (Math.random() < 0.5) spray(truck.x + ca * beam.L, truck.y + sa * beam.L, 1, 130, '#ff9be8', 8);
      }
      if (!beam.two && beam.t > beam.T) beam = null;
    }
  }
  SRC = 'twister'; A = wa('twister');
  if (w.twister) {
    if (ev.twister) { while (twisters.length < 3 + more('twister') && (SFX.fx('wind'), 1)) twisters.push({ x: truck.x, y: truck.y, t: 0, T: 1e9, a: rand(0, 6.28), rt: 0 }); }
    else if (ready('twister', dt, 5) && (SFX.fx('wind'), 1)) twisters.push({ x: truck.x, y: truck.y, t: 0, T: 3 + 0.4 * w.twister, a: truck.a, rt: 0 }), more('twister') && twisters.push({ x: truck.x, y: truck.y, t: 0, T: 3 + 0.4 * w.twister, a: truck.a + 2.5, rt: 0.6 });
    for (k = twisters.length - 1; k >= 0; k--) {
      var tw = twisters[k]; tw.t += dt; tw.rt -= dt;
      if (Math.hypot(tw.x - truck.x, tw.y - truck.y) > 260) { tw.x = truck.x; tw.y = truck.y; tw.rt = 0; }
      if (tw.rt <= 0) { tw.rt = 0.9; var g = pickTarget(170, tw.x, tw.y); if (g) tw.a = Math.atan2(g.y - tw.y, g.x - tw.x); }
      tw.x = clamp(tw.x + Math.cos(tw.a) * 85 * dt, 0, area.w); tw.y = clamp(tw.y + Math.sin(tw.a) * 85 * dt, 0, area.h);
      tw.r = (15 + 2.5 * w.twister) * A * (ev.twister ? 1.5 : 1);
      blast(tw.x, tw.y, tw.r, wdmg('twister', 0.85, 0.28), { gate: 0.12, force: 1.5 });
      if (tw.t > tw.T) twisters.splice(k, 1);
    }
  }
  for (k = missiles.length - 1; k >= 0; k--) {
    var m = missiles[k]; m.t += dt; if (m.t < 0) { m.sx = m.x = truck.x; m.sy = m.y = truck.y; continue; }
    var u = m.t / m.T; if (Math.random() < 0.6) { if (ev.rocket) { room(1); sparks.push({ k: 'fire', x: m.x, y: m.y, z: Math.sin(u * Math.PI) * 26 + 8, vx: 0, vy: 0, vz: 0, t: 0, T: 0.3, s: 3.6, c: '' }); } else puff(m.x, m.y, Math.sin(u * Math.PI) * 26 + 8, 2.6, '235,235,240', 0.35); } m.x = m.sx + (m.tx - m.sx) * u; m.y = m.sy + (m.ty - m.sy) * u;
    if (u >= 1) { missiles.splice(k, 1); SRC = 'rocket'; boom(m.tx, m.ty, (17 + 2 * (w.rocket || 1)) * wa('rocket') * (ev.rocket ? 1.2 : 1), wdmg('rocket', 2.5, 0.3)); }
  }
  for (k = bombs.length - 1; k >= 0; k--) {
    var b = bombs[k]; b.t += dt; if (b.t < 0) continue;
    var u2 = b.t / b.T; b.x = b.sx + (b.tx - b.sx) * Math.min(1, u2); b.y = b.sy + (b.ty - b.sy) * Math.min(1, u2);
    if (u2 >= 1) { bombs.splice(k, 1); SRC = b.src; boom(b.tx, b.ty, b.r, b.d, { nuke: b.nuke, rich: b.rich, force: b.nuke ? 1.7 : 1 }); if (b.nuke) { flash = Math.max(flash, 0.35); trauma = Math.max(trauma, 0.6); } }
  }
}
function sawPos(k, n) {
  var ring = run.evo.saw && k % 2, a = sawA * (ring ? -1 : 1) + k * 6.283 / n, d = truck.R * 1.5 + 18 + (ring ? 26 : 0);
  return { x: truck.x + Math.cos(a) * d, y: truck.y + Math.sin(a) * d, r: (7 + run.w.saw * 0.9) * wa('saw') };
}
function tickFx(dt) {
  [[rings, 0.45], [bolts, 0.22], [booms, 0.38]].forEach(function (p) { for (var k = p[0].length - 1; k >= 0; k--) { p[0][k].t += dt; if (p[0][k].t > p[1]) p[0].splice(k, 1); } });
}
function scr(x, y, z) { var p = worldToScreen(x, y); p.y -= (z || 0) * ZS * cam.scale; return p; }
function drawFx() {
  if (!run) return;
  var s = cam.scale, k, p, q;
  function ell(x, y, r) { ctx.beginPath(); ctx.ellipse(x, y, r, r * VK, 0, 0, 6.283); }
  for (k = 0; k < rings.length; k++) {
    var R = rings[k], u = R.t / 0.45; if (u < 0) continue; p = scr(R.x, R.y);
    ctx.strokeStyle = (R.c ? 'rgba(' + R.c + ',' : R.dust ? 'rgba(240,232,215,' : 'rgba(255,214,140,') + (1 - u).toFixed(2) + ')'; ctx.lineWidth = (R.dust ? 10 : 15) * (1 - u) + 2; ell(p.x, p.y, R.r * s * (0.25 + 0.75 * Math.sqrt(u))); ctx.stroke();
  }
  for (k = 0; k < booms.length; k++) {
    var b = booms[k], v = b.t / 0.38, rr1 = b.r * s * (0.5 + 0.6 * Math.sqrt(v)); p = scr(b.x, b.y, 6);
    if (b.zap) { ctx.fillStyle = 'rgba(255,245,170,' + (1 - v).toFixed(2) + ')'; ctx.beginPath(); for (var j = 0; j < 12; j++) { var an = j / 12 * 6.283, rz = b.r * s * (j % 2 ? 0.45 : 1.35) * (1 - v * 0.4); ctx.lineTo(p.x + Math.cos(an) * rz, p.y + Math.sin(an) * rz); } ctx.fill(); continue; }
    ctx.strokeStyle = 'rgba(255,250,225,' + (0.9 * (1 - v)).toFixed(2) + ')'; ctx.lineWidth = 5 * (1 - v) * s * 0.7; ell(p.x, p.y, b.r * s * (0.4 + 0.9 * Math.sqrt(v))); ctx.stroke();
    for (var L = 0; L < 3; L++) { ctx.fillStyle = ['#d8402a', '#ff9a2e', '#ffeb9a'][L]; ctx.globalAlpha = Math.max(0, 1 - v * (0.9 + L * 0.45)); ctx.beginPath(); for (j = 0; j < 5; j++) { an = b.seed + j / 5 * 6.283; var rb = rr1 * (0.62 - L * 0.17), of = rr1 * (0.42 - L * 0.1); ctx.moveTo(p.x + Math.cos(an) * of + rb, p.y + Math.sin(an) * of * 0.75 - v * 9 * s); ctx.arc(p.x + Math.cos(an) * of, p.y + Math.sin(an) * of * 0.75 - v * 9 * s, rb, 0, 6.283); } ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  if (run.w.saw) {
    var n = sawN();
    for (k = 0; k < n; k++) {
      var sp = sawPos(k, n), r = sp.r * s; p = scr(sp.x, sp.y, 7);
      if (Art.ready) { if (rank('saw') && !run.evo.saw) { ctx.strokeStyle = wcol('saw'); ctx.lineWidth = 2.6 * s * 0.5; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.28, r * 1.05, 0, 0, 6.283); ctx.stroke(); } Art.icon(ctx, run.evo.saw ? 'e_saw' : 'w_saw', p.x, p.y, r * 2.5, now * 15, 0.82); continue; }
      ctx.fillStyle = wcol('saw'); ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 2;
      ctx.beginPath(); for (var i = 0; i < 20; i++) { var a = i / 20 * 6.283 + now * 16, r2 = i % 2 ? r * 0.76 : r * 1.12; ctx.lineTo(p.x + Math.cos(a) * r2, p.y + Math.sin(a) * r2 * 0.8); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.66, now * 16, now * 16 + 1.8); ctx.stroke();
      ctx.fillStyle = '#59627a'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.3, 0, 6.283); ctx.fill();
    }
  }
  if (beam) for (var side = 0; side < (beam.two ? 2 : 1); side++) {
    var aa = beam.a + side * Math.PI; p = scr(truck.x + Math.cos(aa) * truck.R, truck.y + Math.sin(aa) * truck.R, 8); q = scr(truck.x + Math.cos(aa) * beam.L, truck.y + Math.sin(aa) * beam.L, 8);
    ctx.lineCap = 'round';
    ctx.strokeStyle = beam.two ? 'hsla(' + ((now * 260 + side * 120) % 360).toFixed(0) + ',100%,62%,0.55)' : ['rgba(255,77,210,0.45)', 'rgba(80,190,255,0.5)', 'rgba(180,90,255,0.55)', 'rgba(255,185,40,0.6)'][rank('laser')]; ctx.lineWidth = (12 + run.w.laser * 1.6) * s * (0.85 + Math.random() * 0.3); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * s; ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, (6 + Math.random() * 4) * s, 0, 6.283); ctx.fill();
  }
  for (k = 0; k < twisters.length; k++) {
    var tw = twisters[k]; if (!tw.r) continue;
    for (i = 0; i < 6; i++) { var h = i / 6; p = scr(tw.x + Math.sin(now * 9 + i) * 3, tw.y, i * 8); ctx.strokeStyle = (run.evo.twister ? (i % 2 ? 'rgba(255,120,30,' : 'rgba(255,215,90,') : ['rgba(225,245,250,', 'rgba(150,220,255,', 'rgba(214,170,255,', 'rgba(255,215,110,'][rank('twister')]) + (0.85 - h * 0.45).toFixed(2) + ')'; ctx.lineWidth = 3.5 * s; ctx.beginPath(); ctx.ellipse(p.x, p.y, tw.r * s * (0.35 + h * 0.8), tw.r * s * (0.15 + h * 0.3), 0, now * 12 + i, now * 12 + i + 5); ctx.stroke(); }
    if (Art.ready) for (i = 0; i < 5; i++) { var oa = now * 7 + i * 1.256; p = scr(tw.x, tw.y, 10 + i * 8); ctx.drawImage(Art.cube(['#c98b4e', '#d8543a', '#b8c4d2'][i % 3]), p.x + Math.cos(oa) * tw.r * s * (0.5 + i * 0.12) - 3 * s, p.y + Math.sin(oa) * tw.r * s * 0.3 - 3 * s, 6 * s, 6 * s); }
  }
  for (k = 0; k < bombs.length; k++) {
    var bm = bombs[k]; if (bm.t < 0) continue; var hu = Math.min(1, bm.t / bm.T), z = bm.mini ? 34 * (1 - hu) : Math.sin(hu * Math.PI) * 40 + 4, br = (bm.nuke ? 9 : bm.mini ? 3.5 : 5) * s; p = scr(bm.x, bm.y, z);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(bm.mini ? 0 : bm.t * 9);
    if (bm.junk != null) { var jc = ['#c98b4e', '#d8543a', '#b8c4d2'][bm.junk], jz = 9 * s; if (Art.ready) ctx.drawImage(Art.cube(jc), -jz / 2, -jz / 2, jz, jz); else { ctx.fillStyle = jc; ctx.fillRect(-jz / 2, -jz / 2, jz, jz); } ctx.restore(); continue; }
    if (Art.ready && !bm.mini) { Art.icon(ctx, run.evo.tnt ? 'e_tnt' : 'w_tnt', 0, 0, (bm.nuke ? 34 : 13 + 1.2 * (run.w.tnt || 0) + 1.5 * rank('tnt')) * s); ctx.restore(); continue; }
    ctx.fillStyle = bm.rich ? '#ffd23f' : bm.mini ? '#2f3440' : '#e23b3b'; ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 2;
    if (bm.mini) { ctx.beginPath(); ctx.arc(0, 0, br, 0, 6.283); } else { ctx.beginPath(); ctx.rect(-br * 0.6, -br, br * 1.2, br * 2); }
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  for (k = 0; k < missiles.length; k++) {
    var m = missiles[k]; if (m.t < 0) continue; var mu = m.t / m.T, mz = Math.sin(mu * Math.PI) * 26 + 8; p = scr(m.x, m.y, mz); q = scr(m.x + (m.tx - m.sx) * 0.03, m.y + (m.ty - m.sy) * 0.03, Math.sin(Math.min(1, mu + 0.03) * Math.PI) * 26 + 8);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
    if (Art.ready) { ctx.rotate(1.571); Art.icon(ctx, run.evo.rocket ? 'e_rocket' : 'w_rocket', 0, 0, (run.evo.rocket ? 23 : 14 + run.w.rocket + 1.2 * rank('rocket')) * s); ctx.restore(); continue; }
    ctx.fillStyle = 'rgba(255,190,70,0.9)'; ctx.beginPath(); ctx.moveTo(-4 * s, -2 * s); ctx.lineTo(-(9 + Math.random() * 5) * s, 0); ctx.lineTo(-4 * s, 2 * s); ctx.fill();
    if (run.evo.rocket) ctx.scale(1.45, 1.45); ctx.fillStyle = wcol('rocket'); ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 1.4; ctx.fillRect(-4.5 * s, -2 * s, 7 * s, 4 * s); ctx.strokeRect(-4.5 * s, -2 * s, 7 * s, 4 * s); ctx.fillStyle = '#ff5e57'; ctx.beginPath(); ctx.moveTo(2.5 * s, -2 * s); ctx.lineTo(6 * s, 0); ctx.lineTo(2.5 * s, 2 * s); ctx.fill(); ctx.restore();
  }
  for (k = 0; k < drones.length && run.w.drone; k++) {
    var d = drones[k]; p = scr(d.x, d.y, 34); q = scr(d.x, d.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ell(q.x, q.y, 6 * s); ctx.fill();
    if (Art.ready) { if (rank('drone') && !run.evo.drone) { ctx.fillStyle = wcol('drone'); ctx.globalAlpha = 0.35; ell(p.x, p.y, 9 * s); ctx.fill(); ctx.globalAlpha = 1; } Art.icon(ctx, run.evo.drone ? 'e_drone' : 'w_drone', p.x, p.y + Math.sin(now * 9 + k) * s, (run.evo.drone ? 23 : 17) * s, Math.sin(now * 5 + k) * 0.12); continue; }
    ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(p.x - 7 * s, p.y - 2 * s); ctx.lineTo(p.x + 7 * s, p.y - 2 * s); ctx.stroke();
    ctx.fillStyle = run.evo.drone ? '#ffc02e' : rank('drone') ? wcol('drone') : '#5ee07a'; ctx.beginPath(); ctx.arc(p.x, p.y, 4 * s, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(p.x - (7 + Math.sin(now * 60) * 4) * s, p.y - 4 * s, (Math.sin(now * 60) * 8 + 8) * s, 1.5 * s); ctx.fillRect(p.x + (7 - 4) * s, p.y - 4 * s, 8 * s, 1.5 * s);
  }
  for (k = 0; k < bolts.length; k++) {
    var bo = bolts[k]; q = scr(bo.x, bo.y, 8); p = bo.fx ? scr(bo.fx.x, bo.fx.y, 8) : { x: q.x + 30, y: q.y - 210 };
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    for (i = 1; i < 7; i++) { var f = i / 7; ctx.lineTo(p.x + (q.x - p.x) * f + Math.sin(bo.s + i * 7.3) * 13, p.y + (q.y - p.y) * f + Math.cos(bo.s + i * 5.1) * 7); }
    ctx.lineTo(q.x, q.y); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,225,90,' + (0.8 * (1 - bo.t / 0.22)).toFixed(2) + ')'; if (run.evo.zap || rank('zap')) { ctx.globalAlpha = 0.7 * (1 - bo.t / 0.22); ctx.strokeStyle = run.evo.zap ? '#a55cff' : wcol('zap'); } ctx.lineWidth = 7 + rank('zap'); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,' + (1 - bo.t / 0.22).toFixed(2) + ')'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1;
  }
}
// ---------- living buildings: faces, and some that run away ----------
var runners = [], heads = [], fleeForced = 0;
var STYLES = ['sprint', 'zigzag', 'hide', 'hop', 'circle', 'fake', 'uturn'];
var BIGRUN = { brick: [2, 2], shop: [3, 2], apt: [4, 2], factory: [6, 3], tower: [7, 3] }; // kind: [first site, bumps to catch]
function markRunners() {
  // every gold building and a few small ones can grow legs; the nearest small one is always among them
  var small = buildings.filter(function (b) { return !b.boss && !b.gold && (b.kind === 'shed' || b.kind === 'house'); });
  small.sort(function (a, b) { return bdist(a) - bdist(b); });
  small.forEach(function (b, i) { b.flee = i === 1 || Math.random() < 0.1; });
  // later sites: bigger ones lose their nerve too, and take more than one bump
  buildings.forEach(function (b) { var from = BIGRUN[b.kind]; if (from && !b.boss && run.site >= from[0] && Math.random() < 0.05) b.flee = true; });
  run.herd = run.site >= 2; run.tantrum = false;
  buildings.forEach(function (b) { if (b.gold) b.flee = true; b.seed = (b.id * 7 + 3) % 97; });
}
function onScreen(x, y, m) { var p = worldToScreen(x, y); return p.x > m && p.x < CW - m && p.y > m + 50 && p.y < CH - 10; }
function bdist(b) { var x = clamp(truck.x, b.x * CELL, (b.x + b.w) * CELL), y = clamp(truck.y, b.y * CELL, (b.y + b.h) * CELL); return Math.hypot(x - truck.x, y - truck.y); }
// one goes, its neighbours follow
function herd(b) {
  if (!run.herd || run.t < 15 || Math.random() > 0.3) return;
  run.herd = false;
  buildings.filter(function (q) { return !q.collapsed && !q.boss && q !== b && (q.kind === 'shed' || q.kind === 'house' || q.kind === 'brick') && onScreen((q.x + q.w / 2) * CELL, (q.y + q.h) * CELL, 20); })
    .sort(function (x, y) { return Math.hypot(x.x - b.x, x.y - b.y) - Math.hypot(y.x - b.x, y.y - b.y); }).slice(0, 3).forEach(function (q) { startRunner(q); });
}
// halfway down, a landmark loses its temper; each one in its own way, and it always pays off for the player
function tantrum(B) {
  run.tantrum = true; B.rage = now + 1.6;
  var cx = (B.x + B.w / 2) * CELL, cy = (B.y + B.h) * CELL, k, a;
  trauma = Math.max(trauma, 0.7); rings.push({ x: cx, y: cy, r: 150, t: 0 }); SFX.fx('scream', 1.4, 0.5);
  heads.push({ x: cx, y: cy, z: B.H + 6, t: 0, T: 1.2, mood: 'angry', s: 2.4, vx: 0, seed: B.seed, lm: B.lm });
  var near = buildings.filter(function (q) { return !q.collapsed && !q.boss && q.total <= 45; }).sort(function (x, y) { return bdist(x) - bdist(y); });
  if (B.lm === 'townhall') near.slice(0, 2).forEach(startRunner);                                   // calls for help, the helpers flee
  else if (B.lm === 'castle') { if (near[0]) { var g = near[0]; g.gold = true; g.top = '#ffd23f'; g.side = '#b38f1e'; startRunner(g); } } // sends a golden guard, who runs off
  else if (B.lm === 'bank') {                                                                        // bursts a vault
    var v = B.total * 3 * curCfg.valMul * stat().value;
    for (k = 0; k < 60; k++) { a = Math.random() * 6.283; chunks.push({ x: cx, y: cy, z: 20, vx: Math.cos(a) * rand(60, 220), vy: Math.abs(Math.sin(a)) * rand(40, 180), vz: rand(180, 380), s: rand(4, 7), rot: 0, vr: rand(-9, 9), c: '#ffd23f', c2: '#c48a00', age: 0, delay: rand(0.7, 1.2), mag: false, val: v / 60, owner: null }); }
  } else if (B.lm === 'plant') {                                                                     // blows its top: steam shoves the truck and cracks the neighbours
    truck.spd = -190; for (k = 0; k < 26; k++) { a = k / 26 * 6.283; dusts.push({ x: cx + Math.cos(a) * 60, y: cy + Math.sin(a) * 34, r: 12, vr: 60, life: 0.9, t: -Math.random() * 0.2, c: 'rgba(255,255,255,' }); }
    near.slice(0, 5).forEach(function (q) { blast((q.x + q.w / 2) * CELL, (q.y + q.h / 2) * CELL, 30, stat().power * 1.5); });
  } else {                                                                                           // stadium: the whole street cheers it on
    run.cheer = now + 2.6; var C = ['#ff5e57', '#ffd23f', '#4fc3f7', '#5ee07a', '#c07bff'];
    for (k = 0; k < 70; k++) chunks.push({ x: cx + rand(-120, 120), y: cy + rand(-40, 60), z: rand(20, 90), vx: rand(-60, 60), vy: rand(-40, 40), vz: rand(120, 320), s: rand(3, 6), rot: 0, vr: rand(-14, 14), c: C[k % 5], c2: C[(k + 2) % 5], age: 0, delay: rand(1, 1.8), mag: false, val: 0, owner: null });
    run.time += 5; pops.push({ x: truck.x, y: truck.y - truck.R * 2.5, text: '+5s', c: '#5ee07a', size: 22, t: 0, life: 1.3, vy: -24 });
  }
}
function startRunner(b) {
  var left = 0;
  for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) { var i = y * GW + x; if (mat[i] && bid[i] === b.id) { mat[i] = 0; left++; } }
  b.collapsed = true; b.fled = true; b.alive = 0; stageTotal = Math.max(1, stageTotal - left);
  var st = run.caught + run.lost === 0 && S.st.runs === 1 ? 'sprint' : STYLES[Math.floor(Math.random() * STYLES.length)];
  runners.push({ b: b, x: (b.x + b.w / 2) * CELL, y: (b.y + b.h) * CELL - 6, z: 0, vz: 0, w: Math.min(b.w, 5) * CELL, d: Math.min(b.h, 4) * CELL * 0.8, H: b.H, R: Math.min(b.w, 5) * CELL * 0.45, a: Math.atan2(b.y * CELL - truck.y, (b.x + b.w / 2) * CELL - truck.x), st: st, ph: 'up', pt: 0, t: 0, step: 0, stam: rand(1.6, 2.6), hp: 4 + (BIGRUN[b.kind] ? 3 : 0), tough: BIGRUN[b.kind] ? BIGRUN[b.kind][1] : 1, bumpT: -9, kx: 0, ky: 0, hit: -9, n: left, life: b.gold ? 17 : 14, zz: 1, zt: 0 });
  SFX.fx('getup', 1, voiceOf(b)); dustRing((b.x + b.w / 2) * CELL, (b.y + b.h) * CELL, b.w * CELL * 0.6);
}
// small houses squeak, big ones rumble
function voiceOf(b) { return b.boss ? 0.55 : clamp(1.32 - b.total / 75, 0.72, 1.25); }
function near01(d) { return clamp(1.15 - d / 300, 0, 1); }
// quiet, repeating noises come only from the one or two closest buildings
function lifeSounds(dt) {
  var a = null, b2 = null;
  buildings.forEach(function (b) {
    if (b.collapsed) return;
    if (b.mood === 'hurt' && b.lastMood !== 'hurt' && b.dist < 160) SFX.fx('ouch', near01(b.dist), voiceOf(b));
    b.lastMood = b.mood;
    if (b.mood === 'scared' || b.mood === 'beg' && b.dist < 90) { if (!a || b.dist < a.dist) { b2 = a; a = b; } else if (!b2 || b.dist < b2.dist) b2 = b; }
  });
  [a, b2].forEach(function (b) { if (b && now > (b.shivT || 0)) { b.shivT = now + rand(0.9, 1.5); SFX.fx('shiver', 1, voiceOf(b)); } });
  var r = null, rd = 1e9;
  runners.forEach(function (q) { var d = Math.hypot(q.x - truck.x, q.y - truck.y); if (d < rd) { rd = d; r = q; } });
  if (!r) return;
  if (r.ph === 'run' && r.z <= 0) { var n = Math.floor(r.step / Math.PI); if (n !== r.stepN) { r.stepN = n; SFX.fx('steps', near01(rd), voiceOf(r.b)); } }
  else if (r.ph === 'pant' && now > (r.pantT || 0)) { r.pantT = now + 0.65; SFX.fx('pant', near01(rd), voiceOf(r.b)); }
}
function dustRing(x, y, r) { for (var k = 0; k < 8; k++) { var a = k / 8 * 6.283; dusts.push({ x: x + Math.cos(a) * r * 0.5, y: y + Math.sin(a) * r * 0.3, r: 5, vr: 34, life: 0.45, t: 0, c: 'rgba(235,228,214,' }); } }
function updateLife(dt) {
  run.t = (run.t || 0) + dt;
  var k, b, active = runners.length, close = null, cd = 1e9;
  for (k = 0; k < buildings.length; k++) {
    b = buildings[k]; if (b.collapsed) continue;
    var d = b.dist = bdist(b);
    if (d < 48) b.scareT = now;
    if (b.boss && !run.tantrum && b.alive / b.total < 0.72) tantrum(b);
    if (b.flee && run.t > 3.5 && d < cd && onScreen((b.x + b.w / 2) * CELL, (b.y + b.h) * CELL, 50)) { cd = d; close = b; }
    b.mood = run.cheer > now && !b.boss ? 'cheer' : b.panic > now ? 'scared' : b.rage > now ? 'scream' : now - (b.hitAt || -9) < 0.4 ? (b.boss && b.alive / b.total > 0.75 ? 'angry' : 'hurt') : b.alive / b.total < 0.75 ? 'beg' : d < 48 ? (b.boss ? { townhall: 'angry', bank: 'scared', plant: 'angry', stadium: 'cheer', castle: 'peek' }[b.lm] : 'scared') : now - (b.scareT || -9) < 1.4 ? 'phew' : d < 130 ? 'peek' : 'idle';
  }
  // nobody marked is in view for a while: the nearest visible building loses its nerve
  if (!close && !active && run.t > 6 && now - fleeForced > (run.caught + run.lost ? 13 : 6)) buildings.forEach(function (q) { if (!q.collapsed && !q.boss && q.total <= 45 && q.dist > 45 && q.dist < cd && onScreen((q.x + q.w / 2) * CELL, (q.y + q.h) * CELL, 50)) { cd = q.dist; close = q; } });
  // someone always runs early in a run, later ones only when the truck comes close
  if (close && stageState === 'play' && active < 3 && (cd < 85 && now - fleeForced > 6 || (active === 0 && cd < 260 && now - fleeForced > (run.caught + run.lost ? 13 : 7)))) { fleeForced = now; startRunner(close); herd(close); }
  var top = stat().maxSpd;
  for (k = runners.length - 1; k >= 0; k--) {
    var r = runners[k], dx = r.x - truck.x, dy = r.y - truck.y, D = Math.hypot(dx, dy) || 1, away = Math.atan2(dy, dx), sp = 0, want = r.a;
    r.t += dt; r.pt += dt;
    if (r.z > 0 || r.vz > 0) { r.vz -= 560 * dt; r.z += r.vz * dt; if (r.z <= 0) { r.z = 0; r.vz = 0; dustRing(r.x, r.y, r.w * 0.5); } }
    if (r.ph === 'up') { if (r.pt > 0.6) { r.ph = 'run'; r.pt = 0; } }
    else if (r.ph === 'run') {
      r.stam -= dt; sp = Math.min(top * 0.8, 175) * (r.b.kind === 'tower' || r.b.kind === 'factory' ? 0.72 : BIGRUN[r.b.kind] ? 0.86 : 1); want = away; r.zt -= dt;
      if (r.st === 'zigzag') { if (r.zt <= 0) { r.zt = 0.45; r.zz *= -1; } want = away + r.zz * 0.95; }
      else if (r.st === 'circle') want = away + r.zz * 1.25;
      else if (r.st === 'hop') { if (r.z <= 0) r.vz = 150; sp *= 0.95; }
      else if (r.st === 'uturn') { if (r.zt <= 0) { r.zt = r.zz > 0 ? 0.55 : 1.5; r.zz *= -1; if (r.zz > 0 && D < 70) r.zz = -1; } if (r.zz > 0 && D > 60) want = away + Math.PI; }
      else if (r.st === 'fake' && r.t > 1.6 && D > 60 && D < 210) { r.ph = 'fake'; r.pt = 0; }
      else if (r.st === 'hide') {
        if (!r.hb || r.hb.collapsed || D < 60) r.hb = hideSpot(r);
        if (r.hb) { var hx = (r.hb.x + r.hb.w / 2) * CELL, hy = (r.hb.y + r.hb.h / 2) * CELL, ha = Math.atan2(hy - truck.y, hx - truck.x), hr = Math.max(r.hb.w, r.hb.h) * CELL * 0.5 + r.R + 6; hx += Math.cos(ha) * hr; hy += Math.sin(ha) * hr; if (Math.hypot(hx - r.x, hy - r.y) < 14) { r.ph = 'hide'; r.pt = 0; } want = Math.atan2(hy - r.y, hx - r.x); }
      }
      if (gear().hunter && !r.awed && r.t > 0.5 && r.z <= 0 && D < 125) { r.awed = true; r.ph = 'pant'; r.pt = -1.3; spray(r.x, r.y, 8, 90, '#8ef0a4', 20); pops.push({ x: r.x, y: r.y - 60, text: '!!', c: '#5ee07a', size: 24, t: 0, life: 0.9, vy: -14 }); SFX.fx('fear', 1, voiceOf(r.b)); }
      if (r.stam <= 0 && r.z <= 0 && r.ph === 'run') { r.ph = 'pant'; r.pt = 0; }
      if (r.t > r.life) tauntNow(r);
    } else if (r.ph === 'pant') { if (r.pt > (D < 90 ? 0.9 : 1.4)) { r.ph = 'run'; r.pt = 0; r.stam = rand(1.8, 2.8); } }
    else if (r.ph === 'fake') { if (D < 46 || r.pt > 2.4) { r.ph = 'run'; r.pt = 0; r.t = Math.max(r.t, 0); r.stam = 1.6; r.st = 'sprint'; } }
    else if (r.ph === 'hide') { if (D < 75 || r.pt > 3 || !r.hb || r.hb.collapsed) { r.ph = 'run'; r.pt = 0; r.hb = null; r.stam = 2; } if (r.t > r.life) tauntNow(r); }
    else if (r.ph === 'taunt') { if (r.pt > 1.5) { r.ph = 'gone'; r.pt = 0; r.vz = 420; run.lost++; } }
    else if (r.ph === 'gone') { r.vz = 420; if (r.pt > 0.7) { runners.splice(k, 1); continue; } }
    if (sp > 0) {
      // stay inside the map: near an edge, turn along it
      var m = 40, cx = area.w / 2 - r.x, cy = area.h / 2 - r.y;
      if (r.x < m || r.x > area.w - m || r.y < m || r.y > area.h - m) { var ca = Math.atan2(cy, cx); want = ca + clamp(wrapAng(want - ca), -1.3, 1.3); }
      r.a += clamp(wrapAng(want - r.a), -9 * dt, 9 * dt);
      var nx = r.x + Math.cos(r.a) * sp * dt, ny = r.y + Math.sin(r.a) * sp * dt;
      if (r.z <= 0 && blockedAt(r.x + Math.cos(r.a) * (r.R + 8), r.y + Math.sin(r.a) * (r.R + 8))) r.vz = 185; // no way through: jump over
      r.x = clamp(nx, 14, area.w - 14); r.y = clamp(ny, 14, area.h - 6); r.step += dt * 19;
      if (r.z <= 0 && Math.random() < dt * 12) dusts.push({ x: r.x, y: r.y, r: 3, vr: 16, life: 0.35, t: 0, c: 'rgba(235,228,214,' });
    }
    if (r.kx || r.ky) { r.x = clamp(r.x + r.kx * dt, 14, area.w - 14); r.y = clamp(r.y + r.ky * dt, 14, area.h - 6); r.kx *= Math.exp(-4 * dt); r.ky *= Math.exp(-4 * dt); }
    if (r.ph !== 'gone' && r.t > 0.45 && r.z < 26 && D < truck.R + r.R + 4 && now - r.bumpT > 0.5) {
      if (--r.tough > 0) bumpRunner(r, dx / D, dy / D); else { catchRunner(r); runners.splice(k, 1); }
    }
  }
  lifeSounds(dt);
  for (k = heads.length - 1; k >= 0; k--) { var h = heads[k]; h.t += dt; if (h.t > h.T) heads.splice(k, 1); }
}
function tauntNow(r) { r.ph = 'taunt'; r.pt = 0; SFX.fx('taunt', 1, voiceOf(r.b)); }
// a big one gets knocked flying first, coughing up a few coins
function bumpRunner(r, nx, ny) {
  r.bumpT = r.hit = now; r.kx = nx * 260; r.ky = ny * 260; r.vz = 130; r.ph = 'run'; r.pt = 0; r.stam = 1.4; r.t = Math.min(r.t, r.life - 3);
  truck.squash = 1; trauma = Math.max(trauma, 0.4); SFX.thud(); SFX.fx('ouch', 1, voiceOf(r.b)); vibrate(25);
  var v = r.n * curCfg.valMul * stat().value * 0.6;
  for (var k = 0; k < 14; k++) { var a = Math.random() * 6.283; chunks.push({ x: r.x, y: r.y, z: 14, vx: Math.cos(a) * rand(40, 140), vy: Math.sin(a) * rand(40, 140), vz: rand(120, 260), s: rand(4, 8), rot: 0, vr: rand(-9, 9), c: k % 2 ? '#ffd23f' : r.b.top, c2: k % 2 ? '#c48a00' : r.b.side, age: 0, delay: rand(0.6, 1), mag: false, val: v / 14, owner: null }); }
}
function blockedAt(x, y) { var i = Math.floor(y / CELL) * GW + Math.floor(x / CELL); return !!mat[i] && mat[i] !== M_TREE; }
function hideSpot(r) {
  var best = null, bs = -1;
  buildings.forEach(function (b) { if (b.collapsed) return; var d = Math.hypot((b.x + b.w / 2) * CELL - r.x, (b.y + b.h / 2) * CELL - r.y), v = b.total + b.H * 2 - d * 0.25; if (d < 280 && b.dist > 70 && v > bs) { bs = v; best = b; } });
  return best;
}
function hitRunners(x, y, R) {
  for (var k = runners.length - 1; k >= 0; k--) {
    var r = runners[k]; if (r.ph === 'gone' || r.ph === 'up' || now - r.hit < 0.35 || Math.hypot(r.x - x, r.y - y) > R + r.R) continue;
    r.hit = now; if (--r.hp <= 0) { catchRunner(r); runners.splice(k, 1); }
  }
}
function catchRunner(r) {
  var b = r.b, gold = b.gold, val = Math.max(12, r.n) * MAT[KINDS[b.kind].mat].val * curCfg.valMul * stat().value * (gold ? 8 : 4), n = gold ? 70 : 38, k;
  if (gear().hunter && run.hunt < 5) { run.hunt++; statCache = null; pops.push({ x: truck.x, y: truck.y - truck.R * 2.6, text: t('st_power') + ' +' + run.hunt * 15 + '%', c: '#8effa0', size: 20, t: 0, life: 1.5, vy: -20 }); rings.push({ x: truck.x, y: truck.y, r: truck.R * 3.5, t: 0, c: '94,224,122' }); }
  run.caught++; run.blds++; bump('runner', 1); bump('collapses', 1); orderProgress('runner', 1);
  S.coll[b.kind] = (S.coll[b.kind] || 0) + 1; S.coll.runner = (S.coll.runner || 0) + 1; if (gold) { S.coll.gold = (S.coll.gold || 0) + 1; bump('gold', 1); }
  var isNew = !S.flee[r.st]; S.flee[r.st] = (S.flee[r.st] || 0) + 1; dirty();
  addXp(Math.max(12, r.n));
  var id = MATOF[KINDS[b.kind].mat], q = matYield() * Math.max(12, r.n) * MATQ[id] * (gold ? 1.5 : 1); S.mats[id] = (S.mats[id] || 0) + q; run.mats[id] = (run.mats[id] || 0) + q; S.st.mats = (S.st.mats || 0) + q;
  for (k = 0; k < n; k++) { var a = Math.random() * 6.283, sp = rand(40, 230); chunks.push({ x: r.x, y: r.y, z: r.z + rand(4, 16), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rand(140, 380), s: rand(4, k % 5 ? 7 : 12), rot: rand(0, 6.28), vr: rand(-10, 10), c: k % 2 ? '#ffd23f' : b.top, c2: k % 2 ? '#c48a00' : b.side, age: 0, delay: rand(0.6, 1.1), mag: false, val: val / n, owner: null }); }
  var parts = (gold ? 2 : 1) + (gear().hunter ? 1 : 0); for (k = 0; k < parts; k++) dropShard('runner', r.x, r.y, 12, k * 0.08);
  heads.push({ x: r.x, y: r.y, z: r.z + 14, t: 0, T: 1.3, mood: 'dead', s: 1.5, vx: rand(-30, 30), seed: b.seed });
  rings.push({ x: r.x, y: r.y, r: gold ? 110 : 75, t: 0 }); pops.push({ x: r.x, y: r.y - 30, text: '+' + fmt(val), c: '#ffd23f', size: gold ? 30 : 24, t: 0, life: 1.4, vy: -26 });
  combo += 10; comboT = 2; slowmo = Math.max(slowmo, 0.3); flash = Math.max(flash, 0.22); trauma = Math.max(trauma, 0.6); run.time += 1;
  callout(isNew ? t('y_new', { name: t('y_' + r.st) }) : t('y_got'), gold ? 4 : 2); SFX.collapse(1); SFX.fx('caught', 1, voiceOf(b)); vibrate([30, 30, 60]);
}
// face of a standing building, drawn right after its front row so nearer buildings still cover it
// x = middle, y = bottom
var ROOF = ['bank', 'plant', 'stadium', 'castle'];
function roofPiece(g, lm, x, y, z) { var k = ROOF.indexOf(lm); if (k < 0) g.drawImage(Art.im.townhall, 0, 0, 256, 256, x - z / 2, y - z, z, z); else g.drawImage(Art.im.land, k * 256, 0, 256, 256, x - z / 2, y - z * 0.97, z, z); }
function faceRow(row) {
  for (var k = 0; k < buildings.length; k++) {
    var b = buildings[k]; if (b.collapsed || b.boss && 0 || !b.mood) continue;
    if (b.fa !== b.alive) { b.fa = b.alive; frontOf(b); }
    if (Art.ready && b.boss && row === b.y + (b.h >> 1) && b.alive / b.total > 0.7 && (b.born || 0) < now - 0.25) {
      var tq = worldToScreen((b.x + b.w / 2) * CELL, (row + 1) * CELL - zh(b.H)), tz = (b.lm === 'townhall' ? 74 : b.lm === 'stadium' ? 104 : 88) * cam.scale, tj = now - (b.hitAt || -9) < 0.15 ? 2 : 0;
      toScreen(); roofPiece(ctx, b.lm, tq.x + (Math.random() - 0.5) * tj, tq.y + tz * 0.03, tz); toWorld();
    }
    if (b.fr !== row || (b.born || 0) > now - 0.25) continue;
    var H = zh(b.H), p = worldToScreen(b.fx, (row + 1) * CELL - H * 0.8), s = (b.boss ? 9 : clamp(b.fw * 0.09, 3, 5.4)) * cam.scale;
    if (p.x < -80 || p.x > CW + 80 || p.y < -80 || p.y > CH + 80) continue;
    var dx = truck.x - b.fx, dy = truck.y - row * CELL, D = Math.hypot(dx, dy) || 1, shake = b.mood === 'scared' || b.mood === 'beg' ? 1.3 * cam.scale : 0;
    toScreen(); Faces.draw(ctx, p.x + (Math.random() - 0.5) * shake * 2, p.y + (Math.random() - 0.5) * shake, s, b.mood, { t: now, seed: b.seed, lx: dx / D, ly: dy / D, lm: b.lm, lite: s < 6 }); toWorld();
  }
}
function frontOf(b) {
  for (var y = b.y + b.h - 1; y >= b.y; y--) {
    // the longest unbroken stretch of wall, so a face never hangs over a hole
    var x0 = -1, x1 = -2, st = -1; for (var x = b.x; x <= b.x + b.w; x++) { var on = x < b.x + b.w && mat[y * GW + x] && bid[y * GW + x] === b.id; if (on && st < 0) st = x; if (!on && st >= 0) { if (x - 1 - st > x1 - x0) { x0 = st; x1 = x - 1; } st = -1; } }
    if (x0 >= 0 && x1 - x0 >= 1 || x0 >= 0 && y === b.y) { b.fr = y; b.born = Math.max(spawnT[y * GW + x0], spawnT[y * GW + x1]); b.fx = (x0 + x1 + 1) / 2 * CELL; b.fw = (x1 - x0 + 1) * CELL; return; }
  }
  b.fr = -1;
}
function toScreen() { ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, shakeX * DPR, shakeY * DPR); }
function toWorld() { ctx.restore(); }
function drawRunner(r) {
  toScreen();
  var s = cam.scale, b = r.b, p = worldToScreen(r.x, r.y), z = r.z * ZS * s, up = r.ph === 'up' ? clamp(r.pt / 0.35, 0, 1) : 1, still = r.ph === 'fake', leg = (still ? 0 : 9) * s * up;
  var moving = r.ph === 'run' || r.ph === 'gone', bob = moving ? Math.abs(Math.sin(r.step)) * 3 * s : r.ph === 'pant' ? Math.sin(now * 12) * 1.2 * s : 0;
  if (r.ph === 'pant' && r.pt < 0) p.x += Math.sin(now * 55) * 1.6 * s;
  var w = r.w * s, d = r.d * VK * s, H = r.H * ZB * s * 0.95, sq = r.ph === 'up' ? 1 + Math.sin(up * 3.14) * 0.25 : r.ph === 'pant' ? 0.94 + 0.05 * Math.sin(now * 12) : 1, lean = moving ? Math.cos(r.a) * 0.12 + (r.b.H > 16 ? Math.sin(r.step * 0.5) * 0.13 : 0) : r.ph === 'taunt' ? Math.sin(now * 16) * 0.12 : 0;
  ctx.fillStyle = 'rgba(20,30,20,0.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.55, d * 0.4, 0, 0, 6.283); ctx.fill();
  var y = p.y - z - leg - bob;
  if (leg > 0) Faces.legs(ctx, p.x, y - 1, w, leg + bob, moving ? r.step : 0, b.gold ? '#7b3fe4' : '#e8443a');
  ctx.translate(p.x, y); ctx.rotate(lean); ctx.scale(2 - sq, sq);
  if (Art.ready) ctx.drawImage(r.cv || (r.cv = runnerBody(r)), -w / 2, -H - d, w, H + d); else {
  ctx.fillStyle = b.side; ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-w / 2, -H, w, H); ctx.fill(); ctx.stroke();
  ctx.fillStyle = b.top; ctx.beginPath(); ctx.rect(-w / 2, -H - d, w, d); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-w / 2 + 2, -H - d + 2, w * 0.4, d * 0.4); }
  if (now - r.hit < 0.15) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-w / 2, -H - d, w, H + d); }
  if (b.gold) { var g = (now * 1.5) % 1; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-w / 2 + g * w, -H - d, w * 0.08, H + d); }
  var tx = truck.x - r.x, ty = truck.y - r.y, D = Math.hypot(tx, ty) || 1, mood = { up: 'scream', run: 'panic', pant: 'pant', fake: 'whistle', hide: 'peek', taunt: 'taunt', gone: 'cheer' }[r.ph]; if (r.ph === 'pant' && r.pt < 0) mood = 'beg';
  Faces.draw(ctx, 0, -H * 0.86, clamp(r.w * 0.125, 4.6, 7) * s, mood, { t: now, seed: b.seed, lx: tx / D, ly: ty / D });
  toWorld();
}
function drawHeads() {
  for (var k = 0; k < heads.length; k++) {
    var h = heads[k], u = h.t / h.T, p = scr(h.x + (h.vx || 0) * h.t, h.y, h.z + 60 * h.t - 34 * h.t * h.t); ctx.save(); ctx.globalAlpha = clamp((1 - u) * 2.4, 0, 1); ctx.translate(p.x, p.y); ctx.rotate((h.vx || 0) * 0.02 * h.t * 3);
    Faces.draw(ctx, 0, 0, (4.5 + 2.5 * Math.min(1, h.t * 5)) * cam.scale * h.s, h.mood, { t: now, seed: h.seed, lm: h.lm }); ctx.restore();
  }
}

// arrow to the landmark when it is off screen, and the thumb stick
function drawGuide() {
  if (!run || run.over) return;
  if (boss && !boss.collapsed) {
    var p = worldToScreen((boss.x + boss.w / 2) * CELL, (boss.y + boss.h / 2) * CELL), m = 46;
    if (p.x < 0 || p.x > CW || p.y < 0 || p.y > CH) {
      var a = Math.atan2(p.y - CH / 2, p.x - CW / 2), x = clamp(p.x, m, CW - m), y = clamp(p.y, m + 60, CH - m), k = !run.boss && run.time <= 40 ? 1.9 + Math.sin(now * 9) * 0.35 : 1 + Math.sin(now * 6) * 0.1; if (k > 1.3) { x = clamp(p.x, m + 14, CW - m - 14); y = clamp(p.y, m + 90, CH - m - 14); }
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
      ctx.fillStyle = '#ff5e57'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-10, -15); ctx.lineTo(-4, 0); ctx.lineTo(-10, 15); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  if (run.time < 10 && !run.over) {
    var vg = ctx.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.45, CW / 2, CH / 2, Math.max(CW, CH) * 0.65);
    vg.addColorStop(0, 'rgba(255,40,30,0)'); vg.addColorStop(1, 'rgba(255,40,30,' + (0.28 + 0.14 * Math.sin(now * 7)).toFixed(3) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, CW, CH);
  }
  runners.forEach(function (r) { // small arrow so nobody gets away unseen
    if (r.ph === 'gone') return;
    var q = worldToScreen(r.x, r.y - 20); if (q.x > 0 && q.x < CW && q.y > 0 && q.y < CH) return;
    var an = Math.atan2(q.y - CH / 2, q.x - CW / 2), ax = clamp(q.x, 34, CW - 34), ay = clamp(q.y, 100, CH - 34);
    ctx.save(); ctx.translate(ax, ay); ctx.fillStyle = r.b.gold ? '#ffd23f' : r.b.top; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(an); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(21, -8); ctx.lineTo(21, 8); ctx.fill(); ctx.restore();
    Faces.draw(ctx, 0, -4, 6, 'panic', { t: now, seed: r.b.seed, lx: 0, ly: 0, lite: true }); ctx.restore();
  });
  if (input.active && !input.mouse) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(input.ox, input.oy, STICK, 0, 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(input.sx, input.sy, 20, 0, 6.283); ctx.fill();
  }
}

// ---------- a run ----------
var BOOST = [
  { id: 'fuel', cost: { wood: 90, brick: 40 }, ic: ICONS.time, col: '#35b850' },
  { id: 'head', cost: { brick: 80, glass: 30 }, ic: ICONS.xp, col: '#8a4fd8' },
  { id: 'scrap', cost: { wood: 60, stone: 60 }, ic: ICONS.value, col: '#c98b4e' },
  { id: 'gold', cost: { glass: 50, stone: 50 }, ic: ICONS.power, col: '#d9a400' },
  { id: 'tnt', cost: { wood: 80, steel: 25 }, ic: ICONS.w_tnt, col: '#e23b3b' }
];
function runTime() { return 75 + 2 * lv('time') + 3 * perk('time'); }
function startRun(pre) {
  SFX.track('fight'); SFX.init(pre === true);
  hub.hidden = true; result.hidden = true; home.hidden = true; setEl.hidden = true;
  var boost = {};
  BOOST.forEach(function (b) { if ((S.boosts[b.id] || 0) > 0 && !S.boostOff[b.id]) { S.boosts[b.id]--; boost[b.id] = true; } });
  bump('runs', 1);
  run = { site: S.stage, time: runTime() + (boost.fuel ? 15 : 0), xp: 0, lvl: 1, need: S.st.runs === 1 ? 8 : xpNeed(1), picks: S.st.runs > 1 ? 1 : 0, extra: perk('start') + (boost.head ? 2 : 0), lvAt: S.st.runs > 1 ? 6 : 4, w: {}, p: {}, evo: {}, cd: {}, mats: {}, coins: 0, blocks: 0, blds: 0, parts: 0, wave: 0, boss: false, bossLeft: 0, cleared: false, caught: 0, lost: 0, hunt: 0, rerolls: 1 + Math.floor(fac('radar') / 2), by: {}, boost: boost, first: S.st.runs === 1, pickT: 0 };
  if (boost.tnt) run.w.tnt = 2;
  statCache = null; clearFx(); chunks.length = 0; pops.length = 0; dusts.length = 0; loot.length = 0; combo = 0; freeze = 0;
  input.thr = 0; input.active = false;
  genStage(run.site, true, 0, S.st.runs);
  truck.x = ((Math.floor(curCfg.nbx / 2) + 0.5) * BW + ROAD / 2) * CELL; // facing buildings, landmark straight ahead
  truck.y = (curCfg.nby * BH + ROAD / 2) * CELL;
  truck.a = -Math.PI / 2; truck.spd = 0; truck.R = stat().R;
  clearAroundTruck(); markRunners();
  crews.length = 0; syncCrews();
  cam.x = truck.x; cam.y = truck.y; ball.x = truck.x; ball.y = truck.y;
  stageState = 'play';
  banner(t('r_site', { n: run.site }), t('r_goal', { name: t('k_' + landOf(run.site).id) }));
  updateHud(true); save();
}
function paused() { return !pick.hidden || !pauseEl.hidden || !clearEl.hidden; }
function bossDown(B) {
  if (run.boss) { run.time += 8; return; }
  run.boss = true; run.bossLeft = run.time; run.time += 10;
  var s = run.site;
  S.bossBeaten = true;
  S.bp += 1; S.bpTotal += 1; run.bp = 1;
  if (s >= S.maxStage) { S.maxStage = s + 1; run.unlocked = true; }
  S.st.maxStage = Math.max(S.st.maxStage || 1, S.maxStage);
  dirty();
  run.wonT = 1.5; // let the fall be seen, then offer the next site
  setTimeout(function () { banner(t('landmark', { name: t('k_' + landOf(s).id) }), t('r_unlocked', { n: s + 1 })); }, 300);
}
// three stars per site: landmark down, with time to spare, whole district flattened
function siteStars() { return [run.boss, run.boss && run.bossLeft >= 25, run.cleared]; }
function endRun() {
  if (!run || run.over) return;
  run.over = true; run.overT = 0;
  var got = siteStars(), old = S.sites[run.site] || [0, 0, 0], fresh = 0;
  got.forEach(function (g, i) { if (g && !old[i]) { old[i] = 1; fresh++; } });
  S.sites[run.site] = old;
  S.bp += fresh; S.bpTotal += fresh; run.fresh = fresh;
  if (fresh) dirty();
  if (run.lvl > (S.st.level || 0)) S.st.level = run.lvl;
  orderProgress('runs', 1); orderProgress('level', run.lvl, true);
  S.shopRuns = (S.shopRuns || 0) + 1;
  if (S.shopRuns >= 2) restock();
  // collect what is still flying
  chunks.forEach(function (c) { S.coins += c.val; run.coins += c.val; }); chunks.length = 0;
  loot.forEach(function (L) { takeShard(L); }); loot.length = 0;
  if (run.blocks > 20) { S.last = { coins: run.coins, mats: Object.assign({}, run.mats) }; S.loads = 0; S.crateN = 0; }
  banner(run.quit ? t('r_done') : t('r_timeup')); SFX.fanfare();
  save();
}

// ---------- level up: pick 1 of 3 ----------
var slowmo = 0, comboLv = 0, tickS = -1;
var pick = el('div', 'rover', 'pick'), hub = el('div', 'rover', 'hub'), result = el('div', 'rover', 'result'), pauseEl = el('div', 'rover', 'pause'), clearEl = el('div', 'rover', 'clear');
function el(tag, cls, id) { var e = document.createElement(tag); e.className = cls; e.id = id; e.hidden = true; document.body.appendChild(e); e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); }); return e; }
var offers = [];
function rollOffers() {
  var out = [], pool = [];
  WEP.forEach(function (w) {
    var l = run.w[w.id] || 0;
    if (l >= WMAX && !run.evo[w.id] && P(w.evo)) { out.push({ kind: 'evo', id: w.id }); return; }
    if (l ? l < WMAX : owned(w.id) && Object.keys(run.w).length < SLOTW) pool.push({ kind: 'w', id: w.id, wt: l ? 5 : 2 });
  });
  PAS.forEach(function (p) {
    var l = P(p.id);
    if (l ? l < PMAX : Object.keys(run.p).length < SLOTP) {
      var fits = WEP.some(function (w) { return w.evo === p.id && run.w[w.id]; });
      pool.push({ kind: 'p', id: p.id, wt: l ? 1.4 : fits ? 3 : 0.9 });
    }
  });
  // the first pick of a run is always a weapon: that is what makes runs different
  if (!Object.keys(run.w).length) pool = pool.filter(function (o) { return o.kind === 'w'; });
  out = out.slice(0, 2);
  while (out.length < 3 && pool.length) {
    var sum = 0; pool.forEach(function (o) { sum += o.wt; });
    var x = Math.random() * sum, k = 0; while (k < pool.length - 1 && (x -= pool[k].wt) > 0) k++;
    out.push(pool.splice(k, 1)[0]);
  }
  if (out.length < 3) out.push({ kind: 'x', id: 'cash' });
  offers = out;
}
function openPick() {
  pup(); rollOffers();
  if (offers.length === 1) { var c = 40 * curCfg.valMul * stat().value; S.coins += c; run.coins += c; run.picks--; return; } // everything maxed: no pointless choice
  renderPick(); pick.hidden = false; run.pickAt = performance.now(); SFX.upgrade(); }
function pips(n, m) { var h = ''; for (var k = 0; k < m; k++) h += '<i class="' + (k < n ? 'on' : '') + '"></i>'; return '<span class="pips">' + h + '</span>'; }
function renderPick() {
  var h = '<div class="pk"><h2>' + (Object.keys(run.w).length || run.lvl > 1 ? t('r_levelup', { n: Math.max(1, run.lvl - run.picks + 1) }) : t('r_start_pick')) + '</h2><div class="cards">';
  offers.forEach(function (o, i) {
    var col, ic, nm, ds, sub = '', l;
    if (o.kind === 'x') { col = '#35b850'; ic = ICONS.value; nm = t('x_' + o.id); ds = t('xd_' + o.id); }
    else if (o.kind === 'p') { l = P(o.id); col = pas(o.id).col; ic = pas(o.id).ic; nm = t('p_' + o.id); ds = t('pd_' + o.id); sub = pips(l + 1, PMAX); var ws = WEP.filter(function (w) { return w.evo === o.id && run.w[w.id] && !run.evo[w.id]; })[0]; if (ws) sub += '<em>' + t('r_evolves', { name: t('w_' + ws.id) }) + '</em>'; }
    else { var w = wep(o.id); l = run.w[o.id] || 0; col = w.col; ic = ICONS[(o.kind === 'evo' ? 'e_' : 'w_') + o.id] || ICONS['w_' + o.id]; nm = o.kind === 'evo' ? t('e_' + o.id) : t('w_' + o.id); ds = o.kind === 'evo' ? t('ed_' + o.id) : l ? t('wu_' + o.id) : t('wd_' + o.id); sub = o.kind === 'evo' ? '<em class="ev">' + t('r_evolution') + '</em>' : pips(l + 1, WMAX) + '<em>' + t('r_needs', { name: t('p_' + w.evo) }) + '</em>'; if (o.kind === 'w' && !l) sub = '<em class="nw">' + t('r_new') + '</em>' + sub; }
    h += '<button class="cd ' + o.kind + '" data-i="' + i + '"><span class="ci" style="background:' + col + '">' + ic + '</span><b>' + nm + '</b><small>' + ds + '</small>' + sub + '</button>';
  });
  h += '</div><button class="act' + (run.rerolls ? ' can' : '') + '" id="reroll"' + (run.rerolls ? '' : ' disabled') + '>' + t('r_reroll', { n: run.rerolls }) + '</button></div>';
  pick.innerHTML = h;
  pick.querySelectorAll('.cd').forEach(function (b) { b.onclick = function () { choose(+b.getAttribute('data-i')); }; });
  $('reroll').onclick = function () { if (!run.rerolls) return; run.rerolls--; rollOffers(); renderPick(); SFX.pop(); };
}
function choose(i, force) {
  if (!run || !offers[i] || (!force && performance.now() - run.pickAt < 250)) return;
  var o = offers[i];
  if (o.kind === 'w') run.w[o.id] = (run.w[o.id] || (mastery(o.id) >= MASTER ? 1 : 0)) + 1;
  else if (o.kind === 'p') run.p[o.id] = P(o.id) + 1;
  else if (o.kind === 'evo') {
    run.evo[o.id] = true; bump('evos', 1); orderProgress('evos', 1);
    var isNew = !S.codex[o.id]; S.codex[o.id] = (S.codex[o.id] || 0) + 1;
    if (o.id === 'laser') beam = null; if (o.id === 'twister') twisters = [];
    banner(t('e_' + o.id) + '!', isNew ? t('r_codex') : ''); SFX.fx('evo'); flash = 0.4;
  } else { var c = 60 * curCfg.valMul * stat().value; S.coins += c; run.coins += c; }
  statCache = null;
  run.picks--; pick.hidden = true; run.pickT = 0.25;
  if (o.kind !== 'evo') SFX.fx('card'); if (run.lvl > 1) levelBlast(); updateHud(true);
}

// ---------- combo meter ----------
var cb = document.createElement('div'); cb.id = 'cb'; cb.className = 'hud'; cb.hidden = true; cb.innerHTML = '<b></b><div class="bar"><i></i></div>'; document.body.appendChild(cb);
var co = document.createElement('div'); co.id = 'co'; co.className = 'hud'; document.body.appendChild(co);
function callout(s, l) {
  co.textContent = s; co.className = 'hud'; void co.offsetWidth; co.className = 'hud go l' + l;
  trauma = Math.min(0.7, trauma + 0.15); SFX.fx('evo', 0.8);
}
function updateCombo() {
  var on = !!run && !run.over && combo >= 6 && comboT > 0; cb.hidden = !on; if (!on) return;
  cb.firstChild.textContent = 'x' + combo; cb.className = 'hud l' + comboLv;
  cb.querySelector('i').style.width = clamp(comboT / 1.6 * 100, 0, 100).toFixed(0) + '%';
}

// ---------- in-run HUD ----------
document.body.classList.add('rush');
var rh = document.createElement('div'); rh.className = 'hud'; rh.id = 'rh';
rh.innerHTML = '<div id="xpb"><i></i><span></span></div><div id="tm"></div><div id="bb"><span></span><div class="bar"><i></i></div><small></small></div>';
var TARGET = svg('<circle cx="12" cy="12" r="10" fill="#fff" stroke="#1d2333" stroke-width="2"/><circle cx="12" cy="12" r="6.500" fill="#ff4d4d"/><circle cx="12" cy="12" r="2.600" fill="#fff"/>');
document.body.appendChild(rh);
var mh = document.createElement('div'); mh.id = 'mh'; mh.className = 'pill'; $('left').appendChild(mh);
var ld = document.createElement('div'); ld.className = 'hud'; ld.id = 'ld'; document.body.appendChild(ld);
var pb = document.createElement('button'); pb.className = 'icobtn'; pb.id = 'pbtn'; pb.setAttribute('aria-label', 'Pause'); pb.innerHTML = svg('<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="#fff"/>');
$('right').insertBefore(pb, $('music'));
pb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
pb.addEventListener('click', openPause);
var hudT = 0, ldKey = '';
function updateHud(force) {
  if (!force && --hudT > 0) return;
  hudT = 5;
  updateCombo();
  updateKeyHint();
  var on = !!run && !run.over;
  $('top').hidden = !run; rh.hidden = !run; ld.hidden = !run; pb.hidden = !on;
  if (!run) return;
  $('cashv').textContent = fmt(S.coins);
  $('cash').classList.toggle('bump', cashBump > 0);
  mh.innerHTML = MATS.filter(function (m) { return run.mats[m] >= 1; }).map(function (m) { return '<span>' + ICONS[m] + fmt(run.mats[m]) + '</span>'; }).join('');
  mh.hidden = !mh.innerHTML;
  rh.querySelector('#xpb i').style.width = Math.min(100, run.xp / run.need * 100).toFixed(1) + '%';
  rh.querySelector('#xpb span').textContent = t('lv', { n: run.lvl });
  var tl = Math.max(0, Math.ceil(run.time)), tm = $('tm');
  tm.textContent = Math.floor(tl / 60) + ':' + ('0' + tl % 60).slice(-2); tm.classList.toggle('low', tl <= 10);
  var bb = $('bb'), won = run.boss, up = boss && !boss.collapsed, left = won ? Math.min(100, Math.floor(progress() / 0.85 * 100)) : 0;
  bb.hidden = !up && !won; bb.classList.toggle('won', won);
  var gn = $('gonext'); if (!gn) { gn = document.createElement('button'); gn.id = 'gonext'; gn.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); gn.onclick = function () { if (run && run.boss && !run.over && !paused()) { SFX.init(); SFX.fx('click'); run.quit = true; endRun(); } }; bb.appendChild(gn); }
  gn.hidden = !won || run.over || run.wonT > 0; if (won) gn.textContent = t('next_site', { n: run.site + 1 }) + ' ▶';
  bb.querySelector('small').textContent = won ? run.wave ? t('ot', { n: run.wave + 1 }) + ' · ' + left + '%' : t('won_pct', { n: left }) : t('goal_hint');
  if (won) { bb.querySelector('span').textContent = '✓ ' + t('won'); bb.querySelector('.bar i').style.width = left + '%'; }
  if (up && !won) { bb.querySelector('span').innerHTML = TARGET + t('k_' + boss.lm); bb.querySelector('.bar i').style.width = (Math.max(0, (boss.alive / boss.total - 0.4) / 0.6) * 100).toFixed(1) + '%'; }
  var key = JSON.stringify([run.w, run.p, run.evo]);
  if (key !== ldKey) {
    ldKey = key;
    ld.innerHTML = '<div>' + Object.keys(run.w).map(function (id) { return '<span class="lb' + (run.evo[id] ? ' ev' : '') + '" style="background:' + wep(id).col + '">' + (run.evo[id] && ICONS['e_' + id] || ICONS['w_' + id]) + '<b>' + (run.evo[id] ? '★' : run.w[id]) + '</b></span>'; }).join('') + '</div><div>' + Object.keys(run.p).map(function (id) { return '<span class="lb sm" style="background:' + pas(id).col + '">' + pas(id).ic + '<b>' + run.p[id] + '</b></span>'; }).join('') + '</div>';
  }
}
// The district is flat: say clearly that the site is won, then let the player choose between leaving and overtime.
// opens twice at most: when the landmark falls (boss) and when the whole district is flat
function openClear(boss) {
  pup(); input.keys = {}; run.clearAt = performance.now(); run.clearBoss = !!boss;
  var st = siteStars();
  clearEl.innerHTML = '<div class="pk panel res new"><h2>' + t('clr_title') + '</h2><div class="stz">' + ['r_s1', 'r_s2', 'r_s3'].map(function (k, i) { return '<div class="' + (st[i] ? 'on' : '') + '"><b>★</b><small>' + t(k) + '</small></div>'; }).join('') + '</div>' +
    '<div class="rr"><span>' + ICONS.coin + fmt(run.coins) + '</span></div><button class="big go" id="chome">' + t('claim_next', { n: run.site + 1 }) + '</button><button class="big gray" id="cmore">' + (boss ? t('keep_on', { n: Math.ceil(run.time) }) : t('clr_more', { n: waveTime(run.wave) })) + '</button><p class="un">' + t(boss ? 'keep_sub' : 'clr_sub') + '</p></div>';
  clearEl.hidden = false; $('cmore').onclick = function () { leaveClear(true); }; $('chome').onclick = function () { leaveClear(false); };
  var n = 0; st.forEach(function (g, i) { if (g) { var k = n++; setTimeout(function () { if (!clearEl.hidden) SFX.fx('star', 1, 1 + k * 0.12); }, 260 + i * 260); } });
}
function leaveClear(more, force) {
  if (clearEl.hidden || !force && performance.now() - run.clearAt < 350) return;
  clearEl.hidden = true; if (more && run.clearBoss) updateHud(true); else if (more) { nextStage(); banner(t('ot', { n: run.wave + 1 }), t('clr_sub')); } else { run.quit = true; endRun(); }
}
function unpause() { pauseEl.hidden = true; SFX.hold(false); }
function openPause() {
  if (!run || run.over || !pick.hidden || !clearEl.hidden) return;
  pup();
  pauseEl.innerHTML = '<div class="pk panel"><h2>' + t('r_paused') + '</h2><button class="big go" id="pres">' + t('r_resume') + '</button>' + optsHtml() + '<button class="big gray" id="pend">' + (run.boss ? t('claim_next', { n: run.site + 1 }) : t('r_endrun')) + '</button></div>';
  pauseEl.hidden = false; SFX.hold(true); bindOpts(pauseEl, function () { openPause(); updateHud(true); });
  $('pres').onclick = unpause;
  $('pend').onclick = function () { unpause(); run.quit = true; endRun(); };
}
function byHtml() {
  var L = Object.keys(run.by).map(function (k) { return { k: k, v: run.by[k] }; }).sort(function (a, b) { return b.v - a.v; }), tot = L.reduce(function (a, b) { return a + b.v; }, 0), top = L[0]; if (!tot) return '';
  return '<div class="by"><small>' + t('by_title') + '</small>' + L.slice(0, 4).map(function (o) {
    var w = wep(o.k); return '<div><span class="si" style="background:' + (w ? w.col : { ram: '#ff9f43', crew: '#3d8bd0', skill: '#8a4fd8' }[o.k]) + '">' + (w ? run.evo[o.k] && ICONS['e_' + o.k] || ICONS['w_' + o.k] : o.k === 'crew' ? ICONS.crew : o.k === 'skill' ? ICONS.xp : ICONS.power) + '</span><b>' + (w ? t((run.evo[o.k] ? 'e_' : 'w_') + o.k) : o.k === 'crew' ? t('crew') : t('by_' + o.k)) + '</b><span class="bar"><i style="width:' + (o.v / top.v * 100).toFixed(0) + '%"></i></span><em>' + Math.round(o.v / tot * 100) + '%</em></div>'; }).join('') + '</div>';
}
// quiet tap for every button that has no sound of its own
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.tab,.x,.pc,.slot,.pager .ar,.opt,#sclose,#pres,#pend,#again,#nexts,#toyard,#hset,#mbtn'); if (b) { SFX.init(); SFX.fx('click'); } }, true);
function showResult() {
  var open = S.maxStage > run.site, st = siteStars(), h = '<div class="pk panel res"><h2>' + (run.boss ? t('r_win') : t('r_lose', { name: t('k_' + landOf(run.site).id) })) + '</h2><div class="stz">';
  ['r_s1', 'r_s2', 'r_s3'].forEach(function (k, i) { h += '<div class="' + (st[i] ? 'on' : '') + '"><b>★</b><small>' + t(k) + '</small></div>'; });
  h += '</div><div class="rr"><span>' + ICONS.coin + fmt(run.coins) + '</span>' + MATS.filter(function (m) { return run.mats[m] >= 1; }).map(function (m) { return '<span>' + ICONS[m] + fmt(run.mats[m]) + '</span>'; }).join('') +
    ((run.bp || 0) + run.fresh ? '<span>' + ICONS.bp + ((run.bp || 0) + run.fresh) + '</span>' : '') + (run.parts ? '<span>' + ICONS.wrench + run.parts + '</span>' : '') + (run.caught ? '<span class="ct"><canvas width="64" height="64"></canvas>x' + run.caught + '</span>' : '') + '</div>' +
    byHtml() + (run.unlocked ? '<p class="un">' + t('r_unlocked', { n: run.site + 1 }) + '</p>' : !run.boss && !open ? '<p class="un need">' + t('need_boss', { name: t('k_' + landOf(run.site).id), n: run.site + 1 }) + '</p>' : '') + bestBtn() +
    (run.boss && open ? '<button class="big go" id="nexts">' + t('next_site', { n: run.site + 1 }) + '</button><div class="btns"><button class="big gray" id="again">' + t('h_again') + '</button>' : '<button class="big go" id="again">' + t('h_again') + '</button><div class="btns">' + (open ? '<button class="big gray" id="nexts">' + t('next_site', { n: run.site + 1 }) + '</button>' : '')) + '<button class="big gray" id="toyard">' + t('h_home') + '</button>' + (Platform.ads.rewardedAvailable() && !run.x2 ? '<button class="big ad" id="rx2">' + t('r_x2') + '</button>' : '') + '</div></div>';
  result.innerHTML = h;
  if (result.hidden && !run.shown) { run.shown = true; result.firstChild.classList.add('new'); var sn = 0; st.forEach(function (g, i) { if (g) { var n = sn++; setTimeout(function () { if (!result.hidden) SFX.fx('star', 1, 1 + n * 0.12); }, 260 + i * 260); } }); }
  result.hidden = false;
  var fc = result.querySelector('.ct canvas'); if (fc) Faces.draw(fc.getContext('2d'), 32, 24, 13, 'dead', { t: 0, seed: 0 });
  var r = run;
  result.querySelectorAll('[data-act]').forEach(function (b) { b.onclick = function () { SFX.init(); hubAct(b.getAttribute('data-act'), b.getAttribute('data-arg')); }; });
  bindOpen(result);
  function go(site) { withAd(function () { return Platform.ads.showInterstitial('run_end'); }, function () { leaveRun(); S.stage = clamp(site, 1, S.maxStage); startRun(); }); }
  $('again').onclick = function () { go(r.site); };
  if ($('nexts')) $('nexts').onclick = function () { go(r.site + 1); };
  $('toyard').onclick = function () { withAd(function () { return Platform.ads.showInterstitial('run_end'); }, toYard); };
  if ($('rx2')) $('rx2').onclick = function () { this.disabled = true; withAd(function () { return Platform.ads.showRewarded('run_x2'); }, function (ok) { if (ok) { r.x2 = true; S.coins += r.coins; for (var m in r.mats) S.mats[m] += r.mats[m]; } save(); if (run === r) showResult(); }); };
}
function leaveRun() {
  if (run && run.unlocked) S.stage = S.maxStage;
  ensureOrders(); ensureDeals(); if (!S.stock) restock();
  run = null; result.hidden = true; clearFx(); statCache = null;
}
function toYard() { leaveRun(); hubTab = 'truck'; goHome(); save(); }

// computers get a picture of the keys until they have been used; phones keep the drag hand
var keyHint = document.createElement('div'); keyHint.id = 'kh'; keyHint.className = 'hud'; keyHint.hidden = true;
keyHint.innerHTML = '<div class="kc"><i class="k1">W</i><i>A</i><i>S</i><i>D</i></div><b>' + t('k_or') + '</b><div class="kc"><i class="k1">↑</i><i>←</i><i>↓</i><i>→</i></div><span></span>';
document.body.appendChild(keyHint);
var touched = false;
window.addEventListener('pointerdown', function (e) { touched = e.pointerType === 'touch'; }, true);
function pcKeys() { return !touched && !!window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches; }
function updateKeyHint() {
  if (!S.tutKeys && keyTime > 0.6) { S.tutKeys = true; save(); }
  var lost = !document.hasFocus(), show = !!run && !run.over && !paused() && pcKeys() && (!S.tutKeys || lost);
  keyHint.hidden = !show;
  if (show) keyHint.lastChild.textContent = lost ? t('k_click') : t('k_drive');
}

// ---------- input: touch = floating thumb stick; mouse = hold to drive to the pointer; keys = WASD / arrows ----------
var STICK = 52;
function pdown(e) {
  SFX.init();
  if (!run) { pokeHome(e.clientX, e.clientY); return; }
  if (run.over || paused()) return;
  input.mouse = e.pointerType === 'mouse';
  input.active = true; input.sx = input.ox = e.clientX; input.sy = input.oy = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  e.preventDefault();
}
function pmove(e) {
  if (!input.active) return;
  input.sx = e.clientX; input.sy = e.clientY;
  if (input.mouse) return;
  var dx = input.sx - input.ox, dy = input.sy - input.oy, d = Math.hypot(dx, dy);
  if (d < 7) return;
  if (d > STICK) { input.ox = input.sx - dx / d * STICK; input.oy = input.sy - dy / d * STICK; }
  steer(dx, dy, clamp(d / 34, 0.45, 1));
}
function steer(dx, dy, thr) { var wy = dy / VK, l = Math.hypot(dx, wy) || 1; input.dx = dx / l; input.dy = wy / l; input.thr = thr; }
function followMouse() {
  if (!input.active || !input.mouse) return;
  var p = worldToScreen(truck.x, truck.y), dx = input.sx - p.x, dy = input.sy - p.y, d = Math.hypot(dx, dy);
  if (d > 8) steer(dx, dy, clamp(d / 70, 0.2, 1)); else input.thr = 0;
}
function pup() { input.active = false; input.thr = 0; }
cv.addEventListener('pointerdown', pdown); cv.addEventListener('pointermove', pmove); cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup);
window.addEventListener('keydown', function (e) {
  SFX.init();
  if (!run) { if (e.code === 'Escape') { if (!setEl.hidden) setEl.hidden = true; else if (!hub.hidden) closeHub(); } else if (e.code === 'Enter' && hub.hidden && setEl.hidden && !home.hidden && !e.repeat) { e.preventDefault(); startRun(); } return; }
  if (!clearEl.hidden) { if (e.code === 'Enter' && !e.repeat) { e.preventDefault(); leaveClear(false); } }
  else if (!pick.hidden) { var n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code]; if (n != null) choose(n); }
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (!pauseEl.hidden) unpause(); else openPause(); }
  if (Keys.isDrive(e.code) && input.active) pup(); // keyboard wins over a held mouse button
  input.keys[e.code] = true;
  if (e.code.indexOf('Arrow') === 0) e.preventDefault();
});
window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });
window.addEventListener('blur', function () { input.keys = {}; pup(); });
['mute', 'music'].forEach(function (id) { $(id).addEventListener('pointerdown', function (e) { e.stopPropagation(); }); });
$('music').addEventListener('click', function () { SFX.init(); SFX.setMusic(!SFX.isMusicOn()); setMuteIcon(); });
$('mute').addEventListener('click', function () { SFX.init(); SFX.setMuted(!SFX.isMuted()); setMuteIcon(); save(); });
document.addEventListener('visibilitychange', function () { if (document.hidden) save(); syncPlay(); });

// ---------- platform signals: one place decides, so start and stop always come in pairs ----------
var playing = false, hadInput = false, adBusy = false;
['pointerdown', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { hadInput = true; }, true); });
function syncPlay() {
  // picking an upgrade counts as playing; the pause menu, results, home and a hidden tab do not
  var on = hadInput && !!run && !run.over && pauseEl.hidden && !document.hidden && !adBusy;
  if (on === playing) return;
  playing = on; if (on) Platform.gameplayStart(); else Platform.gameplayStop();
}
// silence and wait while an ad may be showing, then carry on whatever the ad did
function withAd(show, next) {
  if (adBusy) return; adBusy = true; syncPlay(); SFX.hold(true);
  var end = function (ok) { if (!adBusy) return; adBusy = false; SFX.hold(false); next(ok === true); };
  try { Promise.resolve(show()).then(end, function () { end(false); }); } catch (e) { end(false); }
}
window.addEventListener('pagehide', save);

// ---------- save ----------
function defaults() {
  return { v: 1, coins: 0, gems: 0, bp: 0, bpTotal: 0, mats: {}, lv: {}, stage: 1, maxStage: 1, veh: 'loader', owned: ['loader'], crew: 0, muted: false, tutDrive: false, bossBeaten: false,
    shards: {}, parts: {}, eq: {}, st: {}, ach: {}, coll: {}, lab: {}, arms: {}, mast: {}, fac: {}, codex: {}, flee: {}, sites: {}, boosts: {}, boostOff: {}, orders: null, deals: null, stock: null, shopRuns: 0, rerollN: 0, scrapAt: 0, seen: {} };
}
function load() {
  var raw = Platform.storage.get(SAVE_KEY), d = defaults();
  if (raw) { try { var o = JSON.parse(raw); for (var k in o) if (o[k] != null) d[k] = o[k]; } catch (e) {} }
  return d;
}
function save() { if (!S) return; S.muted = SFX.isMuted(); Platform.storage.set(SAVE_KEY, JSON.stringify(S)); }

// ---------- main loop ----------
var last = 0, saveT = 0, SIM = 1;
try { SIM = Math.max(1, Math.min(20, parseInt(new URLSearchParams(location.search).get('sim'), 10) || 1)); } catch (e) {}
function frame(ts) {
  requestAnimationFrame(frame);
  var rdt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts;
  if (document.hidden) return;
  if (SIM > 1) { for (var n = 0; n < SIM; n++) step(1 / 60); } else step(rdt);
  syncPlay();
  if (!run) homeTick(rdt);
  draw(); updateHud();
}
function step(dt) {
  if (window.__bot) window.__bot(dt);
  if (!run || paused()) return;
  if (slowmo > 0) { slowmo -= dt; dt *= 0.35; }
  flash = Math.max(0, flash - dt * 2.5); cashBump -= dt; freezeCool -= dt;
  if (freeze > 0) { freeze -= dt; return; }
  now += dt;
  if (run.over) { run.overT += dt; runQueue(); updateCam(dt); tickFx(dt); tickSparks(dt); if (run.overT > 1.3 && result.hidden) showResult(); }
  else {
    followMouse(); updateTruck(dt); updateCrews(dt); updateSkills(dt); updateWeapons(dt); SRC = 'ram'; updateLife(dt); runQueue(); updateChunks(dt); updateLoot(dt); tickFx(dt); tickSparks(dt);
    comboT -= dt; if (comboT <= 0) { combo = 0; comboLv = 0; }
    while (comboLv < 5 && combo >= [30, 80, 180, 400, 900][comboLv]) { comboLv++; callout(t('c_' + comboLv), comboLv); }
    var sLeft = Math.ceil(run.time);
    if (!run.boss && boss && !boss.collapsed && S.tutDrive && boss.alive / boss.total > 0.8) for (var rk = 0; rk < 2; rk++) if (run.time <= [40, 20][rk] && (run.told || 0) <= rk) { run.told = rk + 1; callout(t('go_boss', { name: t('k_' + boss.lm) }), 4); SFX.fx('tick'); }
    if (sLeft <= 10 && sLeft !== tickS && sLeft > 0) { tickS = sLeft; SFX.fx('tick'); } else if (sLeft > 10) tickS = -1;
    coinStepT -= dt; popT -= dt;
    if (popAcc > 0 && popT <= 0) { pops.push({ x: truck.x + rand(-6, 6), y: truck.y - truck.R * 1.4, text: '+' + fmt(Math.max(1, popAcc)), c: '#ffe066', size: 11 + Math.min(6, Math.log10(popAcc + 1) * 2), t: 0, life: 0.7, vy: -45 }); popAcc = 0; popT = 0.4; }
    if (!S.tutDrive && driveTime > 1.2) { S.tutDrive = true; save(); }
    if (stageState === 'play') { run.time -= S.tutDrive ? dt : 0; checkStage(); }
    else if (now >= stageTimer) { if (run.wave === 0) openClear(); else nextStage(); }
    tryLevel();
    if (run.wonT > 0 && clearEl.hidden && (run.wonT -= dt) <= 0 && run.wave === 0 && !run.cleared) openClear(true);
    if (run.pickT > 0) run.pickT -= dt;
    else if (run.picks > 0 && clearEl.hidden) openPick();
    if (run.time <= 0 && stageState === 'play' && clearEl.hidden) endRun();
    updateCam(dt);
  }
  for (var k = dusts.length - 1; k >= 0; k--) { var d = dusts[k]; d.t += dt; d.r += d.vr * dt; d.vr *= Math.exp(-3 * dt); if (d.t >= d.life) { dusts[k] = dusts[dusts.length - 1]; dusts.pop(); } }
  for (k = pops.length - 1; k >= 0; k--) { var p = pops[k]; p.t += dt; p.y += p.vy * dt; p.vy *= Math.exp(-2 * dt); if (p.t >= p.life) pops.splice(k, 1); }
  saveT += dt; if (saveT > 5) { saveT = 0; save(); }
}

// ---------- permanent growth ----------
var SLOTS = [{ id: 'blade', stat: 'power', per: 0.06 }, { id: 'engine', stat: 'speed', per: 0.05 }, { id: 'tracks', stat: 'size', per: 0.05 }, { id: 'plate', stat: 'value', per: 0.14 }];
var SETS = [
  { id: 'wrecker', col: '#ff8a3d', from: 1, b2: { power: 0.2 }, b4: 'shock', mat: 'wood' },
  { id: 'gold', col: '#ffd23f', from: 1, b2: { value: 0.2 }, b4: 'goldrush', mat: 'brick' },
  { id: 'titan', col: '#9fb0c8', from: 3, b2: { size: 0.12 }, b4: 'crusher', mat: 'stone' },
  { id: 'turbo', col: '#4fc3f7', from: 3, b2: { speed: 0.15 }, b4: 'nitro', mat: 'glass' },
  { id: 'magnet', col: '#c07bff', from: 5, b2: { shard: 0.5 }, b4: 'magnet', mat: 'glass' },
  { id: 'legend', col: '#ff4d6d', from: 99, boss: true, b2: { value: 0.3, power: 0.1 }, b4: 'army', mat: 'steel' },
  { id: 'runner', col: '#5ee07a', from: 1, only: true, b2: { speed: 0.1, shard: 0.25 }, b4: 'hunter', mat: 'wood' } // parts only drop from buildings that ran away
];
var PAINT = { wrecker: '#4a5168', gold: '#3b3346', titan: '#46608f', turbo: '#eef6ff', magnet: '#f0453c', legend: '#ffc628', runner: '#f6f7ee' }; // bodywork once all four parts of a set are on
var NEED = [10, 25, 60, 150, 270], MAXSTAR = 5, GEMS = [5, 10, 20, 40, 80];
var ACH = [
  { id: 'blocks', tiers: [500, 5000, 50000, 250000, 1000000] }, { id: 'collapses', tiers: [20, 200, 1000, 5000, 20000] }, { id: 'gold', tiers: [1, 15, 80, 300, 1000] },
  { id: 'combo', tiers: [50, 150, 400, 800, 1500] }, { id: 'maxStage', tiers: [2, 4, 7, 12, 20] }, { id: 'stages', tiers: [1, 5, 20, 60, 150] }, { id: 'bosses', tiers: [1, 5, 20, 60, 150] },
  { id: 'runs', tiers: [3, 15, 50, 150, 400] }, { id: 'level', tiers: [6, 10, 14, 18, 24] }, { id: 'evos', tiers: [1, 5, 20, 80, 200] }, { id: 'codex', tiers: [1, 3, 5, 8] },
  { id: 'crafts', tiers: [1, 5, 15, 40, 80] }, { id: 'sets', tiers: [1, 2, 3, 4, 6] }, { id: 'stars', tiers: [4, 12, 30, 60, 120] }, { id: 'mast', tiers: [3, 10, 25, 50, 80] },
  { id: 'facs', tiers: [2, 8, 16, 30, 50] }, { id: 'arms', tiers: [5, 6, 7, 8] }, { id: 'vehicles', tiers: [2, 3, 4] }, { id: 'crewMax', tiers: [1, 3, 5, 8, 11] },
  { id: 'buys', tiers: [3, 15, 60, 200, 600] }, { id: 'deals', tiers: [1, 10, 40, 120, 300] }, { id: 'orders', tiers: [1, 10, 30, 100, 300] }, { id: 'runner', tiers: [1, 15, 75, 300, 1000] }, { id: 'flee', tiers: [1, 3, 5, 7] }, { id: 'mats', tiers: [1e3, 1e4, 1e5, 1e6, 1e7] }, { id: 'earned', tiers: [1e4, 1e6, 1e8, 1e10, 1e12] }
];
var COLL = ['shed', 'house', 'brick', 'shop', 'apt', 'factory', 'tower', 'gold', 'runner', 'townhall', 'bank', 'plant', 'stadium', 'castle'];
var COLL_T = [5, 25, 100, 400, 1500], LAND_T = [1, 3, 8, 20, 50], RUN_T = [3, 15, 60, 200, 600];
function collT(k) { return k === 'runner' ? RUN_T : LANDS.some(function (l) { return l.id === k; }) ? LAND_T : COLL_T; }
var LAB = [{ id: 'cash', max: 10 }, { id: 'dmg', max: 10 }, { id: 'time', max: 5 }, { id: 'start', max: 3 }, { id: 'shard', max: 5 }, { id: 'crew', max: 5 }, { id: 'gold', max: 5 }];
var FAC = [
  { id: 'hq', max: 10, cost: { wood: 80, brick: 50 }, c2: 'stone', c3: 'steel', col: '#4a7fd6', ic: ICONS.garage },
  { id: 'smelter', max: 10, cost: { wood: 100, brick: 80 }, c2: 'stone', c3: 'glass', col: '#e2683a', ic: svg('<path d="M12 2c1 5 6 7 6 13a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-10z" fill="#fff"/>') },
  { id: 'scrap', max: 10, cost: { wood: 60, glass: 30 }, c2: 'brick', c3: 'stone', col: '#7d8a4a', ic: ICONS.crew },
  { id: 'market', max: 10, cost: { brick: 90, glass: 40 }, c2: 'wood', c3: 'steel', col: '#d9a400', ic: ICONS.value },
  { id: 'radar', max: 10, cost: { glass: 60, stone: 60 }, c2: 'brick', c3: 'steel', col: '#8a4fd8', ic: svg('<path d="M12 21a9 9 0 119-9M12 17a5 5 0 115-5" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/><path d="M12 12l7 7" stroke="#fff" stroke-width="3"/>') }
];
function fac(id) { return (S && S.fac[id]) || 0; }
// HQ gates every truck upgrade, so it mostly costs cash: a lack of materials must never lock a player in
function facCost(F) { var l = fac(F.id), c = scaleCost(F.cost, 1.9 * Math.pow(1.75, l)); if (l >= 2) c[F.c2] = Math.round(90 * Math.pow(1.7, l)); if (l >= 5) c[F.c3] = Math.round(25 * Math.pow(1.7, l)); c.coins = Math.round(900 * Math.pow(2.3, l)); if (F.id === 'hq') { var o = {}; for (var k in c) o[k] = k === 'coins' ? c[k] * 3 : Math.round(c[k] * 0.3); return o; } return c; }
function perk(id) { return (S && S.lab[id]) || 0; }
// with the headquarters finished, power and income never stop growing
function upMax(u) { return fac('hq') >= 10 && (u.id === 'power' || u.id === 'value') ? 999 : u.max; }
function upCap(u) { return upMax(u) === 999 ? 999 : Math.min(u.max, 5 + 5 * fac('hq')); }
function upCost(u) { var l = lv(u.id), c = { coins: Math.ceil(u.base * Math.pow(u.mul, l)) }; if (l >= 3) c[u.mat] = Math.round((u.mat === 'steel' ? 9 : 30) * Math.pow(1.21, Math.min(l, 12)) * Math.pow(MATG, clamp(l - 12, 0, 33)) * Math.pow(1.07, Math.max(0, l - 45))); return c; }
function crewPrice() { return { coins: Math.round(2500 * Math.pow(3, S.crew)), brick: Math.round(200 * Math.pow(2, S.crew)), steel: Math.round(20 * Math.pow(2, S.crew)) }; }
function bump(k, n) { S.st[k] = (S.st[k] || 0) + n; if (k === 'blocks' || k === 'collapses' || k === 'gold' || k === 'bosses') orderProgress(k, n); }
function partKey(set, slot) { return set + '.' + slot; }
function starOf(set, slot) { return S.parts[partKey(set, slot)] || 0; }
function setDef(id) { for (var k = 0; k < SETS.length; k++) if (SETS[k].id === id) return SETS[k]; }
function setOpen(st) { return st.boss ? S.bossBeaten : S.maxStage >= st.from; }
var gearCache = null;
function dirty() { gearCache = null; statCache = null; }
function collTier(k) { var c = S.coll[k] || 0, T = collT(k), n = 0; while (n < T.length && c >= T[n]) n++; return n; }
function collBonus() { var s = 0; COLL.forEach(function (k) { s += collTier(k); }); return s * 0.02; }
function achClaimed() { var n = 0; for (var k in S.ach) n += S.ach[k]; return n; }
function gear() {
  if (gearCache) return gearCache;
  var g = { power: 0, speed: 0, size: 0, value: 0, shard: 0, gold: 0, cnt: {} };
  if (!S) return g;
  SLOTS.forEach(function (sl) { var set = S.eq[sl.id], st = set ? starOf(set, sl.id) : 0; if (!st) return; g[sl.stat] += sl.per * st; g.cnt[set] = (g.cnt[set] || 0) + 1; });
  SETS.forEach(function (st) { var n = g.cnt[st.id] || 0; if (n >= 2) for (var k in st.b2) g[k] += st.b2[k]; if (n >= 4) g[st.b4] = true; });
  g.value += collBonus() + achClaimed() * 0.01 + 0.1 * perk('cash');
  g.shard += 0.03 * Object.keys(S.flee).length + 0.15 * perk('shard') + 0.1 * fac('radar');
  g.gold += 0.03 * perk('gold');
  return (gearCache = g);
}
function goldChance() { var g = gear(); return Math.min(0.6, (0.05 * (g.goldrush ? 3 : 1) + g.gold) * (run && run.boost.gold ? 6 : 1)); }
function nitroOn() { return combo >= 30 && gear().nitro; }
function sum(o) { var n = 0; for (var k in o) n += +o[k]; return n; }
function statVal(id) {
  if (id === 'vehicles') return S.owned.length;
  if (id === 'sets') return SETS.filter(function (st) { return SLOTS.every(function (sl) { return starOf(st.id, sl.id) > 0; }); }).length;
  if (id === 'stars') return sum(S.parts);
  if (id === 'mast') return sum(S.mast);
  if (id === 'facs') return sum(S.fac);
  if (id === 'arms') return 4 + sum(S.arms);
  if (id === 'flee') return Object.keys(S.flee).length;
  if (id === 'codex') return Object.keys(S.codex).length;
  if (id === 'maxStage') return S.maxStage;
  if (id === 'crewMax') return S.crew;
  return S.st[id] || 0;
}
var loot = [];
function rollSet() {
  var pool = SETS.filter(function (st) { return !st.boss && !st.only && S.maxStage >= st.from; }), w = 0;
  pool.forEach(function (st) { w += 6 / st.from; });
  var x = Math.random() * w;
  for (var k = 0; k < pool.length; k++) { x -= 6 / pool[k].from; if (x <= 0) return pool[k].id; }
  return pool[0].id;
}
function rollSlot() { return SLOTS[Math.floor(Math.random() * 4)].id; }
function addShard(set, slot, n) { var k = partKey(set, slot); S.shards[k] = (S.shards[k] || 0) + n; }
function dropShard(set, x, y, z, delay, slot) { loot.push({ set: set, slot: slot || rollSlot(), x: x, y: y, z: z, vx: rand(-60, 60), vy: rand(-60, 60), vz: rand(120, 200), t: -(delay || 0), mag: false }); }
function shardN() { return 1 + Math.floor(((run ? run.site : S.maxStage) - 1) / 5); } // richer drops on later sites
function takeShard(L) { var n = shardN(); addShard(L.set, L.slot, n); if (run) run.parts += n; }
function onCollapse(B, cx, cy) {
  var kind = B.boss ? B.lm : B.kind, k, g = gear(), z = zh(B.H), before = collTier(kind);
  bump('collapses', 1); orderProgress('kind:' + kind, 1); run.blds++;
  S.coll[kind] = (S.coll[kind] || 0) + 1;
  if (B.gold) { S.coll.gold = (S.coll.gold || 0) + 1; bump('gold', 1); }
  if (collTier(kind) > before) { dirty(); pops.push({ x: cx, y: cy - z - 20, text: t('coll_up', { name: t('k_' + kind) }), c: '#7fe3ff', size: 13, t: 0, life: 1.6, vy: -14 }); }
  if (B.boss) {
    bump('bosses', 1);
    for (k = 0; k < 3; k++) dropShard('legend', cx, cy, z, k * 0.08);
    for (k = 0; k < Math.round((4 + Math.min(6, Math.floor(run.site / 4))) * (1 + g.shard * 0.6)); k++) dropShard(rollSet(), cx, cy, z, 0.3 + k * 0.08);
    bossDown(B); return;
  }
  if (!S.firstDrop) { S.firstDrop = true; for (k = 0; k < NEED[0]; k++) dropShard('wrecker', cx, cy, z, k * 0.06, 'blade'); return; }
  if (Math.random() < 0.09 * (1 + g.shard) * (B.gold ? 4 : 1)) for (k = 0; k < 1 + (g.magnet ? 1 : 0); k++) dropShard(rollSet(), cx, cy, z, k * 0.1);
}
function updateLoot(dt) {
  for (var k = loot.length - 1; k >= 0; k--) {
    var L = loot[k]; L.t += dt; if (L.t < 0) continue;
    if (!L.mag) { L.vz -= 700 * dt; L.z += L.vz * dt; L.x += L.vx * dt; L.y += L.vy * dt; if (L.z <= 0) { L.z = 0; L.vz = Math.abs(L.vz) * 0.3; L.vx *= 0.7; L.vy *= 0.7; } if (L.t > 0.7) L.mag = true; }
    else {
      var dx = truck.x - L.x, dy = truck.y - L.y, d = Math.hypot(dx, dy) || 1, sp = 260 + (L.t - 0.7) * 1200;
      L.x += dx / d * sp * dt; L.y += dy / d * sp * dt; L.z += (8 - L.z) * Math.min(1, dt * 6);
      if (d < truck.R + 8 || L.t > 4) { takeShard(L); pops.push({ x: truck.x, y: truck.y - truck.R * 3, text: '+' + shardN() + ' ' + t('set_' + L.set) + ' ' + t('slot_' + L.slot), c: setDef(L.set).col, size: 10, t: 0, life: 1, vy: -30 }); SFX.pop(); loot.splice(k, 1); }
    }
  }
}
function drawLoot() {
  for (var k = 0; k < loot.length; k++) {
    var L = loot[k]; if (L.t < 0) continue;
    var p = scr(L.x, L.y, L.z), r = Math.max(6, 5 * cam.scale);
    if (Art.ready) { Art.icon(ctx, 's_' + L.set, p.x, p.y, r * 3.4, Math.sin(now * 6 + k) * 0.3); continue; }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(now * 4 + k); ctx.fillStyle = setDef(L.set).col; ctx.strokeStyle = '#1d2333'; ctx.lineWidth = 2; ctx.beginPath();
    for (var i = 0; i < 12; i++) { var a = i / 12 * 6.283, q = i % 2 ? r : r * 1.35; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, 6.283); ctx.fill(); ctx.restore();
  }
}
// --- crafting
function craftCost(set, slot) { var st = starOf(set, slot); if (st >= MAXSTAR) return null; var c = { coins: Math.ceil(300 * Math.pow(5, st)) }; c[setDef(set).mat] = Math.round(60 * Math.pow(3.2, st)); return { shards: NEED[st], pay: c }; }
function canCraft(set, slot) { var c = craftCost(set, slot); return c && (S.shards[partKey(set, slot)] || 0) >= c.shards && can(c.pay); }
function craft(set, slot) {
  var c = craftCost(set, slot), key = partKey(set, slot);
  if (!c || (S.shards[key] || 0) < c.shards || !pay(c.pay)) { SFX.thud(); return; }
  S.shards[key] -= c.shards; S.parts[key] = starOf(set, slot) + 1; bump('crafts', 1);
  if (!S.eq[slot] || !starOf(S.eq[slot], slot)) S.eq[slot] = set;
  dirty(); SFX.fx('craft');
}
// --- daily orders + delivery contracts (contracts eat materials)
function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function ensureOrders() {
  if (S.orders && S.orders.day === dayKey()) return;
  var s = S.maxStage, kinds = ['house', 'brick', 'shop'].concat(s >= 4 ? ['apt'] : [], s >= 6 ? ['factory'] : []);
  var pool = [
    { type: 'kind:' + kinds[Math.floor(Math.random() * kinds.length)], n: 25 + 5 * Math.floor(Math.random() * 6) }, { type: 'blocks', n: 3000 + 500 * Math.floor(Math.random() * 6) },
    { type: 'gold', n: 5 + Math.floor(Math.random() * 5) }, { type: 'runs', n: 5 }, { type: 'bosses', n: 3 }, { type: 'evos', n: 2 }, { type: 'level', n: 9 + Math.min(6, s) }, { type: 'collapses', n: 150 }, { type: 'runner', n: 6 }, { type: 'runner', n: 10 }
  ].sort(function () { return Math.random() - 0.5; });
  S.orders = { day: dayKey(), list: pool.slice(0, 3).map(function (o, i) { o.prog = 0; o.gems = 10 + i * 5; o.shards = 4; return o; }) };
}
function orderProgress(type, n, isMax) {
  if (!S || !S.orders) return;
  S.orders.list.forEach(function (o) { if (o.done || o.type !== type) return; o.prog = Math.min(o.n, isMax ? Math.max(o.prog, n) : o.prog + n); if (o.prog >= o.n) o.done = true; });
}
function orderText(o) { return o.type.indexOf('kind:') === 0 ? t('o_kind', { n: o.n, name: t('k_' + o.type.slice(5)) }) : t('o_' + o.type, { n: fmt(o.n) }); }
function pm() { return Math.pow(1.24, S.maxStage - 1); } // prices follow how much a run brings in
function matsOpen() { return S.maxStage >= 2 ? MATS : ['wood', 'brick', 'glass', 'stone']; }
function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
var MW = { wood: 1, brick: 0.7, glass: 0.4, stone: 0.7, steel: 0.18 }; // how common each material is
function newDeal() {
  var ms = matsOpen().slice().sort(function () { return Math.random() - 0.5; }).slice(0, 2 + (Math.random() < 0.4 ? 1 : 0)), c = {}, size = 0.7 + Math.random() * 1.4;
  ms.forEach(function (m) { c[m] = Math.round(420 * MW[m] * size * pm()); });
  var r = Math.random(), rw = r < 0.4 ? { gems: Math.round(9 * size) } : r < 0.75 ? { shards: Math.round(5 * size) + 1, set: rollSet() } : r < 0.9 ? { coins: Math.round(1100 * size * Math.pow(1.33, S.maxStage - 1)) } : { bp: 1 };
  return { cost: c, rw: rw };
}
function ensureDeals() { if (!S.deals) S.deals = []; while (S.deals.length < 3) S.deals.push(newDeal()); }
function rwHtml(r) { return r.gems ? ICONS.gem + r.gems : r.bp ? ICONS.bp + r.bp : r.coins ? ICONS.coin + fmt(r.coins) : (setDef(r.set).ic || ICONS.wrench) + r.shards + ' ' + t('set_' + r.set); }
function doDeal(i) {
  var d = S.deals[i]; if (!d || !pay(d.cost)) return;
  if (d.rw.gems) S.gems += d.rw.gems; if (d.rw.coins) S.coins += d.rw.coins; if (d.rw.bp) { S.bp += d.rw.bp; S.bpTotal += d.rw.bp; }
  if (d.rw.shards) for (var k = 0; k < d.rw.shards; k++) addShard(d.rw.set, rollSlot(), 1);
  bump('deals', 1); dirty(); S.deals[i] = newDeal(); SFX.fanfare();
}
// --- shop
function disc() { return 1 - 0.03 * fac('market'); }
function restock() {
  S.shopRuns = 0; S.rerollN = 0; S.stock = [];
  var n = 5 + Math.floor(fac('market') / 2);
  for (var k = 0; k < n; k++) S.stock.push(newItem(k));
}
function newItem(k) {
  var r = Math.random(), ms = matsOpen(), a = rnd(ms), b = rnd(ms.filter(function (m) { return m !== a; })), c = {}, set, q;
  if (k === 0 || r < 0.45) {
    set = S.bossBeaten && fac('market') >= 4 && Math.random() < 0.12 ? 'legend' : rollSet(); q = set === 'legend' ? 2 : 3 + Math.floor(Math.random() * 4);
    // lean towards parts the player is already collecting
    var slot = rollSlot(), near = Object.keys(S.shards).filter(function (key) { return S.shards[key] > 0 && key.indexOf('legend') < 0; });
    if (near.length && Math.random() < 0.6 && set !== 'legend') { var p = rnd(near).split('.'); set = p[0]; slot = p[1]; }
    c[setDef(set).mat] = Math.round(q * 55 * MW[setDef(set).mat] * pm() * (set === 'legend' ? 4 : 1)); c.coins = Math.round(q * 60 * Math.pow(1.3, S.maxStage - 1));
    return { t: 'shard', set: set, slot: slot, n: q, cost: c };
  }
  if (r < 0.72) { q = Math.round((130 + Math.random() * 130) * pm()); if (Math.random() < 0.5) c.coins = Math.round(2000 * Math.pow(1.42, S.maxStage - 1)); else c[a] = Math.round(q * MW[a] * 1.35); return { t: 'mat', mat: b, n: Math.round(q * MW[b]), cost: c }; }
  if (r < 0.86) { c.coins = Math.round(900 * Math.pow(1.38, S.maxStage - 1)); return { t: 'gems', n: 8 + Math.floor(Math.random() * 6), cost: c }; }
  return { t: 'gems', n: 14, cost: { coins: Math.round(1500 * Math.pow(1.38, S.maxStage - 1)) } };
}
// always in stock: a truckload of materials for coins. Priced by what the last run brought in, dearer with every load until the next run
function loadOf() { var L = S.last, m = {}, k; if (!L || !(L.coins > 0)) return null; for (k in L.mats) if (L.mats[k] >= 2) m[k] = Math.round(L.mats[k] * 0.5); return Object.keys(m).length ? { mats: m, cost: { coins: Math.ceil(L.coins * 0.8 * Math.pow(1.8, S.loads || 0)) } } : null; }
function buyLoad() { var L = loadOf(); if (!L || !pay(L.cost)) return; S.loads = (S.loads || 0) + 1; for (var k in L.mats) S.mats[k] = (S.mats[k] || 0) + L.mats[k]; bump('buys', 1); SFX.fanfare(); dirty(); }
function gemCrateCost() { return { gems: 25 + 10 * (S.crateN || 0) }; } // always in stock, a little dearer each time until the next run
function buyItem(i) {
  var it = S.stock[i]; if (!it || it.sold || !pay(scaleCost(it.cost, disc()))) return '';
  it.sold = true; bump('buys', 1); SFX.fanfare(); dirty();
  if (it.t === 'shard') addShard(it.set, it.slot, it.n);
  else if (it.t === 'mat') S.mats[it.mat] = (S.mats[it.mat] || 0) + it.n;
  else if (it.t === 'gems') S.gems += it.n;
  else return crateLoot(it.n);
  return '';
}
function crateLoot(n) {
  var got = {}; S.pity = (S.pity || 0) + 1;
  for (var k = 0; k < n; k++) {
    var leg = S.bossBeaten && (Math.random() < 0.04 || (k === 0 && S.pity >= 8)); if (leg) S.pity = 0;
    var set = leg ? 'legend' : rollSet(), slot = rollSlot(), key = partKey(set, slot); addShard(set, slot, 1); got[key] = (got[key] || 0) + 1;
  }
  return Object.keys(got).map(function (k) { var q = k.split('.'); return '+' + got[k] + ' ' + t('set_' + q[0]) + ' ' + t('slot_' + q[1]); }).join(', ');
}
function boostCost(b) { return scaleCost(b.cost, pm() * disc()); }
// scrapyard: makes materials while away
var SCR = [['wood', 1, 60], ['brick', 1, 40], ['glass', 3, 25], ['stone', 4, 40], ['steel', 6, 12]];
function scrapReady() {
  var l = fac('scrap'), o = {}; if (!l) return o;
  var h = Math.min(8, (Date.now() - (S.scrapAt || Date.now())) / 3.6e6);
  SCR.forEach(function (s) { if (l >= s[1]) { var n = Math.floor(s[2] * l * pm() * h); if (n > 0) o[s[0]] = n; } });
  return o;
}
function takeScrap() { var o = scrapReady(); if (sum(o) < 1) return; for (var k in o) S.mats[k] = (S.mats[k] || 0) + o[k]; S.scrapAt = Date.now(); SFX.fanfare(); }

// ---------- the yard ----------
var hubTab = 'truck', selPart = null, hubMsg = '';
var SLOT_ICON = {
  blade: '<svg viewBox="0 0 24 24"><path d="M4 5h4v14H4zM9 7l11-2v14L9 17z" fill="#fff"/></svg>',
  engine: '<svg viewBox="0 0 24 24"><path d="M4 9h3V6h8v3h2l3 3v5h-3v2H7v-3H4z" fill="#fff"/><circle cx="12" cy="13" r="2.4" fill="#1d2333"/></svg>',
  tracks: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="5" fill="#fff"/><circle cx="7" cy="12" r="2.4" fill="#1d2333"/><circle cx="12" cy="12" r="2.4" fill="#1d2333"/><circle cx="17" cy="12" r="2.4" fill="#1d2333"/></svg>',
  plate: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#fff"/><path d="M12 6v12M7 10h10" stroke="#1d2333" stroke-width="2"/></svg>'
};
function stars(n) { var h = ''; for (var k = 0; k < MAXSTAR; k++) h += k < n ? '★' : '☆'; return h; }
// tabs open one by one so the first minutes stay simple
function tabsOpen() {
  var r = S.st.runs || 0, a = ['truck'];
  if (S.maxStage >= 2 && r >= 2 || S.owned.length > 1) a.push('cars'); if (S.firstDrop) a.push('parts');
  if (r >= 2) a.push('shop'); if (r >= 3) a.push('arms'); if (r >= 4) a.push('yard', 'orders', 'ach'); if (r >= 5) a.push('coll'); if (r >= 5 && S.bpTotal) a.push('lab');
  return a;
}
function pending() {
  var n = {};
  n.truck = UPG.filter(function (u) { return lv(u.id) < upCap(u) && can(upCost(u)); }).length;
  n.cars = VEH.filter(function (V) { return S.owned.indexOf(V.id) < 0 && S.maxStage >= V.stage && can(V.cost); }).length;
  n.parts = 0; SETS.forEach(function (st) { SLOTS.forEach(function (sl) { if (setOpen(st) && canCraft(st.id, sl.id)) n.parts++; }); });
  n.arms = WEP.filter(function (w) { return owned(w.id) ? mastery(w.id) < MASTER && can(masterCost(w.id)) : S.maxStage >= w.stage && can(w.cost); }).length;
  n.yard = FAC.filter(function (F) { return fac(F.id) < F.max && can(facCost(F)); }).length;
  n.orders = S.orders.list.filter(function (o) { return o.done && !o.claimed; }).length + S.deals.filter(function (d) { return can(d.cost); }).length;
  n.lab = LAB.filter(function (p) { return perk(p.id) < p.max && S.bp > perk(p.id); }).length;
  n.ach = ACH.filter(function (a) { var c = S.ach[a.id] || 0; return c < a.tiers.length && statVal(a.id) >= a.tiers[c]; }).length;
  return n;
}
// ---------- home: the same street the player wrecks, with a few big buttons on top ----------
var home = el('div', '', 'home'), setEl = el('div', 'rover', 'settings');
var homeT = 0, guest = null, guestAt = 3;
var GROUPS = [
  { id: 'garage', tabs: ['truck', 'cars', 'parts'], col: '#ff9f43', ic: ICONS.garage },
  { id: 'arms', tabs: ['arms'], col: '#e23b3b', ic: ICONS.w_rocket },
  { id: 'base', tabs: ['shop', 'yard', 'lab'], col: '#4a7fd6', ic: ICONS.wrench },
  { id: 'tasks', tabs: ['orders', 'ach', 'coll'], col: '#35a852', ic: svg('<path d="M6 3h12a2 2 0 012 2v16l-4-2-4 2-4-2-4 2V5a2 2 0 012-2z" fill="#fff"/><path d="M8 9l2 2 4-4M8 15h8" fill="none" stroke="#1d2333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>') }
];
function groupOf(tab) { return GROUPS.filter(function (g) { return g.tabs.indexOf(tab) >= 0; })[0]; }
function groupName(g) { return t(g.id === 'garage' ? 'garage' : g.id === 'arms' ? 't_arms' : g.id === 'base' ? 't_yard' : 'h_tasks'); }
function homeScene() {
  clearFx(); chunks.length = 0; dusts.length = 0; pops.length = 0; loot.length = 0; queue.length = 0; crews.length = 0; stageState = 'home'; combo = 0; trauma = 0; flash = 0; input.thr = 0; input.active = false;
  genStage(S.stage, false, 0, 7);
  buildings.forEach(function (b) { b.seed = (b.id * 7 + 3) % 97; });
  // parked on the road right under the landmark
  truck.x = (boss.x + boss.w / 2) * CELL; truck.y = ((Math.floor((curCfg.nby - 1) / 2) + 1) * BH + ROAD / 2) * CELL;
  buildings.forEach(function (b) { if (b.y * CELL > truck.y) b.H *= 0.6; }); // keep the parked truck in view
  truck.a = 0; truck.spd = 0; truck.R = stat().R; ball.a = 0.6; ball.x = truck.x + 30; ball.y = truck.y + 20;
  guest = null; guestAt = 2.5; homeCam(1);
}
function homeCam() {
  var wide = CW > CH;
  cam.scale = Math.min(CW / 262, CH / (wide ? 222 : 330));
  cam.x = truck.x; cam.kx = cam.ky = 0;
  // landmark face in the upper half, truck just above the big button
  cam.y = truck.y - (wide ? 0.11 : -0.02) * CH / cam.scale / VK;
}
function homeTick(dt) {
  now += dt; homeT += dt; flash = Math.max(0, flash - dt * 2.5);
  truck.R += (stat().R - truck.R) * Math.min(1, dt * 6); truck.gulp = Math.max(0, truck.gulp - dt * 2.5); truck.squash = 0.12 * (1 + Math.sin(now * 14)) * 0.5;
  if (ball.on = S.veh === 'crane') { ball.x = truck.x + truck.R * 2.6 + Math.sin(now * 1.3) * 6; ball.y = truck.y + 8; }
  homeCam();
  buildings.forEach(function (b, i) {
    var d = b.dist = bdist(b), look = (now * 0.5 + b.seed * 0.31) % 3;
    b.mood = now - (b.hitAt || -9) < 0.6 ? 'hurt' : b.boss ? (look < 2.3 ? { townhall: 'angry', bank: 'angry', plant: 'angry', stadium: 'cheer', castle: 'angry' }[b.lm] : 'peek') : d < 62 ? 'scared' : d < 190 && look < 2.2 ? 'peek' : 'idle';
  });
  // a gold house jogs past now and then
  if (!guest && now && (guestAt -= dt) <= 0) {
    var dir = Math.random() < 0.5 ? 1 : -1, half = CW / cam.scale / 2 + 40;
    guest = { b: { gold: true, top: '#ffd23f', side: '#b38f1e', seed: 5, kind: 'house', total: 20 }, x: truck.x - dir * half, y: truck.y + (Math.random() < 0.6 ? -13 : 17), z: 0, vz: 0, w: 46, d: 32, H: 9, R: 20, a: dir > 0 ? 0 : Math.PI, st: 'sprint', ph: 'run', pt: 0, t: 1, step: 0, hit: -9, dir: dir, end: truck.x + dir * half };
    runners.push(guest);
  }
  if (guest) {
    var g = guest, dx = g.x - truck.x; g.pt += dt;
    if (g.ph === 'run') {
      g.x += g.dir * 92 * dt; g.step += dt * 19;
      if (Math.random() < dt * 10) dusts.push({ x: g.x, y: g.y, r: 3, vr: 16, life: 0.35, t: 0, c: 'rgba(235,228,214,' });
      if (g.z <= 0 && Math.abs(dx) < truck.R + 34 && dx * g.dir < 0) g.vz = 185; // leaps over the truck
      if (!g.done && dx * g.dir > 62) { g.done = true; g.ph = 'taunt'; g.pt = 0; }
      if (dx * g.dir > (g.end - truck.x) * g.dir) { runners.length = 0; guest = null; guestAt = 7 + Math.random() * 5; }
    } else if (g.pt > 1.3) g.ph = 'run';
    if (g.z > 0 || g.vz > 0) { g.vz -= 560 * dt; g.z = Math.max(0, g.z + g.vz * dt); if (g.z <= 0) { g.vz = 0; dustRing(g.x, g.y, 24); } }
  }
  for (var k = dusts.length - 1; k >= 0; k--) { var d2 = dusts[k]; d2.t += dt; d2.r += d2.vr * dt; if (d2.t >= d2.life) dusts.splice(k, 1); }
  for (k = pops.length - 1; k >= 0; k--) { var p = pops[k]; p.t += dt; p.y += p.vy * dt; if (p.t >= p.life) pops.splice(k, 1); }
}
// poking a building on the home street makes it yelp
function pokeHome(x, y) {
  for (var k = buildings.length - 1; k >= 0; k--) {
    var b = buildings[k], a = worldToScreen(b.x * CELL, b.y * CELL - zh(b.H)), z = worldToScreen((b.x + b.w) * CELL, (b.y + b.h) * CELL);
    if (x > a.x && x < z.x && y > a.y && y < z.y) { b.hitAt = now; for (var i = 0; i < 5; i++) hitT[Math.floor(b.y + Math.random() * b.h) * GW + Math.floor(b.x + Math.random() * b.w)] = now; SFX.fx('ouch', 1, voiceOf(b)); return; }
  }
}
// the one thing worth buying right now
function bestBuy() {
  var W = { power: 1, size: 0.85, value: 0.8, time: 0.75, speed: 0.7, xp: 0.65 }, best = null, bs = 1e99;
  UPG.forEach(function (u) { if (lv(u.id) >= upCap(u)) return; var c = upCost(u), v = c.coins / W[u.id]; if (can(c) && v < bs) { bs = v; best = { act: 'up', arg: u.id, cost: c, col: u.color, ic: ICONS[u.id], name: t('u_' + u.id) }; } });
  if ((!best || lv('power') >= upCap(UPG[0]) && lv('power') < UPG[0].max) && tabsOpen().indexOf('yard') >= 0) { var F = FAC[0], fc = facCost(F); if (fac('hq') < F.max && can(fc)) best = { act: 'fac', arg: 'hq', cost: fc, col: F.col, ic: F.ic, name: t('f_hq') }; }
  // nothing cheaper on the truck itself: labs are free, then parts, weapons, crew and vehicles, cheapest first
  var T = tabsOpen(), W2 = [], push = function (act, arg, c, col, ic, name, w) { if (can(c)) W2.push({ v: (c.coins || 0) / w, b: { act: act, arg: arg, cost: c, col: col, ic: ic, name: name } }); };
  if (T.indexOf('lab') >= 0) LAB.forEach(function (p) { if (perk(p.id) < p.max) push('perk', p.id, { bp: perk(p.id) + 1 }, '#2b6fd0', ICONS.bp, t('l_' + p.id), 1); });
  if (T.indexOf('parts') >= 0) SETS.forEach(function (st) { SLOTS.forEach(function (sl) { var k = partKey(st.id, sl.id), on = S.eq[sl.id]; if (setOpen(st) && canCraft(st.id, sl.id) && (!on || on === st.id)) push('craft', k, craftCost(st.id, sl.id).pay, '#2b3550', partIcon(st.id, sl.id, 1), t('set_' + st.id) + ' ' + t('slot_' + sl.id), 1.2); }); });
  if (T.indexOf('arms') >= 0) WEP.forEach(function (w) { if (owned(w.id) ? mastery(w.id) < MASTER : S.maxStage >= w.stage) push('arm', w.id, owned(w.id) ? masterCost(w.id) : w.cost, w.col, ICONS['w_' + w.id] || w.ic, t('w_' + w.id), 0.8); });
  if (T.indexOf('cars') >= 0) { if (S.crew < crewMax()) push('crew', '', crewPrice(), '#3d8bd0', ICONS.crew, t('crew'), 1); VEH.forEach(function (V) { if (S.owned.indexOf(V.id) < 0 && S.maxStage >= V.stage) push('veh', V.id, V.cost, '#ff9f43', ICONS.garage, t('veh_' + V.id), 1.3); }); }
  W2.sort(function (x, y) { return x.v - y.v; });
  if (W2.length && (!best || best.act === 'up' && W2[0].v < bs)) best = W2[0].b;
  var LD = !best && T.indexOf('shop') >= 0 && loadOf(); // rich but short of materials: buy a load
  if (LD && S.coins >= LD.cost.coins * 1.5) best = { act: 'load', arg: '', cost: LD.cost, col: '#2b3550', ic: ICONS.brick, name: t('r_trade'), raw: true };
  return best;
}
// nothing affordable: show the next thing to save for and what is still missing
function goalBtn() {
  var best = null, bs = 1e99; if (tabsOpen().indexOf('truck') < 0) return '';
  UPG.forEach(function (u) { if (lv(u.id) >= upCap(u)) return; var c = upCost(u), miss = 0; for (var k in c) miss = Math.max(miss, c[k] / Math.max(1, have(k))); if (miss < bs) { bs = miss; best = { cost: c, col: u.color, ic: ICONS[u.id], name: t('u_' + u.id), tab: 'truck' }; } });
  if (tabsOpen().indexOf('yard') >= 0 && fac('hq') < FAC[0].max && lv('power') >= upCap(UPG[0])) best = { cost: facCost(FAC[0]), col: FAC[0].col, ic: FAC[0].ic, name: t('f_hq'), tab: 'yard' };
  if (best && have('coins') >= best.cost.coins && tabsOpen().indexOf('shop') >= 0 && loadOf()) best.tab = 'shop'; // only materials are short: coins can buy those
  return best ? '<button class="best goal" data-open="' + best.tab + '"><span class="si" style="background:' + best.col + '">' + best.ic + '</span><b>' + best.name + '</b>' + price(best.cost) + '</button>' : '';
}
function bestBtn() {
  var b = bestBuy(); if (!b) return goalBtn();
  return '<button class="best" data-act="' + b.act + '" data-arg="' + b.arg + '" data-best="1"><span class="si" style="background:' + b.col + '">' + b.ic + '</span><b>' + (b.raw ? b.name : b.act === 'veh' || b.act === 'arm' && !owned(b.arg) ? t('r_unlock') + ' ' + b.name : t('h_up', { name: b.name })) + '</b>' + price(b.cost) + '</button>';
}
function bindOpen(root) { root.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = function () { SFX.init(); SFX.fx('card', 0.7); if (run) toYard(); openHub(b.getAttribute('data-open')); var L = b.getAttribute('data-open') === 'shop' && hub.querySelector('[data-act=load]'); if (L) L.closest('.sc').scrollIntoView({ block: 'center' }); }; }); }
function bindActs(root) { bindOpen(root); root.querySelectorAll('[data-act]').forEach(function (b) { b.onclick = function () { SFX.init(); S.tutHome = true; hubAct(b.getAttribute('data-act'), b.getAttribute('data-arg'), b.hasAttribute('data-best')); }; }); }
function goHome() {
  SFX.track('yard'); ensureOrders(); ensureDeals(); if (!S.stock) restock();
  hub.hidden = true; result.hidden = true; $('banner').classList.remove('on');
  homeScene(); home.hidden = false; renderHome(); updateHud(true);
}
function renderHome() {
  var st = S.sites[S.stage] || [0, 0, 0], n = st[0] + st[1] + st[2], tabs = tabsOpen(), pend = pending();
  var gs = GROUPS.filter(function (g) { return g.tabs.some(function (x) { return tabs.indexOf(x) >= 0; }); });
  var h = '<div class="h-top"><button class="pill h-cash" data-open="truck">' + ICONS.coin + '<span>' + fmt(S.coins) + '</span><i>+</i></button>' +
    '<div class="h-site"><button class="ar" data-act="site" data-arg="-1"' + (S.stage <= 1 ? ' disabled' : '') + ' aria-label="-">‹</button><div class="pill"><small>' + t('r_site', { n: S.stage }) + '</small><b>' + t('k_' + landOf(S.stage).id) + '</b><span class="h-st">' + '★★★'.slice(0, n) + '<i>' + '★★★'.slice(n) + '</i></span></div><button class="ar" data-act="site" data-arg="1"' + (S.stage >= S.maxStage ? ' disabled' : '') + ' aria-label="+">›</button></div>' +
    '<button class="icobtn h-set" id="hset" aria-label="' + t('h_set') + '">' + svg('<path d="M10 2h4l.6 2.600 2.200 1 2.400-1.400 2.600 2.800-1.400 2.300.9 2.200 2.500.7v3.600l-2.600.7-.9 2.100 1.300 2.400-2.700 2.600-2.300-1.300-2.100.9L14 22h-4l-.6-2.700-2.100-.9L5 19.700 2.300 17l1.300-2.300-.9-2.200L.2 11.800V8.200l2.500-.7.9-2.100L2.400 3 5 .4z" transform="translate(1.500 1.500) scale(.88)" fill="#fff"/><circle cx="12" cy="12" r="3.600" fill="#1d2333"/>') + '</button></div>' +
    '<div class="h-low">' + '<div class="h-mid">' + bestBtn() + '<button class="big go" data-act="go">' + t('r_start') + '</button></div><div class="h-nav n' + gs.length + '">' +
    gs.map(function (g) { var dot = g.tabs.some(function (x) { return tabs.indexOf(x) >= 0 && pend[x]; }); return '<button class="ent" data-g="' + g.id + '"><span class="ci" style="background:' + g.col + '">' + g.ic + '</span><b>' + groupName(g) + '</b>' + (dot ? '<i class="dot"></i>' : '') + '</button>'; }).join('') + '</div></div>';
  home.innerHTML = h; bindActs(home);
  home.querySelectorAll('.ent').forEach(function (b) { b.onclick = function () { S.tutHome = true; SFX.init(); SFX.fx('card', 0.7); openHub(GROUPS.filter(function (g) { return g.id === b.getAttribute('data-g'); })[0].tabs[0]); }; });
  $('hset').onclick = function () { SFX.init(); openSettings(); };
  // first visit: one finger, no text
  if (!S.tutHome) { var target = home.querySelector('.best') || home.querySelector('.go'), f = document.createElement('span'); f.className = 'finger'; f.innerHTML = handEl.innerHTML; target.appendChild(f); }
}
// language and sound, shared by the settings card and the pause card
function optsHtml() {
  function sw(id, on, ic, name) { return '<button class="opt" data-sw="' + id + '" aria-pressed="' + on + '"><span class="oi">' + ic + '</span><b>' + name + '</b><i class="tg' + (on ? ' on' : '') + '"></i></button>'; }
  return '<div class="opts">' + sw('music', SFX.isMusicOn(), ICONS.musicOn, t('h_music')) + sw('sound', !SFX.isMuted(), ICONS.soundOn, t('h_sound')) + '<div class="opt">' + langPicker() + '</div></div>';
}
function bindOpts(root, redraw) {
  root.querySelectorAll('[data-sw]').forEach(function (b) { b.onclick = function () { SFX.init(); if (b.getAttribute('data-sw') === 'music') SFX.setMusic(!SFX.isMusicOn()); else SFX.setMuted(!SFX.isMuted()); setMuteIcon(); save(); redraw(); }; });
  bindLang(root, redraw);
}
function openSettings() {
  setEl.innerHTML = '<div class="pk panel"><h2>' + t('h_set') + '</h2>' + optsHtml() + '<button class="big" id="sclose">' + t('h_ok') + '</button></div>';
  setEl.hidden = false; bindOpts(setEl, function () { openSettings(); if (!home.hidden) renderHome(); });
  $('sclose').onclick = function () { setEl.hidden = true; };
}

// ---------- panels: cards laid over the street ----------
var USES = { truck: ['coins'].concat(MATS), cars: ['coins'].concat(MATS), parts: ['coins'].concat(MATS), arms: ['coins'].concat(MATS), yard: ['coins'].concat(MATS), shop: ['coins'].concat(MATS, 'gems'), lab: ['bp'], orders: MATS.concat('gems'), ach: ['gems'], coll: [] };
function openHub(tab) { hubTab = tab || hubTab; hubMsg = ''; hub.hidden = false; renderHub(); hub.firstChild.classList.add('in'); }
function closeHub() { hub.hidden = true; if (!home.hidden) renderHome(); }
function refresh() { if (!hub.hidden) renderHub(); if (!home.hidden) renderHome(); if (!result.hidden) showResult(); }
function renderHub() {
  var all = tabsOpen(), pend = pending(), old = hub.querySelector('.bbody'), sc = old && hub._tab === hubTab ? old.scrollTop : 0;
  if (all.indexOf(hubTab) < 0) hubTab = 'truck';
  hub._tab = hubTab;
  var g = groupOf(hubTab), tabs = g.tabs.filter(function (x) { return all.indexOf(x) >= 0; });
  var h = '<div class="sheet"><div class="s-head"><span class="ci" style="background:' + g.col + '">' + g.ic + '</span><h2>' + groupName(g) + '</h2><span class="might">' + svg('<path d="M13 1L4 14h7l-2 9 10-14h-7z" fill="#ffd23f" stroke="#1d2333" stroke-width="1.4"/>') + fmt(might()) + (mightUp > 0 ? '<i>+' + fmt(mightUp) + '</i>' : '') + '</span><button class="x" id="hx" aria-label="Close">&times;</button></div>';
  if (tabs.length > 1) h += '<div class="tabs">' + tabs.map(function (tb) { return '<button class="tab' + (tb === hubTab ? ' on' : '') + '" data-tab="' + tb + '">' + t('t_' + tb) + (pend[tb] ? '<i class="dot"></i>' : '') + '</button>'; }).join('') + '</div>';
  if (USES[hubTab].length) h += '<div class="cur">' + USES[hubTab].map(function (m) { return '<span>' + ICONS[m] + fmt(have(m)) + '</span>'; }).join('') + '</div>';
  h += '<div class="bbody">' + (hubMsg ? '<div class="msg">' + hubMsg + '</div>' : '') + VIEW[hubTab]() + '</div></div>';
  hub.innerHTML = h;
  hub.querySelector('.bbody').scrollTop = sc;
  $('hx').onclick = closeHub; hub.onclick = function (e) { if (e.target === hub) closeHub(); };
  hub.querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { hubTab = b.getAttribute('data-tab'); hubMsg = ''; renderHub(); }; });
  bindActs(hub);
}
function find(a, id) { return a.filter(function (x) { return x.id === id; })[0]; }
var mightUp = 0;
function hubAct(a, arg, best) {
  var q, x, m0 = might(), t0 = tier(), f0 = fullSet(), l0 = a === 'up' ? ms(arg) : 0; hubMsg = '';
  if (a === 'go') return startRun();
  if (a === 'site') { S.stage = clamp(S.stage + (+arg), 1, S.maxStage); if (!home.hidden) homeScene(); SFX.fx('card', 0.7); }
  else if (a === 'up') { x = find(UPG, arg); if (lv(arg) < upCap(x) && pay(upCost(x))) { S.lv[arg] = lv(arg) + 1; SFX.upgrade(); if (best) cheerTruck(t('u_' + arg) + ' +1', x.color); } }
  else if (a === 'veh') { x = vehDef(arg); if (S.owned.indexOf(arg) >= 0) { S.veh = arg; SFX.upgrade(); } else if (S.maxStage >= x.stage && pay(x.cost)) { S.owned.push(arg); S.veh = arg; SFX.fanfare(); } }
  else if (a === 'crew') { if (S.crew < crewMax() && pay(crewPrice())) { S.crew++; SFX.upgrade(); } }
  else if (a === 'arm') { x = wep(arg); if (!owned(arg)) { if (S.maxStage >= x.stage && pay(x.cost)) { S.arms[arg] = 1; SFX.fanfare(); } } else if (mastery(arg) < MASTER && pay(masterCost(arg))) { S.mast[arg] = mastery(arg) + 1; SFX.upgrade(); } }
  else if (a === 'fac') { x = find(FAC, arg); if (arg === 'scrap') takeScrap(); if (fac(arg) < x.max && pay(facCost(x))) { S.fac[arg] = fac(arg) + 1; if (arg === 'scrap') S.scrapAt = Date.now(); SFX.fx('craft'); } }
  else if (a === 'scrap') takeScrap();
  else if (a === 'boost') { x = find(BOOST, arg); if ((S.boosts[arg] || 0) < 5 && pay(boostCost(x))) { S.boosts[arg] = (S.boosts[arg] || 0) + 1; delete S.boostOff[arg]; bump('buys', 1); SFX.upgrade(); } }
  else if (a === 'boff') { if (S.boostOff[arg]) delete S.boostOff[arg]; else S.boostOff[arg] = 1; }
  else if (a === 'buy') hubMsg = buyItem(+arg);
  else if (a === 'load') buyLoad();
  else if (a === 'gcrate') { if (pay(gemCrateCost())) { S.crateN = (S.crateN || 0) + 1; bump('buys', 1); hubMsg = crateLoot(10); SFX.fanfare(); dirty(); } }
  else if (a === 'restock') { var n = S.rerollN || 0; if (pay({ gems: 5 * (n + 1) })) { var r = S.shopRuns; restock(); S.shopRuns = r; S.rerollN = n + 1; SFX.pop(); } }
  else if (a === 'sel') selPart = arg;
  else if (a === 'craft') { q = arg.split('.'); craft(q[0], q[1]); }
  else if (a === 'equip') { q = arg.split('.'); if (starOf(q[0], q[1])) { S.eq[q[1]] = q[0]; SFX.upgrade(); } }
  else if (a === 'ach') { x = find(ACH, arg); var c = S.ach[arg] || 0; if (c < x.tiers.length && statVal(arg) >= x.tiers[c]) { S.ach[arg] = c + 1; S.gems += GEMS[c]; SFX.upgrade(); } }
  else if (a === 'order') { x = S.orders.list[+arg]; if (x.done && !x.claimed) { x.claimed = true; S.gems += x.gems; bump('orders', 1); for (var k = 0; k < x.shards; k++) addShard(rollSet(), rollSlot(), 1); SFX.fanfare(); } }
  else if (a === 'deal') doDeal(+arg);
  else if (a === 'perk') { x = find(LAB, arg); if (perk(arg) < x.max && pay({ bp: perk(arg) + 1 })) { S.lab[arg] = perk(arg) + 1; SFX.upgrade(); } }
  dirty(); mightUp = a === 'sel' ? 0 : might() - m0;
  if (a === 'up' && ms(arg) > l0) { hubMsg = '★ ' + t('sk_new', { name: t('sk_' + arg) }) + ' ' + skillText(arg, ms(arg)); SFX.fx('evo'); }
  if (tier() > t0 && S.veh === 'loader') { hubMsg = '★ ' + t('body_new'); SFX.fanfare(); }
  var f1 = fullSet(); if (f1 && (!f0 || f0.id !== f1.id)) { hubMsg = '★ ' + t('set_' + f1.id) + ' 4/4 · ' + t('b4_' + setDef(f1.id).b4); SFX.fx('setdone'); }
  refresh(); mightUp = 0; save();
}
// the truck on the street reacts to what was just bought
function cheerTruck(text, col) {
  if (run) return; truck.gulp = 2.4; flash = 0.15; dustRing(truck.x, truck.y, truck.R * 2);
  pops.push({ x: truck.x, y: truck.y - truck.R * 2.2, text: text, c: col, size: 17, t: 0, life: 1.1, vy: -22 });
}
function btn(act, arg, c, label, off) { return '<button class="act' + (!off && can(c) ? ' can' : '') + '" data-act="' + act + '" data-arg="' + arg + '"' + (off ? ' disabled' : '') + '>' + (label ? '<em>' + label + '</em>' : '') + price(c) + '</button>'; }
function tag(s) { return '<span class="tagon">' + s + '</span>'; }
function card(col, ic, name, sub, right, cls) { return '<div class="row ' + (cls || '') + '"><span class="si" style="background:' + col + '">' + ic + '</span><div class="rt2"><b>' + name + '</b><small>' + sub + '</small></div>' + right + '</div>'; }
// ---------- panel pictures, all made from the drawn art ----------
var previews = {}, pics = {};
function pic(key, w, h, fn) {
  if (!Art.ready) return '';
  if (pics[key]) return pics[key];
  var c = Art.canvas(w, h), keep = ctx; ctx = c.getContext('2d'); try { fn(ctx, w, h); pics[key] = c.toDataURL(); } catch (e) { pics[key] = ''; } ctx = keep; return pics[key];
}
function img(src, cls, fallback) { return src ? '<img alt="" class="' + (cls || '') + '" src="' + src + '">' : fallback || ''; }
Art.onready = function () {
  // every drawn icon becomes one hidden <symbol>; the markup only refers to it, so panels stay light
  var defs = '', got = {};
  Art.names.forEach(function (n) { var u = pic('ic' + n, 96, 96, function (g) { Art.icon(g, n, 48, 48, 96); }); if (u) { got[n] = 1; defs += '<symbol id="ic-' + n + '" viewBox="0 0 24 24"><image href="' + u + '" width="24" height="24"/></symbol>'; } });
  if (defs) { var box = document.createElement('div'); box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; box.setAttribute('aria-hidden', 'true'); box.innerHTML = '<svg>' + defs + '</svg>'; document.body.appendChild(box); }
  function use(n, old) { return got[n] ? '<svg class="ai" viewBox="0 0 24 24"><use href="#ic-' + n + '"/></svg>' : old; }
  MATS.concat(['coin', 'gem', 'bp']).forEach(function (m) { ICONS[m] = use(m, ICONS[m]); });
  ICONS.coins = ICONS.coin; ICONS.gems = ICONS.gem; ICONS.wrench = use('gear', ICONS.wrench); ICONS.crate = use('crate', ICONS.wrench);
  WEP.forEach(function (w) { ICONS['w_' + w.id] = use('w_' + w.id, ICONS['w_' + w.id]); ICONS['e_' + w.id] = use('e_' + w.id, ICONS['w_' + w.id]); });
  PAS.forEach(function (p) { p.ic = use('p_' + p.id, p.ic); });
  UPG.forEach(function (u) { ICONS[u.id] = use('u_' + u.id, ICONS[u.id]); });
  GROUPS.forEach(function (g) { g.ic = use('g_' + g.id, g.ic); }); FAC.forEach(function (f) { f.ic = use('f_' + f.id, f.ic); }); BOOST.forEach(function (b) { b.ic = use('b_' + b.id, b.ic); });
  SETS.forEach(function (q) { q.ic = use('s_' + q.id, ''); });
  [['grass', 0], ['road', 1], ['pave', 2], ['dirt', 3]].forEach(function (q) { var u = pic('tx' + q[0], 128, 128, function (g) { g.drawImage(Art.pat[q[1]], 0, 0, 128, 128); }); if (u) document.documentElement.style.setProperty('--' + q[0], 'url(' + u + ')'); });
  document.documentElement.classList.add('art');
  if (S) refresh();
};
// a building's portrait: same cubes and faces as on the street. o: kind, top, gold, lm, mood, legs, dark
var LOOK = { shed: [3, 2, 2, '#c99560'], house: [4, 2, 2, '#4fc3f7'], brick: [5, 2, 2, '#c65a3e'], shop: [6, 2, 2, '#b8c4d2'], apt: [4, 2, 4, '#b3a3c4'], factory: [6, 2, 3, '#9db0a4'], tower: [3, 2, 5, '#8ea0b8'] };
function portrait(key, o) {
  return pic('p' + key + (o.dark ? 'd' : ''), 260, 220, function (g) {
    var L = o.size || LOOK[o.kind] || [6, 2, 3, o.top], cols = L[0], rows = L[1], fl = L[2], legs = o.legs ? 34 : 0, u = Math.min(212 / cols, (o.lm ? 128 : (o.flag ? 160 : 186) - legs) / (rows * VK + fl)), w = cols * u, x0 = 130 - w / 2, y1 = 208 - legs, H = fl * u, y0 = y1 - H - rows * u * VK;
    var b = { kind: o.kind, gold: o.gold, boss: !!o.lm, lm: o.lm, top: o.top || L[3] }, k = Art.skin(b, '', 0, shade), gl = o.kind === 'shop' || o.kind === 'tower' ? Art.skin(b, 'glass', 0, shade) : null;
    if (!o.dark) { g.fillStyle = 'rgba(10,14,30,0.35)'; g.beginPath(); g.ellipse(134, y1 + legs, w * 0.54, 10, 0, 0, 6.283); g.fill(); }
    if (legs) Art.legs(g, 130, y1 - 3, w, legs, 1, o.gold);
    for (var x = 0; x < cols; x++) {
      var side = x === 0 || x === cols - 1, q = gl && !side ? gl : k;
      for (var y = 0; y < rows; y++) g.drawImage((gl && o.kind === 'tower' && !side ? gl : k).top, x0 + x * u, y0 + y * u * VK, u + 0.5, u * VK + 0.5);
      for (y = 0; y < fl; y++) g.drawImage(y > 0 && (side || fl > 3 && y > 2) ? q.win : q.wall, x0 + x * u, y1 - H + y * u, u + 0.5, u + 0.5);
    }
    g.fillStyle = 'rgba(20,24,50,0.22)'; g.fillRect(x0, y1 - H, w, 6);
    g.strokeStyle = Art.INK; g.lineWidth = 5; g.strokeRect(x0, y0, w, y1 - y0); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y1 - H); g.lineTo(x0 + w, y1 - H); g.stroke();
    if (o.lm) roofPiece(g, o.lm, o.lm === 'bank' ? 192 : 130, y0 + rows * u * VK * 0.75, 104);
    if (o.flag) { g.fillStyle = Art.INK; g.fillRect(x0 + w - 20, y0 - 34, 5, 40); g.fillStyle = '#ff5e57'; g.beginPath(); g.moveTo(x0 + w - 15, y0 - 34); g.lineTo(x0 + w + 16, y0 - 24); g.lineTo(x0 + w - 15, y0 - 13); g.fill(); g.stroke(); }
    if (!o.dark) Faces.draw(g, 130, y1 - H * 0.72, Math.min(o.lm ? 19 : 23, w * 0.12, H * 0.27), o.mood || 'idle', { lx: o.lx || 0, ly: 0, seed: o.seed || 1, t: 1.3, lm: o.lm, lite: true });
    else { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#10162a'; g.fillRect(0, 0, 260, 220); }
  });
}
// the blade the player has fitted, as the art module wants it
// the set that is complete, with its average star level (1-5), or null
function fullSet() { var g = gear(); for (var k in g.cnt) if (g.cnt[k] >= 4) { var n = 0; SLOTS.forEach(function (sl) { n += starOf(k, sl.id); }); return { id: k, star: n / 4, col: setDef(k).col }; } return null; }
function partsOn() { var o = {}, fs = fullSet(); if (fs) o.paint = PAINT[fs.id]; SLOTS.forEach(function (sl) { var q = S.eq[sl.id], st = q ? starOf(q, sl.id) : 0; if (st) o[sl.id] = { col: setDef(q).col, star: st }; }); return o; }
function partIcon(set, slot, star, col) {
  if (!Art.ready) return SLOT_ICON[slot];
  var c = star ? setDef(set).col : col || '#8b95ad', u = pic('pi' + slot + c + Art.level(star), 96, 96, function (g) { g.drawImage(Art.partIcon(slot, c, star), 0, 0); });
  return u ? '<img class="pi" alt="" src="' + u + '">' : SLOT_ICON[slot];
}
function garagePic(id) {
  var P0 = partsOn(), T = id === 'loader' ? tier() : 0, key = 'veh' + id + T; for (var k in P0) key += k === 'paint' ? P0.paint : k[0] + P0[k].col + Art.level(P0[k].star);
  return pic(key, 360, 270, function (g) {
    var x = id === 'crane' ? 148 : id === 'drill' ? 150 : 168; Art.vehicle(g, id, T, x, 168, id === 'loader' && !P0.blade && !T ? 78 : 64, Math.PI / 4, 0, 1, 1, P0);
    if (id === 'crane') { g.strokeStyle = Art.INK; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 62, 92); g.lineTo(x + 142, 150); g.stroke(); Art.ball(g, x + 150, 182, 38); }
  }) || vehPreview(id);
}
function collLook(k, dark) {
  var L = LANDS.filter(function (l) { return l.id === k; })[0];
  return L ? { kind: k, lm: k, top: L.top, mood: { stadium: 'cheer', castle: 'angry' }[k] || 'idle', dark: dark } : k === 'gold' ? { kind: 'house', gold: true, mood: 'cheer', dark: dark } : k === 'runner' ? { kind: 'house', top: '#f48fb1', legs: 1, mood: 'panic', dark: dark } : { kind: k, mood: { shed: 'scared', house: 'peek', factory: 'angry', tower: 'peek' }[k] || 'idle', seed: COLL.indexOf(k), dark: dark };
}
function skillRow(id) { var m = ms(id), nx = m < 3 ? MSLV[m] : 0; return '<span class="sk' + (m ? ' on' : '') + '"><u>' + (m ? '★'.repeat(m) : t('lv', { n: 5 })) + '</u>' + t('sk_' + id) + '</span><small class="skd">' + skillText(id, Math.max(1, m)) + (m && nx ? ' <em>' + t('lv', { n: nx }) + ' ▲</em>' : '') + '</small>'; }
function lvBar(l, cap) { return '<span class="bar lvb"><i style="width:' + Math.min(100, l / cap * 100).toFixed(0) + '%"></i></span>'; }
var VIEW = {
  truck: function () {
    var h = '<div class="hero"><i class="lane"></i>' + img(garagePic(S.veh), 'me');
    for (var q = 0; q < Math.min(S.crew, 4); q++) h += img(pic('crew', 160, 160, function (g) { Art.truck(g, Art.crew, 80, 80, 150, 0); }), 'cr');
    h += '</div>'; var T = tier(), ls = lvSum(), lo = T ? TIERS[T - 1] : 0;
    if (S.veh === 'loader' && Art.ready && T < 3) h += '<div class="nextb"><b>' + t('body_next') + '</b><span class="bar"><i style="width:' + ((ls - lo) / (TIERS[T] - lo) * 100).toFixed(0) + '%"></i></span><em>' + ls + '/' + TIERS[T] + '</em>' + img(pic('nb' + T, 200, 160, function (g) { Art.vehicle(g, 'loader', T + 1, 92, 100, 40, Math.PI / 4, 0, 1, 1, null); })) + '</div>';
    h += '<div class="g2 ups">';
    UPG.forEach(function (u) {
      var l = lv(u.id), cap = upCap(u);
      h += card(u.color, ICONS[u.id], t('u_' + u.id) + ' <i>' + t('lv', { n: l }) + '</i>', t('uh_' + u.id, { n: u.per }) + lvBar(l, (upMax(u) === 999 ? Math.ceil((l + 1) / 25) * 25 : Math.min(cap, u.max))) + skillRow(u.id), l >= upMax(u) ? tag(t('max')) : l >= cap ? (tabsOpen().indexOf('yard') >= 0 ? btn('fac', 'hq', facCost(FAC[0]), t('r_needhq')) : tag(t('r_needhq'))) : btn('up', u.id, upCost(u)));
    });
    h += card('#3d8bd0', ICONS.crew, t('crew') + ' <i>x' + S.crew + '</i>', t('r_crew'), S.crew >= crewMax() ? tag(t('max')) : btn('crew', '', crewPrice()));
    return h + '</div>';
  },
  cars: function () {
    var h = '<div class="vrow">';
    VEH.forEach(function (V) {
      previews[V.id] = garagePic(V.id);
      var own = S.owned.indexOf(V.id) >= 0, open = own || S.maxStage >= V.stage;
      h += '<div class="veh' + (S.veh === V.id ? ' on' : '') + (open ? '' : ' lock') + '"><span class="stage"><img alt="" src="' + previews[V.id] + '"></span><div class="vn">' + t('veh_' + V.id) + '</div><div class="vt">' + t('vt_' + V.id) + '</div>' +
        (S.veh === V.id ? tag(t('equipped')) : own ? '<button class="act can" data-act="veh" data-arg="' + V.id + '">' + t('use') + '</button>' : open ? btn('veh', V.id, V.cost) : tag(t('r_site', { n: V.stage }))) + '</div>';
    });
    return h + '</div>';
  },
  arms: function () {
    var h = '<div class="note">' + t('r_armsnote', { n: pct(codexBonus()) }) + '</div><div class="g2">';
    WEP.forEach(function (w) {
      var own = owned(w.id), l = mastery(w.id), ev = S.codex[w.id];
      h += card(own ? w.col : '#3b4566', ICONS['w_' + w.id], t('w_' + w.id) + (own ? ' <i>' + t('lv', { n: l }) + '/' + MASTER + '</i>' : ''), own ? t('r_mast', { n: l * 10 }) + '<span class="msr"><span class="sk' + (l >= 3 ? ' on' : '') + '"><u>' + t('lv', { n: 3 }) + '</u>' + t('ms_area') + '</span><span class="sk' + (l >= 7 ? ' on' : '') + '"><u>' + t('lv', { n: 7 }) + '</u>' + t(w.id === 'quake' ? 'ms_echo' : w.id === 'laser' ? 'ms_long' : 'ms_more') + '</span></span>' + (ev ? '★ ' + t('e_' + w.id) : '+ ' + t('p_' + w.evo) + ' = ???') : t('wd_' + w.id),
        own ? l >= MASTER ? tag(t('max')) : btn('arm', w.id, masterCost(w.id)) : S.maxStage < w.stage ? tag(t('r_site', { n: w.stage })) : btn('arm', w.id, w.cost, t('r_unlock')));
    });
    return h + '</div>';
  },
  yard: function () {
    var h = '<div class="note">' + t('r_yardnote') + '</div><div class="street">', sr = scrapReady();
    FAC.forEach(function (F) {
      var l = fac(F.id), p = pic('fac' + F.id, 256, 256, function (g) { g.drawImage(Art.im.base, FAC.indexOf(F) * 256, 0, 256, 256, 0, 0, 256, 256); });
      h += '<div class="lot' + (l ? '' : ' none') + '"><div class="yard" style="--z:' + (0.8 + 0.02 * l).toFixed(2) + '">' + img(p, '', '<span class="si" style="background:' + F.col + '">' + F.ic + '</span>') + '<span class="plate" style="background:' + F.col + '">' + F.ic + '<b>' + l + '</b></span></div><b>' + t('f_' + F.id) + '</b><small>' + t('fd_' + F.id) + '</small>' + (F.id === 'scrap' && sum(sr) > 0 ? '<button class="act can" data-act="scrap"><em>' + t('collect') + '</em>' + Object.keys(sr).map(function (m) { return '<span class="pr">' + ICONS[m] + fmt(sr[m]) + '</span>'; }).join('') + '</button>' : '') + (l >= F.max ? tag(t('max')) : btn('fac', F.id, facCost(F))) + '</div>';
    });
    return h + '</div>';
  },
  shop: function () {
    var h = '<h3>' + t('r_boosts') + '</h3><div class="sgrid">';
    BOOST.forEach(function (b) { var n = S.boosts[b.id] || 0; h += '<div class="sc' + (n ? S.boostOff[b.id] ? ' off' : ' use' : '') + '"><span class="shelf"><span class="si" style="background:' + b.col + '">' + b.ic + '</span></span><b>' + t('b_' + b.id) + (n ? ' <i>x' + n + '</i>' : '') + '</b><small>' + t('bd_' + b.id) + '</small>' + (n ? '<button class="act tgb' + (S.boostOff[b.id] ? '' : ' can') + '" data-act="boff" data-arg="' + b.id + '" aria-pressed="' + !S.boostOff[b.id] + '"><em>' + t(S.boostOff[b.id] ? 'b_off' : 'b_on') + '</em><i class="tg' + (S.boostOff[b.id] ? '' : ' on') + '"></i></button>' : '') + (n >= 5 ? tag(t('max')) : btn('boost', b.id, boostCost(b))) + '</div>'; });
    h += '</div><h3>' + t('r_stock') + ' <small>' + t('r_restock', { n: 2 - (S.shopRuns || 0) }) + '</small>' + btn('restock', '', { gems: 5 * ((S.rerollN || 0) + 1) }, t('r_refresh')) + '</h3><div class="sgrid">';
    h += '<div class="sc"><span class="shelf">' + (img(pic('crate', 200, 150, function (g) { Art.icon(g, 'crate', 100, 78, 148); })) || '<span class="si" style="background:#7b3fe4">' + ICONS.wrench + '</span>') + '</span><b>' + t('r_crate') + '</b><small>' + t('r_crated', { n: 10 }) + '</small>' + btn('gcrate', '', gemCrateCost()) + '</div>';
    var LD = loadOf(); if (LD) h += '<div class="sc"><span class="shelf">' + (img(pic('load', 200, 150, function (g) { ['steel', 'glass', 'stone', 'wood', 'brick'].forEach(function (m, k) { Art.icon(g, m, [62, 138, 100, 60, 142][k], [48, 48, 66, 98, 98][k], 84); }); })) || '<span class="si" style="background:#2b3550">' + ICONS.brick + '</span>') + '</span><b>' + t('r_trade') + '</b><small class="ldm">' + MATS.filter(function (m) { return LD.mats[m]; }).map(function (m) { return '<span>' + ICONS[m] + fmt(LD.mats[m]) + '</span>'; }).join('') + '</small>' + btn('load', '', LD.cost) + '</div>';
    S.stock.forEach(function (it, i) {
      var col, ic, nm, ds;
      if (it.t === 'shard') { col = setDef(it.set).col; ic = partIcon(it.set, it.slot, 1); if (Art.ready) col = '#2b3550'; nm = t('set_' + it.set) + ' ' + t('slot_' + it.slot); var c2 = craftCost(it.set, it.slot); ds = '+' + it.n + ' ' + t('shards') + (c2 ? ' (' + (S.shards[partKey(it.set, it.slot)] || 0) + '/' + c2.shards + ')' : ''); }
      else if (it.t === 'mat') { col = '#2b3550'; ic = ICONS[it.mat]; nm = '+' + fmt(it.n) + ' ' + t('m_' + it.mat); ds = t('r_trade'); }
      else if (it.t === 'gems') { col = '#1d6b8a'; ic = ICONS.gem; nm = '+' + it.n + ' ' + t('r_gems'); ds = t('r_gemsd'); }
      else { col = '#7b3fe4'; ic = ICONS.wrench; nm = t('r_crate'); ds = t('r_crated', { n: it.n }); }
      var gp = it.t === 'mat' ? pic('pile' + it.mat, 200, 150, function (g) { Art.icon(g, it.mat, 100, 78, 144); }) : it.t === 'crate' || it.t === 'bigcrate' ? pic('crate', 200, 150, function (g) { Art.icon(g, 'crate', 100, 78, 148); }) : '';
      h += '<div class="sc' + (it.sold ? ' sold' : '') + '"><span class="shelf">' + (img(gp) || '<span class="si" style="background:' + col + '">' + ic + '</span>') + '</span><b>' + nm + '</b><small>' + ds + '</small>' + (it.sold ? tag(t('r_sold')) : btn('buy', i, scaleCost(it.cost, disc()))) + '</div>';
    });
    return h + '</div>';
  },
  parts: function () {
    var g = gear();
    if (!selPart) SETS.some(function (st) { return setOpen(st) && SLOTS.some(function (sl) { if (canCraft(st.id, sl.id)) { selPart = partKey(st.id, sl.id); return true; } }); });
    if (!selPart) selPart = partKey(S.eq.blade || SETS[0].id, 'blade');
    var cur = selPart.split('.')[0], ix = 0; SETS.forEach(function (st, n) { if (st.id === cur) ix = n; });
    var h = '<div class="rig">' + img(garagePic(S.veh), 'me');
    SLOTS.forEach(function (sl) { var e = S.eq[sl.id], sv = e ? starOf(e, sl.id) : 0; h += '<button class="slot s-' + sl.id + (sv ? ' full' : '') + (selPart.split('.')[1] === sl.id ? ' sel' : '') + '" data-act="sel" data-arg="' + partKey(sv ? e : cur, sl.id) + '" aria-label="' + t('slot_' + sl.id) + '"><span class="si" style="background:' + (sv && !Art.ready ? setDef(e).col : '#2b3550') + '">' + partIcon(e, sl.id, sv) + '</span>' + (sv ? '<span class="st">' + '★' + sv + '</span>' : '') + '</button>'; });
    var st = SETS[ix], open = setOpen(st), n = g.cnt[st.id] || 0, b2 = []; for (var k in st.b2) b2.push('+' + pct(st.b2[k]) + '% ' + t('st_' + k));
    function to(d) { var q = SETS[(ix + d + SETS.length) % SETS.length]; return '<button class="ar" data-act="sel" data-arg="' + partKey(q.id, selPart.split('.')[1]) + '" aria-label="' + t('set_' + q.id) + '">' + (d < 0 ? '‹' : '›') + '</button>'; }
    h += '</div><div class="pager">' + to(-1) + '<div class="sh"><b style="color:' + st.col + '">' + (st.ic ? '<span class="badge">' + st.ic + '</span>' : '') + t('set_' + st.id) + '</b><span class="dots">' + SETS.map(function (q, m) { var up = setOpen(q) && SLOTS.some(function (sl) { return canCraft(q.id, sl.id); }); return '<i class="' + (m === ix ? 'on' : '') + (up ? ' up' : '') + '"></i>'; }).join('') + '</span></div>' + to(1) + '</div><div class="setb"><small class="' + (n >= 2 ? 'act2' : '') + '"><u>2</u>' + b2.join(', ') + '</small><small class="' + (n >= 4 ? 'act2' : '') + '"><u>4</u>' + t('b4_' + st.b4) + '</small>' + (open ? '' : '<small class="lk">' + (st.boss ? t('boss_only') : t('r_site', { n: st.from })) + '</small>') + '</div><div class="four' + (open ? '' : ' lock') + '">';
    SLOTS.forEach(function (sl) {
      var key = partKey(st.id, sl.id), sv = starOf(st.id, sl.id), sh = S.shards[key] || 0, c = craftCost(st.id, sl.id), on = S.eq[sl.id] === st.id && sv > 0;
      h += '<button class="pc' + (on ? ' on' : '') + (selPart === key ? ' sel' : '') + (open && canCraft(st.id, sl.id) ? ' can' : '') + '" data-act="sel" data-arg="' + key + '"' + (open ? '' : ' disabled') + '><span class="si" style="background:' + (sv && !Art.ready ? st.col : '#2b3550') + '">' + partIcon(st.id, sl.id, sv) + '</span><span class="st">' + stars(sv) + '</span><span class="bar"><i style="width:' + (c ? Math.min(100, sh / c.shards * 100) : 100).toFixed(0) + '%"></i></span><span class="n">' + (c ? sh + '/' + c.shards : t('max')) + '</span></button>';
    });
    h += '</div><div class="detail">';
    if (selPart && setOpen(setDef(selPart.split('.')[0]))) {
      var q = selPart.split('.'), sd = setDef(q[0]), slot = find(SLOTS, q[1]), sv2 = starOf(q[0], q[1]), cc = craftCost(q[0], q[1]);
      h += '<span class="si" style="background:' + (Art.ready ? '#2b3550' : sd.col) + '">' + partIcon(q[0], q[1], sv2, sd.col) + '</span><div class="dt"><b>' + t('set_' + q[0]) + ' ' + t('slot_' + q[1]) + '</b><small>+' + pct(slot.per * Math.max(1, sv2 + (cc ? 1 : 0))) + '% ' + t('st_' + slot.stat) + (cc && sv2 ? ' (' + t('next') + ')' : '') + '</small></div>';
      if (cc) h += '<button class="act' + (canCraft(q[0], q[1]) ? ' can' : '') + '" data-act="craft" data-arg="' + selPart + '"><em>' + (sv2 ? t('upgrade') : t('craft')) + '</em><span class="pr' + ((S.shards[selPart] || 0) >= cc.shards ? '' : ' no') + '">' + ICONS.wrench + cc.shards + '</span>' + price(cc.pay) + '</button>';
      if (sv2) h += S.eq[q[1]] !== q[0] ? '<button class="act can" data-act="equip" data-arg="' + selPart + '">' + t('equip') + '</button>' : tag(t('r_on'));
    } else h += '<div class="dt"><small>' + t('parts_hint') + '</small></div>';
    return h + '</div>';
  },
  orders: function () {
    var h = '<h3>' + t('r_deals') + ' <small>' + t('r_dealsd') + '</small></h3><div class="list">';
    S.deals.forEach(function (d, i) { h += '<div class="row' + (can(d.cost) ? ' ready' : '') + '">' + img(portrait('d' + i + can(d.cost), { kind: ['house', 'brick', 'apt', 'shed'][i % 4], mood: can(d.cost) ? 'cheer' : 'idle', seed: i + 2 }), 'cust') + '<div class="rt2 prs">' + price(d.cost) + '</div><span class="rw">' + rwHtml(d.rw) + '</span><button class="act' + (can(d.cost) ? ' can' : '') + '" data-act="deal" data-arg="' + i + '">' + t('r_deliver') + '</button></div>'; });
    h += '</div><h3>' + t('r_daily') + '</h3><div class="list">';
    S.orders.list.forEach(function (o, i) { h += '<div class="row' + (o.done && !o.claimed ? ' ready' : '') + '"><div class="rt2"><b>' + orderText(o) + '</b><small>' + fmt(o.prog) + ' / ' + fmt(o.n) + '</small><span class="bar"><i style="width:' + Math.min(100, o.prog / o.n * 100).toFixed(0) + '%"></i></span></div><span class="rw">' + ICONS.gem + o.gems + ' ' + ICONS.wrench + o.shards + '</span>' + (o.claimed ? tag('✓') : '<button class="act' + (o.done ? ' can' : '') + '" data-act="order" data-arg="' + i + '"' + (o.done ? '' : ' disabled') + '>' + t('r_claim') + '</button>') + '</div>'; });
    return h + '</div>';
  },
  lab: function () {
    var h = '<div class="note">' + t('r_labnote', { n: pct(bpMul() - 1) }) + '</div><div class="g2">';
    LAB.forEach(function (p) { var l = perk(p.id); h += card('#3d7bd9', ICONS.bp, t('l_' + p.id) + ' <i>' + l + '/' + p.max + '</i>', t('ld_' + p.id), l >= p.max ? tag(t('max')) : btn('perk', p.id, { bp: l + 1 })); });
    return h + '</div>';
  },
  ach: function () {
    var h = '<div class="note">' + t('ach_bonus', { n: achClaimed() }) + '</div><div class="g2">';
    ACH.map(function (a) { var c = S.ach[a.id] || 0, done = c >= a.tiers.length, goal = a.tiers[Math.min(c, a.tiers.length - 1)], v = statVal(a.id); return { a: a, c: c, done: done, goal: goal, v: v, rdy: !done && v >= goal }; })
      .sort(function (x, y) { return y.rdy - x.rdy || x.done - y.done; }).forEach(function (o) {
        h += '<div class="row' + (o.rdy ? ' ready' : '') + '"><div class="rt2"><b>' + t('a_' + o.a.id) + ' <i>' + ['I', 'II', 'III', 'IV', 'V'][Math.min(o.c, o.a.tiers.length - 1)] + '</i></b><small>' + t('ad_' + o.a.id, { n: fmt(o.goal) }) + '</small><span class="bar"><i style="width:' + Math.min(100, o.v / o.goal * 100).toFixed(0) + '%"></i></span></div>' +
          (o.done ? tag(t('max')) : '<button class="act' + (o.rdy ? ' can' : '') + '" data-act="ach" data-arg="' + o.a.id + '"' + (o.rdy ? '' : ' disabled') + '>' + ICONS.gem + GEMS[o.c] + '</button>') + '</div>';
      });
    return h + '</div>';
  },
  coll: function () {
    var h = '<div class="note">' + t('coll_note', { n: pct(collBonus()) }) + '</div><div class="cgrid">';
    COLL.forEach(function (k) { var c = S.coll[k] || 0, tr = collTier(k), T = collT(k), nx = T[Math.min(tr, 4)]; h += '<div class="cc' + (c ? '' : ' lock') + '">' + img(portrait('c' + k, collLook(k, !c)), 'por') + '<b>' + (c ? t('k_' + k) : '???') + '</b><span class="st">' + stars(tr) + '</span><small>' + fmt(c) + (tr < 5 ? ' / ' + fmt(nx) : '') + '</small><span class="bar"><i style="width:' + Math.min(100, c / nx * 100).toFixed(0) + '%"></i></span></div>'; });
    h += '</div><h3>' + t('y_title') + ' <small>' + t('y_note', { n: 3 * Object.keys(S.flee).length }) + '</small></h3><div class="cgrid">';
    STYLES.forEach(function (y) { var c = S.flee[y]; h += '<div class="cc' + (c ? '' : ' lock') + '">' + img(portrait('y' + y, { kind: 'house', top: ['#ff8a65', '#4fc3f7', '#ffd54f', '#81c784', '#f48fb1', '#a5b4ff', '#c99560'][STYLES.indexOf(y)], legs: 1, mood: ['panic', 'scream', 'whistle', 'cheer', 'dizzy', 'dead', 'taunt'][STYLES.indexOf(y)], seed: STYLES.indexOf(y), dark: !c }), 'por') + '<b>' + (c ? t('y_' + y) : '???') + '</b><small>x' + fmt(c || 0) + '</small></div>'; });
    h += '</div><h3>' + t('r_evos') + ' <small>' + t('r_evosd', { n: pct(codexBonus()) }) + '</small></h3><div class="cgrid">';
    WEP.forEach(function (w) { var c = S.codex[w.id]; h += '<div class="cc' + (c ? '' : ' lock') + '"><span class="si evo" style="background:' + (c ? w.col : '#10162a') + '">' + (ICONS['e_' + w.id] || ICONS['w_' + w.id]) + '</span><b>' + (c ? t('e_' + w.id) : '???') + '</b><small>' + t('w_' + w.id) + ' Lv 5 + ' + t('p_' + w.evo) + '</small></div>'; });
    return h + '</div>';
  }
};

// ---------- boot ----------
if (Art.ready) Art.onready(); // pictures can win the race against this script
function boot() {
  Platform.loadingStart();
  S = load();
  SFX.setMuted(!!S.muted); setMuteIcon();
  ensureOrders();
  genStage(S.stage, false, 0, 0);
  truck.R = stat().R;
  if (!S.st.runs) startRun(true); else goHome();
  Platform.loadingStop();
  requestAnimationFrame(function (ts) { last = ts; frame(ts); });
}
// debug/test hook
window.__WT = {
  get S() { return S; }, get run() { return run; }, truck: truck, get boss() { return boss; }, get now() { return now; }, progress: progress, stat: stat, save: save, step: step, draw: draw,
  get load() { return loadOf(); }, get at() { return worldToScreen(truck.x, truck.y); }, start: startRun, end: endRun, yard: toYard, act: hubAct, can: can, get offers() { return offers; }, choose: function (i) { if (!clearEl.hidden) leaveClear(true, true); else choose(i, true); }, tab: function (x) { openHub(x); }, get picking() { return !pick.hidden || !clearEl.hidden; }, get clear() { return !clearEl.hidden; }, get result() { return !result.hidden; }, get hub() { return !home.hidden; }, get panel() { return !hub.hidden; }, home: goHome, homeTick: homeTick, tabs: tabsOpen, best: bestBuy, might: might, ms: ms,
  get runners() { return runners; }, get crews() { return crews; }, get buildings() { return buildings; }, flee: startRunner, tantrum: tantrum, styles: STYLES,
  upg: UPG, wep: WEP, fac: FAC, lab: LAB, sets: SETS, slots: SLOTS, ach: ACH, boost: BOOST, upCost: upCost, upCap: upCap, facCost: facCost, masterCost: masterCost, canCraft: canCraft, wpos: function () { var t0 = nearestCellFrom(truck.x, truck.y, 0); return t0; },
  drive: function (x, y) { var d = Math.hypot(x - truck.x, y - truck.y) || 1; input.dx = (x - truck.x) / d; input.dy = (y - truck.y) / d; input.thr = 1; }, CELL: CELL
};
boot();
})();
