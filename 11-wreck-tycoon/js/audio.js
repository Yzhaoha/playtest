// Sound effects and background music from recorded CC0 files (see docs/音频来源.md).
// Unlocks on first user gesture. Same SFX.* API as before, plus a music toggle.
window.SFX = (function () {
  var ctx = null, master = null, sfxBus = null, musicBus = null;
  var muted = false, musicOn = true;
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
      var done = function (b) { buf[key] = b; };
      try {
        var p = ctx.decodeAudioData(x.response, done, function () {});
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    };
    x.send();
  }

  // pre: load the short sounds only; music waits for the first real input
  function init(pre) {
    if (pre !== true) unlocked = true;
    if (ctx) { if (ctx.state !== 'running' && !held && !away) ctx.resume(); if (!el || el.paused) syncMusic(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    var comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = level(); musicBus.connect(master);
    var e = ext();
    NAMES.forEach(function (n) { load(BASE + 'sfx/' + n + '.' + e, n); });
    if (window.RUSH_AUDIO) Object.keys(FX).forEach(function (n) { load(BASE + 'sfx/' + n + '.' + e, n); });
    syncMusic();
  }

  // Music streams through an <audio> element: long tracks start at once and are never decoded whole into memory.
  var el = null, track = MUSIC, held = false, away = false, duckT = 0, unlocked = false;
  function level() { return track === MUSIC ? 0.32 : 0.3; }
  function wantMusic() { return musicOn && !muted && !held && !away && unlocked; }
  function syncMusic() {
    if (!ctx || !unlocked) return;
    if (!wantMusic()) { if (el) el.pause(); return; }
    if (!el) {
      el = new Audio(); el.loop = true; el.preload = 'auto';
      try { ctx.createMediaElementSource(el).connect(musicBus); } catch (e) { el.volume = level(); }
    }
    if (el._t !== track) { el._t = track; el.src = BASE + 'music/' + track + '.' + ext(); musicBus.gain.value = level(); }
    var p = el.play(); if (p && p.catch) p.catch(function () {});
  }
  function duck(depth, sec) {
    if (!ctx) return; var g = musicBus.gain, n = ctx.currentTime; if (n < duckT) return; duckT = n + sec * 0.6;
    g.cancelScheduledValues(n); g.setTargetAtTime(level() * depth, n, 0.03); g.setTargetAtTime(level(), n + sec, 0.25);
  }
  // one switch for "nothing may sound": tab hidden or game paused
  function syncCtx() {
    if (!ctx) return;
    if (held || away) { ctx.suspend(); } else if (ctx.state !== 'running' && unlocked) ctx.resume();
    syncMusic();
  }
  document.addEventListener('visibilitychange', function () { away = document.hidden; syncCtx(); });
  window.addEventListener('pagehide', function () { away = true; syncCtx(); });
  window.addEventListener('pageshow', function () { away = document.hidden; syncCtx(); });

  // Picked by ear on 2026-12-24. [volume, shortest gap in s, voices at once, pitch jitter, music duck]
  var FX = {
    rocket: [0.3, 0.12, 2, 0.08], boom: [0.5, 0.08, 3, 0.1], saw: [0.26, 0.15, 2, 0.08], quake: [0.7, 0.3, 1, 0.05, 0.7], zap: [0.42, 0.25, 2, 0.08],
    laser: [0.32, 0.4, 1, 0.05], wind: [0.35, 1.2, 1, 0.05], glass: [0.34, 0.09, 2, 0.12], steel: [0.38, 0.14, 2, 0.1], boss: [1, 1, 1, 0, 0.35],
    evo: [0.55, 0.3, 1, 0, 0.6], card: [0.5, 0.05, 1, 0], craft: [0.6, 0.1, 1, 0.04], tick: [0.5, 0.5, 1, 0],
    // truck skills, stars on the result card, buttons
    ram: [0.42, 0.5, 1, 0.08], giant: [0.55, 1, 1, 0, 0.6], jackpot: [0.6, 0.6, 1, 0.04, 0.7], rage: [0.6, 2, 1, 0, 0.5], burst: [0.4, 0.5, 1, 0.06], star: [0.45, 0.1, 3, 0], click: [0.35, 0.05, 1, 0.04],
    // complete sets
    turngold: [0.85, 0.3, 1, 0.05], stomp: [0.34, 0.35, 1, 0.1], ignite: [0.5, 1, 1, 0.04], fling: [0.45, 1, 1, 0.05], fear: [0.7, 0.4, 1, 0.08], setdone: [0.65, 0.5, 1, 0, 0.5],
    // living buildings: the constant ones stay quiet, screams never pile up
    scream: [0.42, 0.16, 2, 0.1], ouch: [0.3, 0.32, 1, 0.1], shiver: [0.28, 0.55, 2, 0.12], getup: [0.45, 0.2, 2, 0.08], steps: [0.16, 0.09, 2, 0.1], pant: [0.18, 0.6, 1, 0.08], taunt: [0.45, 0.4, 1, 0.06], caught: [0.6, 0.15, 1, 0.05]
  };
  var MAXV = 12, voices = 0, count = {}, lastAt = {}, stats = {};
  function fx(name, vol, rate) {
    var f = FX[name]; if (!f || !ok() || !buf[name]) return;
    var n = ctx.currentTime;
    if (n - (lastAt[name] || -9) < f[1] || (count[name] || 0) >= f[2]) return;
    if (!play(name, f[0] * (vol == null ? 1 : vol), (rate || 1) * (f[3] ? jitter(f[3]) : 1), 0, function () { count[name]--; }, !!f[4] || /^(card|tick|turngold|ignite|fling|fear|star|ram)$/.test(name))) return;
    lastAt[name] = n; count[name] = (count[name] || 0) + 1; stats[name] = (stats[name] || 0) + 1;
    if (f[4]) duck(f[4], name === 'boss' ? 1.4 : 0.5);
  }

  function ok() { return ctx && !muted && ctx.state === 'running'; }

  // at most MAXV sounds at once, two slots kept free for the rare big ones
  function play(name, gain, rate, when, end, big) {
    if (!isFinite(gain) || !isFinite(rate || 1)) return false;
    var b = buf[name]; if (!b || voices >= (big ? MAXV + 2 : MAXV)) return false;
    voices++;
    var s = ctx.createBufferSource(); s.buffer = b;
    s.playbackRate.value = rate || 1;
    var g = ctx.createGain(); g.gain.value = gain;
    s.connect(g); g.connect(sfxBus);
    s.onended = function () { voices--; if (end) end(); };
    s.start(when || ctx.currentTime);
    return true;
  }
  function jitter(a) { return 1 + (Math.random() * 2 - 1) * a; }

  return {
    init: init,
    setMuted: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; syncMusic(); },
    isMuted: function () { return muted; },
    isMusicOn: function () { return musicOn; },
    loaded: function () { return Object.keys(buf); },
    musicPlaying: function () { return !!el && !el.paused; },
    fx: fx,
    track: function (n) { if (track === n) return; track = n; syncMusic(); },
    hold: function (h) { held = !!h; syncCtx(); },
    debug: function () { return { state: ctx && ctx.state, track: el && el._t, paused: el ? el.paused : null, time: el && el.currentTime, voices: voices, stats: stats }; },
    setMusic: function (on) {
      musicOn = !!on;
      try { if (window.Platform) Platform.storage.set(MUSIC_KEY, on ? '1' : '0'); else localStorage.setItem(MUSIC_KEY, on ? '1' : '0'); } catch (e) {}
      syncMusic();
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
