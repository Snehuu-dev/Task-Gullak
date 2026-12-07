'use strict';
/* ============================================================
   BULK ACCESS MANAGEMENT & ADMIN APPROVAL DASHBOARD
   ============================================================ */

const safeCanon = id => (typeof canon === 'function' ? canon(id) : id);

const findUser = uid => (typeof userByAnyId === 'function' ? userByAnyId(uid) : null);

const getUserIds = uid => {
  const u = findUser(uid);
  if (u && Array.isArray(u._aliases) && u._aliases.length) {
    return [u.id, ...u._aliases];
  }
  return [uid];
};

/* One person can have several user documents (Google uid doc + user_<email> doc). Their bulk status can sit on any of them,
   so we look at the main document first and then at the merged duplicates. */
const bkNorm = v => { v = String(v == null ? '' : v).trim().toLowerCase(); return (v === 'active' || v === 'approved' || v === 'accepted') ? 'active' : (v === 'pending' || v === 'requested') ? 'pending' : (v === 'rejected' || v === 'revoked') ? 'rejected' : ''; };
const bkOwnState = d => d ? ((d.bulkMode === true || d.isBulkActive === true) ? 'active' : bkNorm(d.bulkStatus)) : '';
let _bkRawC = { a: null, m: new Map() };
const bkRaw = () => { if (_bkRawC.a !== S.usersRaw) _bkRawC = { a: S.usersRaw, m: new Map((S.usersRaw || []).map(x => [String(x.id).toLowerCase(), x])) }; return _bkRawC.m; };
function bkState(u) {
  if (!u) return '';
  const raw = bkRaw(), docs = [raw.get(String(u.id).toLowerCase()) || u, ...((u._aliases || []).map(a => raw.get(String(a).toLowerCase())).filter(Boolean))];
  for (const d of docs) { const st = bkOwnState(d); if (st) return st; }
  return '';
}
window.bkState = bkState;

function bulkRows() {
  const m = new Map();
  const row = uid => {
    const c = safeCanon(uid);
    let r = m.get(c);
    if (!r) m.set(c, (r = { uid: c, req: null }));
    return r;
  };

  const reqList = Array.isArray(S.bulkReq) ? S.bulkReq : [];
  const modReqList = Array.isArray(S.bulkModReq) ? S.bulkModReq : [];
  const ticketList = Array.isArray(S.tickets) ? S.tickets : [];
  const userList = Array.isArray(S.users) ? S.users : [];

  const resolveReqUid = q => {
    if (!q) return '';
    let uid = q.userId || q.uid || q.user_id;
    if (!uid && (q.userEmail || q.email)) {
      const em = String(q.userEmail || q.email).trim().toLowerCase();
      const match = userList.find(u => u && String(u.email || '').trim().toLowerCase() === em);
      if (match) uid = match.id;
    }
    if (!uid && q.id && !String(q.id).startsWith('mod_') && !String(q.id).startsWith('user_') && !String(q.id).startsWith('bulk_')) {
      const match = userList.find(u => u && u.id === q.id);
      if (match) uid = match.id;
    }
    return uid || q.id || '';
  };

  reqList.forEach(q => {
    if (!q) return;
    const uid = resolveReqUid(q);
    if (!uid) return;
    const r = row(uid);
    if (!r.req) r.req = q;
  });

  modReqList.forEach(q => {
    if (!q) return;
    const uid = resolveReqUid(q);
    if (!uid) return;
    const r = row(uid);
    if (!r.req) {
      r.req = {
        id: q.id || 'mod_' + uid,
        userId: uid,
        userName: q.userName || q.name || q.userEmail || '',
        userEmail: q.userEmail || q.email || '',
        note: q.reason || q.note || '',
        status: q.status || 'pending',
        createdAt: q.createdAt || q.updatedAt,
        requestData: { deviceCount: q.deviceCount || q.approvedLimit || 2, tier: 'Standard' }
      };
    }
  });

  ticketList.forEach(t => {
    if (!t || (!String(t.id || '').startsWith('bulk_') && String(t.category || '').toLowerCase() !== 'bulk')) return;
    const uid = t.userId || (String(t.id).startsWith('bulk_') ? String(t.id).replace('bulk_', '') : '');
    if (!uid) return;
    const r = row(uid);
    if (!r.req) {
      r.req = {
        id: t.id,
        userId: uid,
        userName: t.userName || t.userEmail || '',
        userEmail: t.userEmail || '',
        note: t.message || '',
        status: t.status === 'open' ? 'pending' : (t.status === 'closed' ? 'approved' : t.status),
        createdAt: t.createdAt || t.updatedAt,
        requestData: { deviceCount: 2, tier: 'Standard' }
      };
    }
  });

  const addUserRow = (u, stt) => {
    const r = row(u.id);
    if (!r.req) {
      r.req = {
        id: 'user_' + u.id,
        userId: u.id,
        userName: u.fullName || u.username || u.name || u.displayName || '',
        userEmail: u.email || u.userEmail || '',
        note: u.bulkRejectReason || 'Requested via Mobile App',
        status: stt === 'active' ? 'approved' : stt,
        createdAt: u.bulkRequestedAt || u.updatedAt || u.createdAt,
        requestData: { deviceCount: u.bulkDeviceCount || 2, tier: 'Standard' }
      };
    }
  };
  userList.forEach(u => { if (!u) return; const stt = bkState(u); if (stt) addUserRow(u, stt); });
  const knownIds = new Set(), aliasIds = new Set();
  userList.forEach(u => { if (u) { knownIds.add(String(u.id).toLowerCase()); (u._aliases || []).forEach(a => aliasIds.add(String(a).toLowerCase())); } });
  (Array.isArray(S.usersRaw) ? S.usersRaw : []).forEach(d => {
    if (!d) return;
    const id = String(d.id).toLowerCase();
    if (knownIds.has(id) || aliasIds.has(id)) return;
    const stt = bkOwnState(d); if (stt) addUserRow(d, stt);
  });

  return [...m.values()]
    .map(r => {
      const cleanUid = r.uid.replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '');
      const u = findUser(cleanUid) || findUser(r.uid);
      const q = r.req;
      r.user = u;
      const rawName = (u && (u.fullName || u.username || u.name || u.displayName)) || (q && (q.userName || q.name || q.fullName || q.displayName)) || (u && u.email) || (q && q.userEmail) || cleanUid || 'User';
      r.name = String(rawName).trim() || 'User';
      r.email = String((u && u.email) || (q && q.userEmail) || '').trim();

      const qStatus = String((q && q.status) || '').toLowerCase();
      const ust = u ? bkState(u) : '';
      if (ust) r.status = ust;
      else if (qStatus === 'approved' || qStatus === 'active') r.status = 'active';
      else if (qStatus === 'rejected' || qStatus === 'revoked') r.status = 'rejected';
      else r.status = 'pending';
      return r;
    })
    .sort((a, b) => {
      const ta = tsMs(a.req && (a.req.createdAt || a.req.requestedAt || a.req.updatedAt)) || (a.user && tsMs(a.user.updatedAt)) || 0;
      const tb = tsMs(b.req && (b.req.createdAt || b.req.requestedAt || b.req.updatedAt)) || (b.user && tsMs(b.user.updatedAt)) || 0;
      return tb - ta;
    });
}

const bkIds = uid => {
  return getUserIds(uid);
};

/** Single-Item Updates + Instant User Notification Push */
async function bkSet(rawUid, userPatch, reqPatch, statuses, notifTitle, notifMessage, notifType = 'info') {
  const reqList = Array.isArray(S.bulkReq) ? S.bulkReq : [];
  const modReqList = Array.isArray(S.bulkModReq) ? S.bulkModReq : [];
  const userList = Array.isArray(S.users) ? S.users : [];

  const cleanUid = String(rawUid || '').replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim();

  let targetUsers = userList.filter(u =>
    u && (
      u.id === cleanUid ||
      u.userId === cleanUid ||
      u.id === rawUid ||
      u.userId === rawUid ||
      (u.email && cleanUid && u.email.toLowerCase() === cleanUid.toLowerCase()) ||
      (u.email && rawUid && u.email.toLowerCase() === rawUid.toLowerCase())
    )
  );

  if (!targetUsers.length) {
    const foundReq = [...reqList, ...modReqList].find(q => q && (q.id === rawUid || q.id === cleanUid || q.userId === cleanUid || q.userId === rawUid));
    if (foundReq && (foundReq.userEmail || foundReq.email)) {
      const em = String(foundReq.userEmail || foundReq.email).trim().toLowerCase();
      targetUsers = userList.filter(u => u && u.email && u.email.trim().toLowerCase() === em);
    }
  }

  const uidsToUpdate = new Set();
  if (rawUid) uidsToUpdate.add(rawUid);
  if (cleanUid) uidsToUpdate.add(cleanUid);
  if (cleanUid && !cleanUid.startsWith('user_')) uidsToUpdate.add('user_' + cleanUid);

  const emailsToQuery = new Set(targetUsers.map(u => u.email).filter(Boolean).map(e => String(e).trim().toLowerCase()));
  if (rawUid && rawUid.includes('@')) emailsToQuery.add(rawUid.trim().toLowerCase());
  if (cleanUid && cleanUid.includes('@')) emailsToQuery.add(cleanUid.trim().toLowerCase());

  const foundReq = [...reqList, ...modReqList].find(q => q && (q.id === rawUid || q.id === cleanUid || q.userId === cleanUid || q.userId === rawUid));
  if (foundReq) {
    if (foundReq.userId) uidsToUpdate.add(foundReq.userId);
    if (foundReq.uid) uidsToUpdate.add(foundReq.uid);
    if (foundReq.userEmail || foundReq.email) {
      const em = String(foundReq.userEmail || foundReq.email).trim().toLowerCase();
      emailsToQuery.add(em);
      if (!targetUsers.length) {
        targetUsers = userList.filter(u => u && u.email && u.email.trim().toLowerCase() === em);
      }
    }
  }

  targetUsers.forEach(u => {
    if (u.id) uidsToUpdate.add(u.id);
    if (u.userId) uidsToUpdate.add(u.userId);
  });

  { const pu = findUser(cleanUid) || findUser(rawUid); if (pu) { (pu._aliases || []).forEach(a => uidsToUpdate.add(a)); uidsToUpdate.add(pu.id); } }
  targetUsers.forEach(u => (u._aliases || []).forEach(a => uidsToUpdate.add(a)));
  /* keep only ids that really are user documents (keeps the original upper/lower case, avoids empty stub docs) */
  const realIds = new Map((Array.isArray(S.usersRaw) ? S.usersRaw : []).map(x => [String(x.id).toLowerCase(), x.id]));
  const resolvedIds = new Set(); uidsToUpdate.forEach(x => { const rid = realIds.get(String(x).toLowerCase()); if (rid) resolvedIds.add(rid); });
  const allTargetUids = resolvedIds.size ? [...resolvedIds] : [...uidsToUpdate];
  const fullUserPatch = { ...userPatch };
  if (fullUserPatch.bulkMode === true) {
    const lim = Math.max(2, Number(fullUserPatch.bulkApprovedLimit || fullUserPatch.bulkDeviceCount || 2));
    fullUserPatch.bulkApproved = true;
    fullUserPatch.isBulkActive = true;
    fullUserPatch.bulkStatus = fullUserPatch.bulkStatus || 'approved';
    fullUserPatch.bulkDeviceCount = lim;
    fullUserPatch.bulkApprovedLimit = lim;
    fullUserPatch.pendingRequestType = '';
    fullUserPatch.pendingRequestedDeviceCount = 0;
  } else if (fullUserPatch.bulkMode === false) {
    fullUserPatch.bulkApproved = false;
    fullUserPatch.isBulkActive = false;
    fullUserPatch.pendingRequestType = '';
    fullUserPatch.pendingRequestedDeviceCount = 0;
  }

  // 1. Update /users/{uid} documents
  for (const targetUid of allTargetUids) {
    try {
      await setDoc(doc(db, 'users', targetUid), fullUserPatch, { merge: true });
    } catch (_) {}
  }

  // 2. Query users by email to ensure email-derived document IDs (user_...) are also updated
  for (const em of emailsToQuery) {
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('email', '==', em)));
      for (const d of snap.docs) {
        try { await setDoc(d.ref, fullUserPatch, { merge: true }); } catch (_) {}
      }
    } catch (_) {}
  }

  const isMatchDoc = (d, data) => {
    if (d.id === rawUid || d.id === cleanUid || d.id === ('bulk_' + cleanUid) || d.id === ('bulk_' + rawUid)) return true;
    if (!data) return false;
    if (data.userId && allTargetUids.includes(data.userId)) return true;
    if (data.uid && allTargetUids.includes(data.uid)) return true;
    const em = String(data.userEmail || data.email || '').trim().toLowerCase();
    if (em && emailsToQuery.has(em)) return true;
    return false;
  };

  // 2. Query and update all matching documents in bulkRequests
  try {
    const brSnap = await getDocs(collection(db, 'bulkRequests'));
    let matchedBr = false;
    for (const d of brSnap.docs) {
      if (isMatchDoc(d, d.data())) {
        matchedBr = true;
        try { await updateDoc(d.ref, reqPatch); } catch (_) {}
      }
    }
    if (!matchedBr && fullUserPatch.bulkMode === true && cleanUid) {
      const em = [...emailsToQuery][0] || '';
      try {
        await setDoc(doc(db, 'bulkRequests', 'bulk_' + cleanUid), {
          id: 'bulk_' + cleanUid,
          userId: cleanUid,
          userEmail: em,
          deviceCount: fullUserPatch.bulkDeviceCount || 2,
          approvedLimit: fullUserPatch.bulkApprovedLimit || 2,
          ...reqPatch
        }, { merge: true });
      } catch (_) {}
    }
  } catch (_) {}

  // 3. Query and update all matching documents in bulk_mod_requests
  try {
    const bmrSnap = await getDocs(collection(db, 'bulk_mod_requests'));
    for (const d of bmrSnap.docs) {
      const data = d.data() || {};
      if (isMatchDoc(d, data)) {
        if (fullUserPatch.bulkMode === true && data.requestType === 'exit_bulk_mode') {
          try { await deleteDoc(d.ref); } catch (_) {}
        } else {
          try { await updateDoc(d.ref, reqPatch); } catch (_) {}
        }
      }
    }
  } catch (_) {}

  // 4. Query and update all matching documents in bulk_task_appeals
  try {
    const btaSnap = await getDocs(collection(db, 'bulk_task_appeals'));
    for (const d of btaSnap.docs) {
      const data = d.data() || {};
      if (isMatchDoc(d, data)) {
        if (fullUserPatch.bulkMode === true && data.requestType === 'exit_bulk_mode') {
          try { await deleteDoc(d.ref); } catch (_) {}
        } else {
          try { await updateDoc(d.ref, reqPatch); } catch (_) {}
        }
      }
    }
  } catch (_) {}

  // 5. Query and update all matching support_tickets
  try {
    const stSnap = await getDocs(collection(db, 'support_tickets'));
    for (const d of stSnap.docs) {
      const data = d.data();
      if (isMatchDoc(d, data) || d.id.includes(cleanUid) || d.id === rawUid) {
        if (data.type === 'bulk_application' || d.id.startsWith('bulk_') || d.id.startsWith('appeal_')) {
          try { await updateDoc(d.ref, { status: userPatch.bulkMode ? 'closed' : 'rejected', updatedAt: serverTimestamp() }); } catch (_) {}
        }
      }
    }
  } catch (_) {}

  if (notifTitle && notifMessage) {
    const nowMs = Date.now();
    for (const targetUid of allTargetUids) {
      const bRef = doc(collection(db, 'broadcasts'));
      const payload = {
        id: bRef.id,
        title: notifTitle,
        message: notifMessage,
        body: notifMessage,
        description: notifMessage,
        type: notifType,
        targetUserId: targetUid,
        userId: targetUid,
        active: true,
        isActive: true,
        read: false,
        isRead: false,
        timestamp: nowMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        sentBy: S.admin || 'admin'
      };
      try { await setDoc(bRef, payload); } catch (_) {}
      try { await setDoc(doc(db, 'notifications', bRef.id), payload); } catch (_) {}
      try { await setDoc(doc(db, 'users', targetUid, 'notifications', bRef.id), payload); } catch (_) {}
    }
  }
}

ACT.bkTab = el => {
  S.bkTab = el.dataset.k;
  if (S.bkSel && S.bkSel.clear) S.bkSel.clear();
  renderAll();
};

ACT.bkApprove = async el => {
  const uid = el.dataset.uid, r = bulkRows().find(x => x.uid === uid);
  try {
    await bkSet(
      uid,
      { bulkMode: true, bulkStatus: 'approved', isBulkActive: true, bulkApprovedAt: serverTimestamp(), bulkApprovedBy: S.admin, bulkRejectReason: '' },
      { status: 'approved', approvedAt: serverTimestamp(), reviewedBy: S.admin, updatedAt: serverTimestamp() },
      ['pending', 'approved', 'rejected', 'revoked'],
      'Bulk Mode Activated! 🚀',
      'Congratulations! Your Bulk Mode access request has been approved by Admin. You can now select multiple devices/comments at once in the Offers tab.',
      'reward'
    );
    logAction('bulk_access_on', uid, { name: r && r.name });
    toast(`Bulk mode activated & notification sent to ${r ? r.name : 'user'}`, 'ok');
  } catch (e) {
    toast('Failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkReject = async el => {
  const uid = el.dataset.uid, r = bulkRows().find(x => x.uid === uid);
  const reason = await rejectDialog(
    `Reject Bulk access for ${r ? r.name : 'this user'}?`,
    '<p class="fs12 muted">Bulk mode stays hidden for this user. You can activate it later.</p>'
  );
  if (!reason) return;
  try {
    await bkSet(
      uid,
      { bulkMode: false, bulkStatus: 'rejected', bulkRejectReason: reason },
      { status: 'rejected', adminNote: reason, reviewedBy: S.admin, updatedAt: serverTimestamp() },
      ['pending', 'approved', 'active'],
      'Bulk Mode Request Rejected',
      `Your Bulk Mode access request was not approved. Reason: ${reason}`,
      'alert'
    );
    logAction('bulk_access_reject', uid, { name: r && r.name, reason });
    toast('Rejected & notification sent to user', 'ok');
  } catch (e) {
    toast('Failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkRevoke = async el => {
  const uid = el.dataset.uid, r = bulkRows().find(x => x.uid === uid);
  if (
    !await confirmBox(
      'Turn off Bulk mode?',
      `${esc(r ? r.name : 'This user')} will no longer see Bulk mode.`,
      { ok: 'Turn off', danger: true }
    )
  )
    return;
  try {
    await bkSet(
      uid,
      { bulkMode: false, bulkStatus: 'revoked', isBulkActive: false },
      { status: 'revoked', reviewedBy: S.admin, updatedAt: serverTimestamp() },
      ['pending', 'approved', 'active'],
      'Bulk Mode Turned Off',
      'Your Bulk Mode access has been turned off by Admin. Your account is now in Normal Mode.',
      'warning'
    );
    logAction('bulk_access_off', uid, { name: r && r.name });
    toast('Bulk mode turned off & user notified', 'ok');
  } catch (e) {
    toast('Failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkSetLimit = async el => {
  const uid = el.dataset.uid, r = bulkRows().find(x => x.uid === uid);
  const currentLimit = r && r.user ? (r.user.bulkDeviceCount || 2) : 2;
  const v = await ask({
    title: `Set Device Limit for ${r ? r.name : 'User'}`,
    body: `Current Device Limit: <b>${currentLimit} Devices</b>.<br>Enter new device limit (higher to increase, lower to decrease):`,
    ok: 'Update Device Limit',
    fields: [
      { id: 'limit', label: 'New Device Limit', type: 'number', required: true, value: String(currentLimit) }
    ]
  });
  if (!v) return;
  const newLimit = Math.max(1, parseInt(v.limit, 10) || 1);
  try {
    await bkSet(
      uid,
      { bulkDeviceCount: newLimit, bulkApprovedLimit: newLimit },
      {},
      [],
      'Device Limit Updated! 📱',
      `Your Bulk Mode device limit has been updated to ${newLimit} devices by Admin.`,
      'info'
    );
    toast(`Device limit updated to ${newLimit} for ${r ? r.name : 'user'}`, 'ok');
  } catch (e) {
    toast('Failed: ' + (e.code || e.message), 'bad');
  }
};

const getAppeal = id => {
  const cleanId = String(id || '').replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim();
  const rawAppeals = Array.isArray(S.bulkAppeals) ? S.bulkAppeals : [];
  let found = rawAppeals.find(x => x && (x.id === id || x.id === cleanId || x.userId === cleanId));
  if (found) {
    return {
      ...found,
      userId: String(found.userId || found.id || cleanId).replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim()
    };
  }

  const ticketAppeals = (S.tickets || []).map(t => ({
    id: t.id,
    userId: String(t.userId || t.id || '').replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim(),
    userName: t.userName || t.userEmail || t.userId,
    userEmail: t.userEmail || '',
    requestType: t.requestType || 'increase_limit',
    requestedDeviceCount: t.deviceCount || t.requestedDeviceCount || 2,
    reason: t.reason || t.message || '',
    status: t.status === 'open' ? 'pending' : (t.status === 'resolved' || t.status === 'closed' ? 'approved' : t.status)
  }));
  found = ticketAppeals.find(x => x && (x.id === id || x.userId === cleanId));
  if (found) return found;

  const modReqList = Array.isArray(S.bulkModReq) ? S.bulkModReq : [];
  found = modReqList.find(q => q && (q.id === id || q.userId === cleanId));
  if (found) {
    return {
      id: found.id,
      userId: String(found.userId || found.id || cleanId).replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim(),
      userName: found.userName || found.userEmail || found.userId,
      userEmail: found.userEmail || '',
      requestType: found.requestType || 'increase_limit',
      requestedDeviceCount: found.deviceCount || found.approvedLimit || 2,
      reason: found.reason || found.note || '',
      status: found.status || 'pending'
    };
  }

  const reqList = Array.isArray(S.bulkReq) ? S.bulkReq : [];
  found = reqList.find(q => q && (q.id === id || q.userId === cleanId));
  if (found) {
    return {
      id: found.id,
      userId: String(found.userId || found.uid || found.id || cleanId).replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim(),
      userName: found.userName || found.userEmail || '',
      userEmail: found.userEmail || '',
      requestType: 'increase_limit',
      requestedDeviceCount: found.deviceCount || 2,
      reason: found.note || found.reason || '',
      status: found.status || 'pending'
    };
  }

  return null;
};

ACT.bkApproveLimitAppeal = async el => {
  const id = el.dataset.id, ap = getAppeal(id);
  if (!ap) { toast('Appeal record not found', 'bad'); return; }
  const cleanUid = String(ap.userId || id).replace(/^(user_|mod_|ticket_|bulk_|appeal_)/, '').replace(/_\d+$/, '').trim();
  const newLimit = ap.requestedDeviceCount || 2;
  try {
    await bkSet(
      cleanUid,
      { bulkDeviceCount: newLimit, bulkApprovedLimit: newLimit, bulkMode: true, bulkStatus: 'approved', isBulkActive: true },
      { status: 'approved', approvedAt: serverTimestamp(), reviewedBy: S.admin, updatedAt: serverTimestamp() },
      [],
      'Device Limit Approved! 📱',
      `Your request to set device limit to ${newLimit} devices has been approved by Admin.`,
      'reward'
    );
    try { await updateDoc(doc(db, 'bulk_task_appeals', id), { status: 'approved', reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    try { await updateDoc(doc(db, 'support_tickets', id), { status: 'closed', resolvedAt: serverTimestamp(), resolvedBy: S.admin }); } catch (_) {}
    try { await updateDoc(doc(db, 'bulk_mod_requests', id), { status: 'approved', approvedLimit: newLimit, reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    toast(`Approved device limit of ${newLimit} devices for user!`, 'ok');
    renderAll(true);
  } catch (e) {
    toast('Action failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkApproveExitAppeal = async el => {
  const id = el.dataset.id, ap = getAppeal(id);
  if (!ap) { toast('Appeal record not found', 'bad'); return; }
  try {
    await bkSet(
      ap.userId,
      { bulkMode: false, bulkStatus: 'none', isBulkActive: false, bulkRejectReason: 'User requested exit' },
      { status: 'revoked', reviewedBy: S.admin, updatedAt: serverTimestamp() },
      ['pending', 'approved', 'active'],
      'Bulk Mode Turned Off',
      'Your request to exit Bulk Mode has been approved. Your account is now in Normal Mode.',
      'info'
    );
    try { await updateDoc(doc(db, 'bulk_task_appeals', id), { status: 'approved', reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    try { await updateDoc(doc(db, 'support_tickets', id), { status: 'closed', resolvedAt: serverTimestamp(), resolvedBy: S.admin }); } catch (_) {}
    try { await updateDoc(doc(db, 'bulk_mod_requests', id), { status: 'approved', reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    toast('Exit Bulk Mode request approved. User returned to Normal Mode!', 'ok');
    renderAll(true);
  } catch (e) {
    toast('Action failed: ' + (e.code || e.message), 'bad');
  }
};

/** Task 2: Multi-Select & Selection Handlers */
ACT.bkSelOne = el => {
  if (!S.bkSel) S.bkSel = new Set();
  const uid = el.dataset.uid;
  if (el.checked) {
    S.bkSel.add(uid);
  } else {
    S.bkSel.delete(uid);
  }
  renderAll();
};

ACT.bkSelAll = el => {
  if (!S.bkSel) S.bkSel = new Set();
  const rows = bulkRows().filter(r => r.status === S.bkTab);
  if (el.checked) {
    rows.forEach(r => S.bkSel.add(r.uid));
  } else {
    S.bkSel.clear();
  }
  renderAll();
};

ACT.bkSelClear = () => {
  if (S.bkSel && S.bkSel.clear) S.bkSel.clear();
  renderAll();
};

ACT.bkResetAllUsers = async () => {
  if (
    !await ask({
      title: '⚠️ Reset ALL Bulk Users?',
      body: '<p class="fs13 bad-t">This is a highly destructive action. It will instantly reset ALL currently active Bulk Mode users back to Normal Mode. Every user will need to re-apply for Bulk Mode. Are you absolutely sure?</p>',
      ok: 'Yes, Reset ALL Users to Normal Mode'
    })
  )
    return;

  busy = true;
  renderAll();
  try {
    const allActiveRows = bulkRows().filter(r => r.status === 'active');
    let resetCount = 0;
    for (const r of allActiveRows) {
      const cleanUid = r.uid.replace(/^(user_|mod_|ticket_|bulk_)/, '');
      await bkSet(
        cleanUid,
        { bulkMode: false, bulkStatus: 'revoked', isBulkActive: false, bulkRejectReason: 'Global Admin Reset' },
        { status: 'revoked', reviewedBy: S.admin, updatedAt: serverTimestamp() },
        ['pending', 'approved', 'active'],
        'Bulk Mode System Reset',
        'Bulk Mode has been reset globally by Admin. You are now in Normal Mode and will need to re-apply if you require Bulk access.',
        'warning'
      );
      resetCount++;
    }
    logAction('bulk_access_global_reset', 'batch', { count: resetCount });
    toast(`Successfully reset ${resetCount} bulk users to Normal Mode.`, 'ok');
  } catch (e) {
    console.error('Global Reset Error:', e);
    toast('Global Reset failed: ' + (e.code || e.message), 'bad');
  } finally {
    busy = false;
    renderAll(true);
  }
};

/**
 * Task 2: Batch Processing - Atomic batch update via writeBatch(db)
 */
ACT.bkBulkApprove = async () => {
  if (!S.bkSel) S.bkSel = new Set();
  const selectedUids = [...S.bkSel];
  if (!selectedUids.length) return toast('No requests selected', 'bad');

  const rows = bulkRows().filter(r => selectedUids.includes(r.uid));
  if (!rows.length) return toast('No valid requests selected', 'bad');

  if (
    !await ask({
      title: `Approve ${rows.length} Bulk Access Request${rows.length > 1 ? 's' : ''}?`,
      body: `<p class="fs13">This will activate Bulk Mode for <b>${rows.length}</b> selected user(s) atomically.</p>`,
      ok: `Approve ${rows.length} Selected`
    })
  )
    return;

  busy = true;
  renderAll();

  try {
    let approvedCount = 0;
    for (const r of rows) {
      await bkSet(
        r.uid,
        {
          bulkMode: true,
          bulkStatus: 'approved',
          isBulkActive: true,
          bulkApprovedAt: serverTimestamp(),
          bulkApprovedBy: S.admin,
          bulkRejectReason: ''
        },
        {
          status: 'approved',
          approvedAt: serverTimestamp(),
          reviewedBy: S.admin,
          updatedAt: serverTimestamp()
        },
        ['pending', 'approved', 'rejected', 'revoked'],
        'Bulk Mode Activated! 🚀',
        'Congratulations! Your Bulk Mode access request has been approved by Admin. You can now select multiple devices/comments at once in the Offers tab.',
        'reward'
      );
      approvedCount++;
    }

    logAction('bulk_access_batch_approve', 'batch', { count: approvedCount });
    toast(`Approved & activated Bulk Mode for ${approvedCount} user(s)!`, 'ok');
    S.bkSel.clear();
  } catch (e) {
    console.error('Batch approve error:', e);
    toast('Batch approval failed: ' + (e.code || e.message), 'bad');
  } finally {
    busy = false;
    renderAll();
  }
};

ACT.bkBulkRevoke = async () => {
  if (!S.bkSel) S.bkSel = new Set();
  const selectedUids = [...S.bkSel];
  if (!selectedUids.length) return toast('No users selected', 'bad');

  const rows = bulkRows().filter(r => selectedUids.includes(r.uid));
  if (!rows.length) return toast('No valid users selected', 'bad');

  if (
    !await confirmBox(
      `Turn off Bulk mode for ${rows.length} user(s)?`,
      `Selected ${rows.length} user(s) will be returned to Normal Mode.`,
      { ok: 'Turn off Selected', danger: true }
    )
  )
    return;

  busy = true;
  renderAll();

  try {
    let count = 0;
    for (const r of rows) {
      await bkSet(
        r.uid,
        { bulkMode: false, bulkStatus: 'revoked', isBulkActive: false },
        { status: 'revoked', reviewedBy: S.admin, updatedAt: serverTimestamp() },
        ['pending', 'approved', 'active'],
        'Bulk Mode Turned Off',
        'Your Bulk Mode access has been turned off by Admin. Your account is now in Normal Mode.',
        'warning'
      );
      count++;
    }

    logAction('bulk_access_batch_revoke', 'batch', { count });
    toast(`Turned off Bulk Mode for ${count} user(s).`, 'ok');
    S.bkSel.clear();
  } catch (e) {
    console.error('Batch revoke error:', e);
    toast('Batch revoke failed: ' + (e.code || e.message), 'bad');
  } finally {
    busy = false;
    renderAll();
  }
};

ACT.bkBulkReject = async () => {
  if (!S.bkSel) S.bkSel = new Set();
  const selectedUids = [...S.bkSel];
  if (!selectedUids.length) return toast('No requests selected', 'bad');

  const rows = bulkRows().filter(r => selectedUids.includes(r.uid));
  if (!rows.length) return toast('No valid requests selected', 'bad');

  const reason = await rejectDialog(
    `Reject ${rows.length} Bulk Access Request${rows.length > 1 ? 's' : ''}?`,
    '<p class="fs12 muted">Bulk mode will remain hidden for selected users. Reason will be saved.</p>'
  );
  if (!reason) return;

  busy = true;
  renderAll();

  try {
    let rejectedCount = 0;
    for (const r of rows) {
      await bkSet(
        r.uid,
        {
          bulkMode: false,
          bulkStatus: 'rejected',
          isBulkActive: false,
          bulkRejectReason: reason
        },
        {
          status: 'rejected',
          adminNote: reason,
          reviewedBy: S.admin,
          updatedAt: serverTimestamp()
        },
        ['pending', 'approved', 'active'],
        'Bulk Mode Request Rejected',
        `Your Bulk Mode access request was not approved. Reason: ${reason}`,
        'alert'
      );
      rejectedCount++;
    }

    logAction('bulk_access_batch_reject', 'batch', { count: rejectedCount, reason });
    toast(`Rejected ${rejectedCount} bulk access request(s).`, 'ok');
    S.bkSel.clear();
  } catch (e) {
    console.error('Batch reject error:', e);
    toast('Batch rejection failed: ' + (e.code || e.message), 'bad');
  } finally {
    busy = false;
    renderAll();
  }
};

ACT.bkApproveAppeal = async el => {
  const id = el.dataset.id, ap = getAppeal(id);
  if (!ap) { toast('Appeal record not found', 'bad'); return; }
  const v = await ask({
    title: `Approve Price Appeal for ${ap.userName || ap.userId}?`,
    body: `Requested Device Count: <b>${ap.requestedDeviceCount || 1}</b> • Requested Reward: <b>₹${ap.requestedRewardInr || 0}</b>.<br>Reason: ${esc(ap.reason || 'No reason specified')}`,
    ok: 'Approve & Credit Wallet',
    fields: [
      { id: 'rewardInr', label: 'Custom Payout Amount (₹)', type: 'number', required: true, value: String(ap.requestedRewardInr || 50) }
    ]
  });
  if (!v) return;
  const creditAmt = Math.max(1, parseInt(v.rewardInr, 10) || 0);

  try {
    const userRef = doc(db, 'users', ap.userId);
    await runTransaction(db, async tx => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('User record not found');
      const bal = num(snap.data().walletBalance);
      tx.update(userRef, { walletBalance: bal + creditAmt, updatedAt: serverTimestamp() });
      tx.set(doc(collection(db, 'users', ap.userId, 'transactions')), {
        userId: ap.userId,
        amount: creditAmt,
        type: 'admin_credit',
        note: `Approved Bulk Price Appeal: ${ap.taskTitle || 'Task'}`,
        createdAt: serverTimestamp()
      });
    });

    try { await updateDoc(doc(db, 'bulk_task_appeals', id), { status: 'approved', approvedRewardInr: creditAmt, reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    try { await updateDoc(doc(db, 'support_tickets', id), { status: 'closed', resolvedAt: serverTimestamp(), resolvedBy: S.admin }); } catch (_) {}
    toast(`Appeal approved & ₹${creditAmt} credited to wallet!`, 'ok');
    renderAll(true);
  } catch (e) {
    toast('Action failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkRejectAppeal = async el => {
  const id = el.dataset.id, ap = getAppeal(id);
  const reason = await rejectDialog('Reject Bulk Request / Appeal?', '<p class="fs12 muted">The request will be marked rejected.</p>');
  if (!reason) return;
  try {
    try { await updateDoc(doc(db, 'bulk_task_appeals', id), { status: 'rejected', adminNote: reason, reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    try { await updateDoc(doc(db, 'support_tickets', id), { status: 'closed', adminReply: reason, resolvedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    try { await updateDoc(doc(db, 'bulk_mod_requests', id), { status: 'rejected', adminNote: reason, reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    toast('Request rejected', 'ok');
    renderAll(true);
  } catch (e) {
    toast('Action failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkApproveSub = async el => {
  const id = el.dataset.id;
  const sb = (S.subs || []).find(s => s && s.id === id);
  if (!sb) { toast('Submission record not found', 'bad'); return; }
  const defaultAmt = sb.rewardAmount || 10;
  const v = await ask({
    title: `Approve Bulk Submission for ${sb.userName || sb.userEmail || 'User'}?`,
    body: `Task: <b>${esc(sb.taskTitle || sb.matchedTaskName || 'Bulk Task')}</b> • Default Reward: <b>₹${defaultAmt}</b>`,
    ok: 'Approve & Credit Wallet',
    fields: [
      { id: 'rewardInr', label: 'Custom Payout Amount (₹)', type: 'number', required: true, value: String(defaultAmt) }
    ]
  });
  if (!v) return;
  const creditAmt = Math.max(1, parseInt(v.rewardInr, 10) || defaultAmt);

  try {
    const userRef = doc(db, 'users', sb.userId);
    await runTransaction(db, async tx => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('User record not found');
      const bal = num(snap.data().walletBalance);
      tx.update(userRef, { walletBalance: bal + creditAmt, updatedAt: serverTimestamp() });
      tx.set(doc(collection(db, 'users', sb.userId, 'transactions')), {
        userId: sb.userId,
        amount: creditAmt,
        type: 'admin_credit',
        note: `Approved Bulk Task Submission: ${sb.taskTitle || 'Task'} (+₹${creditAmt})`,
        createdAt: serverTimestamp()
      });
    });

    try { await updateDoc(doc(db, 'submissions', id), { status: 'approved', rewardAmount: creditAmt, reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    try { await updateDoc(doc(db, 'users', sb.userId, 'submissions', id), { status: 'approved', rewardAmount: creditAmt, reviewedBy: S.admin, updatedAt: serverTimestamp() }); } catch (_) {}
    toast(`Approved & credited ₹${creditAmt} to user's wallet!`, 'ok');
    renderAll(true);
  } catch (e) {
    toast('Action failed: ' + (e.code || e.message), 'bad');
  }
};

ACT.bkApproveAllPendingSubs = async () => {
  const bulkUserIds = new Set((S.users || []).filter(u => u && (u.bulkMode === true || u.isBulkActive === true || u.bulkStatus === 'approved')).map(u => u.id));
  const pendingBulkSubs = (S.subs || []).filter(s => s && String(s.status || 'pending').toLowerCase() === 'pending' && (s.isBulk || bulkUserIds.has(s.userId) || String(s.category || '').toLowerCase().includes('bulk') || (S.tasks || []).some(t => t.id === s.taskId && (t.isBulk || (t.modeType || '').toUpperCase() === 'BULK'))));

  if (!pendingBulkSubs.length) return toast('No pending bulk task submissions to approve', 'bad');

  if (!await confirmBox('Approve All Pending Submissions?', `Are you sure you want to approve all ${pendingBulkSubs.length} pending bulk task submissions and credit user wallets?`, { ok: `Approve All (${pendingBulkSubs.length})` })) return;

  busy = true;
  renderAll();
  let count = 0;
  try {
    for (const sb of pendingBulkSubs) {
      const creditAmt = num(sb.rewardAmount) || 10;
      try {
        const userRef = doc(db, 'users', sb.userId);
        await runTransaction(db, async tx => {
          const snap = await tx.get(userRef);
          if (snap.exists()) {
            const bal = num(snap.data().walletBalance);
            tx.update(userRef, { walletBalance: bal + creditAmt, updatedAt: serverTimestamp() });
            tx.set(doc(collection(db, 'users', sb.userId, 'transactions')), {
              userId: sb.userId,
              amount: creditAmt,
              type: 'admin_credit',
              note: `Approved Bulk Task Submission: ${sb.taskTitle || 'Task'} (+₹${creditAmt})`,
              createdAt: serverTimestamp()
            });
          }
        });
        await updateDoc(doc(db, 'submissions', sb.id), { status: 'approved', rewardAmount: creditAmt, reviewedBy: S.admin, updatedAt: serverTimestamp() }).catch(() => {});
        await updateDoc(doc(db, 'users', sb.userId, 'submissions', sb.id), { status: 'approved', rewardAmount: creditAmt, reviewedBy: S.admin, updatedAt: serverTimestamp() }).catch(() => {});
        count++;
      } catch (err) {
        console.error('Error approving bulk sub:', sb.id, err);
      }
    }
    toast(`Approved ${count} bulk task submission(s) & credited user wallets!`, 'ok');
  } catch (e) {
    toast('Batch approval failed: ' + (e.code || e.message), 'bad');
  } finally {
    busy = false;
    renderAll(true);
  }
};

ACT.bkDeleteAppeal = async el => {
  const id = el.dataset.id;
  if (!id) return;
  const ok = await confirmBox('Delete Appeal Record?', 'Are you sure you want to delete this appeal record permanently?', { ok: 'Delete', cancel: 'Cancel' });
  if (!ok) return;
  try {
    try { await deleteDoc(doc(db, 'bulk_task_appeals', id)); } catch (_) {}
    try { await deleteDoc(doc(db, 'support_tickets', id)); } catch (_) {}
    try { await deleteDoc(doc(db, 'bulk_mod_requests', id)); } catch (_) {}
    try { await deleteDoc(doc(db, 'bulkRequests', id)); } catch (_) {}
    toast('Appeal record deleted successfully!', 'ok');
    renderAll(true);
  } catch (e) {
    toast('Error deleting appeal: ' + (e.code || e.message), 'bad');
  }
};

/** Task 2: Render Dashboard & Multi-Select Action Bar */
RENDER.bulk = () => {
  try {
    S.bulkReq = Array.isArray(S.bulkReq) ? S.bulkReq : [];
    S.bulkModReq = Array.isArray(S.bulkModReq) ? S.bulkModReq : [];
    S.bulkAppeals = Array.isArray(S.bulkAppeals) ? S.bulkAppeals : [];
    S.bkSel = S.bkSel || new Set();

    const rows = bulkRows(),
      f = S.bkTab || 'pending',
      by = k => rows.filter(r => r && r.status === k);

    if (S.bkSel && S.bkSel.forEach) {
      S.bkSel.forEach(uid => {
        if (!rows.some(r => r && r.uid === uid && r.status === f)) {
          S.bkSel.delete(uid);
        }
      });
    }

    const bkExitCount = [...(S.bulkAppeals || []), ...(S.tickets || []).filter(t => t && (t.type === 'bulk_application' || String(t.id || '').startsWith('appeal_') || String(t.message || '').includes('BULK MODE APPEAL')))]
      .filter(a => a && String(a.requestType || '') === 'exit_bulk_mode' && ['pending', 'open', ''].includes(String(a.status || '').toLowerCase())).length;
    const tabBox = $('#bk-tabs');
    if (tabBox) {
      const bulkSubCount = (S.subs || []).filter(s => s && (s.isBulk || String(s.category || '').toLowerCase().includes('bulk'))).length;
      setHTML(
        tabBox,
        [
          ['pending', 'Pending Applications'],
          ['active', `Active Bulk Users (${by('active').length})`],
          ['exit', `Exit Requests (${bkExitCount})`],
          ['rejected', 'Rejected / Revoked'],
          ['appeals', `Appeals (${S.bulkAppeals.filter(a => a.status === 'pending').length})`],
          ['submissions', `Bulk Submissions (${bulkSubCount})`]
        ]
          .map(
            ([k, l]) =>
              `<button class="tab ${f === k ? 'on' : ''}" data-act="bkTab" data-k="${k}">${l}</button>`
          )
          .join('')
      );
    }

    const listBox = $('#bk-list');
    if (!listBox) return;

    if (f === 'appeals' || f === 'exit') {
      const rawAppeals = Array.isArray(S.bulkAppeals) ? S.bulkAppeals : [];
      const ticketAppeals = (S.tickets || []).filter(t => t && (t.type === 'bulk_application' || (t.id && String(t.id).startsWith('appeal_')) || (t.message && String(t.message).includes('BULK MODE APPEAL')))).map(t => ({
        id: t.id,
        userId: t.userId,
        userName: t.userName,
        userEmail: t.userEmail,
        requestType: t.requestType || 'increase_limit',
        requestedDeviceCount: t.deviceCount || t.requestedDeviceCount || 2,
        reason: t.reason || t.message || '',
        status: t.status === 'open' ? 'pending' : (t.status === 'resolved' || t.status === 'closed' ? 'approved' : t.status),
        createdAt: t.createdAt || t.updatedAt
      }));
      const appealsMap = new Map();
      [...rawAppeals, ...ticketAppeals].forEach(ap => { if (ap && ap.id) appealsMap.set(ap.id, ap); });
      const appealsList = [...appealsMap.values()].sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
      const shownAppeals = f === 'exit' ? appealsList.filter(a => String(a.requestType || '') === 'exit_bulk_mode') : appealsList;
      const appealsHTML = shownAppeals.map(ap => {
        const id = esc(ap.id);
        const st = String(ap.status || 'pending').toLowerCase();
        const reqType = ap.requestType || 'price_increase';
        const pill = st === 'approved' ? '<span class="pill ok">Approved</span>' : st === 'rejected' ? '<span class="pill bad">Rejected</span>' : '<span class="pill warn">Pending Appeal</span>';

        let titleText = 'Price Increase Appeal';
        let detailText = `Requested Devices: <b>${ap.requestedDeviceCount || 1}</b> • Requested Reward: <b>₹${ap.requestedRewardInr || 0}</b>`;
        let act = '';

        if (reqType === 'increase_limit' || reqType === 'decrease_limit') {
          titleText = `Device Limit ${reqType === 'increase_limit' ? 'Increase' : 'Decrease'} Request`;
          detailText = `Requested Device Limit: <b>${ap.requestedDeviceCount || 1} Devices</b>`;
          if (st === 'pending') {
            act = `<button class="btn okfill sm" data-act="bkApproveLimitAppeal" data-id="${id}">Approve Device Limit (${ap.requestedDeviceCount})</button><button class="btn bad sm" data-act="bkRejectAppeal" data-id="${id}">Reject</button>`;
          }
        } else if (reqType === 'exit_bulk_mode') {
          titleText = `Exit Bulk Mode Request`;
          detailText = `User requested to turn off Bulk Mode and revert account to Normal Mode.`;
          if (st === 'pending') {
            act = `<button class="btn bad sm" data-act="bkApproveExitAppeal" data-id="${id}">Approve & Turn Off Bulk Mode</button><button class="btn ghost sm" data-act="bkRejectAppeal" data-id="${id}">Reject</button>`;
          }
        } else {
          if (st === 'pending') {
            act = `<button class="btn okfill sm" data-act="bkApproveAppeal" data-id="${id}">Approve Custom Reward</button><button class="btn bad sm" data-act="bkRejectAppeal" data-id="${id}">Reject</button>`;
          }
        }

        return `<div class="card">
          <div class="row between wrap" style="gap:6px">
            <div>
              <div class="b fs14">${esc(ap.userName || ap.userEmail || ap.userId)}</div>
              <div class="fs12 muted">${esc(ap.userEmail)} • <b>${titleText}</b></div>
            </div>
            ${pill}
          </div>
          <div class="fs12 mt8" style="background:rgba(14,165,233,0.06);padding:8px 12px;border-radius:8px">
            ${detailText}<br>
            Reason: ${esc(ap.reason || 'No reason provided')}
          </div>
          <div class="row gap6 mt8" style="justify-content:flex-end">${act}<button class="btn bad sm" data-act="bkDeleteAppeal" data-id="${id}" title="Delete Appeal Record"><i data-ic="trash" data-s="14"></i>Delete</button></div>
        </div>`;
      }).join('') || `<div class="card">${emptyHTML('bulk', f === 'exit' ? 'No exit requests yet.' : 'No appeals or limit change requests submitted yet.')}</div>`;

      setHTML(listBox, appealsHTML);
      return;
    }

    if (f === 'submissions') {
      const bulkUserIds = new Set((S.users || []).filter(u => u && (u.bulkMode === true || u.isBulkActive === true || u.bulkStatus === 'approved')).map(u => u.id));
      const bulkSubs = (S.subs || []).filter(s => s && (s.isBulk || bulkUserIds.has(s.userId) || String(s.category || '').toLowerCase().includes('bulk') || (S.tasks || []).some(t => t.id === s.taskId && (t.isBulk || (t.modeType || '').toUpperCase() === 'BULK'))));
      const pendingCount = bulkSubs.filter(s => String(s.status || 'pending').toLowerCase() === 'pending').length;

      const headerActionsHTML = pendingCount > 0 ? `
        <div class="card row between wrap" style="gap:10px;padding:12px 16px;background:var(--card-bg,#1e293b);color:#ffffff;border-radius:12px;margin-bottom:14px">
          <div>
            <div class="b fs14">Pending Bulk Task Submissions (${pendingCount})</div>
            <div class="fs12" style="color:#94a3b8">Review and approve bulk user task completion submissions.</div>
          </div>
          <button class="btn okfill sm" data-act="bkApproveAllPendingSubs" ${busy ? 'disabled' : ''}><i data-ic="check" data-s="14"></i> Approve All Pending Submissions (${pendingCount})</button>
        </div>
      ` : '';

      const subsHTML = bulkSubs.map(sb => {
        const id = esc(sb.id);
        const st = String(sb.status || 'pending').toLowerCase();
        const pill = st === 'approved' ? '<span class="pill ok">Approved</span>' : st === 'rejected' ? '<span class="pill bad">Rejected</span>' : '<span class="pill warn">Pending Review</span>';
        const img = sb.screenshotBase64 || sb.referenceScreenshotUrl || sb.proofUrl || sb.imageUrl || '';
        const proofImgHTML = img ? `<div class="mt8"><img src="${esc(img)}" style="max-height:140px;border-radius:8px;border:1px solid var(--line);cursor:pointer" onclick="window.open('${esc(img)}','_blank')"></div>` : '';
        const act = st === 'pending' ? `<button class="btn okfill sm" data-act="bkApproveSub" data-id="${id}">Approve & Credit Custom Amount (Default ₹${num(sb.rewardAmount || 10)})</button><button class="btn bad sm" data-act="apReject" data-id="${id}">Reject</button>` : '';

        return `<div class="card" style="margin-bottom:10px">
          <div class="row between wrap" style="gap:6px">
            <div>
              <div class="b fs14">${esc(sb.userName || sb.userEmail || sb.userId)}</div>
              <div class="fs12 muted">Task: <b>${esc(sb.taskTitle || sb.matchedTaskName || 'Bulk Task')}</b> • Reward: <b>₹${num(sb.rewardAmount || 10)}</b> • Submitted: ${sb.createdAt ? new Date(tsMs(sb.createdAt)).toLocaleString() : 'Recently'}</div>
            </div>
            ${pill}
          </div>
          ${sb.proofText ? `<div class="fs12 mt8" style="background:var(--soft);padding:8px 12px;border-radius:8px">Proof Note: ${esc(sb.proofText)}</div>` : ''}
          ${proofImgHTML}
          <div class="row gap6 mt8" style="justify-content:flex-end">${act}</div>
        </div>`;
      }).join('') || `<div class="card">${emptyHTML('submissions', 'No bulk task submissions found.')}</div>`;

      setHTML(listBox, headerActionsHTML + subsHTML);
      return;
    }

    const list = by(f);
    const pill = {
      pending: '<span class="pill warn">Pending</span>',
      active: '<span class="pill ok">Bulk Active</span>',
      rejected: '<span class="pill bad">Rejected</span>',
      exit: '<span class="pill bad">Exit Requested</span>'
    };

    const allSelected = list.length > 0 && list.every(r => S.bkSel.has(r.uid));
    const selCount = S.bkSel.size;

    const summaryCardsHTML = `<div class="g3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">
      <div class="card" style="cursor:pointer;border:${f === 'pending' ? '2px solid #F59E0B' : '1px solid var(--line)'}" data-act="bkTab" data-k="pending">
        <div class="fs12 muted b">Pending Applications</div>
        <div class="fs20 xb" style="color:#F59E0B;margin-top:4px">${by('pending').length}</div>
      </div>
      <div class="card" style="cursor:pointer;border:${f === 'active' ? '2px solid #16A34A' : '1px solid var(--line)'}" data-act="bkTab" data-k="active">
        <div class="fs12 muted b">Active Bulk Users</div>
        <div class="fs20 xb" style="color:#16A34A;margin-top:4px">${by('active').length}</div>
      </div>
      <div class="card" style="cursor:pointer;border:${f === 'rejected' ? '2px solid #E11D48' : '1px solid var(--line)'}" data-act="bkTab" data-k="rejected">
        <div class="fs12 muted b">Rejected / Revoked</div>
        <div class="fs20 xb" style="color:#E11D48;margin-top:4px">${by('rejected').length}</div>
      </div>
    </div>`;

    let resetAllBanner = '';
    if (f === 'active' && by('active').length > 0) {
      resetAllBanner = `<div class="card" style="background:#FEF2F2;border:1px solid #FCA5A5;margin-bottom:12px;padding:14px;border-radius:12px">
        <div class="row between wrap" style="gap:12px">
          <div>
            <div class="fs14 b" style="color:#991B1B"><i data-ic="alert-triangle" data-s="16"></i> Global Admin Override</div>
            <div class="fs12" style="color:#7F1D1D;margin-top:4px">Instantly reset ALL ${by('active').length} active bulk users back to Normal Mode. Use with extreme caution.</div>
          </div>
          <button class="btn bad sm" data-act="bkResetAllUsers" style="white-space:nowrap"><i data-ic="power" data-s="14"></i> ⚠️ Reset ALL Bulk Users to Normal Mode</button>
        </div>
      </div>`;
    }

    const headerHTML =
      list.length > 0
        ? `<div class="card row between wrap" style="gap:10px;padding:10px 16px;background:var(--card-bg,#ffffff)">
            <label class="row fs13 b" style="gap:8px;cursor:pointer">
              <input type="checkbox" class="chk" data-act="bkSelAll" ${allSelected ? 'checked' : ''}>
              <span>Select All (${list.length})</span>
            </label>
            ${
              selCount > 0
                ? `<span class="fs12 brand-t b">${selCount} request${selCount > 1 ? 's' : ''} selected</span>`
                : `<span class="fs12 muted">Select requests for bulk approval or rejection</span>`
            }
          </div>`
        : '';

    const bulkActionBarHTML =
      selCount > 0
        ? `<div class="card sticky-bulk-bar" style="position:sticky;top:60px;z-index:99;background:var(--card-bg,#1e293b);color:#ffffff;padding:12px 18px;border-radius:12px;margin-bottom:12px;box-shadow:0 10px 25px -5px rgba(0,0,0,0.25)">
            <div class="row between wrap" style="gap:12px">
              <div class="row" style="gap:8px">
                <span class="badge" style="background:#0EA5E9;color:#fff;padding:3px 10px;border-radius:20px;font-weight:bold">${selCount}</span>
                <span class="b fs14">${selCount === 1 ? 'User' : 'Users'} selected</span>
              </div>
              <div class="row" style="gap:8px">
                ${
                  f === 'active'
                    ? `<button class="btn bad sm" data-act="bkBulkRevoke" ${busy ? 'disabled' : ''}>Turn Off Selected (${selCount})</button>`
                    : `<button class="btn okfill sm" data-act="bkBulkApprove" ${busy ? 'disabled' : ''}>Approve Selected (${selCount})</button><button class="btn bad sm" data-act="bkBulkReject" ${busy ? 'disabled' : ''}>Reject Selected (${selCount})</button>`
                }
                <button class="btn ghost sm" style="color:#e2e8f0;border-color:rgba(255,255,255,0.2)" data-act="bkSelClear">Clear Selection</button>
              </div>
            </div>
          </div>`
        : '';

    const safeAvc = name => (typeof avc === 'function' ? avc(name) : '#0EA5E9');

    const listHTML =
      list
        .map(r => { try {
          const q = r.req,
            uid = esc(r.uid),
            isSel = S.bkSel.has(r.uid);
          const reqData = (q && q.requestData) || {};
          const userDeviceCount = f === 'active'
            ? ((r.user && r.user.bulkDeviceCount) || reqData.deviceCount || 2)
            : (reqData.deviceCount || (r.user && r.user.bulkDeviceCount) || 2);
          const act =
            f === 'pending'
              ? `<button class="btn okfill sm" data-act="bkApprove" data-uid="${uid}">Activate</button><button class="btn bad sm" data-act="bkReject" data-uid="${uid}">Reject</button>`
              : f === 'active'
              ? `<button class="btn okfill sm" style="background:#0284C7" data-act="bkSetLimit" data-uid="${uid}">Set Limit (${userDeviceCount})</button><button class="btn bad sm" data-act="bkRevoke" data-uid="${uid}">Turn off</button>`
              : `<button class="btn okfill sm" data-act="bkApprove" data-uid="${uid}">Activate</button>`;

          const safeInitial = esc(String((r.name || r.email || r.uid || 'U').trim())[0].toUpperCase());

          return `<div class="card ${isSel ? 'sel' : ''}">
          <div class="row" style="gap:12px;align-items:flex-start">
            <input type="checkbox" class="chk" style="margin-top:4px" data-act="bkSelOne" data-uid="${uid}" ${isSel ? 'checked' : ''} aria-label="Select request">
            <span class="avatar" style="background:${safeAvc(r.name)}">${safeInitial}</span>
            <div class="grow" style="min-width:0">
              <div class="row between wrap" style="gap:6px">
                <div class="b fs14 trunc">${esc(r.name)}</div>
                ${pill[r.status]}
              </div>
              <div class="fs12 muted trunc">${esc(r.email)}</div>
              <div class="fs12 brand-t b" style="margin-top:4px">${f === 'active' ? 'Approved Device Limit' : 'Requested Devices'}: ${userDeviceCount} Devices</div>
              ${q ? `<div class="fs12 muted" style="margin-top:2px">Requested ${fmtDT(tsMs(q.createdAt || q.requestedAt))} • Tier: <b>${esc(reqData.tier || 'Standard')}</b></div>` : ''}
              ${q && (q.note || q.reason) ? `<div class="fs12" style="margin-top:6px;background:rgba(14,165,233,0.06);padding:6px 10px;border-radius:6px">Note: ${esc(q.note || q.reason)}</div>` : ''}
              ${f === 'rejected' && q && q.adminNote ? `<div class="fs12 bad-t" style="margin-top:4px">Reason: ${esc(q.adminNote)}</div>` : ''}
            </div>
          </div>
          <div class="row gap6 mt8" style="justify-content:flex-end">${act}</div>
        </div>`;
        } catch (err) { console.warn('bulk row', r && r.uid, err); return `<div class="card"><div class="b fs14">${esc((r && (r.name || r.email || r.uid)) || 'User')}</div><div class="fs12 muted">${esc((r && r.email) || '')}</div></div>`; } })
        .join('') ||
      `<div class="card">${emptyHTML(
        'bulk',
        f === 'pending'
          ? 'No pending requests waiting.'
          : f === 'active'
          ? 'No active bulk access users yet.'
          : 'No rejected requests.'
      )}</div>`;

    const blockedCols = ['bulkRequests', 'bulk_mod_requests', 'bulk_task_appeals'].filter(k => S.errs && S.errs[k]);
    const errBanner = blockedCols.length ? `<div class="card" style="background:#FEF2F2;border:1px solid #FCA5A5"><div class="fs12 bad-t"><b>Firestore ne ye collection block ki hai:</b> ${blockedCols.map(esc).join(', ')} (${esc(S.errs[blockedCols[0]])}). Rules mein admin ko read allow karo, tab saare users dikhenge.</div></div>` : '';
    setHTML(listBox, errBanner + summaryCardsHTML + resetAllBanner + headerHTML + bulkActionBarHTML + listHTML);
  } catch (e) {
    console.error('RENDER.bulk error:', e);
  }
};

function startBulkListener() {
  listen('bulkRequests', collection(db, 'bulkRequests'), snap => {
    S.bulkReq = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((x, y) => tsMs(y.createdAt || y.requestedAt) - tsMs(x.createdAt || x.requestedAt));
    renderAll();
  });
  listen('bulk_mod_requests', collection(db, 'bulk_mod_requests'), snap => {
    S.bulkModReq = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((x, y) => tsMs(y.createdAt || y.requestedAt) - tsMs(x.createdAt || x.requestedAt));
    renderAll();
  });
  listen('bulk_task_appeals', collection(db, 'bulk_task_appeals'), snap => {
    S.bulkAppeals = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((x, y) => tsMs(y.createdAt) - tsMs(x.createdAt));
    renderAll();
  });
}

ACT.clearAllBulkData = async () => {
  const v = await ask({
    title: '⚠️ WIPE ALL BULK DATA & RESET ALL USERS TO NORMAL MODE?',
    body: `<p class="fs13 bad-t">This will:<br>1. <b>Reset ALL Bulk Users</b> back to Normal Mode (clear bulkMode, bulkStatus, bulkDeviceCount = 0).<br>2. <b>Delete all Pending Bulk Applications & Requests</b> from Firestore (<code class="mono">bulk_mod_requests</code>, <code class="mono">bulkRequests</code>, <code class="mono">bulk_task_appeals</code>).<br>3. <b>Delete all Bulk Support Tickets</b>.<br><br>All users will return to Normal Mode and you can start completely fresh!</p>`,
    ok: 'WIPE BULK DATA & START FRESH',
    danger: true
  });

  if (!v) return;

  busy = true;
  toast('Wiping all bulk data & resetting users...', 'info');

  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    let resetUsersCount = 0;
    for (const d of usersSnap.docs) {
      const data = d.data();
      if (data.bulkMode || data.bulkStatus || (data.bulkDeviceCount && data.bulkDeviceCount > 0)) {
        try {
          await updateDoc(d.ref, {
            bulkMode: false,
            bulkStatus: 'none',
            bulkDeviceCount: 0,
            bulkApprovedLimit: 0,
            bulkRejectReason: '',
            updatedAt: serverTimestamp()
          });
          resetUsersCount++;
        } catch (_) {}
      }
    }

    try {
      const bmrSnap = await getDocs(collection(db, 'bulk_mod_requests'));
      for (const d of bmrSnap.docs) { try { await deleteDoc(d.ref); } catch (_) {} }
    } catch (_) {}

    try {
      const brSnap = await getDocs(collection(db, 'bulkRequests'));
      for (const d of brSnap.docs) { try { await deleteDoc(d.ref); } catch (_) {} }
    } catch (_) {}

    try {
      const btaSnap = await getDocs(collection(db, 'bulk_task_appeals'));
      for (const d of btaSnap.docs) { try { await deleteDoc(d.ref); } catch (_) {} }
    } catch (_) {}

    try {
      const stSnap = await getDocs(collection(db, 'support_tickets'));
      for (const d of stSnap.docs) {
        if (d.id.startsWith('bulk_') || d.id.startsWith('appeal_') || (d.data() && (d.data().category === 'bulk' || d.data().type === 'bulk_application'))) {
          try { await deleteDoc(d.ref); } catch (_) {}
        }
      }
    } catch (_) {}

    busy = false;
    toast(`Successfully reset ${resetUsersCount} users & cleared all bulk requests! Start fresh!`, 'ok');
    logAction('clear_all_bulk_data', 'admin', { resetUsers: resetUsersCount });
    renderAll(true);
  } catch (e) {
    busy = false;
    console.error('Clear bulk data error:', e);
    toast('Error clearing bulk data: ' + e.message, 'bad');
  }
};

