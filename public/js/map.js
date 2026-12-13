(function() {
  'use strict';

  const dataScript = document.getElementById('workshops-data');
  const mapElement = document.getElementById('village-map');

  if (!dataScript || !mapElement || typeof L === 'undefined') {
    return;
  }

  let workshops = [];
  try {
    workshops = JSON.parse(dataScript.textContent || '[]');
  } catch (err) {
    console.error('Lỗi khi đọc dữ liệu xưởng thủ công:', err);
    return;
  }

  // Vietnam default center (spanning North, Central, South)
  const DEFAULT_CENTER = [16.0544, 108.2022];
  const DEFAULT_ZOOM = 6;

  // Extract valid coordinates upfront
  const bounds = [];
  workshops.forEach((ws) => {
    if (ws.latitude && ws.longitude && !isNaN(ws.latitude) && !isNaN(ws.longitude)) {
      bounds.push([parseFloat(ws.latitude), parseFloat(ws.longitude)]);
    }
  });

  const prefersReducedMotion = typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Create Leaflet map tuned for smooth pan/zoom frame pacing
  const map = L.map('village-map', {
    scrollWheelZoom: true,
    preferCanvas: true,
    wheelPxPerZoomLevel: 120,
    wheelDebounceTime: 60,
    zoomSnap: 0.5,
    zoomDelta: 0.5,
    fadeAnimation: !prefersReducedMotion,
    markerZoomAnimation: !prefersReducedMotion,
    inertia: true,
    inertiaDeceleration: 3200
  });

  // Establish final initial viewport before adding tile layer so zero requests are aborted
  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15, animate: false });
  } else if (bounds.length === 1) {
    map.setView(bounds[0], 14, { animate: false });
  } else {
    map.setView(DEFAULT_CENTER, DEFAULT_ZOOM, { animate: false });
  }

  // Standard global CDN OpenStreetMap tiles with generous off-screen buffer & no mid-zoom thrashing
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    keepBuffer: 4,
    updateWhenZooming: false,
    updateWhenIdle: false,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  }).addTo(map);
  const markersMap = new Map();

  // Pause non-essential animations & ambient canvas during active pan/zoom
  let moveSettleTimer = null;
  function enterMapMotion() {
    if (moveSettleTimer !== null) {
      window.clearTimeout(moveSettleTimer);
      moveSettleTimer = null;
    }
    mapElement.classList.add('is-map-moving');
    if (document.body) document.body.classList.add('is-map-interacting');
    if (window.__vcraftAmbientCreatures && typeof window.__vcraftAmbientCreatures.setPaused === 'function') {
      window.__vcraftAmbientCreatures.setPaused(true);
    }
  }

  function exitMapMotion() {
    if (moveSettleTimer !== null) window.clearTimeout(moveSettleTimer);
    moveSettleTimer = window.setTimeout(() => {
      moveSettleTimer = null;
      mapElement.classList.remove('is-map-moving');
      if (document.body) document.body.classList.remove('is-map-interacting');
    }, 140);
  }

  map.on('movestart zoomstart', enterMapMotion);
  map.on('moveend zoomend', exitMapMotion);

  // Custom marker pin factory with optional open beacon pulse
  function createMarkerIcon(isOpen) {
    const pinColor = isOpen ? 'var(--map-pin-fill)' : 'var(--map-pin-muted-fill)';
    const dotColor = isOpen ? 'var(--map-pin-dot)' : 'var(--map-pin-muted-dot)';
    const pulseRing = isOpen ? '<span class="map-pin-pulse" aria-hidden="true"></span>' : '';
    const svgIcon = `
      ${pulseRing}
      <svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 0C7.16344 0 0 7.16344 0 16C0 26.5 16 42 16 42C16 42 32 26.5 32 16C32 7.16344 24.8366 0 16 0Z" fill="${pinColor}"/>
        <circle cx="16" cy="15" r="7" fill="var(--map-pin-ring)"/>
        <circle cx="16" cy="15" r="4" fill="${dotColor}"/>
      </svg>
    `;

    return L.divIcon({
      html: svgIcon,
      className: 'custom-map-pin',
      iconSize: [32, 42],
      iconAnchor: [16, 42],
      popupAnchor: [0, -38]
    });
  }

  const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /**
   * Mã hóa dữ liệu để chèn an toàn vào văn bản và thuộc tính HTML của popup.
   * @param {unknown} value
   * @returns {string}
   */
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => htmlEntities[char]);
  }

  // Tạo popup từ dữ liệu xưởng, không chèn trực tiếp HTML nhận từ máy chủ.
  function buildPopupContent(ws) {
    const statusText = ws.is_open ? 'Đang mở cửa đón khách' : 'Tạm đóng cửa tham quan';
    const statusClass = ws.is_open ? 'status-open' : 'status-closed';
    const coverImage = ws.cover_image;
    const imgSrc = typeof coverImage === 'string'
      && /^(?:\/(?!\/)|https:\/\/)/i.test(coverImage)
      && !/[\\\p{Cc}]/u.test(coverImage)
      ? coverImage
      : '/images/heritage/pottery-kiln.webp';
    const workshopName = escapeHtml(ws.workshop_name);

    return `
      <div class="map-popup-card">
        <div class="map-popup-media">
          <img src="${escapeHtml(imgSrc)}" alt="${workshopName}" class="map-popup-img" loading="lazy" decoding="async">
          <span class="popup-status-badge ${statusClass}">${statusText}</span>
        </div>
        <div class="map-popup-body">
          <div class="map-popup-artisan">Nghệ nhân: ${escapeHtml(String(ws.artisan_name || '').replace(/^Nghệ nhân\s+/i, ''))}</div>
          <h4 class="map-popup-title">${workshopName}</h4>
          ${ws.address ? `<p class="map-popup-address">${escapeHtml(ws.address)}</p>` : ''}
          ${ws.visiting_hours ? `<p class="map-popup-hours">Giờ mở cửa: ${escapeHtml(ws.visiting_hours)}</p>` : ''}
          <div class="map-popup-footer">
            <a href="/workshops/${encodeURIComponent(ws.slug ?? '')}" class="btn btn-primary btn-xs">Xem hồ sơ xưởng</a>
          </div>
        </div>
      </div>
    `;
  }

  // Floating map spotlight drawer helpers
  const spotlightCard = document.getElementById('map-spotlight-card');
  const spotlightClose = document.getElementById('map-spotlight-close');
  const spotlightImg = document.getElementById('map-spotlight-img');
  const spotlightStatus = document.getElementById('map-spotlight-status');
  const spotlightArtisan = document.getElementById('map-spotlight-artisan');
  const spotlightTitle = document.getElementById('map-spotlight-title');
  const spotlightAddress = document.getElementById('map-spotlight-address');
  const spotlightHours = document.getElementById('map-spotlight-hours');
  const spotlightStory = document.getElementById('map-spotlight-story');
  const spotlightLink = document.getElementById('map-spotlight-link');
  const spotlightCatalog = document.getElementById('map-spotlight-catalog');
  const workshopBySlug = new Map(workshops.map((w) => [w.slug, w]));

  function safeCover(url) {
    return typeof url === 'string' && /^(?:\/(?!\/)|https:\/\/)/i.test(url) && !/[\\\p{Cc}]/u.test(url)
      ? url
      : '/images/heritage/pottery-kiln.webp';
  }

  let spotlightCloseTimer = null;

  function closeSpotlight() {
    if (!spotlightCard || spotlightCard.hidden) return;
    if (spotlightCloseTimer !== null) {
      window.clearTimeout(spotlightCloseTimer);
    }
    spotlightCard.classList.remove('is-visible');
    spotlightCloseTimer = window.setTimeout(() => {
      spotlightCloseTimer = null;
      spotlightCard.hidden = true;
    }, 260);
  }

  function showSpotlight(ws) {
    if (!spotlightCard || !ws) return;
    if (spotlightCloseTimer !== null) {
      window.clearTimeout(spotlightCloseTimer);
      spotlightCloseTimer = null;
    }
    const cleanArtisan = String(ws.artisan_name || '').replace(/^Nghệ nhân\s+/i, '');
    if (spotlightImg) {
      spotlightImg.src = safeCover(ws.cover_image);
      spotlightImg.alt = ws.workshop_name || '';
    }
    if (spotlightStatus) {
      spotlightStatus.textContent = ws.is_open ? 'Đang mở cửa' : 'Tạm đóng cửa';
      spotlightStatus.classList.toggle('status-open', Boolean(ws.is_open));
      spotlightStatus.classList.toggle('status-closed', !ws.is_open);
    }
    if (spotlightArtisan) spotlightArtisan.textContent = `Nghệ nhân: ${cleanArtisan}`;
    if (spotlightTitle) spotlightTitle.textContent = ws.workshop_name || '';
    if (spotlightAddress) spotlightAddress.textContent = ws.address || '';
    if (spotlightHours) spotlightHours.textContent = ws.visiting_hours ? `Giờ mở cửa: ${ws.visiting_hours}` : '';
    if (spotlightStory) {
      const story = String(ws.story || '');
      spotlightStory.textContent = story.length > 110 ? `${story.slice(0, 110)}...` : story;
    }
    const encodedSlug = encodeURIComponent(ws.slug || '');
    if (spotlightLink) spotlightLink.href = `/workshops/${encodedSlug}`;
    if (spotlightCatalog) spotlightCatalog.href = `/catalog?workshop=${encodedSlug}`;

    spotlightCard.hidden = false;
    spotlightCard.classList.remove('is-visible');
    requestAnimationFrame(() => spotlightCard.classList.add('is-visible'));
  }

  if (spotlightClose && spotlightCard) {
    spotlightClose.addEventListener('click', closeSpotlight);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !spotlightCard.hidden) {
        closeSpotlight();
      }
    });
  }

  // Add markers
  workshops.forEach((ws) => {
    if (ws.latitude && ws.longitude && !isNaN(ws.latitude) && !isNaN(ws.longitude)) {
      const lat = parseFloat(ws.latitude);
      const lng = parseFloat(ws.longitude);

      const marker = L.marker([lat, lng], {
        icon: createMarkerIcon(Boolean(ws.is_open))
      }).addTo(map);

      marker.bindPopup(buildPopupContent(ws), {
        maxWidth: 300,
        className: 'vcraft-leaflet-popup',
        autoPanPadding: [28, 28]
      });

      marker.on('click', () => {
        showSpotlight(ws);
        workshopItems.forEach((el) => {
          const isMatch = el.dataset.slug === ws.slug;
          el.classList.toggle('selected', isMatch);
        });
      });

      markersMap.set(ws.slug, marker);
      markersMap.set(String(ws.id), marker);
    }
  });


  // Sidebar item interaction with clean moveend popup synchronization
  const workshopItems = Array.from(document.querySelectorAll('.map-workshop-item'));
  let pendingPopupTimer = null;
  let pendingMoveEndHandler = null;

  function cancelPendingFocus() {
    if (pendingPopupTimer !== null) {
      window.clearTimeout(pendingPopupTimer);
      pendingPopupTimer = null;
    }
    if (pendingMoveEndHandler) {
      map.off('moveend', pendingMoveEndHandler);
      pendingMoveEndHandler = null;
    }
  }

  function focusMarkerSmoothly(lat, lng, marker) {
    cancelPendingFocus();
    map.closePopup();

    const targetLatLng = L.latLng(lat, lng);
    const openPopupOnce = () => {
      cancelPendingFocus();
      if (marker) marker.openPopup();
    };

    if (prefersReducedMotion) {
      map.setView(targetLatLng, 15, { animate: false });
      if (marker) marker.openPopup();
      return;
    }

    const currentZoom = map.getZoom();
    const targetPoint = map.latLngToContainerPoint(targetLatLng);
    const centerPoint = map.getSize().divideBy(2);
    const pixelDistance = targetPoint.distanceTo(centerPoint);

    pendingMoveEndHandler = openPopupOnce;
    map.once('moveend', pendingMoveEndHandler);

    if (currentZoom >= 14 && pixelDistance < 520) {
      if (pixelDistance < 12) {
        openPopupOnce();
        return;
      }
      map.panTo(targetLatLng, { animate: true, duration: 0.42 });
      pendingPopupTimer = window.setTimeout(openPopupOnce, 520);
    } else {
      map.flyTo(targetLatLng, 15, { duration: 0.68, easeLinearity: 0.25 });
      pendingPopupTimer = window.setTimeout(openPopupOnce, 820);
    }
  }

  workshopItems.forEach((item) => {
    function activate() {
      const slug = item.getAttribute('data-slug');
      const lat = parseFloat(item.getAttribute('data-lat'));
      const lng = parseFloat(item.getAttribute('data-lng'));

      if (!isNaN(lat) && !isNaN(lng)) {
        focusMarkerSmoothly(lat, lng, markersMap.get(slug));
      }

      if (workshopBySlug.has(slug)) {
        showSpotlight(workshopBySlug.get(slug));
      }

      workshopItems.forEach((el) => el.classList.remove('selected'));
      item.classList.add('selected');
    }

    item.addEventListener('click', activate);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });

  // Pre-indexed, rAF-batched search filter inside sidebar
  const searchInput = document.getElementById('map-search-input');
  if (searchInput) {
    const searchEntries = workshopItems.map((item) => {
      const nameAttr = item.getAttribute('data-name') || '';
      const catAttr = item.getAttribute('data-cat') || '';
      const addrEl = item.querySelector('.item-address');
      const addrText = addrEl ? addrEl.textContent : '';
      return {
        item,
        text: `${nameAttr} ${catAttr} ${addrText}`.toLowerCase()
      };
    });

    const listContainer = document.querySelector('.map-workshops-list');
    let emptySearchEl = document.getElementById('map-search-empty');
    if (!emptySearchEl && listContainer) {
      emptySearchEl = document.createElement('div');
      emptySearchEl.id = 'map-search-empty';
      emptySearchEl.className = 'empty-state p-3';
      emptySearchEl.hidden = true;
      emptySearchEl.setAttribute('role', 'status');
      const msg = document.createElement('p');
      msg.textContent = 'Không tìm thấy xưởng thủ công phù hợp với từ khóa.';
      emptySearchEl.appendChild(msg);
      listContainer.appendChild(emptySearchEl);
    }

    let filterRafId = null;
    searchInput.addEventListener('input', function(e) {
      const query = e.target.value.toLowerCase().trim();
      if (filterRafId !== null) window.cancelAnimationFrame(filterRafId);
      filterRafId = window.requestAnimationFrame(() => {
        filterRafId = null;
        let visibleCount = 0;
        for (let i = 0; i < searchEntries.length; i++) {
          const entry = searchEntries[i];
          const shouldHide = query !== '' && !entry.text.includes(query);
          entry.item.hidden = shouldHide;
          if (!shouldHide) visibleCount += 1;
        }
        if (emptySearchEl) {
          emptySearchEl.hidden = !(query !== '' && visibleCount === 0);
        }
      });
    });
  }

  // Check URL hash (e.g. #workshop-gom-su-bat-trang) and keep in sync on hash navigation
  function activateWorkshopFromHash() {
    if (!window.location.hash) return;
    let rawSlug = window.location.hash.replace(/^#(?:workshop-)?/, '');
    try {
      rawSlug = decodeURIComponent(rawSlug);
    } catch (_) {
      // Ignore malformed URI sequences in hash
    }
    if (!rawSlug || !markersMap.has(rawSlug)) return;

    const item = workshopItems.find((el) => el.getAttribute('data-slug') === rawSlug);
    if (item) {
      item.click();
      if (typeof item.scrollIntoView === 'function') {
        item.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    }
  }

  activateWorkshopFromHash();
  window.addEventListener('hashchange', activateWorkshopFromHash);

  let resizeRafId = null;
  function scheduleInvalidateSize() {
    if (resizeRafId !== null) return;
    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = null;
      map.invalidateSize({ pan: false });
    });
  }

  if (typeof window.ResizeObserver === 'function') {
    const ro = new window.ResizeObserver(scheduleInvalidateSize);
    ro.observe(mapElement);
  } else {
    window.addEventListener('resize', scheduleInvalidateSize, { passive: true });
  }
  setTimeout(scheduleInvalidateSize, 250);
})();
