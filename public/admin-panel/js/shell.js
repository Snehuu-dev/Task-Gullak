'use strict';
/* Navigation, click/input handling, admin login */

/* ============================================================
   NAVIGATION
   ============================================================ */
const VIEW_META = {
  overview: ['Dashboard', 'Monthly overview'],
  tasks: ['Tasks', 'Add and manage tasks'],
  comments: ['Comments', 'Comments and blocked users'],
  approvals: ['Approvals', 'Check and approve proofs'],
  restore: ['Restore', 'Deleted approvals — 7 din tak'],
  bulk: ['Bulk access', 'Who can use Bulk mode'],
  users: ['Users', 'Users and wallets'],
  withdrawals: ['Withdrawals', 'Pay your users'],
  reports: ['Reports', 'Monthly spend and payouts'],
  notifications: ['Notifications', 'Send a message to users'],
  feedback: ['User Feedback', 'User thoughts and ratings'],
  maintenance: ['Maintenance', 'Pause the user app'],
  settings: ['Settings', 'Admin and security'],
  logs: ['Activity', 'What admins did'],
  devtools: ['Developer', 'Tools and checks']
};
function go(view, opts = {}) {
  if (!VIEW_META[view]) view = 'overview';
  S.view = view;
  { const vv = $('#v-' + view); if (vv) { vv.classList.remove('anim'); void vv.offsetWidth; vv.classList.add('anim'); setTimeout(() => vv.classList.remove('anim'), 1100); } }
  if (view === 'approvals') {
    if (opts.range && typeof apApply === 'function') { S.appr.mode = 'month'; S.appr.ref = ymd(Date.now()); apApply(); }
    if (opts.status) S.appr.status = opts.status;
    if (opts.q != null) { S.appr.q = opts.q; const qEl = $('#ap-q'); if (qEl) qEl.value = opts.q; }
    S.appr.groups = 6; S.appr.folder = null;
  }
  if (view === 'comments' && opts.tab) { S.cm.tab = opts.tab; if (opts.tab === 'bank') S.cm.folder = null; }
  if (view === 'bulk' && opts.tab) { S.bkTab = opts.tab; if (S.bkSel && S.bkSel.clear) S.bkSel.clear(); }
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
  $$('.nav-i[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === view));
  const ovBtn = $('.nav-i[data-v="overview"]'); if (ovBtn) ovBtn.classList.toggle('on', view === 'overview');
  $$('.nav-g').forEach(g => { const nb = $('.nav-i', g); if (nb) g.classList.toggle('open', nb.dataset.nav === view); });
  $$('.nav-sub button').forEach(b => b.classList.toggle('on', view === 'approvals' && b.dataset.range === S.appr.range || view === 'comments' && b.dataset.tab === S.cm.tab && b.dataset.v === 'comments' || view === 'bulk' && b.dataset.tab === S.bkTab && b.dataset.v === 'bulk'));
  const m = VIEW_META[view];
  const pt = $('#page-title'), ps = $('#page-sub');
  if (pt) pt.textContent = m[0];
  if (ps) ps.textContent = m[1];
  document.body.classList.remove('nav-open');
  const um = $('#user-menu'); if (um) um.classList.add('hidden');
  if (typeof renderAll === 'function') renderAll(true);
  window.scrollTo({ top: 0 });
}

/* ============================================================
   EVENT DELEGATION
   ============================================================ */
window.ACT = window.ACT || {}; var ACT = window.ACT;
window.INP = window.INP || {}; var INP = window.INP;
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (!e.target.closest('#user-menu') && !e.target.closest('[data-act="userMenu"]')) $('#user-menu')?.classList.add('hidden'); return; }
  const fn = ACT[el.dataset.act];
  if (fn) { try { const r = fn(el, e); if (r && r.catch) r.catch(err => { console.error(err); toast(err.message || 'Action failed', 'bad'); }); } catch (err) { console.error(err); toast(err.message || 'Action failed', 'bad'); } }
});
const onInput = e => {
  const el = e.target.closest('[data-in]'); if (!el) return;
  const fn = INP[el.dataset.in]; if (fn) fn(el, e);
};
document.addEventListener('input', onInput);
document.addEventListener('change', e => { if (e.target.matches('select,input[type=date],input[type=month],input[type=checkbox],input[type=file]')) onInput(e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const dlg = $('#dlg-overlay'); if (dlg && dlg.classList.contains('show')) { dlg._cancel && dlg._cancel(); return; }
    if ($('#lightbox')?.classList.contains('show')) { typeof closeLightbox === 'function' && closeLightbox(); return; }
    if ($('#drawer')?.classList.contains('show')) { typeof closeDrawer === 'function' && closeDrawer(); return; }
    if ($('#task-modal')?.classList.contains('show')) { typeof closeTask === 'function' && closeTask(); return; }
    document.body.classList.remove('nav-open');
  }
  if (e.key === 'Enter' && (e.target.id === 'admin-pass-input' || e.target.id === 'admin-email-input')) window.unlockAdmin();
});
$('#dlg-overlay')?.addEventListener('mousedown', e => { if (e.target.id === 'dlg-overlay') e.currentTarget._cancel && e.currentTarget._cancel(); });

const themeMode = () => { try { return localStorage.getItem('tg_theme') || 'light'; } catch { return 'light'; } };
function applyTheme(m) { try { localStorage.setItem('tg_theme', m); } catch { } document.documentElement.dataset.theme = m === 'auto' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : m; }
ACT.theme = () => { applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); if (typeof renderAll === 'function') renderAll(true); };
ACT.themeSet = el => { applyTheme(el.dataset.m); if (typeof renderAll === 'function') renderAll(true); };
function renderThemeCard() { const m = themeMode(); setHTML($('#st-theme'), `<p class="fs13 muted" style="margin-bottom:10px">Choose how the panel looks. Your choice is remembered in this browser.</p><div class="tabs">${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['auto', 'settings', 'Auto']].map(([k, i, l]) => `<button class="tab ${m === k ? 'on' : ''}" data-act="themeSet" data-m="${k}">${ic(i, 14)} ${l}</button>`).join('')}</div>`); }
ACT.go = el => go(el.dataset.v, { range: el.dataset.range, status: el.dataset.status, tab: el.dataset.tab });
ACT.navGroup = el => { const g = el.closest('.nav-g'); if (S.view === el.dataset.v) g.classList.toggle('open'); else go(el.dataset.v); };
ACT.toggleNav = () => { if (window.innerWidth < 1024) document.body.classList.toggle('nav-open'); else $('#shell')?.classList.toggle('collapsed'); };
ACT.closeNav = () => document.body.classList.remove('nav-open');
ACT.userMenu = () => $('#user-menu')?.classList.toggle('hidden');
ACT.bell = () => { if (pendingSubs().length) go('approvals', { range: 'all', status: 'pending' }); else if (pendingWds().length) go('withdrawals'); else toast('Nothing pending'); };
ACT.logout = async () => {
  S.admin = null;
  try { localStorage.removeItem('tg_admin_session_v2'); } catch (_) { }
  try { await signOut(auth); } catch (_) { }
  const appScr = $('#app'); if (appScr) { appScr.classList.add('hidden'); appScr.style.display = ''; }
  const loginScr = $('#login-screen'); if (loginScr) { loginScr.classList.remove('hidden'); loginScr.style.display = ''; }
  toast('Logged out', 'ok');
};
window.logoutAdmin = ACT.logout;
ACT.page = el => { const k = el.dataset.k, d = Number(el.dataset.d); const map = { users: S.us, wd: S.wd, cm: S.cm, logs: S.lg, tasks: S.tasksUI }; if (map[k]) { map[k].page += d; if (typeof renderAll === 'function') renderAll(true); } };

/* ============================================================
   LOGIN
   ============================================================ */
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
  } catch (_) { }
}

function openAdminConsole(email, restored) {
  const cleanEmail = (email || 'snehkumarverma2011@gmail.com').trim().toLowerCase();
  if (typeof startListeners !== 'function' || typeof renderAll !== 'function') {
    window.__pendingAdminLogin = { email: cleanEmail, restored: !!restored };
    return;
  }
  const wasAlreadyLoggedIn = (S.admin === cleanEmail);
  S.admin = cleanEmail;
  try { localStorage.setItem('tg_admin_session_v2', cleanEmail); } catch (_) { }

  const err = $('#login-error'); if (err) err.classList.add('hidden');
  const loginScr = $('#login-screen'); if (loginScr) { loginScr.classList.add('hidden'); loginScr.style.display = 'none'; }
  const appScr = $('#app'); if (appScr) { appScr.classList.remove('hidden'); appScr.style.display = ''; }
  const av = $('#avatar'); if (av) av.textContent = (cleanEmail[0] || 'A').toUpperCase();
  const menuEmail = $('#menu-email'); if (menuEmail) menuEmail.textContent = cleanEmail;

  startListeners();
  unbanAdminAccountIfNeeded(cleanEmail);
  go('overview');
  if (!restored && !wasAlreadyLoggedIn) {
    toast('Logged in as ' + cleanEmail, 'ok');
    logAction('admin_login', cleanEmail);
  }
}

function hasSecretAdminUrl() {
  let h = '', href = '';
  try { h = decodeURIComponent(String(location.hash || '')).toLowerCase(); } catch (_) { h = String(location.hash || '').toLowerCase(); }
  try { href = decodeURIComponent(String(location.href || '')).toLowerCase(); } catch (_) { href = String(location.href || '').toLowerCase(); }
  return (h.includes('pass.gullak') && h.includes('apk.@2026')) ||
         (href.includes('pass.gullak') && href.includes('apk.@2026'));
}

function restoreAdminSession() {
  if (!hasSecretAdminUrl()) {
    try { location.replace('/404.html'); } catch (_) { }
    return false;
  }
  // Always require unlocking via the password screen (#login-screen) on load
  try { localStorage.removeItem('tg_admin_session_v2'); } catch (_) { }
  const appScr = $('#app'); if (appScr) { appScr.classList.add('hidden'); appScr.style.display = 'none'; }
  const loginScr = $('#login-screen'); if (loginScr) { loginScr.classList.remove('hidden'); loginScr.style.display = 'flex'; }
  return false;
}
window.restoreAdminSession = restoreAdminSession;

function isMasterKey(p) {
  const s = String(p || '').trim().toLowerCase();
  if (!s) return false;
  return [
    'gullak#apk.@2026',
    'pass.gullak#apk.@2026',
    '#pass.gullak#apk.@2026',
    'gullak_admin_2025',
    'gullak_admin_2026',
    'admin123'
  ].includes(s) || (s.includes('gullak') && s.includes('apk.@2026'));
}

function resolveDefaultAdminEmail(candidate) {
  const c = String(candidate || '').trim().toLowerCase();
  if (ALLOWED_ADMIN_EMAILS.includes(c)) return c;
  return 'snehkumarverma2011@gmail.com';
}

window.signInAdminWithGoogle = async function () {
  if (!hasSecretAdminUrl()) {
    try { location.replace('/404.html'); } catch (_) { }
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
    if (err) { err.textContent = 'Google sign-in blocked or cancelled (' + (e.code || e.message) + '). Use master password below.'; err.classList.remove('hidden'); }
  }
};

const loginMsg = (t, bad = true) => { const e = $('#login-error'); if (!e) return; e.textContent = t; e.classList.remove('hidden'); e.style.color = bad ? '' : 'var(--green)'; };
const loginVals = () => ({ email: ($('#admin-email-input')?.value || '').trim().toLowerCase(), pass: $('#admin-pass-input')?.value || '' });

window.unlockAdmin = async function () {
  if (!hasSecretAdminUrl()) {
    try { location.replace('/404.html'); } catch (_) { }
    return;
  }
  const emailInput = ($('#admin-email-input')?.value || '').trim().toLowerCase();
  const passInput = ($('#admin-pass-input')?.value || '').trim();
  const err = $('#login-error');

  if (!passInput) {
    if (err) {
      err.textContent = 'Please enter the master password to unlock.';
      err.classList.remove('hidden');
    }
    return;
  }

  if (emailInput && !ALLOWED_ADMIN_EMAILS.includes(emailInput)) {
    if (err) {
      err.textContent = 'Access denied: ' + emailInput + ' is not an authorized admin email.';
      err.classList.remove('hidden');
    }
    return;
  }

  const targetEmail = resolveDefaultAdminEmail(emailInput);
  const validMaster = isMasterKey(passInput);

  if (validMaster) {
    if (err) err.classList.add('hidden');
    openAdminConsole(targetEmail);
    return;
  }

  // Also allow Firebase email/password auth if valid credentials are entered
  if (emailInput && passInput && typeof signInWithEmailAndPassword === 'function') {
    try {
      const cred = await signInWithEmailAndPassword(auth, emailInput, passInput);
      const em = (cred.user?.email || emailInput).toLowerCase();
      if (ALLOWED_ADMIN_EMAILS.includes(em)) {
        if (err) err.classList.add('hidden');
        openAdminConsole(em);
        return;
      }
    } catch (_) { }
  }

  if (err) {
    err.textContent = 'Invalid master password. Access denied.';
    err.classList.remove('hidden');
  }
};
