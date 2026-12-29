/**
 * Elamthottam Pally — Progressive Web App (PWA) Controller
 *
 * - Registers ./sw.js for offline support & instant repeat loads.
 * - Handles the "Install App" prompt cleanly on Android/Desktop (beforeinstallprompt)
 *   and shows a concise "Add to Home Screen" guide on iOS Safari.
 * - Surfaces subtle online/offline status feedback via an accessible toast.
 */
(function () {
  'use strict';

  var deferredPrompt = null;

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIosSafari() {
    var ua = window.navigator.userAgent || '';
    var isIos = /iPad|iPhone|iPod/.test(ua);
    var isWebKit = /WebKit/i.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
    return isIos && isWebKit;
  }

  function getLang() {
    return document.documentElement.getAttribute('lang') === 'ml' ? 'ml' : 'en';
  }

  function showToast(msg, variant) {
    var existing = document.getElementById('pwa-toast');
    if (existing) existing.remove();
    var toast = document.createElement('div');
    toast.id = 'pwa-toast';
    toast.className = 'pwa-toast' + (variant ? ' pwa-toast--' + variant : '');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = msg;
    document.body.appendChild(toast);
    requestAnimationFrame(function () {
      toast.classList.add('is-visible');
    });
    setTimeout(function () {
      toast.classList.remove('is-visible');
      setTimeout(function () { if (toast.parentNode) toast.remove(); }, 300);
    }, 3600);
  }

  function showIosInstallTip() {
    var isMl = getLang() === 'ml';
    var msg = isMl
      ? 'ഇൻസ്റ്റാൾ ചെയ്യാൻ Safari-യിലെ Share (□↑) അമർത്തി “Add to Home Screen” തിരഞ്ഞെടുക്കുക.'
      : 'To install on iPhone/iPad: tap Share (□↑) in Safari, then choose “Add to Home Screen”.';
    showToast(msg, 'info');
  }

  function updateInstallButtons() {
    var buttons = document.querySelectorAll('[data-pwa-install]');
    var installed = isStandalone();
    var canShow = !installed && (Boolean(deferredPrompt) || isIosSafari());
    buttons.forEach(function (btn) {
      btn.hidden = !canShow;
    });
  }

  function initInstallButtons() {
    document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function (choice) {
            if (choice && choice.outcome === 'accepted') {
              showToast(
                getLang() === 'ml' ? 'ഇളന്തോട്ടം പള്ളി ആപ്പ് ഇൻസ്റ്റാൾ ചെയ്തു!' : 'Elamthottam Pally app installed!',
                'success'
              );
            }
            deferredPrompt = null;
            updateInstallButtons();
          });
        } else if (isIosSafari()) {
          showIosInstallTip();
        }
      });
    });

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      updateInstallButtons();
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      updateInstallButtons();
    });

    updateInstallButtons();
  }

  function initConnectivityToasts() {
    window.addEventListener('offline', function () {
      showToast(
        getLang() === 'ml'
          ? 'നിങ്ങൾ ഓഫ്‌ലൈനാണ് — സേവ് ചെയ്ത വിവരങ്ങൾ തുടർന്നും കാണാം.'
          : 'You are offline — saved parish info stays available.',
        'warn'
      );
    });
    window.addEventListener('online', function () {
      showToast(
        getLang() === 'ml' ? 'ഇന്റർനെറ്റ് കണക്ഷൻ തിരികെ ലഭിച്ചു.' : 'Back online — live updates resumed.',
        'success'
      );
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return;
    }
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {
        /* Silently skip SW registration errors */
      });
    });
  }

  registerServiceWorker();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initInstallButtons();
      initConnectivityToasts();
    });
  } else {
    initInstallButtons();
    initConnectivityToasts();
  }
})();
