// =========================================================================
// FIREBASE CLOUD FIRESTORE INITIALIZATION, REAL-TIME SYNC & ATOMIC TXNS
// =========================================================================
let unsubscribeGlobalRiders = null;
let unsubscribeDeliveryPool = null;

let cloudDb = null;
let unsubscribeSystem = null;
let unsubscribeOutlet = null;
let mpCloudCache = {}; // Live Search + Ratings + Offers Cache per outlet

function updateSyncBadge(status) {
  const badge = document.getElementById('header-sync-badge');
  if (!badge) return;
  if (status === 'LIVE') {
    badge.textContent = '• Cloud Live';
    badge.className = 'px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0';
  } else if (status === 'SYNCING') {
    badge.textContent = '• Syncing...';
    badge.className = 'px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold shrink-0';
  } else {
    badge.textContent = '• Local Mode';
    badge.className = 'px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold shrink-0';
  }
}

try {
  if (typeof firebase !== 'undefined' && firebase.initializeApp) {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    cloudDb = firebase.firestore();
  }
} catch (e) {
  console.warn('Firebase init fallback:', e);
}

async function cloudSaveSystemRegistry() {
  if (!cloudDb) return;
  try {
    updateSyncBadge('SYNCING');
    const ts = new Date().toISOString();
    safeSetLocal('arekar_sys_updated_at', ts);
    await cloudDb.collection('system').doc('config').set({
      outletRegistry,
      marketplaceBrandName,
      marketplaceHeroTitle,
      superAdminPin,
      saRecoveryKey,
      saRecoveryEmail,
      featureReleaseChannel,
      adRatePackages,
      maxAdSlots,
      adBillingLedger,
      updatedAt: ts
    }, { merge: true });
    updateSyncBadge('LIVE');
  } catch (err) {
    console.warn('Cloud registry save error:', err);
    updateSyncBadge('LOCAL');
  }
}

async function cloudSaveOutletState(oid) {
  if (!cloudDb || !oid) return;
  try {
    updateSyncBadge('SYNCING');
    const ts = new Date().toISOString();
    safeSetLocal(`arekar_pos_${oid}_updated_at`, ts);
    await cloudDb.collection('outlets').doc(oid).set({
      settings,
      menu,
      orders,
      schemes,
      reviews,
      diningTables,
      tableBookings,
      riders,
      waiters,
      preOrderEvents,
      lastOrdersClearedAt: settings.lastOrdersClearedAt || '',
      updatedAt: ts
    }, { merge: true });
    updateSyncBadge('LIVE');
  } catch (err) {
    console.warn('Cloud outlet save error:', err);
    updateSyncBadge('LOCAL');
  }
}

// Hydrate ALL active outlets' menu, schemes, settings & reviews from Cloud for accurate Marketplace Search!
async function refreshMarketplaceCloudCache() {
  const statusEl = document.getElementById('mp-cloud-cache-status');
  if (!cloudDb) {
    if (statusEl) statusEl.textContent = '💾 Local Search Active';
    return;
  }
  try {
    if (statusEl) statusEl.textContent = '🔄 Syncing Outlets...';
    const snap = await cloudDb.collection('outlets').get();
    let syncedCount = 0;
    snap.forEach(doc => {
      const oid = doc.id;
      const od = doc.data() || {};
      mpCloudCache[oid] = {
        settings: od.settings || safeReadJson(`arekar_pos_${oid}_settings`, {}),
        menu: Array.isArray(od.menu) ? od.menu : safeReadJson(`arekar_pos_${oid}_menu`, []),
        schemes: Array.isArray(od.schemes) ? od.schemes : safeReadJson(`arekar_pos_${oid}_schemes`, []),
        reviews: Array.isArray(od.reviews) ? od.reviews : safeReadJson(`arekar_pos_${oid}_reviews`, []),
        preOrderEvents: Array.isArray(od.preOrderEvents) ? od.preOrderEvents : safeReadJson(`arekar_pos_${oid}_preorders`, [])
      };
      syncedCount++;
    });
    if (statusEl) statusEl.textContent = `✅ Live Search (${syncedCount} Outlets)`;
    if (currentRole === 'marketplace') renderMarketplaceView();
  } catch (err) {
    console.warn('Marketplace cloud cache fallback:', err);
    if (statusEl) statusEl.textContent = '💾 Local Search Active';
  }
}

function getCachedOutletSnapshot(oid) {
  if (oid === currentOutletId) {
    return { settings, menu, schemes, reviews, preOrderEvents };
  }
  const cached = mpCloudCache[oid];
  if (cached) return cached;
  return {
    settings: safeReadJson(`arekar_pos_${oid}_settings`, {}) || {},
    menu: safeReadJson(`arekar_pos_${oid}_menu`, []) || [],
    schemes: safeReadJson(`arekar_pos_${oid}_schemes`, []) || [],
    reviews: safeReadJson(`arekar_pos_${oid}_reviews`, []) || [],
    preOrderEvents: safeReadJson(`arekar_pos_${oid}_preorders`, []) || []
  };
}

function applyCloudOutletData(oid, od) {
  if (!od || typeof od !== 'object') return;
  const prefix = `arekar_pos_${oid}_`;
  const localTs = localStorage.getItem(prefix + 'updated_at') || '';
  const cloudTs = od.updatedAt || '';
  const cloudIsNewerOrEqual = !localTs || !cloudTs || cloudTs >= localTs;

  if (od.settings && typeof od.settings === 'object' && cloudIsNewerOrEqual) {
    settings = { ...settings, ...od.settings };
    if (settings.upiId) settings.upiId = cleanUpiId(settings.upiId);
    if (settings.upiMobile !== undefined) settings.upiMobile = String(settings.upiMobile || '').replace(/\D/g, '').slice(0, 10);
    if (!settings.upiAccountType) settings.upiAccountType = settings.merchantQrUrl ? 'MERCHANT' : 'PERSONAL';
  }
  if (Array.isArray(od.menu) && cloudIsNewerOrEqual) {
    menu = od.menu.filter(item => item && typeof item === 'object');
    menu.forEach(item => {
      const fresh = resolveDisplayDishImage(item);
      if (!item.customImg && item.img !== fresh) {
        item.img = fresh;
        item.imgVersion = CURRENT_IMG_VERSION;
      }
      if (item.gstPct === undefined || item.gstPct === null || item.gstPct === '') {
        item.gstPct = getDefaultGstPct();
      }
    });
    if (oid === currentOutletId) revalidateCartAgainstMenu(true);
  }

  if (Array.isArray(od.orders)) {
    const clearedAt = settings.lastOrdersClearedAt || od.lastOrdersClearedAt || '';
    const incomingOrders = od.orders.filter(o => o && typeof o === 'object' && (!clearedAt || (o.createdIso || o.date || '') >= clearedAt.slice(0, 10)));
    if (cloudIsNewerOrEqual) {
      const newOrderIds = incomingOrders.filter(o => !lastKnownOrderIds.has(o.id));
      if (lastKnownOrderIds.size > 0 && newOrderIds.length > 0 && ['owner', 'kitchen', 'waiter'].includes(currentRole)) {
        playAlertChime();
        showToast(`🔔 New Order #${newOrderIds[0].id} received!`, 'success');
      }
      orders = incomingOrders;
      lastKnownOrderIds = new Set(orders.map(o => o.id));
    }
  }

  if (Array.isArray(od.schemes) && cloudIsNewerOrEqual) schemes = od.schemes;
  if (Array.isArray(od.reviews) && cloudIsNewerOrEqual) reviews = od.reviews;
  if (Array.isArray(od.diningTables) && od.diningTables.length && cloudIsNewerOrEqual) diningTables = od.diningTables;
  if (Array.isArray(od.tableBookings) && cloudIsNewerOrEqual) tableBookings = od.tableBookings;
  if (Array.isArray(od.riders) && od.riders.length && cloudIsNewerOrEqual) riders = od.riders;
  if (Array.isArray(od.waiters) && od.waiters.length && cloudIsNewerOrEqual) waiters = od.waiters;
  if (Array.isArray(od.preOrderEvents) && cloudIsNewerOrEqual) preOrderEvents = od.preOrderEvents;

  ensureDemoPreOrdersSeeded(oid);

  mpCloudCache[oid] = { settings, menu, schemes, reviews, preOrderEvents };

  safeSetLocal(prefix + 'settings', JSON.stringify(settings));
  safeSetLocal(prefix + 'menu', JSON.stringify(menu));
  safeSetLocal(prefix + 'orders', JSON.stringify(orders));
  safeSetLocal(prefix + 'schemes', JSON.stringify(schemes));
  safeSetLocal(prefix + 'reviews', JSON.stringify(reviews));
  safeSetLocal(prefix + 'tables', JSON.stringify(diningTables));
  safeSetLocal(prefix + 'bookings', JSON.stringify(tableBookings));
  safeSetLocal(prefix + 'riders', JSON.stringify(riders));
  safeSetLocal(prefix + 'waiters', JSON.stringify(waiters));
  safeSetLocal(prefix + 'preorders', JSON.stringify(preOrderEvents));
  if (cloudTs && cloudIsNewerOrEqual) safeSetLocal(prefix + 'updated_at', cloudTs);
}

function subscribeSystemRealtime() {
  if (!cloudDb) { updateSyncBadge('LOCAL'); return; }
  if (unsubscribeSystem) unsubscribeSystem();
  unsubscribeSystem = cloudDb.collection('system').doc('config').onSnapshot(snap => {
    if (snap.exists) {
      const d = snap.data();
      const localSysTs = localStorage.getItem('arekar_sys_updated_at') || '';
      if (!localSysTs || !d.updatedAt || d.updatedAt >= localSysTs) {
        if (Array.isArray(d.outletRegistry) && d.outletRegistry.length) {
          outletRegistry = d.outletRegistry;
          ensureDemoAdsSeeded();
          safeSetLocal('arekar_outlet_registry', JSON.stringify(outletRegistry));
        }
        if (d.marketplaceBrandName) { marketplaceBrandName = d.marketplaceBrandName; safeSetLocal('arekar_mp_brand_name', marketplaceBrandName); }
        if (d.marketplaceHeroTitle) { marketplaceHeroTitle = d.marketplaceHeroTitle; safeSetLocal('arekar_mp_hero_title', marketplaceHeroTitle); }
        if (d.superAdminPin) { superAdminPin = String(d.superAdminPin); safeSetLocal('arekar_super_admin_pin', superAdminPin); }
        if (d.saRecoveryKey !== undefined) { saRecoveryKey = String(d.saRecoveryKey); safeSetLocal('arekar_sa_recovery_key', saRecoveryKey); }
        if (d.saRecoveryEmail !== undefined) { saRecoveryEmail = String(d.saRecoveryEmail); safeSetLocal('arekar_sa_recovery_email', saRecoveryEmail); }
        if (d.featureReleaseChannel) { featureReleaseChannel = d.featureReleaseChannel; safeSetLocal('arekar_feature_release_channel', featureReleaseChannel); }
        if (Array.isArray(d.adRatePackages)) { adRatePackages = d.adRatePackages; safeSetLocal('arekar_ad_rate_packages', JSON.stringify(adRatePackages)); }
        if (d.maxAdSlots) { maxAdSlots = Number(d.maxAdSlots); safeSetLocal('arekar_max_ad_slots', String(maxAdSlots)); }
        if (Array.isArray(d.adBillingLedger)) { adBillingLedger = d.adBillingLedger; safeSetLocal('arekar_ad_billing_ledger', JSON.stringify(adBillingLedger)); }
        if (d.updatedAt) safeSetLocal('arekar_sys_updated_at', d.updatedAt);
      }
    }
    updateSyncBadge('LIVE');
    updateHeaderBranding();
    if (currentRole === 'marketplace') renderMarketplaceView();
    if (!document.getElementById('super-admin-drawer')?.classList.contains('hidden')) renderSuperAdminOutlets();
  }, err => {
    console.warn('System onSnapshot error:', err);
    updateSyncBadge('LOCAL');
  });
}

function subscribeOutletRealtime(oid) {
  if (!cloudDb || !oid) return;
  if (unsubscribeOutlet) unsubscribeOutlet();
  unsubscribeOutlet = cloudDb.collection('outlets').doc(oid).onSnapshot(snap => {
    if (snap.exists && oid === currentOutletId) {
      applyCloudOutletData(oid, snap.data());
      updateHeaderBranding();
      if (currentRole === 'customer') renderCustomerStorefront(false);
      else if (currentRole === 'owner') renderOwnerDashboard();
      else if (currentRole === 'kitchen') renderKitchenDashboard();
      else if (currentRole === 'rider') renderRiderDashboard();
      else if (currentRole === 'waiter') renderWaiterPortal();
    }
    updateSyncBadge('LIVE');
  }, err => {
    console.warn('Outlet onSnapshot error:', err);
    updateSyncBadge('LOCAL');
  });
}

// Same-browser Multi-Tab real-time sync fallback
window.addEventListener('storage', e => {
  if (!e.key) return;
  if (e.key === `arekar_pos_${currentOutletId}_orders` || e.key === `arekar_pos_${currentOutletId}_menu` || e.key === `arekar_pos_${currentOutletId}_settings` || e.key === `arekar_pos_${currentOutletId}_reviews`) {
    loadOutletState(currentOutletId);
    if (currentRole === 'customer') renderCustomerStorefront(false);
    else if (currentRole === 'owner') renderOwnerDashboard();
    else if (currentRole === 'kitchen') renderKitchenDashboard();
    else if (currentRole === 'waiter') renderWaiterPortal();
  } else if (e.key === 'arekar_saved_carts_v1') {
    loadSavedCartsMap();
    updateMyCartsHeaderBadge();
    if (currentRole === 'customer') renderCartItems();
  }
});

// Save Global Shared Rider Pool master toggle & default fee in system/config
async function saveGlobalPoolSysConfig() {
  safeSetLocal('arekar_global_pool_master', String(globalPoolMasterEnabled));
  safeSetLocal('arekar_global_rider_default_fee', String(globalRiderDefaultFee));
  if (!cloudDb) return;
  try {
    await cloudDb.collection(FIRESTORE_COLLECTIONS.SYSTEM).doc('config').set({
      globalPoolMasterEnabled,
      globalRiderDefaultFee,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn('Global pool system config save error:', err);
  }
}

// Atomic single-order patch inside outlets/{oid} using Firestore runTransaction()
async function updateOutletOrderAtomic(outletId, orderId, patchObj) {
  const applyPatch = (arr) => {
    const idx = arr.findIndex(o => o && o.id === orderId);
    if (idx === -1) return false;
    arr[idx] = { ...arr[idx], ...patchObj, lastModifiedAt: new Date().toISOString() };
    return true;
  };
  if (outletId === currentOutletId && Array.isArray(orders)) {
    applyPatch(orders);
    safeSetLocal(`arekar_pos_${outletId}_orders`, JSON.stringify(orders));
  }
  if (!cloudDb) {
    if (outletId === currentOutletId && typeof persistAllState === 'function') persistAllState();
    return true;
  }
  const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(outletId);
  try {
    return await cloudDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      const data = snap.data() || {};
      const list = Array.isArray(data.orders) ? [...data.orders] : [];
      if (!applyPatch(list)) return false;
      tx.update(ref, { orders: list, updatedAt: new Date().toISOString() });
      return true;
    });
  } catch (err) {
    console.warn('Atomic order update fallback:', err);
    if (outletId === currentOutletId && typeof persistAllState === 'function') persistAllState();
    return false;
  }
}

// Real-time subscriptions for v2.8 Global Riders & Delivery Pool collections
function subscribeGlobalRiderCollections() {
  if (!cloudDb) return;
  if (unsubscribeGlobalRiders) unsubscribeGlobalRiders();
  unsubscribeGlobalRiders = cloudDb.collection(FIRESTORE_COLLECTIONS.GLOBAL_RIDERS).onSnapshot(snap => {
    const arr = [];
    snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
    globalRiders = arr;
    safeSetLocal('arekar_global_riders_v28', JSON.stringify(globalRiders));
    const pend = globalRiders.filter(r => !r.verified && !r.suspended).length;
    const b = document.getElementById('sa-gr-pending-badge');
    if (b) b.textContent = String(pend);
    if (currentRole === 'owner' && typeof renderOwnerGlobalRiderToggleUI === 'function') renderOwnerGlobalRiderToggleUI();
    if (!document.getElementById('sa-global-riders-drawer')?.classList.contains('hidden') && typeof renderSaGlobalRidersPanel === 'function') {
      renderSaGlobalRidersPanel();
    }
  }, err => console.warn('globalRiders snapshot error:', err));

  if (unsubscribeDeliveryPool) unsubscribeDeliveryPool();
  unsubscribeDeliveryPool = cloudDb.collection(FIRESTORE_COLLECTIONS.DELIVERY_POOL).onSnapshot(snap => {
    const arr = [];
    snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
    arr.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    deliveryPoolJobs = arr;
    safeSetLocal('arekar_delivery_pool_v28', JSON.stringify(deliveryPoolJobs));
    if (currentRole === 'rider' && typeof renderRiderDashboard === 'function') renderRiderDashboard();
    if (currentRole === 'owner') {
      if (typeof renderOwnerLiveOrders === 'function') renderOwnerLiveOrders();
      if (typeof renderOwnerRiderReports === 'function') renderOwnerRiderReports();
    }
    if (!document.getElementById('sa-global-riders-drawer')?.classList.contains('hidden') && typeof renderSaGlobalRidersPanel === 'function') {
      renderSaGlobalRidersPanel();
    }
  }, err => console.warn('deliveryPool snapshot error:', err));
}
