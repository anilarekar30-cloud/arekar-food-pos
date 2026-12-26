// =========================================================================
// CUSTOMER STOREFRONT, MENU, CART, GPS, UPI & 100% PREPAID DELIVERY
// =========================================================================
window.toggleCustomerMenuVisibility = function(hide) {
  isCustomerMenuHidden = Boolean(hide);
  document.getElementById('cust-menu-col')?.classList.toggle('hidden', isCustomerMenuHidden);
  document.getElementById('cust-show-menu-bar')?.classList.toggle('hidden', !isCustomerMenuHidden);
  const cartCol = document.getElementById('cust-cart-col');
  if (cartCol) {
    cartCol.classList.toggle('md:col-span-5', !isCustomerMenuHidden);
    cartCol.classList.toggle('md:col-span-12', isCustomerMenuHidden);
    cartCol.classList.toggle('max-w-2xl', isCustomerMenuHidden);
    cartCol.classList.toggle('mx-auto', isCustomerMenuHidden);
    cartCol.classList.toggle('w-full', isCustomerMenuHidden);
  }
  document.getElementById('btn-cart-hide-menu-inline')?.classList.toggle('hidden', isCustomerMenuHidden);
};

window.scrollToCustomerCart = function() {
  document.getElementById('cust-cart-col')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function renderCustomerStorefront(restoreProfile = true) {
  document.getElementById('cust-outlet-name').textContent = settings.name || 'Food Outlet';
  document.getElementById('cust-outlet-meta').textContent = `${settings.address || 'Dahanu'} • ${settings.phone || ''}`;
  const bannerEl = document.getElementById('cust-outlet-banner');
  if (bannerEl && settings.themeColor) bannerEl.style.borderBottom = `4px solid ${settings.themeColor}`;

  const timingsBar = document.getElementById('cust-outlet-timings-bar');
  if (timingsBar) {
    const html = buildTimingBadgeHtml(settings, false);
    timingsBar.innerHTML = html;
    timingsBar.classList.toggle('hidden', !html);
  }

  const gstB = document.getElementById('cust-gst-badge');
  if (gstB) { gstB.textContent = `GSTIN: ${settings.gstNo}`; gstB.classList.toggle('hidden', !settings.gstNo); }
  const fssaiB = document.getElementById('cust-fssai-badge');
  if (fssaiB) { fssaiB.textContent = `FSSAI: ${settings.fssaiNo}`; fssaiB.classList.toggle('hidden', !settings.fssaiNo); }

  const statusPill = document.getElementById('cust-store-status-pill');
  if (statusPill) {
    const sched = isOutletOpenNowBySchedule(settings);
    statusPill.textContent = sched.open ? '● OPEN FOR ORDERS' : `● ${sched.reason}`;
    statusPill.className = sched.open ? 'px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-extrabold' : 'px-2.5 py-0.5 rounded-full bg-red-500/25 text-red-200 text-[11px] font-extrabold';
  }

  updateCustomerBannerRatingPill();

  const dineInOk = isOutletDineInAllowed(currentOutletId);
  document.getElementById('mode-btn-DINEIN')?.classList.toggle('hidden', !dineInOk);
  document.getElementById('cust-mode-buttons-grid').className = dineInOk ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-2 gap-1.5';
  if (!dineInOk && currentOrderMode === 'DINEIN') currentOrderMode = 'PICKUP';

  const payMap = { UPI: settings.payUpi !== false, COD: settings.payCod !== false, PART: settings.payPart !== false };
  ['UPI', 'COD', 'PART'].forEach(m => document.getElementById(`pay-btn-${m}`)?.classList.toggle('hidden', !payMap[m]));
  try {
    if (!payMap[currentPaymentMethod]) setPaymentMethod(['UPI', 'COD', 'PART'].find(m => payMap[m]) || 'COD');
    else setPaymentMethod(currentPaymentMethod);
  } catch {}

  const tblBadge = document.getElementById('cust-table-badge');
  if (scannedTableParam && dineInOk && tblBadge) {
    tblBadge.textContent = scannedTableParam;
    tblBadge.classList.remove('hidden');
    if (!tableParamAlreadyAppliedForOutlet[currentOutletId]) {
      tableParamAlreadyAppliedForOutlet[currentOutletId] = true;
      currentOrderMode = 'DINEIN';
    }
  } else if (tblBadge) tblBadge.classList.add('hidden');

  document.getElementById('btn-cust-book-table')?.classList.toggle('hidden', !(dineInOk && isFeatureReleasedForOutlet(currentOutletId)));
  document.getElementById('cust-table-select').innerHTML = diningTables.map(t => `<option value="${escapeHtml(t.name)}" ${scannedTableParam === t.name ? 'selected' : ''}>🪑 ${escapeHtml(t.name)} (${escapeHtml(t.zone || 'Main Hall')} • ${t.seats} Seats)</option>`).join('');

  document.getElementById('cust-upi-id-label').textContent = cleanUpiId(settings.upiId) || 'arekarfood@upi';
  const mobRow = document.getElementById('cust-upi-mobile-row');
  const mobLbl = document.getElementById('cust-upi-mobile-label');
  if (mobRow && mobLbl) {
    const mob = String(settings.upiMobile || '').replace(/\D/g, '');
    mobLbl.textContent = mob;
    mobRow.classList.toggle('hidden', mob.length < 10);
  }

  const offerStrip = document.getElementById('cust-active-offers-strip');
  if (offerStrip) {
    if (schemes.length) {
      offerStrip.classList.remove('hidden');
      offerStrip.innerHTML = schemes.map(s => `<span class="px-3 py-1.5 rounded-2xl bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold shrink-0">🎁 ${escapeHtml(s.title)}${Number(s.minOrder || 0) > 0 ? ` (Min ₹${s.minOrder})` : ''}</span>`).join('');
    } else {
      offerStrip.classList.add('hidden');
    }
  }

  const annBanner = document.getElementById('cust-announcement-banner');
  const msg = String(settings.customerMessage || '').trim();
  if (msg) { annBanner.classList.remove('hidden'); annBanner.textContent = `📢 ${msg}`; }
  else annBanner.classList.add('hidden');

  if (restoreProfile) restoreCustomerProfileDraft();

  try { renderCustomerPreOrderEvents(); } catch (e) { console.warn('PO render:', e); }
  try { setVoiceLanguage(voiceLang); } catch {}
  renderCustomerMenu();
  try { setOrderMode(currentOrderMode); } catch {}
  try { renderCartItems(); } catch (e) { console.warn('Cart render:', e); }
  try { toggleCustomerMenuVisibility(isCustomerMenuHidden); } catch {}

  if (!preOrderAutoOpened && preOrderParam && preOrderEvents.some(e => e.id === preOrderParam && e.active !== false)) {
    preOrderAutoOpened = true;
    openPreOrderCheckoutModal(preOrderParam);
  }
}

function buildMenuCardActionHtml(item) {
  const dishId = String(item.id ?? '');
  const isUnavail = item.enabled === false || item.available === false;
  if (isUnavail) {
    const lbl = item.enabled === false ? 'CURRENTLY UNAVAILABLE' : 'SOLD OUT TODAY';
    return `<button type="button" disabled class="w-full py-2.5 rounded-2xl bg-stone-200 text-stone-500 text-xs font-extrabold cursor-not-allowed">${lbl}</button>`;
  }
  const inCart = Array.isArray(cart) ? cart.find(c => c && String(c.id ?? '') === dishId) : null;
  if (inCart) {
    return `<div class="flex items-center justify-between gap-2 bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-1">
      <button type="button" onclick="decrementCartByDishId('${escapeJsSingle(dishId)}')" class="w-9 h-8 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-black text-base hover:bg-emerald-100">−</button>
      <span class="text-xs font-black text-emerald-900">✓ ${inCart.qty} In Cart</span>
      <button type="button" onclick="addToCart('${escapeJsSingle(dishId)}')" class="w-9 h-8 rounded-xl bg-emerald-600 text-white font-black text-base hover:bg-emerald-700">+</button>
    </div>`;
  }
  return `<button type="button" onclick="addToCart('${escapeJsSingle(dishId)}')" class="w-full py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-extrabold transition">+ Add to Cart</button>`;
}

function updateSingleMenuCardUI(dishId) {
  const escId = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(dishId)) : String(dishId).replace(/"/g, '\\"');
  const card = document.querySelector(`[data-card-dish-id="${escId}"]`);
  const item = menu.find(m => m && String(m.id ?? '') === String(dishId));
  if (!card || !item) return;
  const inCart = cart.find(c => String(c.id ?? '') === String(dishId));
  const badge = card.querySelector('.card-added-badge');
  const wrap = card.querySelector('.card-action-wrap');
  if (badge) {
    badge.classList.toggle('hidden', !inCart);
    if (inCart) badge.textContent = `✓ Cart मध्ये (${inCart.qty})`;
  }
  if (wrap) wrap.innerHTML = buildMenuCardActionHtml(item);
  card.classList.toggle('ring-2', Boolean(inCart));
  card.classList.toggle('ring-emerald-500', Boolean(inCart));
}

window.resetCustomerMenuFilters = function() {
  selectedCategory = 'ALL';
  const searchEl = document.getElementById('cust-menu-search');
  if (searchEl) searchEl.value = '';
  renderCustomerMenu();
};

window.renderCustomerMenu = function() {
  const gridEl = document.getElementById('cust-menu-grid');
  const pillsEl = document.getElementById('cust-category-pills');
  if (!gridEl) return;
  try {
    const validMenu = Array.isArray(menu) ? menu.filter(m => m && typeof m === 'object') : [];
    const q = String(document.getElementById('cust-menu-search')?.value || '').trim().toLowerCase();
    const cats = ['ALL', ...new Set(validMenu.map(m => String(m.category || 'Main Course Meals')))];
    if (selectedCategory !== 'ALL' && !cats.includes(selectedCategory)) selectedCategory = 'ALL';
    if (pillsEl) {
      pillsEl.innerHTML = cats.map(c => `<button type="button" onclick="selectedCategory='${escapeJsSingle(c)}';renderCustomerMenu()" class="px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 ${selectedCategory === c ? 'bg-orange-600 text-white' : 'bg-stone-100 text-stone-700'}">${c === 'ALL' ? `All Items (${validMenu.length})` : escapeHtml(c)}</button>`).join('');
    }
    const filtered = validMenu.filter(m => {
      const catStr = String(m.category || 'Main Course Meals');
      const hay = `${String(m.name || '')} ${String(m.marathi || '')} ${catStr}`.toLowerCase();
      return (selectedCategory === 'ALL' || catStr === selectedCategory) && (!q || hay.includes(q));
    });
    if (!filtered.length) {
      gridEl.innerHTML = validMenu.length > 0
        ? `<div class="col-span-full soft-card rounded-3xl p-8 text-center text-xs text-stone-600 space-y-3"><p class="font-bold">सध्याच्या फिल्टर/सर्चमध्ये कोणतेही पदार्थ सापडले नाहीत.</p><button type="button" onclick="resetCustomerMenuFilters()" class="px-4 py-2 rounded-xl bg-orange-600 text-white font-extrabold">↺ Show All Items (${validMenu.length})</button></div>`
        : `<p class="col-span-full soft-card rounded-3xl p-8 text-center text-xs text-stone-500">या आउटलेटमध्ये सध्या कोणतेही पदार्थ जोडलेले नाहीत (किंवा Cloud वरून सिंक होत आहेत).</p>`;
      return;
    }
    gridEl.innerHTML = filtered.map(item => {
      const dishId = String(item.id ?? '');
      const dishName = String(item.name ?? 'Dish');
      const dishMarathi = String(item.marathi ?? '');
      const dishCat = String(item.category ?? '');
      const dishDiet = String(item.diet || 'VEG').toUpperCase();
      const isUnavail = item.enabled === false || item.available === false;
      const statusLbl = item.enabled === false ? 'CURRENTLY UNAVAILABLE' : 'SOLD OUT TODAY';
      const img = resolveDisplayDishImage(item);
      const showMarathi = dishMarathi.trim() && dishMarathi.trim().toLowerCase() !== dishName.trim().toLowerCase();
      const inCart = Array.isArray(cart) ? cart.find(c => c && String(c.id ?? '') === dishId) : null;
      const offerBadge = !isUnavail ? getDishOfferBadge(item, schemes) : null;
      return `
        <div data-card-dish-id="${escapeHtml(dishId)}" class="soft-card rounded-3xl overflow-hidden flex flex-col justify-between transition ${isUnavail ? 'opacity-55 grayscale' : (inCart ? 'ring-2 ring-emerald-500 border-emerald-400' : 'hover:border-orange-400')}">
          <div>
            <div class="relative w-full h-36 lg:h-40 bg-white p-1.5 border-b border-stone-100">
              <img src="${escapeHtml(img)}" alt="" data-dish-name="${escapeHtml(dishName)}" data-dish-diet="${escapeHtml(dishDiet)}" onerror="handleDishImgError(this)" class="w-full h-full object-contain" />
              <div class="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                <span class="px-2 py-0.5 rounded-full bg-white/95 border text-[10px] font-black ${dishDiet === 'NONVEG' ? 'text-red-700 border-red-200' : 'text-emerald-700 border-emerald-200'}">${dishDiet === 'NONVEG' ? '🔴 NON-VEG' : '🟢 VEG'}</span>
                <span class="card-added-badge ${inCart && !isUnavail ? '' : 'hidden'} px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow-sm">✓ Cart मध्ये (${inCart ? inCart.qty : 0})</span>
              </div>
              ${offerBadge && !inCart ? `<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg ${offerBadge.cls} text-[9px] font-black shadow">${escapeHtml(offerBadge.text)}</span>` : ''}
              ${isUnavail ? `<div class="absolute inset-0 bg-stone-900/45 flex items-center justify-center"><span class="px-2.5 py-1 rounded-xl bg-stone-950 text-amber-300 text-[10px] font-black">${statusLbl}</span></div>` : ''}
            </div>
            <div class="p-3 space-y-1">
              <div class="flex items-start justify-between gap-2">
                <h4 class="font-black text-sm text-stone-900 leading-snug">${escapeHtml(dishName)}</h4>
                <span class="font-black text-sm text-orange-600 shrink-0 tabular-nums">₹${Number(item.price || 0)}</span>
              </div>
              ${showMarathi ? `<p class="text-xs font-bold text-stone-600">${escapeHtml(dishMarathi)}</p>` : ''}
              <p class="text-[10px] text-stone-400 font-semibold">${escapeHtml(dishCat)} • Packing: ₹${Number(item.packing || 0)}</p>
            </div>
          </div>
          <div class="card-action-wrap px-3 pb-3">${buildMenuCardActionHtml(item)}</div>
        </div>`;
    }).join('');
  } catch (err) {
    console.error('renderCustomerMenu error:', err);
    gridEl.innerHTML = `<div class="col-span-full rounded-2xl bg-red-50 border border-red-300 p-4 text-xs font-bold text-red-800">⚠️ Menu लोड करताना त्रुटी: ${escapeHtml(err.message || err)}</div>`;
  }
};

window.addToCart = function(dishId, silent = false) {
  const dish = menu.find(d => d && String(d.id) === String(dishId));
  if (!dish || dish.enabled === false || dish.available === false) return;
  const ex = cart.find(c => String(c.id) === String(dishId));
  if (ex) ex.qty += 1;
  else cart.push({ id: dish.id, name: dish.name, price: Number(dish.price || 0), packing: Number(dish.packing || 0), gstPct: Number(dish.gstPct ?? getDefaultGstPct()), qty: 1 });
  persistCurrentCartDraft();
  renderCartItems();
  updateSingleMenuCardUI(dishId);
  if (!silent) showToast(`✓ ${dish.name} Cart मध्ये जोडले!`, 'success');
};

window.decrementCartByDishId = function(dishId) {
  const idx = cart.findIndex(c => String(c.id) === String(dishId));
  if (idx === -1) return;
  cart[idx].qty -= 1;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  persistCurrentCartDraft();
  renderCartItems();
  updateSingleMenuCardUI(dishId);
};

window.updateCartQty = function(idx, delta) {
  if (!cart[idx]) return;
  const dishId = cart[idx].id;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  persistCurrentCartDraft();
  renderCartItems();
  updateSingleMenuCardUI(dishId);
};

function renderCartItems() {
  const totalQty = cart.reduce((s, i) => s + Number(i?.qty || 0), 0);
  document.getElementById('cart-item-count').textContent = `${totalQty} Items`;
  document.getElementById('cart-items-list').innerHTML = cart.length ? cart.map((item, idx) => `
    <div class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-stone-50 border border-stone-200 text-xs">
      <div class="min-w-0 flex-1">
        <p class="font-extrabold text-stone-900 truncate">${escapeHtml(item.name)}</p>
        <p class="text-[11px] text-stone-500">₹${item.price} × ${item.qty} = <strong>₹${item.price * item.qty}</strong></p>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="updateCartQty(${idx}, -1)" class="w-7 h-7 rounded-xl bg-white border border-stone-300 font-black">−</button>
        <span class="w-5 text-center font-black">${item.qty}</span>
        <button type="button" onclick="updateCartQty(${idx}, 1)" class="w-7 h-7 rounded-xl bg-orange-600 text-white font-black">+</button>
      </div>
    </div>`).join('') : `<p class="text-xs text-stone-400 text-center py-4">Your cart is empty. Tap "+ Add to Cart" on any dish.</p>`;

  loadSavedCartsMap();
  const otherEntries = Object.entries(savedCartsMap).filter(([oid]) => oid !== currentOutletId);
  const otherBanner = document.getElementById('cart-other-outlets-banner');
  if (otherBanner) {
    if (otherEntries.length) {
      otherBanner.classList.remove('hidden');
      document.getElementById('cart-other-outlets-text').textContent = `🛍️ इतर ${otherEntries.length} आउटलेटचे कार्ट सेव्ह आहे.`;
    } else otherBanner.classList.add('hidden');
  }

  recalculateCartTotals();
}

window.setOrderMode = function(mode) {
  currentOrderMode = mode;
  ['PICKUP', 'DELIVERY', 'DINEIN'].forEach(m => {
    const btn = document.getElementById(`mode-btn-${m}`);
    if (btn) btn.className = m === mode
      ? 'py-2 px-1.5 rounded-xl border-2 border-orange-600 bg-orange-50 text-orange-900 text-[11px] font-extrabold'
      : 'py-2 px-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-[11px] font-extrabold';
  });
  document.getElementById('own-container-box')?.classList.toggle('hidden', settings.allowOwnContainer === false || mode !== 'PICKUP');
  document.getElementById('delivery-address-box')?.classList.toggle('hidden', mode !== 'DELIVERY');
  document.getElementById('dinein-table-box')?.classList.toggle('hidden', mode !== 'DINEIN');
  document.getElementById('cust-dinein-optional-note')?.classList.toggle('hidden', mode !== 'DINEIN' || settings.requireDineInDetails === true);

  // v2.8: Home Delivery is 100% Online Prepaid UPI (COD & PART hidden)
  const isDelivery = mode === 'DELIVERY';
  document.getElementById('pay-prepaid-del-note')?.classList.toggle('hidden', !isDelivery);
  const payGrid = document.getElementById('cust-pay-buttons-grid');
  if (isDelivery) {
    document.getElementById('pay-btn-COD')?.classList.add('hidden');
    document.getElementById('pay-btn-PART')?.classList.add('hidden');
    document.getElementById('pay-btn-UPI')?.classList.remove('hidden');
    if (payGrid) payGrid.className = 'grid grid-cols-1 gap-1.5';
    setPaymentMethod('UPI');
  } else {
    document.getElementById('pay-btn-UPI')?.classList.toggle('hidden', settings.payUpi === false);
    document.getElementById('pay-btn-COD')?.classList.toggle('hidden', settings.payCod === false);
    document.getElementById('pay-btn-PART')?.classList.toggle('hidden', settings.payPart === false);
    if (payGrid) payGrid.className = 'grid grid-cols-3 gap-1.5';
    if ((currentPaymentMethod === 'COD' && settings.payCod === false) || (currentPaymentMethod === 'PART' && settings.payPart === false)) {
      setPaymentMethod(settings.payUpi !== false ? 'UPI' : (settings.payCod !== false ? 'COD' : 'PART'));
    }
  }
  recalculateCartTotals();
};

window.setPaymentMethod = function(method) {
  currentPaymentMethod = method;
  ['UPI', 'COD', 'PART'].forEach(m => {
    const btn = document.getElementById(`pay-btn-${m}`);
    if (btn) btn.className = m === method
      ? 'py-2 px-1.5 rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-900 text-[10px] font-extrabold'
      : 'py-2 px-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-[10px] font-extrabold';
  });
  document.getElementById('upi-utr-box')?.classList.toggle('hidden', method === 'COD');
  document.getElementById('pay-cod-note')?.classList.toggle('hidden', method !== 'COD');
  recalculateCartTotals();
};

window.detectCustomerDeliveryGps = function() {
  if (!navigator.geolocation) {
    return showToast('या ब्राउझरमध्ये GPS सुविधा उपलब्ध नाही.', 'error');
  }
  showToast('📍 तुमचे GPS लोकेशन शोधत आहे...', 'info');

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const link = `https://maps.google.com/?q=${lat},${lng}`;
      applyCustomerGpsLinkUI(link);
      saveCustomerProfileDraft();
      showToast('✅ GPS लिंक पत्त्याखाली जोडली आहे (Address सुरक्षित राहिला)!', 'success');
    },
    err => {
      // Android / iOS साठी नेमकी चूक ओळखून मार्गदर्शन Popup दाखवा
      let title = '📍 GPS बंद आहे किंवा परवानगी नाही';
      let stepsHtml = '';

      if (err && err.code === 1) {
        // PERMISSION_DENIED
        title = '🔒 Location Permission ब्लॉक आहे';
        stepsHtml = `
          <ol class="list-decimal list-inside space-y-1 text-stone-700 font-medium text-left">
            <li>वरच्या Address बारमधील <strong>🔒 Lock / Site Settings</strong> आयकॉनवर क्लिक करा.</li>
            <li><strong>Permissions → Location → Allow</strong> निवडा.</li>
            <li>खालील <strong>"🔄 पुन्हा GPS तपासा"</strong> बटण दाबा.</li>
          </ol>`;
      } else if (err && err.code === 2) {
        // POSITION_UNAVAILABLE (Device GPS OFF)
        title = '📡 मोबाईलचे GPS बंद आहे';
        stepsHtml = `
          <ol class="list-decimal list-inside space-y-1 text-stone-700 font-medium text-left">
            <li>मोबाईलचा वरचा <strong>Notification Panel</strong> खाली ओढा.</li>
            <li><strong>Location / GPS</strong> आयकॉनवर टॅप करून तो <strong>ON</strong> करा.</li>
            <li>परत येऊन खालील <strong>"🔄 पुन्हा GPS तपासा"</strong> बटण दाबा.</li>
          </ol>`;
      } else {
        // TIMEOUT किंवा इतर त्रुटी
        title = '⏳ GPS सिग्नल मिळाला नाही';
        stepsHtml = `<p class="text-stone-700 font-medium text-left">कृपया मोबाईलचे GPS ON असल्याची खात्री करा आणि पुन्हा प्रयत्न करा (किंवा फक्त पूर्ण पत्ता टाकून ऑर्डर करा).</p>`;
      }

      openGpsEnableGuideModal(title, stepsHtml);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
};

function openGpsEnableGuideModal(title, bodyHtml) {
  let modal = document.getElementById('modal-gps-guide');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modal-gps-guide';
    modal.className = 'hidden fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 no-print';
    modal.innerHTML = `
      <div class="bg-white rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl text-xs">
        <div class="flex items-center justify-between">
          <h3 id="gps-guide-title" class="font-black text-base text-stone-900"></h3>
          <button type="button" onclick="closeModal('modal-gps-guide')" class="w-8 h-8 rounded-full bg-stone-100 font-bold">✕</button>
        </div>
        <div id="gps-guide-body" class="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-2"></div>
        <div class="flex gap-2">
          <button type="button" onclick="closeModal('modal-gps-guide')" class="flex-1 py-2.5 rounded-xl bg-stone-100 text-stone-800 font-extrabold">नंतर / पत्ता टाकतो</button>
          <button type="button" onclick="closeModal('modal-gps-guide');detectCustomerDeliveryGps()" class="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold">🔄 पुन्हा GPS तपासा</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('gps-guide-title').textContent = title;
  document.getElementById('gps-guide-body').innerHTML = bodyHtml;
  modal.classList.remove('hidden');
}

function getCartTotals() {
  const subtotal = cart.reduce((s, i) => s + (Number(i.price) * Number(i.qty)), 0);
  let discount = 0, appliedScheme = null, freeDeliveryScheme = false, comboHint = '';

  if (subtotal > 0 && schemes.length) {
    let bestDisc = 0, bestSch = null, bestFreeDel = false;
    schemes.forEach(s => {
      if (subtotal < Number(s.minOrder || 0)) return;
      if (s.type === 'ITEM_COMBO') {
        const buyC = cart.find(c => String(c.id) === String(s.buyItemId));
        const tgtC = cart.find(c => String(c.id) === String(s.targetItemId));
        if (buyC && tgtC) {
          const sets = String(s.buyItemId) === String(s.targetItemId)
            ? Math.floor(buyC.qty / 2)
            : Math.min(buyC.qty, tgtC.qty);
          if (sets > 0) {
            const perItemDisc = s.comboDiscType === 'PERCENT'
              ? Math.round((tgtC.price * Number(s.comboDiscVal || 0)) / 100)
              : Math.min(tgtC.price, Number(s.comboDiscVal || 0));
            const d = perItemDisc * sets;
            if (d > bestDisc) { bestDisc = d; bestSch = s; }
          }
        } else if (buyC && !tgtC && !comboHint) {
          comboHint = `💡 ऑफर: "${s.targetItemName || '2nd Item'}" जोडा आणि ${s.comboDiscType === 'PERCENT' ? s.comboDiscVal + '%' : '₹' + s.comboDiscVal} Off मिळवा!`;
        }
      } else if (s.type === 'PERCENT') {
        const d = Math.round((subtotal * Number(s.value || 0)) / 100);
        if (d > bestDisc) { bestDisc = d; bestSch = s; }
      } else if (s.type === 'FLAT_OFF') {
        const d = Math.min(subtotal, Number(s.value || 0));
        if (d > bestDisc) { bestDisc = d; bestSch = s; }
      } else if (s.type === 'FREE_DELIVERY') {
        bestFreeDel = true;
        if (!bestSch) bestSch = s;
      } else if (!bestSch) {
        bestSch = s;
      }
    });
    discount = bestDisc;
    appliedScheme = bestSch;
    freeDeliveryScheme = bestFreeDel;
  }

  let depositCredit = 0, matchedBookingId = '';
  if (currentOrderMode === 'DINEIN' && isFeatureReleasedForOutlet(currentOutletId)) {
    const custPhone = normalizePhone10(document.getElementById('cust-phone')?.value || '');
    const selTable = String(document.getElementById('cust-table-select')?.value || '').trim();
    const today = getLocalDateStr();
    const paidBk = custPhone.length === 10
      ? tableBookings.find(b => {
          const bPhone = normalizePhone10(b.phone || '');
          const bDate = String(b.dateTime || b.date || '').slice(0, 10);
          return b.depositStatus === 'PAID'
            && (b.status === 'CONFIRMED' || b.status === 'ARRIVED')
            && (!bDate || bDate >= today)
            && bPhone === custPhone
            && (!selTable || !b.tableName || b.tableName === selTable);
        })
      : null;
    if (paidBk && Number(paidBk.depositAmount || 0) > 0) {
      depositCredit = Math.min(Math.max(0, subtotal - discount), Number(paidBk.depositAmount));
      matchedBookingId = paidBk.id;
    }
  }

  const ownContainer = Boolean(document.getElementById('chk-own-container')?.checked) && currentOrderMode === 'PICKUP';
  const packing = (currentOrderMode === 'DINEIN' || ownContainer) ? 0 : cart.reduce((s, i) => s + (Number(i.packing || 0) * Number(i.qty)), 0);
  const delivery = (currentOrderMode === 'DELIVERY' && subtotal > 0 && !freeDeliveryScheme && subtotal < Number(settings.freeDeliveryAbove || 500)) ? Number(settings.defaultDeliveryFee || 40) : 0;
  const grand = Math.max(0, subtotal - discount - depositCredit) + packing + delivery;
  const partPct = Math.min(90, Math.max(10, Number(settings.partPayPercent ?? 50)));
  const onlinePayNow = currentOrderMode === 'DELIVERY' ? grand : (currentPaymentMethod === 'PART' ? Math.round((grand * partPct) / 100) : (currentPaymentMethod === 'UPI' ? grand : 0));
  const balanceDue = Math.max(0, grand - onlinePayNow);
  return { subtotal, discount, appliedScheme, comboHint, depositCredit, matchedBookingId, packing, delivery, grand, partPct, onlinePayNow, balanceDue, ownContainer };
}

function syncUpiPayButtonsUI(context, payableAmt) {
  const isMerchant = settings.upiAccountType === 'MERCHANT';
  const upi = cleanUpiId(settings.upiId) || 'arekarfood@upi';
  const uri = buildUpiPayUri(upi, settings.name, payableAmt, '', isMerchant ? 'MERCHANT' : 'PERSONAL', !isMerchant);
  const mob = String(settings.upiMobile || '').replace(/\D/g, '');
  if (context === 'CART') {
    const pill = document.getElementById('cust-upi-type-pill');
    if (pill) pill.textContent = isMerchant ? 'MERCHANT' : 'PERSONAL';
    document.getElementById('btn-cust-pay-action')?.classList.toggle('hidden', isMerchant);
    const dl = document.getElementById('cust-upi-deeplink');
    if (dl) { dl.href = uri; dl.classList.toggle('hidden', !isMerchant); }
    const qrBtn = document.getElementById('btn-cust-show-qr');
    if (qrBtn) {
      qrBtn.textContent = settings.merchantQrUrl
        ? (isMerchant ? '📷 Show Official QR' : '📷 Show Personal QR')
        : '📷 Show QR';
    }
    const mobRow = document.getElementById('cust-upi-mobile-row');
    const mobLbl = document.getElementById('cust-upi-mobile-label');
    if (mobRow && mobLbl) { mobLbl.textContent = mob; mobRow.classList.toggle('hidden', mob.length < 10); }
  } else if (context === 'PREORDER') {
    document.getElementById('po-pay-copy-btn')?.classList.toggle('hidden', isMerchant);
    const dl = document.getElementById('po-pay-deeplink');
    if (dl) { dl.href = uri; dl.classList.toggle('hidden', !isMerchant); }
    const mobRow = document.getElementById('po-upi-mobile-row');
    const mobLbl = document.getElementById('po-upi-mobile-lbl');
    if (mobRow && mobLbl) { mobLbl.textContent = mob; mobRow.classList.toggle('hidden', mob.length < 10); }
  } else if (context === 'DEPOSIT') {
    document.getElementById('book-pay-copy-btn')?.classList.toggle('hidden', isMerchant);
    const dl = document.getElementById('book-upi-pay-link');
    if (dl) { dl.href = uri; dl.classList.toggle('hidden', !isMerchant); }
    const mobRow = document.getElementById('book-upi-mobile-row');
    const mobLbl = document.getElementById('book-upi-mobile-lbl');
    if (mobRow && mobLbl) { mobLbl.textContent = mob; mobRow.classList.toggle('hidden', mob.length < 10); }
  }
}

window.recalculateCartTotals = function() {
  const t = getCartTotals();
  document.getElementById('bill-subtotal').textContent = `₹${t.subtotal}`;
  const hintEl = document.getElementById('cart-combo-hint');
  if (hintEl) { hintEl.textContent = t.comboHint; hintEl.classList.toggle('hidden', !t.comboHint); }
  const discRow = document.getElementById('bill-discount-row');
  if (discRow) {
    if (t.depositCredit > 0) {
      discRow.classList.remove('hidden');
      document.getElementById('bill-discount-label').textContent = `🪑 Deposit Credit${t.appliedScheme ? ' + Offer' : ''}`;
      document.getElementById('bill-discount').textContent = `-₹${t.discount + t.depositCredit}`;
    } else if (t.appliedScheme) {
      discRow.classList.remove('hidden');
      document.getElementById('bill-discount-label').textContent = `🎁 ${t.appliedScheme.title}`;
      document.getElementById('bill-discount').textContent = t.discount > 0 ? `-₹${t.discount}` : (t.appliedScheme.type === 'FREE_DELIVERY' ? 'FREE DEL' : `FREE`);
    } else discRow.classList.add('hidden');
  }
  document.getElementById('bill-packing').textContent = `₹${t.packing}`;
  document.getElementById('bill-delivery').textContent = `₹${t.delivery}`;
  document.getElementById('bill-grand-total').textContent = `₹${t.grand}`;

  const partBox = document.getElementById('part-pay-breakdown');
  if (partBox) {
    partBox.classList.toggle('hidden', currentPaymentMethod !== 'PART');
    document.getElementById('part-pay-pct-lbl').textContent = String(t.partPct);
    document.getElementById('part-pay-now-amt').textContent = `₹${t.onlinePayNow}`;
    document.getElementById('part-pay-bal-amt').textContent = `₹${t.balanceDue}`;
  }

  const totalQty = cart.reduce((s, i) => s + Number(i?.qty || 0), 0);
  const mobBar = document.getElementById('mobile-floating-cart-bar');
  if (mobBar) {
    mobBar.classList.toggle('hidden', totalQty === 0 || currentRole !== 'customer');
    document.getElementById('mobile-cart-bar-summary').textContent = `🛒 ${totalQty} Item${totalQty > 1 ? 's' : ''} • ₹${t.grand}`;
  }

  syncUpiPayButtonsUI('CART', t.onlinePayNow);
};

function getPayableAmountByContext(ctx) {
  if (ctx === 'CART') return getCartTotals().onlinePayNow;
  if (ctx === 'DEPOSIT') return Number(settings.tableDepositAmount ?? 200);
  if (ctx === 'PREORDER') {
    const ev = preOrderEvents.find(e => e.id === activePreOrderCheckoutEventId);
    if (!ev) return 0;
    const price = Number(document.getElementById('po-co-variant')?.value?.split('|')[1] || 0);
    const total = price * preOrderCheckoutQty;
    if (ev.payRule === 'PART') return Math.round((total * Number(settings.partPayPercent ?? 50)) / 100);
    return total;
  }
  return 0;
}

window.handleSmartUpiPayClick = function(ctx = 'CART') {
  activePersonalUpiContext = ctx;
  const upi = cleanUpiId(settings.upiId) || 'arekarfood@upi';
  const amt = getPayableAmountByContext(ctx);
  const mob = String(settings.upiMobile || '').replace(/\D/g, '');
  copyTextValue(upi, `UPI ID "${upi}" कॉपी झाला आहे!`);
  document.getElementById('p-upi-guide-id').textContent = upi;
  document.getElementById('p-upi-guide-amt').textContent = `₹${Number(amt || 0).toFixed(2)}`;
  const mobWrap = document.getElementById('p-upi-guide-mobile-wrap');
  const mobEl = document.getElementById('p-upi-guide-mobile');
  if (mobWrap && mobEl) {
    mobEl.textContent = mob;
    mobWrap.classList.toggle('hidden', mob.length < 10);
  }
  document.getElementById('p-upi-guide-2000-warn')?.classList.toggle('hidden', Number(amt || 0) <= 2000);
  document.getElementById('modal-personal-upi-guide')?.classList.remove('hidden');
};

window.confirmPersonalUpiGuideOk = function() {
  closeModal('modal-personal-upi-guide');
  const targetId = activePersonalUpiContext === 'PREORDER' ? 'po-co-utr' : (activePersonalUpiContext === 'DEPOSIT' ? 'book-utr-input' : 'cust-utr-input');
  document.getElementById(targetId)?.focus();
};

function renderPaymentQrModalContent() {
  const ctx = activeQrContext || 'CART';
  const upi = cleanUpiId(settings.upiId) || 'arekarfood@upi';
  const amt = Number(getPayableAmountByContext(ctx) || 0);
  const isMerchant = settings.upiAccountType === 'MERCHANT';
  const hasUploadedQr = Boolean(settings.merchantQrUrl);
  const mob = String(settings.upiMobile || '').replace(/\D/g, '');

  const showAutoFillToggle = !hasUploadedQr && amt > 0;
  const useAutoFill = showAutoFillToggle && Boolean(qrAutoFillAmount);

  const autoFillWrap = document.getElementById('pay-qr-autofill-wrap');
  const autoFillChk = document.getElementById('pay-qr-autofill-chk');
  const personalAmNote = document.getElementById('pay-qr-personal-am-note');
  if (autoFillWrap) autoFillWrap.classList.toggle('hidden', !showAutoFillToggle);
  if (autoFillChk) autoFillChk.checked = Boolean(qrAutoFillAmount);
  if (personalAmNote) personalAmNote.classList.toggle('hidden', !useAutoFill || isMerchant);

  const uri = buildUpiPayUri(
    upi, settings.name, amt, '', isMerchant ? 'MERCHANT' : 'PERSONAL', !useAutoFill, useAutoFill
  );

  document.getElementById('pay-qr-modal-amt').textContent = `₹${amt.toFixed(2)}`;
  document.getElementById('pay-qr-modal-upi').textContent = upi;
  if (hasUploadedQr && isMerchant) {
    document.getElementById('pay-qr-modal-title').textContent = '🏢 Official Merchant QR';
    document.getElementById('pay-qr-modal-subtitle').textContent = 'बँक-व्हेरिफाईड Merchant QR (रक्कम वरीलप्रमाणे भरा)';
  } else if (hasUploadedQr) {
    document.getElementById('pay-qr-modal-title').textContent = '👤 Personal UPI QR Photo';
    document.getElementById('pay-qr-modal-subtitle').textContent = 'ओनरचा खरा GPay / PhonePe QR (रक्कम वरीलप्रमाणे भरा)';
  } else if (useAutoFill) {
    document.getElementById('pay-qr-modal-title').textContent = isMerchant ? '📷 Auto-Fill Merchant QR' : '📷 Auto-Fill Scan & Pay QR';
    document.getElementById('pay-qr-modal-subtitle').textContent = `स्कॅन करताच ₹${amt.toFixed(2)} अ‍ॅपमध्ये आपोआप भरेल`;
  } else {
    document.getElementById('pay-qr-modal-title').textContent = isMerchant ? '📷 Static Merchant QR' : '📷 Static Scan & Pay QR';
    document.getElementById('pay-qr-modal-subtitle').textContent = 'साधा सुरक्षित Static QR (रक्कम स्वतः टाका)';
  }

  const qrImgEl = document.getElementById('pay-qr-modal-img');
  if (qrImgEl) {
    qrImgEl.onerror = function() {
      this.onerror = null;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280"><rect width="280" height="280" fill="#fef3c7" rx="16"/><text x="140" y="115" font-family="Arial" font-size="18" font-weight="800" fill="#92400e" text-anchor="middle">QR Load Error</text><text x="140" y="145" font-family="Arial" font-size="13" font-weight="600" fill="#78350f" text-anchor="middle">कृपया खालील UPI ID</text><text x="140" y="168" font-family="Arial" font-size="13" font-weight="600" fill="#78350f" text-anchor="middle">Copy करून पेमेंट करा</text></svg>`;
      this.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    };
    qrImgEl.src = hasUploadedQr
      ? settings.merchantQrUrl
      : `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(uri)}`;
  }

  const qrMobWrap = document.getElementById('pay-qr-modal-mobile-wrap');
  const qrMobEl = document.getElementById('pay-qr-modal-mobile');
  if (qrMobWrap && qrMobEl) {
    qrMobEl.textContent = mob;
    qrMobWrap.classList.toggle('hidden', mob.length < 10);
  }
  document.getElementById('pay-qr-2000-warning')?.classList.toggle('hidden', amt <= 2000);
}

window.togglePaymentQrAutoFill = function(enabled) {
  qrAutoFillAmount = Boolean(enabled);
  renderPaymentQrModalContent();
  showToast(qrAutoFillAmount ? 'Auto-Fill ₹ चालू — QR मध्ये रक्कम आपोआप भरेल.' : 'Static QR चालू — अ‍ॅपमध्ये रक्कम स्वतः टाका.', 'info');
};

window.openPaymentQrModal = function(ctx = 'CART') {
  activeQrContext = ctx;
  renderPaymentQrModalContent();
  document.getElementById('modal-payment-qr')?.classList.remove('hidden');
};

window.donePaymentQrFocusUtr = function() {
  closeModal('modal-payment-qr');
  const targetId = activeQrContext === 'PREORDER' ? 'po-co-utr' : (activeQrContext === 'DEPOSIT' ? 'book-utr-input' : 'cust-utr-input');
  document.getElementById(targetId)?.focus();
};

function calcOrderGstBreakdown(itemsList = []) {
  let totalGst = 0;
  (itemsList || []).forEach(i => {
    const line = Number(i.price || 0) * Number(i.qty || 1);
    const pct = Number(i.gstPct ?? getDefaultGstPct());
    if (pct > 0) totalGst += line - (line / (1 + pct / 100));
  });
  return Number(totalGst.toFixed(2));
}

window.submitCustomerOrder = async function() {
  const sched = isOutletOpenNowBySchedule(settings);
  if (!sched.open) return showToast(`Sorry, this outlet is currently closed (${sched.reason}).`, 'error');
  if (!cart.length) return showToast('Please add at least one dish to your cart.', 'error');

  if (currentOrderMode === 'DELIVERY') {
    currentPaymentMethod = 'UPI'; // Hard enforce 100% Online Prepaid Home Delivery
  }
  if (currentPaymentMethod !== 'COD' && !isValidUpiId(settings.upiId)) {
    return showToast('या आउटलेटचा UPI ID वैध नाही. कृपया आउटलेटशी संपर्क साधा.', 'error');
  }

  const rawName = String(document.getElementById('cust-name')?.value || '').trim();
  const rawPhone = normalizePhone10(document.getElementById('cust-phone')?.value || '');
  const address = String(document.getElementById('cust-delivery-address')?.value || '').trim();
  const tableName = currentOrderMode === 'DINEIN' ? (document.getElementById('cust-table-select')?.value || 'Table 1') : '';
  const utrRaw = String(document.getElementById('cust-utr-input')?.value || '').trim();

  const requireDetails = currentOrderMode !== 'DINEIN' || settings.requireDineInDetails === true;
  if (requireDetails && (!rawName || rawPhone.length !== 10)) {
    return showToast('कृपया तुमचे पूर्ण नाव आणि वैध 10-अंकी मोबाईल नंबर टाका.', 'error');
  }
  const customerName = rawName || (currentOrderMode === 'DINEIN' ? `${tableName} Guest` : 'Guest');
  const customerPhone = rawPhone || '';

  if (currentOrderMode === 'DELIVERY' && !address && !customerGpsUrl) {
    return showToast('कृपया डिलिव्हरी पत्ता टाका किंवा GPS लोकेशन निवडा.', 'error');
  }

  let validatedUtr = 'CASH';
  if (currentPaymentMethod !== 'COD') {
    const chk = validateUpiUtr(utrRaw, orders, tableBookings);
    if (!chk.ok) return showToast(chk.msg, 'error');
    validatedUtr = chk.utr;
  }

  const totals = getCartTotals();
  if (totals.matchedBookingId) {
    const bk = tableBookings.find(b => b.id === totals.matchedBookingId);
    if (bk) bk.depositStatus = 'ADJUSTED_IN_BILL';
  }

  const itemsClone = JSON.parse(JSON.stringify(cart));
  const newId = 'ORD-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.floor(100 + Math.random() * 900);
  const newOrder = {
    id: newId,
    date: getLocalDateStr(),
    createdIso: new Date().toISOString(),
    createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    customerName, customerPhone, mode: currentOrderMode, address, gpsUrl: customerGpsUrl || '',
    tableName, ownContainer: totals.ownContainer,
    paymentMethod: currentPaymentMethod,
    isPrepaidDelivery: currentOrderMode === 'DELIVERY',
    onlinePaid: currentOrderMode === 'DELIVERY' ? totals.grand : totals.onlinePayNow,
    balanceDue: currentOrderMode === 'DELIVERY' ? 0 : totals.balanceDue,
    paymentStatus: currentPaymentMethod === 'COD' ? 'PENDING_CASH' : (currentPaymentMethod === 'PART' ? 'PART_SUBMITTED' : 'ONLINE_SUBMITTED'),
    paymentVerified: false,
    utr: validatedUtr,
    items: itemsClone,
    subtotal: totals.subtotal, discount: totals.discount + totals.depositCredit,
    packing: totals.packing, delivery: totals.delivery,
    gstAmount: calcOrderGstBreakdown(itemsClone),
    grandTotal: totals.grand,
    status: 'NEW', source: 'ONLINE',
    waiterNo: null, waiterName: '',
    // Leave unassigned until Owner assigns own rider or pushes to Global Pool
    riderId: '', riderName: '', riderPhone: '', riderType: '',
    riderFee: 0, poolJobId: '', payoutStatus: '', payoutRef: ''
  };

  orders.unshift(newOrder);
  lastKnownOrderIds.add(newOrder.id);
  saveLocalSessionOrderId(newOrder.id);

  const regMeta = outletRegistry.find(o => o.id === currentOutletId);
  if (regMeta && regMeta.rechargeEnabled && regMeta.billingModel === 'COMMISSION') {
    const monthKey = newOrder.date.slice(0, 7);
    const prevC = getOutletMonthlyCommissionStats(currentOutletId, monthKey, orders.slice(1)).cappedCommission;
    const newC = getOutletMonthlyCommissionStats(currentOutletId, monthKey, orders).cappedCommission;
    if (newC > prevC) { regMeta.walletBalance = Number(regMeta.walletBalance || 0) - (newC - prevC); saveOutletRegistry(); }
  }

  if (cloudDb) {
    const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(currentOutletId);
    try {
      await cloudDb.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const data = snap.exists ? snap.data() : {};
        const list = Array.isArray(data.orders) ? [newOrder, ...data.orders.filter(x => x.id !== newOrder.id)] : [newOrder];
        tx.set(ref, { orders: list, tableBookings, updatedAt: new Date().toISOString() }, { merge: true });
      });
      safeSetLocal(`arekar_pos_${currentOutletId}_orders`, JSON.stringify(orders));
    } catch {
      persistAllState();
    }
  } else {
    persistAllState();
  }

  cart = [];
  persistCurrentCartDraft();
  document.getElementById('cust-utr-input').value = '';
  renderCartItems();
  renderCustomerMenu();
  showToast(`Order #${newOrder.id} placed! Total: ₹${newOrder.grandTotal}`, 'success');
  openCustomerOrderTracker(rawPhone || tableName || newOrder.id);
};
