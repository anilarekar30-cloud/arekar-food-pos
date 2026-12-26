// =========================================================================
// GLOBAL APPLICATION STATE, FEATURE GATING, CARTS & OUTLET LOAD / SAVE
// =========================================================================
let outletRegistry = safeReadJson('arekar_outlet_registry', null) || JSON.parse(JSON.stringify(DEFAULT_OUTLETS));
ensureDemoAdsSeeded();
let marketplaceBrandName = localStorage.getItem('arekar_mp_brand_name') || 'DAHANU FOOD MARKET HUB';
let marketplaceHeroTitle = localStorage.getItem('arekar_mp_hero_title') || 'Discover Dishes Across All Over Dahanu.';
let superAdminPin = localStorage.getItem('arekar_super_admin_pin') || '9999';
let saRecoveryKey = localStorage.getItem('arekar_sa_recovery_key') || '';
let saRecoveryEmail = localStorage.getItem('arekar_sa_recovery_email') || '';
let featureReleaseChannel = localStorage.getItem('arekar_feature_release_channel') || 'TESTING';
let adRatePackages = safeReadJson('arekar_ad_rate_packages', []);
let maxAdSlots = Number(localStorage.getItem('arekar_max_ad_slots') || 5);
let adBillingLedger = safeReadJson('arekar_ad_billing_ledger', []);

const urlParams = new URLSearchParams(window.location.search);
const explicitOutletParam = (urlParams.get('outlet') || '').trim();
const scannedTableParam = (urlParams.get('table') || '').trim();
const preOrderParam = (urlParams.get('preorder') || '').trim();

let currentOutletId = explicitOutletParam || outletRegistry[0].id;
let currentRole = explicitOutletParam ? 'customer' : 'marketplace';
let enteredFromMarketplace = !explicitOutletParam;
let isSuperAdminUnlocked = false;
let preOrderAutoOpened = false;

let currentOrderMode = 'PICKUP';
let currentPaymentMethod = 'UPI';
let selectedCategory = 'ALL';
let userGpsCoords = null;
let selectedBookingTableId = '';
let mpOutletFilter = 'ALL';
let mpVisibleOutletLimit = 6;
let mpShowClosedInSearch = false;
let isCustomerMenuHidden = false;
let customerGpsUrl = '';
let ownerOrderFilter = 'ALL';

// Featured Ad Carousel state
let featuredAdCarouselIndex = 0;
let featuredAdCarouselTimer = null;
let featuredAdCarouselPaused = false;
let featuredAdCount = 0;

let settings = {};
let menu = [];
let orders = [];
let schemes = [];
let reviews = [];
let diningTables = [];
let tableBookings = [];
let riders = [];
let waiters = [];
let preOrderEvents = [];
let savedCartsMap = {};
let cart = [];
let posCart = [];
let waiterCart = [];
let waiterSelectedTableName = 'Table 1';
let loggedInWaiter = null;
let loggedInRider = null;
let lastKnownOrderIds = new Set();

let editingSchemeId = null;
let editingMenuItemIdx = -1;
let editDishTempImg = '';
let editDishAltIdx = 0;
let editDishIsCustomImg = false;
let closeTableTargetName = '';
let saClearTargetOid = '';
let saResetPinsTargetOid = '';
let saAdsTargetOid = '';
let saReviewsTargetOid = '';
let reviewOrderTargetId = '';
let selectedReviewStars = 5;
let activePreOrderCheckoutEventId = '';
let preOrderCheckoutQty = 1;
let activeQrContext = 'CART';
let qrAutoFillAmount = true;
let activePersonalUpiContext = 'CART';
let voiceLang = 'mr-IN';
let voiceContext = 'customer';
let voiceMatchesDraft = [];

let catalogDraftEdits = {};
let prefilledCatalogDrafts = {};
let activePrefilledDiet = 'ALL';
let activePrefilledSubcat = 'ALL';

// Feature Gating Helpers
function isFeatureReleasedForOutlet(oid = currentOutletId) {
  if (featureReleaseChannel === 'ALL') return true;
  const meta = outletRegistry.find(o => o.id === oid);
  return Boolean(meta && meta.channel === 'TESTING');
}
function isOutletDineInAllowed(oid = currentOutletId) {
  const meta = outletRegistry.find(o => o.id === oid);
  return !meta || meta.dineInEnabled !== false;
}
function isOutletWaiterAllowed(oid = currentOutletId) {
  const meta = outletRegistry.find(o => o.id === oid);
  return Boolean(meta && meta.waiterEnabled === true);
}
function isOutletPhotoUploadAllowed(oid = currentOutletId) {
  const meta = outletRegistry.find(o => o.id === oid);
  return Boolean(meta && meta.photoUploadEnabled === true);
}
function isOutletPreOrderActive(oid = currentOutletId) {
  const meta = outletRegistry.find(o => o.id === oid);
  if (!meta || !meta.adPlan || !meta.adPlan.enablePreOrder) return false;
  const today = getLocalDateStr();
  return !meta.adPlan.endDate || meta.adPlan.endDate >= today;
}
function getDefaultGstPct() {
  return Number(settings.defaultGstPct ?? 5);
}

// v2.8 Global Shared Rider Pool & Session Privacy State
let globalRiders = safeReadJson('arekar_global_riders_v28', []);
let globalPoolMasterEnabled = localStorage.getItem('arekar_global_pool_master') !== 'false';
let globalRiderDefaultFee = Number(localStorage.getItem('arekar_global_rider_default_fee') || DEFAULT_GLOBAL_RIDER_FEE);
let deliveryPoolJobs = safeReadJson('arekar_delivery_pool_v28', []);
let mySessionOrderIds = new Set(safeReadJson('arekar_my_order_ids_v1', []));
let currentRiderTab = 'POOL';
let tableParamAlreadyAppliedForOutlet = {};
let ownRiderOutletOrdersCache = {};

function saveOutletRegistry() {
  safeSetLocal('arekar_outlet_registry', JSON.stringify(outletRegistry));
  cloudSaveSystemRegistry();
}

function loadSavedCartsMap() {
  const raw = safeReadJson('arekar_saved_carts_v1', {});
  const now = Date.now();
  const cleaned = {};
  Object.entries(raw || {}).forEach(([oid, entry]) => {
    if (entry && Array.isArray(entry.items) && entry.items.length > 0 && (!entry.updatedAt || now - entry.updatedAt < 86400000)) {
      cleaned[oid] = entry;
    }
  });
  savedCartsMap = cleaned;
}

function persistCurrentCartDraft() {
  loadSavedCartsMap();
  if (cart.length > 0) {
    savedCartsMap[currentOutletId] = {
      outletName: settings.name || currentOutletId,
      items: cart,
      updatedAt: Date.now()
    };
  } else {
    delete savedCartsMap[currentOutletId];
  }
  safeSetLocal('arekar_saved_carts_v1', JSON.stringify(savedCartsMap));
  updateMyCartsHeaderBadge();
}

function revalidateCartAgainstMenu(silent = false) {
  if (!Array.isArray(cart) || !cart.length) return;
  const updated = [];
  let changed = false;
  cart.forEach(c => {
    const live = menu.find(m => m && String(m.id) === String(c.id));
    if (!live || live.enabled === false || live.available === false) {
      changed = true;
      return;
    }
    if (Number(live.price) !== Number(c.price) || Number(live.packing || 0) !== Number(c.packing || 0)) {
      changed = true;
    }
    updated.push({ ...c, name: live.name, price: Number(live.price), packing: Number(live.packing || 0), gstPct: Number(live.gstPct ?? getDefaultGstPct()) });
  });
  cart = updated;
  if (changed) {
    persistCurrentCartDraft();
    if (!silent) showToast('काही पदार्थांचे दर / स्टॉक अपडेट झाले आहेत.', 'info');
  }
}

function updateMyCartsHeaderBadge() {
  loadSavedCartsMap();
  const totalOutlets = Object.keys(savedCartsMap).length;
  const btn = document.getElementById('btn-header-my-carts');
  const cnt = document.getElementById('header-my-carts-count');
  if (!btn || !cnt) return;
  cnt.textContent = String(totalOutlets);
  if (totalOutlets > 0) { btn.classList.remove('hidden'); btn.classList.add('inline-flex'); }
  else { btn.classList.add('hidden'); btn.classList.remove('inline-flex'); }
}

window.openMyCartsDrawer = function() {
  loadSavedCartsMap();
  const list = document.getElementById('my-carts-drawer-list');
  if (!list) return;
  const entries = Object.entries(savedCartsMap);
  list.innerHTML = entries.length ? entries.map(([oid, e]) => {
    const qty = e.items.reduce((s, i) => s + Number(i.qty || 0), 0);
    const sum = e.items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);
    return `
      <div class="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="font-black text-stone-900 truncate">🏪 ${escapeHtml(e.outletName || oid)}</p>
          <p class="text-[11px] text-stone-600">${qty} Items • Subtotal ₹${sum}</p>
        </div>
        <div class="flex gap-1.5 shrink-0">
          <button type="button" onclick="closeModal('modal-my-carts');openOutletFromMarketplace('${escapeJsSingle(oid)}', true)" class="px-3 py-1.5 rounded-xl bg-orange-600 text-white font-extrabold">Checkout →</button>
          <button type="button" onclick="deleteSavedOutletCart('${escapeJsSingle(oid)}')" class="px-2 py-1.5 rounded-xl bg-red-50 text-red-700 font-bold">✕</button>
        </div>
      </div>`;
  }).join('') : `<p class="text-center text-stone-500 py-6">सध्या कोणतेही कार्ट सेव्ह नाही.</p>`;
  document.getElementById('modal-my-carts')?.classList.remove('hidden');
};

window.deleteSavedOutletCart = function(oid) {
  loadSavedCartsMap();
  delete savedCartsMap[oid];
  safeSetLocal('arekar_saved_carts_v1', JSON.stringify(savedCartsMap));
  if (oid === currentOutletId) { cart = []; renderCartItems(); renderCustomerMenu(); }
  updateMyCartsHeaderBadge();
  openMyCartsDrawer();
};

function saveCustomerProfileDraft() {
  const profile = {
    name: document.getElementById('cust-name')?.value || '',
    phone: document.getElementById('cust-phone')?.value || '',
    address: document.getElementById('cust-delivery-address')?.value || '',
    gpsUrl: customerGpsUrl || ''
  };
  safeSetLocal('arekar_customer_profile_v1', JSON.stringify(profile));
}

function restoreCustomerProfileDraft() {
  const p = safeReadJson('arekar_customer_profile_v1', null);
  if (!p) return;
  const nEl = document.getElementById('cust-name');
  const phEl = document.getElementById('cust-phone');
  const adEl = document.getElementById('cust-delivery-address');
  if (nEl && !nEl.value && p.name) nEl.value = p.name;
  if (phEl && !phEl.value && p.phone) phEl.value = p.phone;
  if (adEl && !adEl.value && p.address) adEl.value = p.address;
  if (p.gpsUrl) applyCustomerGpsLinkUI(p.gpsUrl);
}

window.clearSavedCustomerProfile = function() {
  safeSetLocal('arekar_customer_profile_v1', JSON.stringify({}));
  document.getElementById('cust-name').value = '';
  document.getElementById('cust-phone').value = '';
  document.getElementById('cust-delivery-address').value = '';
  clearCustomerGpsLink();
  showToast('Saved customer details cleared!', 'info');
};

function applyCustomerGpsLinkUI(url) {
  customerGpsUrl = url || '';
  const inp = document.getElementById('cust-gps-link-input');
  const openA = document.getElementById('cust-gps-open-link');
  const rmBtn = document.getElementById('cust-gps-remove-btn');
  if (inp) inp.value = customerGpsUrl;
  if (openA) { openA.href = customerGpsUrl || '#'; openA.classList.toggle('hidden', !customerGpsUrl); }
  if (rmBtn) rmBtn.classList.toggle('hidden', !customerGpsUrl);
}

window.clearCustomerGpsLink = function() {
  applyCustomerGpsLinkUI('');
  saveCustomerProfileDraft();
};

function loadOutletState(oid) {
  currentOutletId = oid;
  const meta = outletRegistry.find(o => o.id === oid) || outletRegistry[0];
  const prefix = `arekar_pos_${oid}_`;

  settings = safeReadJson(prefix + 'settings', null) || {
    name: meta.name,
    address: `${meta.city || 'Dahanu'} Main Road`,
    phone: meta.phone || '+91 98220 12345',
    gstNo: '',
    fssaiNo: '',
    defaultGstPct: 5,
    upiId: 'arekarfood@upi',
    upiMobile: '',
    upiAccountType: 'PERSONAL',
    merchantQrUrl: '',
    partPayPercent: 50,
    openTime: '09:00',
    closeTime: '22:00',
    weeklyOff: 'NONE',
    timingNote: '',
    ownerPin: '1234',
    kitchenPin: '1111',
    waiterCount: 6,
    freeDeliveryAbove: 500,
    defaultDeliveryFee: 40,
    lat: meta.lat || 19.9905,
    lng: meta.lng || 72.7397,
    themeColor: '#ea580c',
    logoUrl: '',
    logoZoom: 100,
    logoX: 0,
    logoY: 0,
    isOpen: true,
    allowOwnContainer: true,
    payUpi: true,
    payCod: true,
    payPart: true,
    requireDineInDetails: false,
    tableDepositAmount: 200,
    tableGraceMinutes: 15,
    customerMessage: '',
    lastOrdersClearedAt: ''
  };
  if (settings.upiId) settings.upiId = cleanUpiId(settings.upiId);
  if (settings.upiMobile) settings.upiMobile = String(settings.upiMobile).replace(/\D/g, '').slice(0, 10);
  if (!settings.upiAccountType) settings.upiAccountType = settings.merchantQrUrl ? 'MERCHANT' : 'PERSONAL';

  selectedCategory = 'ALL';
  const searchEl = document.getElementById('cust-menu-search');
  if (searchEl) searchEl.value = '';

  const rawMenu = safeReadJson(prefix + 'menu', []);
  menu = Array.isArray(rawMenu) ? rawMenu.filter(item => item && typeof item === 'object') : [];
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

  const rawOrders = safeReadJson(prefix + 'orders', []);
  orders = Array.isArray(rawOrders) ? rawOrders.filter(o => o && typeof o === 'object') : [];
  lastKnownOrderIds = new Set(orders.map(o => o.id));
  schemes = Array.isArray(safeReadJson(prefix + 'schemes', [])) ? safeReadJson(prefix + 'schemes', []) : [];
  reviews = Array.isArray(safeReadJson(prefix + 'reviews', [])) ? safeReadJson(prefix + 'reviews', []) : [];
  const rawTables = safeReadJson(prefix + 'tables', null);
  diningTables = (Array.isArray(rawTables) && rawTables.length) ? rawTables : [
    { id: 't1', name: 'Table 1', zone: 'Main Hall', shape: 'SQUARE', seats: 4 },
    { id: 't2', name: 'Table 2', zone: 'Main Hall', shape: 'ROUND', seats: 2 },
    { id: 't3', name: 'Table 3', zone: 'AC Family Hall', shape: 'BOOTH', seats: 6 },
    { id: 't4', name: 'Table 4', zone: 'Garden View', shape: 'SQUARE', seats: 4 }
  ];
  tableBookings = Array.isArray(safeReadJson(prefix + 'bookings', [])) ? safeReadJson(prefix + 'bookings', []) : [];
  const rawRiders = safeReadJson(prefix + 'riders', null);
  riders = (Array.isArray(rawRiders) && rawRiders.length) ? rawRiders : [{ id: 'r1', name: 'Ramesh Patil', phone: '9822011111', pin: '2222', feePerOrder: 35 }];
  const rawWaiters = safeReadJson(prefix + 'waiters', null);
  waiters = (Array.isArray(rawWaiters) && rawWaiters.length) ? rawWaiters : [{ id: 'w1', name: 'Suresh', no: 1, phone: '9822033331', pin: '3001' }];
  preOrderEvents = Array.isArray(safeReadJson(prefix + 'preorders', [])) ? safeReadJson(prefix + 'preorders', []) : [];
  ensureDemoPreOrdersSeeded(oid);
  if (diningTables.length) waiterSelectedTableName = diningTables[0].name;

  mpCloudCache[oid] = { settings, menu, schemes, reviews, preOrderEvents };

  loadSavedCartsMap();
  cart = savedCartsMap[oid] ? JSON.parse(JSON.stringify(savedCartsMap[oid].items || [])) : [];
  revalidateCartAgainstMenu(true);
  posCart = [];
  waiterCart = [];

  processAutoCancelledTableBookings(true);
  updateHeaderBranding();
  updateMyCartsHeaderBadge();
}

function persistAllState() {
  const prefix = `arekar_pos_${currentOutletId}_`;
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
  mpCloudCache[currentOutletId] = { settings, menu, schemes, reviews, preOrderEvents };
  cloudSaveOutletState(currentOutletId);
}
