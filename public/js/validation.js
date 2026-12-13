(function() {
  'use strict';

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const VN_PHONE_REGEX = /^(?:0|\+84)[1-9]\d{8,9}$/;
  const ALLOWED_IMAGE_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif'
  ]);
  const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
  const MAX_MODEL_SIZE_BYTES = 30 * 1024 * 1024;
  const MAX_GALLERY_FILES = 8;

  function todayInVietnam() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function addDaysToIsoDate(isoDate, days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
    const date = new Date(isoDate + 'T00:00:00Z');
    if (Number.isNaN(date.getTime())) return '';
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  function diffDaysIso(fromIso, toIso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) return null;
    const d1 = new Date(fromIso + 'T00:00:00Z');
    const d2 = new Date(toIso + 'T00:00:00Z');
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return null;
    return Math.round((d2.getTime() - d1.getTime()) / 86400000);
  }

  function toVietnameseSlug(text) {
    return String(text || '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function formatVnd(amount) {
    return Math.round(amount).toLocaleString('vi-VN') + ' \u20ab';
  }

  /* -----------------------------------------------------------------------
   * 1. Inline Field Error Helpers
   * ----------------------------------------------------------------------- */
  function getFieldContainer(field) {
    return (field.closest && field.closest('.form-group')) || field.parentNode;
  }

  function getFieldErrorId(field) {
    const rawKey = (field.id || field.name || 'field').replace(/[^a-zA-Z0-9_-]/g, '-');
    return 'field-error-' + rawKey;
  }

  function clearFieldError(field) {
    if (!field) return;
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
    const errId = getFieldErrorId(field);
    const describedBy = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(function(t) {
      return t && t !== errId;
    });
    if (describedBy.length > 0) {
      field.setAttribute('aria-describedby', describedBy.join(' '));
    } else {
      field.removeAttribute('aria-describedby');
    }
    if (typeof field.setCustomValidity === 'function') {
      field.setCustomValidity('');
    }
    const container = getFieldContainer(field);
    if (container) {
      const existing = container.querySelector('.field-error[data-for="' + (field.id || field.name || '') + '"]');
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
    }
  }

  function setFieldError(field, message) {
    if (!field) return;
    if (!message) {
      clearFieldError(field);
      return;
    }

    field.classList.add('is-invalid');
    field.setAttribute('aria-invalid', 'true');
    if (typeof field.setCustomValidity === 'function') {
      field.setCustomValidity(message);
    }

    const container = getFieldContainer(field);
    if (!container) return;

    const key = field.id || field.name || '';
    const errId = getFieldErrorId(field);
    let errorEl = container.querySelector('.field-error[data-for="' + key + '"]');
    if (!errorEl) {
      errorEl = document.createElement('div');
      errorEl.className = 'field-error';
      errorEl.id = errId;
      errorEl.setAttribute('data-for', key);
      errorEl.setAttribute('role', 'alert');
      if (field.nextSibling) {
        field.parentNode.insertBefore(errorEl, field.nextSibling);
      } else {
        field.parentNode.appendChild(errorEl);
      }
    }
    errorEl.textContent = message;

    const describedBy = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (describedBy.indexOf(errId) === -1) {
      describedBy.push(errId);
      field.setAttribute('aria-describedby', describedBy.join(' '));
    }
  }

  /* -----------------------------------------------------------------------
   * 2. File Upload Validator (Client-side)
   * ----------------------------------------------------------------------- */
  function isIgnoredFileInput(input) {
    if (!input || input.type !== 'file') return true;
    if (input.hasAttribute('data-scan-frame-file')) return true;
    if (input.form && input.form.id === 'scan-photos-form') return true;
    return false;
  }

  function validateFileInput(input) {
    if (isIgnoredFileInput(input)) return '';
    const files = Array.prototype.slice.call(input.files || []);

    if (input.id === 'model_file' || input.name === 'model_file') {
      if (input.hasAttribute('required') && files.length === 0) {
        return 'Vui l\u00f2ng ch\u1ecdn t\u1ec7p m\u00f4 h\u00ecnh 3D (.glb).';
      }
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!/\.glb$/i.test(f.name || '')) {
          return 'T\u1ec7p "' + f.name + '" kh\u00f4ng \u0111\u00fang \u0111\u1ecbnh d\u1ea1ng m\u00f4 h\u00ecnh 3D .glb.';
        }
        if (f.size > MAX_MODEL_SIZE_BYTES) {
          return 'T\u1ec7p "' + f.name + '" v\u01b0\u1ee3t qu\u00e1 dung l\u01b0\u1ee3ng t\u1ed1i \u0111a 30MB.';
        }
      }
      return '';
    }

    if (input.hasAttribute('required') && files.length === 0) {
      return 'Vui l\u00f2ng ch\u1ecdn t\u1ec7p h\u00ecnh \u1ea3nh b\u1eaft bu\u1ed9c.';
    }

    if (input.name === 'gallery_images') {
      const existingCount = document.querySelectorAll('.gallery-preview-item, .edit-gallery-card').length;
      if (files.length > MAX_GALLERY_FILES) {
        return 'Ch\u1ec9 \u0111\u01b0\u1ee3c t\u1ea3i l\u00ean t\u1ed1i \u0111a ' + MAX_GALLERY_FILES + ' \u1ea3nh m\u1ed7i l\u1ea7n.';
      }
      if (existingCount > 0 && existingCount + files.length > MAX_GALLERY_FILES) {
        return 'T\u1ed5ng s\u1ed1 \u1ea3nh th\u01b0 vi\u1ec7n kh\u00f4ng \u0111\u01b0\u1ee3c v\u01b0\u1ee3t qu\u00e1 ' + MAX_GALLERY_FILES + ' \u1ea3nh (hi\u1ec7n c\u00f3 ' + existingCount + ' \u1ea3nh).';
      }
    }

    const ALLOWED_IMAGE_EXT = /\.(?:jpe?g|png|webp|gif|avif)$/i;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const mimeOk = f.type ? ALLOWED_IMAGE_TYPES.has(f.type.toLowerCase()) : ALLOWED_IMAGE_EXT.test(f.name || '');
      if (!mimeOk) {
        return 'T\u1ec7p "' + f.name + '" kh\u00f4ng \u0111\u00fang \u0111\u1ecbnh d\u1ea1ng \u1ea3nh h\u1ee3p l\u1ec7 (JPEG, PNG, WebP, GIF, AVIF).';
      }
      if (f.size > MAX_FILE_SIZE_BYTES) {
        return 'T\u1ec7p "' + f.name + '" v\u01b0\u1ee3t qu\u00e1 dung l\u01b0\u1ee3ng t\u1ed1i \u0111a 10MB.';
      }
    }

    return '';
  }

  /* -----------------------------------------------------------------------
   * 3. Form Field Validation Rules
   * ----------------------------------------------------------------------- */
  function getFormPathname(form) {
    try {
      return new URL(form.getAttribute('action') || '', window.location.origin).pathname;
    } catch (_) {
      return form.getAttribute('action') || '';
    }
  }

  function isVietnamesePhoneValid(raw) {
    const cleaned = String(raw || '').trim().replace(/[\s.-]/g, '');
    return VN_PHONE_REGEX.test(cleaned);
  }

  function validateFieldInForm(form, field) {
    if (!field || field.disabled || field.type === 'hidden' || field.type === 'submit' || field.type === 'button') {
      return true;
    }

    if (field.type === 'file') {
      const fileErr = validateFileInput(field);
      setFieldError(field, fileErr);
      return !fileErr;
    }

    const actionPath = getFormPathname(form);
    const name = field.name;
    const raw = field.value != null ? String(field.value) : '';
    const val = raw.trim();
    let error = '';

    // 1. Login form
    if (actionPath === '/auth/login') {
      if (name === 'email') {
        if (!val) error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 email.';
        else if (!EMAIL_REGEX.test(val)) error = '\u0110\u1ecba ch\u1ec9 email kh\u00f4ng \u0111\u00fang \u0111\u1ecbnh d\u1ea1ng.';
      } else if (name === 'password') {
        if (!raw) error = 'Vui l\u00f2ng nh\u1eadp m\u1eadt kh\u1ea9u.';
      }
    }

    // 2. Register form
    else if (actionPath === '/auth/register') {
      const roleInput = form.querySelector('#roleInput');
      const isArtisan = roleInput && roleInput.value === 'artisan';

      if (name === 'fullName' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp h\u1ecd v\u00e0 t\u00ean.';
      } else if (name === 'email') {
        if (!val) error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 email.';
        else if (!EMAIL_REGEX.test(val)) error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 email h\u1ee3p l\u1ec7.';
      } else if (name === 'password') {
        if (!raw || raw.length < 6) error = 'M\u1eadt kh\u1ea9u ph\u1ea3i c\u00f3 \u0111\u1ed9 d\u00e0i \u00edt nh\u1ea5t 6 k\u00fd t\u1ef1.';
      } else if (name === 'confirmPassword') {
        const pwdField = form.querySelector('input[name="password"]');
        if (!raw) error = 'Vui l\u00f2ng x\u00e1c nh\u1eadn m\u1eadt kh\u1ea9u.';
        else if (pwdField && raw !== pwdField.value) error = 'M\u1eadt kh\u1ea9u x\u00e1c nh\u1eadn kh\u00f4ng kh\u1edbp.';
      } else if (isArtisan && name === 'workshopName' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp t\u00ean x\u01b0\u1edfng th\u1ee7 c\u00f4ng.';
      } else if (isArtisan && name === 'categories' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp nh\u00f3m ng\u00e0nh ngh\u1ec1 ch\u1ebf t\u00e1c.';
      } else if (isArtisan && name === 'address' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 l\u00e0ng ngh\u1ec1 / x\u01b0\u1edfng.';
      } else if (isArtisan && name === 'phone' && val && !isVietnamesePhoneValid(val)) {
        error = 'S\u1ed1 \u0111i\u1ec7n tho\u1ea1i kh\u00f4ng \u0111\u00fang \u0111\u1ecbnh d\u1ea1ng Vi\u1ec7t Nam (VD: 0912345678).';
      }
    }

    // 3. Quotes new / edit draft form
    else if (/^\/quotes(?:\/\d+)?$/.test(actionPath) && form.classList.contains('buong-scroll-form')) {
      if (name === 'title') {
        if (val.length < 3 || val.length > 200) error = 'Ti\u00eau \u0111\u1ec1 y\u00eau c\u1ea7u ph\u1ea3i t\u1eeb 3 \u0111\u1ebfn 200 k\u00fd t\u1ef1.';
      } else if (name === 'category') {
        if (!val) error = 'Vui l\u00f2ng ch\u1ecdn danh m\u1ee5c s\u1ea3n ph\u1ea9m.';
      } else if (name === 'quantity') {
        const qty = val === '' ? NaN : Number(val);
        if (!Number.isInteger(qty) || qty <= 0) error = 'S\u1ed1 l\u01b0\u1ee3ng ph\u1ea3i l\u00e0 s\u1ed1 nguy\u00ean d\u01b0\u01a1ng l\u1edbn h\u01a1n 0.';
      } else if (name === 'deadline') {
        const minAttr = field.getAttribute('min') || todayInVietnam();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) error = 'Vui l\u00f2ng ch\u1ecdn h\u1ea1n ch\u00f3t b\u00e1o gi\u00e1 h\u1ee3p l\u1ec7.';
        else if (val < minAttr) error = 'H\u1ea1n ch\u00f3t b\u00e1o gi\u00e1 kh\u00f4ng \u0111\u01b0\u1ee3c \u1edf qu\u00e1 kh\u1ee9.';
      } else if (name === 'description') {
        if (val.length < 5) error = 'M\u00f4 t\u1ea3 chi ti\u1ebft ph\u1ea3i c\u00f3 \u00edt nh\u1ea5t 5 k\u00fd t\u1ef1 tr\u1edf l\u00ean.';
      }
    }

    // 4. Admin new artisan form
    else if (actionPath === '/admin/artisans/new') {
      if (name === 'fullName' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp h\u1ecd t\u00ean ngh\u1ec7 nh\u00e2n.';
      } else if (name === 'email') {
        if (!val) error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 email.';
        else if (!EMAIL_REGEX.test(val)) error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 email h\u1ee3p l\u1ec7.';
      } else if (name === 'password') {
        if (!raw || raw.length < 6) error = 'M\u1eadt kh\u1ea9u t\u1ed1i thi\u1ec3u 6 k\u00fd t\u1ef1.';
      } else if (name === 'phone' && val && !isVietnamesePhoneValid(val)) {
        error = 'S\u1ed1 \u0111i\u1ec7n tho\u1ea1i kh\u00f4ng \u0111\u00fang \u0111\u1ecbnh d\u1ea1ng Vi\u1ec7t Nam.';
      } else if (name === 'workshopName' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp t\u00ean x\u01b0\u1edfng / th\u01b0\u01a1ng hi\u1ec7u.';
      } else if (name === 'categories' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp danh m\u1ee5c ngh\u1ec1 th\u1ee7 c\u00f4ng.';
      } else if (name === 'address' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 l\u00e0ng ngh\u1ec1.';
      } else if (name === 'latitude' && val) {
        const lat = Number(val);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) error = 'V\u0129 \u0111\u1ed9 ph\u1ea3i trong kho\u1ea3ng [-90, 90].';
      } else if (name === 'longitude' && val) {
        const lng = Number(val);
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) error = 'Kinh \u0111\u1ed9 ph\u1ea3i trong kho\u1ea3ng [-180, 180].';
      }
    }

    // 5. Admin news form
    else if (/^\/admin\/news(?:\/\d+)?$/.test(actionPath) && form.classList.contains('admin-form')) {
      if (name === 'title' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp ti\u00eau \u0111\u1ec1 b\u00e0i vi\u1ebft.';
      } else if (name === 'excerpt' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp \u0111o\u1ea1n t\u00f3m t\u1eaft m\u1edf \u0111\u1ea7u.';
      } else if (name === 'body' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp n\u1ed9i dung chi ti\u1ebft b\u1ea3n tin.';
      } else if (name === 'coverImage' && val) {
        const lower = val.toLowerCase();
        if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
          error = '\u0110\u01b0\u1eddng d\u1eabn \u1ea3nh b\u00eca kh\u00f4ng h\u1ee3p l\u1ec7.';
        }
      }
    }

    // 6. Artisan profile form
    else if (actionPath === '/artisan/profile') {
      if (name === 'workshop_name' && !val) {
        error = 'T\u00ean x\u01b0\u1edfng th\u1ee7 c\u00f4ng kh\u00f4ng \u0111\u01b0\u1ee3c \u0111\u1ec3 tr\u1ed1ng.';
      } else if (name === 'phone' && val && !isVietnamesePhoneValid(val)) {
        error = 'S\u1ed1 \u0111i\u1ec7n tho\u1ea1i kh\u00f4ng \u0111\u00fang \u0111\u1ecbnh d\u1ea1ng Vi\u1ec7t Nam.';
      } else if (name === 'latitude' && val) {
        const lat = Number(val);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) error = 'V\u0129 \u0111\u1ed9 ph\u1ea3i trong kho\u1ea3ng [-90, 90].';
      } else if (name === 'longitude' && val) {
        const lng = Number(val);
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) error = 'Kinh \u0111\u1ed9 ph\u1ea3i trong kho\u1ea3ng [-180, 180].';
      }
    }

    // 7. Artisan product create/update form
    else if (/^\/artisan\/products(?:\/\d+)?$/.test(actionPath) && form.classList.contains('vcraft-form')) {
      if (name === 'name' && !val) {
        error = 'T\u00ean t\u00e1c ph\u1ea9m kh\u00f4ng \u0111\u01b0\u1ee3c \u0111\u1ec3 tr\u1ed1ng.';
      } else if (name === 'category' && !val) {
        error = 'Danh m\u1ee5c t\u00e1c ph\u1ea9m kh\u00f4ng \u0111\u01b0\u1ee3c \u0111\u1ec3 tr\u1ed1ng.';
      } else if (name === 'description' && !val) {
        error = 'M\u00f4 t\u1ea3 t\u00e1c ph\u1ea9m kh\u00f4ng \u0111\u01b0\u1ee3c \u0111\u1ec3 tr\u1ed1ng.';
      } else if (name === 'price') {
        const priceNum = val === '' ? NaN : Number(val);
        if (!Number.isFinite(priceNum) || priceNum < 0) error = 'Gi\u00e1 t\u00e1c ph\u1ea9m ph\u1ea3i l\u00e0 s\u1ed1 kh\u00f4ng \u00e2m.';
      } else if (name === 'inventory') {
        const invNum = val === '' ? NaN : Number(val);
        if (!Number.isInteger(invNum) || invNum < 0) error = 'S\u1ed1 l\u01b0\u1ee3ng t\u1ed3n kho ph\u1ea3i l\u00e0 s\u1ed1 nguy\u00ean kh\u00f4ng \u00e2m.';
      }
    }

    // 8. Quick Order form (POST /orders)
    else if (actionPath === '/orders') {
      if (name === 'quantity') {
        const qty = val === '' ? NaN : Number(val);
        const maxQty = Number(field.getAttribute('max') || 0);
        if (!Number.isInteger(qty) || qty < 1) {
          error = 'S\u1ed1 l\u01b0\u1ee3ng \u0111\u1eb7t mua ph\u1ea3i l\u00e0 s\u1ed1 nguy\u00ean d\u01b0\u01a1ng.';
        } else if (maxQty > 0 && qty > maxQty) {
          error = 'S\u1ed1 l\u01b0\u1ee3ng \u0111\u1eb7t mua v\u01b0\u1ee3t qu\u00e1 t\u1ed3n kho hi\u1ec7n c\u00f3 (' + maxQty + ').';
        }
      } else if (name === 'phone') {
        if (!val || !isVietnamesePhoneValid(val)) {
          error = 'Vui l\u00f2ng nh\u1eadp s\u1ed1 \u0111i\u1ec7n tho\u1ea1i Vi\u1ec7t Nam h\u1ee3p l\u1ec7 (VD: 0912345678).';
        }
      } else if (name === 'recipientName' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp t\u00ean ng\u01b0\u1eddi nh\u1eadn.';
      } else if (name === 'shippingAddress' && !val) {
        error = 'Vui l\u00f2ng nh\u1eadp \u0111\u1ecba ch\u1ec9 giao h\u00e0ng.';
      }
    }

    // 9. Artisan Quote Bid form (POST /quotes/:id/bids)
    else if (/^\/quotes\/\d+\/bids$/.test(actionPath)) {
      if (name === 'unitPrice') {
        const unitPrice = val === '' ? NaN : Number(val);
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          error = '\u0110\u01a1n gi\u00e1 ch\u00e0o ph\u1ea3i l\u1edbn h\u01a1n 0.';
        }
      } else if (name === 'leadDays') {
        const days = val === '' ? NaN : Number(val);
        if (!Number.isInteger(days) || days < 1) {
          error = 'Th\u1eddi gian ch\u1ebf t\u00e1c ph\u1ea3i l\u00e0 s\u1ed1 nguy\u00ean d\u01b0\u01a1ng (t\u1ed1i thi\u1ec3u 1 ng\u00e0y).';
        }
      } else if (name === 'completionDate') {
        const minAttr = field.getAttribute('min') || todayInVietnam();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
          error = 'Vui l\u00f2ng ch\u1ecdn ng\u00e0y b\u00e0n giao d\u1ef1 ki\u1ebfn h\u1ee3p l\u1ec7.';
        } else if (val < minAttr) {
          error = 'Ng\u00e0y b\u00e0n giao d\u1ef1 ki\u1ebfn kh\u00f4ng \u0111\u01b0\u1ee3c \u1edf qu\u00e1 kh\u1ee9.';
        }
      }
    }

    // 10. Artisan Provenance Steps create/update forms
    else if (/^\/artisan\/products\/\d+\/steps(?:\/\d+)?$/.test(actionPath)) {
      if (name === 'title' && !val) {
        error = 'Ti\u00eau \u0111\u1ec1 c\u00f4ng \u0111o\u1ea1n ch\u1ebf t\u00e1c kh\u00f4ng \u0111\u01b0\u1ee3c \u0111\u1ec3 tr\u1ed1ng.';
      }
    }

    setFieldError(field, error);
    return !error;
  }

  function validateEntireForm(form) {
    const fields = Array.prototype.slice.call(form.querySelectorAll('input, select, textarea'));
    let firstInvalid = null;

    fields.forEach(function(field) {
      const ok = validateFieldInForm(form, field);
      if (!ok && !firstInvalid) {
        firstInvalid = field;
      }
    });

    if (firstInvalid) {
      try {
        firstInvalid.focus();
      } catch (_) {}
      return false;
    }
    return true;
  }

  function isManagedValidationForm(form) {
    if (!form || form.tagName !== 'FORM') return false;
    if (form.id === 'scan-photos-form') return false;
    const actionPath = getFormPathname(form);
    if (form.hasAttribute('novalidate')) return true;
    if (form.id === 'model-glb-form') return true;
    if (actionPath === '/orders') return true;
    if (actionPath === '/artisan/profile') return true;
    if (/^\/quotes\/\d+\/bids$/.test(actionPath)) return true;
    if (/^\/artisan\/products\/\d+\/steps(?:\/\d+)?$/.test(actionPath)) return true;
    if (/^\/artisan\/products(?:\/\d+)?$/.test(actionPath) && form.classList.contains('vcraft-form')) return true;
    return false;
  }

  function initFormValidation() {
    document.addEventListener('blur', function(e) {
      const field = e.target;
      if (!field || !field.form || !isManagedValidationForm(field.form)) return;
      validateFieldInForm(field.form, field);
    }, true);

    document.addEventListener('input', function(e) {
      const field = e.target;
      if (!field || !field.form || !isManagedValidationForm(field.form)) return;
      if (field.classList.contains('is-invalid') || field.getAttribute('aria-invalid') === 'true') {
        validateFieldInForm(field.form, field);
      }
      if (field.name === 'password' && getFormPathname(field.form) === '/auth/register') {
        const confirmField = field.form.querySelector('input[name="confirmPassword"]');
        if (confirmField && confirmField.value) {
          validateFieldInForm(field.form, confirmField);
        }
      }
    });

    document.addEventListener('change', function(e) {
      const field = e.target;
      if (!field) return;
      if (field.type === 'file') {
        if (isIgnoredFileInput(field)) return;
        if (field.id === 'model_file' || field.name === 'model_file' || (field.form && isManagedValidationForm(field.form))) {
          const err = validateFileInput(field);
          setFieldError(field, err);
        }
        return;
      }
      if (field.form && isManagedValidationForm(field.form)) {
        validateFieldInForm(field.form, field);
      }
    });

    document.addEventListener('click', function(e) {
      const roleTab = e.target.closest ? e.target.closest('[data-register-role]') : null;
      if (!roleTab) return;
      const registerForm = document.getElementById('registerForm');
      if (!registerForm) return;
      ['workshopName', 'categories', 'address', 'phone'].forEach(function(name) {
        const f = registerForm.querySelector('[name="' + name + '"]');
        if (f) clearFieldError(f);
      });
    });

    document.addEventListener('submit', function(e) {
      const form = e.target;
      if (!isManagedValidationForm(form)) return;

      const valid = validateEntireForm(form);
      if (!valid) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }

  /* -----------------------------------------------------------------------
   * 4. Live Conversions (VND Price, Quote Total, LeadDays <-> CompletionDate, Slug)
   * ----------------------------------------------------------------------- */
  function updateVndPreviewFor(input) {
    if (!input) return;
    const previewId = input.getAttribute('data-vnd-preview');
    const previewEl = previewId ? document.getElementById(previewId) : null;
    const totalId = input.getAttribute('data-total-preview');
    const totalEl = totalId ? document.getElementById(totalId) : null;
    const qty = Number(input.getAttribute('data-quote-quantity') || 0);

    const raw = (input.value || '').trim();
    const num = raw === '' ? NaN : Number(raw);

    if (previewEl) {
      previewEl.textContent = Number.isFinite(num) && num >= 0
        ? 'Hi\u1ec3n th\u1ecb: ' + formatVnd(num)
        : '';
    }

    if (totalEl) {
      totalEl.textContent = Number.isFinite(num) && num > 0 && qty > 0
        ? 'T\u1ed5ng gi\u00e1 tr\u1ecb \u0111\u01a1n (' + qty + ' sp): ' + formatVnd(num * qty)
        : '';
    }
  }

  function updateSlugPreviewFor(input) {
    if (!input) return;
    const targetId = input.getAttribute('data-slug-preview');
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (!targetEl) return;
    const slug = toVietnameseSlug(input.value);
    const fallback = targetId === 'news-slug-preview'
      ? 'tin-tuc'
      : (targetId === 'workshop-slug-preview' ? 'xuong-thu-cong' : 'tac-pham');
    targetEl.textContent = slug || fallback;
  }

  function updateOrderQuantityPreviewFor(input) {
    if (!input) return;
    const targetId = input.getAttribute('data-order-total-preview');
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (!targetEl) return;
    const unitPrice = Number(input.getAttribute('data-unit-price') || 0);
    const qty = Number((input.value || '').trim());
    if (Number.isInteger(qty) && qty >= 1 && Number.isFinite(unitPrice) && unitPrice >= 0) {
      targetEl.textContent = 'T\u1ed5ng t\u1ea1m t\u00ednh (' + qty + ' t\u00e1c ph\u1ea9m): ' + formatVnd(unitPrice * qty);
    } else {
      targetEl.textContent = '';
    }
  }

  function syncAllLivePreviews() {
    document.querySelectorAll('[data-vnd-preview]').forEach(updateVndPreviewFor);
    document.querySelectorAll('[data-slug-preview]').forEach(updateSlugPreviewFor);
    document.querySelectorAll('[data-order-total-preview]').forEach(updateOrderQuantityPreviewFor);
  }

  function initLiveConversions() {
    syncAllLivePreviews();

    document.addEventListener('input', function(e) {
      const target = e.target;
      if (!target) return;

      if (target.hasAttribute && target.hasAttribute('data-vnd-preview')) {
        updateVndPreviewFor(target);
      }
      if (target.hasAttribute && target.hasAttribute('data-slug-preview')) {
        updateSlugPreviewFor(target);
      }
      if (target.hasAttribute && target.hasAttribute('data-order-total-preview')) {
        updateOrderQuantityPreviewFor(target);
      }

      if (target.id === 'leadDays') {
        const form = target.closest('[data-bid-date-sync]');
        const dateInput = form ? form.querySelector('#completionDate') : null;
        if (!dateInput) return;
        const days = parseInt(target.value, 10);
        if (Number.isInteger(days) && days > 0) {
          const today = (form && form.getAttribute('data-today')) || todayInVietnam();
          const computed = addDaysToIsoDate(today, days);
          if (computed) {
            dateInput.value = computed;
            if (form) validateFieldInForm(form, dateInput);
          }
        }
      }
    });

    document.addEventListener('change', function(e) {
      const target = e.target;
      if (!target) return;

      if (target.hasAttribute && target.hasAttribute('data-vnd-preview')) {
        updateVndPreviewFor(target);
      }
      if (target.hasAttribute && target.hasAttribute('data-order-total-preview')) {
        updateOrderQuantityPreviewFor(target);
      }

      if (target.id === 'completionDate') {
        const form = target.closest('[data-bid-date-sync]');
        const daysInput = form ? form.querySelector('#leadDays') : null;
        if (!daysInput) return;
        const today = (form && form.getAttribute('data-today')) || todayInVietnam();
        const diff = diffDaysIso(today, target.value);
        if (diff !== null && diff >= 0) {
          daysInput.value = String(Math.max(1, diff));
          if (form) validateFieldInForm(form, daysInput);
        }
      }
    });

    document.addEventListener('vcraft:dom-updated', syncAllLivePreviews);
  }

  document.addEventListener('DOMContentLoaded', function() {
    initFormValidation();
    initLiveConversions();
  });
})();
