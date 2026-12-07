'use strict';
/* Comments / feedback pool + blocked users */

/* ============================================================
   COMMENTS / FEEDBACK
   ============================================================ */
/* The user app writes status "reserved" (normal user) and "taken" (bulk user); this panel says "claimed". Same thing. */
const cmStatus = i => { const v = String((i && i.status) || 'available').toLowerCase(); return (v === 'reserved' || v === 'assigned' || v === 'taken') ? 'claimed' : v; };
const cmTxt = v => String(v == null ? '' : v).replace(/^\s*Bulk Execution Device #\d+:\s*/i, '').trim().replace(/\s+/g, ' ').toLowerCase();   // bulk proof text = "Bulk Execution Device #2: <comment>"
/* a comment held by a Bulk user: no timer, it is never auto-released (only submit / admin Release frees it) */
const isBulkClaim = (it, t) => {
  if (!it) return false;
  if (String(it.status || '').toLowerCase() === 'taken') return true;   // user app: bulk reservation
  if (it.isBulk === true || String(it.claimMode || it.mode || it.modeType || '').toLowerCase() === 'bulk') return true;
  if (String((t && t.taskMode) || '').toLowerCase() === 'bulk') return true;
  const u = it.assignedUser ? userByAnyId(it.assignedUser) : null;
  return !!u && typeof bkState === 'function' && bkState(u) === 'active';
};
const expOf = (it, t) => isBulkClaim(it, t) ? 0 : num(it.claimExpiresAtMillis) || (num(it.claimedAtMillis) ? num(it.claimedAtMillis) + (num(t.durationMinutes) || 15) * 60000 : 0);
const isExpiredClaim = (it, t, now = Date.now()) => cmStatus(it) === 'claimed' && expOf(it, t) > 0 && expOf(it, t) < now;
const userLabel = uid => { const u = userByAnyId(uid); return u ? (u.fullName || u.name || u.displayName || u.username || u.email || uid) : (uid || 'a user'); };
const leftTxt = ms => { if (ms <= 0) return 'Time over'; const t = Math.ceil(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sc = t % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m left` : `${m}:${String(sc).padStart(2, '0')} left`; };
/* name of the user a comment is assigned to: user list first, then what the item / their submission says, never just a raw id if a name exists */
const nameFor = (uid, it, sub) => {
  const u = userByAnyId(uid), n = u && (u.fullName || u.name || u.displayName || u.username || u.email); if (n) return n;
  const g = (it && (it.assignedUserName || it.assignedName || it.userName || it.assignedUserEmail)) || (sub && (sub.userName || sub.userEmail)) || ''; if (g) return g;
  const ids = idsOfUser(uid), x = (S.subs || []).find(y => y && y.userId && ids.includes(y.userId) && (y.userName || y.userEmail));
  return x ? (x.userName || x.userEmail) : (uid || 'a user');
};
function allComments() {
  const out = [], now = Date.now(), idx = new Map();
  S.subs.forEach(x => { const t = subTaskInfo(x).id; if (x.commentId) idx.set(t + '|id:' + x.commentId, x); [x.proofText, x.commentText, x.proofMessage].forEach((tx, n, arr) => { const z = cmTxt(tx); if (!z || arr.findIndex(a => cmTxt(a) === z) !== n) return; const k = t + '|' + z; (idx.get(k) || idx.set(k, []).get(k)).push(x); }); });
  S.tasks.forEach(t => {
    const items = Array.isArray(t.commentItems) && t.commentItems.length ? t.commentItems : (t.comments || []).map((c, i) => ({ id: `${t.id.slice(0, 6)}_c${i}`, commentText: c, status: 'available', assignedUser: '' }));
    items.forEach((it, i) => {
      const text = it.commentText || it.text || '', id = it.id || `${t.id.slice(0, 6)}_c${i}`;
      let st = cmStatus(it), user = it.assignedUser || '', remark = '', when = num(it.submittedAtMillis), exp = 0;
      const sub = idx.get(t.id + '|id:' + id) || (idx.get(t.id + '|' + cmTxt(text)) || []).shift();
      let waiting = false;
      if (sub) {                         // the user has submitted: only a real screenshot makes it Completed, otherwise it stays Assigned
        user = sub.userId || user;
        if (shotOf(sub)) { st = 'submitted'; when = subMs(sub); } else { st = 'claimed'; waiting = true; exp = 0; }
      }
      const taskIsBulk = String(t.taskMode || '').toLowerCase() === 'bulk' || String(t.modeType || t.mode_type || '').toUpperCase() === 'BULK' || t.isBulk === true;
      const bulkC = ((st === 'claimed' || st === 'submitted') && !!user && isBulkClaim({ ...it, assignedUser: user }, t)) || (st === 'available' && taskIsBulk);
      if (waiting) remark = 'Assigned to ' + nameFor(user, it, sub) + ' · waiting for screenshot';
      else if (st === 'claimed' && isExpiredClaim(it, t, now)) { st = 'available'; user = ''; remark = 'Returned to the pool — the user did not finish in time'; }
      else if (st === 'claimed') { const e = bulkC ? 0 : expOf(it, t); exp = e; remark = 'Assigned to ' + nameFor(user, it, sub) + (e ? ' · due ' + fmtDT(e) : ''); }
      else if (st === 'submitted') remark = 'Completed · used by ' + nameFor(user, it, sub) + (bulkC ? ' (Bulk user)' : '') + (when ? ' · ' + fmtDT(when) : '');
      const dupN = items.filter(o => cmTxt(o.commentText || o.text) === cmTxt(text)).length;
      if (dupN > 1) remark += ' · ⚠ same text is in this task ' + dupN + ' times';
      if ((it.duplicateUsers || []).length > 1) remark += ' · ⚠ this comment was given to ' + it.duplicateUsers.length + ' users';
      out.push({ key: `${t.id}||${it.id || i}`, id, text, status: st, user, when, remark, exp, waiting, who: user ? nameFor(user, it, sub) : '', bulk: bulkC, task: t, item: it });
    });
  });
  return out;
}
async function sweepExpired() {
  if (!S.admin || !S.live.tasks) return; const now = serverNow();
  for (const t of S.tasks) {
    if (!Array.isArray(t.commentItems) || !t.commentItems.some(i => isExpiredClaim(i, t, now))) continue;
    if ((sweepExpired.g[t.id] || 0) > now - 20000) continue; sweepExpired.g[t.id] = now;
    try {
      let n = 0, fixedItems = null, timedOut = [];
      await runTransaction(db, async tx => {
        const ref = doc(db, 'tasks', t.id), snap = await tx.get(ref); if (!snap.exists()) return;
        const d = snap.data(), items = Array.isArray(d.commentItems) ? d.commentItems : []; n = 0; timedOut = []; const nowT = serverNow();
        fixedItems = items.map(i => { if (!isExpiredClaim(i, d, nowT)) return i; n++; if (i.assignedUser) timedOut.push(i.assignedUser); return { ...i, status: 'available', assignedUser: '', lastTimedOutUser: i.assignedUser || '', claimedAtMillis: 0, claimExpiresAtMillis: 0, remark: 'Returned to the pool — time expired', updatedAtMillis: Date.now() }; });
        timedOut = [...new Set(timedOut)];
        if (n) { const patch = { commentItems: fixedItems, updatedAt: serverTimestamp() }; if (timedOut.length) patch.timeoutUserIds = arrayUnion(...timedOut); tx.update(ref, patch); }
      });
      if (n) {
        try { const p = { commentItems: fixedItems }; if (timedOut.length) p.timeoutUserIds = arrayUnion(...timedOut); await setDoc(doc(db, 'offers', t.id), p, { merge: true }); } catch (_) { }
        logAction('comments_auto_release', t.id, { count: n, users: timedOut.length });
        /* the user gets a 30-minute notice and the task disappears from their list (user app hides tasks that list the user in timeoutUserIds) */
        for (const uid of timedOut) {
          if (S.subs.some(s => s.taskId === t.id && idsOfUser(uid).includes(s.userId))) continue;
          try { await sendNotice({ title: 'Time is over', message: `Your timer for “${taskName(t)}” has ended, so the task was removed from your list.`, target: uid, ttl: 30, type: 'task_timeout' }); } catch (_) { }
        }
      }
    } catch (_) { }
  }
}
sweepExpired.g = {};

/* ---- One comment = one user (single OR bulk) ----
   The user app only hands out items whose status is "available". Until now "used" was only worked out for display in this panel,
   so a comment used by one user stayed "available" in Firestore and could be given to another (e.g. single user + bulk user).
   Here every used comment is LOCKED in Firestore (status "submitted" + assignedUser). */
const cmNorm = v => String(v == null ? '' : v).trim();
function planLocks(items, subs) {
  const out = items.map(i => ({ ...i })), taken = new Set(), users = new Map(); let changes = 0;
  const st = i => cmStatus(i);
  const same = (i, uid) => !!uid && !!i.assignedUser && (cmNorm(i.assignedUser) === cmNorm(uid) || idsOfUser(uid).includes(i.assignedUser));
  for (const s of subs) {
    const uid = s.userId || '', texts = [s.proofText, s.commentText, s.comment, s.reviewText].map(x => String(x == null ? '' : x).replace(/^\s*Bulk Execution Device #\d+:\s*/i, '')).map(cmNorm).filter(Boolean);
    const hit = i => texts.some(x => x === cmNorm(i.commentText) || (x.length >= 600 && cmNorm(i.commentText).startsWith(x)));
    let k = -1;
    if (s.commentId) k = out.findIndex(i => i.id === s.commentId);
    if (k < 0 && texts.length) {
      k = out.findIndex((i, n) => !taken.has(n) && hit(i) && st(i) === 'submitted' && same(i, uid));      // already locked for this very user
      if (k < 0) k = out.findIndex((i, n) => !taken.has(n) && hit(i) && st(i) === 'claimed' && same(i, uid));
      if (k < 0) k = out.findIndex((i, n) => !taken.has(n) && hit(i) && st(i) === 'available');
    }
    if (k < 0) continue;
    taken.add(k); const it = out[k];
    if (uid) (users.get(k) || users.set(k, new Set()).get(k)).add(cmNorm(uid).toLowerCase());
    if (!shotOf(s)) {   // submitted but no screenshot yet: keep it ASSIGNED (locked to this user, no timer), not Completed
      const mine = st(it) === 'claimed' && same(it, uid), locked = st(it) === 'submitted' && String(it.remark || '').startsWith('Used — locked');
      if (st(it) === 'available' || locked || (mine && (num(it.claimExpiresAtMillis) || num(it.claimedAtMillis)))) {
        out[k] = { ...it, status: 'claimed', assignedUser: uid || it.assignedUser || '', claimedAtMillis: 0, claimExpiresAtMillis: 0, submittedAtMillis: 0, remark: 'Waiting for screenshot', updatedAtMillis: Date.now() };
        changes++;
      }
    } else if (st(it) !== 'submitted') {
      const when = subMs(s);
      out[k] = { ...it, status: 'submitted', assignedUser: uid || it.assignedUser || '', claimedAtMillis: num(it.claimedAtMillis), claimExpiresAtMillis: 0, submittedAtMillis: when, remark: 'Used — locked, will not be given to anyone else', updatedAtMillis: Date.now() };
      changes++;
    }
  }
  users.forEach((set, k) => {   // the same item showing up for different people = it was handed out twice: flag it
    const arr = [...set];
    if (arr.length > 1 && (out[k].duplicateUsers || []).length !== arr.length) { out[k] = { ...out[k], duplicateUsers: arr }; changes++; }
  });
  return { items: out, changes };
}
let lockT = 0, lockBusy = false;
const queueLock = () => { clearTimeout(lockT); lockT = setTimeout(lockUsedComments, 3000); };
async function lockUsedComments() {
  if (lockBusy || !S.admin || !S.live.tasks || !S.live.submissions) return;
  if (busy || bulkRun) return queueLock();
  lockBusy = true;
  try {
    const by = new Map(); S.subs.forEach(s => { if (!s) return; const tid = subTaskInfo(s).id; if (tid && tid !== 'general') (by.get(tid) || by.set(tid, []).get(tid)).push(s); });
    for (const t of S.tasks) {
      if (!Array.isArray(t.commentItems) || !t.commentItems.length) continue;
      const subs = (by.get(t.id) || []).slice().sort((a, b) => subMs(a) - subMs(b));
      if (!subs.length || !planLocks(t.commentItems, subs).changes) continue;
      if ((lockUsedComments.g[t.id] || 0) > Date.now() - 15000) continue; lockUsedComments.g[t.id] = Date.now();
      try {
        let fixed = null, n = 0;
        await runTransaction(db, async tx => {
          const ref = doc(db, 'tasks', t.id), snap = await tx.get(ref); fixed = null; if (!snap.exists()) return;
          const d = snap.data(), cur = Array.isArray(d.commentItems) ? d.commentItems : [], p = planLocks(cur, subs);
          if (!p.changes) return; fixed = p.items; n = p.changes; tx.update(ref, { commentItems: p.items, updatedAt: serverTimestamp() });
        });
        if (fixed) {
          try { await setDoc(doc(db, 'offers', t.id), { commentItems: fixed }, { merge: true }); } catch (_) { }
          logAction('comments_lock_used', t.id, { count: n });
        }
      } catch (e) { console.warn('lock used comments', t.id, e.code || e.message); }
    }
  } finally { lockBusy = false; }
}
lockUsedComments.g = {};
setInterval(() => {
  document.querySelectorAll('.cm-left[data-exp]').forEach(el => {
    const e = Number(el.dataset.exp) || 0; if (!e) return; const ms = e - serverNow();
    el.lastChild.textContent = leftTxt(ms); el.classList.toggle('low', ms < 180000);
    if (ms <= 0 && !el.dataset.done) { el.dataset.done = '1'; setTimeout(() => { try { sweepExpired(); schedule(); } catch (_) { } }, 300); }
  });
}, 1000);
async function savePool(task, items) {
  const texts = items.map(i => i.commentText);
  const patch = { comments: items.filter(i => cmStatus(i) === 'available').map(i => i.commentText), commentPool: texts, commentItems: items, updatedAt: serverTimestamp(), updatedBy: S.admin };
  await updateDoc(doc(db, 'tasks', task.id), patch);
  try { await setDoc(doc(db, 'offers', task.id), patch, { merge: true }); } catch (_) { }
}
const taskOptions = (withAll, sel) => (withAll ? '<option value="all">All tasks</option>' : '') + S.tasks.map(t => `<option value="${esc(t.id)}" ${sel === t.id ? 'selected' : ''}>${esc(taskName(t))}</option>`).join('');
function syncSelect(el, html, keep) { if (el._h !== html) { const cur = keep ?? el.value; el.innerHTML = html; el._h = html; if (cur) el.value = cur; if (el.value !== cur && el.options.length) el.selectedIndex = Math.max(0, [...el.options].findIndex(o => o.value === cur)); } }
RENDER.comments = () => {
  const bank = S.cm.tab === 'bank', fol = bank && S.cm.folder && S.tasks.find(t => t.id === S.cm.folder);
  if (bank && S.cm.folder && !fol) S.cm.folder = null;
  $('#cm-folders').classList.toggle('hidden', !(bank && !fol)); $('#cm-bank').classList.toggle('hidden', !fol); $('#cm-block').classList.toggle('hidden', bank);
  if (fol) { S.cm.task = fol.id; renderFolderHead(fol); }
  $$('#v-comments > .tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === S.cm.tab));
  syncSelect($('#cm-add-task'), taskOptions(false));
  syncSelect($('#cm-task-filter'), taskOptions(true), S.cm.task);
  syncSelect($('#bl-task'), taskOptions(true), S.cm.blTask || 'all');
  if (!S.cm.blTask) S.cm.blTask = 'all';
  { const bt = $('#bl-task'); if (bt.value !== S.cm.blTask) bt.value = S.cm.blTask; }
  if (bank && fol) {
    const f = S.cm, q = f.q.trim().toLowerCase();
    const list = allComments().filter(c => (f.task === 'all' || c.task.id === f.task) && (f.status === 'all' || c.status === f.status) && (!q || [c.id, c.text, taskName(c.task), c.status, c.who, c.user, c.bulk ? 'bulk' : 'single'].join(' ').toLowerCase().includes(q)));
    const p = paginate(list, 'cm', 20, f);
    setHTML($('#cm-list'), p.items.map(c => {
      const modePill = `<span class="pill ${c.bulk ? 'info' : 'mute'}" style="font-size:10px;padding:1px 7px">${c.bulk ? 'Bulk' : 'Single'}</span>`;
      const businessBadge = `<span class="remark" title="Business / App Name"><b>Business:</b> ${esc(taskName(c.task))}</span>`;
      const userBadge = (c.status === 'claimed' || c.status === 'submitted') && (c.who || c.user)
        ? `<span class="remark" title="Assigned User &amp; User ID">${ic('users', 12)}<b>${esc(c.who || 'User')}</b>${c.user ? ` · <span class="mono">ID: ${esc(c.user)}</span>` : ''}</span>`
        : '';
      const timerOrCompleted = c.status === 'claimed'
        ? `<span class="remark cm-left${c.exp && c.exp - serverNow() < 180000 ? ' low' : ''}" data-exp="${c.exp || 0}">${ic('clock', 12)}<span>${c.exp ? leftTxt(c.exp - serverNow()) : c.waiting ? 'Waiting for screenshot' : c.bulk ? 'Bulk user · no timer' : 'No timer'}</span></span>`
        : c.status === 'submitted'
          ? `<span class="remark">${ic('check', 12)}<b>Completed</b>${c.when ? ' · ' + fmtDT(c.when) : ''}</span>`
          : (c.remark ? `<span class="remark">${ic('refresh', 12)}${esc(c.remark)}</span>` : '');
      return `<div class="cmi ${c.status}"><input type="checkbox" class="chk" data-act="cmSel" data-key="${esc(c.key)}" ${f.sel.has(c.key) ? 'checked' : ''} aria-label="Select"><div class="grow" style="min-width:0"><div class="cmt" data-act="cmExpand" title="Tap to expand">${esc(c.text)}</div><div class="row wrap gap6 mt4"><span class="mono fs11 muted">${esc(String(c.id).slice(0, 14))}</span>${businessBadge}${modePill}${userBadge}${c.status === 'claimed' && c.item.copied === true ? '<span class="remark">Copied ✓</span>' : c.status === 'claimed' && c.item.copied === false ? '<span class="remark">Viewed · not copied</span>' : ''}${timerOrCompleted}</div></div>${c.status === 'available' ? '<span class="pill ok">Available</span>' : c.status === 'claimed' ? '<span class="pill warn">Assigned</span>' : '<span class="pill info">Completed</span>'}${c.status === 'claimed' && !c.waiting ? `<button class="btn ghost xs" data-act="cmRelease" data-key="${esc(c.key)}">Release</button>` : ''}<button class="btn bad xs" data-act="cmDel" data-key="${esc(c.key)}" aria-label="Delete">${ic('trash', 13)}</button></div>`;
    }).join('') || emptyHTML('message', 'No feedback entries match.'));
    setHTML($('#cm-pager'), pagerHTML(p));
    $('#cm-del-sel').classList.toggle('hidden', !f.sel.size);
    $('#cm-del-sel').lastChild.textContent = `Delete selected (${f.sel.size})`;
  } else if (bank) renderFolders(); else renderBlocked();
};
const cmStats = (t, all, sm) => { const cs = all.filter(c => c.task.id === t.id), n = k => cs.filter(c => c.status === k).length; return { total: cs.length, av: n('available'), as: n('claimed'), done: n('submitted'), shots: (sm.get(t.id) || []).filter(x => shotOf(x)).length, bl: (t.blockedUserIds || []).length }; };
function renderFolders() {
  $('#cm-add-task').parentElement.classList.remove('hidden'); $('#cm-task-filter').classList.remove('hidden');
  const all = allComments(), sm = tasksSubsMap();
  const cards = S.tasks.filter(t => taskStatus(t) !== 'archived' || all.some(c => c.task.id === t.id)).map(t => {
    const k = cmStats(t, all, sm);
    return `<button class="folder" data-act="cmFolder" data-id="${esc(t.id)}"><div class="row"><img class="appico" style="width:46px;height:46px;border-radius:13px" src="${esc(taskIcon(t))}" alt=""><div class="grow" style="min-width:0;text-align:left"><div class="b fs13 trunc">${esc(taskName(t))}</div><div class="fs12 muted">${ic('folder', 12)} ${k.total} comment${k.total === 1 ? '' : 's'} · ${k.done} used</div></div>${ic('chev-right', 16)}</div><div class="row wrap gap6"><span class="pill ok">${k.av} available</span><span class="pill warn">${k.as} assigned</span><span class="pill info">${k.done} completed</span><span class="pill purple">${ic('image', 11)}${k.shots} screenshots</span>${k.bl ? `<span class="pill bad">${k.bl} blocked</span>` : ''}</div></button>`;
  }).join('');
  setHTML($('#cm-folders'), cards ? `<div class="g2 auto">${cards}</div>` : `<div class="card">${emptyHTML('folder', 'Create a task in Task Management — each task gets its own comment folder here.')}</div>`);
}
function renderFolderHead(t) {
  const bh = new Map(); allComments().filter(c => c.task.id === t.id && c.bulk && c.user).forEach(c => { const o = bh.get(c.who) || { n: 0, d: 0 }; c.status === 'submitted' ? o.d++ : o.n++; bh.set(c.who, o); });
  const bulkChips = bh.size ? `<div class="mt8"><div class="fs12 muted" style="margin-bottom:4px">Bulk users (no timer)</div><div class="row wrap gap6">${[...bh].map(([n, o]) => `<span class="pill info">${esc(n)} · ${o.n} taken${o.d ? ` · ${o.d} done` : ''}</span>`).join('')}</div></div>` : '';
  const k = cmStats(t, allComments(), tasksSubsMap()), st = (l, v, c) => `<div class="kpi s ${c}" style="padding:10px 12px"><div class="grow"><div class="lbl">${l}</div><div class="val" style="font-size:20px">${v}</div></div></div>`;
  setHTML($('#cm-fhead'), `<div class="card"><div class="row wrap"><button class="btn ghost sm" data-act="cmBack">${ic('chev-left', 15)}All folders</button><img class="appico" style="width:44px;height:44px;border-radius:12px" src="${esc(taskIcon(t))}" alt=""><div class="grow" style="min-width:140px"><div class="b fs16 trunc">${esc(taskName(t))}</div><div class="fs12 muted">Manage this app’s comments and blocked users here</div></div><button class="btn bad sm" data-act="cmManageBlocks" data-id="${esc(t.id)}">${ic('ban', 14)}${k.bl} blocked</button></div><div class="g4 mt12">${st('Total comments', k.total, 'blue') + st('Available', k.av, 'green') + st('Assigned', k.as, 'orange') + st('Completed / used', k.done, 'purple')}</div><div class="fs12 muted mt8">${ic('image', 13)} ${k.shots} screenshot${k.shots === 1 ? '' : 's'} submitted for this app</div>${bulkChips}</div>`);
  $('#cm-add-task').parentElement.classList.add('hidden'); $('#cm-task-filter').classList.add('hidden');
}
ACT.cmRelease = async el => {
  const [tid, cid] = String(el.dataset.key).split('||'), task = S.tasks.find(t => t.id === tid); if (!task) return;
  if (!await confirmBox('Release this comment?', 'Ye comment wapas Available ho jayega aur koi bhi le sakega.', { ok: 'Release' })) return;
  let fixed = null;
  try {
    await runTransaction(db, async tx => {
      const ref = doc(db, 'tasks', tid), snap = await tx.get(ref); if (!snap.exists()) return;
      const cur = Array.isArray(snap.data().commentItems) ? snap.data().commentItems : [];
      fixed = cur.map((i, n) => (String(i.id || n) === cid && cmStatus(i) === 'claimed') ? { ...i, status: 'available', assignedUser: '', assignedUserName: '', copied: false, isBulk: false, claimMode: '', claimedAtMillis: 0, claimExpiresAtMillis: 0, remark: 'Released by admin', updatedAtMillis: Date.now() } : i);
      tx.update(ref, { commentItems: fixed, updatedAt: serverTimestamp() });
    });
    if (fixed) { try { await setDoc(doc(db, 'offers', tid), { commentItems: fixed }, { merge: true }); } catch (_) { } logAction('comment_release', tid, { id: cid }); toast('Comment released', 'ok'); }
  } catch (e) { toast('Release failed: ' + (e.code || e.message), 'bad'); }
};
ACT.cmFolder = el => { S.cm.folder = el.dataset.id; S.cm.task = el.dataset.id; S.cm.page = 1; S.cm.sel.clear(); renderAll(); window.scrollTo({ top: 0 }); };
ACT.cmBack = () => { S.cm.folder = null; S.cm.task = 'all'; S.cm.sel.clear(); renderAll(); };
ACT.cmManageBlocks = el => { S.cm.tab = 'block'; S.cm.blTask = el.dataset.id; renderAll(); };
INP.cmQ = el => { S.cm.q = el.value; S.cm.page = 1; renderAll(); };
INP.cmTask = el => { S.cm.task = el.value; S.cm.page = 1; renderAll(); };
INP.cmStatus = el => { S.cm.status = el.value; S.cm.page = 1; renderAll(); };
INP.blTask = el => { S.cm.blTask = el.value; S.cm.blSel = new Set(); renderAll(); };
ACT.cmTab = el => { S.cm.tab = el.dataset.tab; renderAll(); };
ACT.cmSel = el => { el.checked ? S.cm.sel.add(el.dataset.key) : S.cm.sel.delete(el.dataset.key); renderAll(); };
ACT.cmSelAll = el => { const f = S.cm, q = f.q.trim().toLowerCase(); allComments().filter(c => (f.task === 'all' || c.task.id === f.task) && (f.status === 'all' || c.status === f.status) && (!q || [c.id, c.text, taskName(c.task), c.status].join(' ').toLowerCase().includes(q))).forEach(c => el.checked ? f.sel.add(c.key) : f.sel.delete(c.key)); renderAll(); };
ACT.cmAdd = async () => {
  const tid = S.cm.folder || $('#cm-add-task').value, task = S.tasks.find(t => t.id === tid), texts = lines($('#cm-add-text').value);
  if (!task) return toast('Select a task first', 'bad'); if (!texts.length) return toast('Write at least one entry', 'bad');
  const cur = Array.isArray(task.commentItems) && task.commentItems.length ? task.commentItems : buildCommentItems(task.id, taskName(task), task.appId || '', task.comments || []);
  const fresh = texts;   // duplicates are allowed

  await savePool(task, [...cur, ...buildCommentItems(task.id, taskName(task), task.appId || '', fresh)]);
  logAction('comments_add', task.id, { count: fresh.length });
  $('#cm-add-text').value = ''; toast(`${fresh.length} entr${fresh.length > 1 ? 'ies' : 'y'} added`, 'ok');
};
async function deleteComments(keys) {
  const byTask = {};
  keys.forEach(k => { const [tid, cid] = k.split('||'); (byTask[tid] = byTask[tid] || new Set()).add(cid); });
  for (const [tid, ids] of Object.entries(byTask)) {
    const task = S.tasks.find(t => t.id === tid); if (!task) continue;
    const cur = allComments().filter(c => c.task.id === tid).map(c => c.item);
    const keep = Array.isArray(task.commentItems) && task.commentItems.length
      ? task.commentItems.filter((it, i) => !ids.has(String(it.id || i)))
      : buildCommentItems(tid, taskName(task), task.appId || '', (task.comments || []).filter((c, i) => !ids.has(`${tid.slice(0, 6)}_c${i}`)));
    void cur; await savePool(task, keep);
  }
  logAction('comments_delete', '', { count: keys.length });
}
ACT.cmDel = async el => {
  if (!await confirmBox('Delete this entry?', 'This feedback entry will be removed from the pool.', { ok: 'Delete', danger: true })) return;
  await deleteComments([el.dataset.key]); S.cm.sel.delete(el.dataset.key); toast('Entry deleted');
};
ACT.cmDelSel = async () => {
  const keys = [...S.cm.sel]; if (!keys.length) return;
  if (!await confirmBox(`Delete ${keys.length} entr${keys.length > 1 ? 'ies' : 'y'}?`, 'The selected entries will be permanently deleted.', { ok: `Delete ${keys.length}`, danger: true })) return;
  await deleteComments(keys); S.cm.sel.clear(); toast('Deleted ' + keys.length);
};

/* ---------- user restrictions ---------- */
const blockedTargets = () => S.cm.blTask === 'all' ? S.tasks.filter(t => taskStatus(t) !== 'archived') : S.tasks.filter(t => t.id === S.cm.blTask);
function renderBlocked() {
  S.cm.blSel = S.cm.blSel || new Set();
  const uniqB = t => { const seen = new Set(); return (t.blockedUserIds || []).map(canon).filter(c => !seen.has(c) && seen.add(c)); };
  const withB = S.tasks.filter(t => uniqB(t).length), total = withB.reduce((n, t) => n + uniqB(t).length, 0);
  $('#bl-count').textContent = `${total} block${total === 1 ? '' : 's'} in ${withB.length} folder${withB.length === 1 ? '' : 's'}`;
  if (!withB.length) { setHTML($('#bl-list'), emptyHTML('ban', 'No users are blocked in any task yet.')); return; }
  setHTML($('#bl-list'), `<div class="row wrap" style="margin-bottom:10px"><button class="btn ok sm" data-act="blUnblockSel">${ic('check', 14)}Unblock selected (${S.cm.blSel.size})</button></div>` + withB.map(t => `<div class="grp" style="margin-bottom:10px;box-shadow:none"><div class="grp-h"><img class="appico" style="width:34px;height:34px" src="${esc(taskIcon(t))}" alt=""><div class="grow b fs13 trunc">${ic('folder', 15)} ${esc(taskName(t))}</div><span class="pill bad">${uniqB(t).length} blocked</span></div><div style="padding:2px 16px 6px">${uniqB(t).map(uid => { const u = S.users.find(x => x.id === uid || x.userId === uid), key = t.id + '||' + uid; return `<div class="lrow"><input type="checkbox" class="chk" data-act="blSel" data-key="${esc(key)}" ${S.cm.blSel.has(key) ? 'checked' : ''}><div class="grow"><div class="b fs13">${esc(u ? (u.fullName || u.email || 'User') : 'Unknown user')}</div><div class="mono fs12 muted">${esc(uid)}</div></div><button class="btn ok xs" data-act="blOne" data-key="${esc(key)}">Unblock</button></div>`; }).join('')}</div></div>`).join(''));
}
async function writeBlocked(task, ids) {
  const patch = { blockedUserIds: ids, updatedAt: serverTimestamp(), updatedBy: S.admin };
  await updateDoc(doc(db, 'tasks', task.id), patch); try { await updateDoc(doc(db, 'offers', task.id), patch); } catch (_) { }
}
ACT.blSel = el => { el.checked ? S.cm.blSel.add(el.dataset.key) : S.cm.blSel.delete(el.dataset.key); renderAll(); };
async function unblockKeys(keys) {
  const by = {}; keys.forEach(k => { const [tid, uid] = k.split('||'); (by[tid] = by[tid] || []).push(uid); });
  for (const [tid, ids] of Object.entries(by)) { const t = S.tasks.find(x => x.id === tid); if (t) { const rm = new Set(ids.flatMap(idsOfUser)); await writeBlocked(t, (t.blockedUserIds || []).filter(x => !rm.has(x))); logAction('user_unblock_task', tid, { users: ids }); } }
}
ACT.blOne = async el => { await unblockKeys([el.dataset.key]); toast('User unblocked', 'ok'); };
ACT.blUnblockSel = async () => {
  const keys = [...S.cm.blSel]; if (!keys.length) return toast('Select users first', 'bad');
  if (!await confirmBox(`Unblock ${keys.length} user${keys.length > 1 ? 's' : ''}?`, 'The selected users will be able to claim their tasks again.', { ok: 'Unblock' })) return;
  await unblockKeys(keys); S.cm.blSel.clear(); toast(`${keys.length} unblocked`, 'ok');
};
ACT.blBulk = async el => {
  const ts = blockedTargets(); if (!ts.length) return toast('Select a task', 'bad');
  const ids = [...new Set($('#bl-ids').value.split(/[\s,]+/).map(x => x.trim()).filter(Boolean))]; if (!ids.length) return toast('Enter user IDs', 'bad');
  const block = el.dataset.mode === 'block', where = S.cm.blTask === 'all' ? `<b>${ts.length} tasks</b> (all)` : `<b>${esc(taskName(ts[0]))}</b>`;
  if (!await confirmBox(`${block ? 'Block' : 'Unblock'} ${ids.length} user${ids.length > 1 ? 's' : ''}?`, `Task: ${where}`, { ok: block ? 'Block users' : 'Unblock users', danger: block })) return;
  for (const t of ts) { const cur = t.blockedUserIds || []; await writeBlocked(t, block ? [...new Set([...cur, ...ids.flatMap(idsOfUser)])] : cur.filter(x => !ids.flatMap(idsOfUser).includes(x))); }
  logAction(block ? 'user_block_task' : 'user_unblock_task', S.cm.blTask, { users: ids }); $('#bl-ids').value = ''; toast(`${ids.length} user${ids.length > 1 ? 's' : ''} ${block ? 'blocked' : 'unblocked'}`, 'ok');
};

