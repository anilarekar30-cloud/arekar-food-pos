// =========================================================================
// PRIVACY-SAFE CUSTOMER ORDER TRACKER
// Empty search shows ONLY orders placed in this browser session.
// =========================================================================
window.openCustomerOrderTracker = function(prefill = '') {
  const inp = document.getElementById('tracker-phone-input');
  if (inp && prefill) inp.value = prefill;
  renderCustomerTrackedOrders();
  document.getElementById('modal-tracker')?.classList.remove('hidden');
};

window.renderCustomerTrackedOrders = function() {
  const q = String(document.getElementById('tracker-phone-input')?.value || '').trim().toLowerCase();
  const list = document.getElementById('tracker-orders-list');
  if (!list) return;
  const matched = q
    ? orders.filter(o =>
        String(o.customerPhone || '').includes(q) ||
        String(o.id || '').toLowerCase().includes(q) ||
        (q.startsWith('table') && String(o.tableName || '').toLowerCase() === q)
      )
    : orders.filter(o => mySessionOrderIds.has(o.id));

  if (!matched.length) {
    list.innerHTML = `<p class="text-stone-500 text-center py-4">${q ? 'कोणतीही ऑर्डर सापडली नाही.' : 'तुमचा 10-अंकी मोबाईल नंबर किंवा Order ID टाकून सर्च करा.'}</p>`;
    return;
  }

  const stepIdxMap = { NEW: 0, PREPARING: 1, READY: 2, OUT_FOR_DELIVERY: 3, SERVED: 3, DELIVERED: 4, CANCELLED: -1 };
  list.innerHTML = matched.map(o => {
    const isPo = o.orderType === 'PREORDER' || o.source === 'PREORDER';
    const isDel = o.mode === 'DELIVERY';
    const steps = isDel ? ['Counter', 'Kitchen', 'Ready', 'On Way', 'Done'] : ['Counter', 'Kitchen', 'Waiter', 'Served', 'Closed'];
    const sIdx = stepIdxMap[o.status] ?? 0;
    const statusBar = o.status === 'CANCELLED'
      ? `<span class="px-2 py-0.5 rounded bg-red-100 text-red-700 font-extrabold text-[10px]">CANCELLED ${escapeHtml(o.cancelReason || '')}</span>`
      : `<div class="grid grid-cols-5 gap-1 my-1.5">${steps.map((lbl, i) => `<div class="space-y-0.5"><div class="h-1.5 rounded-full ${i <= sIdx ? (isPo ? 'bg-purple-600' : 'bg-orange-500') : 'bg-stone-200'}"></div><p class="text-[9px] font-bold text-center ${i <= sIdx ? (isPo ? 'text-purple-800' : 'text-orange-700') : 'text-stone-400'}">${lbl}</p></div>`).join('')}</div>`;
    const dueText = o.status === 'CANCELLED'
      ? 'CANCELLED'
      : (o.paymentVerified || o.status === 'DELIVERED' ? `PAID ₹${o.grandTotal}` : (Number(o.balanceDue || 0) > 0 ? `DUE ₹${o.balanceDue}` : `UTR VERIFYING`));
    const existingRev = reviews.find(r => r.orderId === o.id);
    const canRate = o.status === 'SERVED' || o.status === 'DELIVERED';
    const revBtn = existingRev
      ? `<span class="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-black">⭐ Rated ${existingRev.rating}/5</span>`
      : (canRate ? `<button type="button" onclick="openAddReviewModal('${escapeJsSingle(o.id)}')" class="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-stone-950 text-[10px] font-black">⭐ Rate & Review</button>` : '');
    return `
      <div class="p-3 rounded-2xl ${isPo ? 'preorder-card-distinct' : 'bg-stone-50 border border-stone-200'} space-y-1.5">
        ${isPo ? `<div class="flex items-center justify-between gap-2 flex-wrap"><span class="px-2 py-0.5 rounded-full bg-purple-800 text-white text-[9px] font-black">📅 SPECIAL PRE-ORDER</span>${buildPreOrderDateBadgeHtml(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot)}</div>` : ''}
        <div class="flex flex-wrap items-center justify-between gap-1 font-black">
          <span>#${escapeHtml(o.id)} • ${escapeHtml(o.mode)} ${o.tableName ? `(${escapeHtml(o.tableName)})` : ''}</span>
          <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px]">${o.status === 'NEW' ? '⏳ Pending Counter Approval' : escapeHtml(o.status)}</span>
        </div>
        ${statusBar}
        <p class="text-stone-700">${(o.items || []).map(i => `${escapeHtml(i.name)} ×${i.qty}`).join(', ')}</p>
        ${o.riderName ? `<p class="text-[11px] font-bold text-sky-800">🛵 Rider: ${escapeHtml(o.riderName)} ${buildPhoneActionHtml(o.riderPhone, o.riderName, true)}</p>` : ''}
        ${o.waiterNo ? `<p class="text-[10px] font-bold text-purple-700">🧑‍🍳 Waiter #${o.waiterNo} ${escapeHtml(o.waiterName || '')}</p>` : ''}
        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1">
          <span class="font-black text-stone-900">Total: ₹${o.grandTotal}</span>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${revBtn}
            <span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">${dueText}</span>
            <button type="button" onclick="printOrderReceipt('${escapeJsSingle(o.id)}', 'BILL')" class="px-2 py-1 rounded-lg bg-stone-900 text-white text-[10px] font-extrabold">🖨️ Bill</button>
          </div>
        </div>
      </div>`;
  }).join('');
};
