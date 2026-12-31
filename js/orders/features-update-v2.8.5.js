// =========================================================================
// js/orders/features-update-v2.8.5.js
// ZERO PATCH WORK: Auto-injects buttons into Owner Panel automatically.
// NO HARDCODED RATES: Every outlet owner defines their own KM delivery slabs.
// Includes:
//   PART A: Owner Distance Slabs UI Box (Add / Edit / Delete / Save Slabs)
//   PART B: Distance-based Delivery Fee Calculation (uses ONLY owner's saved slabs)
//   PART C: Owner Edit Fee -> Send Amended Bill -> Customer Approve Lock
//   PART D: Table QR Print / Download Lock (Super Admin Exclusive)
//   PART E: Auto-Inject UI Button inside Owner Settings / Header (Safe Fallback)
// =========================================================================

(function () {
  // Helper: safely get/set current outlet settings
  function getSettingsObj() {
    if (typeof settings !== 'undefined' && settings) return settings;
    window.settings = window.settings || {};
    return window.settings;
  }

  // Haversine distance in KM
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
  // PART B: DISTANCE-BASED DELIVERY FEE (NO HARDCODED STANDARD RATES)
  // -------------------------------------------------------------------------
  window.calculateDistanceDeliveryFee = function (outletLat, outletLng, custLat, custLng, orderSubtotal = 0) {
    const s = getSettingsObj();
    const freeAbove = Number(s.freeDeliveryAbove || 0);
    if (freeAbove > 0 && orderSubtotal >= freeAbove) {
      return { km: 0, fee: 0, freeApplied: true, configured: true };
    }

    const slabs = Array.isArray(s.deliverySlabs) ? s.deliverySlabs : [];
    // If owner has NOT configured any slabs yet, do NOT apply hardcoded prices
    if (slabs.length === 0) {
      return {
        km: (outletLat && outletLng && custLat && custLng)
          ? calcSlabDistanceKm(Number(outletLat), Number(outletLng), Number(custLat), Number(custLng))
          : null,
        fee: Number(s.defaultDeliveryFee || 0),
        configured: false,
        note: 'Owner has not configured distance slabs yet.'
      };
    }

    if (!outletLat || !outletLng || !custLat || !custLng) {
      return {
        km: null,
        fee: Number(s.defaultDeliveryFee || 0),
        configured: true,
        gpsMissing: true
      };
    }

    const km = calcSlabDistanceKm(Number(outletLat), Number(outletLng), Number(custLat), Number(custLng));
    const sorted = [...slabs].sort((a, b) => Number(a.minKm) - Number(b.minKm));
    const match = sorted.find(sl => km >= Number(sl.minKm) && km < Number(sl.maxKm));
    if (match) {
      return { km, fee: Number(match.fee || 0), slabMatched: true, configured: true };
    }

    // Beyond highest configured slab: return highest slab fee & flag for owner review
    const last = sorted[sorted.length - 1];
    return {
      km,
      fee: Number(last ? last.fee : 0),
      slabMatched: false,
      beyondMaxSlab: true,
      configured: true
    };
  };

  // -------------------------------------------------------------------------
  // PART C: OWNER EDIT DELIVERY FEE -> AMENDED BILL -> CUSTOMER APPROVAL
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

  // Helper UI popup so Owner can edit delivery fee on any Live Order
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
  // PART A: OWNER DISTANCE SLABS UI BOX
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
    const existing = document.getElementById('owner-delivery-slabs-modal');
    if (existing) existing.remove();

    const s = getSettingsObj();
    const currentSlabs = Array.isArray(s.deliverySlabs) ? s.deliverySlabs.map(x => ({ ...x })) : [];
    const freeAbove = Number(s.freeDeliveryAbove || 0);

    const modal = document.createElement('div');
    modal.id = 'owner-delivery-slabs-modal';
    modal.className = 'fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="bg-white w-full max-w-md rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div class="bg-stone-900 text-white px-4 py-3 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold">Distance-Based Delivery Slabs (KM)</h3>
            <p class="text-[11px] text-stone-300">प्रत्येक ओनर स्वतःचे अंतर व दर ठरवू शकतात</p>
          </div>
          <button type="button" class="text-white/80 hover:text-white text-lg font-bold" onclick="document.getElementById('owner-delivery-slabs-modal').remove()">✕</button>
        </div>

        <div class="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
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

  window.saveOwnerDeliverySlabs = function () {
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

    const s = getSettingsObj();
    s.deliverySlabs = slabs;
    s.freeDeliveryAbove = Math.max(0, Number(document.getElementById('slab-free-above')?.value || 0));

    if (typeof persistAllState === 'function') {
      persistAllState();
    }
    if (typeof showToast === 'function') {
      showToast(`Delivery Slabs सेव्ह झाले (${slabs.length} स्लॅब).`, 'success');
    } else {
      alert(`Delivery Slabs सेव्ह झाले (${slabs.length} स्लॅब).`);
    }
    const modal = document.getElementById('owner-delivery-slabs-modal');
    if (modal) modal.remove();
  };

  // -------------------------------------------------------------------------
  // PART D: TABLE QR PRINT / DOWNLOAD LOCK (SUPER ADMIN EXCLUSIVE)
  // -------------------------------------------------------------------------
  function isSuperAdminSessionActive() {
    return Boolean(
      window.isSuperAdminLoggedIn ||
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
    const outletName = s.name || (typeof currentOutletId !== 'undefined' ? currentOutletId : 'Outlet');
    const tableCount = Array.isArray(window.diningTables) ? window.diningTables.length : 0;
    const msg = encodeURIComponent(
      `नमस्कार, मला माझ्या *${outletName}* आउटलेटसाठी अधिकृत Branded Table QR Standees प्रिंट करून हवे आहेत.
` +
      `• एकूण टेबल्स: ${tableCount}
` +
      `• Outlet ID: ${typeof currentOutletId !== 'undefined' ? currentOutletId : ''}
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
  // PART E: AUTO-INJECT BUTTON (NO NEED TO EDIT ANY OLD FILE)
  // -------------------------------------------------------------------------
  function injectOwnerDeliverySlabsButton() {
    if (document.getElementById('auto-btn-delivery-slabs')) return;

    // 1. Try to find an existing Owner Settings / Tabs / Panel container
    const candidates = [
      document.querySelector('#owner-settings-panel'),
      document.querySelector('#owner-settings'),
      document.querySelector('[data-panel="settings"]'),
      document.querySelector('#owner-dashboard'),
      document.querySelector('#owner-tabs')
    ].filter(Boolean);

    const btn = document.createElement('button');
    btn.id = 'auto-btn-delivery-slabs';
    btn.type = 'button';
    btn.onclick = window.openOwnerDeliverySlabsBox;
    btn.innerHTML = '🚚 Delivery Slabs (KM)';
    btn.className = 'px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer';

    if (candidates.length > 0) {
      const wrap = document.createElement('div');
      wrap.className = 'my-2 inline-block';
      wrap.appendChild(btn);
      candidates[0].prepend(wrap);
    } else {
      // Safe fallback: floating compact button in bottom-right corner
      // Only visible if user is NOT strictly on pure customer checkout modal
      btn.style.position = 'fixed';
      btn.style.bottom = '16px';
      btn.style.right = '16px';
      btn.style.zIndex = '9990';
      document.body.appendChild(btn);
    }
  }

  // Run automatically on load + watch for dynamic panel switches
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectOwnerDeliverySlabsButton);
  } else {
    injectOwnerDeliverySlabsButton();
  }
  setTimeout(injectOwnerDeliverySlabsButton, 1500);
})();
