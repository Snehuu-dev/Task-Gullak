'use strict';
/* Approvals: folders, bulk mode, approve / reject */

/* ============================================================
   APPROVALS
   ============================================================ */
const hashCache = new Map();
function imgHash(s) {
  const b = shotOf(s); if (!b) return null;
  const k = s.id + ':' + b.length; let h = hashCache.get(k); if (h) return h;
  let x = 2166136261; const stride = Math.max(1, Math.floor(b.length / 4000));
  for (let i = 0; i < b.length; i += stride) { x ^= b.charCodeAt(i); x = Math.imul(x, 16777619); }
  h = (x >>> 0).toString(36) + '-' + b.length; hashCache.set(k, h); return h;
}
let dupCache = { for: null, img: new Map(), ut: new Map() };
function dupFlags(s) {
  if (dupCache.for !== S.subs) {
    dupCache = { for: S.subs, img: new Map(), ut: new Map() };
    S.subs.forEach(x => { const h = imgHash(x); if (h) dupCache.img.set(h, (dupCache.img.get(h) || 0) + 1); const k = (x.userId || '') + '|' + (x.taskId || x.taskTitle || ''); if (x.userId) dupCache.ut.set(k, (dupCache.ut.get(k) || 0) + 1); });
  }
  const out = [], h = imgHash(s);
  if (h && dupCache.img.get(h) > 1) out.push('Same image used ×' + dupCache.img.get(h));
  const k = (s.userId || '') + '|' + (s.taskId || s.taskTitle || '');
  if (s.userId && dupCache.ut.get(k) > 1) out.push('Repeat from same user ×' + dupCache.ut.get(k));
  return out;
}
function apprBase(noQ) {
  const f = S.appr, now = Date.now(); let from = 0, to = Infinity;
  if (RANGE_MS[f.range]) from = now - RANGE_MS[f.range];
  else if (f.range === 'custom') { if (f.from) from = new Date(f.from + 'T00:00:00').getTime(); if (f.to) to = new Date(f.to + 'T23:59:59.999').getTime(); else if (f.from) to = new Date(f.from + 'T23:59:59.999').getTime(); }   // only From picked = that single date
  const q = noQ ? '' : f.q.trim().toLowerCase();
  return S.subs.filter(s => {
    const t = subMs(s) || now;
    if (f.range !== 'all' && (t < from || t > to)) return false;
    if (q && ![s.proofText, s.userId, s.id, s.userName, s.userEmail, s.taskTitle, s.taskId, s.adminNote].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
}
const apprList = () => { const b = apprBase(); return S.appr.status === 'all' ? b : b.filter(s => subSt(s) === S.appr.status); };
function groupSubs(list) {
  const g = {};
  list.forEach(s => { const k = subKey(s), ti = subTaskInfo(s); (g[k] = g[k] || { key: k, day: subDay(s), taskId: ti.id, title: ti.title, items: [] }).items.push(s); });
  return Object.values(g).sort((a, b) => (b.day < a.day ? -1 : b.day > a.day ? 1 : 0) || Math.max(...b.items.map(subMs)) - Math.max(...a.items.map(subMs)));
}
/* "Bulk" tag for every user who is in Bulk Management: active, pending or rejected (user's own status wins, then their request documents) */
let _bkTagCache = { u: null, a: null, b: null, m: new Map() };
function bkStatusOf(s) {
  const norm = v => { v = String(v || '').toLowerCase(); return (v === 'approved' || v === 'active') ? 'active' : (v === 'rejected' || v === 'revoked') ? 'rejected' : (v === 'pending' || v === 'requested' || v === 'open') ? 'pending' : ''; };
  const c = _bkTagCache;
  if (c.u !== S.users || c.a !== S.bulkReq || c.b !== S.bulkModReq) {
    const m = new Map();
    [...(S.bulkReq || []), ...(S.bulkModReq || [])].forEach(q => { const id = q && (q.userId || q.uid || q.user_id); if (id && !m.has(id)) m.set(id, norm(q.status) || 'pending'); });
    _bkTagCache = { u: S.users, a: S.bulkReq, b: S.bulkModReq, m };
  }
  const u = s && ((typeof userByAnyId === 'function' ? userByAnyId(s.userId) : null) || (S.users || []).find(x => x && x.id === s.userId));
  if (u) {
    const bs = (typeof bkState === 'function') ? bkState(u) : ''; if (bs) return bs;
    if (u.bulkMode === true || u.isBulkActive === true) return 'active';
    const us = norm(u.bulkStatus); if (us) return us;
  }
  return (s && _bkTagCache.m.get(s.userId)) || '';
}
const isBulkSubmission = s => !!(s && (
  s.isBulk === true ||
  /bulk/i.test([s.mode, s.taskMode, s.modeType, s.mode_type, s.submissionMode, s.category].join(' ')) ||
  /^Bulk Execution Device #/i.test(String(s.proofText || '')) ||
  bkStatusOf(s) === 'active'
));
const bulkTag = s => {
  const st = bkStatusOf(s);
  if (isBulkSubmission(s) || st) {
    const k = st || 'active';
    return ` <span class="pill ${ { active: 'info', pending: 'warn', rejected: 'bad' }[k] || 'info' }" style="font-size:9px;padding:1px 6px">Bulk${ { active: '', pending: ' · Pending', rejected: ' · Rejected' }[k] || '' }</span>`;
  }
  return ` <span class="pill mute" style="font-size:9px;padding:1px 6px">Single</span>`;
};
function effectiveSubReward(s) {
  if (!s) return 0;
  if (subSt(s) === 'approved' && num(s.rewardAmount) > 0) return num(s.rewardAmount);
  const t = typeof taskOfSub === 'function' ? taskOfSub(s) : null;
  if (t && s.userId) {
    const uids = idsOfUser(s.userId);
    const wp = (t.bulkWorkerPrices || []).find(x => x && uids.includes(String(x.uid)));
    if (wp && num(wp.price) > 0) return num(wp.price);
    if (t.userPrices) {
      const p = uids.map(id => num(t.userPrices[id])).find(v => v > 0);
      if (p > 0) return p;
    }
  }
  return num(s.rewardAmount) || (t ? taskReward(t) : 0);
}
function subCardHTML(s) {
  const st = subSt(s), sel = S.sel.has(s.id), fl = dupFlags(s);
  const shot = shotOf(s) ? `<div class="shot-wrap"><img class="shot" src="${esc(shotOf(s))}" alt="Proof screenshot" loading="lazy" decoding="async" data-act="zoom" data-id="${esc(s.id)}"><span class="zoom">Zoom</span></div>` : '<div class="noimg">No image</div>';
  const u = s && s.userId ? ((typeof userByAnyId === 'function' ? userByAnyId(s.userId) : null) || userInfo(s.userId)) : null;
  const uName = s.userName || (u && (u.fullName || u.name || u.displayName || u.username)) || s.userEmail || 'User';
  const uEmail = s.userEmail || (u && (typeof extractUserEmail === 'function' ? extractUserEmail(u) : u.email)) || '';
  const isBulk = isBulkSubmission(s);
  const bulkUid = (u && (u.userId || u.id)) || s.userId || '';
  const subTitleLine = isBulk
    ? [uEmail, bulkUid ? `Bulk ID: ${bulkUid}` : ''].filter(Boolean).join(' · ')
    : uEmail;
  const effReward = effectiveSubReward(s);
  return `<div class="sub ${sel ? 'sel' : ''}">
    <div class="row" style="align-items:flex-start;gap:10px">
      ${S.appr.bulk ? `<input type="checkbox" class="chk" style="margin-top:3px" data-act="selOne" data-id="${esc(s.id)}" ${sel ? 'checked' : ''} aria-label="Select submission">` : ''}
      ${shot}
      <div class="grow col" style="gap:4px;min-width:0">
        <div class="row between" style="gap:6px"><span class="b fs13 trunc">${esc(uName)}${bulkTag(s)}</span>${statusPill(st)}</div>
        ${subTitleLine ? `<div class="fs12 muted trunc">${esc(subTitleLine)}</div>` : ''}
        <div class="fs11 muted">${fmtDT(subMs(s))} · <b class="brand-t">${inr(effReward)}</b></div>
        <div class="proof" data-act="proofExpand" title="Tap to expand">${esc(s.proofText || 'No feedback text')}</div>
        ${fl.map(f => `<div class="pill warn" style="align-self:flex-start">${esc(f)}</div>`).join('')}
        ${st === 'rejected' && s.adminNote ? `<div class="fs11 bad-t">Reason: ${esc(s.adminNote)}</div>` : ''}
      </div>
    </div>
    <div class="row between wrap" style="gap:6px;border-top:1px solid var(--line);padding-top:10px">
      <span class="fs11 muted mono">${isBulk && bulkUid ? `User ID ${esc(bulkUid)}` : `Sub #${esc(s.id.slice(0, 8))}`}</span>
      <div class="row" style="gap:6px">
        <button class="btn ghost xs" data-act="saveShot" data-id="${esc(s.id)}" title="Download proof">${ic('download', 13)}</button>
        <button class="btn ghost xs" data-act="subDelete" data-id="${esc(s.id)}" title="Delete this record" aria-label="Delete">${ic('trash', 13)}</button>
        ${s._gone ? `<span class="pill mute">Original removed${st === 'approved' || st === 'rejected' ? ' · ' + st : ''}</span>` : st === 'pending' ? `<button class="btn ok xs" data-act="approve" data-id="${esc(s.id)}">${ic('check', 13)}Approve</button><button class="btn bad xs" data-act="reject" data-id="${esc(s.id)}">${ic('x', 13)}Reject</button>` : `<span class="pill ${st === 'approved' ? 'ok' : 'bad'}">${ic('lock', 12)}${st === 'approved' ? 'Approved' : 'Rejected'} · final</span>`}
      </div>
    </div>
  </div>`;
}
// Exact matching: the whole comment must equal the pasted line character-for-character (case, punctuation, emoji, inner spaces).
// Only line endings, outer spaces and Unicode composition form are ignored, so a pasted line still equals the stored text.
const normT = x => String(x == null ? '' : x).normalize('NFC').replace(/\r/g, '').trim();
const subMatches = (s, qs) => { const pt = normT(s.proofText); return !!pt && qs.includes(pt); };
function folderView() {
  const f = S.appr, all = S.subs.filter(s => subKey(s) === f.folder), qs = [...new Set(f.fq.split('\n').map(normT).filter(Boolean))];
  const searched = qs.length ? all.filter(s => subMatches(s, qs)) : all;
  return { all, qs, searched, shown: f.fs === 'all' ? searched : searched.filter(s => subSt(s) === f.fs) };
}
const cntSt = (l, k) => l.filter(s => subSt(s) === k).length;
RENDER.approvals = () => {
  const f = S.appr, inF = !!f.folder;
  if (!f.mode) { f.mode = 'month'; f.ref = ymd(Date.now()); apApply(); }
  f.status = 'all';
  setHTML($('#ap-mode'), [['date', 'Date'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => `<button class="tab ${f.mode === k ? 'on' : ''}" data-act="apMode" data-k="${k}">${l}</button>`).join(''));
  $('#ap-label').textContent = f.label || ''; $('#ap-date').value = f.ref || ''; $('#ap-date').max = ymd(Date.now());
  setHTML($('#ap-qchip'), f.q ? `<div class="row" style="gap:8px"><span class="pill info">Showing: ${esc(f.q)}</span><button class="btn ghost xs" data-act="apClearQ">Show all</button></div>` : '');
  $('#ap-bar').classList.toggle('hidden', inF); $('#ap-folder').classList.toggle('hidden', !inF);
  $('#ap-groups').classList.toggle('hidden', inF); $('#ap-more').classList.toggle('hidden', inF);
  if (inF) return renderApFolder();
  const base = apprBase(), c = k => base.filter(s => subSt(s) === k).length;
  setHTML($('#ap-status'), [['pending', 'Pending', c('pending')], ['approved', 'Approved', c('approved')], ['rejected', 'Rejected', c('rejected')], ['all', 'All', base.length]].map(([k, l, n]) => `<button class="tab ${f.status === k ? 'on' : ''}" data-act="apStatus" data-k="${k}">${l} <span class="n">(${n})</span></button>`).join(''));
  if (loadGate('submissions', S.subs.length, skelFolders(4), $('#ap-groups'))) { setHTML($('#ap-more'), ''); return; }
  const groups = groupSubs(base);
  if (!groups.length) { setHTML($('#ap-groups'), `<div class="card">${emptyHTML('folder', 'No folders match these filters.')}</div>`); setHTML($('#ap-more'), ''); return; }
  const dayLabel = d => fmtD(new Date(d + 'T00:00:00').getTime());
  const folderCard = g => {
    const t = taskOfSub(g.items[0]), shots = g.items.filter(s => shotOf(s)).length;
    return `<button class="folder" data-act="apOpen" data-key="${esc(g.key)}"><div class="row"><img class="appico" style="width:50px;height:50px;border-radius:14px" src="${esc(groupIcon(g.items))}" alt=""><div class="grow" style="min-width:0;text-align:left"><div class="b fs16 trunc">${esc(g.title)}</div><div class="fs12 muted">${ic('calendar', 12)} ${esc(fmtD(new Date(g.day + 'T00:00:00').getTime()))} · ${ic('image', 12)} ${shots} screenshot${shots === 1 ? '' : 's'}</div></div>${ic('chev-right', 16)}</div></button>`;
  };
  const shownG = groups.slice(0, f.groups), byDay = [];
  shownG.forEach(g => { let d = byDay[byDay.length - 1]; if (!d || d.day !== g.day) byDay.push(d = { day: g.day, list: [] }); d.list.push(g); });
  setHTML($('#ap-groups'), byDay.map(d => `<section class="col" style="gap:10px"><div class="row between wrap"><h3 class="sec">${ic('calendar', 16)}${esc(dayLabel(d.day))}</h3><span class="fs12 muted">${d.list.length} folder${d.list.length === 1 ? '' : 's'}</span></div><div class="g2 auto">${d.list.map(folderCard).join('')}</div></section>`).join(''));
  setHTML($('#ap-more'), groups.length > f.groups ? `<button class="btn ghost" data-act="apMoreGroups">Show more folders (${groups.length - f.groups} left)</button>` : '');
};
function renderApFolder() {
  const f = S.appr, { all, qs, searched, shown } = folderView(), meta = f.fmeta || {}, first = all[0];
  const t = first ? taskOfSub(first) : S.tasks.find(x => x.id === meta.taskId), title = meta.title || (t && taskName(t)) || 'Task';
  const pend = searched.filter(s => subSt(s) === 'pending'), ts = all.map(subMs).filter(Boolean);
  const dr = ts.length ? fmtD(Math.min(...ts)) : '—';   // folder = one date
  const k = (cls, l, v) => `<div class="kpi s ${cls}" style="padding:10px 14px"><div class="grow"><div class="lbl">${l}</div><div class="val" style="font-size:20px">${v}</div></div></div>`;
  const dis = pend.length && !busy ? '' : 'disabled';
  setHTML($('#ap-fhead'), `<div class="card"><div class="row between wrap" style="gap:8px"><button class="btn ghost sm" data-act="apBack">${ic('chev-left', 15)}All folders</button><div class="row gap6">${f.bulk ? `<button class="btn ghost sm" data-act="apSelPend">Select all pending</button>` : ''}<button class="btn ${f.bulk ? 'primary' : 'ghost'} sm" data-act="apBulkMode">Bulk mode: ${f.bulk ? 'on' : 'off'}</button></div></div>
    <div class="row wrap mt12" style="gap:14px"><img class="appico" style="width:60px;height:60px;border-radius:16px" src="${esc(groupIcon(all))}" alt=""><div class="grow" style="min-width:180px"><div class="b fs20 trunc">${esc(title)}${meta.day ? ' · ' + esc(fmtD(new Date(meta.day + 'T00:00:00').getTime())) : ''}</div><div class="row wrap gap6 mt4"><span class="tag">${inr(t ? taskReward(t) : first ? first.rewardAmount : 0)} per task</span><span class="tag">${ic('calendar', 11)} ${esc(dr)}</span></div></div>
    <div class="row wrap gap6"><button class="btn okfill sm" data-act="apFApprove" ${dis}>${ic('check', 14)}Approve all (${pend.length})</button><button class="btn bad sm" data-act="apFReject" ${dis}>${ic('x', 14)}Reject all (${pend.length})</button><button class="btn ghost sm" data-act="apFZip">${ic('download', 14)}ZIP</button><button class="btn bad sm" data-act="apFDelete" ${busy ? 'disabled' : ''}>${ic('trash', 14)}Delete folder</button></div></div>
    <div class="g4 mt12">${k('blue', 'Total screenshots', all.filter(s => shotOf(s)).length) + k('orange', 'Pending', cntSt(all, 'pending')) + k('green', 'Approved', cntSt(all, 'approved')) + k('red', 'Rejected', cntSt(all, 'rejected'))}</div></div>`);
  const lines = [...new Set(f.fq.split('\n').map(normT).filter(Boolean))], miss = lines.filter(l => !all.some(s => subMatches(s, [l])));
  setHTML($('#ap-fsearchinfo'), qs.length ? `<div class="mbar"><span class="spill ${searched.length ? 'ok' : 'mute'}">${ic('check', 12)}${searched.length} exact match${searched.length === 1 ? '' : 'es'}</span>${miss.length ? `<details class="smiss"><summary class="spill warn">${ic('alert', 12)}${miss.length} not found</summary><div class="smiss-l">${miss.slice(0, 8).map(m => `<div>${esc(m.slice(0, 80))}</div>`).join('')}${miss.length > 8 ? `<div class="muted">+${miss.length - 8} more</div>` : ''}</div></details>` : ''}</div><div class="sact"><button class="btn okfill xs" data-act="apFApprove" ${dis}>${ic('check', 12)}Approve ${pend.length}</button><button class="btn bad xs" data-act="apFReject" ${dis}>${ic('x', 12)}Reject ${pend.length}</button><button class="btn ghost xs" data-act="apFBlock" ${searched.length && !busy ? '' : 'disabled'}>${ic('ban', 12)}Block users</button><button class="btn ghost xs" data-act="apFClear">Clear search</button><span class="fs11 muted">Exact word-for-word match • actions apply only to matched items</span></div>` : '');
  setHTML($('#ap-ftabs'), [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']].map(([x, l]) => `<button class="tab ${f.fs === x ? 'on' : ''}" data-act="apFTab" data-k="${x}">${l} <span class="n">(${x === 'all' ? searched.length : cntSt(searched, x)})</span></button>`).join(''));
  setHTML($('#ap-fitems'), shown.slice(0, f.fitems).map(subCardHTML).join('') || `<div class="card" style="grid-column:1/-1">${emptyHTML('image', qs.length ? 'No screenshots match this search.' : 'No screenshots here.')}</div>`);
  setHTML($('#ap-fmore'), shown.length > f.fitems ? `<button class="btn ghost sm" data-act="apFMore">Show more (${shown.length - f.fitems} left)</button>` : '');
}
ACT.apOpen = el => { const g = groupSubs(apprBase()).find(x => x.key === el.dataset.key); S.appr.folder = el.dataset.key; S.appr.fmeta = g ? { title: g.title, taskId: g.taskId, day: g.day } : {}; S.appr.fs = 'pending'; S.appr.fq = ''; $('#ap-fq').value = ''; S.appr.fitems = 24; S.sel.clear(); renderAll(); window.scrollTo({ top: 0 }); };
ACT.apBack = () => { S.appr.folder = null; S.sel.clear(); renderAll(); window.scrollTo({ top: 0 }); };
ACT.apFTab = el => { S.appr.fs = el.dataset.k; S.appr.fitems = 24; renderAll(); };
ACT.apFMore = () => { S.appr.fitems += 24; renderAll(); };
let apFqT = 0;
INP.apFq = el => { S.appr.fq = el.value; S.appr.fitems = 24; clearTimeout(apFqT); apFqT = setTimeout(renderAll, 250); };
ACT.apFZip = async () => { const v = folderView(); await downloadZip(v.shown, (((S.appr.fmeta && S.appr.fmeta.title) || 'Proofs') + (S.appr.fmeta && S.appr.fmeta.day ? '_' + S.appr.fmeta.day : ''))); };
ACT.apFApprove = async () => {
  const items = folderView().searched.filter(s => subSt(s) === 'pending'); if (!items.length) return toast('No pending screenshots to approve', 'bad');
  if (!await ask({ title: `Approve ${items.length} screenshot${items.length > 1 ? 's' : ''}?`, body: bulkDetails(items), ok: `Approve ${items.length}` })) return;
  busy = true; bulkRun = true; renderAll(); let ok = 0, fail = 0;
  await pool(items, async s => { try { await approveCore(s); ok++; } catch (e) { fail++; S.lastErr = e.message; console.warn(e); } });
  busy = false; bulkRun = false; renderAll(); toast(`Approved ${ok}${fail ? `, failed ${fail} (${S.lastErr || 'error'})` : ''}`, fail ? 'bad' : 'ok');
};
ACT.apFReject = async () => {
  const items = folderView().searched.filter(s => subSt(s) === 'pending'); if (!items.length) return toast('No pending screenshots to reject', 'bad');
  const reason = await rejectDialog(`Reject ${items.length} screenshot${items.length > 1 ? 's' : ''}?`, '<p class="fs12 muted">The reason will be shown to users.</p>' + bulkDetails(items));
  if (reason === null) return;
  busy = true; bulkRun = true; renderAll(); let ok = 0, fail = 0;
  await pool(items, async s => { try { await rejectCore(s, reason); ok++; } catch (e) { fail++; S.lastErr = e.message; console.warn(e); } });
  busy = false; bulkRun = false; renderAll(); toast(`Rejected ${ok}${fail ? `, failed ${fail}` : ''}`, fail ? 'bad' : 'ok');
};
ACT.apFClear = () => { S.appr.fq = ''; $('#ap-fq').value = ''; S.appr.fitems = 24; renderAll(); };
ACT.apFBlock = () => blockUsersFromSubs(folderView().searched);
ACT.bulkBlock = async () => { const ok = await blockUsersFromSubs(S.subs.filter(s => S.sel.has(s.id))); if (ok) { S.sel.clear(); renderAll(); } };
async function blockUsersFromSubs(items) {
  const by = {}; items.forEach(x => { const t = taskOfSub(x); if (t && x.userId) (by[t.id] = by[t.id] || new Set()).add(x.userId); });
  const tids = Object.keys(by), n = new Set(items.map(x => x.userId).filter(Boolean)).size;
  if (!tids.length) { toast('No users to block', 'bad'); return false; }
  if (!await confirmBox(`Block ${n} user${n > 1 ? 's' : ''}?`, 'They will no longer see this task. Users are blocked only when you do this — you can unblock them any time from Comments → Blocked users.', { ok: `Block ${n}` })) return false;
  busy = true; renderAll(); let done = false;
  try { for (const tid of tids) { const u = [...new Set([...by[tid]].flatMap(idsOfUser))]; await updateDoc(doc(db, 'tasks', tid), { blockedUserIds: arrayUnion(...u), updatedAt: serverTimestamp(), updatedBy: S.admin }); logAction('user_block_task', tid, { users: u }); } toast(`Blocked ${n} user${n > 1 ? 's' : ''}`, 'ok'); done = true; }
  catch (e) { toast('Block failed: ' + e.message, 'bad'); }
  busy = false; renderAll(); return done;
}
/* period = one exact Date, one Week (Mon–Sun) or one Month */
function apApply() {
  const f = S.appr, ref = new Date((f.ref || ymd(Date.now())) + 'T00:00:00'); let a, b;
  if (f.mode === 'date') { a = new Date(ref); b = new Date(ref); }
  else if (f.mode === 'week') { a = new Date(ref); a.setDate(ref.getDate() - ((ref.getDay() + 6) % 7)); b = new Date(a); b.setDate(a.getDate() + 6); }
  else { a = new Date(ref.getFullYear(), ref.getMonth(), 1); b = new Date(ref.getFullYear(), ref.getMonth() + 1, 0); }
  f.range = 'custom'; f.from = ymd(a); f.to = ymd(b); f.groups = 6;
  f.label = f.mode === 'date' ? fmtD(a.getTime()) : f.mode === 'week' ? fmtD(a.getTime()) + ' – ' + fmtD(b.getTime()) : a.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
const apMove = n => {
  const f = S.appr, d = new Date((f.ref || ymd(Date.now())) + 'T00:00:00');
  if (f.mode === 'date') d.setDate(d.getDate() + n); else if (f.mode === 'week') d.setDate(d.getDate() + 7 * n); else d.setMonth(d.getMonth() + n, 1);
  if (ymd(d) > ymd(Date.now()) && n > 0 && f.mode === 'date') return;
  const prev = { ...f }; f.ref = ymd(d); apApply();
  if (f.from > ymd(Date.now())) { Object.assign(f, prev); return; }       // never go into the future
  renderAll();
};
ACT.apPrev = () => apMove(-1); ACT.apNext = () => apMove(1);
ACT.apMode = el => { S.appr.mode = el.dataset.k; S.appr.ref = S.appr.ref || ymd(Date.now()); apApply(); renderAll(); };
INP.apDate = el => { if (!el.value) return; S.appr.ref = el.value; apApply(); renderAll(); };
ACT.apClearQ = () => { S.appr.q = ''; $('#ap-q').value = ''; S.appr.groups = 6; renderAll(); };
ACT.apRange = el => { S.appr.range = el.dataset.k; S.appr.groups = 6; renderAll(); };
ACT.apStatus = el => { S.appr.status = el.dataset.k; S.appr.groups = 6; renderAll(); };
INP.apQ = el => { S.appr.q = el.value; S.appr.groups = 6; renderAll(); };
INP.apFrom = el => { S.appr.from = el.value; renderAll(); };
INP.apTo = el => { S.appr.to = el.value; renderAll(); };
ACT.apToggle = el => {
  const k = el.dataset.key, f = S.appr, idx = groupSubs(apprList()).findIndex(x => x.key === k);
  f.open[k] = !(f.open[k] ?? (idx < 2 || !!f.q)); renderAll();
};
ACT.apMoreItems = el => { S.appr.items[el.dataset.key] = (S.appr.items[el.dataset.key] || 12) + 24; renderAll(); };
ACT.apMoreGroups = () => { S.appr.groups += 6; renderAll(); };
ACT.selOne = el => {
  el.checked ? S.sel.add(el.dataset.id) : S.sel.delete(el.dataset.id);
  const card = el.closest('.sub'); if (card) card.classList.toggle('sel', el.checked);
  const grp = el.closest('.grp'); if (grp) { const all = $$('.sub .chk', grp); const gc = $('.grp-h .chk', grp); if (gc) gc.checked = all.length > 0 && all.every(c => c.checked); }
  grp && (grp.parentElement._h = null); renderBulk();
};
ACT.selGroup = el => {
  const g = groupSubs(apprList()).find(x => x.key === el.dataset.key); if (!g) return;
  g.items.forEach(s => el.checked ? S.sel.add(s.id) : S.sel.delete(s.id)); renderAll();
};
ACT.selClear = () => { S.sel.clear(); renderAll(); };

function renderBulk() {
  const bar = $('#bulkbar');
  S.sel.forEach(id => { if (!S.subs.find(s => s.id === id)) S.sel.delete(id); });
  if (S.view !== 'approvals' || !S.appr.bulk || !S.sel.size) { bar.classList.add('hidden'); return; }
  const items = S.subs.filter(s => S.sel.has(s.id));
  const money = items.filter(s => subSt(s) === 'pending').reduce((n, s) => n + num(s.rewardAmount), 0);
  bar.classList.remove('hidden');
  const dis = busy ? 'disabled' : '', pc = items.filter(s => subSt(s) === 'pending').length;
  setHTML(bar, `<div class="bb-info"><div class="bb-count">${items.length}</div><div class="bb-txt"><b>${items.length === 1 ? 'Submission' : 'Submissions'} selected</b><span>${pc} pending • <em>${inr(money)}</em> to credit</span></div></div>
    <div class="bb-sep"></div>
    <div class="bb-acts">
      <button class="bb ok" data-act="bulkApprove" ${dis}>${ic('check', 15)}Approve All</button>
      <button class="bb no" data-act="bulkReject" ${dis}>${ic('x', 15)}Reject All</button>
      <button class="bb blk" data-act="bulkBlock" ${dis}>${ic('ban', 15)}Block</button>
      <button class="bb no" data-act="bulkDelete" ${dis}>${ic('trash', 15)}Delete</button>
      <button class="bb clr" data-act="selClear" title="Clear selection">${ic('x', 14)}Clear</button>
    </div>`);
}

/* ---------- approve / reject core (same Firestore logic as before) ---------- */
async function approveCore(sub, opts = {}) {
  const subRef = doc(db, 'submissions', sub.id);
  let credited = 0, uid = '', unverified = false;
  await runTransaction(db, async tx => {
    const sSnap = await tx.get(subRef);
    if (!sSnap.exists()) throw new Error('Submission not found');
    const sd = sSnap.data();
    if (!['pending', ''].includes((sd.status || '').toLowerCase())) throw new Error('Already ' + sd.status + ' — decisions are final');
    uid = sd.userId || ''; if (!uid) throw new Error('Submission has no user');
    const userRef = doc(db, 'users', uid), taskId = sd.taskId || '';
    const [uSnap, tSnap, aSnap] = await Promise.all([tx.get(userRef), taskId ? tx.get(doc(db, 'tasks', taskId)) : null, taskId ? tx.get(doc(db, 'taskArchive', taskId)) : null]);
    if (!uSnap.exists()) throw Object.assign(new Error('User wallet not found — nothing credited'), { code: 'NO_USER' });
    const src = tSnap && tSnap.exists() ? tSnap.data() : (aSnap && aSnap.exists() ? aSnap.data() : null);   // the task decides the reward, not the user's submission
    let reward;
    if (opts.customReward !== undefined) reward = Math.max(0, num(opts.customReward));
    else if (src) {
      reward = Math.max(0, num(src.rewardInr ?? src.rewardAmount ?? src.reward));
      /* Point 7: Any selected user or Bulk worker can have their own individual price per task */
      const uids = idsOfUser(uid);
      const wp = (src.bulkWorkerPrices || []).find(x => x && uids.includes(String(x.uid)));
      const up = src.userPrices ? uids.map(id => num(src.userPrices[id])).find(v => v > 0) : 0;
      if (wp && num(wp.price) > 0) reward = num(wp.price);
      else if (up > 0) reward = up;
    }
    else if (opts.allowUnverified) { reward = Math.max(0, num(sd.rewardAmount)); unverified = true; }
    else throw Object.assign(new Error('Task record missing — reward cannot be verified'), { code: 'NO_TASK' });
    if (!(reward > 0)) throw new Error('Reward is 0');
    credited = reward;
    tx.update(subRef, { status: 'approved', rewardAmount: reward, adminNote: 'Approved & credited by Admin', reviewedBy: S.admin, updatedAt: serverTimestamp() });
    tx.update(userRef, { walletBalance: num(uSnap.data().walletBalance) + reward, completedTasksCount: num(uSnap.data().completedTasksCount) + 1, updatedAt: serverTimestamp() });
    tx.set(doc(collection(db, 'users', uid, 'transactions')), { userId: uid, amount: reward, type: 'task_reward', note: `Approved: ${sd.taskTitle || 'Task'}${unverified ? ' (reward unverified)' : ''}`, linkedSubmission: sub.id, createdAt: serverTimestamp() });
  });
  sub.rewardAmount = credited;
  logAction('approve_submission', sub.id, { task: sub.taskTitle, user: uid, amount: credited, unverified });
}
async function rejectCore(sub, reason) {
  const wasApproved = subSt(sub) === 'approved';
  const subRef = doc(db, 'submissions', sub.id);
  const userRef = sub.userId ? doc(db, 'users', sub.userId) : null;
  await runTransaction(db, async tx => {
    const [sSnap, uSnap] = await Promise.all([tx.get(subRef), userRef ? tx.get(userRef) : null]);
    if (sSnap.exists() && !['pending', ''].includes((sSnap.data().status || '').toLowerCase())) throw new Error('Already ' + sSnap.data().status + ' — decisions are final');
    tx.update(subRef, { status: 'rejected', adminNote: reason, rejectionReason: reason, reviewedBy: S.admin, updatedAt: serverTimestamp() });
    if (wasApproved && uSnap && uSnap.exists()) tx.update(userRef, { walletBalance: Math.max(0, num(uSnap.data().walletBalance) - Math.max(0, num(sub.rewardAmount))), updatedAt: serverTimestamp() });
  });
  logAction('reject_submission', sub.id, { task: sub.taskTitle, user: sub.userId, reason, reversedCredit: wasApproved });
}
const REJECT_REASONS = ['Proof did not meet requirements', 'Screenshot unclear or incomplete', 'Duplicate / reused proof', 'Task steps not completed', 'Other (write below)'];
const rejectDialog = (title, body, danger = true) => ask({
  title, body, ok: 'Reject', danger, fields: [
    { id: 'preset', label: 'Reason', type: 'select', options: REJECT_REASONS, value: REJECT_REASONS[0] },
    { id: 'custom', label: 'Custom reason (optional)', type: 'textarea', placeholder: 'This is shown to the user' }]
}).then(v => v ? (v.custom || (v.preset.startsWith('Other') ? 'Rejected by Admin' : v.preset)) : null);

ACT.approve = async el => {
  const sub = S.subs.find(x => x.id === el.dataset.id); if (!sub || locks.has(sub.id)) return;
  if (subSt(sub) !== 'pending') return toast('This decision is final and cannot be changed', 'bad');
  locks.add(sub.id); const prev = { status: sub.status, updatedAt: sub.updatedAt, rewardAmount: sub.rewardAmount };
  sub.status = 'approved'; sub.updatedAt = Date.now(); renderAll();            // instant UI, Firestore confirms in background
  const undo = e => { sub.status = prev.status; sub.updatedAt = prev.updatedAt; sub.rewardAmount = prev.rewardAmount; toast('Approve failed: ' + e.message, 'bad'); renderAll(); };
  try { await approveCore(sub); toast(`Approved & credited ${inr(sub.rewardAmount)} to ${sub.userName || 'user'}`, 'ok'); }
  catch (e) {
    if (e.code === 'NO_TASK' && await confirmBox('Reward cannot be verified', `The task record is gone, so the reward (${inr(prev.rewardAmount)}) comes only from the user’s submission. Credit it anyway?`, { ok: 'Credit anyway', danger: true })) {
      try { await approveCore(sub, { allowUnverified: true }); toast(`Credited ${inr(sub.rewardAmount)} (unverified)`, 'ok'); } catch (e2) { undo(e2); }
    } else undo(e);
  }
  locks.delete(sub.id);
};
ACT.reject = async el => {
  const sub = S.subs.find(x => x.id === el.dataset.id); if (!sub) return;
  if (subSt(sub) !== 'pending') return toast('This decision is final and cannot be changed', 'bad');
  const wasApproved = subSt(sub) === 'approved';
  const reason = await rejectDialog('Reject submission', wasApproved
    ? `<b>Warning:</b> already approved. Rejecting will reverse <b>${inr(sub.rewardAmount)}</b> from ${esc(sub.userName || 'the user')}'s wallet.`
    : `Reject ${esc(sub.userName || 'user')}'s proof for <b>${esc(sub.taskTitle || 'task')}</b>? The reason may be shown to the user.`);
  if (reason === null) return;
  if (locks.has(sub.id)) return; locks.add(sub.id); const prev = { status: sub.status, updatedAt: sub.updatedAt, adminNote: sub.adminNote };
  sub.status = 'rejected'; sub.adminNote = reason; sub.updatedAt = Date.now(); renderAll();
  try { await rejectCore({ ...sub, status: prev.status }, reason); toast('Submission rejected', 'ok'); }
  catch (e) { Object.assign(sub, prev); toast('Reject failed: ' + e.message, 'bad'); renderAll(); }
  locks.delete(sub.id);
};
ACT.apBulkMode = () => { S.appr.bulk = !S.appr.bulk; if (!S.appr.bulk) S.sel.clear(); renderAll(); };
ACT.apSelPend = () => { S.subs.filter(s => subKey(s) === S.appr.folder && subSt(s) === 'pending').forEach(s => S.sel.add(s.id)); renderAll(); };
function bulkDetails(items) {
  const users = new Map(); items.forEach(s => { const c = canon(s.userId || s.userEmail || ''); const u = users.get(c) || { name: s.userName || s.userEmail || 'User', n: 0, amt: 0 }; u.n++; u.amt += num(s.rewardAmount); users.set(c, u); });
  const total = items.reduce((n, s) => n + num(s.rewardAmount), 0);
  const rows = items.slice(0, 200).map(s => `<div class="bd-r">${shotOf(s) ? `<img src="${esc(shotOf(s))}" alt="" loading="lazy">` : '<span class="bd-no"></span>'}<div class="bd-m"><div class="bd-n">${esc(s.userName || 'User')}</div><div class="bd-s">${esc(s.userEmail || s.userId || '')}</div><div class="bd-s">${esc(s.taskTitle || '')} · ${fmtDT(subMs(s))}</div>${s.proofText ? `<div class="bd-p">${esc(String(s.proofText).slice(0, 120))}</div>` : ''}</div><em>${inr(s.rewardAmount)}</em></div>`).join('');
  return `<div class="bd"><div class="bd-sum"><div><b>${items.length}</b><span>Submissions</span></div><div><b>${users.size}</b><span>Users</span></div><div><b>${inr(total)}</b><span>Total</span></div></div><div class="bd-sec">By user</div><div class="bd-users">${[...users.values()].map(u => `<div class="bd-u"><span>${esc(u.name)}</span><span>${u.n} · ${inr(u.amt)}</span></div>`).join('')}</div><div class="bd-sec">All details</div><div class="bd-list">${rows}${items.length > 200 ? `<div class="bd-s" style="padding:8px">+ ${items.length - 200} more</div>` : ''}</div></div>`;
}
ACT.bulkApprove = async () => {
  const items = S.subs.filter(s => S.sel.has(s.id) && subSt(s) === 'pending'); if (!items.length) return toast('No pending items selected', 'bad');
  const d = await ask({
    title: `Approve ${items.length} bulk submission${items.length > 1 ? 's' : ''}?`,
    body: bulkDetails(items),
    ok: 'Approve & Credit', danger: true,
    fields: [{ id: 'customReward', label: 'Custom reward amount (leave empty for default task price)', type: 'number', min: 1, placeholder: '₹' }]
  });
  if (!d) return;
  const cVal = String(d.customReward || '').trim();
  const customReward = cVal ? Number(cVal) : undefined;
  if (customReward !== undefined && !(customReward > 0)) return toast('Enter a valid custom reward amount', 'bad');
  busy = true; bulkRun = true; renderBulk(); let ok = 0, fail = 0;
  await pool(items, async s => { try { await approveCore(s, customReward !== undefined ? { customReward } : {}); ok++; } catch (e) { fail++; S.lastErr = e.message; console.warn(e); } });
  busy = false; bulkRun = false; S.sel.clear(); renderAll(); toast(`Approved ${ok}${fail ? `, failed ${fail} (${S.lastErr || 'error'})` : ''}`, fail ? 'bad' : 'ok');
};
ACT.bulkReject = async () => {
  const all = S.subs.filter(s => S.sel.has(s.id)), items = all.filter(s => subSt(s) === 'pending'), skipped = all.length - items.length;
  if (!items.length) return toast('Only pending items can be rejected — approved and rejected items are final.', 'bad');
  const reason = await rejectDialog(`Reject ${items.length} submission${items.length > 1 ? 's' : ''}?`, `<p class="fs12 muted">${skipped ? `${skipped} non-pending will be skipped. ` : ''}The reason will be shown to users.</p>` + bulkDetails(items));
  if (reason === null) return;
  busy = true; bulkRun = true; renderBulk(); let ok = 0, fail = 0;
  await pool(items, async s => { try { await rejectCore(s, reason); ok++; } catch (e) { fail++; S.lastErr = e.message; console.warn(e); } });
  busy = false; bulkRun = false; S.sel.clear(); renderAll(); toast(`Rejected ${ok}${fail ? `, failed ${fail}` : ''}`, fail ? 'bad' : 'ok');
};

/* ---------- lightbox & downloads ---------- */
function extOf(dataUrl) { const m = /^data:image\/(\w+)/.exec(dataUrl || ''); const e = m ? m[1].toLowerCase() : 'jpg'; return e === 'jpeg' ? 'jpg' : e; }
function fileLabel(s) { return `${slug(s.taskTitle)}_${slug(s.userName)}_${s.id.slice(0, 5)}.${extOf(shotOf(s))}`; }
function downloadShot(id) {
  const s = S.subs.find(x => x.id === id); if (!s || !shotOf(s)) return toast('No screenshot found', 'bad');
  const a = document.createElement('a'); a.href = shotOf(s); a.download = fileLabel(s); document.body.appendChild(a); a.click(); a.remove();
}
ACT.saveShot = el => downloadShot(el.dataset.id);
ACT.zoom = el => openLightbox(el.dataset.id);
function openLightbox(id) {
  const s = S.subs.find(x => x.id === id); if (!s || !shotOf(s)) return;
  const img = $('#lb-img'); img.src = shotOf(s); img.classList.remove('z');
  $('#lb-cap').textContent = `${s.taskTitle || 'Task'} • ${s.userName || 'User'} • ${inr(s.rewardAmount)}`;
  $('#lb-meta').innerHTML = `${statusPill(subSt(s))} &nbsp; ${fmtDT(subMs(s))} &nbsp; <span class="mono">ID ${esc(s.id)}</span><br>${esc(s.proofText || 'No feedback text')}`;
  $('#lb-dl').onclick = () => downloadShot(id);
  $('#lightbox').classList.add('show');
}
function closeLightbox() { $('#lightbox').classList.remove('show'); }
ACT.closeLb = closeLightbox;
ACT.lbZoom = () => $('#lb-img').classList.toggle('z');
$('#lightbox').addEventListener('mousedown', e => { if (e.target.id === 'lightbox') closeLightbox(); });

function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
    s.onload = () => window.JSZip ? res(window.JSZip) : rej(new Error('JSZip missing')); s.onerror = () => rej(new Error('ZIP library failed to load (internet / CDN blocked)')); document.head.appendChild(s);
  });
}
async function downloadZip(list, name) {
  list = list.filter(s => shotOf(s));
  if (!list.length) return toast('No screenshots in this selection', 'bad');
  toast(`Packaging ${list.length} proofs into ZIP…`);
  try {
    const JSZip = await loadJSZip(), zip = new JSZip();
    let n = 0;
    for (const s of list) {
      n++; const shot = shotOf(s), folder = zip.folder(`${slug(s.taskTitle)}_${(s.taskId || 'id').slice(0, 6)}`), fname = `${n}_${slug(s.userName)}_${subSt(s)}_${s.id.slice(0, 5)}`;
      if (/^https?:/i.test(shot)) { try { const r = await fetch(shot); folder.file(`${fname}.jpg`, await r.blob()); } catch (_) { } }
      else folder.file(`${fname}.${extOf(shot)}`, shot.includes(',') ? shot.split(',')[1] : shot, { base64: true });
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${slug(name)}_${Date.now()}.zip`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    logAction('download_proofs_zip', name, { count: list.length });
    toast(`ZIP ready (${list.length} proofs)`, 'ok');
  } catch (e) { toast(e.message, 'bad'); }
}
ACT.apZip = async el => {
  const g = groupSubs(apprList()).find(x => x.key === el.dataset.key); if (!g) return;
  const picked = g.items.filter(s => S.sel.has(s.id));
  await downloadZip(picked.length ? picked : g.items, g.title);
};
ACT.apZipAll = async () => { const sel = S.subs.filter(s => S.sel.has(s.id)); await downloadZip(sel.length ? sel : apprList(), 'Proofs_' + S.appr.range); };


/* ---------- delete records (test data etc.) ---------- */
const cleanForTrash = o => {
  const plain = v => v && typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
  const c = v => Array.isArray(v) ? v.map(x => { const r = c(x); return r === undefined ? null : r; }) : plain(v) ? Object.keys(v).reduce((a, k) => { const r = c(v[k]); if (r !== undefined) a[k] = r; return a; }, {}) : v;
  return c(o);
};
async function deleteSubs(list, label) {
  if (!list.length) return;
  const approved = list.filter(s => subSt(s) === 'approved').length;
  if (!await confirmBox(`Delete ${list.length} record${list.length > 1 ? 's' : ''}?`, `${esc(label)}<br>Ye <b>Restore</b> page mein 7 din tak rahenge, wahan se wapas la sakte ho.${approved ? `<br><b>${approved} approved</b> — wallets mein jo paisa chadh chuka hai wo wapas NAHI hoga.` : ''}`, { ok: 'Delete', danger: true })) return;
  busy = true; renderAll(); let n = 0; const done = new Set(), now = Date.now();
  try {
    await pool(list, async s => {
      try {
        const { _gone, ...rest } = s;
        /* copy to the Restore page FIRST; if this fails the record is not deleted */
        await setDoc(doc(db, 'deletedApprovals', s.id), cleanForTrash({ ...rest, _gone: !!_gone, deletedAtMs: now, expiresAtMs: now + 7 * 864e5, deletedBy: S.admin || '' }));
        if (!_gone) await deleteDoc(doc(db, 'submissions', s.id));
        try { await deleteDoc(doc(db, 'submissionArchive', s.id)); } catch (_) { }
        done.add(s.id); n++;
      } catch (e) { console.warn('delete', s.id, e.code || e.message); }
    }, 6);
  } finally { busy = false; }
  S.subsLive = S.subsLive.filter(s => !done.has(s.id)); S.subsArch = S.subsArch.filter(s => !done.has(s.id)); rebuildSubs(); S.sel.clear(); if (S.rs) S.rs.at = 0;
  if (S.appr.folder && !S.subs.some(s => subKey(s) === S.appr.folder)) S.appr.folder = null;
  logAction('submissions_delete', S.appr.folder || 'approvals', { count: n, label });
  toast(n === list.length ? `${n} deleted — Restore page mein 7 din tak` : n ? `${n} of ${list.length} deleted` : 'Delete nahi hua: Firestore rules mein "deletedApprovals" ki permission chahiye', n ? 'ok' : 'bad'); renderAll();
}
ACT.subDelete = el => { const s = S.subs.find(x => x.id === el.dataset.id); if (s) deleteSubs([s], `${s.userName || 'User'} · ${s.taskTitle || 'Task'}`); };
ACT.apFDelete = () => { const v = folderView(), m = S.appr.fmeta || {}; deleteSubs(v.all, `Whole folder: ${m.title || 'Task'}${m.day ? ' · ' + m.day : ''}`); };
ACT.bulkDelete = () => deleteSubs(S.subs.filter(s => S.sel.has(s.id)), 'Selected records');

