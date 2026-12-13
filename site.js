// beamandbough.com's only script (owner's asks, Dec 11, 2026): the sun and moon switch for light and dark mode, and
// the ☰ menu that slides in from the left, like the app's, (Dec 12, 2026) the Pro box's tappable prices and the top bar
// that tucks away as you scroll down and comes back as soon as you scroll up a little. It loads
// nothing and sends nothing. The only thing it
// keeps is the switch's choice, in this browser's local storage ("bb-theme"), and only when it differs from the
// device's own setting. Without it the site works as before and follows the device.
/* eslint-disable no-var */

// The app's release rules for its menu (src/components/menuGesture.ts); __tests__/site.test.ts checks they match.
function shouldClose(dx, speed, width) {
  if (speed < -0.05) return dx < -20;
  if (speed > 0.05) return false;
  return dx < -width / 2;
}
function shouldOpen(progress, speed) {
  if (speed > 0.05) return true;
  if (speed < -0.05) return false;
  return progress > 0.4;
}
function slideOffMs(remainingPx, speed) {
  return Math.round(Math.max(90, Math.min(220, remainingPx / Math.max(Math.abs(speed), 1.2))));
}

// The top bar (owner's ask, Dec 12, 2026, "like a freeze pane in Excel"): it stays at the top of the window, tucks away
// once you scroll down past it and comes back after BAR_TURN pixels of scrolling up, from anywhere on the page. `turn`
// is where the scroll last changed direction, so slow scrolling (a few pixels at a time) still counts.
var BAR_TURN = 8;
function barStep(state, y, barHeight) {
  if (y <= barHeight) return { shown: true, turn: y };
  if (state.shown) {
    if (y < state.turn) return { shown: true, turn: y };
    if (y - state.turn > BAR_TURN) return { shown: false, turn: y };
    return state;
  }
  if (y > state.turn) return { shown: false, turn: y };
  if (state.turn - y > BAR_TURN) return { shown: true, turn: y };
  return state;
}

if (typeof module !== 'undefined') module.exports = { shouldClose, shouldOpen, slideOffMs, barStep, BAR_TURN };

if (typeof document !== 'undefined')
  (function () {
    var KEY = 'bb-theme';
    var COLORS = { light: '#fff6f0', dark: '#1b1713' };
    var root = document.documentElement;
    var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function device() {
      return media && media.matches ? 'dark' : 'light';
    }
    function saved() {
      try {
        var v = localStorage.getItem(KEY);
        return v === 'light' || v === 'dark' ? v : null;
      } catch (e) {
        return null;
      }
    }
    // Only for this page, when the browser won't keep anything.
    var picked = null;
    function chosen() {
      return saved() || picked;
    }
    function current() {
      return chosen() || device();
    }
    // The bar color phones draw around the page follows the switch too.
    function paint() {
      var theme = chosen();
      if (theme) root.setAttribute('data-theme', theme);
      else root.removeAttribute('data-theme');
      var metas = document.querySelectorAll('meta[name="theme-color"]');
      for (var i = 0; i < metas.length; i++) {
        var own = /dark/.test(metas[i].getAttribute('media') || '') ? COLORS.dark : COLORS.light;
        metas[i].setAttribute('content', theme ? COLORS[theme] : own);
      }
    }
    paint();
    root.classList.add('js');

    document.addEventListener('DOMContentLoaded', function () {
      // ---------- The sun and moon switch ----------
      var buttons = document.querySelectorAll('.theme button');
      function show() {
        var now = current();
        for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(buttons[i].value === now));
      }
      for (var i = 0; i < buttons.length; i++)
        buttons[i].addEventListener('click', function (e) {
          var pick = e.currentTarget.value;
          // Picking what the device already uses keeps nothing: the site just follows the device again.
          picked = null;
          try {
            if (pick === device()) localStorage.removeItem(KEY);
            else localStorage.setItem(KEY, pick);
          } catch (err) {
            picked = pick === device() ? null : pick;
          }
          paint();
          show();
        });
      if (media && media.addEventListener)
        media.addEventListener('change', function () {
          paint();
          show();
        });
      show();

      // ---------- The Pro box's prices (owner's call, Dec 12, 2026) ----------
      // Each line under the big price is a button that makes its length the big price. It only shows one of the
      // blocks already on the page and hides the others; nothing is kept.
      var offers = document.querySelectorAll('.offer');
      var lines = document.querySelectorAll('.plan-line');
      function showOffer(e) {
        var want = e.currentTarget.getAttribute('data-show');
        var next = null;
        for (var k = 0; k < offers.length; k++) {
          var on = offers[k].getAttribute('data-plan') === want;
          offers[k].hidden = !on;
          if (on) next = offers[k];
        }
        if (next) next.focus({ preventScroll: true });
      }
      for (var j = 0; j < lines.length; j++) {
        lines[j].removeAttribute('disabled');
        lines[j].addEventListener('click', showOffer);
      }

      // ---------- The top bar that comes back when you scroll up (owner's ask, Dec 12, 2026) ----------
      // It stays out while it has the keyboard focus or the menu is open.
      var bar = document.querySelector('body > header.top');
      if (bar) {
        var barState = { shown: true, turn: window.scrollY };
        var queued = false;
        function placeBar() {
          queued = false;
          var y = Math.max(0, window.scrollY);
          barState = barStep(barState, y, bar.offsetHeight);
          var keep = bar.contains(document.activeElement) || root.classList.contains('menu-open');
          bar.classList.toggle('tucked', !barState.shown && !keep);
          bar.classList.toggle('floating', y > 0);
        }
        window.addEventListener(
          'scroll',
          function () {
            if (!queued) {
              queued = true;
              window.requestAnimationFrame(placeBar);
            }
          },
          { passive: true }
        );
        bar.addEventListener('focusin', function () {
          bar.classList.remove('tucked');
        });
        placeBar();
      }

      // ---------- The ☰ menu (on every screen since Dec 11, 2026; swipes work on touch screens) ----------
      var btn = document.querySelector('.menu-btn');
      var drawer = document.getElementById('menu');
      if (!btn || !drawer) return;
      var panel = drawer.querySelector('.drawer-panel');
      var still = window.matchMedia('(prefers-reduced-motion: reduce)');
      var outside = document.querySelectorAll('body > header, body > main, body > footer, body > .skip');
      var isOpen = false;
      var timer = 0;

      function width() {
        return panel.getBoundingClientRect().width || 300;
      }
      function setP(p, ms) {
        drawer.style.setProperty('--p', String(p));
        drawer.style.setProperty('--ms', (still.matches ? 0 : ms) + 'ms');
      }
      function lockPage(on) {
        root.classList.toggle('menu-open', on);
        for (var i = 0; i < outside.length; i++) {
          if (on) outside[i].setAttribute('inert', '');
          else outside[i].removeAttribute('inert');
        }
      }
      function reveal() {
        clearTimeout(timer);
        if (drawer.hidden) {
          drawer.hidden = false;
          setP(0, 0);
          void drawer.offsetWidth;
        }
      }
      function open(ms, fromKeys) {
        reveal();
        drawer.classList.remove('dragging');
        setP(1, ms == null ? 200 : ms);
        if (!isOpen) {
          isOpen = true;
          btn.setAttribute('aria-expanded', 'true');
          lockPage(true);
          var first = fromKeys ? drawer.querySelector('nav a') : panel;
          if (first) first.focus({ preventScroll: true });
        }
      }
      function close(ms, back) {
        var wasOpen = isOpen;
        drawer.classList.remove('dragging');
        var time = ms == null ? 200 : ms;
        setP(0, time);
        isOpen = false;
        btn.setAttribute('aria-expanded', 'false');
        lockPage(false);
        clearTimeout(timer);
        timer = setTimeout(function () {
          drawer.hidden = true;
        }, still.matches ? 0 : time + 40);
        if (wasOpen && back !== false) btn.focus({ preventScroll: true });
      }

      btn.addEventListener('click', function (e) {
        open(200, e.detail === 0);
      });
      drawer.addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest && t.closest('[data-close]')) close();
        else if (t.closest && t.closest('nav a')) close(160, false);
      });
      document.addEventListener('keydown', function (e) {
        if (isOpen && e.key === 'Escape') close();
      });

      // A swipe right that starts on the left part of the screen opens it and the menu follows the finger; a swipe
      // left closes it. Like the app: the direction the finger was moving when it let go decides.
      var start = null;
      var track = false;
      var last = null;
      var speed = 0;
      document.addEventListener(
        'touchstart',
        function (e) {
          start = null;
          if (e.touches.length !== 1) return;
          var t = e.touches[0];
          if (!isOpen && t.clientX > window.innerWidth * 0.4) return;
          start = { x: t.clientX, y: t.clientY, opened: isOpen };
          last = { x: t.clientX, at: e.timeStamp };
          speed = 0;
          track = false;
        },
        { passive: true }
      );
      document.addEventListener(
        'touchmove',
        function (e) {
          if (!start) return;
          var t = e.touches[0];
          var dx = t.clientX - start.x;
          var dy = t.clientY - start.y;
          if (!track) {
            if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
            var sideways = Math.abs(dx) > Math.abs(dy) * 2;
            if (!sideways || (start.opened ? dx > 0 : dx < 24)) {
              if (!sideways || Math.abs(dy) > 10) start = null;
              return;
            }
            track = true;
            reveal();
            drawer.classList.add('dragging');
          }
          var w = width();
          var p = start.opened ? 1 + Math.min(0, dx) / w : Math.max(0, Math.min(1, dx / w));
          drawer.style.setProperty('--p', String(p));
          if (e.timeStamp > last.at) speed = (t.clientX - last.x) / (e.timeStamp - last.at);
          last = { x: t.clientX, at: e.timeStamp };
        },
        { passive: true }
      );
      function release(e) {
        if (!start || !track) {
          start = null;
          return;
        }
        var w = width();
        var p = parseFloat(drawer.style.getPropertyValue('--p')) || 0;
        var v = e.timeStamp - last.at > 80 ? 0 : speed;
        if (start.opened) {
          var dx = (p - 1) * w;
          if (shouldClose(dx, v, w)) close(slideOffMs(p * w, v), false);
          else open(slideOffMs((1 - p) * w, v));
        } else if (shouldOpen(p, v)) open(slideOffMs((1 - p) * w, v));
        else close(slideOffMs(p * w, v), false);
        start = null;
        track = false;
      }
      document.addEventListener('touchend', release);
      document.addEventListener('touchcancel', release);
    });
  })();
