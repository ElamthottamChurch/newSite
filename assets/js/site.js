/**
 * St. Antony the Abbot Church, Elamthottam
 * Site interactivity: navigation, liturgy filters, dynamic feast dates, vicar search, and video modal
 */
(function () {
  'use strict';

  function padDay(n) {
    return String(n).padStart(2, '0');
  }

  function getLastSundayOfMonth(year, monthIndex) {
    const lastDay = new Date(year, monthIndex + 1, 0);
    return lastDay.getDate() - lastDay.getDay();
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
      if (e.key === 'Escape' && drawer.classList.contains('open')) {
        setOpen(false);
      }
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
      if (e.key === 'Escape' && modal.classList.contains('open')) {
        closeModal();
      }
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

  function initTodayScheduleHighlight() {
    const cards = document.querySelectorAll('[data-schedule-day]');
    if (!cards.length) return;

    const dayIndex = new Date().getDay(); // 0 = Sun, 3 = Wed, 4 = Thu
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

  document.addEventListener('DOMContentLoaded', () => {
    initHeaderAndScrollTop();
    initMobileDrawer();
    initDynamicDates();
    initScheduleFilters();
    initTodayScheduleHighlight();
    initVicarSearch();
    initVideoModal();
    initTocScrollSpy();
  });
})();
