// =========================================================================
// js/orders/features-update-v2.8.5.js  (v2.9.0)
// SAFE DUAL-SAVE: Cloud (cloudDb Firestore merge-only) + localStorage per Outlet ID
// ZERO PATCH WORK: Auto-injects Delivery Slabs button right next to #own-tab-settings.
// NO HARDCODED RATES: Every outlet owner defines their own KM delivery slabs.
// Includes:
//   PART A: Safe Dual-Save Storage Helper (cloudDb { merge: true } + localStorage)
//   PART B: Owner Distance Slabs + Max Delivery Radius + Pickup Payment Mode UI
//   PART C: Distance-based Delivery Fee Calculation + Out-of-Range Check
//   PART D: Customer Out-of-Range Self-Pickup Confirmation Prompt
//   PART E: Owner Edit Fee -> Send Amended Bill -> Customer Approve Lock
//   PART F: Table QR Print / Download Lock (Super Admin Exclusive)
//   PART G: Auto-Inject UI Button inside Owner Tab Bar (next to #own-tab-settings)
//   PART H: Auto-Highlight Order Type Badge (HOME DELIVERY / SELF-PICKUP / DINE-IN)
//   PART I: Super Admin Release Channel (TESTING -> ALL) & Rollback Control Bar
// =========================================================================

(function () {
  function getActiveOutletId() {
    if (typeof currentOutletId !== 'undefined' && currentOutletId) return String(currentOutletId);
    if (window.currentOutletId) return String(window.currentOutletId);
    return 'default_outlet';
  }

  function getSettingsObj() {
    if (typeof settings !== 'undefined' && settings) return settings;
    window.settings = window.settings || {};
    return window.settings;
  }

  function getFirestoreDb() {
    if (typeof cloudDb !== 'undefined' && cloudDb && typeof cloudDb.collection === 'function') return cloudDb;
    if (window.cloudDb && typeof window.cloudDb.collection === 'function') return window.cloudDb;
    if (typeof db !== 'undefined' && db && typeof db.collection === 'function') return db;
    if (window.db && typeof window.db.collection === 'function') return window.db;
    return null;
  }

  // -------------------------------------------------------------------------
  // PART A: SAFE DUAL-SAVE (cloudDb { merge: true } + localStorage backup)
  // -------------------------------------------------------------------------
  function getLocalBackupKey(outletId) {
    return `dahanu_pos_delivery_cfg_${outletId}`;
  }

  function loadLocalDeliveryConfig(outletId) {
    try {
      const raw = localStorage.getItem(getLocalBackupKey(outletId));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveLocalDeliveryConfig(outletId, cfg) {
    try {
      localStorage.setItem(getLocalBackupKey(outletId), JSON.stringify(cfg));
      return true;
    } catch (e) {
      return false;
    }
  }

  async function saveDeliveryConfigToCloudMerge(outletId, cfg) {
    const patch = {
      deliverySlabs: cfg.deliverySlabs,
      freeDeliveryAbove: cfg.freeDeliveryAbove,
      maxDeliveryRadiusKm: cfg.maxDeliveryRadiusKm,
      outOfRangePickupPaymentMode: cfg.outOfRangePickupPaymentMode,
      deliveryConfigUpdatedAt: new Date().toISOString()
    };

    try {
      const activeDb = getFirestoreDb();
      if (activeDb) {
        const colName = (typeof FIRESTORE_COLLECTIONS !== 'undefined' && FIRESTORE_COLLECTIONS.OUTLETS)
          ? FIRESTORE_COLLECTIONS.OUTLETS : 'outlets';
        await activeDb.collection(colName).doc(outletId).set({
          settings: patch,
          updatedAt: new Date().toISOString()
        }, { merge: true });
        return { cloudSaved: true, method: 'cloudDb-merge' };
      }
      if (typeof window.updateOutletSettingsAtomic === 'function') {
        await window.updateOutletSettingsAtomic(outletId, patch);
        return { cloudSaved: true, method: 'updateOutletSettingsAtomic' };
      }
      if (typeof persistAllState === 'function') {
        persistAllState();
        return { cloudSaved: false, method: 'persistAllState-fallback' };
      }
    } catch (err) {
      console.warn('[DeliverySlabs v2.9.0] Cloud merge save warning:', err);
    }
    return { cloudSaved: false, method: 'local-only-backup' };
  }

  function hydrateDeliveryConfigIfMissing() {
    const outletId = getActiveOutletId();
    const s = getSettingsObj();
    const localCfg = loadLocalDeliveryConfig(outletId);
    if (!localCfg) return;

    if (!Array.isArray(s.deliverySlabs) || s.deliverySlabs.length === 0) {
      if (Array.isArray(localCfg.deliverySlabs) && localCfg.deliverySlabs.length > 0) {
        s.deliverySlabs = localCfg.deliverySlabs;
      }
    }
    if (s.freeDeliveryAbove === undefined && localCfg.freeDeliveryAbove !== undefined) {
      s.freeDeliveryAbove = Number(localCfg.freeDeliveryAbove || 0);
    }
    if (s.maxDeliveryRadiusKm === undefined && localCfg.maxDeliveryRadiusKm !== undefined) {
      s.maxDeliveryRadiusKm = Number(localCfg.maxDeliveryRadiusKm || 0);
    }
    if (!s.outOfRangePickupPaymentMode && localCfg.outOfRangePickupPaymentMode) {
      s.outOfRangePickupPaymentMode = localCfg.outOfRangePickupPaymentMode;
    }
  }

  window.getOutletDeliveryConfig = function () {
    hydrateDeliveryConfigIfMissing();
    const s = getSettingsObj();
    return {
      outletId: getActiveOutletId(),
      deliverySlabs: Array.isArray(s.deliverySlabs) ? s.deliverySlabs : [],
      freeDeliveryAbove: Number(s.freeDeliveryAbove || 0),
      maxDeliveryRadiusKm: Number(s.maxDeliveryRadiusKm || 0),
      outOfRangePickupPaymentMode: s.outOfRangePickupPaymentMode || 'BOTH'
    };
  };

  function calcSlabDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) ** 2;
    return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
  }

  // -------------------------------------------------------------------------
  // PART C: DISTANCE-BASED DELIVERY FEE + MAX DELIVERY RANGE CHECK
  // -------------------------------------------------------------------------
  window.calculateDistanceDeliveryFee = function (outletLat, outletLng, custLat, custLng, orderSubtotal = 0) {
    hydrateDeliveryConfigIfMissing();
    const s = getSettingsObj();
    const maxRadius = Number(s.maxDeliveryRadiusKm || 0);
    const pickupPaymentMode = s.outOfRangePickupPaymentMode || 'BOTH';
    const freeAbove = Number(s.freeDeliveryAbove || 0);

    const hasGps = Boolean(outletLat && outletLng && custLat && custLng);
    const km = hasGps ? calcSlabDistanceKm(Number(outletLat), Number(outletLng), Number(custLat), Number(custLng)) : null;

    if (maxRadius > 0 && km !== null && km > maxRadius) {
      return {
        km,
        fee: 0,
        outOfRange: true,
        maxRadiusKm: maxRadius,
        pickupAllowed: true,
        pickupPaymentMode,
        configured: true,
        note: `Location (${km} km) is outside outlet's home delivery range (${maxRadius} km).`
      };
    }

    if (freeAbove > 0 && orderSubtotal >= freeAbove) {
      return { km: km ?? 0, fee: 0, freeApplied: true, outOfRange: false, configured: true };
    }

    const slabs = Array.isArray(s.deliverySlabs) ? s.deliverySlabs : [];
    if (slabs.length === 0) {
      return {
        km,
        fee: Number(s.defaultDeliveryFee || 0),
        outOfRange: false,
        configured: false,
        note: 'Owner has not configured distance slabs yet.'
      };
    }

    if (km === null) {
      return {
        km: null,
        fee: Number(s.defaultDeliveryFee || 0),
        outOfRange: false,
        configured: true,
        gpsMissing: true
      };
    }

    const sorted = [...slabs].sort((a, b) => Number(a.minKm) - Number(b.minKm));
    const match = sorted.find(sl => km >= Number(sl.minKm) && km < Number(sl.maxKm));
    if (match) {
      return { km, fee: Number(match.fee || 0), slabMatched: true, outOfRange: false, configured: true };
    }

    const last = sorted[sorted.length - 1];
    return {
      km,
      fee: Number(last ? last.fee : 0),
      slabMatched: false,
      beyondMaxSlab: true,
      outOfRange: false,
      configured: true
    };
  };

  // -------------------------------------------------------------------------
  // PART D: CUSTOMER OUT-OF-RANGE PROMPT -> CONVERT TO SELF-PICKUP
  // -------------------------------------------------------------------------
  window.checkDeliveryRangeAndPromptPickup = function (outletLat, outletLng, custLat, custLng, orderSubtotal = 0, onProceed, onCancel) {
    const result = window.calculateDistanceDeliveryFee(outletLat, outletLng, custLat, custLng, orderSubtotal);

    if (!result.outOfRange) {
      if (typeof onProceed === 'function') {
        onProceed({
          orderType: 'DELIVERY',
          deliveryFee: result.fee,
          distanceKm: result.km,
          paymentModePolicy: 'DEFAULT',
          calcResult: result
        });
      }
      return result;
    }

    let payLabel = 'Online UPI किंवा काउंटरवर Cash (दोन्ही)';
    if (result.pickupPaymentMode === 'UPI_ONLY') {
      payLabel = 'फक्त Online UPI पेमेंट (प्री-पेमेंट आवश्यक)';
    } else if (result.pickupPaymentMode === 'CASH_AT_COUNTER') {
      payLabel = 'फक्त काउंटरवर Cash / Pick-up वेळी पेमेंट';
    }

    const existing = document.getElementById('out-of-range-pickup-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'out-of-range-pickup-modal';
    modal.className = 'fixed inset-0 z-[10000] bg-black/60 flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-amber-200 overflow-hidden">
        <div class="bg-amber-500 text-white px-4 py-3 flex items-center justify-between">
          <h3 class="text-sm font-bold">⚠️ Home Delivery उपलब्ध नाही</h3>
          <button type="button" id="oor-close-btn" class="text-white/90 hover:text-white text-lg font-bold">✕</button>
        </div>
        <div class="p-4 space-y-3 text-xs text-stone-700 leading-relaxed">
          <p>या लोकेशनसाठी <b>Home Delivery</b> ची सुविधा उपलब्ध नाही.</p>
          <div class="bg-stone-50 border border-stone-200 rounded-lg p-2.5 space-y-1">
            <div>• तुमचे अंतर: <b>${result.km} km</b></div>
            <div>• या आउटलेटची कमाल डिलिव्हरी रेंज: <b>${result.maxRadiusKm} km</b></div>
          </div>
          <p>तुम्ही आउटलेटवर येऊन <b>पार्सल Collect (Self-Pickup / Takeaway)</b> करू शकता. यासाठी डिलिव्हरी चार्ज <b>₹0</b> असेल.</p>
          <div class="bg-orange-50 border border-orange-200 rounded-lg p-2.5 text-orange-900">
            <b>पेमेंट मोड (Owner Policy):</b> ${payLabel}
          </div>
          <p class="font-semibold text-stone-900">तुम्ही पार्सल Collect करून ऑर्डर पुढे प्रोसेस करण्यास तयार आहात का?</p>
        </div>
        <div class="bg-stone-50 border-t px-4 py-3 flex items-center justify-end gap-2">
          <button type="button" id="oor-cancel-btn" class="px-3 py-2 rounded-lg border text-xs font-semibold text-stone-700 hover:bg-stone-100">नाही / Cancel</button>
          <button type="button" id="oor-accept-btn" class="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold">हो, मी पार्सल Collect करेन</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.remove();
    document.getElementById('oor-close-btn').onclick = () => {
      closeModal();
      if (typeof onCancel === 'function') onCancel(result);
    };
    document.getElementById('oor-cancel-btn').onclick = () => {
      closeModal();
      if (typeof onCancel === 'function') onCancel(result);
    };
    document.getElementById('oor-accept-btn').onclick = () => {
      closeModal();
      if (typeof onProceed === 'function') {
        onProceed({
          orderType: 'PICKUP',
          deliveryFee: 0,
          distanceKm: result.km,
          paymentModePolicy: result.pickupPaymentMode,
          calcResult: result
        });
      }
    };

    return result;
  };

  // -------------------------------------------------------------------------
  // PART E: OWNER EDIT DELIVERY FEE -> AMENDED BILL -> CUSTOMER APPROVAL
  // -------------------------------------------------------------------------
  window.ownerSendAmendedDeliveryBill = async function (orderId, newDeliveryFee, ownerNote = '') {
    const list = (typeof orders !== 'undefined' && Array.isArray(orders)) ? orders : (window.orders || []);
    const o = list.find(x => x.id === orderId);
    if (!o) {
      if (typeof showToast === 'function') showToast('Order not found.', 'error');
      return;
    }

    const feeNum = Math.max(0, Number(newDeliveryFee || 0));
    const newGrandTotal = Math.max(0, Number(o.subtotal || 0) - Number(o.discount || 0) + Number(o.packing || 0) + feeNum);

    const patch = {
      previousDeliveryFee: Number(o.delivery || 0),
      amendedDeliveryFee: feeNum,
      amendedGrandTotal: newGrandTotal,
      amendedNote: ownerNote || 'Delivery charge revised by outlet owner.',
      amendedBillStatus: 'PENDING_CUSTOMER_APPROVAL',
      status: 'AWAITING_BILL_APPROVAL',
      amendedAt: new Date().toISOString()
    };

    if (typeof updateOutletOrderAtomic === 'function' && typeof currentOutletId !== 'undefined') {
      await updateOutletOrderAtomic(currentOutletId, orderId, patch);
    } else {
      Object.assign(o, patch);
      if (typeof persistAllState === 'function') persistAllState();
    }

    if (typeof renderOwnerLiveOrders === 'function') renderOwnerLiveOrders();
    if (typeof showToast === 'function') {
      showToast(`Amended Bill (₹${newGrandTotal}) sent to customer for approval!`, 'info');
    }
  };

  window.openEditDeliveryFeeModal = function (orderId) {
    const list = (typeof orders !== 'undefined' && Array.isArray(orders)) ? orders : (window.orders || []);
    const o = list.find(x => x.id === orderId);
    if (!o) return;

    const currentFee = Number(o.amendedDeliveryFee ?? o.delivery ?? 0);
    const inputFee = prompt(
      `Order #${orderId} साठी नवीन Delivery Charge (₹) टाका (सध्याचा: ₹${currentFee}):`,
      String(currentFee)
    );
    if (inputFee === null) return;
    const parsedFee = Number(inputFee);
    if (isNaN(parsedFee) || parsedFee < 0) {
      alert('कृपया वैध रक्कम (0 किंवा त्यापेक्षा जास्त) टाका.');
      return;
    }
    const note = prompt('ग्राहकासाठी छोटा मेसेज (ऐच्छिक, उदा. GPS अंतरानुसार दर बदलला):', 'GPS अंतरानुसार डिलिव्हरी चार्जेस अपडेट केले आहेत.') || '';
    window.ownerSendAmendedDeliveryBill(orderId, parsedFee, note);
  };

  window.customerApproveAmendedBill = async function (orderId) {
    const list = (typeof orders !== 'undefined' && Array.isArray(orders)) ? orders : (window.orders || []);
    const o = list.find(x => x.id === orderId);
    if (!o || o.amendedBillStatus !== 'PENDING_CUSTOMER_APPROVAL') return;

    const finalDel = Number(o.amendedDeliveryFee ?? o.delivery ?? 0);
    const finalTotal = Number(o.amendedGrandTotal ?? o.grandTotal ?? 0);
    const balanceDue = Math.max(0, finalTotal - Number(o.onlinePaid || 0));

    const patch = {
      delivery: finalDel,
      grandTotal: finalTotal,
      balanceDue,
      amendedBillStatus: 'APPROVED',
      status: 'NEW',
      approvedAt: new Date().toISOString()
    };

    if (typeof updateOutletOrderAtomic === 'function' && typeof currentOutletId !== 'undefined') {
      await updateOutletOrderAtomic(currentOutletId, orderId, patch);
    } else {
      Object.assign(o, patch);
      if (typeof persistAllState === 'function') persistAllState();
    }

    if (typeof renderOwnerLiveOrders === 'function') renderOwnerLiveOrders();
    if (typeof showToast === 'function') {
      showToast(`Amended Bill approved! Order #${orderId} is now unlocked for kitchen.`, 'success');
    }
  };

  // -------------------------------------------------------------------------
  // PART B: OWNER DISTANCE SLABS + MAX RANGE + PICKUP PAYMENT UI BOX
  // -------------------------------------------------------------------------
  function renderSlabRowsHtml(slabs) {
    if (!slabs.length) {
      return `
        <div id="delivery-slabs-empty" class="text-xs text-stone-500 italic py-2">
          अजून कोणतेही अंतर स्लॅब (Distance Slabs) जोडलेले नाहीत. खालील "+ Add New KM Slab" बटण दाबून तुमचे स्वतःचे दर सेट करा.
        </div>
      `;
    }
    return slabs.map((sl, idx) => `
      <div class="delivery-slab-row grid grid-cols-12 gap-2 items-center bg-stone-50 p-2 rounded-lg border border-stone-200" data-idx="${idx}">
        <div class="col-span-3">
          <label class="block text-[10px] text-stone-500">Min KM</label>
          <input type="number" step="0.1" min="0" value="${sl.minKm ?? ''}" class="slab-min w-full border rounded px-2 py-1 text-xs" placeholder="0" />
        </div>
        <div class="col-span-3">
          <label class="block text-[10px] text-stone-500">Max KM</label>
          <input type="number" step="0.1" min="0" value="${sl.maxKm ?? ''}" class="slab-max w-full border rounded px-2 py-1 text-xs" placeholder="2" />
        </div>
        <div class="col-span-4">
          <label class="block text-[10px] text-stone-500">Charge (₹)</label>
          <input type="number" step="1" min="0" value="${sl.fee ?? ''}" class="slab-fee w-full border rounded px-2 py-1 text-xs font-semibold" placeholder="₹" />
        </div>
        <div class="col-span-2 text-right pt-3">
          <button type="button" class="text-red-600 text-xs font-bold px-2 py-1 rounded hover:bg-red-50" onclick="window.removeDeliverySlabRow(${idx})">✕</button>
        </div>
      </div>
    `).join('');
  }

  window.openOwnerDeliverySlabsBox = function () {
    hydrateDeliveryConfigIfMissing();
    const existing = document.getElementById('owner-delivery-slabs-modal');
    if (existing) existing.remove();

    const s = getSettingsObj();
    const currentSlabs = Array.isArray(s.deliverySlabs) ? s.deliverySlabs.map(x => ({ ...x })) : [];
    const freeAbove = Number(s.freeDeliveryAbove || 0);
    const maxRadiusKm = Number(s.maxDeliveryRadiusKm || 0);
    const pickupPayMode = s.outOfRangePickupPaymentMode || 'BOTH';

    const modal = document.createElement('div');
    modal.id = 'owner-delivery-slabs-modal';
    modal.className = 'fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="bg-white w-full max-w-md rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div class="bg-stone-900 text-white px-4 py-3 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold">Distance-Based Delivery Slabs (KM)</h3>
            <p class="text-[11px] text-stone-300">Outlet: ${getActiveOutletId()} • Safe cloudDb Dual-Save</p>
          </div>
          <button type="button" class="text-white/80 hover:text-white text-lg font-bold" onclick="document.getElementById('owner-delivery-slabs-modal').remove()">✕</button>
        </div>

        <div class="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-2.5 space-y-2">
            <div>
              <label class="block text-[11px] font-semibold text-blue-900 mb-1">Max Home Delivery Range (KM) (0 = मर्यादा नाही)</label>
              <input id="slab-max-radius" type="number" min="0" step="0.5" value="${maxRadiusKm}" class="w-full border border-blue-300 rounded px-2.5 py-1.5 text-xs bg-white" placeholder="उदा. 5" />
              <p class="text-[10px] text-blue-700 mt-0.5">यापेक्षा लांबच्या ग्राहकांना 'पार्सल Collect (Self-Pickup)' चा प्रॉमप्ट दिसेल.</p>
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-blue-900 mb-1">Out-of-Range Pickup Payment Mode</label>
              <select id="slab-pickup-pay-mode" class="w-full border border-blue-300 rounded px-2.5 py-1.5 text-xs bg-white">
                <option value="BOTH" ${pickupPayMode === 'BOTH' ? 'selected' : ''}>Online UPI किंवा Counter Cash (दोन्ही)</option>
                <option value="UPI_ONLY" ${pickupPayMode === 'UPI_ONLY' ? 'selected' : ''}>फक्त Online UPI (Prepaid Only)</option>
                <option value="CASH_AT_COUNTER" ${pickupPayMode === 'CASH_AT_COUNTER' ? 'selected' : ''}>फक्त Counter Cash (पिकअपच्या वेळी)</option>
              </select>
            </div>
          </div>

          <div class="bg-amber-50 border border-amber-200 rounded-lg p-2.5">
            <label class="block text-[11px] font-semibold text-amber-900 mb-1">Free Delivery Above (₹) (ऐच्छिक, 0 = बंद)</label>
            <input id="slab-free-above" type="number" min="0" step="10" value="${freeAbove}" class="w-full border border-amber-300 rounded px-2.5 py-1.5 text-xs bg-white" />
          </div>

          <div id="delivery-slabs-list" class="space-y-2">
            ${renderSlabRowsHtml(currentSlabs)}
          </div>

          <button type="button" onclick="window.addDeliverySlabRow()" class="w-full border border-dashed border-orange-400 text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-lg py-2 text-xs font-bold">
            + Add New KM Slab
          </button>
        </div>

        <div class="bg-stone-50 border-t px-4 py-3 flex items-center justify-end gap-2">
          <button type="button" onclick="document.getElementById('owner-delivery-slabs-modal').remove()" class="px-3 py-1.5 rounded-lg border text-xs font-semibold text-stone-700 hover:bg-stone-100">Cancel</button>
          <button type="button" onclick="window.saveOwnerDeliverySlabs()" class="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold">Save Slabs</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.addDeliverySlabRow = function () {
    const listEl = document.getElementById('delivery-slabs-list');
    if (!listEl) return;
    const emptyEl = document.getElementById('delivery-slabs-empty');
    if (emptyEl) emptyEl.remove();

    const idx = listEl.querySelectorAll('.delivery-slab-row').length;
    const row = document.createElement('div');
    row.className = 'delivery-slab-row grid grid-cols-12 gap-2 items-center bg-stone-50 p-2 rounded-lg border border-stone-200';
    row.dataset.idx = idx;
    row.innerHTML = `
      <div class="col-span-3">
        <label class="block text-[10px] text-stone-500">Min KM</label>
        <input type="number" step="0.1" min="0" value="" class="slab-min w-full border rounded px-2 py-1 text-xs" placeholder="0" />
      </div>
      <div class="col-span-3">
        <label class="block text-[10px] text-stone-500">Max KM</label>
        <input type="number" step="0.1" min="0" value="" class="slab-max w-full border rounded px-2 py-1 text-xs" placeholder="2" />
      </div>
      <div class="col-span-4">
        <label class="block text-[10px] text-stone-500">Charge (₹)</label>
        <input type="number" step="1" min="0" value="" class="slab-fee w-full border rounded px-2 py-1 text-xs font-semibold" placeholder="₹" />
      </div>
      <div class="col-span-2 text-right pt-3">
        <button type="button" class="text-red-600 text-xs font-bold px-2 py-1 rounded hover:bg-red-50" onclick="this.closest('.delivery-slab-row').remove()">✕</button>
      </div>
    `;
    listEl.appendChild(row);
  };

  window.removeDeliverySlabRow = function (idx) {
    const row = document.querySelector(`.delivery-slab-row[data-idx="${idx}"]`);
    if (row) row.remove();
  };

  window.saveOwnerDeliverySlabs = async function () {
    const rows = Array.from(document.querySelectorAll('#delivery-slabs-list .delivery-slab-row'));
    const slabs = [];
    for (const r of rows) {
      const minKm = Number(r.querySelector('.slab-min')?.value);
      const maxKm = Number(r.querySelector('.slab-max')?.value);
      const fee = Number(r.querySelector('.slab-fee')?.value);
      if (isNaN(minKm) || isNaN(maxKm) || isNaN(fee) || maxKm <= minKm || fee < 0) {
        alert('कृपया प्रत्येक स्लॅबमध्ये योग्य Min KM, Max KM (Min पेक्षा जास्त) आणि Charge (₹) भरा.');
        return;
      }
      slabs.push({ minKm, maxKm, fee });
    }
    slabs.sort((a, b) => a.minKm - b.minKm);

    const cfg = {
      deliverySlabs: slabs,
      freeDeliveryAbove: Math.max(0, Number(document.getElementById('slab-free-above')?.value || 0)),
      maxDeliveryRadiusKm: Math.max(0, Number(document.getElementById('slab-max-radius')?.value || 0)),
      outOfRangePickupPaymentMode: document.getElementById('slab-pickup-pay-mode')?.value || 'BOTH'
    };

    const s = getSettingsObj();
    Object.assign(s, cfg);

    const outletId = getActiveOutletId();
    saveLocalDeliveryConfig(outletId, cfg);
    const cloudRes = await saveDeliveryConfigToCloudMerge(outletId, cfg);

    const msg = cloudRes.cloudSaved
      ? `Delivery Slabs सुरक्षितपणे सेव्ह झाले (Cloud + Local • ${slabs.length} स्लॅब).`
      : `Delivery Slabs सेव्ह झाले (${slabs.length} स्लॅब • Local Backup सक्रिय).`;

    if (typeof showToast === 'function') {
      showToast(msg, 'success');
    } else {
      alert(msg);
    }
    const modal = document.getElementById('owner-delivery-slabs-modal');
    if (modal) modal.remove();
  };

  // -------------------------------------------------------------------------
  // PART F: TABLE QR PRINT / DOWNLOAD LOCK (SUPER ADMIN EXCLUSIVE)
  // -------------------------------------------------------------------------
  function isSuperAdminSessionActive() {
    return Boolean(
      window.isSuperAdminLoggedIn ||
      (typeof isSuperAdminUnlocked !== 'undefined' && isSuperAdminUnlocked) ||
      document.getElementById('super-admin-drawer')?.classList.contains('hidden') === false
    );
  }

  window.applyTableQrAdminLock = function () {
    const isSA = isSuperAdminSessionActive();
    const qrPrintBtns = document.querySelectorAll('.btn-table-qr-print, .btn-table-qr-download, .btn-table-qr-copy-url');
    qrPrintBtns.forEach(btn => btn.classList.toggle('hidden', !isSA));
    const reqBox = document.getElementById('owner-qr-request-box');
    if (reqBox) reqBox.classList.toggle('hidden', isSA);
  };

  window.requestOfficialTableQrStandees = function (adminPhone = '') {
    const s = getSettingsObj();
    const outletName = s.name || getActiveOutletId();
    const tableCount = Array.isArray(window.diningTables) ? window.diningTables.length : 0;
    const msg = encodeURIComponent(
      `नमस्कार, मला माझ्या *${outletName}* आउटलेटसाठी अधिकृत Branded Table QR Standees प्रिंट करून हवे आहेत.
` +
      `• एकूण टेबल्स: ${tableCount}
` +
      `• Outlet ID: ${getActiveOutletId()}
` +
      `कृपया दर व डिलिव्हरीची माहिती द्या.`
    );
    if (adminPhone) {
      window.open(`https://wa.me/91${adminPhone.replace(/\D/g, '').slice(-10)}?text=${msg}`, '_blank');
    } else {
      window.open(`https://wa.me/?text=${msg}`, '_blank');
    }
    if (typeof showToast === 'function') showToast('Official QR Standee विनंती तयार झाली आहे!', 'success');
  };

  // -------------------------------------------------------------------------
  // PART G: AUTO-INJECT BUTTON RIGHT NEXT TO #own-tab-settings
  // -------------------------------------------------------------------------
  function injectOwnerDeliverySlabsButton() {
    const settingsTab = document.getElementById('own-tab-settings');
    if (!settingsTab) return false;
    if (document.getElementById('own-tab-delivery-slabs')) return true;

    hydrateDeliveryConfigIfMissing();

    const btn = document.createElement('button');
    btn.id = 'own-tab-delivery-slabs';
    btn.type = 'button';
    btn.onclick = window.openOwnerDeliverySlabsBox;
    btn.innerHTML = '🚚 Delivery Slabs';
    btn.className = 'px-3.5 py-2 rounded-2xl bg-white border border-stone-200 text-stone-700 hover:bg-orange-50 hover:border-orange-300 text-xs font-extrabold transition-all cursor-pointer';

    settingsTab.insertAdjacentElement('afterend', btn);
    return true;
  }

  // -------------------------------------------------------------------------
  // PART H: AUTO-HIGHLIGHT ORDER TYPE BADGE (HOME DELIVERY / SELF-PICKUP / DINE-IN)
  // -------------------------------------------------------------------------
  function highlightOrderTypeBadges() {
    if (!document.getElementById('own-tab-settings')) return;

    const candidates = document.querySelectorAll('div.rounded-2xl, div.rounded-xl, div.border');
    candidates.forEach(card => {
      if (card.dataset.orderTypeBadgeDone === '1') return;
      const text = card.textContent || '';
      if (!/#ORD-|#PRE-|#POS-/.test(text)) return;

      const matches = text.match(/#(?:ORD|PRE|POS)-/g);
      if (matches && matches.length > 1) return;

      let badgeHtml = '';
      if (/•\s*DELIVERY/i.test(text)) {
        badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-blue-100 text-blue-800 border border-blue-300 mr-1.5 mb-1.5">🚚 HOME DELIVERY</span>`;
      } else if (/•\s*(?:PICKUP|TAKEAWAY|SELF[- ]?PICKUP)/i.test(text)) {
        badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 mr-1.5 mb-1.5">🛍️ SELF-PICKUP (पार्सल Collect)</span>`;
      } else if (/•\s*DINE[- ]?IN/i.test(text)) {
        badgeHtml = `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 mr-1.5 mb-1.5">🍽️ DINE-IN</span>`;
      }

      if (badgeHtml) {
        const badgeWrap = document.createElement('div');
        badgeWrap.className = 'order-type-highlight-badge w-full';
        badgeWrap.innerHTML = badgeHtml;
        card.prepend(badgeWrap);
        card.dataset.orderTypeBadgeDone = '1';
      }
    });
  }

  // -------------------------------------------------------------------------
  // PART I: SUPER ADMIN RELEASE CHANNEL (TESTING -> ALL) & ROLLBACK BAR
  // -------------------------------------------------------------------------
  function injectSuperAdminReleaseRollbackBar() {
    const saDrawer = document.getElementById('super-admin-drawer');
    if (!saDrawer || saDrawer.classList.contains('hidden')) return;
    if (document.getElementById('sa-v29-release-rollback-bar')) return;

    const currentCh = (typeof featureReleaseChannel !== 'undefined' ? featureReleaseChannel : 'TESTING');
    const bar = document.createElement('div');
    bar.id = 'sa-v29-release-rollback-bar';
    bar.className = 'mx-3 my-2 p-3 rounded-2xl bg-stone-950 border border-amber-500/50 flex flex-wrap items-center justify-between gap-2 text-xs';
    bar.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="px-2 py-0.5 rounded-full font-black text-[10px] ${currentCh === 'ALL' ? 'bg-emerald-500 text-stone-950' : 'bg-amber-400 text-stone-950'}">
          ${currentCh === 'ALL' ? '🚀 LIVE: ALL OUTLETS' : '🧪 TESTING ONLY'}
        </span>
        <span class="text-stone-300 font-semibold">Feature Release & Rollback Control</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="if(typeof setFeatureReleaseChannel==='function'){setFeatureReleaseChannel('ALL');document.getElementById('sa-v29-release-rollback-bar')?.remove();}" class="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black">
          🚀 Push to All Outlets
        </button>
        <button type="button" onclick="if(typeof setFeatureReleaseChannel==='function'){setFeatureReleaseChannel('TESTING');document.getElementById('sa-v29-release-rollback-bar')?.remove();}" class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black">
          ↩️ Rollback to Testing Only
        </button>
      </div>
    `;
    const body = document.getElementById('super-admin-body');
    if (body) body.prepend(bar);
    else saDrawer.prepend(bar);
  }

  function runAllEnhancements() {
    injectOwnerDeliverySlabsButton();
    highlightOrderTypeBadges();
    injectSuperAdminReleaseRollbackBar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAllEnhancements);
  } else {
    runAllEnhancements();
  }
  setTimeout(runAllEnhancements, 1000);

  const observer = new MutationObserver(function () {
    runAllEnhancements();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
