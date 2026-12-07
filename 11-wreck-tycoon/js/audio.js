// Synthesized sound effects (no audio files). Unlocks on first user gesture.
window.SFX = (function () {
  var ctx = null, master = null, noise = null, muted = false;
  var lastCrunch = 0, lastCoin = 0, lastThud = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    var comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    var len = ctx.sampleRate;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noise.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  function env(g, t0, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }

  function noiseHit(t0, freq, q, peak, dec, type) {
    var src = ctx.createBufferSource(); src.buffer = noise;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    var f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q;
    var g = ctx.createGain(); env(g, t0, 0.003, peak, dec);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dec + 0.05);
  }

  function tone(t0, type, f0, f1, peak, dec) {
    var o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dec);
    var g = ctx.createGain(); env(g, t0, 0.004, peak, dec);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dec + 0.05);
  }

  function ok() { return ctx && !muted && ctx.state === 'running'; }

  return {
    init: init,
    setMuted: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.55; },
    isMuted: function () { return muted; },
    // hardness 0..1 shifts the crunch from wood-crack to concrete-thump
    crunch: function (hardness, big) {
      if (!ok()) return;
      var now = ctx.currentTime;
      if (now - lastCrunch < 0.035 && !big) return;
      lastCrunch = now;
      var h = hardness || 0;
      noiseHit(now, 1800 - h * 1100 + Math.random() * 400, 0.8, big ? 0.9 : 0.45, 0.09 + h * 0.08);
      noiseHit(now, 3500, 2, 0.12, 0.04, 'bandpass');
      tone(now, 'sine', 140 - h * 50, 38, big ? 0.9 : 0.55, 0.14 + h * 0.06);
    },
    thud: function () {
      if (!ok()) return;
      var now = ctx.currentTime;
      if (now - lastThud < 0.08) return;
      lastThud = now;
      tone(now, 'sine', 90, 40, 0.6, 0.12);
      noiseHit(now, 400, 1, 0.3, 0.06);
    },
    collapse: function (size) {
      if (!ok()) return;
      var now = ctx.currentTime, s = Math.min(1.5, size || 1);
      noiseHit(now, 600, 0.7, 0.9, 0.5 * s + 0.2);
      noiseHit(now + 0.05, 250, 0.7, 0.8, 0.8 * s + 0.2);
      tone(now, 'sine', 70, 28, 1.0, 0.6 * s + 0.2);
      for (var i = 0; i < 4; i++) noiseHit(now + 0.08 + i * 0.07 + Math.random() * 0.05, 1500 + Math.random() * 1500, 1, 0.25, 0.07);
    },
    coin: function (step) {
      if (!ok()) return;
      var now = ctx.currentTime;
      if (now - lastCoin < 0.045) return;
      lastCoin = now;
      var f = 900 * Math.pow(1.03, Math.min(step || 0, 24));
      tone(now, 'triangle', f, f * 1.25, 0.12, 0.07);
    },
    upgrade: function () {
      if (!ok()) return;
      var now = ctx.currentTime;
      [523, 659, 784, 1047].forEach(function (f, i) { tone(now + i * 0.055, 'square', f, f, 0.12, 0.09); });
    },
    fanfare: function () {
      if (!ok()) return;
      var now = ctx.currentTime;
      [392, 523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(now + i * 0.09, 'square', f, f * 1.01, 0.14, 0.18); });
    },
    pop: function () {
      if (!ok()) return;
      var now = ctx.currentTime;
      tone(now, 'sine', 300 + Math.random() * 300, 900, 0.08, 0.05);
    }
  };
})();
