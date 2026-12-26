// =========================================================================
// RIDER PAYOUT REPORTS (Rider Login, Owner POS & Super Admin)
// Outlet-wise Summary, Paid / Due / Confirm Received, CSV (safe) & PDF Print
// =========================================================================
function getPayoutBadgeHtml(status) {
  const st = String(status || 'DUE').toUpperCase();
  if (st === 'CONFIRMED') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-black v28-badge-conf">✅ RECEIVED</span>';
  if (st === 'PAID') return '<span class="px-2 py-0.5 rounded-full text-[10px] font-black v28-badge-paid">⏳ PAID (Confirm)</span>';
  return '<span class="px-2 py-0.5 rounded-full text-[10px] font-black v28-badge-due">₹ DUE</span>';
}

window.markDeliveryPayoutPaid = async function(sourceType, jobOrOrderId, outletId) {
  const refNote = prompt('Payment Reference / Mode (उदा. UPI 4356... किंवा Cash):', 'UPI');
  if (refNote === null) return;
  const payoutRef = refNote.trim() || 'PAID';
  const paidAt = new Date().toISOString();
  if (sourceType === 'GLOBAL') {
    const job = deliveryPoolJobs.find(j => j.id === jobOrOrderId);
    if (!job) return;
    if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(jobOrOrderId).update({ payoutStatus: 'PAID', payoutRef, paidAt });
    else Object.assign(job, { payoutStatus: 'PAID', payoutRef, paidAt });
    await updateOutletOrderAtomic(job.outletId, job.orderId, { payoutStatus: 'PAID', payoutRef, paidAt });
  } else {
    await updateOutletOrderAtomic(outletId || currentOutletId, jobOrOrderId, { payoutStatus: 'PAID', payoutRef, paidAt });
  }
  showToast('Paid नोंदवले! आता Rider त्याच्या लॉगिनमधून Confirm Received करू शकतो.', 'success');
  if (typeof renderOwnerRiderReports === 'function') renderOwnerRiderReports();
  if (!document.getElementById('sa-global-riders-drawer')?.classList.contains('hidden') && typeof renderSaGlobalRidersPanel === 'function') renderSaGlobalRidersPanel();
};

window.riderConfirmReceived = async function(sourceType, jobOrOrderId, outletId) {
  if (!loggedInRider) return;
  const confirmedAt = new Date().toISOString();
  if (sourceType === 'GLOBAL') {
    const job = deliveryPoolJobs.find(j => j.id === jobOrOrderId);
    if (!job || job.assignedRiderId !== loggedInRider.id || job.payoutStatus !== 'PAID') return;
    if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(jobOrOrderId).update({ payoutStatus: 'CONFIRMED', confirmedAt });
    else Object.assign(job, { payoutStatus: 'CONFIRMED', confirmedAt });
    await updateOutletOrderAtomic(job.outletId, job.orderId, { payoutStatus: 'CONFIRMED', confirmedAt });
  } else {
    const oid = outletId || loggedInRider.outletId || currentOutletId;
    await updateOutletOrderAtomic(oid, jobOrOrderId, { payoutStatus: 'CONFIRMED', confirmedAt });
    await syncOwnRiderOrdersForReport();
  }
  showToast('✅ पेमेंट मिळाल्याची पावती कन्फर्म झाली!', 'success');
  renderRiderReportsTab();
};

function collectRiderReportRows(scope) {
  const out = [];
  if (scope === 'RIDER' && loggedInRider) {
    if (loggedInRider.isGlobal) {
      deliveryPoolJobs.forEach(j => {
        if (j.poolStatus === 'DELIVERED' && j.assignedRiderId === loggedInRider.id) {
          out.push({
            sourceType: 'GLOBAL', keyId: j.id, orderId: j.orderId, orderDate: j.orderDate || String(j.deliveredAt || '').slice(0, 10),
            outletId: j.outletId, outletName: j.outletName || getOutletNameById(j.outletId),
            riderId: j.assignedRiderId, riderName: j.assignedRiderName, riderPhone: j.assignedRiderPhone,
            riderType: 'GLOBAL', customerName: j.customerName || '', fee: Number(j.riderFee || 0),
            payoutStatus: j.payoutStatus || 'DUE', payoutRef: j.payoutRef || '', paidAt: j.paidAt || '', confirmedAt: j.confirmedAt || ''
          });
        }
      });
    } else {
      const oid = loggedInRider.outletId || currentOutletId;
      const oOrders = ownRiderOutletOrdersCache[oid] || (oid === currentOutletId ? orders : []);
      oOrders.forEach(o => {
        if (o && o.mode === 'DELIVERY' && o.status === 'DELIVERED' && o.riderId === loggedInRider.id) {
          out.push({
            sourceType: 'OWN', keyId: o.id, orderId: o.id, orderDate: o.date || String(o.deliveredAt || '').slice(0, 10),
            outletId: oid, outletName: loggedInRider.outletName || getOutletNameById(oid),
            riderId: o.riderId, riderName: o.riderName || loggedInRider.name, riderPhone: o.riderPhone || loggedInRider.phone,
            riderType: 'OWN', customerName: o.customerName || '', fee: Number(o.riderFee || loggedInRider.feePerOrder || 35),
            payoutStatus: o.payoutStatus || 'DUE', payoutRef: o.payoutRef || '', paidAt: o.paidAt || '', confirmedAt: o.confirmedAt || ''
          });
        }
      });
    }
  } else if (scope === 'OWNER') {
    const seenOrderIds = new Set();
    deliveryPoolJobs.forEach(j => {
      if (j.poolStatus === 'DELIVERED' && j.outletId === currentOutletId) {
        seenOrderIds.add(j.orderId);
        out.push({
          sourceType: 'GLOBAL', keyId: j.id, orderId: j.orderId, orderDate: j.orderDate || String(j.deliveredAt || '').slice(0, 10),
          outletId: j.outletId, outletName: j.outletName || settings.name,
          riderId: j.assignedRiderId, riderName: j.assignedRiderName, riderPhone: j.assignedRiderPhone,
          riderType: 'GLOBAL', customerName: j.customerName || '', fee: Number(j.riderFee || 0),
          payoutStatus: j.payoutStatus || 'DUE', payoutRef: j.payoutRef || '', paidAt: j.paidAt || '', confirmedAt: j.confirmedAt || ''
        });
      }
    });
    orders.forEach(o => {
      if (o && o.mode === 'DELIVERY' && o.status === 'DELIVERED' && !seenOrderIds.has(o.id) && o.riderId) {
        const rObj = riders.find(r => r.id === o.riderId);
        out.push({
          sourceType: 'OWN', keyId: o.id, orderId: o.id, orderDate: o.date || String(o.deliveredAt || '').slice(0, 10),
          outletId: currentOutletId, outletName: settings.name,
          riderId: o.riderId, riderName: o.riderName || (rObj ? rObj.name : 'Rider'), riderPhone: o.riderPhone || (rObj ? rObj.phone : ''),
          riderType: 'OWN', customerName: o.customerName || '', fee: Number(o.riderFee || (rObj ? rObj.feePerOrder : 35)),
          payoutStatus: o.payoutStatus || 'DUE', payoutRef: o.payoutRef || '', paidAt: o.paidAt || '', confirmedAt: o.confirmedAt || ''
        });
      }
    });
  } else if (scope === 'SA') {
    deliveryPoolJobs.forEach(j => {
      if (j.poolStatus === 'DELIVERED') {
        out.push({
          sourceType: 'GLOBAL', keyId: j.id, orderId: j.orderId, orderDate: j.orderDate || String(j.deliveredAt || '').slice(0, 10),
          outletId: j.outletId, outletName: j.outletName || getOutletNameById(j.outletId),
          riderId: j.assignedRiderId, riderName: j.assignedRiderName, riderPhone: j.assignedRiderPhone,
          riderType: 'GLOBAL', customerName: j.customerName || '', fee: Number(j.riderFee || 0),
          payoutStatus: j.payoutStatus || 'DUE', payoutRef: j.payoutRef || '', paidAt: j.paidAt || '', confirmedAt: j.confirmedAt || ''
        });
      }
    });
  }
  return out.sort((a, b) => String(b.orderDate || '').localeCompare(String(a.orderDate || '')));
}

function applyRiderReportFilters(rows, scope) {
  const today = getLocalDateStr();
  const curMonth = getLocalMonthStr();
  let res = rows;
  if (scope === 'RIDER') {
    const outF = document.getElementById('rrep-outlet')?.value || 'ALL';
    const stF = document.getElementById('rrep-status')?.value || 'ALL';
    const perF = document.getElementById('rrep-period')?.value || 'ALL';
    const moF = document.getElementById('rrep-month')?.value || '';
    if (outF !== 'ALL') res = res.filter(r => r.outletId === outF);
    if (stF !== 'ALL') res = res.filter(r => r.payoutStatus === stF);
    if (perF === 'TODAY') res = res.filter(r => r.orderDate === today);
    else if (perF === 'THIS_MONTH') res = res.filter(r => String(r.orderDate || '').startsWith(curMonth));
    else if (perF === 'MONTH' && moF) res = res.filter(r => String(r.orderDate || '').startsWith(moF));
  } else if (scope === 'OWNER') {
    const ridF = document.getElementById('orep-rider')?.value || 'ALL';
    const stF = document.getElementById('orep-status')?.value || 'ALL';
    const perF = document.getElementById('orep-period')?.value || 'ALL';
    const moF = document.getElementById('orep-month')?.value || '';
    if (ridF !== 'ALL') res = res.filter(r => r.riderId === ridF);
    if (stF !== 'ALL') res = res.filter(r => r.payoutStatus === stF);
    if (perF === 'TODAY') res = res.filter(r => r.orderDate === today);
    else if (perF === 'THIS_MONTH') res = res.filter(r => String(r.orderDate || '').startsWith(curMonth));
    else if (perF === 'MONTH' && moF) res = res.filter(r => String(r.orderDate || '').startsWith(moF));
  } else if (scope === 'SA') {
    const outF = document.getElementById('sa-rep-outlet')?.value || 'ALL';
    const ridF = document.getElementById('sa-rep-rider')?.value || 'ALL';
    const stF = document.getElementById('sa-rep-status')?.value || 'ALL';
    const moF = document.getElementById('sa-rep-month')?.value || '';
    if (outF !== 'ALL') res = res.filter(r => r.outletId === outF);
    if (ridF !== 'ALL') res = res.filter(r => r.riderId === ridF);
    if (stF !== 'ALL') res = res.filter(r => r.payoutStatus === stF);
    if (moF) res = res.filter(r => String(r.orderDate || '').startsWith(moF));
  }
  return res;
}

window.renderRiderReportsTab = function() {
  const allRows = collectRiderReportRows('RIDER');
  const outSel = document.getElementById('rrep-outlet');
  if (outSel) {
    const prev = outSel.value || 'ALL';
    const uniq = [...new Map(allRows.map(r => [r.outletId, r.outletName])).entries()];
    outSel.innerHTML = `<option value="ALL">All Outlets (${uniq.length})</option>` + uniq.map(([id, n]) => `<option value="${escapeHtml(id)}" ${prev === id ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('');
  }
  const rows = applyRiderReportFilters(allRows, 'RIDER');
  const sum = pred => rows.filter(pred).reduce((s, r) => s + Number(r.fee || 0), 0);

  const cards = document.getElementById('rrep-summary-cards');
  if (cards) {
    cards.innerHTML = `
      <div class="soft-card rounded-2xl p-3"><p class="text-[10px] font-bold text-stone-500">Deliveries</p><p class="text-xl font-black">${rows.length}</p></div>
      <div class="soft-card rounded-2xl p-3"><p class="text-[10px] font-bold text-stone-500">Total Fee ₹</p><p class="text-xl font-black text-stone-900">₹${sum(() => true)}</p></div>
      <div class="soft-card rounded-2xl p-3 border-red-200 bg-red-50/40"><p class="text-[10px] font-bold text-red-700">DUE (येणे बाकी)</p><p class="text-xl font-black text-red-700">₹${sum(r => r.payoutStatus === 'DUE')}</p></div>
      <div class="soft-card rounded-2xl p-3 border-amber-200 bg-amber-50/40"><p class="text-[10px] font-bold text-amber-800">PAID (Confirm बाकी)</p><p class="text-xl font-black text-amber-800">₹${sum(r => r.payoutStatus === 'PAID')}</p></div>
      <div class="soft-card rounded-2xl p-3 border-emerald-200 bg-emerald-50/40"><p class="text-[10px] font-bold text-emerald-800">RECEIVED कन्फर्म</p><p class="text-xl font-black text-emerald-800">₹${sum(r => r.payoutStatus === 'CONFIRMED')}</p></div>`;
  }

  const bdBox = document.getElementById('rrep-outlet-breakdown');
  if (bdBox) {
    const map = {};
    rows.forEach(r => {
      if (!map[r.outletId]) map[r.outletId] = { name: r.outletName, count: 0, total: 0, due: 0, paid: 0, conf: 0 };
      map[r.outletId].count++;
      map[r.outletId].total += r.fee;
      if (r.payoutStatus === 'DUE') map[r.outletId].due += r.fee;
      else if (r.payoutStatus === 'PAID') map[r.outletId].paid += r.fee;
      else if (r.payoutStatus === 'CONFIRMED') map[r.outletId].conf += r.fee;
    });
    const bdRows = Object.values(map);
    bdBox.innerHTML = bdRows.length ? `
      <h4 class="font-black text-xs text-stone-900">🏪 Outlet-wise Summary</h4>
      <table class="w-full text-left border-collapse text-[11px]">
        <thead><tr class="bg-stone-100 text-stone-700 font-black"><th class="p-2">Outlet</th><th class="p-2">Trips</th><th class="p-2">Total ₹</th><th class="p-2 text-red-700">Due ₹</th><th class="p-2 text-amber-800">Paid (Confirm) ₹</th><th class="p-2 text-emerald-800">Received ₹</th></tr></thead>
        <tbody>${bdRows.map(b => `<tr class="border-t border-stone-100"><td class="p-2 font-bold">${escapeHtml(b.name)}</td><td class="p-2">${b.count}</td><td class="p-2 font-black">₹${b.total}</td><td class="p-2 text-red-700 font-bold">₹${b.due}</td><td class="p-2 text-amber-800 font-bold">₹${b.paid}</td><td class="p-2 text-emerald-800 font-bold">₹${b.conf}</td></tr>`).join('')}</tbody>
      </table>` : `<p class="text-stone-400 font-semibold">Outlet-wise तपशील येथे दिसेल.</p>`;
  }

  const list = document.getElementById('rrep-list');
  if (list) {
    list.innerHTML = rows.length ? rows.map(r => `
      <div class="soft-card rounded-2xl p-3 flex flex-wrap justify-between items-center gap-2">
        <div class="space-y-0.5">
          <p class="font-black text-stone-900">#${escapeHtml(r.orderId)} • ${escapeHtml(r.outletName)} <span class="text-stone-500 font-semibold">(${escapeHtml(r.orderDate)})</span></p>
          <p class="text-[11px] font-bold text-stone-600 flex items-center gap-2 flex-wrap">
            <span>Fee: <strong class="text-stone-900">₹${r.fee}</strong></span>
            ${getPayoutBadgeHtml(r.payoutStatus)}
            ${r.payoutRef ? `<span>• Ref: <code class="bg-stone-100 px-1 rounded">${escapeHtml(r.payoutRef)}</code></span>` : ''}
          </p>
        </div>
        ${r.payoutStatus === 'PAID'
          ? `<button type="button" onclick="riderConfirmReceived('${escapeJsSingle(r.sourceType)}','${escapeJsSingle(r.keyId)}','${escapeJsSingle(r.outletId)}')" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shrink-0">✅ Confirm Received</button>`
          : (r.payoutStatus === 'CONFIRMED' ? `<span class="text-[10px] font-bold text-emerald-700">${escapeHtml(String(r.confirmedAt || '').slice(0, 10))}</span>` : `<span class="text-[10px] font-bold text-stone-400">Payment Pending</span>`)}
      </div>`).join('') : `<p class="soft-card rounded-2xl p-6 text-center text-stone-500">या फिल्टरमध्ये पूर्ण झालेल्या डिलिव्हरीज नाहीत.</p>`;
  }
};

window.renderOwnerRiderReports = function() {
  const tbody = document.getElementById('orep-table-body');
  const sumBox = document.getElementById('orep-summary-cards');
  const ridSel = document.getElementById('orep-rider');
  if (!tbody || !sumBox) return;

  const allRows = collectRiderReportRows('OWNER');
  if (ridSel) {
    const prev = ridSel.value || 'ALL';
    const uniq = [...new Map(allRows.map(r => [r.riderId, r.riderName])).entries()];
    ridSel.innerHTML = `<option value="ALL">All Riders (${uniq.length})</option>` + uniq.map(([id, n]) => `<option value="${escapeHtml(id)}" ${prev === id ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('');
  }
  const rows = applyRiderReportFilters(allRows, 'OWNER');
  const sum = pred => rows.filter(pred).reduce((s, r) => s + Number(r.fee || 0), 0);
  sumBox.innerHTML = `
    <div class="p-2.5 rounded-2xl bg-stone-100"><p class="text-[10px] font-bold text-stone-500">Delivered Trips</p><p class="text-lg font-black">${rows.length}</p></div>
    <div class="p-2.5 rounded-2xl bg-red-50"><p class="text-[10px] font-bold text-red-700">DUE ₹</p><p class="text-lg font-black text-red-700">₹${sum(r => r.payoutStatus === 'DUE')}</p></div>
    <div class="p-2.5 rounded-2xl bg-amber-50"><p class="text-[10px] font-bold text-amber-800">PAID (Await Confirm)</p><p class="text-lg font-black text-amber-800">₹${sum(r => r.payoutStatus === 'PAID')}</p></div>
    <div class="p-2.5 rounded-2xl bg-emerald-50"><p class="text-[10px] font-bold text-emerald-800">CONFIRMED ₹</p><p class="text-lg font-black text-emerald-800">₹${sum(r => r.payoutStatus === 'CONFIRMED')}</p></div>`;

  tbody.innerHTML = rows.length ? rows.map(r => `
    <tr class="border-t border-stone-100">
      <td class="p-2">${escapeHtml(r.orderDate)}</td>
      <td class="p-2 font-mono font-bold">#${escapeHtml(r.orderId)}</td>
      <td class="p-2 font-bold">${escapeHtml(r.riderName)}</td>
      <td class="p-2"><span class="px-1.5 py-0.5 rounded bg-stone-100 text-[9px] font-black">${escapeHtml(r.riderType)}</span></td>
      <td class="p-2 font-black">₹${r.fee}</td>
      <td class="p-2">${getPayoutBadgeHtml(r.payoutStatus)} ${r.payoutRef ? `<span class="text-[9px] text-stone-500">${escapeHtml(r.payoutRef)}</span>` : ''}</td>
      <td class="p-2">${r.payoutStatus === 'DUE' ? `<button type="button" onclick="markDeliveryPayoutPaid('${escapeJsSingle(r.sourceType)}','${escapeJsSingle(r.keyId)}','${escapeJsSingle(r.outletId)}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-extrabold text-[10px]">Mark Paid</button>` : '-'}</td>
    </tr>`).join('') : `<tr><td colspan="7" class="p-4 text-center text-stone-400">No delivered orders in this filter.</td></tr>`;
};

window.exportRiderReportCsv = function(scope) {
  const rows = applyRiderReportFilters(collectRiderReportRows(scope), scope);
  if (!rows.length) return showToast('Export करण्यासाठी कोणताही डेटा नाही.', 'info');
  const header = ['Date', 'OrderID', 'Outlet', 'RiderName', 'RiderPhone', 'RiderType', 'FeeINR', 'PayoutStatus', 'PayoutRef', 'PaidAt', 'ConfirmedAt'];
  const lines = [
    header.map(csvSafeCell).join(','),
    ...rows.map(r => [r.orderDate, r.orderId, r.outletName, r.riderName, r.riderPhone, r.riderType, r.fee, r.payoutStatus, r.payoutRef, r.paidAt, r.confirmedAt].map(csvSafeCell).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Rider_Report_${scope}_${getLocalDateStr()}.csv`;
  a.click();
  showToast('CSV रिपोर्ट डाउनलोड झाला!', 'success');
};

window.printRiderReportPdf = function(scope) {
  const rows = applyRiderReportFilters(collectRiderReportRows(scope), scope);
  const totalFee = rows.reduce((s, r) => s + Number(r.fee || 0), 0);
  const dueFee = rows.filter(r => r.payoutStatus === 'DUE').reduce((s, r) => s + Number(r.fee || 0), 0);
  const paidFee = rows.filter(r => r.payoutStatus === 'PAID').reduce((s, r) => s + Number(r.fee || 0), 0);
  const confFee = rows.filter(r => r.payoutStatus === 'CONFIRMED').reduce((s, r) => s + Number(r.fee || 0), 0);
  const titleExtra = scope === 'RIDER' && loggedInRider ? ` — ${loggedInRider.name} (${loggedInRider.phone})` : (scope === 'OWNER' ? ` — ${settings.name}` : ' — All Outlets');
  const area = document.getElementById('print-batch-sheet-area');
  if (!area) return;
  area.innerHTML = `
    <h2 style="font-size:18px;font-weight:900;margin-bottom:4px;">Rider Payout Statement${escapeHtml(titleExtra)}</h2>
    <p style="font-size:12px;margin-bottom:10px;">Generated: ${escapeHtml(getLocalDateStr())} | Trips: <strong>${rows.length}</strong> | Total: <strong>₹${totalFee}</strong> | Due: <strong>₹${dueFee}</strong> | Paid(Await Confirm): <strong>₹${paidFee}</strong> | Received: <strong>₹${confFee}</strong></p>
    <table border="1" cellspacing="0" cellpadding="6" style="width:100%;font-size:11px;border-collapse:collapse;">
      <thead><tr style="background:#f5f5f4;"><th>Date</th><th>Order ID</th><th>Outlet</th><th>Rider</th><th>Type</th><th>Fee ₹</th><th>Status</th><th>Payment Ref</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${escapeHtml(r.orderDate)}</td><td>${escapeHtml(r.orderId)}</td><td>${escapeHtml(r.outletName)}</td><td>${escapeHtml(r.riderName)}</td><td>${escapeHtml(r.riderType)}</td><td>₹${r.fee}</td><td>${escapeHtml(r.payoutStatus)}</td><td>${escapeHtml(r.payoutRef || '-')}</td></tr>`).join('')}</tbody>
    </table>`;
  document.body.classList.add('printing-batch-sheet');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-batch-sheet'), 400);
};
