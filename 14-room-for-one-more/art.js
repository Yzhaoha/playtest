// 司机和 13 个乘客的矢量小人。画布 -70..70 × -100..42
(() => {
  const K = '#2b1d2e', R = (x, y, w, h, f, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`, C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const P = (d, f, s = 'none', w = 0) => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, T = (x, y, t, s, f) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="800" fill="${f}">${t}</text>`;
  const L = (d, w = 4, s = K) => P(d, 'none', s, w), eyes = C(-11, -52, 4, K) + C(11, -52, 4, K);
  const M = { happy: P('M-13,-43 Q0,-46 13,-43 Q10,-27 0,-27 Q-10,-27 -13,-43Z', '#fff', K, 3), smile: L('M-10,-42 Q0,-32 10,-42'), bad: L('M-9,-37 Q0,-45 9,-37'), o: `<ellipse cx="0" cy="-38" rx="6" ry="8" fill="${K}"/>`, flat: L('M-9,-39 L9,-39') };
  let mood = null; // null 平时的样子，1 开心，0 一般，-1 生气
  const face = (m) => (mood === null ? M[m] : mood > 0 ? M.happy : mood < 0 ? M.bad + L('M-20,-67 L-6,-61 M20,-67 L6,-61') : M.flat);
  const man = (b, sk, m, x = '', w = 62, e = eyes) => R(-w / 2, -28, w, 66, b, 20) + C(0, -50, 29, sk) + e + face(m) + x;
  // 五套改装的配色和零件。默认是一辆旧黄车
  const SET = {
    none: { body: '#f2b632', dark: '#c98a1c', seat: '#7fa3bd', seat2: '#587a94', coat: '#2f6f4f', hat: P('M-31,-60 Q-28,-90 0,-90 Q28,-90 31,-60Z', '#25506e') + R(-34, -64, 68, 8, K, 4) + C(0, -76, 6, '#ffcc33'), extra: '' },
    candy: { body: '#ff8fba', dark: '#d9487f', seat: '#ffc2da', seat2: '#ff6f9f', coat: '#ff6f9f', hat: R(-34, -66, 68, 9, '#fff', 4) + P('M-26,-66 L-26,-98 L26,-98 L26,-66Z', '#fff') + R(-26, -92, 52, 9, '#ff5f8f') + R(-26, -76, 52, 9, '#ff5f8f'), extra: P('M-10,-20 L10,-8 L10,-20 L-10,-8Z', '#fff') },
    party: { body: '#6a35c9', dark: '#3a1782', seat: '#a56bff', seat2: '#ff3fa4', coat: '#ff3fa4', hat: P('M-20,-74 L0,-112 L20,-74Z', '#35e0d0') + C(0, -112, 6, '#ffe14d') + C(-6, -86, 3.5, '#ff3fa4') + C(7, -82, 3.5, '#fff'), extra: R(-25, -60, 22, 14, K, 5) + R(3, -60, 22, 14, K, 5) + L('M-4,-54 h8', 4) + C(0, 0, 9, '#ffe14d') },
    fresh: { body: '#5cab5f', dark: '#2f6f3c', seat: '#a9d68b', seat2: '#5f9a4b', coat: '#8a5f35', hat: `<ellipse cx="0" cy="-68" rx="42" ry="8" fill="#d9b56a"/>` + P('M-24,-70 Q-20,-98 0,-98 Q20,-98 24,-70Z', '#e8c987') + P('M10,-86 q14,-18 24,-4 q-12,10 -24,4', '#4f9d4a'), extra: P('M-14,-6 q14,-16 28,0 q-14,14 -28,0', '#7cc46a') },
    quiet: { body: '#39404f', dark: '#1d222c', seat: '#6a4b3a', seat2: '#3f2b20', coat: '#20242e', hat: P('M-31,-62 Q-28,-86 0,-86 Q28,-86 31,-62Z', '#20242e') + R(-36, -66, 72, 8, '#0f1218', 4) + R(-14, -78, 28, 6, '#cfd6e0', 3), extra: P('M-9,-24 L9,-24 L0,-12Z', '#fff') + P('M-4,-16 L4,-16 L6,8 L0,14 L-6,8Z', '#4a8cff') },
    gold: { body: '#f7c948', dark: '#b07a0c', seat: '#c4344a', seat2: '#f0b92e', coat: '#c4344a', hat: P('M-28,-66 L-32,-100 L-14,-82 L0,-106 L14,-82 L32,-100 L28,-66Z', '#ffd84a', '#b07a0c', 3) + C(0, -76, 5, '#4a8cff'), extra: R(-24, -26, 16, 7, '#ffd84a', 3) + R(8, -26, 16, 7, '#ffd84a', 3) + C(0, 2, 5, '#ffd84a') },
  };
  let suit = SET.none;
  const A = () => ({
    driver: man(suit.coat, '#f0bd92', 'smile', suit.hat + suit.extra),
    worker: man('#4c6b8a', '#f2c9a4', 'smile', P('M-29,-54 Q-26,-84 4,-81 Q32,-78 29,-54 Q14,-70 -29,-54', '#4a3328') + P('M-7,-24 L7,-24 L4,-14 L8,8 L0,16 L-8,8 L-4,-14Z', '#c4344a') + R(26, 4, 26, 22, '#7a4a2b', 4)),
    granny: man('#9b6fb5', '#f0c7a8', 'smile', C(0, -84, 14, '#dcdcdc') + P('M-29,-54 Q-26,-82 0,-81 Q26,-82 29,-54 Q0,-72 -29,-54', '#dcdcdc') + `<circle cx="-11" cy="-52" r="9" fill="none" stroke="${K}" stroke-width="2.5"/><circle cx="11" cy="-52" r="9" fill="none" stroke="${K}" stroke-width="2.5"/>` + L('M42,20 L42,-12', 4, '#fff') + C(42, -20, 12, '#ff6f91') + L('M36,-20 q6,-8 12,0', 3, '#fff')),
    star: man('#ff7a3d', '#f2c9a4', 'o', P('M-29,-52 Q-24,-88 6,-82 Q34,-78 29,-52 Q8,-70 -29,-52', '#f4d34f') + L('M28,0 L48,-30', 5) + R(38, -62, 24, 36, K, 4) + R(41, -58, 18, 28, '#8fe0ff', 2)),
    loner: man('#53606b', '#e2c2a8', 'flat', P('M-36,-24 Q-42,-92 0,-90 Q42,-92 36,-24 L25,-34 Q36,-74 0,-75 Q-36,-74 -25,-34Z', '#53606b') + L('M-44,-80 q-8,-6 0,-12 M44,-80 q8,-6 0,-12', 3, '#fff')),
    fart: man('#8a9a3b', '#f0bd92', 'smile', P('M-29,-56 Q0,-92 29,-56 Q0,-66 -29,-56', '#6a4a35') + C(48, 20, 14, '#b9d36a') + C(58, 3, 10, '#cfe38b') + C(34, 32, 9, '#cfe38b') + L('M46,-14 q6,-6 0,-12 M58,-16 q6,-6 0,-12', 3, '#b9d36a'), 78),
    fish: man('#e8c14a', '#d9a57c', 'smile', P('M-34,-62 L34,-62 L24,-84 L-24,-84Z', '#3b7f8c') + `<ellipse cx="44" cy="2" rx="12" ry="24" fill="#7fb4cc"/>` + P('M34,30 L54,30 L44,18Z', '#7fb4cc') + C(44, -10, 3, K) + L('M58,-26 q6,-6 0,-12 M46,-28 q6,-6 0,-12', 3, '#b9d36a')),
    perfume: P('M-34,-50 Q-36,-88 0,-86 Q36,-88 34,-50 L38,-8 L-38,-8Z', '#5b2a6e') + man('#e0559a', '#f6cfae', 'smile', C(-19, -43, 4, '#f59ab0') + C(19, -43, 4, '#f59ab0') + R(36, -14, 18, 28, '#f7b9dc', 4) + R(41, -23, 8, 9, K, 2) + C(60, -26, 3, '#fff') + C(64, -18, 3, '#fff') + C(62, -34, 3, '#fff')),
    baby: P('M-33,-48 Q-38,-88 0,-86 Q38,-88 33,-48 L30,-22 L-30,-22Z', '#6a3d2a') + man('#4fa3a5', '#f6cfae', 'flat', P('M-29,-56 Q-14,-80 0,-72 Q14,-80 29,-56 Q12,-68 0,-68 Q-12,-68 -29,-56', '#6a3d2a') + R(-22, 6, 44, 32, '#fff1c9', 14) + C(0, 0, 19, '#f8d2b3') + C(-7, -4, 2.6, K) + C(7, -4, 2.6, K) + `<ellipse cx="0" cy="8" rx="7" ry="6" fill="#c4344a"/>` + L('M-11,0 v10 M11,0 v10', 3, '#5bb7ec') + L('M-28,-10 l-9,-5 M-28,0 l-10,1 M28,-10 l9,-5 M28,0 l10,1', 3, '#fff') + L('M-30,6 Q-26,26 -12,26 M30,6 Q26,26 12,26', 9, '#4fa3a5')),
    sleepy: man('#5f7fc0', '#e8b48c', 'flat', P('M-29,-58 Q0,-98 42,-66 L29,-54Z', '#7d9ade') + C(46, -64, 7, '#fff') + T(34, -78, 'Zzz', 20, '#fff'), 62, L('M-17,-51 h12 M5,-51 h12')),
    lover: man('#d8415e', '#f2c9a4', 'smile', P('M-29,-54 Q-28,-84 0,-81 Q28,-84 29,-54 Q14,-66 0,-66 Q-14,-66 -29,-54', '#8a3b2a') + P('M44,-10 C28,-24 34,-38 44,-28 C54,-38 60,-24 44,-10Z', '#ff5f7e') + P('M0,10 C-14,-2 -9,-14 0,-6 C9,-14 14,-2 0,10Z', '#fff'), 62, L('M-16,-52 q5,-7 10,0 M6,-52 q5,-7 10,0')),
    dog: man('#5d7f55', '#f0c7a8', 'smile', P('M-29,-56 Q-30,-70 -22,-74 M29,-56 Q30,-70 22,-74', 'none', '#e6e6e6', 9) + L('M-12,-43 Q0,-49 12,-43', 6, '#e6e6e6') + L('M14,-6 Q26,-14 36,-2', 3, '#c4344a') + `<ellipse cx="42" cy="26" rx="17" ry="14" fill="#c98a4b"/>` + C(42, 4, 17, '#d99a5b') + `<ellipse cx="26" cy="4" rx="6" ry="12" fill="#8a5a30"/><ellipse cx="58" cy="4" rx="6" ry="12" fill="#8a5a30"/>` + C(36, 1, 2.6, K) + C(48, 1, 2.6, K) + `<ellipse cx="42" cy="8" rx="4" ry="3" fill="${K}"/>` + P('M38,12 L46,12 Q46,20 42,20 Q38,20 38,12', '#ff7d8c')),
    rich: man('#2f4b3c', '#f0c7a8', 'flat', R(-36, -78, 72, 8, K, 3) + R(-22, -106, 44, 30, K, 4) + R(-22, -84, 44, 7, '#e8b93c') + `<circle cx="11" cy="-52" r="10" fill="none" stroke="#e8b93c" stroke-width="3"/>` + P('M-14,-43 Q-7,-50 0,-44 Q7,-50 14,-43 Q7,-40 0,-42 Q-7,-40 -14,-43', '#5a4030') + C(44, 10, 17, '#ffcc33') + T(37, 18, '$', 22, '#8a5a00'), 78),
    dj: man('#7a35c9', '#c98f6a', 'smile', P('M-29,-58 Q-20,-88 0,-84 Q20,-88 29,-58 Q0,-74 -29,-58', '#19b8a6') + L('M-31,-52 Q-32,-92 0,-91 Q32,-92 31,-52', 6) + R(-39, -62, 13, 25, '#ff4d6d', 5) + R(26, -62, 13, 25, '#ff4d6d', 5) + T(42, -14, '♪', 30, '#ffe48a') + T(-62, -66, '♫', 26, '#ffe48a'), 62, R(-20, -59, 40, 13, K, 5)),
  });
  // 熟客的打扮：1 爱心胸针，2 红围巾，3 条纹围巾，4 金围巾，5 再加金星光环
  const heart = (x, y, s, f) => P(`M${x},${y + s} C${x - s * 1.8},${y - s * 0.3} ${x - s * 0.8},${y - s * 1.4} ${x},${y - s * 0.4} C${x + s * 0.8},${y - s * 1.4} ${x + s * 1.8},${y - s * 0.3} ${x},${y + s}Z`, f, '#fff', 2);
  const loyal = (n) => { if (!n) return ''; const c = n >= 4 ? '#ffc928' : '#e0394f', d = n >= 4 ? '#b07a0c' : '#8f1d2e';
    return (n >= 2 ? P('M-29,-27 Q0,-12 29,-27 L29,-15 Q0,1 -29,-15Z', c, d, 2.5) + P('M-22,-15 L-8,-10 L-11,18 L-25,15Z', c, d, 2.5) + (n >= 3 ? L('M-12,-21 L-10,-8 M4,-19 L4,-6 M18,-22 L20,-10 M-22,-2 L-10,1 M-23,8 L-11,11', 4, '#fff') : '') : '') + heart(17, 6, 7, '#ff3b5c') +
      (n >= 5 ? `<ellipse cx="0" cy="-99" rx="25" ry="6" fill="none" stroke="#b07a0c" stroke-width="7"/><ellipse cx="0" cy="-99" rx="25" ry="6" fill="none" stroke="#ffd84a" stroke-width="4"/>` + [[-50, -78], [50, -78], [-52, -30], [52, -30]].map(([x, y]) => P(`M${x},${y - 11}l3,8l8,3l-8,3l-3,8l-3,-8l-8,-3l8,-3Z`, '#ffd84a', '#b07a0c', 1.5)).join('') : ''); };
  window.art = (id, m = null, lv = 0) => { mood = m; return `<svg viewBox="-70 -108 140 150" aria-hidden="true">${A()[id]}${loyal(lv)}</svg>`; };
  // 绝活贴纸：贴在车门上，1 级铜圈、2 级银圈、3 级金圈
  const RING = ['', '#c47a3d', '#dfe6ee', '#ffd84a'];
  const ICON = { move: L('M-6,-3 H5 L2,-6 M6,3 H-5 L-2,6', 2.5), tea: P('M-7,-3 H4 V2 Q4,7 -1.5,7 Q-7,7 -7,2Z', '#5cab5f') + L('M4,-1 q5,0 4,3 q-1,2 -4,2 M-4,-6 v-2 M1,-6 v-2', 2, '#2f6f3c'), stay: R(-8, -5, 16, 10, '#ff8a3d', 2) + L('M2,-4 v8', 1.5, '#fff') };
  const sticker = (k, n, x, y) => `<g transform="translate(${x},${y})">${C(0, 0, 14, K)}${C(0, 0, 12.5, RING[n])}${C(0, 0, 9.5, '#fff')}${ICON[k]}</g>`;
  window.stickerArt = (k, n) => (n ? `<svg viewBox="-15 -15 30 30" aria-hidden="true">${sticker(k, n, 0, 0)}</svg>` : '');
  const uri = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  window.SETART = SET;
  window.driverArt = (set) => { suit = SET[set || 'none']; const r = window.art('driver'); suit = SET.none; return r; };
  // 座椅：每套的颜色和花样不同
  window.seatArt = (set, star = 0) => {
    const t = SET[set || 'none'], deco = { none: L('M34 24v34M50 24v34M66 24v34', 3, t.seat2), candy: L('M22 30l22 -14M22 48l46 -30M34 62l46 -32M58 66l22 -16', 6, '#fff'), party: [[34, 28], [66, 28], [50, 40], [34, 54], [66, 54]].map(([x, y]) => C(x, y, 4, '#ffe14d')).join(''), fresh: P('M50 60q-22 -14 0 -38q22 24 0 38', '#5f9a4b') + L('M50 60v-30', 2, '#d9f0c6'), quiet: L('M28 32h44M28 44h44M28 56h44', 3, '#8d6a55'), gold: P('M50 24l5 11l12 1l-9 8l3 12l-11 -6l-11 6l3 -12l-9 -8l12 -1Z', '#ffd84a') }[set || 'none'];
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 86" preserveAspectRatio="none">${R(34, 3, 32, 16, t.seat2, 7)}<rect x="17" y="13" width="66" height="56" rx="13" fill="${t.seat}" stroke="${star >= 5 ? '#ffd84a' : star >= 3 ? '#fff' : 'none'}" stroke-width="3"/>${deco}${R(11, 58, 78, 22, t.seat2, 9)}</svg>`);
  };
  const spark = (x, y, r, f = '#fff') => P(`M${x},${y - r} L${x + r * 0.25},${y - r * 0.25} L${x + r},${y} L${x + r * 0.25},${y + r * 0.25} L${x},${y + r} L${x - r * 0.25},${y + r * 0.25} L${x - r},${y} L${x - r * 0.25},${y - r * 0.25}Z`, f);
  function wheel(x, y, set, star) {
    const t = { none: ['#b9b9b9', ''], candy: ['#fff', [0, 72, 144, 216, 288].map((a) => `<path d="M${x},${y} L${x + 19 * Math.cos(a / 57.3)},${y + 19 * Math.sin(a / 57.3)} A19 19 0 0 1 ${x + 19 * Math.cos((a + 36) / 57.3)},${y + 19 * Math.sin((a + 36) / 57.3)}Z" fill="#ff5f8f"/>`).join('')], party: ['#35e0d0', C(x, y, 11, '#ff3fa4')], fresh: ['#c79a5e', `<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="#8a5f35" stroke-width="3"/>`], quiet: ['#cfd6e0', L(`M${x - 17},${y}h34M${x},${y - 17}v34M${x - 12},${y - 12}l24,24M${x - 12},${y + 12}l24,-24`, 4, '#39404f')], gold: ['#ffd84a', spark(x, y, 16, '#fff')] }[set || 'none'];
    return C(x, y, 33, K) + (star >= 3 ? `<circle cx="${x}" cy="${y}" r="27" fill="none" stroke="${star >= 5 ? '#ffd84a' : '#fff'}" stroke-width="3"/>` : '') + C(x, y, 20, t[0]) + t[1] + C(x, y, 5, K);
  }
  const ROOF = {
    none: '', candy: [60, 420].map((x) => L(`M${x},62 V38`, 6, '#fff') + C(x, 24, 19, '#ff5f8f') + `<path d="M${x},24 m-10,0 a10 10 0 0 1 20,0 a6 6 0 0 1 -12,0" fill="none" stroke="#fff" stroke-width="4"/>`).join(''),
    party: C(70, 34, 24, '#cfe9ff') + L('M48,28h44M48,42h44M62,12v44M78,12v44', 2, '#7a9cc9') + spark(88, 14, 9) + R(392, 22, 44, 40, K, 6) + C(414, 42, 13, '#ff3fa4') + C(414, 42, 5, '#fff'),
    fresh: [44, 78, 398, 432].map((x, i) => P(`M${x - 16},62 Q${x - 20},${26 + (i % 2) * 10} ${x},${14 + (i % 2) * 12} Q${x + 20},${26 + (i % 2) * 10} ${x + 16},62Z`, i % 2 ? '#7cc46a' : '#4f9d4a')).join('') + C(60, 52, 6, '#ff7d8c') + C(416, 50, 6, '#ffe14d'),
    quiet: L('M60,62 V26 M414,62 V34', 4, '#cfd6e0') + `<path d="M44,26 a18 18 0 0 1 32,0" fill="none" stroke="#4a8cff" stroke-width="5"/>` + R(394, 44, 44, 18, '#cfd6e0', 8),
    gold: P('M38,62 L32,18 L54,40 L70,10 L86,40 L108,18 L102,62Z', '#ffd84a', '#b07a0c', 3) + P('M376,62 L370,18 L392,40 L408,10 L424,40 L446,18 L440,62Z', '#ffd84a', '#b07a0c', 3),
  };
  window.wheelArt = (set, star = 0) => `<svg viewBox="0 0 70 70" aria-hidden="true">${wheel(35, 35, set, star)}</svg>`;
  window.roofArt = (set) => `<svg viewBox="0 0 480 64" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${ROOF[set || 'none']}</svg>`;
  // 车库里的整车侧面图：fit 每个位置装的套装，star 每个位置的星级
  let busN = 0;
  window.busArt = (fit = {}, star = {}, who = ['granny', 'dj', 'lover'], title = '', vet = 0, sk = {}, lv = () => 0) => {
    // 六张整车图位置对齐：车顶、车轮从对应套装的图上裁下来拼，所以可以混搭
    const f = (k) => fit[k] || 'none', s = SET[f('seat')], st = (k) => star[k] || 0, edge = (k) => (st(k) >= 5 ? '#ffd84a' : '#fff'), inset = (h, x, y, w, hh) => h.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${hh}" `), u = 'bx' + ++busN;
    const pic = (k, clip) => `<image href="img/bus-${f(k)}.webp" width="1160" height="600"${clip ? ` clip-path="url(#${u}${clip})"` : ''}/>`, sw = f('roof') === 'fresh' ? 492 : 472, mixR = f('roof') !== f('body'), mixW = f('wheel') !== f('body');
    const win = (x, id) => R(x - 6, 164, 196, 192, '#cdeaf0', 20) + R(x + 32, 202, 120, 154, s.seat, 26) + (st('seat') >= 3 ? `<rect x="${x + 32}" y="202" width="120" height="170" rx="26" fill="none" stroke="${edge('seat')}" stroke-width="6"/>` : '') + R(x + 20, 312, 144, 44, s.seat2, 10) + `<svg x="${x - 6}" y="164" width="196" height="192" viewBox="0 0 196 192">${inset(window.art(id, 1, lv(id)), 0, 2, 196, 208)}</svg>`;
    return `<svg viewBox="0 0 1160 600" role="img" aria-label="${title}"><defs><clipPath id="${u}b"><path d="M0,112H1160V600H0Z"/></clipPath><clipPath id="${u}r"><path d="M0,0H1160V112H${sw + 234}V138H226V112H0Z"/></clipPath><clipPath id="${u}w"><circle cx="250" cy="497" r="78"/><circle cx="950" cy="497" r="78"/></clipPath></defs>
      ${[72, 291, 513].map((x, i) => win(x, who[i])).join('')}${R(872, 164, 228, 192, '#cdeaf0', 20)}<svg x="872" y="164" width="228" height="192" viewBox="0 0 228 192">${inset(window.driverArt(fit.cap), 10, 2, 208, 220)}</svg>
      ${pic('body', mixR ? 'b' : '')}${mixR ? pic('roof', 'r') : ''}${mixW ? pic('wheel', 'w') : ''}
      ${st('body') >= 3 ? `<path d="M80,500 H60 Q34,494 30,452 V176 Q34,118 94,114 H214 M${sw + 246},114 H1050 Q1112,118 1120,176 V452 Q1116,494 1080,500 H1040 M330,506 H868" fill="none" stroke="${edge('body')}" stroke-width="8" stroke-linecap="round"/>` : ''}
      ${st('roof') >= 3 ? `<rect x="230" y="44" width="${sw}" height="94" rx="20" fill="none" stroke="${edge('roof')}" stroke-width="7"/>` : ''}<text x="${230 + sw / 2}" y="108" text-anchor="middle" font-size="${title.length > 8 ? 44 : 50}" font-weight="800" fill="${st('roof') ? '#ffe14d' : '#ffcc33'}">${title}</text>
      ${st('wheel') >= 3 ? [250, 950].map((x) => `<circle cx="${x}" cy="497" r="60" fill="none" stroke="${edge('wheel')}" stroke-width="7"/>`).join('') : ''}
      ${Object.keys(ICON).map((k, i) => (sk[k] ? `<g transform="translate(789,${222 + i * 54}) scale(1.75)">${sticker(k, sk[k], 0, 0)}</g>` : '')).join('')}
      ${vet ? `${R(520, 432, 150, 52, '#fff', 10)}<rect x="520" y="432" width="150" height="52" rx="10" fill="none" stroke="#1f5fbf" stroke-width="6"/><text x="595" y="471" text-anchor="middle" font-size="37" font-weight="800" fill="#1f5fbf">🏅${vet}</text>` : ''}
      ${st('cap') >= 3 ? spark(1078, 184, 26, edge('cap')) : ''}${st('body') >= 5 ? spark(48, 150, 28) + spark(1112, 330, 24) + spark(720, 476, 20) : ''}</svg>`;
  };
})();
