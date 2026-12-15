/* Lagos Haven Stays — Card Auto-Carousel + Dots, Multi-Photo/Video Unit Modal, Centered Calendar Booking Modal & WhatsApp Links */
(function () {
  'use strict';

  var cfg = window.SHORTLET_CONFIG || {};
  var BRAND_NAME = cfg.brandName || 'Lagos Haven Stays';
  var WHATSAPP_NUMBER = cfg.whatsappNumber || '2348095552400';
  var WHATSAPP_LINK = cfg.whatsappLink || '';
  var CURRENCY = cfg.currency || '₦';
  var APARTMENTS = Array.isArray(cfg.apartments) ? cfg.apartments : [];

  var activeLocation = 'all';
  var activeBeds = 'all';
  var activeUnit = null;
  var activeSlideIndex = 0;
  var cardTimers = [];

  function formatMoney(num) {
    if (!Number.isFinite(num) || num <= 0) return '';
    return CURRENCY + Math.round(num).toLocaleString('en-NG');
  }

  function formatRateHtml(unit) {
    return unit && unit.pricePerNight > 0
      ? formatMoney(unit.pricePerNight) + ' <span>/ night</span>'
      : 'Price on Request';
  }

  function formatRateText(unit) {
    return unit && unit.pricePerNight > 0
      ? formatMoney(unit.pricePerNight) + '/night'
      : 'Rate on WhatsApp';
  }

  function buildWhatsAppHref(msg) {
    if (WHATSAPP_LINK) {
      if (/wa\.me\/message\//i.test(WHATSAPP_LINK) || !msg) return WHATSAPP_LINK;
      var sep = WHATSAPP_LINK.indexOf('?') === -1 ? '?' : '&';
      return WHATSAPP_LINK + sep + 'text=' + encodeURIComponent(msg);
    }
    return 'https://wa.me/' + WHATSAPP_NUMBER + (msg ? '?text=' + encodeURIComponent(msg) : '');
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMediaSlides(unit) {
    var slides = (unit.photos || []).map(function (p) {
      return { type: 'image', url: p.url, caption: p.caption || unit.name };
    });
    if (unit.videoUrl) {
      slides.push({
        type: 'video',
        url: unit.videoUrl,
        poster: unit.videoPoster || (unit.photos && unit.photos[0] ? unit.photos[0].url : ''),
        caption: 'Video Tour — ' + unit.name
      });
    }
    return slides;
  }

  function clearCardTimers() {
    cardTimers.forEach(function (t) { clearInterval(t); });
    cardTimers = [];
  }

  /* ---------- 1. Filter Bar & Apartments Grid (with Auto-Scrolling Card Carousels) ---------- */
  function renderLocationPills() {
    var container = document.getElementById('sl-location-filters');
    if (!container) return;
    var locations = [];
    APARTMENTS.forEach(function (a) {
      if (a.location && locations.indexOf(a.location) === -1) locations.push(a.location);
    });
    var html = '<button type="button" class="sl-pill is-active" data-loc="all">All</button>';
    locations.forEach(function (loc) {
      html += '<button type="button" class="sl-pill" data-loc="' + escapeHtml(loc) + '">' + escapeHtml(loc) + '</button>';
    });
    container.innerHTML = html;

    container.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-loc]');
      if (!btn) return;
      activeLocation = btn.getAttribute('data-loc') || 'all';
      container.querySelectorAll('.sl-pill').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      renderApartments();
    });
  }

  function initBedFilters() {
    var container = document.getElementById('sl-bed-filters');
    if (!container) return;
    container.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-beds]');
      if (!btn) return;
      activeBeds = btn.getAttribute('data-beds') || 'all';
      container.querySelectorAll('.sl-pill').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      renderApartments();
    });
  }

  function filterByLocationExternal(loc) {
    activeLocation = loc || 'all';
    var container = document.getElementById('sl-location-filters');
    if (container) {
      container.querySelectorAll('.sl-pill').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-loc') === activeLocation);
      });
    }
    renderApartments();
    var section = document.getElementById('apartments');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bindCardCarousels() {
    clearCardTimers();
    var cards = document.querySelectorAll('.sl-card-media[data-carousel-count]');
    cards.forEach(function (mediaEl, cardIdx) {
      var count = parseInt(mediaEl.getAttribute('data-carousel-count'), 10) || 0;
      if (count <= 1) return;

      var track = mediaEl.querySelector('.sl-card-track');
      var dots = mediaEl.querySelectorAll('.sl-card-dot');
      var idx = 0;
      var paused = false;
      var touchStartX = 0;

      function goTo(nextIdx) {
        idx = ((nextIdx % count) + count) % count;
        if (track) track.style.transform = 'translate3d(-' + (idx * 100) + '%, 0, 0)';
        dots.forEach(function (d, i) { d.classList.toggle('is-active', i === idx); });
      }

      mediaEl.addEventListener('click', function (e) {
        var dot = e.target.closest('.sl-card-dot');
        if (dot) {
          e.stopPropagation();
          goTo(parseInt(dot.getAttribute('data-dot-idx'), 10) || 0);
        }
      });

      mediaEl.addEventListener('mouseenter', function () { paused = true; });
      mediaEl.addEventListener('mouseleave', function () { paused = false; });

      mediaEl.addEventListener('touchstart', function (e) {
        paused = true;
        touchStartX = e.changedTouches[0].clientX;
      }, { passive: true });

      mediaEl.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 35) goTo(dx < 0 ? idx + 1 : idx - 1);
        setTimeout(function () { paused = false; }, 2000);
      }, { passive: true });

      // Stagger each card slightly so they feel alive without flashing in lockstep
      var intervalMs = 1750 + (cardIdx % 3) * 200;
      var timer = setInterval(function () {
        if (!paused && !document.hidden) goTo(idx + 1);
      }, intervalMs);
      cardTimers.push(timer);
    });
  }

  function renderApartments() {
    var grid = document.getElementById('sl-apartments-grid');
    var countEl = document.getElementById('sl-filter-count');
    if (!grid) return;

    var filtered = APARTMENTS.filter(function (a) {
      var locOk = activeLocation === 'all' || a.location === activeLocation;
      var bedOk =
        activeBeds === 'all' ||
        (activeBeds === '3+' ? a.bedrooms >= 3 : String(a.bedrooms) === activeBeds);
      return locOk && bedOk;
    });

    if (countEl) {
      countEl.textContent = 'Showing ' + filtered.length + ' of ' + APARTMENTS.length + ' apartments';
    }

    if (!filtered.length) {
      clearCardTimers();
      grid.innerHTML =
        '<div class="sl-empty-state"><p style="margin:0 0 12px;font-weight:600;">No apartments match that filter.</p>' +
        '<button type="button" class="sl-btn sl-btn-outline" id="sl-reset-filters">Show All Apartments</button></div>';
      var resetBtn = document.getElementById('sl-reset-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          activeLocation = 'all';
          activeBeds = 'all';
          document.querySelectorAll('.sl-filter-bar .sl-pill').forEach(function (p) {
            var isAll = p.getAttribute('data-loc') === 'all' || p.getAttribute('data-beds') === 'all';
            p.classList.toggle('is-active', isAll);
          });
          renderApartments();
        });
      }
      return;
    }

    grid.innerHTML = filtered
      .map(function (unit) {
        var photos = Array.isArray(unit.photos) ? unit.photos : [];
        var mediaLabel = photos.length + ' Photos' + (unit.videoUrl ? ' + Video' : '');
        var topAmenities = (unit.amenities || []).slice(0, 3);
        var slidesHtml = photos.map(function (p) {
          return '<div class="sl-card-slide"><img src="' + escapeHtml(p.url) + '" alt="' + escapeHtml(p.caption || unit.name) + '" loading="lazy"/></div>';
        }).join('');
        var dotsHtml = photos.length > 1
          ? '<div class="sl-card-dots" aria-label="Apartment photos">' +
              photos.map(function (_, i) {
                return '<button type="button" class="sl-card-dot' + (i === 0 ? ' is-active' : '') + '" data-dot-idx="' + i + '" aria-label="Photo ' + (i + 1) + '"></button>';
              }).join('') +
            '</div>'
          : '';

        return (
          '<article class="sl-card" data-unit-id="' + escapeHtml(unit.id) + '">' +
            '<div class="sl-card-media" data-open-unit="' + escapeHtml(unit.id) + '" data-carousel-count="' + photos.length + '">' +
              '<div class="sl-card-track">' + slidesHtml + '</div>' +
              '<div class="sl-card-badges">' +
                (unit.badge ? '<span class="sl-badge-primary">' + escapeHtml(unit.badge) + '</span>' : '<span></span>') +
                '<span class="sl-badge-photos">' + escapeHtml(mediaLabel) + '</span>' +
              '</div>' +
              dotsHtml +
            '</div>' +
            '<div class="sl-card-body">' +
              '<div class="sl-card-loc">' + escapeHtml(unit.location) + '</div>' +
              '<h3 class="sl-card-title" data-open-unit="' + escapeHtml(unit.id) + '">' + escapeHtml(unit.name) + '</h3>' +
              '<div class="sl-card-specs">' +
                unit.bedrooms + ' Bed &middot; ' + unit.bathrooms + ' Bath &middot; Up to ' + unit.maxGuests + ' Guests' +
              '</div>' +
              '<div class="sl-card-amenities">' +
                topAmenities.map(function (am) { return '<span class="sl-chip">' + escapeHtml(am) + '</span>'; }).join('') +
              '</div>' +
              '<div class="sl-card-footer">' +
                '<div class="sl-price-row">' +
                  '<div class="sl-price">' + formatRateHtml(unit) + '</div>' +
                '</div>' +
                '<div class="sl-card-actions">' +
                  '<button type="button" class="sl-btn sl-btn-outline" data-open-unit="' + escapeHtml(unit.id) + '">Photos &amp; Info</button>' +
                  '<button type="button" class="sl-btn sl-btn-primary" data-book-unit="' + escapeHtml(unit.id) + '">Book Dates</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      })
      .join('');

    bindCardCarousels();
  }

  /* ---------- 2. Per-Apartment Multi-Photo + Video Modal ---------- */
  function renderUnitSlide() {
    if (!activeUnit) return;
    var slides = getMediaSlides(activeUnit);
    if (!slides.length) return;
    activeSlideIndex = ((activeSlideIndex % slides.length) + slides.length) % slides.length;
    var slide = slides[activeSlideIndex];

    var stage = document.getElementById('sl-modal-stage-media');
    var captionEl = document.getElementById('sl-stage-caption-text');
    var counterEl = document.getElementById('sl-stage-counter');
    if (stage) {
      if (slide.type === 'video') {
        stage.innerHTML =
          '<video controls autoplay muted playsinline poster="' + escapeHtml(slide.poster) + '">' +
          '<source src="' + escapeHtml(slide.url) + '" type="video/mp4"/></video>';
      } else {
        stage.innerHTML = '<img src="' + escapeHtml(slide.url) + '" alt="' + escapeHtml(slide.caption) + '"/>';
      }
    }
    if (captionEl) captionEl.textContent = slide.caption || activeUnit.name;
    if (counterEl) counterEl.textContent = (activeSlideIndex + 1) + ' / ' + slides.length;

    document.querySelectorAll('#sl-modal-thumbs .sl-thumb').forEach(function (t, i) {
      t.classList.toggle('is-active', i === activeSlideIndex);
    });
  }

  function openUnitModal(unitId) {
    var unit = APARTMENTS.find(function (a) { return a.id === unitId; });
    if (!unit) return;
    activeUnit = unit;
    activeSlideIndex = 0;

    var modal = document.getElementById('sl-unit-modal');
    if (!modal) return;

    var set = function (id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    set('sl-modal-loc', unit.location + (unit.areaNote ? ' — ' + unit.areaNote : ''));
    set('sl-modal-title', unit.name);
    set('sl-modal-specs', unit.bedrooms + ' Bed · ' + unit.bathrooms + ' Bath · Up to ' + unit.maxGuests + ' Guests');
    set('sl-modal-price', unit.pricePerNight > 0 ? formatMoney(unit.pricePerNight) + ' / night' : 'Price on Request');
    set('sl-modal-summary', unit.summary || '');
    set('sl-modal-rules', (unit.houseRules || '') + ' Check-in: ' + (cfg.checkInTime || '2:00 PM') + ' · Check-out: ' + (cfg.checkOutTime || '12:00 PM') + '.');

    var amList = document.getElementById('sl-modal-amenities');
    if (amList) {
      amList.innerHTML = (unit.amenities || []).map(function (am) {
        return '<li>' + escapeHtml(am) + '</li>';
      }).join('');
    }

    var thumbs = document.getElementById('sl-modal-thumbs');
    var slides = getMediaSlides(unit);
    if (thumbs) {
      thumbs.innerHTML = slides.map(function (s, idx) {
        var thumbSrc = s.type === 'video' ? (s.poster || '') : s.url;
        return '<button type="button" class="sl-thumb' + (idx === 0 ? ' is-active' : '') + '" data-slide="' + idx + '" aria-label="View slide ' + (idx + 1) + '">' +
          '<img src="' + escapeHtml(thumbSrc) + '" alt=""/></button>';
      }).join('');
    }

    var waBtn = document.getElementById('sl-modal-wa');
    if (waBtn) {
      var msg = 'Hello ' + BRAND_NAME + ', I would like to check availability for ' + unit.name + ' (' + unit.location + ' - ' + formatRateText(unit) + ').';
      waBtn.setAttribute('href', buildWhatsAppHref(msg));
    }

    var bookBtn = document.getElementById('sl-modal-book');
    if (bookBtn) bookBtn.setAttribute('data-book-unit', unit.id);

    renderUnitSlide();
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeUnitModal() {
    var modal = document.getElementById('sl-unit-modal');
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
    activeUnit = null;
  }

  function initUnitModal() {
    var modal = document.getElementById('sl-unit-modal');
    if (!modal) return;

    document.addEventListener('click', function (e) {
      // Ignore dot clicks on cards
      if (e.target.closest('.sl-card-dot')) return;
      var openTrigger = e.target.closest('[data-open-unit]');
      if (openTrigger) {
        e.preventDefault();
        openUnitModal(openTrigger.getAttribute('data-open-unit'));
        return;
      }
      var locCard = e.target.closest('[data-filter-location]');
      if (locCard) {
        e.preventDefault();
        filterByLocationExternal(locCard.getAttribute('data-filter-location'));
      }
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('#sl-modal-close')) {
        closeUnitModal();
        return;
      }
      var prev = e.target.closest('#sl-stage-prev');
      if (prev) { activeSlideIndex--; renderUnitSlide(); return; }
      var next = e.target.closest('#sl-stage-next');
      if (next) { activeSlideIndex++; renderUnitSlide(); return; }
      var thumb = e.target.closest('[data-slide]');
      if (thumb) {
        activeSlideIndex = parseInt(thumb.getAttribute('data-slide'), 10) || 0;
        renderUnitSlide();
        return;
      }
      var bookBtn = e.target.closest('#sl-modal-book');
      if (bookBtn) {
        var uid = bookBtn.getAttribute('data-book-unit');
        closeUnitModal();
        openBookingModal(uid);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (!modal.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeUnitModal();
      else if (e.key === 'ArrowLeft') { activeSlideIndex--; renderUnitSlide(); }
      else if (e.key === 'ArrowRight') { activeSlideIndex++; renderUnitSlide(); }
    });
  }

  /* ---------- 3. Centered Booking Modal + Interactive Calendar Picker ---------- */
  var openBookingModal = function () {};

  function initBookingModal() {
    var modal = document.getElementById('sl-book-modal');
    if (!modal) return;

    var form = document.getElementById('shortlet-booking-form');
    var successBox = document.getElementById('sl-book-success');
    var errorBox = document.getElementById('sl-book-error');
    var aptSelect = document.getElementById('sl-book-apartment');
    var guestsInput = document.getElementById('sl-book-guests');
    var estimateBox = document.getElementById('sl-estimate-box');

    var checkinDisplay = document.getElementById('sl-checkin-display');
    var checkoutDisplay = document.getElementById('sl-checkout-display');
    var calMonthLabel = document.getElementById('sl-cal-month');
    var calDaysEl = document.getElementById('sl-cal-days');
    var calPrev = document.getElementById('sl-cal-prev');
    var calNext = document.getElementById('sl-cal-next');

    var now = new Date();
    var todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
    var viewYear = now.getFullYear();
    var viewMonth = now.getMonth();
    var checkinIso = '';
    var checkoutIso = '';

    function toIsoDate(y, m, d) {
      return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    }

    function formatNiceDate(iso) {
      if (!iso) return 'Select on calendar';
      var parts = iso.split('-');
      var dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    if (aptSelect) {
      aptSelect.innerHTML =
        '<option value="">Select an apartment *</option>' +
        APARTMENTS.map(function (a) {
          return '<option value="' + escapeHtml(a.id) + '">' + escapeHtml(a.name) + ' (' + formatRateText(a) + ')</option>';
        }).join('');
    }

    function calcNights() {
      if (!checkinIso || !checkoutIso) return 0;
      var d1 = new Date(checkinIso + 'T00:00:00');
      var d2 = new Date(checkoutIso + 'T00:00:00');
      var diff = Math.round((d2 - d1) / 86400000);
      return diff > 0 ? diff : 0;
    }

    function updateEstimate() {
      if (checkinDisplay) checkinDisplay.textContent = formatNiceDate(checkinIso);
      if (checkoutDisplay) checkoutDisplay.textContent = formatNiceDate(checkoutIso);
      if (!estimateBox || !aptSelect) return;

      var unit = APARTMENTS.find(function (a) { return a.id === aptSelect.value; });
      var nights = calcNights();
      if (!unit) {
        estimateBox.innerHTML = '<span>Pick an apartment and tap your check-in and check-out dates on the calendar.</span>';
        return;
      }
      if (nights <= 0) {
        estimateBox.innerHTML =
          '<span class="sl-estimate-total">' + (unit.pricePerNight > 0 ? formatMoney(unit.pricePerNight) + ' / night' : 'Price on Request') + '</span>' +
          '<span>Tap a check-in and check-out date on the calendar to continue.</span>';
        return;
      }
      if (unit.pricePerNight > 0) {
        var subtotal = nights * unit.pricePerNight;
        estimateBox.innerHTML =
          '<span class="sl-estimate-total">Total: ' + formatMoney(subtotal) + ' (' + nights + ' night' + (nights > 1 ? 's' : '') + ' × ' + formatMoney(unit.pricePerNight) + ')</span>' +
          '<span>Direct booking — zero platform fees. Confirm availability on WhatsApp.</span>';
      } else {
        estimateBox.innerHTML =
          '<span class="sl-estimate-total">' + nights + ' night' + (nights > 1 ? 's' : '') + ' selected</span>' +
          '<span>Tap Continue to WhatsApp to confirm availability and nightly rate.</span>';
      }
    }

    function renderCalendar() {
      if (!calDaysEl || !calMonthLabel) return;
      var monthStart = new Date(viewYear, viewMonth, 1);
      calMonthLabel.textContent = monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      var firstWeekday = monthStart.getDay(); // 0=Sun
      var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      var cells = [];

      for (var blank = 0; blank < firstWeekday; blank++) {
        cells.push('<span></span>');
      }
      for (var day = 1; day <= daysInMonth; day++) {
        var iso = toIsoDate(viewYear, viewMonth, day);
        var disabled = iso < todayIso;
        var cls = 'sl-cal-day';
        if (iso === checkinIso) cls += ' is-start';
        else if (iso === checkoutIso) cls += ' is-end';
        else if (checkinIso && checkoutIso && iso > checkinIso && iso < checkoutIso) cls += ' is-in-range';
        cells.push('<button type="button" class="' + cls + '" data-cal-date="' + iso + '"' + (disabled ? ' disabled' : '') + '>' + day + '</button>');
      }
      calDaysEl.innerHTML = cells.join('');
    }

    if (calDaysEl) {
      calDaysEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cal-date]');
        if (!btn || btn.disabled) return;
        var picked = btn.getAttribute('data-cal-date');
        if (!checkinIso || (checkinIso && checkoutIso) || picked <= checkinIso) {
          checkinIso = picked;
          checkoutIso = '';
        } else {
          checkoutIso = picked;
        }
        renderCalendar();
        updateEstimate();
      });
    }

    if (calPrev) {
      calPrev.addEventListener('click', function () {
        if (viewYear === now.getFullYear() && viewMonth === now.getMonth()) return;
        viewMonth--;
        if (viewMonth < 0) { viewMonth = 11; viewYear--; }
        renderCalendar();
      });
    }

    if (calNext) {
      calNext.addEventListener('click', function () {
        viewMonth++;
        if (viewMonth > 11) { viewMonth = 0; viewYear++; }
        renderCalendar();
      });
    }

    if (aptSelect) aptSelect.addEventListener('change', updateEstimate);

    openBookingModal = function (preselectUnitId) {
      if (preselectUnitId && aptSelect) aptSelect.value = preselectUnitId;
      if (form) form.style.display = 'block';
      if (successBox) successBox.style.display = 'none';
      if (errorBox) errorBox.style.display = 'none';
      renderCalendar();
      updateEstimate();
      modal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    };

    function closeModal() {
      modal.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    document.addEventListener('click', function (e) {
      var bookUnit = e.target.closest('[data-book-unit]');
      if (bookUnit && !bookUnit.closest('#sl-unit-modal')) {
        e.preventDefault();
        openBookingModal(bookUnit.getAttribute('data-book-unit'));
        return;
      }
      var genericOpen = e.target.closest('[data-open-booking]');
      if (genericOpen) {
        e.preventDefault();
        openBookingModal('');
      }
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('#sl-book-close')) closeModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });

    if (form && successBox) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();

        var name = (document.getElementById('sl-book-name')?.value || '').trim();
        var phone = (document.getElementById('sl-book-phone')?.value || '').trim();
        var unit = APARTMENTS.find(function (a) { return a.id === (aptSelect?.value || ''); });
        var guests = guestsInput?.value || '';
        var notes = (document.getElementById('sl-book-notes')?.value || '').trim();
        var nights = calcNights();

        if (!name || !phone || !unit || !checkinIso || !checkoutIso || nights <= 0) {
          if (errorBox) {
            errorBox.textContent = 'Please select an apartment, pick check-in & check-out dates on the calendar, and enter your name and phone.';
            errorBox.style.display = 'block';
          }
          return;
        }

        if (errorBox) errorBox.style.display = 'none';
        var subtotalText = unit.pricePerNight > 0 ? ', est. ' + formatMoney(nights * unit.pricePerNight) : '';
        var summaryText =
          'Hello ' + BRAND_NAME + ', my name is ' + name + ' (' + phone + '). ' +
          'I would like to check availability for ' + unit.name + ' (' + unit.location + ') ' +
          'from ' + formatNiceDate(checkinIso) + ' to ' + formatNiceDate(checkoutIso) +
          ' (' + nights + ' night' + (nights > 1 ? 's' : '') + subtotalText + ')' +
          (guests ? ' for ' + guests : '') +
          (notes ? '. Notes: ' + notes : '.');

        var waLink = document.getElementById('sl-success-whatsapp');
        if (waLink) waLink.setAttribute('href', buildWhatsAppHref(summaryText));

        var successName = document.getElementById('sl-success-name');
        if (successName) successName.textContent = name;

        form.style.display = 'none';
        successBox.style.display = 'block';
      });

      var resetBtn = document.getElementById('sl-reset-form');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          successBox.style.display = 'none';
          form.style.display = 'block';
          updateEstimate();
        });
      }
    }
  }

  /* ---------- 4. Newsletter, WhatsApp Links, FAQ Accordion & Smooth Scroll ---------- */
  function initWhatsAppLinks() {
    document.querySelectorAll('[data-wa-message]').forEach(function (link) {
      var msg = link.getAttribute('data-wa-message') || '';
      link.setAttribute('href', buildWhatsAppHref(msg));
    });
  }

  function initFaqAccordion() {
    document.querySelectorAll('[data-faq-accordion], [data-kd-faq]').forEach(function (accordion) {
      var items = accordion.querySelectorAll('.kd-faq-item');
      items.forEach(function (item) {
        var trigger = item.querySelector('.kd-faq-trigger');
        if (!trigger) return;
        trigger.addEventListener('click', function () {
          var isOpen = item.classList.contains('is-open');
          items.forEach(function (other) {
            other.classList.remove('is-open');
            var btn = other.querySelector('.kd-faq-trigger');
            if (btn) btn.setAttribute('aria-expanded', 'false');
          });
          if (!isOpen) {
            item.classList.add('is-open');
            trigger.setAttribute('aria-expanded', 'true');
          }
        });
      });
    });
  }

  function initNewsletterForm() {
    var form = document.getElementById('shortlet-newsletter-form');
    if (!form) return;
    var wrapper = form.closest('.kd-footer-form-block');
    var successBox = wrapper ? wrapper.querySelector('.w-form-done') : null;
    var errorBox = wrapper ? wrapper.querySelector('.w-form-fail') : null;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var email = (document.getElementById('shortlet-newsletter-email')?.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (errorBox) errorBox.style.display = 'block';
        return;
      }
      if (errorBox) errorBox.style.display = 'none';
      form.style.display = 'none';
      if (successBox) successBox.style.display = 'block';
    }, true);
  }

  function initScrollAndNav() {
    var navButton = document.querySelector('.kd-navbar-menu-button');
    document.querySelectorAll('.kd-navbar-menu a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (navButton && navButton.classList.contains('w--open')) navButton.click();
      });
    });
    document.addEventListener('click', function (e) {
      var link = e.target.closest('a[href^="#"]');
      if (!link) return;
      var hash = link.getAttribute('href');
      if (!hash || hash === '#') return;
      var target = document.querySelector(hash);
      if (!target) return;
      e.preventDefault();
      var y = Math.max(0, target.getBoundingClientRect().top + (window.pageYOffset || 0) - 72);
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  }

  function initScrollReveals() {
    var nodes = document.querySelectorAll('[data-reveal]');
    if (!nodes.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach(function (el) { el.classList.add('is-revealed'); });
      return;
    }
    document.documentElement.classList.add('kd-reveal-ready');
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px 80px 0px' });
    nodes.forEach(function (el) { obs.observe(el); });
  }

  function boot() {
    renderLocationPills();
    initBedFilters();
    renderApartments();
    initUnitModal();
    initBookingModal();
    initWhatsAppLinks();
    initFaqAccordion();
    initNewsletterForm();
    initScrollAndNav();
    initScrollReveals();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
