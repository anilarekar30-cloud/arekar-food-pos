// =========================================================================
// QUICK COUNTER WALK-IN POS BILLING
// =========================================================================
// Walk-In POS
window.renderCounterPosMenu = function() {
  const grid = document.getElementById('pos-quick-menu-grid');
  if (!grid) return;
  const q = String(document.getElementById('pos-menu-search')?.value || '').trim().toLowerCase();
  grid.innerHTML = menu.filter(m => m && m.enabled !== false && m.available !== false && (!q || String(m.name || '').toLowerCase().includes(q))).map(m => `
    <button type="button" onclick="addItemToPosCart('${escapeJsSingle(m.id)}')" class="p-2.5 rounded-2xl border border-stone-200 hover:border-orange-500 bg-stone-50 text-left">
      <p class="font-extrabold text-xs text-stone-900 line-clamp-1">${escapeHtml(m.name)}</p>
      <p class="text-xs font-black text-orange-600">₹${m.price}</p>
    </button>`).join('');
  const tblSel = document.getElementById('pos-table-select');
  if (tblSel) tblSel.innerHTML = diningTables.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('');
  renderPosCart();
};

window.addItemToPosCart = function(dishId) {
  const d = menu.find(m => String(m.id) === String(dishId));
  if (!d) return;
  const ex = posCart.find(c => String(c.id) === String(dishId));
  if (ex) ex.qty += 1;
  else posCart.push({ id: d.id, name: d.name, price: Number(d.price), packing: 0, gstPct: Number(d.gstPct ?? getDefaultGstPct()), qty: 1 });
  renderPosCart();
};

function renderPosCart() {
  const total = posCart.reduce((s, i) => s + (i.price * i.qty), 0);
  document.getElementById('pos-grand-total').textContent = `₹${total}`;
  document.getElementById('pos-cart-list').innerHTML = posCart.length ? posCart.map((i, idx) => `
    <div class="flex justify-between p-2 rounded-xl bg-stone-50 border"><span>${escapeHtml(i.name)} × ${i.qty}</span><span class="font-black">₹${i.price * i.qty} <button type="button" onclick="posCart.splice(${idx},1);renderPosCart()" class="text-red-600 ml-1">✕</button></span></div>`).join('') : `<p class="text-stone-400 text-center py-4">Tap dishes on left.</p>`;
}

window.submitPosWalkInSale = function() {
  if (!posCart.length) return showToast('Add items first.', 'error');
  const subtotal = posCart.reduce((s, i) => s + (i.price * i.qty), 0);
  const mode = document.getElementById('pos-order-type').value;
  const pay = document.getElementById('pos-pay-mode').value;
  const tableName = mode === 'DINEIN' ? document.getElementById('pos-table-select').value : '';
  const ord = {
    id: 'POS-' + Math.floor(100000 + Math.random() * 900000),
    date: getLocalDateStr(), createdIso: new Date().toISOString(),
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    customerName: String(document.getElementById('pos-cust-name').value || '').trim() || (mode === 'DINEIN' ? `${tableName} Guest` : 'Walk-In Guest'),
    customerPhone: String(document.getElementById('pos-cust-phone').value || '').trim() || '',
    mode, tableName, paymentMethod: pay, onlinePaid: 0, balanceDue: pay === 'PENDING_CASH' ? subtotal : 0,
    utr: 'COUNTER', items: JSON.parse(JSON.stringify(posCart)),
    subtotal, discount: 0, packing: 0, delivery: 0,
    gstAmount: calcOrderGstBreakdown(posCart), grandTotal: subtotal,
    status: mode === 'DINEIN' ? 'PREPARING' : 'DELIVERED', source: 'POS'
  };
  orders.unshift(ord);
  lastKnownOrderIds.add(ord.id);
  document.getElementById('pos-cust-name').value = '';
  document.getElementById('pos-cust-phone').value = '';
  persistAllState(); posCart = []; renderPosCart(); renderOwnerLiveOrders(); renderOwnerDineInFloor(); renderGstReportsPanel();
  showToast(`Bill #${ord.id} created (₹${subtotal})!`, 'success');
};
