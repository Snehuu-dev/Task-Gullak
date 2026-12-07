'use strict';
/* Notifications to users */

/* ============================================================
   PUSH NOTIFICATIONS
   ============================================================ */
const NT_TEMPLATES = [
  ['New task available', 'New task available', 'A new task is live. Open the app to see it and earn.'],
  ['Task reminder', 'Task reminder', 'You have a task in progress. Submit your proof before the timer ends.'],
  ['Submission received', 'Submission received', 'We received your submission and will review it shortly.'],
  ['Approval completed', 'Submission approved', 'Your submission was approved and the reward was added to your wallet.'],
  ['Submission rejected', 'Submission rejected', 'Your submission was rejected. Reason: [add reason here]'],
  ['Withdrawal received', 'Withdrawal request received', 'We received your withdrawal request and will process it soon.'],
  ['Withdrawal paid', 'Withdrawal processed', 'Your withdrawal has been processed. Please check your account.'],
  ['How to review', 'How to review the app', '1. Open the Play Store link given in the task\n2. Install the app and use it for a few minutes\n3. Tap "Write a review" on the Play Store page\n4. Choose the rating you honestly feel and write your own feedback\n5. Submit it, then upload the screenshot here before the timer ends'],
  ['Come online', 'New task added', 'A new task has just been added. Open the app now and finish it before the timer ends.'],
  ['Maintenance notice', 'Scheduled maintenance', MAINT_MSG]
];
function updateNtPreview() {
  const t = $('#nt-title').value.trim() || 'Notification title', m = $('#nt-msg').value.trim() || 'Your message will appear here.';
  setHTML($('#nt-prev'), `<div class="row" style="align-items:flex-start"><span class="avatar" style="background:linear-gradient(135deg,#38BDF8,#0EA5E9);width:34px;height:34px;border-radius:10px">A</span><div style="min-width:0"><div class="row between fs11 muted"><span>TASK GULLAK</span><span>now</span></div><div class="b fs13">${esc(t)}</div><div class="fs12 ink2" style="line-height:1.45;white-space:pre-line">${esc(m)}</div></div></div>`);
}
INP.ntPrev = () => updateNtPreview();
INP.ntMode = el => { $('#nt-uids-wrap').classList.toggle('hidden', el.value !== 'uids'); updateNtPreview(); };
ACT.ntTpl = el => { const t = NT_TEMPLATES[Number(el.dataset.i)]; $('#nt-title').value = t[1]; $('#nt-msg').value = t[2]; updateNtPreview(); $('#nt-title').focus(); };
RENDER.notifications = () => {
  setHTML($('#nt-templates'), NT_TEMPLATES.map((t, i) => `<button class="tab" data-act="ntTpl" data-i="${i}">${esc(t[0])}</button>`).join(''));
  if (!$('#nt-prev')._h) updateNtPreview();

  // Populate users dropdown (only Normal users can be selected for task/tester notifications; Bulk users are shown as disabled)
  {
    const el = $('#nt-user-picker');
    if (el) {
      const keep = new Set(Array.from(el.querySelectorAll('input:checked')).map(o => o.value));
      const q = ($('#nt-user-search')?.value || '').toLowerCase();
      const h = (S.users || []).filter(u => u && !u.isBanned).map(u => {
        const bulk = typeof isBulkUser === 'function' ? isBulkUser(u) : (u.bulkMode === true || u.isBulkActive === true);
        const name = (typeof extractUserName === 'function' ? extractUserName(u) : (u.fullName || u.name)) || 'User';
        const email = (typeof extractUserEmail === 'function' ? extractUserEmail(u) : u.email) || '';
        const txt = `${name}${email ? ' (' + email + ')' : ''}${bulk ? ' — Bulk user (Notifications disabled)' : ''}`;
        return `<label class="row" style="gap:8px;padding:6px 8px;cursor:${bulk ? 'not-allowed' : 'pointer'};opacity:${bulk ? '.55' : '1'};align-items:center;display:${!q || [txt, u.id, u.userId].join(' ').toLowerCase().includes(q) ? 'flex' : 'none'}"><input type="checkbox" value="${esc(u.id)}"${!bulk && keep.has(u.id) ? ' checked' : ''}${bulk ? ' disabled' : ''}><span class="fs12 trunc">${esc(txt)}</span></label>`;
      }).join('');
      setHTML(el, h || '<div class="fs12 muted" style="padding:8px">No users loaded yet</div>');
    }
  }
  const list = S.bcasts.filter(b => b.id !== 'system_maintenance_banner');
  $('#nt-count').textContent = `${list.length} sent`;
  setHTML($('#nt-history'), list.slice(0, 40).map(b => {
    const tu = b.targetUserId && b.targetUserId !== 'all' ? b.targetUserId : '';
    const u = tu ? ((typeof userByAnyId === 'function' ? userByAnyId(tu) : null) || userInfo(tu)) : null;
    const toLabel = tu
      ? ((u && (u.fullName || u.email)) ? `${u.fullName || u.email}${b.testerOnly ? ' (Tester)' : ''}` : tu.slice(0, 14))
      : (b.excludeBulkUsers ? 'All Normal users (Excl. Bulk)' : 'All users');
    return `<div class="lrow"><div class="rico purple">${ic('bell', 16)}</div><div class="grow" style="min-width:0"><div class="b fs13 trunc">${esc(b.title || '')}</div><div class="fs12 muted trunc">${esc(b.message || '')}</div><div class="fs11 muted">To: <b>${esc(toLabel)}</b> • ${esc(b.type || 'broadcast')} • ${fmtDT(tsMs(b.createdAt) || num(b.timestamp))}</div></div><span class="pill ok">Sent</span><button class="btn bad xs" data-act="ntDel" data-id="${esc(b.id)}" aria-label="Delete">${ic('trash', 13)}</button></div>`;
  }).join('') || emptyHTML('bell', 'No notifications sent yet.'));
};
ACT.ntQuick = async () => {
  const t = NT_TEMPLATES.find(x => x[0] === 'Come online');
  $('#nt-title').value = t[1]; $('#nt-msg').value = t[2]; $('#nt-mode').value = 'all'; $('#nt-ttl').value = 30; $('#nt-uids-wrap').classList.add('hidden'); updateNtPreview();
  await ACT.ntSend(); updateNtPreview();
};
ACT.ntDel = async el => {
  if (!await confirmBox('Delete this notification?', 'It may also be removed from the user app.', { ok: 'Delete', danger: true })) return;
  await deleteDoc(doc(db, 'broadcasts', el.dataset.id)); try { await deleteDoc(doc(db, 'notifications', el.dataset.id)); } catch (_) { }
  logAction('notification_delete', el.dataset.id); toast('Notification deleted');
};
ACT.ntSend = async () => {
  const title = $('#nt-title').value.trim(), msg0 = $('#nt-msg').value.trim(), ttl = Math.max(0, Math.floor(Number($('#nt-ttl').value) || 0)), message = msg0, type = $('#nt-type').value, mode = $('#nt-mode').value, link = $('#nt-link').value.trim();
  if (!title || !msg0) return toast('Enter both a title and a message', 'bad');
  const checkBulk = u => typeof isBulkUser === 'function' ? isBulkUser(u) : !!(u && (u.bulkMode === true || u.isBulkActive === true));
  const bulkUserIds = [...new Set((S.users || []).filter(checkBulk).flatMap(u => idsOfUser(u.id)))];
  let targets = ['all'], label = 'All Normal users (Excluding Bulk users)', extra = {
    targetMode: 'normal',
    modeType: 'NORMAL',
    excludeBulkUsers: true,
    isBulkNotification: false,
    blockedUserIds: bulkUserIds,
    excludedUserIds: bulkUserIds
  };
  if (mode === 'testers') {
    const savedMap = typeof loadSavedTaskTesters === 'function' ? loadSavedTaskTesters() : new Map();
    const md = typeof maintDoc === 'function' ? (maintDoc() || {}) : {};
    const rawIds = [
      ...[...savedMap.values()].map(r => r.uid || r.email),
      ...(md.testerUserIds || []),
      ...(md.testerEmails || [])
    ].filter(Boolean);
    const normalTesterIds = [...new Set(rawIds.map(q => {
      const u = (typeof userByAnyId === 'function' ? userByAnyId(q) : userInfo(q)) || (typeof findUserByQuery === 'function' ? findUserByQuery(q) : null);
      if (!u || u.isBanned || checkBulk(u)) return '';
      return u.id;
    }).filter(Boolean))];
    if (!normalTesterIds.length) return toast('No eligible Normal Tester users found (Bulk users are excluded)', 'bad');
    targets = normalTesterIds;
    label = `${targets.length} selected Normal Tester${targets.length > 1 ? 's' : ''}`;
    extra = { ...extra, testerOnly: true, targetMode: 'tester_normal' };
  } else if (mode === 'uids') {
    const sel = $('#nt-uids');
    const picked = Array.from(document.querySelectorAll('#nt-user-picker input:checked')).map(o => o.value);
    const pasted = String((sel && sel.value) || '').split(/[\s,]+/).map(x => x.trim()).filter(Boolean);
    const skippedBulk = [];
    const resolved = [...picked, ...pasted].map(raw => {
      const u = (typeof userByAnyId === 'function' ? userByAnyId(raw) : userInfo(raw)) || (typeof findUserByQuery === 'function' ? findUserByQuery(raw) : null);
      if (u && checkBulk(u)) {
        skippedBulk.push(u.fullName || u.email || u.id);
        return '';
      }
      return u ? u.id : canon(raw);
    }).filter(Boolean);
    targets = [...new Set(resolved)];
    if (skippedBulk.length) toast(`Skipped ${skippedBulk.length} Bulk user(s) — task/tester notifications are disabled for Bulk users`, 'bad');
    if (!targets.length) return toast('Select at least one Normal user (Bulk users cannot receive task/tester notifications)', 'bad');
    label = `${targets.length} selected Normal user${targets.length > 1 ? 's' : ''}`;
  } else if (mode === 'earners') {
    targets = [...new Set(S.users.filter(u => num(u.completedTasksCount) > 0 && !u.isBanned && !checkBulk(u)).map(u => u.id))];
    if (!targets.length) return toast('No Normal users in this segment', 'bad');
    label = `${targets.length} Normal users with completed tasks`;
  }
  if (targets.length > 400) return toast('You cannot send to more than 400 users at once — narrow the segment.', 'bad');
  if (!await confirmBox('Send notification?', `<div class="note info" style="margin-bottom:10px"><div><b>${esc(title)}</b><br>${esc(message)}</div></div>Send to: <b>${label}</b>.<br>Visible for: <b>${ttl ? ttl + ' min' : 'until deleted'}</b>`, { ok: 'Send now' })) return;
  let sent = 0;
  for (const target of targets) { await sendNotice({ title, message, target, ttl, type, link, extra }); sent++; }
  logAction('notification_send', mode, { title, recipients: sent });
  $('#nt-title').value = ''; $('#nt-msg').value = ''; $('#nt-link').value = ''; updateNtPreview(); toast(`Sent to ${label}`, 'ok');
};

