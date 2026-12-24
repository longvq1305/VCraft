/**
 * vCraft Artistic Motion & Interactive 3D Choreography Engine
 * - Hardware-accelerated GPU compositor motion (transform / opacity / CSS vars only)
 * - Auto-pausing rAF & IntersectionObserver resource discipline to guarantee 60fps
 * - Strict CSP safe ('self' script only) & respects prefers-reduced-motion
 */
(function() {
  'use strict';

  var prefersReduced = typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasFinePointer = typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  document.addEventListener('DOMContentLoaded', function() {
    if (!prefersReduced) {
      document.documentElement.classList.add('motion-ready');
    }

    initPageTransitions();
    initNavSlidingIndicator();
    initScrollProgressAndHeader();
    initRevealObserver();
    initStaggerGrids();
    initCounters();

    if (!prefersReduced) {
      initHeroParallax();
      initPanoramaDepth();
      initMarqueeVelocity();
      initQuoteSpotlight();
      initProductLoupe();
      initCardTilt();
      initCustomCursor();
      initButtonSheen();
    }

    initChapterCompass();
    initCraftMaterialTabs();
    initProvenanceTimelineProgress();
    initBuongScrollAndSeal();
    initPillarsDeck();
    initFormationStack();
    initMuseumCorridor();
    initCraftMascot();
  });

  /* --------------------------------------------------------------------------
   * 1. Top Scroll Progress Ribbon & Header Condensation
   * ----------------------------------------------------------------------- */
  function initScrollProgressAndHeader() {
    var bar = document.querySelector('.scroll-progress-bar');
    var headerEl = document.querySelector('.site-header');
    var rootEl = document.documentElement;
    var heroImg = document.querySelector('.heritage-hero__image img');
    var pending = false;

    function update() {
      pending = false;
      var scrollY = window.scrollY || window.pageYOffset || 0;
      var maxScroll = Math.max(1, rootEl.scrollHeight - window.innerHeight);
      var pct = clamp(scrollY / maxScroll, 0, 1);

      if (bar) {
        bar.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
      }
      if (headerEl) {
        headerEl.classList.toggle('is-scrolled', scrollY > 36);
      }
      if (heroImg && !prefersReduced && scrollY < 900) {
        var shift = Math.min(72, scrollY * 0.12);
        var zoom = 1.03 + Math.min(0.06, scrollY * 0.00009);
        heroImg.style.transform = 'translate3d(0, ' + shift.toFixed(1) + 'px, 0) scale(' + zoom.toFixed(4) + ')';
      }
    }

    window.addEventListener('scroll', function() {
      if (!pending) {
        pending = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  /* --------------------------------------------------------------------------
   * 2. Scroll-Triggered Stagger Reveals (Progressive & Screenshot-Safe)
   * ----------------------------------------------------------------------- */
  function initRevealObserver() {
    var autoSelectors = [
      '.section-header',
      '.intro-editorial__panel',
      '.craft-story-card',
      '.culture-photo',
      '.product-card',
      '.workshop-card',
      '.news-card',
      '.provenance-banner',
      '.quote-cta-box',
      '.stat-card',
      '.timeline-node',
      '.dashboard-table-section',
      '.bid-card'
    ];

    var targets = Array.from(document.querySelectorAll('[data-reveal], ' + autoSelectors.join(', ')));
    var seen = new Set();
    var items = [];

    targets.forEach(function(el) {
      if (seen.has(el)) return;
      seen.add(el);
      if (!el.classList.contains('reveal-item')) {
        el.classList.add('reveal-item');
      }
      items.push(el);
    });

    if (items.length === 0) return;

    if (prefersReduced || typeof IntersectionObserver !== 'function') {
      items.forEach(function(el) { el.classList.add('is-revealed'); });
      return;
    }

    var viewportH = window.innerHeight || 850;
    var observer = new IntersectionObserver(function(entries) {
      var batchDelay = 0;
      entries.forEach(function(entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.style.setProperty('--reveal-delay', Math.min(batchDelay, 240) + 'ms');
        el.classList.add('is-revealed');
        batchDelay += 55;
        observer.unobserve(el);
      });
    }, {
      threshold: 0.06,
      rootMargin: '0px 0px -24px 0px'
    });

    items.forEach(function(el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < viewportH * 0.96) {
        el.classList.add('is-revealed');
      } else {
        observer.observe(el);
      }
    });
  }

  /* --------------------------------------------------------------------------
   * 3. Animated Numeric Counters
   * ----------------------------------------------------------------------- */
  function initCounters() {
    var counters = Array.from(document.querySelectorAll('[data-count-target]'));
    if (counters.length === 0 || prefersReduced) return;

    function animateCounter(el) {
      if (el._counted) return;
      el._counted = true;
      var target = parseInt(el.getAttribute('data-count-target'), 10);
      var suffix = el.getAttribute('data-count-suffix') || '';
      if (isNaN(target) || target <= 0) return;

      var duration = 680;
      var startVal = Math.round(target * 0.72);
      var start = performance.now();

      function tick(now) {
        var progress = clamp((now - start) / duration, 0, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        var val = Math.round(startVal + (target - startVal) * eased);
        el.textContent = String(val) + suffix;
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          el.textContent = String(target) + suffix;
        }
      }
      requestAnimationFrame(tick);
    }

    if (typeof IntersectionObserver !== 'function') {
      counters.forEach(animateCounter);
      return;
    }

    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.25 });

    counters.forEach(function(el) { io.observe(el); });
  }

  /* --------------------------------------------------------------------------
   * 4. Hero Multi-Layer 3D Mouse Parallax Showcase
   * ----------------------------------------------------------------------- */
  function initHeroParallax() {
    var hero = document.getElementById('hero-stage');
    var cluster = hero ? hero.querySelector('[data-parallax-cluster]') : null;
    if (!hero || !cluster || !hasFinePointer) return;

    var layers = Array.from(cluster.querySelectorAll('[data-parallax-depth]')).map(function(el) {
      return {
        el: el,
        depth: parseFloat(el.getAttribute('data-parallax-depth')) || 15
      };
    });
    if (layers.length === 0) return;

    var curX = 0, curY = 0, targetX = 0, targetY = 0;
    var raf = null;

    function step() {
      curX = lerp(curX, targetX, 0.11);
      curY = lerp(curY, targetY, 0.11);

      layers.forEach(function(item) {
        var dx = curX * item.depth;
        var dy = curY * item.depth * 0.72;
        item.el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0)';
      });

      if (Math.abs(targetX - curX) > 0.002 || Math.abs(targetY - curY) > 0.002) {
        raf = requestAnimationFrame(step);
      } else {
        raf = null;
      }
    }

    function wake() {
      if (!raf) raf = requestAnimationFrame(step);
    }

    hero.addEventListener('pointermove', function(e) {
      var rect = hero.getBoundingClientRect();
      targetX = clamp(((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2, -1, 1);
      targetY = clamp(((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2, -1, 1);
      wake();
    }, { passive: true });

    hero.addEventListener('pointerleave', function() {
      targetX = 0;
      targetY = 0;
      wake();
    });
  }

  /* --------------------------------------------------------------------------
   * 5. Tactile 3D Perspective Card Tilt + Specular Glaze Highlight
   * ----------------------------------------------------------------------- */
  function initCardTilt() {
    if (!hasFinePointer) return;
    var cards = document.querySelectorAll('.product-card, .workshop-card, .news-card, .craft-story-card, .culture-photo, .stat-card, .bid-card, .provenance-card-preview, .story-qr-badge-card, .news-card-compact');
    if (cards.length === 0) return;

    cards.forEach(function(card) {
      if (card.dataset.tiltBound === '1') return;
      card.dataset.tiltBound = '1';
      card.classList.add('tilt-surface');
      var glare = card.querySelector('.motion-card-glare');
      if (!glare) {
        glare = document.createElement('span');
        glare.className = 'motion-card-glare';
        glare.setAttribute('aria-hidden', 'true');
        card.appendChild(glare);
      }

      var raf = null;
      var rx = 0, ry = 0, gx = 50, gy = 50, sx = 0, sy = 0;

      function apply() {
        raf = null;
        card.style.setProperty('--tilt-rx', rx.toFixed(2) + 'deg');
        card.style.setProperty('--tilt-ry', ry.toFixed(2) + 'deg');
        card.style.setProperty('--glare-x', gx.toFixed(1) + '%');
        card.style.setProperty('--glare-y', gy.toFixed(1) + '%');
        card.style.setProperty('--shift-x', sx.toFixed(2) + 'px');
        card.style.setProperty('--shift-y', sy.toFixed(2) + 'px');
      }

      card.addEventListener('pointermove', function(e) {
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        ry = (px - 0.5) * 6.5;
        rx = (0.5 - py) * 6.5;
        gx = px * 100;
        gy = py * 100;
        sx = (0.5 - px) * 9;
        sy = (0.5 - py) * 9;
        if (!raf) raf = requestAnimationFrame(apply);
      }, { passive: true });

      card.addEventListener('pointerleave', function() {
        rx = 0;
        ry = 0;
        gx = 50;
        gy = 50;
        sx = 0;
        sy = 0;
        if (!raf) raf = requestAnimationFrame(apply);
      });
    });
  }

  /* --------------------------------------------------------------------------
   * 6. Button Cursor Light Sheen
   * ----------------------------------------------------------------------- */
  function initButtonSheen() {
    if (!hasFinePointer) return;
    document.querySelectorAll('.btn-primary, .btn-secondary').forEach(function(btn) {
      if (btn.dataset.sheenBound === '1') return;
      btn.dataset.sheenBound = '1';
      btn.addEventListener('pointermove', function(e) {
        var r = btn.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
        var y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
        btn.style.setProperty('--btn-x', x.toFixed(1) + '%');
        btn.style.setProperty('--btn-y', y.toFixed(1) + '%');
      }, { passive: true });
    });
  }

  document.addEventListener('vcraft:dom-updated', function() {
    initCardTilt();
    initButtonSheen();
  });

  /* --------------------------------------------------------------------------
   * 7. Refined Desktop Custom Pointer Ring
   * ----------------------------------------------------------------------- */
  function initCustomCursor() {
    var cursorEl = document.getElementById('motion-cursor');
    var labelEl = document.getElementById('motion-cursor-label');
    if (!cursorEl || !hasFinePointer) return;

    var curX = -100, curY = -100;
    var targetX = -100, targetY = -100;
    var visible = false;
    var raf = null;

    function step() {
      curX = lerp(curX, targetX, 0.22);
      curY = lerp(curY, targetY, 0.22);
      cursorEl.style.transform = 'translate3d(' + curX.toFixed(1) + 'px, ' + curY.toFixed(1) + 'px, 0)';

      if (Math.abs(targetX - curX) > 0.25 || Math.abs(targetY - curY) > 0.25) {
        raf = requestAnimationFrame(step);
      } else {
        raf = null;
      }
    }

    document.addEventListener('pointermove', function(e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (e.target && e.target.closest && e.target.closest('.leaflet-container')) {
        if (visible) {
          visible = false;
          cursorEl.classList.remove('is-visible', 'is-interactive', 'has-label');
          if (labelEl) labelEl.textContent = '';
        }
        return;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        visible = true;
        curX = targetX;
        curY = targetY;
        cursorEl.classList.add('is-visible');
      }

      var target = e.target && e.target.closest ? e.target.closest('[data-cursor-label], a, button, .pillar-card, .product-card, .workshop-card') : null;
      if (target) {
        var customText = target.getAttribute('data-cursor-label') || '';
        cursorEl.classList.add('is-interactive');
        cursorEl.classList.toggle('has-label', Boolean(customText));
        if (labelEl) labelEl.textContent = customText;
      } else {
        cursorEl.classList.remove('is-interactive', 'has-label');
        if (labelEl) labelEl.textContent = '';
      }

      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });

    document.addEventListener('mouseleave', function() {
      visible = false;
      cursorEl.classList.remove('is-visible', 'is-interactive', 'has-label');
    });
  }

  /* --------------------------------------------------------------------------
   * 8. Fanned 3D Heritage Card Deck ("Một Làng Nghề Thường Có")
   * ----------------------------------------------------------------------- */
  function initPillarsDeck() {
    var stage = document.getElementById('pillars-deck');
    if (!stage) return;

    var cards = Array.from(stage.querySelectorAll('[data-deck-card]'));
    var pills = Array.from(stage.querySelectorAll('[data-deck-jump]'));
    var prevBtn = document.getElementById('pillars-prev');
    var nextBtn = document.getElementById('pillars-next');
    if (cards.length === 0) return;

    var active = parseInt(stage.getAttribute('data-active-index'), 10);
    if (isNaN(active) || active < 0 || active >= cards.length) active = 2;

    function setActive(nextIdx) {
      active = ((nextIdx % cards.length) + cards.length) % cards.length;
      stage.setAttribute('data-active-index', String(active));

      cards.forEach(function(card, idx) {
        var rel = idx - active;
        var abs = Math.abs(rel);
        card.style.setProperty('--fan-rel', String(rel));
        card.style.setProperty('--fan-abs', String(abs));
        card.classList.toggle('is-deck-active', rel === 0);
        card.classList.toggle('is-deck-flank', abs === 1);
        card.classList.toggle('is-deck-outer', abs >= 2);
        card.setAttribute('aria-pressed', rel === 0 ? 'true' : 'false');
      });

      pills.forEach(function(pill, idx) {
        pill.classList.toggle('active', idx === active);
      });
    }

    cards.forEach(function(card, idx) {
      card.addEventListener('click', function() { setActive(idx); });
      card.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActive(idx);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActive(active + 1);
          cards[active].focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActive(active - 1);
          cards[active].focus();
        }
      });
    });

    pills.forEach(function(pill) {
      pill.addEventListener('click', function() {
        var idx = parseInt(pill.getAttribute('data-deck-jump'), 10);
        if (!isNaN(idx)) setActive(idx);
      });
    });

    if (prevBtn) prevBtn.addEventListener('click', function() { setActive(active - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function() { setActive(active + 1); });

    // Touch horizontal swipe support on mobile
    var touchStartX = null;
    stage.addEventListener('touchstart', function(e) {
      if (e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    stage.addEventListener('touchend', function(e) {
      if (touchStartX === null || !e.changedTouches || !e.changedTouches[0]) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 40) {
        setActive(dx < 0 ? active + 1 : active - 1);
      }
    }, { passive: true });

    setActive(active);
  }

  /* --------------------------------------------------------------------------
   * 9. Sticky Scroll-Stacking Formation Deck ("Quá Trình Hình Thành")
   * ----------------------------------------------------------------------- */
  function initFormationStack() {
    var section = document.getElementById('formation-story');
    var deck = section ? section.querySelector('[data-stack-deck]') : null;
    if (!section || !deck) return;

    var cards = Array.from(deck.querySelectorAll('[data-stack-card]'));
    var pills = Array.from(section.querySelectorAll('[data-stack-jump]'));
    if (cards.length === 0) return;

    pills.forEach(function(pill) {
      pill.addEventListener('click', function() {
        var idx = parseInt(pill.getAttribute('data-stack-jump'), 10);
        var card = cards[idx];
        if (!card) return;
        var y = window.scrollY + card.getBoundingClientRect().top - 170;
        window.scrollTo({
          top: Math.max(0, y),
          behavior: prefersReduced ? 'auto' : 'smooth'
        });
      });
    });

    if (prefersReduced) {
      pills.forEach(function(p, i) { p.classList.toggle('active', i === 0); });
      return;
    }

    var isVisible = true;
    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function(entries) {
        isVisible = entries[0].isIntersecting;
      }, { rootMargin: '180px 0px' });
      io.observe(section);
    }

    var rafPending = false;
    function updateStack() {
      rafPending = false;
      if (!isVisible) return;

      var activeIdx = 0;
      var stickyAnchor = window.innerWidth <= 768 ? 110 : 195;

      cards.forEach(function(card, idx) {
        var top = card.getBoundingClientRect().top;
        if (top <= stickyAnchor + idx * 14 + 45) {
          activeIdx = idx;
        }
        var next = cards[idx + 1];
        if (!next) {
          card.style.setProperty('--stack-scale', '1');
          card.style.setProperty('--stack-dim', '1');
          card.classList.remove('is-stacked-behind');
          return;
        }
        var cardTop = top;
        var nextTop = next.getBoundingClientRect().top;
        var overlapRange = 220;
        var progress = clamp(1 - (nextTop - (cardTop + 30)) / overlapRange, 0, 1);
        var scale = lerp(1, 0.94, progress);
        var dim = lerp(1, 0.88, progress);
        card.style.setProperty('--stack-scale', scale.toFixed(4));
        card.style.setProperty('--stack-dim', dim.toFixed(3));
        card.classList.toggle('is-stacked-behind', progress > 0.45);
      });

      pills.forEach(function(pill, idx) {
        pill.classList.toggle('active', idx === activeIdx);
      });
    }

    window.addEventListener('scroll', function() {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateStack);
      }
    }, { passive: true });
    updateStack();
  }

  /* --------------------------------------------------------------------------
   * 10. Interactive 3D Virtual Heritage Exhibition Corridor + Lightbox
   * ----------------------------------------------------------------------- */
  function initMuseumCorridor() {
    var viewport = document.getElementById('museum-viewport');
    var world = document.getElementById('museum-world');
    if (!viewport || !world) return;

    var frames = Array.from(world.querySelectorAll('[data-exhibit-index]'));
    var slider = document.getElementById('museum-depth-slider');
    var prevBtn = document.getElementById('museum-prev');
    var nextBtn = document.getElementById('museum-next');
    var autoBtn = document.getElementById('museum-autotour');

    var exhibits = [
      {
        title: 'Gốm Men Rạn Thăng Long',
        origin: 'Làng Gốm Bát Tràng • Thế kỷ XIV',
        image: '/images/heritage/vintage-pottery.webp',
        story: 'Kế thừa bí quyết pha chế men tro từ vỏ trấu, vỏ đỗ và đá son, mỗi chiếc bình men rạn được nung trong lò bầu ở 1250°C suốt ba ngày ba đêm. Khi hạ nhiệt tự nhiên, lớp men co giãn tạo thành mạng lưới đường rạn sắc nét độc nhất vô nhị.',
        craft: 'Kỹ thuật: Chuốt bàn xoay tay, khắc chìm họa tiết hoa sen, tráng men rạn bài cổ.',
        href: '/catalog?category=' + encodeURIComponent('Gốm sứ')
      },
      {
        title: 'Lụa Vân Mây Vạn Phúc',
        origin: 'Làng Lụa Hà Đông • Hơn 1000 năm',
        image: '/images/heritage/loom-artisan.webp',
        story: 'Dệt từ kén tằm vàng óng ả vùng xứ Đoài trên khung cửi gỗ truyền thống, lụa Vạn Phúc nổi tiếng với cấu trúc hoa văn chìm thanh thoát, mùa hè mát rượi và mùa đông ấm áp nhờ sợi tơ tằm thiên nhiên 100%.',
        craft: 'Kỹ thuật: Ươm tơ thủ công, mắc cửi 2 thoi, nhuộm cao chàm & thảo mộc tự nhiên.',
        href: '/catalog?category=' + encodeURIComponent('Lụa tơ tằm')
      },
      {
        title: 'Mây Tre Đan Phú Vinh',
        origin: 'Chương Mỹ, Hà Nội • Truyền nghề 400 năm',
        image: '/images/heritage/rattan-master.webp',
        story: 'Từ những gốc tre bánh tẻ và dây mây rừng dẻo dai, người thợ Phú Vinh chẻ nan mảnh như sợi chỉ, phối hợp hơn 100 kiểu đan nong mốt, nong đôi, xương cá để tạo ra bình hoa, đĩa quả và đèn mây tre tinh xảo.',
        craft: 'Kỹ thuật: Vót nan cật đều tăm tắp, hun khói rơm chống mối mọt tự nhiên.',
        href: '/catalog?category=' + encodeURIComponent('Mây tre đan')
      },
      {
        title: 'Sành Không Men Thổ Hà',
        origin: 'Việt Yên, Bắc Giang • Bến Đò Cổ Sông Cầu',
        image: '/images/heritage/tho-ha-pottery.webp',
        story: 'Đặc sản gốm sành Thổ Hà hoàn toàn không dùng men hóa chất: màu nâu đỏ sẫm như da lươn hình thành tự nhiên nhờ độ nung cao khiến đất sét phù sa tự chảy, gõ lên tiếng vang trong như chuông đồng.',
        craft: 'Kỹ thuật: Nung hỏa biến tự nhiên không tráng men, chống thấm nước vĩnh cửu.',
        href: '/workshops'
      },
      {
        title: 'Chiếu Cói Dệt Tay Làng Hới',
        origin: 'Hưng Hà, Thái Bình • Di sản Phi vật thể',
        image: '/images/heritage/hoi-mat-weaving.webp',
        story: 'Những bó cói trắng phơi nắng gắt đồng bằng sông Hồng được nhuộm phẩm thiên nhiên ngũ sắc rồi dệt nhịp nhàng theo tiếng thoi đưa đôi. Chiếu làng Hới nổi danh bởi biên chiếu chắc nịch và hoa văn cân xứng.',
        craft: 'Kỹ thuật: Chọn cói đầu mùa đều sợi, dệt thủ công hai người phối hợp.',
        href: '/workshops'
      },
      {
        title: 'Làng Hương Quảng Phú Cầu',
        origin: 'Ứng Hòa, Hà Nội • Hơn 100 năm giữ nghề',
        image: '/images/heritage/incense-field.webp',
        story: 'Mỗi buổi nắng sớm, từng bó chân tăm nhuộm đỏ son hoặc vàng kim bung xòe như những đóa hoa rực rỡ khắp sân đình, gìn giữ mùi thơm trầm thảo mộc đặc trưng trong đời sống tâm linh người Việt.',
        craft: 'Kỹ thuật: Chẻ vầu tạo tăm tròn đều, se bột trầm hương và thảo dược cổ truyền.',
        href: '/news'
      }
    ];

    var spacingZ = 270;
    var maxTravel = (frames.length - 1) * spacingZ;
    var targetPct = slider ? parseFloat(slider.value) || 8 : 8;
    var curPct = targetPct;
    var targetYaw = 0, targetPitch = 0;
    var curYaw = 0, curPitch = 0;
    var autoTour = false;
    var sectionVisible = false;
    var raf = null;

    function layoutWorld() {
      var travelZ = (curPct / 100) * maxTravel;
      if (!prefersReduced) {
        world.style.transform =
          'translate3d(0, 0, ' + travelZ.toFixed(1) + 'px) ' +
          'rotateX(' + curPitch.toFixed(2) + 'deg) ' +
          'rotateY(' + curYaw.toFixed(2) + 'deg)';
      }

      frames.forEach(function(frame, idx) {
        var baseZ = -idx * spacingZ - 180;
        var relZ = baseZ + travelZ;
        var side = idx % 2 === 0 ? -1 : 1;
        var xOffset = side * (window.innerWidth <= 640 ? 112 : 245);
        var yOffset = (idx % 2 === 0 ? -6 : 6);
        var tiltAngle = side * -26;

        frame.style.transform =
          'translate3d(' + xOffset + 'px, ' + yOffset.toFixed(1) + 'px, ' + baseZ + 'px) ' +
          'rotateY(' + tiltAngle + 'deg)';

        // Smooth atmospheric depth fade (crisp near camera, fades softly when behind or deep in horizon)
        var alpha = 1;
        if (relZ > 150) {
          alpha = clamp(1 - (relZ - 150) / 170, 0, 1);
        } else if (relZ < -1250) {
          alpha = clamp(1 - (-relZ - 1250) / 700, 0.16, 1);
        }
        frame.style.opacity = alpha.toFixed(3);
        frame.style.pointerEvents = alpha > 0.2 ? 'auto' : 'none';
      });
    }

    function stepLoop() {
      if (autoTour && sectionVisible && !document.hidden) {
        targetPct = (targetPct + 0.12) % 100;
        if (slider) slider.value = String(Math.round(targetPct));
      }

      curPct = lerp(curPct, targetPct, 0.11);
      curYaw = lerp(curYaw, targetYaw, 0.1);
      curPitch = lerp(curPitch, targetPitch, 0.1);
      layoutWorld();

      var moving = autoTour && sectionVisible && !document.hidden ||
        Math.abs(targetPct - curPct) > 0.05 ||
        Math.abs(targetYaw - curYaw) > 0.04 ||
        Math.abs(targetPitch - curPitch) > 0.04;

      if (moving) {
        raf = requestAnimationFrame(stepLoop);
      } else {
        raf = null;
      }
    }

    function wakeLoop() {
      if (!raf) raf = requestAnimationFrame(stepLoop);
    }

    function setTargetPct(nextPct) {
      targetPct = clamp(nextPct, 0, 100);
      if (slider) slider.value = String(Math.round(targetPct));
      wakeLoop();
    }

    if (slider) {
      slider.addEventListener('input', function() {
        autoTour = false;
        if (autoBtn) {
          autoBtn.setAttribute('aria-pressed', 'false');
          autoBtn.textContent = 'Tự dạo bước';
        }
        setTargetPct(parseFloat(slider.value));
      });
    }

    if (prevBtn) prevBtn.addEventListener('click', function() { setTargetPct(targetPct - 18); });
    if (nextBtn) nextBtn.addEventListener('click', function() { setTargetPct(targetPct + 18); });

    if (autoBtn) {
      autoBtn.addEventListener('click', function() {
        autoTour = !autoTour;
        autoBtn.setAttribute('aria-pressed', autoTour ? 'true' : 'false');
        autoBtn.textContent = autoTour ? 'Tạm dừng dạo bước' : 'Tự dạo bước';
        if (autoTour) wakeLoop();
      });
    }

    // Subtle cursor look + click drag travel inside corridor
    if (hasFinePointer && !prefersReduced) {
      var dragStartX = null;
      var dragStartPct = 0;

      viewport.addEventListener('pointerdown', function(e) {
        if (e.target && e.target.closest && e.target.closest('[data-exhibit-index]')) return;
        dragStartX = e.clientX;
        dragStartPct = targetPct;
      });
      window.addEventListener('pointerup', function() { dragStartX = null; });

      viewport.addEventListener('pointermove', function(e) {
        var r = viewport.getBoundingClientRect();
        if (!r.width || !r.height) return;
        targetYaw = clamp(((e.clientX - r.left) / r.width - 0.5) * 14, -7, 7);
        targetPitch = clamp((0.5 - (e.clientY - r.top) / r.height) * 8, -4, 4);

        if (dragStartX !== null) {
          var delta = (dragStartX - e.clientX) * 0.14;
          setTargetPct(dragStartPct + delta);
        } else {
          wakeLoop();
        }
      }, { passive: true });

      viewport.addEventListener('pointerleave', function() {
        targetYaw = 0;
        targetPitch = 0;
        dragStartX = null;
        wakeLoop();
      });
    }

    viewport.addEventListener('keydown', function(e) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        setTargetPct(targetPct + 16);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setTargetPct(targetPct - 16);
      }
    });

    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function(entries) {
        sectionVisible = entries[0].isIntersecting;
        if (sectionVisible && autoTour) wakeLoop();
      }, { threshold: 0.1 });
      io.observe(viewport);
    } else {
      sectionVisible = true;
    }

    // Museum Lightbox inspection modal
    var lightbox = document.getElementById('museum-lightbox');
    var lbBackdrop = document.getElementById('museum-lightbox-backdrop');
    var lbClose = document.getElementById('museum-lightbox-close');
    var lbImg = document.getElementById('museum-lightbox-img');
    var lbOrigin = document.getElementById('museum-lightbox-origin');
    var lbTitle = document.getElementById('museum-lightbox-title');
    var lbStory = document.getElementById('museum-lightbox-story');
    var lbCraft = document.getElementById('museum-lightbox-craft');
    var lbCta = document.getElementById('museum-lightbox-cta');
    var lbNext = document.getElementById('museum-lightbox-next');
    var activeExhibit = 0;
    var lastFocusedExhibit = null;

    function openExhibit(idx) {
      if (!lightbox) return;
      if (lightbox.hidden && document.activeElement && typeof document.activeElement.focus === 'function') {
        lastFocusedExhibit = document.activeElement;
      }
      activeExhibit = ((idx % exhibits.length) + exhibits.length) % exhibits.length;
      var data = exhibits[activeExhibit];
      if (lbImg) { lbImg.src = data.image; lbImg.alt = data.title; }
      if (lbOrigin) lbOrigin.textContent = data.origin;
      if (lbTitle) lbTitle.textContent = data.title;
      if (lbStory) lbStory.textContent = data.story;
      if (lbCraft) lbCraft.textContent = data.craft;
      if (lbCta) lbCta.href = data.href;

      lightbox.hidden = false;
      requestAnimationFrame(function() { lightbox.classList.add('is-open'); });
      if (lbClose) lbClose.focus();
    }

    function closeExhibit() {
      if (!lightbox || lightbox.hidden) return;
      lightbox.classList.remove('is-open');
      var restoreEl = lastFocusedExhibit;
      lastFocusedExhibit = null;
      setTimeout(function() {
        lightbox.hidden = true;
        if (restoreEl && typeof restoreEl.focus === 'function' && document.contains(restoreEl)) {
          restoreEl.focus();
        }
      }, 240);
    }

    frames.forEach(function(frame) {
      frame.addEventListener('click', function() {
        var idx = parseInt(frame.getAttribute('data-exhibit-index'), 10);
        if (!isNaN(idx)) openExhibit(idx);
      });
    });

    if (lbBackdrop) lbBackdrop.addEventListener('click', closeExhibit);
    if (lbClose) lbClose.addEventListener('click', closeExhibit);
    if (lbNext) lbNext.addEventListener('click', function() { openExhibit(activeExhibit + 1); });
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') closeExhibit();
    });

    layoutWorld();
    window.addEventListener('resize', layoutWorld, { passive: true });
  }

  /* --------------------------------------------------------------------------
   * 11. Interactive Ceramic Dragon Companion on Auth Pages
   * ----------------------------------------------------------------------- */
  function initCraftMascot() {
    var mascot = document.getElementById('craft-mascot');
    if (!mascot) return;

    var pupils = document.getElementById('mascot-pupils');
    var head = mascot.querySelector('.mascot-head');
    var speech = document.getElementById('mascot-speech');
    var subCaption = document.getElementById('mascot-caption-sub');
    var defaultSpeech = speech ? speech.textContent : '';

    function setSpeech(msg, sub) {
      if (speech && msg) speech.textContent = msg;
      if (subCaption && sub) subCaption.textContent = sub;
    }

    function lookAt(nx, ny) {
      if (prefersReduced) return;
      var px = clamp(nx * 5.2, -5.2, 5.2);
      var py = clamp(ny * 4.2, -4.2, 4.2);
      if (pupils) {
        pupils.style.transform = 'translate3d(' + px.toFixed(1) + 'px, ' + py.toFixed(1) + 'px, 0)';
      }
      if (head) {
        var tilt = clamp(nx * 4.5, -4.5, 4.5);
        head.style.transform = 'rotate(' + tilt.toFixed(1) + 'deg) translate3d(' + (px * 0.4).toFixed(1) + 'px, ' + (py * 0.35).toFixed(1) + 'px, 0)';
      }
    }

    if (hasFinePointer && !prefersReduced) {
      var moveRaf = null;
      var lastX = 0, lastY = 0;

      document.addEventListener('pointermove', function(e) {
        if (mascot.classList.contains('is-covering-eyes')) return;
        lastX = e.clientX;
        lastY = e.clientY;
        if (moveRaf) return;
        moveRaf = requestAnimationFrame(function() {
          moveRaf = null;
          var r = mascot.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var cx = r.left + r.width * 0.5;
          var cy = r.top + r.height * 0.38;
          lookAt(clamp((lastX - cx) / 280, -1, 1), clamp((lastY - cy) / 260, -1, 1));
        });
      }, { passive: true });
    }

    // Password privacy paw cover
    var passwordInputs = document.querySelectorAll('input[type="password"]');
    passwordInputs.forEach(function(inp) {
      inp.addEventListener('focus', function() {
        mascot.classList.add('is-covering-eyes');
        lookAt(0, 0);
        setSpeech('Mình che mắt lại rồi, bạn cứ nhập mật khẩu nhé!', 'Bảo mật thông tin riêng tư');
      });
      inp.addEventListener('blur', function() {
        setTimeout(function() {
          var activeEl = document.activeElement;
          if (!activeEl || activeEl.type !== 'password') {
            mascot.classList.remove('is-covering-eyes');
            setSpeech(defaultSpeech, 'Đồng hành cùng bạn bảo tồn di sản Việt');
          }
        }, 60);
      });
    });

    // Email / name tracking feedback
    var textInputs = document.querySelectorAll('.auth-form input[type="email"], .auth-form input[type="text"]');
    textInputs.forEach(function(inp) {
      inp.addEventListener('focus', function() {
        mascot.classList.remove('is-covering-eyes');
        lookAt(0.55, 0.35);
        setSpeech('Sẵn sàng đón bạn vào không gian làng nghề!', 'Nhập thông tin tài khoản');
      });
      inp.addEventListener('input', function() {
        var ratio = clamp((inp.value || '').length / 26, 0, 1);
        lookAt(lerp(0.25, 0.9, ratio), 0.42);
      });
    });

    // Role switch celebration bounce
    document.querySelectorAll('[data-register-role]').forEach(function(tab) {
      tab.addEventListener('click', function() {
        var role = tab.getAttribute('data-register-role');
        mascot.classList.remove('is-bouncing');
        void mascot.offsetWidth;
        mascot.classList.add('is-bouncing');
        if (role === 'artisan') {
          setSpeech('Hoan nghênh Nghệ nhân mở xưởng trên bản đồ vCraft!', 'Chế độ Nghệ nhân / Xưởng nghề');
        } else {
          setSpeech('Chào mừng người yêu thủ công truyền thống Việt!', 'Chế độ Khách hàng / Sưu tầm');
        }
      });
    });
  }

  /* -----------------------------------------------------------------------
   * 12. Silky Cross-Page Heritage Curtain Transition & BFCache Protection
   * ----------------------------------------------------------------------- */
  function resolveNavigationCaption(pathname) {
    if (!pathname) return 'Di sản & Tinh hoa Làng nghề';
    if (pathname.indexOf('/catalog') === 0) return 'Tuyển tập Tác phẩm Thủ công';
    if (pathname.indexOf('/workshops') === 0) return 'Gặp gỡ Xưởng nghề & Nghệ nhân';
    if (pathname.indexOf('/map') === 0) return 'Bản đồ Tọa độ Di sản Việt';
    if (pathname.indexOf('/products/') === 0) return 'Hồ sơ Tác phẩm & Nhật ký QR';
    if (pathname.indexOf('/news') === 0) return 'Chuyện nghề & Di sản Văn hóa';
    if (pathname.indexOf('/quotes') === 0) return 'Đặt chế tác Độc bản theo Yêu cầu';
    if (pathname.indexOf('/auth/') === 0) return 'Không gian Thành viên vCraft';
    if (pathname.indexOf('/artisan/') === 0 || pathname.indexOf('/admin') === 0) {
      return 'Bàn làm việc & Quản trị Làng nghề';
    }
    return 'Khởi mở Không gian Làng nghề Việt';
  }

  function initPageTransitions() {
    var root = document.documentElement;
    var curtain = document.getElementById('page-curtain');
    var captionEl = document.getElementById('page-curtain-caption');
    if (!curtain) return;

    var leaveTimer = null;
    var safetyTimer = null;

    if (root.classList.contains('is-page-arriving')) {
      if (captionEl && window.__vcraftArrivingLabel) {
        captionEl.textContent = window.__vcraftArrivingLabel;
      }
      setTimeout(function() {
        root.classList.remove('is-page-arriving');
      }, 480);
    }

    window.addEventListener('pageshow', function() {
      if (leaveTimer) clearTimeout(leaveTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
      root.classList.remove('is-page-leaving');
      root.classList.remove('is-page-arriving');
    });

    if (prefersReduced) return;

    document.addEventListener('click', function(e) {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!anchor) return;
      if (anchor.hasAttribute('download') || anchor.hasAttribute('data-no-curtain')) return;
      var targetAttr = anchor.getAttribute('target');
      if (targetAttr && targetAttr.toLowerCase() !== '_self') return;
      if (anchor.closest && anchor.closest('.leaflet-container')) return;

      var rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.charAt(0) === '#') return;
      if (/^(mailto:|tel:|javascript:)/i.test(rawHref)) return;

      var parsedUrl;
      try {
        parsedUrl = new URL(anchor.href, window.location.href);
      } catch (err) {
        return;
      }

      if (parsedUrl.origin !== window.location.origin) return;
      if (/\.(png|jpe?g|webp|svg|pdf|zip|csv)$/i.test(parsedUrl.pathname)) return;
      if (parsedUrl.pathname === window.location.pathname &&
          parsedUrl.search === window.location.search &&
          parsedUrl.hash) {
        return;
      }

      e.preventDefault();
      var caption = anchor.getAttribute('data-curtain-label') || resolveNavigationCaption(parsedUrl.pathname);
      if (captionEl) captionEl.textContent = caption;

      try {
        window.sessionStorage.setItem('vcraft-navigating', JSON.stringify({
          ts: Date.now(),
          label: caption
        }));
      } catch (storageErr) {
        // Ignore private browsing quota errors
      }

      root.classList.remove('is-page-arriving');
      root.classList.add('is-page-leaving');

      if (leaveTimer) clearTimeout(leaveTimer);
      if (safetyTimer) clearTimeout(safetyTimer);

      leaveTimer = setTimeout(function() {
        window.location.href = parsedUrl.href;
      }, 220);

      safetyTimer = setTimeout(function() {
        root.classList.remove('is-page-leaving');
      }, 2500);
    });
  }

  /* -----------------------------------------------------------------------
   * 13. Sliding Active Ink Underline on Primary Header Navigation
   * ----------------------------------------------------------------------- */
  function initNavSlidingIndicator() {
    var navList = document.querySelector('.main-nav .nav-list');
    if (!navList || !hasFinePointer || prefersReduced) return;

    var links = Array.prototype.slice.call(navList.querySelectorAll('.nav-link'));
    if (!links.length) return;

    var activeLink = navList.querySelector('.nav-link.active') || links[0];

    function moveIndicatorTo(link) {
      if (!link || navList.offsetWidth === 0) return;
      var listRect = navList.getBoundingClientRect();
      var linkRect = link.getBoundingClientRect();
      var left = linkRect.left - listRect.left;
      navList.style.setProperty('--nav-ind-x', left.toFixed(1) + 'px');
      navList.style.setProperty('--nav-ind-w', linkRect.width.toFixed(1) + 'px');
      navList.style.setProperty('--nav-ind-opacity', '1');
    }

    moveIndicatorTo(activeLink);

    links.forEach(function(link) {
      link.addEventListener('pointerenter', function() { moveIndicatorTo(link); });
      link.addEventListener('focusin', function() { moveIndicatorTo(link); });
    });

    navList.addEventListener('pointerleave', function() {
      if (navList.querySelector('.nav-link.active')) {
        moveIndicatorTo(navList.querySelector('.nav-link.active'));
      } else {
        navList.style.setProperty('--nav-ind-opacity', '0');
      }
    });

    window.addEventListener('resize', function() {
      var cur = navList.querySelector('.nav-link.active');
      if (cur) moveIndicatorTo(cur);
    }, { passive: true });
  }

  /* -----------------------------------------------------------------------
   * 14. Floating Chapter Compass Rail on Homepage
   * ----------------------------------------------------------------------- */
  function initChapterCompass() {
    var compass = document.getElementById('chapter-compass');
    if (!compass) return;

    var items = Array.prototype.slice.call(compass.querySelectorAll('[data-chapter-target]'));
    if (!items.length) return;

    var chapters = [];
    items.forEach(function(btn) {
      var targetId = btn.getAttribute('data-chapter-target');
      var targetEl = targetId ? document.getElementById(targetId) : null;
      if (targetEl) {
        chapters.push({ btn: btn, el: targetEl, id: targetId });
      }
      btn.addEventListener('click', function() {
        if (!targetEl) return;
        targetEl.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'start'
        });
      });
    });

    if (!chapters.length) return;

    var activeId = chapters[0].id;
    function setActive(id) {
      activeId = id;
      chapters.forEach(function(item) {
        var matched = item.id === activeId;
        item.btn.classList.toggle('is-active', matched);
        item.btn.setAttribute('aria-current', matched ? 'true' : 'false');
      });
    }

    var compassRaf = null;
    function syncCompass() {
      compassRaf = null;
      var scrollMid = window.scrollY + window.innerHeight * 0.36;
      var chosen = chapters[0].id;
      for (var i = 0; i < chapters.length; i++) {
        var top = chapters[i].el.getBoundingClientRect().top + window.scrollY;
        if (scrollMid >= top - 40) {
          chosen = chapters[i].id;
        }
      }
      if (chosen !== activeId) setActive(chosen);
      compass.classList.toggle('is-visible', window.scrollY > 180);
    }

    window.addEventListener('scroll', function() {
      if (!compassRaf) compassRaf = requestAnimationFrame(syncCompass);
    }, { passive: true });
    syncCompass();
  }

  /* -----------------------------------------------------------------------
   * 15. Atmospheric Panorama Scroll Depth
   * ----------------------------------------------------------------------- */
  function initPanoramaDepth() {
    var section = document.getElementById('panorama-story');
    if (!section) return;

    var visible = true;
    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function(entries) {
        visible = entries[0].isIntersecting;
      }, { rootMargin: '120px 0px' });
      io.observe(section);
    }

    var rafId = null;
    function updatePano() {
      rafId = null;
      if (!visible) return;
      var r = section.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      var progress = clamp((vh - r.top) / (vh + r.height), 0, 1);
      var scale = lerp(1.03, 1.13, progress);
      var shiftY = lerp(-24, 24, progress);
      section.style.setProperty('--pano-scale', scale.toFixed(4));
      section.style.setProperty('--pano-y', shiftY.toFixed(1) + 'px');
    }

    window.addEventListener('scroll', function() {
      if (visible && !rafId) rafId = requestAnimationFrame(updatePano);
    }, { passive: true });
    updatePano();
  }

  /* -----------------------------------------------------------------------
   * 16. Craft Material Interactive Tab Transition (Homepage Section 5)
   * ----------------------------------------------------------------------- */
  function initCraftMaterialTabs() {
    var tabBar = document.getElementById('craft-material-tabs');
    var grid = document.getElementById('craft-collage-grid');
    if (!tabBar || !grid) return;

    var tabs = Array.prototype.slice.call(tabBar.querySelectorAll('[data-craft-tab]'));
    var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-craft-group]'));
    if (!tabs.length || !cards.length) return;

    function selectGroup(group) {
      var isSingle = group !== 'all';
      grid.classList.toggle('is-single-spotlight', isSingle);

      tabs.forEach(function(tab) {
        var active = tab.getAttribute('data-craft-tab') === group;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      cards.forEach(function(card) {
        var cardGroup = card.getAttribute('data-craft-group');
        var keep = (group === 'all' || cardGroup === group);
        card.classList.toggle('is-filtered-out', !keep);
        card.classList.toggle('is-spotlight-card', isSingle && keep);
        if (keep) {
          card.classList.remove('is-tab-entering');
          void card.offsetWidth;
          card.classList.add('is-tab-entering');
        }
      });
    }

    tabs.forEach(function(tab) {
      tab.addEventListener('click', function() {
        var targetGroup = tab.getAttribute('data-craft-tab') || 'all';
        selectGroup(targetGroup);
      });
    });
  }

  /* -----------------------------------------------------------------------
   * 17. Dual Counter-Scrolling Heritage Marquee Velocity
   * ----------------------------------------------------------------------- */
  function initMarqueeVelocity() {
    var marquee = document.getElementById('heritage-marquee');
    if (!marquee) return;

    var lastY = window.scrollY;
    var skew = 0;
    var targetSkew = 0;
    var visible = true;
    var rafId = null;

    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function(entries) {
        visible = entries[0].isIntersecting;
        marquee.classList.toggle('is-paused', !visible);
      }, { rootMargin: '120px 0px' });
      io.observe(marquee);
    }

    function step() {
      skew = lerp(skew, targetSkew, 0.14);
      targetSkew = lerp(targetSkew, 0, 0.12);
      marquee.style.setProperty('--marquee-skew', skew.toFixed(2) + 'deg');
      if (Math.abs(skew) > 0.04 || Math.abs(targetSkew) > 0.04) {
        rafId = requestAnimationFrame(step);
      } else {
        marquee.style.setProperty('--marquee-skew', '0deg');
        rafId = null;
      }
    }

    window.addEventListener('scroll', function() {
      var y = window.scrollY;
      var delta = y - lastY;
      lastY = y;
      if (!visible) return;
      targetSkew = clamp(delta * -0.14, -3.5, 3.5);
      if (!rafId) rafId = requestAnimationFrame(step);
    }, { passive: true });
  }

  /* -----------------------------------------------------------------------
   * 18. Bespoke Quote Dark Spotlight Interactive Pointer Tracking
   * ----------------------------------------------------------------------- */
  function initQuoteSpotlight() {
    var box = document.getElementById('quote-cta-box');
    if (!box || !hasFinePointer) return;

    var spotRaf = null;
    var sx = 50, sy = 50;

    box.addEventListener('pointermove', function(e) {
      var r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      sx = clamp(((e.clientX - r.left) / r.width) * 100, 5, 95);
      sy = clamp(((e.clientY - r.top) / r.height) * 100, 5, 95);
      if (spotRaf) return;
      spotRaf = requestAnimationFrame(function() {
        spotRaf = null;
        box.style.setProperty('--spot-x', sx.toFixed(1) + '%');
        box.style.setProperty('--spot-y', sy.toFixed(1) + '%');
      });
    }, { passive: true });

    box.addEventListener('pointerleave', function() {
      box.style.setProperty('--spot-x', '78%');
      box.style.setProperty('--spot-y', '42%');
    });
  }

  /* -----------------------------------------------------------------------
   * 19. Product Detail Magnifier Loupe & Image Transition Sync
   * ----------------------------------------------------------------------- */
  function initProductLoupe() {
    var wrap = document.getElementById('main-image-wrap');
    var img = document.getElementById('main-product-image');
    var loupe = document.getElementById('product-loupe');
    if (!wrap || !img || !loupe || !hasFinePointer) return;

    function syncLoupeSrc(src) {
      var safeSrc = src || img.currentSrc || img.getAttribute('src');
      if (safeSrc) {
        loupe.style.backgroundImage = 'url("' + safeSrc.replace(/"/g, '\\"') + '")';
      }
    }

    syncLoupeSrc();

    img.addEventListener('vcraft:product-image-changed', function(e) {
      syncLoupeSrc(e.detail && e.detail.src);
    });
    img.addEventListener('load', function() {
      syncLoupeSrc();
    });

    var moveRaf = null;
    var ZOOM_FACTOR = 2.6;
    var px = 0, py = 0, bgW = 0, bgH = 0, bgX = 0, bgY = 0;

    function getRenderedImageBox(imgRect) {
      var nw = img.naturalWidth || imgRect.width;
      var nh = img.naturalHeight || imgRect.height;
      if (!nw || !nh) {
        return { left: imgRect.left, top: imgRect.top, width: imgRect.width, height: imgRect.height };
      }
      var boxRatio = imgRect.width / imgRect.height;
      var imgRatio = nw / nh;
      var renderW, renderH;
      if (imgRatio > boxRatio) {
        renderW = imgRect.width;
        renderH = imgRect.width / imgRatio;
      } else {
        renderH = imgRect.height;
        renderW = imgRect.height * imgRatio;
      }
      return {
        left: imgRect.left + (imgRect.width - renderW) / 2,
        top: imgRect.top + (imgRect.height - renderH) / 2,
        width: renderW,
        height: renderH
      };
    }

    wrap.addEventListener('pointerenter', function() {
      syncLoupeSrc();
    });

    wrap.addEventListener('pointermove', function(e) {
      var wrapRect = wrap.getBoundingClientRect();
      var imgRect = img.getBoundingClientRect();
      if (!wrapRect.width || !imgRect.width || !imgRect.height) return;

      var box = getRenderedImageBox(imgRect);
      var insideImg = (
        e.clientX >= box.left &&
        e.clientX <= box.left + box.width &&
        e.clientY >= box.top &&
        e.clientY <= box.top + box.height
      );

      if (!insideImg) {
        loupe.classList.remove('is-active');
        return;
      }

      loupe.classList.add('is-active');

      var relX = clamp(e.clientX - box.left, 0, box.width);
      var relY = clamp(e.clientY - box.top, 0, box.height);
      var loupeW = loupe.offsetWidth || 184;
      var loupeH = loupe.offsetHeight || 184;

      bgW = box.width * ZOOM_FACTOR;
      bgH = box.height * ZOOM_FACTOR;
      bgX = -(relX * ZOOM_FACTOR - loupeW / 2);
      bgY = -(relY * ZOOM_FACTOR - loupeH / 2);
      px = e.clientX - wrapRect.left;
      py = e.clientY - wrapRect.top;

      if (moveRaf) return;
      moveRaf = requestAnimationFrame(function() {
        moveRaf = null;
        loupe.style.transform = 'translate3d(' + px.toFixed(1) + 'px, ' + py.toFixed(1) + 'px, 0) translate(-50%, -50%) scale(1)';
        loupe.style.backgroundSize = bgW.toFixed(1) + 'px ' + bgH.toFixed(1) + 'px';
        loupe.style.backgroundPosition = bgX.toFixed(1) + 'px ' + bgY.toFixed(1) + 'px';
      });
    }, { passive: true });

    wrap.addEventListener('pointerleave', function() {
      loupe.classList.remove('is-active');
    });
  }

  /* -----------------------------------------------------------------------
   * 20. Scroll-Filled Vertical Golden Beam on Provenance Story Timeline
   * ----------------------------------------------------------------------- */
  function initProvenanceTimelineProgress() {
    var timeline = document.getElementById('provenance-timeline');
    if (!timeline) return;

    var nodes = Array.prototype.slice.call(timeline.querySelectorAll('.timeline-node'));
    var rafId = null;

    function updateTimeline() {
      rafId = null;
      var r = timeline.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      var focalY = vh * 0.62;
      var progress = r.height > 0 ? clamp((focalY - r.top) / r.height, 0, 1) : 0;
      timeline.style.setProperty('--timeline-progress', (progress * 100).toFixed(2) + '%');

      nodes.forEach(function(node) {
        var nr = node.getBoundingClientRect();
        node.classList.toggle('is-lit', nr.top <= focalY);
      });
    }

    window.addEventListener('scroll', function() {
      if (!rafId) rafId = requestAnimationFrame(updateTimeline);
    }, { passive: true });
    window.addEventListener('resize', function() {
      if (!rafId) rafId = requestAnimationFrame(updateTimeline);
    }, { passive: true });
    updateTimeline();
  }

  /* -----------------------------------------------------------------------
   * 21. Staggered Grid Reveal (Catalog / Workshops / News)
   * ----------------------------------------------------------------------- */
  function initStaggerGrids() {
    var grids = Array.prototype.slice.call(document.querySelectorAll('[data-stagger-grid]'));
    if (!grids.length) return;

    function revealGrid(grid) {
      var items = Array.prototype.slice.call(grid.querySelectorAll('[data-stagger-item]'));
      items.forEach(function(item, idx) {
        var delay = prefersReduced ? 0 : Math.min(idx % 8, 7) * 50;
        item.style.setProperty('--stagger-delay', delay + 'ms');
        item.classList.add('is-revealed');
        setTimeout(function() {
          item.classList.add('is-settled');
        }, delay + 620);
      });
    }

    if (typeof IntersectionObserver !== 'function') {
      grids.forEach(revealGrid);
      return;
    }

    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          revealGrid(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '40px 0px' });

    grids.forEach(function(grid) {
      var rect = grid.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.15) {
        revealGrid(grid);
      } else {
        io.observe(grid);
      }
    });
  }

  /* -----------------------------------------------------------------------
   * 22. Lá Buông Bamboo-Slat Scroll Unroll, Woodblock Seal & Roll-Up Send
   * ----------------------------------------------------------------------- */
  function initBuongScrollAndSeal() {
    var scrollWrap = document.getElementById('buong-scroll-wrap');
    var unrollTimer = null;

    function triggerScrollUnroll(targetWrap) {
      if (!targetWrap) return;
      if (unrollTimer) {
        clearTimeout(unrollTimer);
        unrollTimer = null;
      }

      if (prefersReduced) {
        targetWrap.classList.remove('is-coiled', 'is-unrolling', 'is-rolling-send');
        targetWrap.classList.add('is-unrolled');
        return;
      }

      targetWrap.classList.remove('is-unrolling', 'is-unrolled', 'is-rolling-send');
      targetWrap.classList.add('is-coiled');
      void targetWrap.offsetHeight;

      setTimeout(function() {
        requestAnimationFrame(function() {
          targetWrap.classList.remove('is-coiled');
          targetWrap.classList.add('is-unrolling');
          unrollTimer = setTimeout(function() {
            targetWrap.classList.remove('is-unrolling');
            targetWrap.classList.add('is-unrolled');
            unrollTimer = null;
          }, 1100);
        });
      }, 45);
    }

    if (scrollWrap && scrollWrap.hasAttribute('data-unroll-on-open')) {
      triggerScrollUnroll(scrollWrap);
    }

    var forms = Array.prototype.slice.call(document.querySelectorAll('form[data-seal-form]'));
    if (!forms.length) return;

    function resetSheetState(form) {
      var targetSel = form.getAttribute('data-seal-target');
      var sheet = targetSel ? document.querySelector(targetSel) : form.closest('.buong-scroll-wrap');
      delete form.dataset.sealBusy;
      delete form.dataset.sealDone;

      if (sheet) {
        sheet.classList.remove('is-stamping', 'is-stamped', 'is-rolling-send', 'is-coiled', 'is-unrolling');
        sheet.classList.add('is-unrolled');
      }

      var submitBtns = form.querySelectorAll('button[type="submit"], input[type="submit"]');
      submitBtns.forEach(function(btn) {
        btn.disabled = false;
      });
    }

    window.addEventListener('pageshow', function() {
      forms.forEach(resetSheetState);
    });

    forms.forEach(function(form) {
      var targetSel = form.getAttribute('data-seal-target');
      var sheet = targetSel ? document.querySelector(targetSel) : form.closest('.buong-scroll-wrap');
      var isAjaxSeal = form.hasAttribute('data-seal-ajax');

      var timers = [];

      form.addEventListener('submit', function(e) {
        if (e.defaultPrevented) {
          return;
        }
        if (form.dataset.sealDone === '1') {
          return;
        }

        e.preventDefault();
        if (form.dataset.sealBusy === '1') return;
        form.dataset.sealBusy = '1';

        var submitter = e.submitter || form.querySelector('button[type="submit"]');
        var submitBtns = form.querySelectorAll('button[type="submit"], input[type="submit"]');
        var captionText = form.getAttribute('data-seal-caption') || 'Đang xác nhận & gửi hồ sơ...';

        function dispatchActualSubmit() {
          form.dataset.sealDone = '1';
          if (submitter && typeof form.requestSubmit === 'function') {
            submitBtns.forEach(function(btn) { btn.disabled = false; });
            form.requestSubmit(submitter);
          } else {
            form.submit();
          }
        }

        if (!isAjaxSeal) {
          try {
            window.sessionStorage.setItem('vcraft-navigating', JSON.stringify({
              ts: Date.now(),
              label: captionText
            }));
          } catch (err) {
            // Ignore storage errors
          }
        }

        if (prefersReduced || !sheet) {
          if (sheet) sheet.classList.add('is-stamped');
          setTimeout(dispatchActualSubmit, 90);
          return;
        }

        timers.forEach(clearTimeout);
        timers = [];

        submitBtns.forEach(function(btn) {
          btn.disabled = true;
        });

        sheet.classList.remove('is-stamped', 'is-rolling-send', 'is-coiled', 'is-unrolling');
        sheet.classList.add('is-unrolled', 'is-stamping');

        if (isAjaxSeal) {
          var onSealComplete = function() {
            timers.forEach(clearTimeout);
            timers = [];
            resetSheetState(form);
          };
          form.addEventListener('vcraft:seal-complete', onSealComplete, { once: true });

          timers.push(setTimeout(function() {
            sheet.classList.add('is-stamped');
          }, 220));

          timers.push(setTimeout(dispatchActualSubmit, 480));

          timers.push(setTimeout(function() {
            form.removeEventListener('vcraft:seal-complete', onSealComplete);
            resetSheetState(form);
          }, 12000));
          return;
        }

        timers.push(setTimeout(function() {
          sheet.classList.add('is-stamped');
        }, 250));

        timers.push(setTimeout(function() {
          sheet.classList.remove('is-unrolled');
          sheet.classList.add('is-rolling-send');
        }, 580));

        timers.push(setTimeout(function() {
          var curtainCaption = document.getElementById('page-curtain-caption');
          if (curtainCaption) curtainCaption.textContent = captionText;
          document.documentElement.classList.add('is-page-leaving');
        }, 820));

        timers.push(setTimeout(dispatchActualSubmit, 1020));

        timers.push(setTimeout(function() {
          document.documentElement.classList.remove('is-page-leaving');
          resetSheetState(form);
        }, 4800));
      });
    });
  }
})();
