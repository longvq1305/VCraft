/**
 * Điều khiển trình xem mô hình 3D (<model-viewer>) trên trang chi tiết tác phẩm.
 * Chỉ nạp tệp GLB khi người dùng bấm nút "Xem 3D", kiểm tra hỗ trợ WebGL
 * và tôn trọng tùy chọn giảm chuyển động (prefers-reduced-motion).
 */
(function() {
  'use strict';

  /**
   * Kiểm tra trình duyệt có hỗ trợ WebGL để dựng mô hình 3D hay không.
   * @returns {boolean} True nếu khởi tạo được ngữ cảnh WebGL/WebGL2.
   */
  function supportsWebGL() {
    try {
      const canvas = document.createElement('canvas');
      if (!window.WebGLRenderingContext) {
        return false;
      }
      return Boolean(
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')
      );
    } catch (_err) {
      return false;
    }
  }

  /**
   * Khởi tạo tương tác chuyển đổi giữa ảnh tác phẩm và mô hình 3D.
   */
  function initProductModelViewer() {
    const view3dBtn = document.getElementById('view-3d-btn');
    const overlay3dBtn = document.getElementById('view-3d-overlay-btn');
    const modelWrap = document.getElementById('product-model-wrap');
    const viewer = document.getElementById('product-model-viewer');
    const mainImg = document.getElementById('main-product-image');
    const exitBtn = document.getElementById('exit-3d-btn');
    const errorEl = document.getElementById('product-model-error');
    const loupeEl = document.getElementById('product-loupe');
    const thumbsStrip = document.querySelector('.thumbs-strip');

    if (!view3dBtn || !modelWrap || !viewer || !mainImg) {
      return;
    }

    // Ẩn các nút 3D nếu trình duyệt không hỗ trợ WebGL và giữ nguyên ảnh tĩnh
    if (!supportsWebGL()) {
      view3dBtn.hidden = true;
      if (overlay3dBtn) {
        overlay3dBtn.hidden = true;
      }
      if (thumbsStrip && thumbsStrip.querySelectorAll('.thumb-btn[data-img-src]').length <= 1) {
        thumbsStrip.hidden = true;
      }
      return;
    }

    const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let hasLoadError = false;

    /**
     * Đồng bộ thuộc tính auto-rotate theo prefers-reduced-motion.
     */
    function syncAutoRotate() {
      if (motionQuery && motionQuery.matches) {
        viewer.removeAttribute('auto-rotate');
      } else {
        viewer.setAttribute('auto-rotate', '');
      }
    }

    /**
     * Ẩn thông báo lỗi tải mô hình nếu đang hiển thị.
     */
    function clearError() {
      if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
      }
    }

    /**
     * Hiện thông báo lỗi tải mô hình. Bỏ hidden trước khi gán nội dung để vùng role="alert" được đọc.
     */
    function showError() {
      hasLoadError = true;
      if (errorEl) {
        errorEl.hidden = false;
        errorEl.textContent = 'Không thể tải mô hình 3D. Vui lòng thử lại hoặc bấm "Xem ảnh".';
      }
    }

    /**
     * Kích hoạt chế độ xem 3D và chỉ gắn src GLB tại thời điểm bấm nút.
     */
    function activate3D() {
      const modelSrc = view3dBtn.getAttribute('data-model-src');
      if (!modelSrc) {
        return;
      }

      clearError();
      syncAutoRotate();

      mainImg.hidden = true;
      modelWrap.hidden = false;
      if (overlay3dBtn) {
        overlay3dBtn.hidden = true;
      }
      if (loupeEl) {
        loupeEl.classList.remove('is-active');
      }
      if (thumbsStrip) {
        thumbsStrip.querySelectorAll('.thumb-btn').forEach(function(btn) {
          btn.classList.remove('active');
        });
      }
      view3dBtn.classList.add('active');
      view3dBtn.setAttribute('aria-pressed', 'true');

      if (hasLoadError) {
        viewer.removeAttribute('src');
        hasLoadError = false;
      }
      if (viewer.getAttribute('src') !== modelSrc) {
        viewer.setAttribute('src', modelSrc);
      }

      // Script model-viewer bị chặn/lỗi mạng thì phần tử không được nâng cấp và không phát sự kiện error.
      if (window.customElements && !window.customElements.get('model-viewer')) {
        const timer = setTimeout(showError, 10000);
        window.customElements.whenDefined('model-viewer').then(function() {
          clearTimeout(timer);
        });
      }
    }

    /**
     * Quay lại chế độ xem ảnh tĩnh và đồng bộ nút ảnh đang chọn.
     */
    function deactivate3D() {
      modelWrap.hidden = true;
      mainImg.hidden = false;
      if (loupeEl) {
        loupeEl.classList.remove('is-active');
      }
      if (overlay3dBtn) {
        overlay3dBtn.hidden = false;
      }

      view3dBtn.classList.remove('active');
      view3dBtn.setAttribute('aria-pressed', 'false');
      if (thumbsStrip) {
        const imgButtons = thumbsStrip.querySelectorAll('.thumb-btn[data-img-src]');
        const currentImgSrc = mainImg.getAttribute('src');
        let matched = false;

        imgButtons.forEach(function(btn) {
          const isMatch = btn.getAttribute('data-img-src') === currentImgSrc;
          btn.classList.toggle('active', isMatch);
          if (isMatch) {
            matched = true;
          }
        });

        if (!matched && imgButtons.length > 0) {
          imgButtons[0].classList.add('active');
        }
      }
    }

    view3dBtn.addEventListener('click', activate3D);

    if (overlay3dBtn) {
      overlay3dBtn.addEventListener('click', function() {
        view3dBtn.click();
      });
    }

    if (thumbsStrip) {
      thumbsStrip.addEventListener('click', function(event) {
        const imgThumb = event.target && event.target.closest
          ? event.target.closest('.thumb-btn[data-img-src]')
          : null;
        if (!imgThumb) {
          return;
        }
        if (overlay3dBtn) {
          overlay3dBtn.hidden = false;
        }
        if (loupeEl) {
          loupeEl.classList.remove('is-active');
        }
      });
    }

    if (exitBtn) {
      exitBtn.addEventListener('click', function() {
        deactivate3D();
        view3dBtn.focus();
      });
    }

    viewer.addEventListener('load', function() {
      hasLoadError = false;
      clearError();
    });

    viewer.addEventListener('error', showError);

    if (motionQuery) {
      if (typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', syncAutoRotate);
      } else if (typeof motionQuery.addListener === 'function') {
        motionQuery.addListener(syncAutoRotate);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProductModelViewer);
  } else {
    initProductModelViewer();
  }
})();
