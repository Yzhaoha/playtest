// Night Market Brawl — plain canvas, own tiny verlet physics, no build step.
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
function pick(a) { return a[(Math.random() * a.length) | 0]; }
function sign(v) { return v < 0 ? -1 : 1; }
function norm(x, y) { var l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }
var DT = 1 / 120, BASE_GRAV = 2300, GAME_SPEED = 0.8; // < 1 slows everything down for readability

// ───────────────────────── content ─────────────────────────
// Vendors: different bodies, one super move and one talent each. Health, might (their hitting power) and talent only count for vendors played by people,
// so the levels' computer foes stay as tuned. arm: thrown weapons hit 35% harder · belly: 15% less knockback · spirit: super charges 20% faster ·
// quick: charges attacks 30% faster · spring: one more jump in the air (jumps: 2).
var CHARS = {
  hero: { head: 'h-hero', sad: 'h-hero-hurt', win: 'h-hero-win', shirt: '#2fa36b', shirt2: '#22805a', pants: '#2b3350', skin: '#f6c9a0', apron: '#ff5a4a', hp: 100, might: 1.02, trait: 'arm', spd: 1, wt: 1, pow: 1, jumps: 1, sup: 'dash', unlock: 0 },
  dad:  { head: 'h-dad', sad: 'h-dad-hurt', win: 'h-dad-win', shirt: '#d8473f', shirt2: '#a8322c', pants: '#3a3550', skin: '#f2c19a', apron: '#4a8ef0', hp: 108, might: 0.9, trait: 'belly', spd: 0.86, wt: 1.4, pow: 1.15, jumps: 1, sup: 'slam', unlock: 0 },
  mei:  { head: 'h-mei', sad: 'h-mei-hurt', win: 'h-mei-win', shirt: '#8b5bd6', shirt2: '#6a3fb0', pants: '#33304a', skin: '#f6cba6', apron: '#ffd75e', hp: 98, might: 1.04, trait: 'spirit', spd: 1.05, wt: 0.9, pow: 1, jumps: 1, sup: 'barrage', unlock: 2 },
  ace:  { head: 'h-ace', sad: 'h-ace-hurt', win: 'h-ace-win', shirt: '#f2c230', shirt2: '#c99a12', pants: '#2b4a8a', skin: '#f6c9a0', apron: '#2fb5a3', hp: 90, might: 1.15, trait: 'quick', spd: 1.15, wt: 0.85, pow: 0.95, jumps: 1, sup: 'spin', unlock: 5 },
  kiddo:{ head: 'h-kiddo', sad: 'h-kiddo-hurt', win: 'h-kiddo-win', shirt: '#f4f0ea', shirt2: '#cfc8bc', pants: '#4f9a4a', skin: '#f6c9a0', apron: '#ff8a3a', hp: 93, might: 1.12, trait: 'spring', spd: 1.12, wt: 0.75, pow: 0.9, jumps: 2, sup: 'dash', unlock: 10 },
};
var CHAR_ORDER = ['hero', 'dad', 'mei', 'ace', 'kiddo'];
var SWING_SLOW = 1.3; // swings take longer so the eye can follow them
// Weapons: very different feels. style arc = swing, thrust = poke, throw = projectile, spray = hold to spray.
var WEAPONS = {
  fist:    { len: 4,  rad: 7,  mass: 0.42, style: 'thrust', swing: 0.09, cool: 0.10, lunge: 160, dur: 0,  reach: 46 },
  wok:     { len: 34, rad: 13, mass: 1.0,  style: 'arc',    swing: 0.17, cool: 0.16, lunge: 120, dur: 9,  reach: 72, block: true, unlock: 0 },
  skewer:  { len: 50, rad: 5,  mass: 0.55, style: 'thrust', swing: 0.085, cool: 0.10, lunge: 230, dur: 14, reach: 96, unlock: 0 },
  fish:    { len: 46, rad: 10, mass: 1.75, style: 'arc',    swing: 0.27, cool: 0.26, lunge: 60,  dur: 6,  reach: 84, kb: 1.45, unlock: 1 },
  pin:     { len: 36, rad: 7,  mass: 0.75, style: 'arc',    swing: 0.11, cool: 0.05, lunge: 140, dur: 16, reach: 66, unlock: 7 },
  durian:  { len: 10, rad: 14, mass: 1,    style: 'throw',  swing: 0.16, cool: 0.2,  lunge: 0,   dur: 3,  reach: 340, unlock: 4 },
  cracker: { len: 10, rad: 8,  mass: 1,    style: 'throw',  swing: 0.16, cool: 0.2,  lunge: 0,   dur: 2,  reach: 300, unlock: 8 },
  chili:   { len: 22, rad: 6,  mass: 1,    style: 'spray',  swing: 0.1,  cool: 0.1,  lunge: 0,   dur: 14, reach: 140, unlock: 12 },
};
for (var wq in WEAPONS) WEAPONS[wq].swing *= SWING_SLOW;
// Random round rules
var MODS = ['lowgrav', 'bighead', 'oil', 'fishonly', 'durianrain', 'heavy', 'wind', 'supercharge'];
// Street Tour: opponents get harder; every 4th is a Street Boss
var TOUR = [
  { ch: 'dad', skill: 0.35 }, { ch: 'mei', skill: 0.45 }, { ch: 'ace', skill: 0.55 }, { ch: 'dad', skill: 0.6, boss: true },
  { ch: 'kiddo', skill: 0.65 }, { ch: 'mei', skill: 0.75 }, { ch: 'ace', skill: 0.85 }, { ch: 'dad', skill: 0.95, boss: true },
];
// Snack Street: 30 hand-made levels. Harder in ways you can SEE: more foes, thicker health,
// nastier weapons, trickier stages and rules. Every 5th level is a Street Boss.
// f: [vendor, cpu skill, hp, starting weapon]; st: stage; mod: round rule; t: time limit
var STREET = [
  { f: [['dad', 0.2, 60]] },
  { f: [['mei', 0.3, 70]] },
  { f: [['ace', 0.35, 80, 'skewer']] },
  { f: [['kiddo', 0.4, 90]], mod: 'bighead' },
  { f: [['dad', 0.4, 130, 'wok']], boss: 1 },
  { f: [['mei', 0.45, 90, 'fish']], st: 'rooftop' },
  { f: [['ace', 0.5, 95]], st: 'rooftop', mod: 'oil' },
  { f: [['dad', 0.25, 50], ['kiddo', 0.25, 50]], t: 75 },
  { f: [['mei', 0.55, 100, 'durian']], mod: 'wind' },
  { f: [['ace', 0.5, 150, 'pin']], boss: 1, st: 'rooftop' },
  { f: [['dad', 0.35, 55], ['mei', 0.35, 55]], st: 'kitchen', t: 75 },
  { f: [['kiddo', 0.6, 105, 'cracker']], mod: 'lowgrav' },
  { f: [['ace', 0.4, 65, 'skewer'], ['mei', 0.4, 65]], st: 'rooftop', t: 75 },
  { f: [['dad', 0.65, 115, 'fish']], st: 'kitchen', mod: 'heavy' },
  { f: [['mei', 0.55, 160, 'chili'], ['kiddo', 0.3, 45]], boss: 1, t: 80 },
  { f: [['ace', 0.45, 70], ['dad', 0.45, 70]], mod: 'durianrain', t: 75 },
  { f: [['kiddo', 0.7, 115, 'pin']], st: 'rooftop', mod: 'wind' },
  { f: [['mei', 0.5, 75, 'cracker'], ['ace', 0.5, 75, 'skewer']], st: 'kitchen', t: 80 },
  { f: [['dad', 0.3, 45], ['kiddo', 0.3, 45], ['mei', 0.3, 45]], t: 90 },
  { f: [['dad', 0.6, 160, 'fish'], ['ace', 0.3, 45]], boss: 1, st: 'kitchen', t: 90 },
  { f: [['ace', 0.6, 85, 'pin'], ['kiddo', 0.55, 80]], mod: 'oil', t: 80 },
  { f: [['mei', 0.8, 130, 'durian']], st: 'rooftop', mod: 'heavy' },
  { f: [['dad', 0.4, 55, 'wok'], ['mei', 0.4, 55], ['ace', 0.4, 55]], st: 'rooftop', t: 90 },
  { f: [['kiddo', 0.65, 100, 'chili'], ['ace', 0.5, 75]], st: 'kitchen', mod: 'wind', t: 80 },
  { f: [['ace', 0.7, 180, 'skewer'], ['mei', 0.35, 50], ['kiddo', 0.35, 50]], boss: 1, t: 100 },
  { f: [['dad', 0.65, 105, 'fish'], ['ace', 0.55, 85, 'pin']], st: 'rooftop', mod: 'lowgrav', t: 85 },
  { f: [['mei', 0.55, 70, 'cracker'], ['kiddo', 0.55, 70], ['dad', 0.5, 70]], st: 'kitchen', t: 100 },
  { f: [['ace', 0.75, 110, 'pin'], ['mei', 0.65, 100, 'chili']], mod: 'durianrain', t: 90 },
  { f: [['dad', 0.6, 80], ['ace', 0.6, 80], ['kiddo', 0.6, 80]], st: 'rooftop', mod: 'wind', t: 100 },
  { f: [['dad', 0.75, 220, 'fish'], ['mei', 0.45, 65, 'cracker'], ['ace', 0.45, 65, 'pin']], boss: 1, st: 'kitchen', t: 120 },
];
// Four streets, 30 levels each. Later streets reuse the Snack Street layouts but are tougher (more skill, more health, more rules).
function genStreet(k, stages) {
  return STREET.map(function (L, i) {
    var q = { f: L.f.map(function (d) { return [d[0], Math.min(1.05, d[1] + 0.07 * k), Math.round(d[2] * (1 + 0.22 * k) * (L.boss && d === L.f[0] ? 1 + 0.08 * k : 1)), d[3]]; }), boss: L.boss, t: (L.t || 60) + 5 * k };
    q.st = L.st ? stages[(stages.indexOf(L.st) + k) % stages.length] || L.st : stages[(i + k) % stages.length];
    q.mod = L.mod || (i % 3 === k % 3 && i > 2 ? MODS[(i + k) % MODS.length] : undefined);
    if (q.mod === 'fishonly' && i < 10) q.mod = 'lowgrav';
    return q;
  });
}
var STREETS = [
  { id: 'snack', lv: STREET, sets: ['bbq', 'sweet'] },
  { id: 'sea', lv: genStreet(1, ['counter', 'kitchen', 'rooftop']), sets: ['sea', 'sweet'] },
  { id: 'fair', lv: genStreet(2, ['rooftop', 'counter', 'kitchen']), sets: ['lion', 'bbq'] },
  { id: 'dock', lv: genStreet(3, ['kitchen', 'rooftop', 'counter']), sets: ['porter', 'sea'], legend: true },
];
function LV() { return STREETS[game.streetIdx || 0].lv; }
function SP(id) {
  id = id || STREETS[game.streetIdx || 0].id; SAVE.streets = SAVE.streets || {};
  if (!SAVE.streets[id]) SAVE.streets[id] = id === 'snack' ? { at: SAVE.street || 0, stars: (SAVE.stars || []).slice() } : { at: 0, stars: [] };
  return SAVE.streets[id];
}
function streetOpen(k) { return k === 0 || SP(STREETS[k - 1].id).at >= STREETS[k - 1].lv.length; }
// ───────────── vendor gear: fragments → parts → sets ─────────────
var GEAR_SETS = [
  { id: 'bbq', col: '#e8653c', col2: '#ffd75e' }, { id: 'sweet', col: '#ff8ad0', col2: '#fff3a0' }, { id: 'sea', col: '#3aa8e8', col2: '#e8f8ff' },
  { id: 'lion', col: '#d8332c', col2: '#ffd75e' }, { id: 'porter', col: '#6a7a8a', col2: '#f2c230' }, { id: 'king', col: '#f2b51f', col2: '#fff8d0', legend: true },
];
var SLOTS = ['hat', 'apron', 'gloves', 'shoes'];
var CRAFT = 10; // fragments for a new part
function upCost(stars) { return { frags: 5 * stars, coins: 50 * stars }; }
function gearInit() { SAVE.coins = SAVE.coins || 0; SAVE.frags = SAVE.frags || {}; SAVE.parts = SAVE.parts || {}; SAVE.equip = SAVE.equip || {}; SAVE.mastery = SAVE.mastery || {}; }
function partStars(set, slot) { return (SAVE.parts || {})[set + ':' + slot] || 0; }
function equipped() { gearInit(); var out = {}; SLOTS.forEach(function (sl) { var st = SAVE.equip[sl]; if (st && partStars(st, sl)) out[sl] = st; }); return out; }
function setCount(id) { var e = equipped(), n = 0; SLOTS.forEach(function (sl) { if (e[sl] === id) n++; }); return n; }
function craftPart(set, slot) { gearInit(); if (partStars(set, slot) || (SAVE.frags[set] || 0) < CRAFT) return false; SAVE.frags[set] -= CRAFT; SAVE.parts[set + ':' + slot] = 1; if (!SAVE.equip[slot]) SAVE.equip[slot] = set; save(); return true; }
function upgradePart(set, slot) { gearInit(); var st = partStars(set, slot), c = upCost(st); if (!st || st >= 5 || (SAVE.frags[set] || 0) < c.frags || SAVE.coins < c.coins) return false; SAVE.frags[set] -= c.frags; SAVE.coins -= c.coins; SAVE.parts[set + ':' + slot] = st + 1; save(); return true; }
// What each worn part gives per star. Every number here was measured (tools/test/growth_value.js): a full set must clearly win more fights.
var GV = { hat: 6, apron: 0.04, gloves: 0.05, shoes: 0.03 };
var ML = { hp: 1.5, dmg: 0.01 }; // each mastery level above 1
// weapon upgrades: coins, five levels, +8% damage and +15% use per level
var WL_COST = [100, 200, 350, 550, 800], WL_DMG = 0.08, WL_DUR = 0.15, WL_ORDER = ['wok', 'skewer', 'fish', 'durian', 'pin', 'cracker', 'chili'];
function weaponLv(id) { return (SAVE.wl || {})[id] || 0; }
function upgradeWeapon(id) { var l = weaponLv(id); gearInit(); if (l >= 5 || !has('weapon', id) || SAVE.coins < WL_COST[l]) return false; SAVE.coins -= WL_COST[l]; SAVE.wl = SAVE.wl || {}; SAVE.wl[id] = l + 1; save(); return true; }
function weaponDur(id, lv) { return Math.ceil(WEAPONS[id].dur * (1 + WL_DUR * lv)); }
// badge stars open standing perks
var PERKS = [{ at: 4, id: 'arm' }, { at: 10, id: 'coin' }, { at: 18, id: 'meter' }, { at: 28, id: 'fall' }];
function badgeStars() { var n = 0; for (var k in (SAVE.badges || {})) n += SAVE.badges[k]; return n; }
function perkOn(id) { var n = badgeStars(); return PERKS.some(function (q) { return q.id === id && n >= q.at; }); }
// apply what you wear, know and own to your fighter (1P modes and co-op P1 only; Versus stays fair)
function applyGear(f) {
  gearInit(); var e = equipped(), st = function (sl) { return e[sl] ? partStars(e[sl], sl) : 0; }, lv = masteryLevel(f.chId);
  f.gear = e; f.gearStars = { hat: st('hat'), apron: st('apron'), gloves: st('gloves'), shoes: st('shoes') };
  f.sets = {}; GEAR_SETS.forEach(function (g) { var n = 0; SLOTS.forEach(function (sl) { if (e[sl] === g.id) n++; }); if (n >= 2) f.sets[g.id] = n; });
  var S = f.sets, hp = GV.hat * st('hat') + ML.hp * (lv - 1), dmg = 1 + GV.gloves * st('gloves') + ML.dmg * (lv - 1), take = 1 - GV.apron * st('apron'), kb = 1 - GV.apron * st('apron');
  var spd = 1 + GV.shoes * st('shoes'), fall = 1 - 0.08 * st('shoes'), meter = f.meterMul || 1;
  if (S.bbq) dmg += 0.1; if (S.sea) hp += 15;
  if (S.porter) { f.wt *= 1.25; }
  if (S.king) { dmg += 0.18; take -= 0.15; }
  if (S.lion) { f.jumpMul = 1.12; meter *= 1.35; } if (S.lion >= 4) f.meter += 50;
  if (S.sweet >= 4) fall *= 0.5;
  var sg = signBonus(signLv()), ate = f.menu ? {} : game.ate || {}; hp += sg.hp + (ate.noodle ? 20 : 0); dmg += sg.dmg + (ate.spicy ? 0.15 : 0); if (ate.tea) { f.meter = 100; meter *= 1.4; } f.spicy = !!ate.spicy;
  if (lv >= LV_FAST) meter *= 1.1; if (perkOn('meter')) f.meter = Math.min(100, f.meter + 30); if (perkOn('fall')) fall *= 0.7;
  f.hp = f.maxHp = Math.round(f.maxHp + hp); f.dmgMul = dmg; f.hurtMul = Math.max(0.5, take); f.kbTaken = (f.kbTaken || 1) * kb; f.spdMul = spd; f.fallMul = fall; f.meterMul = meter;
  f.mastery = lv; if (sup2On(f.chId)) f.sup2 = SUP2[f.chId]; f.wl = SAVE.wl || {};
  if (perkOn('arm')) { f.weapon = pick(weaponPool()); f.dur = weaponDur(f.weapon, f.wl[f.weapon] || 0); }
}
// everything that makes your hits stronger: gloves, sets, mastery and the level of the weapon that did it
function gearDmg(att, weapon) { if (!att) return 1; return (att.dmgMul || 1) * (1 + WL_DMG * ((att.wl || {})[weapon === undefined ? att.weapon : weapon] || 0)); }
// vendor mastery: play a vendor to level it up (Lv 4: second super, Lv 5: super charges 10% faster, Lv 7: victory move, Lv 10: golden name tag)
var MASTERY = [0, 3, 8, 15, 25, 40, 60, 85, 115, 150];
function masteryLevel(id) { var xp = ((SAVE.mastery || {})[id]) || 0, l = 1; for (var i = 1; i < MASTERY.length; i++) if (xp >= MASTERY[i]) l = i + 1; return l; }
// what a finished match pays out
function awardDrops(r, won) {
  gearInit(); r.coins = won ? 15 : 5; r.frags = {};
  var me = game.f[0]; if (me) SAVE.mastery[me.chId] = (SAVE.mastery[me.chId] || 0) + (won ? 2 : 1);
  if (!won) { SAVE.coins += r.coins; return; }
  var pool = game.mode === 'street' && !game.daily ? STREETS[game.streetIdx || 0].sets : STREETS.filter(function (s0, k) { return streetOpen(k); }).reduce(function (a, s0) { return a.concat(s0.sets); }, []);
  var n = game.mode === 'street' && !game.daily ? ((r.stars || 1) >= 3 ? 2 : 1) : 1; // pacing: first part ≈ 20 min, first full set ≈ 1–1.5 h, all 5★ ≈ 20+ h
  if (game.mode === 'street') r.coins += 10 * (r.stars || 1);
  if (game.mode === 'street' && !game.daily && !r.trophy && !r.newBest) r.coins = Math.round(r.coins * 0.6); // playing a level again without a new record
  if (game.mode === 'street' && !game.daily && game.level && game.level.boss) { var ck = STREETS[game.streetIdx || 0].id + game.levelIdx, cd = SAVE.chest && SAVE.chest.day === todayKey() ? SAVE.chest : (SAVE.chest = { day: todayKey() }); if (r.trophy || !cd[ck]) { n += 4; r.chest = true; } cd[ck] = 1; }
  var open = pool.filter(function (q) { return setNeeds(q) > 0; }); // fragments go to sets that still need them
  if (!open.length) r.coins += n * SPARE_COINS; else for (var i = 0; i < n; i++) { var sid = pick(open); r.frags[sid] = (r.frags[sid] || 0) + 1; }
  if (game.mode === 'street' && STREETS[game.streetIdx || 0].legend && r.chest) { if (setNeeds('king')) r.frags.king = (r.frags.king || 0) + 2; else r.coins += 40; }
  if (game.daily && !r.dailyDone) { if (setNeeds('king')) r.frags.king = (r.frags.king || 0) + 1; else r.coins += 40; r.coins += 40; var left = ['bbq', 'sweet', 'sea', 'lion', 'porter'].filter(function (q) { return setNeeds(q) > 0; }); if (left.length) { var extra = pick(left); r.frags[extra] = (r.frags[extra] || 0) + 3; } else r.coins += 15; }
  if (perkOn('coin')) r.coins = Math.round(r.coins * 1.2);
  SAVE.coins += r.coins; for (var k in r.frags) SAVE.frags[k] = (SAVE.frags[k] || 0) + r.frags[k];
}
// daily challenge: one special fight per day (same for everyone on that date); first win of the day pays a legendary fragment
function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function dailyLevel() {
  var key = todayKey(), h = 0; for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  var mods = ['durianrain', 'lowgrav', 'oil', 'fishonly', 'bighead', 'wind', 'heavy', 'supercharge'], st = ['counter', 'rooftop', 'kitchen'], ch = ['dad', 'mei', 'ace', 'kiddo', 'hero'];
  return { f: [[ch[h % 5], 0.6, 110, null], [ch[(h >> 3) % 5], 0.45, 70]], st: st[(h >> 5) % 3], mod: mods[(h >> 7) % mods.length], t: 75, daily: true };
}
function startDaily() { game.levelIdx = 0; game.level = dailyLevel(); game.daily = true; startMatch('street', { ch: game.level.f[0][0], skill: 0.6 }); }
function starsFor(hpFrac) { return hpFrac >= 0.6 ? 3 : hpFrac >= 0.3 ? 2 : 1; }
function streetStars() { var n = 0; SP().stars.forEach(function (v) { n += v || 0; }); return n; }
// Trophy road: one trophy per win, something new almost every win
var ROAD = [
  { at: 1, kind: 'weapon', id: 'fish' }, { at: 2, kind: 'char', id: 'mei' }, { at: 3, kind: 'stage', id: 'rooftop' },
  { at: 3, kind: 'mods', id: 'mods' }, { at: 4, kind: 'weapon', id: 'durian' }, { at: 5, kind: 'char', id: 'ace' },
  { at: 6, kind: 'stage', id: 'kitchen' }, { at: 7, kind: 'weapon', id: 'pin' }, { at: 8, kind: 'weapon', id: 'cracker' },
  { at: 10, kind: 'char', id: 'kiddo' }, { at: 12, kind: 'weapon', id: 'chili' },
];

// Stages: platforms (solid ones can't be jumped through), spawn points, hazard
var STAGES = {
  counter: { unlock: 0, spawn: [300, 660], hazard: 'scooter', plats: [
    { x0: 120, x1: 840, y: 420, solid: true }, { x0: 205, x1: 375, y: 330 }, { x0: 585, x1: 755, y: 330 }] },
  rooftop: { unlock: 3, spawn: [230, 730], hazard: 'none', plats: [
    { x0: 80, x1: 420, y: 430, solid: true }, { x0: 540, x1: 880, y: 430, solid: true },
    { x0: 140, x1: 260, y: 340 }, { x0: 700, x1: 820, y: 340 },
    { x0: 360, x1: 480, y: 362, move: { min: 340, max: 500, v: 70 } }] },
  kitchen: { unlock: 6, spawn: [260, 700], hazard: 'oil', plats: [
    { x0: 120, x1: 435, y: 420, solid: true }, { x0: 525, x1: 840, y: 420, solid: true }, { x0: 435, x1: 525, y: 448, solid: true, oil: true },
    { x0: 190, x1: 340, y: 335 }, { x0: 620, x1: 770, y: 335 }, { x0: 405, x1: 555, y: 255 }] },
};
var STAGE_ORDER = ['counter', 'rooftop', 'kitchen'];
function outOfBounds(p) { return p.y > H + 90 || p.x < -140 || p.x > W + 140; }

// ───────────────────────── save ─────────────────────────
var SAVE = { trophies: 0, tour: 0, laps: 0, street: 0, stars: [], ch: 'hero', seen: {}, wins: 0, matches: 0, firstMatch: true };
try { var sv = JSON.parse(localStorage.getItem('nmb_save') || 'null'); if (sv) for (var key in sv) SAVE[key] = sv[key]; } catch (e) {}
function save() { var js = JSON.stringify(SAVE); try { localStorage.setItem('nmb_save', js); } catch (e) {} if (window.NMM_ADS && NMM_ADS.dataSet) NMM_ADS.dataSet('nmb_save', js); }
// platform cloud save: keep whichever save has played more
function mergeCloudSave() { try { var raw = window.NMM_ADS && NMM_ADS.dataGet && NMM_ADS.dataGet('nmb_save'); if (!raw) { save(); return; } var cs = JSON.parse(raw); if (cs && (cs.matches || 0) > (SAVE.matches || 0)) { for (var k in cs) SAVE[k] = cs[k]; try { localStorage.setItem('nmb_save', raw); } catch (e) {} } else save(); } catch (e) {} }
function has(kind, id) {
  if (kind === 'char') return SAVE.trophies >= CHARS[id].unlock;
  if (kind === 'weapon') return SAVE.trophies >= (WEAPONS[id].unlock || 0);
  if (kind === 'stage') return SAVE.trophies >= STAGES[id].unlock;
  if (kind === 'mods') return SAVE.trophies >= 3;
  return false;
}
function nextUnlock() { for (var i = 0; i < ROAD.length; i++) if (ROAD[i].at > SAVE.trophies) return ROAD[i]; return null; }

// ───────────────────────── art ─────────────────────────
var IMG = {};
function img(name) {
  if (!IMG[name]) { var im = new Image(); im.src = 'art/' + name + '.webp'; IMG[name] = im; }
  var i2 = IMG[name]; return i2.complete && i2.naturalWidth ? i2 : null;
}
['pw-scooter', 'obs-table', 'obs-stools', 'pw-lantern', 'bg-counter', 'bg-rooftop', 'bg-kitchen', 'logo'].forEach(img);
['bowl', 'cup', 'box', 'pot', 'bucket', 'stool', 'stools', 'table', 'oilwok', 'plank', 'scooter', 'lantern'].forEach(function (n) { img('prop-' + n); });
['trophy', 'star', 'star-empty', 'lock', 'crown', 'speaker', 'pause', 'check', 'chest', 'coin'].forEach(function (n) { img('ui-' + n); });
// draw a painted icon centred at x,y with the given height (keeps aspect); returns false if not loaded yet
function icon(c, name, x, y, h) { var im = img(name); if (!im) return false; var w = im.width * h / im.height; c.drawImage(im, x - w / 2, y - h / 2, w, h); return true; }
['hero', 'dad', 'mei', 'ace', 'kiddo'].forEach(function (id) { ['h-', 'body-', 'uarm-', 'farm-', 'thigh-', 'shin-'].forEach(function (k) { img(k + id); }); img('h-' + id + '-hurt'); img('h-' + id + '-win'); });
['wok', 'skewer', 'fish', 'pin', 'durian', 'cracker', 'chili'].forEach(function (w) { img('w-' + w); });
// ── painted body parts (ChatGPT art). Each part is a vertical image: top = the joint nearer the body.
var PART_ANCHOR = {}; // x position (0..1) of the limb's centre line at the top of the image
function partAnchor(name, im) {
  if (PART_ANCHOR[name] !== undefined) return PART_ANCHOR[name];
  try { var cc = document.createElement('canvas'); cc.width = im.width; cc.height = im.height; var x2 = cc.getContext('2d'); x2.drawImage(im, 0, 0);
    var rows = Math.max(4, Math.round(im.height * 0.25)), d = x2.getImageData(0, 0, im.width, rows).data, sx = 0, n = 0;
    for (var y = 0; y < rows; y++) for (var x = 0; x < im.width; x++) if (d[(y * im.width + x) * 4 + 3] > 128) { sx += x; n++; }
    PART_ANCHOR[name] = n ? sx / n / im.width : 0.5;
  } catch (e) { PART_ANCHOR[name] = 0.5; } // file:// pages can't read pixels; centre is close enough
  return PART_ANCHOR[name];
}
var SIL = {}; // team-coloured silhouettes of parts, for the outline that tells you who is who
function silhouette(name, im, col) {
  var key = name + col; if (SIL[key]) return SIL[key];
  var cc = document.createElement('canvas'); cc.width = im.width; cc.height = im.height; var x2 = cc.getContext('2d');
  x2.drawImage(im, 0, 0); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = col; x2.fillRect(0, 0, im.width, im.height);
  return (SIL[key] = cc);
}
// draw a part from joint a (top of image) to joint b (bottom), extending ext0 above a and ext1 below b
function partDraw(c, name, a, b, ext0, ext1, fa, outline, ow) {
  var im = img(name); if (!im) return false;
  var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) + ext0 + ext1, sc = len / im.height, w = im.width * sc, ax = partAnchor(name, im);
  c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(dy, dx) - Math.PI / 2); c.scale(fa, 1);
  if (outline) { var si = silhouette(name, im, outline), o = ow || 2.6; [[o, 0], [-o, 0], [0, o], [0, -o]].forEach(function (d) { c.drawImage(si, -w * ax + d[0], -ext0 + d[1], w, len); }); }
  else c.drawImage(im, -w * ax, -ext0, w, len);
  c.restore(); return true;
}
function hasParts(id) { return !!(img('body-' + id) && img('uarm-' + id) && img('farm-' + id) && img('thigh-' + id) && img('shin-' + id)); }
// part list in drawing order: [image prefix, from point, to point, ext above, ext below, back?]
var PARTS = [['uarm-', 1, 5, 7, 3, 1], ['farm-', 5, 6, 4, 9, 1], ['thigh-', 0, 9, 8, 4, 1], ['shin-', 9, 10, 4, 12, 1], ['thigh-', 0, 7, 8, 4, 0], ['shin-', 7, 8, 4, 12, 0], ['body-', 1, 0, 13, 10, 0]];
var FRONT_ARM = [['uarm-', 1, 3, 7, 3, 0], ['farm-', 3, 4, 4, 9, 0]];

// ───────────────────────── fighter (active ragdoll) ─────────────────────────
// Points: 0 pelvis, 1 chest, 2 head, 3 front elbow, 4 front hand, 5 back elbow, 6 back hand, 7 knee L, 8 foot L, 9 knee R, 10 foot R
var LEG = 44, TORSO = 30, NECK = 22, UA = 21, FA = 21, THIGH = 23, SHIN = 23; // long floppy limbs = ragdoll look
var MASS = [4, 2.2, 1.6, 0.8, 0.8, 0.8, 0.8, 1, 1, 1, 1];
var RAD = [13, 15, 19, 5, 6, 5, 6, 5, 6, 5, 6];
var BONES = [[0, 1, TORSO], [1, 2, NECK], [1, 3, UA], [3, 4, FA], [1, 5, UA], [5, 6, FA], [0, 7, THIGH], [7, 8, SHIN], [0, 9, THIGH], [9, 10, SHIN]];

function makeFighter(id, x, face, chId, ctrl, opts) {
  opts = opts || {};
  var ch = CHARS[chId];
  var f = { id: id, team: opts.team || 0, chId: chId, ch: ch, ctrl: ctrl, face: face, hp: opts.hp || (opts.boss ? 150 : 100), maxHp: opts.hp || (opts.boss ? 150 : 100), boss: !!opts.boss, pts: [], weapon: 'fist', dur: 0,
    rag: 0, ground: false, coyote: 0, dropT: 0, phase: 0, atk: { st: 'idle', t: 0, charge: 0, hit: false }, ko: false, out: false,
    inp: { l: 0, r: 0, jump: 0, down: 0, atk: 0, sup: 0, toss: 0 }, prevAtk: 0, prevJump: 0, prevSup: 0, prevToss: 0, flash: 0, hits: 0, lastTip: null, tip: { x: 0, y: 0, dx: 1, dy: 0 }, tipV: { x: 0, y: 0 },
    ai: ctrl === 'cpu' ? { t: 0, want: 0.5, back: 0, jumpT: 0, rest: 0 } : null, wins: 0, recover: 0, armor: 0, meter: 0, sup: null, burn: 0, airJump: 0,
    headR: game.mod === 'bighead' ? 30 : 19, wt: ch.wt * (opts.boss ? 1.35 : 1), pow: ch.pow * (opts.boss ? 1.1 : 1) };
  if (ctrl === 'p1' || ctrl === 'p2') { f.trait = ch.trait; f.hp = f.maxHp = ch.hp; f.pow = ch.might; if (f.trait === 'belly') f.kbTaken = 0.85; if (f.trait === 'spirit') f.meterMul = 1.2; }
  var y = groundY(x) - LEG;
  var off = [[0, 0], [0, -TORSO], [0, -TORSO - NECK], [6 * face, -TORSO + 14], [14 * face, -TORSO + 28], [-6 * face, -TORSO + 14], [-12 * face, -TORSO + 28], [4, 18], [4, 38], [-4, 18], [-4, 38]];
  for (var i = 0; i < 11; i++) f.pts.push({ x: x + off[i][0], y: y + off[i][1], px: x + off[i][0], py: y + off[i][1] });
  return f;
}
function P(f, i) { return f.pts[i]; }
var FALL_DMG = 22;
var ROUND_PAUSE = 2.2; // real seconds from the final blow to the next round (or the result screen)
var CEIL = 96; // highest a body point may go (screen top is 0): keeps the whole head AND the name tag on screen
function respawn(f) {
  f.hp -= FALL_DMG * (f.fallMul || 1); f.flash = 0.2; f.lastHitT = game.time; sfx('fall'); sfx('ouch'); game.shake = 0.4;
  var sp = STAGES[game.stage].spawn, x = sp[f.team] + (f.id % 3 === 2 ? 60 : 0) * (f.team ? -1 : 1), p0 = P(f, 0), dx = x - p0.x, dy = (CEIL + 80) - p0.y; // drop back in just below the ceiling, fully on screen
  f.pts.forEach(function (q) { q.x += dx; q.y += dy; q.px = q.x; q.py = q.y; });
  f.rag = 0; f.armor = 1.4; f.burn = 0; f.atk.st = 'idle'; f.atk.charge = 0; f.liftT = 0.6;
  pop('-' + Math.round(FALL_DMG * (f.fallMul || 1)), x, 90, '#ff7a6a', 34);
}
function alive(f) { return !f.out && !f.ko; }
function nearestFoe(f) {
  var best = null, bd = 1e9, p0 = P(f, 0);
  game.f.forEach(function (o) { if (o.team === f.team || !alive(o)) return; var d = Math.abs(P(o, 0).x - p0.x) + Math.abs(P(o, 0).y - p0.y) * 0.5; if (d < bd) { bd = d; best = o; } });
  return best;
}
function teamDown(t) { var any = false, all = true; game.f.forEach(function (o) { if (o.team !== t) return; any = true; if (alive(o)) all = false; }); return any && all; }
function radOf(f, i) { return i === 2 ? f.headR : RAD[i]; }
function vel(p) { return { x: (p.x - p.px) / DT, y: (p.y - p.py) / DT }; }
function addVel(p, vx, vy) { p.px -= vx * DT; p.py -= vy * DT; }
function setVel(p, vx, vy) { p.px = p.x - vx * DT; p.py = p.y - vy * DT; }
function groundY(x) { var best = H; game.plats.forEach(function (pl) { if (pl.solid && x >= pl.x0 && x <= pl.x1 && pl.y < best) best = pl.y; }); return best; }
function groundUnder(x, y, reach, dropping) {
  var best = null;
  for (var i = 0; i < game.plats.length; i++) {
    var pl = game.plats[i];
    if (x < pl.x0 || x > pl.x1) continue;
    if (!pl.solid && dropping) continue;
    if (pl.y >= y - 6 && pl.y <= y + reach && (!best || pl.y < best.y)) best = pl;
  }
  return best;
}

function stepFighter(f, foe) {
  var pel = P(f, 0), ch = P(f, 1), hd = P(f, 2), C = f.ch;
  var W8 = WEAPONS[f.weapon], G = game.grav;
  if (f.flash > 0) f.flash -= DT;
  if (f.dropT > 0) f.dropT -= DT;
  if (f.armor > 0) f.armor -= DT;
  if (f.flinch > 0) f.flinch -= DT;
  if (f.jumpT > 0) f.jumpT -= DT;
  if (f.liftT > 0) f.liftT -= DT;
  if (f.wob > 0) f.wob -= DT;
  if (f.slowT > 0) f.slowT -= DT;
  if (f.sets && f.sets.sweet && f.hp > 0 && f.hp < f.maxHp && !f.out) { f.regenT = (f.regenT || 0) + DT; if (f.regenT > 3) { f.regenT = 0; f.hp = Math.min(f.maxHp, f.hp + 1); } }
  if (f.sets && f.sets.porter >= 4 && foe && !foe.out && (f.shoveCd = (f.shoveCd || 0) - DT) <= 0 && Math.abs(vel(P(f, 0)).x) > 140 && (P(foe, 0).x - P(f, 0).x) * vel(P(f, 0)).x > 0 && Math.abs(P(foe, 0).x - P(f, 0).x) < 66 && Math.abs(P(foe, 0).y - P(f, 0).y) < 50) { f.shoveCd = 1; hurt(foe, 5, norm(sign(P(foe, 0).x - P(f, 0).x), -0.5), 620, 0.35, 1); pop(T('shove'), P(foe, 0).x, P(foe, 0).y - 70, '#f2c230', 24); sfx('smack', 0.4); }
  if (f.burn > 0) { f.burn -= DT; f.burnTick = (f.burnTick || 0) - DT; if (f.burnTick <= 0) { f.burnTick = 0.25; hurt(f, 0.9, { x: 0, y: -1 }, 30, 0, 1); if (Math.random() < 0.6) game.fx.push({ x: ch.x + rnd(-10, 10), y: ch.y, vx: rnd(-30, 30), vy: -120, t: 0, life: 0.4, color: '#ff8a3a', star: false }); } }
  var ragdoll = f.rag > 0 || f.ko;
  if (f.rag > 0) { f.rag -= DT; if (f.rag <= 0) f.recover = 0.18; }

  for (var i = 0; i < 11; i++) {
    var p = f.pts[i], damp = ragdoll ? 0.992 : 0.99;
    var vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
    p.px = p.x; p.py = p.y;
    p.x += vx + game.wind * DT * DT * (ragdoll ? 1.4 : 0.6); p.y += vy + G * DT * DT;
  }

  var inp = f.inp, move = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  var jumpPress = inp.jump && !f.prevJump; f.prevJump = inp.jump;
  if (inp.down && jumpPress) { f.dropT = 0.3; jumpPress = false; }
  var atkPress = inp.atk && !f.prevAtk, atkRelease = !inp.atk && f.prevAtk; f.prevAtk = inp.atk;
  var supPress = inp.sup && !f.prevSup; f.prevSup = inp.sup;
  if (supPress && f.meter >= 100 && !ragdoll && !f.sup) startSuper(f);
  var tossPress = inp.toss && !f.prevToss; f.prevToss = inp.toss;
  if (tossPress) f.tossBuf = 0.4; else if (f.tossBuf > 0) f.tossBuf -= DT; // a throw pressed while stunned goes off when you recover
  if (f.tossBuf > 0 && !ragdoll && !f.sup && f.weapon !== 'fist') { f.tossBuf = 0; tossWeapon(f); }

  if (!ragdoll) {
    // players: you face where you press (never auto-turn); CPUs still turn toward their target
    var human = f.ctrl !== 'cpu';
    if (!f.sup && (f.atk.st === 'idle' || f.atk.st === 'wind' || f.atk.st === 'spray')) {
      if (human) { if (move) f.face = move; }
      else if (foe && !foe.out) f.face = sign(P(foe, 0).x - pel.x); else if (move) f.face = move;
    }
    var gr = groundUnder(pel.x, pel.y, LEG + 14, f.dropT > 0);
    var vy0 = (pel.y - pel.py) / DT;
    f.ground = !!gr && (vy0 > -120 || (!(f.jumpT > 0) && !(f.liftT > 0) && !f.sup));
    if (f.ground) { f.coyote = 0.08; f.airJump = C.jumps; if (gr.move) { pel.x += gr.dx; pel.px += gr.dx; } } else f.coyote -= DT;
    var spd = (f.atk.st === 'wind' || f.atk.st === 'spray' ? 170 : 250) * C.spd * (f.spdMul || 1) * (f.slowT > 0 ? 0.45 : 1);
    if (f.flinch > 0) spd *= 0.4;
    var slip = game.mod === 'oil' || game.slipT > 0;
    // players get snappy control: full speed almost at once, stop almost at once (ragdoll is for hits, not for steering)
    var vx0 = (pel.x - pel.px) / DT, ax = f.ground ? (slip ? (human ? 0.09 : 0.05) : (human ? 0.6 : 0.3)) : (human ? 0.3 : 0.16);
    if (f.recover > 0) { f.recover -= DT; spd *= 0.5; }
    var nvx = vx0 + (move * spd - vx0) * ax;
    if (f.sup) nvx = stepSuper(f, foe, nvx);
    if (f.ground && !(f.sup && f.sup.air)) {
      var ty = gr.y - LEG;
      pel.y = lerp(pel.y, ty, 0.35);
      setVel(pel, nvx, Math.min(0, (ty - pel.y) / DT * 0.2));
    } else setVel(pel, nvx, (pel.y - pel.py) / DT);
    // players: the whole body follows the stick, so limbs' momentum can't drag you after you let go
    if (human && f.ground && !f.sup && !(f.wob > 0)) for (var hq = 1; hq < 11; hq++) { var q0 = f.pts[hq], qv = (q0.x - q0.px) / DT; q0.px = q0.x - (qv + (nvx - qv) * 0.35) * DT; }
    if (jumpPress && !f.sup && (f.coyote > 0 || f.airJump > 0)) {
      var airJ = !(f.coyote > 0);
      if (f.coyote > 0) f.coyote = 0; else { f.airJump--; sparks(pel.x, pel.y + 30, '#fff', 6); }
      f.ground = false; f.jumpT = 0.3;
      var JV = -930 * Math.sqrt(game.grav / BASE_GRAV) * (airJ ? 0.68 : 1) * (f.jumpMul || 1); // air jumps are a short hop, not a rocket
      setVel(pel, nvx, JV);
      for (var jq = 1; jq < 11; jq++) { var q = P(f, jq); setVel(q, vel(q).x, JV); }
      sfx('jump');
    }
    var a = f.atk;
    var sway = Math.sin(game.time * 2.6 + f.id * 1.7) * 0.07 + Math.sin(game.time * 4.3 + f.id) * 0.03 + (f.ground && Math.abs(nvx) > 20 ? Math.sin(f.phase * 2) * 0.09 : 0);
    var lean = clamp(nvx / 700, -0.45, 0.45) + sway + (a.st === 'swing' ? 0.32 * f.face : 0) + (a.st === 'wind' ? -0.18 * f.face : 0);
    // ragdoll feel: a soft spring holds you up, so the body sways, lags and wobbles; a hit makes it go loose for a moment
    var k = f.recover > 0 ? 0.1 : f.wob > 0 ? 0.08 : 0.24;
    ch.x += (pel.x + Math.sin(lean) * TORSO - ch.x) * k;
    ch.y += (pel.y - Math.cos(lean) * TORSO - ch.y) * k;
    hd.x += (ch.x + Math.sin(lean * 1.6) * NECK - hd.x) * k * 0.55;
    hd.y += (ch.y - NECK - hd.y) * k * 0.55;
    var fl = P(f, 8), fr = P(f, 10);
    if (f.ground) {
      f.phase += Math.abs(nvx) * DT * 0.075;
      var st = Math.abs(nvx) > 20 ? 19 : 0, gy = gr.y - 6, fk = f.wob > 0 ? 0.15 : 0.32;
      fl.x += (pel.x + Math.sin(f.phase) * st + 7 - fl.x) * fk; fl.y += (gy - Math.max(0, Math.cos(f.phase)) * 13 * (st ? 1 : 0) - fl.y) * fk;
      fr.x += (pel.x - Math.sin(f.phase) * st - 7 - fr.x) * fk; fr.y += (gy - Math.max(0, -Math.cos(f.phase)) * 13 * (st ? 1 : 0) - fr.y) * fk;
    } else {
      fl.x += (pel.x + 9 - fl.x) * 0.2; fl.y += (pel.y + LEG * 0.75 - fl.y) * 0.2;
      fr.x += (pel.x - 7 - fr.x) * 0.2; fr.y += (pel.y + LEG * 0.8 - fr.y) * 0.2;
    }
    // knees bend forward toward a fixed offset (a constant push here used to slowly drag the whole body forward = 'can't steer')
    [[7, 8], [9, 10]].forEach(function (kp) { var kn = P(f, kp[0]), ft = P(f, kp[1]), mx = (pel.x + ft.x) / 2 + f.face * 6; var dxk = (mx - kn.x) * 0.3; kn.x += dxk; kn.px += dxk; });

    // attack state machine
    a.t += DT;
    if (atkPress) f.buf = 0.2; else if (f.buf > 0) f.buf -= DT;
    if (f.sup) { /* super owns the arms */ }
    else if (a.st === 'idle' && f.buf > 0 && !(f.flinch > 0)) { f.buf = 0; a.t = 0; a.charge = 0; a.st = W8.style === 'spray' ? 'spray' : 'wind'; }
    else if (a.st === 'spray') {
      if (!inp.atk || f.weapon !== 'chili') { a.st = 'idle'; a.t = 0; }
      else { f.sprayT = (f.sprayT || 0) - DT; if (f.sprayT <= 0) { f.sprayT = 0.045; spray(f); } f.useT = (f.useT || 0) + DT; if (f.useT > 0.22) { f.useT = 0; wearWeapon(f, 1); } }
    }
    else if (a.st === 'wind') {
      if (f.slowT > 0) a.t -= DT * 0.5; a.charge = clamp((a.t - 0.06) / (f.trait === 'quick' ? 0.35 : 0.5), 0, 1);
      if (!inp.atk || atkRelease) {
        a.st = 'swing'; a.t = 0; a.hit = false; a.power = a.charge;
        if (W8.style === 'throw') { throwIt(f, a.charge); a.hit = true; }
        else { addVel(pel, f.face * W8.lunge * (0.6 + a.charge * 0.8), 0); sfx('whoosh', a.charge); }
      }
    } else if (a.st === 'swing' && a.t >= W8.swing * (1 - 0.3 * (a.power || 0))) { a.st = 'recover'; a.t = 0; }
    else if (a.st === 'recover' && a.t >= W8.cool) { a.st = 'idle'; a.t = 0; }
    driveArms(f, WEAPONS[f.weapon]);
  } else {
    f.ground = false; f.sup = null;
    if (f.atk.st !== 'idle') { f.atk.st = 'idle'; f.atk.t = 0; }
  }

  // standing still means standing still: the joint solver may not slide an idle, grounded fighter (outside pushes still work)
  var hold = !ragdoll && f.ground && !move && !f.sup && !(f.wob > 0) && f.atk.st !== 'swing' && f.atk.st !== 'recover' ? pel.x : null;
  for (var it = 0; it < 4; it++) {
    for (var b = 0; b < BONES.length; b++) solve(f, BONES[b][0], BONES[b][1], BONES[b][2]);
    if (ragdoll) { minDist(f, 0, 2, TORSO + NECK * 0.7); minDist(f, 8, 2, 50); minDist(f, 10, 2, 50); }
  }
  if (hold !== null) { pel.x = hold; pel.px = hold; }
  if (!ragdoll && !(f.sup && f.sup.air)) {
    var g2 = groundUnder(pel.x, pel.y, LEG + 14, f.dropT > 0), vyNow = (pel.y - pel.py) / DT;
    if (f.ground && g2 && !(f.jumpT > 0)) { var ty2 = g2.y - LEG; pel.y = ty2 + (pel.y - ty2) * 0.3; pel.py = pel.y; }
    else if (!(f.jumpT > 0) && !(f.liftT > 0) && vyNow < -80) pel.py = pel.y + 80 * DT;
  }
  for (i = 0; i < 11; i++) collidePoint(f.pts[i], radOf(f, i), ragdoll || i === 2 || i === 1 || i === 4 || i === 6, f.dropT > 0);
  // soft ceiling: nobody may fly out of the top of the screen (jumps, big hits or supers)
  var topY = Math.min(hd.y, pel.y, ch.y);
  if (topY < CEIL) { var over = CEIL - topY; f.pts.forEach(function (q) { var vy = (q.y - q.py) / DT; q.y += over * 0.5; if (vy < 0) q.py = q.y - vy * 0.2 * DT; else q.py += over * 0.5; }); }
  var prevTip = f.lastTip;
  f.tip = weaponTip(f);
  var swingOn = f.atk.st === 'swing' || (f.atk.st === 'recover' && f.atk.t < 0.08) || (f.sup && (f.sup.type === 'spin' || f.sup.type === 'dash'));
  f.trail = f.trail || [];
  if (swingOn) { f.trail.push({ x: f.tip.x, y: f.tip.y, t: 0 }); if (f.trail.length > 14) f.trail.shift(); }
  if (prevTip) f.tipV = { x: (f.tip.x - prevTip.x) / DT, y: (f.tip.y - prevTip.y) / DT };
  f.lastTip = { x: f.tip.x, y: f.tip.y };
  if (!f.out && outOfBounds(pel)) {
    // falling off costs health and you drop back in; only a fall at low health finishes you
    if (f.team === 1) count('ringout'); else f.fell = true;
    if (FALL_DMG && f.hp > FALL_DMG * (f.fallMul || 1) && (game.state === 'fight' || game.state === 'title' || game.state === 'map')) respawn(f);
    else { f.out = true; onOut(f); }
  }
}

function driveArms(f, W8) {
  var ch = P(f, 1), hand = P(f, 4), bh = P(f, 6), a = f.atk, R = UA + FA, sx = ch.x + f.face * 4, sy = ch.y + 4;
  var tx, ty, k = 0.22;
  if (f.sup && f.sup.type === 'spin') { var ang0 = f.sup.t * 26; tx = sx + Math.cos(ang0) * R; ty = sy + Math.sin(ang0) * R; k = 0.8; }
  else if (W8.style === 'arc' || W8.style === 'throw') {
    var ang;
    if (a.st === 'wind') ang = lerp(-1.2, -2.5, Math.min(1, a.t / 0.18));
    else if (a.st === 'swing') { var u = clamp(a.t / (W8.swing * (1 - 0.3 * (a.power || 0))), 0, 1); ang = lerp(-2.5, 1.1, u * u * (3 - 2 * u)); k = 0.62 + 0.25 * (a.power || 0); }
    else if (a.st === 'recover') ang = 1.0;
    else ang = 0.55 + Math.sin(game.time * 3 + f.id) * 0.08;
    tx = sx + Math.cos(ang) * R * f.face; ty = sy + Math.sin(ang) * R;
  } else if (W8.style === 'spray') {
    tx = sx + f.face * R; ty = sy + (a.st === 'spray' ? -2 + Math.sin(game.time * 30) * 2 : 14); k = 0.4;
  } else {
    if (a.st === 'wind') { tx = sx - f.face * (8 + 6 * a.charge); ty = sy + 8; k = 0.3; }
    else if (a.st === 'swing') { tx = sx + f.face * (R + 10); ty = sy + 2; k = 0.7; }
    else if (a.st === 'recover') { tx = sx + f.face * R * 0.8; ty = sy + 6; }
    else { tx = sx + f.face * 14; ty = sy + 18 + Math.sin(game.time * 3 + f.id) * 2; }
  }
  var hx = (tx - hand.x) * k, hy = (ty - hand.y) * k; hand.x += hx; hand.y += hy; hand.px += hx; hand.py += hy;
  var bdx = (ch.x - f.face * 10 + Math.sin(f.phase) * 12 - bh.x) * 0.035, bdy = (ch.y + 30 - bh.y) * 0.035; bh.x += bdx; bh.y += bdy; bh.px += bdx; bh.py += bdy; // position-only nudge: no momentum = no drift
  var be = P(f, 5), bex = (ch.x - f.face * 6 - be.x) * 0.02; be.x += bex; be.px += bex;
  P(f, 3).y += 0.6; P(f, 5).y += 0.6;
}
function weaponTip(f) {
  var W8 = WEAPONS[f.weapon], hand = P(f, 4), el = P(f, 3);
  var dx = hand.x - el.x, dy = hand.y - el.y, l = Math.hypot(dx, dy) || 1;
  if ((f.weapon === 'skewer' || f.weapon === 'chili') && !(f.rag > 0)) { dx = lerp(dx / l, f.face, 0.6); dy = dy / l * 0.4; l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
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
  var fric = game.mod === 'oil' ? 0.97 : 0.8;
  for (var i = 0; i < game.plats.length; i++) {
    var pl = game.plats[i];
    if (p.x < pl.x0 - r * 0.5 || p.x > pl.x1 + r * 0.5) continue;
    if (!pl.solid && dropping) continue;
    if (p.y + r > pl.y && p.py + r <= pl.y + 4) {
      p.y = pl.y - r;
      var vx = p.x - p.px; p.px = p.x - vx * fric;
      if (p.py > p.y) p.py = p.y + (p.py - p.y) * -0.25;
      if (pl.move) { p.x += pl.dx; p.px += pl.dx; }
    } else if (pl.solid && p.y + r > pl.y + 4 && p.y < pl.y + 60) {
      if (p.x < pl.x0 + 10) p.x = pl.x0 - r * 0.5; else if (p.x > pl.x1 - 10) p.x = pl.x1 + r * 0.5;
    }
  }
}

// ───────────────────────── supers ─────────────────────────
function startSuper(f) {
  f.meter = 0; f.armor = 0.9;
  var type = superType(f); if (f.ctrl === 'p1') count('super');
  f.sup = { type: type, t: 0, hit: false, n: 0, air: type === 'slam' }; f.liftT = 1.6;
  f.atk.st = 'idle';
  if (type === 'slam') { f.pts.forEach(function (q) { setVel(q, 0, -1000); }); }
  pop(T('sup_' + type), P(f, 2).x, P(f, 2).y - 50, '#ffd75e', 30);
  game.flashT = 0.25; sfx('super'); startSuper2(f, type);
}
function stepSuper(f, foe, nvx) {
  var s = f.sup, pel = P(f, 0); s.t += DT;
  var fp = foe && !foe.out ? P(foe, 0) : null;
  if (s.type === 'dash') {
    nvx = f.face * 1250;
    if (fp && !s.hit && Math.hypot(fp.x - pel.x, fp.y - pel.y) < 52 && foe.armor <= 0) {
      s.hit = true; superHit(f, foe, 22, norm(f.face, -0.55), 1300, 1.0);
    }
    if (Math.random() < 0.6) game.fx.push({ x: pel.x - f.face * 20, y: pel.y + rnd(-30, 10), vx: -f.face * 200, vy: 0, t: 0, life: 0.25, color: '#ffd75e', star: true });
    if (s.t > 0.32) f.sup = null;
  } else if (s.type === 'slam') {
    nvx = fp ? clamp((fp.x - pel.x) * 2.5, -420, 420) : 0;
    if (s.t > 0.38 && !s.dive) { s.dive = true; setVel(pel, nvx, 1800); }
    var gr = groundUnder(pel.x, pel.y, LEG + 10, false);
    if (s.dive && gr && pel.y > gr.y - LEG - 6) {
      game.shake = 1; sfx('explode'); sparks(pel.x, gr.y, '#ffd75e', 30);
      game.rings.push({ x: pel.x, y: gr.y, r: 10, max: 170, t: 0 });
      if (fp && Math.abs(fp.x - pel.x) < 170 && Math.abs(fp.y - pel.y) < 110 && foe.armor <= 0) superHit(f, foe, 20, norm(sign(fp.x - pel.x), -1.3), 1250, 1.0);
      f.sup = null;
    }
    if (s.t > 1.6) f.sup = null;
  } else if (s.type === 'barrage') {
    nvx *= 0.3;
    if (s.t > s.n * 0.11 && s.n < 5) { s.n++; spawnProj('cracker', f, P(f, 4).x, P(f, 4).y - 10, f.face * rnd(380, 820), rnd(-640, -300)); sfx('whoosh', 0.3); }
    if (s.t > 0.7) f.sup = null;
  } else if (s.type === 'spin') {
    nvx = f.face * 160;
    if (fp && Math.hypot(fp.x - pel.x, fp.y - pel.y) < 74 && foe.armor <= 0 && (s.cd || 0) <= 0) {
      s.cd = 0.16; s.n++;
      var last = s.n >= 5;
      superHit(f, foe, last ? 12 : 4, norm(f.face, last ? -1 : -0.3), last ? 1200 : 420, last ? 0.9 : 0);
      if (last) f.sup = null;
    }
    s.cd = (s.cd || 0) - DT;
    if (f.sup && s.t > 1.1) f.sup = null;
  } else nvx = stepSuper2(f, s, nvx);
  return nvx;
}
function superHit(att, def, dmg, dir, kb, stun) {
  dmg *= att.pow * (att.dmgMul || 1) * (att.sets && att.sets.lion >= 4 ? 1.3 : 1);
  gainMeter(att, def, dmg);
  hurt(def, dmg * 0.8, dir, Math.min(1500, kb * 0.65 / def.wt * kbBoost(def, dmg)), stun, 1);
  if (!stun) { def.flinch = 0.2; }
  pop(T('super'), P(def, 2).x, P(def, 2).y - 40, '#ffd75e', 34);
  sparks(P(def, 1).x, P(def, 1).y, '#ffd75e', 20); sfx('bonk', 1);
  game.freeze = 0.08; game.shake = 0.9;
  if (dmg > (game.best ? game.best.dmg : 0)) game.best = { dmg: Math.round(dmg), by: att.id, w: 'super' };
}
function gainMeter(att, def, dmg) {
  var m = game.mod === 'supercharge' ? 3 : 1;
  if (att && !att.sup) att.meter = Math.min(100, att.meter + dmg * 1.1 * m * (att.meterMul || 1));
  if (def) def.meter = Math.min(100, def.meter + dmg * 0.8 * m);
}
var DMG_SCALE = 0.6; // overall damage; lower = longer fights
var KB_SCALE = 0.9; // overall knock-back; lower = longer fights, fewer instant ring-outs
function kbBoost(def, dmg) { return (0.22 + Math.pow(clamp((def.maxHp - Math.max(0, def.hp - dmg)) / def.maxHp, 0, 1), 2.2) * 2.1) * (game.mod === 'heavy' ? 1.5 : 1) * (game.mod === 'lowgrav' ? 0.6 : 1); }

// ───────────────────────── melee hits ─────────────────────────
function segDist(px, py, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return { d: Math.hypot(px - (ax + dx * t), py - (ay + dy * t)), t: t };
}
function checkHits(att, def) {
  if (def.ko || def.out || att.ko || def.armor > 0) return;
  var a = att.atk, W8 = WEAPONS[att.weapon];
  if (W8.style === 'throw' || W8.style === 'spray') return;
  var swinging = a.st === 'swing' || (a.st === 'recover' && a.t < 0.04);
  var tipSpd = Math.hypot(att.tipV.x, att.tipV.y);
  var flail = att.rag > 0 && tipSpd > 1100 && att.weapon !== 'fist';
  if ((!swinging || a.hit) && !flail) return;
  if (flail && att.flailCd > 0) return;
  var hand = P(att, 4), tip = att.tip;
  var parts = [2, 1, 0];
  for (var n = 0; n < 3; n++) {
    var pi = parts[n], q = P(def, pi), sd = segDist(q.x, q.y, hand.x, hand.y, tip.x, tip.y);
    if (sd.d > radOf(def, pi) + W8.rad) continue;
    var qv = vel(q), rv = Math.hypot(att.tipV.x - qv.x, att.tipV.y - qv.y);
    var power = Math.max(380, rv) * W8.mass * (1 + 0.35 * (a.power || 0));
    var sweet = att.weapon !== 'fist' && sd.t > 0.65 && (a.power || 0) > 0.75;
    var dmg = power / 290 * (pi === 2 ? (game.mod === 'bighead' ? 1.5 : 1.25) : 1) * (sweet ? 1.3 : 1) * att.pow * gearDmg(att), lucky = att.sets && att.sets.king >= 4 && Math.random() < 0.2; // Night Market King: golden double hits
    if (lucky) { dmg *= 2; pop(T('lucky'), q.x, q.y - 74, '#ffd75e', 30); for (var gc = 0; gc < 12; gc++) game.fx.push({ x: q.x, y: q.y, vx: rnd(-280, 280), vy: rnd(-460, -120), t: 0, life: 0.9, color: '#ffd75e', coin: true }); }
    dmg = clamp(dmg, 1.5, 36);
    a.hit = true; att.flailCd = 0.3;
    var blocked = def.weapon === 'wok' && def.rag <= 0 && def.atk.st === 'idle' && !def.sup && sign(P(att, 0).x - P(def, 0).x) === def.face;
    var dir = norm(att.tipV.x * 0.55 + att.face * 900 * 0.45, att.tipV.y * 0.4 - 520);
    if (blocked) {
      dmg *= 0.2; hurt(def, dmg, dir, power * 0.12, 0, pi);
      hurt(att, 0, { x: -dir.x, y: -0.4 }, 380, 0.4, 1);
      wearWeapon(def, 1); wearWeapon(att, 1); gainMeter(null, def, 6);
      pop(T('clang'), (tip.x + q.x) / 2, q.y - 30, '#9fe7ff', 30); sparks(tip.x, tip.y, '#ffe9a8', 16);
      sfx('clang'); game.freeze = 0.07; game.shake = 0.3;
      return;
    }
    var big = dmg >= 11 || (def.hp - dmg < 35 && dmg >= 6);
    var stun = big ? clamp(0.25 + dmg * 0.025, 0.3, 0.9) : 0;
    if (!big) { def.flinch = 0.2; def.atk.st = 'idle'; def.atk.t = 0; }
    gainMeter(att, def, dmg);
    hurt(def, dmg, dir, Math.min(1800, power * 0.14 * kbBoost(def, dmg) * (big ? 1 : 0.6) * (W8.kb || 1) / def.wt), stun, pi);
    if (att.sets && att.sets.bbq >= 4) def.burn = Math.max(def.burn, 2.2);
    if (att.sets && att.sets.sea >= 4) { def.slowT = 2.5; }
    att.hits++;
    wearWeapon(att, 1);
    if (dmg >= 14 && def.weapon !== 'fist' && Math.random() < 0.5) dropWeapon(def, dir);
    var word = sweet ? T('crit') : att.weapon === 'wok' ? (pi === 2 ? T('bonk') : T('wham')) : att.weapon === 'skewer' ? T('poke') : att.weapon === 'fish' ? T('splat') : T('smack');
    pop(word, q.x, q.y - 40, sweet ? '#ffd75e' : '#fff', 18 + dmg * 0.9);
    sparks(q.x, q.y, att.weapon === 'fish' ? '#9fe7ff' : att.weapon === 'wok' ? '#ffd75e' : '#ff9a7a', 4 + dmg * 0.5 | 0);
    crumbs(q.x, q.y, att.weapon, 6 + dmg | 0, dir);
    sfx(att.weapon === 'wok' ? 'bonk' : att.weapon === 'skewer' ? 'poke' : att.weapon === 'fish' ? 'splat' : 'smack', dmg / 30);
    game.freeze = 0.06 + dmg * 0.004; game.shake = Math.min(0.8, dmg / 26);
    if (dmg > (game.best ? game.best.dmg : 0)) game.best = { dmg: Math.round(dmg), by: att.id, w: att.weapon };
    return;
  }
}
function hurt(f, dmg, dir, kb, stun, part) {
  if (dmg > 0) hypeUp(dmg * 0.6);
  dmg *= DMG_SCALE * (f.hurtMul || 1); kb *= KB_SCALE * (f.kbTaken || 1);
  if (dmg > 0) { f.hp = Math.max(0, f.hp - dmg); f.flash = 0.12; }
  f.lastHitT = game.time; f.lastKb = Math.round(kb); if (kb > 150) f.liftT = 0.7;
  if (game.log && dmg > 0) game.log.push([Math.round(game.time * 10) / 10, f.id, Math.round(dmg), Math.round(kb), (new Error().stack.split('\n')[2] || '').trim().split(' ')[1]]);
  for (var i = 0; i < 11; i++) addVel(f.pts[i], dir.x * kb * (i === part ? 1.6 : 1), dir.y * kb * (i === part ? 1.6 : 1));
  if (dmg > 0) f.wob = Math.max(f.wob || 0, clamp(0.18 + dmg / 25, 0.2, 0.55));
  // the hit part snaps away extra hard so you SEE where it landed
  if (dmg > 0 && part !== undefined) { var hp0 = f.pts[part === 1 ? 2 : part]; addVel(hp0, dir.x * (120 + dmg * 14), dir.y * (120 + dmg * 14) - 60); }
  if (stun) { f.rag = Math.max(f.rag, stun); f.atk.st = 'idle'; f.sup = null;
    if (kb > 500) { // cartwheel: head and feet spin opposite ways so big hits tumble
      var sp = Math.min(kb, 1400) * 0.45 * (Math.random() < 0.5 ? 1 : -1);
      addVel(f.pts[2], -dir.y * sp, dir.x * sp); addVel(f.pts[8], dir.y * sp, -dir.x * sp); addVel(f.pts[10], dir.y * sp, -dir.x * sp);
      if (kb > 900) sfx('ouch');
    } }
  if (f.hp <= 0 && !f.ko) { f.ko = true; onKO(f); }
}
function wearWeapon(f, n) {
  if (f.weapon === 'fist') return;
  f.dur -= n;
  if (f.dur <= 0) { sparks(f.tip.x, f.tip.y, '#cfc6b8', 14); if (WEAPONS[f.weapon].style !== 'throw') sfx('break'); f.weapon = 'fist'; f.atk.st = 'idle'; }
}
// throw away what you hold: it flies forward spinning, can bonk whoever it hits, then lands as a pick-up again
function tossWeapon(f) {
  var w = f.weapon, h = P(f, 4), pv = vel(P(f, 0));
  if (WEAPONS[w].style === 'throw') { throwIt(f, 0.7); if (f.weapon === w) { /* still has ammo */ } return; }
  spawnProj(w, f, h.x + f.face * 14, h.y - 8, f.face * 820 + pv.x * 0.4, -330);
  var q = game.projs[game.projs.length - 1]; q.tossed = true; q.dur = f.dur;
  f.weapon = 'fist'; f.dur = 0; f.atk.st = 'idle'; f.atk.t = 0;
  sfx('toss'); pop(T('toss'), P(f, 2).x, P(f, 2).y - 60, '#9fe7ff', 22);
}
function dropWeapon(f, dir) {
  var t = f.tip;
  game.items.push({ type: f.weapon, dur: f.dur, x: t.x, y: t.y, vx: dir.x * 400 + rnd(-80, 80), vy: -500, ang: 0, va: rnd(-14, 14), cool: 0.6 });
  f.weapon = 'fist';
}

// ───────────────────────── projectiles, fire, explosions ─────────────────────────
function spawnProj(type, owner, x, y, vx, vy) { game.projs.push({ type: type, owner: owner ? owner.id : -1, x: x, y: y, vx: vx, vy: vy, t: 0, ang: 0, bounces: 0, life: type === 'fire' ? 0.42 : 6 }); }
function throwIt(f, c) {
  var h = P(f, 4), pv = vel(P(f, 0));
  spawnProj(f.weapon, f, h.x + f.face * 10, h.y - 6, f.face * (460 + 520 * c) + pv.x * 0.4, -300 - 260 * c);
  sfx('whoosh', 0.5);
  wearWeapon(f, 1);
}
function spray(f) {
  var t = f.tip;
  spawnProj('fire', f, t.x, t.y, f.face * rnd(520, 700) + vel(P(f, 0)).x * 0.5, rnd(-120, 40));
  if (Math.random() < 0.3) sfx('sizzle');
}
function explode(x, y, owner) {
  sfx('explode'); game.shake = 0.8; game.freeze = 0.05;
  game.rings.push({ x: x, y: y, r: 10, max: 95, t: 0 });
  sparks(x, y, '#ffb13b', 22); sparks(x, y, '#ff5a3a', 12);
  game.props.forEach(function (pr) { var d = Math.hypot(pr.x - x, pr.y - y); if (d < 140) kickProp(pr, (pr.x - x) * 6, -500); });
  game.f.forEach(function (f) {
    if (f.out || f.ko || f.armor > 0) return;
    var c = P(f, 1), d = Math.hypot(c.x - x, c.y - y);
    if (d > 100) return;
    var att = owner >= 0 ? game.f[owner] : null, k = 1 - d / 100, dmg = (6 + 9 * k) * gearDmg(att, 'cracker');
    if (att && att !== f && att.team === f.team) return;
    if (att && att !== f) gainMeter(att, f, dmg);
    hurt(f, dmg, norm(c.x - x, c.y - y - 40), Math.min(1500, (450 + 600 * k) / f.wt * kbBoost(f, dmg)), 0.6, 1);
    pop(T('boom'), c.x, c.y - 50, '#ffb13b', 30);
  });
}
function stepProjs() {
  for (var i = game.projs.length - 1; i >= 0; i--) {
    var q = game.projs[i]; q.t += DT;
    var fire = q.type === 'fire';
    q.vy += game.grav * DT * (fire ? 0.15 : 1); q.vx += game.wind * DT * 0.5;
    q.x += q.vx * DT; q.y += q.vy * DT; q.ang += (fire ? 0 : 12) * DT * sign(q.vx);
    var r = fire ? 8 : q.type === 'durian' ? 14 : q.tossed ? 13 : 9, dead = q.t > q.life || q.y > H + 60;
    // platforms
    for (var k = 0; k < game.plats.length && !dead; k++) {
      var pl = game.plats[k];
      if (q.x > pl.x0 && q.x < pl.x1 && q.y + r > pl.y && q.y - q.vy * DT + r <= pl.y + 2 && q.vy > 0) {
        if (fire) { dead = true; if (Math.random() < 0.25 && game.fires.length < 30) game.fires.push({ x: q.x, y: pl.y, t: 0, owner: q.owner }); }
        else if (q.type === 'cracker') { q.y = pl.y - r; q.vy = 0; q.vx *= 0.7; if (!q.fuse) q.fuse = 0.5; }
        else { q.y = pl.y - r; q.vy *= -0.45; q.vx *= 0.7; q.bounces++; if (q.bounces > (q.tossed ? 1 : 2)) dead = true; }
      }
    }
    if (q.fuse) { q.fuse -= DT; if (q.fuse <= 0) { explode(q.x, q.y, q.owner); dead = true; } }
    // fighters
    for (var n = 0; n < game.f.length && !dead; n++) {
      var f = game.f[n], own = q.owner >= 0 ? game.f[q.owner] : null;
      if (f.out || f.ko || f.armor > 0 || (f.id === q.owner && q.t < 0.25) || (own && own !== f && own.team === f.team)) continue;
      for (var pi = 0; pi < 3 && !dead; pi++) {
        var pt = P(f, pi);
        if (Math.hypot(pt.x - q.x, pt.y - q.y) > radOf(f, pi) + r) continue;
        var att = q.owner >= 0 ? game.f[q.owner] : null;
        if (q.type === 'cracker') { explode(q.x, q.y, q.owner); dead = true; break; }
        if (fire) {
          if (f.id === q.owner) continue;
          hurt(f, 0.8 * gearDmg(att, 'chili'), norm(q.vx, -60), 60, 0, pi); f.burn = 1.2; f.flinch = 0.1; if (att) gainMeter(att, f, 0.8); dead = true; break;
        }
        // durian
        var spd = Math.hypot(q.vx, q.vy), dmg = clamp(spd / 70, 6, 16) * (att ? att.pow : 1) * (q.tossed ? 0.6 + WEAPONS[q.type].mass * 0.5 : 1) * (att && att.trait === 'arm' ? 1.35 : 1) * gearDmg(att, q.type);
        if (att) gainMeter(att, f, dmg); if (q.tossed && att && att.ctrl === 'p1') count('toss');
        hurt(f, dmg, norm(q.vx, -260), Math.min(1600, spd * 0.6 * kbBoost(f, dmg) / f.wt), dmg >= 9 ? 0.5 : 0, pi);
        pop(T('thud'), pt.x, pt.y - 40, '#b8ff7a', 26); sparks(q.x, q.y, '#9ad04a', 12); sfx(q.tossed && q.type === 'wok' ? 'bonk' : 'smack', 0.5); if (q.tossed) crumbs(q.x, q.y, q.type, 10, norm(q.vx, -100));
        game.freeze = 0.05; game.shake = 0.5;
        q.vx *= -0.3; q.vy = -300; q.bounces += 2; if (q.bounces > 2) dead = true;
        break;
      }
    }
    if (dead && q.tossed && q.y < H && q.x > 0 && q.x < W) sfx('thunk');
    if (dead && q.tossed && q.y < H && q.x > 0 && q.x < W) game.items.push({ type: q.type, dur: q.dur, x: q.x, y: q.y, vx: q.vx * 0.3, vy: -200, ang: q.ang, va: rnd(-8, 8), cool: 0.35 });
    if (dead) game.projs.splice(i, 1);
  }
  for (i = game.fires.length - 1; i >= 0; i--) {
    var fr = game.fires[i]; fr.t += DT;
    if (fr.t > 2.2) { game.fires.splice(i, 1); continue; }
    game.f.forEach(function (f) { var own = fr.owner >= 0 ? game.f[fr.owner] : null; if (f.out || f.ko || f.id === fr.owner || (own && own.team === f.team)) return; var ft = Math.max(P(f, 8).y, P(f, 10).y); if (Math.abs(P(f, 0).x - fr.x) < 18 && Math.abs(ft - fr.y) < 16) f.burn = Math.max(f.burn, 0.6); });
  }
}

// ───────────────────────── items, hazards ─────────────────────────
function weaponPool() {
  if (game.mod === 'fishonly') return ['fish'];
  var out = [];
  for (var w in WEAPONS) if (w !== 'fist' && (game.mode === 'pvp' || game.mode === 'demo' || has('weapon', w))) out.push(w);
  return out;
}
function spawnItem() {
  var solids = game.plats.filter(function (p) { return !p.oil && !p.move; }), pl = pick(solids);
  game.items.push({ type: pick(weaponPool()), dur: 0, x: rnd(pl.x0 + 30, pl.x1 - 30), y: -40, vx: 0, vy: 0, ang: 0, va: rnd(-3, 3), cool: 0, chute: true });
}
function stepItems() {
  for (var i = game.items.length - 1; i >= 0; i--) {
    var it = game.items[i];
    if (it.cool > 0) it.cool -= DT;
    it.vy += game.grav * DT * (it.chute ? 0.12 : 1);
    if (it.chute) it.vy = Math.min(it.vy, 140);
    it.x += it.vx * DT; it.y += it.vy * DT; it.ang += it.va * DT;
    for (var k = 0; k < game.plats.length; k++) {
      var pl = game.plats[k];
      if (it.x > pl.x0 && it.x < pl.x1 && it.y > pl.y - 8 && it.y - it.vy * DT <= pl.y - 8) { it.y = pl.y - 8; it.vy = 0; it.vx *= 0.6; it.va = 0; it.ang *= 0.8; it.chute = false; if (pl.move) it.x += pl.dx; }
    }
    if (it.y > H + 60) { game.items.splice(i, 1); continue; }
    if (it.cool > 0) continue;
    for (var f = 0; f < game.f.length; f++) {
      var fi = game.f[f];
      if ((fi.weapon !== 'fist' && it.type !== 'bun') || fi.rag > 0 || fi.ko || fi.sup) continue;
      var pel = P(fi, 0), hand = P(fi, 4);
      if (it.type === 'bun') { if (Math.hypot(pel.x - it.x, pel.y + 20 - it.y) < 46) { fi.hp = Math.min(fi.maxHp, fi.hp + 15); pop('+15', pel.x, pel.y - 90, '#7aff9a', 26); sfx('pickup'); game.items.splice(i, 1); break; } continue; }
      if (Math.hypot(pel.x - it.x, pel.y + 20 - it.y) < 46 || Math.hypot(hand.x - it.x, hand.y - it.y) < 30) {
        fi.weapon = it.type; fi.dur = it.dur || weaponDur(it.type, (fi.wl || {})[it.type] || 0); fi.atk.st = 'idle'; game.items.splice(i, 1);
        pop(T('w_' + it.type), pel.x, pel.y - 90, '#ffd75e', 20); sfx('pickup');
        if (fi.ctrl !== 'cpu' && !isTouch && (SAVE.tossTips || 0) < 4) { SAVE.tossTips = (SAVE.tossTips || 0) + 1; pop(fi.ctrl === 'p2' ? 'O ↗' : T('tossHint'), pel.x, pel.y - 118, '#9fe7ff', 18); }
        break;
      }
    }
  }
}
var PROP_SPOTS = {
  counter: [['bowl', 160], ['cup', 205], ['stool', 470], ['bowl', 520], ['box', 780], ['cup', 820]],
  rooftop: [['bucket', 110], ['box', 380], ['bucket', 590], ['box', 850]],
  kitchen: [['pot', 150], ['bowl', 200], ['cup', 410], ['bowl', 560], ['pot', 800]],
};
function setupProps() {
  game.props = (PROP_SPOTS[game.stage] || []).map(function (d) { return { type: d[0], x: d[1], y: groundY(d[1]) - 8, vx: 0, vy: 0, ang: 0, va: 0, rest: true, hitT: 0 }; });
}
function kickProp(pr, vx, vy) { pr.rest = false; pr.vx = clamp(vx, -900, 900); pr.vy = Math.min(-250, vy); pr.va = rnd(-18, 18); if (pr.hitT <= 0) { sfx('clatter'); crumbs(pr.x, pr.y, pr.type === 'bowl' || pr.type === 'pot' ? 'wok' : 'pin', 6, norm(vx, -1)); } pr.hitT = 0.3; }
function stepProps() {
  game.props.forEach(function (pr) {
    if (pr.hitT > 0) pr.hitT -= DT;
    if (!pr.rest) {
      pr.vy += game.grav * DT; pr.x += pr.vx * DT; pr.y += pr.vy * DT; pr.ang += pr.va * DT;
      game.plats.forEach(function (pl) { if (pr.x > pl.x0 && pr.x < pl.x1 && pr.y > pl.y - 8 && pr.y - pr.vy * DT <= pl.y - 8 && pr.vy > 0) { pr.y = pl.y - 8; pr.vy *= -0.35; pr.vx *= 0.6; pr.va *= 0.5; if (Math.abs(pr.vy) < 60) { pr.vy = 0; pr.rest = true; pr.ang = 0; } } });
    }
    if (pr.y > H + 80) return;
    game.f.forEach(function (f) {
      for (var i = 0; i < 11; i++) { var q = f.pts[i], v = vel(q), sp = Math.hypot(v.x, v.y);
        if (sp > 260 && Math.abs(q.x - pr.x) < 20 && Math.abs(q.y - pr.y) < 22) { kickProp(pr, v.x * 0.9, v.y * 0.6 - 300); break; } }
    });
  });
}
function stepPlats() {
  game.plats.forEach(function (pl) {
    if (!pl.move) return;
    var w = pl.x1 - pl.x0, nx = pl.x0 + pl.move.v * pl.dir * DT;
    if (nx < pl.move.min) { nx = pl.move.min; pl.dir = 1; } else if (nx > pl.move.max) { nx = pl.move.max; pl.dir = -1; }
    pl.dx = nx - pl.x0; pl.x0 = nx; pl.x1 = nx + w;
  });
}
// ───────────────────────── stall machines: "the night market is a weapon" ─────────────────────────
// Knock someone into one of these and it fires. Two or more in a row (within 1.6 s) = NIGHT MARKET COMBO (slow-mo, double damage).
var MACHINE_ART = true; // set true once art/mc-*.webp exist (avoids 404s for art that hasn't been drawn yet)
var MACHINES = {
  counter: [{ type: 'fryer', x: 152, y: 420, w: 54, h: 44 }, { type: 'lanternrow', x: 480, y: 262, w: 120, h: 40 }, { type: 'steamer', x: 806, y: 420, w: 50, h: 62 }],
  rooftop: [{ type: 'clothesline', x: 96, y: 430, w: 26, h: 120 }, { type: 'acfan', x: 398, y: 430, w: 44, h: 38 }, { type: 'watertank', x: 790, y: 340, w: 56, h: 70 }],
  kitchen: [{ type: 'ricebag', x: 150, y: 420, w: 44, h: 50 }, { type: 'rack', x: 300, y: 282, w: 100, h: 66 }, { type: 'fridge', x: 818, y: 420, w: 44, h: 96 }],
};
function setupMachines() { game.machines = (MACHINES[game.stage] || []).map(function (m) { var q = {}; for (var k in m) q[k] = m[k]; q.cd = 0; q.fx = 0; return q; }); game.hype = 0; game.slipT = 0; game.combos = 0; }
function inMachine(m, p) { return p.x > m.x - m.w / 2 && p.x < m.x + m.w / 2 && p.y > m.y - m.h && p.y < m.y; }
function flying(f) { var v = vel(P(f, 1)); return f.rag > 0 || ((game.time - (f.lastHitT || -9)) < 0.9 && Math.hypot(v.x, v.y) > 260); }
function stepMachines(dt) {
  if (game.slipT > 0) game.slipT -= dt;
  (game.machines || []).forEach(function (m) {
    if (m.cd > 0) m.cd -= dt; if (m.fx > 0) m.fx -= dt;
    if (m.cd > 0 || game.state !== 'fight') return;
    game.f.forEach(function (f) {
      if (m.cd > 0 || !alive(f) || f.armor > 0 || !flying(f)) return;
      if (![0, 1, 2].some(function (i) { return inMachine(m, P(f, i)); })) return;
      fireMachine(m, f);
    });
  });
}
function fireMachine(m, f) {
  m.cd = 2.4; m.fx = 0.6; if (f.team === 1) count('machine');
  // chain: machines hit back-to-back on the same person
  f.chainN = (game.time - (f.chainT || -9) < 1.6) ? (f.chainN || 0) + 1 : 1; f.chainT = game.time;
  var king4 = game.f.some(function (o) { return o.team !== f.team && alive(o) && o.sets && o.sets.king >= 4; });
  var mult = (f.chainN >= 2 ? 2 : 1) * (king4 ? 1.5 : 1), c = P(f, 1), side = sign(c.x - m.x || 1), toCentre = sign(480 - m.x || 1);
  var D = function (d) { return d * mult; };
  if (m.type === 'fryer') { hurt(f, D(8), norm(side * 0.3, -1), 760, 0.6, 1); f.burn = 1.6; pop(T('mc_fryer'), m.x, m.y - 70, '#ffb13b', 30); sfx('sizzle'); sfx('splat'); crumbs(m.x, m.y - 40, 'chili', 14, { x: 0, y: -1 }); }
  else if (m.type === 'steamer') { hurt(f, D(5), norm(-0.25 * side, -1), 980, 0.5, 1); pop(T('mc_steamer'), m.x, m.y - 80, '#ffffff', 30); sfx('sizzle'); for (var i = 0; i < 14; i++) game.fx.push({ x: m.x + rnd(-20, 20), y: m.y - 60, vx: rnd(-80, 80), vy: rnd(-420, -200), t: 0, life: 0.7, color: 'rgba(255,255,255,.8)', star: false }); }
  else if (m.type === 'lanternrow') { m.drop = { x: c.x, y: m.y - 10, vy: 0 }; hurt(f, D(4), norm(side, 0.6), 420, 0.6, 2); pop(T('mc_lantern'), m.x, m.y - 30, '#ff7a3a', 28); sfx('clatter'); }
  else if (m.type === 'clothesline') { var v = vel(c); f.pts.forEach(function (q) { var vq = vel(q); setVel(q, Math.abs(vq.x) * 1.1 + 380, vq.y * 0.3 - 260); }); hurt(f, D(4), { x: 1, y: -0.3 }, 0, 0.4, 1); pop(T('mc_clothes'), m.x + 40, m.y - 120, '#9fe7ff', 28); sfx('bonk', 0.2); }
  else if (m.type === 'acfan') { hurt(f, D(4), norm(toCentre * -1 || 1, -0.25), 900, 0.6, 1); pop(T('mc_fan'), m.x, m.y - 60, '#9fe7ff', 28); sfx('whoosh', 1); }
  else if (m.type === 'watertank') { game.slipT = 4; hurt(f, D(5), norm(-side, -0.6), 700, 0.5, 1); pop(T('mc_water'), m.x, m.y - 80, '#5ac8ff', 28); sfx('splat'); for (var j = 0; j < 18; j++) game.fx.push({ x: m.x, y: m.y - 50, vx: rnd(-320, 320), vy: rnd(-300, -60), t: 0, life: 0.8, color: '#7fd0ff', star: false }); }
  else if (m.type === 'ricebag') { hurt(f, D(7), norm(side, -0.8), 640, 0.7, 2); pop(T('mc_rice'), m.x, m.y - 70, '#fff3d0', 28); sfx('splat'); crumbs(m.x, m.y - 40, 'wok', 22, { x: 0, y: -1 }); }
  else if (m.type === 'rack') { m.drop = { x: c.x, y: m.y, vy: 0 }; hurt(f, D(5), norm(side, 0.5), 380, 0.6, 2); pop(T('mc_rack'), m.x, m.y - 20, '#c8ccd6', 28); sfx('clang'); }
  else if (m.type === 'fridge') { hurt(f, D(6), norm(toCentre, -0.4), 1050, 0.7, 1); pop(T('mc_fridge'), m.x, m.y - 110, '#9fe7ff', 28); sfx('bonk', 0.6); }
  game.shake = Math.max(game.shake, 0.6); game.freeze = Math.max(game.freeze, 0.05);
  hypeUp(15);
  if (f.chainN >= 2) {
    game.combos++; hypeUp(30); if (f.team === 1) count('combo');
    pop(T('combo', f.chainN), 480, 240, '#ffd75e', 46); sfx('super'); sfx('cheer');
    game.slow = 0.35; game.slowT = 0.6; game.freeze = 0.1; game.flashT = 0.35;
  }
}
// things that fall off a machine (lantern string, ladle rack) and bonk whoever is below
function stepMachineDrops(dt) {
  (game.machines || []).forEach(function (m) {
    var d = m.drop; if (!d) return;
    d.vy += game.grav * dt; d.y += d.vy * dt;
    game.f.forEach(function (f) { if (!d || !alive(f)) return; var h = P(f, 2); if (Math.abs(h.x - d.x) < 30 && Math.abs(h.y - d.y) < 26) { hurt(f, 8, { x: 0, y: 1 }, 200, 0.6, 2); pop(T('bonk'), h.x, h.y - 40, '#ffd75e', 26); sfx('bonk', 0.8); m.drop = null; d = null; } });
    if (d && d.y > groundY(d.x) - 8) { sfx('clatter'); crumbs(d.x, d.y, m.type === 'rack' ? 'pin' : 'cracker', 8); m.drop = null; }
  });
}
// the crowd: hits and machines make them cheer; a full meter = they throw food onto the stall
function hypeUp(n) {
  if (game.state !== 'fight' || game.mode === 'demo') return;
  game.hype = Math.min(100, (game.hype || 0) + n);
  if (game.hype >= 100) {
    game.hype = 0; pop(T('crowdThrow'), 480, 150, '#ff9ad0', 32); sfx('cheer');
    for (var i = 0; i < 3; i++) { var x = rnd(200, 760), isBun = i === 0; game.items.push({ type: isBun ? 'bun' : pick(weaponPool()), dur: 0, x: x, y: H + 10, vx: rnd(-80, 80), vy: -rnd(900, 1100), ang: 0, va: rnd(-10, 10), cool: 0.4, chute: false }); }
  }
}
// how big each painted machine is drawn: h = height, w = width, top = hang from the top of its box, ax = where the box centre sits across the image
var MC_DRAW = { fryer: { h: 54 }, lanternrow: { w: 132, top: -14 }, steamer: { h: 72 }, clothesline: { h: 100, ax: 0.1 }, acfan: { h: 46 }, watertank: { h: 84 }, ricebag: { h: 60 }, rack: { w: 112, top: 0 }, fridge: { h: 104 } };
function drawMachines(c) {
  (game.machines || []).forEach(function (m) {
    var shake = m.fx > 0 ? Math.sin(game.time * 60) * 3 * m.fx : 0, im = MACHINE_ART ? img('mc-' + m.type) : null;
    c.save(); c.translate(m.x + shake, m.y);
    if (im) {
      var D = MC_DRAW[m.type] || {}, h = D.h || (D.w ? D.w * im.height / im.width : m.h * 1.15), w = im.width * h / im.height, y0 = D.top !== undefined ? -m.h + D.top : -h;
      if (m.drop && (m.type === 'lanternrow' || m.type === 'rack')) c.globalAlpha = 0.45; // its lantern / ladles are falling
      c.drawImage(im, -w * (D.ax || 0.5), y0, w, h); c.globalAlpha = 1;
    }
    else drawMachineShape(c, m);
    c.restore();
    if (m.cd > 0 && m.cd < 2.4) { c.globalAlpha = 0.5; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(m.x, m.y - m.h - 12, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - m.cd / 2.4)); c.stroke(); c.globalAlpha = 1; }
    else if (game.state === 'fight') { c.globalAlpha = 0.35 + Math.sin(game.time * 4 + m.x) * 0.2; drawStar(c, m.x, m.y - m.h - 12, 7, '#ffd75e'); c.globalAlpha = 1; }
    if (m.drop) { c.save(); c.translate(m.drop.x, m.drop.y); c.rotate(game.time * 8); if (m.type === 'rack') { c.fillStyle = '#9aa0aa'; c.fillRect(-26, -3, 52, 6); } else { c.fillStyle = '#e8453c'; c.beginPath(); c.ellipse(0, 0, 12, 15, 0, 0, 7); c.fill(); c.fillStyle = '#ffd75e'; c.fillRect(-6, -17, 12, 4); } c.restore(); }
  });
}
// temporary code-drawn machines (replaced by painted art mc-*.webp when it arrives)
function drawMachineShape(c, m) {
  var t = m.type, w = m.w, h = m.h, on = m.fx > 0;
  if (t === 'fryer') { c.fillStyle = '#9aa0aa'; c.fillRect(-w / 2 + 4, -h * 0.45, w - 8, h * 0.45); c.fillStyle = '#2a2a33'; c.beginPath(); c.ellipse(0, -h * 0.5, w / 2, 9, 0, 0, 7); c.fill(); c.fillStyle = on ? '#ffd75e' : '#e8a03a'; c.beginPath(); c.ellipse(0, -h * 0.52, w / 2 - 5, 6, 0, 0, 7); c.fill(); }
  else if (t === 'steamer') { for (var i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#d9a76a' : '#c8904a'; rr(c, -w / 2, -h + i * h / 3, w, h / 3 - 2, 6); c.fill(); } c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-8, -h - 8 - Math.sin(game.time * 3) * 4, 7, 0, 7); c.arc(8, -h - 14 - Math.cos(game.time * 3) * 4, 6, 0, 7); c.fill(); }
  else if (t === 'lanternrow') { c.strokeStyle = '#3a2210'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w / 2, -h); c.quadraticCurveTo(0, -h + 14, w / 2, -h); c.stroke(); for (var j = -1; j <= 1; j++) { if (m.drop && j === 0) continue; c.fillStyle = j ? '#ff9a3c' : '#e8453c'; c.beginPath(); c.ellipse(j * 38, -h + 22, 11, 14, 0, 0, 7); c.fill(); } }
  else if (t === 'clothesline') { c.fillStyle = '#5a4a3a'; c.fillRect(-3, -h, 6, h); c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -h + 10); c.lineTo(60, -h + 30); c.stroke(); c.fillStyle = '#ff7a8a'; c.fillRect(14, -h + 16, 16, 20); c.fillStyle = '#7ab8ff'; c.fillRect(36, -h + 22, 14, 18); }
  else if (t === 'acfan') { c.fillStyle = '#e8e6e0'; rr(c, -w / 2, -h, w, h, 4); c.fill(); c.strokeStyle = '#9a9890'; c.lineWidth = 2; c.beginPath(); c.arc(0, -h / 2, h * 0.36, 0, 7); c.stroke(); c.save(); c.translate(0, -h / 2); c.rotate(game.time * (on ? 40 : 8)); c.fillStyle = '#9a9890'; c.fillRect(-h * 0.3, -2, h * 0.6, 4); c.fillRect(-2, -h * 0.3, 4, h * 0.6); c.restore(); }
  else if (t === 'watertank') { c.fillStyle = '#8a8f9a'; rr(c, -w / 2, -h, w, h * 0.75, 8); c.fill(); c.fillStyle = '#5a5f6a'; c.fillRect(-w / 2 + 4, -h * 0.25, 5, h * 0.25); c.fillRect(w / 2 - 9, -h * 0.25, 5, h * 0.25); if (on) { c.fillStyle = '#7fd0ff'; c.fillRect(w / 2 - 4, -h * 0.5, 30, 5); } }
  else if (t === 'ricebag') { c.fillStyle = '#f0e6cc'; rr(c, -w / 2, -h, w, h, 10); c.fill(); c.fillStyle = '#e8453c'; c.fillRect(-w / 2 + 6, -h * 0.6, w - 12, 10); }
  else if (t === 'rack') { c.fillStyle = '#9aa0aa'; c.fillRect(-w / 2, -h, w, 5); if (!m.drop) for (var k = 0; k < 4; k++) { c.fillStyle = '#c8ccd6'; c.fillRect(-w / 2 + 10 + k * 25, -h + 5, 4, 22); c.beginPath(); c.arc(-w / 2 + 12 + k * 25, -h + 30, 6, 0, 7); c.fill(); } }
  else if (t === 'fridge') { c.fillStyle = '#e8eef4'; rr(c, -w / 2, -h, w, h, 6); c.fill(); c.strokeStyle = '#aab4c0'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w / 2, -h * 0.55); c.lineTo(w / 2, -h * 0.55); c.stroke(); c.fillStyle = '#9aa0aa'; c.fillRect(on ? -w / 2 - 14 : -w / 2 + 5, -h * 0.85, 4, 18); }
}
function drawHype(c) {
  if (!inFight() || game.mode === 'demo' || !game.machines) return;
  var k = (game.hype || 0) / 100, x = 405, y = 116, w = 150;
  c.fillStyle = 'rgba(15,8,35,.75)'; rr(c, x - 4, y - 4, w + 8, 16, 8); c.fill();
  c.fillStyle = k > 0.8 && Math.sin(game.time * 14) > 0 ? '#fff3a0' : '#ff7ab8'; if (k > 0) { rr(c, x, y, Math.max(8, w * k), 8, 4); c.fill(); }
  fitText(c, T('crowd'), x + w / 2, y + 22, 12, 150, '#ffc0e0', 'center', false);
}
function stepHazards(dt) {
  var st = STAGES[game.stage];
  if (st.hazard === 'scooter') stepScooter();
  if (st.hazard === 'oil') {
    var oil = game.plats.filter(function (p) { return p.oil; })[0];
    game.f.forEach(function (f) {
      if (f.out || (f.oilCd || 0) > 0) { f.oilCd = (f.oilCd || 0) - dt; return; }
      var low = Math.max(P(f, 8).y, P(f, 10).y, P(f, 0).y + 10);
      if (P(f, 0).x > oil.x0 && P(f, 0).x < oil.x1 && low > oil.y - 14) {
        f.oilCd = 0.8; f.burn = 1.5;
        hurt(f, 7, norm(sign(P(f, 0).x - 480 || 1) * 0.15, -1), 760 / f.wt, 0.5, 0);
        pop(T('hot'), P(f, 0).x, P(f, 0).y - 70, '#ff8a3a', 32); sfx('sizzle'); sfx('bonk', 0.2); game.shake = 0.6;
        for (var i = 0; i < 14; i++) game.fx.push({ x: rnd(oil.x0, oil.x1), y: oil.y, vx: rnd(-60, 60), vy: rnd(-420, -200), t: 0, life: 0.6, color: '#ffd75e', star: false });
      }
    });
  }
  if (game.mod === 'durianrain') { game.rainT = (game.rainT || 2) - dt; if (game.rainT <= 0) { game.rainT = rnd(1.2, 2.2); spawnProj('durian', null, rnd(150, 810), -30, rnd(-60, 60), 0); } }
  if (game.mod === 'wind') {
    game.windT = (game.windT || 4) - dt;
    if (game.windT <= 0) { game.windT = rnd(4, 6); game.windDir = -(game.windDir || 1); sfx('whoosh', 1); }
    game.wind = lerp(game.wind, (game.windDir || 1) * 900, 0.02);
  } else game.wind = 0;
}
function stepScooter() {
  var s = game.scooter, floor = game.plats[0];
  if (!s) {
    game.scooterT -= DT;
    if (game.scooterT <= 0) { var from = Math.random() < 0.5 ? -1 : 1; game.scooter = { warn: 1.6, dir: -from, x: from < 0 ? floor.x0 - 120 : floor.x1 + 120, hit: {} }; sfx('horn'); }
    return;
  }
  if (s.warn > 0) { s.warn -= DT; if (s.warn <= 0) sfx('horn'); return; }
  s.x += s.dir * 720 * DT;
  game.f.forEach(function (f) {
    if (s.hit[f.id] || f.out || f.armor > 0) return;
    var pel = P(f, 0), foot = Math.max(P(f, 8).y, P(f, 10).y);
    if (Math.abs(pel.x - s.x) < 48 && foot > floor.y - 40 && pel.y < floor.y + 10) {
      s.hit[f.id] = 1;
      hurt(f, 10, norm(s.dir, -0.75), 1050 / f.wt, 0.9, 8);
      pop(T('wham'), pel.x, pel.y - 70, '#c9a6ff', 30); sfx('bonk', 0.5); game.shake = 0.7; game.freeze = 0.06;
    }
  });
  if (s.x < floor.x0 - 200 || s.x > floor.x1 + 200) { game.scooter = null; game.scooterT = rnd(13, 19); }
}

// ───────────────────────── CPU opponent ─────────────────────────
function thinkCPU(me, foe, dt) {
  var keepSkill = game.cpuSkill; if (me.skill !== undefined) game.cpuSkill = me.skill;
  try { thinkCPU0(me, foe, dt); } finally { game.cpuSkill = keepSkill; }
  // crowd manners: when several CPUs gang up, only the closest one brawls; the rest circle and wait their turn
  if (me.ai && !me.rag && game.mode !== 'demo') {
    var mates = game.f.filter(function (o) { return o.team === me.team && o.ctrl === 'cpu' && alive(o); });
    if (mates.length > 1) {
      var fx = P(foe, 0).x, near = mates.reduce(function (a, o) { return Math.abs(P(o, 0).x - fx) < Math.abs(P(a, 0).x - fx) ? o : a; });
      if (near !== me) {
        var d = P(me, 0).x - fx, ad = Math.abs(d), ranged = WEAPONS[me.weapon].style === 'throw';
        var want = 190 + (me.id % 3) * 50;
        if (ad < want - 30) { me.inp.l = d < 0 ? 1 : 0; me.inp.r = d > 0 ? 1 : 0; }
        else if (ad > want + 60) { me.inp.l = d > 0 ? 1 : 0; me.inp.r = d < 0 ? 1 : 0; }
        else { me.inp.l = me.inp.r = 0; }
        if (!ranged && me.atk.st === 'idle') me.inp.atk = 0;
        if (!groundUnder(P(me, 0).x + (me.inp.r - me.inp.l) * 34, P(me, 0).y, LEG + 60, false) && me.ground) me.inp.l = me.inp.r = 0;
      }
    }
  }
}
function thinkCPU0(me, foe, dt) {
  var ai = me.ai, inp = me.inp;
  ai.t -= dt; ai.back -= dt; ai.jumpT -= dt;
  inp.jump = 0; inp.sup = 0; inp.toss = 0;
  if (me.rag > 0 || me.ko) { inp.l = inp.r = inp.atk = 0; return; }
  if (ai.t > 0) return;
  ai.t = rnd(0.12, 0.22) * (1.3 - game.cpuSkill * 0.4);
  if (ai.rest > 0) ai.rest -= 0.15;
  var pel = P(me, 0), fp = P(foe, 0), dx = fp.x - pel.x, adx = Math.abs(dx), W8 = WEAPONS[me.weapon];
  var go = 0, att = me.atk.st === 'wind';
  var target = null;
  if (me.weapon === 'fist') game.items.forEach(function (it) { if (it.cool <= 0 && !it.chute && Math.abs(it.x - pel.x) < 360 && (!target || Math.abs(it.x - pel.x) < Math.abs(target.x - pel.x))) target = it; });
  var ranged = W8.style === 'throw';
  if (target && adx > 70) { go = sign(target.x - pel.x); if (target.y < pel.y - 60 && Math.abs(target.x - pel.x) < 90) inp.jump = 1; }
  else if (ai.back > 0) go = -sign(dx);
  else if (ranged) go = adx < 160 ? -sign(dx) : adx > 360 ? sign(dx) : 0;
  else if (foe.rag > 0 && adx < W8.reach + 40) go = sign(dx) * (adx > W8.reach * 0.7 ? 1 : 0);
  else if (adx > W8.reach) go = sign(dx);
  else if (adx < W8.reach * 0.45) go = -sign(dx) * (Math.random() < 0.5 ? 1 : 0);
  // ledge sense: never walk off; jump gaps if the foe is across
  var here = groundUnder(pel.x, pel.y, LEG + 30, false);
  if (go && me.ground) {
    var ahead = groundUnder(pel.x + go * 34, pel.y, LEG + 60, false);
    if (!ahead) {
      var far = groundUnder(pel.x + go * 190, pel.y - 40, LEG + 120, false);
      if (far && sign(dx) === go && ai.jumpT <= 0) { inp.jump = 1; ai.jumpT = 0.8; } else go = 0;
    }
  }
  if (!here && !me.ground) {
    // falling or off stage: steer to the nearest ground and use the air jump
    var best = null; game.plats.forEach(function (pl) { var cx = clamp(pel.x, pl.x0 + 20, pl.x1 - 20); var d = Math.abs(cx - pel.x) + Math.max(0, pel.y - pl.y) * 0.5; if (pl.y > pel.y - 140 && !pl.oil && (!best || d < best.d)) best = { d: d, x: cx }; });
    if (best) go = sign(best.x - pel.x);
    if ((pel.y - pel.py) > 0 && me.airJump > 0 && !groundUnder(pel.x, pel.y, 220, false)) inp.jump = 1;
    inp.atk = 0;
  }
  if (game.stage === 'kitchen' && Math.abs(pel.x - 480) < 80 && me.ground && go === sign(480 - pel.x) && ai.jumpT <= 0) { inp.jump = 1; ai.jumpT = 0.8; }
  if (fp.y < pel.y - 70 && adx < 140 && ai.jumpT <= 0 && me.ground) { inp.jump = 1; ai.jumpT = 0.9; }
  if (Math.random() < 0.008 && me.ground) inp.jump = 1;
  inp.l = go < 0 ? 1 : 0; inp.r = go > 0 ? 1 : 0;
  // super
  if (me.meter >= 100 && Math.random() < game.cpuSkill) {
    var s = me.ch.sup, ok = s === 'dash' ? adx < 320 && Math.abs(fp.y - pel.y) < 50 : s === 'slam' ? adx < 150 : s === 'barrage' ? adx < 420 : adx < 80;
    if (ok) { inp.sup = 1; return; }
  }
  if (!ranged && me.weapon !== 'fist' && adx > 200 && adx < 420 && Math.abs(fp.y - pel.y) < 60 && Math.random() < 0.012 * game.cpuSkill) { inp.toss = 1; return; } else inp.toss = 0;
  var inRange = (ranged ? adx < 420 : adx < W8.reach + 26) && Math.abs(fp.y - pel.y) < 90;
  if (W8.style === 'spray') { inp.atk = adx < 150 && Math.abs(fp.y - pel.y) < 60 ? 1 : 0; return; }
  var blockIt = me.weapon === 'wok' && foe.atk.st === 'wind' && adx < 140 && Math.random() < 0.55 * game.cpuSkill;
  if (blockIt) { inp.atk = 0; inp.l = inp.r = 0; return; }
  if (att) {
    if (inRange && (me.atk.charge >= ai.want || foe.rag > 0)) inp.atk = 0;
    else if (me.atk.t > 1.2) inp.atk = 0;
    else inp.atk = 1;
  } else if (me.atk.st === 'idle') {
    if ((adx < W8.reach + 100 || (ranged && inRange)) && Math.random() < 0.25 + 0.25 * game.cpuSkill && !(ai.rest > 0)) { inp.atk = 1; ai.rest = rnd(0.4, 1.0) / game.cpuSkill; ai.want = ranged ? rnd(0.2, 0.7) : Math.random() < 0.35 ? 0 : rnd(0.3, 1) * game.cpuSkill; }
    else inp.atk = 0;
  } else inp.atk = 0;
  if (me.hits !== ai.lastHits) { ai.lastHits = me.hits; if (Math.random() < 0.4) ai.back = rnd(0.2, 0.5); }
}

// ───────────────────────── match flow ─────────────────────────
var game = { state: 'title', mode: 'demo', time: 0, f: [], shots: [], items: [], projs: [], fires: [], rings: [], fx: [], texts: [], freeze: 0, shake: 0, slow: 1, round: 1, roundT: 60,
  banner: null, itemT: 3, scooterT: 15, scooter: null, cpuSkill: 0.6, best: null, plats: [], stage: 'counter', mod: 'none', grav: BASE_GRAV, wind: 0, wins: [0, 0], opp: null, props: [], cam: { x: 480, y: 270, z: 1, t: 0, tx: 480, ty: 270 }, picks: ['hero', 'dad'] };
function pickStage() {
  if (game.force && game.force.stage) return game.force.stage;
  if (game.mode === 'street') return game.level.st || 'counter';
  if (game.mode === 'demo') return pick(STAGE_ORDER);
  var ok = STAGE_ORDER.filter(function (s) { return game.mode === 'pvp' || has('stage', s); });
  if (game.round === 1 && game.mode === 'tour' && SAVE.trophies >= STAGES.kitchen.unlock && SAVE.tour % 3 === 2) return 'kitchen';
  return pick(ok);
}
function pickMod() {
  if (game.force && game.force.mod) return game.force.mod;
  if (game.mode === 'street') return game.level.mod || 'none';
  if (game.mode === 'demo') return pick(['none', 'none', 'lowgrav', 'bighead']);
  if (game.mode !== 'pvp' && !has('mods', 'mods')) return 'none';
  return Math.random() < 0.35 ? 'none' : pick(MODS);
}
function setupRound() {
  tapped = {};
  game.stage = pickStage(); game.mod = pickMod();
  game.grav = game.mod === 'lowgrav' ? BASE_GRAV * 0.45 : BASE_GRAV; game.wind = 0; game.windDir = 1;
  game.plats = STAGES[game.stage].plats.map(function (p) { var q = {}; for (var k in p) q[k] = p[k]; q.dir = 1; q.dx = 0; return q; });
  bg = null;
  var sp = STAGES[game.stage].spawn, p1ch = game.mode === 'demo' ? pick(CHAR_ORDER) : SAVE.ch;
  var p2ch = game.mode === 'demo' || game.mode === 'pvp' ? pick(CHAR_ORDER) : game.opp.ch;
  if (p2ch === p1ch && game.mode !== 'pvp' && game.mode !== 'coop') p2ch = p1ch === 'dad' ? 'hero' : 'dad';
  if (game.mode === 'coop' && game.picks.indexOf(p2ch) >= 0) p2ch = CHAR_ORDER.filter(function (c) { return game.picks.indexOf(c) < 0; })[0] || p2ch;
  if (game.mode === 'pvp' || game.mode === 'coop') { p1ch = game.picks[0]; p2ch = game.mode === 'pvp' ? game.picks[1] : p2ch; }
  game.f = [makeFighter(0, sp[0], 1, p1ch, game.mode === 'demo' ? 'cpu' : 'p1', { team: 0 })];
  if (game.mode === 'coop') {
    game.f.push(makeFighter(1, sp[0] + 70, 1, game.picks[1], 'p2', { team: 0 }));
    game.f.push(makeFighter(2, sp[1], -1, p2ch, 'cpu', { team: 1, boss: game.opp.boss }));
    var side = pick(CHAR_ORDER.filter(function (c) { return c !== p2ch && game.picks.indexOf(c) < 0; }).concat([]).length ? CHAR_ORDER.filter(function (c) { return c !== p2ch && game.picks.indexOf(c) < 0; }) : CHAR_ORDER);
    game.f.push(makeFighter(3, sp[1] - 70, -1, side, 'cpu', { team: 1 }));
  } else if (game.mode === 'street') {
    game.level.f.forEach(function (d, i) {
      var x = sp[1] + [0, -80, 80][i] * (i ? 1 : 0), foe = makeFighter(1 + i, x, -1, d[0], 'cpu', { team: 1, hp: d[2], boss: !!game.level.boss && i === 0 });
      foe.skill = d[1]; if (d[3]) { foe.weapon = d[3]; foe.dur = WEAPONS[d[3]].dur; }
      game.f.push(foe);
    });
  } else game.f.push(makeFighter(1, sp[1], -1, p2ch, game.mode === 'pvp' ? 'p2' : 'cpu', { team: 1, boss: game.opp && game.opp.boss && game.mode !== 'demo' }));
  game.f.forEach(function (f) { f.wins = game.wins[f.team]; if (f.ctrl === 'p1' && game.mode !== 'pvp' && game.mode !== 'demo') applyGear(f); });
  game.shots = []; game.items = []; game.projs = []; game.fires = []; game.rings = []; game.fx = []; game.texts = []; game.scooter = null; game.scooterT = rnd(12, 16); game.itemT = 1.2;
  game.roundT = game.mode === 'street' ? (game.level.t || 60) : 60; game.slow = 1;
  if (game.mode === 'street') { game.state = 'intro'; game.banner = { text: game.daily ? T('daily') : T('level', game.levelIdx + 1), t: 0, sub: levelSub(game.level) }; setupProps(); setupMachines(); spawnItem(); return; }
  game.state = 'intro'; game.banner = { text: T('round', game.round), t: 0, sub: game.mod !== 'none' ? T('mod_' + game.mod) : (game.round === 1 && game.opp && game.opp.boss ? T('bossFight') : null) };
  setupProps(); setupMachines();
  spawnItem();
  if (game.mod === 'fishonly') spawnItem();
}
function startMatch(mode, opp) {
  game.tut = null;
  game.mode = mode; game.round = 1; game.wins = [0, 0]; game.best = null; game.reward = null;
  game.opp = opp || (mode === 'tour' || mode === 'coop' ? tourOpp() : mode === 'quick' ? { ch: pick(CHAR_ORDER.filter(function (c) { return c !== SAVE.ch; })), skill: 0.55 } : null);
  game.cpuSkill = mode === 'demo' ? 0.7 : game.opp ? game.opp.skill : 0.6;
  game.ate = eatSnacks();
  setupRound(); sfx('bell');
  if (mode !== 'demo') gpArm();
}
function levelSub(L) {
  var n = L.f.length, parts = [];
  if (L.boss) parts.push(T('bossFight'));
  if (n > 1) parts.push(T('foes', n));
  if (L.mod && L.mod !== 'none') parts.push(T('mod_' + L.mod));
  return parts.length ? parts.join(' · ') : null;
}
function startLevel(i) {
  game.daily = false;
  i = clamp(i, 0, LV().length - 1); game.levelIdx = i; game.level = LV()[i];
  startMatch('street', { ch: LV()[i].f[0][0], skill: LV()[i].f[0][1] });
}
function startTutorial() { game.tutNext = true; startLevel(0); game.tutNext = false; game.tut = { step: 0, t: 0, x0: null }; }
// steps: 0 move · 1 hold-and-release attack (lands a hit) · 2 grab the skewer · 3 throw it · 4 done
function stepTutorial(dt) {
  var T0 = game.tut; if (!T0 || game.mode !== 'street') { game.tut = null; return; }
  var me = game.f[0], foe = game.f[1]; if (!me || !foe) return;
  T0.t += dt;
  if (T0.step < 4 && foe.ai) { foe.ai.t = 0.3; foe.inp = { l: 0, r: 0, jump: 0, down: 0, atk: 0, sup: 0, toss: 0 }; } // the foe waits politely while you learn
  if (game.state !== 'fight') return;
  if (T0.x0 === null) T0.x0 = P(me, 0).x;
  if (T0.step === 0 && Math.abs(P(me, 0).x - T0.x0) > 50) { T0.step = 1; T0.t = 0; sfx('pickup'); }
  else if (T0.step === 1 && foe.hp < foe.maxHp) {
    T0.step = 2; T0.t = 0; sfx('pickup');
    var px = clamp(P(me, 0).x - me.face * 70, 160, 800);
    game.items.push({ type: 'skewer', dur: 0, x: px, y: P(me, 0).y - 120, vx: 0, vy: 0, ang: 0, va: 2, cool: 0, chute: true });
  }
  else if (T0.step === 2 && me.weapon !== 'fist') { T0.step = 3; T0.t = 0; }
  else if (T0.step === 3 && me.weapon === 'fist') { T0.step = 4; T0.t = 0; SAVE.tutDone = true; save(); sfx('unlock'); }
  else if (T0.step === 2 && T0.t > 12) { T0.step = 4; SAVE.tutDone = true; save(); } // never block anyone
  if (T0.step === 4 && T0.t > 1.6) game.tut = null;
}
function drawTutorial(c) {
  var T0 = game.tut; if (!T0 || !inFight() || game.state === 'intro') return;
  var key = ['tut0', 'tut1', 'tut2', 'tut3', 'tut4'][T0.step] + (isTouch && T0.step < 4 ? 'Touch' : '');
  var pulse = 1 + Math.sin(game.time * 5) * 0.04, y = 468;
  c.save(); c.translate(480, y); c.scale(pulse, pulse);
  c.fillStyle = T0.step === 4 ? 'rgba(47,163,107,.92)' : 'rgba(20,10,40,.88)'; rr(c, -250, -32, 500, 64, 32); c.fill();
  c.strokeStyle = '#ffd75e'; c.lineWidth = 3; rr(c, -250, -32, 500, 64, 32); c.stroke();
  fitText(c, T(key), 0, 1, 28, 470, '#fff', 'center');
  c.restore();
  if (T0.step < 4) for (var i = 0; i < 4; i++) { c.fillStyle = i < T0.step ? '#ffd75e' : i === T0.step ? '#fff' : 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(456 + i * 16, y - 44, 5, 0, 7); c.fill(); }
}
function openMap() { gpStop(); if (game.mode !== 'demo') { startMatch('demo'); } game.state = 'map'; game.mapSel = Math.min(SP().at, LV().length - 1); sfx2('ui'); }
function tourOpp() { var o = TOUR[SAVE.tour % TOUR.length], lap = SAVE.laps || 0; return { ch: o.ch, skill: Math.min(1.1, o.skill + lap * 0.1), boss: o.boss, idx: SAVE.tour % TOUR.length }; }
function onKO(f) { sfx('ouch'); if (game.state !== 'fight' || !teamDown(f.team)) return; finalBlow(f, 0.22); endRound(1 - f.team, T('ko')); sfx('cheer'); }
function onOut(f) { sfx('fall'); if (game.state !== 'fight' || !teamDown(f.team)) return; finalBlow(f, 0.35); endRound(1 - f.team, T('ringOut')); sfx('cheer'); game.shake = 0.6; }
function finalBlow(f, slow) { game.slow = slow; var c = P(f, 1); game.cam.tx = clamp(c.x, 200, 760); game.cam.ty = clamp(c.y, 160, 400); game.cam.t = 1.3; }
function endRound(winner, why) {
  game.state = 'roundEnd'; game.endT = 0; game.endReal = 0;
  if (winner >= 0) game.wins[winner]++;
  game.f.forEach(function (f) { f.wins = game.wins[f.team]; });
  game.banner = { text: why, t: 0, sub: winner < 0 ? T('draw') : (winner === 0 && game.mode !== 'pvp' && game.mode !== 'coop') ? T('youWinRound') : T('roundWin', nameOf(winner)) };
  game.lastWinner = winner;
}
function nameOf(i) { if (game.mode === 'pvp') return i ? T('p2') : T('p1'); if (game.mode === 'coop') return i ? T('cpu') : T('team'); return i ? T('cpu') : T('you'); }
function afterRound() {
  if (game.mode === 'street' || game.wins[0] >= 2 || game.wins[1] >= 2 || game.round >= 5) {
    if (game.mode === 'demo') { startMatch('demo'); game.state = 'title'; return; }
    game.state = 'matchEnd'; game.endT = 0; game.banner = null;
    gpStop(); sfx('bell'); // mid-roll ads are only requested from the Next / Retry / Menu buttons (user input)
    finishMatch(game.wins[0] > game.wins[1]);
    return;
  }
  game.round++; setupRound(); sfx('bell');
}
function finishMatch(won) {
  game.winsAtStart = SAVE.wins || 0; SAVE.matches++; SAVE.firstMatch = false;
  var r = { won: won, trophy: 0, unlocks: [], before: SAVE.trophies };
  if (game.mode === 'street' && game.daily) {
    r.daily = true; r.dailyDone = SAVE.daily === todayKey();
    if (won) { if (!r.dailyDone) SAVE.daily = todayKey(); SAVE.wins++; }
  } else if (game.mode === 'street') {
    if (won) {
      var me = game.f[0], st = Math.min(3, starsFor(Math.max(0, me.hp) / me.maxHp) + (game.combos > 0 ? 1 : 0)), i = game.levelIdx;
      var P0 = SP(); r.stars = st; r.newBest = st > (P0.stars[i] || 0); P0.stars[i] = Math.max(P0.stars[i] || 0, st);
      if (i >= P0.at) { P0.at = i + 1; if (!game.streetIdx) SAVE.street = P0.at; SAVE.wins++; SAVE.trophies++; r.trophy = 1; ROAD.forEach(function (u) { if (u.at === SAVE.trophies) r.unlocks.push(u); }); }
      if (i === LV().length - 1) r.champion = true;
    }
  } else if (game.mode !== 'pvp') {
    if (won) {
      SAVE.wins++; SAVE.trophies++; r.trophy = 1;
      if (game.mode === 'tour' || game.mode === 'coop') { SAVE.tour++; if (SAVE.tour % TOUR.length === 0) { SAVE.laps = (SAVE.laps || 0) + 1; r.champion = true; } }
      ROAD.forEach(function (u) { if (u.at === SAVE.trophies) r.unlocks.push(u); });
    }
  }
  if (game.mode !== 'pvp' && game.mode !== 'demo') { var me0 = game.f[0], lv0 = masteryLevel(me0.chId); if (won) { SAVE.stat = SAVE.stat || {}; SAVE.stat.wins = Math.max(SAVE.stat.wins || 0, game.winsAtStart || 0) + 1; } if (won && !me0.fell && !me0.out) count('clean'); if (won && r.daily && !r.dailyDone) count('daily'); awardDrops(r, won); masteryNews(me0.chId, lv0); checkBadges(); }
  if (won && (r.stars >= 3 || r.chest || r.champion)) ADS.happytime();
  save();
  game.reward = r;
  if (r.unlocks.length) sfx('unlock');
}
function stepGame(dt) {
  game.time += dt;
  if (game.state === 'intro') { game.banner.t += dt; if (game.banner.t > (game.banner.sub ? 1.4 : game.round > 1 ? 0.55 : 1.0)) { game.state = 'fight'; game.banner = { text: T('fight'), t: 0, short: true }; sfx('bell'); } }
  if (game.banner && game.banner.short) { game.banner.t += dt; if (game.banner.t > 0.8) game.banner = null; }
  if (game.state === 'fight') {
    game.roundT -= dt;
    if (game.roundT <= 0) { var hs = [0, 0]; game.f.forEach(function (f) { if (alive(f)) hs[f.team] += f.hp / f.maxHp; }); endRound(Math.abs(hs[0] - hs[1]) < 0.01 ? -1 : hs[0] > hs[1] ? 0 : 1, T('timeUp')); }
  }
  if (game.state === 'fight' || game.state === 'title' || game.state === 'map') {
    game.itemT -= dt;
    if (game.itemT <= 0) { game.itemT = game.mod === 'fishonly' ? rnd(3, 5) : rnd(5, 8); if (game.items.length < 2) spawnItem(); }
  }
  if (game.state === 'roundEnd') {
    game.endT += dt; game.banner.t += dt;
    // timed in REAL seconds: ~1 s of slow-motion finish, then a short score card, then the next round (any key skips)
    if (game.endReal > 1.0) game.slow = Math.min(1, game.slow + dt * 3);
    if (game.endReal > ROUND_PAUSE) afterRound();
  }
  if ((game.state === 'title' || game.state === 'map' || game.state === 'splash' || game.state === 'gear' || game.state === 'feats') && game.f.length && (teamDown(0) || teamDown(1))) {
    game.titleT = (game.titleT || 0) + dt; if (game.titleT > 2) { game.titleT = 0; var keepSt = game.state; game.round = 1; game.wins = [0, 0]; setupRound(); game.state = keepSt; }
  }
  if (game.state === 'matchEnd' || !game.f.length) return;
  var live = game.state === 'fight' || game.state === 'title' || game.state === 'map' || game.state === 'gear' || game.state === 'feats' || game.state === 'splash';
  game.f.forEach(function (f, i) {
    if (!live) { f.inp = { l: 0, r: 0, jump: 0, down: 0, atk: 0, sup: 0 }; return; }
    f.foe = nearestFoe(f);
    if (f.ctrl === 'cpu') { if (f.foe) thinkCPU(f, f.foe, dt); else f.inp = { l: 0, r: 0, jump: 0, down: 0, atk: 0, sup: 0 }; }
    else readInput(f);
  });
  if (game.state === 'intro') return;
  stepPlats();
  game.f.forEach(function (f) { stepFighter(f, f.foe); if (f.flailCd > 0) f.flailCd -= dt; });
  for (var a1 = 0; a1 < game.f.length; a1++) for (var b1 = a1 + 1; b1 < game.f.length; b1++) pushApart(game.f[a1], game.f[b1]);
  game.f.forEach(function (att) { game.f.forEach(function (def) { if (att.team !== def.team) checkHits(att, def); }); });
  stepProps();
  stepItems(); stepProjs(); stepShots(); stepVictory(dt);
  if (game.state === 'fight' || game.state === 'title' || game.state === 'map') stepHazards(dt);
  if (game.tut) stepTutorial(dt);
  if (game.state === 'fight') { stepMachines(dt); } stepMachineDrops(dt);
}
var BODY_PTS = [0, 1, 2, 7, 9];
function pushApart(a, b) {
  if (a.out || b.out) return;
  // 1) whole-body spacing: two standing fighters keep a body-width apart (no overlapping silhouettes)
  var pa = P(a, 0), pb = P(b, 0), dx0 = pb.x - pa.x, need = (a.rag > 0 || b.rag > 0) ? 30 : 50, vert = Math.abs(pb.y - pa.y);
  if (Math.abs(dx0) < need && vert < 60) {
    var dir = sign(dx0 || (a.id < b.id ? 1 : -1)), push0 = Math.min(4, (need - Math.abs(dx0)) * 0.35);
    var wa = b.wt / (a.wt + b.wt), wb = 1 - wa;
    a.pts.forEach(function (q) { q.x -= dir * push0 * wa; q.px -= dir * push0 * wa * 0.6; });
    b.pts.forEach(function (q) { q.x += dir * push0 * wb; q.px += dir * push0 * wb * 0.6; });
  }
  // 2) part-vs-part bumps so limbs and heads collide too
  for (var i = 0; i < BODY_PTS.length; i++) for (var j = 0; j < BODY_PTS.length; j++) {
    var ia = BODY_PTS[i], ib = BODY_PTS[j], p = P(a, ia), q = P(b, ib), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 0.01, m = radOf(a, ia) + radOf(b, ib);
    if (d < m) { var k = Math.min(3, (m - d) * 0.5) * sign(dx || 1); p.x -= k; p.px -= k * 0.7; q.x += k; q.px += k * 0.7; } // sideways only: moving y here would launch people
  }
}

// ───────────────────────── effects ─────────────────────────
// food crumbs: every weapon sprays its own bits
var CRUMB = { fist: ['#fff3a0', '#ffd75e'], wok: ['#fff7e0', '#ffd75e', '#e8c07a'], skewer: ['#a8572a', '#d9772e', '#3fa34a'], fish: ['#c8e4f8', '#9fe7ff', '#ffffff'],
  pin: ['#ffffff', '#f4ead8'], durian: ['#7aa83a', '#d8c86a'], cracker: ['#e8453c', '#ffd75e'], chili: ['#d62a1c', '#ff7a3a'], super: ['#ffd75e', '#fff3a0'] };
function crumbs(x, y, kind, n, dir) {
  var cols = CRUMB[kind] || CRUMB.fist; dir = dir || { x: 0, y: -1 };
  for (var i = 0; i < n; i++) { var a = Math.atan2(dir.y, dir.x) + rnd(-1.1, 1.1), sp = rnd(160, 560);
    game.fx.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160, t: 0, life: rnd(0.5, 0.9), color: pick(cols), crumb: kind === 'wok' && Math.random() < 0.3 ? 'noodle' : 'bit', rot: rnd(0, 6), vr: rnd(-14, 14), sz: rnd(3, 6) }); }
}
function pop(text, x, y, color, size) { game.texts.push({ text: text, x: x, y: y, color: color, size: size || 24, t: 0 }); }
function sparks(x, y, color, n) {
  for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), s = rnd(120, 520); game.fx.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: rnd(0.3, 0.6), color: color, star: Math.random() < 0.4 }); }
}
function stepFx(dt) {
  for (var i = game.fx.length - 1; i >= 0; i--) { var p = game.fx[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; if (p.rot !== undefined) p.rot += p.vr * dt; if (p.t > p.life) game.fx.splice(i, 1); }
  game.f.forEach(function (f) { if (!f.trail) return; f.trail.forEach(function (q) { q.t += dt; }); while (f.trail.length && f.trail[0].t > 0.12) f.trail.shift(); });
  for (i = game.texts.length - 1; i >= 0; i--) { var t = game.texts[i]; t.t += dt; t.y -= 40 * dt; if (t.t > 0.9) game.texts.splice(i, 1); }
  for (i = game.rings.length - 1; i >= 0; i--) { var r = game.rings[i]; r.t += dt; r.r = lerp(10, r.max, Math.min(1, r.t / 0.25)); if (r.t > 0.35) game.rings.splice(i, 1); }
  if (game.flashT > 0) game.flashT -= dt;
}

// ───────────────────────── audio ─────────────────────────
var AC = null, muted = false, musicOn = true;
try { muted = localStorage.getItem('nmb_muted') === '1'; musicOn = localStorage.getItem('nmb_music') !== '0'; } catch (e) {}
// All sounds are recorded CC0 files (Kenney / OpenGameArt, see docs/音频来源.md); nothing is synthesized.
var SFX_NAMES = ['jump', 'whoosh', 'bonk', 'poke', 'smack', 'splat', 'clang', 'break', 'pickup', 'horn', 'bell', 'cheer', 'fall', 'explode', 'sizzle', 'super', 'unlock', 'ui', 'ouch', 'clatter', 'no', 'toss', 'thunk'];
var AUDIO_EXT = (function () { try { var a = document.createElement('audio'); return a.canPlayType && a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3'; } catch (e) { return 'mp3'; } })();
var BUF = {}, audioLoading = false, musicSrc = null, musicGain = null, MUSIC_VOL = 0.32, TITLE_VOL = 0.7, musicTrack = ''; // (the title recording is about 10 dB quieter)
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  if (!audioLoading) { audioLoading = true; loadAudio(); }
  return muted ? null : AC;
}
function loadOne(path, cb) {
  try {
    var x = new XMLHttpRequest(); x.open('GET', path); x.responseType = 'arraybuffer';
    x.onload = function () { if (x.status && x.status !== 200 && x.status !== 0) return; AC.decodeAudioData(x.response, cb, function () {}); };
    x.send();
  } catch (e) {}
}
function loadAudio() {
  SFX_NAMES.forEach(function (n) { loadOne('assets/audio/sfx/' + n + '.' + AUDIO_EXT, function (b) { BUF[n] = b; }); });
  loadOne('assets/audio/music/fight.' + AUDIO_EXT, function (b) { BUF.music = b; syncMusic(); });
  loadOne('assets/audio/music/title.' + AUDIO_EXT, function (b) { BUF.title = b; syncMusic(); });
}
// play a recorded clip; vol 0..1, rate = playback speed (pitch), delay in seconds
function play(n, vol, rate, delay) {
  var a = audio(); if (!a || !BUF[n]) return;
  var src = a.createBufferSource(), g = a.createGain();
  src.buffer = BUF[n]; src.playbackRate.value = rate || 1; g.gain.value = vol === undefined ? 0.8 : vol;
  src.connect(g); g.connect(a.destination); src.start(a.currentTime + (delay || 0));
}
// two looping tracks: a calm one for the menus, the fight one while fighting
function wantTrack() { return inFight() || game.state === 'matchEnd' ? 'music' : 'title'; }
function syncMusic() {
  var t = wantTrack(), want = AC && !muted && musicOn && BUF[t];
  if (musicSrc && (!want || musicTrack !== t)) { try { musicGain.gain.setTargetAtTime(0, AC.currentTime, 0.12); musicSrc.stop(AC.currentTime + 0.6); } catch (e) {} musicSrc = null; }
  if (want && !musicSrc) {
    musicTrack = t; musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.gain.setTargetAtTime(t === 'title' ? TITLE_VOL : MUSIC_VOL, AC.currentTime, 0.15);
    musicSrc = AC.createBufferSource(); musicSrc.buffer = BUF[t]; musicSrc.loop = true;
    musicSrc.connect(musicGain); musicGain.connect(AC.destination); musicSrc.start();
  }
}
function vary() { return 0.94 + Math.random() * 0.12; } // small pitch variety so repeats don't sound copy-pasted
var SFX = {
  jump: function () { play('jump', 0.45, vary()); },
  whoosh: function (c) { play('whoosh', 0.35 + c * 0.5, 1.15 - c * 0.3); },
  bonk: function (s) { play('bonk', 0.75 + s * 0.25, 1.05 - Math.min(1, s) * 0.15); },
  poke: function () { play('poke', 0.7, vary()); },
  smack: function (s) { play('smack', 0.7 + Math.min(1, s) * 0.3, vary()); },
  splat: function () { play('splat', 0.85, vary()); },
  clang: function () { play('clang', 0.7, vary()); },
  break: function () { play('break', 0.8); },
  pickup: function () { play('pickup', 0.6); },
  horn: function () { play('horn', 0.6); },
  bell: function () { play('bell', 0.55); },
  cheer: function () { play('cheer', 0.6); },
  fall: function () { play('fall', 0.6); },
  explode: function () { play('explode', 0.85); },
  sizzle: function () { play('sizzle', 0.6, vary()); },
  super: function () { play('super', 0.7); },
  unlock: function () { play('unlock', 0.7); },
  ui: function () { play('ui', 0.6); },
  ouch: function () { play('ouch', 0.7, 0.9 + Math.random() * 0.3); },
  clatter: function () { play('clatter', 0.45, vary()); },
  no: function () { play('no', 0.6); },
  toss: function () { play('toss', 0.8, vary()); },
  thunk: function () { play('thunk', 0.6, vary()); },
};
function sfx(n, a) { if (game.mode === 'demo') return; if (SFX[n]) SFX[n](a || 0); }

// ───────────────────────── input ─────────────────────────
var tapped = {}, keys = {}, mouseAtk = false, mouseSup = false, touch = { l: 0, r: 0, jump: 0, atk: 0, sup: 0, toss: 0 }, isTouch = !!(window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches); // phones show touch buttons from the first frame
window.addEventListener('keydown', function (e) {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  keys[e.code] = true; audio();
  if (game.state === 'splash' && !e.repeat) { leaveSplash(); return; }
  if (!e.repeat) tapped[e.code] = true; // quick taps are never lost, even if released within one frame
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); else gpInput();
  if (e.code === 'KeyM' && !e.repeat) toggleMusic();
  if (game.state === 'lobby' && !e.repeat) { lobbyKey(e.code); return; }
  if (e.code === 'Enter' && game.state === 'title') { openMap(); return; }
  if (e.code === 'KeyG' && game.state === 'title' && !e.repeat) { growOpen('gear', 'title'); return; }
  if (game.state === 'roundEnd' && !e.repeat && game.endReal > 0.6 && ['Space', 'Enter', 'KeyJ', 'KeyF', 'KeyL'].indexOf(e.code) >= 0) { afterRound(); return; }
  if (game.state === 'matchEnd' && !e.repeat && game.endT > 0.5 && ['Space', 'Enter', 'KeyR', 'KeyJ', 'KeyF', 'KeyL'].indexOf(e.code) >= 0) playAgain();
  if (game.state === 'matchEnd' && e.code === 'Escape') { ADS.showInterstitial('between_matches'); if (game.mode === 'street') openMap(); else toTitle(); }
  if (game.state === 'map' && !e.repeat) mapKey(e.code);
  if (game.state === 'gear' && !e.repeat) gearKey(e.code); else if (game.state === 'feats' && !e.repeat) featsKey(e.code); else if (game.state === 'title' && e.code === 'KeyB' && !e.repeat) openFeats();
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { keys = {}; mouseAtk = mouseSup = false; });
function k() { for (var i = 0; i < arguments.length; i++) if (keys[arguments[i]]) return 1; return 0; }
function tap() { var r = 0; for (var i = 0; i < arguments.length; i++) if (tapped[arguments[i]]) { tapped[arguments[i]] = false; r = 1; } return r; }
function readInput(f) {
  var i = f.inp;
  if (game.mode === 'pvp' || game.mode === 'coop') {
    // player 1 keeps the solo attack controls (J, mouse, on-screen buttons) next to F, so nothing you learned alone stops working
    if (f.ctrl === 'p1') { i.l = k('KeyA') || touch.l; i.r = k('KeyD') || touch.r; i.jump = k('KeyW', 'Space') || touch.jump; i.down = k('KeyS'); i.atk = k('KeyF', 'KeyJ') || (mouseAtk ? 1 : 0) || touch.atk; i.sup = k('KeyG') || (mouseSup ? 1 : 0) || touch.sup; i.toss = k('KeyE') || tap('KeyE', 'TouchToss') || touch.toss; }
    else { i.l = k('ArrowLeft'); i.r = k('ArrowRight'); i.jump = k('ArrowUp'); i.down = k('ArrowDown'); i.atk = k('KeyL', 'Numpad1'); i.sup = k('KeyK', 'Numpad2'); i.toss = k('KeyO', 'Numpad3') || tap('KeyO', 'Numpad3'); }
  } else {
    i.l = k('KeyA', 'ArrowLeft') || touch.l; i.r = k('KeyD', 'ArrowRight') || touch.r;
    i.jump = k('KeyW', 'ArrowUp', 'Space') || touch.jump; i.down = k('KeyS', 'ArrowDown');
    i.atk = k('KeyJ', 'KeyZ') || (mouseAtk ? 1 : 0) || touch.atk;
    i.sup = k('KeyK', 'KeyX') || (mouseSup ? 1 : 0) || touch.sup;
    i.toss = k('KeyE', 'KeyQ') || tap('KeyE', 'KeyQ', 'TouchToss') || touch.toss;
  }
}
var paused = false;
function inFight() { return game.state === 'fight' || game.state === 'intro' || game.state === 'roundEnd'; }
// The platform hears "gameplay start" once per fight, on the player's first key or touch (not when the level loads), and once after each pause.
var gpOn = false, gpWait = false;
function gpArm() { gpStop(); gpWait = true; }
function gpInput() { if (gpWait && !paused && inFight()) { gpWait = false; gpOn = true; ADS.gameplayStart(); } }
function gpStop() { gpWait = false; if (gpOn) { gpOn = false; ADS.gameplayStop(); } }
function setPaused(on) { if (paused === on) return; paused = on; if (on) { gpStop(); gpWait = true; } else gpInput(); }
function togglePause() { if (inFight()) setPaused(!paused); }
document.addEventListener('visibilitychange', function () { if (document.hidden && inFight()) setPaused(true); });

var UI = {
  tour: { x: 150, y: 318, w: 330, h: 74 },
  quick: { x: 150, y: 404, w: 330, h: 46 },
  pvp: { x: 668, y: 298, w: 112, h: 76 },
  coop: { x: 788, y: 298, w: 112, h: 76 },
  lback: { x: 30, y: 470, w: 150, h: 50 },
  next: { x: 300, y: 430, w: 170, h: 62 },
  menu: { x: 490, y: 430, w: 170, h: 62 },
  pause: { x: 484, y: 70, w: 44, h: 36 },
  mute: { x: 432, y: 70, w: 44, h: 36 },
  tmute: { x: 900, y: 12, w: 48, h: 40 }, tmusic: { x: 846, y: 12, w: 48, h: 40 }, music: { x: 380, y: 70, w: 44, h: 36 },
  resume: { x: 380, y: 280, w: 200, h: 64 },
  pmenu: { x: 400, y: 370, w: 160, h: 52 },
  tl: { x: 14, y: 430, w: 96, h: 96 }, tr: { x: 120, y: 430, w: 96, h: 96 },
  tj: { x: 722, y: 446, w: 88, h: 88 }, tt: { x: 846, y: 300, w: 90, h: 90 }, ta: { x: 830, y: 404, w: 116, h: 116 }, ts: { x: 742, y: 330, w: 84, h: 84 },
};
function charBox(i) { return { x: 300 + i * 74, y: 222, w: 64, h: 76 }; }
function inside(b, p) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }
var cv = document.getElementById('game'), ctx = cv.getContext('2d');
var port = false; // portrait layout on (see src section "portrait")
var scale = 1, offX = 0, offY = 0, dpr = 1, bg = null, bgStage = null, bgArt = false, bgPaint = null;
cv.tabIndex = 0;
function grabFocus() { try { cv.focus({ preventScroll: true }); window.focus(); } catch (er) {} }
function hasFocus() { try { return document.hasFocus(); } catch (er) { return true; } }
function toGame(e) { var r = cv.getBoundingClientRect(), o = overlay(); return { x: ((e.clientX - r.left - offX) / scale - o.x) / o.s, y: ((e.clientY - r.top - offY) / scale - o.y) / o.s }; }
var pointers = {};
function touchZones() { var z = { l: 0, r: 0, jump: 0, atk: 0, sup: 0, toss: 0 }; for (var id in pointers) { var p = pointers[id]; if (p.zone) z[p.zone] = 1; } touch = z; }
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault(); audio(); grabFocus();
  if (e.pointerType === 'touch') isTouch = true;
  if (game.state === 'splash') { leaveSplash(); return; }
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  var p = toGame(e), zone = null;
  if (clickUI(p)) return;
  gpInput();
  if (inFight()) {
    if (port && game.mode !== 'pvp') { zone = portZone(p); if (zone === 'toss') tapped.TouchToss = true; if (!zone && e.pointerType === 'mouse') { if (e.button === 2) mouseSup = true; else mouseAtk = true; } }
    else if (isTouch && game.mode !== 'pvp') {
      if (p.x < 116 && p.y > 360) zone = 'l';
      else if (p.x < 240 && p.y > 360) zone = 'r';
      else if (inside(UI.ts, p)) zone = 'sup';
      else if (game.f[0] && game.f[0].weapon !== 'fist' && inside(UI.tt, p)) { zone = 'toss'; tapped.TouchToss = true; }
      else if (inside(UI.tj, p)) zone = 'jump';
      else if (p.x > 480) zone = 'atk';
      else if (p.x > 240) zone = 'jump';
    } else { if (e.button === 2) mouseSup = true; else if (e.button === 0) mouseAtk = true; }
  }
  pointers[e.pointerId] = { zone: zone };
  touchZones();
});
cv.addEventListener('pointermove', function (e) {
  var pt = pointers[e.pointerId]; if (!pt || !(isTouch || port)) return;
  var p = toGame(e);
  if (port) { if (pt.zone === 'l' || pt.zone === 'r') { pt.zone = p.x < 135 ? 'l' : p.x < 275 ? 'r' : pt.zone; touchZones(); } return; }
  if (pt.zone === 'l' || pt.zone === 'r') { pt.zone = p.x < 116 ? 'l' : p.x < 260 ? 'r' : pt.zone; touchZones(); }
});
function endPtr(e) { delete pointers[e.pointerId]; if (e.pointerType !== 'touch') { mouseAtk = false; mouseSup = false; } touchZones(); }
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
function clickUI(p) {
  if (game.state === 'lobby') { lobbyClick(p); return true; }
  if (game.state === 'map') { mapClick(p); return true; }
  if (game.state === 'gear') { gearClick(p); return true; }
  if (game.state === 'feats') { featsClick(p); return true; }
  if (game.state === 'title') {
    for (var i = 0; i < CHAR_ORDER.length; i++) if (UI['ch' + i] && inside(UI['ch' + i], p)) { if (has('char', CHAR_ORDER[i])) { SAVE.ch = CHAR_ORDER[i]; save(); sfx2('ui'); } else sfx2('no'); return true; }
    if (inside(UI.tourNow || UI.tour, p)) { openMap(); return true; }
    if (growClick(p, 'title', ['gear', 'arms', 'shop', 'feats', 'daily'])) return true;
    if (inside(UI.quickNow || UI.quick, p)) { startMatch('quick'); return true; }
    if (!isTouch && !port && inside(UI.pvp, p)) { openLobby('pvp'); return true; }
    if (!isTouch && !port && inside(UI.coop, p)) { openLobby('coop'); return true; }
    if (inside(port ? UI.ptmute : UI.tmute, p)) { toggleMute(); return true; }
    if (inside(port ? UI.ptmusic : UI.tmusic, p)) { toggleMusic(); return true; }
    return true;
  }
  if (game.state === 'roundEnd' && game.endReal > 0.6) { afterRound(); return true; }
  if (game.state === 'matchEnd') {
    if (game.endT < 0.5) return true;
    if (UI.endGrow && game.endT > 0.8 && inside(UI.endGrow, p)) { var st0 = game.mode === 'street'; if (st0) openMap(); else toTitle(); growOpen(UI.endGrowId, st0 ? 'map' : 'title'); return true; }
    if (inside(UI.nextNow || UI.next, p)) { playAgain(); return true; }
    if (inside(UI.menuNow || UI.menu, p)) { ADS.showInterstitial('between_matches'); if (game.mode === 'street') openMap(); else toTitle(); return true; }
    return true;
  }
  if (paused) { if (inside(UI.resume, p)) setPaused(false); else if (inside(UI.pmenu, p)) { paused = false; toTitle(); } else if (port && inside(UI.pmute, p)) toggleMute(); else if (port && inside(UI.pmusic, p)) toggleMusic(); return true; }
  if (inside(port ? UI.ppause : UI.pause, p)) { togglePause(); return true; }
  if (!port && inside(UI.mute, p)) { toggleMute(); return true; }
  if (!port && inside(UI.music, p)) { toggleMusic(); return true; }
  return false;
}
function sfx2(n) { if (SFX[n]) SFX[n](0); }
function playAgain() {
  if (game.state === 'matchEnd') ADS.showInterstitial('between_matches');
  if (game.mode === 'street' && game.daily) { if (game.wins[0] > game.wins[1]) openMap(); else startDaily(); return; }
  if (game.mode === 'street') { var won = game.wins[0] > game.wins[1]; if (won && game.levelIdx + 1 < LV().length) startLevel(game.levelIdx + 1); else if (won) openMap(); else startLevel(game.levelIdx); return; }
  var m = game.mode; startMatch(m);
}
function toggleMute() { muted = !muted; try { localStorage.setItem('nmb_muted', muted ? '1' : '0'); } catch (e) {} audio(); syncMusic(); }
function toggleMusic() { musicOn = !musicOn; try { localStorage.setItem('nmb_music', musicOn ? '1' : '0'); } catch (e) {} audio(); syncMusic(); }
function toTitle() { game.tut = null;
 gpStop(); startMatch('demo'); game.state = 'title'; }

// ───────────────────────── drawing ─────────────────────────
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  var vw = window.innerWidth, vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
  port = vh > vw * 1.1; bg = null;
  if (port) { layoutPortrait(vw, vh); return; }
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
  while (size > 11 && c.measureText(s).width > maxW) { size--; c.font = '700 ' + size + 'px ' + FONT; }
  text(c, s, x, y, size, color, align, stroke);
}
function uiStar(c, x, y, r, on) { if (!icon(c, on ? 'ui-star' : 'ui-star-empty', x, y, r * 2.3)) drawStar(c, x, y, r, on ? '#ffd75e' : 'rgba(255,255,255,.2)'); }
function drawStar(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath();
  for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fill();
}
function drawTrophy(c, x, y, s) {
  if (icon(c, 'ui-trophy', x, y - 2 * s, 30 * s)) return;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#f2b51f'; c.beginPath(); c.moveTo(-10, -12); c.lineTo(10, -12); c.quadraticCurveTo(10, 4, 0, 6); c.quadraticCurveTo(-10, 4, -10, -12); c.fill();
  c.strokeStyle = '#f2b51f'; c.lineWidth = 2.5; c.beginPath(); c.arc(-10, -6, 5, Math.PI * 0.5, Math.PI * 1.5); c.stroke(); c.beginPath(); c.arc(10, -6, 5, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
  c.fillStyle = '#c98a12'; c.fillRect(-2, 5, 4, 6); c.fillRect(-7, 10, 14, 4);
  c.restore();
}
// Each later street has its own painting (fetched in the background after the first screen); until it is here the usual one is tinted.
var STREET_TINT = { sea: 'rgba(0,120,150,.24)', fair: 'rgba(190,40,20,.22)', dock: 'rgba(20,45,120,.34)' };
function loadStreetArt() { for (var id in STREET_TINT) img('bg-' + id); }
function streetNow() { return game.mode === 'street' && !game.daily && game.streetIdx ? STREETS[game.streetIdx].id : null; }
function sceneImg() { var s = streetNow(); return (s && img('bg-' + s)) || img('bg-' + game.stage); }
function tintScene(c, w, h) { var s = streetNow(); if (s && !img('bg-' + s)) { c.fillStyle = STREET_TINT[s]; c.fillRect(0, 0, w, h); } }
function buildBg() {
  var BR = scale * dpr * 1.4, BH = port ? PORT_BH : H, b = document.createElement('canvas'); b.width = W * BR; b.height = BH * BR;
  var c = b.getContext('2d'); c.scale(BR, BR);
  var st = game.stage, paint = sceneImg();
  c.fillStyle = grad(c, 0, 0, 0, H, st === 'kitchen' ? '#2a1a3a' : '#1a1440', st === 'rooftop' ? '#5a3a6a' : '#3d2a66'); if (!port || !paint) c.fillRect(0, 0, W, BH);
  bgArt = !!paint;
  if (paint && !port) {
    // painted scenery fills the space down to just below the stage floor; the game draws its own platforms and edges on top
    var floorY = (st === 'rooftop' ? 430 : 420) + 14, sc0 = Math.max(floorY / paint.height, W / paint.width), pw = paint.width * sc0, ph = paint.height * sc0;
    c.save(); c.beginPath(); c.rect(0, 0, W, floorY); c.clip(); c.drawImage(paint, (W - pw) / 2, floorY - ph, pw, ph); c.restore();
    c.fillStyle = 'rgba(14,8,34,.28)'; c.fillRect(0, 0, W, floorY); tintScene(c, W, floorY); // dim the busy scenery a little so fighters pop
    c.fillStyle = grad(c, 0, floorY - 30, 0, floorY, 'rgba(10,6,25,0)', 'rgba(10,6,25,.55)'); c.fillRect(0, floorY - 30, W, 30);
  }
  var seed = 11; function sr() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
  if (!paint) {
  for (var i = 0; i < 50; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.15 + sr() * 0.5) + ')'; c.fillRect(sr() * W, sr() * 160, 2, 2); }
  c.fillStyle = 'rgba(255,240,200,.9)'; c.beginPath(); c.arc(800, 70, 22, 0, 7); c.fill();
  c.fillStyle = st === 'rooftop' ? '#2e2050' : '#271d55'; c.beginPath(); c.arc(810, 62, 20, 0, 7); c.fill();
  for (var layer = 0; layer < 2; layer++) {
    var x = -20;
    while (x < W) {
      var bw = 60 + sr() * 80, bh = (layer ? 150 : 110) + sr() * 90 + (st === 'rooftop' ? 60 : 0), top = 330 - bh + (layer ? 30 : 0);
      c.fillStyle = layer ? '#2a2056' : '#362a68'; c.fillRect(x, top, bw, 400);
      for (var wy = top + 12; wy < 440; wy += 18) for (var wx = x + 8; wx < x + bw - 10; wx += 15)
        if (sr() < 0.33) { c.fillStyle = sr() < 0.5 ? 'rgba(255,200,110,.5)' : 'rgba(255,140,120,.35)'; c.fillRect(wx, wy, 7, 9); }
      x += bw + 5;
    }
  }
  if (st !== 'kitchen') {
    for (i = 0; i < 40; i++) { var cx = sr() * W, cy = 470 + sr() * 70; c.fillStyle = 'rgba(15,8,35,' + (0.6 + sr() * 0.3) + ')'; c.beginPath(); c.arc(cx, cy, 14 + sr() * 6, 0, 7); c.fill(); c.fillRect(cx - 16, cy + 8, 32, 60); }
  }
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
  }
  if (st === 'counter' && !paint) {
    var tb = img('obs-table'), stl = img('obs-stools');
    c.globalAlpha = 0.55; if (tb) c.drawImage(tb, 30, 300, 150, 94); if (stl) c.drawImage(stl, 820, 312, 110, 90); c.globalAlpha = 1;
  }
  game.plats.forEach(function (pl, n) {
    if (pl.move || pl.oil) return;
    if (pl.solid) {
      if (st === 'rooftop') {
        c.fillStyle = grad(c, 0, pl.y, 0, H, '#5a4a6a', '#2a2036'); c.fillRect(pl.x0, pl.y, pl.x1 - pl.x0, BH - pl.y);
        c.fillStyle = '#7a6a8a'; c.fillRect(pl.x0 - 6, pl.y - 4, pl.x1 - pl.x0 + 12, 12);
        for (var wy2 = pl.y + 30; wy2 < BH; wy2 += 34) for (var wx2 = pl.x0 + 20; wx2 < pl.x1 - 20; wx2 += 46) { c.fillStyle = Math.random() < 0.4 ? 'rgba(255,200,110,.6)' : 'rgba(0,0,0,.3)'; c.fillRect(wx2, wy2, 22, 18); }
      } else if (st === 'kitchen') {
        c.fillStyle = grad(c, 0, pl.y, 0, pl.y + 130, '#d9d4cc', '#8a8580'); c.fillRect(pl.x0, pl.y, pl.x1 - pl.x0, BH - pl.y + 10);
        for (var tx = pl.x0; tx < pl.x1; tx += 30) { c.strokeStyle = 'rgba(0,0,0,.12)'; c.strokeRect(tx, pl.y + 12, 30, 30); }
        c.fillStyle = '#5a5560'; c.fillRect(pl.x0 - 4, pl.y - 2, pl.x1 - pl.x0 + 8, 12);
      } else {
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(pl.x0 + 6, pl.y + 6, pl.x1 - pl.x0, BH - pl.y + 10);
        c.fillStyle = grad(c, 0, pl.y, 0, pl.y + 120, '#b97a45', '#6e4122'); c.fillRect(pl.x0, pl.y, pl.x1 - pl.x0, BH - pl.y + 10);
        c.fillStyle = '#e0a564'; c.fillRect(pl.x0 - 6, pl.y - 2, pl.x1 - pl.x0 + 12, 12);
        for (var px = pl.x0 + 20; px < pl.x1; px += 110) {
          for (var s3 = 0; s3 < 5; s3++) { c.fillStyle = s3 % 2 ? '#fff2dc' : ['#e8453c', '#2fa36b', '#4a8ef0', '#f39c32', '#e86fa5', '#8b5bd6'][((px / 110) | 0) % 6]; c.fillRect(px + 10 + s3 * 18, pl.y + 22, 18, 40); }
        }
      }
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(pl.x0 - 6, pl.y - 2, pl.x1 - pl.x0 + 12, 3);
    } else {
      if (st === 'kitchen') { c.fillStyle = '#6b4426'; c.fillRect(pl.x0, pl.y, pl.x1 - pl.x0, 10); c.fillStyle = '#4a2f1a'; c.fillRect(pl.x0 + 10, pl.y + 10, 6, 24); c.fillRect(pl.x1 - 16, pl.y + 10, 6, 24); return; }
      if (st === 'rooftop') { c.fillStyle = '#8a7a9a'; rr(c, pl.x0, pl.y - 4, pl.x1 - pl.x0, 14, 4); c.fill(); c.fillStyle = '#4a3a5a'; c.fillRect(pl.x0 + 14, pl.y + 10, 10, 430 - pl.y - 10); c.fillRect(pl.x1 - 24, pl.y + 10, 10, 430 - pl.y - 10); return; }
      c.fillStyle = '#5a3a22'; c.fillRect(pl.x0 + 8, pl.y, 6, 420 - pl.y); c.fillRect(pl.x1 - 14, pl.y, 6, 420 - pl.y);
      var nn = 8, w2 = (pl.x1 - pl.x0) / nn;
      for (var a2 = 0; a2 < nn; a2++) {
        c.fillStyle = a2 % 2 ? '#fff2dc' : (n % 2 ? '#e8453c' : '#4a8ef0');
        c.beginPath(); c.moveTo(pl.x0 + a2 * w2, pl.y); c.lineTo(pl.x0 + (a2 + 1) * w2, pl.y); c.lineTo(pl.x0 + (a2 + 1) * w2, pl.y + 16); c.arc(pl.x0 + (a2 + 0.5) * w2, pl.y + 16, w2 / 2, 0, Math.PI); c.closePath(); c.fill();
      }
    }
  });
  bgStage = st; bgPaint = paint;
  return b;
}
function drawDynamicStage(c) {
  game.plats.forEach(function (pl) {
    var plk = img('prop-plank'), owk = img('prop-oilwok');
    if (pl.move && plk) {
      c.strokeStyle = '#a8804a'; c.lineWidth = 3; c.beginPath(); c.moveTo(pl.x0 + 18, 0); c.lineTo(pl.x0 + 18, pl.y - 30); c.moveTo(pl.x1 - 18, 0); c.lineTo(pl.x1 - 18, pl.y - 30); c.stroke();
      var kw = pl.x1 - pl.x0 + 16, kh = kw * plk.height / plk.width; c.drawImage(plk, pl.x0 - 8, pl.y + 16 - kh, kw, kh);
    } else if (pl.move) {
      c.fillStyle = '#3a2a1a'; c.fillRect((pl.x0 + pl.x1) / 2 - 1, 0, 2, pl.y);
      c.fillStyle = grad(c, 0, pl.y - 6, 0, pl.y + 16, '#e0a564', '#8a5a30'); rr(c, pl.x0, pl.y - 4, pl.x1 - pl.x0, 18, 5); c.fill();
      c.fillStyle = '#e8453c'; c.fillRect(pl.x0 + 6, pl.y + 2, pl.x1 - pl.x0 - 12, 4);
    }
    if (pl.oil && owk) {
      var ow = pl.x1 - pl.x0 + 70, oh = ow * owk.height / owk.width; c.drawImage(owk, (pl.x0 + pl.x1) / 2 - ow / 2, pl.y - oh * 0.42, ow, oh);
      for (var ib = 0; ib < 4; ib++) { var bx2 = pl.x0 + 12 + ((game.time * 40 + ib * 23) % (pl.x1 - pl.x0 - 24)); c.fillStyle = 'rgba(255,240,180,.8)'; c.beginPath(); c.arc(bx2, pl.y - 6 - Math.abs(Math.sin(game.time * 6 + ib)) * 6, 3, 0, 7); c.fill(); }
    } else if (pl.oil) {
      c.fillStyle = '#23252e'; c.beginPath(); c.ellipse((pl.x0 + pl.x1) / 2, pl.y + 6, (pl.x1 - pl.x0) / 2 + 14, 26, 0, 0, Math.PI); c.fill();
      c.fillStyle = grad(c, 0, pl.y - 8, 0, pl.y + 10, '#ffb13b', '#e8653c'); c.beginPath(); c.ellipse((pl.x0 + pl.x1) / 2, pl.y, (pl.x1 - pl.x0) / 2 + 10, 9, 0, 0, 7); c.fill();
      for (var i = 0; i < 4; i++) { var bx = pl.x0 + 12 + ((game.time * 40 + i * 23) % (pl.x1 - pl.x0 - 24)); c.fillStyle = 'rgba(255,240,180,.8)'; c.beginPath(); c.arc(bx, pl.y - 2 - Math.abs(Math.sin(game.time * 6 + i)) * 4, 3, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3;
      for (i = 0; i < 3; i++) { var sx = pl.x0 + 20 + i * 25; c.beginPath(); c.moveTo(sx, pl.y - 10); c.quadraticCurveTo(sx + 8, pl.y - 30 - (game.time * 30 % 20), sx, pl.y - 50); c.stroke(); }
    }
  });
}
function limb(c, a, b, cc, width, color) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); if (cc) c.lineTo(cc.x, cc.y); c.stroke();
}
var WEAPON_ART_LEN = { wok: 54, skewer: 64, fish: 60, pin: 54, durian: 44, cracker: 36, chili: 38 };
function drawWeaponShape(c, type) {
  var wi = img('w-' + type);
  if (wi && WEAPON_ART_LEN[type]) { var L = WEAPON_ART_LEN[type], h = wi.height * L / wi.width; c.drawImage(wi, -8, -h / 2, L, h); return; }
  if (type === 'wok') { c.strokeStyle = '#6b4426'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, 0); c.lineTo(16, 0); c.stroke();
    c.fillStyle = '#23252e'; c.beginPath(); c.ellipse(30, 0, 9, 16, 0, 0, 7); c.fill(); c.fillStyle = '#454857'; c.beginPath(); c.ellipse(28, 0, 6, 13, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(26, -5, 2, 5, 0, 0, 7); c.fill(); }
  else if (type === 'skewer') { var im = img('food-3'); c.strokeStyle = '#e0c08a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(52, 0); c.stroke();
    if (im) { c.save(); c.translate(34, 0); c.rotate(Math.PI / 2 + 0.6); var s = 38 / im.height; c.drawImage(im, -im.width * s / 2, -im.height * s / 2, im.width * s, im.height * s); c.restore(); } }
  else if (type === 'fish') { c.fillStyle = '#7fa8c8'; c.beginPath(); c.ellipse(26, 0, 22, 9, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(4, 0); c.lineTo(-6, -9); c.lineTo(-6, 9); c.fill();
    c.fillStyle = '#c8e4f8'; c.beginPath(); c.ellipse(28, 3, 16, 4, 0, 0, 7); c.fill(); c.fillStyle = '#1a2a3a'; c.beginPath(); c.arc(42, -2, 2, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; [[16, -6], [30, -7], [22, 5]].forEach(function (q) { c.fillRect(q[0], q[1], 3, 3); }); }
  else if (type === 'pin') { c.fillStyle = '#d9a76a'; rr(c, 8, -6, 30, 12, 5); c.fill(); c.fillStyle = '#a8743a'; rr(c, -4, -3, 12, 6, 3); c.fill(); rr(c, 38, -3, 10, 6, 3); c.fill(); }
  else if (type === 'durian') { c.fillStyle = '#7aa83a'; c.beginPath(); c.arc(6, 0, 12, 0, 7); c.fill(); c.fillStyle = '#4f7a1e'; for (var i = 0; i < 10; i++) { var a = i * 0.63; c.beginPath(); c.moveTo(6 + Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(6 + Math.cos(a + 0.2) * 17, Math.sin(a + 0.2) * 17); c.lineTo(6 + Math.cos(a + 0.4) * 10, Math.sin(a + 0.4) * 10); c.fill(); } }
  else if (type === 'cracker') { for (var j = 0; j < 3; j++) { c.fillStyle = '#e8453c'; rr(c, j * 7, -8 + j * 3, 6, 14, 2); c.fill(); c.fillStyle = '#ffd75e'; c.fillRect(j * 7, -8 + j * 3, 6, 3); } c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(10, -8); c.quadraticCurveTo(14, -16, 18, -14); c.stroke(); }
  else if (type === 'chili') { c.fillStyle = '#d62a1c'; rr(c, -2, -7, 22, 14, 4); c.fill(); c.fillStyle = '#fff'; c.fillRect(4, -3, 10, 6); c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(20, -4); c.lineTo(28, -1); c.lineTo(28, 1); c.lineTo(20, 4); c.fill(); }
}
function drawWeaponAt(c, f, noHand) {
  var t = f.tip, hand = P(f, 4), ang = Math.atan2(t.dy, t.dx);
  if (f.weapon !== 'fist') { c.save(); c.translate(hand.x, hand.y); c.rotate(ang); if (f.spicy) glow(c, 22, 0, 34, '#ff4a2a', 0.55 + Math.sin(game.time * 9) * 0.2); drawLevelWeapon(c, f.weapon, (f.wl || {})[f.weapon] || 0); c.restore(); }
  if (noHand) return;
  c.fillStyle = f.ch.skin; c.beginPath(); c.arc(hand.x, hand.y, f.weapon === 'fist' ? 7.5 : 7, 0, 7); c.fill();
}
var CAN_FILTER = (function () { try { var t = document.createElement('canvas').getContext('2d'); t.filter = 'brightness(0.5)'; return t.filter === 'brightness(0.5)'; } catch (e) { return false; } })();
function seg(c, a, b, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
function joint(c, p, r, col) { c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(p.x, p.y, r * 0.55, 0, 7); c.fill(); }
function legDraw(c, hip, knee, foot, C, fa, shade) {
  var dark = shade < 1;
  c.globalAlpha *= 1; seg(c, hip, knee, 12, C.pants); seg(c, knee, foot, 10, C.pants); joint(c, knee, 6, C.pants);
  if (dark) { c.save(); c.globalAlpha *= 0.25; seg(c, hip, knee, 12, '#000'); seg(c, knee, foot, 10, '#000'); c.restore(); }
  c.fillStyle = '#f4f0ea'; c.beginPath(); c.ellipse(foot.x + fa * 4, foot.y + 2, 11, 6.5, 0, 0, 7); c.fill();
  c.fillStyle = '#c8ccd6'; c.fillRect(foot.x + fa * 4 - 11, foot.y + 5, 22, 3);
  c.fillStyle = C.apron; c.fillRect(foot.x + fa * 4 - 3, foot.y - 3, 6, 4);
}
// equipped vendor gear drawn on the body (placeholder shapes until the gear art arrives)
function drawGearBody(c, f) {
  var G = f.gear, pel = P(f, 0), ch = P(f, 1), Z = f.gearStars || {};
  if (G.apron) partShine(c, (pel.x + ch.x) / 2, (pel.y + ch.y) / 2 + 2, 20, Z.apron, setInfo(G.apron), 0.2);
  if (G.shoes) [8, 10].forEach(function (i) { partShine(c, P(f, i).x + f.face * 4, P(f, i).y, 13, Z.shoes, setInfo(G.shoes), i * 0.13); });
  if (G.gloves) partShine(c, P(f, 6).x, P(f, 6).y, 13, Z.gloves, setInfo(G.gloves), 0.7);
  if (G.apron) { var ga = setInfo(G.apron); c.save(); c.translate((pel.x + ch.x) / 2, (pel.y + ch.y) / 2 + 2); c.rotate(Math.atan2(ch.y - pel.y, ch.x - pel.x) + Math.PI / 2); slotIcon(c, 'apron', 0, 2, 1.15, ga.col, ga.col2, G.apron); c.restore(); }
  if (G.shoes && img('gear-' + G.shoes + '-shoes')) { [8, 10].forEach(function (i) { var q = P(f, i); c.save(); c.translate(q.x + f.face * 4, q.y + 1); c.scale(f.face, 1); icon(c, 'gear-' + G.shoes + '-shoes', 0, 0, 20); c.restore(); }); }
  else if (G.shoes) { var gs = setInfo(G.shoes); [8, 10].forEach(function (i) { var q = P(f, i); c.fillStyle = gs.col; c.beginPath(); c.ellipse(q.x + f.face * 5, q.y + 4, 12, 6, 0, 0, 7); c.fill(); c.fillStyle = gs.col2; c.fillRect(q.x + f.face * 5 - 10, q.y + 6, 20, 2.5); }); }
  if (G.gloves && img('gear-' + G.gloves + '-gloves')) { [6].forEach(function (i) { var q = P(f, i); c.save(); c.translate(q.x, q.y); c.scale(f.face, 1); icon(c, 'gear-' + G.gloves + '-gloves', 0, 0, 20); c.restore(); }); }
  else if (G.gloves) { var gg = setInfo(G.gloves); [4, 6].forEach(function (i) { var q = P(f, i); c.fillStyle = gg.col; c.beginPath(); c.arc(q.x, q.y, 8, 0, 7); c.fill(); c.strokeStyle = gg.col2; c.lineWidth = 2; c.stroke(); }); }
}
function foot0(f) { return Math.max(P(f, 8).y, P(f, 10).y); }
function drawFighter(c, f) {
  var pel = P(f, 0), ch = P(f, 1), hd = P(f, 2), C = f.ch, fa = f.face;
  var alpha = f.out ? 0.6 : 1; c.globalAlpha = alpha;
  var gr = groundUnder(pel.x, pel.y, 400, false);
  if (gr && !f.out) { var dd = clamp((gr.y - pel.y) / 300, 0, 1); c.fillStyle = 'rgba(0,0,0,' + (0.3 * (1 - dd)) + ')'; c.beginPath(); c.ellipse(pel.x, gr.y + 2, 26 * (1 - dd * 0.5), 6, 0, 0, 7); c.fill(); }
  if (f.sets) drawSetAura(c, f);
  if (f.sup || (f.meter >= 100 && game.state === 'fight')) { var gl = c.createRadialGradient(ch.x, ch.y, 6, ch.x, ch.y, 70); gl.addColorStop(0, f.sup ? 'rgba(255,215,94,.55)' : 'rgba(255,215,94,.25)'); gl.addColorStop(1, 'rgba(255,215,94,0)'); c.fillStyle = gl; c.beginPath(); c.arc(ch.x, ch.y, 70, 0, 7); c.fill(); }
  if (f.boss) { c.strokeStyle = 'rgba(255,80,80,.5)'; c.lineWidth = 3; c.beginPath(); c.ellipse(pel.x, pel.y + LEG, 34, 8, 0, 0, 7); c.stroke(); }
  var tc = colOf(f), live = !f.doll && !f.out && game.state !== 'title' && game.state !== 'lobby';
  // team colour ring on the ground
  if (gr && live) { c.strokeStyle = tc; c.lineWidth = 4; c.globalAlpha = alpha * 0.9; c.beginPath(); c.ellipse(pel.x, gr.y + 2, 30, 8, 0, 0, 7); c.stroke(); c.globalAlpha = alpha; }
  // swing trail so attacks are easy to read
  if (f.trail && f.trail.length > 1) { for (var tr = 1; tr < f.trail.length; tr++) { var q0 = f.trail[tr - 1], q1 = f.trail[tr], k1 = tr / f.trail.length; c.strokeStyle = 'rgba(' + trailRGB(f) + ',' + (0.75 * k1) + ')'; c.lineWidth = 4 + 12 * k1; c.lineCap = 'round'; c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke(); } }
  var art = hasParts(f.chId);
  if (art) {
    var OL2 = live ? tc : '#1a1030';
    // 1) team-coloured outline of every part, 2) the parts themselves (back limbs a little darker)
    PARTS.concat(FRONT_ARM).forEach(function (q) { partDraw(c, q[0] + f.chId, P(f, q[1]), P(f, q[2]), q[3], q[4], fa, OL2, 3); });
    c.fillStyle = OL2; c.beginPath(); c.arc(hd.x, hd.y, 27 * (f.headR / 19), 0, 7); c.fill();
    PARTS.forEach(function (q) {
      if (q[5] && CAN_FILTER) c.filter = 'brightness(0.72)';
      partDraw(c, q[0] + f.chId, P(f, q[1]), P(f, q[2]), q[3], q[4], fa);
      if (q[5] && CAN_FILTER) c.filter = 'none';
    });
  } else {
  // ragdoll body: every segment drawn on its own with round joints, so you can SEE elbows, knees and the floppy limbs.
  // A team-coloured outline goes behind all parts so you can always tell who is who.
  var OL = live ? tc : '#1a1030', P3 = P(f, 3), P4 = P(f, 4), P5 = P(f, 5), P6 = P(f, 6), P7 = P(f, 7), P8 = P(f, 8), P9 = P(f, 9), P10 = P(f, 10);
  var nk = { x: lerp(ch.x, hd.x, 0.45), y: lerp(ch.y, hd.y, 0.45) };
  [[ch, P5, 16], [P5, P6, 14], [pel, P9, 18], [P9, P10, 16], [pel, P7, 18], [P7, P8, 16], [pel, ch, 32], [ch, nk, 14], [ch, P3, 16], [P3, P4, 14]].forEach(function (L) { limb(c, L[0], L[1], null, L[2], OL); });
  [P6, P4].forEach(function (q) { c.fillStyle = OL; c.beginPath(); c.arc(q.x, q.y, 10, 0, 7); c.fill(); });
  [P8, P10].forEach(function (q) { c.fillStyle = OL; c.beginPath(); c.ellipse(q.x + fa * 4, q.y + 2, 13, 9, 0, 0, 7); c.fill(); });
  c.fillStyle = OL; c.beginPath(); c.arc(hd.x, hd.y, 25 * (f.headR / 19), 0, 7); c.fill();
  // back arm (sleeve, bare forearm, hand)
  seg(c, ch, P5, 10, C.shirt2); seg(c, P5, P6, 8, C.skin); joint(c, P5, 5, C.shirt2);
  c.fillStyle = C.skin; c.beginPath(); c.arc(P6.x, P6.y, 6.5, 0, 7); c.fill();
  // back leg then front leg (thigh, shin, knee, big shoe)
  legDraw(c, pel, P9, P10, C, fa, 0.85); legDraw(c, pel, P7, P8, C, fa, 1);
  // torso: short shirt block + apron + hip
  c.fillStyle = C.pants; c.beginPath(); c.ellipse(pel.x, pel.y + 2, 15, 10, Math.atan2(ch.y - pel.y, ch.x - pel.x) + Math.PI / 2, 0, 7); c.fill();
  seg(c, pel, ch, 26, C.shirt);
  var ax = (pel.x + ch.x) / 2, ay = (pel.y + ch.y) / 2, ang = Math.atan2(ch.y - pel.y, ch.x - pel.x);
  c.save(); c.translate(ax, ay); c.rotate(ang + Math.PI / 2);
  c.fillStyle = C.apron; rr(c, -10, -8, 20, 24, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-10, -8, 20, 3);
  c.strokeStyle = C.apron; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-8, -8); c.lineTo(-5, -20); c.moveTo(8, -8); c.lineTo(5, -20); c.stroke();
  c.restore();
  seg(c, ch, nk, 9, C.skin);
  }
  if (f.gear) drawGearBody(c, f);
  var hang = Math.atan2(hd.y - ch.y, hd.x - ch.x) + Math.PI / 2;
  var hurtFace = f.rag > 0 || f.ko || f.flash > 0;
  var won = (game.state === 'roundEnd' || game.state === 'matchEnd') && game.lastWinner === f.team;
  var im = img(won && C.win ? C.win : hurtFace ? C.sad : C.head);
  var hs = f.headR / 19;
  c.save(); c.translate(hd.x, hd.y); c.rotate(hang); c.scale(fa * hs, hs);
  if (f.boss && icon(c, 'ui-crown', 0, -40, 22)) { /* painted crown */ } else if (f.boss) { c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(-14, -30); c.lineTo(-14, -42); c.lineTo(-7, -35); c.lineTo(0, -46); c.lineTo(7, -35); c.lineTo(14, -42); c.lineTo(14, -30); c.fill(); }
  if (im) { var s = (art ? 56 : 50) / im.width; c.drawImage(im, -im.width * s / 2, -im.height * s * (art ? 0.66 : 0.62), im.width * s, im.height * s); }
  else { c.fillStyle = C.skin; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); }
  if (f.gear && f.gear.hat) { var gh = setInfo(f.gear.hat); partShine(c, 2, -34, 20, (f.gearStars || {}).hat, gh, 0.35); slotIcon(c, 'hat', 2, -34, 1.3, gh.col, gh.col2, f.gear.hat); }
  if (f.flash > 0) { c.globalAlpha = alpha * 0.5; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.globalAlpha = alpha; }
  c.restore();
  if (f.rag > 0 || f.ko) for (var i = 0; i < 3; i++) { var a = game.time * 6 + i * 2.1; drawStar(c, hd.x + Math.cos(a) * 22 * hs, hd.y - 26 * hs + Math.sin(a) * 6, 5, '#ffd75e'); }
  if (f.slowT > 0 && !f.out) { c.save(); c.globalAlpha = Math.min(0.6, f.slowT); c.fillStyle = '#9fe4ff'; rr(c, pel.x - 26, ch.y - 44, 52, foot0(f) - ch.y + 48, 16); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.restore(); }
  if (f.burn > 0) for (i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,' + (120 + i * 40) + ',40,.7)'; c.beginPath(); c.ellipse(ch.x + Math.sin(game.time * 20 + i * 2) * 8, ch.y - 10 - i * 8, 6 - i, 10 - i * 2, 0, 0, 7); c.fill(); }
  if (art) { drawWeaponAt(c, f, true); FRONT_ARM.forEach(function (q) { partDraw(c, q[0] + f.chId, P(f, q[1]), P(f, q[2]), q[3], q[4], fa); });
    if (f.gear && f.gear.gloves && img('gear-' + f.gear.gloves + '-gloves')) { var q4 = P(f, 4); c.save(); c.translate(q4.x, q4.y); c.scale(fa, 1); icon(c, 'gear-' + f.gear.gloves + '-gloves', 0, 0, 20); c.restore(); } }
  else { seg(c, ch, P(f, 3), 10, C.shirt); seg(c, P(f, 3), P(f, 4), 8, C.skin); joint(c, P(f, 3), 5, C.shirt); drawWeaponAt(c, f); }
  if ((f.atk.st === 'wind') && f.atk.charge > 0.05) {
    c.strokeStyle = 'rgba(255,215,94,' + (0.3 + f.atk.charge * 0.6) + ')'; c.lineWidth = 3 + f.atk.charge * 3;
    c.beginPath(); c.arc(f.tip.x, f.tip.y, 10 + f.atk.charge * 10, 0, 7); c.stroke();
    if (f.atk.charge >= 1) drawStar(c, f.tip.x, f.tip.y, 8 + Math.sin(game.time * 30) * 2, '#fff3a0');
  }
  if (!f.out && !f.doll && game.state !== 'title') {
    var tag = tagOf(f), col = colOf(f), human = f.ctrl !== 'cpu', ty = Math.min(hd.y, ch.y) - 52 * hs - (human ? 6 + Math.abs(Math.sin(game.time * 4)) * 5 : 0);
    var stack = 0; game.f.forEach(function (o) { if (o !== f && o.id < f.id && !o.out && Math.abs(P(o, 2).x - hd.x) < 70 && Math.abs(P(o, 2).y - hd.y) < 60) stack++; }); ty -= stack * 30;
    var lk = labelK(), tx = hd.x; if (port) { var pv = portView(), hx0 = 34 * lk; if (hd.x > pv.l - 10 && hd.x < pv.r + 10) tx = clamp(hd.x, pv.l + hx0, pv.r - hx0); } // tags stay readable at the edge
    c.save(); c.translate(tx, ty); c.scale(lk, lk); c.translate(-hd.x, -ty);
    c.fillStyle = col; c.beginPath(); c.moveTo(hd.x - 9, ty + 12); c.lineTo(hd.x + 9, ty + 12); c.lineTo(hd.x, ty + 22); c.fill();
    c.font = '700 ' + (human ? 18 : 14) + 'px ' + FONT; var tw = c.measureText(tag).width + 16;
    c.fillStyle = f.mastery >= 10 ? '#f2b51f' : col; rr(c, hd.x - tw / 2, ty - 12, tw, 24, 12); c.fill();
    text(c, tag, hd.x, ty, human ? 18 : 14, '#fff', 'center', false);
    if ((human || f.showAs) && inFight()) { var mk = Math.min(1, f.meter / 100); c.fillStyle = 'rgba(15,8,35,.85)'; rr(c, hd.x - 25, ty - 25, 50, 9, 4); c.fill(); if (mk > 0) { c.fillStyle = mk >= 1 && Math.sin(game.time * 12) > 0 ? '#fff3a0' : '#ffb52e'; rr(c, hd.x - 23, ty - 23, Math.max(5, 46 * mk), 5, 2.5); c.fill(); } } // super meter where your eyes are
    c.restore();
  }
  c.globalAlpha = 1;
}
function tagOf(f) { if (f.showAs) return T(f.showAs); return f.ctrl === 'p1' ? (game.mode === 'pvp' || game.mode === 'coop' ? T('p1') : T('you')) : f.ctrl === 'p2' ? T('p2') : f.boss ? T('boss') : T('cpu'); }
function colOf(f) { if (f.showAs) return f.showAs === 'p1' ? '#ff4d3d' : f.showAs === 'p2' ? '#2f86ff' : '#2fc45a'; return f.ctrl === 'p1' ? '#ff4d3d' : f.ctrl === 'p2' ? (game.mode === 'coop' ? '#2fc45a' : '#2f86ff') : game.mode === 'demo' ? (f.team ? '#2f86ff' : '#ff4d3d') : '#9a5bff'; }
function drawItem(c, it) {
  c.save(); c.translate(it.x, it.y);
  if (it.chute) {
    var li = img('prop-lantern') || img('pw-lantern');
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(-14, -34); c.moveTo(0, 0); c.lineTo(14, -34); c.stroke();
    if (li) c.drawImage(li, -24, -78, 48, 48); else { c.fillStyle = '#e8453c'; c.beginPath(); c.arc(0, -50, 20, 0, 7); c.fill(); }
  }
  c.strokeStyle = 'rgba(255,215,94,' + (0.4 + Math.sin(game.time * 6) * 0.3) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(0, -6, 26, 0, 7); c.stroke();
  if (it.type === 'bun') { c.fillStyle = '#fff6e6'; c.beginPath(); c.ellipse(0, -8, 16, 12, 0, Math.PI, 0); c.lineTo(16, -2); c.lineTo(-16, -2); c.fill(); c.strokeStyle = '#e8c9a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -16); c.quadraticCurveTo(0, -12, 6, -16); c.stroke(); c.fillStyle = '#7aff9a'; text(c, '+', 0, -30, 18, '#7aff9a', 'center'); c.restore(); return; }
  c.rotate(it.chute ? 0.2 : it.ang - 0.3); c.translate(-20, -4);
  drawWeaponShape(c, it.type);
  c.restore();
}
var PROP_H = { bowl: 20, cup: 28, stool: 30, box: 24, bucket: 28, pot: 22 };
function drawProp(c, pr) {
  c.save(); c.translate(pr.x, pr.y + 8); c.rotate(pr.ang);
  var t = pr.type, pim = img('prop-' + t);
  if (pim && PROP_H[t]) { var ph = PROP_H[t], pw2 = pim.width * ph / pim.height; c.drawImage(pim, -pw2 / 2, -ph, pw2, ph); c.restore(); return; }
  if (t === 'bowl') { c.fillStyle = '#f4f0ea'; c.beginPath(); c.moveTo(-13, -10); c.lineTo(13, -10); c.quadraticCurveTo(11, 0, 0, 0); c.quadraticCurveTo(-11, 0, -13, -10); c.fill(); c.fillStyle = '#e8453c'; c.fillRect(-12, -8, 24, 2); c.fillStyle = '#f2c46a'; c.beginPath(); c.ellipse(0, -10, 12, 3, 0, 0, 7); c.fill(); }
  else if (t === 'cup') { c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.moveTo(-7, -22); c.lineTo(7, -22); c.lineTo(5, 0); c.lineTo(-5, 0); c.fill(); c.fillStyle = '#c99566'; c.fillRect(-6, -15, 12, 14); c.strokeStyle = '#ff5f9e'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(1, -14); c.lineTo(4, -30); c.stroke(); }
  else if (t === 'stool') { c.fillStyle = '#e8453c'; rr(c, -14, -26, 28, 7, 3); c.fill(); c.fillRect(-12, -20, 4, 20); c.fillRect(8, -20, 4, 20); c.fillStyle = '#c0322a'; c.fillRect(-10, -10, 20, 3); }
  else if (t === 'box') { c.fillStyle = '#f2e4c8'; c.beginPath(); c.moveTo(-11, -20); c.lineTo(11, -20); c.lineTo(9, 0); c.lineTo(-9, 0); c.fill(); c.strokeStyle = '#c0322a'; c.lineWidth = 2; c.strokeRect(-6, -14, 12, 8); }
  else if (t === 'bucket') { c.fillStyle = '#5a8ad0'; c.beginPath(); c.moveTo(-11, -20); c.lineTo(11, -20); c.lineTo(8, 0); c.lineTo(-8, 0); c.fill(); c.strokeStyle = '#9ab'; c.lineWidth = 2; c.beginPath(); c.arc(0, -20, 10, Math.PI, 0); c.stroke(); }
  else if (t === 'pot') { c.fillStyle = '#8a8f9a'; rr(c, -15, -18, 30, 18, 5); c.fill(); c.fillStyle = '#5a5f6a'; c.fillRect(-19, -14, 5, 4); c.fillRect(14, -14, 5, 4); c.fillStyle = '#c0c4cc'; c.fillRect(-15, -20, 30, 4); }
  c.restore();
}
function drawProj(c, q) {
  if (q.type === 'fire') { var k = q.t / q.life; c.fillStyle = 'rgba(255,' + Math.round(200 - k * 150) + ',40,' + (1 - k) + ')'; c.beginPath(); c.arc(q.x, q.y, 6 + k * 10, 0, 7); c.fill(); return; }
  c.save(); c.translate(q.x, q.y); c.rotate(q.ang); c.translate(-6, 0);
  drawLevelWeapon(c, q.type, ((game.f[q.owner] || {}).wl || {})[q.type] || 0);
  c.restore();
  if (q.fuse) { c.fillStyle = Math.sin(game.time * 40) > 0 ? '#fff' : '#ffd75e'; c.beginPath(); c.arc(q.x + 8, q.y - 14, 3, 0, 7); c.fill(); }
}
function drawScooter(c) {
  var s = game.scooter, floor = game.plats[0]; if (!s) return;
  if (s.warn > 0) {
    var vr = port ? portView() : { l: 0, r: W }, side = s.dir > 0 ? Math.max(0, vr.l) + 40 : Math.min(W, vr.r) - 40; c.globalAlpha = Math.sin(game.time * 20) > 0 ? 1 : 0.35; c.fillStyle = '#ffd75e'; c.beginPath();
    c.moveTo(side + s.dir * 30, floor.y - 30); c.lineTo(side - s.dir * 6, floor.y - 56); c.lineTo(side - s.dir * 6, floor.y - 4); c.fill(); c.globalAlpha = 1; return;
  }
  var im = img('prop-scooter') || img('pw-scooter');
  c.save(); c.translate(s.x, floor.y - 24); c.scale(s.dir, 1);
  if (im) { var sh = 110 * im.height / im.width; c.drawImage(im, -55, 32 - sh, 110, sh); } else { c.fillStyle = '#8b5bd6'; rr(c, -50, -10, 100, 24, 10); c.fill(); }
  c.restore();
}
// super meter: a labelled bar with the percentage for people, a plain thin one for computer foes
function drawMeter(c, f, x, y, w, h, right) {
  var k = Math.min(1, f.meter / 100), full = k >= 1, human = f.ctrl !== 'cpu' || !!f.showAs, bh = human ? h : Math.min(h, 7);
  c.fillStyle = 'rgba(15,8,35,.88)'; rr(c, x - 3, y - 3, w + 6, bh + 6, bh / 2 + 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, x, y, w, bh, bh / 2); c.fill();
  if (k > 0) { var fw = Math.max(bh, w * k); c.fillStyle = full ? (Math.sin(game.time * 12) > 0 ? '#fff3a0' : '#ffd75e') : human ? '#ffb52e' : '#c9a64a'; rr(c, right ? x + w - fw : x, y, fw, bh, bh / 2); c.fill(); }
  if (human) { var fs = Math.max(11, h - 1); fitText(c, T('superShort'), x + 8, y + bh / 2 + 1, fs, w * 0.5, '#fff', 'left'); fitText(c, Math.floor(k * 100) + '%', x + w - 8, y + bh / 2 + 1, fs, w * 0.35, '#fff', 'right'); }
}
// the on-screen super button is always there: it fills up like a clock and lights up when ready
function superBtn(c, b, f, on) {
  var k = Math.min(1, f.meter / 100), full = k >= 1, x = b.x + b.w / 2, y = b.y + b.h / 2, r = b.w / 2;
  if (full) { circBtn(c, b, on, function () {}, true); drawStar(c, x, y, r * 0.5 + Math.sin(game.time * 8) * 2, '#fff'); return; }
  c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,181,46,.4)'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.closePath(); c.fill();
  c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(x, y, r - 3, 0, 7); c.stroke(); if (k > 0) { c.strokeStyle = '#ffb52e'; c.beginPath(); c.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke(); }
  drawStar(c, x, y - 8, r * 0.34, 'rgba(255,255,255,.6)'); text(c, Math.floor(k * 100) + '%', x, y + r * 0.45, 17, '#fff', 'center');
}
function drawHud(c) {
  if (game.state === 'title' || game.state === 'lobby' || game.state === 'map' || game.state === 'gear' || game.state === 'feats' || game.state === 'splash' || !game.f.length) return;
  [0, 1].forEach(function (team) {
    var mem = game.f.filter(function (f) { return f.team === team; }), two = mem.length > 1;
    mem.forEach(function (f, row) {
      var right = team === 1, x = right ? W - 24 : 24, dir = right ? -1 : 1, bw = two ? 250 : 300, bh = two ? 16 : 22, by = 14 + row * 50, bx = right ? x - bw : x;
      var hp = Math.max(0, f.hp) / f.maxHp, col = colOf(f);
      c.globalAlpha = alive(f) ? 1 : 0.45;
      c.fillStyle = 'rgba(15,8,35,.8)'; rr(c, bx - 5, by - 5, bw + 10, bh + 10, 10); c.fill();
      c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, bx, by, bw, bh, 7); c.fill();
      if (f.shownHp === undefined) f.shownHp = hp;
      f.shownHp = Math.max(hp, f.shownHp - 0.006);
      c.fillStyle = '#fff3a0'; var sw = bw * f.shownHp; rr(c, right ? bx + bw - sw : bx, by, Math.max(8, sw), bh, 7); c.fill();
      c.fillStyle = hp > 0.3 ? col : '#ff3030'; var w2 = bw * hp; if (w2 > 0) { rr(c, right ? bx + bw - w2 : bx, by, Math.max(8, w2), bh, 7); c.fill(); }
      var my = by + bh + 7, mw = two ? 130 : 180, mx = right ? x - mw : x, full = f.meter >= 100; drawMeter(c, f, mx, my, mw, two ? 11 : 14, right);
      if (full && f.ctrl !== 'cpu') fitText(c, isTouch ? T('superReadyTouch') : f.ctrl === 'p2' ? T('superKeyP2') : (game.mode === 'pvp' || game.mode === 'coop') ? T('superKeyP1') : T('superKey'), mx + (right ? -8 : mw + 8), my + 6, 13, two ? 110 : 150, '#ffd75e', right ? 'right' : 'left');
      var im = img(f.ch.head), hy = two ? by + bh / 2 : by + 64;
      if (!two) {
        if (im) { c.save(); c.translate(x - dir * 2, hy); c.scale(dir, 1); var s1 = 40 / im.width; c.drawImage(im, -20, -im.height * s1 / 2, 40, im.height * s1); c.restore(); }
        text(c, tagOf(f), x + dir * 30, hy, 17, '#fff', right ? 'right' : 'left', col);
      } else { text(c, tagOf(f), bx + (right ? bw - 8 : 8), by + bh / 2 + 1, 12, '#fff', right ? 'right' : 'left', col); }
      if (f.weapon !== 'fist') {
        var wx = two ? x + dir * (mw + 46) : x + dir * 150, wy = two ? my + 4 : hy;
        c.save(); c.translate(wx, wy); c.rotate(-0.4); c.scale(two ? 0.7 : 1, two ? 0.7 : 1); c.translate(-18, 0); drawWeaponShape(c, f.weapon); c.restore();
      }
      c.globalAlpha = 1;
    });
    var wx2 = team ? W - 24 - (two ? 0 : 100) : 24 + (two ? 0 : 100), wy2 = two ? 116 : 78;
    if (game.mode !== 'street') for (var w = 0; w < 2; w++) { c.fillStyle = w < game.wins[team] ? '#ffd75e' : 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(wx2 + (team ? -1 : 1) * (two ? 8 + w * 20 : w * 20), wy2, 7, 0, 7); c.fill(); }
  });
  var tt = Math.ceil(Math.max(0, game.roundT));
  c.fillStyle = 'rgba(15,8,35,.85)'; c.beginPath(); c.arc(480, 34, 28, 0, 7); c.fill();
  text(c, String(tt), 480, 35, 26, tt <= 10 ? '#ff7a6a' : '#fff', 'center', false);
  if (game.mod !== 'none') fitText(c, T('mod_' + game.mod), 480, 118, 15, 220, '#9fe7ff', 'center');
  if (game.mod === 'wind') { var wd = game.wind; c.fillStyle = 'rgba(159,231,255,.7)'; c.beginPath(); c.moveTo(480 + sign(wd) * 40, 138); c.lineTo(480 - sign(wd) * 10, 128); c.lineTo(480 - sign(wd) * 10, 148); c.fill(); }
  btnIcon(c, UI.pause, function (cx, cy) { if (!icon(c, 'ui-pause', cx, cy, 28)) { c.fillStyle = '#fff'; c.fillRect(cx - 8, cy - 9, 6, 18); c.fillRect(cx + 2, cy - 9, 6, 18); } });
  btnIcon(c, UI.mute, speaker); btnIcon(c, UI.music, noteIcon);
  if (game.mode !== 'pvp') drawAte(c, 216, game.mode === 'coop' ? 118 : 80, 26);
}
function btnIcon(c, b, fn) { c.fillStyle = 'rgba(15,8,35,.7)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill(); fn(b.x + b.w / 2, b.y + b.h / 2); }
function noteIcon(cx, cy) {
  var c = ctx, on = musicOn && !muted; c.fillStyle = on ? '#fff' : 'rgba(255,255,255,.45)'; c.strokeStyle = c.fillStyle; c.lineWidth = 3;
  c.beginPath(); c.ellipse(cx - 5, cy + 7, 5, 4, -0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(cx + 7, cy + 4, 5, 4, -0.4, 0, 7); c.fill();
  c.beginPath(); c.moveTo(cx - 1, cy + 7); c.lineTo(cx - 1, cy - 9); c.lineTo(cx + 11, cy - 12); c.lineTo(cx + 11, cy + 4); c.stroke();
  if (!on) { c.strokeStyle = '#ff6a5a'; c.beginPath(); c.moveTo(cx - 12, cy - 12); c.lineTo(cx + 14, cy + 13); c.stroke(); }
}
function speaker(cx, cy) {
  if (img('ui-speaker')) { var c0 = ctx; c0.globalAlpha = muted ? 0.45 : 1; icon(c0, 'ui-speaker', cx, cy, 26); c0.globalAlpha = 1; if (muted) { c0.strokeStyle = '#ff6a5a'; c0.lineWidth = 3.5; c0.beginPath(); c0.moveTo(cx - 13, cy - 12); c0.lineTo(cx + 13, cy + 12); c0.stroke(); } return; }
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
function circBtn(c, b, on, fn, glow) { c.fillStyle = on ? 'rgba(255,255,255,.35)' : glow ? 'rgba(255,215,94,.45)' : port ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.15)'; c.beginPath(); c.arc(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.stroke(); fn(b.x + b.w / 2, b.y + b.h / 2); }
function drawTouch(c) {
  if (!isTouch || game.mode === 'pvp' || !inFight()) return;
  drawTouchButtons(c, UI);
}
function drawTouchButtons(c, B) {
  function circ(b, on, fn, glow) { circBtn(c, b, on, fn, glow); }
  circ(B.tl, touch.l, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x + 10, y - 16); c.lineTo(x + 10, y + 16); c.fill(); });
  circ(B.tr, touch.r, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + 16, y); c.lineTo(x - 10, y - 16); c.lineTo(x - 10, y + 16); c.fill(); });
  circ(B.tj, touch.jump, function (x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x + 16, y + 6); c.lineTo(x - 16, y + 6); c.fill(); });
  circ(B.ta, touch.atk, function (x, y) { c.save(); c.translate(x - 16, y + 8); c.rotate(-0.6); drawWeaponShape(c, 'wok'); c.restore(); });
  if (game.f[0]) superBtn(c, B.ts, game.f[0], touch.sup);
  if (game.f[0] && game.f[0].weapon !== 'fist') circ(B.tt, touch.toss, function (x, y) { c.save(); c.translate(x - 4, y + 4); c.rotate(-0.9); c.scale(0.8, 0.8); c.translate(-18, 0); drawWeaponShape(c, game.f[0].weapon); c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 30, -2.6, -0.6); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + 26, y - 26); c.lineTo(x + 30, y - 10); c.lineTo(x + 16, y - 16); c.fill(); });
}
function drawRoundCard(c) {
  if (game.state !== 'roundEnd' || game.mode === 'demo' || !(game.endReal > 0.7)) return;
  var k = Math.min(1, (game.endReal - 0.7) / 0.2), y = (vicOn() && !port ? 434 : 330) + (1 - k) * 30, last = game.mode === 'street' || game.wins[0] >= 2 || game.wins[1] >= 2 || game.round >= 5;
  c.save(); c.globalAlpha = k;
  c.fillStyle = 'rgba(20,10,40,.88)'; rr(c, 300, y, 360, 96, 18); c.fill();
  if (game.mode !== 'street') {
    var n0 = game.mode === 'pvp' ? T('p1') : game.mode === 'coop' ? T('team') : T('you'), n1 = game.mode === 'pvp' ? T('p2') : T('cpu');
    fitText(c, n0, 380, y + 30, 20, 120, '#ffb3a8', 'center'); fitText(c, n1, 580, y + 30, 20, 120, game.mode === 'pvp' ? '#a8c8ff' : '#d0b0ff', 'center');
    text(c, game.wins[0] + '  :  ' + game.wins[1], 480, y + 30, 30, '#fff');
  } else text(c, game.lastWinner === 0 ? T('youWin') : T('youLose'), 480, y + 30, 26, game.lastWinner === 0 ? '#ffd75e' : '#ff9a8a');
  // progress bar to the next round / results, and the skip hint
  var pk = clamp((game.endReal - 0.7) / (ROUND_PAUSE - 0.7), 0, 1);
  c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, 330, y + 58, 300, 8, 4); c.fill(); c.fillStyle = '#ffd75e'; rr(c, 330, y + 58, Math.max(8, 300 * pk), 8, 4); c.fill();
  fitText(c, (last ? T('toResults') : T('nextRoundIn')) + (isTouch ? ' · ' + T('tapSkip') : ' · ' + T('spaceSkip')), 480, y + 82, 14, 340, '#d8c8f0', 'center');
  c.restore();
}
function drawBanner(c) { drawRoundCard(c); drawBannerOnly(c); }
function drawBannerOnly(c) {
  var b = game.banner; if (!b) return;
  var k = Math.min(1, b.t / 0.2), s = b.short ? 1 + (1 - k) * 0.6 : 1;
  c.save(); c.translate(480, vicOn() ? 130 : 220); c.scale(s, s); c.globalAlpha = b.short ? Math.max(0, 1 - Math.max(0, b.t - 0.5) / 0.3) : k;
  fitText(c, b.text, 0, 0, b.short ? 84 : 64, port ? 500 : 5000, b.short ? '#ffd75e' : '#fff', 'center', '#4a1a3a');
  if (b.sub) { c.fillStyle = 'rgba(25,14,48,.85)'; rr(c, -220, 40, 440, 44, 22); c.fill(); fitText(c, b.sub, 0, 62, 28, 420, '#9fe7ff'); }
  c.restore(); c.globalAlpha = 1;
  if (game.state === 'intro' && game.round === 1 && game.mode !== 'demo') {
    if (game.mode === 'pvp') { text(c, T('keys2p1'), 250, 480, 17, '#ffb3a8', 'center'); text(c, T('keys2p2'), 710, 480, 17, '#a8c8ff', 'center'); }
    else text(c, T('hold'), 480, 310, 22, '#ffd75e');
  }
}
function unlockIcon(c, u, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (u.kind === 'weapon') { c.rotate(-0.4); c.translate(-20, 0); drawWeaponShape(c, u.id); }
  else if (u.kind === 'char') { var im = img(CHARS[u.id].head); if (im) { var k = 40 / im.width; c.drawImage(im, -20, -im.height * k / 2, 40, im.height * k); } }
  else if (u.kind === 'stage') { c.fillStyle = u.id === 'rooftop' ? '#7a6a8a' : '#d9d4cc'; rr(c, -20, -6, 40, 18, 4); c.fill(); c.fillStyle = u.id === 'rooftop' ? '#ffd75e' : '#ffb13b'; c.beginPath(); c.arc(0, -12, 7, 0, 7); c.fill(); }
  else { drawStar(c, 0, 0, 16, '#9fe7ff'); }
  c.restore();
}
function unlockName(u) { return u.kind === 'weapon' ? T('w_' + u.id) : u.kind === 'char' ? T('c_' + u.id) : u.kind === 'stage' ? T('s_' + u.id) : T('u_mods'); }
function drawRoad(c, x, y, w) {
  var nu = nextUnlock(), prev = 0;
  for (var i = 0; i < ROAD.length; i++) if (ROAD[i].at <= SAVE.trophies) prev = ROAD[i].at;
  drawTrophy(c, x, y, 1.1); text(c, String(SAVE.trophies), x + 18, y, 20, '#ffd75e', 'left');
  if (!nu) { text(c, T('allUnlocked'), x + w / 2, y, 16, '#fff'); return; }
  var bx = x + 52, bw = w - 140, k = clamp((SAVE.trophies - prev) / (nu.at - prev), 0, 1);
  c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, bx, y - 7, bw, 14, 7); c.fill();
  c.fillStyle = '#ffd75e'; if (k > 0) { rr(c, bx, y - 7, Math.max(14, bw * k), 14, 7); c.fill(); }
  c.fillStyle = 'rgba(25,14,48,.9)'; c.beginPath(); c.arc(bx + bw + 30, y, 26, 0, 7); c.fill();
  unlockIcon(c, nu, bx + bw + 30, y, 0.8);
  fitText(c, T('nextUnlock', nu.at - SAVE.trophies, unlockName(nu)), bx + bw / 2, y + 24, 15, bw + 40, '#fff', 'center');
}
// what makes this vendor different: four bars (spread out so differences are easy to see) and the talent
var STATS = [['statHp', 'hp', 90, 108], ['statSpd', 'spd', 0.86, 1.15], ['statPow', 'might', 0.9, 1.15], ['statWt', 'wt', 0.75, 1.4]];
function statBar(c, id, k, x, y, w, col) { var d = STATS[k], v = clamp((CHARS[id][d[1]] - d[2]) / (d[3] - d[2]), 0, 1) * 0.72 + 0.28; c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, x, y - 4, w, 8, 4); c.fill(); c.fillStyle = col; rr(c, x, y - 4, w * v, 8, 4); c.fill(); }
function drawVendorStats(c, id, x, y, w, cols) {
  var rows = 4 / cols, cw = (w - 20) / cols, fs = port ? 16 : 14, step = port ? 26 : 22, y1 = y + (port ? 20 : 17);
  c.fillStyle = 'rgba(25,14,48,.85)'; rr(c, x, y, w, port ? 84 : 92, 14); c.fill();
  STATS.forEach(function (d, k) { var bx = x + 12 + (k % cols) * cw, by = y1 + ((k / cols) | 0) * step, lw = port ? 40 : 46; fitText(c, T(d[0]), bx, by, fs, lw, '#d8c8f0', 'left', false); statBar(c, id, k, bx + lw + 4, by, cw - lw - 14, ['#ff6a5a', '#5ac8ff', '#ffb13b', '#8fd06a'][k]); });
  var ty = y1 + rows * step; fitText(c, T('talent') + T('tr_' + CHARS[id].trait), x + 12, ty, fs + 1, w - 24, '#ffd75e', 'left'); fitText(c, T('trd_' + CHARS[id].trait), x + 12, ty + (port ? 23 : 19), fs, w - 24, '#9fe7ff', 'left', false);
}
// ───────────── one look for every growth entry: dark card, painted icon, name, a line that says what is waiting, and a red dot with the count ─────────────
// Order everywhere: play buttons first (big, orange / violet), growth cards below them in one row, nothing growth-related during a fight.
var GROW = [{ id: 'gear', col: '#ff8a3a' }, { id: 'arms', col: '#5ac8ff' }, { id: 'shop', col: '#ff8ad0' }, { id: 'feats', col: '#ffd75e' }, { id: 'daily', col: '#7ae08a' }];
function growInfo(id) {
  gearInit(); var n = 0;
  if (id === 'gear') { GEAR_SETS.forEach(function (g) { var fr = SAVE.frags[g.id] || 0, make = 0; SLOTS.forEach(function (sl) { var st = partStars(g.id, sl), u = upCost(st); if (!st) make = fr >= CRAFT ? 1 : make; else if (st < 5 && SAVE.equip[sl] === g.id && fr >= u.frags && SAVE.coins >= u.coins) n++; }); n += make; }); var own = countParts(1); return { n: n, sub: n ? T('gwReady') : own + ' / 24' }; }
  if (id === 'arms') { WL_ORDER.forEach(function (w) { var l = weaponLv(w); if (has('weapon', w) && l < 5 && SAVE.coins >= WL_COST[l]) n++; }); var lv = WL_ORDER.reduce(function (a, w) { return a + weaponLv(w); }, 0); return { n: n, sub: n ? T('gwReady') : lv + ' / 35' }; }
  if (id === 'shop') { var so = SNACKS.filter(function (q) { return snackOn(q.id); }).length, sn = SAVE.coins >= signCost(signLv()) ? 1 : 0; return { n: sn, sub: so ? T('gwSnack', so) : T('gwSign', signLv()) }; }
  if (id === 'feats') return { n: 0, sub: '★ ' + badgeStars() + ' / 36' };
  var done = SAVE.daily === todayKey(); return { n: done || (SAVE.wins || 0) < 3 ? 0 : 1, sub: done ? T('gwDone') : T('gwDaily') };
}
function growIcon(c, id, x, y, s) {
  if (id === 'gear') slotIcon(c, 'hat', x, y, s / 34, '#ffd75e', '#a8401a', equipped().hat || 'bbq');
  else if (id === 'arms') { [['w-skewer', 0.75], ['w-wok', -0.7]].forEach(function (d) { c.save(); c.translate(x, y); c.rotate(d[1]); badgeIcon(c, d[0], 0, 0, s * 1.05); c.restore(); }); }
  else if (id === 'shop') { badgeIcon(c, 'prop-bowl', x - s * 0.12, y + s * 0.12, s * 0.85); badgeIcon(c, 'prop-cup', x + s * 0.32, y - s * 0.14, s * 0.62); }
  else if (id === 'feats') badgeIcon(c, 'ui-trophy', x, y, s); else badgeIcon(c, 'ui-chest', x, y, s);
}
function redDot(c, x, y, n) { var k = 1 + Math.sin(game.time * 5) * 0.06; c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#ff3b30'; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.stroke(); text(c, n > 9 ? '9+' : String(n), 0, 1, 14, '#fff', 'center', false); c.restore(); }
function growTile(c, b, id, tall) {
  var g = GROW.filter(function (q) { return q.id === id; })[0], f = growInfo(id); UI['grow_' + id] = b;
  c.fillStyle = '#160e2c'; rr(c, b.x, b.y + 5, b.w, b.h, 16); c.fill(); c.fillStyle = grad(c, 0, b.y, 0, b.y + b.h, '#45337a', '#2c2054'); rr(c, b.x, b.y, b.w, b.h, 16); c.fill();
  c.save(); rr(c, b.x, b.y, b.w, b.h, 16); c.clip(); c.fillStyle = g.col; if (tall) c.fillRect(b.x, b.y, b.w, 6); else c.fillRect(b.x, b.y, 6, b.h); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(b.x, b.y, b.w, b.h * 0.42); c.restore();
  c.strokeStyle = f.n ? g.col : 'rgba(255,255,255,.16)'; c.lineWidth = f.n ? 3 : 2; rr(c, b.x, b.y, b.w, b.h, 16); c.stroke();
  if (tall) { growIcon(c, id, b.x + b.w / 2, b.y + b.h * 0.36, b.h * 0.44); fitText(c, T('grow_' + id), b.x + b.w / 2, b.y + b.h * 0.7, 20, b.w - 10, '#fff', 'center'); fitText(c, f.sub, b.x + b.w / 2, b.y + b.h * 0.88, 15, b.w - 10, f.n ? '#7aff9a' : '#c8bce8', 'center', false); }
  else { var ic = Math.min(b.h * 0.68, b.w * 0.3), tx = b.x + 14 + ic + 7, tw = b.x + b.w - tx - 8; growIcon(c, id, b.x + 14 + ic / 2, b.y + b.h / 2, ic); fitText(c, T('grow_' + id), tx, b.y + b.h * 0.35, port ? 20 : b.h > 70 ? 21 : 18, tw, '#fff', 'left'); fitText(c, f.sub, tx, b.y + b.h * 0.7, port ? 15 : 14, tw, f.n ? '#7aff9a' : '#c8bce8', 'left', false); }
  if (f.n) redDot(c, b.x + b.w - 8, b.y + 6, f.n);
}
function growOpen(id, from) { if (id === 'daily') { startDaily(); return; } if (id === 'feats') { openFeats(from); return; } openGear(from); game.gearTab = id; }
function growClick(p, from, ids) { for (var i = 0; i < ids.length; i++) if (UI['grow_' + ids[i]] && inside(UI['grow_' + ids[i]], p)) { growOpen(ids[i], from); return true; } return false; }
// trophy road and coins, always in the top-left corner
function drawProgress(c, x, y, w, h) {
  var nu = nextUnlock(), prev = 0, fs = port ? 15 : 13; for (var i = 0; i < ROAD.length; i++) if (ROAD[i].at <= SAVE.trophies) prev = ROAD[i].at;
  c.fillStyle = 'rgba(20,12,42,.85)'; rr(c, x, y, w, h, 14); c.fill(); drawTrophy(c, x + 20, y + h / 2, 1); text(c, String(SAVE.trophies), x + 38, y + h / 2 + 1, 20, '#ffd75e', 'left');
  var bx = x + 78, bw = w - 78 - (nu ? 52 : 14); if (!nu) { fitText(c, T('allUnlocked'), bx, y + h / 2 + 1, fs + 1, bw, '#fff', 'left'); return; }
  fitText(c, T('nextUnlock', nu.at - SAVE.trophies, unlockName(nu)), bx, y + h * 0.33, fs, bw, '#fff', 'left', false); c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, bx, y + h * 0.62, bw, 9, 4); c.fill();
  var k = clamp((SAVE.trophies - prev) / (nu.at - prev), 0, 1); if (k > 0) { c.fillStyle = '#ffd75e'; rr(c, bx, y + h * 0.62, Math.max(9, bw * k), 9, 4); c.fill(); } unlockIcon(c, nu, x + w - 27, y + h / 2, 0.8);
}
function drawCoins(c, x, y, w, h) { gearInit(); c.fillStyle = 'rgba(20,12,42,.85)'; rr(c, x, y, w, h, h / 2 > 14 ? 14 : h / 2); c.fill(); coinIcon(c, x + 18, y + h / 2, 10); fitText(c, String(SAVE.coins), x + 34, y + h / 2 + 1, 18, w - 42, '#ffd75e', 'left'); }
function drawTitle(c) {
  c.fillStyle = 'rgba(10,5,25,.5)'; c.fillRect(0, 0, W, H);
  var bob = Math.sin(game.time * 2.5) * 4, X = 60, full = 840;
  if (!icon(c, 'logo', 480, 86 + bob, 160)) { text(c, T('title'), 480, 86 + bob, 58, '#ffd75e', 'center', '#4a1a3a'); }
  drawProgress(c, 16, 12, 278, 50); drawCoins(c, 16, 70, 110, 32); btnIcon(c, UI.tmute, speaker); btnIcon(c, UI.tmusic, noteIcon);
  // 1) who you play
  CHAR_ORDER.forEach(function (id, i) {
    var b = UI['ch' + i] = { x: X + i * 66, y: 188, w: 60, h: 92 }, ok = has('char', id), sel = SAVE.ch === id, im = img(CHARS[id].head);
    c.fillStyle = sel ? 'rgba(255,215,94,.35)' : 'rgba(25,14,48,.8)'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill(); if (sel) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; c.stroke(); }
    c.globalAlpha = ok ? 1 : 0.25; if (im) c.drawImage(im, b.x + 6, b.y + 8, 48, im.height * 48 / im.width); c.globalAlpha = 1;
    if (!ok) { drawTrophy(c, b.x + 20, b.y + 74, 0.7); text(c, String(CHARS[id].unlock), b.x + 38, b.y + 75, 15, '#ffd75e', 'center'); } else fitText(c, T('c_' + id), b.x + b.w / 2, b.y + 78, 13, b.w - 6, '#fff');
  });
  drawVendorStats(c, SAVE.ch, X + 340, 188, full - 340, 4);
  // 2) play
  var tb = UI.tourNow = { x: X, y: 298, w: isTouch ? 540 : 400, h: 76 }, qb = UI.quickNow = isTouch ? { x: X + 552, y: 298, w: 288, h: 76 } : { x: X + 412, y: 298, w: 184, h: 76 };
  drawButton(c, tb, '#ff7a3a', '#a8401a', T('onePlayer') + ' · ' + T('streetBtn', Math.min(SAVE.street || 0, 29) + 1, 30), 26); drawButton(c, qb, '#8b5bd6', '#55308f', T('quick'), 23);
  if (!isTouch) [['pvp', '#4a8ef0', '#25549c', T('versus')], ['coop', '#3fc46a', '#227a3a', T('coop')]].forEach(function (d) {
    var b = UI[d[0]], hA = img(CHARS.hero.head), hB = img(CHARS.dad.head), y = b.y + 9; drawButton(c, b, d[1], d[2], '', 20);
    if (hA) c.drawImage(hA, b.x + 11, y, 36, 36 * hA.height / hA.width); if (hB) { c.save(); c.translate(b.x + b.w - 11, y); c.scale(-1, 1); c.drawImage(hB, 0, 0, 36, 36 * hB.height / hB.width); c.restore(); }
    text(c, d[0] === 'pvp' ? 'VS' : '+', b.x + b.w / 2, y + 20, 15, '#fff'); fitText(c, d[3], b.x + b.w / 2, b.y + 61, 17, b.w - 10, '#fff', 'center', 'rgba(20,10,40,.5)');
  });
  // 3) grow
  GROW.forEach(function (g, i) { growTile(c, { x: X + i * 169.5, y: 398, w: 162, h: 78 }, g.id, false); });
  if (!isTouch) text(c, T('keys1'), 480, 514, 13, 'rgba(255,255,255,.8)', 'center', false);
}
// ── 2-player vendor pick (one keyboard): P1 A/D + F, P2 ←/→ + L
function openLobby(mode) { game.state = 'lobby'; game.lobby = { mode: mode, sel: [CHAR_ORDER.indexOf(SAVE.ch) < 0 ? 0 : CHAR_ORDER.indexOf(SAVE.ch), 1], ready: [false, false], t: 0 }; sfx2('ui'); }
function lobbyKey(code) {
  var L = game.lobby; if (!L) return;
  var n = CHAR_ORDER.length;
  if (code === 'KeyA') { L.sel[0] = (L.sel[0] + n - 1) % n; L.ready[0] = false; sfx2('ui'); }
  if (code === 'KeyD') { L.sel[0] = (L.sel[0] + 1) % n; L.ready[0] = false; sfx2('ui'); }
  if (code === 'ArrowLeft') { L.sel[1] = (L.sel[1] + n - 1) % n; L.ready[1] = false; sfx2('ui'); }
  if (code === 'ArrowRight') { L.sel[1] = (L.sel[1] + 1) % n; L.ready[1] = false; sfx2('ui'); }
  if (code === 'KeyF' || code === 'KeyW' || code === 'KeyG') { L.ready[0] = true; sfx2('pickup'); }
  if (code === 'KeyL' || code === 'ArrowUp' || code === 'KeyK' || code === 'Numpad1') { L.ready[1] = true; sfx2('pickup'); }
  if (code === 'Escape') { game.state = 'title'; game.lobby = null; return; }
  if (L.ready[0] && L.ready[1]) startLobby();
}
function startLobby() { var L = game.lobby; game.picks = [CHAR_ORDER[L.sel[0]], CHAR_ORDER[L.sel[1]]]; game.lobby = null; startMatch(L.mode); }
function lobbyBox(i) { return { x: i ? 500 : 140, y: 120, w: 320, h: 300 }; }
function lobbyClick(p) {
  var L = game.lobby;
  for (var i = 0; i < 2; i++) {
    var b = lobbyBox(i);
    if (inside({ x: b.x, y: b.y + 60, w: 60, h: 100 }, p)) { lobbyKey(i ? 'ArrowLeft' : 'KeyA'); return; }
    if (inside({ x: b.x + b.w - 60, y: b.y + 60, w: 60, h: 100 }, p)) { lobbyKey(i ? 'ArrowRight' : 'KeyD'); return; }
    if (inside({ x: b.x + 40, y: b.y + b.h - 64, w: b.w - 80, h: 50 }, p)) { lobbyKey(i ? 'KeyL' : 'KeyF'); return; }
  }
  if (inside(UI.lback, p)) lobbyKey('Escape');
}
function drawLobby(c) {
  var L = game.lobby; if (!L) return;
  dim(c, 'rgba(10,5,25,.7)');
  text(c, L.mode === 'pvp' ? T('versus') : T('coopTitle'), 480, 62, 44, '#ffd75e', 'center', '#4a1a3a');
  if (L.mode === 'coop') text(c, T('coopSub'), 480, 100, 17, '#d8c8f0', 'center', false);
  text(c, L.mode === 'pvp' ? 'VS' : '+', 480, 270, 48, '#fff');
  for (var i = 0; i < 2; i++) {
    var b = lobbyBox(i), id = CHAR_ORDER[L.sel[i]], C = CHARS[id], col = i ? (L.mode === 'coop' ? '#3fc46a' : '#4a8ef0') : '#ff5a4a';
    c.fillStyle = 'rgba(25,14,48,.92)'; rr(c, b.x, b.y, b.w, b.h, 22); c.fill();
    c.strokeStyle = L.ready[i] ? '#7dff7a' : col; c.lineWidth = 4; rr(c, b.x, b.y, b.w, b.h, 22); c.stroke();
    text(c, i ? T('p2') : T('p1'), b.x + 24, b.y + 26, 22, '#fff', 'left', col);
    fitText(c, i ? T('keys2p2') : T('keys2p1'), b.x + b.w - 16, b.y + 26, 12, 230, '#d8c8f0', 'right', false);
    var im = img(C.head);
    if (im) { c.save(); c.translate(b.x + b.w / 2, b.y + 112); if (i) c.scale(-1, 1); var s1 = 110 / im.width; c.drawImage(im, -55, -im.height * s1 / 2, 110, im.height * s1); c.restore(); }
    [[b.x + 30, -1], [b.x + b.w - 30, 1]].forEach(function (a) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(a[0] + a[1] * 12, b.y + 112); c.lineTo(a[0] - a[1] * 8, b.y + 96); c.lineTo(a[0] - a[1] * 8, b.y + 128); c.fill(); });
    fitText(c, T('c_' + id), b.x + b.w / 2, b.y + 168, 26, b.w - 40, '#fff');
    fitText(c, T('sup_' + C.sup) + ' · ' + T('tr_' + C.trait), b.x + b.w / 2, b.y + 191, 15, b.w - 40, '#ffd75e', 'center', false);
    STATS.forEach(function (st, k) { var sx = b.x + 26 + k * 69; text(c, T(st[0]), sx + 30, b.y + 210, 12, '#d8c8f0', 'center', false); statBar(c, id, k, sx, b.y + 224, 60, col); });
    var rb = { x: b.x + 40, y: b.y + b.h - 64, w: b.w - 80, h: 50 };
    drawButton(c, rb, L.ready[i] ? '#4cc96a' : '#5a4a8a', L.ready[i] ? '#227a3a' : '#2c2050', L.ready[i] ? T('ready') : T(i ? 'pressReadyP2' : 'pressReadyP1'), 20);
  }
  drawButton(c, UI.lback, '#5a4a8a', '#2c2050', T('back'), 20);
}
function drawMatchEnd(c) {
  dim(c, 'rgba(10,5,25,' + Math.min(0.75, game.endT) + ')');
  var r = game.reward || {}, won = game.wins[0] > game.wins[1];
  var title = game.mode === 'pvp' ? T('matchWin', won ? T('p1') : T('p2')) : r.champion ? T('champion') : won ? (game.mode === 'coop' ? T('teamWin') : T('youWin')) : (game.mode === 'coop' ? T('teamLose') : T('youLose'));
  text(c, title, 480, 90, 58, won || game.mode === 'pvp' ? '#ffd75e' : '#ff9a8a', 'center', '#4a1a3a');
  if (game.mode === 'street') {
    text(c, game.daily ? T('daily') : T('levelOf', game.levelIdx + 1, LV().length), 480, 146, 28, '#fff');
    for (var si = 0; si < 3; si++) { var on = r.stars > si, pk = clamp((game.endT - 0.3 - si * 0.25) / 0.2, 0, 1); if (!won) pk = 1; c.save(); c.translate(430 + si * 50, 196 - (si === 1 ? 8 : 0)); c.scale(on ? 0.6 + pk * 0.4 + (pk < 1 ? pk * 0.3 : 0) : 1, on ? 0.6 + pk * 0.4 : 1); uiStar(c, 0, 0, 22, on && pk > 0); c.restore(); }
    if (!won) text(c, T('streetTip'), 480, 240, 18, '#d8c8f0');
    else if (r.trophy) { drawTrophy(c, 440, 250, 1.4); text(c, '+1', 468, 252, 26, '#ffd75e', 'left'); }
    else if (r.newBest) text(c, T('newBest'), 480, 250, 22, '#9fe7ff');
  } else text(c, game.wins[0] + ' : ' + game.wins[1], 480, 150, 36, '#fff');
  drawDrops(c, r, 300);
  if (game.mode === 'street') { if (r.unlocks && r.unlocks.length && game.endT > 0.2) drawUnlockCard(c, r.unlocks[0]); drawEndButtons(c, won); return; }
  if (game.best && game.mode !== 'street') text(c, T('bestHit') + ': ' + tagOf(game.f[game.best.by] || game.f[0]) + ' · ' + (game.best.w === 'super' ? T('super') : game.best.w === 'fist' ? T('smack') : T('w_' + game.best.w)) + ' · ' + game.best.dmg, 480, 194, 20, '#9fe7ff');
  if (game.mode !== 'pvp') {
    if (r.trophy) { drawTrophy(c, 440, 240, 1.6); text(c, '+1', 470, 242, 30, '#ffd75e', 'left'); }
    if (r.unlocks && r.unlocks.length) drawUnlockCard(c, r.unlocks[0]);
    else drawRoad(c, 270, 372, 420);
  }
  drawEndButtons(c, won);
}
function setInfo(id) { for (var i = 0; i < GEAR_SETS.length; i++) if (GEAR_SETS[i].id === id) return GEAR_SETS[i]; return GEAR_SETS[0]; }
function coinIcon(c, x, y, r) { if (!icon(c, 'ui-coin', x, y, r * 2.2)) { c.fillStyle = '#f2b51f'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#ffd75e'; c.beginPath(); c.arc(x, y, r * 0.65, 0, 7); c.fill(); } }
function fragIcon(c, x, y, r, id) {
  if (icon(c, 'frag-' + id, x, y, r * 2.3)) return;
  var g = setInfo(id); c.save(); c.translate(x, y); c.rotate(0.15);
  c.fillStyle = g.col; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.8, -r * 0.1); c.lineTo(r * 0.35, r); c.lineTo(-r * 0.55, r * 0.75); c.lineTo(-r * 0.85, -r * 0.25); c.closePath(); c.fill();
  c.fillStyle = g.col2; c.globalAlpha *= 0.8; c.beginPath(); c.moveTo(0, -r * 0.7); c.lineTo(r * 0.4, -r * 0.1); c.lineTo(-r * 0.3, -r * 0.05); c.closePath(); c.fill();
  if (g.legend) { c.globalAlpha = 1; c.strokeStyle = '#fff8d0'; c.lineWidth = 2; c.stroke(); }
  c.restore();
}
// coins + fragments earned this match
function drawDrops(c, r, y) {
  if (!r || (!r.coins && !r.frags) || game.endT < 0.35) return;
  var items = [['coin', r.coins]]; for (var k in (r.frags || {})) items.push([k, r.frags[k]]);
  var w = items.length * 92, x0 = 480 - w / 2 + 46, kk = Math.min(1, (game.endT - 0.35) / 0.3);
  c.save(); c.globalAlpha = kk;
  c.fillStyle = 'rgba(25,14,48,.85)'; rr(c, 480 - w / 2 - 10, y - 26, w + 20, 52, 18); c.fill();
  items.forEach(function (it, i) { var x = x0 + i * 92; if (it[0] === 'coin') coinIcon(c, x - 18, y, 13); else fragIcon(c, x - 18, y, 14, it[0]); text(c, '+' + it[1], x + 4, y + 1, 22, it[0] === 'king' ? '#ffd75e' : '#fff', 'left'); });
  if (r.chest) fitText(c, T('bossChest'), 480, y + 40, 15, 300, '#ffd75e', 'center');
  if (r.daily) fitText(c, r.dailyDone ? T('dailyDone') : T('dailyReward'), 480, y - 40, 15, 360, '#9fe7ff', 'center');
  c.restore();
}
function drawUnlockCard(c, u) {
      var k = Math.min(1, game.endT / 0.5);
      c.save(); c.translate(480, 372); c.scale(k, k);
      c.fillStyle = 'rgba(25,14,48,.95)'; rr(c, -200, -48, 400, 96, 20); c.fill(); c.strokeStyle = '#ffd75e'; c.lineWidth = 4; rr(c, -200, -48, 400, 96, 20); c.stroke();
      for (var i = 0; i < 10; i++) { c.save(); c.rotate(game.time + i * 0.63); c.fillStyle = 'rgba(255,215,94,.08)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, -110); c.lineTo(10, -110); c.fill(); c.restore(); }
      unlockIcon(c, u, -140, 0, 1.4);
      text(c, T('unlocked'), 40, -18, 20, '#ffd75e'); fitText(c, unlockName(u), 40, 16, 30, 280, '#fff');
      c.restore();
}
function drawEndButtons(c, won) {
  if (game.endT > 0.8) {
    var nextLabel = game.mode === 'street' ? (won ? (!game.daily && game.levelIdx + 1 < LV().length ? T('nextLevel') : T('map')) : T('retry')) : game.mode === 'tour' || game.mode === 'coop' ? (won ? T('nextOpp') : T('retry')) : T('rematch');
    if (!isTouch) text(c, game.mode === 'street' && won ? T('nextKey') : T('againKey'), 480, 516, 16, '#ffd75e', 'center');
    var up = game.mode === 'pvp' ? null : growInfo('gear').n ? 'gear' : growInfo('arms').n ? 'arms' : null, N = UI.nextNow = up ? { x: 236, y: 430, w: 176, h: 62 } : UI.next, M = UI.menuNow = up ? { x: 422, y: 430, w: 132, h: 62 } : UI.menu; UI.endGrow = up ? { x: 564, y: 430, w: 162, h: 62 } : null; UI.endGrowId = up;
    drawButton(c, N, '#ff7a3a', '#a8401a', nextLabel, 24); drawButton(c, M, '#5a4a8a', '#2c2050', game.mode === 'street' ? T('map') : T('menu'), 24); if (up) growTile(c, UI.endGrow, up, false);
  }
}
// ── Snack Street level map: 30 stops on a winding street, 3 rows of 10
function mapNode(i) {
  if (port) return portMapNode(i);
  var row = (i / 10) | 0, col = i % 10, x = 120 + (row % 2 ? 9 - col : col) * 80;
  return { x: x, y: 168 + row * 112 };
}
function levelOpen(i) { return i <= SP().at; }
function drawMap(c) {
  c.fillStyle = 'rgba(10,5,25,.82)'; c.fillRect(0, 0, W, H);
  // street tabs (a street opens when the one before it is fully cleared)
  STREETS.forEach(function (st0, k) {
    var b = { x: 160 + k * 152, y: 26, w: 146, h: 46 }, on = (game.streetIdx || 0) === k, open = streetOpen(k); UI['tab' + k] = b;
    c.fillStyle = on ? '#ff7a3a' : open ? 'rgba(90,74,138,.9)' : 'rgba(40,30,60,.9)'; rr(c, b.x, b.y, b.w, b.h, 14); c.fill();
    if (on) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; rr(c, b.x, b.y, b.w, b.h, 14); c.stroke(); }
    fitText(c, T('street_' + st0.id), b.x + b.w / 2 + (open ? 0 : 10), b.y + b.h / 2 + 1, 17, b.w - (open ? 14 : 34), open ? '#fff' : 'rgba(255,255,255,.45)', 'center');
    if (!open) icon(c, 'ui-lock', b.x + 18, b.y + b.h / 2, 22);
  });
  uiStar(c, 804, 102, 11, true); text(c, streetStars() + ' / ' + LV().length * 3, 820, 103, 17, '#fff', 'left');
  drawMapNodes(c);
  drawMapCard(c);
}
function drawMapNodes(c) {
  c.strokeStyle = 'rgba(255,215,94,.35)'; c.lineWidth = 10; c.lineJoin = 'round'; c.beginPath();
  for (var i = 0; i < LV().length; i++) { var n = mapNode(i); if (i) c.lineTo(n.x, n.y); else c.moveTo(n.x, n.y); }
  c.stroke();
  for (i = 0; i < LV().length; i++) {
    var L = LV()[i], nd = mapNode(i), open = levelOpen(i), done = SP().stars[i] > 0, cur = i === game.mapSel;
    var r0 = L.boss ? 30 : 24, pulse = cur ? 1 + Math.sin(game.time * 6) * 0.06 : 1, rad = r0 * pulse;
    c.fillStyle = !open ? '#3a3050' : L.boss ? '#d8473f' : done ? '#3fa36b' : '#ff7a3a';
    c.beginPath(); c.arc(nd.x, nd.y, rad, 0, 7); c.fill();
    c.lineWidth = cur ? 5 : 3; c.strokeStyle = cur ? '#fff' : 'rgba(0,0,0,.35)'; c.stroke();
    if (open) {
      if (L.boss && icon(c, 'ui-crown', nd.x, nd.y - rad - 6, 24)) { /* painted crown */ } else if (L.boss) { c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(nd.x - 14, nd.y - rad + 2); c.lineTo(nd.x - 14, nd.y - rad - 10); c.lineTo(nd.x - 7, nd.y - rad - 3); c.lineTo(nd.x, nd.y - rad - 14); c.lineTo(nd.x + 7, nd.y - rad - 3); c.lineTo(nd.x + 14, nd.y - rad - 10); c.lineTo(nd.x + 14, nd.y - rad + 2); c.fill(); }
      text(c, String(i + 1), nd.x, nd.y + 1, L.boss ? 24 : 20, '#fff', 'center', 'rgba(20,10,40,.6)');
      // foe count pips
      for (var j = 0; j < L.f.length; j++) { c.fillStyle = '#ffd5cf'; c.beginPath(); c.arc(nd.x - (L.f.length - 1) * 5 + j * 10, nd.y + rad - 6, 3, 0, 7); c.fill(); }
      var st = SP().stars[i] || 0;
      for (j = 0; j < 3; j++) uiStar(c, nd.x - 16 + j * 16, nd.y + rad + 12, 7, j < st);
    } else if (icon(c, 'ui-lock', nd.x, nd.y, 26)) { /* painted lock */
    } else { c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, nd.x - 8, nd.y - 3, 16, 12, 3); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.beginPath(); c.arc(nd.x, nd.y - 4, 6, Math.PI, 0); c.stroke(); }
  }
}
// info card for selected level (landscape)
function drawMapCard(c) {
  var S = LV()[game.mapSel], cy = 486;
  c.fillStyle = 'rgba(25,14,48,.92)'; rr(c, 196, cy - 34, 568, 68, 16); c.fill();
  S.f.forEach(function (d, k2) { var im = img(CHARS[d[0]].head); if (im) { var s1 = 40 / im.width; c.drawImage(im, 214 + k2 * 44, cy - 22, 40, im.height * s1); } });
  var info = T('levelOf', game.mapSel + 1, LV().length) + (levelSub(S) ? ' · ' + levelSub(S) : '');
  fitText(c, info, 486, cy - 10, 18, 290, '#fff', 'center');
  fitText(c, T('foeHp', S.f.map(function (d) { return d[2]; }).join(' / ')), 486, cy + 16, 15, 290, '#d8c8f0', 'center');
  UI.mapPlay = { x: 640, y: cy - 26, w: 110, h: 52 };
  drawButton(c, UI.mapPlay, '#ff7a3a', '#a8401a', T('play'), 22);
  UI.mapBack = { x: 24, y: 24, w: 110, h: 46 };
  drawButton(c, UI.mapBack, '#5a4a8a', '#2c2050', T('back'), 18);
  UI.mapDaily = { x: 24, y: 456, w: 160, h: 60 }; UI.mapGear = { x: 776, y: 456, w: 160, h: 60 };
  growTile(c, UI.mapDaily, 'daily', false); growTile(c, UI.mapGear, 'gear', false);
  if (!isTouch) text(c, T('mapKeys'), 480, 530, 13, 'rgba(255,255,255,.75)', 'center', false);
}
function mapClick(p) {
  for (var t = 0; t < STREETS.length; t++) if (UI['tab' + t] && inside(UI['tab' + t], p)) { if (!streetOpen(t)) { sfx2('no'); return; } game.streetIdx = t; game.mapSel = Math.min(SP().at, LV().length - 1); sfx2('ui'); return; }
  if (growClick(p, 'map', ['daily', 'gear'])) return;
  if (UI.mapPlay && inside(UI.mapPlay, p)) { startLevel(game.mapSel); return; }
  if (UI.mapBack && inside(UI.mapBack, p)) { toTitle(); sfx2('ui'); return; }
  for (var i = 0; i < LV().length; i++) { var n = mapNode(i); if (Math.hypot(p.x - n.x, p.y - n.y) < 34) { if (!levelOpen(i)) { sfx2('no'); return; } if (game.mapSel === i) startLevel(i); else { game.mapSel = i; sfx2('ui'); } return; } }
}
function mapKey(code) {
  var mx = Math.min(SP().at, LV().length - 1);
  if (code === 'ArrowRight' || code === 'KeyD') { game.mapSel = Math.min(mx, game.mapSel + 1); sfx2('ui'); }
  else if (code === 'ArrowLeft' || code === 'KeyA') { game.mapSel = Math.max(0, game.mapSel - 1); sfx2('ui'); }
  else if (code === 'Enter' || code === 'Space' || code === 'KeyJ') startLevel(game.mapSel);
  else if (code === 'Escape') toTitle();
  else if (code === 'KeyG') growOpen('gear', 'map');
}
// ───────────── gear screen: craft, upgrade and wear vendor gear ─────────────
function openGear(from) { gearInit(); game.gearFrom = from || 'title'; game.state = 'gear'; game.gearSel = game.gearSel || { set: 'bbq', slot: 'hat' }; sfx2('ui'); }
function closeGear() { if (game.gearFrom === 'map') { game.state = 'map'; } else { game.state = 'title'; } sfx2('ui'); }
function gearCell(r, c) {
  if (port) return portGearCell(r, c);
  return { x: 300 + c * 74, y: 92 + r * 58, w: 68, h: 52 }; }
var GEAR_SZ = { hat: 34, apron: 34, gloves: 30, shoes: 26 };
function slotIcon(c, slot, x, y, s, col, col2, set) {
  if (set && icon(c, 'gear-' + set + '-' + slot, x, y, GEAR_SZ[slot] * s)) return;
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col2; c.lineWidth = 2.5;
  if (slot === 'hat') { c.beginPath(); c.ellipse(0, 4, 16, 5, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-11, 4); c.quadraticCurveTo(-12, -14, 0, -14); c.quadraticCurveTo(12, -14, 11, 4); c.fill(); c.beginPath(); c.moveTo(-10, -2); c.lineTo(10, -2); c.stroke(); }
  else if (slot === 'apron') { c.beginPath(); c.moveTo(-9, -14); c.lineTo(9, -14); c.lineTo(13, 14); c.lineTo(-13, 14); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-9, -14); c.lineTo(-13, -20); c.moveTo(9, -14); c.lineTo(13, -20); c.stroke(); rr(c, -6, 0, 12, 8, 2); c.stroke(); }
  else if (slot === 'gloves') { c.beginPath(); c.arc(0, -2, 11, 0, 7); c.fill(); c.fillRect(-9, 6, 18, 8); c.beginPath(); c.moveTo(-9, 8); c.lineTo(9, 8); c.stroke(); }
  else { c.beginPath(); c.moveTo(-14, 8); c.lineTo(-14, -4); c.quadraticCurveTo(-12, -10, -4, -10); c.lineTo(2, -2); c.quadraticCurveTo(14, 0, 15, 8); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-14, 8); c.lineTo(15, 8); c.stroke(); }
  c.restore();
}
function drawGear(c) {
  if (game.gearTab === 'arms') { drawArms(c); return; } if (game.gearTab === 'shop') { drawShop(c); return; }
  gearInit();
  c.fillStyle = 'rgba(10,5,25,.9)'; c.fillRect(0, 0, W, H);
  gearTabs(c, 480, 18, 118, 44);
  coinIcon(c, 808, 40, 12); text(c, String(SAVE.coins), 826, 41, 20, '#fff', 'left');
  UI.gearBack = { x: 24, y: 18, w: 110, h: 44 }; drawButton(c, UI.gearBack, '#5a4a8a', '#2c2050', T('back'), 18);
  SLOTS.forEach(function (sl, ci) { fitText(c, T('slot_' + sl), gearCell(0, ci).x + 34, 80, 13, 70, '#d8c8f0', 'center', false); });
  GEAR_SETS.forEach(function (g, ri) {
    var y = gearCell(ri, 0).y + 26, n = SAVE.frags[g.id] || 0;
    fragIcon(c, 132, y, 11, g.id); fitText(c, T('set_' + g.id), 150, y - 8, 15, 140, g.legend ? '#ffd75e' : '#fff', 'left');
    fitText(c, T('fragCount', n), 150, y + 11, 12, 140, '#d8c8f0', 'left', false);
    SLOTS.forEach(function (sl, ci) {
      var b = gearCell(ri, ci), st = partStars(g.id, sl), sel = game.gearSel.set === g.id && game.gearSel.slot === sl, worn = SAVE.equip[sl] === g.id && st;
      c.fillStyle = st ? 'rgba(60,45,100,.95)' : 'rgba(35,25,55,.9)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill();
      if (worn) { c.strokeStyle = '#7aff9a'; c.lineWidth = 3; rr(c, b.x, b.y, b.w, b.h, 10); c.stroke(); }
      if (sel) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; rr(c, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 12); c.stroke(); }
      c.globalAlpha = st ? 1 : 0.35; slotIcon(c, sl, b.x + b.w / 2, b.y + 22, 0.9, g.col, g.col2, g.id); c.globalAlpha = 1;
      if (st) for (var k = 0; k < 5; k++) uiStar(c, b.x + 12 + k * 11, b.y + b.h - 8, 4.5, k < st);
      else { var kk = Math.min(1, n / CRAFT); c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, b.x + 8, b.y + b.h - 12, b.w - 16, 6, 3); c.fill(); if (kk > 0) { c.fillStyle = kk >= 1 ? '#7aff9a' : g.col; rr(c, b.x + 8, b.y + b.h - 12, Math.max(6, (b.w - 16) * kk), 6, 3); c.fill(); } }
      UI['gc' + ri + '_' + ci] = b;
    });
  });
  drawWearPanel(c, 610, 84, 326, 196); // you, dressed, with your totals
  // bottom: the selected part
  var S = game.gearSel, g0 = setInfo(S.set), st0 = partStars(S.set, S.slot), have = SAVE.frags[S.set] || 0;
  c.fillStyle = 'rgba(25,14,48,.95)'; rr(c, 610, 292, 326, 236, 16); c.fill();
  slotIcon(c, S.slot, 650, 330, 1.4, g0.col, g0.col2, S.set);
  fitText(c, T('set_' + S.set) + ' · ' + T('slot_' + S.slot), 690, 320, 17, 236, '#fff', 'left');
  fitText(c, T('dropsFrom_' + S.set), 690, 341, 12, 236, '#d8c8f0', 'left', false);
  drawDiff(c, 626, 366, 296, 13, 17, 3);
  fitText(c, '2/4: ' + T('bonus2_' + S.set), 626, 438, 12, 300, '#9fe7ff', 'left', false);
  fitText(c, '4/4: ' + T('bonus4_' + S.set), 626, 455, 12, 300, '#9fe7ff', 'left', false);
  UI.gearAct = { x: 626, y: 469, w: 170, h: 48 }; UI.gearWear = { x: 806, y: 469, w: 116, h: 48 };
  if (!st0) { var can = have >= CRAFT; drawButton(c, UI.gearAct, can ? '#3fa36b' : '#4a4060', can ? '#227a3a' : '#2c2540', T('craft', have, CRAFT), 16); }
  else if (st0 < 5) { var cost = upCost(st0), can2 = have >= cost.frags && SAVE.coins >= cost.coins; drawButton(c, UI.gearAct, can2 ? '#ff7a3a' : '#4a4060', can2 ? '#a8401a' : '#2c2540', T('upgrade', cost.frags, cost.coins), 14); }
  else drawButton(c, UI.gearAct, '#4a4060', '#2c2540', T('maxed'), 16);
  if (st0) drawButton(c, UI.gearWear, SAVE.equip[S.slot] === S.set ? '#5a4a8a' : '#4a8ef0', SAVE.equip[S.slot] === S.set ? '#2c2050' : '#25549c', SAVE.equip[S.slot] === S.set ? T('takeOff') : T('wear'), 16);
}
function gearClick(p) {
  if (tabClick(p)) return; if (game.gearTab === 'arms') { armsClick(p); return; } if (game.gearTab === 'shop') { shopClick(p); return; }
  if (inside(UI.gearBack, p)) { closeGear(); return; }
  for (var r = 0; r < GEAR_SETS.length; r++) for (var ci = 0; ci < SLOTS.length; ci++) { var b = UI['gc' + r + '_' + ci]; if (b && inside(b, p)) { game.gearSel = { set: GEAR_SETS[r].id, slot: SLOTS[ci] }; sfx2('ui'); return; } }
  var S = game.gearSel, st0 = partStars(S.set, S.slot);
  if (UI.gearAct && inside(UI.gearAct, p)) { if (!st0 ? craftPart(S.set, S.slot) : upgradePart(S.set, S.slot)) { sfx2('unlock'); } else sfx2('no'); return; }
  if (st0 && UI.gearWear && inside(UI.gearWear, p)) { SAVE.equip[S.slot] = SAVE.equip[S.slot] === S.set ? null : S.set; save(); sfx2('pickup'); return; }
}
function gearKey(code) {
  if (code === 'Tab' || code === 'KeyT') { game.gearTab = { gear: 'arms', arms: 'shop', shop: 'gear' }[game.gearTab || 'gear']; sfx2('ui'); return; } if (game.gearTab === 'arms' || game.gearTab === 'shop') { if (code === 'Escape' || code === 'KeyG') closeGear(); return; }
  var S = game.gearSel, r = GEAR_SETS.map(function (g) { return g.id; }).indexOf(S.set), ci = SLOTS.indexOf(S.slot);
  if (code === 'ArrowRight' || code === 'KeyD') ci = Math.min(3, ci + 1); else if (code === 'ArrowLeft' || code === 'KeyA') ci = Math.max(0, ci - 1);
  else if (code === 'ArrowDown' || code === 'KeyS') r = Math.min(GEAR_SETS.length - 1, r + 1); else if (code === 'ArrowUp' || code === 'KeyW') r = Math.max(0, r - 1);
  else if (code === 'Escape' || code === 'KeyG') { closeGear(); return; }
  else if (code === 'Enter' || code === 'Space' || code === 'KeyJ') { var st0 = partStars(S.set, S.slot); if (!st0 ? craftPart(S.set, S.slot) : upgradePart(S.set, S.slot)) sfx2('unlock'); else sfx2('no'); return; }
  else if (code === 'KeyE') { if (partStars(S.set, S.slot)) { SAVE.equip[S.slot] = SAVE.equip[S.slot] === S.set ? null : S.set; save(); sfx2('pickup'); } return; }
  else return;
  game.gearSel = { set: GEAR_SETS[r].id, slot: SLOTS[ci] }; sfx2('ui');
}
function drawPause(c) {
  dim(c, 'rgba(10,5,25,.65)');
  text(c, T('paused'), 480, 200, 56, '#fff');
  drawButton(c, UI.resume, '#4cc96a', '#227a3a', T('resume'), 28);
  drawButton(c, UI.pmenu, '#5a4a8a', '#2c2050', T('menu'), 22);
}

function render() {
  var c = ctx;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#120a26'; c.fillRect(0, 0, cv.width, cv.height);
  if (!bg || bgStage !== game.stage || bgPaint !== sceneImg()) bg = buildBg();
  var sx = 0, sy = 0; if (game.shake > 0) { sx = rnd(-10, 10) * game.shake; sy = rnd(-8, 8) * game.shake; }
  var cam = game.cam;
  c.setTransform(scale * dpr, 0, 0, scale * dpr, (offX + sx * scale) * dpr, (offY + sy * scale) * dpr);
  var VX = port ? VW : W, VY = port ? viewH() : H;
  c.save(); c.beginPath(); c.rect(0, 0, VX, VY); c.clip();
  if (port) drawFarScenery(c, VX, VY);
  c.translate(VX / 2, VY / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  c.drawImage(bg, 0, 0, W, port ? PORT_BH : H);
  drawDynamicStage(c); if (signLv() && game.mode !== 'pvp' && game.mode !== 'demo' && (inFight() || game.state === 'matchEnd')) drawSign(c, 250, 240, 0.95, signLv()); drawMachines(c);
  game.fires.forEach(function (fr) { var a = 1 - fr.t / 2.2; c.fillStyle = 'rgba(255,' + (120 + Math.sin(game.time * 30 + fr.x) * 40 | 0) + ',40,' + a + ')'; c.beginPath(); c.ellipse(fr.x, fr.y - 6, 10, 8 + Math.sin(game.time * 20 + fr.x) * 3, 0, 0, 7); c.fill(); });
  game.props.forEach(function (pr) { drawProp(c, pr); });
  game.items.forEach(function (it) { drawItem(c, it); });
  game.f.forEach(function (f) { drawFighter(c, f); });
  game.projs.forEach(function (q) { drawProj(c, q); }); drawShots(c);
  if (game.stage === 'counter') drawScooter(c);
  game.rings.forEach(function (r) { c.strokeStyle = 'rgba(255,215,94,' + (1 - r.t / 0.35) + ')'; c.lineWidth = 6; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.45, 0, 0, 7); c.stroke(); });
  game.fx.forEach(function (p) { c.globalAlpha = Math.max(0, 1 - p.t / p.life); if (p.coin) coinIcon(c, p.x, p.y, 7); else if (p.star) drawStar(c, p.x, p.y, 5, p.color); else if (p.crumb) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; if (p.crumb === 'noodle') { c.strokeStyle = p.color; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(0, -6, 7, 0); c.stroke(); } else rr(c, -p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.8, 1.5), c.fill(); c.restore(); } else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, 3, 0, 7); c.fill(); } });
  c.globalAlpha = 1;
  game.texts.forEach(function (t) { var k = t.t < 0.1 ? 1 + (0.1 - t.t) * 5 : 1; c.globalAlpha = Math.max(0, 1 - Math.max(0, t.t - 0.6) / 0.3); c.save(); if (port) portText(c, t, k); else { c.translate(t.x, t.y); c.scale(k, k); } c.rotate(-0.08); text(c, t.text, 0, 0, t.size, t.color, 'center', '#2a1030'); c.restore(); });
  c.globalAlpha = 1;
  c.restore();
  if (game.flashT > 0) { c.fillStyle = 'rgba(255,240,180,' + game.flashT + ')'; c.fillRect(0, 0, VX, VY); }
  c.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
  if (port) { renderPortraitUI(c); drawToasts(c); return; }
  drawHud(c); drawHype(c); drawTouch(c); drawBanner(c); drawTutorial(c);
  if (game.state === 'title') drawTitle(c);
  if (game.state === 'lobby') drawLobby(c);
  if (game.state === 'map') drawMap(c);
  if (game.state === 'splash') drawSplash(c);
  if (game.state === 'gear') drawGear(c);
  if (game.state === 'feats') drawFeats(c);
  if (game.state === 'matchEnd') drawMatchEnd(c);
  if (paused) drawPause(c);
  else if (!isTouch && !hasFocus() && inFight()) { dim(c, 'rgba(10,5,25,.6)'); drawButton(c, { x: 300, y: 220, w: 360, h: 80 }, '#ff7a3a', '#a8401a', T('clickToPlay'), 28); }
  drawToasts(c);
  if ((game.mode === 'pvp' || game.mode === 'coop') && game.state === 'fight' && !paused && isTouch && game.mode === 'coop') fitText(c, T('keys2f2'), 470, 526, 14, 460, '#b8ffc8', 'center'); // the on-screen buttons are player 1's
  else if ((game.mode === 'pvp' || game.mode === 'coop') && game.state === 'fight' && !paused) { fitText(c, T('keys2f1'), 16, 526, 14, 470, '#ffc4ba', 'left'); fitText(c, T('keys2f2'), W - 16, 526, 14, 440, game.mode === 'coop' ? '#b8ffc8' : '#b8d2ff', 'right'); }
  if (!isTouch && game.mode !== 'pvp' && game.mode !== 'demo' && game.round === 1 && SAVE.matches < 2 && inFight()) text(c, T('keys1'), 480, 526, 14, 'rgba(255,255,255,.9)', 'center');
}

function stepCam(dt) {
  if (port) { stepCamPortrait(dt); return; }
  var cam = game.cam, tz = 1, tx = W / 2, ty = H / 2;
  if (cam.t > 0) { cam.t -= dt; tz = 1.65; tx = cam.tx; ty = cam.ty; }
  else if (inFight() && game.f.length) {
    var xs = [], ys = [];
    game.f.forEach(function (f) { if (alive(f)) { xs.push(P(f, 0).x); ys.push(P(f, 2).y); ys.push(P(f, 0).y + LEG); } });
    if (xs.length) {
      var x0 = Math.min.apply(null, xs) - 170, x1 = Math.max.apply(null, xs) + 170, y0 = Math.min.apply(null, ys) - 120, y1 = Math.max.apply(null, ys) + 90;
      tz = clamp(Math.min(W / (x1 - x0), H / (y1 - y0)), 1, 1.35); tx = (x0 + x1) / 2; ty = (y0 + y1) / 2;
    }
  }
  var k = Math.min(1, dt * (cam.t > 0 ? 6 : 3));
  cam.z += (tz - cam.z) * k;
  var hw = W / 2 / cam.z, hh = H / 2 / cam.z;
  cam.x += (clamp(tx, hw, W - hw) - cam.x) * k; cam.y += (clamp(ty, hh, H - hh) - cam.y) * k;
  cam.x = clamp(cam.x, hw, W - hw); cam.y = clamp(cam.y, hh, H - hh);
  // hard guarantee: every fighter (head, name tag and feet) stays inside the view, even during a fast jump or launch
  if (inFight() && game.f.length && !(cam.t > 0)) {
    var bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    game.f.forEach(function (f) { if (f.out) return; f.pts.forEach(function (q) { bx0 = Math.min(bx0, q.x - 40); bx1 = Math.max(bx1, q.x + 40); by0 = Math.min(by0, q.y - 95); by1 = Math.max(by1, q.y + 20); }); });
    if (bx1 > bx0) {
      var needZ = Math.min(W / Math.max(1, bx1 - bx0), H / Math.max(1, by1 - by0));
      if (cam.z > needZ) cam.z = Math.max(1, needZ);
      hw = W / 2 / cam.z; hh = H / 2 / cam.z;
      if (by0 < cam.y - hh) cam.y = by0 + hh; if (by1 > cam.y + hh) cam.y = by1 - hh;
      if (bx0 < cam.x - hw) cam.x = bx0 + hw; if (bx1 > cam.x + hw) cam.x = bx1 - hw;
      cam.x = clamp(cam.x, hw, W - hw); cam.y = clamp(cam.y, hh, H - hh);
    }
  }
}
// ───────────── how growth looks: worn parts glow with their stars, full sets have their own aura, levelled weapons shine ─────────────
function glow(c, x, y, r, col, a) { var g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha *= a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
function twinkle(c, x, y, seed, col) { var k = (game.time * 0.9 + seed) % 1; if (k < 0.5) drawStar(c, x, y, 2 + Math.sin(k * 6.28) * 6, col || '#fff8d0'); }
// 1–2 stars: plain · 3–4: glows in the set's colour · 5: golden glow and sparkle
function partShine(c, x, y, r, stars, g, seed) { if (stars < 3) return; glow(c, x, y, r * (stars >= 5 ? 1.7 : 1.4), stars >= 5 ? '#ffcf4a' : g.col, stars >= 5 ? 0.85 + Math.sin(game.time * 5 + seed) * 0.15 : 0.7); if (stars >= 5) { twinkle(c, x + r * 0.5, y - r * 0.5, seed); twinkle(c, x - r * 0.6, y + r * 0.2, seed + 0.45); } }
function fullSet(f) { if (f.sets) for (var k in f.sets) if (f.sets[k] >= 4) return k; return null; }
// aura of a complete set, drawn behind the fighter; particles are a pure function of time, so nothing to store
function drawSetAura(c, f) {
  var id = fullSet(f); if (!id || f.out) return;
  var g = setInfo(id), pel = P(f, 0), ch = P(f, 1), t = game.time, foot = pel.y + LEG;
  glow(c, ch.x, ch.y + 12, 72, g.col, id === 'king' ? 0.75 : 0.5);
  c.save(); c.strokeStyle = g.col; c.globalAlpha *= 0.85; c.lineWidth = 4; c.beginPath(); c.ellipse(pel.x, foot + 2, 40, 11, 0, 0, 7); c.stroke(); c.strokeStyle = g.col2; c.lineWidth = 2; c.setLineDash([10, 9]); c.lineDashOffset = -t * 40; c.beginPath(); c.ellipse(pel.x, foot + 2, 47, 14, 0, 0, 7); c.stroke(); c.restore();
  for (var i = 0; i < 11; i++) {
    var k = (t * (0.45 + (i % 4) * 0.1) + i * 0.37) % 1, a = i * 2.4 + t * 0.8, x = pel.x + Math.sin(a) * (30 + (i % 3) * 8), y = foot - k * 125, al = Math.sin(k * Math.PI);
    c.save(); c.globalAlpha *= al; c.translate(x, y);
    if (id === 'bbq') { c.fillStyle = i % 2 ? '#ffb13b' : '#ff5a2a'; c.beginPath(); c.moveTo(0, -11); c.quadraticCurveTo(8, 1, 0, 7); c.quadraticCurveTo(-8, 1, 0, -11); c.fill(); }
    else if (id === 'sweet') { c.fillStyle = i % 2 ? 'rgba(255,170,220,.75)' : '#4a2a3a'; c.beginPath(); c.arc(0, 0, 5 + i % 3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-2, -2, 1.7, 0, 7); c.fill(); }
    else if (id === 'sea') { c.rotate(t + i); c.strokeStyle = '#d8f4ff'; c.lineWidth = 2; for (var s = 0; s < 3; s++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-7, 0); c.lineTo(7, 0); c.stroke(); } }
    else if (id === 'lion') { c.rotate(Math.sin(t * 3 + i) * 1.4); c.fillStyle = i % 2 ? '#ffd75e' : '#e8332c'; c.fillRect(-3, -8, 6, 15); }
    else if (id === 'porter') { c.fillStyle = i % 2 ? '#f2c230' : '#9aa6b4'; c.rotate(0.6); c.fillRect(-6, -3, 12, 6); }
    else { drawStar(c, 0, 0, 7, i % 2 ? '#ffd75e' : '#fff8d0'); }
    c.restore();
  }
  if (id === 'king') { c.save(); c.translate(ch.x, ch.y + 4); c.rotate(t * 0.5); c.globalAlpha *= 0.28; for (var q = 0; q < 10; q++) { c.rotate(Math.PI / 5); c.fillStyle = '#ffd75e'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -88); c.lineTo(7, -88); c.fill(); } c.restore(); }
}
function trailRGB(f) { var id = fullSet(f), wl = (f.wl || {})[f.weapon] || 0; return id ? { bbq: '255,120,50', sweet: '255,150,215', sea: '140,220,255', lion: '255,70,50', porter: '242,200,60', king: '255,210,80' }[id] : wl >= 5 ? '255,210,80' : wl >= 3 ? '150,215,255' : '255,255,255'; }
// a levelled weapon: 1–2 a light edge, 3–4 blue shine, 5 gold with sparkles (drawn in the weapon's own space, handle at 0,0)
function drawLevelWeapon(c, id, lv) {
  if (lv) { var L = WEAPON_ART_LEN[id] || 40, mx = L * 0.45, im = img('w-' + id), col = lv >= 5 ? '#ffd23a' : lv >= 3 ? '#6fd0ff' : '#ffffff'; glow(c, mx, 0, L * 0.62, col, lv >= 5 ? 0.8 : lv >= 3 ? 0.6 : 0.28);
    if (im) { var sil = silhouette('w-' + id, im, col), h = im.height * L / im.width, o = lv >= 3 ? 2.4 : 1.4; [[o, 0], [-o, 0], [0, o], [0, -o]].forEach(function (d) { c.drawImage(sil, -8 + d[0], -h / 2 + d[1], L, h); }); } }
  drawWeaponShape(c, id);
  if (lv >= 5) { twinkle(c, L * 0.8, -8, 0.1); twinkle(c, L * 0.35, 8, 0.55); }
}
// a vendor standing still in what you wear, for the menus
function dollWith(equip, wl) { var keep = SAVE.equip; SAVE.equip = equip || keep; var f = makeFighter(0, 480, 1, SAVE.ch, 'p1', { team: 0 }); f.menu = true; applyGear(f); SAVE.equip = keep; f.doll = true; f.ground = true; f.weapon = wl ? wl : 'fist'; return f; }
function drawDoll(c, f, x, y, s) {
  var pel = P(f, 0), b = Math.sin(game.time * 2.2) * 1.2, x0 = pel.x, y0 = pel.y; c.save(); c.translate(x, y); c.scale(s, s); c.translate(-x0, -(y0 + LEG)); [1, 2, 3, 4, 5, 6].forEach(function (i) { P(f, i).y += b; }); f.shade = true; drawFighter(c, f); c.restore();
}
// your totals as [label, number, text]; the same list is used for "now" and "after"
function totals(f) { return [['statHp', f.maxHp, '' + f.maxHp], ['gvDmg', f.dmgMul, '+' + Math.round((f.dmgMul - 1) * 100) + '%'], ['gvTake', -f.hurtMul, '-' + Math.round((1 - f.hurtMul) * 100) + '%'], ['gvKb', -f.kbTaken, '-' + Math.round((1 - f.kbTaken) * 100) + '%'], ['gvSpd', f.spdMul, '+' + Math.round((f.spdMul - 1) * 100) + '%'], ['gvFall', -f.fallMul, '-' + Math.round(FALL_DMG * f.fallMul)], ['gvMeter', f.meterMul, '+' + Math.round((f.meterMul - 1) * 100) + '%']]; }
// what changes if you make / wear / upgrade the selected part: only the rows that differ
function partDiff(set, slot) {
  gearInit(); var key = set + ':' + slot, st = partStars(set, slot), worn = SAVE.equip[slot] === set && st, eq = {}, had = SAVE.parts[key]; for (var k in SAVE.equip) eq[k] = SAVE.equip[k]; if (worn && st >= 5) return { rows: [], max: true };
  var a = dollWith(), next = worn ? st + 1 : Math.max(1, st); eq[slot] = set; SAVE.parts[key] = next; var b = dollWith(eq); if (had) SAVE.parts[key] = had; else delete SAVE.parts[key];
  var A = totals(a), B = totals(b), rows = []; A.forEach(function (r, i) { if (r[2] !== B[i][2]) rows.push([T(r[0]), r[2], B[i][2], B[i][1] > r[1]]); });
  for (var g in b.sets) if (b.sets[g] >= 2 && ((a.sets[g] || 0) < 2 || (b.sets[g] >= 4 && a.sets[g] < 4))) rows.unshift([T('set_' + g), '', b.sets[g] + '/4 ✓', true]);
  return { rows: rows, act: worn ? 'upTo' : st ? 'ifWorn' : 'ifMade' };
}
function drawDiff(c, x, y, w, fs, step, max) {
  var S = game.gearSel, key = [S.set, S.slot, SAVE.coins, SAVE.ch, JSON.stringify(SAVE.equip), JSON.stringify(SAVE.parts)].join(); if (game.diffKey !== key) { game.diffKey = key; game.diff = partDiff(S.set, S.slot); }
  var d = game.diff; fitText(c, d.max ? T('partMax') : T(d.act), x, y, fs, w, '#ffd75e', 'left', false);
  d.rows.slice(0, max).forEach(function (r, i) { var yy = y + (i + 1) * step; fitText(c, r[0], x, yy, fs, w * 0.42, '#d8c8f0', 'left', false); fitText(c, (r[1] ? r[1] + ' → ' : '') + r[2], x + w * 0.44, yy, fs + 1, w * 0.56, r[3] ? '#7aff9a' : '#ff9a8a', 'left', false); });
}
function drawWearPanel(c, x, y, w, h) {
  var key = [SAVE.ch, JSON.stringify(SAVE.equip), JSON.stringify(SAVE.parts), JSON.stringify(SAVE.mastery), JSON.stringify(SAVE.badges)].join(); if (game.dollKey !== key) { game.dollKey = key; game.doll = dollWith(); }
  var f = game.doll, dw = port ? 150 : 130, s = (h - 26) / 128, id = fullSet(f), tx = x + dw, tw = w - dw - 12, cols = port ? 2 : 1, step = port ? 20 : 16.5, fs = port ? 15 : 13;
  c.fillStyle = 'rgba(25,14,48,.95)'; rr(c, x, y, w, h, 16); c.fill(); if (id) { c.strokeStyle = setInfo(id).col; c.lineWidth = 3; c.stroke(); }
  c.save(); rr(c, x, y, dw + 6, h, 16); c.clip(); drawDoll(c, f, x + dw / 2, y + h - 14, s); c.restore();
  totals(f).forEach(function (r, i) { var cx = tx + (i % cols) * tw / cols, yy = y + 17 + ((i / cols) | 0) * step, cw = tw / cols; fitText(c, T(r[0]), cx, yy, fs, cw * 0.56, '#d8c8f0', 'left', false); fitText(c, r[2], cx + cw * 0.6, yy, fs + 1, cw * 0.38, '#fff', 'left', false); });
  var y2 = y + 17 + Math.ceil(7 / cols) * step + (port ? 2 : 0), any = 0; GEAR_SETS.forEach(function (g) { var n = setCount(g.id); if (n < 2 || any >= 2) return; any++; fitText(c, T('set_' + g.id) + ' ' + n + '/4' + (n >= 4 ? ' ★' : ''), tx, y2, fs + 1, tw, '#7aff9a', 'left', false); y2 += step - 1; if (any === 1) { fitText(c, T('bonus2_' + g.id) + (n >= 4 ? ' · ' + T('bonus4_' + g.id) : ''), tx, y2, fs - 1, tw, '#c8ffd8', 'left', false); y2 += step - 1; } });
  if (!any) fitText(c, T('noSetBonus'), tx, y2, fs, tw, '#9fe7ff', 'left', false);
}
function gearTabs(c, m, y, w, h) { // the three growth pages share one header
  var now = game.state === 'feats' ? 'feats' : game.gearTab || 'gear'; if (port) m += 4;
  w = port ? 75 : 95; if (port) m -= 7; ['gear', 'arms', 'shop', 'feats'].forEach(function (id, i) { var b = UI['gtab' + i] = { x: m - (4 * w + 18) / 2 + i * (w + 6), y: y, w: w, h: h }, on = now === id, f = growInfo(id); c.fillStyle = on ? '#ff7a3a' : 'rgba(90,74,138,.9)'; rr(c, b.x, b.y, b.w, b.h, 14); c.fill(); if (on) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; c.stroke(); } fitText(c, T('grow_' + id), b.x + b.w / 2, b.y + b.h / 2 + 1, port ? 19 : 18, b.w - 12, '#fff', 'center'); if (f.n && !on) redDot(c, b.x + b.w - 6, b.y + 5, f.n); });
}
function drawArms(c) {
  gearInit(); dim(c, 'rgba(10,5,25,.9)'); var t = port ? insT : 0, m = (port ? VW : W) / 2, cols = port ? 2 : 4, cw = port ? 254 : 224, top = t + (port ? 80 : 78), chh = port ? Math.min(236, (VH - insB - top - 10) / 4) : 222;
  UI.gearBack = port ? { x: 12, y: t + 12, w: 92, h: 52 } : { x: 24, y: 18, w: 110, h: 44 }; drawButton(c, UI.gearBack, '#5a4a8a', '#2c2050', T('back'), port ? 20 : 18); gearTabs(c, m, port ? t + 14 : 18, port ? 93 : 118, port ? 48 : 44);
  var cx = port ? VW - 98 : 808; coinIcon(c, cx, t + (port ? 38 : 40), 12); fitText(c, String(SAVE.coins), cx + 18, t + (port ? 39 : 41), 20, 76, '#fff', 'left');
  WL_ORDER.forEach(function (id, i) {
    var x = m - cols * cw / 2 + (i % cols) * cw + 5, y = top + ((i / cols) | 0) * chh, w = cw - 10, h = chh - 8, l = weaponLv(id), ok = has('weapon', id), im = h - 128, scl = Math.min(1.9, im / 34);
    c.fillStyle = l >= 5 ? 'rgba(110,80,16,.96)' : l >= 3 ? 'rgba(34,62,100,.96)' : 'rgba(35,25,55,.96)'; rr(c, x, y, w, h, 14); c.fill(); if (l >= 5) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; c.stroke(); }
    c.save(); c.globalAlpha = ok ? 1 : 0.3; c.translate(x + w / 2, y + im / 2 + 8); c.rotate(-0.35); c.scale(scl, scl); c.translate(-(WEAPON_ART_LEN[id] || 40) / 2 + 8, 0); drawLevelWeapon(c, id, l); c.restore();
    var yy = y + im + 12; fitText(c, T('w_' + id), x + 12, yy, 17, w * 0.45, '#fff', 'left'); for (var k = 0; k < 5; k++) uiStar(c, x + w - 82 + k * 17, yy, 7, k < l);
    var d0 = Math.round(WL_DMG * l * 100), d1 = Math.round(WL_DMG * (l + 1) * 100), u0 = weaponDur(id, l), u1 = weaponDur(id, l + 1);
    [[T('gvDmg'), '+' + d0 + '%', '+' + d1 + '%'], [T('armUse'), u0, u1]].forEach(function (r, n) { var y3 = yy + 21 + n * 18; fitText(c, r[0], x + 12, y3, 14, w * 0.4, '#d8c8f0', 'left', false); fitText(c, r[1] + (l < 5 ? ' → ' + r[2] : ''), x + w * 0.46, y3, 15, w * 0.5, l < 5 ? '#7aff9a' : '#fff', 'left', false); });
    var b = UI['arm' + i] = { x: x + 10, y: y + h - 50, w: w - 20, h: 40 }, can = ok && l < 5 && SAVE.coins >= WL_COST[l];
    if (!ok) { drawTrophy(c, b.x + b.w / 2 - 16, b.y + 22, 0.9); text(c, String(WEAPONS[id].unlock), b.x + b.w / 2 + 14, b.y + 22, 18, '#ffd75e', 'center'); }
    else drawButton(c, b, can ? '#ff7a3a' : '#4a4060', can ? '#a8401a' : '#2c2540', l >= 5 ? T('maxed') : T('armUp', WL_COST[l]), 17);
  });
  if (!port) { fitText(c, T('armsTip'), m + 1.5 * cw, top + 1.35 * chh, 15, cw - 24, '#9fe7ff', 'center', false); fitText(c, T('armsTip2'), m + 1.5 * cw, top + 1.35 * chh + 24, 14, cw - 24, '#d8c8f0', 'center', false); }
}
function armsClick(p) {
  if (inside(UI.gearBack, p)) { closeGear(); return true; }
  for (var i = 0; i < WL_ORDER.length; i++) if (UI['arm' + i] && inside(UI['arm' + i], p)) { sfx2(upgradeWeapon(WL_ORDER[i]) ? 'unlock' : 'no'); return true; }
  return true;
}
function tabClick(p) { for (var i = 0; i < 4; i++) if (UI['gtab' + i] && inside(UI['gtab' + i], p)) { growOpen(['gear', 'arms', 'shop', 'feats'][i], game.gearFrom); return true; } return false; }
function drawPerks(c, x, y, w) { // 124 tall
  c.fillStyle = 'rgba(25,14,48,.95)'; rr(c, x, y, w, 122, 16); c.fill(); var n = badgeStars(); uiStar(c, x + 20, y + 17, 9, true); fitText(c, T('perkHead', n), x + 36, y + 18, 15, w - 48, '#ffd75e', 'left');
  PERKS.forEach(function (q, i) { var yy = y + 42 + i * 21, on = n >= q.at; fitText(c, (on ? '✓ ' : '') + q.at + '★', x + 14, yy, 14, 52, on ? '#7aff9a' : '#a89ac8', 'left', false); fitText(c, T('perk_' + q.id), x + 68, yy, 14, w - 78, on ? '#fff' : 'rgba(255,255,255,.6)', 'left', false); });
}

// ───────────── shop: where coins keep being useful ─────────────
// 1) snacks: eaten automatically before each fight while switched on, paid per fight · 2) the stall sign: no last level
// 3) fragments for coins (dearer with every buy, cheap again tomorrow) and spare fragments of finished sets back into coins
var SNACKS = [{ id: 'noodle', ic: 'prop-bowl', cost: 25, col: '#7ae08a' }, { id: 'tea', ic: 'prop-cup', cost: 30, col: '#ffb0e0' }, { id: 'spicy', ic: 'w-chili', cost: 40, col: '#ff6a4a' }];
var SIGN = { base: 150, step: 25, hpTo: 30, dmg: 0.002 }, FRAG_PACK = 3, SPARE_COINS = 5;
function snackOn(id) { return !!(SAVE.snack || {})[id]; }
function eatSnacks() { gearInit(); var ate = {}; if (game.mode === 'demo' || game.mode === 'pvp' || game.tutNext) return ate; SNACKS.forEach(function (q) { if (snackOn(q.id) && SAVE.coins >= q.cost) { SAVE.coins -= q.cost; ate[q.id] = 1; } }); if (Object.keys(ate).length) save(); return ate; }
function signLv() { return SAVE.sign || 0; }
function signCost(l) { return SIGN.base + SIGN.step * l; }
function buySign() { gearInit(); var c = signCost(signLv()); if (SAVE.coins < c) return false; SAVE.coins -= c; SAVE.sign = signLv() + 1; save(); return true; }
function signBonus(l) { return { hp: Math.min(l, SIGN.hpTo), dmg: SIGN.dmg * Math.max(0, l - SIGN.hpTo) }; }
function setDone(id) { return SLOTS.every(function (sl) { return partStars(id, sl) >= 5; }); }
function setNeeds(id) { var n = 0; SLOTS.forEach(function (sl) { var st = partStars(id, sl); if (!st) { n += CRAFT; st = 1; } for (; st < 5; st++) n += upCost(st).frags; }); return Math.max(0, n - ((SAVE.frags || {})[id] || 0)); }
function fragBuys(id) { var f = SAVE.fragDay; return f && f.day === todayKey() ? f[id] || 0 : 0; }
function fragPrice(id) { return (id === 'king' ? 200 : 60) * (1 + fragBuys(id) * 0.5); }
function fragCountOf(id) { return id === 'king' ? 1 : FRAG_PACK; }
function buyFrag(id) { gearInit(); var c = Math.round(fragPrice(id)); if (!setNeeds(id) || SAVE.coins < c) return false; var n = fragBuys(id); if (!SAVE.fragDay || SAVE.fragDay.day !== todayKey()) SAVE.fragDay = { day: todayKey() }; SAVE.fragDay[id] = n + 1; SAVE.coins -= c; SAVE.frags[id] = (SAVE.frags[id] || 0) + fragCountOf(id); save(); return true; }
function spareFrags() { var n = 0; GEAR_SETS.forEach(function (g) { if (setDone(g.id)) n += (SAVE.frags || {})[g.id] || 0; }); return n; }
function sellSpare() { var n = spareFrags(); if (!n) return false; gearInit(); GEAR_SETS.forEach(function (g) { if (setDone(g.id)) SAVE.frags[g.id] = 0; }); SAVE.coins += n * SPARE_COINS; save(); return true; }
var SIGN_COL = [['#6b4426', '#e0a564', '#fff2dc'], ['#1d4a63', '#5ac8ff', '#e8fbff'], ['#5a2670', '#d99aff', '#fbeaff'], ['#7a1f1a', '#ff7a5a', '#ffe9d8'], ['#6a4a08', '#ffd23a', '#fff8d0']];
function drawSign(c, x, y, s, l) { // wood → blue neon → violet → red → gold, a new look every 10 levels
  var t = Math.min(4, Math.floor(l / 10)), q = SIGN_COL[t]; c.save(); c.translate(x, y); c.scale(s, s); if (t) glow(c, 0, 0, 92, q[1], 0.35 + Math.sin(game.time * 4) * 0.08);
  c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-50, -44); c.lineTo(-50, -24); c.moveTo(50, -44); c.lineTo(50, -24); c.stroke(); c.fillStyle = q[0]; rr(c, -72, -26, 144, 52, 10); c.fill(); c.strokeStyle = q[1]; c.lineWidth = 4; c.stroke();
  fitText(c, T('c_' + SAVE.ch) + T('signOf'), 0, -7, 20, 128, q[2], 'center', 'rgba(20,10,30,.6)'); fitText(c, 'Lv ' + l, 0, 14, 14, 120, q[1], 'center', false);
  if (t) for (var i = 0; i < 14; i++) { var on = (i + Math.floor(game.time * 5)) % 3 === 0; c.fillStyle = on ? '#fff8d0' : q[1]; c.beginPath(); c.arc(-66 + (i % 7) * 22, i < 7 ? -30 : 30, 3, 0, 7); c.fill(); } if (t >= 4) { drawStar(c, -72, -26, 11, '#ffd75e'); drawStar(c, 72, -26, 11, '#ffd75e'); } c.restore();
}
function card(c, x, y, w, h, on) { c.fillStyle = 'rgba(25,14,48,.96)'; rr(c, x, y, w, h, 16); c.fill(); c.strokeStyle = on || 'rgba(255,255,255,.14)'; c.lineWidth = on ? 3 : 2; c.stroke(); }
function drawShop(c) {
  gearInit(); dim(c, 'rgba(10,5,25,.9)'); var t = port ? insT : 0, m = (port ? VW : W) / 2, fs = port ? 16 : 14;
  UI.gearBack = port ? { x: 12, y: t + 12, w: 92, h: 52 } : { x: 24, y: 18, w: 110, h: 44 }; drawButton(c, UI.gearBack, '#5a4a8a', '#2c2050', T('back'), port ? 20 : 18); gearTabs(c, m, port ? t + 14 : 18, port ? 93 : 118, port ? 48 : 44); drawCoinsTop(c, t);
  // snacks
  var X = port ? m - 258 : 30, Y = t + (port ? 82 : 80), sw = port ? 172 : 290, sh = port ? 218 : 138;
  fitText(c, T('shopSnack'), X + 4, Y + 10, port ? 19 : 17, 500, '#ffd75e', 'left'); Y += 26;
  SNACKS.forEach(function (q, i) {
    var x = port ? X + i * sw : X, y = port ? Y : Y + i * (sh + 6), w = port ? sw - 6 : sw, h = sh, on = snackOn(q.id), poor = SAVE.coins < q.cost; card(c, x, y, w, h, on ? q.col : null);
    var ix = port ? x + w / 2 : x + 46, iy = port ? y + 44 : y + 42; glow(c, ix, iy, 40, q.col, on ? 0.7 : 0.25); badgeIcon(c, q.ic, ix, iy, 62);
    if (port) { fitText(c, T('sn_' + q.id), ix, y + 90, 19, w - 12, '#fff', 'center'); fitText(c, T('snd_' + q.id), ix, y + 114, 15, w - 12, '#7aff9a', 'center', false); fitText(c, T('perFight', q.cost), ix, y + 138, 15, w - 12, poor ? '#ff9a8a' : '#ffd75e', 'center', false); }
    else { fitText(c, T('sn_' + q.id), x + 92, y + 22, 18, w - 100, '#fff', 'left'); fitText(c, T('snd_' + q.id), x + 92, y + 44, 14, w - 100, '#7aff9a', 'left', false); fitText(c, T('perFight', q.cost), x + 92, y + 64, 14, w - 100, poor ? '#ff9a8a' : '#ffd75e', 'left', false); }
    var b = UI['snack' + i] = port ? { x: x + 8, y: y + h - 58, w: w - 16, h: 46 } : { x: x + 12, y: y + h - 52, w: w - 24, h: 40 }; drawButton(c, b, on ? '#3fa36b' : '#5a4a8a', on ? '#227a3a' : '#2c2050', on ? T('snOn') : T('snOff'), port ? 18 : 17);
  });
  // stall sign
  var l = signLv(), now = signBonus(l), nx = signBonus(l + 1), gx = port ? m - 258 : 332, gy = port ? Y + sh + 14 : 80, gw = port ? 510 : 290, gh = port ? 188 : 446, cost = signCost(l), can = SAVE.coins >= cost;
  card(c, gx, gy, gw, gh, l >= 10 ? SIGN_COL[Math.min(4, Math.floor(l / 10))][1] : null); fitText(c, T('shopSign'), gx + 16, gy + 22, port ? 19 : 17, gw - 30, '#ffd75e', 'left');
  if (port) drawSign(c, gx + 124, gy + 104, 1.35, l); else drawSign(c, gx + gw / 2, gy + 142, 1.6, l);
  var lx = port ? gx + 246 : gx + 20, ly = port ? gy + 48 : gy + 236, lw = port ? 250 : gw - 40, st = port ? 22 : 25; [[T('statHp'), '+' + now.hp, '+' + nx.hp], [T('gvDmg'), '+' + (now.dmg * 100).toFixed(1) + '%', '+' + (nx.dmg * 100).toFixed(1) + '%']].forEach(function (r, i) { var chg = r[1] !== r[2]; fitText(c, r[0], lx, ly + i * st, fs, lw * 0.35, '#d8c8f0', 'left', false); fitText(c, r[1] + (chg ? ' → ' + r[2] : ''), lx + lw * 0.38, ly + i * st, fs + 1, lw * 0.6, chg ? '#7aff9a' : '#fff', 'left', false); });
  fitText(c, T('signNext', 10 - l % 10), lx, ly + 2 * st + 2, fs - 1, lw, '#9fe7ff', 'left', false); if (!port) fitText(c, T('signTip'), lx, ly + 3 * st + 2, fs - 1, lw, '#d8c8f0', 'left', false);
  UI.signBtn = port ? { x: lx, y: gy + gh - 64, w: 248, h: 50 } : { x: gx + 16, y: gy + gh - 68, w: gw - 32, h: 50 }; drawButton(c, UI.signBtn, can ? '#ff7a3a' : '#4a4060', can ? '#a8401a' : '#2c2540', T('armUp', cost), 19);
  // fragments
  var fx = port ? m - 258 : 634, fy = port ? gy + gh + 12 : 80, fw = port ? 510 : 296, cols = port ? 2 : 1, rh = port ? 52 : 53, cw = fw / cols; card(c, fx, fy, fw, port ? 252 : 446, null); fitText(c, T('shopFrag'), fx + 16, fy + 21, port ? 19 : 17, fw - 30, '#ffd75e', 'left');
  GEAR_SETS.forEach(function (g, i) {
    var x = fx + (i % cols) * cw + 12, y = fy + 40 + ((i / cols) | 0) * rh, w = cw - 20, need = setNeeds(g.id), price = Math.round(fragPrice(g.id)), ok = need && SAVE.coins >= price, b = UI['fragBuy' + i] = { x: x + w - 104, y: y + 2, w: 104, h: 40 };
    fragIcon(c, x + 14, y + 22, 13, g.id); fitText(c, T('set_' + g.id), x + 34, y + 13, 14, w - 144, g.legend ? '#ffd75e' : '#fff', 'left', false); fitText(c, need ? T('fragNeed', need) : T('fragFull'), x + 34, y + 32, 13, w - 144, need ? '#d8c8f0' : '#7aff9a', 'left', false);
    if (need) { drawButton(c, b, ok ? '#4a8ef0' : '#4a4060', ok ? '#25549c' : '#2c2540', '', 15); fitText(c, '+' + fragCountOf(g.id), b.x + 10, b.y + 21, 16, 26, '#fff', 'left'); coinIcon(c, b.x + 46, b.y + 20, 8); fitText(c, String(price), b.x + 58, b.y + 21, 16, 42, '#ffd75e', 'left'); } else drawStar(c, b.x + 80, b.y + 20, 11, '#ffd75e');
  });
  var sp = spareFrags(); UI.spareBtn = { x: fx + 14, y: fy + (port ? 200 : 392), w: fw - 28, h: port ? 42 : 40 }; drawButton(c, UI.spareBtn, sp ? '#3fa36b' : '#3a3054', sp ? '#227a3a' : '#241c3c', sp ? T('spare', sp, sp * SPARE_COINS) : T('spareNone'), 15); if (!port) fitText(c, T('fragTip'), fx + 14, fy + 374, 12, fw - 28, '#a89ac8', 'left', false);
}
function drawCoinsTop(c, t) { var cx = port ? VW - 98 : 808; coinIcon(c, cx, t + (port ? 38 : 40), 12); fitText(c, String(SAVE.coins), cx + 18, t + (port ? 39 : 41), 20, port ? 76 : 120, '#fff', 'left'); }
function shopClick(p) {
  if (inside(UI.gearBack, p)) { closeGear(); return; } var i;
  for (i = 0; i < SNACKS.length; i++) if (UI['snack' + i] && inside(UI['snack' + i], p)) { SAVE.snack = SAVE.snack || {}; SAVE.snack[SNACKS[i].id] = snackOn(SNACKS[i].id) ? 0 : 1; save(); sfx2('pickup'); return; }
  if (UI.signBtn && inside(UI.signBtn, p)) { sfx2(buySign() ? 'unlock' : 'no'); return; }
  for (i = 0; i < GEAR_SETS.length; i++) if (UI['fragBuy' + i] && inside(UI['fragBuy' + i], p)) { sfx2(buyFrag(GEAR_SETS[i].id) ? 'pickup' : 'no'); return; }
  if (UI.spareBtn && inside(UI.spareBtn, p)) sfx2(sellSpare() ? 'unlock' : 'no');
}
function drawAte(c, x, y, s) { var n = 0; SNACKS.forEach(function (q) { if ((game.ate || {})[q.id]) { c.fillStyle = 'rgba(15,8,35,.8)'; c.beginPath(); c.arc(x + n * s * 1.25, y, s * 0.56, 0, 7); c.fill(); badgeIcon(c, q.ic, x + n * s * 1.25, y, s * 0.85); n++; } }); }

// ───────────── badges, mastery perks (second super, victory move) ─────────────
var SUP2 = { hero: 'scooter', dad: 'quake', mei: 'soup', ace: 'boomer', kiddo: 'pearls' }, LV_SUP2 = 4, LV_FAST = 5, LV_VIC = 7, LV_GOLD = 10;
function sup2On(id) { return masteryLevel(id) >= LV_SUP2 && !!(SAVE.sup2 || {})[id]; }
function superType(f) { return f.sup2 || f.ch.sup; }
// Counters for the badges. Only your own fighter in solo and co-op fights counts, never the demo or Versus.
function count(k, n) { if (game.mode === 'demo' || game.mode === 'pvp') return; SAVE.stat = SAVE.stat || {}; SAVE.stat[k] = (SAVE.stat[k] || 0) + (n || 1); }
function countParts(min) { var n = 0; for (var k in (SAVE.parts || {})) if (SAVE.parts[k] >= min) n++; return n; }
var BADGES = [
  { id: 'wins', ic: 'ui-trophy', at: [10, 50, 200], n: function () { return Math.max(SAVE.wins || 0, (SAVE.stat || {}).wins || 0); } },
  { id: 'combo', ic: 'mc-lanternrow', at: [5, 50, 200] }, { id: 'machine', ic: 'mc-fryer', at: [30, 200, 800] },
  { id: 'toss', ic: 'w-fish', at: [20, 100, 400] }, { id: 'super', ic: 'w-wok', at: [10, 60, 250] }, { id: 'ringout', ic: 'prop-stool', at: [10, 60, 250] },
  { id: 'stars', ic: 'ui-star', at: [30, 150, 360], n: function () { var n = 0; STREETS.forEach(function (s) { SP(s.id).stars.forEach(function (v) { n += v || 0; }); }); return n; } },
  { id: 'street', ic: 'ui-crown', at: [1, 2, 4], n: function () { return STREETS.filter(function (s) { return SP(s.id).at >= s.lv.length; }).length; } },
  { id: 'gear', ic: 'gear-bbq-hat', at: [4, 12, 24], n: function () { return countParts(1); } }, { id: 'five', ic: 'gear-king-hat', at: [1, 6, 24], n: function () { return countParts(5); } },
  { id: 'daily', ic: 'ui-chest', at: [3, 15, 60] }, { id: 'clean', ic: 'ui-check', at: [10, 50, 150] },
];
var BADGE_COINS = [50, 150, 400], TOASTS = [];
function badgeN(b) { return b.n ? b.n() : (SAVE.stat || {})[b.id] || 0; }
function badgeTier(b) { var n = badgeN(b), t = 0; while (t < 3 && n >= b.at[t]) t++; return t; }
// pays every tier once; gold also gives 2 legendary fragments
function checkBadges() {
  gearInit(); SAVE.badges = SAVE.badges || {}; var got = [], pay = 0;
  BADGES.forEach(function (b) { var t = badgeTier(b); for (var k = SAVE.badges[b.id] || 0; k < t; k++) { pay += BADGE_COINS[k]; if (k === 2) SAVE.frags.king = (SAVE.frags.king || 0) + 2; got.push({ b: b, k: k }); SAVE.badges[b.id] = k + 1; } });
  if (!got.length) return; SAVE.coins += pay; save();
  if (got.length > 2) TOASTS.push({ ic: 'ui-trophy', a: T('badgesNew', got.length), b: '+' + pay, t: 0 }); // an old save can earn many at once
  else got.forEach(function (g) { TOASTS.push({ ic: g.b.ic, a: T('badgeNew', T('bd_' + g.b.id)), b: '+' + BADGE_COINS[g.k], tier: g.k + 1, t: 0 }); });
}
function masteryNews(id, before) {
  var now = masteryLevel(id);
  [[LV_SUP2, 'newSup2'], [LV_VIC, 'newVic']].forEach(function (d) { if (before < d[0] && now >= d[0]) { TOASTS.push({ ic: CHARS[id].win, a: T(d[1], T('c_' + id)), b: '', t: 0 }); if (d[0] === LV_SUP2) { SAVE.sup2 = SAVE.sup2 || {}; SAVE.sup2[id] = 1; } } });
}
function drawToasts(c) {
  var q = TOASTS[0]; if (!q || inFight() || paused) return;
  var m = (port ? VW : W) / 2, k = Math.min(1, q.t / 0.2, (2.8 - q.t) / 0.2), y = (port ? insT + 44 : 36) - (1 - k) * 90;
  c.save(); c.fillStyle = 'rgba(25,14,48,.97)'; rr(c, m - 200, y - 30, 400, 60, 18); c.fill(); c.strokeStyle = '#ffd75e'; c.lineWidth = 3; c.stroke();
  badgeIcon(c, q.ic, m - 170, y, 42); fitText(c, q.a, m - 140, y - (q.tier ? 9 : 0), 18, q.b ? 230 : 320, '#fff', 'left'); if (q.tier) for (var i = 0; i < 3; i++) uiStar(c, m - 132 + i * 18, y + 15, 7, i < q.tier);
  if (q.b) { coinIcon(c, m + 126, y, 11); text(c, q.b.slice(1), m + 142, y + 1, 19, '#ffd75e', 'left'); } c.restore();
}
function stepToasts(dt) { var q = TOASTS[0]; if (!q || inFight() || paused) return; if (!q.t) sfx2('unlock'); q.t += dt; if (q.t > 2.8) TOASTS.shift(); }
function badgeIcon(c, name, x, y, box) { var im = img(name); if (!im) return; var k = box / Math.max(im.width, im.height); c.drawImage(im, x - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k); }

// ── second supers: things that fly on their own (scooter, returning wok, tapioca pearls)
function addShot(kind, f, x, y, vx, vy, o) { var s = { kind: kind, own: f, x: x, y: y, vx: vx, vy: vy, t: 0, hits: {}, ang: 0 }; for (var k in o) s[k] = o[k]; game.shots.push(s); return s; }
function foesNear(f, x, y, r, fn) { game.f.forEach(function (o) { if (o.team !== f.team && alive(o) && o.armor <= 0 && [0, 1, 2].some(function (i) { return Math.hypot(P(o, i).x - x, P(o, i).y - y) < r; })) fn(o); }); }
function stepShots() {
  for (var i = game.shots.length - 1; i >= 0; i--) {
    var s = game.shots[i], f = s.own; s.t += DT; s.ang += (s.kind === 'wok' ? 18 : 8) * DT * sign(s.vx);
    if (s.kind === 'wok') { var h = P(f, 1); if (s.t > 0.35) { var back = norm(h.x - s.x, h.y - s.y); s.vx += back.x * 3800 * DT; s.vy += back.y * 3800 * DT; var sp = Math.hypot(s.vx, s.vy); if (sp > 1000) { s.vx *= 1000 / sp; s.vy *= 1000 / sp; } if (s.t > 0.6 && Math.hypot(h.x - s.x, h.y - s.y) < 40) s.t = 99; } }
    if (s.kind === 'pearl') s.vy += game.grav * 0.45 * DT;
    s.x += s.vx * DT; s.y += s.vy * DT;
    foesNear(f, s.x, s.y - (s.kind === 'scooter' ? 24 : 0), s.r, function (o) {
      if (s.t - (s.hits[o.id] === undefined ? -9 : s.hits[o.id]) < s.again) return; s.hits[o.id] = s.t;
      if (s.kind === 'pearl') { s.t = 99; hurt(o, 5 * f.pow * (f.dmgMul || 1), norm(s.vx, -220), 330 / o.wt, 0, 1); gainMeter(null, o, 4); sparks(s.x, s.y, '#c79be8', 6); sfx('splat'); }
      else superHit(f, o, s.dmg, norm(sign(s.vx), s.kind === 'scooter' ? -0.8 : -0.45), s.kb, s.stun);
    });
    if (s.t > s.life || s.x < -200 || s.x > W + 200 || s.y > H + 60) game.shots.splice(i, 1);
  }
}
function drawShots(c) {
  game.shots.forEach(function (s) {
    c.save(); c.translate(s.x, s.y);
    if (s.kind === 'scooter') { var im = img('prop-scooter') || img('pw-scooter'); c.scale(sign(s.vx), 1); if (im) { var h = 140 * im.height / im.width; c.drawImage(im, -70, 8 - h, 140, h); } var box = img('prop-box'); if (box) c.drawImage(box, -22, -78, 44, 44 * box.height / box.width); }
    else if (s.kind === 'wok') { c.rotate(s.ang); c.scale(1.25, 1.25); c.translate(-22, 0); drawWeaponShape(c, 'wok'); }
    else { c.fillStyle = '#3a2140'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-3, -4, 3, 0, 7); c.fill(); }
    c.restore();
  });
}
function startSuper2(f, type) {
  var pel = P(f, 0), gr = groundUnder(pel.x, pel.y, 400, false), gy = gr ? gr.y : pel.y + LEG;
  if (type === 'scooter') { addShot('scooter', f, pel.x - f.face * 300, gy - 6, f.face * 980, 0, { r: 62, dmg: 22, kb: 1400, stun: 0.9, again: 9, life: 1.5 }); sfx('horn'); }
  if (type === 'boomer') addShot('wok', f, P(f, 4).x, P(f, 1).y, f.face * 1150, 0, { r: 44, dmg: 12, kb: 620, stun: 0.35, again: 0.22, life: 2 });
  if (type === 'soup') {
    var heal = Math.min(18, f.maxHp - f.hp); f.hp += heal; pop('+' + Math.round(heal), pel.x, pel.y - 90, '#7dff7a', 34); sfx('sizzle');
    game.rings.push({ x: pel.x, y: gy, r: 10, max: 150, t: 0 }); for (var i = 0; i < 22; i++) game.fx.push({ x: pel.x + rnd(-30, 30), y: pel.y + rnd(-20, 30), vx: rnd(-160, 160), vy: rnd(-420, -140), t: 0, life: 0.8, color: 'rgba(255,255,255,.85)', star: false });
    foesNear(f, pel.x, pel.y, 150, function (o) { superHit(f, o, 11, norm(sign(P(o, 0).x - pel.x), -0.7), 1100, 0.5); });
  }
}
function stepSuper2(f, s, nvx) {
  var pel = P(f, 0);
  if (s.type === 'quake') {
    if (s.t > 0.16 && !s.hit) {
      s.hit = true; game.shake = 1; sfx('explode'); var gr = groundUnder(pel.x, pel.y, 200, false), gy = gr ? gr.y : pel.y + LEG;
      [120, 260, 400].forEach(function (r) { game.rings.push({ x: pel.x, y: gy, r: 10, max: r, t: 0 }); }); for (var i = 0; i < 26; i++) crumbs(clamp(pel.x + rnd(-380, 380), 60, 900), gy - 6, 'wok', 1);
      game.props.forEach(function (pr) { if (Math.abs(pr.x - pel.x) < 420) kickProp(pr, rnd(-160, 160), -620); });
      game.f.forEach(function (o) { if (o.team !== f.team && alive(o) && o.armor <= 0 && o.ground && Math.abs(P(o, 0).x - pel.x) < 420) superHit(f, o, 19, norm(sign(P(o, 0).x - pel.x) * 0.45, -1), 1250, 0.9); });
    }
    if (s.t > 0.4) f.sup = null; return 0;
  }
  if (s.type === 'pearls') { if (s.t > s.n * 0.07 && s.n < 9) { addShot('pearl', f, P(f, 4).x, P(f, 1).y - 6, f.face * rnd(560, 860), rnd(-330, 40), { r: 24, again: 9, life: 1.6 }); s.n++; sfx('whoosh', 0.2); } if (s.t > 0.72) f.sup = null; return nvx * 0.4; }
  if (s.t > 0.3) f.sup = null;
  return nvx * 0.4;
}
// ── victory move: from mastery level 7 your vendor celebrates in their own way when you win a round
function vicOn() { var f = game.f[0]; return game.state === 'roundEnd' && game.lastWinner === 0 && game.mode !== 'demo' && game.mode !== 'pvp' && !!f && alive(f) && f.mastery >= LV_VIC; }
function stepVictory(dt) {
  if (!vicOn()) return; var f = game.f[0];
  if (game.endReal > 0.5 && game.cam.t > 0) game.cam.t = 0; // the camera leaves the loser and shows your celebration
  if (f.rag > 0) return;
  var v = f.vic = f.vic || { t: 0, n: 0 }; v.t += dt; var pel = P(f, 0), hd = P(f, 2), id = f.chId;
  [4, 6].forEach(function (i, k) { // arms up
    var q = P(f, i), a = id === 'ace' ? v.t * 16 + k * 3.1 : -1.57 + (k ? -0.45 : 0.45), dx = (P(f, 1).x + Math.cos(a) * 40 - q.x) * 0.2, dy = (P(f, 1).y - 6 + Math.sin(a) * 40 - q.y) * 0.2; q.x += dx; q.px += dx * 0.7; q.y += dy; q.py += dy * 0.7;
  });
  if (v.t > v.n * 0.6) {
    v.n++;
    if (id === 'hero' || id === 'kiddo') { f.pts.forEach(function (q) { setVel(q, vel(q).x, id === 'kiddo' ? -760 : -560); }); f.ground = false; sfx('jump'); }
    if (id === 'dad') { sfx('thunk'); game.shake = Math.max(game.shake, 0.5); game.rings.push({ x: pel.x, y: pel.y + LEG, r: 10, max: 110, t: 0 }); f.pts.forEach(function (q) { setVel(q, vel(q).x, -260); }); }
    if (id === 'mei') { sfx('explode'); var cx = pel.x + rnd(-70, 70), cy = hd.y - rnd(60, 110), col = pick(['#ffd75e', '#ff7ab8', '#9fe7ff', '#7dff7a']); for (var i = 0; i < 22; i++) { var a2 = i / 22 * 6.28; game.fx.push({ x: cx, y: cy, vx: Math.cos(a2) * 260, vy: Math.sin(a2) * 260 - 120, t: 0, life: 0.8, color: col, star: true }); } }
    sparks(hd.x, hd.y - 30, pick(['#ffd75e', '#ff7ab8', '#9fe7ff']), 12);
  }
  if (id === 'kiddo' && !f.ground) f.pts.forEach(function (q, i) { if (i) { var a = 9 * dt, x = q.x - pel.x, y = q.y - pel.y, nx = x * Math.cos(a) - y * Math.sin(a) - x, ny = x * Math.sin(a) + y * Math.cos(a) - y; q.x += nx; q.px += nx; q.y += ny; q.py += ny; } }); // cartwheel in the air
}

// ── screen: your vendor's mastery perks and all badges
function openFeats(from) { game.gearFrom = from || 'title'; gearInit(); game.state = 'feats'; checkBadges(); sfx2('ui'); }
function drawMasteryPanel(c, x, y, w) { // 300 tall
  var id = SAVE.ch, ml = masteryLevel(id), xp = (SAVE.mastery || {})[id] || 0, lo = MASTERY[ml - 1], hi = MASTERY[ml], im = img(CHARS[id].head), q = w / 5;
  c.fillStyle = 'rgba(25,14,48,.95)'; rr(c, x, y, w, 300, 16); c.fill();
  CHAR_ORDER.forEach(function (ch, i) { var b = UI['fch' + i] = { x: x + 8 + i * (w - 16) / 5, y: y + 8, w: (w - 16) / 5 - 6, h: 52 }, h = img(CHARS[ch].head), ok = has('char', ch); c.fillStyle = ch === id ? 'rgba(255,215,94,.35)' : 'rgba(60,45,100,.8)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill(); c.globalAlpha = ok ? 1 : 0.25; if (h) { var k = 40 / h.width; c.drawImage(h, b.x + b.w / 2 - 20, b.y + b.h / 2 - h.height * k / 2, 40, h.height * k); } c.globalAlpha = 1; });
  fitText(c, T('c_' + id) + ' · ' + T('masteryLv', ml), x + 14, y + 80, 18, w - 110, '#ffd75e', 'left'); fitText(c, hi ? xp + ' / ' + hi : 'MAX', x + w - 14, y + 80, 15, 90, '#d8c8f0', 'right');
  c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, x + 14, y + 94, w - 28, 9, 4); c.fill(); var k2 = hi ? (xp - lo) / (hi - lo) : 1; if (k2 > 0) { c.fillStyle = '#ffd75e'; rr(c, x + 14, y + 94, Math.max(9, (w - 28) * k2), 9, 4); c.fill(); }
  // super choice
  var two = ml >= LV_SUP2, on2 = sup2On(id);
  [[CHARS[id].sup, !on2, true], [SUP2[id], on2, two]].forEach(function (d, i) {
    var b = UI['fsup' + i] = { x: x + 12 + i * (w - 16) / 2, y: y + 114, w: (w - 16) / 2 - 8, h: 58 }; c.fillStyle = d[2] ? (d[1] ? '#3fa36b' : 'rgba(90,74,138,.95)') : 'rgba(40,30,60,.95)'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill(); if (d[1]) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; c.stroke(); }
    fitText(c, T('sup_' + d[0]), b.x + b.w / 2, b.y + 20, 16, b.w - 10, d[2] ? '#fff' : 'rgba(255,255,255,.55)', 'center'); fitText(c, d[2] ? (d[1] ? T('supUsing') : T('supUse')) : T('supAt', LV_SUP2), b.x + b.w / 2, b.y + 42, 14, b.w - 10, d[1] ? '#fff3a0' : '#d8c8f0', 'center', false);
  });
  fitText(c, T('supd_' + (on2 ? SUP2[id] : CHARS[id].sup)), x + w / 2, y + 188, 14, w - 24, '#9fe7ff', 'center', false);
  fitText(c, T('pkEach', Math.round(ML.hp * (ml - 1)), Math.round(ML.dmg * 100 * (ml - 1))), x + w / 2, y + 210, 14, w - 24, '#7aff9a', 'center', false);
  [[LV_FAST, 'pkFast'], [LV_VIC, 'pkVic'], [LV_GOLD, 'pkGold']].forEach(function (d, i) { var yy = y + 233 + i * 22, ok = ml >= d[0]; uiStar(c, x + 24, yy, 8, ok); fitText(c, T('lvShort', d[0]) + '  ' + T(d[1]), x + 40, yy + 1, 15, w - 54, ok ? '#fff' : 'rgba(255,255,255,.55)', 'left', false); });
}
function drawBadge(c, b, x, y, w, h) {
  var t = badgeTier(b), n = badgeN(b), goal = b.at[Math.min(t, 2)], col = ['rgba(35,25,55,.95)', '#6a4426', '#5d6780', '#8a6512'][t];
  c.fillStyle = col; rr(c, x, y, w, h, 12); c.fill(); c.globalAlpha = t ? 1 : 0.45; badgeIcon(c, b.ic, x + 28, y + h * 0.4, 40); c.globalAlpha = 1;
  fitText(c, T('bd_' + b.id), x + 54, y + 16, 15, w - 60, '#fff', 'left'); for (var i = 0; i < 3; i++) uiStar(c, x + 61 + i * 17, y + 36, 7, i < t);
  fitText(c, T('bdd_' + b.id), x + 10, y + h - 24, 13, w - 20, '#e8dcff', 'left', false);
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x + 10, y + h - 13, w - 20, 6, 3); c.fill(); var k = Math.min(1, n / goal); if (k > 0) { c.fillStyle = t > 2 ? '#7aff9a' : '#ffd75e'; rr(c, x + 10, y + h - 13, Math.max(6, (w - 20) * k), 6, 3); c.fill(); }
  fitText(c, t > 2 ? '✓' : Math.min(n, goal) + '/' + goal, x + w - 10, y + 36, 13, 60, '#fff3a0', 'right', false);
}
function drawFeats(c) {
  dim(c, 'rgba(10,5,25,.9)'); var t = port ? insT : 0, m = (port ? VW : W) / 2;
  UI.featsBack = port ? { x: 12, y: t + 12, w: 92, h: 52 } : { x: 24, y: 18, w: 110, h: 44 }; drawButton(c, UI.featsBack, '#5a4a8a', '#2c2050', T('back'), port ? 20 : 18);
  gearTabs(c, m, port ? t + 14 : 18, port ? 93 : 118, port ? 48 : 44); var cx = port ? VW - 98 : 808; coinIcon(c, cx, t + (port ? 38 : 40), 12); fitText(c, String(SAVE.coins), cx + 18, t + (port ? 39 : 41), 20, 76, '#fff', 'left');
  if (port) { drawMasteryPanel(c, m - 258, t + 76, 516); var y0 = t + 388, h = Math.min(140, (VH - insB - 146 - y0) / 4), w = 172; BADGES.forEach(function (b, i) { drawBadge(c, b, m - 258 + (i % 3) * w, y0 + ((i / 3) | 0) * h, w - 6, h - 6); }); drawPerks(c, m - 258, y0 + 4 * h + 4, 510); }
  else { drawMasteryPanel(c, 24, 84, 316);  drawPerks(c, 24, 392, 316); BADGES.forEach(function (b, i) { drawBadge(c, b, 356 + (i % 3) * 196, 84 + ((i / 3) | 0) * 111, 188, 103); }); }
}
function featsClick(p) {
  if (inside(UI.featsBack, p)) { closeGear(); return; } if (tabClick(p)) return;
  CHAR_ORDER.forEach(function (id, i) { if (UI['fch' + i] && inside(UI['fch' + i], p)) { if (has('char', id)) { SAVE.ch = id; save(); sfx2('ui'); } else sfx2('no'); } });
  [0, 1].forEach(function (i) { if (UI['fsup' + i] && inside(UI['fsup' + i], p)) pickSuper(i); });
}
function pickSuper(i) { if (i && masteryLevel(SAVE.ch) < LV_SUP2) { sfx2('no'); return; } SAVE.sup2 = SAVE.sup2 || {}; SAVE.sup2[SAVE.ch] = i; save(); sfx2('pickup'); }
function featsKey(code) {
  if (code === 'Escape' || code === 'KeyB') { closeGear(); return; }
  var d = code === 'ArrowRight' || code === 'KeyD' ? 1 : code === 'ArrowLeft' || code === 'KeyA' ? -1 : 0, own = CHAR_ORDER.filter(function (id) { return has('char', id); });
  if (d) { SAVE.ch = own[(own.indexOf(SAVE.ch) + d + own.length) % own.length]; save(); sfx2('ui'); }
  if (code === 'Space' || code === 'Enter' || code === 'KeyJ') pickSuper(sup2On(SAVE.ch) ? 0 : 1);
}

// ───────────────────────── portrait ─────────────────────────
// Phones held upright get their own layout: the fight fills the top two thirds, thumb buttons sit below it.
// UI units: the window is VW wide (at least 540) and VH tall. Landscape and desktop never run any of this.
var PORT_BH = 900, VW = 540, VH = 960, insT = 0, insB = 0, farKey = '', farCv = null;
function cssInset(side) { // notch / home bar, 0 on most browsers
  try { var d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-' + side + ',0px)'; document.body.appendChild(d); var h = d.offsetHeight; document.body.removeChild(d); return h || 0; } catch (e) { return 0; }
}
function layoutPortrait(vw, vh) {
  scale = Math.min(vw / 540, vh / 900); VW = vw / scale; VH = vh / scale; offX = offY = 0;
  insT = cssInset('top') / scale; insB = cssInset('bottom') / scale;
  var F = fightH(), B = VH - insB - 14, L = 12, R = VW - 12;
  UI.P = { tl: { x: L, y: B - 190, w: 122, h: 122 }, tr: { x: L + 130, y: B - 190, w: 122, h: 122 },
    ta: { x: R - 150, y: B - 162, w: 150, h: 150 }, tj: { x: R - 262, y: B - 116, w: 104, h: 104 }, ts: { x: R - 248, y: B - 226, w: 92, h: 92 }, tt: { x: R - 122, y: B - 272, w: 100, h: 100 } };
  UI.ppause = { x: VW - 66, y: insT + 86, w: 54, h: 48 };
  UI.ptmute = { x: VW - 68, y: insT + 12, w: 56, h: 50 }; UI.ptmusic = { x: VW - 132, y: insT + 12, w: 56, h: 50 };
  UI.pmute = { x: 490, y: 446, w: 70, h: 56 }; UI.pmusic = { x: 400, y: 446, w: 70, h: 56 }; // in overlay coordinates (pause screen)
}
function fightH() { return Math.round(Math.min(VH * 0.68, VH - insB - 330)); } // as tall as the thumb buttons allow
function viewH() { return inFight() || game.state === 'matchEnd' ? fightH() : VH; }
// centred overlays (pause, results, …) are drawn with their landscape code, moved to the middle of the tall screen
function overlay() {
  if (!port) return { x: 0, y: 0, s: 1 };
  if (game.state === 'lobby') { var s = VW / W; return { x: 0, y: (VH - H * s) / 2, s: s }; }
  if (paused || game.state === 'matchEnd' || game.state === 'splash') return { x: VW / 2 - 480, y: (VH - H) / 2, s: 1 };
  return { x: 0, y: 0, s: 1 };
}
function dim(c, style) { c.save(); c.fillStyle = style; if (port) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillRect(0, 0, cv.width, cv.height); } else c.fillRect(0, 0, W, H); c.restore(); }
function shifted(c, dx, dy, fn) { c.save(); c.translate(dx, dy); fn(c); c.restore(); }
function portZone(p) {
  if (p.y < fightH()) return null;
  if (p.x < 135) return 'l'; if (p.x < 275 && p.y > UI.P.tl.y - 60) return 'r';
  var me = game.f[0], best = null, bd = 130;
  [['atk', 'ta'], ['jump', 'tj'], ['sup', 'ts'], ['toss', 'tt']].forEach(function (z) {
    if (z[0] === 'toss' && !(me && me.weapon !== 'fist')) return;
    var b = UI.P[z[1]], d = Math.hypot(p.x - b.x - b.w / 2, p.y - b.y - b.h / 2) - b.w / 2; if (d < bd) { bd = d; best = z[0]; }
  });
  return best;
}
function portView() { var z = game.cam.z, w = VW / 2 / z, h = viewH() / 2 / z; return { l: game.cam.x - w, r: game.cam.x + w, t: game.cam.y - h, b: game.cam.y + h }; }
// how much bigger world labels must be drawn so they stay readable when the camera is far away
function labelK() { return port ? clamp(1.05 / game.cam.z, 0.9, 1.8) : 1; }
function portText(c, t, k) {
  var v = portView(), s = k * labelK(); c.font = '700 ' + t.size + 'px ' + FONT;
  var hw = c.measureText(t.text).width / 2 * s + 10; c.translate(hw * 2 > v.r - v.l ? game.cam.x : clamp(t.x, v.l + hw, v.r - hw), Math.max(t.y, v.t + 150 / game.cam.z)); c.scale(s, s);
}
// painted scenery on its own layer: always covers the view from the top down to the stage floor, slides a little with the camera
function drawFarScenery(c, vx, vy) {
  var im = sceneImg(), cam = game.cam, floorY = (game.stage === 'rooftop' ? 430 : 420) + 14, fy = vy / 2 + (floorY - cam.y) * cam.z;
  c.fillStyle = grad(c, 0, 0, 0, vy, game.stage === 'kitchen' ? '#2a1a3a' : '#1a1440', game.stage === 'rooftop' ? '#3a2850' : '#2c1f52'); c.fillRect(0, 0, vx, vy);
  if (!im) return;
  var h = Math.max(vy * 0.8, fy), w = im.width * h / im.height, slack = Math.max(0, w - vx) * 0.8, x = (vx - w) / 2 - clamp((cam.x - 480) / 400, -1, 1) * slack / 2;
  c.drawImage(im, x, fy - h, w, h); c.fillStyle = 'rgba(14,8,34,.28)'; c.fillRect(0, 0, vx, fy); tintScene(c, vx, fy);
  c.fillStyle = grad(c, 0, fy - 40, 0, fy, 'rgba(10,6,25,0)', 'rgba(10,6,25,.6)'); c.fillRect(0, fy - 40, vx, 40);
}
// Portrait camera: frames you and the nearest foe (and so the weapons between you). It zooms out as far as the whole stage
// when they are far apart or someone is launched; you are always inside the picture, others get an edge marker.
var camFoe = null;
function stepCamPortrait(dt) {
  var cam = game.cam, F = viewH(), top = inFight() ? hudBottom() + 26 : 40, tz = 1, cx = 480, cy, me = game.f[0], foe = null, k = Math.min(1, dt * 5);
  if (me) { foe = nearestFoe(me); if (camFoe && alive(camFoe) && game.f.indexOf(camFoe) > 0 && foe && foe !== camFoe && Math.abs(P(camFoe, 0).x - P(me, 0).x) < Math.abs(P(foe, 0).x - P(me, 0).x) + 70) foe = camFoe; camFoe = foe; }
  var ppl = [me, foe].filter(function (f) { return f && !f.out; }); if (!ppl.length) ppl = game.f.filter(function (f) { return !f.out; });
  function box(list) { var b = [1e9, -1e9, 1e9, -1e9]; list.forEach(function (f) { f.pts.forEach(function (q) { b[0] = Math.min(b[0], q.x); b[1] = Math.max(b[1], q.x); b[2] = Math.min(b[2], q.y); b[3] = Math.max(b[3], q.y); }); }); return b; }
  if (inFight()) game.f.forEach(function (o) { if (o.out || o.ko || ppl.indexOf(o) >= 0 || !ppl.length) return; var b2 = box(ppl.concat([o])); if (VW / (b2[1] - b2[0] + 150) >= 0.8) ppl.push(o); }); // room for one more? take them in too
  function fitY(b, z, y) { return Math.min(Math.max(y, b[3] + 20 - F / 2 / z), b[2] - 70 + (F / 2 - top) / z); } // heads below the health bars, feet above the buttons
  var MIN = VW / 1080;
  if (cam.t > 0) { cam.t -= dt; tz = 1.5; cx = cam.tx; cy = cam.ty; }
  else if (ppl.length) {
    var b = box(ppl); tz = clamp(Math.min(VW / (b[1] - b[0] + 190), (F - top - 20) / (b[3] - b[2] + 90)), MIN, inFight() ? 1.52 : 1.1); cx = (b[0] + b[1]) / 2; cy = fitY(b, tz, 425 - (inFight() ? 0.27 : 0.3) * F / tz);
  } else cy = 425 - 0.27 * F;
  cam.z += (tz - cam.z) * k; var hw = VW / 2 / cam.z;
  function cl(x) { return hw > 560 ? 480 : clamp(x, hw - 80, W + 80 - hw); }
  cam.x += (cl(cx) - cam.x) * k; cam.y += (cy - cam.y) * k;
  if (inFight() && me && !me.out && !(cam.t > 0)) { // hard guarantee for the player
    var m = box([me]), need = (F - top - 20) / (m[3] - m[2] + 90); if (cam.z > need) cam.z = need; hw = VW / 2 / cam.z;
    cam.x = clamp(cam.x, m[1] + 34 - hw, m[0] - 34 + hw); cam.y = fitY(m, cam.z, cam.y);
  }
}
function foesOf() { return game.f.filter(function (f) { return f.team === 1; }); }
function hudBottom() { return insT + 96 + Math.max(0, foesOf().length - 2) * 22; }
function drawPortHud(c) {
  if (!inFight() || !game.f.length) return;
  var top = insT + 14, bw = VW / 2 - 52;
  c.fillStyle = grad(c, 0, 0, 0, insT + 130, 'rgba(10,5,25,.6)', 'rgba(10,5,25,0)'); c.fillRect(0, 0, VW, insT + 130);
  [0, 1].forEach(function (team) {
    var mem = game.f.filter(function (f) { return f.team === team; }), two = mem.length > 1, right = team === 1, dir = right ? -1 : 1, x = right ? VW - 14 : 14;
    mem.forEach(function (f, row) {
      var bh = two ? 17 : 24, by = top + row * 24, bx = right ? x - bw : x, hp = Math.max(0, f.hp) / f.maxHp, col = colOf(f);
      c.globalAlpha = alive(f) ? 1 : 0.4;
      c.fillStyle = 'rgba(15,8,35,.85)'; rr(c, bx - 4, by - 4, bw + 8, bh + 8, 9); c.fill();
      if (f.shownHp === undefined) f.shownHp = hp; f.shownHp = Math.max(hp, f.shownHp - 0.006);
      var sw = bw * f.shownHp, w2 = bw * hp; c.fillStyle = '#fff3a0'; if (sw > 1) { rr(c, right ? bx + bw - sw : bx, by, Math.max(8, sw), bh, 7); c.fill(); }
      c.fillStyle = hp > 0.3 ? col : '#ff3030'; if (w2 > 0) { rr(c, right ? bx + bw - w2 : bx, by, Math.max(8, w2), bh, 7); c.fill(); }
      text(c, tagOf(f), right ? bx + bw - 8 : bx + 8, by + bh / 2 + 1, two ? 14 : 17, '#fff', right ? 'right' : 'left', 'rgba(20,10,40,.7)');
      if (f.weapon !== 'fist' && two) { c.save(); c.translate(right ? bx + 26 : bx + bw - 14, by + bh / 2); c.rotate(-0.4); c.scale(0.5, 0.5); c.translate(-18, 0); drawWeaponShape(c, f.weapon); c.restore(); }
      if (!two || f.ctrl !== 'cpu') {
        var my = top + (two ? mem.length * 24 : 32) + (two ? row * 19 : 0), mw = bw * 0.72, mx = right ? x - mw : x, full = f.meter >= 100;
        drawMeter(c, f, mx, my, mw, two ? 12 : 15, right);
        if (full && f.ctrl !== 'cpu' && !two) fitText(c, T('superReadyTouch'), x, my + 30, 17, bw, '#ffd75e', 'left');
      }
      if (!two && f.weapon !== 'fist') { c.save(); c.translate(x + dir * (bw - 22), top + 42); c.rotate(-0.4); c.scale(0.8, 0.8); c.translate(-18, 0); drawWeaponShape(c, f.weapon); c.restore(); }
      c.globalAlpha = 1;
    });
    if (game.mode !== 'street') for (var w = 0; w < 2; w++) { c.fillStyle = w < game.wins[team] ? '#ffd75e' : 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(VW / 2 + (right ? 1 : -1) * (46 + w * 18), top + 44, 6, 0, 7); c.fill(); }
  });
  var tt = Math.ceil(Math.max(0, game.roundT)), mx2 = VW / 2;
  c.fillStyle = 'rgba(15,8,35,.9)'; c.beginPath(); c.arc(mx2, top + 16, 28, 0, 7); c.fill(); text(c, String(tt), mx2, top + 17, 26, tt <= 10 ? '#ff7a6a' : '#fff', 'center', false);
  if (game.mode !== 'demo' && game.machines) { // crowd meter
    var hk = (game.hype || 0) / 100, hx = mx2 - 65, hy = top + 62 + Math.max(0, foesOf().length - 2) * 14; c.fillStyle = 'rgba(15,8,35,.8)'; rr(c, hx - 4, hy - 4, 138, 17, 8); c.fill();
    c.fillStyle = hk > 0.8 && Math.sin(game.time * 14) > 0 ? '#fff3a0' : '#ff7ab8'; if (hk > 0) { rr(c, hx, hy, Math.max(9, 130 * hk), 9, 4); c.fill(); } fitText(c, T('crowd'), mx2, hy + 25, 15, 130, '#ffc0e0', 'center');
  }
  if (game.mod !== 'none') fitText(c, T('mod_' + game.mod), 14, hudBottom() + 14, 16, 200, '#9fe7ff', 'left');
  if (game.mod === 'wind') { var wd = sign(game.wind), wx = 40, wy = hudBottom() + 40; c.fillStyle = 'rgba(159,231,255,.8)'; c.beginPath(); c.moveTo(wx + wd * 26, wy); c.lineTo(wx - wd * 12, wy - 11); c.lineTo(wx - wd * 12, wy + 11); c.fill(); }
  UI.ppause.y = hudBottom() + 4; btnIcon(c, UI.ppause, function (cx, cy) { if (!icon(c, 'ui-pause', cx, cy, 30)) { c.fillStyle = '#fff'; c.fillRect(cx - 9, cy - 10, 7, 20); c.fillRect(cx + 2, cy - 10, 7, 20); } });
  if (game.mode !== 'pvp') drawAte(c, 30, hudBottom() + (game.mod !== 'none' ? 62 : 30), 32);
  drawEdgeMarkers(c);
}
// someone (or a weapon you could grab) outside the picture: a badge on the edge points the way
function drawEdgeMarkers(c) {
  var v = portView(), F = fightH(), z = game.cam.z, me = game.f[0], top = hudBottom() + 60;
  function badge(wx, wy, r, col, fn) {
    var sx = VW / 2 + (wx - game.cam.x) * z, sy = F / 2 + (wy - game.cam.y) * z; if (sx > -14 && sx < VW + 14 && sy > hudBottom() - 10 && sy < F + 14) return;
    var bx = clamp(sx, r + 12, VW - r - 12), by = clamp(sy, top, F - r - 12), a = Math.atan2(sy - by, sx - bx);
    c.save(); c.translate(bx, by); c.save(); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(r + 11, 0); c.lineTo(r - 4, -10); c.lineTo(r - 4, 10); c.fill(); c.restore();
    c.fillStyle = 'rgba(20,10,40,.9)'; c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke(); fn(); c.restore();
  }
  game.f.forEach(function (f) { if (f === me || !alive(f)) return; var q = P(f, 1); badge(q.x, q.y, 27, colOf(f), function () { var im = img(f.ch.head); if (im) { var h = 42 * im.height / im.width; c.drawImage(im, -21, -h / 2, 42, h); } }); });
  if (me && me.weapon === 'fist' && game.state === 'fight') { var best = null, bd = 1e9; game.items.forEach(function (it) { var d = Math.abs(it.x - P(me, 0).x); if (it.y > 0 && d < bd) { bd = d; best = it; } });
    if (best) badge(best.x, best.y, 21, '#ffd75e', function () { if (best.type === 'bun') { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); } else { c.rotate(-0.4); c.scale(0.55, 0.55); c.translate(-20, 0); drawWeaponShape(c, best.type); } }); }
}
function drawPortPad(c) {
  var F = fightH(), n = Math.ceil(VW / 45), w = VW / n;
  c.fillStyle = grad(c, 0, F, 0, VH, '#2c1f52', '#150c2c'); c.fillRect(0, F, VW, VH - F);
  for (var i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#fff2dc' : '#e8453c'; c.beginPath(); c.moveTo(i * w, F); c.lineTo((i + 1) * w, F); c.lineTo((i + 1) * w, F + 8); c.arc((i + 0.5) * w, F + 8, w / 2, 0, Math.PI); c.closePath(); c.fill(); } // stall awning between fight and buttons
  if (!inFight() || paused) return;
  if (game.mode === 'pvp' || game.mode === 'coop') { fitText(c, T('keys2p1'), VW / 2, F + 110, 18, VW - 30, '#ffb3a8'); fitText(c, T('keys2p2'), VW / 2, F + 150, 18, VW - 30, '#a8c8ff'); return; }
  drawTouchButtons(c, UI.P);
}
function renderPortraitUI(c) {
  var st = game.state, mid = VW / 2 - 480;
  if (inFight() || st === 'matchEnd') drawPortPad(c);
  drawPortHud(c);
  if (inFight()) { shifted(c, mid, fightH() * 0.45 - 220, drawBannerOnly); shifted(c, mid, fightH() - 440, drawRoundCard); if (st === 'fight') shifted(c, mid, fightH() - 516, drawTutorial); }
  if (st === 'title') drawPortTitle(c); if (st === 'map') drawPortMap(c); if (st === 'gear') drawPortGear(c); if (st === 'feats') drawFeats(c);
  var o = overlay(); c.save(); c.translate(o.x, o.y); c.scale(o.s, o.s);
  if (st === 'lobby') drawLobby(c); if (st === 'splash') drawSplash(c); if (st === 'matchEnd') drawMatchEnd(c);
  if (paused) { drawPause(c); btnIcon(c, UI.pmute, speaker); btnIcon(c, UI.pmusic, noteIcon); }
  c.restore();
  if (!paused && !isTouch && !hasFocus() && inFight()) { dim(c, 'rgba(10,5,25,.6)'); drawButton(c, { x: VW / 2 - 180, y: VH / 2 - 40, w: 360, h: 80 }, '#ff7a3a', '#a8401a', T('clickToPlay'), 28); }
}
function drawPortTitle(c) {
  dim(c, 'rgba(10,5,25,.5)'); var m = VW / 2, u = (VH - insT - insB) / 960, y0 = insT, bob = Math.sin(game.time * 2.5) * 4;
  if (!icon(c, 'logo', m, y0 + 168 * u + bob, 185 * Math.min(1.2, u))) fitText(c, T('title'), m, y0 + 168 * u + bob, 56, VW - 40, '#ffd75e', 'center', '#4a1a3a');
  drawProgress(c, 12, insT + 12, 264, 52); drawCoins(c, 284, insT + 12, Math.max(100, VW - 424), 52);
  text(c, T('pickVendor'), m, y0 + 274 * u, 20, '#d8c8f0', 'center', false);
  CHAR_ORDER.forEach(function (id, i) {
    var b = { x: m - 252 + i * 102, y: y0 + 292 * u, w: 94, h: 128 }, ok = has('char', id), sel = SAVE.ch === id, im = img(CHARS[id].head); UI['ch' + i] = b;
    c.fillStyle = sel ? 'rgba(255,215,94,.35)' : 'rgba(25,14,48,.8)'; rr(c, b.x, b.y, b.w, b.h, 14); c.fill(); if (sel) { c.strokeStyle = '#ffd75e'; c.lineWidth = 4; rr(c, b.x, b.y, b.w, b.h, 14); c.stroke(); }
    c.globalAlpha = ok ? 1 : 0.25; if (im) c.drawImage(im, b.x + 11, b.y + 10, 72, im.height * 72 / im.width); c.globalAlpha = 1;
    if (!ok) { drawTrophy(c, b.x + 32, b.y + 108, 0.9); text(c, String(CHARS[id].unlock), b.x + 58, b.y + 109, 20, '#ffd75e', 'center'); } else fitText(c, T('c_' + id), b.x + b.w / 2, b.y + 109, 18, b.w - 8, '#fff');
  });
  drawVendorStats(c, SAVE.ch, m - 252, y0 + 292 * u + 138, 502, 4);
  var tb = UI.tourNow = { x: m - 252, y: y0 + 292 * u + 234, w: 504, h: 92 }, qb = UI.quickNow = { x: m - 252, y: tb.y + 104, w: 504, h: 62 }, gy = Math.min(VH - insB - 142, qb.y + 62 + 22 * u * u);
  drawButton(c, tb, '#ff7a3a', '#a8401a', T('onePlayer') + ' · ' + T('streetBtn', Math.min(SAVE.street || 0, 29) + 1, 30), 30); drawButton(c, qb, '#8b5bd6', '#55308f', T('quick'), 25);
  GROW.forEach(function (g, i) { growTile(c, { x: m - 254 + i * 103, y: gy, w: 96, h: 122 }, g.id, true); });
  btnIcon(c, UI.ptmute, speaker); btnIcon(c, UI.ptmusic, noteIcon);
}
function portMapNode(i) {
  var row = (i / 5) | 0, col = i % 5, y0 = insT + 186, step = Math.min(118, (VH - insB - 232 - y0) / 5);
  return { x: VW / 2 + ((row % 2 ? 4 - col : col) - 2) * 100, y: y0 + row * step };
}
function drawPortMap(c) {
  dim(c, 'rgba(10,5,25,.82)'); var t = insT, m = VW / 2, tw = (VW - 24) / 4;
  UI.mapBack = { x: 12, y: t + 12, w: 112, h: 52 }; drawButton(c, UI.mapBack, '#5a4a8a', '#2c2050', T('back'), 20);
  uiStar(c, VW - 128, t + 38, 13, true); text(c, streetStars() + ' / ' + LV().length * 3, VW - 108, t + 39, 21, '#fff', 'left');
  STREETS.forEach(function (st0, k) {
    var b = UI['tab' + k] = { x: 12 + k * tw + 3, y: t + 80, w: tw - 6, h: 52 }, on = (game.streetIdx || 0) === k, open = streetOpen(k);
    c.fillStyle = on ? '#ff7a3a' : open ? 'rgba(90,74,138,.9)' : 'rgba(40,30,60,.9)'; rr(c, b.x, b.y, b.w, b.h, 14); c.fill(); if (on) { c.strokeStyle = '#ffd75e'; c.lineWidth = 3; c.stroke(); }
    fitText(c, T('street_' + st0.id), b.x + b.w / 2 + (open ? 0 : 11), b.y + b.h / 2 + 1, 18, b.w - (open ? 10 : 32), open ? '#fff' : 'rgba(255,255,255,.5)', 'center'); if (!open) icon(c, 'ui-lock', b.x + 15, b.y + b.h / 2, 21);
  });
  drawMapNodes(c);
  var S = LV()[game.mapSel], y = VH - insB - 176;
  c.fillStyle = 'rgba(25,14,48,.94)'; rr(c, 12, y, VW - 24, 90, 16); c.fill();
  S.f.forEach(function (d, k2) { var im = img(CHARS[d[0]].head); if (im) c.drawImage(im, 22 + k2 * 32, y + 22, 44, im.height * 44 / im.width); });
  var ix = 34 + S.f.length * 32 + 12, iw = VW - 24 - ix - 142, sub = levelSub(S);
  fitText(c, T('levelOf', game.mapSel + 1, LV().length), ix, y + 22, 20, iw, '#fff', 'left'); if (sub) fitText(c, sub, ix, y + 46, 17, iw, '#9fe7ff', 'left'); fitText(c, T('foeHp', S.f.map(function (d) { return d[2]; }).join(' / ')), ix, y + (sub ? 70 : 52), 16, iw, '#d8c8f0', 'left');
  UI.mapPlay = { x: VW - 154, y: y + 12, w: 132, h: 62 }; drawButton(c, UI.mapPlay, '#ff7a3a', '#a8401a', T('play'), 26);
  var by = VH - insB - 74, hw = (VW - 36) / 2; UI.mapDaily = { x: 12, y: by, w: hw, h: 56 }; UI.mapGear = { x: 24 + hw, y: by, w: hw, h: 56 };
  growTile(c, UI.mapDaily, 'daily', false); growTile(c, UI.mapGear, 'gear', false);
}
function portGearStep() { return Math.min(96, (VH - insT - insB - 110 - 396) / 6); }
function portGearCell(r, ci) { return { x: VW / 2 - 100 + ci * 90, y: insT + 106 + r * portGearStep(), w: 82, h: portGearStep() - 6 }; }
function drawPortGear(c) {
  if (game.gearTab === 'arms') { drawArms(c); return; } if (game.gearTab === 'shop') { drawShop(c); return; }
  gearInit(); dim(c, 'rgba(10,5,25,.9)'); var t = insT, m = VW / 2, L = m - 258, WD = 516;
  UI.gearBack = { x: 12, y: t + 12, w: 92, h: 52 }; drawButton(c, UI.gearBack, '#5a4a8a', '#2c2050', T('back'), 20);
  gearTabs(c, m, t + 14, 93, 48); coinIcon(c, VW - 98, t + 38, 13); fitText(c, String(SAVE.coins), VW - 80, t + 39, 21, 74, '#fff', 'left');
  SLOTS.forEach(function (sl, ci) { fitText(c, T('slot_' + sl), portGearCell(0, ci).x + 41, t + 90, 17, 86, '#d8c8f0', 'center', false); });
  GEAR_SETS.forEach(function (g, ri) {
    var b0 = portGearCell(ri, 0), y = b0.y + b0.h / 2, n = SAVE.frags[g.id] || 0;
    fragIcon(c, L + 14, y, 13, g.id); fitText(c, T('set_' + g.id), L + 34, y - 11, 17, 118, g.legend ? '#ffd75e' : '#fff', 'left'); fitText(c, T('fragCount', n), L + 34, y + 12, 15, 118, '#d8c8f0', 'left', false);
    SLOTS.forEach(function (sl, ci) {
      var b = UI['gc' + ri + '_' + ci] = portGearCell(ri, ci), st = partStars(g.id, sl), sel = game.gearSel.set === g.id && game.gearSel.slot === sl;
      c.fillStyle = st ? 'rgba(60,45,100,.95)' : 'rgba(35,25,55,.95)'; rr(c, b.x, b.y, b.w, b.h, 10); c.fill();
      if (SAVE.equip[sl] === g.id && st) { c.strokeStyle = '#7aff9a'; c.lineWidth = 3; c.stroke(); } if (sel) { c.strokeStyle = '#ffd75e'; c.lineWidth = 4; rr(c, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 12); c.stroke(); }
      c.globalAlpha = st ? 1 : 0.4; slotIcon(c, sl, b.x + b.w / 2, b.y + b.h * 0.4, b.h / 58, g.col, g.col2, g.id); c.globalAlpha = 1;
      if (st) for (var k = 0; k < 5; k++) uiStar(c, b.x + 13 + k * 14, b.y + b.h - 9, 5.5, k < st);
      else { var kk = Math.min(1, n / CRAFT); c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, b.x + 8, b.y + b.h - 12, b.w - 16, 7, 3); c.fill(); if (kk > 0) { c.fillStyle = kk >= 1 ? '#7aff9a' : g.col; rr(c, b.x + 8, b.y + b.h - 12, Math.max(7, (b.w - 16) * kk), 7, 3); c.fill(); } }
    });
  });
  // what you wear now, and the set bonuses that are on
  var y1 = portGearCell(6, 0).y + 4; drawWearPanel(c, L, y1, WD, 140);
  // the selected part
  var S = game.gearSel, g0 = setInfo(S.set), st0 = partStars(S.set, S.slot), have = SAVE.frags[S.set] || 0, y2 = y1 + 148;
  c.fillStyle = 'rgba(25,14,48,.97)'; rr(c, L, y2, WD, 238, 16); c.fill(); slotIcon(c, S.slot, L + 48, y2 + 42, 1.8, g0.col, g0.col2, S.set);
  fitText(c, T('set_' + S.set) + ' · ' + T('slot_' + S.slot), L + 96, y2 + 24, 21, WD - 110, '#fff', 'left'); fitText(c, T('dropsFrom_' + S.set), L + 96, y2 + 48, 15, WD - 110, '#d8c8f0', 'left', false);
  drawDiff(c, L + 16, y2 + 82, WD - 32, 16, 19, 2);
  fitText(c, '2/4: ' + T('bonus2_' + S.set), L + 16, y2 + 142, 15, WD - 32, '#9fe7ff', 'left', false); fitText(c, '4/4: ' + T('bonus4_' + S.set), L + 16, y2 + 161, 15, WD - 32, '#9fe7ff', 'left', false);
  UI.gearAct = { x: L + 14, y: y2 + 176, w: st0 ? 318 : WD - 28, h: 56 }; UI.gearWear = { x: L + 344, y: y2 + 176, w: WD - 358, h: 56 };
  if (!st0) { var can = have >= CRAFT; drawButton(c, UI.gearAct, can ? '#3fa36b' : '#4a4060', can ? '#227a3a' : '#2c2540', T('craft', have, CRAFT), 22); }
  else if (st0 < 5) { var cost = upCost(st0), can2 = have >= cost.frags && SAVE.coins >= cost.coins; drawButton(c, UI.gearAct, can2 ? '#ff7a3a' : '#4a4060', can2 ? '#a8401a' : '#2c2540', T('upgrade', cost.frags, cost.coins), 19); }
  else drawButton(c, UI.gearAct, '#4a4060', '#2c2540', T('maxed'), 21);
  if (st0) { var worn = SAVE.equip[S.slot] === S.set; drawButton(c, UI.gearWear, worn ? '#5a4a8a' : '#4a8ef0', worn ? '#2c2050' : '#25549c', worn ? T('takeOff') : T('wear'), 21); }
}
// ───────────────────────── loop ─────────────────────────
var last = 0, acc = 0;
function frame(ts) {
  var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  var unfocused = !isTouch && !hasFocus() && inFight();
  if (unfocused) keys = {};
  if (adPaused) { render(); requestAnimationFrame(frame); return; } // an ad is playing: game frozen and muted
  if (!paused && !unfocused) {
    if (game.freeze > 0) game.freeze -= dt;
    if (game.slowT > 0) { game.slowT -= dt; if (game.slowT <= 0 && game.state === 'fight') game.slow = 1; }
    else { acc += dt * game.slow * GAME_SPEED; var n = 0; while (acc >= DT && n < 8) { stepGame(DT); acc -= DT; n++; } }
    stepFx(dt); stepToasts(dt);
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.5);
    if (game.state === 'matchEnd') game.endT += dt;
    if (game.state === 'roundEnd') game.endReal = (game.endReal || 0) + dt;
    stepCam(dt);
  }
  if (AC && musicTrack !== wantTrack()) syncMusic();
  render();
  requestAnimationFrame(frame);
}

// test hooks (no gameplay effect)
window.NMB_DEBUG = {
  game: function () { return game; }, save: function () { return SAVE; }, start: startMatch, level: startLevel, map: openMap, get levels() { return LV(); }, streets: function () { return STREETS; }, daily: startDaily, craft: craftPart, upgrade: upgradePart, arms: function () { openGear('title'); game.gearTab = 'arms'; }, armUp: upgradeWeapon, diff: partDiff, doll: dollWith, gear: function () { openGear('title'); game.gearTab = 'gear'; }, grow: growInfo, feats: openFeats, badges: function () { return BADGES.map(function (b) { return [b.id, badgeN(b), badgeTier(b)]; }); }, toasts: TOASTS, streetOpen: streetOpen,
  kb: function (v, d, fd) { KB_SCALE = v; if (d) DMG_SCALE = d; if (fd !== undefined) FALL_DMG = fd; },
  audio: function () { return { names: SFX_NAMES, loaded: Object.keys(BUF).filter(function (k) { return k !== 'music' && k !== 'title'; }), music: !!BUF.music, title: !!BUF.title, track: musicSrc ? musicTrack : null, playing: !!musicSrc, ext: AUDIO_EXT }; },
  view: function () { return { scale: scale, offX: offX, offY: offY, cam: { x: game.cam.x, y: game.cam.y, z: game.cam.z }, W: port ? VW : W, H: port ? viewH() : H, port: port }; },
  snack: eatSnacks, sign: buySign, signCost: function () { return signCost(signLv()); }, fragBuy: buyFrag, fragPrice: fragPrice, needs: setNeeds, spare: sellSpare, shop: function () { openGear('title'); game.gearTab = 'shop'; },
  // economy checks: settle one match with the real reward code, without playing it
  settle: function (o) { TOASTS.length = 0; game.mode = o.mode || 'street'; game.daily = !!o.daily; game.streetIdx = o.street || 0; game.levelIdx = o.level || 0; game.level = o.daily ? dailyLevel() : LV()[game.levelIdx]; var f = game.f[0] = makeFighter(0, 300, 1, SAVE.ch, 'p1', { team: 0 }); f.maxHp = 100; f.hp = o.won ? [0, 10, 40, 80][o.stars] : 0; f.fell = !o.clean; game.combos = 0; finishMatch(!!o.won); return game.reward; },
  today: todayKey,
  boxes: function () { return UI; }, overlay: function () { return overlay(); },
  ui: function (k) { var b = UI.P && UI.P[k] || UI[k]; return [b.x + b.w / 2, b.y + b.h / 2]; }, // centre of a button, for touch tests
  step: function (secs) { var t = 0; while (t < secs && game.state !== 'matchEnd') { if (game.state === 'roundEnd') game.endReal = (game.endReal || 0) + DT; stepGame(DT); stepFx(DT); if (game.freeze > 0) game.freeze = 0; t += DT; } return t; }, force: function (o) { game.force = o; },
  sim: function (secs, opts) {
    opts = opts || {}; var oldMute = muted; muted = true;
    startMatch('demo'); var t = 0, rounds = [];
    function reset() { game.round = 1; game.wins = [0, 0]; if (opts.stage) { STAGE_ORDER = [opts.stage]; } setupRound(); game.state = 'fight'; game.cpuSkill = opts.skill || 0.7; if (opts.mod) game.mod = opts.mod; }
    reset();
    while (t < secs) {
      stepGame(DT); t += DT; stepFx(DT); if (game.freeze > 0) game.freeze = 0;
      if (game.state === 'roundEnd') { rounds.push({ why: game.banner.text, t: Math.round(60 - game.roundT), stage: game.stage, mod: game.mod, hp: game.f.map(function (f) { return Math.round(f.hp); }), sup: game.f.map(function (f) { return f.chId; }), outs: game.f.filter(function (f) { return f.out; }).map(function (f) { return [Math.round((game.time - (f.lastHitT || -99)) * 10) / 10, f.lastKb, Math.round(P(f, 0).x), f.weapon]; }) }); reset(); }
    }
    STAGE_ORDER = ['counter', 'rooftop', 'kitchen'];
    muted = oldMute; toTitle();
    return rounds;
  },
};

// loading screen: wait (max ~6 s) for the platform SDK and the art the first screens need, with a progress bar
var loadT = 0, loadDone = false, adPaused = false;
function artProgress() { var n = 0, k = 0; for (var key in IMG) { n++; if (IMG[key].complete) k++; } return n ? k / n : 1; }
function drawLoading(c) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#120a26'; c.fillRect(0, 0, cv.width, cv.height);
  c.setTransform(scale * dpr, 0, 0, scale * dpr, offX * dpr, offY * dpr);
  if (port) c.translate(VW / 2 - 480, (VH - H) / 2);
  if (!icon(c, 'logo', 480, 200, 200)) text(c, T('title'), 480, 200, 56, '#ffd75e', 'center', '#4a1a3a');
  var k = artProgress(); c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, 300, 340, 360, 16, 8); c.fill(); c.fillStyle = '#ffd75e'; rr(c, 300, 340, Math.max(16, 360 * k), 16, 8); c.fill();
  text(c, T('loading') + ' ' + Math.round(k * 100) + '%', 480, 380, 18, '#d8c8f0');
}
function loadingFrame(ts) {
  loadT += 1 / 60; resize0(); drawLoading(ctx);
  if (loadDone && (artProgress() >= 0.98 || loadT > 6)) { ADS.loadingStop(); finishBoot(); return; }
  requestAnimationFrame(loadingFrame);
}
var resizedOnce = false; function resize0() { if (!resizedOnce) { resize(); resizedOnce = true; } }
// "Tap to play" screen (platform builds that need it): the pre-roll ad must come from a user action
function leaveSplash() {
  if (game.state !== 'splash') return;
  ADS.showPreroll && ADS.showPreroll();
  game.state = 'title'; sfx2('ui');
  if (!SAVE.tutDone && !SAVE.matches && !/[?&]notut/.test(location.search)) startTutorial();
}
function drawSplash(c) {
  dim(c, 'rgba(10,5,25,.7)');
  if (!icon(c, 'logo', 480, 190, 230)) text(c, T('title'), 480, 190, 60, '#ffd75e', 'center', '#4a1a3a');
  var k = 1 + Math.sin(game.time * 4) * 0.05; c.save(); c.translate(480, 400); c.scale(k, k);
  drawButton(c, { x: -150, y: -38, w: 300, h: 76 }, '#ff7a3a', '#a8401a', T('tapToPlay'), 30); c.restore();
}
function finishBoot() {
  loadStreetArt();
  mergeCloudSave();
  if (!game.f.length) { // (tests may already have started something)
    startMatch('demo'); game.state = 'title';
    if (ADS.wantsPreroll) { game.state = 'splash'; requestAnimationFrame(frame); return; }
    // very first visit: no menus, straight into Snack Street level 1 with step-by-step prompts
    if (!SAVE.tutDone && !SAVE.matches && !/[?&]notut/.test(location.search)) startTutorial();
  }
  requestAnimationFrame(frame);
}
function boot() {
  resize();
  ADS.pauseHook = function (on) { adPaused = on; };
  ADS.muteHook = function (on) { try { if (AC) { if (on) AC.suspend(); else if (!muted) AC.resume(); } } catch (e) {} };
  ADS.loadingStart && ADS.loadingStart();
  Promise.resolve(ADS.init()).then(function () { ADS.loadingStart(); loadDone = true; }, function () { loadDone = true; });
  requestAnimationFrame(loadingFrame);
}
if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('700 20px Fredoka'), new Promise(function (r) { setTimeout(r, 1200); })]).then(boot, boot);
else boot();
})();
