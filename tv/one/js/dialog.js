/* Exit confirmation (stores that require it, platform.exitConfirm): Back on the home screen asks
   "Exit Amo Player?"; Exit closes the app, Cancel or Back keeps it open. Built from plain
   HTML so it works on every TV engine; focus starts on Exit. */
(function (Amo) {
  'use strict';
  var U = Amo.util, N = Amo.nav, t = function (k, a) { return Amo.i18n.t(k, a); };
  var D = Amo.dialog = {};
  var veil = null, back = null;

  D.isOpen = function () { return !!veil; };

  D.close = function () {
    if (!veil) return;
    veil.parentNode.removeChild(veil);
    veil = null;
    N.setScope(U.$('home'), back);
  };

  D.exit = function () {
    if (veil) return;
    back = N.current();
    veil = U.el('div', 'dialog-veil');
    var box = U.el('div', 'dialog');
    box.setAttribute('role', 'alertdialog');
    box.appendChild(U.el('div', 'dialog__title', t('exit_q')));
    var actions = U.el('div', 'dialog__actions');
    var yes = U.el('button', 'btn btn--primary focusable', t('exit'));
    var no = U.el('button', 'btn focusable', t('cancel'));
    actions.appendChild(yes);
    actions.appendChild(no);
    box.appendChild(actions);
    veil.appendChild(box);
    document.body.appendChild(veil);
    N.on(yes, function () { Amo.platform.exit(); });
    N.on(no, D.close);
    N.setScope(veil, yes);
  };

  D.key = function (a) {
    if (a === 'back') D.close();
    else if (a === 'enter') N.activate();
    else if (a === 'left' || a === 'right' || a === 'up' || a === 'down') N.move(a);
  };
})(window.Amo = window.Amo || {});
