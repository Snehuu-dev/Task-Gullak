'use strict';
/* Firebase settings, admin emails, constants, database connection */

/* ============================================================
   CONFIG  (same Firebase project / same admin whitelist as before)
   ============================================================ */
const firebaseConfig = {
  apiKey: "AIzaSyAJhZHDJnN4wX2R6S9hGb_XTh9b8rSvFhY",
  authDomain: "task-gullak.firebaseapp.com",
  projectId: "task-gullak",
  storageBucket: "task-gullak.firebasestorage.app",
  messagingSenderId: "402307564487",
  appId: "1:402307564487:android:344e64291c25e394274fe2"
};
function _dx(b, k = 0x5a) { return String.fromCharCode.apply(null, b.map(x => x ^ k)); }
const ALLOWED_ADMIN_EMAILS = [
  _dx([41,52,63,50,49,47,55,59,40,44,63,40,55,59,104,106,107,107,107,26,61,55,59,51,54,116,57,53,55]),
  _dx([41,52,63,50,49,47,55,59,40,44,63,40,55,59,104,106,107,107,26,61,55,59,51,54,116,57,53,55]),
  _dx([41,59,44,44,35,107,105,104,106,106,109,26,61,55,59,51,54,116,57,53,55]),
  _dx([40,59,55,41,45,59,55,51,107,104,105,110,111,108,98,109,109,26,61,55,59,51,54,116,57,53,55]),
  _dx([48,47,41,46,56,53,46,50,59,51,26,61,55,59,51,54,116,57,53,55])
];
const PLAY_ICON = 'data:image/svg+xml;utf8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 128 128%22%3E%3Cdefs%3E%3ClinearGradient id=%22g%22 x1=%220%22 y1=%220%22 x2=%221%22 y2=%221%22%3E%3Cstop offset=%220%22 stop-color=%22%2338BDF8%22/%3E%3Cstop offset=%221%22 stop-color=%22%236366F1%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width=%22128%22 height=%22128%22 rx=%2230%22 fill=%22url%28%23g%29%22/%3E%3Crect x=%2214%22 y=%2214%22 width=%22100%22 height=%22100%22 rx=%2224%22 fill=%22%23fff%22 fill-opacity=%22.14%22/%3E%3Cpath d=%22M50 36.5v55a4 4 0 0 0 6 3.4l45-27.5a4 4 0 0 0 0-6.8L56 33.1a4 4 0 0 0-6 3.4z%22 fill=%22%23fff%22/%3E%3C/svg%3E';
const MAINT_TITLE = 'Maintenance Mode';
const MAINT_MSG = "We are currently undergoing scheduled maintenance to bring you a better experience. We'll be back online shortly!";
const DEFAULT_INSTRUCTIONS = [
  'Tap "Install this app" to open {app} on the Google Play Store and install it.',
  'Use {app} and explore it for a few minutes.',
  'Write your own honest feedback — do not copy a scripted review or promise a star rating.',
  'Come back here and upload the screenshot before the timer ends.',
  'The screenshot must not be cropped or edited.'
];
const DAY = 864e5;
const RANGE_MS = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY };

const app = initializeApp(firebaseConfig);
/* No popup resolver at startup => Google's gapi script (apis.google.com) is NOT loaded unless Google sign-in is clicked on http(s). */
const auth = initializeAuth(app, { persistence: /^https?:$/.test(location.protocol) ? browserLocalPersistence : inMemoryPersistence });
let db;
try { db = getFirestore(app); }
catch (_) { db = getFirestore(); }

