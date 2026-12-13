/* Copy in the 14 Amo languages (js/i18n/<code>.js). The TV's language decides;
   English when it is not one of them. Hebrew turns the page right to left. */
(function (Amo) {
  'use strict';
  var dicts = {};
  var I = Amo.i18n = { lang: 'en' };

  I.add = function (code, dict) { dicts[code] = dict; };

  I.t = function (key, arg) {
    var s = (dicts[I.lang] && dicts[I.lang][key]) || dicts.en[key] || key;
    return arg == null ? s : s.replace('{0}', arg);
  };

  I.pick = function (locale) {
    var code = String(locale || '').toLowerCase().replace('_', '-').split('-')[0];
    I.lang = dicts[code] ? code : 'en';
    document.documentElement.lang = I.lang;
    document.documentElement.dir = I.lang === 'he' ? 'rtl' : 'ltr';
  };

  I.apply = function (root) {
    var nodes = (root || document).querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = I.t(nodes[i].getAttribute('data-i18n'));
  };
})(window.Amo = window.Amo || {});
