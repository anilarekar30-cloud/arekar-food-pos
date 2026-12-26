// =========================================================================
// OWNER SETTINGS (GST/FSSAI, Timings, UPI/QR, Logo Fit, GPS, JSON Backup)
// =========================================================================
function populateOwnerSettingsForm() {
  document.getElementById('set-outlet-name').value = settings.name || '';
  document.getElementById('set-outlet-address').value = settings.address || '';
  document.getElementById('set-outlet-phone').value = settings.phone || '';
  document.getElementById('set-outlet-gst').value = settings.gstNo || '';
  document.getElementById('set-outlet-fssai').value = settings.fssaiNo || '';
  document.getElementById('set-default-gst-pct').value = String(settings.defaultGstPct ?? 5);
  document.getElementById('set-open-time').value = settings.openTime || '09:00';
  document.getElementById('set-close-time').value = settings.closeTime || '22:00';
  document.getElementById('set-weekly-off').value = settings.weeklyOff || 'NONE';
  document.getElementById('set-timing-note').value = settings.timingNote || '';
  document.getElementById('set-outlet-upi').value = cleanUpiId(settings.upiId) || '';
  const upiMobEl = document.getElementById('set-upi-mobile');
  if (upiMobEl) upiMobEl.value = settings.upiMobile || '';
  document.getElementById('set-upi-account-type').value = settings.upiAccountType || 'PERSONAL';
  document.getElementById('set-merchant-qr-preview').src = settings.merchantQrUrl || 'https://placehold.co/120x120/ecfdf5/065f46?text=QR';
  document.getElementById('set-part-pay-pct').value = settings.partPayPercent ?? 50;
  document.getElementById('set-free-del').value = settings.freeDeliveryAbove ?? 500;
  document.getElementById('set-del-fee').value = settings.defaultDeliveryFee ?? 40;
  document.getElementById('set-waiter-count').value = settings.waiterCount ?? 6;
  document.getElementById('set-shop-lat').value = settings.lat || 19.9905;
  document.getElementById('set-shop-lng').value = settings.lng || 72.7397;
  document.getElementById('set-owner-pin').value = settings.ownerPin || '1234';
  document.getElementById('set-kitchen-pin').value = settings.kitchenPin || '1111';
  document.getElementById('set-outlet-theme-color').value = settings.themeColor || '#ea580c';
  document.getElementById('set-logo-preview').src = settings.logoUrl || 'https://placehold.co/100x100/ea580c/ffffff?text=LOGO';
  document.getElementById('set-logo-zoom').value = settings.logoZoom || 100;
  document.getElementById('set-logo-x').value = settings.logoX || 0;
  document.getElementById('set-logo-y').value = settings.logoY || 0;
  previewLogoAdjustments();
  const canUp = isOutletPhotoUploadAllowed(currentOutletId);
  document.getElementById('set-logo-upload-label')?.classList.toggle('hidden', !canUp);
  document.getElementById('set-logo-upload-disabled-note')?.classList.toggle('hidden', canUp);
  document.getElementById('set-allow-own-container').checked = settings.allowOwnContainer !== false;
  document.getElementById('set-pay-upi').checked = settings.payUpi !== false;
  document.getElementById('set-pay-cod').checked = settings.payCod !== false;
  document.getElementById('set-pay-part').checked = settings.payPart !== false;
  document.getElementById('set-require-dinein-details').checked = settings.requireDineInDetails === true;
  const wOk = isOutletWaiterAllowed(currentOutletId);
  document.getElementById('set-waiter-enable-label')?.classList.toggle('hidden', !wOk);
  document.getElementById('set-waiter-enabled').checked = settings.waiterEnabled === true;
}

window.handleMerchantQrUpload = function(input) {
  const file = input.files?.[0];
  if (!file) return;
  const selectedType = document.getElementById('set-upi-account-type')?.value || settings.upiAccountType || 'PERSONAL';
  compressImageFile(file, 420, 0.78, dataUrl => {
    settings.merchantQrUrl = dataUrl;
    settings.upiAccountType = selectedType;
    document.getElementById('set-merchant-qr-preview').src = dataUrl;
    const typeSel = document.getElementById('set-upi-account-type');
    if (typeSel) typeSel.value = selectedType;
    persistAllState();
    showToast(selectedType === 'MERCHANT' ? 'Official Merchant QR uploaded & saved!' : 'Personal UPI QR uploaded (PERSONAL flow सुरक्षित ठेवला)!', 'success');
  });
};

window.removeMerchantQrPhoto = function() {
  settings.merchantQrUrl = '';
  document.getElementById('set-merchant-qr-preview').src = 'https://placehold.co/120x120/ecfdf5/065f46?text=QR';
  persistAllState(); showToast('Payment QR photo removed.', 'info');
};

window.previewLogoAdjustments = function() {
  const z = Number(document.getElementById('set-logo-zoom')?.value || 100);
  const x = Number(document.getElementById('set-logo-x')?.value || 0);
  const y = Number(document.getElementById('set-logo-y')?.value || 0);
  document.getElementById('set-logo-preview').style.transform = `scale(${z / 100}) translate(${x}px,${y}px)`;
  document.getElementById('logo-zoom-val').textContent = `${z}%`;
  document.getElementById('logo-x-val').textContent = `${x}px`;
  document.getElementById('logo-y-val').textContent = `${y}px`;
};
window.resetLogoAdjustments = function() {
  document.getElementById('set-logo-zoom').value = 100;
  document.getElementById('set-logo-x').value = 0;
  document.getElementById('set-logo-y').value = 0;
  previewLogoAdjustments();
};
window.handleOutletLogoUpload = function(input) {
  if (!isOutletPhotoUploadAllowed(currentOutletId)) return showToast('Logo upload disabled by Super Admin.', 'error');
  const file = input.files?.[0];
  if (!file) return;
  compressImageFile(file, 300, 0.75, dataUrl => {
    settings.logoUrl = dataUrl;
    document.getElementById('set-logo-preview').src = dataUrl;
    resetLogoAdjustments(); persistAllState(); updateHeaderBranding();
    showToast('Outlet logo uploaded!', 'success');
  });
};
window.pinCurrentShopGps = function() {
  if (!navigator.geolocation) return showToast('GPS not supported.', 'error');
  navigator.geolocation.getCurrentPosition(pos => {
    document.getElementById('set-shop-lat').value = pos.coords.latitude.toFixed(6);
    document.getElementById('set-shop-lng').value = pos.coords.longitude.toFixed(6);
    showToast('GPS pinned! Click Save Outlet Settings.', 'success');
  }, () => showToast('Allow GPS permission.', 'error'));
};

window.saveOutletSettings = function() {
  const upiRaw = cleanUpiId(document.getElementById('set-outlet-upi').value);
  if (upiRaw && !isValidUpiId(upiRaw)) return showToast('कृपया योग्य UPI ID टाका (उदा. name@okaxis).', 'error');
  const upiMobRaw = String(document.getElementById('set-upi-mobile')?.value || '').replace(/\D/g, '');
  if (upiMobRaw && upiMobRaw.length !== 10) return showToast('कृपया योग्य 10 अंकी UPI Mobile नंबर टाका (किंवा रिकामा ठेवा).', 'error');
  settings.name = String(document.getElementById('set-outlet-name').value || '').trim() || settings.name;
  settings.address = String(document.getElementById('set-outlet-address').value || '').trim();
  settings.phone = String(document.getElementById('set-outlet-phone').value || '').trim();
  settings.gstNo = String(document.getElementById('set-outlet-gst').value || '').trim().toUpperCase();
  settings.fssaiNo = String(document.getElementById('set-outlet-fssai').value || '').trim();
  settings.defaultGstPct = Number(document.getElementById('set-default-gst-pct').value ?? 5);
  settings.openTime = document.getElementById('set-open-time').value || '09:00';
  settings.closeTime = document.getElementById('set-close-time').value || '22:00';
  settings.weeklyOff = document.getElementById('set-weekly-off').value || 'NONE';
  settings.timingNote = String(document.getElementById('set-timing-note').value || '').trim();
  settings.upiId = upiRaw;
  settings.upiMobile = upiMobRaw;
  settings.upiAccountType = document.getElementById('set-upi-account-type').value || 'PERSONAL';
  settings.partPayPercent = Math.min(90, Math.max(10, Number(document.getElementById('set-part-pay-pct').value || 50)));
  settings.freeDeliveryAbove = Number(document.getElementById('set-free-del').value || 500);
  settings.defaultDeliveryFee = Number(document.getElementById('set-del-fee').value || 40);
  settings.waiterCount = Math.min(30, Math.max(1, Number(document.getElementById('set-waiter-count').value || 6)));
  settings.lat = Number(document.getElementById('set-shop-lat').value || 19.9905);
  settings.lng = Number(document.getElementById('set-shop-lng').value || 72.7397);
  const newOwnerPin = String(document.getElementById('set-owner-pin').value || '').trim();
  const newKdsPin = String(document.getElementById('set-kitchen-pin').value || '').trim();
  if (newOwnerPin.length >= 4) settings.ownerPin = newOwnerPin;
  if (newKdsPin.length >= 4) settings.kitchenPin = newKdsPin;
  settings.themeColor = document.getElementById('set-outlet-theme-color').value || '#ea580c';
  settings.logoZoom = Number(document.getElementById('set-logo-zoom').value || 100);
  settings.logoX = Number(document.getElementById('set-logo-x').value || 0);
  settings.logoY = Number(document.getElementById('set-logo-y').value || 0);
  settings.allowOwnContainer = document.getElementById('set-allow-own-container').checked;
  settings.payUpi = document.getElementById('set-pay-upi').checked;
  settings.payCod = document.getElementById('set-pay-cod').checked;
  settings.payPart = document.getElementById('set-pay-part').checked;
  settings.requireDineInDetails = document.getElementById('set-require-dinein-details').checked;
  settings.waiterEnabled = document.getElementById('set-waiter-enabled').checked;

  const reg = outletRegistry.find(o => o.id === currentOutletId);
  if (reg) { reg.name = settings.name; reg.phone = settings.phone; reg.lat = settings.lat; reg.lng = settings.lng; saveOutletRegistry(); }
  persistAllState(); updateHeaderBranding(); renderOwnerDashboard();
  showToast('✅ सर्व Settings, UPI, GSTIN, FSSAI & Timings कायमस्वरूपी सेव्ह झाले!', 'success');
};

window.downloadOutletBackupJson = function() {
  const data = { outletId: currentOutletId, settings, menu, orders, schemes, reviews, diningTables, tableBookings, riders, waiters, preOrderEvents };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = `${settings.name.replace(/\s+/g, '_')}_Backup.json`; a.click();
  showToast('Backup JSON downloaded!', 'success');
};
window.restoreOutletBackupJson = function(input) {
  const file = input.files?.[0]; if (!file) return;
  const r = new FileReader();
  r.onload = e => {
    try {
      const d = JSON.parse(e.target.result);
      if (d.settings) settings = d.settings; if (d.menu) menu = d.menu; if (d.orders) orders = d.orders;
      if (d.schemes) schemes = d.schemes; if (Array.isArray(d.reviews)) reviews = d.reviews;
      if (d.diningTables) diningTables = d.diningTables;
      if (d.tableBookings) tableBookings = d.tableBookings; if (d.riders) riders = d.riders;
      if (d.waiters) waiters = d.waiters; if (d.preOrderEvents) preOrderEvents = d.preOrderEvents;
      persistAllState(); renderOwnerDashboard(); showToast('Backup restored & synced to Cloud!', 'success');
    } catch { showToast('Invalid backup JSON.', 'error'); }
  };
  r.readAsText(file);
};
