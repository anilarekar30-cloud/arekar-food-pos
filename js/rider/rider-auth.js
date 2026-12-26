// =========================================================================
// DEDICATED MARKETPLACE RIDER LOGIN (Mobile + PIN) & SELF-REGISTRATION
// Supports SA-Verified Global Pool Riders AND Own Outlet Riders.
// =========================================================================
async function syncOwnRiderOrdersForReport() {
  if (!loggedInRider || loggedInRider.isGlobal) return;
  const oid = loggedInRider.outletId || currentOutletId;
  if (cloudDb) {
    try {
      const snap = await cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(oid).get();
      if (snap.exists) {
        const data = snap.data() || {};
        ownRiderOutletOrdersCache[oid] = Array.isArray(data.orders) ? data.orders : [];
        return;
      }
    } catch {}
  }
  ownRiderOutletOrdersCache[oid] = oid === currentOutletId
    ? (Array.isArray(orders) ? orders : [])
    : safeReadJson(`arekar_pos_${oid}_orders`, []);
}

window.openDedicatedRiderLoginModal = function() {
  switchRiderModalTab('LOGIN');
  document.getElementById('modal-rider-login')?.classList.remove('hidden');
  setTimeout(() => document.getElementById('rlog-phone')?.focus(), 60);
};

window.switchRiderModalTab = function(tab) {
  document.getElementById('rlog-panel-login')?.classList.toggle('hidden', tab !== 'LOGIN');
  document.getElementById('rlog-panel-reg')?.classList.toggle('hidden', tab !== 'REGISTER');
  const tl = document.getElementById('rlog-tab-login');
  const tr = document.getElementById('rlog-tab-reg');
  if (tl) tl.className = tab === 'LOGIN' ? 'py-2 rounded-xl bg-sky-700 text-white font-extrabold' : 'py-2 rounded-xl text-stone-700 font-extrabold';
  if (tr) tr.className = tab === 'REGISTER' ? 'py-2 rounded-xl bg-emerald-600 text-white font-extrabold' : 'py-2 rounded-xl text-stone-700 font-extrabold';
};

window.submitRiderPoolRegistration = async function() {
  const name = String(document.getElementById('rreg-name')?.value || '').trim();
  const phone = normalizePhone10(document.getElementById('rreg-phone')?.value || '');
  const pin = String(document.getElementById('rreg-pin')?.value || '').trim();
  const vehicle = String(document.getElementById('rreg-vehicle')?.value || '').trim().toUpperCase();
  const upiId = cleanUpiId(document.getElementById('rreg-upi')?.value || '');
  if (!name || phone.length !== 10 || pin.length < 4) return showToast('नाव, 10-अंकी मोबाईल आणि किमान 4-अंकी PIN टाका.', 'error');
  if (upiId && !isValidUpiId(upiId)) return showToast('वैध UPI ID टाका किंवा रिकामा सोडा.', 'error');

  const riderDoc = { id: 'gr_' + phone, name, phone, pin, vehicle, upiId, verified: false, suspended: false, createdAt: new Date().toISOString() };
  if (cloudDb) {
    const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).doc(riderDoc.id);
    try {
      const ex = await ref.get();
      if (ex.exists) return showToast('हा मोबाईल नंबर आधीच नोंदणीकृत आहे. कृपया लॉगिन करा.', 'error');
      await ref.set(riderDoc);
    } catch (err) {
      return showToast('नोंदणी करताना त्रुटी आली: ' + (err.message || err), 'error');
    }
  } else {
    if (globalRiders.some(r => normalizePhone10(r.phone) === phone)) return showToast('हा मोबाईल नंबर आधीच नोंदणीकृत आहे.', 'error');
    globalRiders.push(riderDoc);
    safeSetLocal('arekar_global_riders_v28', JSON.stringify(globalRiders));
  }
  showToast('अर्ज सादर झाला! Super Admin ने Verify केल्यावर लॉगिन सुरू होईल.', 'success');
  switchRiderModalTab('LOGIN');
};

window.handleDedicatedRiderLogin = async function() {
  const phone = normalizePhone10(document.getElementById('rlog-phone')?.value || '');
  const pin = String(document.getElementById('rlog-pin')?.value || '').trim();
  if (phone.length !== 10 || pin.length < 4) return showToast('10-अंकी मोबाईल व PIN दोन्ही टाका.', 'error');

  // 1) Check Global Pool Riders (local cache + direct Firestore fallback)
  let gMatch = globalRiders.find(r => normalizePhone10(r.phone) === phone && String(r.pin) === pin);
  if (!gMatch && cloudDb) {
    try {
      const gSnap = await cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).doc('gr_' + phone).get();
      if (gSnap.exists) {
        const gd = { id: gSnap.id, ...gSnap.data() };
        if (!globalRiders.some(x => x.id === gd.id)) globalRiders.push(gd);
        if (String(gd.pin) === pin) gMatch = gd;
      }
    } catch {}
  }
  if (gMatch) {
    if (gMatch.suspended) return showToast('तुमचे Rider खाते Super Admin ने बंद केले आहे.', 'error');
    if (!gMatch.verified) return showToast('⏳ तुमचे खाते अद्याप Super Admin Verify साठी प्रलंबित आहे.', 'info');
    loggedInRider = { ...gMatch, isGlobal: true };
    closeModal('modal-rider-login');
    currentRiderTab = 'POOL';
    switchRoleView('rider');
    showToast(`स्वागत आहे ${gMatch.name}! (Global Pool)`, 'success');
    return;
  }

  // 2) Check Current Outlet's Own Riders
  const oMatch = (Array.isArray(riders) ? riders : []).find(r => normalizePhone10(r.phone) === phone && String(r.pin) === pin);
  if (oMatch) {
    loggedInRider = { ...oMatch, isGlobal: false, outletId: currentOutletId, outletName: settings.name || currentOutletId };
    await syncOwnRiderOrdersForReport();
    closeModal('modal-rider-login');
    currentRiderTab = 'ACTIVE';
    switchRoleView('rider');
    showToast(`स्वागत आहे ${oMatch.name}! (${settings.name})`, 'success');
    return;
  }

  // 3) Check all registered outlets (local cache first, then Firestore)
  if (Array.isArray(outletRegistry)) {
    for (const o of outletRegistry) {
      let oRiders = o.id === currentOutletId ? (Array.isArray(riders) ? riders : []) : safeReadJson(`arekar_pos_${o.id}_riders`, []);
      let oOrders = null;
      let m = (Array.isArray(oRiders) ? oRiders : []).find(r => normalizePhone10(r.phone) === phone && String(r.pin) === pin);
      if (!m && cloudDb) {
        try {
          const snap = await cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(o.id).get();
          if (snap.exists) {
            const d = snap.data() || {};
            oRiders = Array.isArray(d.riders) ? d.riders : [];
            oOrders = Array.isArray(d.orders) ? d.orders : [];
            m = oRiders.find(r => normalizePhone10(r.phone) === phone && String(r.pin) === pin);
          }
        } catch {}
      }
      if (m) {
        loggedInRider = { ...m, isGlobal: false, outletId: o.id, outletName: o.name };
        if (oOrders) ownRiderOutletOrdersCache[o.id] = oOrders;
        else await syncOwnRiderOrdersForReport();
        closeModal('modal-rider-login');
        currentRiderTab = 'ACTIVE';
        switchRoleView('rider');
        showToast(`स्वागत आहे ${m.name}! (${o.name})`, 'success');
        return;
      }
    }
  }

  showToast('मोबाईल नंबर किंवा PIN चुकीचा आहे.', 'error');
};

window.exitRiderToHome = function() {
  loggedInRider = null;
  switchRoleView(enteredFromMarketplace ? 'marketplace' : 'customer');
};

window.refreshRiderPortal = async function() {
  await syncOwnRiderOrdersForReport();
  renderRiderDashboard();
  showToast('डेटा रिफ्रेश झाला!', 'info');
};
