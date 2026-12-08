# Task Gullak Admin Panel

Full-stack project: a static admin web app (Firebase Hosting) + Firebase backend (Firestore + Cloud Functions).
The app logic is unchanged; the single bundled `index.html` was split into normal HTML / CSS / JS files.

## Structure

```
task-gullak-admin-panel/
├── public/                     FRONTEND (deployed to Firebase Hosting)
│   ├── index.html              page markup only (login, sidebar, every page, dialogs)
│   ├── 404.html                shown for any wrong / unauthorised URL
│   ├── assets/                 logo + styles used by 404.html
│   ├── css/
│   │   ├── base.css            colours, cards, buttons, lists
│   │   ├── layout.css          layout, responsive, dashboard motion
│   │   ├── pages.css           task cards, approvals, reports, receipts
│   │   └── loader.css          loading ring + top bar
│   └── js/
│       ├── gate.js             secret-URL gate (runs first, redirects to /404.html)
│       ├── theme.js            light / dark theme bootstrap
│       ├── guard.js            readable error messages on the login screen
│       ├── boot.js             loads Firebase SDK, then every file below in order
│       ├── config.js           Firebase config, admin emails, DB connection
│       ├── helpers.js          small helpers + icons
│       ├── state.js            app state, toasts/dialogs, audit log, data accessors
│       ├── shell.js            navigation, click handling, login
│       ├── listeners.js        live Firestore listeners, finance numbers, render
│       ├── pages/              overview, approvals, tasks, comments, users,
│       │                       withdrawals, reports, notifications, bulk-access, system
│       ├── views/feedback.js   feedback page
│       └── init.js             start-up
├── functions/                  BACKEND - Cloud Functions (push notifications)
│   ├── index.js
│   └── package.json
├── firestore.rules             BACKEND - Firestore security rules
├── firebase.json               Hosting + Functions + Firestore config
├── tools/play-proxy-worker.js  optional Play Store proxy worker
├── docs/                       SETUP-STEPS.md + snippets for the user app
├── package.json                npm scripts (deploy helpers)
└── README.md
```

## Run locally
Serve the `public/` folder with any static server (the page must be opened over http/https):
`firebase emulators:start --only hosting` or `npx serve public`.
The panel only opens with its secret URL part (see `public/js/gate.js`); otherwise you are sent to `/404.html`.

## Deploy
```
npm i -g firebase-tools
firebase login
firebase use <your-firebase-project-id>
firebase deploy --only hosting            # admin website
firebase deploy --only functions          # push notifications (needs Blaze plan)
firebase deploy --only firestore:rules    # security rules
```

## Notes
- Files load in the order listed in `public/js/boot.js` (FILES). A new page = new file in `js/pages/` + one entry in that list.
- Notification rule: the admin panel is the ONLY sender of "new task" notifications (`onTaskCreated` in `functions/index.js` is disabled).
  Bulk-mode users receive only Test-Mode (selected tester) notices (`testNotice` flag).
