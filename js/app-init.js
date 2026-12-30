// =========================================================================
// js/app-init.js (v2.8.3)
// Fixes: Hide header Rider Login button on Owner, Kitchen, Waiter, Rider
//        & Super Admin views automatically
// =========================================================================
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    openStaffLoginModal();
  }
});

function syncHeaderRiderButtonVisibility() {
  const riderBtn = document.getElementById('btn-header-rider-login');
  if (!riderBtn) return;
  const saDrawer = document.getElementById('super-admin-drawer');
  const saOpen = saDrawer && !saDrawer.classList.contains('hidden');
  const isPublicView = (currentRole === 'marketplace' || currentRole === 'customer') && !saOpen;
  riderBtn.classList.toggle('hidden', !isPublicView);
  riderBtn.classList.toggle('sm:inline-flex', isPublicView);
}

window.onload = function() {
  try {
    const dEl = document.getElementById('header-live-date');
    if (dEl) dEl.textContent = 'Date: ' + new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    ensureDemoAdsSeeded();
    loadOutletState(currentOutletId);
    switchRoleView(currentRole);
    syncHeaderRiderButtonVisibility();
    // Automatically hide Rider button whenever Super Admin drawer opens or view switches
    const saDrawer = document.getElementById('super-admin-drawer');
    if (saDrawer && typeof MutationObserver !== 'undefined') {
      new MutationObserver(syncHeaderRiderButtonVisibility).observe(saDrawer, { attributes: true, attributeFilter: ['class'] });
    }
    const origSwitchRole = window.switchRoleView;
    if (typeof origSwitchRole === 'function') {
      window.switchRoleView = function(role) {
        const res = origSwitchRole.apply(this, arguments);
        syncHeaderRiderButtonVisibility();
        return res;
      };
    }
    subscribeSystemRealtime();
    subscribeOutletRealtime(currentOutletId);
    subscribeGlobalRiderCollections();
    refreshMarketplaceCloudCache();
  } catch (err) {
    console.error('Bootstrap error:', err);
  }
};
