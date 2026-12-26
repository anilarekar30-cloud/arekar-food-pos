// =========================================================================
// HEADER, ROLE ROUTING, STEALTH LOGIN & SUPER ADMIN OUTLET REGISTRY
// =========================================================================
function updateHeaderBranding() {
  const backBtn = document.getElementById('btn-back-to-marketplace');
  const avEl = document.getElementById('header-brand-avatar');
  const titleEl = document.getElementById('header-brand-title');
  const subEl = document.getElementById('header-brand-subtitle');
  const countBadge = document.getElementById('header-outlet-count-badge');
  const exitSaBtn = document.getElementById('btn-header-exit-sa');

  const activeCount = outletRegistry.filter(o => o.active !== false).length;
  if (countBadge) countBadge.textContent = `• ${activeCount} OUTLETS`;
  if (exitSaBtn) exitSaBtn.classList.toggle('hidden', !isSuperAdminUnlocked);

  if (currentRole === 'marketplace') {
    if (countBadge) countBadge.classList.remove('hidden');
    if (backBtn) { backBtn.classList.add('hidden'); backBtn.classList.remove('inline-flex'); }
    if (titleEl) { titleEl.textContent = marketplaceBrandName; titleEl.style.color = ''; }
    if (subEl) subEl.textContent = 'Order Directly From All Registered Local Outlets';
    if (avEl) { avEl.style.backgroundColor = '#ea580c'; avEl.innerHTML = marketplaceBrandName.slice(0, 2).toUpperCase(); }
  } else {
    if (countBadge) countBadge.classList.add('hidden');
    const showBack = enteredFromMarketplace || isSuperAdminUnlocked;
    if (backBtn) {
      backBtn.classList.toggle('hidden', !showBack);
      backBtn.classList.toggle('inline-flex', showBack);
    }
    const themeCol = settings.themeColor || '#ea580c';
    if (titleEl) { titleEl.textContent = settings.name || 'Outlet'; titleEl.style.color = themeCol; }
    if (subEl) subEl.textContent = `${settings.address || 'Dahanu'} • ${settings.phone || ''}`;
    if (avEl) {
      avEl.style.backgroundColor = themeCol;
      if (settings.logoUrl) {
        const z = (settings.logoZoom || 100) / 100;
        const lx = settings.logoX || 0, ly = settings.logoY || 0;
        avEl.innerHTML = `<img src="${escapeHtml(settings.logoUrl)}" alt="" style="transform:scale(${z}) translate(${lx}px,${ly}px)" class="w-full h-full object-cover origin-center" />`;
      } else {
        avEl.innerHTML = (settings.name || 'FO').slice(0, 2).toUpperCase();
      }
    }
  }
  updateMyCartsHeaderBadge();
}

function switchRoleView(role) {
  currentRole = role;
  if (role !== 'marketplace') stopFeaturedAdCarousel();
  ['marketplace', 'customer', 'owner', 'kitchen', 'rider', 'waiter'].forEach(v => {
    document.getElementById(`view-${v}`)?.classList.toggle('hidden', v !== role);
  });
  updateHeaderBranding();
  if (role === 'marketplace') renderMarketplaceView();
  else if (role === 'customer') renderCustomerStorefront(true);
  else if (role === 'owner') renderOwnerDashboard();
  else if (role === 'kitchen') renderKitchenDashboard();
  else if (role === 'rider') renderRiderDashboard();
  else if (role === 'waiter') renderWaiterPortal();
}

window.returnToMarketplace = function() { switchRoleView('marketplace'); refreshMarketplaceCloudCache(); };
window.exitRoleToCustomer = function() { loggedInWaiter = null; loggedInRider = null; switchRoleView('customer'); };

window.openStaffLoginModal = function() {
  document.getElementById('login-access-id').value = 'admin';
  document.getElementById('login-pin-input').value = '';
  document.getElementById('sa-forgot-box')?.classList.add('hidden');
  document.getElementById('modal-login')?.classList.remove('hidden');
  setTimeout(() => document.getElementById('login-pin-input')?.focus(), 60);
};

window.closeModal = function(id) { document.getElementById(id)?.classList.add('hidden'); };
window.toggleInputPasswordVisibility = function(id) {
  const inp = document.getElementById(id);
  if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
};
window.toggleSaForgotBox = function() { document.getElementById('sa-forgot-box')?.classList.toggle('hidden'); };

window.recoverSuperAdminPin = function() {
  const key = (document.getElementById('sa-forgot-key')?.value || '').trim();
  const newPin = (document.getElementById('sa-forgot-newpin')?.value || '').trim();
  if (!saRecoveryKey) return showToast('Recovery Key सेट केलेली नाही. Firebase Console मधून PIN पहा.', 'error');
  if (key !== saRecoveryKey) return showToast('चुकीची Recovery Key!', 'error');
  if (newPin.length < 4) return showToast('नवीन PIN किमान 4 अंकी असावा.', 'error');
  superAdminPin = newPin;
  safeSetLocal('arekar_super_admin_pin', superAdminPin);
  cloudSaveSystemRegistry();
  document.getElementById('sa-forgot-box')?.classList.add('hidden');
  showToast('Super Admin PIN यशस्वीरित्या बदलला!', 'success');
};

window.handlePortalLogin = function() {
  const role = document.getElementById('login-role-select')?.value || 'owner';
  const accessId = (document.getElementById('login-access-id')?.value || '').replace(/\s+/g, '').toLowerCase();
  const pin = (document.getElementById('login-pin-input')?.value || '').trim();

  if (accessId === 'adminsuper' || accessId === 'superadmin') {
    if (pin !== String(superAdminPin)) return showToast('Invalid Super Admin PIN.', 'error');
    isSuperAdminUnlocked = true;
    closeModal('modal-login');
    openSuperAdminDrawer();
    updateHeaderBranding();
    showToast('Super Admin Console unlocked!', 'success');
    return;
  }

  const activeMeta = outletRegistry.find(o => o.id === currentOutletId);
  if (activeMeta && activeMeta.active === false) {
    return showToast('This outlet is suspended by Super Admin.', 'error');
  }

  if (role === 'owner') {
    const expected = String(settings.ownerPin || '1234');
    if (pin !== expected) return showToast('Invalid Owner PIN. (विसरल्यास Super Admin कडे Reset करा.)', 'error');
    closeModal('modal-login');
    switchRoleView('owner');
    showToast(`Welcome to ${settings.name} Owner POS!`, 'success');
  } else if (role === 'kitchen') {
    const expected = String(settings.kitchenPin || '1111');
    if (pin !== expected) return showToast('Invalid Kitchen PIN.', 'error');
    closeModal('modal-login');
    switchRoleView('kitchen');
    showToast('Kitchen Display (KDS) unlocked!', 'success');
  } else if (role === 'waiter') {
    if (!isOutletWaiterAllowed(currentOutletId) || !settings.waiterEnabled) {
      return showToast('Waiter login is disabled for this outlet.', 'error');
    }
    const matched = waiters.find(w => String(w.pin) === pin);
    if (!matched) return showToast('Invalid Waiter PIN.', 'error');
    loggedInWaiter = matched;
    closeModal('modal-login');
    switchRoleView('waiter');
    showToast(`Welcome Waiter #${matched.no} (${matched.name})!`, 'success');
  } else if (role === 'rider') {
    closeModal('modal-login');
    openDedicatedRiderLoginModal();
    const pinEl = document.getElementById('rlog-pin');
    if (pinEl && pin) pinEl.value = pin;
  }
};

window.openSuperAdminDrawer = function() {
  document.getElementById('super-admin-drawer')?.classList.remove('hidden');
  document.getElementById('sa-brand-name-input').value = marketplaceBrandName;
  document.getElementById('sa-hero-title-input').value = marketplaceHeroTitle;
  document.getElementById('sa-site-url-input').value = window.location.href.split('?')[0];
  document.getElementById('sa-pin-input').value = superAdminPin;
  document.getElementById('sa-recovery-key-input').value = saRecoveryKey;
  document.getElementById('sa-recovery-email-input').value = saRecoveryEmail;
  document.getElementById('sa-max-ad-slots').value = maxAdSlots;
  setFeatureReleaseChannel(featureReleaseChannel, true);
  renderSaRateCard();
  renderSuperAdminOutlets();
  const pend = globalRiders.filter(r => !r.verified && !r.suspended).length;
  const pb = document.getElementById('sa-gr-pending-badge');
  if (pb) pb.textContent = String(pend);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.closeSuperAdminDrawer = function() { document.getElementById('super-admin-drawer')?.classList.add('hidden'); };
window.exitSuperAdminSession = function() { isSuperAdminUnlocked = false; closeSuperAdminDrawer(); updateHeaderBranding(); showToast('Exited Super Admin session.', 'info'); };
window.toggleSuperAdminCompact = function() {
  const hidden = document.getElementById('super-admin-body').classList.toggle('hidden');
  document.getElementById('btn-sa-minimize').textContent = hidden ? '🔽 Expand' : '🔼 Minimize';
};
window.updateSuperAdminPin = function(v) { if (v && v.trim().length >= 4) { superAdminPin = v.trim(); safeSetLocal('arekar_super_admin_pin', superAdminPin); cloudSaveSystemRegistry(); } };
window.saveSaRecoverySettings = function() {
  saRecoveryKey = String(document.getElementById('sa-recovery-key-input').value || '').trim();
  saRecoveryEmail = String(document.getElementById('sa-recovery-email-input').value || '').trim();
  safeSetLocal('arekar_sa_recovery_key', saRecoveryKey);
  safeSetLocal('arekar_sa_recovery_email', saRecoveryEmail);
  cloudSaveSystemRegistry();
  showToast('SA Recovery Key saved!', 'success');
};

window.setFeatureReleaseChannel = function(channel, silent = false) {
  featureReleaseChannel = channel;
  safeSetLocal('arekar_feature_release_channel', channel);
  cloudSaveSystemRegistry();
  document.getElementById('btn-release-testing').className = channel === 'TESTING' ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-amber-400 text-stone-950' : 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-stone-800 text-stone-300';
  document.getElementById('btn-release-all').className = channel === 'ALL' ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500 text-stone-950' : 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-stone-800 text-stone-300';
  const desc = document.getElementById('sa-release-desc');
  if (desc) {
    desc.textContent = channel === 'TESTING'
      ? 'Testing new updates ONLY on 🧪 Testing Outlets. Production live outlets remain safe.'
      : '🚀 New features are LIVE across ALL registered outlets.';
  }
  if (!silent) showToast(`Release Channel → ${channel}`, 'success');
};

window.saveSuperAdminBranding = function() {
  marketplaceBrandName = document.getElementById('sa-brand-name-input').value.trim() || 'DAHANU FOOD MARKET HUB';
  marketplaceHeroTitle = document.getElementById('sa-hero-title-input').value.trim() || 'Discover Dishes Across All Over Dahanu.';
  safeSetLocal('arekar_mp_brand_name', marketplaceBrandName);
  safeSetLocal('arekar_mp_hero_title', marketplaceHeroTitle);
  cloudSaveSystemRegistry(); updateHeaderBranding();
};

window.createNewClientOutlet = function() {
  const name = String(document.getElementById('sa-new-name').value || '').trim();
  const city = String(document.getElementById('sa-new-city').value || 'Dahanu').trim();
  const phone = String(document.getElementById('sa-new-phone').value || '').trim();
  const regFee = Number(document.getElementById('sa-new-regfee').value || 1500);
  const commissionPct = Number(document.getElementById('sa-new-commpct').value || 4);
  if (!name) return showToast('Enter outlet name.', 'error');
  const id = 'outlet_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Math.floor(1000 + Math.random() * 9000);
  outletRegistry.push({ id, name, city, phone, lat: 19.9905, lng: 72.7397, active: true, channel: 'PRODUCTION', billingModel: 'COMMISSION', regFee, regFeePaid: false, commissionPct, commissionCap: 2499, rechargeEnabled: false, walletBalance: 1000, dineInEnabled: true, waiterEnabled: false, photoUploadEnabled: false, adPlan: null });
  safeSetLocal(`arekar_pos_${id}_menu`, JSON.stringify([]));
  saveOutletRegistry(); renderSuperAdminOutlets(); updateHeaderBranding();
  showToast(`Outlet "${name}" created!`, 'success');
};

window.toggleOutletFlag = function(oid, field, invertDefaultTrue = false) {
  const o = outletRegistry.find(x => x.id === oid); if (!o) return;
  if (field === 'channel') o.channel = o.channel === 'TESTING' ? 'PRODUCTION' : 'TESTING';
  else if (field === 'active') o.active = o.active === false;
  else if (field === 'regFeePaid') o.regFeePaid = !o.regFeePaid;
  else if (invertDefaultTrue) o[field] = o[field] === false;
  else o[field] = !o[field];
  if (field === 'rechargeEnabled' && o.walletBalance === undefined) o.walletBalance = 1000;
  saveOutletRegistry(); renderSuperAdminOutlets(); updateHeaderBranding();
  if (currentRole === 'owner' && currentOutletId === oid) renderOwnerDashboard();
};

window.topUpOutletWallet = function(oid, amount = 1000) {
  const o = outletRegistry.find(x => x.id === oid); if (!o) return;
  o.walletBalance = Number(o.walletBalance || 0) + Number(amount);
  saveOutletRegistry(); renderSuperAdminOutlets();
  if (currentRole === 'owner' && currentOutletId === oid) renderOwnerDashboard();
  showToast(`Added ₹${amount} to ${o.name} wallet (Bal: ₹${o.walletBalance})`, 'success');
};

window.updateOutletBillingConfig = function(oid, field, val) {
  const o = outletRegistry.find(x => x.id === oid); if (!o) return;
  o[field] = field === 'billingModel' ? val : Math.max(0, Number(val || 0));
  saveOutletRegistry(); renderSuperAdminOutlets();
  if (currentRole === 'owner' && currentOutletId === oid) renderOwnerDashboard();
};

// Super Admin Clear Test Transactions
window.openSaClearTxnsModal = function(oid) {
  saClearTargetOid = oid;
  const o = outletRegistry.find(x => x.id === oid);
  const oOrds = oid === currentOutletId ? orders : (safeReadJson(`arekar_pos_${oid}_orders`, []) || []);
  document.getElementById('sa-clear-txns-desc').innerHTML = `<strong>${escapeHtml(o?.name || oid)}</strong> चे <strong>${oOrds.length} Test Orders</strong> / Bookings साफ करायचे का? (Menu, UPI, Timings, Settings सुरक्षित राहतील.)`;
  document.getElementById('chk-clear-reviews').checked = false;
  document.getElementById('modal-sa-clear-txns')?.classList.remove('hidden');
};

window.confirmSaClearTransactions = function() {
  const clrOrds = document.getElementById('chk-clear-orders')?.checked;
  const clrBk = document.getElementById('chk-clear-bookings')?.checked;
  const clrRev = document.getElementById('chk-clear-reviews')?.checked;
  const oid = saClearTargetOid;
  const ts = new Date().toISOString();
  const prefix = `arekar_pos_${oid}_`;
  const tgtSet = oid === currentOutletId ? settings : (safeReadJson(prefix + 'settings', {}) || {});
  if (clrOrds) {
    tgtSet.lastOrdersClearedAt = ts;
    safeSetLocal(prefix + 'orders', JSON.stringify([]));
    if (oid === currentOutletId) { orders = []; lastKnownOrderIds = new Set(); }
  }
  if (clrBk) {
    safeSetLocal(prefix + 'bookings', JSON.stringify([]));
    if (oid === currentOutletId) tableBookings = [];
  }
  if (clrRev) {
    safeSetLocal(prefix + 'reviews', JSON.stringify([]));
    if (oid === currentOutletId) reviews = [];
    if (mpCloudCache[oid]) mpCloudCache[oid].reviews = [];
  }
  safeSetLocal(prefix + 'settings', JSON.stringify(tgtSet));
  safeSetLocal(prefix + 'updated_at', ts);
  if (cloudDb) {
    const patch = { updatedAt: ts, lastOrdersClearedAt: tgtSet.lastOrdersClearedAt || '' };
    if (clrOrds) patch.orders = [];
    if (clrBk) patch.tableBookings = [];
    if (clrRev) patch.reviews = [];
    cloudDb.collection('outlets').doc(oid).set(patch, { merge: true }).catch(() => {});
  }
  closeModal('modal-sa-clear-txns'); renderSuperAdminOutlets();
  if (currentRole === 'owner' && oid === currentOutletId) renderOwnerDashboard();
  if (currentRole === 'marketplace') renderMarketplaceView();
  showToast('🧹 Test transactions permanently cleared!', 'success');
};

// Super Admin Reset Outlet PINs
window.openSaResetPinsModal = function(oid) {
  saResetPinsTargetOid = oid;
  const o = outletRegistry.find(x => x.id === oid);
  const tgtSet = oid === currentOutletId ? settings : (safeReadJson(`arekar_pos_${oid}_settings`, {}) || {});
  document.getElementById('sa-reset-pins-title').textContent = `🔑 Reset PINs — ${o?.name || oid}`;
  document.getElementById('sa-reset-owner-pin').value = tgtSet.ownerPin || '1234';
  document.getElementById('sa-reset-kitchen-pin').value = tgtSet.kitchenPin || '1111';
  document.getElementById('modal-sa-reset-pins')?.classList.remove('hidden');
};
window.confirmSaResetPins = function() {
  const oPin = String(document.getElementById('sa-reset-owner-pin').value || '').trim();
  const kPin = String(document.getElementById('sa-reset-kitchen-pin').value || '').trim();
  if (oPin.length < 4 || kPin.length < 4) return showToast('PINs must be min 4 chars.', 'error');
  const oid = saResetPinsTargetOid, prefix = `arekar_pos_${oid}_`;
  const tgtSet = oid === currentOutletId ? settings : (safeReadJson(prefix + 'settings', {}) || {});
  tgtSet.ownerPin = oPin; tgtSet.kitchenPin = kPin;
  safeSetLocal(prefix + 'settings', JSON.stringify(tgtSet));
  if (cloudDb) cloudDb.collection('outlets').doc(oid).set({ settings: tgtSet, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
  closeModal('modal-sa-reset-pins'); showToast('PINs updated!', 'success');
};

function renderSuperAdminOutlets() {
  const grid = document.getElementById('sa-outlets-grid');
  if (!grid) return;
  const baseUrl = window.location.href.split('?')[0];
  const curMonth = getLocalMonthStr();
  grid.innerHTML = outletRegistry.map(o => {
    const directUrl = `${baseUrl}?outlet=${encodeURIComponent(o.id)}`;
    const stats = getOutletMonthlyCommissionStats(o.id, curMonth);
    const oOrds = o.id === currentOutletId ? orders : (safeReadJson(`arekar_pos_${o.id}_orders`, []) || []);
    const oRevs = (o.id === currentOutletId ? reviews : (getCachedOutletSnapshot(o.id).reviews || []));
    const isSusp = o.active === false;
    return `
      <div class="p-3 rounded-2xl bg-stone-900 border ${isSusp ? 'border-red-500/60 opacity-80' : 'border-stone-800'} space-y-2 text-[10px]">
        <div class="flex items-center justify-between gap-2">
          <h4 class="font-black text-xs text-white truncate">${escapeHtml(o.name)}</h4>
          <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','channel')" class="px-2 py-0.5 rounded-full font-extrabold ${o.channel === 'TESTING' ? 'bg-amber-400/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}">${o.channel === 'TESTING' ? '🧪 TESTING' : '🚀 PROD'}</button>
        </div>
        <div class="flex flex-wrap gap-1">
          <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','dineInEnabled',true)" class="px-1.5 py-1 rounded font-bold ${o.dineInEnabled !== false ? 'bg-emerald-900 text-emerald-200' : 'bg-stone-800 text-stone-400'}">🍽️ Dine-In: ${o.dineInEnabled !== false ? 'ON' : 'OFF'}</button>
          <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','waiterEnabled')" class="px-1.5 py-1 rounded font-bold ${o.waiterEnabled ? 'bg-purple-900 text-purple-200' : 'bg-stone-800 text-stone-400'}">🧑‍🍳 Waiter: ${o.waiterEnabled ? 'ON' : 'OFF'}</button>
          <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','photoUploadEnabled')" class="px-1.5 py-1 rounded font-bold ${o.photoUploadEnabled ? 'bg-sky-900 text-sky-200' : 'bg-stone-800 text-stone-400'}">📷 Upload: ${o.photoUploadEnabled ? 'ON' : 'OFF'}</button>
          <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','rechargeEnabled')" class="px-1.5 py-1 rounded font-bold ${o.rechargeEnabled ? 'bg-amber-900 text-amber-200' : 'bg-stone-800 text-stone-400'}">💳 Wallet: ${o.rechargeEnabled ? 'ON' : 'OFF'}</button>
        </div>
        <div class="p-2 rounded-xl bg-stone-950 border border-stone-800 space-y-1">
          <div class="flex items-center justify-between gap-1">
            <span>Reg ₹<input type="number" value="${o.regFee ?? 1500}" onchange="updateOutletBillingConfig('${escapeJsSingle(o.id)}','regFee',this.value)" class="w-12 bg-stone-900 border border-stone-700 px-1 rounded text-amber-300 font-bold"/></span>
            <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','regFeePaid')" class="px-1.5 py-0.5 rounded font-black ${o.regFeePaid ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-stone-950'}">${o.regFeePaid ? 'PAID' : 'PENDING'}</button>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span>Comm <input type="number" step="0.5" value="${o.commissionPct ?? 4}" onchange="updateOutletBillingConfig('${escapeJsSingle(o.id)}','commissionPct',this.value)" class="w-10 bg-stone-900 border border-stone-700 px-1 rounded text-white font-bold"/>%</span>
            <span>Cap ₹<input type="number" value="${o.commissionCap ?? 2499}" onchange="updateOutletBillingConfig('${escapeJsSingle(o.id)}','commissionCap',this.value)" class="w-12 bg-stone-900 border border-stone-700 px-1 rounded text-amber-300 font-bold"/></span>
          </div>
          <p class="text-stone-400">Online: <strong class="text-white">₹${stats.monthlyOnlineTurnover}</strong> • Due: <strong class="text-amber-300">₹${stats.cappedCommission}</strong></p>
          ${o.rechargeEnabled ? `<div class="flex items-center justify-between pt-1 border-t border-stone-800"><span class="font-bold ${Number(o.walletBalance || 0) < 200 ? 'text-red-400' : 'text-emerald-300'}">Bal: ₹${Number(o.walletBalance || 0)}</span><button type="button" onclick="topUpOutletWallet('${escapeJsSingle(o.id)}',1000)" class="px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 font-black">+₹1000</button></div>` : ''}
          ${o.adPlan ? `<p class="text-amber-300 font-bold truncate">📣 Ad: ${o.adPlan.isDummyDemo ? '[DEMO] ' : ''}${escapeHtml(o.adPlan.pkgName || 'Active')} (Till ${escapeHtml(o.adPlan.endDate || '-')})</p>` : ''}
        </div>
        <div class="grid grid-cols-2 gap-1">
          <button type="button" onclick="openSaAdsModal('${escapeJsSingle(o.id)}')" class="py-1 rounded-lg bg-purple-700 hover:bg-purple-600 text-white font-extrabold">📣 Ads/Pre-Order</button>
          <button type="button" onclick="openSaReviewsModal('${escapeJsSingle(o.id)}')" class="py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-extrabold">⭐ Reviews (${oRevs.length})</button>
          <button type="button" onclick="openSaResetPinsModal('${escapeJsSingle(o.id)}')" class="py-1 rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-extrabold">🔑 Reset PINs</button>
          <button type="button" onclick="openSaClearTxnsModal('${escapeJsSingle(o.id)}')" class="py-1 rounded-lg bg-red-900 hover:bg-red-800 text-red-200 font-extrabold">🧹 Clear Txns (${oOrds.length})</button>
        </div>
        <div class="flex gap-1">
          <button type="button" onclick="openOutletFromMarketplace('${escapeJsSingle(o.id)}')" class="flex-1 py-1.5 rounded-lg bg-orange-600 text-white font-extrabold">Open</button>
          <button type="button" onclick="toggleOutletFlag('${escapeJsSingle(o.id)}','active')" class="px-2.5 py-1.5 rounded-lg ${isSusp ? 'bg-emerald-600' : 'bg-red-600'} text-white font-extrabold">${isSusp ? '▶ Activate' : '⏸ Suspend'}</button>
          <button type="button" onclick="copyTextValue('${escapeJsSingle(directUrl)}','URL copied!')" class="px-2.5 py-1.5 rounded-lg bg-stone-800 text-stone-200 font-extrabold">Copy</button>
        </div>
      </div>`;
  }).join('');
}
