'use strict';
/* Monthly reports + report images */

/* ============================================================
   MONTHLY RECORDS / REPORTS
   ============================================================ */
const payName = w => { const u = userByAnyId(w.userId); return w.userName || (u && (u.fullName || u.email)) || w.userEmail || w.userId || 'User'; };
function spendByTask(ap) {
  const per = new Map();
  ap.forEach(s => { const t = taskOfSub(s), name = t ? taskName(t) : (s.taskTitle || 'Unknown app'), r = num(s.rewardAmount), o = per.get(name) || { name, n: 0, amt: 0, rates: new Set() }; o.n++; o.amt += r; o.rates.add(r); per.set(name, o); });
  return [...per.values()].sort((a, b) => b.amt - a.amt);
}
function payoutRows(list) {
  const per = new Map();
  list.forEach(w => { const name = payName(w), k = canon(w.userId) || name, o = per.get(k) || { name, n: 0, amt: 0 }; o.n++; o.amt += num(w.paidAmount) || num(w.amount); per.set(k, o); });
  return [...per.values()].sort((a, b) => b.amt - a.amt);
}
const sIc = (n, size = 16, color = '#fff') => ic(n, size).replace('currentColor', color);   // explicit colour so the exported image keeps it
const SHEET = 10;   // rows on one sheet
const stAv = n => `<div class="st-av" style="background:${avc(n)}">${esc(String(n)[0].toUpperCase())}</div>`;
function stmtData(kind, m) {
  if (kind === 'exp') {
    const rows = spendByTask(m.ap).map(o => { const one = o.rates.size === 1 ? [...o.rates][0] : null; return { name: o.name, det: one !== null ? `${o.n} approved × ${inr(one)}` : `${o.n} approved`, amt: o.amt }; });
    return { kind, title: 'Expense statement', cap: 'Spent on approved reviews', big: m.spent, chips: [['Submitted', m.subs.length], ['Approved', m.ap.length], ['Rejected', m.rj.length], ['Pending', m.pn.length]], sec: 'Spend by app', rows, totalLbl: 'Total spent', total: m.spent, empty: 'No approved reviews this month', ref: 'EX-' + m.key.replace('-', '') };
  }
  const rows = payoutRows(m.payouts).map(o => ({ name: o.name, det: `${o.n} payout${o.n === 1 ? '' : 's'}`, amt: o.amt }));
  return { kind, title: 'Payment statement', cap: 'Paid to users', big: m.paid, chips: [['Payouts', m.payouts.length], ['Users', rows.length], ['Requested', inr(m.requested)]], sec: 'Paid to', rows, totalLbl: 'Total paid', total: m.paid, empty: 'No payments this month', ref: 'TG-' + m.key.replace('-', '') };
}
const stmtPages = (kind, m) => Math.max(1, Math.ceil(stmtData(kind, m).rows.length / SHEET));
function stmtHTML(kind, m, page, id) {
  const d = stmtData(kind, m), pages = Math.max(1, Math.ceil(d.rows.length / SHEET)), p = Math.min(Math.max(1, page || 1), pages), part = d.rows.slice((p - 1) * SHEET, p * SHEET);
  const list = part.map((o, i) => `<div class="st-row" style="--i:${i}">${stAv(o.name)}<div class="st-main"><div class="st-name">${esc(o.name)}</div><div class="st-det">${esc(o.det)}</div></div><div class="st-amt">${inr(o.amt)}</div></div>`).join('') || `<div class="st-empty">${d.empty}</div>`;
  return `<div class="stmt wl ${d.kind}" id="${id}"><div class="wl-card">
    <div class="wl-head"><i class="gc g1"></i><i class="gc g2"></i>
      <div class="wl-bar"><div class="wl-brand"><span class="wl-logo">${sIc('wallet', 18, '#fff')}</span><div><b>Task Gullak</b><small>${d.title}</small></div></div><span class="wl-qr">${sIc('qr', 22, '#1e1b4b')}</span></div>
      <div class="wl-hero"><span class="wl-per">${sIc('calendar', 12, '#c7d2fe')}${esc(monthLabel(m.key))}</span><div class="wl-cap">${d.cap}</div><div class="st-big" data-v="${d.big}">${inr(d.big)}</div></div>
    </div>
    <div class="wl-chips" style="grid-template-columns:repeat(${d.chips.length},1fr)">${d.chips.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
    <div class="wl-sec"><span>${d.sec}</span><span>Sheet ${p} of ${pages}</span></div>
    <div class="wl-list">${list}</div>
    <div class="wl-total"><span>${d.totalLbl}</span><b>${inr(d.total)}</b></div>
    <div class="wl-foot"><span>${sIc('receipt', 12, '#94a3b8')}${d.ref}${pages > 1 ? '-' + p : ''}</span><span>${sIc('shield', 12, '#94a3b8')}Secured by Task Gullak · ${esc(fmtD(Date.now()))}</span></div>
  </div></div>`;
}
const stPager = (kind, m) => { const n = stmtPages(kind, m), p = Math.min(S.rp.pg[kind] || 1, n); return `<div class="wl-pager no-print"><button class="iconbtn sm" data-act="rpSheet" data-k="${kind}" data-d="-1" ${p <= 1 ? 'disabled' : ''} aria-label="Previous sheet">${ic('chev-left', 15)}</button><span>Sheet ${p} / ${n}</span><button class="iconbtn sm" data-act="rpSheet" data-k="${kind}" data-d="1" ${p >= n ? 'disabled' : ''} aria-label="Next sheet">${ic('chev-right', 15)}</button></div>`; };
ACT.rpSheet = el => { const k = el.dataset.k, n = stmtPages(k, monthStats(S.rp.month)); S.rp.pg[k] = Math.min(n, Math.max(1, (S.rp.pg[k] || 1) + Number(el.dataset.d))); renderAll(); };
function reportPage(m) {
  const spend = spendByTask(m.ap), pay = payoutRows(m.payouts), top = (l, n) => [l.slice(0, n), Math.max(0, l.length - n)];
  const row = (name, det, amt) => `<div class="pg-r"><div class="pg-n"><b>${esc(name)}</b><span>${det}</span></div><em>${amt}</em></div>`;
  const [sp, spMore] = top(spend, SHEET), [py, pyMore] = top(pay, SHEET);
  const more = (n, l) => n ? `<div class="pg-more">+ ${n} more ${l}</div>` : '';
  return `<div class="stmt pg" id="stmt-page"><i class="gc g1"></i><i class="gc g2"></i><div class="pg-card">
    <div class="pg-head"><div><div class="pg-t">Monthly report</div><div class="pg-m">${esc(monthLabel(m.key))}</div></div><div class="pg-brand">${sIc('wallet', 15, '#0369a1')}Task Gullak</div></div>
    <div class="pg-hero">
      <div class="pg-h a"><span>Spent on reviews</span><b>${inr(m.spent)}</b><em>${m.ap.length} approved</em></div>
      <div class="pg-h b"><span>Paid to users</span><b>${inr(m.paid)}</b><em>${m.payouts.length} payout${m.payouts.length === 1 ? '' : 's'} · ${pay.length} user${pay.length === 1 ? '' : 's'}</em></div>
    </div>
    <div class="pg-stats"><div><b>${m.subs.length}</b><span>Submitted</span></div><div><b>${m.ap.length}</b><span>Approved</span></div><div><b>${m.rj.length}</b><span>Rejected</span></div><div><b>${m.pn.length}</b><span>Pending</span></div></div>
    <div class="pg-sec">Spend by app</div>
    ${sp.map(o => { const one = o.rates.size === 1 ? [...o.rates][0] : null; return row(o.name, one !== null ? `${o.n} × ${inr(one)}` : `${o.n} approved`, inr(o.amt)); }).join('') || '<div class="pg-more">No approved reviews</div>'}${more(spMore, 'apps')}
    <div class="pg-sec">Paid to users</div>
    ${py.map(o => row(o.name, `${o.n} payout${o.n === 1 ? '' : 's'}`, inr(o.amt))).join('') || '<div class="pg-more">No payments</div>'}${more(pyMore, 'users')}
    <div class="pg-foot">Generated ${esc(fmtD(Date.now()))} · Task Gullak</div>
  </div></div>`;
}
ACT.rpPage = async () => { const m = monthStats(S.rp.month); await makeImages([reportPage(m)], 'report', 560); };
RENDER.reports = () => {
  const key = S.rp.month, m = monthStats(key);
  if (S.rp._pm !== key) { S.rp._pm = key; S.rp.pg = { exp: 1, pay: 1 }; }
  S.rp.pg = S.rp.pg || { exp: 1, pay: 1 };
  const mi = $('#rp-month'); if (document.activeElement !== mi) mi.value = key;
  ['exp', 'pay'].forEach(k => { S.rp.pg[k] = Math.min(S.rp.pg[k] || 1, stmtPages(k, m)); });
  setHTML($('#rp-exp-card'), stmtHTML('exp', m, S.rp.pg.exp, 'stmt-exp') + stPager('exp', m));
  setHTML($('#rp-pay-card'), stmtHTML('pay', m, S.rp.pg.pay, 'stmt-pay') + stPager('pay', m));
  $$('.st-big[data-v]:not([data-done])').forEach(el => {       // amount counts up when a statement appears / month changes
    el.dataset.done = '1'; const v = num(el.dataset.v), t0 = performance.now();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || !v) return;
    const tick = now => { const k = Math.min(1, (now - t0) / 800), e = 1 - Math.pow(1 - k, 3); el.textContent = inr(Math.round(v * e)); if (k < 1) requestAnimationFrame(tick); else el.textContent = inr(v); };
    requestAnimationFrame(tick);
  });
  const rows = [5, 4, 3, 2, 1, 0].map(i => monthStats(shiftMonth(monthKey(Date.now()), -i))).reverse(), top = Math.max(1, ...rows.map(r => r.spent));
  setHTML($('#rp-months'), `<div class="mw"><div class="mw-row mw-head"><span>Month</span><span>Approved</span><span>Spent</span><span>Paid out</span></div>${rows.map(r => `<button class="mw-row ${r.key === key ? 'on' : ''}" data-act="rpPick" data-k="${r.key}"><span class="mw-m">${esc(monthLabel(r.key))}</span><span class="mw-n">${r.ap.length}</span><span class="mw-s">${inr(r.spent)}<i style="width:${Math.round(r.spent / top * 100)}%"></i></span><span class="mw-p">${inr(r.paid)}</span></button>`).join('')}</div>`);
};
INP.rpMonth = el => { if (el.value) { S.rp.month = el.value; renderAll(); } };
ACT.rpPrev = () => { S.rp.month = shiftMonth(S.rp.month, -1); renderAll(); };
ACT.rpNext = () => { S.rp.month = shiftMonth(S.rp.month, 1); renderAll(); };
ACT.rpPick = el => { S.rp.month = el.dataset.k; renderAll(); window.scrollTo({ top: 0 }); };
ACT.rpCsv = () => {
  const m = monthStats(S.rp.month);
  const rows = [[`Monthly record — ${monthLabel(m.key)}`], [], ['Submitted', m.subs.length], ['Approved', m.ap.length], ['Rejected', m.rj.length], ['Pending', m.pn.length], ['Total spent on approved reviews', m.spent], ['Total paid to users', m.paid], [],
  ['App', 'Approved', 'Amount spent']];
  spendByTask(m.ap).forEach(o => rows.push([o.name, o.n, o.amt]));
  rows.push([], ['User', 'Payouts', 'Amount paid']);
  payoutRows(m.payouts).forEach(o => rows.push([o.name, o.n, o.amt]));
  saveText(`monthly_${m.key}.csv`, toCsv(rows), 'text/csv'); logAction('export_report_csv', m.key);
};
/* ---- statement -> image (screenshot to share in your group) ---- */
function loadH2C() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    s.onload = () => window.html2canvas ? res(window.html2canvas) : rej(new Error('Image library missing')); s.onerror = () => rej(new Error('Image library failed to load (check internet)')); document.head.appendChild(s);
  });
}
async function makeImages(htmls, name, width = 340) {
  toast('Preparing image…');
  try {
    const h2c = await loadH2C(); let w = document.getElementById('rp-off');
    if (!w) { w = document.createElement('div'); w.id = 'rp-off'; document.body.appendChild(w); }
    w.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;pointer-events:none`;
    const out = [];
    for (let i = 0; i < htmls.length; i++) {
      w.innerHTML = htmls[i]; await new Promise(r => setTimeout(r, 60));
      const canvas = await h2c(w.firstElementChild, { scale: 3, backgroundColor: null, useCORS: true, logging: false,
        onclone: d => { d.querySelectorAll('.stmt, .stmt *').forEach(n => { n.style.animation = 'none'; n.style.opacity = '1'; n.style.transform = 'none'; });
          d.querySelectorAll('.stmt').forEach(n => { n.style.boxShadow = 'none'; n.style.margin = '0'; }); const off = d.getElementById('rp-off'); if (off) { off.style.position = 'static'; off.style.left = '0'; }
          d.querySelectorAll('.st-big[data-v]').forEach(n => { n.textContent = inr(num(n.dataset.v)); }); } });
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      out.push({ blob, url: canvas.toDataURL('image/png'), name: `${name}_${S.rp.month}${htmls.length > 1 ? '_sheet' + (i + 1) : ''}.png` });
    }
    w.innerHTML = '';
    let o = document.getElementById('img-overlay');
    if (!o) { o = document.createElement('div'); o.id = 'img-overlay'; o.className = 'overlay'; document.body.appendChild(o); o.addEventListener('mousedown', e => { if (e.target === o) o.classList.remove('show'); }); }
    o.innerHTML = `<div class="sheet" style="max-width:440px"><div class="sheet-h"><h3 class="fs16 xb">${out.length > 1 ? out.length + ' sheets' : 'Summary image'}</h3><button class="iconbtn" data-act="imgClose" aria-label="Close">${ic('x')}</button></div><div style="padding:14px" class="col" style="gap:14px">${out.map((x, i) => `<div class="col" style="gap:8px;margin-bottom:14px"><img class="stimg" src="${x.url}" style="width:100%;border-radius:22px;display:block" alt="Sheet ${i + 1}"><div class="row" style="justify-content:flex-end;gap:8px"><button class="btn ghost xs" data-act="imgShare" data-i="${i}">${ic('send', 13)}Share</button><button class="btn primary xs" data-act="imgSave" data-i="${i}">${ic('download', 13)}Download</button></div></div>`).join('')}<div class="hint" style="text-align:center">If download doesn’t start, long-press the image to save it.</div></div>${out.length > 1 ? `<div class="sheet-f"><button class="btn primary" data-act="imgSaveAll">${ic('download', 15)}Download all sheets</button></div>` : ''}</div>`;
    o._imgs = out; o.classList.add('show');
  } catch (e) { toast(e.message || 'Could not create image', 'bad'); }
}
ACT.stmtImg = async el => {
  const kind = el.dataset.n === 'payments' ? 'pay' : 'exp', m = monthStats(S.rp.month), n = stmtPages(kind, m);
  await makeImages(Array.from({ length: n }, (_, i) => stmtHTML(kind, m, i + 1, 'stmt-img')), el.dataset.n);
};
ACT.imgClose = () => document.getElementById('img-overlay')?.classList.remove('show');
const dlImg = x => { const a = document.createElement('a'); a.href = URL.createObjectURL(x.blob); a.download = x.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
ACT.imgSave = el => { const o = document.getElementById('img-overlay'), x = o && o._imgs && o._imgs[Number(el.dataset.i)]; if (x) dlImg(x); };
ACT.imgSaveAll = async () => { const o = document.getElementById('img-overlay'); for (const x of (o && o._imgs) || []) { dlImg(x); await new Promise(r => setTimeout(r, 350)); } };
ACT.imgShare = async el => {
  const o = document.getElementById('img-overlay'), x = o && o._imgs && o._imgs[Number(el.dataset.i)]; if (!x) return;
  const f = new File([x.blob], x.name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: x.name }); } catch (_) { } }
  else toast('Sharing is not supported here — use Download or long-press the image', 'bad');
};
ACT.cmExpand = el => el.classList.toggle('open');
ACT.proofExpand = el => el.classList.toggle('open');
ACT.rpPrint = () => window.print();ACT.rpPrint = () => window.print();

