/* Secret Hash URL Protection & Login Error Guard */
(function () {
  function hasSecretUrlPass() {
    var h = '';
    var href = '';
    try { h = decodeURIComponent(String(window.location.hash || '')).toLowerCase(); } catch (_) { h = String(window.location.hash || '').toLowerCase(); }
    try { href = decodeURIComponent(String(window.location.href || '')).toLowerCase(); } catch (_) { href = String(window.location.href || '').toLowerCase(); }
    return (h.indexOf('pass.gullak') !== -1 && h.indexOf('apk.@2026') !== -1) ||
           (href.indexOf('pass.gullak') !== -1 && href.indexOf('apk.@2026') !== -1);
  }
  if (!hasSecretUrlPass()) {
    try {
      window.location.replace('/404.html');
      if (window.stop) window.stop();
    } catch (_) {}
    return;
  }

  var st = document.getElementById('tg-stealth-style');
  if (st) st.remove();

  function showLoginError(msg) {
    var el = document.getElementById('login-error');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }
  window.__showLoginError = showLoginError;

  window.unlockAdmin = function () {
    window.__queuedAuthAction = 'unlock';
    showLoginError('Loading Admin Panel… signing you in momentarily.');
  };
  window.signInAdminWithGoogle = function () {
    window.__queuedAuthAction = 'google';
    showLoginError('Loading Admin Panel… signing you in momentarily.');
  };

  var noise = function (m, f) {
    m = String(m || '');
    return /getContext|Script error|jserror|ResizeObserver/i.test(m) ||
      (f && !/^(file:|content:|about:|blob:)?$/.test(f) && f.indexOf(location.origin) !== 0 && location.origin !== 'null'
        ? true
        : /^(content|file):/.test(f || ''));
  };
  var loginOpen = function () {
    var l = document.getElementById('login-screen');
    return l && !l.classList.contains('hidden');
  };
  window.addEventListener('error', function (e) {
    if (noise(e.message, e.filename) || !loginOpen()) return;
    showLoginError('Script error: ' + (e.message || 'unknown') + (e.lineno ? ' (line ' + e.lineno + ')' : ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    var m = (e.reason && (e.reason.message || e.reason.code)) || e.reason;
    if (noise(m) || !loginOpen()) return;
    showLoginError('Error: ' + m);
  });
})();
