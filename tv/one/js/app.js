/* Boot and the single key router. Back on the home screen leaves the app, after the
   exit confirmation where the store requires one (platform.exitConfirm); everywhere else it steps back one level. */
(function (Amo) {
  'use strict';
  var U = Amo.util, N = Amo.nav, PL = Amo.platform;
  Amo.version = '1.0.2';
  var A = Amo.app = { screen: null };
  var from = 'home', homeFocus = null, filesFocus = null;

  A.show = function (name) {
    if (A.screen === 'home') homeFocus = N.current();
    if (A.screen === 'files') filesFocus = N.current();
    if (name === 'player') from = A.screen || 'home';
    var screens = ['home', 'files', 'player'];
    for (var i = 0; i < screens.length; i++) U.$(screens[i]).classList[screens[i] === name ? 'add' : 'remove']('is-active');
    A.screen = name;
    if (name === 'home') N.setScope(U.$('home'), homeFocus);
  };

  function onKey(e) {
    var a = PL.action(e), target = e.target;
    if (target && target.id === 'url' && document.activeElement === target) {
      if (a && Amo.home.fieldKey(a, e)) e.stopPropagation();
      return;
    }
    if (!a) return;
    e.preventDefault();
    if (Amo.dialog.isOpen()) { Amo.dialog.key(a); return; }
    if (Amo.home.starting()) { Amo.home.cancelStart(); return; }
    if (A.screen === 'player' && Amo.player.key(a)) return;
    if (A.screen === 'files' && Amo.files.key(a)) return;
    if (a === 'back') { if (A.screen === 'home') { if (PL.exitConfirm) Amo.dialog.exit(); else PL.exit(); } return; }
    if (a === 'enter') { N.activate(); return; }
    if (a === 'left' || a === 'right' || a === 'up' || a === 'down') N.move(a);
  }

  function boot(locale) {
    Amo.i18n.pick(locale);
    Amo.i18n.apply();
    Amo.home.init();
    Amo.player.init();
    Amo.player.onClose = function () {
      A.show(from === 'files' ? 'files' : 'home');
      if (from === 'files') N.setScope(U.$('files'), filesFocus);
    };
    A.show('home');
    Amo.home.focusFirst();
    Amo.home.boot();
    document.addEventListener('keydown', onKey, true);
  }

  PL.init(boot);
})(window.Amo = window.Amo || {});
