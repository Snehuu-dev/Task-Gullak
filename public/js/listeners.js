'use strict';
/* Live Firestore listeners, finance stats, render dispatch */

/* ============================================================
   REALTIME LISTENERS
   ============================================================ */
let raf = 0;
let schT = 0;
const schedule = () => { if (bulkRun) return; clearTimeout(schT); cancelAnimationFrame(raf); schT = setTimeout(() => { raf = requestAnimationFrame(() => renderAll()); setTimeout(() => { if (document.hidden) renderAll(); }, 300); }, 30); };

/* Submitted = hidden: once a user has submitted a task, add them to that task's blocked list so it never shows for them again.
   You decide per upload: edit the task and choose "Show it again to everyone who already submitted" (sets reshowAt = now). Only submissions made after that are counted. */
let syncT = 0, syncBusy = false;
const queueSync = () => { clearTimeout(syncT); syncT = setTimeout(syncSubmitters, 1500); };
async function syncSubmitters() {
  if (syncBusy || !S.admin || !S.live.tasks || !S.live.submissions) return;
  const jobs = {}, mig = [];
  for (const t of S.tasks) if ((t.autoBlockedUserIds || []).length) mig.push(t);   // tidy-up: earlier version had put submitters into the blocked list
  for (const sb of S.subs) {
    if (!sb.userId) continue; const t = taskOfSub(sb); if (!t || t.hideAfterComplete === false) continue;
    const re = num(t.reshowAt); if (re && subMs(sb) && subMs(sb) <= re) continue;
    if ((t.submittedUserIds || []).includes(sb.userId) || (t.autoBlockedUserIds || []).includes(sb.userId)) continue;
    (jobs[t.id] = jobs[t.id] || new Set()).add(sb.userId);
  }
  if (!mig.length && !Object.keys(jobs).length) return;
  syncBusy = true;
  try {
    for (const t of mig) { const u = t.autoBlockedUserIds; await updateDoc(doc(db, 'tasks', t.id), { blockedUserIds: arrayRemove(...u), submittedUserIds: arrayUnion(...u), autoBlockedUserIds: [] }); }
    for (const tid of Object.keys(jobs)) { const u = [...jobs[tid]]; await updateDoc(doc(db, 'tasks', tid), { submittedUserIds: arrayUnion(...u), updatedAt: serverTimestamp() }); }
  } catch (e) { console.warn('submitter sync', e.code || e.message); }
  syncBusy = false;
}

/* One person = one user.
   The same person can exist as several Firestore docs: Google sign-up -> Firebase UID doc, email + password -> "user_<email>" doc,
   or a stub created while signing up. We merge them into ONE user by e-mail (Gmail dots / +tags / googlemail.com are treated as the same),
   by the public user ID, and by the Firebase uid stored inside a doc. The UID doc wins; its wallet is shown (never added twice).
   Empty stubs (no e-mail, no name, no money) are hidden. */
const isLegacyId = id => /^user_/i.test(String(id)) || /@/.test(String(id));
function normEmail(e) {
  const m = String(e || '').trim().toLowerCase().match(/^([^@\s]+)@([^@\s]+)$/); if (!m) return '';
  let l = m[1], d = m[2]; if (d === 'googlemail.com') d = 'gmail.com';
  if (d === 'gmail.com') l = l.split('+')[0].replace(/\./g, '');
  return l + '@' + d;
}
const userEmailKey = u => normEmail(extractUserEmail(u));
const isGhostUser = u => !userEmailKey(u) && !String(u.fullName || u.name || u.displayName || '').trim() && !num(u.walletBalance) && !num(u.completedTasksCount) && !u.phone && !u.upiId;
function dedupeUsers(list) {
  const parent = list.map((_, i) => i), find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const seenKey = new Map(), byId = new Map(list.map((u, i) => [String(u.id).toLowerCase(), i]));
  const link = (k, i) => { if (!k) return; if (seenKey.has(k)) parent[find(i)] = find(seenKey.get(k)); else seenKey.set(k, i); };
  list.forEach((u, i) => {
    const rawIdLc = String(u.id || '').trim().toLowerCase();
    if (rawIdLc) link('id:' + rawIdLc, i);
    const strippedId = rawIdLc.replace(/^(user_|uid_)+/i, '');
    if (strippedId) link('id:' + strippedId, i);
    const em = userEmailKey(u);
    if (em) link('e:' + em, i);
    const pub = String(u.userId || '').trim().toLowerCase();
    if (pub && pub !== rawIdLc) {
      link('p:' + pub, i);
      const strippedPub = pub.replace(/^(user_|uid_)+/i, '');
      if (strippedPub) link('id:' + strippedPub, i);
      if (byId.has(pub)) parent[find(i)] = find(byId.get(pub));
    }
    ['uid', 'authUid', 'firebaseUid'].forEach(f => {
      const v = String(u[f] || '').trim().toLowerCase();
      if (v && v !== rawIdLc) {
        const strippedV = v.replace(/^(user_|uid_)+/i, '');
        if (strippedV) link('id:' + strippedV, i);
        if (byId.has(v)) parent[find(i)] = find(byId.get(v));
      }
    });
  });
  const g = new Map(); list.forEach((u, i) => { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(u); });
  const out = [];
  const hasProfile = u => !!(userEmailKey(u) || String(u.fullName || u.name || u.displayName || '').trim());
  g.forEach(arr => {
    if (arr.length === 1) { if (!isGhostUser(arr[0])) out.push(arr[0]); return; }
    if (arr.every(isGhostUser)) return;
    arr.sort((a, b) => (hasProfile(b) - hasProfile(a)) || (isLegacyId(a.id) - isLegacyId(b.id)) || (num(b.walletBalance) - num(a.walletBalance)) || (userSeen(b) - userSeen(a)));
    const p = { ...arr[0] }, rest = arr.slice(1);
    rest.forEach(o => Object.keys(o).forEach(k => { if (k !== 'id' && (p[k] === undefined || p[k] === null || p[k] === '')) p[k] = o[k]; }));
    p.isBanned = arr.some(x => x.isBanned);
    const hasBulkActive = arr.some(x => x && (x.bulkMode === true || x.isBulkActive === true || ['approved', 'accepted', 'active'].includes(String(x.bulkStatus || '').trim().toLowerCase())));
    const pBulkSt = String(p.bulkStatus || '').trim().toLowerCase();
    if (hasBulkActive && pBulkSt !== 'rejected' && pBulkSt !== 'revoked') {
      p.bulkMode = true;
      p.isBulkActive = true;
      if (!pBulkSt || pBulkSt === 'none') p.bulkStatus = 'approved';
    }
    const seen = Math.max(...arr.map(userSeen)); if (seen) p.lastActiveAt = seen;
    const joins = arr.map(userMs).filter(Boolean); if (joins.length) p.createdAt = Math.min(...joins);
    p._aliases = rest.map(o => o.id); p._merged = arr.length;
    out.push(p);
  });
  return out;
}
let started = false;
S.serverSeen = S.serverSeen || {};
/* A snapshot that comes only from the empty local cache is NOT "loaded": keep the loader until the server answers
   (this was why Users / Wallet sometimes stayed empty on the very first login). Errors retry by themselves. */
function listen(key, ref, apply, attempt = 0) {
  let applied = false;
  onSnapshot(ref, { includeMetadataChanges: true }, snap => {
    if (!snap.metadata.fromCache) S.serverSeen[key] = true;
    if (!applied || snap.docChanges().length) { apply(snap); applied = true; }
    const emptyCache = snap.metadata.fromCache && snap.empty && navigator.onLine && !S.serverSeen[key];
    if (emptyCache) { schedule(); return; }
    S.live[key] = true; S.errs[key] = null; schedule(); if (key === 'tasks' || key === 'submissions') queueSync(); if (key === 'submissions' || key === 'subArchive') queueMirror();
  }, err => {
    S.live[key] = false; S.errs[key] = err.code || err.message; if (!['adminLogs', 'adminMeta', 'subArchive'].includes(key)) console.warn('Listener', key, err.code || err.message); schedule();
    if (attempt < 5 && key !== 'subArchive') setTimeout(() => listen(key, ref, apply, attempt + 1), Math.min(20000, 1500 * Math.pow(2, attempt)));
  });
}
/* ---- approvals keep their history: every submission is mirrored (text only, small) to submissionArchive, so a record never
   disappears from Approvals when the task or the original submission is deleted. Delete from the Approvals page to remove for good. ---- */
S.subsLive = []; S.subsArch = [];
function rebuildSubs() {
  const seen = new Set((S.subsLive || []).map(s => s.id));
  const gone = S.live.submissions ? (S.subsArch || []).filter(a => !seen.has(a.id)).map(a => ({ ...a, _gone: true, status: ['approved', 'rejected'].includes(String(a.status || '').toLowerCase()) ? a.status : 'removed', createdAt: a.createdAtMs || 0, updatedAt: a.updatedAtMs || a.createdAtMs || 0 })) : [];
  S.subs = (S.subsLive || []).concat(gone).sort((a, b) => subMs(b) - subMs(a));
  if (typeof queueLock === 'function') queueLock();
}

/* task logos: read the archived ones once, then save every live task's logo to taskArchive (only if missing) and to this browser */
S.archIcon = {}; S.archIconsLoaded = false; S.archMeta = null;
async function loadArchiveIcons() {
  try {
    const sn = await getDocs(collection(db, 'taskArchive'));
    const byId = {}, byTitle = {};
    sn.docs.forEach(d => { const x = d.data() || {}, lc = v => String(v || '').trim().toLowerCase(); if (x.appId || x.title) { const m = { appId: x.appId || '', title: x.title || '' }; byId[d.id] = m; const tk = lc(stripBulk(x.title)); if (tk && m.appId && !byTitle[tk]) byTitle[tk] = m; } if (iconOk(x.iconUrl)) { S.archIcon[d.id] = x.iconUrl; rememberIcon(d.id, x.appId, x.title, x.iconUrl); } });
    S.archMeta = { byId, byTitle };
  } catch (e) { console.warn('archive icons', e.code || e.message); }
  S.archIconsLoaded = true; rememberTaskIcons(); queueMirror(); schedule();
}
function rememberTaskIcons() {
  let ch = false;
  (S.tasks || []).forEach(t => {
    const ic0 = t.iconUrl || t.appIcon || t.taskPfpBase64; if (!iconOk(ic0)) return;
    if (rememberIcon(t.id, t.appId || t.packageName, taskName(t), ic0)) ch = true;
    if (S.archIconsLoaded && S.admin && S.archIcon[t.id] !== ic0) {
      S.archIcon[t.id] = ic0;
      setDoc(doc(db, 'taskArchive', t.id), { id: t.id, title: taskName(t), appId: t.appId || t.packageName || '', iconUrl: ic0, iconSavedAt: serverTimestamp() }, { merge: true }).catch(() => { });
    }
  });
  if (ch) schedule();
}
let mirT = 0, mirBusy = false;
const queueMirror = () => { clearTimeout(mirT); mirT = setTimeout(mirrorSubs, 4000); };
async function mirrorSubs() {
  if (mirBusy || S.mirrorErr || !S.admin || !S.live.submissions || !S.live.subArchive) return;
  if (busy || bulkRun) return queueMirror();
  const arch = new Map((S.subsArch || []).map(a => [a.id, a]));
  const todo = (S.subsLive || []).filter(s => { const a = arch.get(s.id); return !a || String(a.status || '') !== subSt(s) || (!a.screenshotUrl && s.screenshotUrl) || (!a.taskIconUrl && !!realSubIcon(s)); }).slice(0, 40);
  if (!todo.length) return; mirBusy = true;
  try {
    await pool(todo, async s => {
      const t = taskOfSub(s), icon = realSubIcon(s) || (arch.get(s.id) || {}).taskIconUrl || '';
      await setDoc(doc(db, 'submissionArchive', s.id), { id: s.id, taskId: s.taskId || '', taskTitle: s.taskTitle || (t ? taskName(t) : ''), ...(icon ? { taskIconUrl: icon } : {}), userId: s.userId || '', userName: s.userName || '', userEmail: s.userEmail || '', status: subSt(s), rewardAmount: num(s.rewardAmount), proofText: String(s.proofText || '').slice(0, 600), adminNote: s.adminNote || '', createdAtMs: subMs(s), updatedAtMs: tsMs(s.updatedAt) || 0, screenshotUrl: s.screenshotUrl || '', mirroredAt: serverTimestamp() }, { merge: true });
    }, 4);
  } catch (e) { S.mirrorErr = e.code || e.message; console.warn('submission mirror stopped:', S.mirrorErr); }
  mirBusy = false; if (!S.mirrorErr && todo.length === 40) queueMirror();
}
function startListeners() {
  if (started) return; started = true; S.bootAt = Date.now(); setTimeout(schedule, 250); setTimeout(schedule, 8200); syncClock();
  listen('tasks', collection(db, 'tasks'), snap => { S.tasks = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)); setTimeout(rememberTaskIcons, 500); setTimeout(sweepExpired, 800); setTimeout(sweepOldTasks, 1200); setTimeout(sweepOldBcasts, 1500); });
  listen('submissions', collection(db, 'submissions'), snap => { S.subsLive = snap.docs.map(d => ({ id: d.id, ...d.data() })); rebuildSubs(); });
  listen('withdrawals', collection(db, 'withdrawals'), snap => { S.wds = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => wdMs(b) - wdMs(a)); });
  listen('users', collection(db, 'users'), snap => {
    S.usersRaw = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    S.users = dedupeUsers(S.usersRaw);
    S.uidAlias = new Map();
    S.users.forEach(u => {
      const pid = String(u.id || '').trim();
      if (!pid) return;
      S.uidAlias.set(pid.toLowerCase(), pid);
      if (u.userId) S.uidAlias.set(String(u.userId).trim().toLowerCase(), pid);
      if (u.uid) S.uidAlias.set(String(u.uid).trim().toLowerCase(), pid);
      const em = extractUserEmail(u);
      if (em) S.uidAlias.set(em.toLowerCase(), pid);
      (u._aliases || []).forEach(a => {
        if (a) S.uidAlias.set(String(a).trim().toLowerCase(), pid);
      });
    });
  });
  /* less important data waits until the page is idle, so the first screen loads sooner */
  const later = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 800));
  setTimeout(() => { try { if (typeof purgeTrash === 'function') purgeTrash(); } catch (_) { } }, 6000);
  later(() => {
    listen('broadcasts', collection(db, 'broadcasts'), snap => { S.bcasts = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)); });
    listen('feedbacks', collection(db, 'feedbacks'), snap => { S.feedbacks = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.createdAt || b.createdAtMs) - tsMs(a.createdAt || a.createdAtMs)); });
    listen('adminLogs', query(collection(db, 'adminLogs'), orderBy('createdMs', 'desc'), limit(300)), snap => { S.logs = snap.docs.map(d => ({ id: d.id, ...d.data() })); });
    listen('adminMeta', collection(db, 'adminMeta'), snap => { S.meta = {}; snap.docs.forEach(d => { S.meta[d.id] = d.data(); }); });
    listen('subArchive', collection(db, 'submissionArchive'), snap => { S.subsArch = snap.docs.map(d => ({ id: d.id, ...d.data() })); rebuildSubs(); });
    startBulkListener();
    loadArchiveIcons();
  });
}

/* ============================================================
   FINANCE / MONTH STATS (shared by dashboard + reports)
   ============================================================ */
function getFinance(key) {
  const fromDb = S.meta['finance_' + key];
  if (fromDb) return fromDb;
  try { return JSON.parse(localStorage.getItem('anytask_finance_' + key) || '{}'); } catch { return {}; }
}
function monthStats(key) {
  const [a, b] = monthRange(key), inR = t => t >= a && t < b;
  const subs = S.subs.filter(s => inR(subMs(s) || Date.now()));                                   // submitted this month
  const ap = S.subs.filter(s => subSt(s) === 'approved' && inR(approvalMs(s)));                    // approved this month
  const rj = S.subs.filter(s => subSt(s) === 'rejected' && inR(approvalMs(s)));
  const pn = subs.filter(s => subSt(s) === 'pending');
  const spent = ap.reduce((n, s) => n + num(s.rewardAmount), 0);                                   // what you spent on rewards
  const act = new Set(subs.map(s => canon(s.userId)).filter(Boolean));
  S.users.forEach(u => { if (inR(userSeen(u))) act.add(u.id); });
  const wds = S.wds.filter(w => inR(wdMs(w)));
  const sum = l => l.reduce((n, w) => n + num(w.amount), 0);
  const payouts = S.wds.filter(w => wdSt(w) === 'approved' && inR(wdPaidMs(w)));                   // paid out this month
  return {
    key, subs, ap, rj, pn, rewards: spent, spent, newUsers: S.users.filter(u => inR(userMs(u))).length, active: act.size,
    wds, requested: sum(wds), payouts, paid: payouts.reduce((n, w) => n + (num(w.paidAmount) || num(w.amount)), 0),
    pending: sum(wds.filter(w => ['pending', 'processing'].includes(wdSt(w))))
  };
}
const dayBins = (items, msFn, n = 7) => {
  const out = Array(n).fill(0), end = new Date(); end.setHours(24, 0, 0, 0);
  items.forEach(it => { const t = msFn(it); const i = n - 1 - Math.floor((end.getTime() - 1 - t) / DAY); if (t && i >= 0 && i < n) out[i]++; });
  return out;
};
const approvalMs = s => tsMs(s.updatedAt) || subMs(s);

/* ============================================================
   RENDER DISPATCH
   ============================================================ */
window.RENDER = window.RENDER || {};
var RENDER = window.RENDER;

function renderAll(force) {
  { const tl = $('#top-load'); if (tl) tl.classList.toggle('on', !!S.admin && ['tasks', 'submissions', 'users', 'withdrawals'].some(k => !S.live[k] && !S.errs[k])); }
  if (!S.admin) return;
  renderChrome();
  const fn = RENDER[S.view]; if (fn) fn(force);
  renderBulk();
  if (S.drawer.uid) renderDrawer();
}
function renderChrome() {
  const ps = pendingSubs().length, pw = pendingWds().length;
  $('#bdg-appr').textContent = ps; $('#bdg-appr').classList.toggle('hidden', !ps);
  { const bp = bulkRows().filter(r => r.status === 'pending').length, bb = $('#bdg-bulk'); if (bb) { bb.textContent = bp; bb.classList.toggle('hidden', !bp); } }
  $('#bdg-wd').textContent = pw; $('#bdg-wd').classList.toggle('hidden', !pw);
  const bell = ps + pw; $('#bell-cnt').textContent = bell > 99 ? '99+' : bell; $('#bell-cnt').classList.toggle('hidden', !bell);
  const core = ['users', 'tasks', 'submissions', 'withdrawals', 'broadcasts'];
  const errs = core.filter(k => S.errs[k]), okAll = core.every(k => S.live[k]);
  const c = $('#conn');
  c.classList.toggle('off', !okAll);
  c.lastElementChild.textContent = errs.length ? 'Check access' : okAll ? 'Online' : 'Connecting…';
  const on = isMaintActive();
  ['ov-switch', 'mt-switch'].forEach(id => { const e = $('#' + id); if (e) { e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); } });
}

