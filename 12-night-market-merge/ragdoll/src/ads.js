// Playtest pages: no game-platform code at all. Same interface as the platform adapters, every call does nothing.
(function () {
  function no() {} function never() { return Promise.resolve(false); }
  window.NMM_ADS = { name: 'none', env: function () { return 'none'; }, muteHook: null, init: function () { return Promise.resolve(); },
    loadingStart: no, loadingStop: no, gameplayStart: no, gameplayStop: no, happytime: no, dataGet: function () { return null; }, dataSet: no,
    rewardedReady: function () { return false; }, showRewarded: never, showInterstitial: never };
})();
