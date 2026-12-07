'use strict';
/* Maintenance, settings, activity log, developer tools */

/* ============================================================
   MAINTENANCE
   ============================================================ */
RENDER.maintenance = () => {
  const md = maintDoc(), on = isMaintActive();
  setHTML($('#mt-pill'), on ? '<span class="pill bad">LOCKDOWN ACTIVE</span>' : '<span class="pill ok">LIVE (NORMAL)</span>');
  setHTML($('#mt-body'), `<div class="card flat" style="background:var(--soft)"><div class="b fs13">${esc(md.title || MAINT_TITLE)}</div><p class="fs13 ink2 mt4" style="line-height:1.55">${esc(md.message || MAINT_MSG)}</p><div class="fs11 muted mt8">Last updated ${fmtDT(tsMs(md.updatedAt))}</div></div>
    <div class="card flat mt12"><div class="row between wrap"><div><div class="b fs13">${ic('users', 15)} Testers <span class="pill info">${testerRows().length}</span></div><div class="fs12 muted">Testers see the normal app while maintenance is ON — use it to try new features. Everyone else sees maintenance.</div></div><button class="btn soft sm" data-act="mtAddTester">${ic('user-plus', 14)}Add tester</button></div>
      <div class="col mt8" style="gap:6px">${testerRows().map(r => `<div class="lrow"><span class="avatar" style="width:32px;height:32px;background:var(--peach);color:var(--brand-deep)">${esc((r.name || 'T')[0].toUpperCase())}</span><div class="grow" style="min-width:0"><div class="b fs13 trunc">${esc(r.name)}</div><div class="fs11 muted trunc">${esc(r.email)} · <span class="mono">${esc(r.id)}</span></div></div><button class="btn ghost xs" data-act="mtDelTester" data-id="${esc(r.id)}" aria-label="Remove tester">${ic('trash', 13)}</button></div>`).join('') || '<div class="fs12 muted">No testers yet.</div>'}</div></div>`);
};
/* testers are stored on the maintenance document: the user app lets these users in (see user-app/user-timer-and-maintenance.js) */
function testerRows() {
  const md = maintDoc(), rawList = [...(md.testerUserIds || []), ...(md.testerEmails || [])];
  const byKey = new Map();
  rawList.forEach(rawId => {
    if (!rawId) return;
    const u = userInfo(rawId);
    if (!u) {
      const core = String(rawId).trim().toLowerCase().replace(/^(user_|uid_)+/i, '');
      const isGhostStub = (S.usersRaw || []).some(g => String(g.id || '').trim().toLowerCase().replace(/^(user_|uid_)+/i, '') === core && isGhostUser(g));
      if (isGhostStub) return;
    }
    const id = u ? u.id : canon(rawId);
    const email = (u && (extractUserEmail(u) || u.email)) || (String(rawId).includes('@') ? String(rawId).trim().toLowerCase() : '');
    const emKey = email ? (typeof normEmail === 'function' ? normEmail(email) : email.toLowerCase()) : '';
    const coreKey = String(id).trim().toLowerCase().replace(/^(user_|uid_)+/i, '');
    const key = (emKey ? 'e:' + emKey : '') || ('id:' + coreKey);
    if (!byKey.has(key)) {
      byKey.set(key, {
        id,
        name: (u && (u.fullName || u.name || u.displayName || email)) || email || id,
        email,
        rawIds: new Set([rawId, id])
      });
    } else {
      byKey.get(key).rawIds.add(rawId);
    }
  });
  return [...byKey.values()];
}
ACT.mtAddTester = async () => {
  const v = await ask({ title: 'Add tester', body: 'Type the user’s e-mail or user ID. This user can use the app normally during maintenance.', ok: 'Add', fields: [{ id: 'q', label: 'E-mail or user ID', required: true, placeholder: 'name@gmail.com' }] });
  if (!v) return; const q = v.q.trim().toLowerCase(), em = normEmail(q);
  const u = S.users.find(x => String(x.id).toLowerCase() === q || String(x.userId || '').toLowerCase() === q || (em && userEmailKey(x) === em));
  if (!u) return toast('No user found with that e-mail / ID', 'bad');
  const ids = idsOfUser(u.id);
  await setDoc(doc(db, 'broadcasts', 'system_maintenance_banner'), { testerUserIds: arrayUnion(...ids), testerEmails: arrayUnion(...[u.email].filter(Boolean).map(e => String(e).toLowerCase())), updatedAt: serverTimestamp() }, { merge: true });
  logAction('maintenance_tester_add', u.id, { name: u.fullName || '' }); toast('Tester added', 'ok');
};
ACT.mtDelTester = async el => {
  const targetId = el.dataset.id;
  const row = testerRows().find(r => r.id === targetId);
  const u = userInfo(targetId);
  const ids = [...new Set([
    targetId,
    ...(row && row.rawIds ? [...row.rawIds] : []),
    ...(u ? idsOfUser(u.id) : [])
  ])].filter(Boolean);
  const email = (u && (extractUserEmail(u) || u.email)) || (row && row.email) || '';
  const mails = email ? [String(email).toLowerCase()] : [];
  await setDoc(doc(db, 'broadcasts', 'system_maintenance_banner'), { testerUserIds: arrayRemove(...ids), ...(mails.length ? { testerEmails: arrayRemove(...mails) } : {}), updatedAt: serverTimestamp() }, { merge: true });
  logAction('maintenance_tester_remove', targetId); toast('Tester removed', 'ok');
};
async function saveMaintenance(active, title, message) {
  await setDoc(doc(db, 'broadcasts', 'system_maintenance_banner'), { active, title, message, type: 'alert', targetUserId: 'all', updatedAt: serverTimestamp(), createdAt: serverTimestamp() }, { merge: true });
}
ACT.maintToggle = async () => {
  const on = isMaintActive(), md = maintDoc();
  if (!await confirmBox(on ? 'Turn maintenance OFF?' : 'Turn maintenance ON?', on ? 'The user app returns to normal and actions are unlocked.' : 'The user app will show a maintenance banner and actions will be locked.', { ok: on ? 'Turn OFF' : 'Turn ON', danger: !on })) return;
  await saveMaintenance(!on, md.title || MAINT_TITLE, md.message || MAINT_MSG);
  logAction('maintenance_toggle', 'system_maintenance_banner', { before: on, after: !on }); toast(!on ? 'Maintenance ENABLED' : 'Maintenance DISABLED', 'ok');
};
ACT.maintEdit = async () => {
  const md = maintDoc();
  const v = await ask({ title: 'Update maintenance message', ok: 'Save message', fields: [{ id: 'title', label: 'Title', value: md.title || MAINT_TITLE, required: true }, { id: 'msg', label: 'Message shown in user app', type: 'textarea', value: md.message || MAINT_MSG, required: true }] });
  if (!v) return; await saveMaintenance(isMaintActive(), v.title, v.msg); logAction('maintenance_message', 'system_maintenance_banner', { title: v.title }); toast('Message updated', 'ok');
};

/* ============================================================
   SETTINGS
   ============================================================ */
RENDER.settings = () => {
  renderThemeCard();
  const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  setHTML($('#st-session'), kv([['Signed in as', esc(S.admin)], ['Access', 'Authorized admin (email whitelist)'], ['Browser time', esc(Intl.DateTimeFormat().resolvedOptions().timeZone)]]) + `<div class="row wrap mt16"><button class="btn bad sm" data-act="logout">${ic('logout', 14)}Log out</button></div><div class="fs12 muted mt12">Authorized emails:</div><div class="col mt4" style="gap:4px">${ALLOWED_ADMIN_EMAILS.map(e => `<span class="mono fs12">${esc(e)}</span>`).join('')}</div>`);
  setHTML($('#st-app'), kv([['Firebase project', esc(firebaseConfig.projectId)], ['Collections', 'users, tasks, offers, submissions, withdrawals, broadcasts, notifications, adminLogs, adminMeta'], ['Date handling', 'All dates use this device’s timezone'], ['Panel', 'TASK GULLAK Admin v2']]));
  setHTML($('#st-sec'), [['Admin login uses a master password stored in this page’s source (anyone who views the source can read it)', 0], ['Sensitive actions need confirmation (reject, delete, block, payout)', 1], ['Audit log for approvals, payouts, wallet, maintenance, notifications', 1], ['Approve credits the task’s own reward, verified inside the transaction', 1], ['Bank account numbers masked by default (reveal is logged)', 1], ['Firestore rules cannot restrict admin data while the master-password login is used (no Firebase session)', 0], ['Deploy the Cloud Functions for daily cleanup, push and screenshot storage', 0]].map(([t, ok]) => `<div class="note ${ok ? 'ok' : 'warn'}">${ic(ok ? 'check' : 'alert', 16)}<div>${t}</div></div>`).join(''));
};

/* ============================================================
   ACTIVITY LOGS
   ============================================================ */
const logMs = l => tsMs(l.createdAt) || num(l.createdMs);
const allLogs = () => { let loc = []; try { loc = JSON.parse(localStorage.getItem('tg_logs') || '[]'); } catch { } return [...S.logs, ...loc].sort((a, b) => logMs(b) - logMs(a)); };
function logsFiltered() {
  const f = S.lg, q = f.q.trim().toLowerCase();
  return allLogs().filter(l => (f.action === 'all' || l.action === f.action) && (!q || [l.adminEmail, l.action, l.target, JSON.stringify(l.details || {})].join(' ').toLowerCase().includes(q)));
}
RENDER.logs = () => {
  const acts = [...new Set(allLogs().map(l => l.action))].sort();
  syncSelect($('#lg-action'), '<option value="all">All actions</option>' + acts.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join(''), S.lg.action);
  setHTML($('#lg-note'), S.errs.adminLogs ? `<div class="note warn">${ic('alert', 16)}<div>Firestore rules are blocking adminLogs (${esc(S.errs.adminLogs)}) — logs are currently saved only in this browser. Allow the <span class="mono">adminLogs</span> collection in your Firestore rules.</div></div>` : '');
  const p = paginate(logsFiltered(), 'logs', 20, S.lg);
  setHTML($('#lg-list'), p.items.map(l => `<div class="trow cols-log fs12"><span data-l="Time">${fmtDT(logMs(l))}</span><span class="trunc" data-l="Admin">${esc(l.adminEmail || '')}</span><span data-l="Action"><span class="pill info">${esc(l.action)}</span></span><span class="mono trunc" data-l="Target">${esc(l.target || '—')}</span><span class="muted trunc mono" data-l="Details" title="${esc(JSON.stringify(l.details || {}))}">${esc(JSON.stringify(l.details || {}))}</span></div>`).join('') || emptyHTML('activity', 'No log entries yet.'));
  setHTML($('#lg-pager'), pagerHTML(p));
};
INP.lgQ = el => { S.lg.q = el.value; S.lg.page = 1; renderAll(); };
INP.lgAction = el => { S.lg.action = el.value; S.lg.page = 1; renderAll(); };
ACT.lgCsv = () => saveText(`audit_log_${Date.now()}.csv`, toCsv([['Time', 'Admin', 'Action', 'Target', 'Details'], ...logsFiltered().map(l => [fmtDT(logMs(l)), l.adminEmail, l.action, l.target, JSON.stringify(l.details || {})])]), 'text/csv');

/* ============================================================
   DEVELOPER TOOLS
   ============================================================ */
function diagText() {
  return [`Panel: TASK GULLAK Admin v2`, `Project: ${firebaseConfig.projectId}`, `Admin: ${S.admin}`, `Time: ${new Date().toISOString()}`,
  ...Object.keys({ users: 1, tasks: 1, submissions: 1, withdrawals: 1, broadcasts: 1, adminLogs: 1, adminMeta: 1 }).map(k => `${k}: ${S.live[k] ? 'live' : 'down'}${S.errs[k] ? ' (' + S.errs[k] + ')' : ''}`),
  `Users ${S.users.length} • Tasks ${S.tasks.length} • Submissions ${S.subs.length} • Withdrawals ${S.wds.length}`, `UA: ${navigator.userAgent}`].join('\n');
}
RENDER.devtools = () => {
  const names = { users: 'users', tasks: 'tasks', submissions: 'submissions', withdrawals: 'withdrawals', broadcasts: 'broadcasts', adminLogs: 'adminLogs', adminMeta: 'adminMeta' };
  const counts = { users: S.users.length, tasks: S.tasks.length, submissions: S.subs.length, withdrawals: S.wds.length, broadcasts: S.bcasts.length, adminLogs: S.logs.length, adminMeta: Object.keys(S.meta).length };
  setHTML($('#dv-conn'), Object.keys(names).map(k => `<div class="lrow"><span class="dot6" style="background:${S.live[k] ? '#22C55E' : S.errs[k] ? '#EF4444' : '#F59E0B'};width:10px;height:10px"></span><div class="grow"><div class="b fs13 mono">${k}</div>${S.errs[k] ? `<div class="fs11 bad-t">${esc(S.errs[k])}</div>` : ''}</div><span class="tag">${counts[k]} docs</span></div>`).join(''));
  $('#dv-diag').textContent = diagText();
};
ACT.dvCopy = () => copyText(diagText());
ACT.dvExport = el => {
  const k = el.dataset.k; let data = S[k];
  if (k === 'subs') data = S.subs.map(({ screenshotBase64, ...r }) => ({ ...r, hasScreenshot: !!screenshotBase64 }));
  saveText(`${k}_${Date.now()}.json`, JSON.stringify(data, (kk, v) => (v && typeof v === 'object' && typeof v.toMillis === 'function') ? new Date(v.toMillis()).toISOString() : v, 2), 'application/json');
  logAction('export_json', k);
};


/* ============================================================
   RESTORE  (deleted approvals stay here for 7 days + archived tasks)
   ============================================================ */
S.rs = S.rs || { tab: 'approvals', q: '', subs: [], tasks: [], at: 0, loading: false, err: '' };
async function purgeTrash() {
  if (!S.admin) return;
  try { const sn = await getDocs(query(collection(db, 'deletedApprovals'), where('expiresAtMs', '<', Date.now()))); for (const d of sn.docs) { try { await deleteDoc(d.ref); } catch (_) { } } } catch (_) { }
}
async function loadRestore() {
  S.rs.loading = true; S.rs.err = '';
  try {
    const a = await getDocs(collection(db, 'deletedApprovals'));
    const now = Date.now();
    S.rs.subs = a.docs.map(d => ({ ...d.data(), id: d.id })).filter(x => num(x.expiresAtMs) > now).sort((x, y) => num(y.deletedAtMs) - num(x.deletedAtMs));
  } catch (e) { S.rs.err = e.code || e.message || 'error'; }
  S.rs.loading = false; S.rs.at = Date.now(); renderAll();
}
const rsShot = s => { const u = shotOf(s); return /^(https?:|data:)/i.test(u) ? u : ''; };
RENDER.restore = force => {
  const r = S.rs;
  if (!r.loading && (!r.at || (force && Date.now() - r.at > 3000))) loadRestore();
  setHTML($('#rs-tabs'), `<span class="pill info">Approval Restore (${r.subs.length})</span> <span class="pill mute">Archive (${(S.subs || []).filter(x => x && x._gone && !r.subs.some(y => y.id === x.id)).length})</span>`);
  const box = $('#rs-list'), q = r.q.trim().toLowerCase();
  if (r.loading && !r.at) { setHTML(box, '<div class="card muted fs13">Loading…</div>'); return; }
  setHTML($('#rs-note'), r.err ? `<span class="bad-t">Load nahi hua: ${esc(r.err)}</span>` : 'Approvals se delete kiye hue records <b>7 din</b> tak yahan rehte hain. <b>Restore</b> dabane par screenshot aur saari detail ke saath wo Approvals mein wapas aa jate hain. 7 din baad apne aap hat jate hain. Wallet mein paisa add/minus nahi hota.');
  const items = r.subs.filter(s => !q || [s.userName, s.userEmail, s.taskTitle, s.proofText, s.id].join(' ').toLowerCase().includes(q));
  const groups = groupSubs(items);
  /* records whose original is gone from Firestore but whose archive copy (submissionArchive) is still there */
  const trashIds = new Set(r.subs.map(x => x.id));
  const goneItems = (S.subs || []).filter(s => s && s._gone && !trashIds.has(s.id) && (!q || [s.userName, s.userEmail, s.taskTitle, s.proofText, s.id].join(' ').toLowerCase().includes(q)));
  const goneGroups = groupSubs(goneItems);
  const goneHTML = goneItems.length ? `<div class="card"><div class="row between wrap" style="gap:10px"><div><div class="b fs14">Archive se wapas laao (${goneItems.length})</div><div class="fs12 muted">Ye records Approvals se hat chuke hain par unki archive copy bachi hai (text, user, task, reward, status; screenshot sirf agar link save tha). Wallet mein paisa add/minus nahi hota.</div></div><button class="btn primary sm" data-act="rsRestoreGoneAll">Restore all (${goneItems.length})</button></div></div>` + goneGroups.map(g => `<div class="card">
      <div class="row between" style="gap:10px"><div style="min-width:0"><div class="b fs15 trunc">${esc(g.title)}</div><div class="fs12 muted">${esc(g.day || '')} · ${g.items.length} record${g.items.length > 1 ? 's' : ''}</div></div><button class="btn primary sm" data-act="rsRestoreGoneGroup" data-key="${esc(g.key)}">Restore folder</button></div>
      <div style="margin-top:8px">${g.items.map(s => `<div class="row between" style="gap:8px;padding:8px 0;border-top:1px solid var(--line)"><div style="min-width:0"><div class="b fs13 trunc">${esc(s.userName || s.userEmail || 'User')} ${statusPill(['approved', 'rejected'].includes(subSt(s)) ? subSt(s) : 'pending')}</div><div class="fs11 muted trunc">${inr(s.rewardAmount)} · ${fmtDT(subMs(s))}</div></div><button class="btn ghost sm" data-act="rsRestoreGoneOne" data-id="${esc(s.id)}">Restore</button></div>`).join('')}</div></div>`).join('') : '';
  setHTML(box, goneHTML + (items.length ? `<div class="row" style="justify-content:flex-end"><button class="btn primary sm" data-act="rsRestoreAll">Restore all (${items.length})</button></div>` : '') +
    (groups.map(g => `<div class="card">
      <div class="row between" style="gap:10px"><div style="min-width:0"><div class="b fs15 trunc">${esc(g.title)}</div><div class="fs12 muted">${esc(g.day || '')} · ${g.items.length} record${g.items.length > 1 ? 's' : ''}</div></div>
      <button class="btn primary sm" data-act="rsRestoreGroup" data-key="${esc(g.key)}">Restore folder</button></div>
      <div style="margin-top:8px">${g.items.map(s => { const left = Math.max(1, Math.ceil((num(s.expiresAtMs) - Date.now()) / 864e5)), shot = rsShot(s); return `<div class="row between" style="gap:8px;padding:8px 0;border-top:1px solid var(--line)">
        <div class="row" style="gap:10px;min-width:0;align-items:center">${shot ? `<img src="${esc(shot)}" alt="" loading="lazy" style="width:40px;height:40px;object-fit:cover;border-radius:8px;flex:none">` : ''}<div style="min-width:0"><div class="b fs13 trunc">${esc(s.userName || s.userEmail || 'User')} ${statusPill(subSt(s))}</div><div class="fs11 muted trunc">${inr(s.rewardAmount)} · deleted ${fmtDT(s.deletedAtMs)} · ${left} din baaki</div></div></div>
        <button class="btn ghost sm" data-act="rsRestoreOne" data-id="${esc(s.id)}">Restore</button></div>`; }).join('')}</div></div>`).join('') || (goneHTML ? '' : `<div class="card">${emptyHTML('approve', 'Koi deleted approval nahi hai.')}</div>`)));
};
INP.rsQ = el => { S.rs.q = el.value; renderAll(); };
async function rsRestoreSubs(list) {
  if (!list.length) return 0; let n = 0, lastErr = ''; busy = true; renderAll();
  try {
    await pool(list, async d => {
      try {
        const { _gone, deletedAtMs, expiresAtMs, deletedBy, ...data } = d;
        if (_gone) { const ms = num(data.createdAtMs) || Date.now(); delete data.createdAt; delete data.updatedAt; data.createdAtMillis = ms; data.submittedAtMillis = ms; if (data.status === 'removed') data.status = 'pending'; }
        const ref = doc(db, 'submissions', d.id);
        let exists = false; try { exists = (await getDoc(ref)).exists(); } catch (_) { }
        if (!exists) await setDoc(ref, cleanForTrash(data));   // full record back: screenshot, user, task, reward, status, notes…
        try { await deleteDoc(doc(db, 'deletedApprovals', d.id)); } catch (_) { }
        S.rs.subs = S.rs.subs.filter(x => x.id !== d.id); n++;
      } catch (e) { lastErr = e.code || e.message || 'error'; console.warn('restore', d.id, lastErr); }
    }, 5);
  } finally { busy = false; }
  logAction('submissions_restore', 'approvals', { count: n });
  toast(n === list.length ? `${n} restored — screenshot aur detail ke saath Approvals mein wapas aa gaye` : `${n} of ${list.length} restored${lastErr ? ' (' + lastErr + ')' : ''}`, n ? 'ok' : 'bad'); renderAll(); return n;
}
const rsGone = () => (S.subs || []).filter(x => x && x._gone && !(S.rs.subs || []).some(y => y.id === x.id));
ACT.rsRestoreGoneOne = el => { const d = rsGone().find(x => x.id === el.dataset.id); if (d) rsRestoreSubs([d]); };
ACT.rsRestoreGoneGroup = el => { const g = groupSubs(rsGone()).find(x => x.key === el.dataset.key); if (g) rsRestoreSubs(g.items); };
ACT.rsRestoreGoneAll = async () => { const q = S.rs.q.trim().toLowerCase(), items = rsGone().filter(s => !q || [s.userName, s.userEmail, s.taskTitle, s.proofText, s.id].join(' ').toLowerCase().includes(q)); if (items.length && await confirmBox(`Restore ${items.length} record${items.length > 1 ? 's' : ''} from archive?`, 'Sab Approvals mein wapas aa jayenge (status wahi rahega jo archive mein tha).', { ok: 'Restore' })) rsRestoreSubs(items); };
ACT.rsRestoreOne = el => { const d = S.rs.subs.find(x => x.id === el.dataset.id); if (d) rsRestoreSubs([d]); };
ACT.rsRestoreGroup = el => { const g = groupSubs(S.rs.subs).find(x => x.key === el.dataset.key); if (g) rsRestoreSubs(g.items); };
ACT.rsRestoreAll = async () => { const q = S.rs.q.trim().toLowerCase(), items = S.rs.subs.filter(s => !q || [s.userName, s.userEmail, s.taskTitle, s.proofText, s.id].join(' ').toLowerCase().includes(q)); if (items.length && await confirmBox(`Restore ${items.length} record${items.length > 1 ? 's' : ''}?`, 'Sab Approvals mein wapas aa jayenge.', { ok: 'Restore' })) rsRestoreSubs(items); };

