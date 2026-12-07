/* Secret Hash URL Protection: /admin or /admin-panel only opens with #pass.Gullak#apk.@2026 */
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
})();
