(() => {
  'use strict';
  const B = Bus, G = Growth, $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const TX = {
    zh: { t: '再挤一个！', you: '你（司机）', stop: (n) => `第 ${n} 站`, rent: (m, n, k) => `<b>${m} / ${n}</b> 块租车费，剩 ${k} 站`, trip: (n) => `${n}站`, depot: '回车场', sk: { move: ['点要换座位的人', '再点另一个座位'], tea: ['请谁喝茶？点他'], stay: ['留谁多坐 3 站？点他'] }, skx: '算了', more: (n) => `，改装多赚 ${n}`, saved: '钱不够！金牌司机，车行放你一次', got: (n) => `拿到 ${n} 碎片`, helped: (n) => `💪 改装和熟客，这局帮你多赚了 ${n} 块`, regUp: (n, l) => `❤️ ${n}升到 ${l} 级熟客`, opened: (n) => `🚌 新线路开放：${n}`, night: (n) => `🌙 第 ${n} 晚跑通！明晚租车费再涨 3%`, nightBack: (n) => `🌙 退回第 ${n} 晚，租车费便宜一点`, allDone: '🏆 5 条线路全部跑通！夜班线和老司机等级开放', dayPay: (n) => `📅 每日挑战 +${n} 碎片`, up: '去改装小巴', trialEnd: '试车结束，没有奖励',
      how: '怎么玩', re: (n) => `换一批人（${n}）`, drive: '开车！', skip: '不拉客，开车', ok: '懂了，继续',
      les: [['你是小巴司机。先点这位乘客', '点这个座位，让他坐下', '坐好了，按“开车”', '车费固定：每人每站 2 块。他坐 8 站，站站都付'], ['又来一位爱发糖的奶奶，点她', '让她坐他旁边', '他有糖吃，开心了！按“开车”', '车费照付 2 块，他开心，又多给 3 块小费'], ['这位大叔很臭，点他', '谁挨着他，谁就气得下车。坐远点', '没人生气，开车！', '每个人喜欢什么、讨厌什么，卡片上都写着。现在你来安排']],
      pick: '选一位乘客，看看他喜欢什么', seat: '给他挑个座位，坐下就能看到大家的表情', full: '满座了！坐谁的位子，谁就得下车',
      good: (n) => (n ? `${n} 个人开心！开车，或者换个位置` : '没人开心，也没人生气。换个位置试试？'), bad: (n) => `${n} 个人生气！开完这站他就下车`, kick: (n) => `${n}会被请下车`,
      sum: (n, h, m) => `收了 ${n} 块${h ? `，😊 ${h} 人给小费` : ''}${m ? `，😠 气走 ${m} 人` : ''}`, paid: (n) => `交了 ${n} 块租车费！`,
      win: '到终点站了！', lose: '车被收走了！', o1w: '全城都在说你这辆小巴。', o1l: (n) => `租车费还差 ${n} 块。`, o2: (s, t, m) => `开到第 ${s} 站，总共收了 ${t} 块，气走 ${m} 个人。`, again: '再来一局', copy: '复制测试记录', copied: '已复制',
      say: { smelly: '好臭！', loud: '吵死了！', two: '太挤了…' }, joy: { tea: '好茶！', pal: '臭味相投！', candy: '好甜！', worker: '老板真烦！', two: '家人们！', alone: '真清静', dog: '汪！', fish: '有鱼！', smelly: '买瓶香水？', any: '借靠一下', lover: '亲爱的♥', star: '拍我拍我！' }, mad: '我不坐了！', home: '到站啦', out: '啊——' },
    en: { t: 'Room for One More', you: 'You', stop: (n) => `Stop ${n}`, rent: (m, n, k) => `<b>${m} / ${n}</b> rent, ${k} stops left`, trip: (n) => `${n}`, depot: 'Depot', sk: { move: ['Tap a rider to move', 'Now tap another seat'], tea: ['Who gets tea? Tap them'], stay: ['Who stays 3 more stops? Tap them'] }, skx: 'Cancel', more: (n) => `, upgrades +${n}`, saved: 'Short on rent! They let the golden driver off once', got: (n) => `${n} scrap earned`, helped: (n) => `💪 Upgrades and regulars earned you ${n} extra`, regUp: (n, l) => `❤️ ${n}: regular level ${l}`, opened: (n) => `🚌 New line: ${n}`, night: (n) => `🌙 Night ${n} cleared! Rent goes up 3%`, nightBack: (n) => `🌙 Back to night ${n}, rent is a bit lower`, allDone: '🏆 All 5 lines cleared! Night Line and Veteran levels open', dayPay: (n) => `📅 Daily +${n} scrap`, up: 'Upgrade the bus', trialEnd: 'Test drive over. No rewards',
      how: 'How to play', re: (n) => `Swap (${n})`, drive: 'Drive!', skip: 'Just drive', ok: 'Got it',
      les: [['You drive a minibus. Tap this rider', 'Tap this seat', 'All set. Hit Drive', 'The fare is fixed: 2 per rider, per stop. He rides 8 stops'], ['A granny with candy! Tap her', 'Seat her next to him', 'He got candy. Happy! Hit Drive', 'He paid his 2 as usual, plus a 3 tip for a good ride'], ['This uncle stinks. Tap him', 'Neighbors get mad and leave. Seat him far away', 'Nobody is mad. Drive!', 'Cards show what riders like and hate. Your turn!']],
      pick: 'Pick a rider. See what they like', seat: "Pick a seat and watch everyone's faces", full: 'Full! Take a seat and that rider must leave',
      good: (n) => (n ? `${n} happy! Drive, or try another seat` : 'Nobody happy, nobody mad. Try another seat?'), bad: (n) => `${n} angry! They leave after this stop`, kick: (n) => `${n} will be kicked off`,
      sum: (n, h, m) => `+${n}${h ? `, 😊 ${h} tipped` : ''}${m ? `, 😠 ${m} left` : ''}`, paid: (n) => `Paid ${n} bus rent!`,
      win: 'Last stop!', lose: 'They took your bus!', o1w: 'The whole city talks about your minibus.', o1l: (n) => `${n} short on bus rent.`, o2: (s, t, m) => `Reached stop ${s}. Earned ${t}. ${m} riders stormed off.`, again: 'Play again', copy: 'Copy test log', copied: 'Copied',
      say: { smelly: 'Ewww!', loud: 'So noisy!', two: 'Too crowded' }, joy: { tea: 'Nice tea!', pal: 'My people!', candy: 'Yum!', worker: 'Ugh, my boss!', two: 'Hi chat!', alone: 'So peaceful', dog: 'Woof!', fish: 'Fish!', smelly: 'Perfume?', any: 'Zzz…', lover: 'Darling ♥', star: 'Film me!' }, mad: "I'm out!", home: 'Bye!', out: 'Aaaah' },
  };
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不了就只在本次有效 */ } };
  let log = get('bus2-log', []), S, sel = -1, at = -1, busy = false, note = '', t0 = 0, mode = null, lk = Home.s;
  const X = () => TX[Home.lang], card = (id) => B.P[id][Home.lang], les = () => (S.lesson && S.stop <= 3 ? S.stop - 1 : -1), seated = () => sel >= 0 && at >= 0, now = () => (seated() ? B.seat(S.cells, S.door[sel], at) : S.cells);

  let ac = null;
  const snd = (f, d = 0.12, type = 'triangle', v = 0.16, to) => { if (!ac || !get('bus-sfx', true)) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); };
  addEventListener('pointerdown', () => { try { ac = ac || new AudioContext(); ac.resume(); Music.ready(ac); } catch (e) { ac = null; } }, true);

  const cellEl = (i) => $('grid').children[i];
  function fly(i, text, cls = '', dy = 0) { const e = document.createElement('div'), c = cellEl(i); e.className = 'fly ' + cls; e.textContent = text; e.style.left = c.offsetLeft + c.offsetWidth / 2 + 'px'; e.style.top = c.offsetTop + c.offsetHeight * (0.45 + dy) + 'px'; $('grid').append(e); setTimeout(() => e.remove(), 900); }
  function arrows(list) { // [谁造成的, 谁有感觉, 心情]：绿色开心，红色生气
    const box = $('links').getBoundingClientRect(), mid = (i) => { const r = cellEl(i).getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2, r.width]; };
    $('links').innerHTML = list.map(([from, to, m]) => { const [a, b, w] = mid(from), [c, d] = mid(to), D = Math.hypot(c - a, d - b), ux = (c - a) / D, uy = (d - b) / D, q = w * 0.14, x = a + ux * (D / 2 + q), y = b + uy * (D / 2 + q), p = `M${x - ux * 2 * q},${y - uy * 2 * q} L${x},${y} M${x - ux * 9 - uy * 9},${y - uy * 9 + ux * 9} L${x},${y} L${x - ux * 9 + uy * 9},${y - uy * 9 - ux * 9}`; return `<path d="${p}" fill="none" stroke="#2b1d2e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="${m < 0 ? '#ff5a4a' : '#7dff8a'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`; }).join('');
  }
  const links = (md) => md.flatMap((m, i) => (m && m.m ? m.by.map((j) => [j, i, m.m]) : []));

  function head(money) { const due = B.due(S); $('stop').textContent = X().stop(S.stop); $('rt').innerHTML = X().rent(money, due, B.EVERY - ((S.stop - 1) % B.EVERY)); $('bar').firstElementChild.style.width = Math.min(100, (money / due) * 100) + '%'; }
  function hint(cells, md) {
    if (mode) return X().sk[mode.k][mode.a === undefined ? 0 : 1];
    const l = les(); if (l >= 0) return X().les[l][seated() ? 2 : sel >= 0 ? 1 : 0];
    if (seated()) { const mad = md.filter((m) => m && m.m < 0).length, joy = md.filter((m) => m && m.m > 0).length; return (S.cells[at] ? X().kick(card(S.cells[at].id)[0]) + (Home.lang === 'zh' ? '。' : '. ') : '') + (mad ? X().bad(mad) : X().good(joy)); }
    return sel >= 0 ? (S.cells.every(Boolean) ? X().full : X().seat) : note || X().pick;
  }
  function render(cells = now()) {
    const zh = Home.lang === 'zh'; document.documentElement.lang = zh ? 'zh-CN' : 'en'; document.title = X().t; $('sign').textContent = B.ROUTES[S.route][Home.lang][0]; $('you').textContent = X().you; head(S.money);
    const md = B.moods(cells, S.mods), l = les(), goal = l >= 0 && sel >= 0 && !seated() ? B.LESSON[l][1] : -1;
    $('grid').innerHTML = cells.map((c, i) => `<button class="cell ${c && md[i].m ? (md[i].m > 0 ? 'happy' : 'mad') : ''} ${(i === at && seated()) || (mode && mode.a === i) ? 'new' : ''} ${i === goal ? 'point' : ''}" data-i="${i}" aria-label="${c ? card(c.id).join(' ') : i + 1}">${c ? art(c.id, md[i].m, (S.mods.reg || {})[c.id]) + `<i class="md">${['😠', '', '😊'][md[i].m + 1]}</i><i class="tr">${X().trip(c.trip)}</i>` : ''}${i === goal ? '<i class="finger">👇</i>' : ''}</button>`).join('');
    $('bus').classList.toggle('on', (sel >= 0 || !!mode) && !busy); arrows(links(md));
    $('door').innerHTML = S.door.map((w, i) => { const [n, a, b] = card(w.id); return `<button class="card ${i === sel ? 'sel' : ''} ${(S.stop === 1 || l >= 0) && sel < 0 && !busy ? 'point' : ''}" data-p="${i}"><span>${art(w.id, null, (S.mods.reg || {})[w.id])}</span><b>${n} <i>${zh ? `坐${w.trip}站` : `${w.trip} stops`}</i>${S.mods.reg && S.mods.reg[w.id] ? `<em>❤️${S.mods.reg[w.id]}</em>` : ''}</b><small>${a}<br>${b}</small></button>`; }).join('');
    $('door').classList.toggle('one', S.door.length === 1); $('door').style.visibility = busy ? 'hidden' : '';
    $('how').textContent = X().depot; $('how').disabled = busy; $('how').hidden = l >= 0;
    $('skills').innerHTML = l >= 0 ? '' : Object.keys(S.skill).map((k) => `<button data-k="${k}" class="${mode && mode.k === k ? 'sel' : ''}" ${busy || !S.skill[k] || !S.cells.some(Boolean) ? 'disabled' : ''}>${mode && mode.k === k ? X().skx : `${G.SKILLS[k].icon} ${G.SKILLS[k][Home.lang][0]} ${S.skill[k]}`}</button>`).join(''); $('re').textContent = X().re(S.swaps); $('re').disabled = busy || !S.swaps; $('re').hidden = l >= 0;
    $('drive').textContent = seated() ? X().drive : X().skip; $('drive').disabled = busy; $('drive').hidden = !seated() && (l >= 0 || !S.cells.some(Boolean)); $('drive').className = seated() ? 'hot' : '';
    if (!busy) $('hint').textContent = hint(cells, md);
  }

  async function drive() {
    if (busy || S.over) return; const l = les(), pick = seated() ? sel : -1, seatAt = at, start = S.money, stop = S.stop, had = S.cells[seatAt]; busy = true; sel = at = -1; mode = null; note = '';
    const ev = B.drive(S, pick, seatAt), after = { stop: S.stop, rents: S.rents, money: S.money }; S.stop = stop; S.money = start; if (ev.paid) S.rents--;
    render(ev.cells); $('hint').textContent = '···'; if (pick >= 0 && had) { fly(seatAt, X().out, 'say', -0.25); snd(700, 0.5, 'triangle', 0.12, 120); }
    $('bus').classList.add('go'); snd(90, 0.45, 'sawtooth', 0.05, 140); await wait(300); let run = start, n = 0;
    for (let i = 0; i < 9; i++) {
      const c = ev.cells[i], m = ev.moods[i]; if (!c) continue; cellEl(i).classList.add('pop'); run += ev.pay[i]; head(run);
      fly(i, '+' + ev.pay[i]); snd(440 * 2 ** ((n++ * 2 + (m.m > 0 ? 5 : 0)) / 12), 0.14); if (m.m) fly(i, m.m < 0 ? X().say[m.why] : X().joy[c.id === 'fart' && m.why === 'smelly' ? 'pal' : m.why], 'say', -0.32); await wait(m.m ? 230 : 130);
    }
    if (ev.extra) { head(start + ev.sum); const e = document.createElement('div'); e.className = 'xtra'; e.textContent = '🔧+' + ev.extra; $('front').append(e); setTimeout(() => e.remove(), 1100); snd(880, 0.2); }
    $('bus').classList.remove('go'); $('hint').textContent = X().sum(ev.sum, ev.moods.filter((m) => m && m.m > 0).length, ev.off.filter((o) => o[1] === 'mad').length) + (ev.extra ? X().more(ev.extra) : '');
    if (ev.off.length) { await wait(250); arrows([]); for (const [i, why] of ev.off) { cellEl(i).classList.add('out'); fly(i, X()[why], why === 'mad' ? 'bad' : 'say'); snd(why === 'mad' ? 200 : 600, 0.3, why === 'mad' ? 'sawtooth' : 'triangle', 0.08, why === 'mad' ? 70 : 900); } }
    await wait(650);
    if (l >= 0) { // 教学：停下来讲清楚刚才发生了什么，点了才继续
      $('hint').textContent = X().les[l][3]; $('door').innerHTML = `<button id="ok">${X().ok}</button>`; $('door').style.visibility = ''; $('ok').focus();
      await new Promise((r) => { $('ok').onclick = r; }); if (l === 2) put('bus2-learned', true);
    }
    Object.assign(S, after); busy = false;
    if (ev.rent) { if (ev.paid) { note = ev.saved ? X().saved : X().paid(ev.rent); [523, 659, 784].forEach((f, k) => setTimeout(() => snd(f, 0.25), k * 110)); } else snd(300, 0.9, 'sawtooth', 0.1, 60); }
    render(); if (S.over) finish(ev); else if (l < 0 && !S.trial) put('bus3-run', S);
  }
  function finish(ev) {
    const win = S.over === 'win', x = X(), g = S.trial ? null : G.settle(Home.s, S); if (g) { Home.keep(); drop(); }
    log.push({ at: new Date().toLocaleString(), result: S.over, route: S.route + 1, trial: S.trial || '', stop: S.stop, total: S.total, help: S.help, mad: S.mad, sec: Math.round((Date.now() - t0) / 1000), again: false, lang: Home.lang }); log = log.slice(-200); put('bus2-log', log);
    $('ot').textContent = win ? x.win : x.lose; $('o1').textContent = win ? x.o1w : x.o1l(ev.rent - S.money); $('o2').textContent = x.o2(S.stop, S.total, S.mad);
    const li = []; if (S.help > 0) li.push(x.helped(S.help)); if (g) { if (g.daily) li.push(x.dayPay(g.daily)); if (g.night) li.push(x.night(g.night)); if (g.nightBack) li.push(x.nightBack(g.nightBack)); if (g.opened) li.push(Home.s.clear >= 5 ? x.allDone : x.opened(B.ROUTES[Home.s.clear][Home.lang][0])); for (const [k, l] of g.reg.slice(0, 3)) li.push(x.regUp(card(k)[0], l)); } else li.push(x.trialEnd);
    $('o3').innerHTML = (g ? `<b class="gr">⚙️ ${x.got(g.gear)}</b>` : '') + li.map((t) => `<span>${t}</span>`).join('');
    const up = g && Home.can(); $('up').hidden = !up; $('up').textContent = '🔧 ' + x.up; $('again').textContent = x.again; $('again').className = up ? 'm' : ''; $('oh').textContent = x.depot; $('copy').textContent = x.copy; $('over').hidden = false; $(up ? 'up' : 'again').focus();
  }
  // 局内的小巴也换上改装：车身、座椅、车轮、车顶、司机制服
  function dress() {
    const f = lk.fit, st = lk.star, b = SETART[f.body || 'none'], bus = $('bus').style; bus.setProperty('--body', b.body); bus.setProperty('--dark', b.dark); bus.setProperty('--seat', seatArt(f.seat, st.seat)); bus.setProperty('--ring', st.body >= 5 ? '#ffd84a' : st.body >= 3 ? '#fff' : 'transparent');
    $('driver').innerHTML = driverArt(f.cap) + (st.cap >= 3 ? `<i>${st.cap >= 5 ? '🌟' : '⭐'}</i>` : ''); $('roof').innerHTML = f.roof ? roofArt(f.roof) : ''; $('bus').classList.toggle('roofed', !!f.roof); $('stk').innerHTML = Object.keys(G.SKILLS).map((k) => stickerArt(k, (lk.skill || {})[k])).join(''); $('sign').className = st.roof >= 5 ? 's5' : st.roof >= 3 ? 's3' : ''; document.querySelectorAll('.w').forEach((w) => { w.innerHTML = wheelArt(f.wheel, st.wheel); });
  }
  const drop = () => { try { localStorage.removeItem('bus3-run'); } catch (e) { /* 没有存储 */ } };
  function saved() { const r = get('bus3-run', null); return r && r.v === 2 && !r.over && B.ROUTES[r.route] && Array.isArray(r.cells) && r.cells.length === 9 && Array.isArray(r.door) && r.cells.concat(r.door).every((c) => !c || B.P[c.id]) && r.mods && r.skill && r.happy ? r : null; }
  function enter(run, look) { S = run; lk = look || Home.s; sel = at = -1; busy = false; mode = null; note = ''; t0 = Date.now(); $('home').hidden = $('panel').hidden = $('over').hidden = true; $('app').hidden = false; dress(); render(); last = null; }
  let last = null; // 再来一局时重复的玩法
  const seed = () => (Math.random() * 2 ** 31) | 0;
  const play = {
    run: saved, drop, resume() { enter(saved()); }, beep: (up) => (up ? [523, 784] : [440]).forEach((f, k) => setTimeout(() => snd(f, 0.18), k * 90)),
    start() { enter(B.create(seed(), { route: Home.s.route, shift: Home.s.route === 5 ? Home.s.shift : 0, mods: G.addMods(G.mods(Home.s), Home.usePreps()) })); put('bus3-run', S); },
    teach() { enter(B.create(seed(), { lesson: true, mods: G.mods(Home.s) })); },
    daily(day) { const d = G.dailyOf(day); enter(B.create(d.seed, { daily: day, route: Math.max(0, Math.min(4, Home.s.clear - 1)), mods: G.addMods(G.mods(Home.s), d.kind.mods) })); last = () => play.daily(day); },
    trial(i) { const p = Home.preset(i), r = B.create(20261230, { route: 1, mods: G.mods(p) }); r.trial = 'ABC'[i]; enter(r, p); last = () => play.trial(i); },
  };
  Home.init(play);

  $('door').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b || busy) return; mode = null; const p = +b.dataset.p; if (sel === p) sel = at = -1; else sel = p; snd(520, 0.07); render(); };
  $('grid').onclick = (e) => {
    const b = e.target.closest('[data-i]'); if (!b || busy) return; const i = +b.dataset.i, l = les();
    if (mode) { // 用绝活
      if (mode.k === 'move' && mode.a === undefined) { if (S.cells[i]) { mode.a = i; snd(520, 0.07); render(); } return; }
      const ok = mode.k === 'move' ? B.skill(S, 'move', mode.a, i) : B.skill(S, mode.k, i); if (ok) { mode = null; [523, 698].forEach((f, k) => setTimeout(() => snd(f, 0.15), k * 80)); if (!S.trial) put('bus3-run', S); } else if (mode.a === i) mode = null; render(); if (ok) cellEl(i).classList.add('in'); return;
    }
    if (sel >= 0) { if (l >= 0 && B.LESSON[l][1] !== i) return; at = i; render(); const md = B.moods(now(), S.mods); cellEl(i).classList.add('in'); snd(md.some((m) => m && m.m < 0) ? 180 : md[i].m > 0 ? 660 : 400, 0.15, 'square', 0.06); return; }
    if (S.cells[i]) $('hint').textContent = card(S.cells[i].id).join('　');
  };
  $('drive').onclick = drive;
  $('re').onclick = () => { if (!busy && B.swap(S)) { sel = at = -1; mode = null; note = ''; if (!S.trial) put('bus3-run', S); snd(400, 0.15, 'square', 0.06, 800); render(); } };
  $('how').onclick = () => { if (!busy) Home.show(); };
  $('skills').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b || busy) return; mode = mode && mode.k === b.dataset.k ? null : { k: b.dataset.k }; sel = at = -1; snd(520, 0.07); render(); };
  $('up').onclick = () => { $('over').hidden = $('app').hidden = true; Home.openTab(Home.s.goals.first ? 'fit' : 'goal'); }; $('oh').onclick = () => { $('over').hidden = true; Home.show(); };
  $('again').onclick = () => { if (log.length) { log[log.length - 1].again = true; put('bus2-log', log); } (last || play.start)(); };
  $('copy').onclick = async () => { const s = JSON.stringify(log); try { await navigator.clipboard.writeText(s); $('copy').textContent = X().copied; } catch (e) { $('copy').textContent = s.slice(-300); } };
  window.__g = { get S() { return S; }, get busy() { return busy; } }; // 自动测试用
  if (get('bus2-learned', false)) Home.show(); else play.teach(); // 第一次来，直接手把手教
})();
