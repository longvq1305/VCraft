/** Thăm dò trạng thái dựng 3D và điều khiển tự xoay mô hình xem trước. */
(function() {
  'use strict';

  const POLL_INTERVAL_MS = 5000;
  const TERMINAL_STATUSES = new Set(['succeeded', 'failed', 'cancelled']);
  const ACTIVE_STATUSES = new Set(['queued', 'processing']);

  const STAGE_LABELS = {
    prepare: 'Chuẩn bị ảnh',
    start: 'Khởi động AI',
    segment: 'Tách nền & phân tích ảnh',
    structure: 'Dựng khối',
    shape: 'Tạo hình chi tiết',
    mesh: 'Tối ưu lưới',
    texture: 'Tạo màu & dán texture',
    postprocess: 'Hoàn thiện'
  };

  const STATUS_BADGE_CLASSES = {
    queued: 'badge-pending',
    processing: 'badge-production',
    succeeded: 'badge-success',
    failed: 'badge-rejected',
    cancelled: 'badge-draft'
  };

  const ALL_BADGE_CLASSES = Object.values(STATUS_BADGE_CLASSES).concat(['badge-default']);

  /**
   * Tạo nhãn trạng thái tiếng Việt từ dữ liệu job.
   * @param {Object} scan - Dữ liệu trạng thái scan từ API.
   * @returns {string} Nhãn trạng thái hiển thị cho nghệ nhân.
   */
  function formatStatusLabel(scan) {
    const status = scan && scan.status ? String(scan.status) : '';
    if (status === 'queued') {
      const qPos = scan.queuePosition;
      if (qPos !== null && qPos !== undefined && qPos !== '' && Number.isFinite(Number(qPos))) {
        return 'Đang chờ — thứ ' + (Number(qPos) + 1) + ' trong hàng đợi';
      }
      return 'Đang chờ';
    }
    if (status === 'processing') {
      return 'Đang xử lý';
    }
    if (status === 'succeeded') {
      return 'Hoàn tất';
    }
    if (status === 'failed') {
      return 'Thất bại';
    }
    if (status === 'cancelled') {
      return 'Đã hủy';
    }
    return status;
  }

  /**
   * Định dạng mốc thời gian ISO/SQLite sang tiếng Việt.
   * @param {string} value - Chuỗi thời gian từ API.
   * @returns {string} Chuỗi đã định dạng.
   */
  function formatTimeVi(value) {
    if (!value) {
      return '';
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }
    return parsed.toLocaleString('vi-VN');
  }

  /**
   * Cập nhật một mục thông tin phụ trong vùng metadata của trạng thái scan.
   * @param {HTMLElement} metaEl - Phần tử chứa danh sách metadata.
   * @param {string} selector - Selector nhận diện phần tử con.
   * @param {string} dataAttr - Tên thuộc tính data-* khi cần tạo mới.
   * @param {string} prefixText - Tiền tố mô tả (ví dụ "Số ảnh: ").
   * @param {string} valueText - Giá trị hiển thị.
   * @param {boolean} useTimeTag - True nếu bọc giá trị trong thẻ `<time>`.
   * @param {string} [isoValue] - Giá trị datetime cho thẻ `<time>`.
   */
  function upsertMetaItem(metaEl, selector, dataAttr, prefixText, valueText, useTimeTag, isoValue, prepend) {
    if (!metaEl) {
      return;
    }
    let item = metaEl.querySelector(selector);
    if (!item) {
      item = document.createElement('span');
      item.className = 'scan-status__meta-item';
      item.setAttribute(dataAttr, '');
      if (prepend && metaEl.firstChild) {
        metaEl.insertBefore(item, metaEl.firstChild);
      } else {
        metaEl.appendChild(item);
      }
    }
    item.textContent = prefixText;
    const valNode = document.createElement(useTimeTag ? 'time' : 'strong');
    if (useTimeTag && isoValue) {
      valNode.setAttribute('datetime', isoValue);
    }
    valNode.textContent = valueText;
    item.appendChild(valNode);
  }

  /**
   * Cập nhật giao diện `#scan-status` theo dữ liệu mới nhận từ API.
   * @param {HTMLElement} statusRoot - Phần tử `#scan-status`.
   * @param {Object} scan - Dữ liệu scan từ `latest.json`.
   */
  function renderScanProgress(statusRoot, scan) {
    const status = String(scan.status || '');
    const sourceKind = scan.sourceKind === 'photos' ? 'photos' : 'video';
    statusRoot.setAttribute('data-status', status);
    statusRoot.setAttribute('data-source-kind', sourceKind);

    const badgeEl = statusRoot.querySelector('[data-scan-status-badge]');
    if (badgeEl) {
      const nextBadgeText = formatStatusLabel(scan);
      if (badgeEl.textContent !== nextBadgeText) {
        badgeEl.textContent = nextBadgeText;
      }
      ALL_BADGE_CLASSES.forEach(function(cls) {
        badgeEl.classList.remove(cls);
      });
      badgeEl.classList.add(STATUS_BADGE_CLASSES[status] || 'badge-default');
    }

    const stageEl = statusRoot.querySelector('[data-scan-stage]');
    const stageKey = scan.stage ? String(scan.stage) : '';
    const stageLabel = Object.hasOwn(STAGE_LABELS, stageKey) ? STAGE_LABELS[stageKey] : stageKey;
    if (stageEl) {
      const prevStageLabel = stageEl.getAttribute('data-stage-label') || '';
      if (stageLabel) {
        if (stageEl.hidden || prevStageLabel !== stageLabel) {
          stageEl.hidden = false;
          stageEl.setAttribute('data-stage-label', stageLabel);
          stageEl.textContent = 'Giai đoạn: ';
          const strong = document.createElement('strong');
          strong.textContent = stageLabel;
          stageEl.appendChild(strong);
        }
      } else if (!stageEl.hidden || prevStageLabel !== '') {
        stageEl.hidden = true;
        stageEl.removeAttribute('data-stage-label');
        stageEl.textContent = '';
      }
    }

    const rawProgress = scan.progress != null ? Number(scan.progress) : 0;
    const clampedProgress = Number.isFinite(rawProgress)
      ? Math.max(0, Math.min(100, Math.round(rawProgress)))
      : 0;

    const progressEl = document.getElementById('scan-progress');
    if (progressEl) {
      progressEl.value = clampedProgress;
      progressEl.textContent = clampedProgress + '%';
    }

    const progressTextEl = statusRoot.querySelector('[data-scan-progress-text]');
    if (progressTextEl) {
      progressTextEl.textContent = clampedProgress + '%';
    }

    const metaEl = statusRoot.querySelector('[data-scan-meta]');
    if (metaEl) {
      const sourceText = sourceKind === 'photos' ? 'ảnh chụp' : 'video';
      upsertMetaItem(metaEl, '[data-scan-source]', 'data-scan-source', 'Nguồn: ', sourceText, false, '', true);

      if (scan.frameCount != null && sourceKind === 'photos') {
        upsertMetaItem(metaEl, '[data-scan-frames]', 'data-scan-frames', 'Số ảnh: ', String(scan.frameCount), false);
      }
      if (scan.startedAt) {
        upsertMetaItem(metaEl, '[data-scan-started]', 'data-scan-started', 'Bắt đầu: ', formatTimeVi(scan.startedAt), true, String(scan.startedAt));
      }
    }
    if (TERMINAL_STATUSES.has(status)) {
      const cancelForm = statusRoot.querySelector('.scan-cancel-form');
      if (cancelForm && cancelForm.parentNode) {
        cancelForm.parentNode.removeChild(cancelForm);
      }
      if (scan.errorMessage) {
        let errBox = statusRoot.querySelector('[data-scan-error]');
        if (!errBox) {
          errBox = document.createElement('div');
          errBox.className = 'alert alert-danger scan-status__error';
          errBox.setAttribute('role', 'alert');
          errBox.setAttribute('data-scan-error', '');
          const icon = document.createElement('span');
          icon.className = 'alert-icon';
          icon.setAttribute('aria-hidden', 'true');
          icon.textContent = '!';
          const text = document.createElement('span');
          text.className = 'alert-text';
          errBox.appendChild(icon);
          errBox.appendChild(text);
          statusRoot.appendChild(errBox);
        }
        const errText = errBox.querySelector('.alert-text');
        if (errText) {
          errText.textContent = String(scan.errorMessage);
        }
      }
    }
  }

  /**
   * Kiểm tra xem trên trang có biểu mẫu nào đang có dữ liệu chưa lưu (dirty) hay không,
   * nhằm tránh tải lại trang làm mất nội dung nghệ nhân đang nhập.
   * @returns {boolean} True nếu có ít nhất một trường đã thay đổi so với giá trị ban đầu.
   */
  function hasDirtyForm() {
    const forms = document.querySelectorAll('form');
    for (let i = 0; i < forms.length; i += 1) {
      const elements = forms[i].elements;
      for (let j = 0; j < elements.length; j += 1) {
        const el = elements[j];
        if (!el || el.disabled) {
          continue;
        }
        const tag = el.tagName ? el.tagName.toLowerCase() : '';
        if (tag === 'input') {
          const type = (el.type || 'text').toLowerCase();
          if (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset') {
            continue;
          }
          if (type === 'checkbox' || type === 'radio') {
            if (el.checked !== el.defaultChecked) {
              return true;
            }
          } else if (type === 'file') {
            if (el.files && el.files.length > 0) {
              return true;
            }
          } else if (el.value !== el.defaultValue) {
            return true;
          }
        } else if (tag === 'textarea') {
          if (el.value !== el.defaultValue) {
            return true;
          }
        } else if (tag === 'select') {
          for (let k = 0; k < el.options.length; k += 1) {
            if (el.options[k].selected !== el.options[k].defaultSelected) {
              return true;
            }
          }
        }
      }
    }
    return false;
  }

  /**
   * Hiển thị thông báo kết thúc kèm nút tải lại thay vì reload ngay khi trang đang có form chưa lưu.
   * @param {HTMLElement} statusRoot - Phần tử `#scan-status`.
   * @param {string} terminalStatus - Trạng thái kết thúc ('succeeded' | 'failed' | 'cancelled').
   */
  function showTerminalReloadNotice(statusRoot, terminalStatus) {
    let notice = statusRoot.querySelector('[data-scan-complete-notice]');
    if (!notice) {
      notice = document.createElement('div');
      notice.className = 'scan-status__complete-notice';
      notice.setAttribute('data-scan-complete-notice', '');
      notice.setAttribute('role', 'status');
      statusRoot.appendChild(notice);
    }
    notice.textContent = '';

    const message = document.createElement('span');
    message.className = 'scan-status__complete-text';
    if (terminalStatus === 'succeeded') {
      message.textContent = 'Mô hình 3D đã dựng xong. Bạn đang có chỉnh sửa chưa lưu nên trang chưa tự tải lại.';
    } else if (terminalStatus === 'failed') {
      message.textContent = 'Lượt dựng 3D đã kết thúc với lỗi. Tải lại trang để cập nhật giao diện.';
    } else {
      message.textContent = 'Lượt dựng 3D đã bị hủy. Tải lại trang để cập nhật giao diện.';
    }

    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'btn btn-sm btn-primary';
    reloadBtn.textContent = 'Tải lại để xem';
    reloadBtn.addEventListener('click', function() {
      window.location.reload();
    });

    notice.appendChild(message);
    notice.appendChild(reloadBtn);
  }

  /**
   * Khởi tạo vòng lặp thăm dò trạng thái dựng 3D mỗi 5 giây khi job đang chờ hoặc xử lý.
   */
  function initStatusPolling() {
    const statusRoot = document.getElementById('scan-status');
    if (!statusRoot) {
      return;
    }

    const statusUrl = statusRoot.getAttribute('data-status-url');
    let currentStatus = statusRoot.getAttribute('data-status') || '';
    if (!statusUrl || !ACTIVE_STATUSES.has(currentStatus)) {
      return;
    }

    let timerId = null;
    let inFlight = false;
    let stoppedPermanently = false;

    /**
     * Hủy bộ hẹn giờ thăm dò hiện tại nếu có.
     */
    function clearPollTimer() {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    }

    /**
     * Dừng hẳn việc thăm dò trong phiên trang hiện tại.
     */
    function stopPollingPermanently() {
      stoppedPermanently = true;
      clearPollTimer();
    }

    /**
     * Lên lịch lần thăm dò kế tiếp sau 5 giây nếu tab đang hiển thị và job còn hoạt động.
     */
    function scheduleNextPoll() {
      clearPollTimer();
      if (stoppedPermanently || document.hidden || !ACTIVE_STATUSES.has(currentStatus)) {
        return;
      }
      timerId = window.setTimeout(pollOnce, POLL_INTERVAL_MS);
    }

    /**
     * Thực hiện một yêu cầu GET lấy trạng thái mới nhất của job dựng 3D.
     */
    async function pollOnce() {
      if (stoppedPermanently || inFlight || document.hidden || !ACTIVE_STATUSES.has(currentStatus)) {
        return;
      }

      inFlight = true;
      try {
        const response = await window.fetch(statusUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'manual'
        });

        if (
          response.type === 'opaqueredirect' ||
          response.redirected ||
          response.status === 401 ||
          response.status === 403 ||
          response.status === 404 ||
          (response.status >= 300 && response.status < 400)
        ) {
          stopPollingPermanently();
          return;
        }
        if (!response.ok) {
          // Lỗi máy chủ tạm thời (vd. đang khởi động lại): thử lại ở chu kỳ sau.
          scheduleNextPoll();
          return;
        }

        let payload;
        try {
          payload = await response.json();
        } catch (_parseErr) {
          stopPollingPermanently();
          return;
        }

        if (!payload || typeof payload !== 'object' || !Object.prototype.hasOwnProperty.call(payload, 'scan')) {
          stopPollingPermanently();
          return;
        }

        if (!payload.scan || typeof payload.scan !== 'object' || !payload.scan.status) {
          stopPollingPermanently();
          return;
        }

        const scan = payload.scan;
        const nextStatus = String(scan.status);

        if (TERMINAL_STATUSES.has(nextStatus)) {
          stopPollingPermanently();
          if (hasDirtyForm()) {
            currentStatus = nextStatus;
            renderScanProgress(statusRoot, scan);
            showTerminalReloadNotice(statusRoot, nextStatus);
          } else {
            window.location.reload();
          }
          return;
        }

        if (!ACTIVE_STATUSES.has(nextStatus)) {
          stopPollingPermanently();
          return;
        }

        currentStatus = nextStatus;
        renderScanProgress(statusRoot, scan);
        scheduleNextPoll();
      } catch (_networkErr) {
        // Lỗi mạng tạm thời: thử lại ở chu kỳ tiếp theo nếu tab vẫn hiển thị
        scheduleNextPoll();
      } finally {
        inFlight = false;
      }
    }

    document.addEventListener('visibilitychange', function() {
      if (stoppedPermanently) {
        return;
      }
      if (document.hidden) {
        clearPollTimer();
      } else if (ACTIVE_STATUSES.has(currentStatus)) {
        pollOnce();
      }
    });

    scheduleNextPoll();
  }

  /**
   * Đồng bộ tự động xoay cho trình xem trước 3D trên trang chỉnh sửa theo prefers-reduced-motion.
   */
  function initEditPreviewAutoRotate() {
    const viewer = document.getElementById('edit-model-viewer');
    if (!viewer) {
      return;
    }
    const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function syncAutoRotate() {
      if (motionQuery && motionQuery.matches) {
        viewer.removeAttribute('auto-rotate');
      } else {
        viewer.setAttribute('auto-rotate', '');
      }
    }
    syncAutoRotate();
    if (motionQuery) {
      if (typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', syncAutoRotate);
      } else if (typeof motionQuery.addListener === 'function') {
        motionQuery.addListener(syncAutoRotate);
      }
    }
  }

  function initScanStatus() {
    initStatusPolling();
    initEditPreviewAutoRotate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScanStatus);
  } else {
    initScanStatus();
  }
})();
