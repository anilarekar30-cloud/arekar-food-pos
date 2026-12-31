// =========================================================================
// js/orders/features-update-v2.8.5.js
// Combined Update Patch (v2.8.5):
//   PART A: Owner-Defined Distance Delivery Slabs (KM) + Amended Bill Approval
//   PART B: Table QR Print / Download Lock (Super Admin Exclusive)
// =========================================================================

// -------------------------------------------------------------------------
// PART A: DISTANCE-BASED DELIVERY SLABS & AMENDED BILL APPROVAL
// -------------------------------------------------------------------------
function getDefaultDeliverySlabs() {
  return [
    { minKm: 0, maxKm: 2, fee: 20 },
    { minKm: 2, maxKm: 4, fee: 40 },
    { minKm: 4, maxKm: 6, fee: 60 },
    { minKm: 6, maxKm: 10, fee: 90 }
  ];
}

function calcSlabDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

window.calculateDistanceDeliveryFee = function(outletLat, outletLng, custLat, custLng, orderSubtotal = 0) {
  const freeAbove = Number(settings.freeDeliveryAbove || 0);
  if (freeAbove > 0 && orderSubtotal >= freeAbove) return { km: 0, fee: 0, freeApplied: true };

  if (!outletLat || !outletLng || !custLat || !custLng) {
    return { km: null, fee: Number(settings.defaultDeliveryFee || 40), freeApplied: false };
  }
  const km = calcSlabDistanceKm(Number(outletLat), Number(outletLng), Number(custLat), Number(custLng));
  const slabs = Array.isArray(settings.deliverySlabs) && settings.deliverySlabs.length
    ? settings.deliverySlabs
    : getDefaultDeliverySlabs();

  const match = slabs.find(s => km >= Number(s.minKm) && km < Number(s.maxKm));
  if (match) return { km, fee: Number(match.fee || 0), slabMatched: true };
  const last = slabs[slabs.length - 1];
  return { km, fee: Number(last ? last.fee : (settings.defaultDeliveryFee || 40)), slabMatched: false };
};

window.ownerSendAmendedDeliveryBill = async function(orderId, newDeliveryFee, ownerNote = '') {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  const feeNum = Math.max(0, Number(newDeliveryFee || 0));
  const newGrandTotal = Math.max(0, Number(o.subtotal || 0) - Number(o.discount || 0) + Number(o.packing || 0) + feeNum);

  const patch = {
    previousDeliveryFee: Number(o.delivery || 0),
    amendedDeliveryFee: feeNum,
    amendedGrandTotal: newGrandTotal,
    amendedNote: ownerNote || 'Delivery fee revised after verifying GPS distance.',
    amendedBillStatus: 'PENDING_CUSTOMER_APPROVAL',
    status: 'AWAITING_BILL_APPROVAL',
    amendedAt: new Date().toISOString()
  };

  if (typeof updateOutletOrderAtomic === 'function') {
    await updateOutletOrderAtomic(currentOutletId, orderId, patch);
  } else {
    Object.assign(o, patch);
    if (typeof persistAllState === 'function') persistAllState();
  }
  if (typeof renderOwnerLiveOrders === 'function') renderOwnerLiveOrders();
  if (typeof showToast === 'function') showToast(`Amended Bill (₹${newGrandTotal}) sent to customer for approval!`, 'info');
};

window.customerApproveAmendedBill = async function(orderId) {
  const o = orders.find(x => x.id === orderId);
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

  if (typeof updateOutletOrderAtomic === 'function') {
    await updateOutletOrderAtomic(currentOutletId, orderId, patch);
  } else {
    Object.assign(o, patch);
    if (typeof persistAllState === 'function') persistAllState();
  }
  if (typeof renderOwnerLiveOrders === 'function') renderOwnerLiveOrders();
  if (typeof showToast === 'function') showToast(`Amended Bill approved! Order #${orderId} is ready for kitchen.`, 'success');
};

// -------------------------------------------------------------------------
// PART B: TABLE QR PRINT / DOWNLOAD LOCK (SUPER ADMIN EXCLUSIVE)
// -------------------------------------------------------------------------
function isSuperAdminSessionActive() {
  return Boolean(window.isSuperAdminLoggedIn || document.getElementById('super-admin-drawer')?.classList.contains('hidden') === false);
}

// Call this inside renderTablesAndBookingsPanel() to lock Print/Download QR for Owners
window.applyTableQrAdminLock = function() {
  const isSA = isSuperAdminSessionActive();
  const qrPrintBtns = document.querySelectorAll('.btn-table-qr-print, .btn-table-qr-download, .btn-table-qr-copy-url');
  qrPrintBtns.forEach(btn => {
    btn.classList.toggle('hidden', !isSA);
  });
  const reqBox = document.getElementById('owner-qr-request-box');
  if (reqBox) reqBox.classList.toggle('hidden', isSA);
};

// Owner clicks "Request Official Printed Table QR Standees" -> Sends WhatsApp / Request to Super Admin
window.requestOfficialTableQrStandees = function(adminPhone = '') {
  const outletName = (typeof settings !== 'undefined' && settings.name) ? settings.name : currentOutletId;
  const tableCount = Array.isArray(window.diningTables) ? window.diningTables.length : 0;
  const msg = encodeURIComponent(
    `नमस्कार, मला माझ्या *${outletName}* आउटलेटसाठी अधिकृत Branded Table QR Standees प्रिंट करून हवे आहेत.
` +
    `• एकूण टेबल्स: ${tableCount}
` +
    `• Outlet ID: ${currentOutletId}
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
