/**
 * vCraft — "Sân Khấu Sơn Mài & Trống Đồng Đa Lớp" (heritage-3d.js)
 * Zero-dependency, strict CSP ('self'), GPU-composited 3D depth controller.
 * Completely exempts .leaflet-container (#village-map) and respects
 * prefers-reduced-motion.
 */
(function () {
  'use strict';

  var prefersReduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasFinePointer = window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  /* --------------------------------------------------------------------------
   * 1. Ensure #main-content Landmark Target Exists for Skip Link
   * ----------------------------------------------------------------------- */
  function ensureMainLandmarkId() {
    var main = document.querySelector('main.site-main');
    if (main && !main.id) {
      main.id = 'main-content';
    }
  }

  /* --------------------------------------------------------------------------
   * 2. Ceremonial 3D Folding Lacquer Screen (once per session, non-blocking)
   * ----------------------------------------------------------------------- */
  function initHeritageOverture() {
    var screen = document.getElementById('heritage-overture');
    if (!screen) return;

    if (prefersReduced) {
      screen.remove();
      return;
    }

    var seen = false;
    try {
      seen = window.sessionStorage.getItem('vcraft-overture-seen') === '1';
      if (!seen) window.sessionStorage.setItem('vcraft-overture-seen', '1');
    } catch (e) {
      seen = false;
    }

    if (seen) {
      screen.remove();
      return;
    }

    screen.classList.add('is-active');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        setTimeout(function () {
          screen.classList.add('is-opening');
        }, 190);
      });
    });

    setTimeout(function () {
      screen.classList.remove('is-active');
      screen.classList.remove('is-opening');
      setTimeout(function () {
        if (screen.parentNode) screen.parentNode.removeChild(screen);
      }, 380);
    }, 1150);
  }

  /* --------------------------------------------------------------------------
   * 3. Hero 5-Plane 3D Diorama Tilt + 4-Village Flip Switcher
   * ----------------------------------------------------------------------- */
  function initHero3DDioramaAndSwitcher() {
    var rig = document.getElementById('hero-3d-rig');
    if (!rig) return;

    var stage = rig.closest('.heritage-hero') || rig.parentElement;

    if (hasFinePointer && !prefersReduced && stage) {
      var targetRx = 0, targetRy = 0, curRx = 0, curRy = 0;
      var gx = 50, gy = 50, rafId = null;

      function tick() {
        rafId = null;
        curRx += (targetRx - curRx) * 0.12;
        curRy += (targetRy - curRy) * 0.12;
        rig.style.setProperty('--hero-rx', curRx.toFixed(2) + 'deg');
        rig.style.setProperty('--hero-ry', curRy.toFixed(2) + 'deg');
        rig.style.setProperty('--hero-gx', gx.toFixed(1) + '%');
        rig.style.setProperty('--hero-gy', gy.toFixed(1) + '%');

        if (Math.abs(targetRx - curRx) > 0.04 || Math.abs(targetRy - curRy) > 0.04) {
          rafId = requestAnimationFrame(tick);
        }
      }

      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        targetRy = (px - 0.5) * 14;
        targetRx = (0.5 - py) * 11;
        gx = px * 100;
        gy = py * 100;
        if (!rafId) rafId = requestAnimationFrame(tick);
      }, { passive: true });

      stage.addEventListener('pointerleave', function () {
        targetRx = 0;
        targetRy = 0;
        gx = 50;
        gy = 50;
        if (!rafId) rafId = requestAnimationFrame(tick);
      });
    }

    // 4-Village Medallion Flip Switcher
    var pills = Array.prototype.slice.call(document.querySelectorAll('.hero-village-pill'));
    var core = document.getElementById('hero-artifact-core');
    var img = document.getElementById('hero-artifact-img');
    var kicker = document.getElementById('hero-artifact-kicker');
    var titleEl = document.getElementById('hero-artifact-title');
    var linkEl = document.getElementById('hero-artifact-link');
    if (!pills.length || !core || !img) return;

    var flipTimer = null;
    var activeBtn = pills[0];

    function selectVillage(btn) {
      if (!btn || btn === activeBtn) return;
      activeBtn = btn;

      pills.forEach(function (p) {
        var on = p === btn;
        p.classList.toggle('is-active', on);
        p.setAttribute('aria-selected', on ? 'true' : 'false');
      });

      var nextImg = btn.getAttribute('data-village-img') || '';
      var nextKicker = btn.getAttribute('data-village-kicker') || '';
      var nextTitle = btn.getAttribute('data-village-title') || '';
      var nextHref = btn.getAttribute('data-village-href') || '/catalog';

      function swapContent() {
        if (nextImg) {
          img.src = nextImg;
          img.alt = nextTitle;
        }
        if (kicker) kicker.textContent = nextKicker;
        if (titleEl) {
          titleEl.textContent = nextTitle;
          if (titleEl.tagName === 'A') titleEl.href = nextHref;
        }
        if (linkEl) linkEl.href = nextHref;
      }

      if (prefersReduced) {
        swapContent();
        return;
      }

      if (flipTimer) clearTimeout(flipTimer);
      core.classList.add('is-flipping');
      flipTimer = setTimeout(function () {
        swapContent();
        core.classList.remove('is-flipping');
      }, 175);
    }

    pills.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectVillage(btn);
      });
      if (hasFinePointer) {
        btn.addEventListener('pointerenter', function () {
          selectVillage(btn);
        });
      }
    });
  }

  /* --------------------------------------------------------------------------
   * 4. Subpage Masthead 3D Triptych Fans & Crest Tilt
   * ----------------------------------------------------------------------- */
  function initSubpageHeroFans() {
    if (!hasFinePointer || prefersReduced) return;
    var fans = document.querySelectorAll('[data-hero-3d-fan]');
    fans.forEach(function (fan) {
      if (fan.dataset.fanBound === '1') return;
      fan.dataset.fanBound = '1';
      var hero = fan.closest('.editorial-page-hero') || fan.parentElement;
      if (!hero) return;

      var rafId = null;
      var rx = 0, ry = 0;

      function apply() {
        rafId = null;
        fan.style.setProperty('--fan-rx', rx.toFixed(2) + 'deg');
        fan.style.setProperty('--fan-ry', ry.toFixed(2) + 'deg');
      }

      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        ry = (px - 0.5) * 14;
        rx = (0.5 - py) * 9;
        if (!rafId) rafId = requestAnimationFrame(apply);
      }, { passive: true });

      hero.addEventListener('pointerleave', function () {
        rx = 0;
        ry = 0;
        if (!rafId) rafId = requestAnimationFrame(apply);
      });
    });
  }

  /* --------------------------------------------------------------------------
   * 5. Delegated Calligraphic Ink Ripples (exempts Leaflet map)
   * ----------------------------------------------------------------------- */
  function initInkRipples() {
    if (prefersReduced || document.body.dataset.ripplesBound === '1') return;
    document.body.dataset.ripplesBound = '1';

    document.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      var target = e.target && e.target.closest
        ? e.target.closest('.btn, .cat-pill, .craft-tab-btn, .hero-village-pill, .deck-pill, .stack-nav-pill')
        : null;
      if (!target || target.disabled) return;
      if (target.closest('.leaflet-container')) return;

      var r = target.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var size = Math.max(r.width, r.height);
      var ripple = document.createElement('span');
      ripple.className = 'vcraft-ink-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - r.left) + 'px';
      ripple.style.top = (e.clientY - r.top) + 'px';

      target.classList.add('vcraft-ink-ripple-host');
      target.appendChild(ripple);

      ripple.addEventListener('animationend', function () {
        if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
      }, { once: true });
      setTimeout(function () {
        if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
      }, 650);
    }, { passive: true });
  }

  /* --------------------------------------------------------------------------
   * 6. Subtle Magnetic Pull on Primary CTAs (fine pointer only)
   * ----------------------------------------------------------------------- */
  function initMagneticControls() {
    if (!hasFinePointer || prefersReduced) return;
    var els = document.querySelectorAll('.heritage-hero__actions .btn, .quote-cta-btn-wrap .btn, .editorial-page-hero__actions .btn');
    els.forEach(function (el) {
      if (el.dataset.magBound === '1') return;
      if (el.closest('.leaflet-container')) return;
      el.dataset.magBound = '1';
      el.setAttribute('data-magnetic', '1');

      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var dx = clamp(((e.clientX - r.left) / r.width - 0.5) * 8, -4, 4);
        var dy = clamp(((e.clientY - r.top) / r.height - 0.5) * 8, -4, 4);
        el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0)';
      }, { passive: true });

      el.addEventListener('pointerleave', function () {
        el.style.transform = '';
      });
    });
  }

  /* --------------------------------------------------------------------------
   * 7. Celestial Theme Toggle Ceremony Spin
   * ----------------------------------------------------------------------- */
  function initThemeToggleCeremony() {
    if (prefersReduced || document.body.dataset.themeSpinBound === '1') return;
    document.body.dataset.themeSpinBound = '1';

    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.theme-toggle-btn') : null;
      if (!btn) return;
      btn.classList.remove('is-toggling');
      void btn.offsetWidth;
      btn.classList.add('is-toggling');
      setTimeout(function () {
        btn.classList.remove('is-toggling');
      }, 600);
    });
  }

  function boot() {
    ensureMainLandmarkId();
    initHeritageOverture();
    initHero3DDioramaAndSwitcher();
    initSubpageHeroFans();
    initInkRipples();
    initMagneticControls();
    initThemeToggleCeremony();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('vcraft:dom-updated', function () {
    ensureMainLandmarkId();
    initSubpageHeroFans();
    initMagneticControls();
  });
})();
