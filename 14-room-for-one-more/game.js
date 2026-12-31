// 《再挤一个！》规则。不依赖浏览器。
// 车费固定：每人每站 FARE 块。开心：另给小费 TIP。生气：付完这一站就提前下车。
(function (root) {
  'use strict';
  const STOPS = 20, EVERY = 5, SWAPS = 3, FARE = 2, TIP = 3;
  // is 自带的毛病；like / hate 看上下左右的邻座；w 出现权重；from 第几站起出现
  const P = {
    worker: { w: 6, like: ['worker'], hate: ['smelly'], zh: ['上班族', '😊 挨着上班族', '😠 旁边臭'], en: ['Office guy', '😊 by an office guy', '😠 bad smell'] },
    granny: { w: 5, candy: true, hate: ['smelly'], zh: ['发糖奶奶', '🍬 旁边的人都开心', '😠 旁边臭'], en: ['Candy granny', '🍬 cheers neighbors', '😠 bad smell'] },
    star: { w: 5, like: ['two'], hate: ['smelly'], zh: ['网红', '😊 旁边有 2 人以上', '😠 旁边臭'], en: ['Streamer', '😊 2+ neighbors', '😠 bad smell'] },
    loner: { w: 5, like: ['alone'], hate: ['two'], zh: ['社恐', '😊 旁边没人', '😠 旁边有 2 人以上'], en: ['Introvert', '😊 no neighbors', '😠 2+ neighbors'] },
    fart: { w: 5, is: 'smelly', like: ['smelly'], zh: ['放屁大叔', '💨 他很臭', '😊 臭味相投，挨着臭的'], en: ['Farty uncle', '💨 smells bad', '😊 by a smelly pal'] },
    fish: { w: 4, is: 'smelly', like: ['dog'], zh: ['卖鱼的', '💨 他很臭', '😊 挨着狗'], en: ['Fishmonger', '💨 smells bad', '😊 by a dog'] },
    perfume: { w: 5, like: ['smelly'], hate: ['loud'], zh: ['香水小姐', '😊 挨着臭的人', '😠 旁边吵'], en: ['Perfume lady', '😊 by a smelly one', '😠 noise'] },
    baby: { w: 5, is: 'loud', like: ['dog'], zh: ['带娃妈妈', '📢 娃哭，很吵', '😊 挨着狗'], en: ['Mom & baby', '📢 noisy baby', '😊 by a dog'] },
    sleepy: { w: 5, like: ['any'], hate: ['loud'], zh: ['瞌睡虫', '😊 旁边有人可以靠', '😠 旁边吵'], en: ['Sleepyhead', '😊 a shoulder nearby', '😠 noise'] },
    lover: { w: 5, like: ['lover'], hate: ['smelly'], zh: ['恋人', '😊 挨着恋人', '😠 旁边臭'], en: ['Lover', '😊 by a lover', '😠 bad smell'] },
    dog: { w: 5, like: ['dog', 'fish'], zh: ['遛狗大爷', '😊 挨着狗或卖鱼的', '从不生气'], en: ['Dog walker', '😊 by a dog or fish', 'never angry'] },
    rich: { w: 3, from: 6, rich: true, like: ['star'], hate: ['smelly', 'loud'], zh: ['大老板', '😊 挨着网红，小费翻倍', '😠 旁边臭或吵'], en: ['Big boss', '😊 by streamer, 2× tip', '😠 smell or noise'] },
    dj: { w: 3, from: 6, is: 'loud', like: ['two'], zh: ['DJ', '📢 很吵', '😊 旁边有 2 人以上'], en: ['DJ', '📢 noisy', '😊 2+ neighbors'] },
  };
  // 五条线路：租车费越来越贵，常来的客人也不同（boost 是出现权重倍数）
  const ROUTES = [
    { rent: [35, 130, 145, 155], boost: {}, zh: ['老城环线', '什么客人都有'], en: ['Old Town Loop', 'All kinds of riders'] },
    { rent: [70, 190, 205, 205], boost: { fart: 2, fish: 3, perfume: 2, dog: 1.5 }, zh: ['海鲜市场线', '臭的客人多'], en: ['Fish Market Line', 'Smelly riders'] },
    { rent: [85, 245, 275, 280], boost: { dj: 3, baby: 2, star: 2, sleepy: 1.5 }, zh: ['夜店酒吧线', '吵的客人多'], en: ['Nightclub Line', 'Noisy riders'] },
    { rent: [105, 300, 345, 355], boost: { rich: 4, worker: 1.5, star: 1.5, fart: 1.5 }, zh: ['机场商务线', '大老板多，租车费贵'], en: ['Airport Line', 'Big bosses, big rent'] },
    { rent: [125, 370, 440, 460], boost: { loner: 1.5, fart: 1.5, baby: 1.5, dj: 1.5, lover: 1.5 }, zh: ['怪人终点线', '谁都难伺候'], en: ['Weirdo Terminal', 'Nobody is easy'] },
    { rent: [125, 370, 440, 460], boost: {}, zh: ['夜班线', '每过一晚，租车费涨 3%'], en: ['Night Line', 'Rent +3% every night'] }, // 五条都跑通后开放，没有尽头
  ];
  const near = (i) => { const r = Math.floor(i / 3), c = i % 3, o = []; if (r) o.push(i - 3); if (c) o.push(i - 1); if (c < 2) o.push(i + 1); if (r < 2) o.push(i + 3); return o; };
  const NEAR = [...Array(9).keys()].map(near);
  function rnd(S) { let t = (S.seed = (S.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  const DIAG = [...Array(9).keys()].map((i) => { const r = Math.floor(i / 3), c = i % 3, o = []; for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) if (r + a >= 0 && r + a < 3 && c + b >= 0 && c + b < 3) o.push((r + a) * 3 + c + b); return o; });

  // mods：成长带来的加成，全部可省略。
  // tip 小费百分比 / ad 每站广告费 / disc 租车费折扣 / board 每上一位新客 / start 备用金 / reg {乘客: 熟客等级} / skill {move, tea, stay}
  // 套装：candyDiag more candyTip crowd crowdTip fresh okTip quiet comfy boost revive；每日：boostIs tripAdd tipAdd；出车准备：snack 新客前几站开心
  function match(cells, i, cond) { // 某个条件是由哪些邻座造成的；null = 条件不成立
    const ns = NEAR[i].filter((j) => cells[j]);
    if (cond === 'alone') return ns.length ? null : [];
    if (cond === 'any') return ns.length ? ns : null;
    if (cond === 'two') return ns.length >= 2 ? ns : null;
    const hit = ns.filter((j) => cells[j].id === cond || P[cells[j].id].is === cond); return hit.length ? hit : null;
  }
  // 每个人的心情：m = 1 开心 / 0 一般 / -1 生气，why 原因，by 是谁造成的。又爱又烦时，算生气
  function moods(cells, M = {}) {
    return cells.map((c, i) => {
      if (!c) return null; const p = P[c.id];
      if (c.tea) return { m: 1, why: 'tea', by: [] };
      for (const h of p.hate || []) { if ((h === 'smelly' && M.fresh) || ((h === 'loud' || h === 'two') && M.quiet)) continue; const by = match(cells, i, h); if (by) return { m: -1, why: h, by }; }
      const candy = NEAR[i].concat(M.candyDiag ? DIAG[i] : []).filter((j) => cells[j] && P[cells[j].id].candy); if (candy.length) return { m: 1, why: 'candy', by: candy };
      for (const l of p.like || []) { const by = match(cells, i, l); if (by) return { m: 1, why: l, by }; }
      return { m: 0, why: '', by: [] };
    });
  }
  const reg = (M, id) => (M.reg && M.reg[id]) || 0;
  // 这一站的收入：pay 每人给的，extra 改装带来的
  function income(cells, M = {}) {
    const md = moods(cells, M), full = cells.filter(Boolean).length; let tips = 0;
    const pay = cells.map((c, i) => { if (!c) return 0; if (md[i].m <= 0) { const t = md[i].m === 0 ? M.okTip || 0 : 0; tips += t; return FARE + t; } const L = reg(M, c.id), t = TIP * (P[c.id].rich ? 2 : 1) + (L >= 1 ? 1 : 0) + (L >= 3 ? 1 : 0) + (L >= 5 ? 1 : 0) + (md[i].why === 'candy' && M.candyTip ? M.candyTip : 0) + (M.crowdTip && full >= 6 ? M.crowdTip : 0) + (M.tipAdd || 0); tips += t; return FARE + t; });
    const base = pay.reduce((a, b) => a + b, 0), extra = Math.round(tips * (M.tip || 0) / 100) + (M.ad || 0) + (M.crowd && full >= 6 ? M.crowd : 0) + Math.round(base * (M.boost || 0) / 100);
    return { moods: md, pay, extra, sum: base + extra };
  }
  function seat(cells, who, at) { const out = cells.slice(); out[at] = { ...who }; return out; }

  // 教学：前三站每站只来一个人，坐到指定座位
  const LESSON = [[{ id: 'worker', trip: 8 }, 4], [{ id: 'granny', trip: 8 }, 5], [{ id: 'fart', trip: 6 }, 0]];
  function draw(S) {
    if (S.lesson && S.stop <= 3) return [{ ...LESSON[S.stop - 1][0] }];
    const M = S.mods, R = ROUTES[S.route], w = (k) => P[k].w * (R.boost[k] || 1) * (M.boostIs && P[k].is === M.boostIs ? 3 : 1) * (M.more === k ? 2.5 : 1), pool = Object.keys(P).filter((k) => (P[k].from || 1) <= S.stop || R.boost[k] > 1), out = [];
    while (out.length < 3) {
      let r = rnd(S) * pool.reduce((n, k) => n + (out.some((o) => o.id === k) ? 0 : w(k)), 0);
      for (const k of pool) { if (out.some((o) => o.id === k)) continue; r -= w(k); if (r <= 0) { const L = reg(M, k), who = { id: k, trip: Math.max(2, 5 + Math.floor(rnd(S) * 5) + (L >= 2 ? 1 : 0) + (L >= 4 ? 1 : 0) + (M.comfy || 0) + (M.tripAdd || 0)) }; if (M.snack) who.tea = M.snack; out.push(who); break; } }
    }
    return out;
  }
  function create(seed, o = {}) {
    const M = o.mods || {}, S = { v: 2, lesson: !!o.lesson, daily: o.daily || '', route: o.route || 0, shift: o.shift || 0, mods: M, seed: seed | 0, stop: 1, cells: Array(9).fill(null), money: M.start || 0, help: M.start || 0, total: 0, best: 0, rents: 0, swaps: SWAPS, skill: { ...(M.skill || {}) }, saves: M.revive ? 1 : 0, mad: 0, happy: {}, joyMax: 0, over: null, door: [] };
    S.door = draw(S); return S;
  }
  const rentOf = (route, i, shift = 0) => Math.round(ROUTES[route].rent[Math.min(i, 3)] * (1 + 0.03 * shift));
  const due = (S) => Math.ceil(rentOf(S.route, S.rents, S.shift) * (1 - (S.mods.disc || 0) / 100));
  function swap(S) { if (!S.swaps || S.over) return false; S.swaps--; S.door = draw(S); return true; }
  // 司机绝活：move 两个座位对调，换过的人多坐 1 站 / tea 请一位喝茶，4 站内都开心 / stay 留一位多坐 3 站
  function skill(S, k, a, b) {
    if (S.over || !S.skill[k] || !S.cells[a]) return false;
    if (k === 'move') { if (b === undefined || a === b) return false; [S.cells[a], S.cells[b]] = [S.cells[b], S.cells[a]]; for (const i of [a, b]) if (S.cells[i]) S.cells[i] = { ...S.cells[i], trip: S.cells[i].trip + 1 }; }
    if (k === 'tea') S.cells[a] = { ...S.cells[a], tea: 4 };
    if (k === 'stay') S.cells[a] = { ...S.cells[a], trip: S.cells[a].trip + 3 };
    S.skill[k]--; return true;
  }

  // 开完一站后谁还在车上
  function after(cells, md) {
    const off = [], left = cells.map((c, i) => {
      if (!c) return null; const n = { ...c, trip: c.trip - 1 }; if (n.tea) { n.tea--; if (!n.tea) delete n.tea; }
      if (md[i].m < 0) { off.push([i, 'mad']); return null; }
      if (n.trip <= 0) { off.push([i, 'home']); return null; } return n;
    });
    return { left, off };
  }
  // 让 door[pick] 坐到 at（pick=-1 表示不拉客），然后开一站
  function drive(S, pick, at) {
    if (S.over) return null; const ev = { kicked: null };
    if (pick >= 0) { ev.kicked = S.cells[at] ? S.cells[at].id : null; S.cells = seat(S.cells, S.door[pick], at); }
    ev.cells = S.cells.map((c) => (c ? { ...c } : null)); Object.assign(ev, income(S.cells, S.mods)); if (pick >= 0 && S.mods.board) { ev.extra += S.mods.board; ev.sum += S.mods.board; }
    S.help += ev.sum - income(ev.cells, {}).sum; S.money += ev.sum; S.total += ev.sum; S.best = Math.max(S.best, ev.sum); let joy = 0; ev.moods.forEach((m, i) => { if (m && m.m > 0) { joy++; const id = S.cells[i].id; S.happy[id] = (S.happy[id] || 0) + 1; } }); S.joyMax = Math.max(S.joyMax, joy);
    const a = after(S.cells, ev.moods); S.cells = a.left; ev.off = a.off; S.mad += a.off.filter((o) => o[1] === 'mad').length;
    if (S.stop % EVERY === 0) {
      ev.rent = due(S); ev.paid = S.money >= ev.rent; if (!ev.paid && S.saves) { S.saves--; ev.paid = ev.saved = true; S.money = ev.rent; } if (!ev.paid) { S.over = 'fired'; return ev; }
      S.help += rentOf(S.route, S.rents, S.shift) - ev.rent; S.money -= ev.rent; S.rents++; S.swaps++; if (S.stop >= STOPS) { S.over = 'win'; return ev; }
    }
    S.stop++; S.door = draw(S); return ev;
  }

  root.Bus = { STOPS, EVERY, ROUTES, FARE, TIP, LESSON, P, NEAR, moods, income, after, seat, create, due, swap, skill, drive, rnd, rentOf };
  if (typeof module !== 'undefined') module.exports = root.Bus;
})(typeof window !== 'undefined' ? window : globalThis);
