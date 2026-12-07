// Night Market Brawl — v1 feel prototype. Plain canvas, own tiny verlet physics, no build step.
(function () {
'use strict';

// ───────────────────────── basics ─────────────────────────
var W = 960, H = 540;
var LANG = (/[?&]lang=(\w+)/.exec(location.search) || [])[1] || 'en';
var STR = window.NMB_STRINGS || { en: {} };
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
function sign(v) { return v < 0 ? -1 : 1; }
var DT = 1 / 120, GRAV = 2300;

// ───────────────────────── stage ─────────────────────────
var FLOOR = { x0: 120, x1: 840, y: 420, solid: true };
var PLATS = [
  FLOOR,
  { x0: 205, x1: 375, y: 292, solid: false },   // left awning (jump through)
  { x0: 585, x1: 755, y: 292, solid: false },   // right awning
];
function outOfBounds(p) { return p.y > H + 90 || p.x < -140 || p.x > W + 140; }

// ───────────────────────── weapons ─────────────────────────
var WEAPONS = {
  fist:   { len: 4,  rad: 7,  mass: 0.42, style: 'thrust', swing: 0.09, cool: 0.10, lunge: 160, dur: 0, reach: 46 },
  wok:    { len: 34, rad: 13, mass: 1.0,  style: 'arc',    swing: 0.17, cool: 0.16, lunge: 120, dur: 9, reach: 72, block: true },
  skewer: { len: 50, rad: 5,  mass: 0.55, style: 'thrust', swing: 0.085, cool: 0.10, lunge: 230, dur: 14, reach: 96 },
};

// ───────────────────────── art ─────────────────────────
var IMG = {};
function img(name) {
  if (!IMG[name]) { var im = new Image(); im.src = 'art/' + name + '.webp'; IMG[name] = im; }
  var i2 = IMG[name]; return i2.complete && i2.naturalWidth ? i2 : null;
}
['head-hero', 'head-d', 'head-d-sad', 'head-d-happy', 'food-3', 'pw-scooter', 'obs-table', 'obs-stools', 'obs-banner', 'pw-lantern'].forEach(img);
var CHARS = {
  hero: { head: 'head-hero', sad: 'head-hero', shirt: '#2fa36b', shirt2: '#22805a', pants: '#2b3350', skin: '#f6c9a0', apron: '#ff5a4a' },
  dad:  { head: 'head-d', sad: 'head-d-sad', win: 'head-d-happy', shirt: '#d8473f', shirt2: '#a8322c', pants: '#3a3550', skin: '#f2c19a', apron: '#4a8ef0' },
};

// ───────────────────────── fighter (active ragdoll) ─────────────────────────
// Points: 0 pelvis, 1 chest, 2 head, 3 front elbow, 4 front hand, 5 back elbow, 6 back hand, 7 knee L, 8 foot L, 9 knee R, 10 foot R
var LEG = 38, TORSO = 30, NECK = 24, UA = 19, FA = 19, THIGH = 20, SHIN = 20;
var MASS = [4, 2.2, 1.6, 0.8, 0.8, 0.8, 0.8, 1, 1, 1, 1];
var RAD = [13, 15, 19, 5, 6, 5, 6, 5, 6, 5, 6];
var BONES = [[0, 1, TORSO], [1, 2, NECK], [1, 3, UA], [3, 4, FA], [1, 5, UA], [5, 6, FA], [0, 7, THIGH], [7, 8, SHIN], [0, 9, THIGH], [9, 10, SHIN]];

function makeFighter(id, x, face, ch, ctrl) {
  var f = { id: id, ch: CHARS[ch], ctrl: ctrl, face: face, hp: 100, pts: [], weapon: 'fist', dur: 0,
    rag: 0, stunAll: false, ground: false, coyote: 0, dropT: 0, phase: 0, atk: { st: 'idle', t: 0, charge: 0, hit: false }, ko: false, out: false,
    inp: { l: 0, r: 0, jump: 0, down: 0, atk: 0 }, prevAtk: 0, prevJump: 0, flash: 0, hits: 0, lastTip: null, tip: { x: 0, y: 0 }, tipV: { x: 0, y: 0 },
    ai: ctrl === 'cpu' ? { t: 0, plan: 'approach', want: 0.5, back: 0, jumpT: 0, react: 0 } : null, wins: 0, recover: 0, armor: 0 };
  var y = FLOOR.y - LEG;
  var off = [[0, 0], [0, -TORSO], [0, -TORSO - NECK], [6 * face, -TORSO + 14], [14 * face, -TORSO + 28], [-6 * face, -TORSO + 14], [-12 * face, -TORSO + 28], [4, 18], [4, 38], [-4, 18], [-4, 38]];
  for (var i = 0; i < 11; i++) f.pts.push({ x: x + off[i][0], y: y + off[i][1], px: x + off[i][0], py: y + off[i][1] });
  return f;
}
function P(f, i) { return f.pts[i]; }
function vel(p) { return { x: (p.x - p.px) / DT, y: (p.y - p.py) / DT }; }
function addVel(p, vx, vy) { p.px -= vx * DT; p.py -= vy * DT; }
function setVel(p, vx, vy) { p.px = p.x - vx * DT; p.py = p.y - vy * DT; }

function groundUnder(x, y, reach, dropping) {
  var best = null;
  for (var i = 0; i < PLATS.length; i++) {
    var pl = PLATS[i];
    if (x < pl.x0 || x > pl.x1) continue;
    if (!pl.solid && dropping) continue;
    if (pl.y >= y - 6 && pl.y <= y + reach && (!best || pl.y < best.y)) best = pl;
  }
  return best;
}

function stepFighter(f, foe) {
  var pel = P(f, 0), ch = P(f, 1), hd = P(f, 2);
  var W8 = WEAPONS[f.weapon];
  if (f.flash > 0) f.flash -= DT;
  if (f.dropT > 0) f.dropT -= DT;
  if (f.armor > 0) f.armor -= DT;
  var ragdoll = f.rag > 0 || f.ko;
  if (f.rag > 0) { f.rag -= DT; if (f.rag <= 0) f.recover = 0.18; }
  if (f.flinch > 0) f.flinch -= DT;

  // verlet integrate
  for (var i = 0; i < 11; i++) {
    var p = f.pts[i], damp = ragdoll ? 0.992 : 0.99;
    var vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
    p.px = p.x; p.py = p.y;
    p.x += vx; p.y += vy + GRAV * DT * DT;
  }

  var inp = f.inp, move = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  var jumpPress = inp.jump && !f.prevJump; f.prevJump = inp.jump;
  if (inp.down && jumpPress) { f.dropT = 0.3; jumpPress = false; }
  var atkPress = inp.atk && !f.prevAtk, atkRelease = !inp.atk && f.prevAtk; f.prevAtk = inp.atk;

  if (!ragdoll) {
    // face the opponent unless mid-swing
    if (f.atk.st === 'idle' || f.atk.st === 'wind') { if (foe && !foe.out) f.face = sign(P(foe, 0).x - pel.x); else if (move) f.face = move; }
    var gr = groundUnder(pel.x, pel.y, LEG + 14, f.dropT > 0);
    var vy0 = (pel.y - pel.py) / DT;
    f.ground = !!gr && vy0 > -120;
    if (f.ground) { f.coyote = 0.08; f.airJump = 1; } else f.coyote -= DT;
    var spd = f.atk.st === 'wind' ? 190 : 290;
    if (f.flinch > 0) spd *= 0.4;
    var vx0 = (pel.x - pel.px) / DT, ax = f.ground ? 0.3 : 0.16;
    if (f.recover > 0) { f.recover -= DT; spd *= 0.5; }
    var nvx = vx0 + (move * spd - vx0) * ax;
    if (f.ground) {
      var ty = gr.y - LEG;
      pel.y = lerp(pel.y, ty, 0.35);
      setVel(pel, nvx, Math.min(0, (ty - pel.y) / DT * 0.2));
    } else setVel(pel, nvx, vy0);
    if (jumpPress && (f.coyote > 0 || f.airJump > 0)) {
      if (f.coyote > 0) f.coyote = 0; else { f.airJump = 0; sparks(pel.x, pel.y + 30, '#fff', 6); }
      f.ground = false;
      setVel(pel, nvx, -780);
      [1, 2, 3, 4, 5, 6].forEach(function (k) { var q = P(f, k); setVel(q, vel(q).x, -700); });
      sfx('jump');
    }
    // keep the upper body over the hips (springy, so it wobbles)
    var lean = clamp(nvx / 900, -0.35, 0.35) + (f.atk.st === 'swing' ? 0.25 * f.face : 0) + (f.atk.st === 'wind' ? -0.12 * f.face : 0);
    var k = f.recover > 0 ? 0.15 : 0.38;
    ch.x += (pel.x + Math.sin(lean) * TORSO - ch.x) * k;
    ch.y += (pel.y - Math.cos(lean) * TORSO - ch.y) * k;
    hd.x += (ch.x + Math.sin(lean * 1.3) * NECK - hd.x) * k * 0.6;
    hd.y += (ch.y - NECK - hd.y) * k * 0.6;

    // legs: simple walk cycle on the ground, tucked in the air
    var fl = P(f, 8), fr = P(f, 10);
    if (f.ground) {
      f.phase += Math.abs(nvx) * DT * 0.075;
      var st = Math.abs(nvx) > 20 ? 13 : 0;
      var gy = gr.y - 6;
      fl.x += (pel.x + Math.sin(f.phase) * st + 4 - fl.x) * 0.45; fl.y += (gy - Math.max(0, Math.cos(f.phase)) * 8 * (st ? 1 : 0) - fl.y) * 0.45;
      fr.x += (pel.x - Math.sin(f.phase) * st - 4 - fr.x) * 0.45; fr.y += (gy - Math.max(0, -Math.cos(f.phase)) * 8 * (st ? 1 : 0) - fr.y) * 0.45;
    } else {
      fl.x += (pel.x + 9 - fl.x) * 0.2; fl.y += (pel.y + LEG * 0.75 - fl.y) * 0.2;
      fr.x += (pel.x - 7 - fr.x) * 0.2; fr.y += (pel.y + LEG * 0.8 - fr.y) * 0.2;
    }
    // knees bend forward
    P(f, 7).x += f.face * 1.2; P(f, 9).x += f.face * 1.2;

    // attack state machine
    var a = f.atk;
    a.t += DT;
    if (atkPress) f.buf = 0.2; else if (f.buf > 0) f.buf -= DT;
    if (a.st === 'idle' && f.buf > 0 && !(f.flinch > 0)) { f.buf = 0; a.st = 'wind'; a.t = 0; a.charge = 0; }
    else if (a.st === 'wind') {
      a.charge = clamp((a.t - 0.06) / 0.5, 0, 1);
      if (!inp.atk || atkRelease) { a.st = 'swing'; a.t = 0; a.hit = false; a.power = a.charge;
        addVel(pel, f.face * W8.lunge * (0.6 + a.charge * 0.8), 0); sfx('whoosh', a.charge); }
    } else if (a.st === 'swing' && a.t >= W8.swing * (1 - 0.3 * a.power)) { a.st = 'recover'; a.t = 0; }
    else if (a.st === 'recover' && a.t >= W8.cool) { a.st = 'idle'; a.t = 0; }
    driveArms(f, W8);
  } else {
    f.ground = false;
    if (f.atk.st !== 'idle') { f.atk.st = 'idle'; f.atk.t = 0; }
  }

  // bones
  for (var it = 0; it < 4; it++) {
    for (var b = 0; b < BONES.length; b++) solve(f, BONES[b][0], BONES[b][1], BONES[b][2]);
    if (ragdoll) { minDist(f, 0, 2, TORSO + NECK * 0.7); minDist(f, 8, 2, 50); minDist(f, 10, 2, 50); }
  }
  // world
  for (i = 0; i < 11; i++) collidePoint(f.pts[i], RAD[i], ragdoll || i === 2 || i === 1 || i === 4 || i === 6, f.dropT > 0);
  // weapon tip
  var prevTip = f.lastTip;
  f.tip = weaponTip(f);
  if (prevTip) f.tipV = { x: (f.tip.x - prevTip.x) / DT, y: (f.tip.y - prevTip.y) / DT };
  f.lastTip = { x: f.tip.x, y: f.tip.y };
  if (!f.out && outOfBounds(pel)) { f.out = true; onOut(f); }
}

function driveArms(f, W8) {
  var ch = P(f, 1), hand = P(f, 4), bh = P(f, 6), a = f.atk, R = UA + FA, sx = ch.x + f.face * 4, sy = ch.y + 4;
  var tx, ty, k = 0.22;
  if (W8.style === 'arc') {
    var ang;
    if (a.st === 'wind') ang = lerp(-1.2, -2.5, Math.min(1, a.t / 0.18));
    else if (a.st === 'swing') { var u = clamp(a.t / (W8.swing * (1 - 0.3 * a.power)), 0, 1); ang = lerp(-2.5, 1.1, u * u * (3 - 2 * u)); k = 0.62 + 0.25 * a.power; }
    else if (a.st === 'recover') ang = 1.0;
    else ang = 0.55 + Math.sin(game.time * 3 + f.id) * 0.08;
    tx = sx + Math.cos(ang) * R * f.face; ty = sy + Math.sin(ang) * R;
  } else {
    if (a.st === 'wind') { tx = sx - f.face * (8 + 6 * a.charge); ty = sy + 8; k = 0.3; }
    else if (a.st === 'swing') { tx = sx + f.face * (R + 10); ty = sy + 2; k = 0.7; }
    else if (a.st === 'recover') { tx = sx + f.face * R * 0.8; ty = sy + 6; }
    else { tx = sx + f.face * 14; ty = sy + 18 + Math.sin(game.time * 3 + f.id) * 2; }
  }
  hand.x += (tx - hand.x) * k; hand.y += (ty - hand.y) * k;
  // back arm: loose swing for balance
  bh.x += (ch.x - f.face * 12 + Math.sin(f.phase) * 6 - bh.x) * 0.12; bh.y += (ch.y + 26 - bh.y) * 0.12;
  P(f, 3).y += 0.6; P(f, 5).y += 0.6;
}
function weaponTip(f) {
  var W8 = WEAPONS[f.weapon], hand = P(f, 4), el = P(f, 3);
  var dx = hand.x - el.x, dy = hand.y - el.y, l = Math.hypot(dx, dy) || 1;
  if (f.weapon === 'skewer' && !(f.rag > 0)) { dx = lerp(dx / l, f.face, 0.6); dy = dy / l * 0.4; l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
  else { dx /= l; dy /= l; }
  return { x: hand.x + dx * W8.len, y: hand.y + dy * W8.len, dx: dx, dy: dy };
}
function solve(f, i, j, len) {
  var a = f.pts[i], b = f.pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
  var diff = (d - len) / d, wa = 1 / MASS[i], wb = 1 / MASS[j], s = wa + wb;
  a.x += dx * diff * wa / s; a.y += dy * diff * wa / s;
  b.x -= dx * diff * wb / s; b.y -= dy * diff * wb / s;
}
function minDist(f, i, j, len) {
  var a = f.pts[i], b = f.pts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
  if (d >= len) return;
  var diff = (d - len) / d * 0.5;
  a.x += dx * diff; a.y += dy * diff; b.x -= dx * diff; b.y -= dy * diff;
}
function collidePoint(p, r, active, dropping) {
  if (!active) return;
  for (var i = 0; i < PLATS.length; i++) {
    var pl = PLATS[i];
    if (p.x < pl.x0 - r * 0.5 || p.x > pl.x1 + r * 0.5) continue;
    if (!pl.solid && dropping) continue;
    if (p.y + r > pl.y && p.py + r <= pl.y + 4) {
      p.y = pl.y - r;
      var vx = p.x - p.px; p.px = p.x - vx * 0.8; // friction
      if (p.py > p.y) p.py = p.y + (p.py - p.y) * -0.25; // tiny bounce
    } else if (pl.solid && p.y + r > pl.y + 4 && p.y < pl.y + 60) {
      // sides of the stage block
      if (p.x < pl.x0 + 10) p.x = pl.x0 - r * 0.5; else if (p.x > pl.x1 - 10) p.x = pl.x1 + r * 0.5;
    }
  }
}

// ───────────────────────── hits ─────────────────────────
function segDist(px, py, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return { d: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t: t };
}
function checkHits(att, def) {
  if (def.ko || def.out || att.ko) return;
  var a = att.atk, W8 = WEAPONS[att.weapon];
  var swinging = a.st === 'swing' || (a.st === 'recover' && a.t < 0.04);
  var tipSpd = Math.hypot(att.tipV.x, att.tipV.y);
  var flail = att.rag > 0 && tipSpd > 1100 && att.weapon !== 'fist';
  if ((!swinging || a.hit) && !flail) return;
  if (flail && att.flailCd > 0) return;
  var hand = P(att, 4), tip = att.tip;
  var parts = [2, 1, 0];
  for (var n = 0; n < 3; n++) {
    var pi = parts[n], q = P(def, pi), sd = segDist(q.x, q.y, hand.x, hand.y, tip.x, tip.y);
    if (sd.d > RAD[pi] + W8.rad) continue;
    var qv = vel(q), rv = Math.hypot(att.tipV.x - qv.x, att.tipV.y - qv.y);
    var power = Math.max(380, rv) * W8.mass * (1 + 0.35 * (a.power || 0));
    var sweet = att.weapon !== 'fist' && sd.t > 0.65 && (a.power || 0) > 0.75;
    var dmg = power / 175 * (pi === 2 ? 1.25 : 1) * (sweet ? 1.3 : 1);
    dmg = clamp(dmg, 1.5, 34);
    a.hit = true; att.flailCd = 0.3;
    // wok block: facing the hit, not swinging
    var blocked = def.weapon === 'wok' && def.rag <= 0 && def.atk.st === 'idle' && sign(P(att, 0).x - P(def, 0).x) === def.face;
    var dir = norm(att.tipV.x * 0.55 + att.face * 900 * 0.45, att.tipV.y * 0.4 - 520);
    if (blocked) {
      dmg *= 0.2; hurt(def, dmg, dir, power * 0.12, 0, pi);
      hurt(att, 0, { x: -dir.x, y: -0.4 }, 380, 0.4, 1);
      wearWeapon(def, 1); wearWeapon(att, 1);
      pop(T('clang'), (tip.x + q.x) / 2, q.y - 30, '#9fe7ff', 30); sparks(tip.x, tip.y, '#ffe9a8', 16);
      sfx('clang'); game.freeze = 0.07; game.shake = 0.3;
      return;
    }
    var kbScale = 0.45 + Math.pow((100 - Math.max(0, def.hp - dmg)) / 100, 1.6) * 2.4;
    // only big hits (or hits on a nearly beaten fighter) knock you limp; small ones just make you flinch
    var big = dmg >= 11 || (def.hp - dmg < 35 && dmg >= 6);
    var stun = big ? clamp(0.25 + dmg * 0.025, 0.3, 0.9) : 0;
    if (!big) { def.flinch = 0.2; def.atk.st = 'idle'; def.atk.t = 0; }
    hurt(def, dmg, dir, Math.min(1900, power * 0.16 * kbScale * (big ? 1 : 0.6)), stun, pi);
    att.hits++;
    wearWeapon(att, 1);
    if (dmg >= 14 && def.weapon !== 'fist' && Math.random() < 0.5) dropWeapon(def, dir);
    var word = sweet ? T('crit') : att.weapon === 'wok' ? (pi === 2 ? T('bonk') : T('wham')) : att.weapon === 'skewer' ? T('poke') : T('smack');
    pop(word, q.x, q.y - 40, sweet ? '#ffd75e' : '#fff', 18 + dmg * 0.9);
    sparks(q.x, q.y, att.weapon === 'wok' ? '#ffd75e' : '#ff9a7a', 6 + dmg | 0);
    sfx(att.weapon === 'wok' ? 'bonk' : att.weapon === 'skewer' ? 'poke' : 'smack', dmg / 30);
    game.freeze = 0.035 + dmg * 0.0035; game.shake = Math.min(1, dmg / 22);
    if (dmg > (game.best ? game.best.dmg : 0)) game.best = { dmg: Math.round(dmg), by: att.id, w: att.weapon };
    return;
  }
}
function norm(x, y) { var l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }
function hurt(f, dmg, dir, kb, stun, part) {
  if (dmg > 0) { f.hp = Math.max(0, f.hp - dmg); f.flash = 0.12; }
  f.lastHitT = game.time; f.lastKb = Math.round(kb);
  for (var i = 0; i < 11; i++) addVel(f.pts[i], dir.x * kb * (i === part ? 1.3 : 1), dir.y * kb * (i === part ? 1.3 : 1));
  if (stun) { f.rag = Math.max(f.rag, stun); f.atk.st = 'idle'; }
  if (f.hp <= 0 && !f.ko) { f.ko = true; onKO(f); }
}
function wearWeapon(f, n) {
  if (f.weapon === 'fist') return;
  f.dur -= n;
  if (f.dur <= 0) { sparks(f.tip.x, f.tip.y, '#cfc6b8', 14); sfx('break'); f.weapon = 'fist'; }
}
function dropWeapon(f, dir) {
  var t = f.tip;
  game.items.push({ type: f.weapon, dur: f.dur, x: t.x, y: t.y, vx: dir.x * 400 + rnd(-80, 80), vy: -500, ang: 0, va: rnd(-14, 14), cool: 0.6 });
  f.weapon = 'fist';
}

// ───────────────────────── items, hazard ─────────────────────────
function spawnItem() {
  var types = ['wok', 'skewer'];
  game.items.push({ type: types[(Math.random() * 2) | 0], dur: 0, x: rnd(FLOOR.x0 + 60, FLOOR.x1 - 60), y: -40, vx: 0, vy: 0, ang: 0, va: rnd(-3, 3), cool: 0, chute: true });
}
function stepItems() {
  for (var i = game.items.length - 1; i >= 0; i--) {
    var it = game.items[i];
    if (it.cool > 0) it.cool -= DT;
    it.vy += GRAV * DT * (it.chute ? 0.12 : 1);
    if (it.chute) it.vy = Math.min(it.vy, 140);
    it.x += it.vx * DT; it.y += it.vy * DT; it.ang += it.va * DT;
    var landed = false;
    for (var k = 0; k < PLATS.length; k++) {
      var pl = PLATS[k];
      if (it.x > pl.x0 && it.x < pl.x1 && it.y > pl.y - 8 && it.y - it.vy * DT <= pl.y - 8) { it.y = pl.y - 8; it.vy = 0; it.vx *= 0.6; it.va = 0; it.ang *= 0.8; landed = true; it.chute = false; }
    }
    if (landed) it.vx *= 0.9;
    if (it.y > H + 60) { game.items.splice(i, 1); continue; }
    if (it.cool > 0) continue;
    for (var f = 0; f < 2; f++) {
      var fi = game.f[f];
      if (fi.weapon !== 'fist' || fi.rag > 0 || fi.ko) continue;
      var pel = P(fi, 0), hand = P(fi, 4);
      if (Math.hypot(pel.x - it.x, pel.y + 20 - it.y) < 46 || Math.hypot(hand.x - it.x, hand.y - it.y) < 30) {
        fi.weapon = it.type; fi.dur = it.dur || WEAPONS[it.type].dur; game.items.splice(i, 1);
        pop(T('w_' + it.type), pel.x, pel.y - 90, '#ffd75e', 20); sfx('pickup');
        break;
      }
    }
  }
}
function stepScooter() {
  var s = game.scooter;
  if (!s) {
    game.scooterT -= DT;
    if (game.scooterT <= 0) { var from = Math.random() < 0.5 ? -1 : 1; game.scooter = { warn: 1.6, dir: -from, x: from < 0 ? FLOOR.x0 - 120 : FLOOR.x1 + 120, hit: {} }; sfx('horn'); }
    return;
  }
  if (s.warn > 0) { s.warn -= DT; if (s.warn <= 0) sfx('horn'); return; }
  s.x += s.dir * 720 * DT;
  game.f.forEach(function (f) {
    if (s.hit[f.id] || f.out) return;
    var pel = P(f, 0), foot = Math.max(P(f, 8).y, P(f, 10).y);
    if (Math.abs(pel.x - s.x) < 48 && foot > FLOOR.y - 40 && pel.y < FLOOR.y + 10) {
      s.hit[f.id] = 1; f.scootHit = 1;
      hurt(f, 10, norm(s.dir, -0.75), 1050, 0.9, 8);
      pop(T('wham'), pel.x, pel.y - 70, '#c9a6ff', 30); sfx('bonk', 0.5); game.shake = 0.7; game.freeze = 0.06;
    }
  });
  if (s.x < FLOOR.x0 - 200 || s.x > FLOOR.x1 + 200) { game.scooter = null; game.scooterT = rnd(13, 19); }
}

// ───────────────────────── CPU opponent ─────────────────────────
function thinkCPU(me, foe, dt) {
  var ai = me.ai, inp = me.inp;
  ai.t -= dt; ai.back -= dt; ai.jumpT -= dt;
  inp.jump = 0;
  if (me.rag > 0 || me.ko) { inp.l = inp.r = inp.atk = 0; return; }
  if (ai.t > 0) return;
  ai.t = rnd(0.12, 0.22) * (game.mode === 'demo' ? 1.2 : 1);
  if (ai.rest > 0) ai.rest -= 0.15;
  var pel = P(me, 0), fp = P(foe, 0), dx = fp.x - pel.x, adx = Math.abs(dx), W8 = WEAPONS[me.weapon];
  var go = 0, att = me.atk.st === 'wind';
  // grab a weapon if we have none and one is near
  var target = null;
  if (me.weapon === 'fist') game.items.forEach(function (it) { if (it.cool <= 0 && !it.chute && Math.abs(it.x - pel.x) < 360 && (!target || Math.abs(it.x - pel.x) < Math.abs(target.x - pel.x))) target = it; });
  var center = (FLOOR.x0 + FLOOR.x1) / 2;
  var nearEdge = pel.x < FLOOR.x0 + 85 || pel.x > FLOOR.x1 - 85;
  if (nearEdge && !(adx < 60 && sign(dx) === sign(center - pel.x))) go = sign(center - pel.x);         // stay away from the edge
  else if (target && adx > 70) { go = sign(target.x - pel.x); if (target.y < pel.y - 60 && Math.abs(target.x - pel.x) < 90) inp.jump = 1; }
  else if (ai.back > 0) go = -sign(dx);
  else if (foe.rag > 0 && adx < W8.reach + 40) { go = sign(dx) * (adx > W8.reach * 0.7 ? 1 : 0); }
  else if (adx > W8.reach) go = sign(dx);
  else if (adx < W8.reach * 0.45) go = -sign(dx) * (Math.random() < 0.5 ? 1 : 0);
  // don't get trapped on the edge side: jump over the foe
  var meEdge = Math.min(pel.x - FLOOR.x0, FLOOR.x1 - pel.x), foeEdge = Math.min(fp.x - FLOOR.x0, FLOOR.x1 - fp.x);
  if (meEdge < 110 && meEdge < foeEdge && adx < 120 && ai.jumpT <= 0 && me.ground) { inp.jump = 1; go = sign(dx); ai.jumpT = 1.2; }
  if (fp.y < pel.y - 70 && adx < 140 && ai.jumpT <= 0 && me.ground) { inp.jump = 1; ai.jumpT = 0.9; }
  if (Math.random() < 0.01 && me.ground) inp.jump = 1;
  if (pel.x < FLOOR.x0 || pel.x > FLOOR.x1) { go = sign(center - pel.x); inp.atk = 0; inp.l = go < 0 ? 1 : 0; inp.r = go > 0 ? 1 : 0; if (!me.ground && (pel.y - pel.py) > 0 && me.airJump > 0 && pel.y > FLOOR.y - 90) inp.jump = 1; }
  inp.l = go < 0 ? 1 : 0; inp.r = go > 0 ? 1 : 0;
  // attacks
  var inRange = adx < W8.reach + 26 && Math.abs(fp.y - pel.y) < 90;
  var blockIt = me.weapon === 'wok' && foe.atk.st === 'wind' && adx < 140 && Math.random() < 0.55 * game.cpuSkill;
  if (blockIt) { inp.atk = 0; inp.l = inp.r = 0; return; }
  if (att) {
    if (inRange && (me.atk.charge >= ai.want || foe.rag > 0)) inp.atk = 0;
    else if (me.atk.t > 1.2) inp.atk = 0;
    else inp.atk = 1;
  } else if (me.atk.st === 'idle') {
    var outward = sign(dx) !== sign(center - pel.x) && Math.min(pel.x - FLOOR.x0, FLOOR.x1 - pel.x) < 70;
    if (adx < W8.reach + 100 && Math.random() < 0.35 && !outward && !(ai.rest > 0)) { inp.atk = 1; ai.rest = rnd(0.4, 1.0) / game.cpuSkill; ai.want = Math.random() < 0.35 ? 0 : rnd(0.3, 1) * game.cpuSkill; }
    else inp.atk = 0;
  } else inp.atk = 0;
  if (me.hits !== ai.lastHits) { ai.lastHits = me.hits; if (Math.random() < 0.4) ai.back = rnd(0.2, 0.5); }
}

// ───────────────────────── match flow ─────────────────────────
var game = { state: 'title', mode: 'cpu', time: 0, f: [], items: [], fx: [], texts: [], freeze: 0, shake: 0, slow: 1, round: 1, roundT: 60, banner: null, itemT: 3, scooterT: 15, scooter: null, cpuSkill: 0.8, best: null };
function setupRound() {
  var cpu1 = game.mode === 'demo';
  game.f = [makeFighter(0, 300, 1, 'hero', cpu1 ? 'cpu' : 'p1'), makeFighter(1, 660, -1, 'dad', game.mode === 'pvp' ? 'p2' : 'cpu')];
  game.f[0].wins = game.wins[0]; game.f[1].wins = game.wins[1];
  game.items = []; game.fx = []; game.texts = []; game.scooter = null; game.scooterT = rnd(12, 16); game.itemT = 1.2;
  game.roundT = 60; game.roundOver = false; game.slow = 1;
  game.state = 'intro'; game.banner = { text: T('round', game.round), t: 0 };
  spawnItem();
}
function startMatch(mode) {
  game.mode = mode; game.round = 1; game.wins = [0, 0]; game.best = null; game.cpuSkill = mode === 'demo' ? 0.7 : 0.6;
  setupRound(); sfx('bell');
  if (mode !== 'demo') ADS.gameplayStart();
}
function onKO(f) { if (game.state !== 'fight') return; game.slow = 0.25; endRound(1 - f.id, T('ko')); sfx('cheer'); }
function onOut(f) { if (game.state !== 'fight') return; endRound(1 - f.id, T('ringOut')); sfx('fall'); sfx('cheer'); game.shake = 0.6; }
function endRound(winner, why) {
  game.state = 'roundEnd'; game.endT = 0;
  if (winner >= 0) game.wins[winner]++;
  game.f[0].wins = game.wins[0]; game.f[1].wins = game.wins[1];
  game.banner = { text: why, t: 0, sub: winner >= 0 ? T('roundWin', nameOf(winner)) : T('draw') };
  game.lastWinner = winner;
}
function nameOf(i) { if (game.mode === 'pvp') return i ? T('p2') : T('p1'); return i ? T('cpu') : T('you'); }
function afterRound() {
  if (game.wins[0] >= 2 || game.wins[1] >= 2 || game.round >= 5) {
    game.state = game.mode === 'demo' ? 'title' : 'matchEnd'; game.endT = 0;
    if (game.mode === 'demo') { startMatch('demo'); game.state = 'title'; return; }
    game.banner = null; ADS.gameplayStop(); ADS.showInterstitial('match_end'); sfx('bell');
    saveStats();
    return;
  }
  game.round++; setupRound(); sfx('bell');
}
function stepGame(dt) {
  game.time += dt;
  if (game.state === 'intro') { game.banner.t += dt; if (game.banner.t > 1.5) { game.state = 'fight'; game.banner = { text: T('fight'), t: 0, short: true }; sfx('bell'); } }
  if (game.banner && game.banner.short) { game.banner.t += dt; if (game.banner.t > 0.8) game.banner = null; }
  var fighting = game.state === 'fight' || game.state === 'roundEnd' || game.state === 'intro' || (game.state === 'title');
  if (game.state === 'fight') {
    game.roundT -= dt;
    if (game.roundT <= 0) { var a = game.f[0].hp, b = game.f[1].hp; endRound(a === b ? -1 : a > b ? 0 : 1, T('timeUp')); }
    game.itemT -= dt;
    if (game.itemT <= 0) { game.itemT = rnd(6, 9); if (game.items.length < 2) spawnItem(); }
  }
  if (game.state === 'roundEnd') {
    game.endT += dt; game.banner.t += dt;
    if (game.endT > 0.9) game.slow = Math.min(1, game.slow + dt);
    if (game.endT > 2.6) afterRound();
  }
  if (game.state === 'title' && game.mode === 'demo') {
    if (game.titleT === undefined) game.titleT = 0;
    if (game.f.length && (game.f[0].out || game.f[1].out || game.f[0].ko || game.f[1].ko)) { game.titleT += dt; if (game.titleT > 2) { game.titleT = 0; game.round = 1; game.wins = [0, 0]; setupRound(); game.state = 'title'; } }
    game.itemT -= dt; if (game.itemT <= 0) { game.itemT = rnd(5, 8); if (game.items.length < 2) spawnItem(); }
  }
  if (!fighting) return;
  var inputsLive = game.state === 'fight' || game.state === 'title' || game.state === 'roundEnd';
  game.f.forEach(function (f, i) {
    if (!inputsLive || (game.state === 'roundEnd' && game.mode !== 'demo')) { f.inp = { l: 0, r: 0, jump: 0, down: 0, atk: 0 }; if (game.state !== 'roundEnd') return; }
    if (f.ctrl === 'cpu') thinkCPU(f, game.f[1 - i], dt);
    else readInput(f);
  });
  if (game.state === 'intro') return;
  stepFighter(game.f[0], game.f[1]); stepFighter(game.f[1], game.f[0]);
  game.f.forEach(function (f) { if (f.flailCd > 0) f.flailCd -= dt; });
  pushApart(game.f[0], game.f[1]);
  checkHits(game.f[0], game.f[1]); checkHits(game.f[1], game.f[0]);
  stepItems();
  if (game.state === 'fight' || game.mode === 'demo') stepScooter();
}
function pushApart(a, b) {
  [[0, 0], [1, 1], [0, 1], [1, 0]].forEach(function (pr) {
    var p = P(a, pr[0]), q = P(b, pr[1]), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), m = RAD[pr[0]] + RAD[pr[1]];
    if (d < m && d > 0) {
      // positional push only (move x and px together) so overlapping bodies never gain speed
      var push = clamp((m - d) * 0.5, 0, 2.5) * sign(dx || 1);
      p.x -= push; p.px -= push; q.x += push; q.px += push;
    }
  });
}

// ───────────────────────── effects ─────────────────────────
function pop(text, x, y, color, size) { game.texts.push({ text: text, x: x, y: y, color: color, size: size || 24, t: 0 }); }
function sparks(x, y, color, n) {
  for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), s = rnd(120, 520); game.fx.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: rnd(0.3, 0.6), color: color, star: Math.random() < 0.4 }); }
}
function stepFx(dt) {
  for (var i = game.fx.length - 1; i >= 0; i--) { var p = game.fx[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; if (p.t > p.life) game.fx.splice(i, 1); }
  for (i = game.texts.length - 1; i >= 0; i--) { var t = game.texts[i]; t.t += dt; t.y -= 40 * dt; if (t.t > 0.9) game.texts.splice(i, 1); }
}

// ───────────────────────── audio ─────────────────────────
var AC = null, muted = false;
try { muted = localStorage.getItem('nmb_muted') === '1'; } catch (e) {}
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
  jump: function () { tone(300, 0.12, 'triangle', 0.08, 2); },
  whoosh: function (c) { noise(0.16 + c * 0.1, 0.12 + c * 0.12, 700 + c * 900); },
  bonk: function (s) { tone(620, 0.5, 'triangle', 0.22, 0.97); tone(1240 + s * 300, 0.3, 'sine', 0.1, 0.98); tone(90, 0.2, 'sine', 0.25, 0.6); },
  poke: function () { tone(900, 0.06, 'square', 0.06, 0.5); noise(0.05, 0.12, 2400); },
  smack: function () { noise(0.08, 0.3, 900); tone(160, 0.1, 'sine', 0.2, 0.6); },
  clang: function () { tone(1500, 0.35, 'square', 0.06, 0.99); tone(2250, 0.3, 'triangle', 0.08, 0.99); },
  break: function () { noise(0.25, 0.25, 600); },
  pickup: function () { tone(660, 0.08, 'triangle', 0.12); tone(990, 0.12, 'triangle', 0.12, 0, 0.07); },
  horn: function () { tone(520, 0.12, 'square', 0.07); tone(520, 0.12, 'square', 0.07, 0, 0.18); },
  bell: function () { tone(880, 0.6, 'triangle', 0.14, 0.995); tone(1320, 0.5, 'sine', 0.06, 0.99); },
  cheer: function () { noise(1.2, 0.18, 1600); noise(1.0, 0.12, 800, 0.1); },
  fall: function () { tone(700, 0.7, 'sine', 0.12, 0.2); },
  ui: function () { tone(700, 0.06, 'triangle', 0.1); },
};
function sfx(n, a) { if (game.mode === 'demo' && game.state === 'title') return; if (SFX[n]) SFX[n](a || 0); }

// ───────────────────────── input ─────────────────────────
var keys = {}, mouseAtk = false, touch = { l: 0, r: 0, jump: 0, atk: 0 }, isTouch = false;
window.addEventListener('keydown', function (e) {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  keys[e.code] = true; audio();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'Enter' && (game.state === 'title' || game.state === 'matchEnd')) startMatch(game.state === 'matchEnd' ? game.mode : 'cpu');
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { keys = {}; mouseAtk = false; });
function k() { for (var i = 0; i < arguments.length; i++) if (keys[arguments[i]]) return 1; return 0; }
function readInput(f) {
  var i = f.inp;
  if (game.mode === 'pvp') {
    if (f.ctrl === 'p1') { i.l = k('KeyA'); i.r = k('KeyD'); i.jump = k('KeyW'); i.down = k('KeyS'); i.atk = k('KeyF', 'KeyG'); }
    else { i.l = k('ArrowLeft'); i.r = k('ArrowRight'); i.jump = k('ArrowUp'); i.down = k('ArrowDown'); i.atk = k('KeyL', 'Slash', 'Period', 'Numpad0', 'Enter'); }
  } else {
    i.l = k('KeyA', 'ArrowLeft') || touch.l; i.r = k('KeyD', 'ArrowRight') || touch.r;
    i.jump = k('KeyW', 'ArrowUp', 'Space') || touch.jump; i.down = k('KeyS', 'ArrowDown');
    i.atk = k('KeyJ', 'KeyK', 'KeyZ', 'KeyX') || (mouseAtk ? 1 : 0) || touch.atk;
  }
}
var paused = false;
function togglePause() { if (game.state === 'fight' || game.state === 'intro' || game.state === 'roundEnd') paused = !paused; }
document.addEventListener('visibilitychange', function () { if (document.hidden && game.state !== 'title' && game.state !== 'matchEnd') paused = true; });

// UI buttons (logical coords)
var UI = {
  play: { x: 330, y: 330, w: 300, h: 76 },
  pvp: { x: 380, y: 420, w: 200, h: 52 },
  rematch: { x: 300, y: 360, w: 170, h: 64 },
  menu: { x: 490, y: 360, w: 170, h: 64 },
  pause: { x: 484, y: 70, w: 44, h: 36 },
  mute: { x: 432, y: 70, w: 44, h: 36 },
  resume: { x: 380, y: 280, w: 200, h: 64 },
  tmute: { x: 900, y: 12, w: 48, h: 40 },
  pmenu: { x: 400, y: 370, w: 160, h: 52 },
  tl: { x: 14, y: 430, w: 96, h: 96 }, tr: { x: 120, y: 430, w: 96, h: 96 },
  tj: { x: 742, y: 446, w: 88, h: 88 }, ta: { x: 838, y: 410, w: 112, h: 112 },
};
function inside(b, p) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
var cv = document.getElementById('game'), ctx = cv.getContext('2d');
var scale = 1, offX = 0, offY = 0, dpr = 1, bg = null;
function toGame(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - offX) / scale, y: (e.clientY - r.top - offY) / scale }; }
var pointers = {};
cv.tabIndex = 0;
function grabFocus() { try { cv.focus({ preventScroll: true }); window.focus(); } catch (er) {} }
function hasFocus() { try { return document.hasFocus(); } catch (er) { return true; } }
function touchZones() { var z = { l: 0, r: 0, jump: 0, atk: 0 }; for (var id in pointers) { var p = pointers[id]; if (!p.zone) continue; z[p.zone] = 1; } touch = z; }
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault(); audio(); grabFocus();
  if (e.pointerType === 'touch') isTouch = true;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  var p = toGame(e), zone = null;
  if (clickUI(p)) return;
  if (game.state === 'fight' || game.state === 'intro' || game.state === 'roundEnd') {
    if (isTouch && game.mode !== 'pvp') {
      if (inside(UI.tl, p) || (p.x < 116 && p.y > 360)) zone = 'l';
      else if (inside(UI.tr, p) || (p.x < 240 && p.y > 360)) zone = 'r';
      else if (inside(UI.tj, p)) zone = 'jump';
      else if (p.x > 480) zone = 'atk';
      else if (p.x > 240) zone = 'jump';
    } else if (e.button === 0 && game.mode === 'cpu') mouseAtk = true;
  }
  pointers[e.pointerId] = { zone: zone, start: p };
  touchZones();
});
cv.addEventListener('pointermove', function (e) {
  var pt = pointers[e.pointerId]; if (!pt || !isTouch) return;
  var p = toGame(e);
  if (pt.zone === 'l' || pt.zone === 'r') { pt.zone = p.x < 116 ? 'l' : p.x < 260 ? 'r' : pt.zone; touchZones(); }
});
function endPtr(e) { delete pointers[e.pointerId]; if (e.pointerType !== 'touch') mouseAtk = false; touchZones(); }
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
function clickUI(p) {
  if (game.state === 'title') {
    if (inside(UI.play, p)) { sfx('ui'); startMatch('cpu'); return true; }
    if (!isTouch && inside(UI.pvp, p)) { sfx('ui'); startMatch('pvp'); return true; }
    if (inside(UI.tmute, p)) { toggleMute(); return true; }
    return true;
  }
  if (game.state === 'matchEnd') {
    if (game.endT < 0.6) return true;
    if (inside(UI.rematch, p)) { sfx('ui'); startMatch(game.mode); return true; }
    if (inside(UI.menu, p)) { sfx('ui'); toTitle(); return true; }
    return true;
  }
  if (paused) { if (inside(UI.resume, p)) paused = false; if (inside(UI.pmenu, p)) { paused = false; toTitle(); } return true; }
  if (inside(UI.pause, p)) { togglePause(); return true; }
  if (inside(UI.mute, p)) { toggleMute(); return true; }
  return false;
}
function toggleMute() { muted = !muted; try { localStorage.setItem('nmb_muted', muted ? '1' : '0'); } catch (e) {} }
function toTitle() { ADS.gameplayStop(); startMatch('demo'); game.state = 'title'; }

// ───────────────────────── save (stats only in v1) ─────────────────────────
function saveStats() {
  try {
    var s = JSON.parse(localStorage.getItem('nmb_stats') || '{}');
    s.matches = (s.matches || 0) + 1; if (game.mode === 'cpu' && game.wins[0] > game.wins[1]) s.wins = (s.wins || 0) + 1;
    localStorage.setItem('nmb_stats', JSON.stringify(s));
  } catch (e) {}
}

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
function buildBg() {
  var b = document.createElement('canvas'); b.width = W * scale * dpr; b.height = H * scale * dpr;
  var c = b.getContext('2d'); c.scale(scale * dpr, scale * dpr);
  c.fillStyle = grad(c, 0, 0, 0, H, '#1a1440', '#3d2a66'); c.fillRect(0, 0, W, H);
  var seed = 11; function sr() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
  for (var i = 0; i < 50; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.15 + sr() * 0.5) + ')'; c.fillRect(sr() * W, sr() * 160, 2, 2); }
  c.fillStyle = 'rgba(255,240,200,.9)'; c.beginPath(); c.arc(800, 70, 22, 0, 7); c.fill();
  c.fillStyle = '#271d55'; c.beginPath(); c.arc(810, 62, 20, 0, 7); c.fill();
  for (var layer = 0; layer < 2; layer++) {
    var x = -20;
    while (x < W) {
      var bw = 60 + sr() * 80, bh = (layer ? 150 : 110) + sr() * 90, top = 330 - bh + (layer ? 30 : 0);
      c.fillStyle = layer ? '#2a2056' : '#362a68'; c.fillRect(x, top, bw, 400);
      for (var wy = top + 12; wy < 420; wy += 18) for (var wx = x + 8; wx < x + bw - 10; wx += 15)
        if (sr() < 0.33) { c.fillStyle = sr() < 0.5 ? 'rgba(255,200,110,.5)' : 'rgba(255,140,120,.35)'; c.fillRect(wx, wy, 7, 9); }
      x += bw + 5;
    }
  }
  // crowd silhouettes below the stage
  for (i = 0; i < 40; i++) { var cx = sr() * W, cy = 470 + sr() * 70; c.fillStyle = 'rgba(15,8,35,' + (0.6 + sr() * 0.3) + ')'; c.beginPath(); c.arc(cx, cy, 14 + sr() * 6, 0, 7); c.fill(); c.fillRect(cx - 16, cy + 8, 32, 60); }
  // lantern strings
  for (var s2 = 0; s2 < 2; s2++) {
    var y0 = s2 ? 128 : 108;
    c.strokeStyle = 'rgba(20,12,30,.9)'; c.lineWidth = 1.5; c.beginPath();
    for (var lx = 0; lx <= W; lx += 8) { var ly = y0 + Math.sin(lx / W * Math.PI * 3 + s2) * 10; lx ? c.lineTo(lx, ly) : c.moveTo(lx, ly); } c.stroke();
    for (lx = 30 + s2 * 45; lx < W; lx += 90) {
      ly = y0 + Math.sin(lx / W * Math.PI * 3 + s2) * 10 + 9;
      var g = c.createRadialGradient(lx, ly, 2, lx, ly, 28); g.addColorStop(0, 'rgba(255,170,80,.45)'); g.addColorStop(1, 'rgba(255,170,80,0)');
      c.fillStyle = g; c.beginPath(); c.arc(lx, ly, 28, 0, 7); c.fill();
      c.fillStyle = s2 ? '#ff9a3c' : '#e8453c'; c.beginPath(); c.ellipse(lx, ly, 9, 11, 0, 0, 7); c.fill();
      c.fillStyle = '#3a2210'; c.fillRect(lx - 4, ly - 13, 8, 3); c.fillRect(lx - 4, ly + 10, 8, 3);
    }
  }
  // background props from Night Market Runner
  var tb = img('obs-table'), stl = img('obs-stools');
  c.globalAlpha = 0.55;
  if (tb) c.drawImage(tb, 30, 300, 150, 94);
  if (stl) c.drawImage(stl, 820, 312, 110, 90);
  c.globalAlpha = 1;
  // stage: stall counter
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(FLOOR.x0 + 6, FLOOR.y + 6, FLOOR.x1 - FLOOR.x0, 130);
  c.fillStyle = grad(c, 0, FLOOR.y, 0, FLOOR.y + 120, '#b97a45', '#6e4122'); c.fillRect(FLOOR.x0, FLOOR.y, FLOOR.x1 - FLOOR.x0, 130);
  c.fillStyle = '#e0a564'; c.fillRect(FLOOR.x0 - 6, FLOOR.y - 2, FLOOR.x1 - FLOOR.x0 + 12, 12);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(FLOOR.x0 - 6, FLOOR.y - 2, FLOOR.x1 - FLOOR.x0 + 12, 3);
  for (var px = FLOOR.x0 + 20; px < FLOOR.x1; px += 110) {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px, FLOOR.y + 16, 4, 110);
    for (var st = 0; st < 5; st++) { c.fillStyle = st % 2 ? '#fff2dc' : ['#e8453c', '#2fa36b', '#4a8ef0', '#f39c32', '#e86fa5', '#8b5bd6'][((px / 110) | 0) % 6]; c.fillRect(px + 10 + st * 18, FLOOR.y + 22, 18, 40); }
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(px + 10, FLOOR.y + 58, 90, 4);
  }
  // awnings (jump-through)
  PLATS.forEach(function (pl) {
    if (pl.solid) return;
    c.fillStyle = '#5a3a22'; c.fillRect(pl.x0 + 8, pl.y, 6, FLOOR.y - pl.y); c.fillRect(pl.x1 - 14, pl.y, 6, FLOOR.y - pl.y);
    var n = 8, w = (pl.x1 - pl.x0) / n;
    for (var a = 0; a < n; a++) {
      c.fillStyle = a % 2 ? '#fff2dc' : (pl.x0 < 480 ? '#e8453c' : '#4a8ef0');
      c.beginPath(); c.moveTo(pl.x0 + a * w, pl.y); c.lineTo(pl.x0 + (a + 1) * w, pl.y); c.lineTo(pl.x0 + (a + 1) * w, pl.y + 16); c.arc(pl.x0 + (a + 0.5) * w, pl.y + 16, w / 2, 0, Math.PI); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(pl.x0, pl.y, pl.x1 - pl.x0, 3);
  });
  return b;
}

function limb(c, a, b, cc, width, color) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); if (cc) c.lineTo(cc.x, cc.y); c.stroke();
}
function drawWeaponAt(c, f) {
  var t = f.tip, hand = P(f, 4), ang = Math.atan2(t.dy, t.dx);
  if (f.weapon === 'fist') { c.fillStyle = f.ch.skin; c.beginPath(); c.arc(hand.x, hand.y, 7.5, 0, 7); c.fill(); return; }
  c.save(); c.translate(hand.x, hand.y); c.rotate(ang);
  if (f.weapon === 'wok') drawWok(c); else drawSkewer(c);
  c.restore();
  c.fillStyle = f.ch.skin; c.beginPath(); c.arc(hand.x, hand.y, 7, 0, 7); c.fill();
}
function drawWok(c) {
  // handle from hand, pan at the end
  c.strokeStyle = '#6b4426'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, 0); c.lineTo(16, 0); c.stroke();
  c.fillStyle = '#23252e'; c.beginPath(); c.ellipse(30, 0, 9, 16, 0, 0, 7); c.fill();
  c.fillStyle = '#454857'; c.beginPath(); c.ellipse(28, 0, 6, 13, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(26, -5, 2, 5, 0, 0, 7); c.fill();
}
function drawSkewer(c) {
  var im = img('food-3');
  c.strokeStyle = '#e0c08a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(52, 0); c.stroke();
  if (im) { c.save(); c.translate(34, 0); c.rotate(Math.PI / 2 + 0.6); var s = 38 / im.height; c.drawImage(im, -im.width * s / 2, -im.height * s / 2, im.width * s, im.height * s); c.restore(); }
  else { c.fillStyle = '#d9772e'; for (var i = 0; i < 3; i++) { rr(c, 18 + i * 10, -6, 9, 12, 3); c.fill(); } }
}
function drawFighter(c, f) {
  var pel = P(f, 0), ch = P(f, 1), hd = P(f, 2), C = f.ch, fa = f.face;
  var alpha = f.out ? 0.6 : 1; c.globalAlpha = alpha;
  // shadow
  var gr = groundUnder(pel.x, pel.y, 400, false);
  if (gr && !f.out) { var dd = clamp((gr.y - pel.y) / 300, 0, 1); c.fillStyle = 'rgba(0,0,0,' + (0.3 * (1 - dd)) + ')'; c.beginPath(); c.ellipse(pel.x, gr.y + 2, 26 * (1 - dd * 0.5), 6, 0, 0, 7); c.fill(); }
  // back arm + legs
  limb(c, ch, P(f, 5), P(f, 6), 10, C.shirt2);
  c.fillStyle = C.skin; c.beginPath(); c.arc(P(f, 6).x, P(f, 6).y, 6.5, 0, 7); c.fill();
  limb(c, pel, P(f, 9), P(f, 10), 12, C.pants);
  limb(c, pel, P(f, 7), P(f, 8), 12, C.pants);
  [8, 10].forEach(function (i) { var q = P(f, i); c.fillStyle = '#f4f0ea'; c.beginPath(); c.ellipse(q.x + fa * 3, q.y + 2, 9, 5.5, 0, 0, 7); c.fill(); c.fillStyle = '#c8ccd6'; c.fillRect(q.x + fa * 3 - 9, q.y + 4, 18, 2.5); });
  // torso (shirt + apron)
  limb(c, pel, ch, null, 34, C.shirt);
  var ax = (pel.x + ch.x) / 2, ay = (pel.y + ch.y) / 2, ang = Math.atan2(ch.y - pel.y, ch.x - pel.x);
  c.save(); c.translate(ax, ay); c.rotate(ang + Math.PI / 2);
  c.fillStyle = C.apron; rr(c, -11, -6, 22, 26, 6); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-11, -6, 22, 3);
  c.restore();
  // head
  var hang = Math.atan2(hd.y - ch.y, hd.x - ch.x) + Math.PI / 2;
  var hurtFace = f.rag > 0 || f.ko || f.flash > 0;
  var won = game.state !== 'fight' && game.lastWinner === f.id && (game.state === 'roundEnd' || game.state === 'matchEnd');
  var im = img(won && C.win ? C.win : hurtFace ? C.sad : C.head);
  c.save(); c.translate(hd.x, hd.y); c.rotate(hang); c.scale(fa, 1);
  if (im) { var s = 50 / im.width; c.drawImage(im, -im.width * s / 2, -im.height * s * 0.62, im.width * s, im.height * s); }
  else { c.fillStyle = C.skin; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); }
  if (f.flash > 0) { c.globalAlpha = alpha * 0.5; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.globalAlpha = alpha; }
  c.restore();
  if (f.rag > 0 || f.ko) for (var i = 0; i < 3; i++) { var a = game.time * 6 + i * 2.1; drawStar(c, hd.x + Math.cos(a) * 22, hd.y - 26 + Math.sin(a) * 6, 5, '#ffd75e'); }
  // front arm + weapon
  limb(c, ch, P(f, 3), P(f, 4), 10, C.shirt);
  drawWeaponAt(c, f);
  // charge glow
  if (f.atk.st === 'wind' && f.atk.charge > 0.05) {
    c.strokeStyle = 'rgba(255,215,94,' + (0.3 + f.atk.charge * 0.6) + ')'; c.lineWidth = 3 + f.atk.charge * 3;
    c.beginPath(); c.arc(f.tip.x, f.tip.y, 10 + f.atk.charge * 10, 0, 7); c.stroke();
    if (f.atk.charge >= 1) drawStar(c, f.tip.x, f.tip.y, 8 + Math.sin(game.time * 30) * 2, '#fff3a0');
  }
  // tag above head
  if (!f.out && game.state !== 'title') {
    var tag = game.mode === 'pvp' ? (f.id ? T('p2') : T('p1')) : (f.ctrl === 'cpu' ? T('cpu') : T('you'));
    var col = f.id ? '#4a8ef0' : '#ff5a4a', ty = Math.min(hd.y, ch.y) - 48;
    c.fillStyle = col; c.beginPath(); c.moveTo(hd.x - 6, ty + 10); c.lineTo(hd.x + 6, ty + 10); c.lineTo(hd.x, ty + 16); c.fill();
    fitText(c, tag, hd.x, ty, 15, 60, '#fff', 'center', col);
  }
  c.globalAlpha = 1;
}
function drawItem(c, it) {
  c.save(); c.translate(it.x, it.y);
  if (it.chute) {
    var li = img('pw-lantern');
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(-14, -34); c.moveTo(0, 0); c.lineTo(14, -34); c.stroke();
    if (li) c.drawImage(li, -24, -78, 48, 48); else { c.fillStyle = '#e8453c'; c.beginPath(); c.arc(0, -50, 20, 0, 7); c.fill(); }
  }
  // glow ring so it reads as a pickup
  c.strokeStyle = 'rgba(255,215,94,' + (0.4 + Math.sin(game.time * 6) * 0.3) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(0, -6, 26, 0, 7); c.stroke();
  c.rotate(it.chute ? 0.2 : it.ang - 0.3);
  c.translate(-20, -4);
  if (it.type === 'wok') drawWok(c); else drawSkewer(c);
  c.restore();
}
function drawScooter(c) {
  var s = game.scooter; if (!s) return;
  if (s.warn > 0) {
    var side = s.dir > 0 ? 40 : W - 40, a = Math.sin(game.time * 20) > 0 ? 1 : 0.35;
    c.globalAlpha = a; c.fillStyle = '#ffd75e'; c.beginPath();
    c.moveTo(side + s.dir * 30, FLOOR.y - 30); c.lineTo(side - s.dir * 6, FLOOR.y - 56); c.lineTo(side - s.dir * 6, FLOOR.y - 4); c.fill();
    c.globalAlpha = 1; return;
  }
  var im = img('pw-scooter');
  c.save(); c.translate(s.x, FLOOR.y - 24); c.scale(s.dir, 1);
  if (im) c.drawImage(im, -55, -28, 110, 60); else { c.fillStyle = '#8b5bd6'; rr(c, -50, -10, 100, 24, 10); c.fill(); }
  c.restore();
  for (var i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(s.x - s.dir * (60 + i * 22), FLOOR.y - 30 + i * 8, 16, 3); }
}
function drawHud(c) {
  if (game.state === 'title') return;
  [0, 1].forEach(function (i) {
    var f = game.f[i], x = i ? W - 30 : 30, dir = i ? -1 : 1, bw = 300, by = 20;
    var bx = i ? x - bw : x;
    c.fillStyle = 'rgba(15,8,35,.8)'; rr(c, bx - 6, by - 6, bw + 12, 34, 12); c.fill();
    var hp = Math.max(0, f.hp) / 100, col = i ? '#4a8ef0' : '#ff5a4a';
    c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, bx, by, bw, 22, 8); c.fill();
    if (f.shownHp === undefined) f.shownHp = f.hp;
    f.shownHp = Math.max(f.hp, f.shownHp - 0.6);
    c.fillStyle = '#fff3a0'; var sw = bw * f.shownHp / 100; rr(c, i ? bx + bw - sw : bx, by, Math.max(8, sw), 22, 8); c.fill();
    c.fillStyle = hp > 0.3 ? col : '#ff3030'; var w2 = bw * hp; if (w2 > 0) { rr(c, i ? bx + bw - w2 : bx, by, Math.max(8, w2), 22, 8); c.fill(); }
    var im = img(f.ch.head);
    if (im) { c.save(); c.translate(x - dir * 2, by + 46); c.scale(-dir * -1, 1); var s = 44 / im.width; c.drawImage(im, -22, -im.height * s / 2, 44, im.height * s); c.restore(); }
    var name = game.mode === 'pvp' ? (i ? T('p2') : T('p1')) : (i ? T('cpu') : T('you'));
    text(c, name, x + dir * 34, by + 46, 18, '#fff', i ? 'right' : 'left', col);
    for (var w = 0; w < 2; w++) { c.fillStyle = w < f.wins ? '#ffd75e' : 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(x + dir * (110 + w * 22), by + 46, 8, 0, 7); c.fill(); }
    if (f.weapon !== 'fist') { c.save(); c.translate(x + dir * 170, by + 46); c.rotate(-0.4); c.translate(-18, 0); if (f.weapon === 'wok') drawWok(c); else drawSkewer(c); c.restore();
      for (var d = 0; d < WEAPONS[f.weapon].dur; d++) { c.fillStyle = d < f.dur ? '#fff' : 'rgba(255,255,255,.2)'; c.fillRect(x + dir * (200 + d * 5), by + 52, 3, 6); } }
  });
  // timer
  var tt = Math.ceil(Math.max(0, game.roundT));
  c.fillStyle = 'rgba(15,8,35,.85)'; c.beginPath(); c.arc(480, 34, 28, 0, 7); c.fill();
  text(c, String(tt), 480, 35, 26, tt <= 10 ? '#ff7a6a' : '#fff', 'center', false);
  // pause + mute
  btnIcon(c, UI.pause, function (cx, cy) { c.fillStyle = '#fff'; c.fillRect(cx - 8, cy - 9, 6, 18); c.fillRect(cx + 2, cy - 9, 6, 18); });
  btnIcon(c, UI.mute, speaker);
}
function btnIcon(c, b, fn) { c.fillStyle = 'rgba(15,8,35,.7)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill(); fn(b.x + b.w / 2, b.y + b.h / 2); }
function speaker(cx, cy) {
  var c = ctx; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - 12, cy - 5); c.lineTo(cx - 6, cy - 5); c.lineTo(cx + 2, cy - 11); c.lineTo(cx + 2, cy + 11); c.lineTo(cx - 6, cy + 5); c.lineTo(cx - 12, cy + 5); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath();
  if (!muted) { c.arc(cx + 4, cy, 7, -0.9, 0.9); c.stroke(); } else { c.moveTo(cx + 6, cy - 6); c.lineTo(cx + 15, cy + 6); c.moveTo(cx + 15, cy - 6); c.lineTo(cx + 6, cy + 6); c.stroke(); }
}
function drawButton(c, b, fill, dark, label, size) {
  c.fillStyle = dark; rr(c, b.x, b.y + 5, b.w, b.h, 16); c.fill();
  c.fillStyle = fill; rr(c, b.x, b.y, b.w, b.h, 16); c.fill();
  c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, b.x + 6, b.y + 4, b.w - 12, b.h * 0.35, 12); c.fill();
  fitText(c, label, b.x + b.w / 2, b.y + b.h / 2 + 1, size || 28, b.w - 24, '#fff', 'center', 'rgba(60,20,10,.5)');
}
function drawTouch(c) {
  if (!isTouch || game.mode === 'pvp' || (game.state !== 'fight' && game.state !== 'intro' && game.state !== 'roundEnd')) return;
  function circ(b, on, fn) { c.fillStyle = on ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.15)'; c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.stroke(); fn(b.x + b.w / 2, b.y + b.h / 2); }
  circ(UI.tl, touch.l, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x + 10, y - 16); c.lineTo(x + 10, y + 16); c.fill(); });
  circ(UI.tr, touch.r, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + 16, y); c.lineTo(x - 10, y - 16); c.lineTo(x - 10, y + 16); c.fill(); });
  circ(UI.tj, touch.jump, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x + 16, y + 6); c.lineTo(x - 16, y + 6); c.fill(); });
  circ(UI.ta, touch.atk, function (x, y) { c.save(); c.translate(x - 16, y + 8); c.rotate(-0.6); drawWok(c); c.restore(); });
}
function drawBanner(c) {
  var b = game.banner; if (!b) return;
  var k = Math.min(1, b.t / 0.2), s = b.short ? 1 + (1 - k) * 0.6 : 1;
  c.save(); c.translate(480, 230); c.scale(s, s); c.globalAlpha = b.short ? Math.max(0, 1 - Math.max(0, b.t - 0.5) / 0.3) : k;
  text(c, b.text, 0, 0, b.short ? 84 : 64, b.short ? '#ffd75e' : '#fff', 'center', '#4a1a3a');
  if (b.sub) text(c, b.sub, 0, 60, 28, '#fff');
  c.restore(); c.globalAlpha = 1;
  if (game.state === 'intro' && game.round === 1 && game.mode !== 'demo') {
    if (game.mode === 'pvp') { text(c, T('keys2p1'), 250, 480, 18, '#ffb3a8', 'center'); text(c, T('keys2p2'), 710, 480, 18, '#a8c8ff', 'center'); }
    else text(c, T('hold'), 480, 300, 22, '#ffd75e');
  }
}
function drawTitle(c) {
  c.fillStyle = 'rgba(10,5,25,.35)'; c.fillRect(0, 0, W, H);
  var bob = Math.sin(game.time * 2.5) * 4;
  text(c, T('title'), 480, 120 + bob, 68, '#ffd75e', 'center', '#4a1a3a');
  text(c, T('tagline'), 480, 182, 24, '#fff');
  drawButton(c, UI.play, '#ff7a3a', '#a8401a', T('play1') + ' — ' + T('vsCpu'), 30);
  if (!isTouch) { drawButton(c, UI.pvp, '#4a8ef0', '#25549c', T('play2'), 22); text(c, T('keys1'), 480, 506, 15, 'rgba(255,255,255,.85)', 'center', false); }
  btnIcon(c, UI.tmute, speaker);
}
function drawMatchEnd(c) {
  c.fillStyle = 'rgba(10,5,25,' + Math.min(0.7, game.endT) + ')'; c.fillRect(0, 0, W, H);
  var w = game.wins[0] > game.wins[1] ? 0 : 1;
  var title = game.mode === 'pvp' ? T('matchWin', w ? T('p2') : T('p1')) : (w === 0 ? T('youWin') : T('youLose'));
  text(c, title, 480, 160, 64, w === 0 || game.mode === 'pvp' ? '#ffd75e' : '#ff9a8a', 'center', '#4a1a3a');
  text(c, game.wins[0] + ' : ' + game.wins[1], 480, 230, 40, '#fff');
  if (game.best) text(c, T('bestHit') + ': ' + (game.best.by ? (game.mode === 'pvp' ? T('p2') : T('cpu')) : (game.mode === 'pvp' ? T('p1') : T('you'))) + ' · ' + T('w_' + game.best.w === 'w_fist' ? 'smack' : 'w_' + game.best.w) + ' · ' + game.best.dmg, 480, 290, 22, '#9fe7ff');
  if (game.endT > 0.6) { drawButton(c, UI.rematch, '#ff7a3a', '#a8401a', T('rematch'), 26); drawButton(c, UI.menu, '#5a4a8a', '#2c2050', T('menu'), 26); }
}
function drawPause(c) {
  c.fillStyle = 'rgba(10,5,25,.65)'; c.fillRect(0, 0, W, H);
  text(c, T('paused'), 480, 200, 56, '#fff');
  drawButton(c, UI.resume, '#4cc96a', '#227a3a', T('resume'), 28);
  drawButton(c, UI.pmenu, '#5a4a8a', '#2c2050', T('menu'), 22);
}

function render() {
  var c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#120a26'; c.fillRect(0, 0, cv.width, cv.height);
  if (!bg) bg = buildBg();
  var sx = 0, sy = 0; if (game.shake > 0) { sx = rnd(-10, 10) * game.shake; sy = rnd(-8, 8) * game.shake; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.drawImage(bg, offX + sx * scale, offY + sy * scale, W * scale, H * scale);
  c.setTransform(scale * dpr, 0, 0, scale * dpr, (offX + sx * scale) * dpr, (offY + sy * scale) * dpr);
  c.save(); c.beginPath(); c.rect(-20, -20, W + 40, H + 40); c.clip();
  game.items.forEach(function (it) { drawItem(c, it); });
  game.f.forEach(function (f) { drawFighter(c, f); });
  drawScooter(c);
  game.fx.forEach(function (p) { c.globalAlpha = Math.max(0, 1 - p.t / p.life); if (p.star) drawStar(c, p.x, p.y, 5, p.color); else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, 3, 0, 7); c.fill(); } });
  c.globalAlpha = 1;
  game.texts.forEach(function (t) { var k = t.t < 0.1 ? 1 + (0.1 - t.t) * 5 : 1; c.globalAlpha = Math.max(0, 1 - Math.max(0, t.t - 0.6) / 0.3); c.save(); c.translate(t.x, t.y); c.scale(k, k); c.rotate(-0.08); text(c, t.text, 0, 0, t.size, t.color, 'center', '#2a1030'); c.restore(); });
  c.globalAlpha = 1;
  c.restore();
  c.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
  drawHud(c); drawTouch(c); drawBanner(c);
  if (game.state === 'title') drawTitle(c);
  if (game.state === 'matchEnd') drawMatchEnd(c);
  if (paused) drawPause(c);
  else if (!isTouch && !hasFocus() && (game.state === 'fight' || game.state === 'intro' || game.state === 'roundEnd')) {
    c.fillStyle = 'rgba(10,5,25,.6)'; c.fillRect(0, 0, W, H);
    drawButton(c, { x: 300, y: 220, w: 360, h: 80 }, '#ff7a3a', '#a8401a', T('clickToPlay'), 28);
  }
  // key reminder for the whole first round (desktop, vs CPU)
  if (!isTouch && game.mode === 'cpu' && game.round === 1 && (game.state === 'fight' || game.state === 'intro')) text(c, T('keys1'), 480, 524, 15, 'rgba(255,255,255,.9)', 'center');
  if (window.innerHeight > window.innerWidth * 1.1) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.font = '700 20px ' + FONT; c.fillStyle = '#ffd75e'; c.textAlign = 'center'; c.fillText(T('rotate'), window.innerWidth / 2, Math.max(40, offY / 2)); }
}

// ───────────────────────── loop ─────────────────────────
var last = 0, acc = 0;
function frame(ts) {
  var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  var unfocused = !isTouch && !hasFocus() && (game.state === 'fight' || game.state === 'intro' || game.state === 'roundEnd');
  if (unfocused) keys = {};
  if (!paused && !unfocused) {
    if (game.freeze > 0) game.freeze -= dt;
    else {
      acc += dt * game.slow;
      var n = 0; while (acc >= DT && n < 8) { stepGame(DT); acc -= DT; n++; }
    }
    stepFx(dt);
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.5);
    if (game.state === 'matchEnd') game.endT += dt;
  }
  render();
  requestAnimationFrame(frame);
}

// test hooks (no gameplay effect)
window.NMB_DEBUG = {
  game: function () { return game; },
  start: startMatch,
  // headless: CPU vs CPU for n seconds, returns summary
  sim: function (secs, opts) {
    opts = opts || {}; var oldMute = muted; muted = true;
    startMatch('demo'); game.state = 'fight'; game.cpuSkill = opts.skill || 0.8;
    var t = 0, rounds = []; game.f.forEach(function (f) { f.ctrl = 'cpu'; f.ai = { t: 0, want: 0.5, back: 0, jumpT: 0 }; });
    while (t < secs) {
      stepGame(DT); t += DT; if (game.freeze > 0) game.freeze = 0;
      if (Math.round(t * 120) % 12 === 0) game.f.forEach(function (f) { (f.trail = f.trail || []).push([Math.round(P(f, 0).x), Math.round(P(f, 0).y), f.rag > 0 ? 'R' : f.ground ? 'g' : 'a', f.atk.st[0], f.inp.l ? 'L' : f.inp.r ? 'R' : '-', Math.round((P(f, 0).x - P(f, 0).px) / DT)]); if (f.trail.length > 14) f.trail.shift(); });
      if (game.state === 'roundEnd') { rounds.push({ why: game.banner.text, t: Math.round(60 - game.roundT), hp: game.f.map(function (f) { return Math.round(f.hp); }), since: game.f.filter(function (f) { return f.out; }).map(function (f) { return [Math.round((game.time - (f.lastHitT || 0)) * 10) / 10, f.lastKb, f.scootHit ? 1 : 0, f.trail]; }) }); game.round = 1; game.wins = [0, 0]; setupRound(); game.state = 'fight'; game.f.forEach(function (f) { f.ctrl = 'cpu'; f.ai = { t: 0, want: 0.5, back: 0, jumpT: 0 }; }); }
    }
    muted = oldMute; toTitle();
    return rounds;
  },
};

function boot() {
  resize();
  startMatch('demo'); game.state = 'title';
  ADS.init();
  requestAnimationFrame(frame);
}
if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('700 20px Fredoka'), new Promise(function (r) { setTimeout(r, 1200); })]).then(boot, boot);
else boot();
})();
