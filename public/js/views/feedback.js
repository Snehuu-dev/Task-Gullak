'use strict';
/* ============================================================
   USER FEEDBACK & RATINGS MANAGEMENT
   ============================================================ */
RENDER.feedback = () => {
  if ((!S.feedbacks || !S.feedbacks.length) && !S._fbFetching && !S._fbFetched) {
    S._fbFetching = true;
    getDocs(collection(db, 'feedbacks')).then(snap => {
      S.feedbacks = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => tsMs(b.createdAt || b.createdAtMs) - tsMs(a.createdAt || a.createdAtMs));
      S._fbFetching = false; S._fbFetched = true;
      renderAll();
    }).catch(err => {
      S._fbFetching = false; S._fbFetched = true;
      console.warn('Feedback fetch error:', err);
    });
  }

  const feedbacks = S.feedbacks || [];
  const q = (S.fbUI?.q || '').toLowerCase().trim();
  const filter = S.fbUI?.filter || 'all';

  // Badge count for unread
  const unreadCount = feedbacks.filter(f => (f.status || 'unread') === 'unread').length;
  const bdg = $('#bdg-fb');
  if (bdg) {
    bdg.textContent = unreadCount;
    bdg.classList.toggle('hidden', !unreadCount);
  }

  const countEl = $('#fb-count');
  if (countEl) countEl.textContent = `${feedbacks.length} response${feedbacks.length === 1 ? '' : 's'}`;

  // Filter list
  let filtered = feedbacks.filter(f => {
    const status = (f.status || 'unread').toLowerCase();
    if (filter !== 'all' && status !== filter) return false;
    if (q) {
      const haystack = `${f.name || ''} ${f.email || ''} ${f.category || ''} ${f.message || ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const listContainer = $('#feedback-list');
  if (!listContainer) return;

  if (!filtered.length) {
    setHTML(listContainer, emptyHTML('star', 'No user feedback matching your filter criteria.'));
    return;
  }

  setHTML(listContainer, filtered.map(f => {
    const status = (f.status || 'unread').toLowerCase();
    const isUnread = status === 'unread';
    const isResolved = status === 'resolved';
    const rating = Math.min(5, Math.max(1, Number(f.rating || 5)));
    const starsHtml = '★'.repeat(rating) + '☆'.repeat(5 - rating);

    let statusPillClass = 'info';
    let statusText = 'Read';
    if (isUnread) {
      statusPillClass = 'bad';
      statusText = 'Unread';
    } else if (isResolved) {
      statusPillClass = 'ok';
      statusText = 'Resolved';
    }

    return `<div class="card" style="${isUnread ? 'border-left: 4px solid var(--gold); background: var(--bg-card-solid)' : ''}">
      <div class="row between wrap">
        <div class="row gap10">
          <span class="avatar" style="width:38px;height:38px;background:var(--purple-soft);color:var(--brand-deep)">
            ${esc((f.name || f.email || 'U')[0].toUpperCase())}
          </span>
          <div>
            <div class="b fs14">${esc(f.name || 'Anonymous User')} <span class="pill purple ml6">${esc(f.category || 'Feedback')}</span></div>
            <div class="fs12 muted">${esc(f.email || '—')} • Submitted ${ago(tsMs(f.createdAt || f.createdAtMs))} (${fmtDT(tsMs(f.createdAt || f.createdAtMs))})</div>
          </div>
        </div>
        <div class="row gap8">
          <span class="fs16 b" style="color:var(--gold);letter-spacing:2px">${starsHtml}</span>
          <span class="pill ${statusPillClass}">${statusText}</span>
        </div>
      </div>

      <div class="note mt12" style="background:var(--field)">
        <i data-ic="message"></i>
        <div class="fs13" style="white-space:pre-wrap;line-height:1.6">${esc(f.message || 'No feedback message provided')}</div>
      </div>

      <div class="row wrap mt12 gap8">
        ${isUnread ? `<button class="btn soft sm" data-act="markFeedbackRead" data-id="${esc(f.id)}">${ic('check', 14)}Mark as Read</button>` : ''}
        <button class="btn ok sm" data-act="resolveFeedback" data-id="${esc(f.id)}" ${isResolved ? 'disabled' : ''}>${ic('check', 14)}${isResolved ? 'Resolved' : 'Mark Resolved'}</button>
        <button class="btn ghost sm" data-act="deleteFeedback" data-id="${esc(f.id)}" style="color:var(--bad-t)">${ic('x', 14)}Delete</button>
      </div>
    </div>`;
  }).join(''));
};

INP.fbQ = el => {
  S.fbUI = S.fbUI || {};
  S.fbUI.q = el.value;
  renderAll(true);
};

INP.fbFilter = el => {
  S.fbUI = S.fbUI || {};
  S.fbUI.filter = el.value;
  renderAll(true);
};

ACT.markFeedbackRead = async el => {
  const id = el.dataset.id; if (!id) return;
  try {
    await updateDoc(doc(db, 'feedbacks', id), {
      status: 'read',
      readAt: serverTimestamp(),
      readBy: S.admin
    });
    toast('Feedback marked as read!', 'ok');
  } catch (e) {
    toast('Error: ' + e.message, 'bad');
  }
};

ACT.resolveFeedback = async el => {
  const id = el.dataset.id; if (!id) return;
  try {
    await updateDoc(doc(db, 'feedbacks', id), {
      status: 'resolved',
      resolvedAt: serverTimestamp(),
      resolvedBy: S.admin
    });
    toast('Feedback marked as resolved!', 'ok');
  } catch (e) {
    toast('Error: ' + e.message, 'bad');
  }
};

ACT.deleteFeedback = async el => {
  const id = el.dataset.id; if (!id) return;
  const ok = await confirm({ title: 'Delete Feedback', body: 'Are you sure you want to permanently delete this user feedback?' });
  if (!ok) return;
  try {
    await deleteDoc(doc(db, 'feedbacks', id));
    toast('Feedback deleted permanently!', 'ok');
  } catch (e) {
    toast('Error: ' + e.message, 'bad');
  }
};

