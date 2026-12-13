/* File chooser (TVs whose apps may read USB): drives at the root, then folders and video files.
   Elsewhere "Choose file" opens the browser's own picker and never shows this screen. */
(function (Amo) {
  'use strict';
  var U = Amo.util, N = Amo.nav, PL = Amo.platform, t = function (k, a) { return Amo.i18n.t(k, a); };
  var F = Amo.files = {};
  var stack = [], listening = false;

  function row(icon, title, sub, action) {
    var li = U.el('li', 'row focusable' + (sub ? '' : ' row--single'));
    var ic = U.el('span', 'row__icon');
    ic.appendChild(U.icon(icon));
    li.appendChild(ic);
    li.appendChild(U.el('div', 'row__title', title));
    if (sub) li.appendChild(U.el('div', 'row__sub', sub));
    N.on(li, action);
    return li;
  }

  function note(text) {
    var list = U.$('files-list');
    list.appendChild(U.el('li', 'files__note', text));
  }

  function render(entries, err) {
    var list = U.$('files-list'), path = stack.length ? stack[stack.length - 1] : null;
    list.innerHTML = '';
    list.scrollTop = 0;
    U.$('files-path').textContent = path ? path.label : t('drives');
    if (path) list.appendChild(row('up', t('up'), '', F.up));
    if (err) note(/security|permission|denied/i.test(String(err && (err.name || err.message || err))) ? t('denied') : t(path ? 'empty' : 'no_drive'));
    else if (!entries.length) note(t(path ? 'empty' : 'no_drive'));
    for (var i = 0; i < entries.length; i++) {
      (function (e) {
        if (e.dir) list.appendChild(row(e.drive ? 'drive' : 'folder', e.name, '', function () { F.enter(e); }));
        else list.appendChild(row('film', e.name, U.formatSize(e.size), function () { F.play(e); }));
      })(entries[i]);
    }
    N.setScope(U.$('files'));
  }

  function load() {
    var path = stack.length ? stack[stack.length - 1] : null;
    if (!path) { PL.roots(function (err, roots) { render(roots || [], err); }); return; }
    PL.list(path.path, function (err, items) {
      var dirs = [], files = [];
      for (var i = 0; items && i < items.length; i++) {
        var it = items[i];
        if (it.name.charAt(0) === '.') continue;
        if (it.dir) dirs.push(it); else if (U.isMediaName(it.name)) files.push(it);
      }
      function byName(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }
      dirs.sort(byName);
      files.sort(byName);
      render(dirs.concat(files), err);
    });
  }

  F.open = function () {
    if (PL.files === 'picker') {
      PL.pick(function (f) { Amo.player.open({ url: f.uri, title: f.name, sub: U.formatSize(f.size), kind: 'file' }); });
      return;
    }
    if (PL.files !== 'storage') return;
    stack = [];
    Amo.app.show('files');
    load();
    if (!listening) { listening = true; PL.onStorageChange(function () { if (Amo.app.screen === 'files' && !stack.length) load(); }); }
  };

  F.enter = function (e) {
    var parent = stack.length ? stack[stack.length - 1].label + ' / ' : '';
    stack.push({ path: e.path, label: parent + e.name });
    load();
  };

  F.up = function () {
    stack.pop();
    load();
  };

  F.play = function (e) {
    var where = stack.length ? stack[stack.length - 1].label : '';
    Amo.home.remember({ kind: 'file', url: e.uri, title: e.name, sub: where });
    Amo.player.open({ url: e.uri, title: e.name, sub: where, kind: 'file' });
  };

  F.key = function (a) {
    if (a === 'back') { if (stack.length) F.up(); else Amo.app.show('home'); return true; }
    return false;
  };
})(window.Amo = window.Amo || {});
