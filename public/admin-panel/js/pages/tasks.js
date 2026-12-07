'use strict';
/* Task Management + task editor */

/* ============================================================
   TASKS
   ============================================================ */
function taskDayRange(f) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime();
  if (f.day === 'today') return { from: t0, to: t0 + DAY - 1, label: 'Today (' + fmtD(t0) + ')', ymd: [ymd(t0), ymd(t0)] };
  if (f.day === 'yesterday') return { from: t0 - DAY, to: t0 - 1, label: 'Yesterday (' + fmtD(t0 - DAY) + ')', ymd: [ymd(t0 - DAY), ymd(t0 - DAY)] };
  if (f.day === '7d') return { from: t0 - 6 * DAY, to: t0 + DAY - 1, label: 'Last 7 days', ymd: [ymd(t0 - 6 * DAY), ymd(t0)] };
  if (f.day === 'date' && f.date) { const a = new Date(f.date + 'T00:00:00').getTime(); return { from: a, to: a + DAY - 1, label: fmtD(a), ymd: [f.date, f.date] }; }
  return null;
}
function tasksSubsMap() {
  const m = new Map(S.tasks.map(t => [t.id, []]));
  S.subs.forEach(s => {
    let id = m.has(s.taskId) ? s.taskId : null;
    if (!id) { const t = S.tasks.find(t => taskName(t).trim().toLowerCase() === String(s.taskTitle || '').trim().toLowerCase()); id = t && t.id; }
    if (id) m.get(id).push(s);
  });
  return m;
}
const TASK_PILL = { active: '<span class="pill ok">LIVE</span>', paused: '<span class="pill mute">PAUSED</span>', draft: '<span class="pill info">DRAFT</span>', archived: '<span class="pill mute">ARCHIVED</span>' };
RENDER.tasks = () => {
  const f = S.tasksUI, q = f.q.trim().toLowerCase();
  const sm = tasksSubsMap(), t0 = new Date().setHours(0, 0, 0, 0), rg = { from: t0, to: t0 + DAY - 1 };   // task info = today only
  let list = S.tasks.filter(t => (f.status === 'all' || taskStatus(t) === f.status) && (!q || [taskName(t), t.id, t.appId, t.packageName, t.category].join(' ').toLowerCase().includes(q)));
  if (!S.live.tasks && !S.tasks.length) { setHTML($('#tasks-grid'), skelCards(4)); return; }
  const p = paginate(list, 'tasks', 12, f);
  setHTML($('#tasks-grid'), p.items.map(t => {
    const subs = (sm.get(t.id) || []).filter(x => subMs(x) >= rg.from && subMs(x) <= rg.to), pn = subs.filter(s => subSt(s) === 'pending').length, ap = subs.filter(s => subSt(s) === 'approved').length, rj = subs.filter(s => subSt(s) === 'rejected').length;
    const isTestTask = !!(t.adminTesterOnly || t.testerOnly || t.adminIsBulkTest || t.isBulkTest || t.adminIsNormalTest || t.isNormalTest);
    const isBulkTestTask = !!(t.adminIsBulkTest || t.isBulkTest || ((t.adminTesterOnly || t.testerOnly) && t.testerType === 'bulk'));
    const isNormalTestTask = !!(t.adminIsNormalTest || t.isNormalTest || ((t.adminTesterOnly || t.testerOnly) && t.testerType !== 'bulk'));
    const st = taskStatus(t), liability = pn * taskReward(t), blockedList = Array.isArray(t.manualBlockedUserIds) ? t.manualBlockedUserIds : (isTestTask ? [] : (t.blockedUserIds || [])), blocked = new Set(blockedList.map(canon)).size;
    const modeLabel = isBulkTestTask ? 'Bulk Test' : (isNormalTestTask ? 'Normal Test' : ({ normal: 'Normal', bulk: 'Bulk', both: 'Normal + Bulk', test: 'Normal Test' })[t.taskMode || 'normal']);
    return `<div class="card tcard">
      <div class="row" style="align-items:flex-start;gap:10px"><img class="appico" src="${esc(taskIcon(t))}" alt="" loading="lazy">
        <div class="grow" style="min-width:0"><div class="row between" style="gap:6px"><h4 class="b fs16 trunc">${esc(taskName(t))}</h4>${TASK_PILL[st]}</div>
          <div class="row wrap gap6 fs12 mt4 tmeta"><span class="brand-t xb">${inr(taskReward(t))}</span><span class="mchip rate">${ic('star', 12)}${esc(String(t.appRating || t.rating || '—'))}</span><span class="mchip">${ic('download', 12)}${esc(String(t.appDownloads || t.downloads || '—'))}</span><span class="mchip">${ic('clock', 12)}${num(t.durationMinutes) || 15}m</span></div>
          <div class="row wrap gap6 mt6"><span class="tag mono">ID ${esc(t.id.slice(0, 8))}</span><span class="tag">${modeLabel}</span>${isTestTask ? `<span class="tag tgi">${ic('users', 11)}${(t.testerEmails || []).length} testers</span>` : ''}<span class="tag tgi">${ic('file', 11)}${(t.comments || []).length} comments</span><span class="tag tgi">${ic('ban', 11)}${blocked} blocked</span></div></div></div>
      <div class="mini" style="grid-template-columns:repeat(4,1fr)"><div><b>${subs.length}</b>Submitted</div><div><b>${subs.filter(x => shotOf(x)).length}</b>Screenshots</div><div><b>${pn}</b>Pending</div><div><b>${ap}</b>Approved</div></div>
      <div class="row between wrap fs12"><span class="muted">${rj} rejected</span><span class="b">Pending reward liability: <span class="brand-t">${inr(liability)}</span></span></div>
      <div class="row wrap tcact" style="border-top:1px solid var(--line);padding-top:10px;gap:6px">
        <button class="btn ghost sm" data-act="${st === 'active' ? 'taskPause' : 'taskActivate'}" data-id="${esc(t.id)}">${ic(st === 'active' ? 'pause' : 'play', 14)}${st === 'active' ? 'Pause' : 'Activate'}</button>
        <button class="btn ghost sm" data-act="taskApprovals" data-id="${esc(t.id)}">${ic('approve', 14)}Proofs</button>
        <div class="grow"></div>
        <button class="btn blue sm" data-act="editTask" data-id="${esc(t.id)}">${ic('edit', 14)}Edit</button>
        ${st !== 'archived' ? `<button class="btn ghost sm" data-act="taskArchive" data-id="${esc(t.id)}" title="Archive">${ic('folder', 14)}</button>` : ''}
        <button class="btn bad sm" data-act="taskDelete" data-id="${esc(t.id)}" title="Delete">${ic('trash', 14)}</button>
      </div></div>`;
  }).join('') || `<div class="card" style="grid-column:1/-1">${emptyHTML('tasks', S.tasks.length ? 'No tasks match these filters.' : 'No tasks yet. Click “Add New Task” to publish one.')}</div>`);
  setHTML($('#tasks-pager'), pagerHTML(p));
};
INP.taskQ = el => { S.tasksUI.q = el.value; S.tasksUI.page = 1; renderAll(); };
INP.taskStatus = el => { S.tasksUI.status = el.value; S.tasksUI.page = 1; renderAll(); };
ACT.taskApprovals = el => {
  const t = S.tasks.find(x => x.id === el.dataset.id);
  go('approvals', { range: 'all', status: 'all', q: t ? taskName(t) : '' });
};
async function setTaskStatus(id, newStatus) {
  const active = newStatus === 'active';
  const patch = { active, isActive: active, status: newStatus, updatedAt: serverTimestamp(), updatedBy: S.admin };
  await updateDoc(doc(db, 'tasks', id), patch);
  try { await updateDoc(doc(db, 'offers', id), patch); } catch (_) { }
  logAction('task_status', id, { status: newStatus });
}
/* A task lives only on the day it was added: from the next day it is deleted automatically (submissions / approvals are kept). */
async function sweepOldTasks() {
  if (!S.admin || !S.live.tasks || S.clockOff === undefined) return;
  if (S.clockOff === null) return;                                              // server time unknown: never delete
  if (Math.abs(S.clockOff) > 300000) { if (!S.clockWarned) { S.clockWarned = true; toast(`This device’s clock is ${Math.round(Math.abs(S.clockOff) / 60000)} min off — auto-delete paused`, 'bad'); } return; }
  const t0 = new Date(serverNow()).setHours(0, 0, 0, 0), old = S.tasks.filter(t => { const c = tsMs(t.createdAt); return c > 0 && c < t0 && !t.keepForever && !sweepOldTasks.done.has(t.id); });
  if (!old.length) return;
  for (const t of old) {
    sweepOldTasks.done.add(t.id);
    try { await archiveTask(t); await deleteDoc(doc(db, 'tasks', t.id)); try { await deleteDoc(doc(db, 'offers', t.id)); } catch (_) { } logAction('task_auto_delete', t.id, { title: taskName(t) }); }
    catch (e) { sweepOldTasks.done.delete(t.id); console.warn('auto-delete', e.code || e.message); }
  }
  toast(`${old.length} old task${old.length > 1 ? 's' : ''} removed automatically`);
}
sweepOldTasks.done = new Set();
async function sweepOldBcasts() {
  if (!S.admin || !S.clockOff && S.clockOff !== 0 || Math.abs(S.clockOff) > 300000) return; const now = serverNow();
  const old = S.bcasts.filter(b => b.id !== 'system_maintenance_banner' && num(b.expiresAtMillis) > 0 && num(b.expiresAtMillis) < now && !sweepOldBcasts.done.has(b.id)).slice(0, 40);
  for (const b of old) { sweepOldBcasts.done.add(b.id); try { await deleteDoc(doc(db, 'broadcasts', b.id)); try { await deleteDoc(doc(db, 'notifications', b.id)); } catch (_) { } const tu = b.targetUserId || b.userId; if (tu && tu !== 'all') { try { await deleteDoc(doc(db, 'users', String(tu), 'notifications', b.id)); } catch (_) { } } } catch (e) { sweepOldBcasts.done.delete(b.id); } }
}
sweepOldBcasts.done = new Set();
/* Users are told when a task goes live (sent at most once per task; Bulk task notifications are completely disabled). */
async function notifyTaskLive(t) {
  if (!t || !t.id || t.notifiedAt || notifyTaskLive.sent.has(t.id)) return;
  const modeLower = String(t.taskMode || '').toLowerCase();
  const modeUpper = String(t.modeType || t.mode_type || '').toUpperCase();
  const isBulkTask = modeLower === 'bulk' || modeUpper === 'BULK' || t.isBulk === true || t.adminIsBulkTest === true || t.isBulkTest === true || t.testerType === 'bulk';
  /* Point 11: Bulk task notifications must be completely disabled — never send notifications for Bulk tasks */
  if (isBulkTask) return;

  const isNormTest = !!(t.adminIsNormalTest || t.isNormalTest || ((t.adminTesterOnly || t.testerOnly) && t.testerType !== 'bulk') || modeLower === 'test');
  notifyTaskLive.sent.add(t.id);
  const nowMs = Date.now();
  t.notifiedAt = nowMs;
  const liveRef = S.tasks.find(x => x && x.id === t.id);
  if (liveRef) liveRef.notifiedAt = nowMs;

  try {
    await updateDoc(doc(db, 'tasks', t.id), { notifiedAt: nowMs });
    try { await updateDoc(doc(db, 'offers', t.id), { notifiedAt: nowMs }); } catch (_) { }

    const dur = num(t.durationMinutes) || 15;
    const title = `New task: ${taskName(t)}`;
    const message = `Earn ${inr(taskReward(t))} — finish within ${dur} min. Open the app now.`;
    const bulkUserIds = [...new Set(bulkWorkers().flatMap(u => idsOfUser(u.id)))];

    if (isNormTest) {
      /* Point 10 & 11: Tester notifications go ONLY to selected eligible Normal Tester users (never to Normal non-testers or Bulk users) */
      const rawTesterIds = Array.isArray(t.testerUserIds) ? t.testerUserIds : [];
      const normalTesterTargets = [...new Set(rawTesterIds.map(id => {
        const u = typeof userByAnyId === 'function' ? userByAnyId(id) : userInfo(id);
        if (!u || isBulkUser(u)) return '';
        return u.id;
      }).filter(Boolean))];
      if (!normalTesterTargets.length) return;
      for (const target of normalTesterTargets) {
        await sendNotice({
          title,
          message,
          target,
          ttl: 1440,
          type: 'new_task',
          link: 'task/' + t.id,
          dedupeKey: `task_live_${t.id}_${target}`,
          extra: {
            taskId: t.id,
            testerOnly: true,
            targetMode: 'tester_normal',
            modeType: 'NORMAL',
            excludeBulkUsers: true,
            isBulkNotification: false,
            blockedUserIds: bulkUserIds
          }
        });
      }
      logAction('task_notify', t.id, { title: taskName(t), mode: 'normal_tester', recipients: normalTesterTargets.length });
      return;
    }

    /* Point 1 & 11: Normal task notification — sent once with deterministic ID, explicitly excluding all Bulk users */
    await sendNotice({
      title,
      message,
      target: 'all',
      ttl: 1440,
      type: 'new_task',
      link: 'task/' + t.id,
      dedupeKey: `task_live_${t.id}`,
      extra: {
        taskId: t.id,
        testerOnly: false,
        targetMode: 'normal',
        modeType: 'NORMAL',
        excludeBulkUsers: true,
        isBulkNotification: false,
        blockedUserIds: bulkUserIds,
        excludedUserIds: bulkUserIds
      }
    });
    logAction('task_notify', t.id, { title: taskName(t), mode: 'normal_only', excludedBulkUsers: bulkUserIds.length });
  } catch (e) {
    notifyTaskLive.sent.delete(t.id);
    console.warn('task notify', e.code || e.message);
    toast('Task saved, but the notification could not be sent: ' + (e.code || e.message), 'bad');
  }
}
notifyTaskLive.sent = new Set();
ACT.taskPause = async el => { await setTaskStatus(el.dataset.id, 'paused'); toast('Task paused'); };
ACT.taskActivate = async el => {
  const t = S.tasks.find(x => x.id === el.dataset.id); if (!t) return;
  const bl = new Set(t.blockedUserIds || []), open = prevUsersForApp(taskName(t), t.appId || t.packageName).filter(u => !idsOfUser(u.id).some(i => bl.has(i)));
  if (open.length && !await confirmBox('Go live?', `<b>${open.length}</b> user${open.length > 1 ? 's' : ''} already did this app and ${open.length > 1 ? 'are' : 'is'} not blocked. Tap Edit → “Users who already did this app” to block them first, or go live anyway.`, { ok: 'Go live anyway' })) return;
  await setTaskStatus(t.id, 'active'); toast('Task is live', 'ok'); notifyTaskLive({ ...t, active: true });
};
ACT.taskArchive = async el => {
  const t = S.tasks.find(x => x.id === el.dataset.id); if (!t) return;
  if (!await confirmBox('Archive this task?', `<b>${esc(taskName(t))}</b> will be removed from the user app, but its data stays safe.`, { ok: 'Archive' })) return;
  await setTaskStatus(t.id, 'archived'); toast('Task archived');
};
ACT.taskDelete = async el => {
  const t = S.tasks.find(x => x.id === el.dataset.id); if (!t) return;
  if (!await confirmBox('Delete task permanently?', `<b>${esc(taskName(t))}</b> and its whole comment/feedback pool will be deleted. This cannot be undone. Archiving may be a better option.`, { ok: 'Delete task', danger: true })) return;
  await archiveTask(t);
  await deleteDoc(doc(db, 'tasks', t.id));
  try { await deleteDoc(doc(db, 'offers', t.id)); } catch (_) { }
  logAction('task_delete', t.id, { name: taskName(t) });
  toast('Task deleted');
};

/* ---------- task editor (separate full-screen form) ---------- */
const buildCommentItems = (taskId, title, appId, texts, existing = []) => {
  const byText = new Map(); (existing || []).forEach(i => { const a = byText.get(i.commentText) || []; a.push(i); byText.set(i.commentText, a); }); const now = Date.now();
  return texts.map((txt, i) => (byText.get(txt) || []).shift() || ({
    id: `cmt_${taskId.slice(0, 6)}_${now.toString(36)}_${i}`, appTitle: title, appId, taskId, commentText: txt, language: 'English', status: 'available',
    assignedUser: '', claimedAtMillis: 0, claimExpiresAtMillis: 0, submittedAtMillis: 0, updatedAtMillis: now
  }));
};
/* one person = one entry; blocking one login method blocks every id of that person (Google uid + email/password doc) */
function prevUsersForApp(title, appId) {
  const tl = String(title || '').trim().toLowerCase();
  const same = S.tasks.filter(t => (appId && (t.appId === appId || t.packageName === appId)) || (tl && taskName(t).trim().toLowerCase() === tl));
  const ids = new Set(same.map(t => t.id)), m = new Map();
  const add = (uid, name, st) => { if (!uid) return; const c = canon(uid), u = userInfo(uid); let e = m.get(c); if (!e) m.set(c, e = { id: c, name: (u && (u.fullName || u.email)) || name || c, email: (u && u.email) || '', n: 0, st: {} }); if (st) { e.n++; e.st[st] = (e.st[st] || 0) + 1; } };
  S.subs.forEach(x => { if (ids.has(x.taskId) || (tl && String(x.taskTitle || '').trim().toLowerCase() === tl)) add(x.userId, x.userName || x.userEmail, subSt(x)); });
  same.forEach(t => (t.submittedUserIds || []).forEach(u => add(u)));
  ((S.arch || {})[appId] || []).forEach(a => (a.submittedUserIds || []).forEach(u => add(u)));
  return [...m.values()].sort((a, b) => b.n - a.n);
}
const pkgOf = url => { const t = String(url || '').trim(); let m = t.match(/[?&]id=([a-zA-Z0-9._]+)/); if (m) return m[1]; m = t.match(/^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)+$/); return m ? m[0] : ''; };
function isBulkUser(u) {
  if (!u) return false;
  if (typeof bkState === 'function') return bkState(u) === 'active';
  return u.bulkMode === true || u.isBulkActive === true || ['approved', 'accepted', 'active'].includes(String(u.bulkStatus || '').trim().toLowerCase());
}
function findUserByQuery(q) {
  q = String(q || '').trim().toLowerCase(); if (!q) return null; const em = normEmail(q);
  return S.users.find(x => x && (String(x.id).toLowerCase() === q || String(x.userId || '').toLowerCase() === q || (em && userEmailKey(x) === em))) ||
    (typeof userByAnyId === 'function' ? userByAnyId(q) : null);
}
const TASK_TESTERS_KEY = 'tg_task_testers_v1';
function loadSavedTaskTesters() {
  const map = new Map();
  const addItem = (rawUid, rawEmail) => {
    const u = (rawUid && (typeof userByAnyId === 'function' ? userByAnyId(rawUid) : userInfo(rawUid))) || (rawEmail && findUserByQuery(rawEmail)) || null;
    const uid = u ? u.id : String(rawUid || rawEmail || '').trim();
    const email = String((u && extractUserEmail(u)) || rawEmail || '').trim().toLowerCase();
    const k = u ? canon(u.id) : (email ? 'e:' + normEmail(email) : canon(uid));
    if (!k || map.has(k)) return;
    map.set(k, { uid: u ? u.id : uid, email });
  };
  let foundSaved = false;
  try {
    const local = JSON.parse(localStorage.getItem(TASK_TESTERS_KEY) || 'null');
    if (Array.isArray(local)) {
      foundSaved = true;
      local.forEach(x => { if (x && typeof x === 'object') addItem(x.uid, x.email); else addItem(x, x); });
    }
  } catch (_) {}
  const metaDoc = S.meta && S.meta.task_testers;
  if (!foundSaved && metaDoc && (Array.isArray(metaDoc.testerUserIds) || Array.isArray(metaDoc.testerEmails))) {
    foundSaved = true;
    (metaDoc.testerUserIds || []).forEach(id => addItem(id, ''));
    (metaDoc.testerEmails || []).forEach(em => addItem('', em));
  }
  if (!foundSaved && typeof maintDoc === 'function') {
    const md = maintDoc() || {};
    (md.testerUserIds || []).forEach(id => addItem(id, ''));
    (md.testerEmails || []).forEach(em => addItem('', em));
  }
  return map;
}
function saveTaskTesters(map) {
  const rows = [...(map || new Map()).values()].map(r => {
    const u = (r.uid && userInfo(r.uid)) || (r.email && findUserByQuery(r.email)) || null;
    return {
      uid: u ? u.id : (r.uid || ''),
      email: String((u && extractUserEmail(u)) || r.email || '').trim().toLowerCase()
    };
  }).filter(r => r.uid || r.email);
  try { localStorage.setItem(TASK_TESTERS_KEY, JSON.stringify(rows)); } catch (_) {}
  const testerUserIds = [...new Set(rows.filter(r => r.uid).flatMap(r => idsOfUser(r.uid)))];
  const testerEmails = [...new Set(rows.map(r => r.email).filter(Boolean))];
  if (S.meta) S.meta.task_testers = { testerUserIds, testerEmails };
  try {
    setDoc(doc(db, 'adminMeta', 'task_testers'), {
      testerUserIds,
      testerEmails,
      updatedAt: serverTimestamp(),
      updatedBy: S.admin || ''
    }, { merge: true }).catch(() => {});
  } catch (_) {}
}
function ensureTaskTestersLoaded() {
  if (!S.tm.testers || !(S.tm.testers instanceof Map)) S.tm.testers = new Map();
  if (!S.tm.testers.size) {
    S.tm.testers = loadSavedTaskTesters();
  }
}
function openTaskModal(t) {
  if ($('#tm-id')) $('#tm-id').value = t ? t.id : '';
  const isBulkT = !!(t && (t.adminIsBulkTest || t.isBulkTest || t.isBulkTestMode || t.bulkTestMode || ((t.adminTesterOnly || t.testerOnly) && t.testerType === 'bulk')));
  const isNormT = !!(t && !isBulkT && (t.adminIsNormalTest || t.taskMode === 'test' || t.isNormalTest || t.isTest || t.isTestMode || t.testMode || ((t.adminTesterOnly || t.testerOnly) && t.testerType !== 'bulk')));
  S.tm.mode = isBulkT ? 'bulk' : (isNormT ? 'test' : ((t && t.taskMode) || 'normal'));
  S.tm.more = false;
  if ($('#tm-more')) $('#tm-more').checked = false;
  if ($('#tm-morewrap')) $('#tm-morewrap').classList.toggle('hidden', !!t);
  if ($('#tm-bulkmax')) $('#tm-bulkmax').value = (t && t.bulkMaxComments) || 5;
  S.tm.bw = { ids: new Set(((t && t.bulkWorkerIds) || []).map(canon)), price: {}, q: '' };
  ((t && t.bulkWorkerPrices) || []).forEach(x => { if (x && x.uid) S.tm.bw.price[canon(x.uid)] = num(x.price); });
  if ($('#tm-bw-q')) $('#tm-bw-q').value = '';
  S.tm.testers = loadSavedTaskTesters();
  if (t && ((t.testerUserIds && t.testerUserIds.length) || (t.testerEmails && t.testerEmails.length) || (t.testEmails && t.testEmails.length))) {
    (t.testerUserIds || []).forEach(i => {
      const u = userInfo(i), em = u ? extractUserEmail(u) : '';
      const k = u ? canon(u.id) : (em ? 'e:' + normEmail(em) : canon(i));
      if (k && !S.tm.testers.has(k)) S.tm.testers.set(k, { uid: u ? u.id : i, email: String(em || '').toLowerCase() });
    });
    ([...(t.testerEmails || []), ...(t.testEmails || [])]).forEach(em => {
      const u = findUserByQuery(em);
      const k = u ? canon(u.id) : ('e:' + normEmail(em));
      if (k && !S.tm.testers.has(k)) S.tm.testers.set(k, { uid: u ? u.id : '', email: String((u && extractUserEmail(u)) || em || '').toLowerCase() });
    });
  }
  if ($('#tm-is-test')) $('#tm-is-test').checked = isNormT;
  if ($('#tm-is-bulk-test')) $('#tm-is-bulk-test').checked = isBulkT;
  if ($('#tm-tester-in')) $('#tm-tester-in').value = '';
  if ($('#tm-notify')) $('#tm-notify').checked = !(t && t.notifiedAt);
  try { syncTmMode(); } catch (_) {}
  if ($('#tm-heading')) $('#tm-heading').textContent = t ? 'Edit Task' : 'Add New Task';
  if ($('#tm-url')) $('#tm-url').value = t ? (t.rawStoreUrl !== undefined ? t.rawStoreUrl : (t.storeUrl || t.actionUrl || t.appLink || '')) : '';
  if ($('#tm-title')) $('#tm-title').value = t ? taskName(t) : '';
  if ($('#tm-rating')) $('#tm-rating').value = t ? (t.appRating || t.rating || '') : '';
  if ($('#tm-downloads')) $('#tm-downloads').value = t ? (t.appDownloads || t.downloads || '') : '';
  const icon = t ? (t.iconUrl || t.appIcon || t.taskPfpBase64 || '') : '';
  if ($('#tm-icon-url')) $('#tm-icon-url').value = icon;
  if ($('#tm-icon-preview')) $('#tm-icon-preview').src = icon || PLAY_ICON;
  if ($('#tm-reward')) $('#tm-reward').value = t ? (taskReward(t) || 10) : 10;
  if ($('#tm-duration')) $('#tm-duration').value = t ? (num(t.durationMinutes) || 15) : 15;
  if ($('#tm-once')) $('#tm-once').value = t && t.hideAfterComplete === false ? 'keep' : 'hide';
  if ($('#tm-category')) $('#tm-category').value = t ? (t.category || 'App') : 'App';
  {
    const cur = t ? taskStatus(t) : 'active', sel = $('#tm-status');
    if (sel) {
      sel.innerHTML = [['active', 'Live (Active)'], ['paused', 'Paused'], ['draft', 'Draft'], ['archived', 'Archived']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
      sel.value = cur;
    }
  }
  if ($('#tm-instructions')) $('#tm-instructions').value = (t && (t.instructions || []).length ? t.instructions : DEFAULT_INSTRUCTIONS).join('\n');
  if ($('#tm-comments')) $('#tm-comments').value = t ? (t.comments || []).join('\n') : '';
  const manualBlocked = t ? (Array.isArray(t.manualBlockedUserIds) ? t.manualBlockedUserIds : ((t.adminTesterOnly || t.testerOnly) ? [] : (t.blockedUserIds || []))) : [];
  if ($('#tm-blocked')) $('#tm-blocked').value = manualBlocked.join(', ');
  if ($('#tm-error')) $('#tm-error').textContent = '';
  if ($('#tm-fetch-status')) $('#tm-fetch-status').textContent = 'Paste the link — app name, icon, rating and downloads are filled in automatically. If it fails, enter them manually or upload an icon.';
  if ($('#task-modal')) $('#task-modal').classList.add('show');
  try { refreshCompleted(); } catch (_) {}
  try { updateTaskPreview(); } catch (_) {}
}
function syncTmMode() {
  const isBulkTest = !!$('#tm-is-bulk-test')?.checked;
  const isTest = !isBulkTest && (!!$('#tm-is-test')?.checked || S.tm.mode === 'test');
  let m = S.tm.mode || (isTest ? 'test' : 'normal');
  if (isBulkTest) {
    if (m !== 'bulk' && m !== 'both') m = 'bulk';
  } else if (isTest) {
    m = 'test';
  } else if (m === 'test') {
    m = 'normal';
  }
  S.tm.mode = m;

  ['normal', 'bulk', 'both', 'test'].forEach(k => {
    const btn = $('#tm-m-' + k);
    if (btn) btn.classList.toggle('on', (k === 'test' ? (isTest || isBulkTest) : m === k));
  });

  if ($('#tm-is-test')) $('#tm-is-test').checked = isTest;
  if ($('#tm-is-bulk-test')) $('#tm-is-bulk-test').checked = isBulkTest;
  if (isTest || isBulkTest) ensureTaskTestersLoaded();
  const effectiveMode = (m === 'test' ? 'NORMAL' : m).toUpperCase();
  if ($('#tm-mode-type')) $('#tm-mode-type').value = effectiveMode;
  if ($('#tm-bulk-wrap')) $('#tm-bulk-wrap').style.display = (effectiveMode === 'BULK' || effectiveMode === 'BOTH' || isBulkTest) ? 'flex' : 'none';
  if ($('#tm-duration')) $('#tm-duration').disabled = (effectiveMode === 'BULK' || isBulkTest);
  /* Point 11: Bulk task notifications must be completely disabled */
  const ntChk = $('#tm-notify');
  if (ntChk) {
    const isBulkOnly = effectiveMode === 'BULK' || isBulkTest;
    if (isBulkOnly) {
      ntChk.checked = false;
      ntChk.disabled = true;
    } else {
      ntChk.disabled = false;
    }
  }
  const bwc = $('#tm-bw-card');
  if (bwc) {
    bwc.classList.remove('hidden');
    renderBw();
  }
  try { renderTesters(); } catch (_) {}
}

/* ---------- individual pricing & bulk workers: choose who gets a bulk task + set custom price for any selected user or bulk worker ---------- */
const bulkWorkers = () => S.users.filter(u => !u.isBanned && isBulkUser(u));
function renderBw() {
  const box = $('#tm-bw-list'); if (!box) return;
  const bw = S.tm.bw || (S.tm.bw = { ids: new Set(), price: {}, q: '' }), q = (bw.q || '').trim().toLowerCase();
  const isBulkTest = !!$('#tm-is-bulk-test')?.checked;
  const m = S.tm.mode || 'normal';
  const isBulkMode = m === 'bulk' || isBulkTest;
  const isBothMode = m === 'both';
  const pool = isBulkMode
    ? bulkWorkers()
    : isBothMode
      ? S.users.filter(u => !u.isBanned)
      : S.users.filter(u => !u.isBanned && !isBulkUser(u));
  const list = pool.filter(u => {
    const c = canon(u.id);
    if (q) return [u.fullName, u.email, u.id, u.userId].join(' ').toLowerCase().includes(q);
    if (isBulkMode) return true;
    return bw.ids.has(c) || num(bw.price[c]) > 0;
  });
  const displayList = (!list.length && !q && !isBulkMode) ? pool.slice(0, 30) : list;
  const base = num($('#tm-reward')?.value || 0);
  const cnt = $('#tm-bw-count');
  const pricedCount = Object.values(bw.price || {}).filter(v => num(v) > 0).length;
  if (cnt) {
    cnt.textContent = isBulkMode
      ? (bw.ids.size ? `${bw.ids.size} selected` : `all ${pool.length} bulk workers`)
      : (pricedCount ? `${pricedCount} custom price${pricedCount > 1 ? 's' : ''}` : 'default price for all');
  }
  setHTML(box, displayList.slice(0, 300).map(u => {
    const c = canon(u.id), on = bw.ids.has(c) || num(bw.price[c]) > 0, uBulk = isBulkUser(u);
    const uEmail = (typeof extractUserEmail === 'function' ? extractUserEmail(u) : u.email) || '';
    return `<div class="row" style="padding:7px 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel);gap:8px"><input type="checkbox" class="chk" data-in="tmBwSel" data-uid="${esc(c)}" ${on ? 'checked' : ''} aria-label="Select user"><div class="grow" style="min-width:0"><div class="row wrap" style="gap:6px"><span class="b fs13 trunc">${esc(u.fullName || uEmail || 'User')}</span><span class="pill ${uBulk ? 'info' : 'mute'}" style="font-size:9px;padding:1px 6px">${uBulk ? 'Bulk' : 'Single'}</span></div><div class="fs11 muted trunc">${esc(uEmail)}${uBulk ? ` · <span class="mono brand-t">ID ${esc(u.userId || u.id)}</span>` : ''}</div></div><div class="row" style="gap:4px"><span class="fs12 muted">₹</span><input class="in" style="width:78px;padding:6px 8px" type="number" min="1" placeholder="${base || 'price'}" value="${bw.price[c] || ''}" data-in="tmBwPrice" data-uid="${esc(c)}" aria-label="Custom price for this user"></div></div>`;
  }).join('') || `<div class="fs12 muted">${isBulkMode ? 'No active bulk workers yet. Activate users in Bulk Access first.' : 'Search by name or email above to assign an individual custom price to a specific user.'}</div>`);
}
INP.tmBwSel = el => { const bw = S.tm.bw, c = canon(el.dataset.uid); el.checked ? bw.ids.add(c) : (bw.ids.delete(c), delete bw.price[c]); renderBw(); };
INP.tmBwPrice = el => { const bw = S.tm.bw, c = canon(el.dataset.uid), v = Math.floor(num(el.value)); if (v > 0) { bw.price[c] = v; bw.ids.add(c); const cb = el.closest('.row').parentElement.querySelector('input[type=checkbox]'); if (cb) cb.checked = true; } else delete bw.price[c]; };
INP.tmBwQ = el => { S.tm.bw.q = el.value; renderBw(); };
ACT.tmBwAll = () => { bulkWorkers().forEach(u => S.tm.bw.ids.add(canon(u.id))); renderBw(); };
ACT.tmBwNone = () => { S.tm.bw.ids.clear(); S.tm.bw.price = {}; renderBw(); };
ACT.tmMode = el => {
  const k = el.dataset.k;
  if (k === 'test') {
    if ($('#tm-is-bulk-test')?.checked) {
      S.tm.mode = 'bulk';
    } else {
      S.tm.mode = 'test';
      if ($('#tm-is-test')) $('#tm-is-test').checked = true;
    }
    ensureTaskTestersLoaded();
  } else {
    S.tm.mode = k;
    if ($('#tm-is-test')) $('#tm-is-test').checked = false;
    if ($('#tm-is-bulk-test') && k !== 'bulk' && k !== 'both') $('#tm-is-bulk-test').checked = false;
  }
  syncTmMode();
};

/* ---------- test mode: only the Gmail / user IDs added here can see & submit this test task (like Maintenance Mode) ---------- */
function resolveTesterRecord(r) {
  const u = (r && r.uid && (typeof userByAnyId === 'function' ? userByAnyId(r.uid) : userInfo(r.uid))) ||
    (r && r.email && findUserByQuery(r.email)) || null;
  const email = String((u && extractUserEmail(u)) || (r && r.email) || '').trim().toLowerCase();
  const uid = u ? u.id : String((r && r.uid) || '').trim();
  const bulk = u ? isBulkUser(u) : false;
  return { u, uid, email, bulk };
}
function renderTesters() {
  const card = $('#tm-tester-card'); if (!card) return;
  const bulk = !!$('#tm-is-bulk-test')?.checked;
  const normal = !bulk && (!!$('#tm-is-test')?.checked || S.tm.mode === 'test');
  card.classList.toggle('hidden', !(normal || bulk));
  if (bulk) { const bwc = $('#tm-bw-card'); if (bwc) bwc.classList.add('hidden'); }
  if (!(normal || bulk)) return;
  ensureTaskTestersLoaded();
  const T = S.tm.testers || (S.tm.testers = new Map());
  const rows = [...T.entries()].map(([key, r]) => ({ key, ...resolveTesterRecord(r) }));
  const eligibleCount = rows.filter(x => x.u && (bulk ? x.bulk : !x.bulk)).length;
  if ($('#tm-tester-title')) {
    $('#tm-tester-title').textContent = bulk
      ? 'Bulk Test Testers (Sirf Bulk Email walon ko task jayega)'
      : 'Normal Test Testers (Sirf Normal Email walon ko task jayega)';
  }
  if ($('#tm-tester-count')) $('#tm-tester-count').textContent = `${eligibleCount}/${rows.length}`;
  const eligiblePool = S.users.filter(u => u && !u.isBanned && extractUserEmail(u) && (bulk ? isBulkUser(u) : !isBulkUser(u)));
  setHTML($('#tm-tester-dl'), eligiblePool.slice(0, 500).map(u => `<option value="${esc(extractUserEmail(u))}">${esc((u.fullName || '') + (isBulkUser(u) ? ' (Bulk)' : ' (Normal)'))}</option>`).join(''));
  setHTML($('#tm-tester-list'), rows.map(x => {
    const name = (x.u && (x.u.fullName || x.email)) || x.email || x.uid || 'Tester';
    const sub = [x.email, (x.u && (x.u.userId || x.u.id)) || x.uid].filter(Boolean).join(' · ');
    let badge = '';
    if (!x.u) {
      badge = `<span class="pill bad">User App Me Nahi Mila • Task Nahi Jayega</span>`;
    } else if (bulk) {
      badge = x.bulk
        ? `<span class="pill ok">Bulk Email • Task Jayega</span>`
        : `<span class="pill bad">Normal Email • Work Bulk Set Hai, Task Nahi Jayega</span>`;
    } else {
      badge = !x.bulk
        ? `<span class="pill ok">Normal Email • Task Jayega</span>`
        : `<span class="pill bad">Work Bulk Set Hai • Normal Task Nahi Jayega</span>`;
    }
    return `<div class="row between" style="padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel);gap:8px">
      <div class="row" style="gap:10px;min-width:0">
        <span class="avatar" style="width:32px;height:32px;background:var(--peach);color:var(--brand-deep);flex-shrink:0">${esc(String(name || 'T').trim().slice(0, 1).toUpperCase())}</span>
        <div style="min-width:0">
          <div class="row wrap" style="gap:6px;align-items:center">
            <span class="b fs13 trunc">${esc(name)}</span>
            ${badge}
          </div>
          <div class="fs11 muted mono trunc">${esc(sub)}</div>
        </div>
      </div>
      <button class="btn ghost xs" type="button" data-act="tmDelTester" data-key="${esc(x.key)}" aria-label="Remove tester">${ic('trash', 13)}</button>
    </div>`;
  }).join('') || '<div class="fs12 muted">Abhi koi tester add nahi hai. "+ Add tester" par click karke email select karein.</div>');
}
function addTesterQueries(parts) {
  const T = S.tm.testers || (S.tm.testers = new Map()), missing = [], mismatch = [];
  const isBulk = !!$('#tm-is-bulk-test')?.checked;
  let added = 0, dup = 0;
  parts.forEach(q => {
    const u = findUserByQuery(q);
    if (!u) { missing.push(q); return; }
    const k = canon(u.id);
    const em = String(extractUserEmail(u) || '').trim().toLowerCase();
    if (T.has(k)) { dup++; return; }
    T.set(k, { uid: u.id, email: em });
    added++;
    const uBulk = isBulkUser(u);
    if (isBulk && !uBulk) mismatch.push(`${em || u.fullName || u.id} (Normal user hai — Bulk task nahi jayega)`);
    else if (!isBulk && uBulk) mismatch.push(`${em || u.fullName || u.id} (Work Bulk set hai — Normal task nahi jayega)`);
  });
  saveTaskTesters(T);
  renderTesters();
  if (missing.length) toast('App me ye user nahi mila: ' + missing.join(', '), 'bad');
  else if (mismatch.length) toast('Warning: ' + mismatch.join(', '), 'bad');
  else if (added) toast(added + ' tester add hua', 'ok');
  else if (dup) toast('Ye tester pehle se add hai', 'bad');
  return { missing, added, dup };
}
ACT.tmAddTester = () => {
  const inp = $('#tm-tester-in'); if (!inp) return;
  const parts = String(inp.value || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  if (!parts.length) return toast('Gmail ya User ID likho', 'bad');
  const { missing } = addTesterQueries(parts);
  inp.value = missing.join(', ');
};
ACT.tmAskTester = async () => {
  const isBulk = !!$('#tm-is-bulk-test')?.checked;
  const v = await ask({
    title: isBulk ? 'Add Bulk Test Tester' : 'Add Normal Test Tester',
    body: isBulk
      ? 'Type the Gmail or user ID of an active Bulk worker. Normal users will NOT receive Bulk Test tasks.'
      : 'Type the Gmail or user ID of a Normal user. Users whose work is set to Bulk will NOT receive Normal Test tasks.',
    ok: 'Add',
    fields: [{ id: 'q', label: 'E-mail or user ID', required: true, placeholder: 'name@gmail.com' }]
  });
  if (!v || !v.q) return;
  const parts = String(v.q || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  if (!parts.length) return;
  addTesterQueries(parts);
};
ACT.tmDelTester = el => {
  const T = S.tm.testers;
  if (T) {
    const key = el.dataset.key || canon(el.dataset.uid);
    T.delete(key);
    if (el.dataset.uid) T.delete(canon(el.dataset.uid));
    saveTaskTesters(T);
  }
  renderTesters();
};
INP.tmNormalTest = el => {
  if (el.checked) {
    S.tm.mode = 'test';
    if ($('#tm-is-bulk-test')) $('#tm-is-bulk-test').checked = false;
    ensureTaskTestersLoaded();
  } else if (S.tm.mode === 'test') {
    S.tm.mode = 'normal';
  }
  syncTmMode();
};
INP.tmBulkTest = el => {
  if (el.checked) {
    if ($('#tm-is-test')) $('#tm-is-test').checked = false;
    if (S.tm.mode !== 'bulk' && S.tm.mode !== 'both') S.tm.mode = 'bulk';
    ensureTaskTestersLoaded();
  }
  syncTmMode();
};
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'tm-tester-in') { e.preventDefault(); ACT.tmAddTester(); } });
INP.tmMore = el => { S.tm.more = el.checked; };
function tmResetMore() {
  ['#tm-url', '#tm-title', '#tm-icon-url', '#tm-rating', '#tm-downloads', '#tm-category', '#tm-comments', '#tm-blocked'].forEach(i => { const e = $(i); if (e) e.value = ''; });
  $('#tm-icon-preview').src = PLAY_ICON; $('#tm-fetch-status').textContent = 'Saved. Add the next one.';
  try { refreshCompleted(); updateTaskPreview(); } catch (_) { } $('#tm-url').focus();
}
function closeTask() { $('#task-modal').classList.remove('show'); }
ACT.openTask = () => openTaskModal(null);
ACT.editTask = el => openTaskModal(S.tasks.find(x => x.id === el.dataset.id));
ACT.closeTask = closeTask;
function updateTaskPreview() {
  const title = ($('#tm-title')?.value || '').trim() || 'App name', reward = num($('#tm-reward')?.value || 10), dur = num($('#tm-duration')?.value || 15);
  const steps = lines($('#tm-instructions')?.value || '').slice(0, 5), st = $('#tm-status')?.value || 'draft';
  const preview = $('#tm-preview'); if (!preview) return;
  setHTML(preview, `<div class="fs11 muted" style="text-align:center;margin-bottom:8px">Task card${st !== 'active' ? ` <span class="pill mute">${st.toUpperCase()}</span>` : ''}</div>
    <div class="card"><div class="row"><img class="appico" src="${esc($('#tm-icon-url')?.value || PLAY_ICON)}" alt=""><div class="grow"><div class="b fs13 trunc">${esc(title)}</div><div class="fs11 muted">${esc($('#tm-category')?.value || 'App')} • ${dur} min</div></div><span class="pill ok">${inr(reward)}</span></div>
    <ol style="margin:10px 0 0;padding-left:18px;font-size:11.5px;color:var(--ink2);line-height:1.5">${steps.map(s => `<li>${esc(s).replaceAll('{app}', esc(title))}</li>`).join('')}</ol>
    <div class="btn primary" style="width:100%;margin-top:10px;pointer-events:none;font-size:12px">Start task</div></div>`);
}
let fetchTimer = 0;
INP.tmPrev = (el) => { updateTaskPreview(); if (el.id === 'tm-title') refreshCompleted(); };
INP.tmUrl = el => { refreshCompleted(); clearTimeout(fetchTimer); if (pkgOf(el.value)) fetchTimer = setTimeout(fetchPlayMeta, 500); };
INP.tmIconFile = el => {
  const f = el.files && el.files[0]; if (!f) return; const img = new Image(), url = URL.createObjectURL(f);
  img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(img, 0, 0, 128, 128); const d = c.toDataURL('image/png'); $('#tm-icon-url').value = d; $('#tm-icon-preview').src = d; URL.revokeObjectURL(url); updateTaskPreview(); toast('Icon added', 'ok'); };
  img.onerror = () => toast('Could not read that image', 'bad'); img.src = url; el.value = '';
};
INP.tmBlocked = () => refreshCompleted();
ACT.tmFetch = () => fetchPlayMeta();
ACT.tmToggleUsers = () => { S.tm.showCompleted = !S.tm.showCompleted; refreshCompleted(); };
/* Play Store pages are fetched by this site's own server (/api/play-proxy: same origin, cached). On a static-only host that route does not exist,
   the request fails fast and the free public proxies below take over. Optionally point it to your own Cloudflare Worker instead. */
const PLAY_PROXY = /^https?:$/.test(location.protocol) ? '/api/play-proxy' : '';
async function fetchHtml(target, pkg) {
  const enc = encodeURIComponent, titleOf = h => { const m = h.match(/<title[^>]*>([^<]*)/i) || h.match(/^Title:\s*(.+)$/im); return m ? m[1] : ''; };
  const valid = h => typeof h === 'string' && h.length > 1200 && !/just a moment|attention required|access denied|captcha|before you continue|error 4\d\d|403 forbidden|too many requests/i.test(titleOf(h)) && (h.includes(pkg) || /og:title/i.test(h)) && /google play|og:title/i.test(h);
  const get = async (url, kind, ms) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('http ' + r.status);
      const h = kind === 'json' ? ((await r.json()).contents || '') : await r.text();
      if (!valid(h)) throw new Error('bad page'); return h;
    } finally { clearTimeout(t); }
  };
  if (PLAY_PROXY) { try { return await get(PLAY_PROXY + (PLAY_PROXY.includes('?') ? '&' : '?') + 'url=' + enc(target), 'text', 12000); } catch (_) { } }
  const list = [
    [u => 'https://corsproxy.io/?url=' + enc(u)],
    [u => 'https://api.allorigins.win/get?url=' + enc(u), 'json'],
    [u => 'https://api.codetabs.com/v1/proxy/?quest=' + enc(u)],
    [u => 'https://api.allorigins.win/raw?url=' + enc(u)],
    [u => 'https://thingproxy.freeboard.io/fetch/' + u],
    [u => 'https://r.jina.ai/' + u]   // reader service: CORS-enabled, returns page text (parsed by parsePlay too)
  ];
  for (const ms of [10000, 18000]) {   // two rounds: all proxies in parallel, first valid page wins
    try { return await Promise.any(list.map(([f, k]) => get(f(target), k, ms))); } catch (_) { }
  }
  throw new Error('proxy');
}
function parsePlay(html, pkg) {
  const meta = k => { const m = html.match(new RegExp('<meta[^>]+(?:property|name|itemprop)="' + k + '"[^>]+content="([^"]*)"', 'i')) || html.match(new RegExp('<meta[^>]+content="([^"]*)"[^>]+(?:property|name|itemprop)="' + k + '"', 'i')); return m ? m[1] : ''; };
  const dec = x => { const d = document.createElement('textarea'); d.innerHTML = x; return d.value; };
  const clean = x => dec(x).replace(/\s*[-–]\s*Apps on Google Play.*$/i, '').replace(/\s*-\s*Google Play.*$/i, '').trim();
  const compact = n => { n = +n; return n >= 1e9 ? (n / 1e9) + 'B+' : n >= 1e6 ? (n / 1e6) + 'M+' : n >= 1e3 ? (n / 1e3) + 'K+' : n + '+'; };
  let ld = {}; try { const m = html.match(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/i); if (m) ld = JSON.parse(m[1]); } catch (_) { }
  let appName = clean(meta('og:title') || meta('name') || ld.name || ''); if (!appName) { const m = html.match(/<title[^>]*>([^<]+)<\/title>/i) || html.match(/^Title:\s*(.+)$/im); appName = m ? clean(m[1]) : ''; }
  let img = meta('og:image') || ld.image || ''; if (typeof img !== 'string') img = (img && img.url) || '';
  if (!img) { const m = html.match(/https:\/\/play-lh\.googleusercontent\.com\/[A-Za-z0-9_\-]+/); img = m ? m[0] : ''; }
  let rating = ld.aggregateRating && ld.aggregateRating.ratingValue ? String(ld.aggregateRating.ratingValue) : '';
  if (!rating) { const rm = html.match(/Rated ([0-9.]+) stars/i) || html.match(/"ratingValue"\s*:\s*"?([0-9.]+)/i) || html.match(/itemprop="ratingValue"[^>]*content="([0-9.]+)"/i) || html.match(/>\s*([0-5]\.[0-9])\s*(?:<[^>]*>\s*)*star/i) || html.match(/\b([0-5]\.[0-9])\s*star/i); rating = rm ? rm[1] : ''; }
  let downloads = ''; const dm = html.match(/>\s*([0-9][0-9.,]*\s?[KMBkmb]\+?)\s*<\/div>\s*<div[^>]*>\s*Downloads/i) || html.match(/([0-9][0-9.,]*\s?[KMB]\+)\s*(?:<[^>]*>\s*)*Downloads/i);
  if (dm) downloads = dm[1].replace(/\s/g, '').toUpperCase(); else { const n = html.match(/"([0-9]{1,3}(?:,[0-9]{3})+)\+"/) || html.match(/"(?:numDownloads|installs)"\s*:\s*"?([0-9,]+)/i); if (n) downloads = compact(n[1].replace(/,/g, '')); else { const k = html.match(/"([0-9][0-9.]*[KMB]\+)"/); if (k) downloads = k[1]; } }
  const cat = ld.applicationCategory ? String(ld.applicationCategory).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) : '';
  const nice = pkg.split('.').pop().replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return { appName: appName || nice, iconUrl: img ? img.split('=')[0] + '=s256-rw' : '', rating: rating ? parseFloat(rating).toFixed(1) : '', downloads, category: cat };
}
let metaTok = 0;
async function fetchPlayMeta() {
  const raw = ($('#tm-url')?.value || '').trim(), st = $('#tm-fetch-status'); if (!raw) return;
  const pkg = pkgOf(raw), tok = ++metaTok;
  if (!pkg) { if (st) st.textContent = 'This does not look like a valid Play Store link — enter the details manually.'; return; }
  const link = `https://play.google.com/store/apps/details?id=${pkg}`;
  if (!/play\.google\.com\/store\/apps\/details/.test(raw) && $('#tm-url')) $('#tm-url').value = link;
  if (st) st.textContent = 'Fetching name, icon, rating & downloads…';
  try {
    const html = await fetchHtml(link + '&hl=en&gl=IN', pkg);
    if (tok !== metaTok) return;
    const { appName, iconUrl, rating, downloads, category } = parsePlay(html, pkg);
    if (category && ($('#tm-category') && !$('#tm-category').value.trim())) $('#tm-category').value = category;
    if (appName && $('#tm-title')) $('#tm-title').value = appName;
    if ($('#tm-rating')) $('#tm-rating').value = rating || ($('#tm-rating')?.value || '');
    if ($('#tm-downloads')) $('#tm-downloads').value = downloads || ($('#tm-downloads')?.value || '');
    if (iconUrl) { if ($('#tm-icon-url')) $('#tm-icon-url').value = iconUrl; if ($('#tm-icon-preview')) $('#tm-icon-preview').src = iconUrl; }
    const miss = [!iconUrl && 'icon', !rating && 'rating', !downloads && 'downloads'].filter(Boolean);
    if (st) st.textContent = `Fetched: ${appName} (${rating || '—'} • ${downloads || '—'})` + (miss.length ? ` — ${miss.join(', ')} not found, please fill manually.` : '');
    refreshCompleted(); updateTaskPreview();
  } catch (e) {
    if (tok !== metaTok) return;
    if ($('#tm-title') && !$('#tm-title').value) $('#tm-title').value = pkg.split('.').pop().replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    if (st) st.textContent = 'Could not reach the Play Store through the public proxies. Tap Fetch to retry, or enter the details manually. (Run the full server — npm start — so the built-in /api/play-proxy can fetch it.)'; updateTaskPreview();
  }
}
function modalPrevUsers() { return prevUsersForApp(($('#tm-title')?.value || '').trim(), pkgOf($('#tm-url')?.value || '')); }
const blockedSet = () => new Set(($('#tm-blocked')?.value || '').split(',').map(x => x.trim()).filter(Boolean));
function updUcount(users) {
  users = users || modalPrevUsers(); const b = blockedSet(), n = users.filter(u => idsOfUser(u.id).some(i => b.has(i))).length;
  if ($('#tm-ucount')) $('#tm-ucount').textContent = `${users.length} user${users.length === 1 ? '' : 's'} • ${n} to block`;
}
async function loadArchive(appId) {
  S.arch = S.arch || {}; if (!appId || S.arch[appId] !== undefined) return; S.arch[appId] = [];
  try { const sn = await getDocs(query(collection(db, 'taskArchive'), where('appId', '==', appId))); S.arch[appId] = sn.docs.map(d => d.data()); if ($('#task-modal') && $('#task-modal').classList.contains('show')) refreshCompleted(); } catch (_) { }
}
function refreshCompleted() {
  const box = $('#tm-completed'); if (!box) return;
  loadArchive(pkgOf($('#tm-url')?.value || ''));
  if (!S.tm.showCompleted) { setHTML(box, '<div class="fs12 muted">Hidden.</div>'); return; }
  if (!($('#tm-title')?.value || '').trim() && !pkgOf($('#tm-url')?.value || '')) { setHTML(box, '<div class="fs12 muted">Paste the app link or enter the app name to see who has already done it.</div>'); if ($('#tm-ucount')) $('#tm-ucount').textContent = ''; return; }
  const users = modalPrevUsers(), b = blockedSet();
  updUcount(users);
  if (!users.length) { setHTML(box, '<div class="fs12 muted">No user has done this app yet.</div>'); return; }
  setHTML(box, users.slice(0, 300).map(u => `<label class="row" style="padding:7px 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel);cursor:pointer"><input type="checkbox" class="chk" data-in="tmBlockUid" data-uid="${esc(u.id)}" ${idsOfUser(u.id).some(i => b.has(i)) ? 'checked' : ''}><span class="grow fs13 b trunc" style="min-width:0">${esc(u.name)}</span></label>`).join(''));
}
INP.tmBlockUid = el => {
  const input = $('#tm-blocked'), set = blockedSet();
  idsOfUser(el.dataset.uid).forEach(i => el.checked ? set.add(i) : set.delete(i)); if (input) input.value = [...set].join(', '); updUcount();
};
ACT.tmSelAll = () => { const set = blockedSet(); modalPrevUsers().forEach(u => idsOfUser(u.id).forEach(i => set.add(i))); if ($('#tm-blocked')) $('#tm-blocked').value = [...set].join(', '); refreshCompleted(); };
ACT.tmSelNone = () => { const set = blockedSet(); modalPrevUsers().forEach(u => idsOfUser(u.id).forEach(i => set.delete(i))); if ($('#tm-blocked')) $('#tm-blocked').value = [...set].join(', '); refreshCompleted(); };
async function tmSaveOne(opts = {}) {
  const err = $('#tm-error'); if (err) err.textContent = '';
  const existingId = ($('#tm-id')?.value || '').trim(), existing = S.tasks.find(t => t.id === existingId);
  const url = ($('#tm-url')?.value || '').trim();
  if (url && !/^https?:\/\/play\.google\.com\/store\/apps\/details\?(?:[^#]*&)?id=[a-zA-Z0-9._]+/i.test(url)) { if (err) err.textContent = 'Invalid link: enter a Google Play Store app link (play.google.com/store/apps/details?id=…).'; return; }
  let title = ($('#tm-title')?.value || '').trim();
  if (!title && url) title = pkgOf(url).split('.').pop() || '';
  if (!title) { if (err) err.textContent = 'An app name or a valid Play Store link is required.'; return; }
  const reward = Math.max(1, parseInt($('#tm-reward')?.value || '0', 10) || 0), duration = Math.max(1, parseInt($('#tm-duration')?.value || '0', 10) || 15);
  if (!reward) { if (err) err.textContent = 'Reward must be ₹1 or more.'; return; }

  const isBulkTest = !!$('#tm-is-bulk-test')?.checked;
  const isNormalTest = !isBulkTest && (!!$('#tm-is-test')?.checked || S.tm.mode === 'test');
  const testerMode = isBulkTest || isNormalTest;
  const tMode = isBulkTest ? 'bulk' : (isNormalTest ? 'normal' : (S.tm.mode || 'normal'));

  const allTesters = testerMode ? [...(S.tm.testers || new Map()).values()].map(resolveTesterRecord) : [];
  const eligibleTesters = testerMode ? allTesters.filter(x => x.u && (isBulkTest ? x.bulk : !x.bulk)) : [];
  if (testerMode) {
    if (!allTesters.length) {
      if (err) err.textContent = (isBulkTest ? 'Bulk Test' : 'Normal Test') + ' ke liye kam se kam 1 tester ka Gmail add karo.';
      return;
    }
    if (!eligibleTesters.length) {
      if (err) {
        err.textContent = isBulkTest
          ? 'Selected testers me koi bhi active Bulk Email nahi hai. Bulk Test task Normal user ke paas nahi jayega — kam se kam 1 Bulk Email wala tester add karo.'
          : 'Selected testers ka work Bulk set hai. Normal Test task Bulk user ke paas nahi jayega — kam se kam 1 Normal Email wala tester add karo.';
      }
      return;
    }
    saveTaskTesters(S.tm.testers);
  }

  const hideAfterComplete = !(existing && existing.hideAfterComplete === false), reshow = false, status = $('#tm-status')?.value || 'active', active = status === 'active';
  const appId = pkgOf(url) || title.toLowerCase().replace(/\W+/g, '_');
  const finalUrl = url || `https://play.google.com/store/apps/details?id=${encodeURIComponent(appId)}`;
  if (!existingId && !opts.skipDup && S.tasks.some(t => (t.appId || t.packageName) === appId && taskStatus(t) !== 'archived')) {
    if (!await confirmBox('Duplicate task?', 'A task for this app already exists. Create a new one anyway?', { ok: 'Create anyway' })) return;
  }
  const instructions = lines($('#tm-instructions')?.value || ''), texts = lines($('#tm-comments')?.value || '');
  const manualBlockedUserIds = ($('#tm-blocked')?.value || '').split(',').map(x => x.trim()).filter(Boolean);
  const manualSet = new Set(manualBlockedUserIds);
  const testerIds = [...new Set(eligibleTesters.flatMap(x => idsOfUser(x.uid)))];
  const testerIdSet = new Set(testerIds);
  const testerEmails = [...new Set(eligibleTesters.map(x => x.email).filter(Boolean))];

  const bwSel = S.tm.bw || { ids: new Set(), price: {} };
  const autoBlockedSet = new Set(manualBlockedUserIds);
  const allUserDocs = [...(S.users || []), ...(S.usersRaw || [])];
  if (testerMode) {
    allUserDocs.forEach(u => {
      if (!u || !u.id) return;
      const uids = idsOfUser(u.id);
      const isAllowedTester = uids.some(id => testerIdSet.has(id));
      if (!isAllowedTester) uids.forEach(id => autoBlockedSet.add(id));
    });
    allTesters.forEach(x => {
      if (!x.u || (isBulkTest ? !x.bulk : x.bulk)) {
        if (x.uid) idsOfUser(x.uid).forEach(id => autoBlockedSet.add(id));
      }
    });
    testerIds.forEach(id => { if (!manualSet.has(id)) autoBlockedSet.delete(id); });
  } else if (tMode === 'normal') {
    (S.users || []).forEach(u => {
      if (u && isBulkUser(u)) idsOfUser(u.id).forEach(id => autoBlockedSet.add(id));
    });
  } else if (tMode === 'bulk') {
    const restricted = bwSel.ids && bwSel.ids.size > 0;
    const allowedBwIds = restricted ? new Set([...bwSel.ids].flatMap(c => idsOfUser(c))) : null;
    (S.users || []).forEach(u => {
      if (!u) return;
      const uids = idsOfUser(u.id);
      if (!isBulkUser(u) || (allowedBwIds && !uids.some(id => allowedBwIds.has(id)))) {
        uids.forEach(id => autoBlockedSet.add(id));
      }
    });
  }
  const blockedUserIds = [...autoBlockedSet];

  const ratingStr = ($('#tm-rating')?.value || '').trim(), downloadsStr = ($('#tm-downloads')?.value || '').trim(), iconUrl = ($('#tm-icon-url')?.value || '').trim(), category = ($('#tm-category')?.value || '').trim() || 'App';
  const docRef = existingId ? doc(db, 'tasks', existingId) : doc(collection(db, 'tasks'));
  const ins = instructions.length ? instructions : DEFAULT_INSTRUCTIONS;
  const bulkMax = Math.max(2, Math.min(50, Math.floor(Number($('#tm-bulkmax')?.value || '5')) || 5));
  const isBulkMode = (tMode === 'bulk' || tMode === 'both' || isBulkTest) && !isNormalTest;
  const isNormalMode = (tMode === 'normal' || tMode === 'both' || isNormalTest) && !isBulkTest;
  const effectiveModeUpper = isNormalTest ? 'NORMAL' : (isBulkTest ? 'BULK' : tMode.toUpperCase());

  const payload = {
    id: docRef.id, taskId: docRef.id, title, appName: title, subtitle: url || `Earn Reward • ${title}`,
    rawStoreUrl: url, storeUrl: finalUrl, actionUrl: finalUrl, appLink: finalUrl, appId, packageName: appId,
    appRating: ratingStr, rating: parseFloat(ratingStr) || 4.5, appDownloads: downloadsStr, downloads: downloadsStr, installs: downloadsStr,
    blockedUserIds, manualBlockedUserIds, submittedUserIds: existing?.submittedUserIds || [],
    iconUrl, appIcon: iconUrl, taskPfpBase64: iconUrl, referenceScreenshotUrl: existing?.referenceScreenshotUrl || '', exampleProofBase64: existing?.exampleProofBase64 || '',
    category, rewardInr: reward, rewardAmount: reward, reward, durationMinutes: duration, timerMinutes: duration, deadlineHours: existing?.deadlineHours || 24, maxSubmissions: 0, hideAfterComplete, oneTimePerUser: hideAfterComplete, ...(reshow ? { reshowAt: Date.now(), submittedUserIds: [] } : {}),
    instructions: ins, description: ins.join('\n'), proofRequirement: existing?.proofRequirement || 'Upload completion screenshot and your genuine feedback',
    active, isActive: active, pausedByMaintenance: false, status,
    taskMode: tMode, modeType: effectiveModeUpper, mode_type: effectiveModeUpper,
    isBulk: isBulkMode && !isNormalMode, normalEnabled: isNormalMode, bulkEnabled: isBulkMode, bulkMaxComments: isBulkMode ? bulkMax : 0,
    bulkMinQuantity: 1, bulk_min_quantity: 1, bulkMaxQuantity: bulkMax, bulk_max_quantity: bulkMax,
    timerEnabled: !isBulkMode, timer_enabled: !isBulkMode,
    totalQuantity: 50, quantity: 50, usedQuantity: 0, remainingQuantity: 50, total_quantity: 50, used_quantity: 0, remaining_quantity: 50,
    comments: texts, commentPool: texts, commentItems: buildCommentItems(docRef.id, title, appId, texts, existing?.commentItems), updatedAt: serverTimestamp(), updatedBy: S.admin
  };
  const customPriceEntries = Object.keys(bwSel.price || {})
    .filter(c => num(bwSel.price[c]) > 0)
    .flatMap(c => idsOfUser(c).map(i => ({ uid: i, price: num(bwSel.price[c]) })));
  const userPricesMap = {};
  customPriceEntries.forEach(x => { if (x && x.uid && x.price > 0) userPricesMap[x.uid] = x.price; });
  payload.bulkWorkerPrices = customPriceEntries;
  payload.userPrices = userPricesMap;
  if ((tMode === 'bulk' || tMode === 'both') && !isBulkTest && !isNormalTest) {
    const ids = [...bwSel.ids].flatMap(c => idsOfUser(c));
    payload.bulkWorkerIds = [...new Set(ids)];
    payload.bulkRestricted = (tMode === 'bulk') && bwSel.ids.size > 0;
  } else {
    payload.bulkWorkerIds = [];
    payload.bulkRestricted = false;
  }

  payload.adminTesterOnly = testerMode;
  payload.adminIsNormalTest = isNormalTest;
  payload.adminIsBulkTest = isBulkTest;
  payload.testerOnly = false;
  payload.isTest = false;
  payload.isTestMode = false;
  payload.testMode = false;
  payload.isNormalTest = false;
  payload.isBulkTest = false;
  payload.isBulkTestMode = false;
  payload.bulkTestMode = false;
  payload.testerType = isBulkTest ? 'bulk' : (isNormalTest ? 'normal' : '');
  payload.testerUserIds = testerIds;
  payload.testerEmails = testerEmails;
  payload.testEmails = testerEmails;
  payload.allowedUserIds = testerMode ? testerIds : [];
  payload.allowedEmails = testerMode ? testerEmails : [];
  let timersMoved = 0;
  if (existing && duration !== num(existing.durationMinutes || existing.timerMinutes)) {
    payload.commentItems = payload.commentItems.map(i => (String(i.status || '').toLowerCase() === 'claimed' && num(i.claimedAtMillis)) ? (timersMoved++, { ...i, claimExpiresAtMillis: num(i.claimedAtMillis) + duration * 60000, updatedAtMillis: Date.now() }) : i);
    payload.timerUpdatedAt = Date.now();
  }
  if (!existingId) { payload.createdAt = serverTimestamp(); payload.createdBy = S.admin; payload.expiresAtMillis = new Date(serverNow()).setHours(23, 59, 59, 999); }
  const btn = $('#tm-save'); if (btn) btn.disabled = true; let okSave = false;
  try {
    await setDoc(docRef, payload, { merge: true });
    try { await setDoc(doc(db, 'offers', docRef.id), payload, { merge: true }); } catch (_) { }
    logAction(existingId ? 'task_edit' : 'task_create', docRef.id, { title, reward, status });
    archiveTask({ ...payload, id: docRef.id, createdAt: existing ? existing.createdAt : Date.now(), submittedUserIds: existing?.submittedUserIds || [] });
    okSave = true; if (!opts.keepOpen) closeTask(); if (!opts.quiet && !opts.keepOpen) toast(`Task “${title}” saved (${inr(reward)}, ${status === 'active' ? 'LIVE' : status})${timersMoved ? ` — ${timersMoved} running timer${timersMoved > 1 ? 's' : ''} updated` : ''}`, 'ok');
    if (active && ($('#tm-notify')?.checked !== false)) notifyTaskLive({ ...(existing || {}), ...payload, id: docRef.id, notifiedAt: existing?.notifiedAt });
  } catch (e) { err.textContent = 'Save failed: ' + (e.code || e.message); }
  btn.disabled = false;
  return okSave;
}
ACT.tmSave = async () => {
  const ok = await tmSaveOne({ keepOpen: S.tm.more });
  if (ok && S.tm.more) { toast('Task saved', 'ok'); tmResetMore(); }
};


