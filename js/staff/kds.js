// =========================================================================
// KITCHEN DISPLAY SYSTEM (KDS)
// =========================================================================
function renderKitchenDashboard() {
  const wCount = Math.max(1, Math.min(30, Number(settings.waiterCount || 6)));
  const wOpts = Array.from({ length: wCount }, (_, i) => i + 1);
  const active = orders.filter(o => o.status === 'NEW' || o.status === 'PREPARING' || o.status === 'READY');
  document.getElementById('kds-orders-grid').innerHTML = active.length ? active.map(o => {
    const isPo = o.orderType === 'PREORDER' || o.source === 'PREORDER';
    return `
    <div class="${isPo ? 'preorder-card-distinct' : 'soft-card ' + (o.status === 'READY' ? 'border-emerald-400 bg-emerald-50/40' : '')} rounded-3xl p-4 space-y-2.5 text-xs">
      ${isPo ? `<div class="flex items-center justify-between gap-1 flex-wrap"><span class="px-2 py-0.5 rounded-full bg-purple-800 text-white text-[9px] font-black">📅 PRE-ORDER</span>${buildPreOrderDateBadgeHtml(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot)}</div>` : ''}
      <div class="flex justify-between font-black"><span>#${escapeHtml(o.id)} • ${escapeHtml(o.mode)} ${escapeHtml(o.tableName || '')}</span><span class="text-orange-600">${escapeHtml(o.status)}</span></div>
      <ul class="space-y-1 font-bold text-stone-800">${(o.items || []).map(i => `<li>• ${escapeHtml(i.name)} × ${i.qty}</li>`).join('')}</ul>
      <div class="flex gap-2 items-center">
        <select id="kds-w-${escapeHtml(o.id)}" class="px-2 py-2 rounded-xl border font-bold bg-white"><option value="">Waiter #</option>${wOpts.map(n => `<option value="${n}" ${Number(o.waiterNo) === n ? 'selected' : ''}>W${n}</option>`).join('')}</select>
        ${o.status !== 'READY' ? `<button type="button" onclick="kdsMarkReady('${escapeJsSingle(o.id)}')" class="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-extrabold">✅ Ready</button>`
          : `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','SERVED');renderKitchenDashboard()" class="flex-1 py-2 rounded-xl bg-purple-700 text-white font-extrabold">🍽️ Served at Table</button>`}
      </div>
    </div>`;
  }).join('') : `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">No active kitchen orders.</p>`;
}
window.kdsMarkReady = async function(orderId) {
  const o = orders.find(x => x.id === orderId); if (!o) return;
  const wVal = document.getElementById(`kds-w-${orderId}`)?.value;
  const patch = { status: 'READY' };
  if (wVal) {
    patch.waiterNo = Number(wVal);
    const w = waiters.find(x => Number(x.no) === Number(wVal));
    patch.waiterName = w ? w.name : '';
  }
  await updateOutletOrderAtomic(currentOutletId, orderId, patch);
  if (o.mode === 'DELIVERY' && settings.globalRiderPoolEnabled && settings.globalRiderAutoPush && !o.riderId && !o.poolJobId && o.paymentVerified) {
    await pushOrderToGlobalPool(orderId);
  }
  renderKitchenDashboard();
  playAlertChime();
};
