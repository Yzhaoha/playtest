// 背景音乐：四首原创小曲，现场合成，没有版权问题。play(编号)，编号 0 = 关
(() => {
  // m 旋律、b 低音都是音阶级数（. 休止，- 延长）；每格八分音符
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  const SONGS = [
    { zh: '早班小巴', en: 'Morning Minibus', bpm: 116, key: 60, sc: MAJ, wave: 'triangle', swing: 0.12, ch: [0, 5, 3, 4, 0, 5, 1, 4], m: '4.2.4.5-7.5.4-2.5.3.5.7-9.7.5---4.2.4.5-7.9.7-4.3.1.3.4-6.4.1---', dr: 'k.h.s.h.' },
    { zh: '晃悠悠', en: 'Easy Ride', bpm: 92, key: 57, sc: MAJ, wave: 'sine', swing: 0.2, ch: [0, 3, 0, 4, 5, 3, 1, 4], m: '2---4-2.0-------5---4-3.1-------4---5-4.2---0---3-2-1-0-1-------', dr: 'k..hs..h' },
    { zh: '怪人上车', en: 'Weirdos Aboard', bpm: 128, key: 57, sc: MIN, wave: 'square', swing: 0.06, ch: [0, 0, 5, 4, 0, 0, 3, 4], m: '0.0.2.4.7-4-2-..5.5.4.2.4-1---..0.0.2.4.7-9-7-..3.5.7.5.4-6-4-..', dr: 'k.hhs.hh' },
    { zh: '夜班迪斯科', en: 'Night Shift Disco', bpm: 122, key: 55, sc: MIN, wave: 'sawtooth', swing: 0, ch: [0, 5, 3, 4, 0, 5, 6, 4], m: '7..7..4.7-9-7-4-..5.4.2.3-2-1---7..7..9.b-9-7-4-..6.8.6.4-----..', dr: 'khshkhsh' },
  ];
  let ac = null, out = null, timer = 0, now = 0, step = 0, at = 0;
  const hz = (s, d) => 440 * 2 ** ((s.key + s.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7) - 69) / 12);
  function tone(f, t, d, v, type, cut) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = cut; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(l).connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); }
  function hit(k, t) {
    if (k === 'k') { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g).connect(out); o.start(t); o.stop(t + 0.18); return; }
    const n = ac.createBufferSource(), len = k === 's' ? 0.11 : 0.035, b = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = k === 's' ? 1500 : 6500; g.gain.value = k === 's' ? 0.22 : 0.09; n.buffer = b; n.connect(f).connect(g).connect(out); n.start(t);
  }
  function tick() {
    const s = SONGS[now - 1]; if (!s || !ac) return; const e = 30 / s.bpm; if (at < ac.currentTime - 0.5) at = ac.currentTime + 0.05;
    while (at < ac.currentTime + 0.25) {
      const i = step % 64, t = at + (i % 2 ? e * s.swing : 0), ch = s.ch[i >> 3], c = s.m[i]; if (c !== '.' && c !== '-') { let n = 1; while (s.m[i + n] === '-') n++; const d = parseInt(c, 16) || 0; tone(hz(s, d + 7), t, e * n * 1.1 + 0.05, s.wave === 'square' || s.wave === 'sawtooth' ? 0.075 : 0.19, s.wave, 2200); }
      if (i % 4 === 0) tone(hz(s, ch - 7), t, e * 2.6, 0.3, 'triangle', 700); else if (i % 4 === 3) tone(hz(s, ch - 3), t, e, 0.17, 'triangle', 700);
      if (i % 8 === 2 || i % 8 === 6) for (const k of [0, 2, 4]) tone(hz(s, ch + k), t, e * 1.4, 0.05, 'triangle', 1600);
      const dr = s.dr[i % 8]; if (dr !== '.') hit(dr, t); step++; at += e;
    }
  }
  window.Music = {
    SONGS, get now() { return now; },
    ready(ctx) { if (ac || !ctx) return; ac = ctx; out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); timer = setInterval(tick, 80); },
    play(n) { if (n === now) return; now = SONGS[n - 1] ? n : 0; step = 0; if (ac) at = ac.currentTime + 0.08; },
  };
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { clearInterval(timer); timer = 0; } else if (!timer) { at = ac.currentTime + 0.1; timer = setInterval(tick, 80); } });
})();
