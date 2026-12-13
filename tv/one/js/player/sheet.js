/* Choice sheet on the right of the player: a title and rows, the current one marked
   with a Coral dot, white focus. Back closes it and returns focus to its button. */
(function (Amo) {
  'use strict';
  var U = Amo.util, N = Amo.nav;
  var S = Amo.sheet = { isOpen: false };
  var back = null, onClose = null;

  S.open = function (title, items, pick, opts) {
    var box = U.$('sheet'), rows = U.$('sheet-rows'), first = null;
    opts = opts || {};
    U.$('sheet-title').textContent = title;
    rows.innerHTML = '';
    rows.scrollTop = 0;
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var row = U.el('div', 'sheet__row focusable' + (item.selected ? ' is-selected' : ''), item.label);
        if (item.sub) row.appendChild(U.el('small', '', item.sub));
        N.on(row, function () { S.close(); pick(item); });
        rows.appendChild(row);
        if (item.selected || !first) first = item.selected ? row : first || row;
      })(items[i]);
    }
    back = opts.back || null;
    onClose = opts.onClose || null;
    U.show(box, true);
    S.isOpen = true;
    N.setScope(box, first);
  };

  S.close = function () {
    if (!S.isOpen) return;
    S.isOpen = false;
    U.show(U.$('sheet'), false);
    if (onClose) onClose(back);
  };
})(window.Amo = window.Amo || {});
