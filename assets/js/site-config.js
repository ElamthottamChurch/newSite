/**
 * External Site Configuration & Content Engine — St. Antony the Abbot Church, Elamthottam
 *
 * Reads:
 *   1. assets/data/content.json      — ALL site writings (English & Malayalam)
 *      (+ optional externalContentUrl for hosting all writings remotely as JSON)
 *   2. assets/data/site-config.json  — Theme colors, banner, sections, contact, resources, stats, overrides
 *      (+ optional externalConfigUrl or externalConfigSheetUrl for live Google Sheet edits)
 *
 * Safe by design:
 *   - Strictly validates CSS hex colors and URL schemes (blocks javascript:/data:).
 *   - Uses textContent for all plain-text updates.
 *   - Sanitizes any remote HTML override to an explicit tag allowlist with zero attributes.
 *   - Falls back gracefully to static HTML + local i18n-ml.js when offline or via file://.
 */
(function () {
  'use strict';

  var CACHE_KEY = 'elamthottam_site_config_cache_v2';
  var CONTENT_CACHE_KEY = 'elamthottam_site_content_cache_v1';
  var BANNER_DISMISS_PREFIX = 'elamthottam_banner_dismissed_';
  var LOCAL_CONFIG_PATH = 'assets/data/site-config.json';
  var LOCAL_CONTENT_PATH = 'assets/data/content.json';

  var THEME_VAR_MAP = {
    bgIvory: '--bg-ivory',
    bgCream: '--bg-cream',
    bgWhite: '--bg-white',
    navy950: '--navy-950',
    navy900: '--navy-900',
    navy800: '--navy-800',
    navy700: '--navy-700',
    goldBtn: '--gold-btn',
    gold600: '--gold-600',
    gold500: '--gold-500',
    gold400: '--gold-400',
    gold100: '--gold-100',
    terracotta: '--terracotta',
    ink900: '--ink-900',
    ink700: '--ink-700',
    ink500: '--ink-500'
  };

  var SECTION_SELECTOR_MAP = {
    stats: '.stats-strip',
    timings: '#timings',
    feasts: '[data-config-section="feasts"]',
    clergy: '[data-config-section="clergy"]',
    ministries: '#ministries',
    resources: '[data-config-section="resources"]',
    gallery: '#gallery',
    visit: '#visit',
    news: '#news'
  };

  var DEFAULTS = {
    phone: '+91 94471 35059',
    email: 'babbapallyelamthottam@gmail.com',
    facebookUrl: 'https://www.facebook.com/share/1DaExqZxU9/?mibextid=wwXIfr',
    youtubeUrl: 'https://www.youtube.com/@elamthottampally2721',
    novenaVideoUrl: 'https://youtu.be/dCQ-IJFHaPE?si=Vu0UeMtzvaSwKn72',
    bulletinDownloadUrl: 'https://drive.usercontent.google.com/download?id=14UWaIhaO_zEywO86utezky40IxQ1mhi5&export=download&confirm=t',
    bulletinShareUrl: 'https://drive.google.com/file/d/14UWaIhaO_zEywO86utezky40IxQ1mhi5/view'
  };

  var SAFE_HTML_TAGS = { STRONG: true, EM: true, B: true, I: true, BR: true, SUP: true, SUB: true, SPAN: true };

  function isSafeColor(val) {
    return typeof val === 'string' && /^#[0-9a-f]{3,8}$/i.test(val.trim());
  }

  function isSafeUrl(val) {
    if (typeof val !== 'string') return false;
    var s = val.trim();
    if (!s) return false;
    return /^(https?:\/\/|mailto:|tel:|#|\/?[a-zA-Z0-9_./-]+\.html(?:[?#].*)?$)/i.test(s);
  }

  function isSafeTel(val) {
    return typeof val === 'string' && /^[+0-9()\s-]{5,30}$/.test(val.trim());
  }

  function isSafeEmail(val) {
    return typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  }

  function toBool(val) {
    if (typeof val === 'boolean') return val;
    var s = String(val || '').trim().toLowerCase();
    if (s === 'true' || s === 'yes' || s === '1' || s === 'on' || s === 'show') return true;
    if (s === 'false' || s === 'no' || s === '0' || s === 'off' || s === 'hide') return false;
    return null;
  }

  function getLang() {
    return document.documentElement.getAttribute('lang') === 'ml' ? 'ml' : 'en';
  }

  function readCache(key, ttlMs) {
    try {
      var raw = window.sessionStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.ts || !parsed.data) return null;
      if (Date.now() - parsed.ts > ttlMs) return null;
      return parsed.data;
    } catch {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      window.sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data: data }));
    } catch {
      /* Ignore privacy-mode or quota errors */
    }
  }

  function deepMerge(base, extra) {
    var out = Object.assign({}, base);
    if (!extra || typeof extra !== 'object') return out;
    Object.keys(extra).forEach(function (key) {
      var bv = out[key];
      var ev = extra[key];
      if (
        bv && ev &&
        typeof bv === 'object' && !Array.isArray(bv) &&
        typeof ev === 'object' && !Array.isArray(ev)
      ) {
        out[key] = deepMerge(bv, ev);
      } else if (ev !== undefined) {
        out[key] = ev;
      }
    });
    return out;
  }

  /**
   * Sanitize an HTML fragment to a tiny allowlist of inline formatting tags
   * with all attributes stripped (prevents XSS from remote JSON/Sheet strings).
   */
  function sanitizeInlineHtml(raw) {
    var template = document.createElement('template');
    template.innerHTML = String(raw || '');

    function cleanNode(node) {
      var children = Array.prototype.slice.call(node.childNodes);
      children.forEach(function (child) {
        if (child.nodeType === 1) {
          var tag = child.tagName;
          if (!SAFE_HTML_TAGS[tag]) {
            // Unwrap disallowed elements as plain text
            var textNode = document.createTextNode(child.textContent || '');
            node.replaceChild(textNode, child);
            return;
          }
          // Strip every attribute
          Array.prototype.slice.call(child.attributes).forEach(function (attr) {
            child.removeAttribute(attr.name);
          });
          cleanNode(child);
        } else if (child.nodeType === 8) {
          node.removeChild(child);
        }
      });
    }

    cleanNode(template.content);
    return template.innerHTML;
  }

  function parseGvizTable(rawText) {
    var text = String(rawText || '');
    var jsonMatch = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/);
    if (!jsonMatch || !jsonMatch[1]) return [];
    var payload = JSON.parse(jsonMatch[1]);
    var table = payload && payload.table;
    if (!table || !Array.isArray(table.rows)) return [];
    var cols = (table.cols || []).map(function (c) {
      return String((c && (c.label || c.id)) || '').trim().toLowerCase();
    });
    return table.rows.map(function (r) {
      var obj = {};
      (r.c || []).forEach(function (cell, idx) {
        var colName = cols[idx] || ('col' + idx);
        var val = cell ? (cell.f !== undefined && cell.f !== null ? cell.f : cell.v) : '';
        obj[colName] = val === null || val === undefined ? '' : String(val).trim();
      });
      return obj;
    });
  }

  function rowsToConfigPatch(rows) {
    var patch = {
      theme: {},
      banner: { text: {}, linkLabel: {} },
      sections: {},
      contact: {},
      resources: {},
      stats: {},
      textOverrides: { en: {}, ml: {} }
    };

    rows.forEach(function (row) {
      var key = String(row.key || row.setting || row.col0 || '').trim();
      if (!key) return;
      var en = String(row.en !== undefined ? row.en : (row.value !== undefined ? row.value : (row.col1 || ''))).trim();
      var ml = String(row.ml !== undefined ? row.ml : (row.col2 || '')).trim();
      if (!en && !ml) return;

      if (key.indexOf('theme.') === 0) {
        var tk = key.slice(6);
        if (THEME_VAR_MAP[tk] && isSafeColor(en)) patch.theme[tk] = en;
      } else if (key === 'banner.enabled') {
        var be = toBool(en);
        if (be !== null) patch.banner.enabled = be;
      } else if (key === 'banner.dismissible') {
        var bd = toBool(en);
        if (bd !== null) patch.banner.dismissible = bd;
      } else if (key === 'banner.style') {
        if (/^(gold|navy|terracotta)$/i.test(en)) patch.banner.style = en.toLowerCase();
      } else if (key === 'banner.text') {
        if (en) patch.banner.text.en = en;
        if (ml) patch.banner.text.ml = ml;
      } else if (key === 'banner.linkUrl') {
        if (isSafeUrl(en)) patch.banner.linkUrl = en;
      } else if (key === 'banner.linkLabel') {
        if (en) patch.banner.linkLabel.en = en;
        if (ml) patch.banner.linkLabel.ml = ml;
      } else if (key.indexOf('sections.') === 0) {
        var sk = key.slice(9);
        var sv = toBool(en);
        if (sv !== null) patch.sections[sk] = sv;
      } else if (key.indexOf('contact.') === 0) {
        patch.contact[key.slice(8)] = en;
      } else if (key.indexOf('resources.') === 0) {
        patch.resources[key.slice(10)] = en;
      } else if (key.indexOf('stats.') === 0) {
        patch.stats[key.slice(6)] = en;
      } else if (key.indexOf('i18n.en.') === 0) {
        if (en) patch.textOverrides.en[key.slice(8)] = en;
      } else if (key.indexOf('i18n.ml.') === 0) {
        if (ml || en) patch.textOverrides.ml[key.slice(8)] = ml || en;
      } else {
        if (en) patch.textOverrides.en[key] = en;
        if (ml) patch.textOverrides.ml[key] = ml;
      }
    });

    return patch;
  }

  function applyTheme(theme) {
    if (!theme || typeof theme !== 'object') return;
    var rootStyle = document.documentElement.style;
    Object.keys(THEME_VAR_MAP).forEach(function (key) {
      if (isSafeColor(theme[key])) {
        rootStyle.setProperty(THEME_VAR_MAP[key], theme[key].trim());
      }
    });
  }

  function applySections(sections) {
    if (!sections || typeof sections !== 'object') return;
    Object.keys(SECTION_SELECTOR_MAP).forEach(function (key) {
      if (typeof sections[key] !== 'boolean') return;
      document.querySelectorAll(SECTION_SELECTOR_MAP[key]).forEach(function (el) {
        el.hidden = !sections[key];
      });
    });
  }

  function applyBanner(banner) {
    var existing = document.getElementById('site-banner');
    if (existing) existing.remove();
    document.body.classList.remove('has-site-banner');
    document.documentElement.style.removeProperty('--banner-offset');
    if (!banner || !banner.enabled) return;

    var lang = getLang();
    var text = (banner.text && (banner.text[lang] || banner.text.en || banner.text.ml)) || '';
    if (!text) return;

    var dismissKey = BANNER_DISMISS_PREFIX + text.slice(0, 60);
    if (banner.dismissible) {
      try {
        if (window.sessionStorage.getItem(dismissKey) === '1') return;
      } catch {
        /* ignore */
      }
    }

    var styleVariant = /^(gold|navy|terracotta)$/i.test(banner.style || '')
      ? banner.style.toLowerCase()
      : 'gold';

    var bar = document.createElement('div');
    bar.id = 'site-banner';
    bar.className = 'site-banner site-banner--' + styleVariant;
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Parish announcement banner');

    var inner = document.createElement('div');
    inner.className = 'container site-banner-inner';

    var msg = document.createElement('span');
    msg.className = 'site-banner-text';
    msg.textContent = text;
    inner.appendChild(msg);

    if (banner.linkUrl && isSafeUrl(banner.linkUrl)) {
      var link = document.createElement('a');
      link.className = 'site-banner-link';
      link.href = banner.linkUrl.trim();
      if (/^https?:\/\//i.test(banner.linkUrl.trim())) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      var label =
        (banner.linkLabel && (banner.linkLabel[lang] || banner.linkLabel.en || banner.linkLabel.ml)) ||
        (lang === 'ml' ? 'കൂടുതൽ കാണുക' : 'Learn More');
      link.textContent = label;
      inner.appendChild(link);
    }

    if (banner.dismissible !== false) {
      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'site-banner-close';
      closeBtn.setAttribute('aria-label', 'Dismiss announcement banner');
      var icon = document.createElement('i');
      icon.className = 'bi bi-x-lg';
      icon.setAttribute('aria-hidden', 'true');
      closeBtn.appendChild(icon);
      closeBtn.addEventListener('click', function () {
        bar.remove();
        document.body.classList.remove('has-site-banner');
        document.documentElement.style.removeProperty('--banner-offset');
        try {
          window.sessionStorage.setItem(dismissKey, '1');
        } catch {
          /* ignore */
        }
      });
      inner.appendChild(closeBtn);
    }

    bar.appendChild(inner);
    var header = document.getElementById('site-header');
    if (header && header.parentNode) {
      header.parentNode.insertBefore(bar, header);
    } else if (document.body.firstChild) {
      document.body.insertBefore(bar, document.body.firstChild);
    }
    var syncOffset = function () {
      if (!document.getElementById('site-banner')) return;
      document.body.classList.add('has-site-banner');
      document.documentElement.style.setProperty('--banner-offset', bar.offsetHeight + 'px');
    };
    syncOffset();
    window.addEventListener('resize', syncOffset);
  }

  function applyContact(contact) {
    if (!contact || typeof contact !== 'object') return;
    if (contact.phone && isSafeTel(contact.phone) && contact.phone.trim() !== DEFAULTS.phone) {
      var cleanTel = contact.phone.replace(/[^+0-9]/g, '');
      var defaultTel = DEFAULTS.phone.replace(/[^+0-9]/g, '');
      document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
        if (a.getAttribute('href').replace(/[^+0-9]/g, '') === defaultTel) {
          a.setAttribute('href', 'tel:' + cleanTel);
          a.textContent = contact.phone.trim();
        }
      });
    }
    if (contact.email && isSafeEmail(contact.email) && contact.email.trim() !== DEFAULTS.email) {
      var newEmail = contact.email.trim();
      document.querySelectorAll('a[href="mailto:' + DEFAULTS.email + '"]').forEach(function (a) {
        a.setAttribute('href', 'mailto:' + newEmail);
        a.textContent = newEmail;
      });
    }
    if (contact.facebookUrl && isSafeUrl(contact.facebookUrl) && contact.facebookUrl.trim() !== DEFAULTS.facebookUrl) {
      document.querySelectorAll('a[href="' + DEFAULTS.facebookUrl + '"]').forEach(function (a) {
        a.setAttribute('href', contact.facebookUrl.trim());
      });
    }
    if (contact.youtubeUrl && isSafeUrl(contact.youtubeUrl) && contact.youtubeUrl.trim() !== DEFAULTS.youtubeUrl) {
      document.querySelectorAll('a[href="' + DEFAULTS.youtubeUrl + '"]').forEach(function (a) {
        a.setAttribute('href', contact.youtubeUrl.trim());
      });
    }
  }

  function applyResources(resources) {
    if (!resources || typeof resources !== 'object') return;
    if (resources.novenaVideoUrl && isSafeUrl(resources.novenaVideoUrl) && resources.novenaVideoUrl !== DEFAULTS.novenaVideoUrl) {
      document.querySelectorAll('a[href="' + DEFAULTS.novenaVideoUrl + '"]').forEach(function (a) {
        a.setAttribute('href', resources.novenaVideoUrl.trim());
      });
    }
    if (resources.bulletinDownloadUrl && isSafeUrl(resources.bulletinDownloadUrl) && resources.bulletinDownloadUrl !== DEFAULTS.bulletinDownloadUrl) {
      document.querySelectorAll('a[href="' + DEFAULTS.bulletinDownloadUrl + '"]').forEach(function (a) {
        a.setAttribute('href', resources.bulletinDownloadUrl.trim());
      });
    }
    if (resources.bulletinShareUrl && isSafeUrl(resources.bulletinShareUrl) && resources.bulletinShareUrl !== DEFAULTS.bulletinShareUrl) {
      var copyBtn = document.getElementById('pdf-copy-link');
      if (copyBtn) copyBtn.setAttribute('data-share-url', resources.bulletinShareUrl.trim());
      document.querySelectorAll('a[href="' + DEFAULTS.bulletinShareUrl + '"]').forEach(function (a) {
        a.setAttribute('href', resources.bulletinShareUrl.trim());
      });
    }
  }

  function applyStats(stats) {
    if (!stats || typeof stats !== 'object') return;
    var cells = document.querySelectorAll('.stats-grid .stat-cell .stat-value');
    if (cells.length < 4) return;
    if (stats.year && String(stats.year).trim() !== '1872') cells[0].textContent = String(stats.year).trim();
    if (stats.families && String(stats.families).trim() !== '350+') cells[1].textContent = String(stats.families).trim();
    if (stats.wards && String(stats.wards).trim() !== '17') cells[2].textContent = String(stats.wards).trim();
    if (stats.eparchyRank && String(stats.eparchyRank).trim()) cells[3].textContent = String(stats.eparchyRank).trim();
  }

  function syncDictionariesAndApplyText() {
    var content = window.ELAMTHOTTAM_CONTENT || { en: {}, ml: {} };
    var config = window.ELAMTHOTTAM_SITE_CONFIG || {};
    var overrides = config.textOverrides || { en: {}, ml: {} };

    var enMerged = Object.assign({}, content.en || {}, overrides.en || {});
    var mlMerged = Object.assign({}, content.ml || {}, overrides.ml || {});

    // Expose EN dictionary for site.js applyLang() on EN <-> ML switches
    window.ELAMTHOTTAM_CONTENT_EN = enMerged;

    // Update ML dictionary in-place so site.js (which holds reference) reads JSON values
    if (window.ELAMTHOTTAM_I18N_ML) {
      Object.keys(mlMerged).forEach(function (key) {
        var val = String(mlMerged[key]);
        // Sanitize HTML keys coming from remote/overrides to prevent XSS
        window.ELAMTHOTTAM_I18N_ML[key] = /Html$/i.test(key) ? sanitizeInlineHtml(val) : val;
      });
    }

    var lang = getLang();
    var active = lang === 'ml' ? mlMerged : enMerged;

    var titleKey = document.documentElement.getAttribute('data-page-title-key');
    if (titleKey && active[titleKey]) {
      document.title = String(active[titleKey]);
    }

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (Object.prototype.hasOwnProperty.call(active, k)) {
        el.textContent = String(active[k]);
      }
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-html');
      if (Object.prototype.hasOwnProperty.call(active, k)) {
        el.innerHTML = sanitizeInlineHtml(String(active[k]));
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-placeholder');
      if (Object.prototype.hasOwnProperty.call(active, k)) {
        el.setAttribute('placeholder', String(active[k]));
      }
    });

    document.querySelectorAll('[data-i18n-video-title]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-video-title');
      if (Object.prototype.hasOwnProperty.call(active, k)) {
        el.setAttribute('data-video-title', String(active[k]));
      }
    });

    document.querySelectorAll('[data-i18n-gallery-title]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-gallery-title');
      if (Object.prototype.hasOwnProperty.call(active, k)) {
        el.setAttribute('data-gallery-title', String(active[k]));
      }
    });

    document.querySelectorAll('[data-i18n-gallery-caption]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-gallery-caption');
      if (Object.prototype.hasOwnProperty.call(active, k)) {
        el.setAttribute('data-gallery-caption', String(active[k]));
      }
    });
  }

  function applyFullConfig(config) {
    if (!config || typeof config !== 'object') return;
    window.ELAMTHOTTAM_SITE_CONFIG = config;
    applyTheme(config.theme);
    applySections(config.sections);
    applyBanner(config.banner);
    applyContact(config.contact);
    applyResources(config.resources);
    applyStats(config.stats);
    syncDictionariesAndApplyText();
    document.dispatchEvent(new CustomEvent('site-config:applied', { detail: config }));
  }

  function fetchWithTimeout(url, timeoutMs) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function loadContentJson(cacheMinutes) {
    return fetch(LOCAL_CONTENT_PATH)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (localContent) {
        if (!localContent) return;
        window.ELAMTHOTTAM_CONTENT = localContent;
        syncDictionariesAndApplyText();
        document.dispatchEvent(new CustomEvent('site-content:loaded', { detail: localContent }));

        var extContentUrl = typeof localContent.externalContentUrl === 'string' ? localContent.externalContentUrl.trim() : '';
        if (!/^https:\/\//i.test(extContentUrl)) return;

        var ttlMs = Math.max(Number(cacheMinutes) || 5, 1) * 60 * 1000;
        var cached = readCache(CONTENT_CACHE_KEY, ttlMs);
        if (cached) {
          window.ELAMTHOTTAM_CONTENT = deepMerge(localContent, cached);
          syncDictionariesAndApplyText();
          return;
        }

        return fetchWithTimeout(extContentUrl, 4500)
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (remoteContent) {
            if (!remoteContent || typeof remoteContent !== 'object') return;
            writeCache(CONTENT_CACHE_KEY, remoteContent);
            window.ELAMTHOTTAM_CONTENT = deepMerge(localContent, remoteContent);
            syncDictionariesAndApplyText();
          })
          .catch(function () {
            /* Keep local content.json gracefully if remote URL is unreachable */
          });
      })
      .catch(function () {
        /* Keep static HTML + i18n-ml.js fallback when offline or via file:// */
      });
  }

  function initSiteConfig() {
    fetch(LOCAL_CONFIG_PATH)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (localCfg) {
        var cacheMins = (localCfg && localCfg.cacheMinutes) || 5;
        loadContentJson(cacheMins);
        if (!localCfg) return;
        applyFullConfig(localCfg);

        var extJsonUrl = typeof localCfg.externalConfigUrl === 'string' ? localCfg.externalConfigUrl.trim() : '';
        var extSheetUrl = typeof localCfg.externalConfigSheetUrl === 'string' ? localCfg.externalConfigSheetUrl.trim() : '';
        if (!/^https:\/\//i.test(extJsonUrl) && !/^https:\/\//i.test(extSheetUrl)) return;

        var ttlMs = Math.max(Number(cacheMins), 1) * 60 * 1000;
        var cached = readCache(CACHE_KEY, ttlMs);
        if (cached) {
          applyFullConfig(deepMerge(localCfg, cached));
          return;
        }

        var remotePromise = /^https:\/\//i.test(extJsonUrl)
          ? fetchWithTimeout(extJsonUrl, 4500).then(function (r) { return r.ok ? r.json() : null; })
          : fetchWithTimeout(extSheetUrl, 4500)
              .then(function (r) { return r.ok ? r.text() : ''; })
              .then(function (txt) {
                var rows = parseGvizTable(txt);
                return rows.length ? rowsToConfigPatch(rows) : null;
              });

        remotePromise
          .then(function (remotePatch) {
            if (!remotePatch) return;
            writeCache(CACHE_KEY, remotePatch);
            applyFullConfig(deepMerge(localCfg, remotePatch));
          })
          .catch(function () {
            /* Keep local site-config.json gracefully if remote source is unreachable */
          });
      })
      .catch(function () {
        loadContentJson(5);
      });

    // Re-apply banner & JSON text on EN/ML toggle
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-lang-toggle]') : null;
      if (!btn) return;
      setTimeout(function () {
        if (window.ELAMTHOTTAM_SITE_CONFIG) applyBanner(window.ELAMTHOTTAM_SITE_CONFIG.banner);
        syncDictionariesAndApplyText();
      }, 0);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteConfig);
  } else {
    initSiteConfig();
  }
})();
