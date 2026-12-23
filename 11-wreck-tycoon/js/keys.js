// Shared keyboard fixes for every mode. Runs before the modes' own listeners (capture phase).
//  - takes keyboard focus on load and whenever the game is pressed (embedded previews do not give it by themselves)
//  - fills in e.code when an input method or remote desktop leaves it empty
//  - ignores shortcuts such as Ctrl+D, and releases keys whose keyup was swallowed (Mac Cmd)
(function () {
  var cv = document.getElementById('game'), held = {};
  var DRIVE = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  var BY_KEYCODE = { 87: 'KeyW', 65: 'KeyA', 83: 'KeyS', 68: 'KeyD', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 32: 'Space', 27: 'Escape', 49: 'Digit1', 50: 'Digit2', 51: 'Digit3', 69: 'KeyE', 80: 'KeyP' };
  function codeOf(e) {
    if (e.code && e.code !== 'Unidentified') return e.code;
    var k = e.key || '';
    if (/^[a-z]$/i.test(k)) return 'Key' + k.toUpperCase();
    if (/^[0-9]$/.test(k)) return 'Digit' + k;
    if (/^Arrow/.test(k)) return k;
    return BY_KEYCODE[e.keyCode] || '';
  }
  function fix(e) {
    var c = codeOf(e);
    if (c !== e.code) { try { Object.defineProperty(e, 'code', { value: c }); } catch (er) {} }
    return c;
  }
  function releaseAll() {
    var h = held; held = {};
    for (var c in h) window.dispatchEvent(new KeyboardEvent('keyup', { code: c }));
  }
  function focusGame() {
    try { window.focus(); } catch (e) {}
    if (document.activeElement && document.activeElement !== document.body && document.activeElement !== cv) return;
    try { cv.focus({ preventScroll: true }); } catch (e) {}
  }
  cv.tabIndex = -1; cv.style.outline = 'none';
  window.addEventListener('keydown', function (e) {
    var c = fix(e);
    if (!DRIVE[c]) return;
    if (e.ctrlKey || e.metaKey || e.altKey) { e.stopImmediatePropagation(); return; }
    held[c] = 1;
    e.preventDefault();
  }, true);
  window.addEventListener('keyup', function (e) {
    var c = fix(e);
    delete held[c];
    if (/^(Meta|OS|Control|Alt)/.test(c) || e.key === 'Meta') releaseAll();
  }, true);
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () { if (document.hidden) releaseAll(); });
  window.addEventListener('pointerdown', focusGame, true);
  window.addEventListener('pointerup', focusGame, true);
  window.addEventListener('load', focusGame);
  focusGame();
  window.Keys = { isDrive: function (c) { return !!DRIVE[c]; } };
})();
