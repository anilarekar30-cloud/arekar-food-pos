// =========================================================================
// CUSTOMER REVIEWS & STAR RATINGS (v2.9.0 - Safe Cloud Merge)
// =========================================================================
function getOutletRatingStats(oReviews = []) {
  const visible = (Array.isArray(oReviews) ? oReviews : []).filter(r => r && !r.hidden && Number(r.rating) >= 1 && Number(r.rating) <= 5);
  if (!visible.length) return { avg: '', count: 0, dist: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  visible.forEach(r => { const n = Math.min(5, Math.max(1, Math.round(Number(r.rating)))); dist[n]++; sum += n; });
  return { avg: (sum / visible.length).toFixed(1), count: visible.length, dist };
}

window.setAddReviewStars = function(n) {
  selectedReviewStars = Math.min(5, Math.max(1, Number(n || 5)));
  const box = document.getElementById('add-rev-stars');
  if (box) {
    box.innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" onclick="setAddReviewStars(${i})" class="transition hover:scale-110 ${i <= selectedReviewStars ? 'text-amber-500' : 'text-stone-300'}">★</button>`).join('');
  }
  const lbl = document.getElementById('add-rev-star-lbl');
  if (lbl) lbl.textContent = `${selectedReviewStars} / 5 — ${STAR_LABELS[selectedReviewStars]}`;
};

window.openAddReviewModal = function(orderId) {
  const ord = orders.find(o => o.id === orderId);
  if (!ord) return;
  if (reviews.some(r => r.orderId === orderId)) return showToast('तुम्ही या ऑर्डरसाठी आधीच रिव्ह्यू दिला आहे.', 'info');
  reviewOrderTargetId = orderId;
  document.getElementById('add-rev-order-lbl').textContent = `Order #${ord.id} • ${settings.name}`;
  const sel = document.getElementById('add-rev-dish-tag');
  if (sel) {
    sel.innerHTML = `<option value="">-- General Experience --</option>` + (ord.items || []).map(i => `<option value="${escapeHtml(i.name)}">${escapeHtml(i.name)}</option>`).join('');
  }
  document.getElementById('add-rev-comment').value = '';
  setAddReviewStars(5);
  document.getElementById('modal-add-review')?.classList.remove('hidden');
};

async function persistReviewsCloudMerge(oid = currentOutletId) {
  const ts = new Date().toISOString();
  safeSetLocal(`arekar_pos_${oid}_reviews`, JSON.stringify(reviews));
  if (mpCloudCache[oid]) mpCloudCache[oid].reviews = reviews;
  if (typeof cloudDb !== 'undefined' && cloudDb) {
    try {
      await cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(oid).set({ reviews, updatedAt: ts }, { merge: true });
    } catch { persistAllState(); }
  } else { persistAllState(); }
}

window.submitCustomerReview = async function() {
  const ord = orders.find(o => o.id === reviewOrderTargetId);
  if (!ord) return;
  const comment = String(document.getElementById('add-rev-comment')?.value || '').trim();
  const dishTag = String(document.getElementById('add-rev-dish-tag')?.value || '').trim();
  reviews.unshift({
    id: 'rev_' + Date.now(),
    orderId: ord.id,
    customerName: ord.customerName || 'Verified Guest',
    rating: selectedReviewStars,
    comment,
    dishTag,
    date: getLocalDateStr(),
    createdAt: new Date().toISOString(),
    reply: '',
    replyAt: '',
    hidden: false
  });
  await persistReviewsCloudMerge(currentOutletId);
  closeModal('modal-add-review');
  renderCustomerTrackedOrders();
  updateCustomerBannerRatingPill();
  showToast('⭐ धन्यवाद! तुमचा अभिप्राय सेव्ह झाला आहे.', 'success');
};

function updateCustomerBannerRatingPill() {
  const pill = document.getElementById('cust-rating-pill');
  if (!pill) return;
  const st = getOutletRatingStats(reviews);
  pill.textContent = st.count > 0 ? `⭐ ${st.avg} (${st.count} Reviews)` : '⭐ New • Reviews';
}

window.openViewReviewsModal = function(oid = currentOutletId) {
  const meta = outletRegistry.find(o => o.id === oid) || { name: settings.name };
  const snap = getCachedOutletSnapshot(oid);
  const oReviews = (Array.isArray(snap.reviews) ? snap.reviews : []).filter(r => r && !r.hidden);
  const st = getOutletRatingStats(oReviews);
  document.getElementById('view-rev-outlet-name').textContent = `⭐ ${snap.settings?.name || meta.name} — Reviews`;
  document.getElementById('view-rev-summary').innerHTML = st.count > 0 ? `
    <div class="flex items-center gap-4">
      <div class="text-center shrink-0">
        <p class="text-3xl font-black text-amber-900 leading-none">${st.avg}</p>
        <p class="text-amber-500 text-sm">${'★'.repeat(Math.round(Number(st.avg)))}${'☆'.repeat(5 - Math.round(Number(st.avg)))}</p>
        <p class="text-[10px] font-bold text-stone-600 mt-0.5">${st.count} Verified</p>
      </div>
      <div class="flex-1 space-y-1 text-[10px] font-bold text-stone-700">
        ${[5, 4, 3, 2, 1].map(k => {
          const pct = Math.round((st.dist[k] / st.count) * 100);
          return `<div class="flex items-center gap-1.5"><span class="w-4">${k}★</span><div class="flex-1 h-2 bg-amber-100 rounded-full overflow-hidden"><div style="width:${pct}%" class="h-full bg-amber-500 rounded-full"></div></div><span class="w-5 text-right">${st.dist[k]}</span></div>`;
        }).join('')}
      </div>
    </div>` : `<p class="text-center text-stone-600 font-bold">अजून कोणताही रिव्ह्यू नाही. ऑर्डर पूर्ण झाल्यावर "Track My Orders & Bills" मधून पहिला रिव्ह्यू द्या!</p>`;

  document.getElementById('view-rev-list').innerHTML = oReviews.length ? oReviews.map(r => `
    <div class="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="font-black text-stone-900">${escapeHtml(r.customerName)} <span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black ml-1">✓ Verified</span></span>
        <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black text-[10px]">${'★'.repeat(r.rating)} ${r.rating}.0</span>
      </div>
      <p class="text-[10px] text-stone-400 font-semibold">${escapeHtml(r.date)}${r.dishTag ? ` • 🍽️ ${escapeHtml(r.dishTag)}` : ''}</p>
      ${r.comment ? `<p class="text-stone-700 leading-relaxed">${escapeHtml(r.comment)}</p>` : ''}
      ${r.reply ? `<div class="mt-1.5 p-2 rounded-xl bg-orange-50 border border-orange-200 text-[11px]"><p class="font-black text-orange-900">🏪 Owner Reply:</p><p class="text-stone-700">${escapeHtml(r.reply)}</p></div>` : ''}
    </div>`).join('') : '';
  document.getElementById('modal-view-reviews')?.classList.remove('hidden');
};

function renderOwnerReviewsPanel() {
  const list = document.getElementById('owner-reviews-list');
  const pill = document.getElementById('owner-reviews-summary-pill');
  const tabBtn = document.getElementById('own-tab-reviews');
  const st = getOutletRatingStats(reviews);
  if (pill) pill.textContent = st.count > 0 ? `⭐ ${st.avg} (${st.count} Reviews)` : '⭐ New (0 Reviews)';
  if (tabBtn) tabBtn.textContent = st.count > 0 ? `⭐ Reviews (${st.count})` : '⭐ Reviews';
  if (!list) return;
  list.innerHTML = reviews.length ? reviews.map((r, idx) => `
    <div class="soft-card rounded-3xl p-4 space-y-2 ${r.hidden ? 'opacity-65 bg-red-50/40 border-red-200' : ''}">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="font-black text-sm text-stone-900">${escapeHtml(r.customerName)}</span>
          <span class="text-[10px] text-stone-500 ml-1">(#${escapeHtml(r.orderId)} • ${escapeHtml(r.date)})</span>
          ${r.hidden ? `<span class="ml-1 px-2 py-0.5 rounded bg-red-100 text-red-700 text-[9px] font-black">HIDDEN BY SA</span>` : ''}
        </div>
        <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black">${'★'.repeat(r.rating)} ${r.rating}.0</span>
      </div>
      ${r.dishTag ? `<p class="text-[11px] font-bold text-orange-700">🍽️ ${escapeHtml(r.dishTag)}</p>` : ''}
      ${r.comment ? `<p class="text-stone-700 font-medium">${escapeHtml(r.comment)}</p>` : `<p class="text-stone-400 italic">(फक्त स्टार रेटिंग दिले आहे)</p>`}
      <div class="flex gap-2 pt-1">
        <input id="own-rev-reply-${idx}" type="text" value="${escapeHtml(r.reply || '')}" placeholder="Write owner reply..." class="flex-1 px-3 py-1.5 rounded-xl border border-stone-300 bg-white" />
        <button type="button" onclick="saveOwnerReviewReply(${idx})" class="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-extrabold shrink-0">💾 Save Reply</button>
      </div>
    </div>`).join('') : `<p class="soft-card rounded-3xl p-8 text-center text-stone-500">अजून कोणताही कस्टमर रिव्ह्यू आलेला नाही. ऑर्डर पूर्ण झाल्यावर ग्राहक रिव्ह्यू देऊ शकतील.</p>`;
}

window.saveOwnerReviewReply = async function(idx) {
  if (!reviews[idx]) return;
  reviews[idx].reply = String(document.getElementById(`own-rev-reply-${idx}`)?.value || '').trim();
  reviews[idx].replyAt = new Date().toISOString();
  await persistReviewsCloudMerge(currentOutletId);
  renderOwnerReviewsPanel();
  showToast('Owner reply saved!', 'success');
};

window.openSaReviewsModal = function(oid) {
  saReviewsTargetOid = oid;
  const meta = outletRegistry.find(o => o.id === oid);
  const tgtReviews = oid === currentOutletId ? reviews : (getCachedOutletSnapshot(oid).reviews || []);
  document.getElementById('sa-rev-modal-title').textContent = `⭐ Reviews — ${meta?.name || oid}`;
  document.getElementById('sa-rev-list').innerHTML = tgtReviews.length ? tgtReviews.map((r, idx) => `
    <div class="p-3 rounded-2xl border ${r.hidden ? 'bg-red-50 border-red-200' : 'bg-stone-50 border-stone-200'} space-y-1.5">
      <div class="flex justify-between items-center gap-2">
        <span class="font-black">${escapeHtml(r.customerName)} • ${'★'.repeat(r.rating)}</span>
        <div class="flex gap-1">
          <button type="button" onclick="saToggleHideReview(${idx})" class="px-2 py-1 rounded bg-stone-800 text-white font-bold text-[10px]">${r.hidden ? '👁️ Show' : '🙈 Hide'}</button>
          <button type="button" onclick="saDeleteReview(${idx})" class="px-2 py-1 rounded bg-red-600 text-white font-bold text-[10px]">🗑️</button>
        </div>
      </div>
      <p class="text-stone-700">${escapeHtml(r.comment || '(Star rating only)')}</p>
    </div>`).join('') : `<p class="text-center text-stone-500 py-6">No reviews yet.</p>`;
  document.getElementById('modal-sa-reviews')?.classList.remove('hidden');
};

function persistSaTargetReviews(oid, arr) {
  const prefix = `arekar_pos_${oid}_`;
  safeSetLocal(prefix + 'reviews', JSON.stringify(arr));
  if (oid === currentOutletId) reviews = arr;
  if (mpCloudCache[oid]) mpCloudCache[oid].reviews = arr;
  if (cloudDb) cloudDb.collection('outlets').doc(oid).set({ reviews: arr, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
  openSaReviewsModal(oid);
  renderSuperAdminOutlets();
  if (currentRole === 'marketplace') renderMarketplaceView();
  if (currentRole === 'customer' && oid === currentOutletId) updateCustomerBannerRatingPill();
}

window.saToggleHideReview = function(idx) {
  const oid = saReviewsTargetOid;
  const arr = JSON.parse(JSON.stringify(oid === currentOutletId ? reviews : (getCachedOutletSnapshot(oid).reviews || [])));
  if (!arr[idx]) return;
  arr[idx].hidden = !arr[idx].hidden;
  persistSaTargetReviews(oid, arr);
  showToast(arr[idx].hidden ? 'Review hidden from customers.' : 'Review visible again.', 'info');
};

window.saDeleteReview = function(idx) {
  const oid = saReviewsTargetOid;
  const arr = JSON.parse(JSON.stringify(oid === currentOutletId ? reviews : (getCachedOutletSnapshot(oid).reviews || [])));
  arr.splice(idx, 1);
  persistSaTargetReviews(oid, arr);
  showToast('Review deleted.', 'info');
};
