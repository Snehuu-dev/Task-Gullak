'use strict';
/* App state, toast/dialogs, audit log, data accessors, charts */

/* ============================================================
   STATE
   ============================================================ */
const S = {
  users: [], tickets: [], feedbacks: [], tasks: [], subs: [], wds: [], bcasts: [], bulkReq: [], bkTab: 'pending', logs: [], meta: {},
  live: {}, errs: {}, admin: '', view: 'overview',
  ov: { apprTab: '24h', wdTab: 'pending', month: monthKey(Date.now()), q: '' },
  fbUI: { q: '', filter: 'all', page: 1 },
  appr: { bulk: true, range: 'all', status: 'pending', from: '', to: '', q: '', groups: 6, open: {}, items: {}, folder: null, fmeta: {}, fs: 'pending', fq: '', fitems: 24 },
  sel: new Set(),
  tasksUI: { q: '', status: 'all', page: 1, day: 'all', date: '' },
  cm: { tab: 'bank', q: '', task: 'all', status: 'all', page: 1, sel: new Set(), blTask: '', folder: null },
  us: { q: '', status: 'all', sort: 'recent', from: '', to: '', page: 1 },
  wd: { tab: 'pending', q: '', method: 'all', month: monthKey(Date.now()), from: '', to: '', page: 1, reveal: new Set() },
  rp: { month: monthKey(Date.now()) },
  lg: { q: '', action: 'all', page: 1 },
  tm: { showCompleted: true },
  drawer: { uid: null, tab: 'subs', ledger: null }
};
let busy = false;
const serverNow = () => Date.now() + (S.clockOff || 0);
async function syncClock() {
  try { const r = doc(db, 'adminMeta', 'clock'); await setDoc(r, { t: serverTimestamp(), by: S.admin }); const sn = await getDoc(r), ms = tsMs(sn.data().t); S.clockOff = ms ? ms - Date.now() : null; }
  catch (_) { S.clockOff = null; }
}
async function archiveTask(t) {
  try { rememberIcon(t.id, t.appId || t.packageName, taskName(t), t.iconUrl || t.appIcon || t.taskPfpBase64); } catch (_) { }
  try { await setDoc(doc(db, 'taskArchive', t.id), { id: t.id, title: taskName(t), appId: t.appId || t.packageName || '', rewardInr: taskReward(t), submittedUserIds: t.submittedUserIds || [], blockedUserIds: t.blockedUserIds || [], ...(iconOk(t.iconUrl || t.appIcon || t.taskPfpBase64) ? { iconUrl: t.iconUrl || t.appIcon || t.taskPfpBase64 } : {}), createdAtMs: tsMs(t.createdAt) || 0, archivedAt: serverTimestamp() }, { merge: true }); } catch (e) { console.warn('archive', e.code || e.message); }
}
let bulkRun = false;            // while a bulk job runs, skip intermediate re-renders (one render at the end)
const locks = new Set();        // per-submission lock so several can be approved back-to-back without waiting
async function pool(items, fn, n = 8) { let i = 0; const run = async () => { while (i < items.length) { const it = items[i++]; await fn(it); } }; await Promise.all(Array.from({ length: Math.min(n, items.length) }, run)); }

/* ============================================================
   TOAST + DIALOGS
   ============================================================ */
function toast(msg, kind = '') {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = msg; box.appendChild(el);
  setTimeout(() => el.remove(), kind === 'bad' ? 6000 : 3800);
}

/** Generic dialog. fields: [{id,label,type,value,options,required,placeholder,hint}]. Resolves with values object / true / null. */
function ask({ title, body = '', ok = 'Confirm', cancel = 'Cancel', danger = false, fields = [] }) {
  return new Promise(resolve => {
    const ov = $('#dlg-overlay'), box = $('#dlg');
    const f = fields.map(x => {
      let input;
      if (x.type === 'textarea') input = `<textarea class="in" id="dlg-${x.id}" rows="3" placeholder="${esc(x.placeholder || '')}">${esc(x.value || '')}</textarea>`;
      else if (x.type === 'select') input = `<select class="in" id="dlg-${x.id}">${x.options.map(o => `<option value="${esc(o.v ?? o)}"${(o.v ?? o) === x.value ? ' selected' : ''}>${esc(o.t ?? o)}</option>`).join('')}</select>`;
      else input = `<input class="in" id="dlg-${x.id}" type="${x.type || 'text'}" value="${esc(x.value ?? '')}" placeholder="${esc(x.placeholder || '')}" ${x.min != null ? `min="${x.min}"` : ''}>`;
      return `<div class="field"><label class="lbl" for="dlg-${x.id}">${esc(x.label)}${x.required ? ' *' : ''}</label>${input}${x.hint ? `<div class="hint">${esc(x.hint)}</div>` : ''}</div>`;
    }).join('');
    box.innerHTML = `<h3>${esc(title)}</h3><div class="body">${body}</div>${f}<div class="err" id="dlg-err"></div>
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="dlg-cancel">${esc(cancel)}</button><button class="btn ${danger ? 'bad' : 'primary'}" id="dlg-ok">${esc(ok)}</button></div>`;
    ov.classList.add('show');
    const done = v => { ov.classList.remove('show'); ov._cancel = null; resolve(v); };
    ov._cancel = () => done(null);
    $('#dlg-cancel').onclick = () => done(null);
    $('#dlg-ok').onclick = () => {
      const vals = {};
      for (const x of fields) {
        const v = ($('#dlg-' + x.id)?.value || '').trim();
        if (x.required && !v) { if ($('#dlg-err')) $('#dlg-err').textContent = `${x.label} is required.`; if ($('#dlg-' + x.id)) $('#dlg-' + x.id).focus(); return; }
        vals[x.id] = v;
      }
      done(fields.length ? vals : true);
    };
    const first = fields.length ? $('#dlg-' + fields[0].id) : $('#dlg-ok');
    setTimeout(() => first && first.focus(), 30);
    box.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); $('#dlg-ok').click(); } };
  });
}
const confirmBox = (title, body, opts = {}) => ask({ title, body: `<p>${body}</p>`, ...opts });

/* ============================================================
   AUDIT LOG
   ============================================================ */
async function logAction(action, target, details = {}) {
  try {
    await setDoc(doc(collection(db, 'adminLogs')), {
      action, target: String(target || ''), details, adminEmail: S.admin, createdAt: serverTimestamp(), createdMs: Date.now()
    });
  } catch (e) { try { const a = JSON.parse(localStorage.getItem('tg_logs') || '[]'); a.unshift({ id: 'local_' + Date.now(), action, target: String(target || ''), details, adminEmail: S.admin, createdMs: Date.now() }); localStorage.setItem('tg_logs', JSON.stringify(a.slice(0, 200))); } catch (_) { } }
}

/* ============================================================
   DATA ACCESSORS
   ============================================================ */
/* ============================================================
   DATA ACCESSORS
   ============================================================ */
var shotOf = s => (s && (s.screenshotUrl || s.screenshotBase64)) || '';
window.shotOf = shotOf;
var subMs = s => { if (!s) return Date.now(); const t = tsMs(s.createdAt) || tsMs(s.updatedAt) || num(s.submittedAtMillis) || num(s.timestamp) || num(s.createdAtMillis); return t > 0 ? t : Date.now(); };
window.subMs = subMs;
var subSt = s => (s && s.status ? String(s.status) : 'pending').toLowerCase();
window.subSt = subSt;
var wdSt = w => (w && w.status ? String(w.status) : 'pending').toLowerCase();
window.wdSt = wdSt;
var wdMs = w => { if (!w) return Date.now(); const t = tsMs(w.createdAt) || tsMs(w.updatedAt) || num(w.timestamp) || num(w.requestedAt); return t > 0 ? t : Date.now(); };
window.wdMs = wdMs;
var wdPaidMs = w => tsMs(w.processedAt) || tsMs(w.paidAt) || wdMs(w);
window.wdPaidMs = wdPaidMs;
var wdMethod = w => w ? (w.upiId ? 'upi' : (w.accountNumber || w.bankName) ? 'bank' : (String(w.method || w.paymentMethod || '').toLowerCase().includes('upi') ? 'upi' : 'other')) : 'other';
window.wdMethod = wdMethod;
var userMs = u => { if (!u) return Date.now(); const t = tsMs(u.createdAt) || tsMs(u.joinedAt) || tsMs(u.registeredAt) || num(u.createdAtMs); return t > 0 ? t : Date.now(); };
window.userMs = userMs;
var userSeen = u => u ? Math.max(tsMs(u.lastActiveAt), tsMs(u.lastSeen), tsMs(u.lastLoginAt), tsMs(u.lastActive), tsMs(u.presenceAt), userMs(u)) : 0;
window.userSeen = userSeen;
document.addEventListener('error', e => { const i = e.target; if (i && i.tagName === 'IMG' && i.classList.contains('appico') && i.src !== PLAY_ICON) { i.onerror = null; i.src = PLAY_ICON; } }, true);
var taskIcon = t => (t && (t.iconUrl || t.appIcon || t.taskPfpBase64)) || PLAY_ICON;
window.taskIcon = taskIcon;
var taskName = t => (t && (t.title || t.appName)) || 'Untitled App';
window.taskName = taskName;
var taskReward = t => t ? num(t.rewardInr ?? t.rewardAmount ?? t.reward) : 0;
window.taskReward = taskReward;
var taskStatus = t => { if (!t) return 'active'; const s = String(t.status || '').toLowerCase(); if (s === 'archived') return 'archived'; if (s === 'draft') return 'draft'; return (t.active === false || t.isActive === false || s === 'paused') ? 'paused' : 'active'; };
window.taskStatus = taskStatus;
var taskOfSub = s => s ? (S.tasks.find(t => t.id === s.taskId) || S.tasks.find(t => taskName(t).trim().toLowerCase() === String(s.taskTitle || '').trim().toLowerCase())) : null;
window.taskOfSub = taskOfSub;
var subDay = s => ymd(subMs(s) || Date.now());
window.subDay = subDay;
var stripBulk = v => String(v == null ? '' : v).trim().replace(/[\s\-_–—:|]*[(\[]?\s*bulk(?:\s*(?:mode|task|submission|user))?\s*[)\]]?\s*$/i, '').replace(/^\s*[(\[]?\s*bulk(?:\s*(?:mode|task|submission|user))?\s*[)\]]?[\s\-_–—:|]*/i, '').trim();
/* ---- task logos are remembered (this browser + Firestore archive), so an Approvals folder keeps its logo even after the task is deleted from Tasks ---- */
var iconBook = (() => { try { const o = JSON.parse(localStorage.getItem('tg_icon_book_v2') || 'null'); if (o && o.keys && Array.isArray(o.list)) return o; } catch (_) { } return { keys: {}, list: [] }; })();
function iconOk(v) { return typeof v === 'string' && !!v && v !== PLAY_ICON && (/^https?:\/\//i.test(v) || (/^data:image\//i.test(v) && v.length < 90000)); }
function iconKeys(id, appId, title) {
  const lc = x => String(x == null ? '' : x).trim().toLowerCase(), out = [], i = lc(id).replace(/^bulk[_-]/, '').replace(/[_-]bulk$/, ''), a = lc(appId), t = lc(stripBulk(title));
  if (i) out.push('id:' + i); if (a) out.push('app:' + a); if (t) out.push('t:' + t); return out;
}
var iconBookT = 0;
function saveIconBook() {
  clearTimeout(iconBookT);
  iconBookT = setTimeout(() => { try { localStorage.setItem('tg_icon_book_v2', JSON.stringify(iconBook)); } catch (_) { try { const l = iconBook.list.map(x => /^data:/i.test(x) ? '' : x); localStorage.setItem('tg_icon_book_v2', JSON.stringify({ keys: iconBook.keys, list: l })); } catch (__) { } } }, 1500);
}
function rememberIcon(id, appId, title, icon) {
  if (!iconOk(icon)) return false; let n = iconBook.list.indexOf(icon), ch = false;
  if (n < 0) { n = iconBook.list.push(icon) - 1; ch = true; }
  iconKeys(id, appId, title).forEach(k => { if (iconBook.keys[k] !== n) { iconBook.keys[k] = n; ch = true; } });
  if (ch) saveIconBook(); return ch;
}
function bookIcon(id, appId, title) { for (const k of iconKeys(id, appId, title)) { const n = iconBook.keys[k]; if (n != null && iconBook.list[n]) return iconBook.list[n]; } return ''; }
/* real logo of a submission: live task -> archive copy on the submission -> remembered logo -> '' */
function realSubIcon(s) {
  if (!s) return '';
  const cid = String(s.taskId || '').replace(/^bulk[_-]/i, '').replace(/[_-]bulk$/i, '');
  const t = taskOfSub(s) || (cid && (S.tasks || []).find(x => x.id === cid)) || null, own = t && (t.iconUrl || t.appIcon || t.taskPfpBase64);
  if (iconOk(own)) return own;
  if (iconOk(s.taskIconUrl)) return s.taskIconUrl;
  return bookIcon(s.taskId, t && (t.appId || t.packageName), s.taskTitle || (t ? taskName(t) : '')) || '';
}
var subIcon = s => realSubIcon(s) || PLAY_ICON;
var groupIcon = items => { for (const x of (items || [])) { const i = realSubIcon(x); if (i) return i; } return PLAY_ICON; };
window.subIcon = subIcon; window.groupIcon = groupIcon;
/* Bulk and normal users' screenshots of the same app must land in the SAME folder: resolve the real task (by id, by id without a "bulk" tag,
   or by name without a "(Bulk)" tag) and group by the app, not by whatever id/title string each kind of submission happened to carry. */
var subTaskInfo = s => {
  const rawId = String((s && s.taskId) || '').trim(), rawTitle = String((s && s.taskTitle) || '').trim(), ck = rawId + '\u0001' + rawTitle;
  const c = subTaskInfo._c && subTaskInfo._c.tasks === S.tasks && subTaskInfo._c.am === S.archMeta ? subTaskInfo._c : (subTaskInfo._c = { tasks: S.tasks, am: S.archMeta, m: new Map() });
  if (c.m.has(ck)) return c.m.get(ck);
  const lc = v => String(v || '').trim().toLowerCase(), cid = rawId.replace(/^bulk[_-]/i, '').replace(/[_-]bulk$/i, ''), ct = lc(stripBulk(rawTitle));
  const t = (S.tasks || []).find(x => x.id === rawId) || (cid && (S.tasks || []).find(x => x.id === cid)) || (ct && (S.tasks || []).find(x => lc(stripBulk(taskName(x))) === ct)) || (rawId.length >= 15 && (S.tasks || []).find(x => String(x.id).length >= 15 && rawId.includes(x.id))) || null;
  let r;
  if (t) { const app = lc(t.appId || t.packageName); r = { k: app ? 'app:' + app : t.id, id: t.id, title: taskName(t) }; }
  else {
    /* task no longer in Tasks: find its app in the archive (by id, then by name) so bulk + normal still share ONE folder; otherwise group by name only, never by id */
    const am = S.archMeta || { byId: {}, byTitle: {} }, a = am.byId[cid] || am.byId[rawId] || (ct && am.byTitle[ct]) || null, title = stripBulk(rawTitle) || (a && a.title) || rawTitle || 'Untitled Task';
    if (a && a.appId) r = { k: 'app:' + lc(a.appId), id: cid || 'general', title: a.title ? stripBulk(a.title) || a.title : title };
    else { const nm = ct || lc(title); r = { k: (nm && nm !== 'untitled task') ? 't::' + nm : 'id::' + (cid || 'general'), id: cid || 'general', title }; }
  }
  c.m.set(ck, r); return r;
};
window.subTaskInfo = subTaskInfo;
var subKey = s => s ? `${subTaskInfo(s).k}::${subDay(s)}` : 'general::untitled task::today';
window.subKey = subKey;
var statusPill = st => st === 'approved' ? '<span class="pill ok">Approved</span>' : st === 'rejected' ? '<span class="pill bad">Rejected</span>' : st === 'removed' ? '<span class="pill mute">Removed</span>' : '<span class="pill warn">Pending</span>';
window.statusPill = statusPill;
var wdPill = st => st === 'approved' ? '<span class="pill ok">Paid</span>' : st === 'rejected' ? '<span class="pill bad">Rejected</span>' : st === 'processing' ? '<span class="pill info">Processing</span>' : '<span class="pill warn">Pending</span>';
window.wdPill = wdPill;
var isMaintActive = () => ((S.bcasts || []).find(b => b && b.id === 'system_maintenance_banner') || {}).active === true;
window.isMaintActive = isMaintActive;
var maintDoc = () => (S.bcasts || []).find(b => b && b.id === 'system_maintenance_banner') || {};
window.maintDoc = maintDoc;
var pendingSubs = () => (S.subs || []).filter(s => subSt(s) === 'pending');
window.pendingSubs = pendingSubs;
var pendingWds = () => (S.wds || []).filter(w => ['pending', 'processing'].includes(wdSt(w)));
window.pendingWds = pendingWds;

function paginate(list, key, size, state) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  if (state.page > pages) state.page = pages;
  const start = (state.page - 1) * size;
  return { items: list.slice(start, start + size), pages, total: list.length, key, page: state.page, start, size };
}
function pagerHTML(p) {
  if (p.total <= p.size) return p.total ? `<div class="pager"><span>${p.total} record${p.total > 1 ? 's' : ''}</span></div>` : '';
  return `<div class="pager"><span>Showing ${p.start + 1}–${Math.min(p.start + p.size, p.total)} of ${p.total}</span>
    <div class="row"><button class="btn ghost sm" data-act="page" data-k="${p.key}" data-d="-1" ${p.page <= 1 ? 'disabled' : ''}>${ic('chev-left', 14)}Prev</button><span class="b">${p.page} / ${p.pages}</span><button class="btn ghost sm" data-act="page" data-k="${p.key}" data-d="1" ${p.page >= p.pages ? 'disabled' : ''}>Next${ic('chev-right', 14)}</button></div></div>`;
}
const emptyHTML = (icon, msg) => `<div class="empty">${ic(icon, 30)}${msg}</div>`;
const LOADER = (label = 'Loading') => `<div class="loader"><div class="ld-wrap"><div class="ld-orbit"><i></i><i></i><i></i></div><div class="ld-coin">${ic('wallet', 20)}</div></div><div class="ld-t">${label}<span class="ld-dots"><b>.</b><b>.</b><b>.</b></span></div></div>`;
const skelCards = () => LOADER(), skelFolders = () => LOADER(), skelHTML = () => LOADER();
/* Loading gate: skeleton ONLY while the first snapshot is genuinely pending (never forever).
   Error / offline / 8s timeout -> clear message + Retry instead of an endless skeleton. */
function loadGate(key, hasData, skel, box) {
  if (S.live[key] || hasData) return false;
  const waited = Date.now() - (S.bootAt || Date.now());
  if (S.errs[key] || !navigator.onLine || waited > 8000) {
    setHTML(box, `<div class="card"><div class="note bad">${ic('alert', 18)}<div class="grow"><b>${navigator.onLine ? 'Could not load data' : 'No internet connection'}</b><div class="fs12">${esc(String(S.errs[key] || (navigator.onLine ? 'Taking too long — check your connection or Firestore rules.' : 'It will load by itself when you are back online.')))}</div></div><button class="btn ghost xs" data-act="reloadPage">Retry</button></div></div>`);
    return true;
  }
  setHTML(box, skel); return true;
}

/* One place that writes a notification (broadcasts + notifications). ttl = minutes the user sees it (0 = until deleted). */
async function sendNotice({ title, message, target = 'all', ttl = 0, type = 'broadcast', link = '', dedupeKey = '', extra = {} }) {
  if (type === 'new_task') ttl = Math.max(Number(ttl) || 0, 1440);   // task went live -> notification stays at least 24 hours
  const ref = dedupeKey ? doc(db, 'broadcasts', String(dedupeKey)) : doc(collection(db, 'broadcasts')), now = serverNow();
  const payload = { id: ref.id, title, message, body: message, description: message, type, targetUserId: target, userId: target, active: true, isActive: true, read: false, isRead: false, timestamp: now, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), sentBy: S.admin || 'system', ...extra };
  if (link) payload.deepLink = link;
  if (ttl) { payload.durationMinutes = ttl; payload.expiresAtMillis = now + ttl * 60000; payload.expiresAt = new Date(now + ttl * 60000); payload.autoDelete = true; }   // expiresAt (Timestamp) = Firestore TTL field; user app hides it after this time and deletes its own copy   // user app hides it after this time; the panel / Cloud Function delete it
  await setDoc(ref, payload, { merge: true }); try { await setDoc(doc(db, 'notifications', ref.id), payload, { merge: true }); } catch (_) { }
  return ref.id;
}

/* ---------- charts ---------- */
function spark(vals, color, id) {
  const W = 120, H = 46, max = Math.max(1, ...vals);
  const pts = vals.map((v, i) => [vals.length > 1 ? i * (W / (vals.length - 1)) : 0, H - 4 - (H - 10) * (v / max)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return `<svg class="sp" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="sg-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line} L${W} ${H} L0 ${H}z" fill="url(#sg-${id})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function lineChart(vals, labels) {
  const W = 640, H = 236, pl = 46, pr = 28, pt = 14, pb = 32;
  let max = Math.max(...vals, 1);
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  max = Math.ceil(max / step) * step;
  const x = i => pl + (vals.length > 1 ? (W - pl - pr) * i / (vals.length - 1) : (W - pl - pr) / 2);
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  let grid = '';
  for (let i = 0; i <= 4; i++) { const v = max * i / 4, yy = y(v); grid += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="rgba(128,150,180,.22)"/><text x="${pl - 8}" y="${yy + 4}" text-anchor="end">${v ? '₹' + compact(v) : '0'}</text>`; }
  const line = vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const every = Math.ceil(labels.length / 8);
  const xl = labels.map((l, i) => i % every === 0 || i === labels.length - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>` : '').join('');
  const dots = vals.length <= 12 ? vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#fff" stroke="#0EA5E9" stroke-width="2.4"/>`).join('') : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Rewards chart"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0EA5E9" stop-opacity=".30"/><stop offset="1" stop-color="#0EA5E9" stop-opacity=".02"/></linearGradient></defs>${grid}<path d="${line} L${x(vals.length - 1)} ${y(0)} L${x(0)} ${y(0)}z" fill="url(#cg)"/><path d="${line}" fill="none" stroke="#0EA5E9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}${xl}</svg>`;
}

