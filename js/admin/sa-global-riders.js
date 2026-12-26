// =========================================================================
// SUPER ADMIN GLOBAL SHARED RIDER POOL (Verify, Suspend, Monitor, Reports)
// =========================================================================
window.toggleSaGlobalRidersDrawer = function() {
  const d = document.getElementById('sa-global-riders-drawer');
  if (d && d.classList.toggle('hidden') === false) renderSaGlobalRidersPanel();
};

window.toggleSaGlobalPoolMaster = function(on) {
  globalPoolMasterEnabled = Boolean(on);
  saveGlobalPoolSysConfig();
  showToast(`Global Pool Master: ${globalPoolMasterEnabled ? 'ON' : 'OFF'}`, 'info');
};

window.saveSaGlobalRiderDefaultFee = function(val) {
  globalRiderDefaultFee = Math.max(0, Number(val || DEFAULT_GLOBAL_RIDER_FEE));
  saveGlobalPoolSysConfig();
};

window.addSaGlobalRider = async function() {
  const name = String(document.getElementById('sa-gr-name')?.value || '').trim();
  const phone = normalizePhone10(document.getElementById('sa-gr-phone')?.value || '');
  const pin = String(document.getElementById('sa-gr-pin')?.value || '').trim();
  const vehicle = String(document.getElementById('sa-gr-vehicle')?.value || '').trim().toUpperCase();
  const upiId = cleanUpiId(document.getElementById('sa-gr-upi')?.value || '');
  if (!name || phone.length !== 10 || pin.length < 4) return showToast('Name, 10-digit mobile & min 4-digit PIN required.', 'error');
  if (upiId && !isValidUpiId(upiId)) return showToast('Enter valid UPI ID or leave blank.', 'error');
  const docObj = { id: 'gr_' + phone, name, phone, pin, vehicle, upiId, verified: true, suspended: false, createdAt: new Date().toISOString() };
  if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).doc(docObj.id).set(docObj, { merge: true });
  else {
    const i = globalRiders.findIndex(r => r.id === docObj.id);
    if (i >= 0) globalRiders[i] = docObj; else globalRiders.push(docObj);
    safeSetLocal('arekar_global_riders_v28', JSON.stringify(globalRiders));
  }
  ['sa-gr-name', 'sa-gr-phone', 'sa-gr-pin', 'sa-gr-vehicle', 'sa-gr-upi'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  renderSaGlobalRidersPanel();
  showToast(`Global Rider ${name} added & verified!`, 'success');
};

window.updateGlobalRiderFlag = async function(riderId, action) {
  const r = globalRiders.find(x => x.id === riderId);
  if (!r) return;
  if (action === 'DELETE') {
    if (!confirm(`Delete Global Rider ${r.name}?`)) return;
    if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).doc(riderId).delete();
    globalRiders = globalRiders.filter(x => x.id !== riderId);
  } else if (action === 'VERIFY') {
    const patch = { verified: true, suspended: false, verifiedAt: new Date().toISOString() };
    if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).doc(riderId).update(patch);
    Object.assign(r, patch);
  } else if (action === 'SUSPEND') {
    const next = !r.suspended;
    if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).doc(riderId).update({ suspended: next });
    r.suspended = next;
  }
  safeSetLocal('arekar_global_riders_v28', JSON.stringify(globalRiders));
  renderSaGlobalRidersPanel();
};

window.renderSaGlobalRidersPanel = function() {
  const chk = document.getElementById('sa-global-pool-master-chk');
  const feeInp = document.getElementById('sa-global-rider-default-fee');
  if (chk) chk.checked = globalPoolMasterEnabled;
  if (feeInp && document.activeElement !== feeInp) feeInp.value = globalRiderDefaultFee;

  const pend = globalRiders.filter(r => !r.verified && !r.suspended).length;
  const pb = document.getElementById('sa-gr-pending-badge');
  if (pb) pb.textContent = String(pend);

  const list = document.getElementById('sa-global-riders-list');
  if (list) {
    list.innerHTML = globalRiders.length ? globalRiders.map(r => `
      <div class="p-2.5 rounded-2xl bg-stone-950 border ${r.suspended ? 'border-red-700/70 opacity-75' : (r.verified ? 'border-emerald-600/50' : 'border-amber-500/70')} space-y-1.5">
        <div class="flex justify-between items-start gap-2">
          <div>
            <p class="font-black text-white">${escapeHtml(r.name)}</p>
            <p class="text-[10px] text-stone-400 font-mono">${escapeHtml(r.phone)} • PIN: ${escapeHtml(r.pin)} ${r.vehicle ? '• ' + escapeHtml(r.vehicle) : ''}</p>
          </div>
          <span class="px-1.5 py-0.5 rounded text-[9px] font-black ${r.suspended ? 'bg-red-600 text-white' : (r.verified ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-stone-950')}">${r.suspended ? 'SUSPENDED' : (r.verified ? 'VERIFIED' : 'PENDING')}</span>
        </div>
        <div class="flex gap-1.5 flex-wrap">
          ${!r.verified ? `<button type="button" onclick="updateGlobalRiderFlag('${escapeJsSingle(r.id)}','VERIFY')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-extrabold">✓ SA Verify</button>` : ''}
          <button type="button" onclick="updateGlobalRiderFlag('${escapeJsSingle(r.id)}','SUSPEND')" class="px-2 py-1 rounded bg-stone-800 text-amber-300 text-[10px] font-bold">${r.suspended ? 'Resume' : 'Suspend'}</button>
          <button type="button" onclick="updateGlobalRiderFlag('${escapeJsSingle(r.id)}','DELETE')" class="px-2 py-1 rounded bg-red-900/60 text-red-200 text-[10px] font-bold">🗑️</button>
        </div>
      </div>`).join('') : `<p class="col-span-full text-stone-400 py-2">No Global Riders registered yet.</p>`;
  }

  const cntOpen = deliveryPoolJobs.filter(j => j.poolStatus === 'OPEN').length;
  const cntLock = deliveryPoolJobs.filter(j => ['ACCEPTED', 'PICKED_UP'].includes(j.poolStatus)).length;
  const cntDone = deliveryPoolJobs.filter(j => j.poolStatus === 'DELIVERED').length;
  const lc = document.getElementById('sa-pool-live-counts');
  if (lc) lc.textContent = `OPEN: ${cntOpen} • LOCKED: ${cntLock} • DONE: ${cntDone}`;

  const allRows = collectRiderReportRows('SA');
  const outSel = document.getElementById('sa-rep-outlet');
  if (outSel) {
    const prev = outSel.value || 'ALL';
    const uniq = [...new Map(allRows.map(r => [r.outletId, r.outletName])).entries()];
    outSel.innerHTML = `<option value="ALL">All Outlets</option>` + uniq.map(([id, n]) => `<option value="${escapeHtml(id)}" ${prev === id ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('');
  }
  const ridSel = document.getElementById('sa-rep-rider');
  if (ridSel) {
    const prev = ridSel.value || 'ALL';
    const uniq = [...new Map(allRows.map(r => [r.riderId, r.riderName])).entries()];
    ridSel.innerHTML = `<option value="ALL">All Riders</option>` + uniq.map(([id, n]) => `<option value="${escapeHtml(id)}" ${prev === id ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('');
  }
  const rows = applyRiderReportFilters(allRows, 'SA');
  const sum = pred => rows.filter(pred).reduce((s, r) => s + Number(r.fee || 0), 0);
  const sumEl = document.getElementById('sa-global-payout-summary');
  if (sumEl) {
    sumEl.innerHTML = `
      <div class="p-2 rounded-xl bg-stone-950 border border-stone-800"><p class="text-[10px] text-stone-400">Deliveries</p><p class="text-base font-black text-white">${rows.length}</p></div>
      <div class="p-2 rounded-xl bg-stone-950 border border-red-900"><p class="text-[10px] text-red-300">DUE ₹</p><p class="text-base font-black text-red-400">₹${sum(r => r.payoutStatus === 'DUE')}</p></div>
      <div class="p-2 rounded-xl bg-stone-950 border border-amber-900"><p class="text-[10px] text-amber-300">PAID ₹</p><p class="text-base font-black text-amber-300">₹${sum(r => r.payoutStatus === 'PAID')}</p></div>
      <div class="p-2 rounded-xl bg-stone-950 border border-emerald-900"><p class="text-[10px] text-emerald-300">CONFIRMED ₹</p><p class="text-base font-black text-emerald-400">₹${sum(r => r.payoutStatus === 'CONFIRMED')}</p></div>`;
  }
  const tbody = document.getElementById('sa-global-payout-body');
  if (tbody) {
    tbody.innerHTML = rows.length ? rows.map(r => `
      <tr class="border-t border-stone-800">
        <td class="p-2 text-stone-300">${escapeHtml(r.orderDate)}</td>
        <td class="p-2 font-mono text-white">#${escapeHtml(r.orderId)}</td>
        <td class="p-2 text-stone-300">${escapeHtml(r.outletName)}</td>
        <td class="p-2 text-sky-300 font-bold">${escapeHtml(r.riderName)}</td>
        <td class="p-2 font-black text-amber-300">₹${r.fee}</td>
        <td class="p-2">${getPayoutBadgeHtml(r.payoutStatus)}</td>
        <td class="p-2">${r.payoutStatus === 'DUE' ? `<button type="button" onclick="markDeliveryPayoutPaid('GLOBAL','${escapeJsSingle(r.keyId)}','${escapeJsSingle(r.outletId)}')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold">Mark Paid</button>` : '-'}</td>
      </tr>`).join('') : `<tr><td colspan="7" class="p-4 text-center text-stone-500">No delivered global pool jobs.</td></tr>`;
  }
};
