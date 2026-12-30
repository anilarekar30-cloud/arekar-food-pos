// =========================================================================
// js/orders/live-orders.js (v2.8.4)
// Fixes: Auto-remove OPEN Global Pool job when order is CANCELLED,
//        Rider buttons disabled/locked on OUT_FOR_DELIVERY, double-assign guard
// =========================================================================
function getOutletMonthlyCommissionStats(oid, monthPrefix, customOrdersList = null) {
  const meta = outletRegistry.find(o => o.id === oid) || {};
  const pct = Number(meta.commissionPct ?? 4);
  const cap = Number(meta.commissionCap ?? 2499);
  const oOrders = customOrdersList || (oid === currentOutletId ? orders : (safeReadJson(`arekar_pos_${oid}_orders`, []) || []));
  const monthlyOnlineTurnover = oOrders
    .filter(ord => (ord.date || '').startsWith(monthPrefix) && ord.status !== 'CANCELLED' && !String(ord.id || '').startsWith('POS-'))
    .reduce((sum, ord) => sum + Number(ord.grandTotal || 0), 0);
  const rawCommission = Math.round((monthlyOnlineTurnover * pct) / 100);
  return { monthlyOnlineTurnover, pct, cap, rawCommission, cappedCommission: Math.min(rawCommission, cap) };
}

function renderOwnerDashboard() {
  document.getElementById('owner-outlet-title').textContent = `${settings.name} — Owner POS`;
  const regMeta = outletRegistry.find(o => o.id === currentOutletId) || {};
  const curMonth = getLocalMonthStr();
  const stats = getOutletMonthlyCommissionStats(currentOutletId, curMonth);
  document.getElementById('owner-month-comm-badge').textContent = `📊 Month Comm (${stats.pct}%): ₹${stats.cappedCommission} / ₹${stats.cap}`;

  const gstP = document.getElementById('owner-header-gst-pill');
  if (gstP) { gstP.textContent = `GSTIN: ${settings.gstNo}`; gstP.classList.toggle('hidden', !settings.gstNo); }
  const fssaiP = document.getElementById('owner-header-fssai-pill');
  if (fssaiP) { fssaiP.textContent = `FSSAI: ${settings.fssaiNo}`; fssaiP.classList.toggle('hidden', !settings.fssaiNo); }

  const wb = document.getElementById('owner-wallet-badge');
  if (wb) { wb.classList.toggle('hidden', !regMeta.rechargeEnabled); wb.textContent = `💳 Wallet: ₹${Number(regMeta.walletBalance || 0)}`; }

  const dineInOk = isOutletDineInAllowed(currentOutletId);
  document.getElementById('own-tab-floor')?.classList.toggle('hidden', !dineInOk);
  document.getElementById('own-tab-tables')?.classList.toggle('hidden', !dineInOk);
  document.getElementById('own-tab-preorders')?.classList.toggle('hidden', !isOutletPreOrderActive(currentOutletId));
  document.getElementById('btn-owner-import-catalog')?.classList.toggle('hidden', !isFeatureReleasedForOutlet(currentOutletId));
  document.getElementById('owner-table-deposit-policy-card')?.classList.toggle('hidden', !isFeatureReleasedForOutlet(currentOutletId));
  document.getElementById('owner-waiters-card')?.classList.toggle('hidden', !isOutletWaiterAllowed(currentOutletId));

  const storeBtn = document.getElementById('btn-owner-store-toggle');
  if (storeBtn) {
    storeBtn.textContent = settings.isOpen !== false ? '● Store OPEN' : '● Store CLOSED';
    storeBtn.className = settings.isOpen !== false ? 'px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold' : 'px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-extrabold';
  }

  renderOwnerLiveOrders();
  renderOwnerDineInFloor();
  renderCounterPosMenu();
  renderOwnerPreOrdersPanel();
  renderOwnerMenuList();
  renderSchemesPanel();
  renderOwnerReviewsPanel();
  renderTablesAndBookingsPanel();
  renderRidersPanel();
  renderGstReportsPanel();
  populateOwnerSettingsForm();
}

window.toggleOutletOpenStatus = function() {
  settings.isOpen = settings.isOpen === false;
  persistAllState(); renderOwnerDashboard();
  showToast(`Store is now ${settings.isOpen ? 'OPEN' : 'CLOSED'}`, 'info');
};

window.switchOwnerTab = function(tabName) {
  ['orders', 'floor', 'pos', 'preorders', 'menu', 'schemes', 'reviews', 'tables', 'riders', 'reports', 'settings'].forEach(t => {
    document.getElementById(`owner-panel-${t}`)?.classList.toggle('hidden', t !== tabName);
    const btn = document.getElementById(`own-tab-${t}`);
    if (!btn) return;
    btn.className = t === tabName
      ? 'px-3.5 py-2 rounded-2xl bg-orange-600 text-white text-xs font-extrabold'
      : 'px-3.5 py-2 rounded-2xl bg-white border border-stone-200 text-stone-700 text-xs font-extrabold';
  });
};

window.renderOwnerLiveOrders = function() {
  const poCount = orders.filter(o => (o.orderType === 'PREORDER' || o.source === 'PREORDER') && o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length;
  const poBtn = document.getElementById('ofilt-PREORDER');
  if (poBtn) poBtn.textContent = poCount > 0 ? `📅 Special Pre-Orders (${poCount})` : '📅 Special Pre-Orders';

  ['ALL', 'PREORDER', 'NEW', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'SERVED', 'DELIVERED'].forEach(f => {
    const b = document.getElementById(`ofilt-${f}`);
    if (b) {
      b.classList.toggle('ring-2', ownerOrderFilter === f);
      b.classList.toggle('ring-orange-500', ownerOrderFilter === f && f !== 'PREORDER');
      b.classList.toggle('ring-purple-700', ownerOrderFilter === f && f === 'PREORDER');
    }
  });

  const list = document.getElementById('owner-orders-list');
  if (!list) return;
  const filtered = orders.filter(o => {
    if (ownerOrderFilter === 'ALL') return true;
    if (ownerOrderFilter === 'PREORDER') return o.orderType === 'PREORDER' || o.source === 'PREORDER';
    return o.status === ownerOrderFilter;
  });

  const wCount = Math.max(1, Math.min(30, Number(settings.waiterCount || 6)));
  const wOpts = Array.from({ length: wCount }, (_, i) => i + 1);
  const poolOn = Boolean(settings.globalRiderPoolEnabled && globalPoolMasterEnabled);

  list.innerHTML = filtered.length ? filtered.map(o => {
    const isPo = o.orderType === 'PREORDER' || o.source === 'PREORDER';
    const isDel = o.mode === 'DELIVERY';
    const isDispatchedOrDone = ['OUT_FOR_DELIVERY', 'DELIVERED', 'SERVED', 'CANCELLED'].includes(o.status);
    const poolJob = o.poolJobId ? deliveryPoolJobs.find(j => j.id === o.poolJobId) : null;
    const isPoolLocked = Boolean(poolJob && ['ACCEPTED', 'PICKED_UP', 'DELIVERED'].includes(poolJob.poolStatus));
    const hasOwnRider = Boolean(o.riderId && o.riderType !== 'GLOBAL');

    const cardCls = isPo
      ? 'preorder-card-distinct rounded-3xl p-4 space-y-2.5 text-xs'
      : `soft-card rounded-3xl p-4 space-y-2.5 text-xs ${o.status === 'NEW' ? 'border-amber-400 ring-1 ring-amber-300' : ''}`;

    const upiVerifyBtn = (o.paymentMethod !== 'COD' && o.utr && o.utr !== 'CASH' && o.utr !== 'COUNTER' && o.utr !== 'WAITER' && o.status !== 'CANCELLED')
      ? `<button type="button" onclick="toggleVerifyOrderPayment('${escapeJsSingle(o.id)}')" class="px-2.5 py-1 rounded-xl text-[10px] font-black border ${o.paymentVerified ? 'bg-emerald-100 text-emerald-800 border-emerald-400' : 'bg-amber-100 text-amber-950 border-amber-400'}">${o.paymentVerified ? '✓ UPI Verified' : '⚠️ Verify UPI'}</button>`
      : '';

    let riderControls = '';
    if (isDel) {
      if (isDispatchedOrDone) {
        riderControls = `
          <div class="p-2.5 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-between gap-2 text-[11px] font-bold text-stone-600">
            <span>🛵 ${o.riderName ? `${escapeHtml(o.riderName)} (${escapeHtml(o.riderType || 'OWN')})` : 'Unassigned'}</span>
            <span class="px-2 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-black">🔒 ${escapeHtml(o.status)}</span>
          </div>`;
      } else {
        riderControls = `
          <div class="p-2.5 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center gap-1.5">
            <select ${isPoolLocked || poolJob ? 'disabled' : ''} onchange="assignOwnRiderToOrder('${escapeJsSingle(o.id)}', this.value)" class="px-2 py-1 rounded-lg border border-sky-300 text-[10px] font-bold bg-white disabled:opacity-50 disabled:cursor-not-allowed">
              <option value="">-- Assign Own Rider --</option>
              ${(Array.isArray(riders) ? riders : []).map(r => `<option value="${escapeHtml(r.id)}" ${o.riderId === r.id ? 'selected' : ''}>🛵 ${escapeHtml(r.name)} (₹${r.feePerOrder || 35})</option>`).join('')}
            </select>
            ${poolJob ? `
              <span class="px-2 py-1 rounded-lg bg-sky-700 text-white text-[10px] font-black">🌐 Pool: ${escapeHtml(poolJob.poolStatus)}${poolJob.assignedRiderName ? ' • ' + escapeHtml(poolJob.assignedRiderName) : ''}</span>
              ${poolJob.poolStatus === 'OPEN' ? `<button type="button" onclick="cancelGlobalPoolJob('${escapeJsSingle(poolJob.id)}')" class="px-2 py-1 rounded-lg bg-red-100 text-red-700 text-[10px] font-bold">Withdraw</button>` : ''}
            ` : (poolOn ? `<button type="button" ${hasOwnRider ? 'disabled' : ''} onclick="pushOrderToGlobalPool('${escapeJsSingle(o.id)}')" class="px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[10px] font-extrabold disabled:opacity-45 disabled:cursor-not-allowed">🌐 Push to Global Pool</button>` : `<span class="text-[10px] font-bold text-stone-500">Global Pool OFF</span>`)}
          </div>`;
      }
    }

    return `
      <div class="${cardCls}">
        ${isPo ? `<div class="flex items-center justify-between gap-2 flex-wrap pb-1 border-b border-purple-200/80"><span class="px-2.5 py-0.5 rounded-full bg-purple-800 text-white text-[10px] font-black tracking-wide">📅 SPECIAL PRE-ORDER</span>${buildPreOrderDateBadgeHtml(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot)}</div>` : ''}
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="font-black text-sm text-stone-900">#${escapeHtml(o.id)} • ${escapeHtml(o.customerName)}</span>
          <div class="flex items-center gap-1.5">${upiVerifyBtn}<span class="px-2.5 py-0.5 rounded-full ${isPo ? 'bg-purple-200 text-purple-950' : (o.status === 'OUT_FOR_DELIVERY' ? 'bg-sky-100 text-sky-900' : 'bg-orange-100 text-orange-800')} font-extrabold text-[10px]">${escapeHtml(o.status)}</span></div>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-stone-600">
          ${buildPhoneActionHtml(o.customerPhone, o.customerName, false)}
          <span>• <strong>${escapeHtml(o.mode)}</strong> ${o.tableName ? `(${escapeHtml(o.tableName)})` : ''}</span>
          <span>• <strong>${escapeHtml(o.paymentMethod)}${o.isPrepaidDelivery ? ' PREPAID' : ''}</strong> ${o.utr && o.utr !== 'CASH' ? `(UTR: ${escapeHtml(o.utr)})` : ''}</span>
        </div>
        ${o.address ? `<p class="text-stone-700 font-semibold">🏠 ${escapeHtml(o.address)}</p>` : ''}
        ${o.gpsUrl ? `<a href="${escapeHtml(o.gpsUrl)}" target="_blank" rel="noopener" class="inline-block text-blue-700 font-extrabold underline">📍 Open GPS Location Link</a>` : ''}
        <ul class="space-y-0.5 ${isPo ? 'bg-white/85 border border-purple-200' : 'bg-stone-50'} p-2.5 rounded-xl text-stone-800">${(o.items || []).map(i => `<li>• ${escapeHtml(i.name)} × ${i.qty} = ₹${i.price * i.qty}</li>`).join('')}</ul>
        ${riderControls}
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div>
            <span class="font-black text-sm text-stone-900">₹${o.grandTotal}</span>
            ${Number(o.balanceDue || 0) > 0 ? `<span class="ml-1.5 text-[10px] font-black text-orange-700">(Paid ₹${o.onlinePaid || 0} • Due ₹${o.balanceDue})</span>` : ''}
          </div>
          <div class="flex gap-1.5 flex-wrap items-center">
            ${o.mode === 'DINEIN' ? `<select onchange="assignWaiterToOrder('${escapeJsSingle(o.id)}', this.value)" class="px-2 py-1 rounded-lg border text-[10px] font-bold bg-white"><option value="">Waiter #</option>${wOpts.map(n => `<option value="${n}" ${Number(o.waiterNo) === n ? 'selected' : ''}>W${n}</option>`).join('')}</select>` : ''}
            ${o.status === 'NEW' ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','PREPARING')" class="px-2.5 py-1.5 rounded-xl bg-amber-500 text-stone-950 font-extrabold">Approve → Kitchen</button>` : ''}
            ${o.status === 'PREPARING' ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','READY')" class="px-2.5 py-1.5 rounded-xl bg-blue-600 text-white font-extrabold">Ready</button>` : ''}
            ${o.status === 'READY' && isDel ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','OUT_FOR_DELIVERY')" class="px-2.5 py-1.5 rounded-xl bg-sky-700 text-white font-extrabold">🛵 Out for Delivery</button>` : ''}
            ${o.status === 'READY' && o.mode === 'DINEIN' ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','SERVED')" class="px-2.5 py-1.5 rounded-xl bg-purple-700 text-white font-extrabold">🍽️ Served</button>` : ''}
            ${o.status !== 'DELIVERED' && o.status !== 'CANCELLED' ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','DELIVERED')" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold">🔒 Close/Done</button>` : ''}
            <button type="button" onclick="printOrderReceipt('${escapeJsSingle(o.id)}','KOT')" class="px-2 py-1.5 rounded-xl bg-stone-200 font-extrabold">🧾 KOT</button>
            <button type="button" onclick="printOrderReceipt('${escapeJsSingle(o.id)}','BILL')" class="px-2 py-1.5 rounded-xl bg-stone-900 text-white font-extrabold">🖨️ Bill</button>
            ${o.status !== 'DELIVERED' && o.status !== 'CANCELLED' ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','CANCELLED')" class="px-2 py-1.5 rounded-xl bg-red-50 text-red-600 font-bold">✕</button>` : ''}
          </div>
        </div>
      </div>`;
  }).join('') : `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">No orders in this filter.</p>`;
};

window.assignWaiterToOrder = async function(orderId, wNo) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  const wObj = waiters.find(w => Number(w.no) === Number(wNo));
  await updateOutletOrderAtomic(currentOutletId, orderId, {
    waiterNo: wNo ? Number(wNo) : null,
    waiterName: wObj ? wObj.name : ''
  });
  renderOwnerLiveOrders();
  showToast(`Waiter #${wNo} assigned to #${orderId}`, 'success');
};

window.updateOrderStatus = async function(orderId, status) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  if (o.mode === 'DELIVERY' && status === 'PREPARING' && o.paymentMethod !== 'COD' && !o.paymentVerified) {
    const go = confirm('या Home Delivery ऑर्डरचे UPI पेमेंट अद्याप Verify केलेले नाही. तरीही किचनमध्ये पाठवायची का?');
    if (!go) return;
  }

  // If order is CANCELLED and has an OPEN Global Pool job, auto-withdraw it so riders cannot accept it!
  if (status === 'CANCELLED' && o.poolJobId) {
    const poolJob = deliveryPoolJobs.find(j => j.id === o.poolJobId);
    if (poolJob && poolJob.poolStatus === 'OPEN') {
      try {
        if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(o.poolJobId).delete();
        else {
          deliveryPoolJobs = deliveryPoolJobs.filter(j => j.id !== o.poolJobId);
          safeSetLocal('arekar_delivery_pool_v28', JSON.stringify(deliveryPoolJobs));
        }
      } catch (e) { console.warn('Pool auto-withdraw error:', e); }
    }
  }

  const patch = { status };
  if (status === 'CANCELLED' && o.poolJobId) {
    patch.poolJobId = '';
  }
  if (status === 'DELIVERED') {
    patch.balanceDue = 0;
    patch.paymentStatus = 'PAID';
    patch.deliveredAt = new Date().toISOString();
    if (o.mode === 'DELIVERY' && !o.payoutStatus) patch.payoutStatus = 'DUE';
  }
  await updateOutletOrderAtomic(currentOutletId, orderId, patch);
  if (status === 'READY' && o.mode === 'DELIVERY' && settings.globalRiderPoolEnabled && settings.globalRiderAutoPush && !o.riderId && !o.poolJobId && o.paymentVerified) {
    await pushOrderToGlobalPool(orderId);
  }
  renderOwnerLiveOrders();
  if (typeof renderOwnerDineInFloor === 'function') renderOwnerDineInFloor();
  if (typeof renderGstReportsPanel === 'function') renderGstReportsPanel();
  if (typeof renderOwnerRiderReports === 'function') renderOwnerRiderReports();
  showToast(`Order #${orderId} → ${status}`, 'success');
};
