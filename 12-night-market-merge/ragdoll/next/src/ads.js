// Platform adapter (CrazyGames SDK v3, loaded by index.html). Everything is optional and checked before use:
// outside CrazyGames (our playtest page, local files) the SDK is missing or reports a non-CrazyGames environment,
// and every call below quietly does nothing. Ads stay OFF by default (rule: ads are an interface only, entry hidden);
// turn them on with ?ads=on (real SDK) or ?ads=mock (fake 0.6 s ad for testing the flow).
// TODO before submission: verify every call in the CrazyGames QA tool (needs the user's developer account).
(function () {
  var q = location.search, mock = /[?&]ads=mock\b/.test(q), adsOn = mock || /[?&]ads=on\b/.test(q);
  var sdk = null, ready = false, env = 'none', inAd = false;
  function S() { return (window.CrazyGames && window.CrazyGames.SDK) || null; }
  function call(path, args) { // call SDK function by path if it exists; never throws
    try { var o = S(); if (!o || !ready) return; var parts = path.split('.'), fn = o; for (var i = 0; i < parts.length; i++) { fn = fn[parts[i]]; if (fn == null) return; }
      if (typeof fn !== 'function') return; var owner = o; for (i = 0; i < parts.length - 1; i++) owner = owner[parts[i]]; return fn.apply(owner, args || []); } catch (e) {}
  }
  var api = window.NMM_ADS = {
    name: 'none', env: function () { return env; }, onCrazyGames: function () { return env === 'crazygames'; },
    // muteHook(true/false) is set by the game so sound stops during ads
    muteHook: null,
    init: function () {
      return loadSdk().then(function () {
      var o = S(); if (!o || typeof o.init !== 'function') { api.name = mock ? 'mock' : 'none'; return; }
      return Promise.resolve().then(function () { return o.init(); }).then(function () { ready = true; env = o.environment || 'unknown'; api.name = 'crazygames'; }).catch(function () { ready = false; });
      });
    },
    loadingStart: function () { call('game.loadingStart'); },
    loadingStop: function () { call('game.loadingStop'); },
    gameplayStart: function () { call('game.gameplayStart'); },
    gameplayStop: function () { call('game.gameplayStop'); },
    happytime: function () { call('game.happytime'); },
    // cloud-capable save (CrazyGames data module); falls back to localStorage in the game
    dataGet: function (key) { try { var o = S(); if (ready && o && o.data && typeof o.data.getItem === 'function') return o.data.getItem(key); } catch (e) {} return null; },
    dataSet: function (key, val) { try { var o = S(); if (ready && o && o.data && typeof o.data.setItem === 'function') o.data.setItem(key, val); } catch (e) {} },
    rewardedReady: function () { return adsOn && (mock || ready); },
    showRewarded: function (placement) { return showAd('rewarded'); },
    // Between matches only. Never during play.
    showInterstitial: function (placement) { return adsOn ? showAd('midgame') : Promise.resolve(false); },
  };
  // The SDK script is only fetched on a real web page (not file://, not ?nosdk), and we never wait more than 2.5 s for it.
  var SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
  function loadSdk() {
    if (S() || location.protocol === 'file:' || /[?&]nosdk\b/.test(q)) return Promise.resolve();
    return new Promise(function (res) {
      var t = setTimeout(res, 2500), sc = document.createElement('script');
      sc.src = SDK_URL; sc.async = true; sc.onload = function () { clearTimeout(t); res(); }; sc.onerror = function () { clearTimeout(t); res(); };
      document.head.appendChild(sc);
    });
  }
  function showAd(kind) {
    if (inAd) return Promise.resolve(false);
    if (mock) { inAd = true; if (api.muteHook) api.muteHook(true); return new Promise(function (res) { setTimeout(function () { inAd = false; if (api.muteHook) api.muteHook(false); res(true); }, 600); }); }
    var o = S(); if (!ready || !o || !o.ad || typeof o.ad.requestAd !== 'function') return Promise.resolve(false);
    return new Promise(function (res) {
      inAd = true;
      var done = function (ok) { inAd = false; if (api.muteHook) api.muteHook(false); res(ok); };
      try { o.ad.requestAd(kind, { adStarted: function () { if (api.muteHook) api.muteHook(true); }, adFinished: function () { done(true); }, adError: function () { done(false); } }); } catch (e) { done(false); }
    });
  }
})();
