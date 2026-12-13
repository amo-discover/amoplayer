/* Remote control focus: arrows move to the nearest .focusable in that direction inside
   the current scope (a screen or the choice sheet); OK runs the item's action. A pointer
   (a pointer remote, a mouse) focuses what it hovers and clicks run the same action. */
(function (Amo) {
  'use strict';
  var N = Amo.nav = {};
  var scope = document.body, current = null;

  function visible(el) {
    if (!el || el.offsetParent === null) return false;
    for (var n = el; n && n !== document.body; n = n.parentNode) if (n.classList && n.classList.contains('hidden')) return false;
    return true;
  }

  N.items = function () {
    var all = scope.querySelectorAll('.focusable'), out = [];
    for (var i = 0; i < all.length; i++) if (visible(all[i])) out.push(all[i]);
    return out;
  };

  N.current = function () { return current && visible(current) && scope.contains(current) ? current : null; };

  function keepInView(el) {
    for (var box = el.parentNode; box && box !== document.body; box = box.parentNode) {
      if (box.getAttribute && box.getAttribute('data-scroll')) {
        var h = el.offsetHeight, pad = 8;
        var top = el.offsetParent === box ? el.offsetTop : el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
        if (top - pad < box.scrollTop) box.scrollTop = Math.max(0, top - pad);
        else if (top + h + pad > box.scrollTop + box.clientHeight) box.scrollTop = top + h + pad - box.clientHeight;
        return;
      }
    }
  }

  N.focus = function (el) {
    if (!el) return;
    if (current && current !== el) {
      current.classList.remove('is-focused');
      if (current.tagName === 'INPUT' && document.activeElement === current) current.blur();
    }
    current = el;
    el.classList.add('is-focused');
    keepInView(el);
    if (N.onFocus) N.onFocus(el);
  };

  N.setScope = function (root, first) {
    scope = root || document.body;
    var pick = first && visible(first) ? first : null;
    if (!pick) { var items = N.items(); pick = items[0] || null; }
    if (pick) N.focus(pick); else current = null;
  };

  N.move = function (dir) {
    var cur = N.current();
    var items = N.items();
    if (!cur) { if (items[0]) N.focus(items[0]); return !!items[0]; }
    var a = cur.getBoundingClientRect();
    var ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    var best = null, bestScore = Infinity;
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      if (el === cur) continue;
      var b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      var main, side;
      if (dir === 'right') { if (bx <= ax + 1 || b.right <= a.right) continue; main = Math.max(0, b.left - a.right); side = Math.abs(by - ay); }
      else if (dir === 'left') { if (bx >= ax - 1 || b.left >= a.left) continue; main = Math.max(0, a.left - b.right); side = Math.abs(by - ay); }
      else if (dir === 'down') { if (by <= ay + 1 || b.bottom <= a.bottom) continue; main = Math.max(0, b.top - a.bottom); side = overlap(a.left, a.right, b.left, b.right) ? 0 : Math.abs(bx - ax); }
      else { if (by >= ay - 1 || b.top >= a.top) continue; main = Math.max(0, a.top - b.bottom); side = overlap(a.left, a.right, b.left, b.right) ? 0 : Math.abs(bx - ax); }
      var score = main + side * 2;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) N.focus(best);
    return !!best;
  };

  function overlap(a1, a2, b1, b2) { return a1 < b2 && b1 < a2; }

  N.on = function (el, fn) {
    el.amoAction = fn;
    el.addEventListener('click', function () { N.focus(el); fn(); });
  };

  N.activate = function () {
    var cur = N.current();
    if (cur && cur.amoAction) { cur.amoAction(); return true; }
    return false;
  };

  /* Pointer: focus follows the cursor; the cursor hides while the remote's keys are used.
     After a key or wheel step the browser may replay a hover for the element still under a
     resting cursor; hover counts again only once the pointer really moves. */
  var px = -1, py = -1, still = false;
  function rest() { still = true; }
  function hover(target) {
    for (var n = target; n && n !== document; n = n.parentNode) {
      if (n.classList && n.classList.contains('focusable') && scope.contains(n)) { if (n !== current) N.focus(n); return; }
    }
  }
  document.addEventListener('mouseover', function (e) { if (!still) hover(e.target); });
  document.addEventListener('mousemove', function (e) {
    if (e.clientX === px && e.clientY === py) return;
    px = e.clientX; py = e.clientY;
    document.body.classList.remove('is-pointer-hidden');
    if (still) { still = false; hover(e.target); }
  });
  /* Remote wheel / mouse wheel: steps focus through a scrolling list (recents, folders,
     the choice sheet), which keepInView then scrolls; one step per notch, at most every 120 ms. */
  var wheelAt = 0;
  function inList(el) {
    for (var n = el; n && n !== document.body; n = n.parentNode) if (n.getAttribute && n.getAttribute('data-scroll')) return true;
    return false;
  }
  document.addEventListener('wheel', function (e) {
    var cur = N.current();
    if (!cur || !e.deltaY || !(inList(e.target) || inList(cur))) return;
    if (e.preventDefault) e.preventDefault();
    var now = Date.now();
    if (now - wheelAt < 120) return;
    wheelAt = now;
    rest();
    N.move(e.deltaY > 0 ? 'down' : 'up');
  }, { passive: false });
  document.addEventListener('keydown', function () { rest(); document.body.classList.add('is-pointer-hidden'); }, true);
})(window.Amo = window.Amo || {});
