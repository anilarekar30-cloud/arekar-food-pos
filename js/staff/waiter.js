// =========================================================================
// WAITER / CAPTAIN MANAGEMENT & TABLE ORDERING PORTAL (v2.9.0 - Safe Txn)
// =========================================================================
window.addOutletWaiter = function() {
  const name = String(document.getElementById('new-waiter-name').value || '').trim();
  const no = Number(document.getElementById('new-waiter-no').value || waiters.length + 1);
  const phone = String(document.getElementById('new-waiter-phone').value || '').trim();
  const pin = String(document.getElementById('new-waiter-pin').value || '').trim();
  if (!name || pin.length < 4) return showToast('Enter waiter name & min 4-digit PIN.', 'error');
  waiters.push({ id: 'w_' + Date.now(), name, no, phone, pin });
  persistAllState(); renderRidersPanel(); showToast(`Waiter #${no} (${name}) added!`, 'success');
};

function renderWaiterPortal() {
  document.getElementById('waiter-portal-heading').textContent = loggedInWaiter ? `Waiter #${loggedInWaiter.no} — ${loggedInWaiter.name}` : 'Waiter Table Ordering';
  const tblSel = document.getElementById('waiter-table-select');
  tblSel.innerHTML = diningTables.map(t => `<option value="${escapeHtml(t.name)}" ${waiterSelectedTableName === t.name ? 'selected' : ''}>🪑 ${escapeHtml(t.name)}</option>`).join('');
  document.getElementById('waiter-cart-table-lbl').textContent = waiterSelectedTableName;
  const q = String(document.getElementById('waiter-menu-search')?.value || '').trim().toLowerCase();
  document.getElementById('waiter-menu-grid').innerHTML = menu.filter(m => m && m.enabled !== false && m.available !== false && (!q || `${m.name} ${m.marathi || ''}`.toLowerCase().includes(q))).map(m => `
    <button type="button" onclick="waiterAddDish('${escapeJsSingle(m.id)}')" class="p-2.5 rounded-2xl border bg-stone-50 hover:border-purple-500 text-left text-xs">
      <p class="font-extrabold line-clamp-1">${escapeHtml(m.name)}</p><p class="text-purple-700 font-black">₹${m.price}</p>
    </button>`).join('');
  const total = waiterCart.reduce((s, i) => s + i.price * i.qty, 0);
  document.getElementById('waiter-cart-total').textContent = `₹${total}`;
  document.getElementById('waiter-cart-list').innerHTML = waiterCart.length ? waiterCart.map((i, idx) => `<div class="flex justify-between p-2 rounded-xl bg-stone-50 border"><span>${escapeHtml(i.name)} × ${i.qty}</span><span class="font-black">₹${i.price * i.qty} <button type="button" onclick="waiterCart.splice(${idx},1);renderWaiterPortal()" class="text-red-600 ml-1">✕</button></span></div>`).join('') : `<p class="text-stone-400 text-center py-3">बोलून किंवा टॅप करून पदार्थ जोडा.</p>`;
  const active = orders.filter(o => o.mode === 'DINEIN' && o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
  document.getElementById('waiter-active-orders-list').innerHTML = active.map(o => `
    <div class="p-2.5 rounded-xl border ${o.status === 'READY' ? 'bg-emerald-50 border-emerald-400' : 'bg-stone-50'} flex justify-between items-center gap-2">
      <div><p class="font-black">${escapeHtml(o.tableName)} • #${escapeHtml(o.id)}</p><p class="text-[10px]">${escapeHtml(o.status)} • ₹${o.grandTotal}</p></div>
      ${o.status === 'READY' ? `<button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','SERVED');renderWaiterPortal()" class="px-2.5 py-1.5 rounded-xl bg-purple-700 text-white font-extrabold">🍽️ Mark Served</button>` : ''}
    </div>`).join('') || `<p class="text-stone-400">No active table orders.</p>`;
}
window.waiterAddDish = function(id) {
  const d = menu.find(m => String(m.id) === String(id)); if (!d) return;
  const ex = waiterCart.find(c => String(c.id) === String(id));
  if (ex) ex.qty += 1; else waiterCart.push({ id: d.id, name: d.name, price: Number(d.price), packing: 0, gstPct: Number(d.gstPct ?? getDefaultGstPct()), qty: 1 });
  renderWaiterPortal();
};
window.submitWaiterOrderToKitchen = async function() {
  if (!waiterCart.length) return showToast('Add items first.', 'error');
  const total = waiterCart.reduce((s, i) => s + i.price * i.qty, 0);
  const ord = {
    id: 'ORD-' + Math.floor(100000 + Math.random() * 900000),
    date: getLocalDateStr(), createdIso: new Date().toISOString(),
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    customerName: `${waiterSelectedTableName} Guest`, customerPhone: '',
    mode: 'DINEIN', tableName: waiterSelectedTableName, paymentMethod: 'COD',
    onlinePaid: 0, balanceDue: total, paymentStatus: 'PENDING_CASH', utr: 'WAITER',
    items: JSON.parse(JSON.stringify(waiterCart)), subtotal: total, discount: 0, packing: 0, delivery: 0,
    gstAmount: calcOrderGstBreakdown(waiterCart), grandTotal: total,
    status: 'PREPARING', source: 'WAITER',
    waiterNo: loggedInWaiter ? loggedInWaiter.no : 1, waiterName: loggedInWaiter ? loggedInWaiter.name : 'Captain'
  };
  orders.unshift(ord);
  lastKnownOrderIds.add(ord.id);
  if (typeof cloudDb !== 'undefined' && cloudDb) {
    const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(currentOutletId);
    try {
      await cloudDb.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const data = snap.exists ? snap.data() : {};
        const list = Array.isArray(data.orders) ? [ord, ...data.orders.filter(x => x.id !== ord.id)] : [ord];
        tx.set(ref, { orders: list, updatedAt: new Date().toISOString() }, { merge: true });
      });
      safeSetLocal(`arekar_pos_${currentOutletId}_orders`, JSON.stringify(orders));
    } catch {
      persistAllState();
    }
  } else {
    persistAllState();
  }
  waiterCart = []; renderWaiterPortal();
  showToast(`Order sent to Kitchen for ${waiterSelectedTableName}!`, 'success');
};
