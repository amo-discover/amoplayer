/* Playback engine: hls.js (the same 1.4.7 build the Amo app's player uses) for HLS where
   Media Source Extensions exist, the TV's own decoder for everything else. A stream hls.js
   cannot open (a server without cross-origin headers, a codec MSE lacks) goes to the TV's own
   HLS player once, from the same second. Exposes quality levels, audio tracks and subtitles as plain lists. */
(function (Amo) {
  'use strict';
  var U = Amo.util;

  function Engine(video, on) {
    this.video = video;
    this.on = on;
    this.hls = null;
    this.retried = { net: false, media: false };
  }

  Engine.prototype.load = function (url) {
    var self = this, v = this.video, Hls = window.Hls;
    this.destroy();
    if (U.isHls(url) && Hls && Hls.isSupported()) {
      var hls = this.hls = new Hls({ enableWorker: true, lowLatencyMode: false, backBufferLength: 60, renderTextTracksNatively: true });
      hls.on(Hls.Events.MANIFEST_PARSED, function () { self.on.tracks(); });
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, function () { self.on.tracks(); });
      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, function () { self.on.tracks(); });
      hls.on(Hls.Events.LEVEL_SWITCHED, function () { self.on.tracks(); });
      hls.on(Hls.Events.ERROR, function (ev, data) {
        if (!data || !data.fatal || self.hls !== hls) return;
        // Nothing to reload without a playlist: hls.startLoad() would wait for ever.
        if (/^manifest/i.test(data.details || '')) { if (!self.native(url)) self.on.error(data.details === 'manifestIncompatibleCodecsError' ? 'decode' : 'network'); return; }
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && !self.retried.net) { self.retried.net = true; hls.startLoad(); return; }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !self.retried.media) { self.retried.media = true; hls.recoverMediaError(); return; }
        if (data.type !== Hls.ErrorTypes.NETWORK_ERROR && self.native(url)) return;
        self.on.error(data.type === Hls.ErrorTypes.NETWORK_ERROR ? 'network' : 'decode');
      });
      hls.loadSource(url);
      hls.attachMedia(v);
    } else {
      v.src = url;
      v.load();
    }
    var started = v.play();
    if (started && started['catch']) started['catch'](function () { /* autoplay refused: the panel shows Play */ });
  };

  /* Hands the stream to the TV's own HLS player; false when it has none. */
  Engine.prototype.native = function (url) {
    var v = this.video, at = v.currentTime || 0, can = '';
    try { can = v.canPlayType('application/vnd.apple.mpegurl') || v.canPlayType('application/x-mpegURL'); } catch (e) { /* none */ }
    if (!can) return false;
    this.hls.destroy();
    this.hls = null;
    if (at > 1) {
      var seek = function () { v.removeEventListener('loadedmetadata', seek); if (isFinite(v.duration)) v.currentTime = at; };
      v.addEventListener('loadedmetadata', seek);
    }
    v.src = url;
    v.load();
    var p = v.play();
    if (p && p['catch']) p['catch'](function () { /* the error event reports a failure */ });
    this.on.tracks();
    return true;
  };

  Engine.prototype.destroy = function () {
    if (this.hls) { try { this.hls.destroy(); } catch (e) { /* ignore */ } this.hls = null; }
    this.retried = { net: false, media: false };
    var v = this.video;
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ }
  };

  /* Quality: hls.js levels by height; -1 is automatic. */
  Engine.prototype.levels = function () {
    if (!this.hls || !this.hls.levels || this.hls.levels.length < 2) return [];
    var out = [{ id: -1, label: null, selected: this.hls.autoLevelEnabled }];
    for (var i = this.hls.levels.length - 1; i >= 0; i--) {
      var l = this.hls.levels[i];
      out.push({ id: i, label: l.height ? l.height + 'p' : Math.round(l.bitrate / 1000) + ' kbps', selected: !this.hls.autoLevelEnabled && this.hls.currentLevel === i });
    }
    return out;
  };
  Engine.prototype.setLevel = function (id) { if (this.hls) this.hls.currentLevel = id; };
  Engine.prototype.levelLabel = function () {
    if (!this.hls || this.hls.currentLevel < 0 || !this.hls.levels[this.hls.currentLevel]) return null;
    var h = this.hls.levels[this.hls.currentLevel].height;
    return h ? h + 'p' : null;
  };

  function langName(code) { return code ? String(code).toUpperCase() : ''; }

  /* Audio: hls.js renditions or the decoder's own audioTracks (TVs, Safari). */
  Engine.prototype.audios = function () {
    var out = [], i;
    if (this.hls && this.hls.audioTracks && this.hls.audioTracks.length) {
      for (i = 0; i < this.hls.audioTracks.length; i++) {
        var t = this.hls.audioTracks[i];
        out.push({ id: i, label: t.name || langName(t.lang), sub: t.name && t.lang ? langName(t.lang) : '', selected: this.hls.audioTrack === i });
      }
    } else if (this.video.audioTracks && this.video.audioTracks.length) {
      for (i = 0; i < this.video.audioTracks.length; i++) {
        var a = this.video.audioTracks[i];
        out.push({ id: i, label: a.label || langName(a.language), sub: a.label && a.language ? langName(a.language) : '', selected: a.enabled });
      }
    }
    return out;
  };
  Engine.prototype.setAudio = function (id) {
    if (this.hls && this.hls.audioTracks && this.hls.audioTracks.length) { this.hls.audioTrack = id; return; }
    var list = this.video.audioTracks;
    for (var i = 0; list && i < list.length; i++) list[i].enabled = i === id;
  };

  /* Subtitles: hls.js subtitle renditions or the video's text tracks; -1 is off. */
  Engine.prototype.subs = function () {
    var out = [], i;
    if (this.hls && this.hls.subtitleTracks && this.hls.subtitleTracks.length) {
      for (i = 0; i < this.hls.subtitleTracks.length; i++) {
        var s = this.hls.subtitleTracks[i];
        out.push({ id: i, label: s.name || langName(s.lang), sub: s.name && s.lang ? langName(s.lang) : '', selected: this.hls.subtitleTrack === i });
      }
    } else {
      var tt = this.video.textTracks;
      for (i = 0; tt && i < tt.length; i++) {
        if (tt[i].kind !== 'subtitles' && tt[i].kind !== 'captions') continue;
        out.push({ id: i, label: tt[i].label || langName(tt[i].language), sub: '', selected: tt[i].mode === 'showing' });
      }
    }
    return out;
  };
  Engine.prototype.setSub = function (id) {
    if (this.hls && this.hls.subtitleTracks && this.hls.subtitleTracks.length) {
      this.hls.subtitleDisplay = id >= 0;
      this.hls.subtitleTrack = id;
      return;
    }
    var tt = this.video.textTracks;
    for (var i = 0; tt && i < tt.length; i++) tt[i].mode = i === id ? 'showing' : 'disabled';
  };

  Amo.Engine = Engine;
})(window.Amo = window.Amo || {});
