/* The player screen. Keys (as in the Amo app's player): with the panel hidden, OK or Up/Down
   show it, Left/Right seek 10 s (repeated presses grow to 30 s and 60 s), Back closes; with
   the panel shown, arrows move between the timeline and buttons and Back hides it. Media
   keys work everywhere. The position of each link is remembered on this TV. */
(function (Amo) {
  'use strict';
  var U = Amo.util, N = Amo.nav, t = function (k, a) { return Amo.i18n.t(k, a); };
  var P = Amo.player = { isOpen: false };
  var root, video, engine, src = null, hideTimer = 0, waitTimer = 0, saveTimer = 0;
  var seekTarget = null, seekTimer = 0, seekStreak = 0, lastSeekAt = 0, resumeAt = 0;
  var FITS = ['fit', 'fill', 'zoom'];

  function $(id) { return U.$(id); }
  function dur() { return isFinite(video.duration) ? video.duration : 0; }

  function chrome(on) {
    clearTimeout(hideTimer);
    if (on) {
      root.classList.add('is-chrome');
      if (!N.current() || !root.contains(N.current())) N.setScope(root, $('p-play'));
      if (!video.paused && !Amo.sheet.isOpen) hideTimer = setTimeout(function () { chrome(false); }, 4500);
    } else if (!video.paused && !Amo.sheet.isOpen && seekTarget == null) {
      root.classList.remove('is-chrome');
    }
  }
  function chromeShown() { return root.classList.contains('is-chrome'); }

  function loader(on) {
    clearTimeout(waitTimer);
    if (!on) { U.show($('p-loader'), false); return; }
    waitTimer = setTimeout(function () { U.show($('p-loader'), true); }, 400);
  }

  function render() {
    var d = dur(), now = seekTarget != null ? seekTarget : video.currentTime;
    $('p-now').textContent = U.formatTime(now);
    $('p-end').textContent = d ? U.formatTime(d) : '';
    $('p-position').style.width = d ? Math.min(100, now / d * 100) + '%' : '0';
    var buf = 0;
    try { if (video.buffered.length) buf = video.buffered.end(video.buffered.length - 1); } catch (e) { /* ignore */ }
    $('p-buffer').style.width = d ? Math.min(100, buf / d * 100) + '%' : '0';
  }

  function tracks() {
    var levels = engine.levels();
    U.show($('p-quality').parentNode, levels.length > 0);
    $('p-quality').textContent = engine.hls && !engine.hls.autoLevelEnabled ? (engine.levelLabel() || t('auto')) : t('auto');
    U.show($('p-audio'), engine.audios().length > 1);
    U.show($('p-subs'), engine.subs().length > 0);
  }

  function savePos(done) {
    if (!src || /^blob:/.test(src.url)) return;
    var all = U.store.get('pos', {}), d = dur(), at = video.currentTime;
    if (done || (d && at > d * 0.95) || at < 30) delete all[src.url]; else all[src.url] = Math.floor(at);
    var keys = [];
    for (var k in all) if (all.hasOwnProperty(k)) keys.push(k);
    if (keys.length > 60) delete all[keys[0]];
    U.store.set('pos', all);
  }

  /* ---- seeking ---- */
  function seekBy(sec) {
    var d = dur();
    if (!d) return;
    var now = Date.now();
    seekStreak = now - lastSeekAt < 1200 ? seekStreak + 1 : 0;
    lastSeekAt = now;
    var step = seekStreak > 8 ? 60 : seekStreak > 3 ? 30 : 10;
    var base = seekTarget != null ? seekTarget : video.currentTime;
    seekTarget = Math.max(0, Math.min(d - 1, base + (sec > 0 ? step : -step) * (Math.abs(sec) > 10 ? 3 : 1)));
    var pv = $('p-preview');
    pv.textContent = U.formatTime(seekTarget);
    pv.style.left = seekTarget / d * 100 + '%';
    U.show(pv, true);
    $('p-timeline').classList.add('is-seeking');
    root.classList.add('is-seeking');
    chrome(true);
    N.setScope(root, $('p-timeline'));
    render();
    clearTimeout(seekTimer);
    seekTimer = setTimeout(function () {
      if (seekTarget != null) video.currentTime = seekTarget;
      seekTarget = null;
      U.show(pv, false);
      $('p-timeline').classList.remove('is-seeking');
      root.classList.remove('is-seeking');
      chrome(true);
    }, 700);
  }

  function toggle() {
    if (video.paused) { var p = video.play(); if (p && p['catch']) p['catch'](function () {}); } else video.pause();
    chrome(true);
  }

  /* ---- menus ---- */
  function menu(title, items, pick, btn) {
    clearTimeout(hideTimer);
    Amo.sheet.open(title, items, pick, { back: btn, onClose: function (b) { N.setScope(root, b); chrome(true); } });
  }

  function openQuality() {
    var items = engine.levels();
    for (var i = 0; i < items.length; i++) if (items[i].id === -1) items[i].label = t('auto');
    menu(t('quality'), items, function (it) { engine.setLevel(it.id); setTimeout(tracks, 50); }, $('p-quality'));
  }
  function openAudio() {
    var items = engine.audios();
    for (var i = 0; i < items.length; i++) if (!items[i].label) items[i].label = t('track', i + 1);
    menu(t('audio'), items, function (it) { engine.setAudio(it.id); }, $('p-audio'));
  }
  function openSubs() {
    var list = engine.subs(), any = false, items;
    for (var i = 0; i < list.length; i++) { if (!list[i].label) list[i].label = t('track', i + 1); if (list[i].selected) any = true; }
    items = [{ id: -1, label: t('off'), selected: !any }].concat(list);
    menu(t('subs'), items, function (it) { engine.setSub(it.id); }, $('p-subs'));
  }
  function openPicture() {
    var cur = U.store.get('fit', 'fit'), items = [];
    for (var i = 0; i < FITS.length; i++) items.push({ id: FITS[i], label: t(FITS[i]), selected: FITS[i] === cur });
    menu(t('picture'), items, function (it) { U.store.set('fit', it.id); applyFit(); }, $('p-picture'));
  }
  function applyFit() {
    var f = U.store.get('fit', 'fit');
    video.className = 'player__video' + (f === 'fit' ? '' : ' fit-' + f);
  }

  function fail(kind) {
    loader(false);
    clearTimeout(hideTimer);
    root.classList.add('is-chrome');
    // A secure page may not load an http:// video; home asked for its https:// address instead.
    $('p-error-text').textContent = t(src && src.upgraded ? 'https_only' : kind === 'network' ? 'net_error' : 'cant_play');
    U.show($('p-error'), true);
    N.setScope($('p-error'), $('p-error-back'));
  }

  P.open = function (source) {
    src = source;
    P.isOpen = true;
    if (Amo.platform.freshVideo && video.hasAttribute('data-used')) renewVideo();
    video.setAttribute('data-used', '1');
    Amo.app.show('player');
    U.show($('p-error'), false);
    $('p-title').textContent = source.title || U.baseName(source.url);
    $('p-sub').textContent = source.sub && source.sub !== source.title ? source.sub : '';
    root.classList.add('is-paused');
    applyFit();
    resumeAt = /^blob:/.test(source.url) ? 0 : U.store.get('pos', {})[source.url] || 0;
    loader(true);
    engine.load(source.url);
    tracks();
    render();
    chrome(true);
    clearInterval(saveTimer);
    saveTimer = setInterval(function () { savePos(false); }, 10000);
  };

  P.close = function () {
    if (!P.isOpen) return;
    savePos(false);
    P.isOpen = false;
    clearInterval(saveTimer);
    clearTimeout(hideTimer);
    loader(false);
    Amo.sheet.close();
    engine.destroy();
    src = null;
    if (P.onClose) P.onClose();
  };

  P.key = function (a) {
    if (!P.isOpen) return false;
    if (!U.$('p-error').classList.contains('hidden')) { if (a === 'back') P.close(); else if (a === 'enter') N.activate(); else if (/left|right|up|down/.test(a)) N.move(a); return true; }
    if (Amo.sheet.isOpen) {
      if (a === 'back') Amo.sheet.close(); else if (a === 'enter') N.activate(); else if (/up|down/.test(a)) N.move(a);
      return true;
    }
    if (a === 'play') { if (video.paused) toggle(); return true; }
    if (a === 'pause') { if (!video.paused) toggle(); return true; }
    if (a === 'playpause') { toggle(); return true; }
    if (a === 'stop') { P.close(); return true; }
    if (a === 'forward' || a === 'rewind') { seekBy(a === 'forward' ? 30 : -30); return true; }
    var shown = chromeShown(), cur = N.current();
    if (!shown) {
      if (a === 'left' || a === 'right') seekBy(a === 'right' ? 10 : -10);
      else if (a === 'back') P.close();
      else { chrome(true); N.setScope(root, $('p-play')); }
      return true;
    }
    if (a === 'back') { if (video.paused) P.close(); else chrome(false); return true; }
    if ((a === 'left' || a === 'right') && cur === $('p-timeline')) { seekBy(a === 'right' ? 10 : -10); return true; }
    if (a === 'enter') { if (cur === $('p-timeline')) toggle(); else N.activate(); chrome(true); return true; }
    if (/left|right|up|down/.test(a)) N.move(a);
    chrome(true);
    return true;
  };

  /* TVs that keep a decoder bound to its <video> need a new element per video. */
  function renewVideo() {
    var old = video;
    video = old.cloneNode(false);
    video.removeAttribute('src');
    old.parentNode.replaceChild(video, old);
    bindVideo();
  }

  P.init = function () {
    root = $('player');
    video = $('video');
    bindVideo();
    N.on($('p-play'), toggle);
    N.on($('p-timeline'), toggle);
    N.on($('p-quality'), openQuality);
    N.on($('p-audio'), openAudio);
    N.on($('p-subs'), openSubs);
    N.on($('p-picture'), openPicture);
    N.on($('p-error-back'), function () { P.close(); });
    root.addEventListener('mousemove', function () { if (P.isOpen) chrome(true); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && P.isOpen && !video.paused) video.pause(); });
  };

  function bindVideo() {
    engine = new Amo.Engine(video, { tracks: tracks, error: fail });
    video.addEventListener('playing', function () { loader(false); root.classList.remove('is-paused'); chrome(true); });
    video.addEventListener('pause', function () { root.classList.add('is-paused'); chrome(true); });
    video.addEventListener('waiting', function () { loader(true); });
    video.addEventListener('timeupdate', render);
    video.addEventListener('progress', render);
    video.addEventListener('loadedmetadata', function () {
      tracks();
      render();
      if (resumeAt > 30 && resumeAt < dur() * 0.95) { video.currentTime = resumeAt; U.toast(t('resumed', U.formatTime(resumeAt))); }
      resumeAt = 0;
    });
    video.addEventListener('ended', function () { savePos(true); P.close(); });
    video.addEventListener('error', function () { if (P.isOpen && !engine.hls && video.error) fail(video.error.code === 2 ? 'network' : 'decode'); });
  }
})(window.Amo = window.Amo || {});
