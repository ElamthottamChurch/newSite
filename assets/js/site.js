/**
 * St. Antony the Abbot Church, Elamthottam
 * Site interactivity: navigation, focus trapping, bilingual toggle, liturgy filters,
 * dynamic feast dates, vicar search, video & gallery modals, and TOC scroll-spy.
 */
(function () {
  'use strict';

  const TRANSLATIONS = {
    en: {
      'nav.home': 'Home',
      'nav.church': 'Our Church',
      'nav.patron': 'Our Patron',
      'nav.life': 'Life of St. Antony',
      'nav.priests': 'Our Priests',
      'nav.timings': 'Qurbana Timings',
      'nav.visit': 'Visit Parish',
      'hero.badge': 'Syro-Malabar Eparchy of Pala \u2022 Est. 1872',
      'hero.title': 'St. Antony the Abbot Church, Elamthottam',
      'hero.lead':
        'The only church in Kerala dedicated to St. Antony the Great, Father of Christian Monasticism. Rooted in living Thomistic heritage and united in daily prayer for over 150 years.',
      'hero.cta.timings': 'Holy Qurbana Timings',
      'hero.cta.history': 'Explore Parish History',
      'hero.cta.film': 'Watch Parish Film',
      'hero.card.title': 'Worship at a Glance',
      'hero.card.freq': 'Weekly',
      'timings.eyebrow': 'Daily Liturgical Life',
      'timings.title': 'Holy Qurbana & Prayer Schedule',
      'timings.desc':
        'Join us in daily worship, Sapra, Ramsa, and weekly novena prayers as we grow together in devotion to Christ and our patron, St. Antony the Abbot.',
      'patron.prayer': 'St. Antony the Abbot, pray for us.',
      'ministries.eyebrow': 'Parish Community',
      'ministries.title': 'Prayer Wards, Ministries & Sacraments',
      'ministries.desc':
        'Active faith formation, family prayer wards, and pastoral care across Elamthottam.',
      'gallery.eyebrow': 'Sacred Moments',
      'gallery.title': 'Parish Photo Gallery',
      'gallery.desc': 'Click any photograph to view in full detail.'
    },
    ml: {
      'nav.home': '\u0d39\u0d4b\u0d02',
      'nav.church': '\u0d07\u0d1f\u0d35\u0d15\u0d2f\u0d46 \u0d15\u0d41\u0d31\u0d3f\u0d1a\u0d4d\u0d1a\u0d4d',
      'nav.patron': '\u0d2e\u0d27\u0d4d\u0d2f\u0d38\u0d4d\u0d25\u0d7b',
      'nav.life': '\u0d35\u0d3f. \u0d05\u0d28\u0d4d\u0d24\u0d4b\u0d28\u0d40\u0d38\u0d4d \u0d2c\u0d3e\u0d35\u0d3e',
      'nav.priests': '\u0d35\u0d48\u0d26\u0d3f\u0d15\u0d7c',
      'nav.timings': '\u0d15\u0d41\u0d7c\u0d2c\u0d3e\u0d28 \u0d38\u0d2e\u0d2f\u0d02',
      'nav.visit': '\u0d38\u0d28\u0d4d\u0d26\u0d7c\u0d36\u0d3f\u0d15\u0d4d\u0d15\u0d41\u0d15',
      'hero.badge': '\u0d2a\u0d3e\u0d32\u0d3e \u0d30\u0d42\u0d2a\u0d24 \u2022 \u0d38\u0d4d\u0d25\u0d3e\u0d2a\u0d3f\u0d24\u0d02 1872',
      'hero.title': '\u0d35\u0d3f. \u0d05\u0d28\u0d4d\u0d24\u0d4b\u0d28\u0d40\u0d38\u0d4d \u0d2c\u0d3e\u0d35\u0d3e \u0d2a\u0d33\u0d4d\u0d33\u0d3f, \u0d07\u0d33\u0d28\u0d4d\u0d24\u0d4b\u0d1f\u0d4d\u0d1f\u0d02',
      'hero.lead':
        '\u0d15\u0d4d\u0d30\u0d3f\u0d38\u0d4d\u0d24\u0d40\u0d2f \u0d38\u0d28\u0d4d\u0d2f\u0d3e\u0d38\u0d24\u0d4d\u0d24\u0d3f\u0d28\u0d4d\u0d31\u0d46 \u0d2a\u0d3f\u0d24\u0d3e\u0d35\u0d3e\u0d2f \u0d35\u0d3f. \u0d05\u0d28\u0d4d\u0d24\u0d4b\u0d28\u0d40\u0d38\u0d4d \u0d2c\u0d3e\u0d35\u0d3e\u0d2f\u0d4d\u0d15\u0d4d\u0d15\u0d4d \u0d15\u0d47\u0d30\u0d33\u0d24\u0d4d\u0d24\u0d3f\u0d7d \u0d38\u0d2e\u0d7c\u0d2a\u0d4d\u0d2a\u0d3f\u0d15\u0d4d\u0d15\u0d2a\u0d4d\u0d2a\u0d46\u0d1f\u0d4d\u0d1f \u0d0f\u0d15 \u0d26\u0d47\u0d35\u0d3e\u0d32\u0d2f\u0d02. 150 \u0d35\u0d7c\u0d37\u0d24\u0d4d\u0d24\u0d3f\u0d32\u0d27\u0d3f\u0d15\u0d02 \u0d2a\u0d3e\u0d30\u0d2e\u0d4d\u0d2a\u0d30\u0d4d\u0d2f\u0d35\u0d41\u0d02 \u0d35\u0d3f\u0d36\u0d4d\u0d35\u0d3e\u0d38\u0d2a\u0d48\u0d24\u0d43\u0d15\u0d35\u0d41\u0d02.',
      'hero.cta.timings': '\u0d35\u0d3f. \u0d15\u0d41\u0d7c\u0d2c\u0d3e\u0d28 \u0d38\u0d2e\u0d2f\u0d02',
      'hero.cta.history': '\u0d07\u0d1f\u0d35\u0d15 \u0d1a\u0d30\u0d3f\u0d24\u0d4d\u0d30\u0d02',
      'hero.cta.film': '\u0d2a\u0d33\u0d4d\u0d33\u0d3f \u0d35\u0d40\u0d21\u0d3f\u0d2f\u0d4b',
      'hero.card.title': '\u0d2a\u0d4d\u0d30\u0d27\u0d3e\u0d28 \u0d06\u0d30\u0d3e\u0d27\u0d28\u0d3e \u0d38\u0d2e\u0d2f\u0d02',
      'hero.card.freq': '\u0d06\u0d34\u0d4d\u0d1a\u0d24\u0d4b\u0d31\u0d41\u0d02',
      'timings.eyebrow': '\u0d05\u0d28\u0d41\u0d26\u0d3f\u0d28 \u0d06\u0d30\u0d3e\u0d27\u0d28',
      'timings.title': '\u0d35\u0d3f\u0d36\u0d41\u0d26\u0d4d\u0d27 \u0d15\u0d41\u0d7c\u0d2c\u0d3e\u0d28 & \u0d2a\u0d4d\u0d30\u0d3e\u0d7c\u0d24\u0d4d\u0d25\u0d28\u0d3e \u0d38\u0d2e\u0d2f\u0d15\u0d4d\u0d30\u0d2e\u0d02',
      'timings.desc':
        '\u0d26\u0d3f\u0d35\u0d38\u0d47\u0d28\u0d2f\u0d41\u0d33\u0d4d\u0d33 \u0d35\u0d3f. \u0d15\u0d41\u0d7c\u0d2c\u0d3e\u0d28, \u0d38\u0d2a\u0d4d\u0d30, \u0d31\u0d02\u0d36, \u0d35\u0d4d\u0d2f\u0d3e\u0d34\u0d3e\u0d34\u0d4d\u0d1a \u0d28\u0d4a\u0d35\u0d47\u0d28 \u0d0e\u0d28\u0d4d\u0d28\u0d3f\u0d35\u0d2f\u0d3f\u0d7d \u0d2a\u0d19\u0d4d\u0d15\u0d46\u0d1f\u0d41\u0d15\u0d4d\u0d15\u0d41\u0d15.',
      'patron.prayer': '\u0d35\u0d3f. \u0d05\u0d28\u0d4d\u0d24\u0d4b\u0d28\u0d40\u0d38\u0d4d \u0d2c\u0d3e\u0d35\u0d3e\u0d2f\u0d47, \u0d1e\u0d19\u0d4d\u0d19\u0d7e\u0d15\u0d4d\u0d15\u0d41\u0d35\u0d47\u0d23\u0d4d\u0d1f\u0d3f \u0d05\u0d2a\u0d47\u0d15\u0d4d\u0d37\u0d3f\u0d15\u0d4d\u0d15\u0d23\u0d2e\u0d47.',
      'ministries.eyebrow': '\u0d07\u0d1f\u0d35\u0d15 \u0d1c\u0d40\u0d35\u0d3f\u0d24\u0d02',
      'ministries.title': '\u0d15\u0d41\u0d1f\u0d41\u0d02\u0d2c\u0d15\u0d4d\u0d15\u0d42\u0d1f\u0d4d\u0d1f\u0d3e\u0d2f\u0d4d\u0d2e\u0d15\u0d7e, \u0d2d\u0d15\u0d4d\u0d24\u0d38\u0d02\u0d18\u0d1f\u0d28\u0d15\u0d7e & \u0d15\u0d42\u0d26\u0d3e\u0d36\u0d15\u0d7e',
      'ministries.desc':
        '17 \u0d2a\u0d4d\u0d30\u0d3e\u0d7c\u0d24\u0d4d\u0d25\u0d28\u0d3e \u0d35\u0d3e\u0d7c\u0d21\u0d41\u0d15\u0d33\u0d41\u0d02 \u0d35\u0d3f\u0d36\u0d4d\u0d35\u0d3e\u0d38 \u0d2a\u0d30\u0d3f\u0d36\u0d40\u0d32\u0d28\u0d35\u0d41\u0d02 \u0d05\u0d1c\u0d2a\u0d3e\u0d32\u0d28 \u0d38\u0d47\u0d35\u0d28\u0d19\u0d4d\u0d19\u0d33\u0d41\u0d02.',
      'gallery.eyebrow': '\u0d2a\u0d35\u0d3f\u0d24\u0d4d\u0d30 \u0d26\u0d43\u0d36\u0d4d\u0d2f\u0d19\u0d4d\u0d19\u0d7e',
      'gallery.title': '\u0d07\u0d1f\u0d35\u0d15 \u0d2b\u0d4b\u0d1f\u0d4d\u0d1f\u0d4b \u0d17\u0d4d\u0d2f\u0d3e\u0d32\u0d31\u0d3f',
      'gallery.desc': '\u0d35\u0d32\u0d41\u0d24\u0d3e\u0d2f\u0d3f \u0d15\u0d3e\u0d23\u0d41\u0d28\u0d4d\u0d28\u0d24\u0d3f\u0d28\u0d4d \u0d1a\u0d3f\u0d24\u0d4d\u0d30\u0d24\u0d4d\u0d24\u0d3f\u0d7d \u0d15\u0d4d\u0d32\u0d3f\u0d15\u0d4d\u0d15\u0d4d \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d41\u0d15.'
    }
  };

  function padDay(n) {
    return String(n).padStart(2, '0');
  }

  function getLastSundayOfMonth(year, monthIndex) {
    const lastDay = new Date(year, monthIndex + 1, 0);
    return lastDay.getDate() - lastDay.getDay();
  }

  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
  }

  function trapTabKey(e, container) {
    if (e.key !== 'Tab') return;
    const focusables = getFocusableElements(container);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function initHeaderAndScrollTop() {
    const header = document.getElementById('site-header');
    const backToTop = document.getElementById('back-to-top');

    function onScroll() {
      const y = window.scrollY || window.pageYOffset;
      if (header && !header.classList.contains('always-solid')) {
        header.classList.toggle('scrolled', y > 40);
      }
      if (backToTop) {
        backToTop.classList.toggle('visible', y > 420);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (backToTop) {
      backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  function initMobileDrawer() {
    const toggleBtn = document.getElementById('menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    const closeBtn = document.getElementById('mobile-close');

    if (!toggleBtn || !drawer) return;

    function setOpen(open) {
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      toggleBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
      if (open && closeBtn) {
        closeBtn.focus();
      } else if (!open) {
        toggleBtn.focus();
      }
    }

    toggleBtn.addEventListener('click', () => setOpen(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));

    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) setOpen(false);
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (!drawer.classList.contains('open')) return;
      if (e.key === 'Escape') {
        setOpen(false);
      } else {
        trapTabKey(e, drawer);
      }
    });
  }

  function initLanguageToggle() {
    const buttons = document.querySelectorAll('[data-lang-toggle]');
    if (!buttons.length) return;

    function applyLang(lang) {
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
      document.documentElement.setAttribute('lang', lang);

      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) {
          el.textContent = dict[key];
        }
      });

      buttons.forEach((btn) => {
        btn.textContent = lang === 'ml' ? 'EN' : '\u0d2e\u0d32\u0d2f\u0d3e\u0d33\u0d02';
        btn.setAttribute(
          'aria-label',
          lang === 'ml' ? 'Switch language to English' : 'Switch language to Malayalam'
        );
        btn.setAttribute('aria-pressed', String(lang === 'ml'));
      });
    }

    const saved = localStorage.getItem('elamthottam_lang') || 'en';
    applyLang(saved);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('lang') || 'en';
        const next = current === 'ml' ? 'en' : 'ml';
        localStorage.setItem('elamthottam_lang', next);
        applyLang(next);
      });
    });
  }

  function initDynamicDates() {
    const year = new Date().getFullYear();

    document.querySelectorAll('.current-year').forEach((el) => {
      el.textContent = String(year);
    });

    const sebastianEl = document.getElementById('sebastian-date');
    if (sebastianEl) {
      sebastianEl.textContent = padDay(getLastSundayOfMonth(year, 0));
    }

    const antonyEl = document.getElementById('antony-date');
    if (antonyEl) {
      antonyEl.textContent = padDay(getLastSundayOfMonth(year, 10));
    }
  }

  function initScheduleFilters() {
    const filterButtons = document.querySelectorAll('[data-schedule-filter]');
    const scheduleCards = document.querySelectorAll('[data-schedule-day]');
    if (!filterButtons.length || !scheduleCards.length) return;

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-schedule-filter');

        filterButtons.forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });

        scheduleCards.forEach((card) => {
          const day = card.getAttribute('data-schedule-day');
          const visible = filter === 'all' || day === filter;
          card.classList.toggle('hidden', !visible);
        });
      });
    });
  }

  function initTodayScheduleHighlight() {
    const cards = document.querySelectorAll('[data-schedule-day]');
    if (!cards.length) return;

    const dayIndex = new Date().getDay();
    let todayKey = 'weekday';
    if (dayIndex === 0) todayKey = 'sunday';
    else if (dayIndex === 3) todayKey = 'wednesday';
    else if (dayIndex === 4) todayKey = 'thursday';

    cards.forEach((card) => {
      if (card.getAttribute('data-schedule-day') === todayKey) {
        card.classList.add('is-today');
        const heading = card.querySelector('.schedule-card-head h3');
        if (heading && !heading.querySelector('.today-badge')) {
          const badge = document.createElement('span');
          badge.className = 'today-badge';
          badge.textContent = 'Today';
          heading.appendChild(badge);
        }
      }
    });
  }

  function initVicarSearch() {
    const input = document.getElementById('vicar-search');
    const items = document.querySelectorAll('.vicar-timeline-item');
    const countEl = document.getElementById('vicar-count');
    if (!input || !items.length) return;

    function updateFilter() {
      const q = input.value.trim().toLowerCase();
      let shown = 0;

      items.forEach((item) => {
        const text = item.textContent.toLowerCase();
        const match = !q || text.includes(q);
        item.classList.toggle('hidden', !match);
        if (match) shown += 1;
      });

      if (countEl) {
        countEl.textContent = `${shown} of ${items.length} former vicars`;
      }
    }

    input.addEventListener('input', updateFilter);
    updateFilter();
  }

  function initVideoModal() {
    const modal = document.getElementById('video-modal');
    const frame = document.getElementById('video-modal-frame');
    const titleEl = document.getElementById('video-modal-title');
    const closeBtn = document.getElementById('video-modal-close');
    const triggers = document.querySelectorAll('[data-video-embed]');

    if (!modal || !frame || !triggers.length) return;
    let lastTrigger = null;

    function openModal(url, title, triggerEl) {
      lastTrigger = triggerEl || null;
      if (titleEl) titleEl.textContent = title || 'Parish Video';
      frame.src = url;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      frame.src = '';
      document.body.style.overflow = '';
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }

    triggers.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openModal(btn.getAttribute('data-video-embed'), btn.getAttribute('data-video-title'), btn);
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'Escape') {
        closeModal();
      } else {
        trapTabKey(e, modal);
      }
    });
  }

  function initGalleryModal() {
    const modal = document.getElementById('gallery-modal');
    const imgEl = document.getElementById('gallery-modal-img');
    const titleEl = document.getElementById('gallery-modal-title');
    const captionEl = document.getElementById('gallery-modal-caption');
    const closeBtn = document.getElementById('gallery-modal-close');
    const prevBtn = document.getElementById('gallery-prev');
    const nextBtn = document.getElementById('gallery-next');
    const items = Array.from(document.querySelectorAll('[data-gallery-src]'));

    if (!modal || !imgEl || !items.length) return;
    let currentIndex = 0;
    let lastTrigger = null;

    function renderItem(idx) {
      currentIndex = (idx + items.length) % items.length;
      const item = items[currentIndex];
      imgEl.src = item.getAttribute('data-gallery-src');
      imgEl.alt = item.getAttribute('data-gallery-title') || '';
      if (titleEl) titleEl.textContent = item.getAttribute('data-gallery-title') || 'Parish Gallery';
      if (captionEl) captionEl.textContent = item.getAttribute('data-gallery-caption') || '';
    }

    function openGallery(idx, triggerEl) {
      lastTrigger = triggerEl || null;
      renderItem(idx);
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function closeGallery() {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      imgEl.src = '';
      document.body.style.overflow = '';
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }

    items.forEach((btn, idx) => {
      btn.addEventListener('click', () => openGallery(idx, btn));
    });

    if (prevBtn) prevBtn.addEventListener('click', () => renderItem(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => renderItem(currentIndex + 1));
    if (closeBtn) closeBtn.addEventListener('click', closeGallery);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeGallery();
    });

    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'Escape') closeGallery();
      else if (e.key === 'ArrowLeft') renderItem(currentIndex - 1);
      else if (e.key === 'ArrowRight') renderItem(currentIndex + 1);
      else trapTabKey(e, modal);
    });
  }

  function initTocScrollSpy() {
    const tocLinks = document.querySelectorAll('.toc-list a[href^="#"]');
    if (!tocLinks.length) return;

    const sections = Array.from(tocLinks)
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            tocLinks.forEach((link) => {
              link.classList.toggle('active', link.getAttribute('href') === id);
            });
          }
        });
      },
      { rootMargin: '-22% 0px -65% 0px' }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHeaderAndScrollTop();
    initMobileDrawer();
    initLanguageToggle();
    initDynamicDates();
    initScheduleFilters();
    initTodayScheduleHighlight();
    initVicarSearch();
    initVideoModal();
    initGalleryModal();
    initTocScrollSpy();
  });
})();
