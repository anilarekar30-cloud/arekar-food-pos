// =========================================================================
// APPLICATION BOOTSTRAP, SHORTCUTS & CLOUD SUBSCRIPTIONS (v2.8.0)
// =========================================================================
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    openStaffLoginModal();
  }
});

window.onload = function() {
  try {
    const dEl = document.getElementById('header-live-date');
    if (dEl) dEl.textContent = 'Date: ' + new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    ensureDemoAdsSeeded();
    loadOutletState(currentOutletId);
    switchRoleView(currentRole);
    subscribeSystemRealtime();
    subscribeOutletRealtime(currentOutletId);
    subscribeGlobalRiderCollections();
    refreshMarketplaceCloudCache();
  } catch (err) {
    console.error('Bootstrap error:', err);
  }
};
