// Platform adapter. Empty implementation: no SDK is loaded.
// To ship on a portal, replace the bodies below with that portal's SDK calls.
// Rewarded entry points in the game only appear when rewardedAvailable() returns true.
window.Platform = {
  ads: {
    rewardedAvailable: function () { return false; },
    // placement: 'boost_x2' | 'offline_x2' | 'free_upgrade'. Resolves true if the reward should be granted.
    showRewarded: function (placement) { return Promise.resolve(false); },
    showInterstitial: function (placement) { return Promise.resolve(); }
  },
  loadingStart: function () {},
  loadingStop: function () {},
  gameplayStart: function () {},
  gameplayStop: function () {},
  happyTime: function () {},
  storage: {
    get: function (key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } },
    set: function (key, val) { try { window.localStorage.setItem(key, val); } catch (e) {} }
  }
};
