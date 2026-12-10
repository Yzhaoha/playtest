// Skewer Showdown — night market ragdoll throwing duel. Plain canvas, own tiny verlet physics, no build step.
// Core idea: you throw an EMPTY bamboo skewer; food it passes through on the way gets threaded on and hits harder.
(function () {
'use strict';

// ───────────────────────── basics ─────────────────────────
var W = 960, H = 540, STREET = 488;
var LANG = (/[?&]lang=(\w+)/.exec(location.search) || [])[1] || 'en';
var STR = window.NMA_STRINGS || { en: {} };
if (!STR[LANG]) LANG = 'en';
function T(k) {
  var s = (STR[LANG] && STR[LANG][k]) || STR.en[k] || k;
  for (var i = 1; i < arguments.length; i++) s = s.split('{' + (i - 1) + '}').join(arguments[i]);
  return s;
}
var ADS = window.NMM_ADS;
var FONT = '"Fredoka", "Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif';
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[(Math.random() * a.length) | 0]; }
function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 0.5; }
var DT = 1 / 120, BODY_G = 2000, GAME_SPEED = 0.9;

// ───────────────────────── content ─────────────────────────
var CHARS = {
  hero: { head: 'head-hero', sad: 'head-hero', shirt: '#2fa36b', shirt2: '#22805a', pants: '#2b3350', skin: '#f6c9a0', apron: '#ff5a4a' },
  mei:  { head: 'head-c', sad: 'head-c-sad', shirt: '#8b5bd6', shirt2: '#6a3fb0', pants: '#33304a', skin: '#f6cba6', apron: '#ffd75e' },
  dad:  { head: 'head-d', sad: 'head-d-sad', win: 'head-d-happy', shirt: '#d8473f', shirt2: '#a8322c', pants: '#3a3550', skin: '#f2c19a', apron: '#4a8ef0' },
  ace:  { head: 'head-b', sad: 'head-b-sad', shirt: '#f2c230', shirt2: '#c99a12', pants: '#2b4a8a', skin: '#f6c9a0', apron: '#2fb5a3' },
  kiddo:{ head: 'head-f', sad: 'head-f-sad', shirt: '#f4f0ea', shirt2: '#cfc8bc', pants: '#4f9a4a', skin: '#f6c9a0', apron: '#ff8a3a' },
};
var CH_ORDER = ['hero', 'mei', 'dad', 'ace', 'kiddo'];
var CH_UNLOCK = { hero: 0, mei: 1, dad: 3, ace: 6, kiddo: 9 }; // levels cleared before a vendor joins
// each vendor's signature throw
var SIG = { hero: 'haw', mei: 'pearl', dad: 'tofu', ace: 'cotton', kiddo: 'squid' };
var SIG_CD = 6;
// Ammo. v = launch speed range, g = gravity, kb = shove, rag = seconds knocked floppy
var AMMO = {
  arrow:   { v: [430, 1250], g: 980,  r: 3,  dmg: 10, head: 2.5, kb: 260, wf: 1, stick: true, skewer: true },
  haw:     { v: [430, 1200], g: 1000, r: 6,  dmg: 7,  head: 2,   kb: 200, wf: 1, stick: true },
  pearl:   { v: [380, 1000], g: 1150, r: 5,  dmg: 3.2, head: 2,  kb: 150, wf: 0.7 },
  tofu:    { v: [430, 1150], g: 1050, r: 9,  dmg: 9,  head: 1.5, kb: 300, wf: 0.8, stink: 4 },
  cotton:  { v: [420, 1100], g: 900,  r: 12, dmg: 6,  head: 1.5, kb: 120, wf: 1.2, glue: 2.6 },
  squid:   { v: [430, 1200], g: 1000, r: 9,  dmg: 8,  head: 1.5, kb: 200, wf: 0.8, yank: 58 },
  durian:  { v: [420, 1050], g: 1250, r: 13, dmg: 18, head: 1.5, kb: 700, rag: 1.1, wf: 0.5 },
  cracker: { v: [430, 1200], g: 1000, r: 5,  dmg: 8,  head: 1.5, kb: 300, wf: 1, boom: { r: 95, dmg: 24, kb: 850 } },
  fish:    { v: [430, 1200], g: 1050, r: 8,  dmg: 10, head: 2,   kb: 380, wf: 0.8, freeze: 3.5 },
};
var BONUS = ['durian', 'cracker', 'fish']; // from gift lanterns
var COMBO_DMG = 0.35, COMBO_G = 0.09;      // per threaded food: +35% damage, a bit heavier
// Food that can be threaded: hung on strings (h), stuck on poles (p) or floating (f)
var FOOD = {
  sausage:  { r: 14, crumb: ['#c0502a', '#e0784a', '#7a2a10'] },
  tanghulu: { r: 13, crumb: ['#e8302c', '#ff8a7a', '#fff3a0'] },
  fishball: { r: 12, crumb: ['#fff8ea', '#e8e0d0', '#d8d0c0'] },
  lantern:  { r: 13, crumb: ['#e8453c', '#ffd75e', '#ff9a3c'] },
};
var RELOAD = 0.5, FOE_HP = 2.0, CPU_DMG = 0.75, PLAYER_HP = 130; // foe health multiplier: keeps a level around 30–60 seconds

// Levels: f = foes [x, standY, hp, vendor, boss], o = obstacles (awning box / hanging lantern), w = wind,
// k = food [type, x, y, how], g = skewer goal for the third star (hit with this many foods on one stick)
var LV = [
  { f: [[560, 430, 60, 'dad']], k: [['sausage', 360, 300, 'p']], g: 1 },
  { f: [[640, 430, 70, 'mei']], k: [['fishball', 330, 285, 'f'], ['fishball', 420, 255, 'f']], g: 2 },
  { f: [[700, 430, 75, 'ace']], o: [['lan', 560, 60, 70]], k: [['tanghulu', 300, 290, 'p'], ['sausage', 400, 235, 'h'], ['fishball', 480, 205, 'f']], g: 2 },
  { f: [[720, 330, 75, 'kiddo']], k: [['lantern', 340, 250, 'h'], ['sausage', 440, 200, 'f']], g: 2 },
  { f: [[740, 430, 150, 'dad', 1]], o: [['awn', 560, 300, 90, 18]], k: [['tanghulu', 320, 265, 'f'], ['fishball', 400, 215, 'f'], ['sausage', 480, 185, 'h']], g: 3 },
  { f: [[650, 430, 55, 'mei'], [810, 430, 55, 'ace']], k: [['fishball', 330, 280, 'p'], ['sausage', 430, 240, 'h']], g: 2 },
  { f: [[770, 300, 85, 'ace']], o: [['awn', 610, 250, 90, 18]], w: 60, k: [['lantern', 330, 245, 'h'], ['tanghulu', 420, 195, 'f'], ['fishball', 515, 165, 'f']], g: 3 },
  { f: [[800, 430, 90, 'kiddo']], o: [['lan', 640, 50, 120]], k: [['sausage', 300, 270, 'p'], ['fishball', 470, 185, 'f']], g: 2 },
  { f: [[660, 430, 60, 'dad'], [830, 290, 60, 'mei']], w: -70, k: [['tanghulu', 340, 260, 'f'], ['sausage', 430, 215, 'h'], ['fishball', 540, 190, 'f']], g: 3 },
  { f: [[800, 290, 180, 'ace', 1]], o: [['awn', 640, 230, 80, 18]], w: 50, k: [['lantern', 320, 250, 'h'], ['fishball', 420, 190, 'f'], ['tanghulu', 520, 160, 'f']], g: 3 },
  { f: [[830, 430, 95, 'mei']], w: 120, k: [['sausage', 350, 270, 'p'], ['fishball', 460, 220, 'f'], ['tanghulu', 560, 200, 'h']], g: 3 },
  { f: [[800, 270, 75, 'kiddo']], w: -60, k: [['fishball', 330, 240, 'f'], ['lantern', 430, 175, 'h'], ['sausage', 540, 135, 'f']], g: 3 },
  { f: [[700, 330, 60, 'dad'], [870, 430, 60, 'mei']], k: [['tanghulu', 330, 270, 'p'], ['fishball', 430, 220, 'f'], ['sausage', 530, 200, 'h']], g: 3 },
  { f: [[850, 430, 55, 'ace']], o: [['awn', 660, 250, 80, 18]], w: 80, k: [['fishball', 320, 260, 'f'], ['lantern', 450, 190, 'h'], ['tanghulu', 560, 175, 'f']], g: 3 },
  { f: [[780, 430, 190, 'dad', 1], [890, 300, 50, 'kiddo']], w: -80, k: [['sausage', 330, 260, 'p'], ['fishball', 430, 205, 'f'], ['tanghulu', 530, 180, 'h']], g: 3 },
  { f: [[700, 330, 60, 'mei'], [860, 430, 60, 'ace']], w: 130, k: [['fishball', 340, 250, 'f'], ['sausage', 440, 200, 'f'], ['lantern', 560, 190, 'h']], g: 3 },
  { f: [[860, 220, 105, 'kiddo']], o: [['awn', 680, 300, 80, 18]], w: -100, k: [['tanghulu', 320, 240, 'p'], ['fishball', 440, 175, 'f'], ['sausage', 560, 140, 'f'], ['lantern', 660, 125, 'h']], g: 4 },
  { f: [[660, 430, 55, 'ace'], [830, 270, 55, 'mei']], w: 90, k: [['sausage', 330, 260, 'p'], ['tanghulu', 430, 200, 'f'], ['fishball', 530, 170, 'h']], g: 3 },
  { f: [[760, 300, 55, 'dad'], [880, 430, 55, 'ace']], w: -110, o: [['awn', 620, 330, 80, 18]], k: [['fishball', 320, 250, 'f'], ['lantern', 420, 200, 'h'], ['tanghulu', 520, 170, 'f'], ['sausage', 620, 160, 'f']], g: 4 },
  { f: [[820, 280, 190, 'ace', 1], [690, 430, 50, 'mei']], w: 100, o: [['lan', 600, 40, 70]], k: [['tanghulu', 300, 250, 'p'], ['fishball', 390, 200, 'f'], ['sausage', 480, 170, 'h'], ['lantern', 560, 160, 'f']], g: 4 },
];
var VS_LAYOUTS = [
  { o: [], k: [['sausage', 400, 230, 'h'], ['fishball', 560, 230, 'h'], ['tanghulu', 480, 180, 'f']] },
  { o: [['lan', 480, 40, 70]], k: [['fishball', 360, 240, 'f'], ['fishball', 600, 240, 'f'], ['lantern', 480, 200, 'f']] },
  { o: [['awn', 440, 300, 80, 18]], k: [['tanghulu', 340, 260, 'p'], ['tanghulu', 620, 260, 'p'], ['sausage', 480, 190, 'h']] },
  { o: [], k: [['lantern', 330, 230, 'h'], ['fishball', 430, 190, 'f'], ['sausage', 530, 190, 'f'], ['lantern', 630, 230, 'h']] },
];

// ───────────────────────── save ─────────────────────────
var SAVE = { cleared: 0, stars: [], plays: 0, ch: 'hero' };
try { var sv = JSON.parse(localStorage.getItem('nma_save') || 'null'); if (sv) for (var key in sv) SAVE[key] = sv[key]; } catch (e) {}
function save() { try { localStorage.setItem('nma_save', JSON.stringify(SAVE)); } catch (e) {} }
function unlocked(ch) { return SAVE.cleared >= CH_UNLOCK[ch]; }
if (!CHARS[SAVE.ch] || !unlocked(SAVE.ch)) SAVE.ch = 'hero';

// ───────────────────────── art ─────────────────────────
var IMG = {};
function img(name) {
  if (!IMG[name]) { var im = new Image(); im.src = 'art/' + name + '.webp'; IMG[name] = im; }
  var i2 = IMG[name]; return i2.complete && i2.naturalWidth ? i2 : null;
}
['head-hero', 'head-d', 'head-d-sad', 'head-d-happy', 'head-c', 'head-c-sad', 'head-b', 'head-b-sad', 'head-f', 'head-f-sad', 'pw-lantern'].forEach(img);

// ───────────────────────── body (active ragdoll) ─────────────────────────
// Points: 0 pelvis, 1 chest, 2 head, 3 front elbow, 4 front hand, 5 back elbow, 6 back hand, 7 knee F, 8 foot F, 9 knee B, 10 foot B
var LEG = 38;
var MASS = [4, 2.2, 1.6, 0.8, 0.8, 0.8, 0.8, 1, 1, 1, 1];
var RAD = [14, 16, 19, 6, 7, 6, 7, 7, 8, 7, 8];
var BONES = [[0, 1, 30], [1, 2, 24], [1, 3, 19], [3, 4, 19], [1, 5, 19], [5, 6, 19], [0, 7, 20], [7, 8, 20], [0, 9, 20], [9, 10, 20]];
var POSE = [[0, 0], [-3, -30], [-4, -54], [0, 0], [0, 0], [0, 0], [0, 0], [8, 19], [11, 38], [-7, 19], [-10, 38]];

var game = { state: 'title', mode: 'demo', lvl: 0, time: 0, f: [], projs: [], stuck: [], fx: [], texts: [], rings: [], obs: [], plats: [], gifts: [], foods: [], tethers: [],
  wind: 0, freeze: 0, shake: 0, slow: 1, slowT: 0, flashT: 0, banner: null, sel: 'arrow', bonus: null, round: 1, wins: [0, 0], endT: 0, giftT: 10,
  bestCombo: 0, picks: ['hero', 'dad'], ready: [false, false], mapSel: 0 };

function P(f, i) { return f.pts[i]; }
function alive(f) { return !f.ko; }
function addVel(p, vx, vy) { p.px -= vx * DT; p.py -= vy * DT; }

function makePlat(x, y, half, kind) { return { x0: Math.max(14, x - half), x1: Math.min(W - 14, x + half), y: y, kind: kind || (y >= 400 ? 'stall' : 'roof') }; }
function makeFighter(id, team, ctrl, chId, plat, x, opts) {
  opts = opts || {};
  var s = opts.boss ? 1.35 : 1, face = team === 0 ? 1 : -1;
  var f = { id: id, team: team, ctrl: ctrl, chId: chId, ch: CHARS[chId], face: face, s: s, boss: !!opts.boss, hp: opts.hp || 100, maxHp: opts.hp || 100,
    plat: plat, spawnPlat: plat, homeX: x, spawnX: x, pts: [], rag: 0, ko: false, flash: 0, freeze: 0, stink: 0, glue: 0, yank: null, burst: null,
    reload: 1.2, sigCd: ctrl === 'cpu' ? 3 : 0, selSig: false, aim: { a: -0.45, pow: 0 }, drawing: false, kdraw: false, queued: null,
    stuckOn: [], next: null, cpu: ctrl === 'cpu' ? { t: rnd(2.2, 3.0) + id * 0.8, plan: null } : null, hits: 0 };
  var py = plat.y - (LEG + 8) * s;
  for (var i = 0; i < 11; i++) { var o = POSE[i]; var px = x + o[0] * face * s, pyy = py + o[1] * s; if (i >= 3 && i <= 6) { px = x + face * 10 * s; pyy = py - 26 * s; } f.pts.push({ x: px, y: pyy, px: px, py: pyy }); }
  return f;
}
function aimDir(f) { return { x: Math.cos(f.aim.a) * f.face, y: Math.sin(f.aim.a) }; }
function shoulder(f) { var c = P(f, 1); return { x: c.x + f.face * 3 * f.s, y: c.y + 5 * f.s }; }
function platUnder(x, y) { var best = null; game.plats.forEach(function (pl) { if (x >= pl.x0 - 4 && x <= pl.x1 + 4 && pl.y >= y - 10 && (!best || pl.y < best.y)) best = pl; }); return best; }

function stepFighter(f) {
  var s = f.s, pel = P(f, 0);
  if (f.flash > 0) f.flash -= DT;
  if (f.freeze > 0) f.freeze -= DT;
  if (f.sigCd > 0) f.sigCd -= DT;
  if (f.stink > 0) { f.stink -= DT; if (Math.random() < 0.12) { var hd0 = P(f, 2); game.fx.push({ x: hd0.x + rnd(-14, 14), y: hd0.y - 10, vx: rnd(-20, 20), vy: -60, t: 0, life: 0.9, color: pick(['#6a8a3a', '#4a6a2a', '#8aa84a']), puff: true }); } }
  if (f.glue > 0) { f.glue -= DT; f.reload = Math.max(f.reload, 0.05); }
  if (f.reload > 0) f.reload -= DT * (f.freeze > 0 ? 0.55 : 1);
  if (f.burst) { f.burst.t -= DT; if (f.burst.t <= 0 && !f.ko) { var bo = [0, -0.04, 0.04][3 - f.burst.n]; spawnProj(f, f.burst.a + bo, f.burst.pow, 'haw'); sfx('twang', 0.6); f.burst.n--; f.burst.t = 0.11; if (!f.burst.n) f.burst = null; } }
  var floppy = f.ko || f.rag > 0;
  for (var i = 0; i < 11; i++) {
    var p = f.pts[i], vx = (p.x - p.px) * 0.993, vy = (p.y - p.py) * 0.993;
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + BODY_G * DT * DT;
  }
  if (!floppy) {
    if (f.yank) { var step = Math.min(f.yank.left, 320 * DT); f.homeX += f.yank.dir * step; f.yank.left -= step; if (f.yank.left <= 0) f.yank = null; }
    else if (f.plat === f.spawnPlat) f.homeX += clamp(f.spawnX - f.homeX, -22 * DT, 22 * DT); // shuffle back to your spot
    var tx = f.homeX, ty = f.plat.y - (LEG + 8) * s;
    pel.x = lerp(pel.x, tx, 0.16); pel.y = lerp(pel.y, ty, 0.3); pel.px = lerp(pel.px, pel.x, 0.3); pel.py = lerp(pel.py, pel.y, 0.5);
    var lean = -0.05 * f.aim.pow;
    for (i = 1; i < 11; i++) {
      if (i >= 3 && i <= 6) continue;
      var o = POSE[i], q = f.pts[i], k = i === 1 ? 0.33 : i === 2 ? 0.26 : i === 8 || i === 10 ? 0.6 : 0.4;
      var bx = i === 8 || i === 10 ? f.homeX : pel.x, by = i === 8 || i === 10 ? ty : pel.y;
      var gx = bx + (o[0] + (i <= 2 ? lean * o[1] : 0)) * f.face * s, gy = by + o[1] * s;
      q.x += (gx - q.x) * k; q.y += (gy - q.y) * k; q.px += (q.x - q.px) * 0.1; q.py += (q.y - q.py) * 0.1;
    }
    // arms follow the aim: front hand holds the bow, back hand pulls the string
    var sh = shoulder(f), d = aimDir(f), R = 36 * s, pull = (12 + 30 * f.aim.pow) * s;
    var hand = P(f, 4), el = P(f, 3), bh = P(f, 6), be = P(f, 5);
    var hx = sh.x + d.x * R, hy = sh.y + d.y * R;
    hand.x += (hx - hand.x) * 0.55; hand.y += (hy - hand.y) * 0.55;
    el.x += (sh.x + d.x * R * 0.5 - el.x) * 0.5; el.y += (sh.y + d.y * R * 0.5 + 2 - el.y) * 0.5;
    var bhx = hx - d.x * pull, bhy = hy - d.y * pull;
    bh.x += (bhx - bh.x) * 0.55; bh.y += (bhy - bh.y) * 0.55;
    be.x += ((sh.x + bhx) / 2 - f.face * 8 * s - be.x) * 0.5; be.y += ((sh.y + bhy) / 2 + 6 * s - be.y) * 0.5;
    [3, 4, 5, 6].forEach(function (j) { var q2 = P(f, j); q2.px += (q2.x - q2.px) * 0.5; q2.py += (q2.y - q2.py) * 0.5; });
  } else if (f.rag > 0 && !f.ko) {
    f.rag -= DT;
    if (f.rag <= 0) {
      var under = platUnder(pel.x, pel.y);
      if (pel.y > STREET - 30 || !under) { knockOut(f, T('offStall')); }
      else { f.plat = under; f.homeX = clamp(pel.x, under.x0 + 22 * s, under.x1 - 22 * s); f.reload = Math.max(f.reload, 0.4); }
    }
  }
  for (var it = 0; it < 4; it++) for (var b = 0; b < BONES.length; b++) solve(f, BONES[b][0], BONES[b][1], BONES[b][2] * s);
  if (floppy) for (i = 0; i < 11; i++) collide(f.pts[i], RAD[i] * s);
  if (!f.ko && pel.y > STREET - 24 && f.plat.y < STREET - 40) knockOut(f, T('offStall'));
  if (!f.ko && f.rag <= 0) {
    if (f.homeX < f.plat.x0 + 4 || f.homeX > f.plat.x1 - 4) { f.rag = 1.6; f.yank = null; addVel(pel, Math.sign(f.homeX - (f.plat.x0 + f.plat.x1) / 2) * 200, -200); }
  }
}
function solve(f, i, j, len) {
  var a = f.pts[i], b = f.pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
  var diff = (d - len) / d, wa = 1 / MASS[i], wb = 1 / MASS[j], sm = wa + wb;
  a.x += dx * diff * wa / sm; a.y += dy * diff * wa / sm; b.x -= dx * diff * wb / sm; b.y -= dy * diff * wb / sm;
}
function collide(p, r) {
  for (var i = 0; i < game.plats.length; i++) {
    var pl = game.plats[i];
    if (p.x < pl.x0 || p.x > pl.x1) continue;
    if (p.y + r <= pl.y) continue;
    if (p.py + r <= pl.y + 10 || (p.px >= pl.x0 && p.px <= pl.x1)) { p.y = pl.y - r; p.px = p.x - (p.x - p.px) * 0.75; if (p.py > p.y) p.py = p.y + (p.py - p.y) * -0.3; }
    else p.x = p.px < pl.x0 ? pl.x0 - 1 : pl.x1 + 1; // came in from the side: bump off the wall
  }
  if (p.y + r > STREET) { p.y = STREET - r; p.px = p.x - (p.x - p.px) * 0.7; if (p.py > p.y) p.py = p.y + (p.py - p.y) * -0.3; }
  if (p.x < r) { p.x = r; p.px = p.x + (p.x - p.px) * 0.5; } else if (p.x > W - r) { p.x = W - r; p.px = p.x + (p.x - p.px) * 0.5; }
}
function knockOut(f, why) {
  if (f.ko) return;
  f.ko = true; f.hp = 0; f.rag = 0; f.burst = null; sfx('ouch'); game.lastWhy = why;
  var h = P(f, 2); pop(why || T('ko'), h.x, h.y - 40, '#ffd75e', 30);
  checkEnd();
}

// ───────────────────────── food to thread ─────────────────────────
function buildFoods(list) {
  game.foods = (list || []).map(function (k, i) { return { type: k[0], bx: k[1], by: k[2], how: k[3], ph: i * 1.7, gone: 0, x: k[1], y: k[2] }; });
  game.foods.forEach(placeFood);
}
function placeFood(fd) {
  var t = game.time;
  if (fd.how === 'f') { fd.x = fd.bx + Math.sin(t * 1.3 + fd.ph) * 6; fd.y = fd.by + Math.sin(t * 2 + fd.ph) * 9; }
  else if (fd.how === 'h') { fd.x = fd.bx + Math.sin(t * 1.6 + fd.ph) * 5; fd.y = fd.by; }
  else { fd.x = fd.bx; fd.y = fd.by; }
}
function stepFoods(dt) { game.foods.forEach(function (fd) { if (fd.gone > 0) { fd.gone -= dt; if (fd.gone <= 0) sparks(fd.bx, fd.by, '#fff3a0', 5); } placeFood(fd); }); }

// ───────────────────────── shooting ─────────────────────────
function launchState(f, a, pow, type) {
  var A = AMMO[type], sh = shoulder(f), d = { x: Math.cos(a) * f.face, y: Math.sin(a) }, v = lerp(A.v[0], A.v[1], pow);
  return { x: sh.x + d.x * 40 * f.s, y: sh.y + d.y * 40 * f.s, vx: d.x * v, vy: d.y * v };
}
function spawnProj(f, a, pow, type, vk) {
  var st = launchState(f, a, pow, type); vk = vk || 1;
  game.projs.push({ type: type, x: st.x, y: st.y, vx: st.vx * vk, vy: st.vy * vk, owner: f, t: 0, spin: rnd(0, 6), load: [] });
  return st;
}
function shoot(f, a, pow, type) {
  var st;
  if (type === 'pearl') { for (var i = 0; i < 6; i++) st = spawnProj(f, a + (i - 2.5) * 0.028 + gauss() * 0.01, pow, 'pearl', rnd(0.9, 1.04)); sfx('pearl'); }
  else if (type === 'haw') { st = spawnProj(f, a, pow, 'haw'); f.burst = { n: 2, t: 0.11, a: a, pow: pow }; sfx('twang', pow); }
  else { st = spawnProj(f, a, pow, type); sfx(type === 'arrow' ? 'twang' : 'toss', pow); }
  f.reload = RELOAD * (f.boss ? 1.2 : 1); f.aim.pow = 0; f.drawing = false; f.kdraw = false;
  addVel(P(f, 1), -st.vx * 0.05, -st.vy * 0.02);
}
function humanShoot(f) {
  if (f.aim.pow < 0.08) { f.aim.pow = 0; f.drawing = f.kdraw = false; return; }
  if (f.ko || f.rag > 0) return;
  if (f.reload > 0) { f.queued = { a: f.aim.a, pow: f.aim.pow }; f.drawing = f.kdraw = false; return; }
  fireHuman(f, f.aim.a, f.aim.pow);
}
function nextType(f) {
  if (game.mode === 'level') {
    if (game.sel === 'sig' && f.sigCd <= 0) return SIG[f.chId];
    if (game.sel === 'bonus' && game.bonus && game.bonus.n > 0) return game.bonus.type;
    return 'arrow';
  }
  if (f.next) return f.next;
  if (f.selSig && f.sigCd <= 0) return SIG[f.chId];
  return 'arrow';
}
function fireHuman(f, a, pow) {
  var type = nextType(f);
  if (game.mode === 'level') {
    if (type === SIG[f.chId] && game.sel === 'sig') { f.sigCd = SIG_CD; game.sel = 'arrow'; }
    else if (game.sel === 'bonus' && type !== 'arrow') { game.bonus.n--; if (!game.bonus.n) { game.bonus = null; game.sel = 'arrow'; } }
  } else if (f.next) f.next = null;
  else if (type !== 'arrow') { f.sigCd = SIG_CD; f.selSig = false; }
  if (f.stink > 0) { a += gauss() * 0.1; pow = clamp(pow + gauss() * 0.06, 0.1, 1); } // the smell makes your hands shake
  shoot(f, a, pow, type);
}
function projGrav(q, A) { return A.g * (1 + COMBO_G * q.load.length); }
function stepProjs(dt) {
  for (var i = game.projs.length - 1; i >= 0; i--) {
    var q = game.projs[i], A = AMMO[q.type], done = false;
    q.t += dt; q.spin += dt * 10;
    for (var sub = 0; sub < 2 && !done; sub++) {
      var h = dt / 2;
      q.vy += projGrav(q, A) * h; q.vx += game.wind * A.wf * h;
      q.x += q.vx * h; q.y += q.vy * h;
      done = projHit(q, A);
    }
    if (!done && (q.x < -60 || q.x > W + 60 || q.y > H + 40)) done = true;
    if (done) game.projs.splice(i, 1);
  }
}
function projHit(q, A) {
  // empty skewers thread any food they pass through
  if (A.skewer) for (var m = 0; m < game.foods.length; m++) {
    var fd = game.foods[m];
    if (fd.gone > 0 || q.load.length >= 6) continue;
    if (Math.hypot(fd.x - q.x, fd.y - q.y) < FOOD[fd.type].r + 4) {
      q.load.push(fd.type); fd.gone = 3.5;
      var n = q.load.length;
      sfx('combo', n);
      if (n >= 2) pop(T('combo', n), fd.x, fd.y - 26, n >= 3 ? '#ffd75e' : '#fff3a0', 22 + n * 4);
      else pop('+1', fd.x, fd.y - 22, '#fff3a0', 20);
      sparks(fd.x, fd.y, '#fff3a0', 4 + n * 2);
    }
  }
  // vendors
  for (var k = 0; k < game.f.length; k++) {
    var f = game.f[k];
    if (f.team === q.owner.team) continue;
    for (var i = 0; i < 11; i++) {
      var p = f.pts[i], r = RAD[i] * f.s + A.r;
      if (i === 3 || i === 5) continue;
      if ((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) < r * r) { hitFighter(f, i, q, A); return true; }
    }
  }
  // gift lanterns
  for (k = 0; k < game.gifts.length; k++) { var g = game.gifts[k]; if (Math.hypot(g.x - q.x, g.y - q.y) < 26 + A.r) { openGift(g, q); game.gifts.splice(k, 1); if (A.boom) explode(q); return true; } }
  // hanging lanterns swing and stop the shot
  for (k = 0; k < game.obs.length; k++) {
    var o = game.obs[k];
    if (o.type === 'lan') { var bp = lanPos(o); if (Math.hypot(bp.x - q.x, bp.y - q.y) < 20 + A.r) { o.av += q.vx * 0.004; sparks(q.x, q.y, '#ffb13b', 8); sfx('bonk'); dropBits(q); if (A.boom) explode(q); return true; } }
    else if (q.x > o.x - A.r && q.x < o.x + o.w + A.r && q.y > o.y - A.r && q.y < o.y + o.h + A.r) { stickWorld(q, A); sfx('thunk'); if (A.boom) explode(q); return true; }
  }
  // stalls, roofs, the street
  for (k = 0; k < game.plats.length; k++) { var pl = game.plats[k]; if (q.x > pl.x0 && q.x < pl.x1 && q.y > pl.y - A.r * 0.5) { stickWorld(q, A); sfx('thunk'); if (A.boom) explode(q); return true; } }
  if (q.y > STREET - A.r * 0.5) { stickWorld(q, A); sfx('thunk'); if (A.boom) explode(q); return true; }
  return false;
}
function lanPos(o) { return { x: o.x + Math.sin(o.ang) * o.len, y: o.y + Math.cos(o.ang) * o.len }; }
function spillLoad(q, dir, big) { q.load.forEach(function (t) { crumbsCols(q.x, q.y, FOOD[t].crumb, big ? 12 : 6, dir); }); }
function stickWorld(q, A) {
  if (A.stick) { game.stuck.push({ x: q.x, y: q.y, ang: Math.atan2(q.vy, q.vx), t: 0, type: q.type }); if (game.stuck.length > 40) game.stuck.shift(); }
  else if (!A.boom) dropBits(q);
  spillLoad(q, { x: -q.vx * 0.3, y: -200 }, false);
  crumbs(q.x, q.y, q.type, 5, { x: -q.vx, y: -Math.abs(q.vy) });
}
function dropBits(q) { spillLoad(q, { x: -q.vx * 0.3, y: -200 }, false); crumbs(q.x, q.y, q.type, 7, { x: -q.vx * 0.3, y: -200 }); }
function cpuSide(q) { return game.mode === 'level' && q.owner.ctrl === 'cpu'; }
function hitFighter(f, i, q, A) {
  var sp = Math.hypot(q.vx, q.vy), dir = { x: q.vx / sp, y: q.vy / sp }, head = i === 2, n = q.load.length;
  var dmg = A.dmg * (head ? A.head : 1) * (0.7 + 0.45 * Math.min(1, sp / 1100)) * (i >= 7 ? 0.75 : 1) * (cpuSide(q) ? CPU_DMG : 1) * (1 + COMBO_DMG * n);
  var kb = A.kb * (head ? 1.5 : 1) * (cpuSide(q) ? 0.8 : 1) * (1 + 0.15 * n);
  if (f.ko) { addVel(f.pts[i], dir.x * kb * 0.6, dir.y * kb * 0.6); if (A.stick) stickBody(f, i, q); spillLoad(q, dir, true); if (A.boom) explode(q); return; }
  f.hp = Math.max(0, f.hp - dmg); f.flash = 0.12; f.hits++;
  if (q.owner.ctrl === 'p1' && n > game.bestCombo) game.bestCombo = n;
  var p = f.pts[i]; addVel(p, dir.x * kb, dir.y * kb * 0.6);
  [0, 1, 2].forEach(function (j) { if (j !== i) addVel(f.pts[j], dir.x * kb * 0.35, dir.y * kb * 0.2); });
  f.homeX += dir.x * kb * (A.rag ? 0.03 : 0.008); // skewers nudge, durians shove: enough shoves and you fall off your stall
  if (A.rag) { f.rag = Math.max(f.rag, A.rag); f.pts.forEach(function (pt) { addVel(pt, dir.x * kb * 0.2, -kb * 0.25); }); }
  else if ((head && q.type === 'arrow') || n >= 3) f.rag = Math.max(f.rag, n >= 3 ? 0.6 : 0.35);
  if (A.stick) stickBody(f, i, q);
  if (A.freeze) { f.freeze = A.freeze; pop(T('frozen'), p.x, p.y - 60, '#9fe7ff', 24); sfx('freeze'); }
  if (A.stink) { f.stink = A.stink; pop(T('stinky'), p.x, p.y - 60, '#a8d86a', 26); sfx('stink'); }
  if (A.glue) { f.glue = A.glue; f.cpu && (f.cpu.plan = null); f.aim.pow = 0; pop(T('stuck'), p.x, p.y - 60, '#ffb3e0', 26); sfx('glue'); }
  if (A.yank) {
    var dirX = Math.sign(P(q.owner, 0).x - P(f, 0).x) || 1;
    f.yank = { dir: dirX, left: A.yank * (f.boss ? 0.6 : 1) * (cpuSide(q) ? 0.6 : 1) };
    f.pts.forEach(function (pt) { addVel(pt, dirX * 140, -60); });
    game.tethers.push({ a: q.owner, b: f, t: 0 }); pop(T('yank'), p.x, p.y - 60, '#ff9ad0', 26); sfx('yank');
  }
  // the threaded food bursts off the stick
  spillLoad(q, dir, true);
  crumbs(q.x, q.y, q.type, head ? 14 : 9, dir);
  game.freeze = (head ? 0.11 : 0.05) + 0.03 * n; game.shake = Math.max(game.shake, (head ? 0.45 : 0.22) + 0.12 * n);
  if (n >= 3) { pop(T('big'), 480, 150, '#ffd75e', 44); game.slowT = 0.8; game.flashT = 0.25; sfx('big'); }
  else if (head) { pop(T('headshot'), P(f, 2).x, P(f, 2).y - 46, '#ffd75e', 30); sfx('ding'); }
  pop('-' + Math.round(dmg), p.x, p.y - 30, n ? '#ffd75e' : '#fff', 22 + n * 3);
  sfx(q.type === 'durian' ? 'bonk' : 'splat');
  if (Math.random() < 0.5) sfx('ouch');
  if (A.boom) explode(q);
  if (f.hp <= 0) { f.pts.forEach(function (pt) { addVel(pt, dir.x * 300, -260); }); knockOut(f, T('ko')); }
}
function stickBody(f, i, q) {
  var p = f.pts[i], ang = Math.atan2(q.vy, q.vx);
  f.stuckOn.push({ i: i, ox: q.x - p.x - Math.cos(ang) * 10, oy: q.y - p.y - Math.sin(ang) * 10, ang: ang, type: q.type });
  if (f.stuckOn.length > 9) f.stuckOn.shift();
}
function explode(q) {
  var B = AMMO.cracker.boom;
  sparks(q.x, q.y, '#ffd75e', 22); sparks(q.x, q.y, '#e8453c', 12); crumbs(q.x, q.y, 'cracker', 12, { x: 0, y: -1 });
  game.rings.push({ x: q.x, y: q.y, r: 10, max: B.r, t: 0 }); game.shake = Math.max(game.shake, 0.6); game.freeze = Math.max(game.freeze, 0.06); sfx('boom');
  game.f.forEach(function (f) {
    if (q.owner && f.team === q.owner.team) return;
    var best = 1e9; f.pts.forEach(function (p) { best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y)); });
    if (best > B.r) return;
    var k = 1 - best / B.r * 0.6;
    f.pts.forEach(function (p) { var d = Math.hypot(p.x - q.x, p.y - q.y) || 1; if (d < B.r * 1.3) addVel(p, (p.x - q.x) / d * B.kb * k * 0.5, ((p.y - q.y) / d - 0.8) * B.kb * k * 0.5); });
    if (f.ko) return;
    var dmg = B.dmg * k; f.hp = Math.max(0, f.hp - dmg); f.flash = 0.15; f.rag = Math.max(f.rag, 0.9);
    f.homeX += Math.sign(P(f, 0).x - q.x) * 20;
    pop('-' + Math.round(dmg), P(f, 1).x, P(f, 1).y - 40, '#ffb13b', 24);
    if (f.hp <= 0) knockOut(f, T('ko'));
  });
}
function openGift(g, q) {
  sparks(g.x, g.y, '#ffd75e', 16); sfx('pickup');
  var t = pick(BONUS);
  if (game.mode === 'level') { if (q.owner.ctrl === 'cpu') return; game.bonus = game.bonus && game.bonus.type === t ? { type: t, n: game.bonus.n + 1 } : { type: t, n: 1 }; game.sel = 'bonus'; }
  else q.owner.next = t;
  pop(T('gift', T('ammo_' + t)), g.x, g.y - 30, '#9fe7ff', 24);
}

// ───────────────────────── computer players ─────────────────────────
function diff() { return game.mode === 'level' ? game.lvl / (LV.length - 1) : 0.45; }
var simFood = 0;
function simShot(f, a, pow, type, tx, ty, windK, useObs) {
  var A = AMMO[type], st = launchState(f, a, pow, type), x = st.x, y = st.y, vx = st.vx, vy = st.vy, dt = 1 / 60, best = 1e9, got = [];
  simFood = 0;
  for (var n = 0; n < 220; n++) {
    vy += A.g * (1 + COMBO_G * got.length) * dt; vx += game.wind * A.wf * windK * dt; x += vx * dt; y += vy * dt;
    if (A.skewer) for (var m = 0; m < game.foods.length; m++) { var fd = game.foods[m]; if (fd.gone <= 0 && got.indexOf(m) < 0 && Math.hypot(fd.x - x, fd.y - y) < FOOD[fd.type].r + 2) got.push(m); }
    var d = Math.hypot(x - tx, y - ty);
    if (d < best) { best = d; simFood = got.length; }
    if (d < 26) return best;
    if (useObs && blockedAt(x, y, f)) return best + 500;
    if (y > STREET || x < -40 || x > W + 40) break;
    if (d > best + 80) break;
  }
  return best;
}
function blockedAt(x, y, f) {
  for (var i = 0; i < game.obs.length; i++) { var o = game.obs[i]; if (o.type === 'lan') { var b = lanPos(o); if (Math.hypot(b.x - x, b.y - y) < 24) return true; } else if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return true; }
  for (i = 0; i < game.plats.length; i++) { var pl = game.plats[i]; if (pl === f.plat) continue; if (x > pl.x0 && x < pl.x1 && y > pl.y + 4) return true; }
  return false;
}
function planShot(f) {
  var foes = game.f.filter(function (o) { return o.team !== f.team && !o.ko; }); if (!foes.length) return null;
  var tgt = pick(foes), d = diff(), boss = f.boss;
  var headAim = Math.random() < 0.12 + 0.25 * d, tp = headAim ? P(tgt, 2) : P(tgt, 1);
  var type = 'arrow';
  if (f.next) { type = f.next; f.next = null; }
  else if ((game.mode !== 'level' || game.lvl >= 2) && f.sigCd <= 0 && Math.random() < 0.45) { type = SIG[f.chId]; f.sigCd = SIG_CD * 1.3; }
  else if (game.mode === 'level' && boss && game.lvl >= 4 && Math.random() < 0.2) type = 'durian';
  var windK = 0.35 + 0.65 * d, useObs = d > 0.25 || boss, useFood = AMMO[type].skewer && Math.random() < 0.3 + 0.35 * d;
  var bestS = 1e9, ba = -0.5, bp = 1;
  [1, 0.92, 0.84, 0.76, 0.68].forEach(function (pw) {
    for (var a = -1.4; a <= 0.6; a += 0.025) {
      var e = simShot(f, a, pw, type, tp.x, tp.y, windK, useObs) + Math.random() * 4;
      var sc = useFood && e < 30 ? e - 14 * simFood : e;
      if (sc < bestS) { bestS = sc; ba = a; bp = pw; }
    }
  });
  var sig = f.cpu.sig != null ? f.cpu.sig : 0.14 - 0.06 * d; if (f.freeze > 0) sig *= 1.6; if (f.stink > 0) sig *= 2.2;
  return { a: clamp(ba + gauss() * sig, -1.45, 0.75), pow: clamp(bp + gauss() * sig * 0.5, 0.2, 1), type: type, t: 0, a0: f.aim.a, dur: lerp(0.95, 0.6, d) * (boss ? 1.15 : 1) };
}
function stepCPU(f, dt) {
  var c = f.cpu;
  if (f.ko || f.rag > 0 || f.glue > 0) { c.plan = null; f.aim.pow = 0; return; }
  var rate = f.freeze > 0 ? 0.55 : 1;
  if (!c.plan) {
    c.t -= dt * rate;
    if (c.t <= 0) { c.plan = planShot(f); if (!c.plan) c.t = 1; }
    return;
  }
  var pl = c.plan; pl.t += dt * rate;
  var k = clamp(pl.t / pl.dur, 0, 1), e = k * k * (3 - 2 * k);
  f.aim.a = lerp(pl.a0, pl.a, e) + (f.stink > 0 ? Math.sin(game.time * 13) * 0.05 : 0); f.aim.pow = pl.pow * e;
  if (pl.t > pl.dur + 0.12) {
    shoot(f, pl.a, pl.pow, pl.type);
    var d = diff();
    var crowd = game.f.filter(function (o) { return o.team === f.team && !o.ko; }).length;
    c.t = c.reload != null ? c.reload * rnd(0.8, 1.2) : (game.mode === 'level' ? lerp(3.6, 2.5, d) : 1.8) * rnd(0.85, 1.25) * (f.boss ? 1.1 : 1) * (0.3 + 0.7 * crowd); // a crowd throws less often each
    c.plan = null;
  }
}

// ───────────────────────── match flow ─────────────────────────
function foeHp(L, d) { return Math.round(d[2] * (d[4] ? 0.9 : L.f.length > 1 ? FOE_HP * 0.75 : FOE_HP) / 5) * 5; }
function buildLevel(idx) {
  var L = LV[idx], pPlat = makePlat(150, 430, 110, 'stall');
  game.plats = [pPlat]; game.obs = []; game.f = [];
  game.f.push(makeFighter(0, 0, 'p1', SAVE.ch, pPlat, 150, { hp: PLAYER_HP }));
  L.f.forEach(function (d, n) {
    var pl = makePlat(d[0], d[1], d[4] ? 80 : 62); game.plats.push(pl);
    game.f.push(makeFighter(n + 1, 1, 'cpu', d[3], pl, d[0], { hp: foeHp(L, d), boss: !!d[4] }));
  });
  (L.o || []).forEach(addObs);
  buildFoods(L.k);
  game.wind = L.w || 0;
}
function addObs(o) {
  if (o[0] === 'lan') game.obs.push({ type: 'lan', x: o[1], y: o[2], len: o[3], ang: 0, av: 0 });
  else game.obs.push({ type: 'awn', x: o[1], y: o[2], w: o[3], h: o[4] });
}
function buildVersus(demo) {
  var a = makePlat(150, 430, 110, 'stall'), b = makePlat(810, 430, 110, 'stall'), lay = pick(VS_LAYOUTS);
  game.plats = [a, b]; game.obs = []; lay.o.forEach(addObs); buildFoods(lay.k);
  var c0 = demo ? pick(CH_ORDER) : game.picks[0], c1 = demo ? pick(CH_ORDER) : game.picks[1];
  game.f = [makeFighter(0, 0, demo ? 'cpu' : 'p1', c0, a, 150), makeFighter(1, 1, demo ? 'cpu' : 'p2', c1, b, 810)];
  game.wind = Math.random() < 0.4 ? Math.round(rnd(-90, 90)) : 0;
}
function resetFx() { game.projs = []; game.stuck = []; game.fx = []; game.texts = []; game.rings = []; game.gifts = []; game.tethers = []; game.slow = 1; game.slowT = 0; game.freeze = 0; game.giftT = rnd(6, 9); game.bestCombo = 0; bg = null; }
function levelSub(L) {
  if (L.f.some(function (d) { return d[4]; })) return T('sub_boss');
  if (L.f.length > 1) return T('sub_rivals', L.f.length);
  if (Math.abs(L.w || 0) > 90) return T('sub_windy');
  if (L.f[0][1] < 400) return T('sub_high');
  if (L.f[0][0] > 780) return T('sub_far');
  return null;
}
function startLevel(idx) {
  game.mode = 'level'; game.lvl = clamp(idx, 0, LV.length - 1); resetFx(); buildLevel(game.lvl);
  game.sel = 'arrow'; game.bonus = null;
  var L = LV[game.lvl];
  game.state = 'intro'; game.banner = { text: T('level', game.lvl + 1), sub: levelSub(L), sub2: T('goal', L.g), t: 0 };
  SAVE.plays++; save(); sfx('bell'); ADS.gameplayStart();
}
function startVersus(keepScore) {
  game.mode = 'versus'; if (!keepScore) { game.round = 1; game.wins = [0, 0]; }
  resetFx(); buildVersus(false);
  game.state = 'intro'; game.banner = { text: T('round', game.round), sub: null, t: 0 }; sfx('bell'); ADS.gameplayStart();
}
function openPick() { game.state = 'pick'; game.ready = [false, false]; if (game.mode !== 'demo') startDemo(); }
function startDemo() { game.mode = 'demo'; resetFx(); buildVersus(true); game.f.forEach(function (f) { f.cpu.t = rnd(0.5, 1.5); }); }
function teamDown(t) { var any = false, all = true; game.f.forEach(function (o) { if (o.team !== t) return; any = true; if (alive(o)) all = false; }); return any && all; }
function checkEnd() {
  if (game.state !== 'fight') return;
  var lost = teamDown(0), won = teamDown(1);
  if (!lost && !won) return;
  game.state = 'end'; game.endT = 0; game.slow = 0.3; game.slowT = 0; game.flashT = 0.3; sfx('cheer');
  game.winner = won ? 0 : 1;
}
function finishLevel() {
  if (game.mode === 'demo') { startDemo(); return; }
  ADS.gameplayStop();
  if (game.mode === 'versus') {
    game.wins[game.winner]++;
    if (game.wins[0] < 2 && game.wins[1] < 2) { game.round++; startVersus(true); return; }
    game.state = 'result'; game.endT = 0; game.result = { vs: true, winner: game.wins[0] >= 2 ? 0 : 1 }; ADS.showInterstitial('match_end'); return;
  }
  // stars: win · keep half your health · land a hit with the level's skewer goal
  var L = LV[game.lvl], won = game.winner === 0, hp = game.f[0].hp / game.f[0].maxHp;
  var crit = [won, won && hp >= 0.5, won && game.bestCombo >= L.g], stars = crit.filter(Boolean).length;
  if (won) { SAVE.stars[game.lvl] = Math.max(SAVE.stars[game.lvl] || 0, stars); SAVE.cleared = Math.max(SAVE.cleared, game.lvl + 1); save(); sfx('unlock'); }
  var newCh = CH_ORDER.filter(function (c) { return CH_UNLOCK[c] === game.lvl + 1 && won; })[0];
  game.state = 'result'; game.endT = 0; game.result = { won: won, stars: stars, crit: crit, last: game.lvl === LV.length - 1, newCh: newCh };
  game.mapSel = Math.min(SAVE.cleared, LV.length - 1);
  ADS.showInterstitial('level_end');
}
function resultPrimary() {
  var r = game.result; if (!r) return;
  if (r.vs) { startVersus(false); return; }
  if (r.won) { if (r.last) toMap(); else startLevel(game.lvl + 1); }
  else startLevel(game.lvl);
}
function toMap() { ADS.gameplayStop(); paused = false; game.banner = null; game.state = 'map'; game.mapSel = Math.min(SAVE.cleared, LV.length - 1); if (game.mode !== 'demo') startDemo(); }
function toTitle() { ADS.gameplayStop(); paused = false; game.banner = null; startDemo(); game.state = 'title'; }
function playLevelsButton() { if (SAVE.cleared === 0) startLevel(0); else toMap(); }

function stepGame(dt) {
  game.time += dt;
  if (game.state === 'intro') { game.banner.t += dt; if (game.banner.t > (game.banner.sub2 ? 2.0 : game.banner.sub ? 1.7 : 1.2)) { game.state = 'fight'; game.banner = { text: T('fight'), t: 0, short: true }; sfx('bell'); } }
  if (game.banner && game.banner.short) { game.banner.t += dt; if (game.banner.t > 0.8) game.banner = null; }
  if (game.state === 'end') { game.endT += dt; if (game.endT > 0.5) game.slow = Math.min(1, game.slow + dt); if (game.endT > 1.5) finishLevel(); }
  var cpuOn = game.state === 'fight' || (game.mode === 'demo' && (game.state === 'title' || game.state === 'map' || game.state === 'pick'));
  game.f.forEach(function (f) {
    if (f.ctrl === 'cpu') { if (cpuOn) stepCPU(f, dt); }
    else if (game.state === 'fight') stepHuman(f, dt);
  });
  game.f.forEach(stepFighter);
  for (var i = 0; i < game.f.length; i++) for (var j = i + 1; j < game.f.length; j++) pushApart(game.f[i], game.f[j]);
  game.obs.forEach(function (o) { if (o.type === 'lan') { o.av += -(1400 / o.len) * Math.sin(o.ang) * dt + game.wind * 0.0004 * dt; o.av *= 0.995; o.ang += o.av * dt; } });
  stepFoods(dt);
  stepProjs(dt);
  game.stuck.forEach(function (s) { s.t += dt; });
  for (i = game.tethers.length - 1; i >= 0; i--) { game.tethers[i].t += dt; if (game.tethers[i].t > 0.4) game.tethers.splice(i, 1); }
  // gift lanterns float across: hit one for bonus ammo
  if (game.state === 'fight' && (game.mode === 'versus' || game.lvl >= 2)) {
    game.giftT -= dt;
    if (game.giftT <= 0 && game.gifts.length < 1) { game.giftT = rnd(9, 13); var dir = Math.random() < 0.5 ? 1 : -1; game.gifts.push({ x: dir > 0 ? -30 : W + 30, y: rnd(80, 120), vx: dir * rnd(60, 85), t: 0 }); }
  }
  for (i = game.gifts.length - 1; i >= 0; i--) { var g = game.gifts[i]; g.t += dt; g.x += g.vx * dt; g.y += Math.sin(g.t * 2) * 12 * dt; if (g.x < -60 || g.x > W + 60) game.gifts.splice(i, 1); }
  if (game.mode === 'demo' && game.state !== 'end') {
    if (teamDown(0) || teamDown(1)) { game.demoT = (game.demoT || 0) + dt; if (game.demoT > 2.5) { game.demoT = 0; startDemo(); } }
  }
}
function pushApart(a, b) {
  if (a.ko || b.ko) return;
  var p = P(a, 0), q = P(b, 0), dx = q.x - p.x, d = Math.abs(dx), m = 28 * (a.s + b.s) / 2;
  if (d < m && Math.abs(q.y - p.y) < 40) { var push = (m - d) * 0.5 * (dx < 0 ? -1 : 1); a.homeX -= push * 0.5; b.homeX += push * 0.5; }
}

// ───────────────────────── input ─────────────────────────
var keys = {}, paused = false, isTouch = false, drags = {};
function k() { for (var i = 0; i < arguments.length; i++) if (keys[arguments[i]]) return 1; return 0; }
function human(slot) { for (var i = 0; i < game.f.length; i++) if (game.f[i].ctrl === slot) return game.f[i]; return null; }
function keySet(f) {
  if (game.mode === 'versus') return f.ctrl === 'p1' ? { up: ['KeyW'], down: ['KeyS'], fire: ['KeyF'] } : { up: ['ArrowUp'], down: ['ArrowDown'], fire: ['KeyL', 'Numpad0', 'Slash'] };
  return { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], fire: ['Space', 'KeyJ', 'KeyF'] };
}
function stepHuman(f, dt) {
  if (f.queued && f.reload <= 0 && !f.ko && !(f.rag > 0)) { var qd = f.queued; f.queued = null; fireHuman(f, qd.a, qd.pow); }
  var ks = keySet(f), up = k.apply(null, ks.up), dn = k.apply(null, ks.down), fire = k.apply(null, ks.fire);
  if (!f.drawing) {
    if (up) f.aim.a = clamp(f.aim.a - 1.3 * dt, -1.45, 0.75);
    if (dn) f.aim.a = clamp(f.aim.a + 1.3 * dt, -1.45, 0.75);
    if (fire) { if (!f.kdraw) { f.kdraw = true; f.aim.pow = 0.05; } f.aim.pow = Math.min(1, f.aim.pow + dt / 0.9); }
    else if (f.kdraw) { f.kdraw = false; humanShoot(f); }
  }
}
function toggleSig(f) {
  if (!f) return;
  if (game.mode === 'level') { selectAmmo(game.sel === 'sig' ? 'arrow' : 'sig'); return; }
  if (f.sigCd > 0) { sfx2('no'); return; }
  f.selSig = !f.selSig; sfx2('ui');
}
window.addEventListener('keydown', function (e) {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  keys[e.code] = true; audio();
  if (e.repeat) return;
  if ((e.code === 'Escape' || e.code === 'KeyP') && inFight()) { paused = !paused; return; }
  if (game.state === 'title') {
    if (e.code === 'Enter' || e.code === 'Space') playLevelsButton();
    else if (e.code === 'Digit2') openPick();
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') cycleChar(e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1);
    return;
  }
  if (game.state === 'pick') { pickKey(e.code); return; }
  if (game.state === 'map') {
    if (e.code === 'Enter' || e.code === 'Space') startLevel(game.mapSel);
    else if (e.code === 'Escape') toTitle();
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') game.mapSel = clamp(game.mapSel + (e.code === 'ArrowLeft' ? -1 : 1), 0, Math.min(SAVE.cleared, LV.length - 1));
    return;
  }
  if (game.state === 'result' && game.endT > 0.35) {
    if (['Space', 'Enter'].indexOf(e.code) >= 0) resultPrimary();
    else if (e.code === 'KeyR') { if (game.result.vs) startVersus(false); else startLevel(game.lvl); }
    else if (e.code === 'Escape') { if (game.result.vs) toTitle(); else toMap(); }
    return;
  }
  if (inFight() && !paused) {
    if (game.mode === 'level') {
      var n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (n >= 0) selectAmmo(['arrow', 'sig', 'bonus'][n]);
      else if (e.code === 'KeyE' || e.code === 'KeyQ') toggleSig(human('p1'));
      else if (e.code === 'KeyR') startLevel(game.lvl);
    } else if (game.mode === 'versus') {
      if (e.code === 'KeyG') toggleSig(human('p1'));
      else if (e.code === 'KeyK' || e.code === 'Numpad1') toggleSig(human('p2'));
    }
  }
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { keys = {}; });
function selectAmmo(t) {
  var me = human('p1');
  if (t === 'arrow' || (t === 'sig' && me && me.sigCd <= 0) || (t === 'bonus' && game.bonus && game.bonus.n > 0)) { game.sel = t; sfx2('ui'); } else sfx2('no');
}
function cycleChar(dir) {
  var i = CH_ORDER.indexOf(SAVE.ch);
  for (var n = 0; n < CH_ORDER.length; n++) { i = (i + dir + CH_ORDER.length) % CH_ORDER.length; if (unlocked(CH_ORDER[i])) { SAVE.ch = CH_ORDER[i]; save(); sfx2('ui'); return; } }
}
function pickKey(code) {
  var map = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] };
  if (map[code]) { var m = map[code], i = CH_ORDER.indexOf(game.picks[m[0]]); game.picks[m[0]] = CH_ORDER[(i + m[1] + 5) % 5]; game.ready[m[0]] = false; sfx2('ui'); }
  if (code === 'KeyF') { game.ready[0] = !game.ready[0]; sfx2('ui'); }
  if (code === 'KeyL') { game.ready[1] = !game.ready[1]; sfx2('ui'); }
  if (code === 'Enter') startVersus(false);
  if (code === 'Escape') toTitle();
  if (game.ready[0] && game.ready[1]) startVersus(false);
}
function inFight() { return game.state === 'fight' || game.state === 'intro' || game.state === 'end'; }
document.addEventListener('visibilitychange', function () { if (document.hidden && inFight() && game.mode !== 'demo') paused = true; });

var UI = {
  lv: { x: 250, y: 292, w: 460, h: 84 }, vs: { x: 250, y: 390, w: 460, h: 70 }, tmute: { x: 900, y: 12, w: 48, h: 40 },
  back: { x: 20, y: 474, w: 150, h: 52 }, play: { x: 790, y: 474, w: 150, h: 52 },
  next: { x: 250, y: 372, w: 220, h: 64 }, menu: { x: 490, y: 372, w: 220, h: 64 },
  pause: { x: 896, y: 480, w: 48, h: 46 }, mute: { x: 840, y: 480, w: 48, h: 46 },
  resume: { x: 380, y: 270, w: 200, h: 64 }, pmenu: { x: 400, y: 356, w: 160, h: 52 },
  pstart: { x: 380, y: 448, w: 200, h: 62 }, pback: { x: 20, y: 470, w: 130, h: 50 },
};
function ammoBox(i) { return { x: 14 + i * 80, y: 462, w: 72, h: 68 }; }
function sigBox(side) { return side ? { x: 756, y: 462, w: 72, h: 68 } : { x: 14, y: 462, w: 72, h: 68 }; }
function charBox(i) { return { x: 480 - 210 + i * 84 + 4, y: 182, w: 76, h: 76 }; }
function pickBox(side, i) { return { x: (side ? 500 : 20) + 12 + i * 84, y: 160, w: 76, h: 76 }; }
function mapNode(i) { var row = (i / 5) | 0, col = i % 5; if (row % 2) col = 4 - col; return { x: 150 + col * 165, y: 122 + row * 84 }; }
function inside(b, p) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
var cv = document.getElementById('game'), ctx = cv.getContext('2d');
var scale = 1, offX = 0, offY = 0, dpr = 1, bg = null, bgKey = null;
cv.tabIndex = 0;
function toGame(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - offX) / scale, y: (e.clientY - r.top - offY) / scale }; }
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault(); audio(); try { cv.focus({ preventScroll: true }); } catch (er) {}
  if (e.pointerType === 'touch') isTouch = true;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  var p = toGame(e);
  if (clickUI(p)) return;
  if (game.state !== 'fight' && game.state !== 'intro') return;
  if (e.button === 2) { toggleSig(human('p1')); return; }
  var f = game.mode === 'versus' ? human(p.x < W / 2 ? 'p1' : 'p2') : human('p1');
  if (!f || f.drag) return;
  f.drag = { id: e.pointerId, sx: p.x, sy: p.y, cx: p.x, cy: p.y }; drags[e.pointerId] = f;
});
cv.addEventListener('pointermove', function (e) {
  var f = drags[e.pointerId]; if (!f) return;
  var p = toGame(e), d = f.drag; d.cx = p.x; d.cy = p.y;
  var dx = d.sx - d.cx, dy = d.sy - d.cy, len = Math.hypot(dx, dy);
  if (len > 12) { f.drawing = true; f.kdraw = false; f.aim.a = clamp(Math.atan2(dy, dx * f.face), -1.45, 0.75); f.aim.pow = clamp((len - 12) / 170, 0, 1); }
});
function endPtr(e) {
  var f = drags[e.pointerId]; if (!f) return;
  delete drags[e.pointerId]; f.drag = null;
  if (f.drawing && game.state === 'fight') humanShoot(f); else { f.drawing = false; f.aim.pow = 0; }
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', function (e) { var f = drags[e.pointerId]; if (f) { f.drag = null; f.drawing = false; f.aim.pow = 0; } delete drags[e.pointerId]; });
cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
function clickUI(p) {
  if (game.state === 'title') {
    if (inside(UI.tmute, p)) { toggleMute(); return true; }
    for (var c = 0; c < CH_ORDER.length; c++) if (inside(charBox(c), p)) { if (unlocked(CH_ORDER[c])) { SAVE.ch = CH_ORDER[c]; save(); sfx2('ui'); } else sfx2('no'); return true; }
    if (inside(UI.lv, p)) { sfx2('ui'); playLevelsButton(); return true; }
    if (inside(UI.vs, p)) { sfx2('ui'); openPick(); return true; }
    return true;
  }
  if (game.state === 'pick') {
    for (var s = 0; s < 2; s++) for (c = 0; c < 5; c++) if (inside(pickBox(s, c), p)) { game.picks[s] = CH_ORDER[c]; game.ready[s] = false; sfx2('ui'); return true; }
    if (inside(UI.pstart, p)) { startVersus(false); return true; }
    if (inside(UI.pback, p)) { toTitle(); return true; }
    return true;
  }
  if (game.state === 'map') {
    if (inside(UI.back, p)) { sfx2('ui'); toTitle(); return true; }
    if (inside(UI.play, p)) { startLevel(game.mapSel); return true; }
    for (var i = 0; i < LV.length; i++) { var n = mapNode(i); if (Math.hypot(p.x - n.x, p.y - n.y) < 36) { if (i <= SAVE.cleared) { if (game.mapSel === i) startLevel(i); else { game.mapSel = i; sfx2('ui'); } } else sfx2('no'); return true; } }
    return true;
  }
  if (game.state === 'result') {
    if (game.endT < 0.35) return true;
    if (inside(UI.next, p)) { resultPrimary(); return true; }
    if (inside(UI.menu, p)) { if (game.result.vs) toTitle(); else toMap(); return true; }
    return true;
  }
  if (paused) { if (inside(UI.resume, p)) paused = false; if (inside(UI.pmenu, p)) { paused = false; if (game.mode === 'versus') toTitle(); else toMap(); } return true; }
  if (inFight()) {
    if (inside(UI.pause, p)) { paused = true; return true; }
    if (inside(UI.mute, p)) { toggleMute(); return true; }
    if (game.mode === 'level') { var slots = ['arrow', 'sig', 'bonus']; for (var j = 0; j < 3; j++) if (inside(ammoBox(j), p) && (j < 2 || game.bonus)) { selectAmmo(slots[j]); return true; } }
    if (game.mode === 'versus') { if (inside(sigBox(0), p)) { toggleSig(human('p1')); return true; } if (inside(sigBox(1), p)) { toggleSig(human('p2')); return true; } }
  }
  return false;
}

// ───────────────────────── effects ─────────────────────────
var CRUMB = { arrow: ['#e0c08a', '#c8a060'], haw: ['#e8302c', '#ff8a7a', '#fff3a0'], pearl: ['#3a2418', '#6a4430', '#e8d8c0'], tofu: ['#c88a3a', '#6a8a3a', '#e8c070'],
  cotton: ['#ffb3e0', '#ffd8f0', '#b3e0ff'], squid: ['#d86a4a', '#f0a070', '#8a3a2a'], durian: ['#7aa83a', '#d8c86a', '#f4e8a0'], cracker: ['#e8453c', '#ffd75e'], fish: ['#c8e4f8', '#9fe7ff', '#ffffff'] };
function crumbsCols(x, y, cols, n, dir) {
  dir = dir || { x: 0, y: -1 };
  for (var i = 0; i < n; i++) { var a = Math.atan2(dir.y, dir.x) + rnd(-1.2, 1.2), sp = rnd(140, 520);
    game.fx.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160, t: 0, life: rnd(0.5, 1.0), color: pick(cols), crumb: true, rot: rnd(0, 6), vr: rnd(-14, 14), sz: rnd(3, 7) }); }
}
function crumbs(x, y, kind, n, dir) { crumbsCols(x, y, CRUMB[kind] || CRUMB.arrow, n, dir); }
function sparks(x, y, color, n) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), s = rnd(120, 480); game.fx.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: rnd(0.3, 0.6), color: color, star: Math.random() < 0.4 }); } }
function pop(text, x, y, color, size) { game.texts.push({ text: text, x: clamp(x, 90, W - 90), y: Math.max(40, y), color: color, size: size || 24, t: 0 }); }
function stepFx(dt) {
  for (var i = game.fx.length - 1; i >= 0; i--) { var p = game.fx[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.puff) p.vy += 900 * dt; if (p.rot !== undefined) p.rot += p.vr * dt; if (p.t > p.life) game.fx.splice(i, 1); }
  for (i = game.texts.length - 1; i >= 0; i--) { var t = game.texts[i]; t.t += dt; t.y -= 36 * dt; if (t.t > 1.0) game.texts.splice(i, 1); }
  for (i = game.rings.length - 1; i >= 0; i--) { var r = game.rings[i]; r.t += dt; r.r = lerp(10, r.max, Math.min(1, r.t / 0.25)); if (r.t > 0.35) game.rings.splice(i, 1); }
  if (game.flashT > 0) game.flashT -= dt;
}

// ───────────────────────── audio ─────────────────────────
var AC = null, muted = false;
try { muted = localStorage.getItem('nma_muted') === '1'; } catch (e) {}
function audio() {
  if (muted) return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, d, type, vol, slide, delay) {
  var a = audio(); if (!a) return;
  var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, vol, freq, delay) {
  var a = audio(); if (!a) return;
  var len = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
  for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  var src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = freq || 1200; src.buffer = buf; g.gain.value = vol || 0.2;
  src.connect(f); f.connect(g); g.connect(a.destination); src.start(a.currentTime + (delay || 0));
}
var SFX = {
  twang: function (p) { tone(220 + p * 140, 0.22, 'triangle', 0.14, 0.6); noise(0.08, 0.1, 1800); },
  toss: function () { noise(0.18, 0.14, 700); },
  pearl: function () { for (var i = 0; i < 4; i++) tone(900 + i * 120, 0.05, 'square', 0.04, 0.6, i * 0.025); },
  combo: function (n) { var f = 520 * Math.pow(1.19, n - 1); tone(f, 0.12, 'triangle', 0.15); tone(f * 1.5, 0.14, 'sine', 0.08, 1, 0.05); },
  big: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.12, 1, i * 0.05); }); noise(0.4, 0.3, 500); },
  thunk: function () { tone(180, 0.1, 'square', 0.07, 0.5); noise(0.05, 0.15, 900); },
  splat: function () { noise(0.12, 0.32, 600); tone(130, 0.16, 'sine', 0.22, 0.5); },
  bonk: function () { tone(520, 0.4, 'triangle', 0.2, 0.96); tone(90, 0.2, 'sine', 0.25, 0.6); },
  ding: function () { tone(1320, 0.5, 'triangle', 0.16, 0.99); tone(1980, 0.4, 'sine', 0.08, 0.99, 0.04); noise(0.1, 0.3, 700); },
  freeze: function () { [1760, 2349, 2637].forEach(function (f, i) { tone(f, 0.25, 'sine', 0.06, 1, i * 0.04); }); },
  stink: function () { noise(0.5, 0.2, 200); tone(110, 0.5, 'sawtooth', 0.05, 0.8); },
  glue: function () { tone(700, 0.35, 'sine', 0.14, 0.4); noise(0.15, 0.12, 400); },
  yank: function () { tone(260, 0.25, 'sawtooth', 0.08, 3.2); noise(0.12, 0.15, 1500); },
  boom: function () { noise(0.5, 0.5, 300); tone(80, 0.4, 'sine', 0.3, 0.4); },
  ouch: function () { tone(520 + Math.random() * 200, 0.28, 'sawtooth', 0.05, 0.45); tone(260, 0.2, 'triangle', 0.07, 0.6, 0.05); },
  pickup: function () { tone(660, 0.08, 'triangle', 0.12); tone(990, 0.12, 'triangle', 0.12, 0, 0.07); },
  bell: function () { tone(880, 0.6, 'triangle', 0.12, 0.995); tone(1320, 0.5, 'sine', 0.05, 0.99); },
  cheer: function () { noise(1.0, 0.16, 1600); noise(0.8, 0.1, 800, 0.1); },
  unlock: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.25, 'triangle', 0.12, 0, i * 0.09); }); },
  ui: function () { tone(700, 0.06, 'triangle', 0.1); },
  no: function () { tone(180, 0.15, 'square', 0.06); },
};
function sfx(n, a) { if (game.mode === 'demo') return; if (SFX[n]) SFX[n](a || 0); }
function sfx2(n) { if (SFX[n]) SFX[n](0); }
function toggleMute() { muted = !muted; try { localStorage.setItem('nma_muted', muted ? '1' : '0'); } catch (e) {} }

// ───────────────────────── drawing ─────────────────────────
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  var vw = window.innerWidth, vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
  scale = Math.min(vw / W, vh / H); offX = (vw - W * scale) / 2; offY = (vh - H * scale) / 2; bg = null;
}
window.addEventListener('resize', resize);
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function grad(c, x0, y0, x1, y1, a, b) { var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function text(c, s, x, y, size, color, align, stroke) {
  c.font = '700 ' + size + 'px ' + FONT; c.textAlign = align || 'center'; c.textBaseline = 'middle';
  if (stroke !== false) { c.lineWidth = Math.max(3, size / 5); c.strokeStyle = stroke || 'rgba(30,16,50,.9)'; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = color || '#fff'; c.fillText(s, x, y);
}
function fitText(c, s, x, y, size, maxW, color, align, stroke) {
  c.font = '700 ' + size + 'px ' + FONT;
  while (size > 12 && c.measureText(s).width > maxW) { size--; c.font = '700 ' + size + 'px ' + FONT; }
  text(c, s, x, y, size, color, align, stroke);
}
function drawStar(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath();
  for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fill();
}
function drawButton(c, b, fill, dark, label, size, sub) {
  c.fillStyle = dark; rr(c, b.x, b.y + 5, b.w, b.h, 16); c.fill();
  c.fillStyle = fill; rr(c, b.x, b.y, b.w, b.h, 16); c.fill();
  c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, b.x + 6, b.y + 4, b.w - 12, b.h * 0.35, 12); c.fill();
  if (sub) { fitText(c, label, b.x + b.w / 2, b.y + b.h * 0.38, size || 28, b.w - 24, '#fff', 'center', 'rgba(60,20,10,.5)'); fitText(c, sub, b.x + b.w / 2, b.y + b.h * 0.76, 17, b.w - 24, '#fff6e0', 'center', 'rgba(60,20,10,.45)'); }
  else fitText(c, label, b.x + b.w / 2, b.y + b.h / 2 + 1, size || 28, b.w - 24, '#fff', 'center', 'rgba(60,20,10,.5)');
}
function buildBg() {
  var BR = Math.max(1, scale * dpr * 1.2), b = document.createElement('canvas'); b.width = W * BR; b.height = H * BR;
  var c = b.getContext('2d'); c.scale(BR, BR);
  c.fillStyle = grad(c, 0, 0, 0, H, '#1a1440', '#4a2f6a'); c.fillRect(0, 0, W, H);
  var seed = 7 + game.lvl * 13; function sr() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
  for (var i = 0; i < 50; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.15 + sr() * 0.5) + ')'; c.fillRect(sr() * W, sr() * 170, 2, 2); }
  c.fillStyle = 'rgba(255,240,200,.9)'; c.beginPath(); c.arc(480, 60, 22, 0, 7); c.fill();
  c.fillStyle = '#251c52'; c.beginPath(); c.arc(490, 52, 20, 0, 7); c.fill();
  for (var layer = 0; layer < 2; layer++) {
    var x = -20;
    while (x < W) {
      var bw = 60 + sr() * 80, bh = (layer ? 160 : 120) + sr() * 100, top = 360 - bh + (layer ? 40 : 0);
      c.fillStyle = layer ? '#2a2056' : '#352968'; c.fillRect(x, top, bw, 400);
      for (var wy = top + 12; wy < 470; wy += 18) for (var wx = x + 8; wx < x + bw - 10; wx += 15)
        if (sr() < 0.3) { c.fillStyle = sr() < 0.5 ? 'rgba(255,200,110,.45)' : 'rgba(255,140,120,.3)'; c.fillRect(wx, wy, 7, 9); }
      x += bw + 5;
    }
  }
  for (var s2 = 0; s2 < 2; s2++) {
    var y0 = s2 ? 32 : 18;
    c.strokeStyle = 'rgba(20,12,30,.9)'; c.lineWidth = 1.5; c.beginPath();
    for (var lx = 0; lx <= W; lx += 8) { var ly = y0 + Math.sin(lx / W * Math.PI * 4 + s2) * 8; lx ? c.lineTo(lx, ly) : c.moveTo(lx, ly); } c.stroke();
    for (lx = 30 + s2 * 50; lx < W; lx += 100) {
      ly = y0 + Math.sin(lx / W * Math.PI * 4 + s2) * 8 + 8;
      var g = c.createRadialGradient(lx, ly, 2, lx, ly, 24); g.addColorStop(0, 'rgba(255,170,80,.4)'); g.addColorStop(1, 'rgba(255,170,80,0)');
      c.fillStyle = g; c.beginPath(); c.arc(lx, ly, 24, 0, 7); c.fill();
      c.fillStyle = s2 ? '#ff9a3c' : '#e8453c'; c.beginPath(); c.ellipse(lx, ly, 7, 9, 0, 0, 7); c.fill();
    }
  }
  c.fillStyle = grad(c, 0, STREET, 0, H, '#3a3048', '#1e1828'); c.fillRect(0, STREET, W, H - STREET);
  c.fillStyle = 'rgba(255,255,255,.12)'; for (var dx = 20; dx < W; dx += 80) c.fillRect(dx, STREET + 26, 40, 4);
  for (i = 0; i < 30; i++) { var cx = sr() * W, cy = STREET - 10 + sr() * 10; c.fillStyle = 'rgba(15,8,35,.55)'; c.beginPath(); c.arc(cx, cy - 34, 11 + sr() * 4, 0, 7); c.fill(); c.fillRect(cx - 13, cy - 26, 26, 40); }
  return b;
}
function drawPlat(c, pl) {
  var w = pl.x1 - pl.x0;
  if (pl.kind === 'roof') {
    c.fillStyle = grad(c, 0, pl.y, 0, STREET, '#5a4a72', '#2a2040'); c.fillRect(pl.x0 + 6, pl.y, w - 12, STREET - pl.y);
    for (var wy = pl.y + 26; wy < STREET - 20; wy += 34) for (var wx = pl.x0 + 18; wx < pl.x1 - 30; wx += 40) { c.fillStyle = ((wx + wy) | 0) % 3 ? 'rgba(255,200,110,.55)' : 'rgba(0,0,0,.3)'; c.fillRect(wx, wy, 20, 16); }
    c.fillStyle = '#8a7a9a'; c.fillRect(pl.x0, pl.y - 4, w, 12); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(pl.x0, pl.y - 4, w, 3);
  } else {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(pl.x0 + 6, pl.y + 6, w, STREET - pl.y - 6);
    c.fillStyle = grad(c, 0, pl.y, 0, STREET, '#b97a45', '#6e4122'); c.fillRect(pl.x0, pl.y, w, STREET - pl.y);
    var cols = ['#e8453c', '#2fa36b', '#4a8ef0', '#f39c32', '#e86fa5'];
    for (var s = 0; s < Math.floor((w - 20) / 18); s++) { c.fillStyle = s % 2 ? '#fff2dc' : cols[((pl.x0 / 50) | 0) % cols.length]; c.fillRect(pl.x0 + 10 + s * 18, pl.y + 16, 18, 26); }
    c.fillStyle = '#e0a564'; c.fillRect(pl.x0 - 6, pl.y - 2, w + 12, 12); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(pl.x0 - 6, pl.y - 2, w + 12, 3);
  }
}
function drawObs(c, o) {
  if (o.type === 'awn') {
    c.fillStyle = '#5a3a22'; c.fillRect(o.x + 6, o.y + o.h, 5, STREET - o.y - o.h); c.fillRect(o.x + o.w - 11, o.y + o.h, 5, STREET - o.y - o.h);
    var n = Math.max(3, Math.round(o.w / 18)), w2 = o.w / n;
    for (var a = 0; a < n; a++) { c.fillStyle = a % 2 ? '#fff2dc' : '#e8453c'; c.beginPath(); c.moveTo(o.x + a * w2, o.y); c.lineTo(o.x + (a + 1) * w2, o.y); c.lineTo(o.x + (a + 1) * w2, o.y + o.h); c.arc(o.x + (a + 0.5) * w2, o.y + o.h, w2 / 2, 0, Math.PI); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(o.x, o.y, o.w, 4);
  } else {
    var p = lanPos(o);
    c.strokeStyle = 'rgba(30,20,20,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(p.x, p.y - 18); c.stroke();
    var g = c.createRadialGradient(p.x, p.y, 4, p.x, p.y, 46); g.addColorStop(0, 'rgba(255,170,80,.5)'); g.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 46, 0, 7); c.fill();
    c.save(); c.translate(p.x, p.y); c.rotate(-o.ang);
    c.fillStyle = '#e8453c'; c.beginPath(); c.ellipse(0, 0, 18, 21, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,20,20,.6)'; c.lineWidth = 1.5; for (var r = -10; r <= 10; r += 10) { c.beginPath(); c.ellipse(0, 0, Math.abs(r) === 10 ? 11 : 2, 21, 0, 0, 7); c.stroke(); }
    c.fillStyle = '#3a2210'; c.fillRect(-8, -24, 16, 5); c.fillRect(-8, 19, 16, 5);
    c.restore();
  }
}
// food shapes, centred on (0,0)
function drawFoodShape(c, type, s) {
  s = s || 1; c.save(); c.scale(s, s);
  if (type === 'sausage') {
    c.rotate(0.35); c.fillStyle = '#9a3a1a'; rr(c, -15, -8, 30, 16, 8); c.fill(); c.fillStyle = '#c8562a'; rr(c, -14, -7, 28, 12, 6); c.fill();
    c.strokeStyle = '#6a2410'; c.lineWidth = 2; [-6, 0, 6].forEach(function (x) { c.beginPath(); c.moveTo(x - 2, -6); c.lineTo(x + 2, 4); c.stroke(); });
    c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -10, -6, 16, 3, 2); c.fill();
  } else if (type === 'tanghulu') {
    c.fillStyle = '#c81e1e'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(-1, -1, 10, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-4, -5, 4, 2.5, -0.6, 0, 7); c.fill(); c.fillStyle = '#3a6a1a'; c.fillRect(-1, -14, 2, 4);
  } else if (type === 'fishball') {
    c.fillStyle = '#d8d0c0'; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(-1, -1, 9.5, 0, 7); c.fill();
    c.fillStyle = 'rgba(150,140,120,.5)'; [[3, 2], [-3, 4], [4, -3]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 1.2, 0, 7); c.fill(); });
  } else if (type === 'lantern') {
    c.fillStyle = '#e8453c'; c.beginPath(); c.ellipse(0, 0, 11, 13, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(120,20,20,.6)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, 5, 13, 0, 0, 7); c.stroke();
    c.fillStyle = '#ffd75e'; c.fillRect(-6, -15, 12, 4); c.fillRect(-6, 11, 12, 4);
  }
  c.restore();
}
function drawFood(c, fd) {
  if (fd.how === 'h') { c.strokeStyle = 'rgba(30,20,20,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(fd.bx, 0); c.lineTo(fd.x, fd.y - 12); c.stroke(); }
  else if (fd.how === 'p') { c.fillStyle = '#6b4426'; c.fillRect(fd.bx - 2, fd.by + 10, 4, STREET - fd.by - 10); }
  if (fd.gone > 0) { c.globalAlpha = 0.18; c.strokeStyle = '#fff'; c.setLineDash([3, 4]); c.lineWidth = 2; c.beginPath(); c.arc(fd.x, fd.y, FOOD[fd.type].r, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; return; }
  var glow = c.createRadialGradient(fd.x, fd.y, 4, fd.x, fd.y, 28); glow.addColorStop(0, 'rgba(255,240,170,.35)'); glow.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = glow; c.beginPath(); c.arc(fd.x, fd.y, 28, 0, 7); c.fill();
  c.save(); c.translate(fd.x, fd.y); drawFoodShape(c, fd.type, 1); c.restore();
}
function drawGift(c, g) {
  c.save(); c.translate(g.x, g.y);
  var li = img('pw-lantern'), glow = 0.5 + Math.sin(game.time * 6) * 0.3;
  c.strokeStyle = 'rgba(255,215,94,' + glow + ')'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 28, 0, 7); c.stroke();
  if (li) c.drawImage(li, -24, -26, 48, 48); else { c.fillStyle = '#ffd75e'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); }
  text(c, '?', 0, 2, 20, '#fff');
  c.restore();
}
// throwables, pointing right, centred near the middle
function drawAmmoShape(c, type, s, load) {
  s = s || 1; c.save(); c.scale(s, s);
  if (type === 'arrow') {
    var len = 30 + Math.max(0, (load ? load.length : 0) - 2) * 14;
    c.strokeStyle = '#d8b878'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-len, 0); c.lineTo(24, 0); c.stroke();
    c.fillStyle = '#e8d098'; c.beginPath(); c.moveTo(22, -2.5); c.lineTo(31, 0); c.lineTo(22, 2.5); c.fill();
    if (load) for (var i = 0; i < load.length; i++) { c.save(); c.translate(12 - i * 15, 0); drawFoodShape(c, load[i], 0.78); c.restore(); }
  } else if (type === 'haw') {
    c.strokeStyle = '#d8b878'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-26, 0); c.lineTo(22, 0); c.stroke();
    for (var h = 0; h < 3; h++) { c.save(); c.translate(12 - h * 12, 0); drawFoodShape(c, 'tanghulu', 0.55); c.restore(); }
  } else if (type === 'pearl') {
    c.fillStyle = '#2a1a12'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(-2, -2, 2, 0, 7); c.fill();
  } else if (type === 'tofu') {
    c.fillStyle = '#b8782a'; rr(c, -10, -9, 20, 18, 4); c.fill(); c.fillStyle = '#d8a050'; rr(c, -8, -7, 16, 6, 3); c.fill();
    c.fillStyle = 'rgba(90,40,10,.6)'; [[-4, 3], [3, 4], [0, -2]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 1.5, 0, 7); c.fill(); });
    c.strokeStyle = 'rgba(120,170,60,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -11); c.quadraticCurveTo(-2, -18, -6, -24); c.moveTo(4, -11); c.quadraticCurveTo(8, -18, 4, -24); c.stroke();
  } else if (type === 'cotton') {
    c.strokeStyle = '#e8d8b0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-6, 0); c.stroke();
    [[2, 0, 11, '#ffb3e0'], [-3, -6, 7, '#ffd0ec'], [8, -5, 7, '#ffc8e8'], [6, 6, 7, '#ffd8f0'], [-2, 6, 6, '#b3e0ff']].forEach(function (b) { c.fillStyle = b[3]; c.beginPath(); c.arc(b[0], b[1], b[2], 0, 7); c.fill(); });
  } else if (type === 'squid') {
    c.fillStyle = '#c8603a'; c.beginPath(); c.moveTo(16, 0); c.quadraticCurveTo(6, -11, -6, -8); c.lineTo(-6, 8); c.quadraticCurveTo(6, 11, 16, 0); c.fill();
    c.strokeStyle = '#a84a2a'; c.lineWidth = 3; c.lineCap = 'round';
    for (var t = -2; t <= 2; t++) { c.beginPath(); c.moveTo(-6, t * 3); c.quadraticCurveTo(-14, t * 4 + Math.sin(game.time * 20 + t) * 3, -22, t * 5); c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(6, -3, 2.5, 0, 7); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(6.5, -3, 1.2, 0, 7); c.fill();
  } else if (type === 'durian') {
    c.fillStyle = '#7aa83a'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.fillStyle = '#4f7a1e';
    for (var i2 = 0; i2 < 10; i2++) { var a = i2 * 0.63; c.beginPath(); c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(Math.cos(a + 0.2) * 17, Math.sin(a + 0.2) * 17); c.lineTo(Math.cos(a + 0.4) * 10, Math.sin(a + 0.4) * 10); c.fill(); }
  } else if (type === 'cracker') {
    c.strokeStyle = '#e0c08a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-24, 0); c.lineTo(4, 0); c.stroke();
    c.fillStyle = '#e8453c'; rr(c, 2, -6, 20, 12, 3); c.fill(); c.fillStyle = '#ffd75e'; c.fillRect(6, -6, 3, 12); c.fillRect(14, -6, 3, 12);
    c.fillStyle = Math.sin(game.time * 40) > 0 ? '#fff' : '#ffd75e'; c.beginPath(); c.arc(24, 0, 3, 0, 7); c.fill();
  } else if (type === 'fish') {
    c.fillStyle = '#7fa8c8'; c.beginPath(); c.ellipse(4, 0, 18, 8, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-12, 0); c.lineTo(-22, -8); c.lineTo(-22, 8); c.fill();
    c.fillStyle = '#c8e4f8'; c.beginPath(); c.ellipse(5, 3, 13, 3.5, 0, 0, 7); c.fill(); c.fillStyle = '#1a2a3a'; c.beginPath(); c.arc(16, -2, 2, 0, 7); c.fill();
  }
  c.restore();
}
function limb(c, a, b, cc, width, color) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); if (cc) c.lineTo(cc.x, cc.y); c.stroke();
}
function colOf(f) { return f.ctrl === 'p1' ? '#ff4d3d' : f.ctrl === 'p2' ? '#2f86ff' : game.mode === 'demo' ? (f.team ? '#2f86ff' : '#ff4d3d') : '#9a5bff'; }
function tagOf(f) { return f.ctrl === 'p1' ? (game.mode === 'versus' ? T('p1') : T('you')) : f.ctrl === 'p2' ? T('p2') : f.boss ? T('boss') : T('cpu'); }
function drawFighter(c, f) {
  var pel = P(f, 0), ch = P(f, 1), hd = P(f, 2), C = f.ch, fa = f.face, s = f.s, live = game.state !== 'title' && game.state !== 'map' && game.state !== 'pick';
  var tc = colOf(f), OL = live && !f.ko ? tc : '#1a1030';
  if (!f.ko && live) { c.strokeStyle = tc; c.lineWidth = 4; c.beginPath(); c.ellipse(f.homeX, f.plat.y + 2, 30 * s, 7, 0, 0, 7); c.stroke(); }
  [[ch, P(f, 5), P(f, 6), 15], [pel, P(f, 9), P(f, 10), 18], [pel, P(f, 7), P(f, 8), 18], [pel, ch, null, 44], [ch, P(f, 3), P(f, 4), 15]].forEach(function (L) { limb(c, L[0], L[1], L[2], L[3] * s, OL); });
  c.fillStyle = OL; c.beginPath(); c.arc(hd.x, hd.y, 25 * s, 0, 7); c.fill();
  limb(c, ch, P(f, 5), P(f, 6), 11 * s, C.shirt2);
  c.fillStyle = C.skin; c.beginPath(); c.arc(P(f, 6).x, P(f, 6).y, 6.5 * s, 0, 7); c.fill();
  limb(c, pel, P(f, 9), P(f, 10), 13 * s, C.pants); limb(c, pel, P(f, 7), P(f, 8), 13 * s, C.pants);
  [8, 10].forEach(function (i) { var q = P(f, i); c.fillStyle = '#f4f0ea'; c.beginPath(); c.ellipse(q.x + fa * 3, q.y + 2, 9 * s, 5.5 * s, 0, 0, 7); c.fill(); });
  limb(c, pel, ch, null, 38 * s, f.freeze > 0 ? '#9fd8f0' : C.shirt);
  var ang = Math.atan2(ch.y - pel.y, ch.x - pel.x);
  c.save(); c.translate((pel.x + ch.x) / 2, (pel.y + ch.y) / 2); c.rotate(ang + Math.PI / 2); c.scale(s, s);
  c.fillStyle = C.apron; rr(c, -11, -6, 22, 26, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-11, -6, 22, 3);
  c.restore();
  f.stuckOn.forEach(function (st) { var p = f.pts[st.i]; c.save(); c.translate(p.x + st.ox, p.y + st.oy); c.rotate(st.ang); c.translate(-14, 0); drawAmmoShape(c, st.type === 'haw' ? 'haw' : 'arrow', 0.8); c.restore(); });
  var hang = Math.atan2(hd.y - ch.y, hd.x - ch.x) + Math.PI / 2;
  var won = (game.state === 'result' || game.state === 'end') && game.winner === f.team;
  var im = img(won && C.win ? C.win : (f.rag > 0 || f.ko || f.flash > 0 || f.stink > 0) ? C.sad : C.head);
  c.save(); c.translate(hd.x, hd.y); c.rotate(hang); c.scale(fa * s, s);
  if (f.boss) { c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(-14, -30); c.lineTo(-14, -42); c.lineTo(-7, -35); c.lineTo(0, -46); c.lineTo(7, -35); c.lineTo(14, -42); c.lineTo(14, -30); c.fill(); }
  if (im) { var sc = 50 / im.width; c.drawImage(im, -im.width * sc / 2, -im.height * sc * 0.62, im.width * sc, im.height * sc); }
  else { c.fillStyle = C.skin; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); }
  if (f.flash > 0) { c.globalAlpha = 0.5; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.globalAlpha = 1; }
  if (f.freeze > 0) { c.globalAlpha = 0.35; c.fillStyle = '#9fe7ff'; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.globalAlpha = 1; }
  if (f.stink > 0) { c.globalAlpha = 0.3; c.fillStyle = '#6a9a2a'; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.globalAlpha = 1; }
  c.restore();
  if (f.rag > 0 || f.ko) for (var i = 0; i < 3; i++) { var a = game.time * 6 + i * 2.1; drawStar(c, hd.x + Math.cos(a) * 22 * s, hd.y - 26 * s + Math.sin(a) * 6, 5, '#ffd75e'); }
  limb(c, ch, P(f, 3), P(f, 4), 11 * s, f.freeze > 0 ? '#9fd8f0' : C.shirt);
  drawBow(c, f);
  c.fillStyle = C.skin; c.beginPath(); c.arc(P(f, 4).x, P(f, 4).y, 7 * s, 0, 7); c.fill();
  if (f.glue > 0) { // cotton candy goo over the arms and chest
    c.globalAlpha = 0.85; [[ch.x, ch.y, 24], [P(f, 4).x, P(f, 4).y, 15], [P(f, 6).x, P(f, 6).y, 13], [(ch.x + P(f, 4).x) / 2, (ch.y + P(f, 4).y) / 2, 14]].forEach(function (b, j) { c.fillStyle = j % 2 ? '#ffd0ec' : '#ffb3e0'; c.beginPath(); c.arc(b[0] + Math.sin(game.time * 3 + j) * 2, b[1], b[2] * s, 0, 7); c.fill(); }); c.globalAlpha = 1;
  }
  if (!f.ko && live) {
    var ty = Math.min(hd.y, ch.y) - 50 * s, tag = tagOf(f), hum = f.ctrl !== 'cpu', sz = hum ? 17 : 14;
    c.font = '700 ' + sz + 'px ' + FONT; var tw = c.measureText(tag).width + 16;
    c.fillStyle = tc; rr(c, hd.x - tw / 2, ty - 22, tw, 22, 11); c.fill(); text(c, tag, hd.x, ty - 11, sz, '#fff', 'center', false);
    var bw = 54 * s; c.fillStyle = 'rgba(20,10,40,.8)'; rr(c, hd.x - bw / 2 - 2, ty + 3, bw + 4, 9, 4); c.fill();
    c.fillStyle = f.hp / f.maxHp > 0.35 ? '#5fd35f' : '#ff5a4a'; rr(c, hd.x - bw / 2, ty + 5, bw * f.hp / f.maxHp, 5, 2); c.fill();
  }
}
function loadedType(f) {
  if (f.cpu) return f.cpu.plan ? f.cpu.plan.type : 'arrow';
  return nextType(f);
}
function drawBow(c, f) {
  if (f.ko) return;
  var hand = P(f, 4), bh = P(f, 6), d = aimDir(f), s = f.s, nx = -d.y, ny = d.x, R = 28 * s;
  var t1 = { x: hand.x + nx * R - d.x * 8 * s, y: hand.y + ny * R - d.y * 8 * s }, t2 = { x: hand.x - nx * R - d.x * 8 * s, y: hand.y - ny * R - d.y * 8 * s };
  c.strokeStyle = '#7a4a22'; c.lineWidth = 5 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(t1.x, t1.y); c.quadraticCurveTo(hand.x + d.x * 14 * s, hand.y + d.y * 14 * s, t2.x, t2.y); c.stroke();
  var ready = f.aim.pow > 0.02 || f.reload <= 0;
  var sx = ready ? bh.x : (t1.x + t2.x) / 2, sy = ready ? bh.y : (t1.y + t2.y) / 2;
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(t1.x, t1.y); c.lineTo(sx, sy); c.lineTo(t2.x, t2.y); c.stroke();
  if (ready) { c.save(); c.translate(sx + d.x * 24 * s, sy + d.y * 24 * s); c.rotate(Math.atan2(d.y, d.x)); drawAmmoShape(c, loadedType(f), s * 0.9); c.restore(); }
}
function drawAimGuide(c, f) {
  if (f.ko || f.aim.pow < 0.04 || f.ctrl === 'cpu') return;
  var type = nextType(f), A = AMMO[type], a = f.aim.a + (f.stink > 0 ? Math.sin(game.time * 13) * 0.07 : 0);
  var st = launchState(f, a, f.aim.pow, type), x = st.x, y = st.y, vx = st.vx, vy = st.vy, dt = 1 / 60;
  // only the first part of the flight is shown: you still have to judge the rest
  for (var n = 0; n < 22; n++) {
    vy += A.g * dt; vx += game.wind * A.wf * dt; x += vx * dt; y += vy * dt;
    if (n % 2) continue;
    c.globalAlpha = 1 - n / 24; c.fillStyle = f.stink > 0 ? '#b8e07a' : '#fff'; c.beginPath(); c.arc(x, y, 4.5 - n * 0.12, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  if (f.drag) {
    var d = f.drag; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(d.sx, d.sy); c.lineTo(d.cx, d.cy); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(d.sx, d.sy, 8, 0, 7); c.fill();
  }
  var pel = P(f, 0), bx = pel.x - 34, by = pel.y + 50;
  c.fillStyle = 'rgba(20,10,40,.8)'; rr(c, bx, by, 68, 10, 5); c.fill();
  c.fillStyle = f.aim.pow > 0.9 ? '#ffd75e' : '#ff7a3a'; rr(c, bx + 2, by + 2, 64 * f.aim.pow, 6, 3); c.fill();
}
function drawProj(c, q) {
  c.save(); c.translate(q.x, q.y);
  if (q.type === 'durian' || q.type === 'fish' || q.type === 'tofu' || q.type === 'pearl') c.rotate(q.spin * (q.type === 'fish' ? 1.3 : 1)); else c.rotate(Math.atan2(q.vy, q.vx));
  drawAmmoShape(c, q.type, q.owner && q.owner.boss ? 1.15 : 1, q.load);
  c.restore();
  if (q.load.length >= 2) { c.globalAlpha = 0.9; text(c, 'x' + q.load.length, q.x, q.y - 24, 16 + q.load.length * 2, '#ffd75e', 'center', '#4a1a3a'); c.globalAlpha = 1; }
}
function drawSlot(c, b, type, on, label, cd, max, keyHint) {
  c.fillStyle = on ? 'rgba(255,215,94,.92)' : 'rgba(20,10,40,.78)'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill();
  c.globalAlpha = cd > 0 ? 0.4 : 1;
  c.save(); c.translate(b.x + b.w / 2, b.y + 28); if (type === 'arrow' || type === 'haw' || type === 'cotton' || type === 'cracker') c.rotate(-0.5); drawAmmoShape(c, type, 0.9); c.restore();
  c.globalAlpha = 1;
  if (cd > 0) { c.strokeStyle = '#ffd75e'; c.lineWidth = 4; c.beginPath(); c.arc(b.x + b.w / 2, b.y + 28, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cd / max)); c.stroke(); text(c, String(Math.ceil(cd)), b.x + b.w / 2, b.y + 28, 18, '#fff'); }
  fitText(c, label, b.x + b.w / 2, b.y + 56, 14, b.w - 8, on ? '#3a1a10' : '#fff', 'center', false);
  if (keyHint && !isTouch) text(c, keyHint, b.x + 10, b.y + 12, 12, on ? '#3a1a10' : '#cfc8e8', 'center', false);
}
function drawWind(c) {
  var w = game.wind, x = 480, y = 70;
  c.fillStyle = 'rgba(20,10,40,.7)'; rr(c, x - 86, y - 15, 172, 30, 15); c.fill();
  if (!w) { text(c, T('calm'), x, y, 16, '#cfc8e8'); return; }
  var n = Math.min(3, Math.ceil(Math.abs(w) / 60)), dir = w > 0 ? 1 : -1;
  text(c, T('wind'), x - 40, y, 16, '#cfe8ff');
  for (var i = 0; i < n; i++) { var ax = x + 6 + i * 22 + ((game.time * 30) % 6) * dir; c.fillStyle = '#9fe7ff'; c.beginPath(); c.moveTo(ax + 9 * dir, y); c.lineTo(ax - 7 * dir, y - 8); c.lineTo(ax - 7 * dir, y + 8); c.fill(); }
}
function drawHud(c) {
  if (game.state === 'title' || game.state === 'map' || game.state === 'pick') return;
  var lbl = game.mode === 'level' ? T('level', game.lvl + 1) : T('round', game.round);
  text(c, lbl, 480, 32, 28, '#fff');
  drawWind(c);
  if (game.mode === 'versus') text(c, game.wins[0] + ' : ' + game.wins[1], 480, 106, 22, '#ffd75e');
  var hs = game.f.filter(function (f) { return f.ctrl !== 'cpu'; });
  hs.forEach(function (f, n) {
    var x = n ? W - 320 : 20, col = colOf(f);
    c.fillStyle = 'rgba(20,10,40,.8)'; rr(c, x, 14, 300, 30, 12); c.fill();
    c.fillStyle = col; rr(c, x + 4, 18, 292 * f.hp / f.maxHp, 22, 9); c.fill();
    text(c, tagOf(f) + ' · ' + T('name_' + f.chId) + '  ' + Math.ceil(f.hp), n ? x + 290 : x + 10, 29, 16, '#fff', n ? 'right' : 'left');
  });
  if (game.mode === 'level') {
    var L = LV[game.lvl], ok = game.bestCombo >= L.g;
    c.fillStyle = 'rgba(20,10,40,.7)'; rr(c, 20, 50, 250, 26, 13); c.fill();
    fitText(c, (ok ? '✓ ' : '★ ') + T('goal', L.g), 30, 63, 15, 232, ok ? '#7dff8a' : '#ffd75e', 'left', false);
    var foes = game.f.filter(function (f) { return f.team === 1; }), left = foes.filter(alive).length;
    var x0 = W - 20 - foes.length * 46;
    foes.forEach(function (f, i) { var x = x0 + i * 46 + 20; c.globalAlpha = f.ko ? 0.35 : 1; var im = img(f.ch.head); c.fillStyle = f.boss ? '#ffd75e' : '#9a5bff'; c.beginPath(); c.arc(x, 30, 19, 0, 7); c.fill(); if (im) { var sc = 34 / im.width; c.save(); c.beginPath(); c.arc(x, 30, 16, 0, 7); c.clip(); c.drawImage(im, x - im.width * sc / 2, 30 - im.height * sc * 0.55, im.width * sc, im.height * sc); c.restore(); } c.globalAlpha = 1; if (f.ko) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 12, 18); c.lineTo(x + 12, 42); c.stroke(); } });
    if (left > 1) text(c, '×' + left, x0 - 8, 30, 18, '#fff', 'right');
    var me = human('p1');
    if (me) {
      drawSlot(c, ammoBox(0), 'arrow', game.sel === 'arrow', T('ammo_arrow') + ' ∞', 0, 1, '1');
      drawSlot(c, ammoBox(1), SIG[me.chId], game.sel === 'sig', T('sig_' + SIG[me.chId]), me.sigCd, SIG_CD, '2');
      if (game.bonus) drawSlot(c, ammoBox(2), game.bonus.type, game.sel === 'bonus', T('ammo_' + game.bonus.type) + ' ×' + game.bonus.n, 0, 1, '3');
    }
  } else if (game.mode === 'versus') {
    [human('p1'), human('p2')].forEach(function (f, side) { if (!f) return; var t = f.next || SIG[f.chId]; drawSlot(c, sigBox(side), t, f.selSig || !!f.next, f.next ? T('ammo_' + f.next) : T('sig_' + SIG[f.chId]), f.next ? 0 : f.sigCd, SIG_CD, side ? 'K' : 'G'); });
  }
  drawMini(c, UI.mute, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 10, y - 5); c.lineTo(x - 4, y - 5); c.lineTo(x + 4, y - 11); c.lineTo(x + 4, y + 11); c.lineTo(x - 4, y + 5); c.lineTo(x - 10, y + 5); c.fill(); if (muted) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 12, y - 12); c.lineTo(x + 12, y + 12); c.stroke(); } });
  drawMini(c, UI.pause, function (x, y) { c.fillStyle = '#fff'; c.fillRect(x - 8, y - 10, 6, 20); c.fillRect(x + 2, y - 10, 6, 20); });
  var first = game.mode === 'level' && game.lvl === 0 && SAVE.cleared === 0, hum = human('p1');
  if (first && game.state === 'fight' && !game.banner && hum && hum.aim.pow < 0.05 && game.projs.length === 0) {
    var t = game.time % 2, hx = 240 - t * 60, hy = 300 + t * 40;
    text(c, T('howTo'), 480, 140, 28, '#ffd75e');
    text(c, T('howTo2'), 480, 176, 20, '#fff');
    if (!isTouch) text(c, T('howToKeys'), 480, 206, 15, '#e8e0ff');
    c.globalAlpha = 0.85; c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 14, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(240, 300); c.lineTo(hx, hy); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  if (game.mode === 'versus' && game.state === 'intro' && game.round === 1) {
    text(c, T('keysP1'), 250, 440, 15, '#ffb3a8'); text(c, T('keysP2'), 710, 440, 15, '#a8c8ff');
  }
}
function drawMini(c, b, fn) { c.fillStyle = 'rgba(20,10,40,.7)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill(); fn(b.x + b.w / 2, b.y + b.h / 2); }
function drawBanner(c) {
  var b = game.banner; if (!b) return;
  var k = Math.min(1, b.t / 0.2), s = b.short ? 1 + (1 - k) * 0.6 : 1;
  c.save(); c.translate(480, 200); c.scale(s, s); c.globalAlpha = b.short ? Math.max(0, 1 - Math.max(0, b.t - 0.5) / 0.3) : k;
  text(c, b.text, 0, 0, b.short ? 80 : 64, b.short ? '#ffd75e' : '#fff', 'center', '#4a1a3a');
  var yy = 62;
  if (b.sub) { c.fillStyle = 'rgba(25,14,48,.85)'; rr(c, -220, 40, 440, 44, 22); c.fill(); fitText(c, b.sub, 0, 62, 28, 420, '#9fe7ff'); yy = 112; }
  if (b.sub2) { c.fillStyle = 'rgba(60,30,10,.85)'; rr(c, -240, yy - 20, 480, 40, 20); c.fill(); c.save(); c.translate(-205, yy); c.rotate(-0.4); drawAmmoShape(c, 'arrow', 0.7, ['sausage', 'fishball']); c.restore(); fitText(c, b.sub2, 18, yy, 22, 400, '#ffd75e'); }
  c.restore(); c.globalAlpha = 1;
}
function drawPortrait(c, b, ch, sel, locked, col) {
  c.fillStyle = sel ? (col || '#ffd75e') : 'rgba(20,10,40,.75)'; rr(c, b.x, b.y, b.w, b.h, 14); c.fill();
  if (sel) { c.strokeStyle = '#fff'; c.lineWidth = 3; rr(c, b.x, b.y, b.w, b.h, 14); c.stroke(); }
  var im = img(CHARS[ch].head);
  c.globalAlpha = locked ? 0.3 : 1;
  if (im) { var sc = 58 / im.width; c.save(); rr(c, b.x + 3, b.y + 3, b.w - 6, b.h - 6, 12); c.clip(); c.drawImage(im, b.x + b.w / 2 - im.width * sc / 2, b.y + 8, im.width * sc, im.height * sc); c.restore(); }
  c.globalAlpha = 1;
  c.save(); c.translate(b.x + b.w - 16, b.y + b.h - 14); c.rotate(-0.5); drawAmmoShape(c, SIG[ch], 0.5); c.restore();
  if (locked) { c.fillStyle = 'rgba(10,5,25,.55)'; rr(c, b.x, b.y, b.w, b.h, 14); c.fill(); c.fillStyle = '#cfc8e8'; rr(c, b.x + b.w / 2 - 9, b.y + 26, 18, 14, 3); c.fill(); c.strokeStyle = '#cfc8e8'; c.lineWidth = 3; c.beginPath(); c.arc(b.x + b.w / 2, b.y + 26, 6, Math.PI, 0); c.stroke(); fitText(c, T('unlockAt', CH_UNLOCK[ch]), b.x + b.w / 2, b.y + 58, 13, b.w - 6, '#fff', 'center', false); }
}
function drawTitle(c) {
  c.fillStyle = 'rgba(14,8,32,.55)'; c.fillRect(0, 0, W, H);
  var bob = Math.sin(game.time * 2) * 4;
  c.save(); c.translate(480, 82 + bob); c.rotate(-0.03); text(c, T('title'), 0, 0, 66, '#ffd75e', 'center', '#4a1a3a'); c.restore();
  text(c, T('tagline'), 480, 140, 22, '#fff');
  c.save(); c.translate(200, 132); c.rotate(-0.35); drawAmmoShape(c, 'arrow', 1.3, ['tanghulu', 'sausage', 'fishball']); c.restore();
  c.save(); c.translate(760, 132); c.rotate(Math.PI + 0.35); drawAmmoShape(c, 'arrow', 1.3, ['lantern', 'fishball']); c.restore();
  CH_ORDER.forEach(function (ch, i) { drawPortrait(c, charBox(i), ch, SAVE.ch === ch, !unlocked(ch)); });
  text(c, T('name_' + SAVE.ch) + ' · ' + T('sig_' + SIG[SAVE.ch]) + ': ' + T('sigd_' + SIG[SAVE.ch]), 480, 274, 16, '#fff3c0');
  var nStars = SAVE.stars.reduce(function (a, b) { return a + (b || 0); }, 0);
  drawButton(c, UI.lv, '#ff7a3a', '#a8401a', T('onePlayer') + ' · ' + T('streetLevels'), 30, T('levelOf', Math.min(SAVE.cleared + 1, LV.length), LV.length) + '   ★ ' + T('bestStars', nStars, LV.length * 3));
  drawButton(c, UI.vs, '#2f86ff', '#1a4aa8', T('twoPlayers') + ' · ' + T('versus'), 28, T('sameScreen'));
  drawMini(c, UI.tmute, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 10, y - 5); c.lineTo(x - 4, y - 5); c.lineTo(x + 4, y - 11); c.lineTo(x + 4, y + 11); c.lineTo(x - 4, y + 5); c.lineTo(x - 10, y + 5); c.fill(); if (muted) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 12, y - 12); c.lineTo(x + 12, y + 12); c.stroke(); } });
  text(c, T('howTo2'), 480, 494, 17, 'rgba(255,255,255,.9)');
  if (!isTouch) text(c, T('tapToStart'), 480, 520, 14, 'rgba(255,255,255,.6)');
}
function drawPick(c) {
  c.fillStyle = 'rgba(14,8,32,.8)'; c.fillRect(0, 0, W, H);
  text(c, T('pickTitle'), 480, 44, 40, '#ffd75e');
  for (var s = 0; s < 2; s++) {
    var x0 = s ? 500 : 20, col = s ? '#2f86ff' : '#ff4d3d';
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, x0, 92, 440, 340, 20); c.fill();
    text(c, s ? T('p2') : T('p1'), x0 + 220, 124, 30, col);
    CH_ORDER.forEach(function (ch, i) { drawPortrait(c, pickBox(s, i), ch, game.picks[s] === ch, false, col); });
    var pk = game.picks[s];
    text(c, T('name_' + pk), x0 + 220, 272, 26, '#fff');
    c.save(); c.translate(x0 + 120, 316); c.rotate(-0.4); drawAmmoShape(c, SIG[pk], 1.2); c.restore();
    fitText(c, T('sig_' + SIG[pk]), x0 + 250, 306, 22, 260, '#ffd75e');
    fitText(c, T('sigd_' + SIG[pk]), x0 + 250, 334, 16, 260, '#e8e0ff');
    if (game.ready[s]) text(c, T('ready'), x0 + 220, 380, 28, '#7dff8a');
    else if (!isTouch) text(c, s ? T('pickKeysP2') : T('pickKeysP1'), x0 + 220, 380, 16, '#cfc8e8');
  }
  drawButton(c, UI.pstart, '#ff7a3a', '#a8401a', T('start'), 28);
  drawButton(c, UI.pback, '#6a5a9a', '#3a2a6a', T('back'), 22);
}
function drawMap(c) {
  c.fillStyle = 'rgba(14,8,32,.8)'; c.fillRect(0, 0, W, H);
  text(c, T('map'), 480, 32, 34, '#ffd75e');
  text(c, T('mapSub'), 480, 64, 15, '#e8e0ff');
  c.strokeStyle = 'rgba(255,215,94,.35)'; c.lineWidth = 8; c.lineCap = 'round'; c.setLineDash([2, 16]); c.beginPath();
  for (var i = 0; i < LV.length; i++) { var n = mapNode(i); i ? c.lineTo(n.x, n.y) : c.moveTo(n.x, n.y); }
  c.stroke(); c.setLineDash([]);
  for (i = 0; i < LV.length; i++) {
    n = mapNode(i);
    var boss = LV[i].f.some(function (d) { return d[4]; }), open = i <= SAVE.cleared, cur = i === game.mapSel, r = boss ? 31 : 26;
    if (cur) { c.strokeStyle = 'rgba(255,215,94,' + (0.5 + Math.sin(game.time * 5) * 0.4) + ')'; c.lineWidth = 5; c.beginPath(); c.arc(n.x, n.y, r + 7, 0, 7); c.stroke(); }
    c.fillStyle = !open ? '#3a3350' : boss ? '#e8453c' : '#ff7a3a'; c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(n.x, n.y - r * 0.3, r * 0.6, Math.PI, 0); c.fill();
    if (boss) { c.fillStyle = open ? '#ffd75e' : '#6a6280'; c.beginPath(); c.moveTo(n.x - 14, n.y - r + 2); c.lineTo(n.x - 14, n.y - r - 12); c.lineTo(n.x - 7, n.y - r - 5); c.lineTo(n.x, n.y - r - 16); c.lineTo(n.x + 7, n.y - r - 5); c.lineTo(n.x + 14, n.y - r - 12); c.lineTo(n.x + 14, n.y - r + 2); c.fill(); }
    text(c, String(i + 1), n.x, n.y + 1, boss ? 24 : 21, open ? '#fff' : '#8a82a0');
    var st = SAVE.stars[i] || 0;
    if (i < SAVE.cleared) for (var k2 = 0; k2 < 3; k2++) drawStar(c, n.x - 16 + k2 * 16, n.y + r + 7, 7, k2 < st ? '#ffd75e' : 'rgba(255,255,255,.25)');
  }
  // card for the selected level: rivals and the skewer goal
  var sel = game.mapSel, L = LV[sel], card = { x: 186, y: 468, w: 588, h: 62 };
  c.fillStyle = 'rgba(40,24,70,.95)'; rr(c, card.x, card.y, card.w, card.h, 16); c.fill(); c.strokeStyle = 'rgba(255,215,94,.6)'; c.lineWidth = 2; rr(c, card.x, card.y, card.w, card.h, 16); c.stroke();
  var bossL = L.f.some(function (d) { return d[4]; });
  fitText(c, T('level', sel + 1) + ' · ' + (bossL ? T('sub_boss') : T('rivals', L.f.length)) + ((L.w || 0) ? ' · ' + T('wind') : ''), card.x + 20, card.y + 20, 18, 380, '#fff', 'left', false);
  c.save(); c.translate(card.x + 36, card.y + 44); c.rotate(-0.25); drawAmmoShape(c, 'arrow', 0.55, ['sausage', 'tanghulu']); c.restore();
  fitText(c, T('goal', L.g), card.x + 66, card.y + 45, 16, 330, '#ffd75e', 'left', false);
  for (var k3 = 0; k3 < 3; k3++) drawStar(c, card.x + card.w - 76 + k3 * 26, card.y + 31, 11, k3 < (SAVE.stars[sel] || 0) ? '#ffd75e' : 'rgba(255,255,255,.25)');
  drawButton(c, UI.back, '#6a5a9a', '#3a2a6a', T('back'), 22);
  drawButton(c, UI.play, '#ff7a3a', '#a8401a', T('play') + ' ' + (sel + 1), 24);
}
function drawResult(c) {
  var r = game.result; if (!r) return;
  var k = Math.min(1, game.endT / 0.3);
  c.fillStyle = 'rgba(14,8,32,' + (0.62 * k) + ')'; c.fillRect(0, 0, W, H);
  c.save(); c.translate(480, 120); c.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
  var title = r.vs ? (r.winner ? T('p2wins') : T('p1wins')) : r.won ? (r.last ? T('allClear') : T('clear')) : T('lost');
  text(c, title, 0, 0, 60, r.vs ? (r.winner ? '#7ab4ff' : '#ff8a7a') : r.won ? '#ffd75e' : '#ff8a7a', 'center', '#4a1a3a');
  c.restore();
  if (!r.vs) {
    var labels = [T('star1'), T('star2'), T('star3', LV[game.lvl].g)];
    for (var i = 0; i < 3; i++) {
      var t = clamp((game.endT - 0.3 - i * 0.25) / 0.2, 0, 1), got = r.crit[i] && t > 0, sz = 26 * (got && t < 1 ? 1 + (1 - t) * 0.8 : 1);
      var x = 320 + i * 160;
      drawStar(c, x, 210, sz, got ? '#ffd75e' : 'rgba(255,255,255,.2)');
      fitText(c, labels[i], x, 252, 15, 150, got ? '#fff' : 'rgba(255,255,255,.55)');
    }
    if (r.newCh) { c.fillStyle = 'rgba(40,24,70,.95)'; rr(c, 300, 284, 360, 62, 16); c.fill(); drawPortrait(c, { x: 306, y: 288, w: 54, h: 54 }, r.newCh, true, false); fitText(c, T('newVendor', T('name_' + r.newCh)), 510, 304, 20, 280, '#ffd75e'); fitText(c, T('sig_' + SIG[r.newCh]) + ' · ' + T('sigd_' + SIG[r.newCh]), 510, 330, 14, 280, '#e8e0ff'); }
  }
  var primary = r.vs ? T('rematch') : r.won ? (r.last ? T('menu') : T('next')) : T('retry');
  drawButton(c, UI.next, '#ff7a3a', '#a8401a', primary + ' ▶', 30);
  drawButton(c, UI.menu, '#6a5a9a', '#3a2a6a', r.vs ? T('menu') : T('mapBtn'), 26);
  if (!isTouch) text(c, T('pressSpace', primary) + (r.vs ? '' : '  ·  R = ' + T('retry')), 480, 466, 16, 'rgba(255,255,255,.85)');
}
function drawPause(c) {
  c.fillStyle = 'rgba(14,8,32,.75)'; c.fillRect(0, 0, W, H);
  text(c, T('paused'), 480, 200, 56, '#fff');
  drawButton(c, UI.resume, '#ff7a3a', '#a8401a', T('resume'), 28);
  drawButton(c, UI.pmenu, '#6a5a9a', '#3a2a6a', game.mode === 'versus' ? T('menu') : T('mapBtn'), 22);
}
function render() {
  var c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#120a26'; c.fillRect(0, 0, cv.width, cv.height);
  var key = game.lvl + '|' + scale;
  if (!bg || bgKey !== key) { bg = buildBg(); bgKey = key; }
  var sh = game.shake > 0 ? game.shake * 10 : 0;
  c.setTransform(scale * dpr, 0, 0, scale * dpr, (offX + rnd(-sh, sh) * scale) * dpr, (offY + rnd(-sh, sh) * scale) * dpr);
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  c.drawImage(bg, 0, 0, W, H);
  game.plats.forEach(function (pl) { drawPlat(c, pl); });
  game.obs.forEach(function (o) { drawObs(c, o); });
  game.foods.forEach(function (fd) { drawFood(c, fd); });
  game.stuck.forEach(function (s) { c.globalAlpha = Math.max(0, 1 - Math.max(0, s.t - 7) / 1.5); c.save(); c.translate(s.x, s.y); c.rotate(s.ang); c.translate(-14, 0); drawAmmoShape(c, s.type === 'haw' ? 'haw' : 'arrow', 0.9); c.restore(); });
  c.globalAlpha = 1;
  game.gifts.forEach(function (g) { drawGift(c, g); });
  game.tethers.forEach(function (t) { var a = P(t.a, 4), b = P(t.b, 1); c.strokeStyle = 'rgba(216,106,74,' + (1 - t.t / 0.4) + ')'; c.lineWidth = 5; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 30, b.x, b.y); c.stroke(); });
  game.f.forEach(function (f) { drawFighter(c, f); });
  game.f.forEach(function (f) { if (game.state === 'fight' || game.state === 'intro') drawAimGuide(c, f); });
  game.projs.forEach(function (q) { drawProj(c, q); });
  game.rings.forEach(function (r) { c.strokeStyle = 'rgba(255,215,94,' + (1 - r.t / 0.35) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.stroke(); });
  game.fx.forEach(function (p) {
    c.globalAlpha = Math.max(0, 1 - p.t / p.life);
    if (p.star) drawStar(c, p.x, p.y, 5, p.color);
    else if (p.puff) { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, 6 + p.t * 14, 0, 7); c.fill(); }
    else if (p.crumb) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; rr(c, -p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.8, 1.5); c.fill(); c.restore(); }
    else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, 3, 0, 7); c.fill(); }
  });
  c.globalAlpha = 1;
  game.texts.forEach(function (t) { var k = t.t < 0.1 ? 1 + (0.1 - t.t) * 5 : 1; c.globalAlpha = Math.max(0, 1 - Math.max(0, t.t - 0.7) / 0.3); c.save(); c.translate(t.x, t.y); c.scale(k, k); c.rotate(-0.06); text(c, t.text, 0, 0, t.size, t.color, 'center', '#2a1030'); c.restore(); });
  c.globalAlpha = 1;
  c.restore();
  if (game.slowT > 0) { c.fillStyle = 'rgba(255,215,94,' + Math.min(0.18, game.slowT * 0.25) + ')'; c.fillRect(0, 0, W, 18); c.fillRect(0, H - 18, W, 18); }
  if (game.flashT > 0) { c.fillStyle = 'rgba(255,240,180,' + game.flashT + ')'; c.fillRect(0, 0, W, H); }
  c.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
  drawHud(c); drawBanner(c);
  if (game.state === 'title') drawTitle(c);
  if (game.state === 'pick') drawPick(c);
  if (game.state === 'map') drawMap(c);
  if (game.state === 'result') drawResult(c);
  if (paused) drawPause(c);
  if (window.innerHeight > window.innerWidth * 1.1) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.font = '700 20px ' + FONT; c.fillStyle = '#ffd75e'; c.textAlign = 'center'; c.fillText(T('rotate'), window.innerWidth / 2, Math.max(40, offY / 2)); }
}

// ───────────────────────── loop ─────────────────────────
var last = 0, acc = 0;
function frame(ts) {
  var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  if (!paused) {
    if (game.slowT > 0) { game.slowT -= dt; if (game.state !== 'end') game.slow = game.slowT > 0 ? 0.35 : 1; }
    if (game.freeze > 0) game.freeze -= dt;
    else { acc += dt * game.slow * GAME_SPEED; var n = 0; while (acc >= DT && n < 8) { stepGame(DT); acc -= DT; n++; } }
    stepFx(dt);
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.5);
    if (game.state === 'result') game.endT += dt;
  }
  render();
  requestAnimationFrame(frame);
}

// test hooks (no gameplay effect)
window.NMA_DEBUG = {
  game: function () { return game; }, save: function () { return SAVE; }, startLevel: startLevel, startVersus: startVersus, toMap: toMap, toTitle: toTitle, openPick: openPick,
  // run the simulation without rendering; returns seconds simulated
  run: function (secs) { var t = 0; while (t < secs) { stepGame(DT); stepFx(DT); game.freeze = 0; game.slowT = 0; if (game.state !== 'end') game.slow = 1; if (game.state === 'result') game.endT += DT; t += DT; } return t; },
  // best aim for a human at a target point (used by tests)
  solve: function (slot, tx, ty, type) {
    var f = human(slot), D = window.NMA_DEBUG, best = 1e9, ba = 0, bp = 1;
    // flattest arc first (a lob also "hits" but is slow and easy to misjudge)
    [1, 0.9, 0.8, 0.7].forEach(function (pw) { for (var a = 0.6; a >= -1.4; a -= 0.01) { if (best < 15) return; var e = simShot(f, a, pw, type || 'arrow', tx, ty, 1, false); if (e < best - 2) { best = e; ba = a; bp = pw; } } });
    // refine on the exact in-game flight path
    var a0 = ba; best = 1e9;
    for (var a2 = a0 - 0.03; a2 <= a0 + 0.03; a2 += 0.002) { var pth = D.path(slot, a2, bp, type, 3), m = 1e9; pth.forEach(function (q) { m = Math.min(m, Math.hypot(q.x - tx, q.y - ty)); }); if (m < best) { best = m; ba = a2; } }
    return { a: ba, pow: bp, err: best };
  },
  // exact flight path the game will use for a throw (same integrator as stepProjs)
  path: function (slot, a, pow, type, secs) { var f = human(slot), A = AMMO[type || 'arrow'], st = launchState(f, a, pow, type || 'arrow'), x = st.x, y = st.y, vx = st.vx, vy = st.vy, h = DT / 2, out = []; for (var t = 0; t < (secs || 1); t += DT) { for (var s = 0; s < 2; s++) { vy += A.g * h; vx += game.wind * A.wf * h; x += vx * h; y += vy * h; } out.push({ t: t, x: x, y: y }); } return out; },
  fire: function (slot, a, pow, type) { var f = human(slot); shoot(f, a, pow, type || 'arrow'); },
  setFoods: function (list) { buildFoods(list); },
};

function boot() {
  resize();
  startDemo(); game.state = 'title';
  ADS.init();
  requestAnimationFrame(frame);
}
if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('700 20px Fredoka'), new Promise(function (r) { setTimeout(r, 1200); })]).then(boot, boot);
else boot();
})();
