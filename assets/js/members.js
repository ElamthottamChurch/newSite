/**
 * Elamthottam Pally — Invite-Only Members Portal (Firebase Auth + Cloud Firestore)
 *
 * Security model:
 * - Zero public self-signup UI.
 * - Real access control is enforced server-side by firestore.rules:
 *     * Verified email required (email_verified == true).
 *     * Active membership checked against /allowedMembers/{emailLower}.
 *     * Admin-only writes for notices, documents, and approved member list.
 * - Strict DOM rendering via textContent (never injects untrusted innerHTML).
 */
(function () {
  'use strict';

  var cfg = window.ELAMTHOTTAM_FIREBASE_CONFIG || {};
  var el = function (id) { return document.getElementById(id); };

  var cards = {
    setup: el('members-setup-card'),
    loading: el('members-loading'),
    auth: el('members-auth-card'),
    verify: el('members-verify-card'),
    denied: el('members-denied-card'),
    dashboard: el('members-dashboard')
  };

  function isConfigured() {
    return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
  }

  function showOnly(name) {
    Object.keys(cards).forEach(function (key) {
      if (cards[key]) cards[key].hidden = key !== name;
    });
  }

  function setStatus(id, msg, type) {
    var node = el(id);
    if (!node) return;
    node.textContent = msg;
    node.classList.remove('is-success', 'is-error');
    if (type === 'error') node.classList.add('is-error');
    if (type === 'success') node.classList.add('is-success');
  }

  function isHttpsUrl(url) {
    try {
      var u = new URL(String(url || '').trim());
      return u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function formatDate(ts) {
    if (!ts || typeof ts.toDate !== 'function') return '';
    try {
      return ts.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return '';
    }
  }

  function friendlyAuthError(err) {
    var code = (err && err.code) || '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password.';
    }
    if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a moment and try again.';
    if (code === 'auth/popup-closed-by-user') return 'Sign-in window was closed.';
    if (code === 'auth/unauthorized-domain') return 'This domain is not yet added to Firebase Authorized Domains.';
    return (err && err.message) || 'Authentication failed.';
  }

  function init() {
    if (!isConfigured() || typeof window.firebase === 'undefined') {
      showOnly('setup');
      return;
    }

    var firebase = window.firebase;
    if (!firebase.apps.length) {
      firebase.initializeApp(cfg);
    }
    var auth = firebase.auth();
    var db = firebase.firestore();
    var googleProvider = new firebase.auth.GoogleAuthProvider();
    var serverTimestamp = firebase.firestore.FieldValue.serverTimestamp;

    var currentUser = null;

    document.querySelectorAll('[data-members-signout]').forEach(function (btn) {
      btn.addEventListener('click', function () { auth.signOut(); });
    });

    var googleBtn = el('btn-google-signin');
    if (googleBtn) {
      googleBtn.addEventListener('click', function () {
        setStatus('auth-status', 'Opening Google Sign-In…', '');
        auth.signInWithPopup(googleProvider).catch(function (err) {
          setStatus('auth-status', friendlyAuthError(err), 'error');
        });
      });
    }

    var emailForm = el('email-signin-form');
    if (emailForm) {
      emailForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var email = String(el('member-email').value || '').trim();
        var password = String(el('member-password').value || '');
        if (!email || !password) {
          setStatus('auth-status', 'Please enter both email and password.', 'error');
          return;
        }
        setStatus('auth-status', 'Signing in…', '');
        auth.signInWithEmailAndPassword(email, password)
          .then(function () { emailForm.reset(); })
          .catch(function (err) { setStatus('auth-status', friendlyAuthError(err), 'error'); });
      });
    }

    var forgotBtn = el('btn-forgot-password');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', function () {
        var email = String(el('member-email').value || '').trim();
        if (!email) {
          setStatus('auth-status', 'Enter your email address first, then click Forgot password.', 'error');
          el('member-email').focus();
          return;
        }
        auth.sendPasswordResetEmail(email)
          .then(function () {
            setStatus('auth-status', 'Password reset email sent if that account exists.', 'success');
          })
          .catch(function (err) { setStatus('auth-status', friendlyAuthError(err), 'error'); });
      });
    }

    var resendBtn = el('btn-resend-verify');
    if (resendBtn) {
      resendBtn.addEventListener('click', function () {
        if (!auth.currentUser) return;
        auth.currentUser.sendEmailVerification()
          .then(function () {
            setStatus('verify-status', 'Verification email sent! Check your inbox.', 'success');
          })
          .catch(function (err) { setStatus('verify-status', friendlyAuthError(err), 'error'); });
      });
    }

    var refreshBtn = el('btn-verify-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        if (!auth.currentUser) return;
        auth.currentUser.reload()
          .then(function () { return auth.currentUser.getIdToken(true); })
          .then(function () {
            if (auth.currentUser.emailVerified) {
              location.reload();
            } else {
              setStatus('verify-status', 'Email is still unverified. Click the link in your inbox first.', 'error');
            }
          })
          .catch(function (err) { setStatus('verify-status', friendlyAuthError(err), 'error'); });
      });
    }

    function loadNotices(isAdmin) {
      var list = el('member-notices-list');
      list.textContent = '';
      return db.collection('memberNotices').orderBy('createdAt', 'desc').get().then(function (snap) {
        if (snap.empty) {
          var empty = document.createElement('p');
          empty.className = 'members-muted';
          empty.textContent = 'No private notices yet.';
          list.appendChild(empty);
          return;
        }
        snap.forEach(function (docSnap) {
          var d = docSnap.data();
          var item = document.createElement('article');
          item.className = 'members-item';

          var meta = document.createElement('div');
          meta.className = 'members-item-meta';
          var badge = document.createElement('span');
          badge.className = 'feast-tag';
          badge.textContent = d.category || 'general';
          meta.appendChild(badge);
          var dt = formatDate(d.createdAt);
          if (dt) {
            var span = document.createElement('span');
            span.className = 'news-date';
            span.textContent = dt;
            meta.appendChild(span);
          }

          var title = document.createElement('h4');
          title.textContent = d.title || '';
          var body = document.createElement('p');
          body.textContent = d.body || '';

          item.appendChild(meta);
          item.appendChild(title);
          item.appendChild(body);

          if (isAdmin) {
            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'members-del-btn';
            del.textContent = 'Delete';
            del.addEventListener('click', function () {
              db.collection('memberNotices').doc(docSnap.id).delete().then(function () {
                return loadNotices(isAdmin);
              });
            });
            item.appendChild(del);
          }
          list.appendChild(item);
        });
      });
    }

    function loadDocuments(isAdmin) {
      var list = el('member-docs-list');
      list.textContent = '';
      return db.collection('memberDocuments').orderBy('createdAt', 'desc').get().then(function (snap) {
        if (snap.empty) {
          var empty = document.createElement('p');
          empty.className = 'members-muted';
          empty.textContent = 'No private documents yet.';
          list.appendChild(empty);
          return;
        }
        snap.forEach(function (docSnap) {
          var d = docSnap.data();
          var item = document.createElement('article');
          item.className = 'members-item';

          var title = document.createElement('h4');
          title.textContent = d.title || '';
          item.appendChild(title);

          if (d.description) {
            var desc = document.createElement('p');
            desc.textContent = d.description;
            item.appendChild(desc);
          }

          if (isHttpsUrl(d.url)) {
            var link = document.createElement('a');
            link.className = 'news-link';
            link.href = d.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = 'Open Document →';
            item.appendChild(link);
          }

          if (isAdmin) {
            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'members-del-btn';
            del.textContent = 'Delete';
            del.addEventListener('click', function () {
              db.collection('memberDocuments').doc(docSnap.id).delete().then(function () {
                return loadDocuments(isAdmin);
              });
            });
            item.appendChild(del);
          }
          list.appendChild(item);
        });
      });
    }

    function loadAllowedMembers() {
      var list = el('admin-members-list');
      list.textContent = '';
      return db.collection('allowedMembers').get().then(function (snap) {
        snap.forEach(function (docSnap) {
          var d = docSnap.data();
          var row = document.createElement('div');
          row.className = 'members-mini-row';
          var label = document.createElement('span');
          label.textContent = d.email + ' (' + d.role + (d.active ? '' : ', disabled') + ')';
          row.appendChild(label);
          if (d.email !== String(currentUser.email || '').toLowerCase()) {
            var rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'members-del-btn';
            rm.textContent = 'Remove';
            rm.addEventListener('click', function () {
              db.collection('allowedMembers').doc(docSnap.id).delete().then(loadAllowedMembers);
            });
            row.appendChild(rm);
          }
          list.appendChild(row);
        });
      });
    }

    var noticeForm = el('admin-notice-form');
    if (noticeForm) {
      noticeForm.addEventListener('submit', function (e) {
        e.preventDefault();
        db.collection('memberNotices').add({
          title: String(el('adm-notice-title').value || '').trim(),
          category: String(el('adm-notice-cat').value || 'general'),
          body: String(el('adm-notice-body').value || '').trim(),
          authorUid: currentUser.uid,
          authorEmail: currentUser.email,
          createdAt: serverTimestamp()
        })
          .then(function () {
            noticeForm.reset();
            setStatus('admin-status', 'Private notice published.', 'success');
            return loadNotices(true);
          })
          .catch(function (err) { setStatus('admin-status', (err && err.message) || 'Failed to publish notice.', 'error'); });
      });
    }

    var docForm = el('admin-doc-form');
    if (docForm) {
      docForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var url = String(el('adm-doc-url').value || '').trim();
        if (!isHttpsUrl(url)) {
          setStatus('admin-status', 'Document URL must start with https://', 'error');
          return;
        }
        db.collection('memberDocuments').add({
          title: String(el('adm-doc-title').value || '').trim(),
          description: String(el('adm-doc-desc').value || '').trim(),
          url: url,
          authorUid: currentUser.uid,
          createdAt: serverTimestamp()
        })
          .then(function () {
            docForm.reset();
            setStatus('admin-status', 'Private document saved.', 'success');
            return loadDocuments(true);
          })
          .catch(function (err) { setStatus('admin-status', (err && err.message) || 'Failed to save document.', 'error'); });
      });
    }

    var memberForm = el('admin-member-form');
    if (memberForm) {
      memberForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var emailLower = String(el('adm-member-email').value || '').trim().toLowerCase();
        if (!emailLower) return;
        db.collection('allowedMembers').doc(emailLower).set({
          email: emailLower,
          displayName: String(el('adm-member-name').value || '').trim(),
          role: String(el('adm-member-role').value || 'member'),
          active: Boolean(el('adm-member-active').checked),
          addedAt: serverTimestamp()
        })
          .then(function () {
            memberForm.reset();
            el('adm-member-active').checked = true;
            setStatus('admin-status', 'Saved member ' + emailLower + '.', 'success');
            return loadAllowedMembers();
          })
          .catch(function (err) { setStatus('admin-status', (err && err.message) || 'Failed to save member.', 'error'); });
      });
    }

    auth.onAuthStateChanged(function (user) {
      currentUser = user;
      if (!user) {
        showOnly('auth');
        return;
      }
      if (!user.emailVerified) {
        el('verify-email-addr').textContent = user.email || '';
        showOnly('verify');
        return;
      }
      showOnly('loading');
      var emailLower = String(user.email || '').toLowerCase();
      db.collection('allowedMembers').doc(emailLower).get()
        .then(function (memberSnap) {
          if (!memberSnap.exists || memberSnap.data().active !== true) {
            el('denied-email-addr').textContent = user.email || '';
            showOnly('denied');
            return;
          }
          var m = memberSnap.data();
          var isAdmin = m.role === 'admin';
          el('member-role-badge').textContent = isAdmin ? 'Administrator' : 'Member';
          el('member-welcome').textContent = 'Welcome, ' + (m.displayName || user.displayName || user.email);
          el('member-email-display').textContent = user.email || '';
          el('members-admin-panel').hidden = !isAdmin;
          showOnly('dashboard');

          return Promise.all([
            loadNotices(isAdmin),
            loadDocuments(isAdmin),
            isAdmin ? loadAllowedMembers() : Promise.resolve()
          ]);
        })
        .catch(function () {
          el('denied-email-addr').textContent = user.email || '';
          showOnly('denied');
        });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
