// Platform adapter. Empty on purpose: no SDK is loaded, so every ad button stays hidden.
// When a platform SDK is approved, fill in init / rewardedReady / showRewarded / showInterstitial here only.
// For local testing of the reward buttons, open the game with ?ads=mock
(function () {
  var mock = /[?&]ads=mock\b/.test(location.search);
  window.NMM_ADS = {
    name: mock ? 'mock' : 'none',
    init: function () { return Promise.resolve(); },
    // Return true only when a rewarded ad can actually be shown right now.
    rewardedReady: function () { return mock; },
    // Resolves true if the player watched to the end and should get the reward.
    showRewarded: function (placement) {
      if (!mock) return Promise.resolve(false);
      return new Promise(function (res) { setTimeout(function () { res(true); }, 600); });
    },
    // Between runs only. Never during play.
    showInterstitial: function (placement) { return Promise.resolve(); },
    // Platform hooks for gameplay start/stop (some platforms want these).
    gameplayStart: function () {},
    gameplayStop: function () {},
  };
})();
