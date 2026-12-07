/* Loads the Firebase SDK, then every app file in order (one after another, so each file can use what the previous one defined). */
(function () {
  'use strict';
  var V = '10.14.1', base = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var FB = {'app': ['initializeApp'], 'auth': ['initializeAuth', 'browserLocalPersistence', 'inMemoryPersistence', 'browserPopupRedirectResolver', 'GoogleAuthProvider', 'signInWithPopup', 'signOut', 'signInWithEmailAndPassword', 'onAuthStateChanged', 'createUserWithEmailAndPassword', 'sendEmailVerification', 'sendPasswordResetEmail'], 'firestore': ['getFirestore', 'initializeFirestore', 'persistentLocalCache', 'persistentMultipleTabManager', 'collection', 'doc', 'onSnapshot', 'setDoc', 'updateDoc', 'deleteDoc', 'getDoc', 'getDocs', 'query', 'where', 'orderBy', 'limit', 'serverTimestamp', 'runTransaction', 'arrayUnion', 'arrayRemove']};
  var FILES = ["js/config.js", "js/helpers.js", "js/state.js", "js/shell.js", "js/listeners.js", "js/pages/overview.js", "js/pages/approvals.js", "js/pages/tasks.js", "js/pages/comments.js", "js/pages/users.js", "js/pages/withdrawals.js", "js/pages/reports.js", "js/pages/notifications.js", "js/views/feedback.js", "js/pages/bulk-access.js", "js/pages/system.js", "js/init.js"];
  function fail(m) { if (window.__showLoginError) window.__showLoginError(m); else alert(m); }
  function loadScript(f) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = f + '?v=' + (window.__BUILD || '5');
      s.async = false;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Could not load ' + f)); };
      document.body.appendChild(s);
    });
  }
  Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]).then(function (m) {
    [m[0], m[1], m[2]].forEach(function (ns, i) { FB[['app', 'auth', 'firestore'][i]].forEach(function (n) { globalThis[n] = ns[n]; }); });
    return FILES.reduce(function (p, f) { return p.then(function () { return loadScript(f); }); }, Promise.resolve());
  }).catch(function (e) {
    fail(/Could not load/.test(e && e.message) ? e.message : 'Firebase SDK failed to load (network / AdBlock / CDN blocked). Check your internet and reload the page.');
    console.error(e);
  });
})();
