/* Home: one field for a video link or a web address and three actions (Play video, Open web
   app, Choose file), then recent items. OK on the field opens the TV keyboard; its Enter
   decides by itself (a media link plays, anything else opens as a web app). */
(function (Amo) {
  'use strict';
  var U = Amo.util, N = Amo.nav, PL = Amo.platform, t = function (k, a) { return Amo.i18n.t(k, a); };
  var H = Amo.home = {};
  var input, startTimer = 0;

  function error(text) { U.$('url-error').textContent = text || ''; }

  /* One entry per address: http and https, a trailing slash and letter case are the same place. */
  function sameKey(url) { return String(url || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase(); }

  /* Entries saved before the scheme typo repair ("http://https//host") become the real address. */
  function repair(it) {
    var m = /^https?:\/\/(https?)\/+(.+)$/i.exec(it.url || '');
    var u = m && U.parseUrl(m[1] + '://' + m[2]);
    if (!u) return it;
    return { kind: it.kind, url: u.href, title: it.kind === 'web' ? u.host : U.titleFor(u), sub: it.kind === 'web' ? u.href : u.host };
  }

  function unique(list, first) {
    var out = first ? [first] : [], seen = {};
    if (first) seen[sameKey(first.url)] = 1;
    for (var i = 0; i < list.length && out.length < 8; i++) {
      var it = repair(list[i]), k = sameKey(it.url);
      if (!seen[k]) { seen[k] = 1; out.push(it); }
    }
    return out;
  }

  H.remember = function (item) {
    if (/^blob:/.test(item.url)) return;
    U.store.set('recent', unique(U.store.get('recent', []), item));
    renderRecent();
  };

  function renderRecent() {
    var stored = U.store.get('recent', []), list = unique(stored), ul = U.$('recent');
    if (list.length !== stored.length) U.store.set('recent', list);
    ul.innerHTML = '';
    U.show(U.$('recent-block'), list.length > 0);
    for (var i = 0; i < list.length; i++) {
      (function (it) {
        var li = U.el('li', 'row focusable');
        var ic = U.el('span', 'row__icon');
        ic.appendChild(U.icon(it.kind === 'web' ? 'globe' : it.kind === 'file' ? 'film' : 'play'));
        li.appendChild(ic);
        li.appendChild(U.el('div', 'row__title', it.title || it.url));
        li.appendChild(U.el('div', 'row__sub', it.sub || it.url));
        N.on(li, function () { if (it.kind === 'web') goWeb(it.url); else play(it.url, it.title, it.sub, it.kind); });
        ul.appendChild(li);
      })(list[i]);
    }
  }

  /* The field opens with the last address used (a USB file has no address to show). */
  function lastUrl(href) {
    if (!/^https?:/i.test(href)) return;
    U.store.set('lastUrl', href);
    if (input && document.activeElement !== input) input.value = href;
  }

  function play(url, title, sub, kind) {
    H.remember({ kind: kind || 'video', url: url, title: title, sub: sub });
    lastUrl(url);
    // A player page opened over https may not load http:// media: ask for the https:// address.
    var upgraded = !!PL.secureOnly && /^http:/i.test(url);
    Amo.player.open({ url: upgraded ? url.replace(/^http:/i, 'https:') : url, title: title, sub: sub, kind: kind || 'video', upgraded: upgraded });
  }

  function goWeb(href) {
    var u = U.parseUrl(href);
    if (!u) return;
    H.remember({ kind: 'web', url: u.href, title: u.host, sub: u.href });
    lastUrl(u.href);
    U.store.set('lastWeb', u.href);
    try { window.sessionStorage.setItem('amo.left', '1'); } catch (e) { /* ignore */ }
    window.location.href = u.href;
  }

  /* mode: 'video', 'web' or 'auto' (Enter in the field). */
  H.submit = function (mode) {
    var u = U.parseUrl(input.value);
    if (!u) { error(t('bad_url')); N.focus(input); return; }
    error('');
    var title = U.titleFor(u);
    if (mode === 'video') return play(u.href, title, u.host);
    if (mode === 'web') return goWeb(u.href);
    if (U.isMediaUrl(u.href)) return play(u.href, title, u.host);
    U.probe(u.href, function (kind) { if (kind === 'video') play(u.href, title, u.host); else goWeb(u.href); });
  };

  /* While the TV keyboard is up the field keeps the keys; arrows up/down leave it. */
  H.fieldKey = function (a, e) {
    if (a === 'enter' || a === 'done') { e.preventDefault(); input.blur(); H.submit('auto'); return true; }
    if (a === 'back' || a === 'cancel') { e.preventDefault(); input.blur(); return true; }
    if (a === 'up' || a === 'down') { e.preventDefault(); input.blur(); N.move(a); return true; }
    return false;
  };

  function setSwitch(on) {
    var sw = U.$('act-start');
    sw.classList[on ? 'add' : 'remove']('is-on');
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  /* Start with the last web app (on by default): a 3 s notice with Stay here, so a site can never
     lock the app. */
  function startOn() { return U.store.get('startWeb', true) !== false; }

  H.boot = function () {
    var last = U.store.get('lastWeb', ''), left = false;
    /* Coming Back from the web app stays here; a TV that starts the app again in the same tab goes on. */
    try { left = window.sessionStorage.getItem('amo.left') === '1' && window.performance.navigation.type === 2; } catch (e) { /* ignore */ }
    var u = U.parseUrl(last);
    if (!startOn() || !u || left) return;
    var banner = U.el('div', 'start-banner'), stay = U.el('button', 'btn focusable', t('stay'));
    banner.appendChild(U.el('span', 'start-banner__text', t('opening', u.host)));
    banner.appendChild(stay);
    document.body.appendChild(banner);
    function cancel() { clearTimeout(startTimer); startTimer = 0; if (banner.parentNode) banner.parentNode.removeChild(banner); N.setScope(U.$('home'), input); }
    N.on(stay, cancel);
    H.cancelStart = cancel;
    N.setScope(banner, stay);
    startTimer = setTimeout(function () { cancel(); goWeb(u.href); }, 3000);
  };
  H.starting = function () { return !!startTimer; };

  H.init = function () {
    input = U.$('url');
    N.on(input, function () { input.focus(); });
    input.addEventListener('focus', function () { N.focus(input); });
    N.on(U.$('act-play'), function () { H.submit('video'); });
    N.on(U.$('act-web'), function () { H.submit('web'); });
    var fileBtn = U.$('act-file');
    if (PL.files) N.on(fileBtn, function () { Amo.files.open(); }); else U.show(fileBtn, false);
    N.on(U.$('act-start'), function () { var on = !startOn(); U.store.set('startWeb', on); setSwitch(on); });
    N.on(U.$('act-clear'), function () {
      U.store.set('recent', []); U.store.set('lastUrl', ''); U.store.set('lastWeb', '');
      input.value = ''; renderRecent(); N.focus(input);
    });
    setSwitch(startOn());
    input.value = U.store.get('lastUrl', '');
    U.$('version').textContent = Amo.version ? 'v' + Amo.version : '';
    renderRecent();
  };

  H.focusFirst = function () { N.setScope(U.$('home'), input); };
})(window.Amo = window.Amo || {});
