// GameDistribution adapter (used ONLY in the GameDistribution build: tools/build_gd.sh copies this file over src/ads.js,
// so each package carries exactly one platform SDK). Same interface as the CrazyGames adapter (window.NMM_ADS).
// Follows the official GD-HTML5 wiki (github.com/GameDistribution/GD-HTML5/wiki/SDK-Implementation):
//  - SDK loaded once, at page start (before the game starts), from https://html5.api.gamedistribution.com/main.min.js
//  - window.GD_OPTIONS = { gameId, onEvent }; SDK_GAME_PAUSE -> pause AND mute; SDK_GAME_START -> resume and unmute
//  - ads only on user input and outside gameplay: a pre-roll on the first "Play" tap, mid-rolls on Next / Retry / Menu buttons
//  - rewarded: preloadAd('rewarded') then showAd('rewarded'); reward only on SDK_REWARDED_WATCH_COMPLETE (not used by the game yet)
// GAME ID: replace the placeholder below (or pass it to tools/build_gd.sh) after "Add New Game" in the GD developer panel.
(function () {
  var GD_GAME_ID = '__GD_GAME_ID__';
  var ready = false, inAd = false, rewardOk = false, readyWait = [];
  var api = window.NMM_ADS = {
    name: 'gamedistribution', wantsPreroll: true,
    env: function () { return 'gamedistribution'; }, onCrazyGames: function () { return false; },
    muteHook: null, pauseHook: null,
    init: function () { return new Promise(function (res) { if (ready) return res(); readyWait.push(res); setTimeout(res, 3000); }); },
    loadingStart: function () {}, loadingStop: function () {}, gameplayStart: function () {}, gameplayStop: function () {}, happytime: function () {},
    dataGet: function () { return null; }, dataSet: function () {}, // GD has no cloud save: the game keeps using localStorage
    rewardedReady: function () { return false; },
    showRewarded: function () {
      var g = window.gdsdk; if (!g || typeof g.preloadAd !== 'function') return Promise.resolve(false);
      rewardOk = false;
      return g.preloadAd('rewarded').then(function () { return g.showAd('rewarded'); }).then(function () { return rewardOk; }, function () { return false; });
    },
    // pre-roll (first Play tap) and mid-rolls (between matches) — always called from a click/tap/key handler
    showPreroll: function () { return show(); },
    showInterstitial: function () { return show(); },
  };
  function show() {
    var g = window.gdsdk; if (inAd || !g || typeof g.showAd !== 'function') return Promise.resolve(false);
    try { return Promise.resolve(g.showAd()).then(function () { return true; }, function () { return false; }); } catch (e) { return Promise.resolve(false); }
  }
  function pause(on) { inAd = on; if (api.pauseHook) api.pauseHook(on); if (api.muteHook) api.muteHook(on); }
  window['GD_OPTIONS'] = {
    gameId: GD_GAME_ID,
    onEvent: function (event) {
      switch (event.name) {
        case 'SDK_GAME_PAUSE': pause(true); break;            // an ad is about to play: pause AND mute
        case 'SDK_GAME_START': pause(false); break;           // ad finished: resume and unmute
        case 'SDK_READY': ready = true; readyWait.splice(0).forEach(function (r) { r(); }); break;
        case 'SDK_REWARDED_WATCH_COMPLETE': rewardOk = true; break;
        case 'SDK_ERROR': readyWait.splice(0).forEach(function (r) { r(); }); break;
      }
    },
  };
  // load the SDK once, now (not on a button press). Skipped for local files so offline tests stay quiet.
  if (location.protocol !== 'file:' && !/[?&]nosdk\b/.test(location.search)) (function (d, s, id) {
    var js, fjs = d.getElementsByTagName(s)[0];
    if (d.getElementById(id)) return;
    js = d.createElement(s); js.id = id; js.src = 'https://html5.api.gamedistribution.com/main.min.js';
    fjs.parentNode.insertBefore(js, fjs);
  }(document, 'script', 'gamedistribution-jssdk'));
})();
