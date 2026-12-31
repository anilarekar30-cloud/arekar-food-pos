// =========================================================================
// INTERACTIVE TABLE BOOKING & THEATER SEATING FLOOR MAP (v2.9.0 - Safe Txn)
// =========================================================================
window.openTableBookingModal = function() {
  processAutoCancelledTableBookings(true);
  const dtEl = document.getElementById('book-datetime');
  if (dtEl && !dtEl.value) {
    const nextSlot = new Date(Date.now() + 2 * 3600000);
    nextSlot.setMinutes(0, 0, 0);
    dtEl.value = toLocalDatetimeInputValue(nextSlot);
  }
  const depAmt = Number(settings.tableDepositAmount ?? 200);
  document.getElementById('booking-policy-banner').textContent = `Compulsory Deposit: ₹${depAmt} • Auto-cancels ${settings.tableGraceMinutes ?? 15} mins after slot`;
  document.getElementById('book-deposit-display').textContent = `₹${depAmt}`;
  syncUpiPayButtonsUI('DEPOSIT', depAmt);
  selectedBookingTableId = '';
  renderTheaterSeatingMap();
  document.getElementById('modal-booking')?.classList.remove('hidden');
};

window.renderTheaterSeatingMap = function() {
  const dtVal = document.getElementById('book-datetime')?.value || '';
  const selDt = parseDateTimeSafe(dtVal);
  document.getElementById('theater-floor-map-container').innerHTML = `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${diningTables.map(t => {
    const busy = tableBookings.some(b => {
      if (b.tableName !== t.name || (b.status !== 'CONFIRMED' && b.status !== 'ARRIVED')) return false;
      const bDt = parseDateTimeSafe(b.dateTime || (b.date && b.time ? `${b.date}T${b.time}` : ''));
      if (!selDt || !bDt) return false;
      return Math.abs(selDt.getTime() - bDt.getTime()) < 60 * 60000;
    });
    const sel = selectedBookingTableId === t.id && !busy;
    return `<button type="button" ${busy ? 'disabled' : `onclick="selectedBookingTableId='${escapeJsSingle(t.id)}';renderTheaterSeatingMap()"`} class="p-3 rounded-2xl border font-bold text-xs ${busy ? 'bg-red-950 text-red-300 border-red-600' : (sel ? 'bg-orange-600 border-amber-300 text-white' : 'bg-emerald-900 border-emerald-500 text-emerald-100')}">${escapeHtml(t.name)}<br/><span class="text-[10px]">${t.seats} Seats • ${busy ? 'RESERVED' : (sel ? 'SELECTED' : 'FREE')}</span></button>`;
  }).join('')}</div>`;
};

window.submitTableBooking = async function() {
  const tbl = diningTables.find(t => t.id === selectedBookingTableId);
  if (!tbl) return showToast('Select an available table.', 'error');
  const dtVal = String(document.getElementById('book-datetime').value || '').trim();
  if (!dtVal) return showToast('Select Reservation Date & Time.', 'error');
  const name = String(document.getElementById('book-cust-name').value || '').trim();
  const phone = normalizePhone10(document.getElementById('book-cust-phone').value || '');
  const utrRaw = String(document.getElementById('book-utr-input').value || '').trim();
  const dep = Number(settings.tableDepositAmount ?? 200);
  if (!name || phone.length !== 10) return showToast('Enter name & valid 10-digit mobile.', 'error');
  let utr = 'FREE';
  if (dep > 0) {
    if (!isValidUpiId(settings.upiId)) return showToast('या आउटलेटचा UPI ID वैध नाही.', 'error');
    const chk = validateUpiUtr(utrRaw, orders, tableBookings);
    if (!chk.ok) return showToast(chk.msg, 'error');
    utr = chk.utr;
  }
  const newBooking = {
    id: 'BK-' + Date.now(),
    tableId: tbl.id,
    tableName: tbl.name,
    dateTime: dtVal,
    date: dtVal.slice(0, 10),
    time: dtVal.slice(11, 16),
    guests: document.getElementById('book-guests').value || '4',
    name, phone,
    depositAmount: dep,
    depositStatus: dep > 0 ? 'PAID' : 'NONE',
    utr,
    status: 'CONFIRMED'
  };
  tableBookings.unshift(newBooking);
  if (typeof cloudDb !== 'undefined' && cloudDb) {
    const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(currentOutletId);
    try {
      await cloudDb.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const data = snap.exists ? snap.data() : {};
        const list = Array.isArray(data.tableBookings) ? [newBooking, ...data.tableBookings.filter(x => x.id !== newBooking.id)] : [newBooking];
        tx.set(ref, { tableBookings: list, updatedAt: new Date().toISOString() }, { merge: true });
      });
      safeSetLocal(`arekar_pos_${currentOutletId}_bookings`, JSON.stringify(tableBookings));
    } catch {
      persistAllState();
    }
  } else {
    persistAllState();
  }
  closeModal('modal-booking'); showToast(`${tbl.name} reserved for ${formatReadableDateTime(dtVal)}!`, 'success');
};
