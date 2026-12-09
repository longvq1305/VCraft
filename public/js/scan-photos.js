(function() {
  'use strict';

  const PHOTO_TYPES = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp'
  };
  const FRONT_REQUIRED = 'Vui lòng chọn ảnh mặt trước của tác phẩm.';
  const FRAME_STEP = 1 / 30;

  function showError(alert, message = '') {
    alert.hidden = !message;
    alert.textContent = message;
  }

  function assignFile(input, file) {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
  }

  function canAssignFiles() {
    const input = document.createElement('input');
    input.type = 'file';
    try {
      assignFile(input, new File([], 'test.jpg'));
      return input.files.length === 1;
    } catch {
      return false;
    }
  }

  function relocateFlashToModel3D() {
    if (window.location.hash !== '#model-3d') return;
    const body = document.querySelector('#model-3d > .card-body');
    const flash = document.querySelector('.flash-messages');
    if (body && flash && !body.contains(flash)) {
      flash.classList.add('flash-messages--in-section');
      body.prepend(flash);
    }
  }

  function initStudioTabs(onLeavePhotos) {
    const root = document.getElementById('model-3d-tabs');
    if (!root) return;
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    const storageKey = 'vcraft:model3d-tab:' + root.dataset.productId;
    let initialIndex = 0;
    try {
      const savedTab = window.sessionStorage.getItem(storageKey);
      initialIndex = Math.max(0, tabs.findIndex(tab => tab.dataset.tabTarget === savedTab));
    } catch {
      // Tab ảnh chụp là mặc định nếu trình duyệt chặn sessionStorage.
    }

    function activate(index, focus = false, remember = true) {
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.classList.toggle('is-active', selected);
        panels[i].hidden = !selected;
      });
      if (index !== 0) onLeavePhotos?.();
      if (remember) {
        try {
          window.sessionStorage.setItem(storageKey, tabs[index].dataset.tabTarget);
        } catch {
          // Đổi tab vẫn hoạt động khi không lưu được lựa chọn.
        }
      }
      if (focus) tabs[index].focus();
    }

    root.classList.add('is-enhanced');
    activate(initialIndex, false, false);
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index));
      tab.addEventListener('keydown', event => {
        let next;
        switch (event.key) {
          case 'ArrowRight': next = (index + 1) % tabs.length; break;
          case 'ArrowLeft': next = (index - 1 + tabs.length) % tabs.length; break;
          case 'Home': next = 0; break;
          case 'End': next = tabs.length - 1; break;
          default: return;
        }
        event.preventDefault();
        activate(next, true);
      });
    });
  }

  function initFramePicker(root, setPhoto, setCapturing) {
    const open = root.querySelector('[data-scan-frame-open]');
    const close = root.querySelector('[data-scan-frame-close]');
    const picker = root.querySelector('[data-scan-frame-file]');
    const panel = document.getElementById(open.getAttribute('aria-controls'));
    const video = root.querySelector('[data-scan-frame-video]');
    const feedback = root.querySelector('[data-scan-frame-feedback]');
    const error = root.querySelector('[data-scan-frame-error]');
    const steps = root.querySelectorAll('[data-scan-frame-step]');
    const captures = root.querySelectorAll('[data-scan-frame-view]');
    let url = '';
    let capturing = false;

    function hasVideo() {
      return Boolean(url && !video.error && video.videoWidth && video.videoHeight && Number.isFinite(video.duration));
    }

    function canCapture() {
      return hasVideo() && video.readyState >= 2 && !video.seeking && !capturing;
    }

    function syncControls() {
      const loaded = hasVideo();
      const ready = canCapture();
      steps.forEach(button => { button.disabled = !loaded; });
      captures.forEach(button => {
        button.disabled = !loaded;
        button.setAttribute('aria-disabled', String(!ready));
      });
    }

    function updateCapturing(next) {
      capturing = next;
      setCapturing(next);
      syncControls();
    }

    function releaseVideo() {
      if (!url) return;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      url = '';
      video.hidden = true;
      updateCapturing(false);
    }

    function closeVideo() {
      releaseVideo();
      panel.hidden = true;
      open.setAttribute('aria-expanded', 'false');
      feedback.textContent = '';
      showError(error);
    }

    open.addEventListener('click', () => picker.click());
    close.addEventListener('click', () => {
      closeVideo();
      open.focus();
    });
    picker.addEventListener('change', () => {
      const file = picker.files[0];
      picker.value = '';
      if (!file) return;

      panel.hidden = false;
      open.setAttribute('aria-expanded', 'true');
      showError(error);
      if (!/\.(mp4|mov|webm)$/i.test(file.name) || !file.size) {
        showError(error, 'Vui lòng chọn video MP4, MOV hoặc WebM không trống.');
        return;
      }

      releaseVideo();
      url = URL.createObjectURL(file);
      feedback.textContent = 'Đang mở video…';
      video.hidden = false;
      video.src = url;
    });

    ['loadedmetadata', 'loadeddata', 'canplay', 'seeking', 'seeked'].forEach(event => {
      video.addEventListener(event, syncControls);
    });
    video.addEventListener('loadeddata', () => { feedback.textContent = ''; });
    video.addEventListener('error', () => {
      if (!url || !video.error) return;
      releaseVideo();
      feedback.textContent = '';
      showError(error, 'Không mở được video này. Hãy thử video dùng định dạng mà trình duyệt hỗ trợ, chẳng hạn MP4 (H.264) hoặc WebM.');
    });

    steps.forEach(button => {
      button.addEventListener('click', () => {
        video.pause();
        const step = Number(button.dataset.scanFrameStep) * FRAME_STEP;
        video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + step));
        syncControls();
      });
    });

    captures.forEach(button => {
      button.addEventListener('click', () => {
        if (!canCapture()) return;
        video.pause();
        showError(error);
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        if (!context) {
          showError(error, 'Trình duyệt không thể tạo ảnh từ video này.');
          return;
        }
        const sourceUrl = url;
        const key = button.dataset.scanFrameView;
        updateCapturing(true);
        feedback.textContent = 'Đang lấy khung hình…';
        context.drawImage(video, 0, 0);
        canvas.toBlob(blob => {
          if (sourceUrl !== url) return;
          updateCapturing(false);
          feedback.textContent = '';
          if (!blob || blob.type !== 'image/jpeg') {
            showError(error, 'Không thể tạo ảnh JPG từ khung hình này.');
            return;
          }
          const message = setPhoto(key, new File([blob], key + '.jpg', { type: blob.type }));
          if (message) {
            showError(error, message);
          } else {
            feedback.textContent = 'Đã dùng khung hình cho góc: ' + button.textContent.trim() + '.';
          }
        }, 'image/jpeg', 0.95);
      });
    });

    root.hidden = false;
    return closeVideo;
  }

  function initPhotoScanForm() {
    const form = document.getElementById('scan-photos-form');
    if (!form) return;
    const error = document.getElementById('scan-photos-error');
    const submit = document.getElementById('scan-photos-submit');
    const submitLabel = submit.textContent.trim();
    const maxMb = Number(form.dataset.maxPhotoMb);
    const maxBytes = maxMb * 1024 * 1024;
    const supportsFileAssignment = canAssignFiles();
    const views = new Map();
    let invalidInput;
    let capturing = false;
    let submitting = false;

    function showPhotoError(input, message) {
      invalidInput?.removeAttribute('aria-invalid');
      invalidInput = message ? input : null;
      invalidInput?.setAttribute('aria-invalid', 'true');
      showError(error, message);
    }

    function validatePhoto({ label, input }, file) {
      if (!file) return input.required ? FRONT_REQUIRED : '';
      const extension = /\.(jpe?g|png|webp)$/i.exec(file.name)?.[1].toLowerCase();
      const type = file.type.toLowerCase();
      const expected = PHOTO_TYPES[extension];
      if (!expected || (type && type !== expected && !(type === 'image/jpg' && expected === 'image/jpeg'))) {
        return label + ': Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.';
      }
      if (!file.size) return label + ': Tệp ảnh trống.';
      if (file.size > maxBytes) return label + ': Dung lượng ảnh không được vượt quá ' + maxMb + ' MB.';
      return '';
    }

    function setPhoto(key, file) {
      const view = views.get(key);
      const message = validatePhoto(view, file);
      if (message) return message;
      assignFile(view.input, file);
      view.render(file);
      if (invalidInput === view.input) showPhotoError();
      return '';
    }

    form.querySelectorAll('[data-scan-view]').forEach(slot => {
      const key = slot.dataset.scanView;
      const input = slot.querySelector('input');
      const dropzone = slot.querySelector('.scan-photos-dropzone');
      const prompt = slot.querySelector('[data-scan-photo-prompt]');
      const preview = slot.querySelector('[data-scan-photo-preview]');
      const filename = slot.querySelector('[data-scan-photo-filename]');
      const remove = slot.querySelector('[data-scan-photo-remove]');
      let previewUrl = '';

      function releasePreview() {
        if (!previewUrl) return;
        URL.revokeObjectURL(previewUrl);
        previewUrl = '';
        preview.removeAttribute('src');
      }

      function render(file) {
        releasePreview();
        if (file) {
          previewUrl = URL.createObjectURL(file);
          preview.src = previewUrl;
        }
        preview.hidden = !file;
        prompt.hidden = Boolean(file);
        remove.hidden = !file;
        filename.textContent = file ? file.name : '';
      }

      const view = { input, label: slot.querySelector('label').textContent.trim(), render, releasePreview };
      views.set(key, view);
      input.addEventListener('change', () => {
        const file = input.files[0];
        const message = file ? validatePhoto(view, file) : '';
        if (message) {
          input.value = '';
          render(null);
          showPhotoError(input, message);
        } else {
          render(file);
          if (invalidInput === input) showPhotoError();
        }
      });
      remove.addEventListener('click', () => {
        input.value = '';
        render(null);
        if (invalidInput === input) showPhotoError();
        input.focus();
      });
      if (input.required) {
        input.addEventListener('invalid', () => showPhotoError(input, FRONT_REQUIRED));
      }
      if (!supportsFileAssignment) return;

      prompt.textContent = 'Thả ảnh hoặc bấm để chọn';
      dropzone.addEventListener('dragover', event => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        dropzone.classList.add('is-dragover');
      });
      dropzone.addEventListener('dragleave', event => {
        if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove('is-dragover');
      });
      dropzone.addEventListener('drop', event => {
        event.preventDefault();
        dropzone.classList.remove('is-dragover');
        const files = event.dataTransfer.files;
        if (!files.length) return;
        const message = files.length === 1 ? setPhoto(key, files[0]) : view.label + ': Chỉ chọn một ảnh cho mỗi góc.';
        if (message) showPhotoError(input, message);
      });
    });

    function syncSubmit() {
      submit.disabled = capturing || submitting;
      submit.textContent = submitting ? 'Đang gửi ảnh…' : submitLabel;
    }

    form.addEventListener('submit', event => {
      if (capturing || submitting) {
        event.preventDefault();
        return;
      }
      for (const view of views.values()) {
        const message = validatePhoto(view, view.input.files[0]);
        if (message) {
          event.preventDefault();
          showPhotoError(view.input, message);
          view.input.focus();
          return;
        }
      }
      showPhotoError();
      submitting = true;
      syncSubmit();
    });

    const closeVideo = supportsFileAssignment && HTMLCanvasElement.prototype.toBlob
      ? initFramePicker(document.getElementById('scan-frame-picker'), setPhoto, value => {
        capturing = value;
        syncSubmit();
      })
      : null;
    window.addEventListener('pagehide', event => {
      closeVideo?.();
      if (!event.persisted) views.forEach(view => view.releasePreview());
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        submitting = false;
        syncSubmit();
      }
      views.forEach(view => view.render(view.input.files[0]));
    });
    return closeVideo;
  }

  const closeVideo = initPhotoScanForm();
  initStudioTabs(closeVideo);
  relocateFlashToModel3D();
})();
