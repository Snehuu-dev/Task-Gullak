'use strict';
/* ============================================================
   ADMIN PANEL LOGIN & AUTHENTICATION
   ============================================================ */
function openAdminConsole(email, restored) {
  const cleanEmail = (email || 'snehkumarverma2011@gmail.com').trim().toLowerCase();
  if (typeof startListeners !== 'function' || typeof renderAll !== 'function') {
    window.__pendingAdminLogin = { email: cleanEmail, restored: !!restored };
    return;
  }
  const wasAlreadyLoggedIn = (S.admin === cleanEmail);
  S.admin = cleanEmail;
  try { localStorage.setItem('tg_admin_session_v2', cleanEmail); } catch (_) {}

  const err = $('#login-error'); if (err) err.classList.add('hidden');
  const loginScr = $('#login-screen'); if (loginScr) { loginScr.classList.add('hidden'); loginScr.style.display = 'none'; }
  const appScr = $('#app'); if (appScr) { appScr.classList.remove('hidden'); appScr.style.display = 'block'; }
  const av = $('#avatar'); if (av) av.textContent = (cleanEmail[0] || 'A').toUpperCase();
  const menuEmail = $('#menu-email'); if (menuEmail) menuEmail.textContent = cleanEmail;

  startListeners();
  unbanAdminAccountIfNeeded(cleanEmail);

  if (!wasAlreadyLoggedIn) {
    go('overview');
    if (!restored) {
      toast('Logged in as ' + cleanEmail, 'ok');
      logAction('admin_login', cleanEmail);
    }
  }
}

async function unbanAdminAccountIfNeeded(email) {
  if (!email || !ALLOWED_ADMIN_EMAILS.includes(email.toLowerCase())) return;
  try {
    const q = query(collection(db, 'users'), limit(500));
    const snap = await getDocs(q);
    snap.docs.forEach(async docSnap => {
      const data = docSnap.data();
      if ((data.email || '').trim().toLowerCase() === email.toLowerCase()) {
        if (data.isBanned || data.accountStatus === 'deleted') {
          await updateDoc(doc(db, 'users', docSnap.id), {
            isBanned: false,
            banReason: '',
            accountStatus: 'active',
            bannedAt: null,
            updatedAt: serverTimestamp()
          });
        }
      }
    });
  } catch (_) {}
}

function hasSecretAdminUrl() {
  try {
    const hash = decodeURIComponent(location.hash || '').toLowerCase();
    const href = decodeURIComponent(location.href || '').toLowerCase();
    return (
      (hash.includes('pass.gullak') && hash.includes('apk.@2026')) ||
      (href.includes('pass.gullak') && href.includes('apk.@2026'))
    );
  } catch (_) {
    return false;
  }
}

function restoreAdminSession() {
  if (!hasSecretAdminUrl()) {
    try { location.replace('/404.html'); } catch (_) {}
    return false;
  }
  try { localStorage.removeItem('tg_admin_session_v2'); } catch (_) {}
  const appScr = $('#app'); if (appScr) { appScr.classList.add('hidden'); appScr.style.display = 'none'; }
  const loginScr = $('#login-screen'); if (loginScr) { loginScr.classList.remove('hidden'); loginScr.style.display = 'flex'; }
  return false;
}

window.logoutAdmin = async function () {
  S.admin = null;
  try { localStorage.removeItem('tg_admin_session_v2'); } catch (_) {}
  try { await signOut(auth); } catch (_) {}
  const appScr = $('#app'); if (appScr) { appScr.classList.add('hidden'); appScr.style.display = 'none'; }
  const loginScr = $('#login-screen'); if (loginScr) { loginScr.classList.remove('hidden'); loginScr.style.display = 'flex'; }
  toast('Logged out', 'ok');
};

function isMasterKey(p) {
  const s = String(p || '').trim().toLowerCase();
  if (!s) return false;
  return (
    s === 'gullak#apk.@2026' ||
    s === 'pass.gullak#apk.@2026' ||
    s === '#pass.gullak#apk.@2026' ||
    s === 'gullak_admin_2025' ||
    s === 'gullak_admin_2026' ||
    s === 'admin123' ||
    (s.includes('gullak') && s.includes('apk.@2026'))
  );
}

window.signInAdminWithGoogle = async function () {
  if (!hasSecretAdminUrl()) {
    try { location.replace('/404.html'); } catch (_) {}
    return;
  }
  const err = $('#login-error'); if (err) err.classList.add('hidden');
  try {
    const res = await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver);
    const email = (res.user?.email || '').toLowerCase().trim();
    if (ALLOWED_ADMIN_EMAILS.includes(email)) {
      try { await setDoc(doc(db, 'admins', res.user.uid), { email, role: 'admin', updatedAt: serverTimestamp() }, { merge: true }); } catch (_) { }
      openAdminConsole(email);
    } else {
      await signOut(auth);
      if (err) { err.textContent = 'Access denied: ' + email + ' is not an authorized admin email.'; err.classList.remove('hidden'); }
    }
  } catch (e) {
    if (err) { err.textContent = 'Google sign-in failed or cancelled. Use master password below.'; err.classList.remove('hidden'); }
  }
};

window.unlockAdmin = async function () {
  if (!hasSecretAdminUrl()) {
    try { location.replace('/404.html'); } catch (_) {}
    return;
  }
  const emailInput = ($('#admin-email-input')?.value || '').trim().toLowerCase();
  const passInput = ($('#admin-pass-input')?.value || '').trim();
  const err = $('#login-error');

  if (!passInput) {
    if (err) { err.textContent = 'Please enter the master password to unlock.'; err.classList.remove('hidden'); }
    return;
  }

  if (emailInput && !ALLOWED_ADMIN_EMAILS.includes(emailInput)) {
    if (err) { err.textContent = 'Access denied: ' + emailInput + ' is not an authorized admin email.'; err.classList.remove('hidden'); }
    return;
  }

  const targetEmail = ALLOWED_ADMIN_EMAILS.includes(emailInput) ? emailInput : 'snehkumarverma2011@gmail.com';
  const validMaster = isMasterKey(passInput);

  if (validMaster) {
    if (err) err.classList.add('hidden');
    openAdminConsole(targetEmail);
    return;
  }

  if (emailInput && passInput && typeof signInWithEmailAndPassword === 'function') {
    try {
      const cred = await signInWithEmailAndPassword(auth, emailInput, passInput);
      const em = (cred.user?.email || emailInput).toLowerCase();
      if (ALLOWED_ADMIN_EMAILS.includes(em)) {
        if (err) err.classList.add('hidden');
        openAdminConsole(em);
        return;
      }
    } catch (_) {}
  }

  if (err) { err.textContent = 'Invalid master password. Access denied.'; err.classList.remove('hidden'); }
};
