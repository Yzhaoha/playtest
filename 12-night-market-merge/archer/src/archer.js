// Skewer Showdown — night market ragdoll throwing duel. Plain canvas, own tiny verlet physics, no build step.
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
  dad:  { head: 'head-d', sad: 'head-d-sad', win: 'head-d-happy', shirt: '#d8473f', shirt2: '#a8322c', pants: '#3a3550', skin: '#f2c19a', apron: '#4a8ef0' },
  mei:  { head: 'head-c', sad: 'head-c-sad', shirt: '#8b5bd6', shirt2: '#6a3fb0', pants: '#33304a', skin: '#f6cba6', apron: '#ffd75e' },
  ace:  { head: 'head-b', sad: 'head-b-sad', shirt: '#f2c230', shirt2: '#c99a12', pants: '#2b4a8a', skin: '#f6c9a0', apron: '#2fb5a3' },
  kiddo:{ head: 'head-f', sad: 'head-f-sad', shirt: '#f4f0ea', shirt2: '#cfc8bc', pants: '#4f9a4a', skin: '#f6c9a0', apron: '#ff8a3a' },
};
// Ammo. v = launch speed range, g = gravity, kb = shove, rag = seconds knocked floppy
var AMMO = {
  arrow:   { v: [430, 1250], g: 980,  r: 3,  dmg: 10, head: 2.5, kb: 260, wf: 1,   stick: true },
  durian:  { v: [420, 1050], g: 1250, r: 13, dmg: 18, head: 1.5, kb: 700, rag: 1.1, wf: 0.5 },
  cracker: { v: [430, 1200], g: 1000, r: 5,  dmg: 8,  head: 1.5, kb: 300, wf: 1, boom: { r: 95, dmg: 24, kb: 850 } },
  fish:    { v: [430, 1200], g: 1050, r: 8,  dmg: 10, head: 2,   kb: 380, wf: 0.8, freeze: 3.5 },
};
var AMMO_ORDER = ['arrow', 'durian', 'cracker', 'fish'];
var AMMO_UNLOCK = { arrow: 0, durian: 3, cracker: 7, fish: 11 }; // level index where it first appears
var RELOAD = 0.5, FOE_HP = 2.0, CPU_DMG = 0.8, PLAYER_HP = 130; // foe health multiplier: keeps a level around 30–60 seconds

// Levels: f = foes [x, standY, hp, vendor, boss], o = obstacles (awning box / hanging lantern), w = wind
var LV = [
  { f: [[560, 430, 60, 'dad']] },
  { f: [[640, 430, 70, 'mei']] },
  { f: [[700, 430, 80, 'ace']], o: [['lan', 420, 60, 150]] },
  { f: [[720, 330, 80, 'kiddo']], o: [['lan', 440, 60, 140]] },
  { f: [[740, 430, 200, 'dad', 1]], o: [['awn', 430, 300, 110, 18]] },
  { f: [[640, 430, 60, 'mei'], [800, 430, 60, 'ace']] },
  { f: [[770, 300, 90, 'ace']], o: [['awn', 450, 250, 120, 18]], w: 60 },
  { f: [[800, 430, 100, 'kiddo']], o: [['lan', 380, 50, 170], ['lan', 560, 50, 130]] },
  { f: [[660, 430, 70, 'dad'], [830, 290, 70, 'mei']], w: -70 },
  { f: [[800, 290, 240, 'ace', 1]], o: [['awn', 480, 240, 130, 18], ['lan', 360, 50, 150]], w: 50 },
  { f: [[830, 430, 110, 'mei']], w: 130, o: [['awn', 520, 330, 100, 18]] },
  { f: [[800, 220, 110, 'kiddo']], o: [['lan', 500, 40, 160]], w: -60 },
  { f: [[620, 430, 60, 'dad'], [740, 330, 60, 'ace'], [870, 430, 60, 'mei']] },
  { f: [[850, 430, 120, 'ace']], o: [['awn', 420, 330, 110, 18], ['awn', 620, 280, 110, 18]], w: 80 },
  { f: [[760, 430, 280, 'dad', 1], [880, 300, 70, 'kiddo']], w: -80, o: [['lan', 480, 50, 160]] },
  { f: [[700, 330, 100, 'mei'], [860, 430, 100, 'ace']], w: 170 },
  { f: [[860, 210, 130, 'kiddo']], o: [['awn', 560, 260, 120, 18], ['lan', 400, 40, 170]], w: -110 },
  { f: [[650, 430, 90, 'ace'], [780, 250, 90, 'mei'], [890, 430, 90, 'dad']], w: 90, o: [['lan', 460, 50, 150]] },
  { f: [[760, 300, 140, 'dad'], [880, 430, 140, 'ace']], w: -150, o: [['awn', 500, 300, 110, 18], ['awn', 640, 230, 90, 18]] },
  { f: [[820, 280, 320, 'ace', 1], [690, 430, 90, 'mei'], [905, 430, 90, 'kiddo']], w: 120, o: [['lan', 440, 50, 160], ['awn', 580, 330, 100, 18]] },
];
var VS_LAYOUTS = [
  [], [['lan', 480, 50, 170]], [['awn', 430, 290, 100, 18]], [['lan', 400, 50, 150], ['lan', 560, 50, 150]], [['awn', 480, 240, 90, 18]],
];

// ───────────────────────── save ─────────────────────────
var SAVE = { cleared: 0, stars: [], plays: 0 };
try { var sv = JSON.parse(localStorage.getItem('nma_save') || 'null'); if (sv) for (var key in sv) SAVE[key] = sv[key]; } catch (e) {}
function save() { try { localStorage.setItem('nma_save', JSON.stringify(SAVE)); } catch (e) {} }

// ───────────────────────── art ─────────────────────────
var IMG = {};
function img(name) {
  if (!IMG[name]) { var im = new Image(); im.src = 'art/' + name + '.webp'; IMG[name] = im; }
  var i2 = IMG[name]; return i2.complete && i2.naturalWidth ? i2 : null;
}
['head-hero', 'head-d', 'head-d-sad', 'head-d-happy', 'head-c', 'head-c-sad', 'head-b', 'head-b-sad', 'head-f', 'head-f-sad', 'food-3', 'pw-lantern', 'obs-table', 'obs-stools'].forEach(img);

// ───────────────────────── body (active ragdoll) ─────────────────────────
// Points: 0 pelvis, 1 chest, 2 head, 3 front elbow, 4 front hand, 5 back elbow, 6 back hand, 7 knee F, 8 foot F, 9 knee B, 10 foot B
var LEG = 38, TORSO = 30, NECK = 24;
var MASS = [4, 2.2, 1.6, 0.8, 0.8, 0.8, 0.8, 1, 1, 1, 1];
var RAD = [14, 16, 19, 6, 7, 6, 7, 7, 8, 7, 8];
var BONES = [[0, 1, 30], [1, 2, 24], [1, 3, 19], [3, 4, 19], [1, 5, 19], [5, 6, 19], [0, 7, 20], [7, 8, 20], [0, 9, 20], [9, 10, 20]];
var POSE = [[0, 0], [-3, -30], [-4, -54], [0, 0], [0, 0], [0, 0], [0, 0], [8, 19], [11, 38], [-7, 19], [-10, 38]];

var game = { state: 'title', mode: 'demo', lvl: 0, time: 0, f: [], projs: [], stuck: [], fx: [], texts: [], rings: [], obs: [], plats: [], gifts: [],
  wind: 0, freeze: 0, shake: 0, slow: 1, flashT: 0, banner: null, ammo: {}, sel: 'arrow', round: 1, wins: [0, 0], endT: 0, giftT: 10 };

function P(f, i) { return f.pts[i]; }
function alive(f) { return !f.ko; }
function vel(p) { return { x: (p.x - p.px) / DT, y: (p.y - p.py) / DT }; }
function addVel(p, vx, vy) { p.px -= vx * DT; p.py -= vy * DT; }

function makePlat(x, y, half, kind) { return { x0: Math.max(14, x - half), x1: Math.min(W - 14, x + half), y: y, kind: kind || (y >= 400 ? 'stall' : 'roof') }; }
function makeFighter(id, team, ctrl, chId, plat, x, opts) {
  opts = opts || {};
  var s = opts.boss ? 1.35 : 1, face = team === 0 ? 1 : -1;
  var f = { id: id, team: team, ctrl: ctrl, chId: chId, ch: CHARS[chId], face: face, s: s, boss: !!opts.boss, hp: opts.hp || 100, maxHp: opts.hp || 100,
    plat: plat, homeX: x, spawnX: x, pts: [], rag: 0, ko: false, flash: 0, freeze: 0, reload: 1.2, aim: { a: -0.45, pow: 0 }, drawing: false, kdraw: false, queued: null,
    stuckOn: [], next: null, cpu: ctrl === 'cpu' ? { t: rnd(2.2, 3.0) + id * 0.8, plan: null } : null, hits: 0 };
  f.spawnPlat = plat;
  var py = plat.y - (LEG + 8) * s;
  for (var i = 0; i < 11; i++) { var o = POSE[i]; var px = x + o[0] * face * s, pyy = py + o[1] * s; if (i >= 3 && i <= 6) { px = x + face * 10 * s; pyy = py - 26 * s; } f.pts.push({ x: px, y: pyy, px: px, py: pyy }); }
  return f;
}
function aimDir(f) { return { x: Math.cos(f.aim.a) * f.face, y: Math.sin(f.aim.a) }; }
function shoulder(f) { var c = P(f, 1); return { x: c.x + f.face * 3 * f.s, y: c.y + 5 * f.s }; }
function platUnder(x, y) { var best = null; game.plats.forEach(function (pl) { if (x >= pl.x0 - 4 && x <= pl.x1 + 4 && pl.y >= y - 10 && (!best || pl.y < best.y)) best = pl; }); return best; }

function stepFighter(f) {
  var s = f.s, pel = P(f, 0), ch = P(f, 1);
  if (f.flash > 0) f.flash -= DT;
  if (f.freeze > 0) f.freeze -= DT;
  if (f.reload > 0) f.reload -= DT * (f.freeze > 0 ? 0.55 : 1);
  var floppy = f.ko || f.rag > 0;
  for (var i = 0; i < 11; i++) {
    var p = f.pts[i], vx = (p.x - p.px) * 0.993, vy = (p.y - p.py) * 0.993;
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + BODY_G * DT * DT;
  }
  if (!floppy) {
    if (f.plat === f.spawnPlat) f.homeX += clamp(f.spawnX - f.homeX, -22 * DT, 22 * DT); // shuffle back to your spot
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
    if (f.homeX < f.plat.x0 + 4 || f.homeX > f.plat.x1 - 4) { f.rag = 1.6; addVel(pel, Math.sign(f.homeX - (f.plat.x0 + f.plat.x1) / 2) * 200, -200); }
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
  f.ko = true; f.hp = 0; f.rag = 0; sfx('ouch'); game.lastWhy = why;
  var h = P(f, 2); pop(why || T('ko'), h.x, h.y - 40, '#ffd75e', 30);
  checkEnd();
}

// ───────────────────────── shooting ─────────────────────────
function launchState(f, a, pow, type) {
  var A = AMMO[type], sh = shoulder(f), d = { x: Math.cos(a) * f.face, y: Math.sin(a) }, v = lerp(A.v[0], A.v[1], pow);
  return { x: sh.x + d.x * 40 * f.s, y: sh.y + d.y * 40 * f.s, vx: d.x * v, vy: d.y * v };
}
function shoot(f, a, pow, type) {
  var st = launchState(f, a, pow, type);
  game.projs.push({ type: type, x: st.x, y: st.y, vx: st.vx, vy: st.vy, owner: f, t: 0, spin: 0 });
  f.reload = RELOAD * (f.boss ? 1.2 : 1); f.aim.pow = 0; f.drawing = false; f.kdraw = false;
  addVel(P(f, 1), -st.vx * 0.05, -st.vy * 0.02);
  sfx(type === 'arrow' ? 'twang' : 'toss', pow);
}
function humanShoot(f) {
  if (f.aim.pow < 0.08) { f.aim.pow = 0; f.drawing = f.kdraw = false; return; }
  if (f.ko || f.rag > 0) return;
  if (f.reload > 0) { f.queued = { a: f.aim.a, pow: f.aim.pow }; f.drawing = f.kdraw = false; return; }
  fireHuman(f, f.aim.a, f.aim.pow);
}
function fireHuman(f, a, pow) {
  var type = 'arrow';
  if (game.mode === 'level') { if (game.sel !== 'arrow' && game.ammo[game.sel] > 0) { type = game.sel; game.ammo[type]--; if (!game.ammo[type]) game.sel = 'arrow'; } }
  else if (f.next) { type = f.next; f.next = null; }
  shoot(f, a, pow, type);
}
function stepProjs(dt) {
  for (var i = game.projs.length - 1; i >= 0; i--) {
    var q = game.projs[i], A = AMMO[q.type], done = false;
    q.t += dt; q.spin += dt * 10;
    for (var sub = 0; sub < 2 && !done; sub++) {
      var h = dt / 2;
      q.vy += A.g * h; q.vx += game.wind * A.wf * h;
      q.x += q.vx * h; q.y += q.vy * h;
      done = projHit(q, A);
    }
    if (!done && (q.x < -60 || q.x > W + 60 || q.y > H + 40)) done = true;
    if (done) game.projs.splice(i, 1);
  }
}
function projHit(q, A) {
  // vendors
  for (var n = 0; n < game.f.length; n++) {
    var f = game.f[n];
    if (f === q.owner || (q.owner && f.team === q.owner.team && game.mode !== 'demo')) continue;
    if (f.team === q.owner.team) continue;
    for (var i = 0; i < 11; i++) {
      var p = f.pts[i], r = RAD[i] * f.s + A.r;
      if (i === 3 || i === 5) continue;
      if ((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) < r * r) { hitFighter(f, i, q, A); return true; }
    }
  }
  // gift lanterns
  for (n = 0; n < game.gifts.length; n++) { var g = game.gifts[n]; if (Math.hypot(g.x - q.x, g.y - q.y) < 26 + A.r) { openGift(g, q); game.gifts.splice(n, 1); if (A.boom) explode(q); return true; } }
  // hanging lanterns swing and stop the shot
  for (n = 0; n < game.obs.length; n++) {
    var o = game.obs[n];
    if (o.type === 'lan') { var bp = lanPos(o); if (Math.hypot(bp.x - q.x, bp.y - q.y) < 20 + A.r) { o.av += q.vx * 0.004; sparks(q.x, q.y, '#ffb13b', 8); sfx('bonk'); dropBits(q); if (A.boom) explode(q); return true; } }
    else if (q.x > o.x - A.r && q.x < o.x + o.w + A.r && q.y > o.y - A.r && q.y < o.y + o.h + A.r) { stickWorld(q, A); sfx('thunk'); if (A.boom) explode(q); return true; }
  }
  // stalls, roofs, the street
  for (n = 0; n < game.plats.length; n++) { var pl = game.plats[n]; if (q.x > pl.x0 && q.x < pl.x1 && q.y > pl.y - A.r * 0.5) { stickWorld(q, A); sfx('thunk'); if (A.boom) explode(q); return true; } }
  if (q.y > STREET - A.r * 0.5) { stickWorld(q, A); sfx('thunk'); if (A.boom) explode(q); return true; }
  return false;
}
function lanPos(o) { return { x: o.x + Math.sin(o.ang) * o.len, y: o.y + Math.cos(o.ang) * o.len }; }
function stickWorld(q, A) {
  if (A.stick) { game.stuck.push({ x: q.x, y: q.y, ang: Math.atan2(q.vy, q.vx), t: 0 }); if (game.stuck.length > 40) game.stuck.shift(); }
  else if (!A.boom) dropBits(q);
  crumbs(q.x, q.y, q.type, 5, { x: -q.vx, y: -Math.abs(q.vy) });
}
function dropBits(q) { crumbs(q.x, q.y, q.type, 7, { x: -q.vx * 0.3, y: -200 }); }
function hitFighter(f, i, q, A) {
  var sp = Math.hypot(q.vx, q.vy), dir = { x: q.vx / sp, y: q.vy / sp }, head = i === 2;
  var dmg = A.dmg * (head ? A.head : 1) * (0.7 + 0.45 * Math.min(1, sp / 1100)) * (i >= 7 ? 0.75 : 1) * (game.mode === 'level' && q.owner.ctrl === 'cpu' ? CPU_DMG : 1);
  var kb = A.kb * (head ? 1.5 : 1) * (game.mode === 'level' && q.owner.ctrl === 'cpu' ? 0.8 : 1);
  if (f.ko) { var pp = f.pts[i]; addVel(pp, dir.x * kb * 0.6, dir.y * kb * 0.6); if (A.stick) stickBody(f, i, q); if (A.boom) explode(q); return; }
  f.hp = Math.max(0, f.hp - dmg); f.flash = 0.12; f.hits++;
  var p = f.pts[i]; addVel(p, dir.x * kb, dir.y * kb * 0.6);
  [0, 1, 2].forEach(function (j) { if (j !== i) addVel(f.pts[j], dir.x * kb * 0.35, dir.y * kb * 0.2); });
  f.homeX += dir.x * kb * (A.rag ? 0.03 : 0.008); // skewers nudge, durians shove: enough shoves and you fall off your stall
  if (A.rag) { f.rag = Math.max(f.rag, A.rag); f.pts.forEach(function (pt) { addVel(pt, dir.x * kb * 0.2, -kb * 0.25); }); }
  else if (head && q.type === 'arrow') f.rag = Math.max(f.rag, 0.35);
  if (A.stick) stickBody(f, i, q);
  if (A.freeze) { f.freeze = A.freeze; pop(T('frozen'), p.x, p.y - 60, '#9fe7ff', 24); sfx('freeze'); }
  crumbs(q.x, q.y, q.type, head ? 14 : 9, dir);
  if (head) { pop(T('headshot'), P(f, 2).x, P(f, 2).y - 46, '#ffd75e', 30); game.freeze = 0.11; game.shake = Math.max(game.shake, 0.45); sfx('ding'); }
  else { pop('-' + Math.round(dmg), p.x, p.y - 30, '#fff', 22); game.freeze = 0.05; game.shake = Math.max(game.shake, 0.22); }
  sfx(q.type === 'durian' ? 'bonk' : 'splat');
  if (Math.random() < 0.5) sfx('ouch');
  if (A.boom) explode(q);
  if (f.hp <= 0) { f.pts.forEach(function (pt) { addVel(pt, dir.x * 300, -260); }); knockOut(f, T('ko')); }
}
function stickBody(f, i, q) {
  var p = f.pts[i], ang = Math.atan2(q.vy, q.vx);
  f.stuckOn.push({ i: i, ox: q.x - p.x - Math.cos(ang) * 10, oy: q.y - p.y - Math.sin(ang) * 10, ang: ang });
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
  var pool = AMMO_ORDER.filter(function (k) { return k !== 'arrow' && (game.mode !== 'level' || game.lvl >= AMMO_UNLOCK[k]); });
  if (!pool.length) return;
  var t = pick(pool);
  if (game.mode === 'level') { if (q.owner.ctrl === 'cpu') return; game.ammo[t] = (game.ammo[t] || 0) + 1; game.sel = t; }
  else q.owner.next = t;
  pop(T('gift', T('ammo_' + t)), g.x, g.y - 30, '#9fe7ff', 24);
}

// ───────────────────────── computer players ─────────────────────────
function diff() { return game.mode === 'level' ? game.lvl / (LV.length - 1) : 0.45; }
function simShot(f, a, pow, type, tx, ty, windK, useObs) {
  var A = AMMO[type], st = launchState(f, a, pow, type), x = st.x, y = st.y, vx = st.vx, vy = st.vy, dt = 1 / 60, best = 1e9;
  for (var n = 0; n < 220; n++) {
    vy += A.g * dt; vx += game.wind * A.wf * windK * dt; x += vx * dt; y += vy * dt;
    var d = Math.hypot(x - tx, y - ty);
    if (d < best) best = d;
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
  var tgt = pick(foes), d = diff(), boss = f.boss, lv = game.lvl;
  var headAim = Math.random() < 0.12 + 0.3 * d, tp = headAim ? P(tgt, 2) : P(tgt, 1);
  var type = 'arrow';
  if (game.mode === 'level') {
    if (boss && lv >= 4 && Math.random() < 0.3) type = 'durian';
    else if (boss && lv >= 9 && Math.random() < 0.2) type = 'cracker';
    else if (lv >= 13 && Math.random() < 0.1) type = 'fish';
    else if (lv >= 10 && Math.random() < 0.1) type = 'durian';
  } else if (f.next) { type = f.next; f.next = null; }
  var windK = 0.35 + 0.65 * d, useObs = d > 0.25 || boss, bestE = 1e9, ba = -0.5, bp = 1;
  [1, 0.92, 0.84, 0.76, 0.68].forEach(function (pw) {
    for (var a = -1.4; a <= 0.6; a += 0.025) { var e = simShot(f, a, pw, type, tp.x, tp.y, windK, useObs) + Math.random() * 4; if (e < bestE) { bestE = e; ba = a; bp = pw; } }
  });
  var sig = f.cpu.sig != null ? f.cpu.sig : 0.13 - 0.08 * d; if (f.freeze > 0) sig *= 1.6;
  return { a: clamp(ba + gauss() * sig, -1.45, 0.75), pow: clamp(bp + gauss() * sig * 0.5, 0.2, 1), type: type, t: 0, a0: f.aim.a, dur: lerp(0.95, 0.55, d) * (boss ? 1.15 : 1) };
}
function stepCPU(f, dt) {
  var c = f.cpu;
  if (f.ko || f.rag > 0) { c.plan = null; f.aim.pow = 0; return; }
  var rate = f.freeze > 0 ? 0.55 : 1;
  if (!c.plan) {
    c.t -= dt * rate;
    if (c.t <= 0) { c.plan = planShot(f); if (!c.plan) c.t = 1; }
    return;
  }
  var pl = c.plan; pl.t += dt * rate;
  var k = clamp(pl.t / pl.dur, 0, 1), e = k * k * (3 - 2 * k);
  f.aim.a = lerp(pl.a0, pl.a, e); f.aim.pow = pl.pow * e;
  if (pl.t > pl.dur + 0.12) {
    shoot(f, pl.a, pl.pow, pl.type);
    var d = diff();
    var crowd = game.f.filter(function (o) { return o.team === f.team && !o.ko; }).length;
    c.t = f.cpu.reload != null ? f.cpu.reload * rnd(0.8, 1.2) : (game.mode === 'level' ? lerp(3.6, 1.8, d) : 1.8) * rnd(0.85, 1.25) * (f.boss ? 1.1 : 1) * (0.3 + 0.7 * crowd); // a crowd throws less often each
    c.plan = null;
  }
}

// ───────────────────────── match flow ─────────────────────────
function buildLevel(idx) {
  var L = LV[idx], pPlat = makePlat(150, 430, 110, 'stall');
  game.plats = [pPlat]; game.obs = []; game.f = [];
  game.f.push(makeFighter(0, 0, 'p1', 'hero', pPlat, 150, { hp: PLAYER_HP }));
  L.f.forEach(function (d, n) {
    var pl = makePlat(d[0], d[1], d[4] ? 80 : 62); game.plats.push(pl);
    game.f.push(makeFighter(n + 1, 1, 'cpu', d[3], pl, d[0], { hp: Math.round(d[2] * (d[4] ? 0.85 : L.f.length > 1 ? FOE_HP * 0.75 : FOE_HP) / 5) * 5, boss: !!d[4] }));
  });
  (L.o || []).forEach(addObs);
  game.wind = L.w || 0;
}
function addObs(o) {
  if (o[0] === 'lan') game.obs.push({ type: 'lan', x: o[1], y: o[2], len: o[3], ang: 0, av: 0 });
  else game.obs.push({ type: 'awn', x: o[1], y: o[2], w: o[3], h: o[4] });
}
function buildVersus(demo) {
  var a = makePlat(150, 430, 110, 'stall'), b = makePlat(810, 430, 110, 'stall');
  game.plats = [a, b]; game.obs = []; pick(VS_LAYOUTS).forEach(addObs);
  game.f = [makeFighter(0, 0, demo ? 'cpu' : 'p1', 'hero', a, 150), makeFighter(1, 1, demo ? 'cpu' : 'p2', 'dad', b, 810)];
  game.wind = Math.random() < 0.4 ? Math.round(rnd(-90, 90)) : 0;
}
function resetFx() { game.projs = []; game.stuck = []; game.fx = []; game.texts = []; game.rings = []; game.gifts = []; game.slow = 1; game.freeze = 0; game.giftT = rnd(6, 9); bg = null; }
function startLevel(idx) {
  game.mode = 'level'; game.lvl = clamp(idx, 0, LV.length - 1); resetFx(); buildLevel(game.lvl);
  game.ammo = {}; AMMO_ORDER.forEach(function (k) { if (k !== 'arrow' && game.lvl >= AMMO_UNLOCK[k]) game.ammo[k] = 2; }); game.sel = 'arrow';
  var L = LV[game.lvl], sub = null, isNew = null;
  AMMO_ORDER.forEach(function (k) { if (AMMO_UNLOCK[k] === game.lvl && k !== 'arrow') isNew = k; });
  if (L.f.some(function (d) { return d[4]; })) sub = T('sub_boss');
  else if (isNew) sub = T('sub_new', T('ammo_' + isNew));
  else if (L.f.length > 1) sub = T('sub_rivals', L.f.length);
  else if (Math.abs(L.w || 0) > 90) sub = T('sub_windy');
  else if (L.f[0][1] < 400) sub = T('sub_high');
  else if (L.f[0][0] > 780) sub = T('sub_far');
  if (isNew) game.sel = isNew;
  game.state = 'intro'; game.banner = { text: T('level', game.lvl + 1), sub: sub, t: 0 };
  SAVE.plays++; save(); sfx('bell'); ADS.gameplayStart();
}
function startVersus(keepScore) {
  game.mode = 'versus'; if (!keepScore) { game.round = 1; game.wins = [0, 0]; }
  resetFx(); buildVersus(false);
  game.state = 'intro'; game.banner = { text: T('round', game.round), sub: null, t: 0 }; sfx('bell'); ADS.gameplayStart();
}
function startDemo() { game.mode = 'demo'; resetFx(); buildVersus(true); game.f.forEach(function (f) { f.cpu.t = rnd(0.5, 1.5); }); }
function teamDown(t) { var any = false, all = true; game.f.forEach(function (o) { if (o.team !== t) return; any = true; if (alive(o)) all = false; }); return any && all; }
function checkEnd() {
  if (game.state !== 'fight') return;
  var lost = teamDown(0), won = teamDown(1);
  if (!lost && !won) return;
  game.state = 'end'; game.endT = 0; game.slow = 0.3; game.flashT = 0.3; sfx('cheer');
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
  var won = game.winner === 0, hp = game.f[0].hp / game.f[0].maxHp, stars = won ? (hp >= 0.7 ? 3 : hp >= 0.35 ? 2 : 1) : 0;
  if (won) { SAVE.stars[game.lvl] = Math.max(SAVE.stars[game.lvl] || 0, stars); SAVE.cleared = Math.max(SAVE.cleared, game.lvl + 1); save(); sfx('unlock'); }
  game.state = 'result'; game.endT = 0; game.result = { won: won, stars: stars, last: game.lvl === LV.length - 1 };
  ADS.showInterstitial('level_end');
}
function resultPrimary() {
  var r = game.result; if (!r) return;
  if (r.vs) { startVersus(false); return; }
  if (r.won) { if (r.last) toMap(); else startLevel(game.lvl + 1); }
  else startLevel(game.lvl);
}
function toMap() { ADS.gameplayStop(); paused = false; game.banner = null; game.state = 'map'; game.mapT = 0; startDemoBg(); }
function toTitle() { ADS.gameplayStop(); paused = false; game.banner = null; startDemo(); game.state = 'title'; }
function startDemoBg() { if (game.mode !== 'demo') startDemo(); game.state = game.state === 'map' ? 'map' : game.state; }
function playLevelsButton() { if (SAVE.cleared === 0) startLevel(0); else toMap(); }

function stepGame(dt) {
  game.time += dt;
  if (game.state === 'intro') { game.banner.t += dt; if (game.banner.t > (game.banner.sub ? 1.7 : 1.2)) { game.state = 'fight'; game.banner = { text: T('fight'), t: 0, short: true }; sfx('bell'); } }
  if (game.banner && game.banner.short) { game.banner.t += dt; if (game.banner.t > 0.8) game.banner = null; }
  if (game.state === 'end') { game.endT += dt; if (game.endT > 0.5) game.slow = Math.min(1, game.slow + dt); if (game.endT > 1.5) finishLevel(); }
  var cpuOn = game.state === 'fight' || (game.mode === 'demo' && (game.state === 'title' || game.state === 'map'));
  game.f.forEach(function (f) {
    if (f.ctrl === 'cpu') { if (cpuOn) stepCPU(f, dt); }
    else if (game.state === 'fight') stepHuman(f, dt);
  });
  game.f.forEach(stepFighter);
  for (var i = 0; i < game.f.length; i++) for (var j = i + 1; j < game.f.length; j++) pushApart(game.f[i], game.f[j]);
  game.obs.forEach(function (o) { if (o.type === 'lan') { o.av += -(1400 / o.len) * Math.sin(o.ang) * dt + game.wind * 0.0004 * dt; o.av *= 0.995; o.ang += o.av * dt; } });
  stepProjs(dt);
  game.stuck.forEach(function (s) { s.t += dt; });
  // gift lanterns float across: hit one for bonus ammo
  if (game.state === 'fight' && (game.mode === 'versus' || game.lvl >= AMMO_UNLOCK.durian)) {
    game.giftT -= dt;
    if (game.giftT <= 0 && game.gifts.length < 1) { game.giftT = rnd(9, 13); var dir = Math.random() < 0.5 ? 1 : -1; game.gifts.push({ x: dir > 0 ? -30 : W + 30, y: rnd(90, 150), vx: dir * rnd(60, 85), t: 0 }); }
  }
  for (i = game.gifts.length - 1; i >= 0; i--) { var g = game.gifts[i]; g.t += dt; g.x += g.vx * dt; g.y += Math.sin(g.t * 2) * 12 * dt; if (g.x < -60 || g.x > W + 60) game.gifts.splice(i, 1); }
  if (game.mode === 'demo' && (game.state === 'title' || game.state === 'map')) {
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
window.addEventListener('keydown', function (e) {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  keys[e.code] = true; audio();
  if (e.repeat) return;
  if ((e.code === 'Escape' || e.code === 'KeyP') && inFight()) { paused = !paused; return; }
  if (game.state === 'title') { if (e.code === 'Enter' || e.code === 'Space') playLevelsButton(); else if (e.code === 'Digit2') startVersus(false); return; }
  if (game.state === 'map') { if (e.code === 'Enter' || e.code === 'Space') startLevel(Math.min(SAVE.cleared, LV.length - 1)); else if (e.code === 'Escape') toTitle(); return; }
  if (game.state === 'result' && game.endT > 0.35) {
    if (['Space', 'Enter'].indexOf(e.code) >= 0) resultPrimary();
    else if (e.code === 'KeyR') { if (game.result.vs) startVersus(false); else startLevel(game.lvl); }
    else if (e.code === 'Escape') { if (game.result.vs) toTitle(); else toMap(); }
    return;
  }
  if (game.mode === 'level' && inFight()) { var n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0) selectAmmo(AMMO_ORDER[n]); else if (e.code === 'KeyR' && !paused) startLevel(game.lvl); }
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { keys = {}; });
function selectAmmo(t) { if (t === 'arrow' || game.ammo[t] > 0) { game.sel = t; sfx2('ui'); } else sfx2('no'); }
function inFight() { return game.state === 'fight' || game.state === 'intro' || game.state === 'end'; }
document.addEventListener('visibilitychange', function () { if (document.hidden && inFight() && game.mode !== 'demo') paused = true; });

var UI = {
  lv: { x: 250, y: 262, w: 460, h: 96 }, vs: { x: 250, y: 378, w: 460, h: 80 }, tmute: { x: 900, y: 12, w: 48, h: 40 },
  back: { x: 20, y: 474, w: 150, h: 52 }, play: { x: 770, y: 474, w: 170, h: 52 },
  next: { x: 250, y: 360, w: 220, h: 68 }, menu: { x: 490, y: 360, w: 220, h: 68 },
  pause: { x: 896, y: 480, w: 48, h: 46 }, mute: { x: 840, y: 480, w: 48, h: 46 },
  resume: { x: 380, y: 270, w: 200, h: 64 }, pmenu: { x: 400, y: 356, w: 160, h: 52 },
};
function ammoBox(i) { return { x: 14 + i * 80, y: 462, w: 72, h: 68 }; }
function mapNode(i) { var row = (i / 5) | 0, col = i % 5; if (row % 2) col = 4 - col; return { x: 150 + col * 165, y: 128 + row * 88 }; }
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
    if (inside(UI.lv, p)) { sfx2('ui'); playLevelsButton(); return true; }
    if (inside(UI.vs, p)) { sfx2('ui'); startVersus(false); return true; }
    return true;
  }
  if (game.state === 'map') {
    if (inside(UI.back, p)) { sfx2('ui'); toTitle(); return true; }
    if (inside(UI.play, p)) { startLevel(Math.min(SAVE.cleared, LV.length - 1)); return true; }
    for (var i = 0; i < LV.length; i++) { var n = mapNode(i); if (Math.hypot(p.x - n.x, p.y - n.y) < 38) { if (i <= SAVE.cleared) startLevel(i); else sfx2('no'); return true; } }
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
    if (game.mode === 'level') for (var j = 0; j < AMMO_ORDER.length; j++) if (inside(ammoBox(j), p)) { selectAmmo(AMMO_ORDER[j]); return true; }
  }
  return false;
}

// ───────────────────────── effects ─────────────────────────
var CRUMB = { arrow: ['#a8572a', '#d9772e', '#3fa34a', '#e0c08a'], durian: ['#7aa83a', '#d8c86a', '#f4e8a0'], cracker: ['#e8453c', '#ffd75e'], fish: ['#c8e4f8', '#9fe7ff', '#ffffff'] };
function crumbs(x, y, kind, n, dir) {
  var cols = CRUMB[kind] || CRUMB.arrow; dir = dir || { x: 0, y: -1 };
  for (var i = 0; i < n; i++) { var a = Math.atan2(dir.y, dir.x) + rnd(-1.1, 1.1), sp = rnd(140, 480);
    game.fx.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140, t: 0, life: rnd(0.5, 0.9), color: pick(cols), crumb: true, rot: rnd(0, 6), vr: rnd(-14, 14), sz: rnd(3, 6) }); }
}
function sparks(x, y, color, n) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), s = rnd(120, 480); game.fx.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: rnd(0.3, 0.6), color: color, star: Math.random() < 0.4 }); } }
function pop(text, x, y, color, size) { game.texts.push({ text: text, x: clamp(x, 80, W - 80), y: Math.max(40, y), color: color, size: size || 24, t: 0 }); }
function stepFx(dt) {
  for (var i = game.fx.length - 1; i >= 0; i--) { var p = game.fx[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; if (p.rot !== undefined) p.rot += p.vr * dt; if (p.t > p.life) game.fx.splice(i, 1); }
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
  thunk: function () { tone(180, 0.1, 'square', 0.07, 0.5); noise(0.05, 0.15, 900); },
  splat: function () { noise(0.12, 0.32, 600); tone(130, 0.16, 'sine', 0.22, 0.5); },
  bonk: function () { tone(520, 0.4, 'triangle', 0.2, 0.96); tone(90, 0.2, 'sine', 0.25, 0.6); },
  ding: function () { tone(1320, 0.5, 'triangle', 0.16, 0.99); tone(1980, 0.4, 'sine', 0.08, 0.99, 0.04); noise(0.1, 0.3, 700); },
  freeze: function () { [1760, 2349, 2637].forEach(function (f, i) { tone(f, 0.25, 'sine', 0.06, 1, i * 0.04); }); },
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
  if (sub) { fitText(c, label, b.x + b.w / 2, b.y + b.h * 0.38, size || 28, b.w - 24, '#fff', 'center', 'rgba(60,20,10,.5)'); fitText(c, sub, b.x + b.w / 2, b.y + b.h * 0.75, 18, b.w - 24, '#fff6e0', 'center', 'rgba(60,20,10,.45)'); }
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
  // lantern strings across the sky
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
  // street
  c.fillStyle = grad(c, 0, STREET, 0, H, '#3a3048', '#1e1828'); c.fillRect(0, STREET, W, H - STREET);
  c.fillStyle = 'rgba(255,255,255,.12)'; for (var dx = 20; dx < W; dx += 80) c.fillRect(dx, STREET + 26, 40, 4);
  // crowd silhouettes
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
    c.fillStyle = '#ffd75e'; c.fillRect(-1, 24, 2, 10);
    c.restore();
  }
}
function drawGift(c, g) {
  c.save(); c.translate(g.x, g.y);
  var li = img('pw-lantern'), glow = 0.5 + Math.sin(game.time * 6) * 0.3;
  c.strokeStyle = 'rgba(255,215,94,' + glow + ')'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 28, 0, 7); c.stroke();
  if (li) c.drawImage(li, -24, -26, 48, 48); else { c.fillStyle = '#ffd75e'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); }
  text(c, '?', 0, 2, 20, '#fff');
  c.restore();
}
function drawAmmoShape(c, type, s) {
  s = s || 1; c.save(); c.scale(s, s);
  if (type === 'arrow') {
    c.strokeStyle = '#e0c08a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-26, 0); c.lineTo(22, 0); c.stroke();
    c.fillStyle = '#e0c08a'; c.beginPath(); c.moveTo(22, -3); c.lineTo(30, 0); c.lineTo(22, 3); c.fill();
    [['#a8572a', -14], ['#3fa34a', -4], ['#d9772e', 6]].forEach(function (m) { c.fillStyle = m[0]; rr(c, m[1], -6, 9, 12, 3); c.fill(); });
  } else if (type === 'durian') {
    c.fillStyle = '#7aa83a'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.fillStyle = '#4f7a1e';
    for (var i = 0; i < 10; i++) { var a = i * 0.63; c.beginPath(); c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(Math.cos(a + 0.2) * 17, Math.sin(a + 0.2) * 17); c.lineTo(Math.cos(a + 0.4) * 10, Math.sin(a + 0.4) * 10); c.fill(); }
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
  var pel = P(f, 0), ch = P(f, 1), hd = P(f, 2), C = f.ch, fa = f.face, s = f.s, live = game.state !== 'title' && game.state !== 'map';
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
  // skewers stuck in the body
  f.stuckOn.forEach(function (st) { var p = f.pts[st.i]; c.save(); c.translate(p.x + st.ox, p.y + st.oy); c.rotate(st.ang); c.translate(-14, 0); drawAmmoShape(c, 'arrow', 0.8); c.restore(); });
  var hang = Math.atan2(hd.y - ch.y, hd.x - ch.x) + Math.PI / 2;
  var won = (game.state === 'result' || game.state === 'end') && game.winner === f.team;
  var im = img(won && C.win ? C.win : (f.rag > 0 || f.ko || f.flash > 0) ? C.sad : C.head);
  c.save(); c.translate(hd.x, hd.y); c.rotate(hang); c.scale(fa * s, s);
  if (f.boss) { c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(-14, -30); c.lineTo(-14, -42); c.lineTo(-7, -35); c.lineTo(0, -46); c.lineTo(7, -35); c.lineTo(14, -42); c.lineTo(14, -30); c.fill(); }
  if (im) { var sc = 50 / im.width; c.drawImage(im, -im.width * sc / 2, -im.height * sc * 0.62, im.width * sc, im.height * sc); }
  else { c.fillStyle = C.skin; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); }
  if (f.flash > 0) { c.globalAlpha = 0.5; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.globalAlpha = 1; }
  if (f.freeze > 0) { c.globalAlpha = 0.35; c.fillStyle = '#9fe7ff'; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.globalAlpha = 1; }
  c.restore();
  if (f.rag > 0 || f.ko) for (var i = 0; i < 3; i++) { var a = game.time * 6 + i * 2.1; drawStar(c, hd.x + Math.cos(a) * 22 * s, hd.y - 26 * s + Math.sin(a) * 6, 5, '#ffd75e'); }
  limb(c, ch, P(f, 3), P(f, 4), 11 * s, f.freeze > 0 ? '#9fd8f0' : C.shirt);
  drawBow(c, f);
  c.fillStyle = C.skin; c.beginPath(); c.arc(P(f, 4).x, P(f, 4).y, 7 * s, 0, 7); c.fill();
  if (!f.ko && live) {
    var ty = Math.min(hd.y, ch.y) - 50 * s, tag = tagOf(f), hum = f.ctrl !== 'cpu', sz = hum ? 17 : 14;
    c.font = '700 ' + sz + 'px ' + FONT; var tw = c.measureText(tag).width + 16;
    c.fillStyle = tc; rr(c, hd.x - tw / 2, ty - 22, tw, 22, 11); c.fill(); text(c, tag, hd.x, ty - 11, sz, '#fff', 'center', false);
    var bw = 54 * s; c.fillStyle = 'rgba(20,10,40,.8)'; rr(c, hd.x - bw / 2 - 2, ty + 3, bw + 4, 9, 4); c.fill();
    c.fillStyle = f.hp / f.maxHp > 0.35 ? '#5fd35f' : '#ff5a4a'; rr(c, hd.x - bw / 2, ty + 5, bw * f.hp / f.maxHp, 5, 2); c.fill();
  }
}
function drawBow(c, f) {
  if (f.ko) return;
  var hand = P(f, 4), bh = P(f, 6), d = aimDir(f), s = f.s, nx = -d.y, ny = d.x, R = 28 * s;
  var t1 = { x: hand.x + nx * R - d.x * 8 * s, y: hand.y + ny * R - d.y * 8 * s }, t2 = { x: hand.x - nx * R - d.x * 8 * s, y: hand.y - ny * R - d.y * 8 * s };
  c.strokeStyle = '#7a4a22'; c.lineWidth = 5 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(t1.x, t1.y); c.quadraticCurveTo(hand.x + d.x * 14 * s, hand.y + d.y * 14 * s, t2.x, t2.y); c.stroke();
  c.strokeStyle = '#e8453c'; c.lineWidth = 2; c.beginPath(); c.moveTo(hand.x + d.x * 4 * s + nx * 4, hand.y + d.y * 4 * s + ny * 4); c.lineTo(hand.x + d.x * 4 * s - nx * 4, hand.y + d.y * 4 * s - ny * 4); c.stroke();
  var sx = f.aim.pow > 0.02 || f.reload <= 0 ? bh.x : (t1.x + t2.x) / 2, sy = f.aim.pow > 0.02 || f.reload <= 0 ? bh.y : (t1.y + t2.y) / 2;
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(t1.x, t1.y); c.lineTo(sx, sy); c.lineTo(t2.x, t2.y); c.stroke();
  if (f.reload <= 0 || f.aim.pow > 0.02) {
    var type = f.ctrl === 'p1' && game.mode === 'level' ? (game.ammo[game.sel] > 0 ? game.sel : 'arrow') : f.cpu && f.cpu.plan ? f.cpu.plan.type : f.next || 'arrow';
    c.save(); c.translate(sx + d.x * 24 * s, sy + d.y * 24 * s); c.rotate(Math.atan2(d.y, d.x)); drawAmmoShape(c, type, s * 0.9); c.restore();
  }
}
function drawAimGuide(c, f) {
  if (f.ko || f.aim.pow < 0.04 || f.ctrl === 'cpu') return;
  var type = game.mode === 'level' ? (game.ammo[game.sel] > 0 ? game.sel : 'arrow') : f.next || 'arrow', A = AMMO[type];
  var st = launchState(f, f.aim.a, f.aim.pow, type), x = st.x, y = st.y, vx = st.vx, vy = st.vy, dt = 1 / 60;
  // only the first part of the flight is shown: you still have to judge the rest
  for (var n = 0; n < 22; n++) {
    vy += A.g * dt; vx += game.wind * A.wf * dt; x += vx * dt; y += vy * dt;
    if (n % 2) continue;
    c.globalAlpha = 1 - n / 24; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 4.5 - n * 0.12, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  if (f.drag) {
    var d = f.drag; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(d.sx, d.sy); c.lineTo(d.cx, d.cy); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(d.sx, d.sy, 8, 0, 7); c.fill();
  }
  // power meter by the vendor
  var pel = P(f, 0), bx = pel.x - 34, by = pel.y + 50;
  c.fillStyle = 'rgba(20,10,40,.8)'; rr(c, bx, by, 68, 10, 5); c.fill();
  c.fillStyle = f.aim.pow > 0.9 ? '#ffd75e' : '#ff7a3a'; rr(c, bx + 2, by + 2, 64 * f.aim.pow, 6, 3); c.fill();
}
function drawProj(c, q) {
  c.save(); c.translate(q.x, q.y);
  if (q.type === 'durian' || q.type === 'fish') c.rotate(q.spin * (q.type === 'fish' ? 1.3 : 1)); else c.rotate(Math.atan2(q.vy, q.vx));
  drawAmmoShape(c, q.type, q.owner && q.owner.boss ? 1.15 : 1);
  c.restore();
}
function drawWind(c) {
  var w = game.wind, x = 480, y = 70;
  c.fillStyle = 'rgba(20,10,40,.7)'; rr(c, x - 86, y - 15, 172, 30, 15); c.fill();
  if (!w) { text(c, T('calm'), x, y, 16, '#cfc8e8'); return; }
  var n = Math.min(3, Math.ceil(Math.abs(w) / 60)), dir = w > 0 ? 1 : -1;
  text(c, T('wind'), x - 40, y, 16, '#cfe8ff');
  for (var i = 0; i < n; i++) { var ax = x + 6 + i * 22 * 1 + ((game.time * 30) % 6) * dir; c.fillStyle = '#9fe7ff'; c.beginPath(); c.moveTo(ax + 9 * dir, y); c.lineTo(ax - 7 * dir, y - 8); c.lineTo(ax - 7 * dir, y + 8); c.fill(); }
}
function drawHud(c) {
  if (game.state === 'title' || game.state === 'map') return;
  var lbl = game.mode === 'level' ? T('level', game.lvl + 1) : T('round', game.round);
  text(c, lbl, 480, 32, 28, '#fff');
  drawWind(c);
  if (game.mode === 'versus') { text(c, game.wins[0] + ' : ' + game.wins[1], 480, 106, 22, '#ffd75e'); }
  // big health bars for the humans
  var hs = game.f.filter(function (f) { return f.ctrl !== 'cpu'; });
  hs.forEach(function (f, n) {
    var x = n ? W - 320 : 20, col = colOf(f);
    c.fillStyle = 'rgba(20,10,40,.8)'; rr(c, x, 14, 300, 30, 12); c.fill();
    c.fillStyle = col; rr(c, x + 4, 18, 292 * f.hp / f.maxHp, 22, 9); c.fill();
    text(c, tagOf(f) + '  ' + Math.ceil(f.hp), n ? x + 290 : x + 10, 29, 17, '#fff', n ? 'right' : 'left');
  });
  if (game.mode === 'level') {
    var foes = game.f.filter(function (f) { return f.team === 1; }), left = foes.filter(alive).length;
    var x0 = W - 20 - foes.length * 46;
    foes.forEach(function (f, i) { var x = x0 + i * 46 + 20; c.globalAlpha = f.ko ? 0.35 : 1; var im = img(f.ch.head); c.fillStyle = f.boss ? '#ffd75e' : '#9a5bff'; c.beginPath(); c.arc(x, 30, 19, 0, 7); c.fill(); if (im) { var sc = 34 / im.width; c.save(); c.beginPath(); c.arc(x, 30, 16, 0, 7); c.clip(); c.drawImage(im, x - im.width * sc / 2, 30 - im.height * sc * 0.55, im.width * sc, im.height * sc); c.restore(); } c.globalAlpha = 1; if (f.ko) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 12, 18); c.lineTo(x + 12, 42); c.stroke(); } });
    if (left > 1) text(c, '×' + left, x0 - 8, 30, 18, '#fff', 'right');
    // ammo picker
    AMMO_ORDER.forEach(function (t, i) {
      var b = ammoBox(i), have = t === 'arrow' ? -1 : (game.ammo[t] || 0), locked = t !== 'arrow' && game.lvl < AMMO_UNLOCK[t];
      if (locked) return;
      var on = game.sel === t;
      c.fillStyle = on ? 'rgba(255,215,94,.9)' : 'rgba(20,10,40,.75)'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill();
      c.globalAlpha = have === 0 ? 0.35 : 1;
      c.save(); c.translate(b.x + b.w / 2, b.y + 28); if (t === 'arrow') c.rotate(-0.5); drawAmmoShape(c, t, t === 'arrow' ? 0.9 : 1); c.restore();
      text(c, have < 0 ? '∞' : '×' + have, b.x + b.w / 2, b.y + 54, 16, on ? '#3a1a10' : '#fff', 'center', false);
      text(c, String(i + 1), b.x + 10, b.y + 12, 12, on ? '#3a1a10' : '#cfc8e8', 'center', false);
      c.globalAlpha = 1;
    });
  }
  drawMini(c, UI.mute, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 10, y - 5); c.lineTo(x - 4, y - 5); c.lineTo(x + 4, y - 11); c.lineTo(x + 4, y + 11); c.lineTo(x - 4, y + 5); c.lineTo(x - 10, y + 5); c.fill(); if (muted) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 12, y - 12); c.lineTo(x + 12, y + 12); c.stroke(); } });
  drawMini(c, UI.pause, function (x, y) { c.fillStyle = '#fff'; c.fillRect(x - 8, y - 10, 6, 20); c.fillRect(x + 2, y - 10, 6, 20); });
  var first = game.mode === 'level' && game.lvl === 0 && SAVE.cleared === 0, hum = human('p1');
  if (first && game.state === 'fight' && hum && hum.aim.pow < 0.05 && game.projs.length === 0) {
    var t = game.time % 2, hx = 240 - t * 60, hy = 300 + t * 40;
    text(c, T('howTo'), 480, 210, 30, '#ffd75e');
    if (!isTouch) text(c, T('howToKeys'), 480, 250, 17, '#fff');
    c.globalAlpha = 0.85; c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, 14, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(240, 300); c.lineTo(hx, hy); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  if (game.mode === 'versus' && game.state === 'intro' && game.round === 1) {
    text(c, T('keysP1'), 250, 440, 16, '#ffb3a8'); text(c, T('keysP2'), 710, 440, 16, '#a8c8ff');
  }
}
function drawMini(c, b, fn) { c.fillStyle = 'rgba(20,10,40,.7)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill(); fn(b.x + b.w / 2, b.y + b.h / 2); }
function drawBanner(c) {
  var b = game.banner; if (!b) return;
  var k = Math.min(1, b.t / 0.2), s = b.short ? 1 + (1 - k) * 0.6 : 1;
  c.save(); c.translate(480, 200); c.scale(s, s); c.globalAlpha = b.short ? Math.max(0, 1 - Math.max(0, b.t - 0.5) / 0.3) : k;
  text(c, b.text, 0, 0, b.short ? 80 : 64, b.short ? '#ffd75e' : '#fff', 'center', '#4a1a3a');
  if (b.sub) { c.fillStyle = 'rgba(25,14,48,.85)'; rr(c, -220, 40, 440, 44, 22); c.fill(); fitText(c, b.sub, 0, 62, 28, 420, '#9fe7ff'); }
  c.restore(); c.globalAlpha = 1;
}
function drawTitle(c) {
  c.fillStyle = 'rgba(14,8,32,.55)'; c.fillRect(0, 0, W, H);
  var bob = Math.sin(game.time * 2) * 4;
  c.save(); c.translate(480, 110 + bob); c.rotate(-0.03); text(c, T('title'), 0, 0, 72, '#ffd75e', 'center', '#4a1a3a'); c.restore();
  text(c, T('tagline'), 480, 175, 24, '#fff');
  c.save(); c.translate(230, 180); c.rotate(-0.4); drawAmmoShape(c, 'arrow', 1.6); c.restore();
  c.save(); c.translate(730, 180); c.rotate(Math.PI + 0.4); drawAmmoShape(c, 'arrow', 1.6); c.restore();
  var nStars = SAVE.stars.reduce(function (a, b) { return a + (b || 0); }, 0);
  drawButton(c, UI.lv, '#ff7a3a', '#a8401a', T('onePlayer') + ' · ' + T('streetLevels'), 32, T('levelOf', Math.min(SAVE.cleared + 1, LV.length), LV.length) + '   ★ ' + T('bestStars', nStars, LV.length * 3));
  drawButton(c, UI.vs, '#2f86ff', '#1a4aa8', T('twoPlayers') + ' · ' + T('versus'), 30, T('sameScreen'));
  drawMini(c, UI.tmute, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 10, y - 5); c.lineTo(x - 4, y - 5); c.lineTo(x + 4, y - 11); c.lineTo(x + 4, y + 11); c.lineTo(x - 4, y + 5); c.lineTo(x - 10, y + 5); c.fill(); if (muted) { c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 12, y - 12); c.lineTo(x + 12, y + 12); c.stroke(); } });
  text(c, isTouch ? T('howTo') : T('howTo') + '  ·  ' + T('tapToStart'), 480, 500, 17, 'rgba(255,255,255,.85)');
}
function drawMap(c) {
  c.fillStyle = 'rgba(14,8,32,.78)'; c.fillRect(0, 0, W, H);
  text(c, T('map'), 480, 36, 36, '#ffd75e');
  text(c, T('mapSub'), 480, 72, 16, '#e8e0ff');
  c.strokeStyle = 'rgba(255,215,94,.35)'; c.lineWidth = 8; c.lineCap = 'round'; c.setLineDash([2, 16]); c.beginPath();
  for (var i = 0; i < LV.length; i++) { var n = mapNode(i); i ? c.lineTo(n.x, n.y) : c.moveTo(n.x, n.y); }
  c.stroke(); c.setLineDash([]);
  for (i = 0; i < LV.length; i++) {
    n = mapNode(i);
    var boss = LV[i].f.some(function (d) { return d[4]; }), open = i <= SAVE.cleared, cur = i === Math.min(SAVE.cleared, LV.length - 1), r = boss ? 34 : 28;
    if (cur) { c.strokeStyle = 'rgba(255,215,94,' + (0.5 + Math.sin(game.time * 5) * 0.4) + ')'; c.lineWidth = 5; c.beginPath(); c.arc(n.x, n.y, r + 8, 0, 7); c.stroke(); }
    c.fillStyle = !open ? '#3a3350' : boss ? '#e8453c' : '#ff7a3a'; c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(n.x, n.y - r * 0.3, r * 0.6, Math.PI, 0); c.fill();
    if (boss) { c.fillStyle = open ? '#ffd75e' : '#6a6280'; c.beginPath(); c.moveTo(n.x - 14, n.y - r + 2); c.lineTo(n.x - 14, n.y - r - 12); c.lineTo(n.x - 7, n.y - r - 5); c.lineTo(n.x, n.y - r - 16); c.lineTo(n.x + 7, n.y - r - 5); c.lineTo(n.x + 14, n.y - r - 12); c.lineTo(n.x + 14, n.y - r + 2); c.fill(); }
    text(c, String(i + 1), n.x, n.y + 1, boss ? 26 : 22, open ? '#fff' : '#8a82a0');
    var st = SAVE.stars[i] || 0;
    if (open && i < SAVE.cleared) for (var k = 0; k < 3; k++) drawStar(c, n.x - 16 + k * 16, n.y + r + 8, 7, k < st ? '#ffd75e' : 'rgba(255,255,255,.25)');
  }
  drawButton(c, UI.back, '#6a5a9a', '#3a2a6a', T('back'), 24);
  drawButton(c, UI.play, '#ff7a3a', '#a8401a', T('play') + ' ' + (Math.min(SAVE.cleared, LV.length - 1) + 1), 26);
}
function drawResult(c) {
  var r = game.result; if (!r) return;
  var k = Math.min(1, game.endT / 0.3);
  c.fillStyle = 'rgba(14,8,32,' + (0.6 * k) + ')'; c.fillRect(0, 0, W, H);
  c.save(); c.translate(480, 150); c.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
  var title = r.vs ? (r.winner ? T('p2wins') : T('p1wins')) : r.won ? (r.last ? T('allClear') : T('clear')) : T('lost');
  text(c, title, 0, 0, 64, r.vs ? (r.winner ? '#7ab4ff' : '#ff8a7a') : r.won ? '#ffd75e' : '#ff8a7a', 'center', '#4a1a3a');
  c.restore();
  if (!r.vs && r.won) for (var i = 0; i < 3; i++) { var t = clamp((game.endT - 0.3 - i * 0.25) / 0.2, 0, 1), sz = 30 * (i < r.stars ? (t < 1 ? 1 + (1 - t) * 0.8 : 1) : 1); drawStar(c, 400 + i * 80, 250, sz, i < r.stars && t > 0 ? '#ffd75e' : 'rgba(255,255,255,.2)'); }
  if (!r.vs && !r.won) text(c, T('level', game.lvl + 1), 480, 250, 30, '#fff');
  var primary = r.vs ? T('rematch') : r.won ? (r.last ? T('menu') : T('next')) : T('retry');
  drawButton(c, UI.next, '#ff7a3a', '#a8401a', primary + ' ▶', 30);
  drawButton(c, UI.menu, '#6a5a9a', '#3a2a6a', r.vs ? T('menu') : T('mapBtn'), 26);
  if (!isTouch) text(c, T('pressSpace', primary) + (r.vs ? '' : '  ·  R = ' + T('retry')), 480, 462, 17, 'rgba(255,255,255,.85)');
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
  game.stuck.forEach(function (s) { c.globalAlpha = Math.max(0, 1 - Math.max(0, s.t - 7) / 1.5); c.save(); c.translate(s.x, s.y); c.rotate(s.ang); c.translate(-14, 0); drawAmmoShape(c, 'arrow', 0.9); c.restore(); });
  c.globalAlpha = 1;
  game.gifts.forEach(function (g) { drawGift(c, g); });
  game.f.forEach(function (f) { drawFighter(c, f); });
  game.f.forEach(function (f) { if (game.state === 'fight' || game.state === 'intro') drawAimGuide(c, f); });
  game.projs.forEach(function (q) { drawProj(c, q); });
  game.rings.forEach(function (r) { c.strokeStyle = 'rgba(255,215,94,' + (1 - r.t / 0.35) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.stroke(); });
  game.fx.forEach(function (p) { c.globalAlpha = Math.max(0, 1 - p.t / p.life); if (p.star) drawStar(c, p.x, p.y, 5, p.color); else if (p.crumb) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; rr(c, -p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.8, 1.5); c.fill(); c.restore(); } else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, 3, 0, 7); c.fill(); } });
  c.globalAlpha = 1;
  game.texts.forEach(function (t) { var k = t.t < 0.1 ? 1 + (0.1 - t.t) * 5 : 1; c.globalAlpha = Math.max(0, 1 - Math.max(0, t.t - 0.7) / 0.3); c.save(); c.translate(t.x, t.y); c.scale(k, k); c.rotate(-0.06); text(c, t.text, 0, 0, t.size, t.color, 'center', '#2a1030'); c.restore(); });
  c.globalAlpha = 1;
  c.restore();
  if (game.flashT > 0) { c.fillStyle = 'rgba(255,240,180,' + game.flashT + ')'; c.fillRect(0, 0, W, H); }
  c.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
  drawHud(c); drawBanner(c);
  if (game.state === 'title') drawTitle(c);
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
  game: function () { return game; }, save: function () { return SAVE; }, startLevel: startLevel, startVersus: startVersus, toMap: toMap, toTitle: toTitle,
  // run the simulation without rendering; returns seconds simulated
  run: function (secs) { var t = 0; while (t < secs) { stepGame(DT); stepFx(DT); game.freeze = 0; if (game.state === 'result') game.endT += DT; t += DT; } return t; },
  // aim a perfect-ish shot for a human at a target point (used by tests)
  solve: function (slot, tx, ty) { var f = human(slot); var best = 1e9, ba = 0, bp = 1; [1, 0.9, 0.8, 0.7].forEach(function (pw) { for (var a = -1.4; a <= 0.6; a += 0.01) { var e = simShot(f, a, pw, 'arrow', tx, ty, 1, false); if (e < best) { best = e; ba = a; bp = pw; } } }); return { a: ba, pow: bp, err: best }; },
  launchFrom: function (slot) { var f = human(slot), s = shoulder(f); return { x: s.x, y: s.y, face: f.face }; },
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
