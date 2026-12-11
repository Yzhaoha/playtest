// Sound effects and background music from recorded CC0 files (see docs/音频来源.md).
// Unlocks on first user gesture. Same SFX.* API as before, plus a music toggle.
window.SFX = (function () {
  var ctx = null, master = null, sfxBus = null, musicBus = null;
  var muted = false, musicOn = true, musicSrc = null;
  var lastCrunch = 0, lastCoin = 0, lastThud = 0;
  var MUSIC_KEY = 'wreck-tycoon-music';
  var BASE = 'assets/audio/';
  var NAMES = ['crunch_wood', 'crunch_concrete', 'thud', 'collapse', 'coin', 'upgrade', 'fanfare', 'pop'];
  var MUSIC = 'bgm_alt';
  var buf = {};

  try { musicOn = (window.Platform ? Platform.storage.get(MUSIC_KEY) : localStorage.getItem(MUSIC_KEY)) !== '0'; } catch (e) {}

  function ext() {
    var a = document.createElement('audio');
    return a.canPlayType && a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
  }

  function load(path, key) {
    var x = new XMLHttpRequest();
    x.open('GET', path); x.responseType = 'arraybuffer';
    x.onload = function () {
      if (!x.response || (x.status && x.status !== 200)) return;
      var done = function (b) { buf[key] = b; if (key === MUSIC) startMusic(); };
      try {
        var p = ctx.decodeAudioData(x.response, done, function () {});
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    };
    x.send();
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    var comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.32 : 0; musicBus.connect(master);
    var e = ext();
    NAMES.forEach(function (n) { load(BASE + 'sfx/' + n + '.' + e, n); });
    load(BASE + 'music/' + MUSIC + '.' + e, MUSIC);
  }

  function startMusic() {
    if (!ctx || musicSrc || !musicOn || !buf[MUSIC]) return;
    musicSrc = ctx.createBufferSource();
    musicSrc.buffer = buf[MUSIC]; musicSrc.loop = true;
    musicSrc.connect(musicBus); musicSrc.start();
  }
  function stopMusic() {
    if (!musicSrc) return;
    try { musicSrc.stop(); } catch (e) {}
    musicSrc.disconnect(); musicSrc = null;
  }

  function ok() { return ctx && !muted && ctx.state === 'running'; }

  function play(name, gain, rate, when) {
    var b = buf[name]; if (!b) return;
    var s = ctx.createBufferSource(); s.buffer = b;
    s.playbackRate.value = rate || 1;
    var g = ctx.createGain(); g.gain.value = gain;
    s.connect(g); g.connect(sfxBus);
    s.start(when || ctx.currentTime);
  }
  function jitter(a) { return 1 + (Math.random() * 2 - 1) * a; }

  return {
    init: init,
    setMuted: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; },
    isMuted: function () { return muted; },
    isMusicOn: function () { return musicOn; },
    loaded: function () { return Object.keys(buf); },
    musicPlaying: function () { return !!musicSrc; },
    setMusic: function (on) {
      musicOn = !!on;
      try { if (window.Platform) Platform.storage.set(MUSIC_KEY, on ? '1' : '0'); else localStorage.setItem(MUSIC_KEY, on ? '1' : '0'); } catch (e) {}
      if (!musicBus) return;
      musicBus.gain.value = on ? 0.32 : 0;
      if (on) startMusic(); else stopMusic();
    },
    // hardness 0..1 blends from wood crack to concrete crunch
    crunch: function (hardness, big) {
      if (!ok()) return;
      var now = ctx.currentTime;
      if (now - lastCrunch < 0.035 && !big) return;
      lastCrunch = now;
      var h = Math.max(0, Math.min(1, hardness || 0)), v = big ? 1 : 0.55, r = jitter(0.08);
      if (h < 0.85) play('crunch_wood', v * (1 - h * 0.8), r);
      if (h > 0.15) play('crunch_concrete', v * (0.2 + h * 0.8), r);
    },
    thud: function () {
      if (!ok()) return;
      var now = ctx.currentTime;
      if (now - lastThud < 0.08) return;
      lastThud = now;
      play('thud', 0.7, jitter(0.06));
    },
    collapse: function (size) {
      if (!ok()) return;
      var s = Math.min(1.6, size || 1);
      play('collapse', 0.75 + 0.25 * Math.min(1, s), s > 1.2 ? 0.85 : jitter(0.04));
    },
    coin: function (step) {
      if (!ok()) return;
      var now = ctx.currentTime;
      if (now - lastCoin < 0.045) return;
      lastCoin = now;
      play('coin', 0.35, Math.pow(1.03, Math.min(step || 0, 24)));
    },
    upgrade: function () { if (ok()) play('upgrade', 0.6, 1); },
    fanfare: function () { if (ok()) play('fanfare', 0.6, 1); },
    pop: function () { if (ok()) play('pop', 0.45, jitter(0.15)); }
  };
})();
