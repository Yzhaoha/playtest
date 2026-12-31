// 车场主页和成长页面。局内玩法在 main.js
(() => {
  'use strict';
  const B = Bus, G = Growth, $ = (i) => document.getElementById(i);
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不了就只在本次有效 */ } };
  const TX = {
    zh: { t: '再挤一个！', tabs: { fit: ['🔧', '改装'], reg: ['❤️', '熟客'], skill: ['✋', '绝活'], goal: ['📋', '任务'] }, go: '开车！', cont: (n) => `接着开（第 ${n} 站）`, anew: '不要这局了，重新开', daily: '每日挑战', dailyDone: '今天已领奖', dailyPay: '过关 +80 碎片，开过 10 站 +40', how: '怎么玩', line: (n) => `第 ${n} 条线路`, locked: (n) => `跑通第 ${n} 条线路后开放`, rent: (a) => `租车费 ${a.join('、')} 块`, cleared: '已跑通', back: '回车场',
      sub: { fit: (n) => `${n} / 25 颗星`, reg: (n) => `${n} / 13 位熟客`, skill: (n) => `${n} / 9 级`, goal: (n) => (n ? `${n} 个可领奖` : '拿碎片') }, gear: '碎片', max: '满级', now: '现在', next: '升星后', none: '还没有加成', starsT: '升星：每个位置越升越强', starsN: '星级跟着位置走，换套装不会丢', setsT: '套装：凑 3 件、5 件有特别效果', p3: '3 件', p5: '5 件', build: '造', wear: '换上', on: '已装', all: '整套换上', worn: '车现在的样子', seeing: (n) => `${n}整套的样子`,
      regN: '让同一种乘客开心，攒够次数就变熟客，打扮也会变', regNext: (a, b) => `${a} / ${b} 次`, regGo: '下一级：', skillN: '开车时能用的本事，每局次数用完为止。学会后车门上会贴贴纸', skillU: (n) => `每局 ${n} 次`, skill0: '还没学会', learn: '学会', up: '升级', claim: '领', got: '已领', trialT: '试车场：同样的客人，看改装差多少', trialN: '都跑“海鲜市场线”，不影响存档，也没有奖励', trial: ['没改装', '糖果 3 件 + 1 星', '黄金整套 + 满级'], prep: '出车准备（只管这一局）', night: (n) => `第 ${n} 晚`, vetT: '老司机等级：不封顶', vetD: (n) => `每站总收入 +${n}%，车牌上的数字跟着变`, vetL: (n) => `${n} 级`, vet0: '跑通 5 条线路后开放', musT: '选背景音乐', off: '关', sfx: (b) => `音效：${b ? '开' : '关'}`, close: '好了' },
    en: { t: 'Room for One More', tabs: { fit: ['🔧', 'Upgrades'], reg: ['❤️', 'Regulars'], skill: ['✋', 'Skills'], goal: ['📋', 'Goals'] }, go: 'Drive!', cont: (n) => `Continue (stop ${n})`, anew: 'Drop this run, start over', daily: 'Daily', dailyDone: 'Claimed today', dailyPay: 'Win +80 scrap, 10 stops +40', how: 'How to play', line: (n) => `Line ${n}`, locked: (n) => `Clear line ${n} to open`, rent: (a) => `Rent ${a.join(', ')}`, cleared: 'Cleared', back: 'Depot',
      sub: { fit: (n) => `${n} / 25 stars`, reg: (n) => `${n} / 13 regulars`, skill: (n) => `${n} / 9 levels`, goal: (n) => (n ? `${n} to claim` : 'Earn scrap') }, gear: 'scrap', max: 'Max', now: 'Now', next: 'Next', none: 'No bonus yet', starsT: 'Stars: every star makes a slot stronger', starsN: 'Stars stay with the slot when you change sets', setsT: 'Sets: 3 and 5 pieces unlock special effects', p3: '3 pcs', p5: '5 pcs', build: 'Build', wear: 'Fit', on: 'Fitted', all: 'Fit whole set', worn: 'Your bus now', seeing: (n) => `Full ${n} look`,
      regN: 'Keep the same kind of rider happy and they become a regular, and dress up', regNext: (a, b) => `${a} / ${b}`, regGo: 'Next: ', skillN: 'Tricks you can use while driving, limited per run. Learned ones go on your bus door', skillU: (n) => `${n} per run`, skill0: 'Not learned', learn: 'Learn', up: 'Upgrade', claim: 'Claim', got: 'Done', trialT: 'Test track: same riders, different bus', trialN: 'All on the Fish Market Line. No rewards, your save is safe', trial: ['No upgrades', 'Candy 3 pcs + 1 star', 'Full gold, maxed'], prep: 'Prep (this run only)', night: (n) => `Night ${n}`, vetT: 'Veteran level: no limit', vetD: (n) => `All income +${n}%, shown on your plate`, vetL: (n) => `Lv ${n}`, vet0: 'Clear all 5 lines to open', musT: 'Pick the music', off: 'Off', sfx: (b) => `Sounds: ${b ? 'on' : 'off'}`, close: 'Done' },
  };
  let s = G.load(get('bus3-save', null)), lang = get('bus-language', 'zh') === 'en' ? 'en' : 'zh', tab = 'fit', view = null, api = null, want = [];
  // 车窗里坐最熟的三位客人
  const lv = (id) => G.regLevel(s, id), riders = () => { const l = ['granny', 'dj', 'lover'], top = Object.keys(B.P).filter(lv).sort((a, b) => s.reg[b] - s.reg[a]); return top.concat(l.filter((x) => !top.includes(x))).slice(0, 3); };
  const T = () => TX[lang], keep = () => put('bus3-save', s), day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, sumStar = () => G.SK.reduce((n, k) => n + s.star[k], 0);
  const canFit = () => G.SK.some((k) => s.star[k] < 5 && s.gear >= G.STAR[s.star[k]]) || (s.gear >= G.PART && Object.keys(G.SETS).some((x) => G.open(s, x) && (s.own[x] || []).length < 5));
  const canVet = () => s.clear >= 5 && s.gear >= G.vetCost(s), prepSum = () => want.reduce((n, k) => n + G.prepCost(s, k), 0);
  const canSkill = () => Object.keys(G.SKILLS).some((k) => s.skill[k] < 3 && s.gear >= G.SKILLCOST[s.skill[k]]);
  const dots = () => ({ fit: canFit() || canVet(), reg: false, skill: canSkill(), goal: G.claimable(s).length > 0 });
  const stars = (n) => `<span class="st" aria-label="${n}/5"><b>${'★'.repeat(n)}</b>${'★'.repeat(5 - n)}</span>`, gear = (n) => `<span class="gr">⚙️${n}</span>`;
  const full = (x) => Object.fromEntries(G.SK.map((k) => [k, x]));

  function icon(k, set, star) {
    if (k === 'cap') return `<i class="ic face">${driverArt(set)}</i>`; if (k === 'wheel') return `<i class="ic">${wheelArt(set, star)}</i>`;
    if (k === 'seat') return `<i class="ic" style='background:${seatArt(set, star)} center/100% 100%'></i>`; const c = SETART[set || 'none'];
    if (k === 'body') return `<i class="ic"><b class="bd" style="background:${c.body};border-color:${c.dark}"><u style="background:${c.dark}"></u></b></i>`;
    return `<i class="ic rf">${roofArt(set)}<b style="border-color:${c.body}">1</b></i>`;
  }
  function renderHome() {
    const t = T(), r = B.ROUTES[s.route], run = api.run(), lock = s.route > s.clear, d = dots(), nReg = Object.keys(B.P).filter((k) => G.regLevel(s, k)).length, dk = G.dailyOf(day()).kind[lang], got = s.daily === day();
    $('hTitle').textContent = t.t; $('hGear').innerHTML = gear(s.gear); $('hLang').textContent = lang === 'zh' ? 'EN' : '中文'; $('hBus').innerHTML = busArt(s.fit, s.star, riders(), t.t, s.vet, s.skill, lv);
    $('line').innerHTML = `<button id="lp" aria-label="◀" ${s.route ? '' : 'disabled'}>◀</button><div><small>${s.route === 5 ? t.night(s.shift + 1) : t.line(s.route + 1)}${s.route < s.clear ? ` · ✔ ${t.cleared}` : ''}</small><b>${r[lang][0]}</b><small>${lock ? '🔒 ' + t.locked(s.route) : `${r[lang][1]} · ${t.rent(r.rent.map((x, i) => B.rentOf(s.route, i, s.route === 5 ? s.shift : 0)))}`}</small></div><button id="ln" aria-label="▶" ${s.route < 5 ? '' : 'disabled'}>▶</button>`;
    $('lp').onclick = () => { s.route--; renderHome(); }; $('ln').onclick = () => { s.route++; renderHome(); };
    if (lock) want = []; while (prepSum() > s.gear) want.pop(); $('prep').hidden = !!run || lock || s.clear < 1;
    $('prep').innerHTML = `<small>${t.prep}</small>` + Object.keys(G.PREPS).map((k) => { const on = want.includes(k), c = G.prepCost(s, k); return `<button data-prep="${k}" aria-pressed="${on}" class="${on ? 'sel' : ''}" ${!on && prepSum() + c > s.gear ? 'disabled' : ''}><b>${G.PREPS[k].icon} ${G.PREPS[k][lang][0]}</b><i>${on ? '✔ ' : ''}⚙️${c}</i><small>${G.PREPS[k][lang][1]}</small></button>`; }).join('');
    $('go').textContent = run ? t.cont(run.stop) : t.go; $('go').disabled = !run && lock; $('go').onclick = () => (run ? api.resume() : (keep(), api.start())); $('line').hidden = !!run;
    $('anew').hidden = !run; $('anew').textContent = t.anew; $('anew').onclick = () => { api.drop(); renderHome(); };
    $('daily').innerHTML = `<b>📅 ${t.daily}：${dk[0]}</b><small>${dk[1]}<br>${got ? '✔ ' + t.dailyDone : t.dailyPay}</small>${got ? '' : '<i class="dot"></i>'}`; $('daily').onclick = () => api.daily(day()); $('daily').hidden = !!run;
    const sub = { fit: sumStar(), reg: nReg, skill: Object.values(s.skill).reduce((a, b) => a + b, 0), goal: G.claimable(s).length };
    $('grow').innerHTML = Object.keys(t.tabs).map((k) => `<button data-tab="${k}"><span>${t.tabs[k][0]}</span><b>${t.tabs[k][1]}</b><small>${t.sub[k](sub[k])}</small>${d[k] ? '<i class="dot"></i>' : ''}</button>`).join('');
    $('hHow').textContent = '❔ ' + t.how; $('hHow').onclick = () => api.teach();
  }
  function fitPage() {
    const t = T(), n = G.pieces(s.fit), x = view || Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'candy', set = G.SETS[x], own = s.own[x] || [], op = G.open(s, x), tx = set[lang];
    return `<h3>${t.setsT}</h3><div class="sets">${Object.keys(G.SETS).map((k) => `<button data-set="${k}" class="${k === x ? 'sel' : ''}" style="--c:${SETART[k].body};--k:${SETART[k].dark}">${G.open(s, k) ? '' : '🔒'}${G.SETS[k][lang][0]}<small>${(s.own[k] || []).length}/5</small></button>`).join('')}</div>
      <div class="box"><p class="${(n[x] || 0) >= 3 ? 'act' : ''}"><b>${t.p3}</b>${tx[1]}${(n[x] || 0) >= 3 ? ' ✔' : ''}</p><p class="${(n[x] || 0) >= 5 ? 'act' : ''}"><b>${t.p5}</b>${tx[2]}${(n[x] || 0) >= 5 ? ' ✔' : ''}</p>
      ${op ? `<div class="parts">${G.SK.map((k) => { const has = own.includes(k), on = s.fit[k] === x; return `<button data-part="${k}" class="${on ? 'on' : ''}" ${on || (!has && s.gear < G.PART) ? 'disabled' : ''}>${icon(k, x, s.star[k])}<b>${G.SLOTS[k][lang][0]}</b><small>${on ? t.on : has ? t.wear : `${t.build} ⚙️${G.PART}`}</small></button>`; }).join('')}</div>${own.length > 1 && own.some((k) => s.fit[k] !== x) ? `<button class="wide" id="allon">${t.all}</button>` : ''}` : `<p>🔒 ${t.locked(set.need)}</p>`}</div>
      <h3>${t.starsT}</h3><p class="nt">${t.starsN}</p>${G.SK.map((k) => { const l = s.star[k], S = G.SLOTS[k], f = S[lang][1]; return `<div class="row">${icon(k, s.fit[k], l)}<div><b>${S[lang][0]}</b> ${stars(l)}<small>${t.now}：${l ? f(l * S.per) : t.none}</small>${l < 5 ? `<small class="nx">${t.next}：${f((l + 1) * S.per)}</small>` : ''}</div><button data-star="${k}" ${l >= 5 || s.gear < G.STAR[l] ? 'disabled' : ''}>${l >= 5 ? t.max : `⚙️${G.STAR[l]}`}</button></div>`; }).join('')}<h3>${t.vetT}</h3><div class="row"><i class="ic big">🏅</i><div><b>${t.vetL(s.vet)}</b><small>${s.clear < 5 ? '🔒 ' + t.vet0 : `${t.now}：${t.vetD(s.vet)}`}</small>${s.clear < 5 ? '' : `<small class="nx">${t.regGo}${t.vetD(s.vet + 1)}</small>`}</div><button data-vet="1" ${canVet() ? '' : 'disabled'}>⚙️${G.vetCost(s)}</button></div>`;
  }
  const pages = {
    fit: fitPage,
    reg() { const t = T(); return `<p class="nt">${t.regN}</p><div class="regs">${Object.keys(B.P).map((k) => { const l = G.regLevel(s, k), n = s.reg[k] || 0; return `<div class="rg"><span>${art(k, l ? 1 : 0, l)}</span><div><b>${B.P[k][lang][0]}</b> <em>${'❤️'.repeat(l)}${'🤍'.repeat(5 - l)}</em>${l < 5 ? `<div class="pb"><i style="width:${(n / G.REG[l]) * 100}%"></i></div><small>${t.regNext(n, G.REG[l])} · ${t.regGo}${G.REGTXT[lang][l]}</small>` : `<small>${t.max}</small>`}</div></div>`; }).join('')}</div>`; },
    skill() { const t = T(); return `<p class="nt">${t.skillN}</p>${Object.keys(G.SKILLS).map((k) => { const l = s.skill[k], S = G.SKILLS[k]; return `<div class="row"><i class="ic big">${l ? stickerArt(k, l) : S.icon}</i><div><b>${S[lang][0]}</b><small>${S[lang][1]}</small><small>${t.now}：${l ? t.skillU(l * S.uses) : t.skill0}</small>${l < 3 ? `<small class="nx">${t.regGo}${t.skillU((l + 1) * S.uses)}</small>` : ''}</div><button data-skill="${k}" ${l >= 3 || s.gear < G.SKILLCOST[l] ? 'disabled' : ''}>${l >= 3 ? t.max : `${l ? t.up : t.learn} ⚙️${G.SKILLCOST[l]}`}</button></div>`; }).join('')}`; },
    goal() { const t = T(); const done = (g) => (s.goals[g.id] ? 2 : g.v(s) >= g.n ? 0 : 1); return `${G.GOALS.slice().sort((a, b) => done(a) - done(b)).map((g) => { const v = Math.min(g.n, g.v(s)), d = done(g); return `<div class="row ${d === 2 ? 'dim' : ''}"><div><b>${g[lang]}</b><div class="pb"><i style="width:${(v / g.n) * 100}%"></i></div><small>${v} / ${g.n}</small></div><button data-goal="${g.id}" ${d ? 'disabled' : ''}>${d === 2 ? t.got : `${t.claim} ⚙️${g.pay}`}</button></div>`; }).join('')}<h3>${t.trialT}</h3><p class="nt">${t.trialN}</p><div class="tri">${t.trial.map((x, i) => `<button data-trial="${i}">${x}</button>`).join('')}</div>`; },
  };
  function renderPanel() {
    const t = T(), d = dots(), top = $('page').scrollTop; $('pBack').textContent = '← ' + t.back; $('pGear').innerHTML = gear(s.gear);
    $('tabs').innerHTML = Object.keys(t.tabs).map((k) => `<button data-tab="${k}" class="${k === tab ? 'sel' : ''}">${t.tabs[k][0]} ${t.tabs[k][1]}${d[k] ? '<i class="dot"></i>' : ''}</button>`).join('');
    $('pBus').hidden = tab !== 'fit' && tab !== 'skill'; if (!$('pBus').hidden) $('pBus').innerHTML = busArt(view ? full(view) : s.fit, s.star, riders(), t.t, s.vet, s.skill, lv) + `<small>${view ? t.seeing(G.SETS[view][lang][0]) : t.worn}</small>`;
    $('page').innerHTML = pages[tab](); $('page').scrollTop = top;
  }
  $('prep').onclick = (e) => { const b = e.target.closest('[data-prep]'); if (!b) return; const k = b.dataset.prep; want = want.includes(k) ? want.filter((x) => x !== k) : want.concat(k); api.beep(0); renderHome(); };
  const openTab = (k) => { tab = k; view = null; $('home').hidden = true; $('panel').hidden = false; $('page').scrollTop = 0; renderPanel(); };
  const show = () => { $('panel').hidden = true; $('app').hidden = true; $('home').hidden = false; if (s.route > s.clear) s.route = s.clear; renderHome(); };
  $('grow').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) openTab(b.dataset.tab); }; $('tabs').onclick = $('grow').onclick; $('pBack').onclick = show;
  $('page').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; let ok = false;
    if (d.set) { view = d.set; ok = true; }
    if (d.part) { const x = view || document.querySelector('.sets .sel').dataset.set; ok = (s.own[x] || []).includes(d.part) ? G.wear(s, x, d.part) : G.build(s, x, d.part); if (ok) view = null; if (ok) keepSet = x; }
    if (b.id === 'allon') { const x = document.querySelector('.sets .sel').dataset.set; for (const k of s.own[x]) s.fit[k] = x; ok = true; view = null; }
    if (d.vet) ok = G.vetUp(s); if (d.star) ok = G.starUp(s, d.star); if (d.skill) ok = G.skillUp(s, d.skill); if (d.goal) ok = G.claim(s, d.goal) > 0;
    if (d.trial) return api.trial(+d.trial);
    if (ok) { api.beep(d.set ? 0 : 1); keep(); if (keepSet) { view = keepSet; keepSet = null; renderPanel(); $('pBus').innerHTML = busArt(s.fit, s.star, riders(), T().t, s.vet, s.skill, lv) + `<small>${T().worn}</small>`; } else renderPanel(); if (!d.set) { $('pBus').classList.remove('bump'); void $('pBus').offsetWidth; $('pBus').classList.add('bump'); } }
  };
  let keepSet = null;
  function music() {
    const t = T(), now = Music.now; $('mus').hidden = false;
    $('mus').innerHTML = `<div><h2>${t.musT}</h2>${[t.off, ...Music.SONGS.map((x) => x[lang])].map((n, i) => `<button data-m="${i}" class="${i === now ? 'sel' : ''}">${i ? '♪ ' : ''}${n}</button>`).join('')}<button id="sfx">${t.sfx(get('bus-sfx', true))}</button><button id="mOk">${t.close}</button></div>`;
  }
  $('mus').onclick = (e) => { const b = e.target.closest('button'); if (e.target === $('mus') || (b && b.id === 'mOk')) { $('mus').hidden = true; return; } if (!b) return; if (b.id === 'sfx') put('bus-sfx', !get('bus-sfx', true)); else { Music.play(+b.dataset.m); put('bus-music', +b.dataset.m); } music(); };
  $('hMus').onclick = music;
  $('hLang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; put('bus-language', lang); document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'; document.title = T().t; renderHome(); };
  const preset = (i) => { const p = G.blank(); if (i) for (const k of G.SK) { p.star[k] = i === 1 ? 1 : 5; if (i === 2 || G.SK.indexOf(k) < 3) p.fit[k] = i === 1 ? 'candy' : 'gold'; } if (i === 2) { for (const k in B.P) p.reg[k] = G.REG[4]; for (const k in G.SKILLS) p.skill[k] = 3; } return p; };
  Music.play(get('bus-music', 0));
  window.Home = { init(a) { api = a; }, show, openTab, usePreps() { const m = G.prep(s, want) || {}; want = []; keep(); return m; }, preset, day, keep, can: () => canFit() || canVet() || canSkill() || G.claimable(s).length > 0, get s() { return s; }, get lang() { return lang; } };
})();
