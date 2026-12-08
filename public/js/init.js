'use strict';
/* Start-up */

/* ============================================================
   INIT
   ============================================================ */
hydrateIcons();
window.__ADMIN_INIT_READY = true;

(function initAdminAuthState() {
  try { localStorage.removeItem('tg_admin_session_v2'); } catch (_) { }
  const emailEl = $('#admin-email-input');
  if (emailEl) {
    emailEl.value = '';
  }
  const passEl = $('#admin-pass-input');
  if (passEl) {
    passEl.value = '';
    setTimeout(() => { try { emailEl ? emailEl.focus() : passEl.focus(); } catch (_) { } }, 50);
  }
  if (window.__queuedAuthAction === 'google') {
    window.__queuedAuthAction = null;
    window.signInAdminWithGoogle();
  } else if (window.__queuedAuthAction === 'unlock') {
    window.__queuedAuthAction = null;
    window.unlockAdmin();
  } else if (typeof restoreAdminSession === 'function') {
    restoreAdminSession();
  }
})();

document.addEventListener('visibilitychange', () => { if (!document.hidden && S.admin) renderAll(); });
setInterval(() => { if (S.admin && !document.hidden) { renderAll(); sweepExpired(); sweepOldTasks(); sweepOldBcasts(); } }, 60000);
setInterval(() => { if (S.admin) { sweepExpired(); if (typeof queueLock === 'function') queueLock(); } }, 30000);
window.addEventListener('online', () => S.admin && renderAll());
window.addEventListener('offline', () => { const c = $('#conn'); if (c) { c.classList.add('off'); c.lastElementChild.textContent = 'Offline'; } });
