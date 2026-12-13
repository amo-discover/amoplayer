/* Shared helpers. ES5 only: these pages run on TV engines since Chromium 38. */
(function (Amo) {
  'use strict';
  var U = Amo.util = {};

  U.$ = function (id) { return document.getElementById(id); };

  U.el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  U.icon = function (id) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    var use = document.createElementNS(ns, 'use');
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-' + id);
    svg.appendChild(use);
    return svg;
  };

  /* localStorage can be missing or full on some TVs: never throw. */
  U.store = {
    get: function (key, def) {
      try { var v = window.localStorage.getItem('amo.' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (key, val) {
      try { window.localStorage.setItem('amo.' + key, JSON.stringify(val)); } catch (e) { /* ignore */ }
    }
  };

  /* Accepts "example.com/x" too: a missing scheme becomes http://. */
  U.parseUrl = function (text) {
    var s = String(text || '').replace(/^\s+|\s+$/g, '');
    if (!s) return null;
    // Remote-keyboard typos of the scheme: "https//x", "https:/x", "https:x" mean https://x.
    s = s.replace(/^(https?)(?::\/*|\/+)(?=[^\/])/i, function (m, scheme) { return scheme.toLowerCase() + '://'; });
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'http://' + s;
    if (!/^https?:\/\//i.test(s)) return null;
    var a = document.createElement('a');
    a.href = s;
    if (!a.hostname || /\s/.test(s)) return null;
    return { href: a.href, host: a.hostname, path: a.pathname || '/' };
  };

  var VIDEO = /\.(m3u8|mp4|m4v|mkv|webm|mov|avi|ts|m2ts|mts|mpg|mpeg|wmv|flv|3gp|ogv)$/i;
  var AUDIO = /\.(mp3|m4a|aac|flac|wav|ogg|opus)$/i;

  U.isMediaName = function (name) { return VIDEO.test(name) || AUDIO.test(name); };

  U.isMediaUrl = function (href) {
    var path = href.split('#')[0].split('?')[0];
    return U.isMediaName(path) || /\.m3u8(\?|$)/i.test(href) || /[?&](format|type)=(m3u8|hls|mp4)/i.test(href);
  };

  U.isHls = function (href) { return /\.m3u8(\?|#|$)/i.test(href) || /[?&](format|type)=(m3u8|hls)/i.test(href); };

  /* Asks the server what the link is when its name does not say: video or a web page. */
  U.probe = function (href, done) {
    var finished = false;
    function end(kind) { if (!finished) { finished = true; done(kind); } }
    try {
      var x = new XMLHttpRequest();
      x.open('HEAD', href, true);
      x.timeout = 4000;
      x.onload = function () {
        var t = (x.getResponseHeader('Content-Type') || '').toLowerCase();
        end(/^(video|audio)\/|mpegurl|octet-stream|mp2t/.test(t) ? 'video' : 'web');
      };
      x.onerror = x.ontimeout = function () { end('web'); };
      x.send();
    } catch (e) { end('web'); }
    setTimeout(function () { end('web'); }, 4500);
  };

  U.formatTime = function (sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    var ss = (s < 10 ? '0' : '') + s;
    return h ? h + ':' + (m < 10 ? '0' : '') + m + ':' + ss : m + ':' + ss;
  };

  U.formatSize = function (bytes) {
    if (!bytes) return '';
    var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0, n = bytes;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (n >= 10 || i === 0 ? Math.round(n) : Math.round(n * 10) / 10) + ' ' + u[i];
  };

  U.baseName = function (path) {
    var p = String(path || '').split('?')[0].replace(/\/+$/, '');
    var name = p.substring(p.lastIndexOf('/') + 1);
    try { return decodeURIComponent(name); } catch (e) { return name; }
  };

  /* Title for a link: the file name without its extension, or the site for stream
     manifests with generic names (index.m3u8, master.m3u8, playlist.m3u8 ...). */
  U.titleFor = function (u) {
    var name = U.baseName(u.path).replace(/\.[a-z0-9]{2,5}$/i, '');
    return !name || /^(index|master|playlist|manifest|stream|video|chunklist|prog_index|main)$/i.test(name) ? u.host : name;
  };

  var toastTimer = 0;
  U.toast = function (text, ms) {
    var t = U.$('toast');
    t.textContent = text;
    t.className = 'toast is-visible';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, ms || 4000);
  };

  U.show = function (node, on) {
    if (on) node.classList.remove('hidden'); else node.classList.add('hidden');
  };
})(window.Amo = window.Amo || {});
