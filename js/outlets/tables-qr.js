// =========================================================================
// TABLES, QR LINKS, RESERVATIONS, AUTO-CANCEL & LIVE DINE-IN FLOOR (v2.9.1)
// Added: Itemized Combined Bill Preview, Print Combined Bill, & Dynamic UPI QR
// =========================================================================
window.renderOwnerDineInFloor = function() {
  const grid = document.getElementById('owner-dinein-floor-grid');
  if (!grid) return;
  grid.innerHTML = diningTables.map(t => {
    const activeOrds = orders.filter(o => o.mode === 'DINEIN' && o.tableName === t.name && o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
    const combined = activeOrds.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const hasNew = activeOrds.some(o => o.status === 'NEW');
    const isFree = activeOrds.length === 0;
    const cardColor = isFree ? 'bg-emerald-50 border-emerald-300' : (hasNew ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300' : 'bg-orange-50 border-orange-300');
    return `
      <div class="rounded-3xl border p-4 space-y-2 text-xs ${cardColor}">
        <div class="flex items-center justify-between">
          <h4 class="font-black text-sm text-stone-900">🪑 ${escapeHtml(t.name)}</h4>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${isFree ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-stone-950'}">${isFree ? '● FREE' : (hasNew ? '⏳ APPROVAL' : 'OCCUPIED')}</span>
        </div>
        <p class="text-[11px] text-stone-600">${escapeHtml(t.zone || 'Main Hall')} • ${t.seats} Seats</p>
        ${!isFree ? `
          <div class="p-2.5 rounded-xl bg-white/90 border space-y-1">
            <p class="font-bold">${activeOrds.length} Running Order(s) • Total: <strong class="text-orange-700">₹${combined}</strong></p>
            ${activeOrds.map(o => `<p class="text-[10px] text-stone-600">#${escapeHtml(o.id)}: ${escapeHtml(o.status)} (₹${o.grandTotal})</p>`).join('')}
          </div>
          <div class="flex gap-1.5 flex-wrap">
            ${hasNew ? `<button type="button" onclick="approveAllTableOrders('${escapeJsSingle(t.name)}')" class="flex-1 py-2 rounded-xl bg-amber-500 text-stone-950 font-extrabold">Approve All → Kitchen</button>` : ''}
            <button type="button" onclick="openCloseTableModal('${escapeJsSingle(t.name)}')" class="flex-1 py-2 rounded-xl bg-stone-900 text-amber-300 font-extrabold">🔒 Close Table (₹${combined})</button>
          </div>` : `<p class="text-[11px] font-bold text-emerald-800 pt-2">Ready for guests.</p>`}
      </div>`;
  }).join('');
};

window.approveAllTableOrders = async function(tableName) {
  const targetIds = orders.filter(o => o.mode === 'DINEIN' && o.tableName === tableName && o.status === 'NEW').map(o => o.id);
  for (const oid of targetIds) {
    await updateOutletOrderAtomic(currentOutletId, oid, { status: 'PREPARING' });
  }
  renderOwnerDineInFloor(); renderOwnerLiveOrders();
  showToast(`${tableName} च्या सर्व ऑर्डर्स किचनमध्ये पाठवल्या!`, 'success');
};

window.toggleCloseTableDynamicQr = function() {
  const payMode = document.getElementById('close-tbl-pay-mode')?.value || 'CASH';
  const qrBox = document.getElementById('close-tbl-dynamic-qr-box');
  if (!qrBox) return;
  const isUpi = String(payMode).toUpperCase().includes('UPI') || String(payMode).toUpperCase().includes('ONLINE');
  qrBox.classList.toggle('hidden', !isUpi);
};

window.printCombinedTableBill = function(tableName) {
  const activeOrds = orders.filter(o => o.mode === 'DINEIN' && o.tableName === tableName && o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
  if (!activeOrds.length) return showToast('या टेबलवर कोणतीही चालू ऑर्डर नाही.', 'info');
  const allItems = [];
  activeOrds.forEach(o => (o.items || []).forEach(i => allItems.push(i)));
  const total = activeOrds.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const paidOnline = activeOrds.reduce((s, o) => s + Number(o.onlinePaid || 0), 0);
  const due = Math.max(0, total - paidOnline);
  const gstTotal = allItems.reduce((s, i) => {
    const line = Number(i.price || 0) * Number(i.qty || 1);
    const pct = Number(i.gstPct ?? getDefaultGstPct());
    return s + (pct > 0 ? line - (line / (1 + pct / 100)) : 0);
  }, 0);

  const area = document.getElementById('print-receipt-area');
  if (!area) return;
  area.innerHTML = `<div style="font-family:Inter,Arial,sans-serif;font-size:12px;color:#000;">
    <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;">
      <h2 style="font-size:16px;font-weight:900;margin:0;">${escapeHtml(settings.name)}</h2>
      <p style="margin:2px 0;">${escapeHtml(settings.address || '')}</p>
      <p style="margin:2px 0;">Ph: ${escapeHtml(settings.phone || '')}</p>
      ${settings.gstNo ? `<p style="margin:2px 0;font-weight:800;">GSTIN: ${escapeHtml(settings.gstNo)}</p>` : ''}
      ${settings.fssaiNo ? `<p style="margin:2px 0;font-weight:800;">FSSAI Lic No: ${escapeHtml(settings.fssaiNo)}</p>` : ''}
      <p style="margin:4px 0 0;font-weight:900;">COMBINED TABLE BILL (TAX INVOICE)</p>
    </div>
    <p><strong>Table:</strong> ${escapeHtml(tableName)} | <strong>Orders:</strong> ${activeOrds.length}</p>
    <p><strong>IDs:</strong> ${activeOrds.map(o => '#' + escapeHtml(o.id)).join(', ')}</p>
    <p><strong>Date:</strong> ${escapeHtml(getLocalDateStr())}</p>
    <table style="width:100%;border-top:1px dashed #000;border-bottom:1px dashed #000;margin:8px 0;font-size:11px;">
      <thead><tr><th align="left">Item</th><th align="center">Qty</th><th align="right">Rate</th><th align="right">Amt</th></tr></thead>
      <tbody>${allItems.map(i => `<tr><td>${escapeHtml(i.name)}</td><td align="center">${i.qty}</td><td align="right">₹${i.price}</td><td align="right">₹${Number(i.price) * Number(i.qty)}</td></tr>`).join('')}</tbody>
    </table>
    <p style="display:flex;justify-content:space-between;font-size:11px;"><span>Incl. GST Total:</span><span>₹${gstTotal.toFixed(2)}</span></p>
    <p style="display:flex;justify-content:space-between;font-size:14px;font-weight:900;border-top:1px solid #000;padding-top:4px;margin-top:4px;"><span>GRAND TOTAL:</span><span>₹${total}</span></p>
    ${paidOnline > 0 ? `<p style="display:flex;justify-content:space-between;"><span>Already Paid Online:</span><span>-₹${paidOnline}</span></p>` : ''}
    <p style="display:flex;justify-content:space-between;font-size:15px;font-weight:900;"><span>BALANCE DUE:</span><span>₹${due}</span></p>
    <p style="margin-top:6px;text-align:center;font-size:11px;">Thank You! Visit Again 🙏</p>
  </div>`;
  document.body.classList.add('printing-receipt');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-receipt'), 400);
};

window.openCloseTableModal = function(tableName) {
  closeTableTargetName = tableName;
  const activeOrds = orders.filter(o => o.mode === 'DINEIN' && o.tableName === tableName && o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
  const total = activeOrds.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const paidOnline = activeOrds.reduce((s, o) => s + Number(o.onlinePaid || 0), 0);
  const due = Math.max(0, total - paidOnline);

  const itemizedHtml = activeOrds.map(o => `
    <div class="p-2 rounded-xl bg-stone-50 border border-stone-200 space-y-1">
      <div class="flex justify-between items-center text-[10px] font-black text-stone-500">
        <span>#${escapeHtml(o.id)} (${escapeHtml(o.paymentMethod || 'COD')})</span>
        <span class="text-stone-900">₹${o.grandTotal}</span>
      </div>
      ${(o.items || []).map(i => `
        <div class="flex justify-between text-[11px] font-semibold text-stone-800">
          <span>• ${escapeHtml(i.name)} × ${i.qty}</span>
          <span>₹${Number(i.price) * Number(i.qty)}</span>
        </div>`).join('')}
    </div>`).join('');

  const upiId = typeof cleanUpiId === 'function' ? (cleanUpiId(settings.upiId) || 'arekarfood@upi') : (settings.upiId || 'arekarfood@upi');
  const upiUri = (typeof buildUpiPayUri === 'function')
    ? buildUpiPayUri(upiId, settings.name || 'Outlet', due, `${tableName} Bill`, settings.upiAccountType === 'MERCHANT' ? 'MERCHANT' : 'PERSONAL', false, true)
    : `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(settings.name || 'Outlet')}&am=${due}&cu=INR`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}`;

  const payModeSel = document.getElementById('close-tbl-pay-mode');
  if (payModeSel) payModeSel.onchange = window.toggleCloseTableDynamicQr;
  const currentPayMode = payModeSel?.value || 'CASH';
  const showQrNow = due > 0 && (String(currentPayMode).toUpperCase().includes('UPI') || String(currentPayMode).toUpperCase().includes('ONLINE'));

  document.getElementById('close-tbl-title').textContent = `🔒 Close Bill — ${tableName}`;
  document.getElementById('close-tbl-summary').innerHTML = `
    <div class="space-y-1.5 max-h-40 overflow-y-auto pr-1">${itemizedHtml}</div>
    <button type="button" onclick="printCombinedTableBill('${escapeJsSingle(tableName)}')" class="w-full py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-extrabold">🖨️ Print Combined Bill (₹${total})</button>
    <div class="flex justify-between font-bold pt-1"><span>Combined Orders (${activeOrds.length}):</span><span>₹${total}</span></div>
    <div class="flex justify-between text-emerald-700 font-bold"><span>Online Submitted / Paid:</span><span>-₹${paidOnline}</span></div>
    <div class="flex justify-between text-base font-black text-stone-900 pt-1.5 border-t"><span>Balance Due at Counter:</span><span>₹${due}</span></div>
    ${due > 0 ? `
      <div id="close-tbl-dynamic-qr-box" class="${showQrNow ? '' : 'hidden'} mt-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1.5">
        <p class="text-[11px] font-black text-emerald-900">📷 Scan & Pay Dynamic QR — ₹${due}</p>
        <img src="${qrSrc}" alt="UPI QR" class="w-36 h-36 mx-auto rounded-xl border border-emerald-300 bg-white p-1" />
        <p class="text-[10px] font-bold text-stone-600">UPI ID: <code class="text-emerald-800">${escapeHtml(upiId)}</code></p>
      </div>` : ''}
  `;
  document.getElementById('close-tbl-confirm-chk').checked = false;
  document.getElementById('modal-close-table')?.classList.remove('hidden');
};

window.confirmCloseDineInTable = async function() {
  if (!document.getElementById('close-tbl-confirm-chk')?.checked) return showToast('कृपया पेमेंट तपासल्याचा चेकबॉक्स टिक करा.', 'error');
  const payMode = document.getElementById('close-tbl-pay-mode').value || 'CASH';
  const targetIds = orders.filter(o => o.mode === 'DINEIN' && o.tableName === closeTableTargetName && o.status !== 'DELIVERED' && o.status !== 'CANCELLED').map(o => o.id);
  for (const oid of targetIds) {
    await updateOutletOrderAtomic(currentOutletId, oid, { status: 'DELIVERED', paymentStatus: 'PAID', balanceDue: 0, settledBy: payMode });
  }
  closeModal('modal-close-table');
  renderOwnerDineInFloor(); renderOwnerLiveOrders(); renderGstReportsPanel();
  showToast(`✅ ${closeTableTargetName} बिल क्लोज व टेबल रिकामा झाला!`, 'success');
};

window.saveTableBookingPolicy = function() {
  settings.tableDepositAmount = Math.max(0, Number(document.getElementById('set-table-deposit-amt').value || 0));
  settings.tableGraceMinutes = Math.max(1, Number(document.getElementById('set-table-grace-mins').value || 15));
  persistAllState(); showToast('Booking policy saved!', 'success');
};
window.addNewDiningTable = function() {
  const name = String(document.getElementById('new-table-name').value || '').trim();
  if (!name) return showToast('Enter table name.', 'error');
  diningTables.push({ id: 't_' + Date.now(), name, zone: document.getElementById('new-table-zone').value || 'Main Hall', shape: document.getElementById('new-table-shape').value || 'SQUARE', seats: Number(document.getElementById('new-table-seats').value || 4) });
  persistAllState(); renderTablesAndBookingsPanel(); renderOwnerDineInFloor();
};
function renderTablesAndBookingsPanel() {
  const depEl = document.getElementById('set-table-deposit-amt'), grEl = document.getElementById('set-table-grace-mins');
  if (depEl) depEl.value = settings.tableDepositAmount ?? 200;
  if (grEl) grEl.value = settings.tableGraceMinutes ?? 15;
  const baseUrl = window.location.href.split('?')[0];
  document.getElementById('owner-tables-grid').innerHTML = diningTables.map((t, i) => {
    const qrUrl = `${baseUrl}?outlet=${encodeURIComponent(currentOutletId)}&table=${encodeURIComponent(t.name)}`;
    return `<div class="soft-card rounded-3xl p-4 space-y-2 text-xs">
      <div class="flex justify-between"><h4 class="font-black text-sm">🪑 ${escapeHtml(t.name)} (${t.seats})</h4><button type="button" onclick="diningTables.splice(${i},1);persistAllState();renderTablesAndBookingsPanel()" class="text-red-500 font-bold">✕</button></div>
      <div class="flex gap-2"><button type="button" onclick="copyTextValue('${escapeJsSingle(qrUrl)}','Table link copied!')" class="flex-1 py-2 rounded-xl bg-stone-900 text-white font-extrabold">📋 Copy Link</button><button type="button" onclick="openQrShareModal('${escapeJsSingle(qrUrl)}')" class="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-extrabold">📱 QR</button></div>
    </div>`;
  }).join('');
  document.getElementById('owner-bookings-list').innerHTML = tableBookings.length ? tableBookings.map(b => `
    <div class="p-3 rounded-2xl bg-stone-50 border flex flex-wrap justify-between items-center gap-2">
      <div class="space-y-0.5">
        <p class="font-black text-stone-900">🪑 ${escapeHtml(b.tableName)} — ${escapeHtml(b.name)} • ${escapeHtml(b.guests || 4)} Guests</p>
        <div class="flex items-center gap-2 flex-wrap text-[11px] text-stone-600">
          ${buildPhoneActionHtml(b.phone, b.name, true)}
          <span>• 📅 ${escapeHtml(formatReadableDateTime(b.dateTime || (b.date ? `${b.date}T${b.time || '12:00'}` : '')))}</span>
          <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-extrabold text-[10px]">${escapeHtml(b.status)}</span>
        </div>
      </div>
      <div class="flex gap-1">
        <button type="button" onclick="updateBookingAction('${escapeJsSingle(b.id)}','ARRIVED')" class="px-2 py-1 rounded bg-emerald-600 text-white font-bold">Arrived</button>
        <button type="button" onclick="updateBookingAction('${escapeJsSingle(b.id)}','FORFEIT')" class="px-2 py-1 rounded bg-red-600 text-white font-bold">Forfeit</button>
        <button type="button" onclick="updateBookingAction('${escapeJsSingle(b.id)}','REFUND')" class="px-2 py-1 rounded bg-blue-600 text-white font-bold">Refund</button>
      </div>
    </div>`).join('') : `<p class="text-stone-400">No bookings yet.</p>`;
}
window.updateBookingAction = async function(id, act) {
  const b = tableBookings.find(x => x.id === id);
  if (!b) return;
  if (act === 'ARRIVED') b.status = 'ARRIVED';
  else if (act === 'FORFEIT') { b.status = 'AUTO_CANCELLED'; b.depositStatus = 'FORFEITED'; }
  else { b.status = 'CANCELLED_REFUNDED'; b.depositStatus = 'REFUNDED'; }
  const ts = new Date().toISOString();
  safeSetLocal(`arekar_pos_${currentOutletId}_bookings`, JSON.stringify(tableBookings));
  if (typeof cloudDb !== 'undefined' && cloudDb) {
    try {
      await cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(currentOutletId).set({ tableBookings, updatedAt: ts }, { merge: true });
    } catch { persistAllState(); }
  } else { persistAllState(); }
  renderTablesAndBookingsPanel();
};
function processAutoCancelledTableBookings(silent = false) {
  const grace = Number(settings.tableGraceMinutes || 15), now = new Date();
  let changed = false;
  tableBookings.forEach(bk => {
    if (bk.status !== 'CONFIRMED') return;
    const dt = parseDateTimeSafe(bk.dateTime || (bk.date && bk.time ? `${bk.date}T${bk.time}` : ''));
    if (dt && now > new Date(dt.getTime() + grace * 60000)) {
      bk.status = 'AUTO_CANCELLED'; if (bk.depositStatus === 'PAID') bk.depositStatus = 'FORFEITED'; changed = true;
    }
  });
  if (changed && !silent) persistAllState();
}
