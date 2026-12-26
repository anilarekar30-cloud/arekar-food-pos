// =========================================================================
// RIDER MANAGEMENT, OWNER GLOBAL POOL ON/OFF & ATOMIC runTransaction() LOCK
// =========================================================================
window.registerNewRider = function() {
  const name = String(document.getElementById('new-rider-name').value || '').trim();
  const phone = normalizePhone10(document.getElementById('new-rider-phone').value || '');
  const pin = String(document.getElementById('new-rider-pin').value || '').trim();
  const feePerOrder = Number(document.getElementById('new-rider-fee').value || 35);
  if (!name || phone.length !== 10 || pin.length < 4) return showToast('Enter name, valid 10-digit mobile & min 4-digit PIN.', 'error');
  riders.push({ id: 'r_' + Date.now(), name, phone, pin, feePerOrder });
  persistAllState(); renderRidersPanel(); showToast(`Rider ${name} added!`, 'success');
};

window.toggleOwnerGlobalRiderPool = function() {
  settings.globalRiderPoolEnabled = !settings.globalRiderPoolEnabled;
  persistAllState();
  renderOwnerGlobalRiderToggleUI();
  renderOwnerLiveOrders();
  showToast(`Global Shared Rider Pool: ${settings.globalRiderPoolEnabled ? 'ON' : 'OFF'}`, 'success');
};

window.saveOwnerGlobalRiderPrefs = function() {
  const feeVal = Number(document.getElementById('owner-global-rider-fee')?.value ?? globalRiderDefaultFee);
  settings.globalRiderFee = Math.max(0, isNaN(feeVal) ? globalRiderDefaultFee : feeVal);
  settings.globalRiderAutoPush = Boolean(document.getElementById('owner-global-auto-push')?.checked);
  persistAllState();
};

function renderOwnerGlobalRiderToggleUI() {
  const btn = document.getElementById('btn-owner-global-rider-toggle');
  const cnt = document.getElementById('owner-verified-gr-count');
  const fee = document.getElementById('owner-global-rider-fee');
  const auto = document.getElementById('owner-global-auto-push');
  const activeGr = globalRiders.filter(r => r.verified && !r.suspended).length;
  if (cnt) cnt.textContent = `${activeGr} Verified Global Riders`;
  if (fee && document.activeElement !== fee) fee.value = settings.globalRiderFee ?? globalRiderDefaultFee;
  if (auto) auto.checked = Boolean(settings.globalRiderAutoPush);
  if (btn) {
    const on = Boolean(settings.globalRiderPoolEnabled);
    btn.textContent = on ? '● ON (Pool Active)' : '○ OFF (Own Riders Only)';
    btn.className = on ? 'px-4 py-2 rounded-xl bg-emerald-600 text-white font-black' : 'px-4 py-2 rounded-xl bg-stone-800 text-stone-200 font-black';
  }
}

window.toggleVerifyOrderPayment = async function(orderId) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  const next = !o.paymentVerified;
  await updateOutletOrderAtomic(currentOutletId, orderId, {
    paymentVerified: next,
    paymentStatus: next ? 'PAID' : 'ONLINE_SUBMITTED',
    verifiedAt: next ? new Date().toISOString() : ''
  });
  renderOwnerLiveOrders();
  showToast(next ? `Order #${orderId} UPI पेमेंट Verified!` : 'Payment verification काढले.', 'success');
};

window.assignOwnRiderToOrder = async function(orderId, riderId) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  if (!riderId) {
    await updateOutletOrderAtomic(currentOutletId, orderId, { riderId: '', riderName: '', riderPhone: '', riderType: '', riderFee: 0 });
    renderOwnerLiveOrders();
    return showToast(`Rider unassigned from #${orderId}`, 'info');
  }
  const r = riders.find(x => x.id === riderId);
  if (!r) return;
  await updateOutletOrderAtomic(currentOutletId, orderId, {
    riderId: r.id, riderName: r.name, riderPhone: r.phone, riderType: 'OWN',
    riderFee: Number(r.feePerOrder || 35), payoutStatus: o.payoutStatus || 'DUE'
  });
  renderOwnerLiveOrders();
  showToast(`Rider ${r.name} assigned to #${orderId}`, 'success');
};

window.pushOrderToGlobalPool = async function(orderId) {
  if (!globalPoolMasterEnabled) return showToast('Super Admin ने Global Pool तात्पुरता बंद केला आहे.', 'error');
  if (!settings.globalRiderPoolEnabled) return showToast('आधी Owner → Riders → Global Shared Rider Pool "ON" करा.', 'error');
  const o = orders.find(x => x.id === orderId);
  if (!o || o.mode !== 'DELIVERY') return;
  if (o.paymentMethod !== 'COD' && !o.paymentVerified) {
    return showToast('आधी बँक/UPI अ‍ॅपमध्ये पेमेंट तपासून "Verify UPI" क्लिक करा.', 'error');
  }
  const jobId = `${currentOutletId}__${o.id}`;
  const fee = Number(settings.globalRiderFee ?? globalRiderDefaultFee ?? DEFAULT_GLOBAL_RIDER_FEE);
  const job = {
    id: jobId,
    outletId: currentOutletId,
    outletName: settings.name || currentOutletId,
    outletAddress: settings.address || '',
    outletPhone: settings.phone || '',
    orderId: o.id,
    orderDate: o.date || getLocalDateStr(),
    customerName: o.customerName || 'Customer',
    customerPhone: o.customerPhone || '',
    deliveryAddress: o.address || '',
    gpsUrl: o.gpsUrl || '',
    orderTotal: Number(o.grandTotal || 0),
    isPrepaid: true,
    riderFee: fee,
    poolStatus: 'OPEN',
    assignedRiderId: '', assignedRiderName: '', assignedRiderPhone: '',
    payoutStatus: 'DUE', payoutRef: '', paidAt: '', confirmedAt: '',
    createdAt: new Date().toISOString()
  };
  if (cloudDb) {
    await cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(jobId).set(job, { merge: true });
    await updateOutletOrderAtomic(currentOutletId, o.id, { poolJobId: jobId, riderFee: fee, riderType: 'GLOBAL', payoutStatus: 'DUE' });
  } else {
    const i = deliveryPoolJobs.findIndex(j => j.id === jobId);
    if (i >= 0) deliveryPoolJobs[i] = job; else deliveryPoolJobs.unshift(job);
    safeSetLocal('arekar_delivery_pool_v28', JSON.stringify(deliveryPoolJobs));
    o.poolJobId = jobId; o.riderFee = fee; o.riderType = 'GLOBAL'; o.payoutStatus = 'DUE';
    persistAllState();
  }
  renderOwnerLiveOrders();
  showToast(`Order #${o.id} Global Rider Pool मध्ये पाठवली! (₹${fee})`, 'success');
};

window.cancelGlobalPoolJob = async function(jobId) {
  const j = deliveryPoolJobs.find(x => x.id === jobId);
  if (!j || j.poolStatus !== 'OPEN') return showToast('फक्त OPEN जॉब रद्द करता येतो.', 'error');
  if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(jobId).delete();
  else {
    deliveryPoolJobs = deliveryPoolJobs.filter(x => x.id !== jobId);
    safeSetLocal('arekar_delivery_pool_v28', JSON.stringify(deliveryPoolJobs));
  }
  await updateOutletOrderAtomic(j.outletId, j.orderId, { poolJobId: '', riderType: '' });
  renderOwnerLiveOrders();
  showToast('Global Pool मधून ऑर्डर काढली.', 'info');
};

// ATOMIC ACCEPT LOCK — prevents two riders accepting the same delivery simultaneously!
window.acceptGlobalPoolJob = async function(jobId) {
  if (!loggedInRider) return showToast('आधी Rider लॉगिन करा.', 'error');
  if (!loggedInRider.isGlobal || !loggedInRider.verified || loggedInRider.suspended) {
    return showToast('Global Pool ऑर्डर फक्त SA-Verified राइडर्स स्वीकारू शकतात.', 'error');
  }
  if (!cloudDb) return showToast('Cloud Firestore कनेक्ट नाही — atomic lock साठी इंटरनेट आवश्यक आहे.', 'error');
  try {
    let lockedJob = null;
    await cloudDb.runTransaction(async tx => {
      const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(jobId);
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error('ही डिलिव्हरी काढून टाकली गेली आहे.');
      const job = snap.data();
      if (job.poolStatus !== 'OPEN' || job.assignedRiderId) {
        throw new Error(`उशीर झाला! ही ऑर्डर आधीच ${job.assignedRiderName || 'दुसऱ्या राइडरने'} स्वीकारली आहे.`);
      }
      lockedJob = job;
      tx.update(ref, {
        poolStatus: 'ACCEPTED',
        assignedRiderId: loggedInRider.id,
        assignedRiderName: loggedInRider.name,
        assignedRiderPhone: loggedInRider.phone,
        acceptedAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: new Date().toISOString()
      });
    });
    if (lockedJob) {
      await updateOutletOrderAtomic(lockedJob.outletId, lockedJob.orderId, {
        riderId: loggedInRider.id,
        riderName: loggedInRider.name,
        riderPhone: loggedInRider.phone,
        riderType: 'GLOBAL',
        riderFee: Number(lockedJob.riderFee || globalRiderDefaultFee),
        payoutStatus: 'DUE'
      });
    }
    showToast(`✅ ऑर्डर तुमच्यासाठी लॉक झाली! (${lockedJob?.orderId})`, 'success');
    switchRiderPortalTab('ACTIVE');
    renderRiderDashboard();
  } catch (err) {
    showToast(err.message || 'ऑर्डर स्वीकारताना त्रुटी आली.', 'error');
  }
};

window.advanceGlobalPoolJobStatus = async function(jobId, nextStatus) {
  const job = deliveryPoolJobs.find(j => j.id === jobId);
  if (!job || !loggedInRider || job.assignedRiderId !== loggedInRider.id) return;
  const orderStatusMap = { PICKED_UP: 'OUT_FOR_DELIVERY', DELIVERED: 'DELIVERED' };
  const patch = { poolStatus: nextStatus, updatedAt: new Date().toISOString() };
  if (nextStatus === 'PICKED_UP') patch.pickedAt = new Date().toISOString();
  if (nextStatus === 'DELIVERED') {
    patch.deliveredAt = new Date().toISOString();
    patch.payoutStatus = job.payoutStatus || 'DUE';
  }
  if (cloudDb) await cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).doc(jobId).update(patch);
  else Object.assign(job, patch);
  if (orderStatusMap[nextStatus]) {
    await updateOutletOrderAtomic(job.outletId, job.orderId, {
      status: orderStatusMap[nextStatus],
      ...(nextStatus === 'DELIVERED' ? { deliveredAt: patch.deliveredAt, balanceDue: 0, paymentStatus: 'PAID', payoutStatus: patch.payoutStatus } : {})
    });
  }
  showToast(`Order #${job.orderId} → ${nextStatus}`, 'success');
  renderRiderDashboard();
};

window.advanceOwnRiderOrder = async function(outletId, orderId, nextStatus) {
  if (!loggedInRider) return;
  const patch = { status: nextStatus };
  if (nextStatus === 'DELIVERED') {
    patch.deliveredAt = new Date().toISOString();
    patch.balanceDue = 0;
    patch.paymentStatus = 'PAID';
    patch.payoutStatus = 'DUE';
  }
  await updateOutletOrderAtomic(outletId, orderId, patch);
  await syncOwnRiderOrdersForReport();
  showToast(`Order #${orderId} → ${nextStatus}`, 'success');
  renderRiderDashboard();
};

window.switchRiderPortalTab = function(tab) {
  currentRiderTab = tab;
  ['POOL', 'ACTIVE', 'REPORTS'].forEach(t => {
    document.getElementById(`rider-panel-${t.toLowerCase()}`)?.classList.toggle('hidden', t !== tab);
    const btn = document.getElementById(`rtab-${t.toLowerCase()}`);
    if (btn) btn.className = t === tab
      ? 'px-3.5 py-2 rounded-2xl bg-sky-700 text-white border border-sky-700 font-extrabold'
      : 'px-3.5 py-2 rounded-2xl bg-white border border-stone-200 text-stone-700 font-extrabold';
  });
  if (tab === 'REPORTS') renderRiderReportsTab();
};

function renderRidersPanel() {
  renderOwnerGlobalRiderToggleUI();
  document.getElementById('owner-riders-list').innerHTML = riders.map((r, i) => `
    <div class="p-2.5 rounded-2xl bg-stone-50 border flex items-center justify-between gap-2">
      <span>🛵 <strong>${escapeHtml(r.name)}</strong> ${buildPhoneActionHtml(r.phone, r.name, true)} • PIN: <code class="font-bold text-orange-700">${escapeHtml(r.pin)}</code> • ₹${r.feePerOrder}</span>
      <button type="button" onclick="riders.splice(${i},1);persistAllState();renderRidersPanel()" class="text-red-600 font-bold">✕</button>
    </div>`).join('');
  const wList = document.getElementById('owner-waiters-list');
  if (wList) wList.innerHTML = waiters.map((w, i) => `
    <div class="p-2.5 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between">
      <span>🧑‍🍳 <strong>#${w.no} ${escapeHtml(w.name)}</strong> • PIN: <code class="font-bold text-purple-800">${escapeHtml(w.pin)}</code></span>
      <button type="button" onclick="waiters.splice(${i},1);persistAllState();renderRidersPanel()" class="text-red-600 font-bold">✕</button>
    </div>`).join('');
  renderOwnerRiderReports();
}

function renderRiderDashboard() {
  if (!loggedInRider) return;
  const hEl = document.getElementById('rider-portal-heading');
  const bEl = document.getElementById('rider-scope-badge');
  if (hEl) hEl.textContent = `${loggedInRider.name} (${loggedInRider.phone})`;
  if (bEl) bEl.textContent = loggedInRider.isGlobal ? '🌐 GLOBAL VERIFIED' : `🏪 ${loggedInRider.outletName || settings.name}`;

  const openJobs = loggedInRider.isGlobal ? deliveryPoolJobs.filter(j => j.poolStatus === 'OPEN') : [];
  const myGlobalActive = loggedInRider.isGlobal ? deliveryPoolJobs.filter(j => j.assignedRiderId === loggedInRider.id && ['ACCEPTED', 'PICKED_UP'].includes(j.poolStatus)) : [];
  const ownOid = loggedInRider.outletId || currentOutletId;
  const ownOrdersList = ownRiderOutletOrdersCache[ownOid] || (ownOid === currentOutletId ? orders : []);
  const myOwnActive = !loggedInRider.isGlobal ? ownOrdersList.filter(o => o && o.mode === 'DELIVERY' && o.riderId === loggedInRider.id && !['DELIVERED', 'CANCELLED'].includes(o.status)) : [];

  const poolCnt = document.getElementById('rtab-pool-count');
  const actCnt = document.getElementById('rtab-active-count');
  if (poolCnt) poolCnt.textContent = String(openJobs.length);
  if (actCnt) actCnt.textContent = String(myGlobalActive.length + myOwnActive.length);
  document.getElementById('rtab-pool')?.classList.toggle('hidden', !loggedInRider.isGlobal);
  if (!loggedInRider.isGlobal && currentRiderTab === 'POOL') currentRiderTab = 'ACTIVE';

  const poolPanel = document.getElementById('rider-panel-pool');
  if (poolPanel) {
    poolPanel.innerHTML = openJobs.length ? openJobs.map(j => `
      <div class="soft-card rounded-3xl p-4 space-y-2 border-sky-300 text-xs">
        <div class="flex justify-between font-black gap-2">
          <span>🏪 ${escapeHtml(j.outletName)}</span>
          <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">₹${j.riderFee} Fee</span>
        </div>
        <p class="font-bold text-stone-700">#${escapeHtml(j.orderId)} • ${escapeHtml(j.deliveryAddress || 'GPS Link उपलब्ध')}</p>
        <p class="text-[11px] text-emerald-800 font-extrabold">✅ 100% Online Prepaid (कॅश गोळा करायची नाही)</p>
        <button type="button" onclick="acceptGlobalPoolJob('${escapeJsSingle(j.id)}')" class="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-black">🔒 Accept Delivery (Atomic Lock)</button>
      </div>`).join('') : `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">सध्या Pool मध्ये कोणतीही नवीन डिलिव्हरी नाही.</p>`;
  }

  const activePanel = document.getElementById('rider-panel-active');
  if (activePanel) {
    const globalHtml = myGlobalActive.map(j => `
      <div class="soft-card rounded-3xl p-4 space-y-2 text-xs border-sky-300">
        <div class="flex justify-between font-black gap-2"><span>#${escapeHtml(j.orderId)} • ${escapeHtml(j.outletName)}</span><span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900">${escapeHtml(j.poolStatus)}</span></div>
        <p><strong>Pickup:</strong> ${escapeHtml(j.outletAddress)} ${buildPhoneActionHtml(j.outletPhone, j.outletName, true)}</p>
        <p><strong>Drop:</strong> ${escapeHtml(j.customerName)} — ${escapeHtml(j.deliveryAddress)} ${buildPhoneActionHtml(j.customerPhone, j.customerName, true)}</p>
        ${j.gpsUrl ? `<a href="${escapeHtml(j.gpsUrl)}" target="_blank" rel="noopener" class="inline-block px-3 py-1 rounded-lg bg-blue-100 text-blue-800 font-extrabold">🗺️ Open Google Map</a>` : ''}
        <div class="flex gap-2 pt-1">
          ${j.poolStatus === 'ACCEPTED' ? `<button type="button" onclick="advanceGlobalPoolJobStatus('${escapeJsSingle(j.id)}','PICKED_UP')" class="flex-1 py-2.5 rounded-xl bg-amber-500 text-stone-950 font-black">📦 Picked Up / Out</button>` : ''}
          ${j.poolStatus === 'PICKED_UP' ? `<button type="button" onclick="advanceGlobalPoolJobStatus('${escapeJsSingle(j.id)}','DELIVERED')" class="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-black">✅ Mark Delivered</button>` : ''}
        </div>
      </div>`);

    const ownHtml = myOwnActive.map(o => `
      <div class="soft-card rounded-3xl p-4 space-y-2 text-xs border-orange-300">
        <div class="flex justify-between font-black gap-2"><span>#${escapeHtml(o.id)} • ${escapeHtml(loggedInRider.outletName || settings.name)}</span><span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900">${escapeHtml(o.status)}</span></div>
        <p><strong>Drop:</strong> ${escapeHtml(o.customerName)} — ${escapeHtml(o.address || '')} ${buildPhoneActionHtml(o.customerPhone, o.customerName, true)}</p>
        ${o.gpsUrl ? `<a href="${escapeHtml(o.gpsUrl)}" target="_blank" rel="noopener" class="inline-block px-3 py-1 rounded-lg bg-blue-100 text-blue-800 font-extrabold">🗺️ Open Google Map</a>` : ''}
        <div class="flex gap-2 pt-1">
          ${['NEW', 'PREPARING', 'READY'].includes(o.status) ? `<button type="button" onclick="advanceOwnRiderOrder('${escapeJsSingle(ownOid)}','${escapeJsSingle(o.id)}','OUT_FOR_DELIVERY')" class="flex-1 py-2.5 rounded-xl bg-amber-500 text-stone-950 font-black">📦 Out for Delivery</button>` : ''}
          ${o.status === 'OUT_FOR_DELIVERY' ? `<button type="button" onclick="advanceOwnRiderOrder('${escapeJsSingle(ownOid)}','${escapeJsSingle(o.id)}','DELIVERED')" class="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-black">✅ Mark Delivered</button>` : ''}
        </div>
      </div>`);

    activePanel.innerHTML = [...globalHtml, ...ownHtml].join('') || `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">कोणतीही चालू डिलिव्हरी नाही.</p>`;
  }

  switchRiderPortalTab(currentRiderTab);
}
