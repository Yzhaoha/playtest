// 成长：碎片 → 部件 → 套装，熟客，司机绝活，任务。不依赖浏览器，可在 Node 里实测。
(function (root) {
  'use strict';
  const B = root.Bus || require('./game.js');
  // 五个改装位置。星级跟着位置走，换套装不会亏
  const SLOTS = {
    seat: { key: 'tip', per: 8, zh: ['座椅', (n) => `坐得舒服，小费 +${n}%`], en: ['Seats', (n) => `Comfy: tips +${n}%`] },
    body: { key: 'ad', per: 1, zh: ['车身', (n) => `车身贴广告，每站 +${n} 块`], en: ['Body', (n) => `Ads on the side: +${n} per stop`] },
    wheel: { key: 'disc', per: 3, zh: ['车轮', (n) => `车况好，租车费便宜 ${n}%`], en: ['Wheels', (n) => `Good shape: rent -${n}%`] },
    roof: { key: 'board', per: 1, zh: ['车顶招牌', (n) => `招牌醒目，每上一位新客多赚 ${n} 块`], en: ['Roof sign', (n) => `Eye-catching: +${n} per new rider`] },
    cap: { key: 'start', per: 12, zh: ['司机制服', (n) => `车行信得过你，开局先给 ${n} 块`], en: ['Uniform', (n) => `The boss trusts you: start with ${n}`] },
  };
  const SK = Object.keys(SLOTS), STAR = [25, 60, 110, 180, 280], PART = 50;
  // 套装：凑 3 件、5 件各有一个改变玩法的效果。need = 通关第几条线路后开放
  const SETS = {
    candy: { need: 0, three: { candyDiag: true, more: 'granny' }, five: { candyTip: 2 }, zh: ['糖果巴士', '奶奶来得更勤，斜对角也吃得到糖', '有糖吃的人，小费多给 2 块'], en: ['Candy Bus', 'More grannies, candy reaches diagonals', 'Candy riders tip +2'] },
    party: { need: 1, three: { crowd: 6 }, five: { crowdTip: 2 }, zh: ['派对夜车', '车上满 6 人，每站多赚 6 块', '车上满 6 人，开心的人小费多给 2 块'], en: ['Party Bus', '6+ riders: +6 per stop', '6+ riders: happy ones tip +2'] },
    fresh: { need: 2, three: { fresh: true }, five: { okTip: 2 }, zh: ['森林清风', '车里空气清新，没人再嫌臭', '心情一般的人，也给 2 块小费'], en: ['Forest Breeze', 'Fresh air: nobody minds smells', 'Riders in a so-so mood tip 2 too'] },
    quiet: { need: 3, three: { quiet: true, comfy: 1 }, five: { comfy: 3 }, zh: ['静音商务', '座位有隔板，没人嫌吵嫌挤，还多坐 1 站', '更舒服了，每位乘客改成多坐 3 站'], en: ['Silent Business', 'Private seats: no noise or crowd anger, 1 more stop', 'Even comfier: 3 more stops instead'] },
    gold: { need: 4, three: { boost: 15 }, five: { revive: true }, zh: ['黄金巴士', '名气大，每站总收入 +15%', '交不上租车费时，车行放你一次'], en: ['Golden Bus', 'Famous: all income +15%', 'Miss the rent once and keep driving'] },
  };
  // 熟客：让同一种乘客开心的次数够了就升级
  const REG = [20, 60, 140, 280, 500], REGTXT = { zh: ['开心时小费 +1', '多坐 1 站', '开心时小费再 +1', '再多坐 1 站', '开心时小费再 +1'], en: ['Tips +1 when happy', 'Rides 1 stop longer', 'Another +1 tip', '1 more stop', 'Another +1 tip'] };
  const SKILLS = {
    move: { uses: 3, icon: '🔄', zh: ['换座', '两个座位的人对调，空位也行。换过的人多坐 1 站'], en: ['Move', 'Swap two seats, empty ones too. Movers stay 1 stop longer'] },
    tea: { uses: 3, icon: '🍵', zh: ['请喝茶', '请一位乘客喝茶，接下来 4 站都开心'], en: ['Tea', 'One rider is happy for 4 stops'] },
    stay: { uses: 2, icon: '🎫', zh: ['留客', '送一位乘客车票，多坐 3 站'], en: ['Ticket', 'One rider stays 3 more stops'] },
  };
  const SKILLCOST = [60, 160, 320];
  const DAILY = [
    { mods: { boostIs: 'smelly' }, zh: ['臭味日', '臭的客人特别多'], en: ['Stinky Day', 'Lots of smelly riders'] },
    { mods: { tripAdd: -2, tipAdd: 2 }, zh: ['短途日', '每人少坐 2 站，小费多给 2 块'], en: ['Short Trips', 'Riders leave 2 stops sooner, tip +2'] },
    { mods: { boostIs: 'loud' }, zh: ['吵闹日', '吵的客人特别多'], en: ['Noisy Day', 'Lots of noisy riders'] },
  ];
  // 出车准备：只管下一局，每局都能买，价格跟着线路涨
  const PREPS = {
    wash: { icon: '🧽', price: 16, mods: { tipAdd: 1 }, zh: ['洗车', '开心的人小费 +1'], en: ['Wash', 'Happy riders tip +1'] },
    snack: { icon: '🍪', price: 16, mods: { snack: 2 }, zh: ['备零食', '新客头 2 站都开心'], en: ['Snacks', 'New riders start happy for 2 stops'] },
    tune: { icon: '🛢️', price: 16, mods: { disc: 10 }, zh: ['做保养', '租车费便宜 10%'], en: ['Tune-up', 'Rent -10%'] },
  };
  const mult = (route, shift = 0) => 1 + Math.min(4, route) * 0.35 + 0.03 * shift;
  const prepCost = (s, k, route = s.route) => Math.round(PREPS[k].price * mult(route, route === 5 ? s.shift : 0));
  // 老司机等级：五条线路跑通后开放，不封顶，越升越贵
  const vetCost = (s) => 120 + 25 * s.vet;
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const GOALS = [
    { id: 'first', pay: 30, n: 1, v: (s) => s.stats.runs, zh: '跑完第一趟车', en: 'Finish your first run' },
    { id: 'joy6', pay: 40, n: 6, v: (s) => s.stats.joy, zh: '同一站让 6 个人开心', en: '6 happy riders at one stop' },
    { id: 'joy8', pay: 80, n: 8, v: (s) => s.stats.joy, zh: '同一站让 8 个人开心', en: '8 happy riders at one stop' },
    { id: 'nomad', pay: 60, n: 1, v: (s) => s.stats.clean, zh: '一个人都没气走，开到终点', en: 'Reach the end with nobody storming off' },
    { id: 'best60', pay: 60, n: 60, v: (s) => s.stats.best, zh: '一站收入 60 块', en: 'Earn 60 at one stop' },
    { id: 'part3', pay: 40, n: 3, v: (s) => Object.values(s.own).flat().length, zh: '造好 3 个部件', en: 'Build 3 parts' },
    { id: 'set5', pay: 100, n: 5, v: (s) => Math.max(0, ...Object.keys(SETS).map((k) => (s.own[k] || []).length)), zh: '凑齐一套改装', en: 'Complete a set' },
    { id: 'star15', pay: 120, n: 15, v: (s) => sum(s.star), zh: '改装总共 15 颗星', en: '15 stars in total' },
    { id: 'reg3', pay: 60, n: 1, v: (s) => Object.keys(B.P).filter((k) => regLevel(s, k) >= 3).length, zh: '有一种熟客升到 3 级', en: 'One regular at level 3' },
    { id: 'reg13', pay: 120, n: 13, v: (s) => Object.keys(B.P).filter((k) => regLevel(s, k) >= 1).length, zh: '13 种乘客都成为熟客', en: 'Make all 13 riders regulars' },
    { id: 'route3', pay: 100, n: 3, v: (s) => s.clear, zh: '跑通 3 条线路', en: 'Clear 3 lines' },
    { id: 'route5', pay: 300, n: 5, v: (s) => s.clear, zh: '跑通全部 5 条线路', en: 'Clear all 5 lines' },
  ];

  const blank = () => ({ v: 1, gear: 0, route: 0, clear: 0, shift: 0, vet: 0, star: { seat: 0, body: 0, wheel: 0, roof: 0, cap: 0 }, own: {}, fit: {}, reg: {}, skill: {}, goals: {}, daily: '', stats: { runs: 0, wins: 0, joy: 0, best: 0, clean: 0 } });
  function load(raw) { // 存档坏了或缺项，都补成能用的
    const s = blank(), int = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x)) || 0)); if (!raw || typeof raw !== 'object') return s; const o = (x) => (x && typeof x === 'object' ? x : {});
    s.gear = int(raw.gear, 1e7); s.clear = int(raw.clear, 5); s.route = Math.min(int(raw.route, 5), s.clear); s.shift = int(raw.shift, 9999); s.vet = int(raw.vet, 9999); s.daily = typeof raw.daily === 'string' ? raw.daily : '';
    for (const k of SK) { s.star[k] = int(o(raw.star)[k], 5); }
    for (const k in SETS) { const l = o(raw.own)[k]; if (Array.isArray(l)) s.own[k] = SK.filter((x) => l.includes(x)); }
    for (const k of SK) { const f = o(raw.fit)[k]; if (SETS[f] && (s.own[f] || []).includes(k)) s.fit[k] = f; }
    for (const k in B.P) s.reg[k] = int(o(raw.reg)[k], 1e6); for (const k in SKILLS) s.skill[k] = int(o(raw.skill)[k], 3);
    for (const g of GOALS) if (o(raw.goals)[g.id]) s.goals[g.id] = 1; for (const k in s.stats) s.stats[k] = int(o(raw.stats)[k], 1e7); return s;
  }
  function regLevel(s, id) { const n = s.reg[id] || 0; return REG.filter((x) => n >= x).length; }
  const pieces = (fit) => { const n = {}; for (const k of SK) if (fit[k]) n[fit[k]] = (n[fit[k]] || 0) + 1; return n; };
  function mods(s) { // 把存档换算成一局里的加成
    const M = { reg: {}, skill: {} }; for (const k of SK) if (s.star[k]) M[SLOTS[k].key] = s.star[k] * SLOTS[k].per;
    const n = pieces(s.fit); for (const k in n) { if (n[k] >= 3) Object.assign(M, SETS[k].three); if (n[k] >= 5) Object.assign(M, SETS[k].five); }
    if (s.vet) M.boost = (M.boost || 0) + s.vet;
    for (const k in B.P) { const l = regLevel(s, k); if (l) M.reg[k] = l; } for (const k in SKILLS) if (s.skill[k]) M.skill[k] = s.skill[k] * SKILLS[k].uses; return M;
  }
  // 三种花碎片的地方，成功返回 true
  const pay = (s, n) => (s.gear >= n ? ((s.gear -= n), true) : false);
  const starUp = (s, k) => s.star[k] < 5 && pay(s, STAR[s.star[k]]) && !!++s.star[k];
  const open = (s, set) => s.clear >= SETS[set].need;
  function build(s, set, k) { if (!open(s, set) || (s.own[set] || []).includes(k) || !pay(s, PART)) return false; (s.own[set] = s.own[set] || []).push(k); s.fit[k] = set; return true; }
  function wear(s, set, k) { if (set && !(s.own[set] || []).includes(k)) return false; if (set) s.fit[k] = set; else delete s.fit[k]; return true; }
  const skillUp = (s, k) => (s.skill[k] || 0) < 3 && pay(s, SKILLCOST[s.skill[k] || 0]) && !!(s.skill[k] = (s.skill[k] || 0) + 1);
  const vetUp = (s) => s.clear >= 5 && pay(s, vetCost(s)) && !!++s.vet;
  const addMods = (M, x) => { const o = { ...M }; for (const k in x) o[k] = typeof x[k] === 'number' ? (o[k] || 0) + x[k] : x[k]; return o; };
  // 买出车准备：要么全买下，要么一分不扣
  function prep(s, list, route = s.route) { const c = list.reduce((n, k) => n + prepCost(s, k, route), 0); if (!pay(s, c)) return null; return list.reduce((M, k) => addMods(M, PREPS[k].mods), {}); }
  const claimable = (s) => GOALS.filter((g) => !s.goals[g.id] && g.v(s) >= g.n);
  function claim(s, id) { const g = claimable(s).find((x) => x.id === id); if (!g) return 0; s.goals[id] = 1; s.gear += g.pay; return g.pay; }
  const dailyOf = (day) => { let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) | 0; h = Math.abs(h); return { seed: h, kind: DAILY[h % 3], route: 0 }; };
  // 一局结束：发碎片、涨熟客、开新线路。返回清单给结算页用
  function settle(s, S) {
    const win = S.over === 'win', out = { gear: 0, reg: [], opened: false, daily: 0 }; out.gear = Math.round((S.stop + S.rents * 6 + (win ? 20 : 0)) * mult(S.route, S.shift));
    for (const k in S.happy) { const a = regLevel(s, k); s.reg[k] = (s.reg[k] || 0) + S.happy[k]; const b = regLevel(s, k); if (b > a) out.reg.push([k, b]); }
    if (S.daily && s.daily !== S.daily) { out.daily = win ? 80 : S.rents >= 2 ? 40 : 0; if (out.daily) s.daily = S.daily; }
    if (win && !S.daily && S.route === 5 && S.shift === s.shift) { s.shift++; out.night = s.shift; }
    if (!win && !S.daily && S.route === 5 && S.shift === s.shift && s.shift) { s.shift--; out.nightBack = s.shift + 1; } // 输了退一晚，不会一直卡住
    if (win && !S.daily && s.clear < 5 && S.route === s.clear) { s.clear++; out.opened = true; s.route = s.clear; }
    s.gear += out.gear + out.daily; const t = s.stats; t.runs++; if (win) t.wins++; if (win && !S.mad) t.clean++; t.joy = Math.max(t.joy, S.joyMax); t.best = Math.max(t.best, S.best); return out;
  }
  root.Growth = { SLOTS, SK, SETS, STAR, PART, REG, REGTXT, SKILLS, SKILLCOST, GOALS, DAILY, blank, load, regLevel, pieces, mods, starUp, build, wear, open, skillUp, PREPS, prepCost, prep, vetCost, vetUp, addMods, claimable, claim, dailyOf, settle };
  if (typeof module !== 'undefined') module.exports = root.Growth;
})(typeof window !== 'undefined' ? window : globalThis);
