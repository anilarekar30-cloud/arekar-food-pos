// =========================================================================
// SUPER ADMIN DYNAMIC AD & PRE-ORDER RATE CARD, BILLING LEDGER & ADS MODAL
// =========================================================================
window.toggleSaRateCardDrawer = function() { document.getElementById('sa-rate-card-drawer')?.classList.toggle('hidden'); renderSaRateCard(); };
window.saveSaMaxAdSlots = function(v) { maxAdSlots = Math.max(1, Number(v || 5)); safeSetLocal('arekar_max_ad_slots', String(maxAdSlots)); cloudSaveSystemRegistry(); renderFeaturedAdsStrip(); };
window.addSaRatePackage = function() {
  const name = String(document.getElementById('sa-pkg-name').value || '').trim();
  const type = document.getElementById('sa-pkg-type').value;
  const days = Math.max(1, Number(document.getElementById('sa-pkg-days').value || 7));
  const fee = Math.max(0, Number(document.getElementById('sa-pkg-fee').value || 0));
  if (!name) return showToast('Enter package name.', 'error');
  adRatePackages.push({ id: 'pkg_' + Date.now(), name, type, days, fee });
  safeSetLocal('arekar_ad_rate_packages', JSON.stringify(adRatePackages));
  cloudSaveSystemRegistry(); renderSaRateCard(); showToast('Package added!', 'success');
};
function renderSaRateCard() {
  const paidTot = adBillingLedger.filter(l => l.status === 'PAID').reduce((s, l) => s + Number(l.fee || 0), 0);
  document.getElementById('sa-extra-revenue-total').textContent = String(paidTot);
  document.getElementById('sa-rate-packages-list').innerHTML = adRatePackages.length ? adRatePackages.map((p, i) => `
    <div class="p-2.5 rounded-xl bg-stone-950 border border-stone-700 flex justify-between items-center">
      <div><p class="font-black text-white">${escapeHtml(p.name)}</p><p class="text-[10px] text-amber-300">${escapeHtml(p.type)} • ${p.days}d • ₹${p.fee}</p></div>
      <button type="button" onclick="adRatePackages.splice(${i},1);safeSetLocal('arekar_ad_rate_packages',JSON.stringify(adRatePackages));cloudSaveSystemRegistry();renderSaRateCard()" class="text-red-400 font-bold">✕</button>
    </div>`).join('') : `<p class="col-span-full text-stone-400 text-[11px]">सध्या कोणतेही पॅकेज नाही — वरून तुमचे दर तयार करा.</p>`;
  document.getElementById('sa-ad-ledger-list').innerHTML = adBillingLedger.slice(0, 20).map(l => `
    <div class="flex justify-between p-1.5 rounded bg-stone-950 border border-stone-800">
      <span>${escapeHtml(l.date)} • ${escapeHtml(l.outletName)} (${escapeHtml(l.pkgName)})</span>
      <span class="font-black ${l.status === 'PAID' ? 'text-emerald-400' : 'text-amber-300'}">₹${l.fee} (${escapeHtml(l.status)})</span>
    </div>`).join('') || `<p class="text-stone-500">No records yet.</p>`;
}

window.openSaAdsModal = function(oid) {
  saAdsTargetOid = oid;
  const o = outletRegistry.find(x => x.id === oid);
  document.getElementById('sa-ads-modal-title').textContent = `📣 Ads & Pre-Order — ${o?.name || oid}`;
  document.getElementById('sa-ads-pkg-select').innerHTML = `<option value="">-- Select Rate Card Package / Custom --</option>` + adRatePackages.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${p.days}d • ₹${p.fee})</option>`).join('');
  const today = getLocalDateStr();
  document.getElementById('sa-ads-start').value = o?.adPlan?.startDate || today;
  document.getElementById('sa-ads-end').value = o?.adPlan?.endDate || today;
  document.getElementById('sa-ads-headline').value = o?.adPlan?.headline || '';
  document.getElementById('sa-ads-fee').value = o?.adPlan?.fee ?? 0;
  document.getElementById('sa-ads-paid').value = o?.adPlan?.paidStatus || 'PAID';
  document.getElementById('sa-ads-chk-strip').checked = o?.adPlan ? o.adPlan.showAdStrip !== false : true;
  document.getElementById('sa-ads-chk-preorder').checked = o?.adPlan ? o.adPlan.enablePreOrder !== false : true;
  document.getElementById('modal-sa-ads')?.classList.remove('hidden');
};
window.onSaAdsPkgSelect = function() {
  const pkg = adRatePackages.find(p => p.id === document.getElementById('sa-ads-pkg-select').value);
  if (!pkg) return;
  const start = new Date(); const end = new Date(start.getTime() + pkg.days * 86400000);
  document.getElementById('sa-ads-start').value = getLocalDateStr(start);
  document.getElementById('sa-ads-end').value = getLocalDateStr(end);
  document.getElementById('sa-ads-fee').value = pkg.fee;
  document.getElementById('sa-ads-chk-strip').checked = pkg.type !== 'PREORDER';
  document.getElementById('sa-ads-chk-preorder').checked = pkg.type !== 'AD_STRIP';
};
window.saveSaOutletAdAssignment = function() {
  const o = outletRegistry.find(x => x.id === saAdsTargetOid); if (!o) return;
  const pkg = adRatePackages.find(p => p.id === document.getElementById('sa-ads-pkg-select').value);
  const fee = Number(document.getElementById('sa-ads-fee').value || 0);
  const status = document.getElementById('sa-ads-paid').value;
  o.demoAdDismissed = false;
  o.adPlan = {
    pkgName: pkg ? pkg.name : 'Custom Plan',
    headline: String(document.getElementById('sa-ads-headline').value || '').trim(),
    startDate: document.getElementById('sa-ads-start').value,
    endDate: document.getElementById('sa-ads-end').value,
    fee, paidStatus: status,
    showAdStrip: document.getElementById('sa-ads-chk-strip').checked,
    enablePreOrder: document.getElementById('sa-ads-chk-preorder').checked,
    isDummyDemo: false
  };
  adBillingLedger.unshift({ date: getLocalDateStr(), outletName: o.name, pkgName: o.adPlan.pkgName, fee, status });
  safeSetLocal('arekar_ad_billing_ledger', JSON.stringify(adBillingLedger));
  saveOutletRegistry(); closeModal('modal-sa-ads'); renderSaRateCard(); renderSuperAdminOutlets(); renderFeaturedAdsStrip();
  showToast('Ad / Pre-Order plan activated!', 'success');
};
window.disableSaOutletAd = function() {
  const o = outletRegistry.find(x => x.id === saAdsTargetOid); if (!o) return;
  o.adPlan = null;
  o.demoAdDismissed = true;
  saveOutletRegistry(); closeModal('modal-sa-ads'); renderSuperAdminOutlets(); renderFeaturedAdsStrip();
  showToast('Ad / Pre-Order disabled for this outlet.', 'info');
};
