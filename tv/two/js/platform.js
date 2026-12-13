/* Platform layer of the hosted editions: TVs that open the app from a web address and have
   no package APIs. Replaces shared/player/js/platform.js at staging. Keys arrive as plain
   key codes; Back is 8, 461 or the TV's own constant; leaving the app is the TV's exit call,
   or the page before this one, or closing the window. Some TVs also step the page history on
   Back, whatever the page answers; spare history entries keep those steps inside the app. */
(function (Amo) {
  'use strict';
  var P = Amo.platform = {
    name: 'hosted',
    files: null,
    exitConfirm: true,
    freshVideo: true,
    secureOnly: window.location.protocol === 'https:'
  };

  var KEYS = {
    37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'enter',
    461: 'back', 10009: 'back', 27: 'back', 166: 'back',
    415: 'play', 19: 'pause', 179: 'playpause', 10252: 'playpause', 413: 'stop',
    417: 'forward', 412: 'rewind', 228: 'forward', 227: 'rewind', 234: 'pause', 178: 'stop'
  };
  /* Key constants some TVs define on the window; their numbers win over the table. */
  var NAMED = {
    VK_LEFT: 'left', VK_UP: 'up', VK_RIGHT: 'right', VK_DOWN: 'down', VK_ENTER: 'enter', VK_BACK: 'back',
    VK_PLAY: 'play', VK_PAUSE: 'pause', VK_PLAY_PAUSE: 'playpause', VK_STOP: 'stop', VK_FAST_FWD: 'forward', VK_REWIND: 'rewind'
  };
  for (var k in NAMED) if (typeof window[k] === 'number' && window[k] > 0 && window[k] !== 8) KEYS[window[k]] = NAMED[k];

  P.action = function (e) {
    if (e.keyCode !== 8) return KEYS[e.keyCode] || (/^(GoBack|BrowserBack)$/.test(e.key || '') ? 'back' : null);
    /* 8 is Back on the remote and Backspace on a keyboard: in the address field it deletes
       text first and goes back once the field is empty. */
    var field = /input|textarea/i.test((e.target && e.target.tagName) || '') && document.activeElement === e.target;
    return field && e.target.value && e.key !== 'GoBack' ? null : 'back';
  };

  /* One press can arrive as a key, as a history step, or as both: the key wins, a step
     without a key becomes one. SPARE entries, so a held Back key cannot outrun them. */
  var H = window.history, SPARE = 3, keyAt = 0, leaving = false;
  function level() { return H.state && H.state.level || 0; }
  function isBack(e) { return e.keyCode === 8 || KEYS[e.keyCode] === 'back' || /^(GoBack|BrowserBack)$/.test(e.key || ''); }
  function guard() {
    for (var l = level(); l < SPARE; l++) H.pushState({ level: l + 1 }, '');
  }
  function stepped() {
    if (leaving || level() === SPARE) return;
    guard();
    setTimeout(function () {
      if (Date.now() - keyAt < 900) return;
      var e = document.createEvent('Event');
      e.initEvent('keydown', true, true);
      e.keyCode = 461;
      document.dispatchEvent(e);
    }, 120);
  }

  /* Some TVs put the cursor in the first field of a page by themselves: OK would then submit
     the old address and Back would delete a letter. Only OK or a click may open the field. */
  var askedAt = 0;
  function asked() { askedAt = Date.now(); }
  function stray(e) {
    var el = e ? e.target : document.activeElement;
    if (el && el.tagName === 'INPUT' && Date.now() - askedAt > 700) setTimeout(function () { el.blur(); }, 0);
  }

  P.init = function (done) {
    window.addEventListener('keydown', function (e) {
      if (isBack(e)) keyAt = Date.now();
      if (KEYS[e.keyCode] === 'enter') asked();
    }, true);
    window.addEventListener('mousedown', asked, true);
    document.addEventListener('focus', stray, true);
    stray();
    try { guard(); window.addEventListener('popstate', stepped); } catch (e) { /* no history API */ }
    done(navigator.language || navigator.userLanguage);
  };

  P.exit = function () {
    try {
      var tv = window.SmartTvA_API;
      if (tv && typeof tv.exit === 'function') { tv.exit(); return; }
    } catch (e) { /* fall through */ }
    leaving = true;
    try { if (H.length > level() + 1) H.go(-level() - 1); } catch (e) { /* ignore */ }
    setTimeout(function () { try { window.close(); } catch (e) { /* ignore */ } }, 600);
  };
})(window.Amo = window.Amo || {});
