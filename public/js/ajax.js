(function() {
  'use strict';

  function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.getAttribute('content')) {
      return meta.getAttribute('content');
    }
    const input = document.querySelector('input[name="_csrf"]');
    return input ? input.value : '';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    const num = Number(amount || 0);
    return num.toLocaleString('vi-VN') + ' \u20ab';
  }

  function debounce(fn, waitMs) {
    let timer = null;
    return function debounced() {
      const ctx = this;
      const args = arguments;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(function() {
        timer = null;
        fn.apply(ctx, args);
      }, waitMs);
    };
  }

  function getToastContainer() {
    let container = document.querySelector('.ajax-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'ajax-toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type) {
    if (!message) return;
    const toastType = type || 'success';
    const container = getToastContainer();

    const alert = document.createElement('div');
    alert.className = 'alert alert-' + toastType;
    alert.setAttribute('role', 'alert');

    const icon = document.createElement('span');
    icon.className = 'alert-icon';
    icon.textContent = toastType === 'success' ? '\u2713' : (toastType === 'error' || toastType === 'danger' ? '!' : 'i');

    const text = document.createElement('span');
    text.className = 'alert-text';
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'alert-close';
    closeBtn.setAttribute('aria-label', '\u0110\u00f3ng th\u00f4ng b\u00e1o');
    closeBtn.textContent = '\u00d7';

    function dismiss() {
      alert.style.transition = 'opacity 0.25s ease';
      alert.style.opacity = '0';
      window.setTimeout(function() {
        if (alert.parentNode) alert.parentNode.removeChild(alert);
      }, 260);
    }

    closeBtn.addEventListener('click', dismiss);

    alert.appendChild(icon);
    alert.appendChild(text);
    alert.appendChild(closeBtn);
    container.appendChild(alert);

    window.setTimeout(dismiss, 5000);
  }

  async function apiFetch(url, options) {
    const opts = Object.assign({ method: 'GET' }, options || {});
    const method = (opts.method || 'GET').toUpperCase();
    const headers = Object.assign({
      'Accept': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    }, opts.headers || {});

    if (method !== 'GET' && method !== 'HEAD') {
      const csrfToken = getCsrfToken();
      if (csrfToken && !headers['X-CSRF-Token']) {
        headers['X-CSRF-Token'] = csrfToken;
      }
    }

    let body = opts.body;
    if (body && typeof body === 'object' && !(body instanceof FormData) && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    const fetchOpts = {
      method: method,
      headers: headers,
      body: body,
      credentials: 'same-origin'
    };
    if (opts.signal) {
      fetchOpts.signal = opts.signal;
    }

    const response = await fetch(url, fetchOpts);

    let payload = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = { ok: response.ok, message: text };
    }

    if (!response.ok || (payload && payload.ok === false)) {
      const errMsg = (payload && (payload.error || payload.message)) || '\u0110\u00e3 c\u00f3 l\u1ed7i x\u1ea3y ra. Vui l\u00f2ng th\u1eed l\u1ea1i.';
      const err = new Error(errMsg);
      err.status = response.status;
      err.payload = payload;
      throw err;
    }

    return payload;
  }

  async function syncDomFromCurrentPage(selectors) {
    const response = await fetch(window.location.href, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'same-origin'
    });
    if (response.redirected && response.url && response.url.indexOf('/auth/login') !== -1) {
      window.location.href = response.url;
      return false;
    }
    if (!response.ok) return false;

    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    let updatedAny = false;

    selectors.forEach(function(selector) {
      const currentEl = document.querySelector(selector);
      const nextEl = doc.querySelector(selector);
      if (currentEl && nextEl) {
        currentEl.innerHTML = nextEl.innerHTML;
        updatedAny = true;
      }
    });

    if (updatedAny) {
      document.dispatchEvent(new CustomEvent('vcraft:dom-updated', {
        detail: { selectors: selectors }
      }));
    }

    return updatedAny;
  }

  function buildQueryString(state, omitPageOne) {
    const params = new URLSearchParams();
    Object.keys(state).forEach(function(key) {
      const val = state[key];
      if (val === undefined || val === null) return;
      const str = String(val).trim();
      if (!str) return;
      if (key === 'sort' && str === 'newest') return;
      if (key === 'page' && omitPageOne && Number(str) <= 1) return;
      params.set(key, str);
    });
    return params.toString();
  }

  function buildPaginationMarkup(pagination, baseUrl, queryObj, ariaLabel) {
    if (!pagination || pagination.totalPages <= 1) return '';
    const totalPages = pagination.totalPages;
    const currentPage = Math.min(Math.max(1, pagination.page), totalPages);
    const tokens = [];

    for (let p = 1; p <= totalPages; p++) {
      const isEdge = p === 1 || p === totalPages;
      const isNear = Math.abs(p - currentPage) <= 1;
      if (isEdge || isNear) {
        tokens.push(p);
      } else if (tokens[tokens.length - 1] !== '...') {
        tokens.push('...');
      }
    }

    function pageHref(targetPage) {
      const nextState = Object.assign({}, queryObj || {}, { page: targetPage });
      const qs = buildQueryString(nextState, true);
      return baseUrl + (qs ? '?' + qs : '');
    }

    const parts = [];
    parts.push('<nav class="pagination mt-3" aria-label="' + escapeHtml(ariaLabel || 'Ph\u00e2n trang') + '" data-pagination-param="page">');

    if (pagination.hasPrev) {
      const prevPage = Math.min(currentPage - 1, totalPages);
      parts.push('<a href="' + escapeHtml(pageHref(prevPage)) + '" class="btn btn-sm btn-outline" rel="prev" data-page="' + prevPage + '">&larr; Trang tr\u01b0\u1edbc</a>');
    }

    tokens.forEach(function(token) {
      if (token === '...') {
        parts.push('<span class="pagination-ellipsis" aria-hidden="true">&hellip;</span>');
      } else if (token === currentPage) {
        parts.push('<span class="btn btn-sm btn-primary" aria-current="page">' + token + '</span>');
      } else {
        parts.push('<a href="' + escapeHtml(pageHref(token)) + '" class="btn btn-sm btn-outline" data-page="' + token + '">' + token + '</a>');
      }
    });

    if (pagination.hasNext) {
      const nextPage = currentPage + 1;
      parts.push('<a href="' + escapeHtml(pageHref(nextPage)) + '" class="btn btn-sm btn-outline" rel="next" data-page="' + nextPage + '">Trang sau &rarr;</a>');
    }

    parts.push('</nav>');
    return parts.join('');
  }

  /* -----------------------------------------------------------------------
   * 1. Live Search Suggest (Catalog & Workshops)
   * ----------------------------------------------------------------------- */
  function initLiveSuggest(inputEl, dropdownEl) {
    if (!inputEl || !dropdownEl) return;

    let activeIndex = -1;
    let lastQuery = '';
    let suggestAbort = null;

    function closeDropdown() {
      dropdownEl.hidden = true;
      dropdownEl.innerHTML = '';
      activeIndex = -1;
    }

    function getItems() {
      return Array.prototype.slice.call(dropdownEl.querySelectorAll('.search-suggest-item'));
    }

    function setActive(nextIdx) {
      const items = getItems();
      items.forEach(function(item, idx) {
        item.classList.toggle('is-active', idx === nextIdx);
      });
      activeIndex = nextIdx;
      if (nextIdx >= 0 && items[nextIdx]) {
        items[nextIdx].scrollIntoView({ block: 'nearest' });
      }
    }

    function renderSuggestions(data, query) {
      const products = Array.isArray(data.products) ? data.products : [];
      const workshops = Array.isArray(data.workshops) ? data.workshops : [];

      if (products.length === 0 && workshops.length === 0) {
        dropdownEl.innerHTML = '<div class="search-suggest-empty">Kh\u00f4ng t\u00ecm th\u1ea5y g\u1ee3i \u00fd cho &ldquo;' + escapeHtml(query) + '&rdquo;</div>';
        dropdownEl.hidden = false;
        activeIndex = -1;
        return;
      }

      const chunks = [];
      if (products.length > 0) {
        chunks.push('<div class="search-suggest-group-title">T\u00e1c ph\u1ea9m th\u1ee7 c\u00f4ng</div>');
        products.forEach(function(p) {
          const thumb = p.hero_image || '/images/heritage/vintage-pottery.webp';
          const priceStr = p.formattedPrice || formatCurrency(p.price);
          const sub = [p.category, p.workshop_name, priceStr].filter(Boolean).join(' \u2022 ');
          chunks.push(
            '<a href="/products/' + encodeURIComponent(p.slug) + '" class="search-suggest-item" role="option">'
            + '<img src="' + escapeHtml(thumb) + '" alt="" class="search-suggest-thumb">'
            + '<span class="search-suggest-info">'
            + '<span class="search-suggest-title">' + escapeHtml(p.name) + '</span>'
            + '<span class="search-suggest-sub">' + escapeHtml(sub) + '</span>'
            + '</span>'
            + '</a>'
          );
        });
      }

      if (workshops.length > 0) {
        chunks.push('<div class="search-suggest-group-title">X\u01b0\u1edfng &amp; Ngh\u1ec7 nh\u00e2n</div>');
        workshops.forEach(function(w) {
          const thumb = w.cover_image || '/images/heritage/pottery-kiln.webp';
          const sub = [w.artisan_name, w.address].filter(Boolean).join(' \u2022 ');
          chunks.push(
            '<a href="/workshops/' + encodeURIComponent(w.slug) + '" class="search-suggest-item" role="option">'
            + '<img src="' + escapeHtml(thumb) + '" alt="" class="search-suggest-thumb">'
            + '<span class="search-suggest-info">'
            + '<span class="search-suggest-title">' + escapeHtml(w.workshop_name) + '</span>'
            + '<span class="search-suggest-sub">' + escapeHtml(sub) + '</span>'
            + '</span>'
            + '</a>'
          );
        });
      }

      dropdownEl.innerHTML = chunks.join('');
      dropdownEl.hidden = false;
      activeIndex = -1;
    }

    const fetchSuggest = debounce(async function() {
      const q = (inputEl.value || '').trim();
      if (q.length < 2) {
        if (suggestAbort) {
          suggestAbort.abort();
          suggestAbort = null;
        }
        lastQuery = q;
        closeDropdown();
        return;
      }
      if (q === lastQuery && !dropdownEl.hidden) return;
      lastQuery = q;

      if (suggestAbort) suggestAbort.abort();
      suggestAbort = typeof AbortController === 'function' ? new AbortController() : null;

      try {
        const res = await apiFetch(
          '/api/search/suggest?q=' + encodeURIComponent(q) + '&type=all',
          suggestAbort ? { signal: suggestAbort.signal } : undefined
        );
        if ((inputEl.value || '').trim() !== q) return;
        renderSuggestions(res, q);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        closeDropdown();
      }
    }, 250);

    inputEl.addEventListener('input', fetchSuggest);

    inputEl.addEventListener('keydown', function(e) {
      if (dropdownEl.hidden) return;
      const items = getItems();

      if (e.key === 'ArrowDown') {
        if (!items.length) return;
        e.preventDefault();
        setActive((activeIndex + 1) % items.length);
      } else if (e.key === 'ArrowUp') {
        if (!items.length) return;
        e.preventDefault();
        setActive(activeIndex <= 0 ? items.length - 1 : activeIndex - 1);
      } else if (e.key === 'Enter' && activeIndex >= 0 && items[activeIndex]) {
        e.preventDefault();
        window.location.href = items[activeIndex].getAttribute('href');
      } else if (e.key === 'Escape') {
        closeDropdown();
      }
    });

    document.addEventListener('click', function(e) {
      if (!dropdownEl.hidden && !dropdownEl.contains(e.target) && e.target !== inputEl) {
        closeDropdown();
      }
    });
  }

  /* -----------------------------------------------------------------------
   * 2. Catalog AJAX Filtering, Pagination & History API
   * ----------------------------------------------------------------------- */
  function initCatalogAjax() {
    const pageRoot = document.querySelector('.catalog-page');
    const resultsRegion = document.getElementById('catalog-results-region');
    if (!pageRoot || !resultsRegion) return;

    const filterForm = pageRoot.querySelector('.filter-form');
    const searchInput = document.getElementById('catalog-search');
    const categorySelect = document.getElementById('catalog-category');
    const workshopSelect = document.getElementById('catalog-workshop');
    const sortSelect = document.getElementById('catalog-sort');
    const suggestDropdown = document.getElementById('catalog-suggest-dropdown');
    const pillsWrap = pageRoot.querySelector('.category-quick-pills');
    const filterActions = pageRoot.querySelector('.filter-actions');

    initLiveSuggest(searchInput, suggestDropdown);

    let activeRequestId = 0;
    let activeAbort = null;

    function readState(pageOverride) {
      const urlParams = new URLSearchParams(window.location.search);
      return {
        q: searchInput ? searchInput.value.trim() : '',
        category: categorySelect ? categorySelect.value : '',
        workshop: workshopSelect ? workshopSelect.value : '',
        sort: sortSelect ? sortSelect.value : 'newest',
        page: pageOverride !== undefined ? Number(pageOverride) : (parseInt(urlParams.get('page'), 10) || 1)
      };
    }

    function syncControls(state, forceSearchValue) {
      if (searchInput && (forceSearchValue || document.activeElement !== searchInput)) {
        searchInput.value = state.q || '';
      }
      if (categorySelect) categorySelect.value = state.category || '';
      if (workshopSelect) workshopSelect.value = state.workshop || '';
      if (sortSelect) sortSelect.value = state.sort || 'newest';

      // Sync quick pills active state and hrefs
      if (pillsWrap) {
        const pills = pillsWrap.querySelectorAll('.quick-pill');
        pills.forEach(function(pill) {
          const href = pill.getAttribute('href') || '/catalog';
          const pillParams = new URLSearchParams(href.split('?')[1] || '');
          const pillCategory = pillParams.get('category') || '';
          pill.classList.toggle('active', pillCategory === (state.category || ''));

          const pillUrlQs = buildQueryString({
            category: pillCategory,
            workshop: state.workshop,
            q: state.q,
            sort: state.sort
          }, true);
          pill.setAttribute('href', '/catalog' + (pillUrlQs ? '?' + pillUrlQs : ''));
        });
      }

      // Sync clear-search button
      if (searchInput && searchInput.parentNode) {
        let clearBtn = searchInput.parentNode.querySelector('.clear-search-btn');
        if (state.q) {
          if (!clearBtn) {
            clearBtn = document.createElement('a');
            clearBtn.className = 'clear-search-btn';
            clearBtn.setAttribute('aria-label', 'X\u00f3a t\u1eeb kh\u00f3a t\u00ecm ki\u1ebfm');
            clearBtn.setAttribute('title', 'X\u00f3a t\u00ecm ki\u1ebfm');
            clearBtn.innerHTML = '&times;';
            searchInput.parentNode.insertBefore(clearBtn, suggestDropdown || null);
          }
          const clearQs = buildQueryString({
            category: state.category,
            workshop: state.workshop,
            sort: state.sort
          }, true);
          clearBtn.setAttribute('href', '/catalog' + (clearQs ? '?' + clearQs : ''));
        } else if (clearBtn) {
          clearBtn.parentNode.removeChild(clearBtn);
        }
      }

      // Sync Reset filter button
      if (filterActions) {
        const hasFilter = Boolean(state.category || state.workshop || state.q || (state.sort && state.sort !== 'newest'));
        let resetBtn = filterActions.querySelector('a.btn-outline[href="/catalog"]');
        if (hasFilter && !resetBtn) {
          resetBtn = document.createElement('a');
          resetBtn.href = '/catalog';
          resetBtn.className = 'btn btn-outline';
          resetBtn.textContent = '\u0110\u1eb7t l\u1ea1i';
          filterActions.appendChild(resetBtn);
        } else if (!hasFilter && resetBtn) {
          resetBtn.parentNode.removeChild(resetBtn);
        }
      }
    }

    function renderCatalog(payload, state) {
      const products = Array.isArray(payload.items) ? payload.items : [];
      const totalCount = Number(payload.totalCount || 0);
      const pagination = payload.pagination;

      let activeWorkshopText = '';
      if (state.workshop && workshopSelect) {
        const opt = Array.prototype.find.call(workshopSelect.options, function(o) {
          return o.value === state.workshop;
        });
        if (opt && opt.value) {
          activeWorkshopText = opt.textContent.replace(/\s*\([^)]*\)\s*$/, '').trim();
        }
      }

      const statusParts = ['T\u00ecm th\u1ea5y <strong>' + totalCount + '</strong> t\u00e1c ph\u1ea9m ph\u00f9 h\u1ee3p'];
      if (state.category) statusParts.push(' trong danh m\u1ee5c "<em>' + escapeHtml(state.category) + '</em>"');
      if (activeWorkshopText) statusParts.push(' thu\u1ed9c x\u01b0\u1edfng "<em>' + escapeHtml(activeWorkshopText) + '</em>"');
      if (state.q) statusParts.push(' v\u1edbi t\u1eeb kh\u00f3a "<em>' + escapeHtml(state.q) + '</em>"');

      // Update "Tất cả (N)" pill count if no category selected
      if (pillsWrap && !state.category) {
        const allPill = pillsWrap.querySelector('.quick-pill');
        if (allPill) allPill.textContent = 'T\u1ea5t c\u1ea3 (' + totalCount + ')';
      }

      let bodyHtml = '';
      if (products.length > 0) {
        const cardsHtml = products.map(function(product) {
          const hero = product.hero_image || '/images/heritage/vintage-pottery.webp';
          const outOfStockBadge = Number(product.inventory) <= 0
            ? '<span class="product-stock-tag out-of-stock">T\u1ea1m h\u1ebft h\u00e0ng</span>'
            : '';
          const workshopHtml = product.workshop_slug
            ? '<a href="/workshops/' + encodeURIComponent(product.workshop_slug) + '">' + escapeHtml(product.workshop_name || product.artisan_name) + '</a>'
            : '<span>' + escapeHtml(product.artisan_name) + '</span>';

          return '<article class="product-card is-revealed is-settled" data-stagger-item>'
            + '<a href="/products/' + encodeURIComponent(product.slug) + '" class="product-card-media">'
            + '<img src="' + escapeHtml(hero) + '" alt="' + escapeHtml(product.name) + '" class="product-card-img" loading="lazy">'
            + '<span class="product-category-badge">' + escapeHtml(product.category) + '</span>'
            + outOfStockBadge
            + '</a>'
            + '<div class="product-card-body">'
            + '<div class="product-workshop-name">' + workshopHtml + '</div>'
            + '<h2 class="product-card-title"><a href="/products/' + encodeURIComponent(product.slug) + '">' + escapeHtml(product.name) + '</a></h2>'
            + '<div class="product-card-footer">'
            + '<span class="product-price">' + escapeHtml(formatCurrency(product.price)) + '</span>'
            + '<a href="/products/' + encodeURIComponent(product.slug) + '" class="btn btn-sm btn-outline">Xem chi ti\u1ebft</a>'
            + '</div>'
            + '</div>'
            + '</article>';
        }).join('');

        bodyHtml = '<div class="grid grid-4 product-grid" data-stagger-grid>' + cardsHtml + '</div>';
      } else {
        bodyHtml = '<div class="empty-state">'
          + '<div class="empty-state-icon">'
          + '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'
          + '<circle cx="11" cy="11" r="8"></circle>'
          + '<line x1="21" y1="21" x2="16.65" y2="16.65"></line>'
          + '</svg>'
          + '</div>'
          + '<h3 class="empty-state-title">Kh\u00f4ng t\u00ecm th\u1ea5y t\u00e1c ph\u1ea9m ph\u00f9 h\u1ee3p</h3>'
          + '<p class="empty-state-desc">H\u00e3y th\u1eed thay \u0111\u1ed5i danh m\u1ee5c, t\u1eeb kh\u00f3a t\u00ecm ki\u1ebfm ho\u1eb7c \u0111\u1eb7t l\u1ea1i to\u00e0n b\u1ed9 b\u1ed9 l\u1ecdc.</p>'
          + '<div class="empty-state-action"><a href="/catalog" class="btn btn-primary">Xem t\u1ea5t c\u1ea3 t\u00e1c ph\u1ea9m</a></div>'
          + '</div>';
      }

      const paginationHtml = buildPaginationMarkup(
        pagination,
        '/catalog',
        {
          category: state.category,
          workshop: state.workshop,
          q: state.q,
          sort: state.sort
        },
        'Ph\u00e2n trang b\u1ed9 s\u01b0u t\u1eadp t\u00e1c ph\u1ea9m'
      );

      resultsRegion.innerHTML =
        '<div class="catalog-status-bar"><span class="results-count">' + statusParts.join('') + '</span></div>'
        + bodyHtml
        + paginationHtml;

      document.dispatchEvent(new CustomEvent('vcraft:dom-updated', {
        detail: { selectors: ['#catalog-results-region'] }
      }));
    }

    async function loadCatalog(state, historyMode) {
      const requestId = ++activeRequestId;
      if (activeAbort) activeAbort.abort();
      activeAbort = typeof AbortController === 'function' ? new AbortController() : null;

      syncControls(state, historyMode !== 'replace');
      resultsRegion.classList.add('ajax-is-loading');
      resultsRegion.setAttribute('aria-busy', 'true');

      const qs = buildQueryString(state, true);
      const targetUrl = '/catalog' + (qs ? '?' + qs : '');

      if (historyMode === 'replace' && window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState({ vcraftCatalog: state }, '', targetUrl);
      } else if ((historyMode === true || historyMode === 'push') && window.history && typeof window.history.pushState === 'function') {
        window.history.pushState({ vcraftCatalog: state }, '', targetUrl);
      }

      try {
        const apiQs = buildQueryString(state, false);
        const payload = await apiFetch(
          '/api/products' + (apiQs ? '?' + apiQs : ''),
          activeAbort ? { signal: activeAbort.signal } : undefined
        );
        if (requestId !== activeRequestId) return;
        renderCatalog(payload, state);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (requestId === activeRequestId) {
          showToast(err.message || 'Kh\u00f4ng th\u1ec3 t\u1ea3i danh s\u00e1ch t\u00e1c ph\u1ea9m.', 'error');
        }
      } finally {
        if (requestId === activeRequestId) {
          resultsRegion.classList.remove('ajax-is-loading');
          resultsRegion.setAttribute('aria-busy', 'false');
        }
      }
    }

    if (filterForm) {
      filterForm.addEventListener('submit', function(e) {
        e.preventDefault();
        if (suggestDropdown) suggestDropdown.hidden = true;
        loadCatalog(readState(1), 'push');
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', debounce(function() {
        loadCatalog(readState(1), 'replace');
      }, 300));
    }

    [categorySelect, workshopSelect, sortSelect].forEach(function(selectEl) {
      if (!selectEl) return;
      selectEl.addEventListener('change', function() {
        loadCatalog(readState(1), true);
      });
    });

    pageRoot.addEventListener('click', function(e) {
      const pill = e.target.closest ? e.target.closest('.quick-pill') : null;
      if (pill && pillsWrap && pillsWrap.contains(pill)) {
        e.preventDefault();
        const pillParams = new URLSearchParams((pill.getAttribute('href') || '').split('?')[1] || '');
        if (categorySelect) categorySelect.value = pillParams.get('category') || '';
        loadCatalog(readState(1), true);
        return;
      }

      const clearBtn = e.target.closest ? e.target.closest('.clear-search-btn') : null;
      if (clearBtn) {
        e.preventDefault();
        if (searchInput) searchInput.value = '';
        if (suggestDropdown) suggestDropdown.hidden = true;
        loadCatalog(readState(1), true);
        return;
      }

      const resetLink = e.target.closest ? e.target.closest('a[href="/catalog"]') : null;
      if (resetLink && (resetLink.closest('.filter-actions') || resetLink.closest('.empty-state-action'))) {
        e.preventDefault();
        loadCatalog({ q: '', category: '', workshop: '', sort: 'newest', page: 1 }, true);
        return;
      }

      const pageLink = e.target.closest ? e.target.closest('#catalog-results-region .pagination a[data-page]') : null;
      if (pageLink) {
        e.preventDefault();
        const nextPage = parseInt(pageLink.getAttribute('data-page'), 10) || 1;
        loadCatalog(readState(nextPage), true);
        pageRoot.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    window.addEventListener('popstate', function() {
      const params = new URLSearchParams(window.location.search);
      const state = {
        q: params.get('q') || '',
        category: params.get('category') || '',
        workshop: params.get('workshop') || '',
        sort: params.get('sort') || 'newest',
        page: parseInt(params.get('page'), 10) || 1
      };
      loadCatalog(state, false);
    });
  }

  /* -----------------------------------------------------------------------
   * 3. Workshops AJAX Filtering, Pagination & History API
   * ----------------------------------------------------------------------- */
  function initWorkshopsAjax() {
    const pageRoot = document.querySelector('.workshops-page');
    const resultsRegion = document.getElementById('workshops-results-region');
    if (!pageRoot || !resultsRegion) return;

    const filterForm = pageRoot.querySelector('.filter-form');
    const searchInput = document.getElementById('workshop-search');
    const categorySelect = document.getElementById('workshop-category');
    const suggestDropdown = document.getElementById('workshops-suggest-dropdown');
    const filterActions = pageRoot.querySelector('.filter-actions');

    initLiveSuggest(searchInput, suggestDropdown);

    let activeRequestId = 0;
    let activeAbort = null;

    function readState(pageOverride) {
      const urlParams = new URLSearchParams(window.location.search);
      return {
        q: searchInput ? searchInput.value.trim() : '',
        category: categorySelect ? categorySelect.value : '',
        page: pageOverride !== undefined ? Number(pageOverride) : (parseInt(urlParams.get('page'), 10) || 1)
      };
    }

    function syncControls(state, forceSearchValue) {
      if (searchInput && (forceSearchValue || document.activeElement !== searchInput)) {
        searchInput.value = state.q || '';
      }
      if (categorySelect) categorySelect.value = state.category || '';

      if (searchInput && searchInput.parentNode) {
        let clearBtn = searchInput.parentNode.querySelector('.clear-search-btn');
        if (state.q) {
          if (!clearBtn) {
            clearBtn = document.createElement('a');
            clearBtn.className = 'clear-search-btn';
            clearBtn.setAttribute('aria-label', 'X\u00f3a t\u1eeb kh\u00f3a t\u00ecm ki\u1ebfm');
            clearBtn.setAttribute('title', 'X\u00f3a t\u00ecm ki\u1ebfm');
            clearBtn.innerHTML = '&times;';
            searchInput.parentNode.insertBefore(clearBtn, suggestDropdown || null);
          }
          const clearQs = buildQueryString({ category: state.category }, true);
          clearBtn.setAttribute('href', '/workshops' + (clearQs ? '?' + clearQs : ''));
        } else if (clearBtn) {
          clearBtn.parentNode.removeChild(clearBtn);
        }
      }

      if (filterActions) {
        const hasFilter = Boolean(state.category || state.q);
        let resetBtn = filterActions.querySelector('a.btn-outline[href="/workshops"]');
        if (hasFilter && !resetBtn) {
          resetBtn = document.createElement('a');
          resetBtn.href = '/workshops';
          resetBtn.className = 'btn btn-outline';
          resetBtn.textContent = '\u0110\u1eb7t l\u1ea1i';
          filterActions.appendChild(resetBtn);
        } else if (!hasFilter && resetBtn) {
          resetBtn.parentNode.removeChild(resetBtn);
        }
      }
    }

    function renderWorkshops(payload, state) {
      const workshops = Array.isArray(payload.items) ? payload.items : [];
      const pagination = payload.pagination;
      let bodyHtml = '';

      if (workshops.length > 0) {
        const cardsHtml = workshops.map(function(ws) {
          const cover = ws.cover_image || '/images/heritage/pottery-kiln.webp';
          const statusClass = ws.is_open ? 'status-open' : 'status-closed';
          const statusLabel = ws.is_open ? '\u0110ang m\u1edf c\u1eeda \u0111\u00f3n kh\u00e1ch' : 'T\u1ea1m \u0111\u00f3ng c\u1eeda tham quan';
          const cleanArtisanName = String(ws.artisan_name || '').replace(/^Ngh\u1ec7 nh\u00e2n\s+/i, '');
          const storyText = ws.story
            ? (ws.story.slice(0, 160) + (ws.story.length > 160 ? '...' : ''))
            : 'X\u01b0\u1edfng g\u00ecn gi\u1eef ngh\u1ec1 th\u1ee7 c\u00f4ng truy\u1ec1n th\u1ed1ng.';

          const addressHtml = ws.address
            ? '<p class="workshop-card-address">'
              + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="inline-icon">'
              + '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>'
              + '</svg> ' + escapeHtml(ws.address) + '</p>'
            : '';

          const hoursHtml = ws.visiting_hours
            ? '<p class="workshop-card-hours">'
              + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="inline-icon">'
              + '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>'
              + '</svg> Gi\u1edd \u0111\u00f3n kh\u00e1ch: ' + escapeHtml(ws.visiting_hours) + '</p>'
            : '';

          const slugEnc = encodeURIComponent(ws.slug);

          return '<article class="workshop-card is-revealed is-settled" data-stagger-item>'
            + '<a href="/workshops/' + slugEnc + '" class="workshop-card-media">'
            + '<img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(ws.workshop_name) + '" class="workshop-card-img" loading="lazy">'
            + '<div class="workshop-status-tag ' + statusClass + '">' + statusLabel + '</div>'
            + '</a>'
            + '<div class="workshop-card-body">'
            + '<div class="workshop-artisan-sub">Ngh\u1ec7 nh\u00e2n ph\u1ee5 tr\u00e1ch: <strong>' + escapeHtml(cleanArtisanName) + '</strong></div>'
            + '<h2 class="workshop-card-title"><a href="/workshops/' + slugEnc + '">' + escapeHtml(ws.workshop_name) + '</a></h2>'
            + addressHtml
            + hoursHtml
            + '<p class="workshop-card-story">' + escapeHtml(storyText) + '</p>'
            + '<div class="workshop-card-meta">'
            + '<span class="meta-tag">' + escapeHtml(ws.categories || 'Th\u1ee7 c\u00f4ng m\u1ef9 ngh\u1ec7') + '</span>'
            + '<span class="meta-count"><a href="/catalog?workshop=' + slugEnc + '">' + Number(ws.product_count || 0) + ' t\u00e1c ph\u1ea9m \u0111\u00e3 xu\u1ea5t b\u1ea3n</a></span>'
            + '</div>'
            + '<div class="workshop-card-footer">'
            + '<a href="/workshops/' + slugEnc + '" class="btn btn-primary btn-sm">Xem h\u1ed3 s\u01a1 x\u01b0\u1edfng</a>'
            + '<a href="/catalog?workshop=' + slugEnc + '" class="btn btn-outline btn-sm">Xem t\u00e1c ph\u1ea9m</a>'
            + '</div>'
            + '</div>'
            + '</article>';
        }).join('');

        bodyHtml = '<div class="grid grid-2 workshop-grid" data-stagger-grid>' + cardsHtml + '</div>';
      } else {
        bodyHtml = '<div class="empty-state">'
          + '<div class="empty-state-icon">'
          + '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'
          + '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>'
          + '</svg>'
          + '</div>'
          + '<h3 class="empty-state-title">Kh\u00f4ng t\u00ecm th\u1ea5y x\u01b0\u1edfng th\u1ee7 c\u00f4ng ph\u00f9 h\u1ee3p</h3>'
          + '<p class="empty-state-desc">H\u00e3y th\u1eed x\u00f3a b\u1ed9 l\u1ecdc ho\u1eb7c t\u00ecm ki\u1ebfm v\u1edbi t\u1eeb kh\u00f3a kh\u00e1c.</p>'
          + '<div class="empty-state-action"><a href="/workshops" class="btn btn-primary">Xem t\u1ea5t c\u1ea3 c\u00e1c x\u01b0\u1edfng</a></div>'
          + '</div>';
      }

      const paginationHtml = buildPaginationMarkup(
        pagination,
        '/workshops',
        { category: state.category, q: state.q },
        'Ph\u00e2n trang danh s\u00e1ch x\u01b0\u1edfng th\u1ee7 c\u00f4ng'
      );

      resultsRegion.innerHTML = bodyHtml + paginationHtml;

      document.dispatchEvent(new CustomEvent('vcraft:dom-updated', {
        detail: { selectors: ['#workshops-results-region'] }
      }));
    }

    async function loadWorkshops(state, historyMode) {
      const requestId = ++activeRequestId;
      if (activeAbort) activeAbort.abort();
      activeAbort = typeof AbortController === 'function' ? new AbortController() : null;

      syncControls(state, historyMode !== 'replace');
      resultsRegion.classList.add('ajax-is-loading');
      resultsRegion.setAttribute('aria-busy', 'true');

      const qs = buildQueryString(state, true);
      const targetUrl = '/workshops' + (qs ? '?' + qs : '');

      if (historyMode === 'replace' && window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState({ vcraftWorkshops: state }, '', targetUrl);
      } else if ((historyMode === true || historyMode === 'push') && window.history && typeof window.history.pushState === 'function') {
        window.history.pushState({ vcraftWorkshops: state }, '', targetUrl);
      }

      try {
        const apiQs = buildQueryString(state, false);
        const payload = await apiFetch(
          '/api/workshops' + (apiQs ? '?' + apiQs : ''),
          activeAbort ? { signal: activeAbort.signal } : undefined
        );
        if (requestId !== activeRequestId) return;
        renderWorkshops(payload, state);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (requestId === activeRequestId) {
          showToast(err.message || 'Kh\u00f4ng th\u1ec3 t\u1ea3i danh s\u00e1ch x\u01b0\u1edfng.', 'error');
        }
      } finally {
        if (requestId === activeRequestId) {
          resultsRegion.classList.remove('ajax-is-loading');
          resultsRegion.setAttribute('aria-busy', 'false');
        }
      }
    }

    if (filterForm) {
      filterForm.addEventListener('submit', function(e) {
        e.preventDefault();
        if (suggestDropdown) suggestDropdown.hidden = true;
        loadWorkshops(readState(1), 'push');
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', debounce(function() {
        loadWorkshops(readState(1), 'replace');
      }, 300));
    }

    if (categorySelect) {
      categorySelect.addEventListener('change', function() {
        loadWorkshops(readState(1), true);
      });
    }

    pageRoot.addEventListener('click', function(e) {
      const clearBtn = e.target.closest ? e.target.closest('.clear-search-btn') : null;
      if (clearBtn) {
        e.preventDefault();
        if (searchInput) searchInput.value = '';
        if (suggestDropdown) suggestDropdown.hidden = true;
        loadWorkshops(readState(1), true);
        return;
      }

      const resetLink = e.target.closest ? e.target.closest('a[href="/workshops"]') : null;
      if (resetLink && (resetLink.closest('.filter-actions') || resetLink.closest('.empty-state-action'))) {
        e.preventDefault();
        loadWorkshops({ q: '', category: '', page: 1 }, true);
        return;
      }

      const pageLink = e.target.closest ? e.target.closest('#workshops-results-region .pagination a[data-page]') : null;
      if (pageLink) {
        e.preventDefault();
        const nextPage = parseInt(pageLink.getAttribute('data-page'), 10) || 1;
        loadWorkshops(readState(nextPage), true);
        pageRoot.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    window.addEventListener('popstate', function() {
      const params = new URLSearchParams(window.location.search);
      loadWorkshops({
        q: params.get('q') || '',
        category: params.get('category') || '',
        page: parseInt(params.get('page'), 10) || 1
      }, false);
    });
  }

  /* -----------------------------------------------------------------------
   * 4. Progressive Enhancement Mutations (Admin, Artisan, Quotes)
   * ----------------------------------------------------------------------- */
  function getFormPathname(form) {
    try {
      return new URL(form.getAttribute('action') || '', window.location.origin).pathname;
    } catch (_) {
      return form.getAttribute('action') || '';
    }
  }

  function formToJsonObject(form) {
    const data = {};
    const fd = new FormData(form);
    fd.forEach(function(value, key) {
      if (key === '_csrf' || key === '_method') return;
      data[key] = value;
    });
    return data;
  }

  function setFormBusy(form, submitter, busy) {
    const btns = form.querySelectorAll('button[type="submit"], input[type="submit"]');
    btns.forEach(function(btn) { btn.disabled = busy; });
    if (submitter && submitter.tagName) submitter.disabled = busy;
  }

  function initMutationAjax() {
    document.addEventListener('submit', async function(e) {
      if (e.defaultPrevented) return;
      const form = e.target && e.target.matches && e.target.matches('form')
        ? e.target
        : (e.target && e.target.closest ? e.target.closest('form') : null);
      if (!form) return;

      const actionPath = getFormPathname(form);
      const rawAction = form.getAttribute('action') || '';
      const methodInput = form.querySelector('input[name="_method"]');
      const effectiveMethod = (methodInput ? methodInput.value : (form.method || 'GET')).toUpperCase();
      const submitter = e.submitter || form.querySelector('button[type="submit"]');

      // A. Admin: Approve / Suspend / Restore artisan
      let match = actionPath.match(/^\/admin\/artisans\/(\d+)\/status$/);
      if (match) {
        e.preventDefault();
        const artisanId = match[1];
        const statusVal = (form.querySelector('input[name="status"]') || {}).value;
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/admin/artisans/' + artisanId + '/status', {
            method: 'PATCH',
            body: { status: statusVal }
          });
          await syncDomFromCurrentPage([
            '.stats-grid',
            '#pending-artisans',
            '#approved-artisans',
            '#suspended-artisans'
          ]);
          showToast(res.message || '\u0110\u00e3 c\u1eadp nh\u1eadt tr\u1ea1ng th\u00e1i ngh\u1ec7 nh\u00e2n.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // B. Admin: Delete news article
      match = actionPath.match(/^\/admin\/news\/(\d+)$/);
      if (match && effectiveMethod === 'DELETE') {
        e.preventDefault();
        const newsId = match[1];
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/admin/news/' + newsId, { method: 'DELETE' });
          const row = form.closest('tr');
          const tbody = row ? row.parentNode : null;
          if (row && tbody) {
            tbody.removeChild(row);
            if (!tbody.querySelector('tr')) {
              await syncDomFromCurrentPage(['.admin-main .container']);
            }
          } else {
            await syncDomFromCurrentPage(['.admin-main .container']);
          }
          showToast(res.message || '\u0110\u00e3 x\u00f3a b\u1ea3n tin.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // C. Artisan: Delete workshop gallery image
      if (actionPath === '/artisan/profile/gallery' && effectiveMethod === 'DELETE') {
        e.preventDefault();
        const imagePath = (form.querySelector('input[name="image_path"]') || {}).value || '';
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/artisan/profile/gallery', {
            method: 'DELETE',
            body: { image_path: imagePath }
          });
          const formId = form.getAttribute('id');
          const btn = formId ? document.querySelector('button[form="' + formId + '"]') : null;
          const item = btn ? btn.closest('.gallery-preview-item') : null;
          const grid = item ? item.closest('.gallery-preview-grid') : document.querySelector('.gallery-preview-grid');
          if (item && item.parentNode) {
            item.parentNode.removeChild(item);
          }
          if (form.parentNode) {
            form.parentNode.removeChild(form);
          }
          if (grid) {
            const remaining = grid.querySelectorAll('.gallery-preview-item').length;
            const countNote = grid.nextElementSibling;
            if (countNote && countNote.tagName === 'SMALL') {
              if (remaining > 0) {
                countNote.textContent = '\u0110ang c\u00f3 ' + remaining + ' \u1ea3nh trong th\u01b0 vi\u1ec7n. B\u1ea1n c\u00f3 th\u1ec3 ch\u1ecdn th\u00eam t\u1ec7p b\u00ean d\u01b0\u1edbi \u0111\u1ec3 b\u1ed5 sung (t\u1ed1i \u0111a 8 \u1ea3nh).';
              } else {
                countNote.parentNode.removeChild(countNote);
              }
            }
            if (remaining === 0 && grid.parentNode) {
              grid.parentNode.removeChild(grid);
            }
          }
          showToast(res.message || '\u0110\u00e3 x\u00f3a \u1ea3nh kh\u1ecfi th\u01b0 vi\u1ec7n x\u01b0\u1edfng.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // D. Artisan: Delete product gallery image
      match = actionPath.match(/^\/artisan\/products\/(\d+)\/images\/(\d+)$/);
      if (match && effectiveMethod === 'DELETE') {
        e.preventDefault();
        const productId = match[1];
        const imageId = match[2];
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/artisan/products/' + productId + '/images/' + imageId, {
            method: 'DELETE'
          });
          const formId = form.getAttribute('id');
          const btn = formId ? document.querySelector('button[form="' + formId + '"]') : null;
          const card = btn ? btn.closest('.edit-gallery-card') : null;
          if (card && card.parentNode) {
            card.parentNode.removeChild(card);
          }
          if (form.parentNode) {
            form.parentNode.removeChild(form);
          }
          showToast(res.message || '\u0110\u00e3 x\u00f3a \u1ea3nh kh\u1ecfi t\u00e1c ph\u1ea9m.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // E. Artisan: Add provenance step
      match = actionPath.match(/^\/artisan\/products\/(\d+)\/steps$/);
      if (match && effectiveMethod === 'POST') {
        e.preventDefault();
        const productId = match[1];
        const formData = new FormData(form);
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/artisan/products/' + productId + '/steps', {
            method: 'POST',
            body: formData
          });
          await syncDomFromCurrentPage(['#timeline .card-body']);
          showToast(res.message || '\u0110\u00e3 th\u00eam c\u00f4ng \u0111o\u1ea1n ch\u1ebf t\u00e1c.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // F. Artisan: Update provenance step (?_method=PUT)
      match = actionPath.match(/^\/artisan\/products\/(\d+)\/steps\/(\d+)$/);
      if (match && (effectiveMethod === 'PUT' || rawAction.indexOf('_method=PUT') !== -1)) {
        e.preventDefault();
        const productId = match[1];
        const stepId = match[2];
        const formData = new FormData(form);
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/artisan/products/' + productId + '/steps/' + stepId, {
            method: 'PUT',
            body: formData
          });
          await syncDomFromCurrentPage(['#timeline .card-body']);
          showToast(res.message || '\u0110\u00e3 c\u1eadp nh\u1eadt c\u00f4ng \u0111o\u1ea1n ch\u1ebf t\u00e1c.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // G. Artisan: Delete provenance step
      if (match && effectiveMethod === 'DELETE') {
        e.preventDefault();
        const productId = match[1];
        const stepId = match[2];
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/artisan/products/' + productId + '/steps/' + stepId, {
            method: 'DELETE'
          });
          await syncDomFromCurrentPage(['#timeline .card-body']);
          showToast(res.message || '\u0110\u00e3 x\u00f3a c\u00f4ng \u0111o\u1ea1n ch\u1ebf t\u00e1c.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
        return;
      }

      // H. Quotes: send / bids / accept / start / deliver
      match = actionPath.match(/^\/quotes\/(\d+)\/(send|bids|accept|start|deliver)$/);
      if (match) {
        // Wait for motion.js woodblock seal animation before dispatching AJAX
        if (form.hasAttribute('data-seal-form') && form.dataset.sealDone !== '1') {
          return;
        }
        e.preventDefault();
        document.documentElement.classList.remove('is-page-leaving');
        const quoteId = match[1];
        const quoteAction = match[2];
        const payload = formToJsonObject(form);
        setFormBusy(form, submitter, true);
        try {
          const res = await apiFetch('/api/quotes/' + quoteId + '/' + quoteAction, {
            method: 'POST',
            body: payload
          });
          await syncDomFromCurrentPage(['.quote-detail-page > .container']);
          showToast(res.message || '\u0110\u00e3 c\u1eadp nh\u1eadt b\u00e1o gi\u00e1 th\u00e0nh c\u00f4ng.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setFormBusy(form, submitter, false);
          if (form.hasAttribute('data-seal-ajax')) {
            form.dispatchEvent(new CustomEvent('vcraft:seal-complete'));
          }
        }
      }
    });
  }

  window.vCraftAjax = {
    apiFetch: apiFetch,
    escapeHtml: escapeHtml,
    showToast: showToast,
    getCsrfToken: getCsrfToken
  };

  document.addEventListener('DOMContentLoaded', function() {
    initCatalogAjax();
    initWorkshopsAjax();
    initMutationAjax();
  });
})();
