/**
 * Elamthottam Pally — OTP-Authenticated Parish Directory (Firebase Phone Auth + Firestore)
 *
 * Privacy & security model:
 * - Zero real phone numbers or addresses are committed to public GitHub.
 * - Visitors MUST verify a registered mobile number via SMS OTP (Firebase Phone Auth).
 * - Firestore rules enforce that only verified E.164 phone numbers listed in
 *   /directoryAuth/{e164Phone} with active == true can read /directoryEntries.
 * - Admin accounts (initial admin: +917034863808) can add/edit/delete entries,
 *   manage OTP access & admin roles, and bulk-import private local JSON backups.
 */
(function () {
  'use strict';

  var cfg = window.ELAMTHOTTAM_FIREBASE_CONFIG || {};
  var el = function (id) { return document.getElementById(id); };

  var cards = {
    setup: el('dir-setup-card'),
    loading: el('dir-loading'),
    auth: el('dir-auth-card'),
    denied: el('dir-denied-card'),
    dashboard: el('dir-dashboard')
  };

  function isConfigured() {
    return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
  }

  function showOnly(name) {
    Object.keys(cards).forEach(function (k) {
      if (cards[k]) cards[k].hidden = k !== name;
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

  function toE164List(rawPhone, defaultCc) {
    var cc = defaultCc || '+91';
    var parts = String(rawPhone || '').split(/[,;/]+/);
    var out = [];
    parts.forEach(function (p) {
      var trimmed = p.trim();
      if (!trimmed || /e\+/i.test(trimmed)) return; // skip Excel scientific notation
      var hasPlus = trimmed.charAt(0) === '+';
      var digits = trimmed.replace(/\D/g, '');
      if (hasPlus && digits.length >= 7 && digits.length <= 15) {
        out.push('+' + digits);
      } else if (digits.length === 10) {
        out.push(cc + digits);
      } else if (digits.length === 11 && digits.charAt(0) === '0') {
        out.push(cc + digits.slice(1));
      } else if (digits.length === 12 && digits.indexOf('91') === 0) {
        out.push('+' + digits);
      }
    });
    return out.filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 5);
  }

  function buildFullE164(cc, raw) {
    var trimmed = String(raw || '').trim();
    if (trimmed.charAt(0) === '+') {
      var d = trimmed.replace(/\D/g, '');
      return d.length >= 7 && d.length <= 15 ? '+' + d : '';
    }
    var digits = trimmed.replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1);
    if (digits.length < 6 || digits.length > 14) return '';
    return cc + digits;
  }

  function friendlyErr(err) {
    var code = (err && err.code) || '';
    if (code === 'auth/invalid-phone-number') return 'Please enter a valid mobile number.';
    if (code === 'auth/invalid-verification-code') return 'Incorrect OTP code. Please check and try again.';
    if (code === 'auth/code-expired') return 'OTP expired. Request a new code.';
    if (code === 'auth/too-many-requests') return 'Too many OTP requests. Please wait a minute and try again.';
    if (code === 'auth/quota-exceeded') return 'SMS OTP quota reached. Try again later or check Firebase Blaze billing.';
    if (code === 'auth/captcha-check-failed') return 'reCAPTCHA check failed. Refresh and try again.';
    if (code === 'auth/unauthorized-domain') return 'Add this domain to Firebase Authentication → Authorized domains.';
    return (err && err.message) || 'Something went wrong.';
  }

  function init() {
    if (!isConfigured() || typeof window.firebase === 'undefined') {
      showOnly('setup');
      return;
    }

    var firebase = window.firebase;
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    var auth = firebase.auth();
    var db = firebase.firestore();
    var serverTimestamp = firebase.firestore.FieldValue.serverTimestamp;

    var recaptchaVerifier = null;
    var confirmationResult = null;
    var currentUser = null;
    var isAdmin = false;
    var allEntries = [];
    var activeFilter = 'all';
    var selectedWard = '';

    // Populate ward dropdown 1–17
    var wardSelect = el('dir-ward-select');
    if (wardSelect) {
      for (var w = 1; w <= 17; w++) {
        var opt = document.createElement('option');
        opt.value = String(w);
        opt.textContent = 'Ward ' + w;
        wardSelect.appendChild(opt);
      }
    }

    function ensureRecaptcha() {
      if (recaptchaVerifier) return recaptchaVerifier;
      recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
        size: 'normal'
      });
      return recaptchaVerifier;
    }

    document.querySelectorAll('[data-dir-signout]').forEach(function (btn) {
      btn.addEventListener('click', function () { auth.signOut(); });
    });

    el('dir-admin-toggle')?.addEventListener('click', function () {
      var panel = el('dir-admin-panel');
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    el('dir-phone-form')?.addEventListener('submit', function (e) {
      e.preventDefault();
      var cc = el('dir-phone-cc').value || '+91';
      var e164 = buildFullE164(cc, el('dir-phone-input').value);
      if (!e164) {
        setStatus('dir-auth-status', 'Enter a valid mobile number (e.g., 10 digits for India).', 'error');
        return;
      }
      var sendBtn = el('dir-send-otp');
      sendBtn.disabled = true;
      setStatus('dir-auth-status', 'Sending OTP to ' + e164 + '…', '');
      var verifier = ensureRecaptcha();
      auth.signInWithPhoneNumber(e164, verifier)
        .then(function (result) {
          confirmationResult = result;
          el('dir-otp-phone').textContent = e164;
          el('dir-phone-form').hidden = true;
          el('dir-otp-form').hidden = false;
          el('dir-otp-input').focus();
          setStatus('dir-auth-status', 'OTP sent! Check your SMS messages.', 'success');
        })
        .catch(function (err) {
          setStatus('dir-auth-status', friendlyErr(err), 'error');
          if (window.grecaptcha && recaptchaVerifier) {
            recaptchaVerifier.render().then(function (wid) { window.grecaptcha.reset(wid); }).catch(function () {});
          }
        })
        .finally(function () { sendBtn.disabled = false; });
    });

    el('dir-change-phone')?.addEventListener('click', function () {
      el('dir-otp-form').hidden = true;
      el('dir-phone-form').hidden = false;
      confirmationResult = null;
      setStatus('dir-auth-status', '', '');
    });

    el('dir-otp-form')?.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = String(el('dir-otp-input').value || '').replace(/\D/g, '');
      if (!confirmationResult || code.length !== 6) {
        setStatus('dir-auth-status', 'Enter the 6-digit OTP code.', 'error');
        return;
      }
      var verifyBtn = el('dir-verify-otp');
      verifyBtn.disabled = true;
      setStatus('dir-auth-status', 'Verifying OTP…', '');
      confirmationResult.confirm(code)
        .then(function () { el('dir-otp-form').reset(); })
        .catch(function (err) { setStatus('dir-auth-status', friendlyErr(err), 'error'); })
        .finally(function () { verifyBtn.disabled = false; });
    });

    function renderGrid() {
      var grid = el('dir-grid');
      var emptyEl = el('dir-empty');
      var countEl = el('dir-count');
      var q = String((el('dir-search') && el('dir-search').value) || '').trim().toLowerCase();
      grid.textContent = '';

      var filtered = allEntries.filter(function (item) {
        if (activeFilter === 'religious' && item.type !== 'religious') return false;
        if (activeFilter === 'cooperating' && item.type !== 'cooperating') return false;
        if (selectedWard && String(item.ward || '') !== selectedWard) return false;
        if (!q) return true;
        var hay = [item.name, item.houseOrOrg, item.address, item.phone, item.email, item.ward ? 'ward ' + item.ward : '']
          .join(' ')
          .toLowerCase();
        return hay.indexOf(q) !== -1;
      });

      if (countEl) countEl.textContent = filtered.length + ' of ' + allEntries.length + ' entries';
      if (emptyEl) emptyEl.hidden = filtered.length > 0;

      filtered.forEach(function (item) {
        var card = document.createElement('article');
        card.className = 'dir-card';

        var meta = document.createElement('div');
        meta.className = 'members-item-meta';
        var badge = document.createElement('span');
        badge.className = 'feast-tag';
        if (item.type === 'religious') badge.textContent = 'Consecrated / Religious';
        else if (item.type === 'cooperating') badge.textContent = 'Ward ' + (item.ward || '—') + ' • Cooperating';
        else badge.textContent = 'Ward ' + (item.ward || '—');
        meta.appendChild(badge);
        if (item.serial) {
          var ser = document.createElement('span');
          ser.className = 'news-date';
          ser.textContent = '#' + item.serial;
          meta.appendChild(ser);
        }
        card.appendChild(meta);

        var name = document.createElement('h3');
        name.textContent = item.name || '';
        card.appendChild(name);

        if (item.houseOrOrg) {
          var house = document.createElement('p');
          house.className = 'dir-house';
          house.textContent = item.houseOrOrg;
          card.appendChild(house);
        }
        if (item.address) {
          var addr = document.createElement('p');
          addr.className = 'dir-addr';
          addr.textContent = item.address;
          card.appendChild(addr);
        }
        if (item.notes) {
          var note = document.createElement('p');
          note.className = 'dir-note';
          note.textContent = item.notes;
          card.appendChild(note);
        }

        var actions = document.createElement('div');
        actions.className = 'dir-card-actions';
        var phones = Array.isArray(item.phones) && item.phones.length ? item.phones : toE164List(item.phone, '+91');
        if (phones.length) {
          var call = document.createElement('a');
          call.className = 'dir-action-pill';
          call.href = 'tel:' + phones[0];
          call.innerHTML = '<i class="bi bi-telephone" aria-hidden="true"></i> ';
          call.appendChild(document.createTextNode(item.phone || phones[0]));
          actions.appendChild(call);

          var wa = document.createElement('a');
          wa.className = 'dir-action-pill dir-action-pill--wa';
          wa.href = 'https://wa.me/' + phones[0].replace(/\D/g, '');
          wa.target = '_blank';
          wa.rel = 'noopener noreferrer';
          wa.innerHTML = '<i class="bi bi-whatsapp" aria-hidden="true"></i> WhatsApp';
          actions.appendChild(wa);
        } else if (item.phone) {
          var rawPh = document.createElement('span');
          rawPh.className = 'dir-action-pill';
          rawPh.textContent = item.phone;
          actions.appendChild(rawPh);
        }

        if (item.email) {
          var em = document.createElement('a');
          em.className = 'dir-action-pill';
          em.href = 'mailto:' + item.email;
          em.textContent = item.email;
          actions.appendChild(em);
        }
        if (actions.childNodes.length) card.appendChild(actions);

        if (isAdmin) {
          var admRow = document.createElement('div');
          admRow.className = 'dir-admin-row';
          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'dir-edit-btn';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', function () { populateEditForm(item); });
          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'members-del-btn';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', function () {
            if (!confirm('Delete "' + item.name + '" from the directory?')) return;
            db.collection('directoryEntries').doc(item.id).delete().then(loadEntries);
          });
          admRow.appendChild(editBtn);
          admRow.appendChild(delBtn);
          card.appendChild(admRow);
        }

        grid.appendChild(card);
      });
    }

    function populateEditForm(item) {
      el('dir-entry-id').value = item.id || '';
      el('dir-entry-form-title').textContent = 'Edit Directory Entry';
      el('dir-entry-type').value = item.type || 'family';
      el('dir-entry-ward').value = item.ward || '';
      el('dir-entry-serial').value = item.serial || '';
      el('dir-entry-name').value = item.name || '';
      el('dir-entry-house').value = item.houseOrOrg || '';
      el('dir-entry-phone').value = item.phone || '';
      el('dir-entry-address').value = item.address || '';
      el('dir-entry-email').value = item.email || '';
      el('dir-admin-panel').hidden = false;
      el('dir-entry-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    el('dir-entry-reset')?.addEventListener('click', function () {
      el('dir-entry-form').reset();
      el('dir-entry-id').value = '';
      el('dir-entry-form-title').textContent = 'Add Directory Entry';
    });

    el('dir-search')?.addEventListener('input', renderGrid);
    document.querySelectorAll('[data-dir-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('[data-dir-filter]').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        activeFilter = btn.getAttribute('data-dir-filter') || 'all';
        renderGrid();
      });
    });
    wardSelect?.addEventListener('change', function () {
      selectedWard = wardSelect.value || '';
      renderGrid();
    });

    function loadEntries() {
      return db.collection('directoryEntries').get().then(function (snap) {
        allEntries = [];
        snap.forEach(function (d) {
          var obj = d.data();
          obj.id = d.id;
          allEntries.push(obj);
        });
        allEntries.sort(function (a, b) {
          var rank = { religious: 0, family: 1, cooperating: 2 };
          if ((rank[a.type] || 1) !== (rank[b.type] || 1)) return (rank[a.type] || 1) - (rank[b.type] || 1);
          var wa = Number(a.ward) || 99;
          var wb = Number(b.ward) || 99;
          if (wa !== wb) return wa - wb;
          return (Number(a.serial) || 999) - (Number(b.serial) || 999);
        });
        renderGrid();
      });
    }

    function loadAuthList() {
      var list = el('dir-auth-list');
      list.textContent = '';
      return db.collection('directoryAuth').get().then(function (snap) {
        snap.forEach(function (docSnap) {
          var d = docSnap.data();
          var row = document.createElement('div');
          row.className = 'members-mini-row';
          var label = document.createElement('span');
          label.textContent = d.phone + (d.name ? ' — ' + d.name : '') + ' (' + d.role + (d.active ? '' : ', off') + ')';
          row.appendChild(label);
          if (d.phone !== currentUser.phoneNumber) {
            var rm = document.createElement('button');
            rm.type = 'button';
            rm.className = 'members-del-btn';
            rm.textContent = 'Remove';
            rm.addEventListener('click', function () {
              db.collection('directoryAuth').doc(docSnap.id).delete().then(loadAuthList);
            });
            row.appendChild(rm);
          }
          list.appendChild(row);
        });
      });
    }

    // Add / edit directory entry (+ auto-register phone for OTP login!)
    el('dir-entry-form')?.addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = String(el('dir-entry-id').value || '').trim();
      var rawPhone = String(el('dir-entry-phone').value || '').trim();
      var phones = toE164List(rawPhone, '+91');
      var payload = {
        type: String(el('dir-entry-type').value || 'family'),
        ward: String(el('dir-entry-ward').value || '').trim(),
        serial: String(el('dir-entry-serial').value || '').trim(),
        name: String(el('dir-entry-name').value || '').trim(),
        houseOrOrg: String(el('dir-entry-house').value || '').trim(),
        phone: rawPhone,
        phones: phones,
        address: String(el('dir-entry-address').value || '').trim(),
        email: String(el('dir-entry-email').value || '').trim(),
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.phoneNumber
      };
      var ref = editId ? db.collection('directoryEntries').doc(editId) : db.collection('directoryEntries').doc();
      ref.set(payload)
        .then(function () {
          // Map every valid phone to OTP login access automatically (keep existing admin role intact!)
          return Promise.all(phones.map(function (ph) {
            return db.collection('directoryAuth').doc(ph).get().then(function (snap) {
              if (snap.exists && snap.data().role === 'admin') return;
              return db.collection('directoryAuth').doc(ph).set({
                phone: ph,
                role: 'member',
                active: true,
                name: payload.name,
                ward: payload.ward,
                updatedAt: serverTimestamp()
              });
            });
          }));
        })
        .then(function () {
          el('dir-entry-form').reset();
          el('dir-entry-id').value = '';
          el('dir-entry-form-title').textContent = 'Add Directory Entry';
          setStatus('dir-admin-status', 'Saved "' + payload.name + '" & enabled OTP login for ' + (phones.join(', ') || 'no phone') + '.', 'success');
          return Promise.all([loadEntries(), loadAuthList()]);
        })
        .catch(function (err) { setStatus('dir-admin-status', friendlyErr(err), 'error'); });
    });

    el('dir-auth-manage-form')?.addEventListener('submit', function (e) {
      e.preventDefault();
      var ph = String(el('dir-auth-phone').value || '').trim().replace(/\s+/g, '');
      if (!/^\+[1-9][0-9]{6,14}$/.test(ph)) {
        setStatus('dir-admin-status', 'Phone must be in E.164 format (e.g., +917034863808).', 'error');
        return;
      }
      db.collection('directoryAuth').doc(ph).set({
        phone: ph,
        name: String(el('dir-auth-name').value || '').trim(),
        role: String(el('dir-auth-role').value || 'member'),
        active: Boolean(el('dir-auth-active').checked),
        updatedAt: serverTimestamp()
      })
        .then(function () {
          el('dir-auth-manage-form').reset();
          el('dir-auth-active').checked = true;
          setStatus('dir-admin-status', 'Updated OTP access for ' + ph + '.', 'success');
          return loadAuthList();
        })
        .catch(function (err) { setStatus('dir-admin-status', friendlyErr(err), 'error'); });
    });

    // Bulk import private local seed JSON in batches of 200 writes
    el('dir-import-file')?.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = async function () {
        try {
          var parsed = JSON.parse(String(reader.result || '{}'));
          var entries = Array.isArray(parsed) ? parsed : (parsed.entries || []);
          if (!entries.length) {
            setStatus('dir-admin-status', 'No entries found in JSON file.', 'error');
            return;
          }
          setStatus('dir-admin-status', 'Importing ' + entries.length + ' entries and mapping OTP logins…', '');
          var ops = [];
          var authMap = {};

          entries.forEach(function (raw, idx) {
            var phones = toE164List(raw.phone || '', '+91');
            var docId = [raw.type || 'family', raw.ward || '0', raw.serial || idx].join('-').replace(/[^a-zA-Z0-9_-]/g, '');
            ops.push({
              ref: db.collection('directoryEntries').doc(docId),
              data: {
                type: raw.type || 'family',
                ward: String(raw.ward || ''),
                serial: String(raw.serial || ''),
                name: String(raw.name || '').slice(0, 200),
                houseOrOrg: String(raw.houseOrOrg || '').slice(0, 300),
                phone: String(raw.phone || '').slice(0, 60),
                phones: phones,
                email: String(raw.email || '').slice(0, 150),
                address: String(raw.address || '').slice(0, 500),
                notes: String(raw.notes || '').slice(0, 300),
                updatedAt: serverTimestamp(),
                updatedBy: currentUser.phoneNumber
              }
            });
            phones.forEach(function (ph) {
              if (!authMap[ph]) {
                authMap[ph] = {
                  phone: ph,
                  role: (parsed.adminPhones || []).indexOf(ph) !== -1 || ph === currentUser.phoneNumber ? 'admin' : 'member',
                  active: true,
                  name: String(raw.name || '').slice(0, 120),
                  ward: String(raw.ward || '').slice(0, 40),
                  updatedAt: serverTimestamp()
                };
              }
            });
          });

          Object.keys(authMap).forEach(function (ph) {
            ops.push({ ref: db.collection('directoryAuth').doc(ph), data: authMap[ph] });
          });

          for (var i = 0; i < ops.length; i += 400) {
            var batch = db.batch();
            ops.slice(i, i + 400).forEach(function (op) { batch.set(op.ref, op.data, { merge: true }); });
            await batch.commit();
          }

          setStatus('dir-admin-status', 'Imported ' + entries.length + ' entries & ' + Object.keys(authMap).length + ' OTP logins!', 'success');
          await Promise.all([loadEntries(), loadAuthList()]);
        } catch (err) {
          setStatus('dir-admin-status', 'Import failed: ' + friendlyErr(err), 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    el('dir-export-btn')?.addEventListener('click', function () {
      var blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), entries: allEntries }, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'elamthottam-directory-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    auth.onAuthStateChanged(function (user) {
      currentUser = user;
      if (!user || !user.phoneNumber) {
        showOnly('auth');
        return;
      }
      showOnly('loading');
      db.collection('directoryAuth').doc(user.phoneNumber).get()
        .then(function (snap) {
          if (!snap.exists || snap.data().active !== true) {
            el('dir-denied-phone').textContent = user.phoneNumber;
            showOnly('denied');
            return;
          }
          var m = snap.data();
          isAdmin = m.role === 'admin';
          el('dir-role-badge').textContent = isAdmin ? 'Administrator' : 'Member';
          el('dir-welcome').textContent = m.name ? 'Welcome, ' + m.name : 'Parish Directory';
          el('dir-phone-display').textContent = user.phoneNumber + (m.ward ? ' • Ward ' + m.ward : '');
          el('dir-admin-toggle').hidden = !isAdmin;
          el('dir-admin-panel').hidden = !isAdmin;
          showOnly('dashboard');
          return Promise.all([loadEntries(), isAdmin ? loadAuthList() : Promise.resolve()]);
        })
        .catch(function () {
          el('dir-denied-phone').textContent = user.phoneNumber;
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
