// =========================================================================
// js/customer/marketplace.js (v2.8.3)
// Fixes: Strict expiry filtering for Featured Specials / Ad Strip cards
//        (auto-hides expired cards immediately after endDate / startDate check)
// =========================================================================
function calcKmDistance(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildTimingBadgeHtml(oSet, compact = false) {
  if (!oSet || (!oSet.openTime && !oSet.closeTime && (!oSet.weeklyOff || oSet.weeklyOff === 'NONE'))) return '';
  const timeRange = `${format12HourTime(oSet.openTime || '09:00')} – ${format12HourTime(oSet.closeTime || '22:00')}`;
  const offBadge = (oSet.weeklyOff && oSet.weeklyOff !== 'NONE')
    ? `<span class="px-2 py-0.5 rounded-lg bg-red-600 text-white text-[10px] font-black">OFF: ${escapeHtml(oSet.weeklyOff)}</span>` : '';
  const note = oSet.timingNote ? `<span class="text-[10px] font-bold text-amber-200">${escapeHtml(oSet.timingNote)}</span>` : '';
  return `<div class="flex items-center gap-1.5 flex-wrap ${compact ? 'mt-1.5' : ''}">
    <span class="px-2 py-0.5 rounded-lg bg-stone-950 text-amber-300 border border-amber-400/50 text-[10px] font-black tracking-wide">🕒 ${timeRange}</span>
    ${offBadge} ${compact ? '' : note}
  </div>`;
}

function getDishOfferBadge(dish, oSchemes = []) {
  const list = Array.isArray(oSchemes) ? oSchemes : [];
  if (!list.length || !dish) return null;

  const combo = list.find(s => s && s.type === 'ITEM_COMBO' && (String(s.buyItemId) === String(dish.id) || String(s.targetItemId) === String(dish.id)));
  if (combo) {
    const lbl = combo.comboDiscType === 'PERCENT' ? `COMBO ${combo.comboDiscVal}% OFF` : `COMBO ₹${combo.comboDiscVal} OFF`;
    return { text: lbl, sub: combo.title || '', minOrder: Number(combo.minOrder || 0), cls: 'bg-purple-700 text-white' };
  }

  const storeWide = list.filter(s => s && s.type !== 'ITEM_COMBO');
  if (!storeWide.length) return null;

  const bestPct = storeWide.filter(s => s.type === 'PERCENT').sort((a, b) => Number(b.value || 0) - Number(a.value || 0))[0];
  if (bestPct && Number(bestPct.value) > 0) {
    return { text: `${bestPct.value}% OFF`, sub: bestPct.title || '', minOrder: Number(bestPct.minOrder || 0), cls: 'bg-red-600 text-white' };
  }
  const bestFlat = storeWide.filter(s => s.type === 'FLAT_OFF').sort((a, b) => Number(b.value || 0) - Number(a.value || 0))[0];
  if (bestFlat && Number(bestFlat.value) > 0) {
    return { text: `₹${bestFlat.value} OFF`, sub: bestFlat.title || '', minOrder: Number(bestFlat.minOrder || 0), cls: 'bg-emerald-600 text-white' };
  }
  const bogo = storeWide.find(s => s.type === 'BOGO');
  if (bogo) return { text: 'BUY 1 GET 1', sub: bogo.title || '', minOrder: Number(bogo.minOrder || 0), cls: 'bg-pink-600 text-white' };
  const freeDel = storeWide.find(s => s.type === 'FREE_DELIVERY');
  if (freeDel) return { text: 'FREE DELIVERY', sub: freeDel.title || '', minOrder: Number(freeDel.minOrder || 0), cls: 'bg-blue-600 text-white' };
  const freeGift = storeWide.find(s => s.type === 'FREE_GIFT');
  if (freeGift) return { text: 'FREE GIFT', sub: freeGift.title || '', minOrder: Number(freeGift.minOrder || 0), cls: 'bg-amber-400 text-stone-950' };
  return null;
}

window.setMarketplaceOutletFilter = function(val) { mpOutletFilter = val; mpVisibleOutletLimit = 6; renderMarketplaceView(); };
window.loadMoreMarketplaceOutlets = function() { mpVisibleOutletLimit += 6; renderMarketplaceView(); };
window.clearMarketplaceDishResults = function() {
  const inp = document.getElementById('mp-search-input');
  if (inp) inp.value = '';
  document.getElementById('mp-dish-results-section')?.classList.add('hidden');
  renderMarketplaceView();
};

// Helper: strict YYYY-MM-DD / datetime expiry check for Featured Ads
function isAdPlanActiveNow(adPlan, todayStr) {
  if (!adPlan || !adPlan.showAdStrip) return false;
  const startRaw = String(adPlan.startDate || '').trim().slice(0, 10);
  const endRaw = String(adPlan.endDate || '').trim().slice(0, 10);
  if (startRaw && startRaw > todayStr) return false;
  if (endRaw && endRaw < todayStr) return false;
  return true;
}

// Animated Featured Ad Strip & Auto-Rotating Spotlight / Mobile Carousel
function stopFeaturedAdCarousel() {
  if (featuredAdCarouselTimer) { clearInterval(featuredAdCarouselTimer); featuredAdCarouselTimer = null; }
}
window.pauseFeaturedAdCarousel = function() { featuredAdCarouselPaused = true; };
window.resumeFeaturedAdCarousel = function() { featuredAdCarouselPaused = false; };
window.stepFeaturedAdCarousel = function(delta) {
  if (featuredAdCount <= 1) return;
  featuredAdCarouselIndex = (featuredAdCarouselIndex + delta + featuredAdCount) % featuredAdCount;
  applyFeaturedAdSpotlightUI();
};
window.goToFeaturedAdSlide = function(idx) {
  if (featuredAdCount <= 0) return;
  featuredAdCarouselIndex = idx % featuredAdCount;
  applyFeaturedAdSpotlightUI();
};
function applyFeaturedAdSpotlightUI() {
  const cards = document.querySelectorAll('#mp-featured-ads-list .featured-ad-card');
  const dots = document.querySelectorAll('#mp-featured-ads-dots button');
  const isNarrow = window.innerWidth < 640;
  cards.forEach((card, i) => {
    const active = i === featuredAdCarouselIndex;
    card.classList.toggle('ad-spotlight', active && featuredAdCount > 1);
    card.classList.toggle('hidden', isNarrow && featuredAdCount > 1 && !active);
  });
  dots.forEach((dot, i) => {
    const active = i === featuredAdCarouselIndex;
    dot.className = active
      ? 'w-5 h-2 rounded-full bg-orange-600 transition-all'
      : 'w-2 h-2 rounded-full bg-orange-200 hover:bg-orange-400 transition-all';
  });
}
window.addEventListener('resize', () => {
  if (currentRole === 'marketplace' && featuredAdCount > 1) applyFeaturedAdSpotlightUI();
});

function renderFeaturedAdsStrip() {
  const strip = document.getElementById('mp-featured-ads-strip');
  const list = document.getElementById('mp-featured-ads-list');
  const demoNote = document.getElementById('mp-featured-demo-note');
  const controls = document.getElementById('mp-featured-ads-controls');
  const dotsWrap = document.getElementById('mp-featured-ads-dots');
  if (!strip || !list) return;
  const today = getLocalDateStr();
  const ads = outletRegistry
    .filter(o => o.active !== false && isAdPlanActiveNow(o.adPlan, today))
    .slice(0, maxAdSlots);
  featuredAdCount = ads.length;
  if (!ads.length) {
    stopFeaturedAdCarousel();
    strip.classList.add('hidden');
    return;
  }
  if (featuredAdCarouselIndex >= ads.length) featuredAdCarouselIndex = 0;
  strip.classList.remove('hidden');
  const hasDemo = ads.some(o => o.adPlan?.isDummyDemo);
  if (demoNote) demoNote.classList.toggle('hidden', !hasDemo);
  if (controls) controls.classList.toggle('hidden', ads.length <= 1);
  if (dotsWrap) {
    dotsWrap.innerHTML = ads.map((_, i) => `<button type="button" onclick="goToFeaturedAdSlide(${i})" aria-label="Ad ${i + 1}" class="w-2 h-2 rounded-full bg-orange-200"></button>`).join('');
  }

  list.className = ads.length === 1
    ? 'grid grid-cols-1 gap-2.5'
    : (ads.length === 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3');

  list.innerHTML = ads.map((o, idx) => `
    <button type="button" onclick="openOutletFromMarketplace('${escapeJsSingle(o.id)}')" style="animation-delay:${idx * 0.6}s" class="featured-ad-card text-left p-4 rounded-2xl text-white space-y-1.5 w-full">
      <div class="relative z-10 flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <span class="featured-ad-badge-pulse px-2.5 py-0.5 rounded-full bg-amber-300 text-stone-950 text-[9px] font-black shadow">★ FEATURED</span>
          ${o.adPlan.isDummyDemo ? `<span class="px-1.5 py-0.5 rounded-full bg-white/25 text-white text-[9px] font-extrabold">DEMO</span>` : ''}
        </div>
        <span class="px-2 py-0.5 rounded-lg bg-black/25 text-[10px] font-bold text-amber-100">Till ${escapeHtml(o.adPlan.endDate || 'Active')}</span>
      </div>
      <p class="relative z-10 font-black text-sm sm:text-base leading-snug drop-shadow-sm">${escapeHtml(o.adPlan.headline || o.name)}</p>
      <div class="relative z-10 flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-100 pt-1">
        <span class="truncate">🏪 ${escapeHtml(o.name)}</span>
        <span class="px-2.5 py-1 rounded-xl bg-white/20 backdrop-blur-sm border border-white/25 text-white font-extrabold shrink-0">Pre-Order / Menu <span class="featured-ad-arrow">→</span></span>
      </div>
    </button>
  `).join('');

  applyFeaturedAdSpotlightUI();
  stopFeaturedAdCarousel();
  if (ads.length > 1) {
    featuredAdCarouselTimer = setInterval(() => {
      if (!featuredAdCarouselPaused && currentRole === 'marketplace' && !document.hidden) {
        featuredAdCarouselIndex = (featuredAdCarouselIndex + 1) % featuredAdCount;
        applyFeaturedAdSpotlightUI();
      }
    }, 4200);
  }
}

function renderMarketplaceView(overrideQuery = null, customHeading = null) {
  renderFeaturedAdsStrip();
  const heroEl = document.getElementById('mp-hero-heading');
  if (heroEl) heroEl.textContent = marketplaceHeroTitle;

  const activeOutlets = outletRegistry.filter(o => o.active !== false);
  const rawQ = String(overrideQuery !== null ? overrideQuery : (document.getElementById('mp-search-input')?.value || '')).trim();
  const query = rawQ.toLowerCase();
  const normQuery = normalizePhonetic(rawQ);
  const resSec = document.getElementById('mp-dish-results-section');
  const resGrid = document.getElementById('mp-dish-results-grid');

  if (query && resSec && resGrid) {
    const liveMatches = [];
    const closedMatches = [];

    activeOutlets.forEach(o => {
      const snap = getCachedOutletSnapshot(o.id);
      const oSet = snap.settings || {};
      const oMenu = Array.isArray(snap.menu) ? snap.menu : [];
      const oSchemes = Array.isArray(snap.schemes) ? snap.schemes : [];
      const rStats = getOutletRatingStats(snap.reviews || []);
      const sched = isOutletOpenNowBySchedule(oSet);
      const km = (userGpsCoords && o.lat && o.lng) ? calcKmDistance(userGpsCoords.lat, userGpsCoords.lng, o.lat, o.lng).toFixed(1) : null;

      oMenu.forEach(item => {
        if (!item || typeof item !== 'object') return;
        const hay = `${item.name || ''} ${item.marathi || ''} ${item.category || ''} ${oSet.name || o.name}`.toLowerCase();
        const normHay = normalizePhonetic(`${item.name || ''} ${item.marathi || ''} ${item.category || ''}`);
        if (hay.includes(query) || (normQuery && normQuery.length >= 2 && normHay.includes(normQuery))) {
          const dishAvail = item.enabled !== false && item.available !== false;
          const isLiveNow = sched.open && dishAvail;
          const offerBadge = getDishOfferBadge(item, oSchemes);
          const entry = { outlet: o, oSet, dish: item, km, rStats, sched, dishAvail, offerBadge };
          if (isLiveNow) liveMatches.push(entry);
          else closedMatches.push(entry);
        }
      });
    });

    const showClosedWrap = document.getElementById('mp-show-closed-wrap');
    const showClosedLbl = document.getElementById('mp-show-closed-lbl');
    const showClosedChk = document.getElementById('mp-show-closed-chk');
    if (showClosedWrap) showClosedWrap.classList.toggle('hidden', closedMatches.length === 0);
    if (showClosedLbl) showClosedLbl.textContent = `Show Closed / Unavailable (${closedMatches.length})`;
    if (showClosedChk) showClosedChk.checked = mpShowClosedInSearch;

    const displayMatches = mpShowClosedInSearch ? [...liveMatches, ...closedMatches] : liveMatches;

    resSec.classList.remove('hidden');
    document.getElementById('mp-dish-results-title').textContent = customHeading || `🍽️ "${rawQ}" — उपलब्ध पदार्थ व ऑफर्स`;
    document.getElementById('mp-dish-results-count').textContent = `${liveMatches.length} Live Now`;

    const renderMatchCard = m => {
      const isUnavail = !m.sched.open || !m.dishAvail;
      const img = resolveDisplayDishImage(m.dish);
      const unavailTag = !m.sched.open ? m.sched.reason : (m.dish.enabled === false ? 'UNAVAILABLE' : 'SOLD OUT TODAY');
      const b = m.offerBadge;
      return `
        <div class="soft-card rounded-3xl overflow-hidden flex flex-col justify-between transition ${isUnavail ? 'opacity-60 grayscale' : 'hover:border-orange-400'}">
          <div>
            <div class="relative w-full h-40 bg-white p-1.5 border-b border-stone-100">
              <img src="${escapeHtml(img)}" alt="" data-dish-name="${escapeHtml(m.dish.name)}" data-dish-diet="${escapeHtml(m.dish.diet || 'VEG')}" onerror="handleDishImgError(this)" class="w-full h-full object-contain" />
              <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/95 border text-[10px] font-black ${String(m.dish.diet || 'VEG').toUpperCase() === 'NONVEG' ? 'text-red-700 border-red-200' : 'text-emerald-700 border-emerald-200'}">${String(m.dish.diet || 'VEG').toUpperCase() === 'NONVEG' ? '🔴 NON-VEG' : '🟢 VEG'}</span>
              ${b && !isUnavail ? `<span class="absolute top-2 right-2 px-2.5 py-1 rounded-xl ${b.cls} text-[10px] font-black shadow-md">🎁 ${escapeHtml(b.text)}</span>` : ''}
              ${isUnavail ? `<div class="absolute inset-0 bg-stone-900/45 flex items-center justify-center"><span class="px-2.5 py-1 rounded-xl bg-stone-950 text-amber-300 text-[10px] font-black">${escapeHtml(unavailTag)}</span></div>` : ''}
            </div>
            <div class="p-3.5 space-y-1">
              <div class="flex items-center justify-between gap-1.5">
                <span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-black truncate">🏪 ${escapeHtml(m.oSet.name || m.outlet.name)}</span>
                <div class="flex items-center gap-1 shrink-0">
                  <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-black">${m.rStats.count > 0 ? `⭐ ${m.rStats.avg}` : '⭐ New'}</span>
                  ${m.km ? `<span class="text-[10px] font-extrabold text-blue-600">📍 ${m.km} km</span>` : ''}
                </div>
              </div>
              <h4 class="font-black text-sm text-stone-900 leading-snug">${escapeHtml(m.dish.name)}</h4>
              ${m.dish.marathi && String(m.dish.marathi).trim().toLowerCase() !== String(m.dish.name).trim().toLowerCase() ? `<p class="text-[11px] font-bold text-stone-500">${escapeHtml(m.dish.marathi)}</p>` : ''}
              <p class="text-sm font-black text-emerald-700">₹${Number(m.dish.price || 0)} <span class="text-[10px] font-semibold text-stone-500">(+₹${Number(m.dish.packing || 0)} Pack)</span></p>
              ${b && !isUnavail ? `<p class="text-[10px] font-extrabold text-purple-800 bg-purple-50 border border-purple-200 px-2 py-1 rounded-lg">${escapeHtml(b.sub || b.text)}${b.minOrder > 0 ? ` • Min ₹${b.minOrder}` : ''}</p>` : ''}
            </div>
          </div>
          <div class="px-3.5 pb-3.5">
            ${isUnavail ? `<span class="block w-full py-2 rounded-xl bg-stone-200 text-stone-600 text-xs font-extrabold text-center">${escapeHtml(unavailTag)}</span>`
              : `<button type="button" onclick="orderMatchedDishFromOutlet('${escapeJsSingle(m.outlet.id)}','${escapeJsSingle(m.dish.id)}')" class="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-extrabold">Order From ${escapeHtml(m.oSet.name || m.outlet.name)} →</button>`}
          </div>
        </div>`;
    };

    if (displayMatches.length) {
      resGrid.innerHTML = displayMatches.map(renderMatchCard).join('');
    } else if (closedMatches.length > 0 && !mpShowClosedInSearch) {
      resGrid.innerHTML = `<div class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-600 space-y-2.5">
        <p class="font-bold">सध्या "${escapeHtml(rawQ)}" कोणत्याही चालू आउटलेटवर उपलब्ध नाही (${closedMatches.length} बंद/संपलेल्या आउटलेटवर आहे).</p>
        <button type="button" onclick="mpShowClosedInSearch=true;renderMarketplaceView()" class="px-4 py-2 rounded-xl bg-stone-900 text-amber-300 font-extrabold">Show Closed / Unavailable (${closedMatches.length})</button>
      </div>`;
    } else {
      resGrid.innerHTML = `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">कोणत्याही आउटलेटमध्ये "${escapeHtml(rawQ)}" आढळला नाही.</p>`;
    }
  } else if (resSec) {
    resSec.classList.add('hidden');
  }

  const cities = [...new Set(activeOutlets.map(o => (o.city || 'Dahanu').trim()).filter(Boolean))];
  const filters = [{ id: 'ALL', label: `All (${activeOutlets.length})` }, { id: 'OPEN_NOW', label: '🟢 Open Now' }, ...cities.map(c => ({ id: `CITY:${c}`, label: `📍 ${c}` }))];
  document.getElementById('mp-outlet-filter-bar').innerHTML = filters.map(f => `
    <button type="button" onclick="setMarketplaceOutletFilter('${escapeJsSingle(f.id)}')" class="px-3 py-1.5 rounded-full text-xs font-extrabold shrink-0 ${mpOutletFilter === f.id ? 'bg-stone-900 text-white' : 'bg-white border border-stone-200 text-stone-700'}">${escapeHtml(f.label)}</button>`).join('');

  let filteredOutlets = activeOutlets.filter(o => {
    const snap = getCachedOutletSnapshot(o.id);
    const sched = isOutletOpenNowBySchedule(snap.settings || {});
    if (mpOutletFilter === 'OPEN_NOW') return sched.open;
    if (mpOutletFilter.startsWith('CITY:')) return (o.city || 'Dahanu').trim() === mpOutletFilter.slice(5);
    return true;
  });
  if (userGpsCoords) {
    filteredOutlets.sort((a, b) => calcKmDistance(userGpsCoords.lat, userGpsCoords.lng, a.lat || 19.99, a.lng || 72.73) - calcKmDistance(userGpsCoords.lat, userGpsCoords.lng, b.lat || 19.99, b.lng || 72.73));
  }

  document.getElementById('mp-outlets-badge').textContent = `${filteredOutlets.length} Outlets`;
  document.getElementById('mp-show-more-wrap')?.classList.toggle('hidden', filteredOutlets.length <= mpVisibleOutletLimit);

  document.getElementById('mp-outlets-grid').innerHTML = filteredOutlets.slice(0, mpVisibleOutletLimit).map(o => {
    const snap = getCachedOutletSnapshot(o.id);
    const oSet = snap.settings || {};
    const oMenu = Array.isArray(snap.menu) ? snap.menu : [];
    const oSchemes = Array.isArray(snap.schemes) ? snap.schemes : [];
    const rStats = getOutletRatingStats(snap.reviews || []);
    const sched = isOutletOpenNowBySchedule(oSet);
    const themeCol = oSet.themeColor || '#ea580c';
    const km = (userGpsCoords && o.lat && o.lng) ? calcKmDistance(userGpsCoords.lat, userGpsCoords.lng, o.lat, o.lng).toFixed(1) : null;
    const hasV = oMenu.some(m => String(m?.diet || 'VEG').toUpperCase() === 'VEG');
    const hasNV = oMenu.some(m => String(m?.diet || 'VEG').toUpperCase() === 'NONVEG');
    const dietLbl = !oMenu.length ? '⚪ New' : (hasV && hasNV ? '🟡 Veg & Non-Veg' : (hasNV ? '🔴 Non-Veg' : '🟢 Pure Veg'));
    const ratingPill = rStats.count > 0
      ? `<button type="button" onclick="event.stopPropagation();openViewReviewsModal('${escapeJsSingle(o.id)}')" class="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-[10px]">⭐ ${rStats.avg} (${rStats.count})</button>`
      : `<span class="px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 font-bold text-[10px]">⭐ New</span>`;
    const offerHint = oSchemes.length ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-extrabold text-[10px]">🎁 ${oSchemes.length} Offer${oSchemes.length > 1 ? 's' : ''}</span>` : '';
    return `
      <div onclick="openOutletFromMarketplace('${escapeJsSingle(o.id)}')" class="cursor-pointer group soft-card rounded-2xl hover:border-orange-500 p-3.5 transition flex items-start gap-3">
        <div style="background-color:${themeCol}" class="w-11 h-11 rounded-2xl text-white font-black text-xs flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
          ${oSet.logoUrl ? `<img src="${escapeHtml(oSet.logoUrl)}" alt="" class="w-full h-full object-cover" />` : escapeHtml((o.name || 'FO').slice(0, 2).toUpperCase())}
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1.5">
            <h4 class="font-black text-sm text-stone-900 group-hover:text-orange-600 truncate">${escapeHtml(oSet.name || o.name)}</h4>
            <span class="text-xs font-black text-orange-600 shrink-0">Menu →</span>
          </div>
          <div class="flex items-center gap-1.5 text-[10px] text-stone-500 mt-1 flex-wrap">
            ${ratingPill}
            <span class="px-1.5 py-0.5 rounded bg-stone-100 font-bold text-stone-700">${dietLbl}</span>
            <span class="font-extrabold ${sched.open ? 'text-emerald-700' : 'text-red-600'}">${sched.open ? '● OPEN' : `● ${escapeHtml(sched.reason)}`}</span>
            ${km ? `<span>• 📍 ${km} km</span>` : ''}
            ${offerHint}
          </div>
          ${buildTimingBadgeHtml(oSet, true)}
          <p class="text-[10px] text-stone-400 truncate mt-1">${escapeHtml(oSet.address || o.city || '')}</p>
        </div>
      </div>`;
  }).join('') || `<p class="col-span-full soft-card rounded-2xl p-6 text-center text-xs text-stone-500">No outlets found.</p>`;
}

window.openOutletFromMarketplace = function(oid, scrollToCart = false) {
  enteredFromMarketplace = true;
  isCustomerMenuHidden = false;
  selectedCategory = 'ALL';
  const searchEl = document.getElementById('cust-menu-search');
  if (searchEl) searchEl.value = '';
  loadOutletState(oid);
  subscribeOutletRealtime(oid);
  switchRoleView('customer');
  if (scrollToCart) setTimeout(() => scrollToCustomerCart(), 140);
  else window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.orderMatchedDishFromOutlet = function(oid, dishId) {
  enteredFromMarketplace = true;
  isCustomerMenuHidden = false;
  loadOutletState(oid);
  subscribeOutletRealtime(oid);
  switchRoleView('customer');
  addToCart(dishId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.findNearbyOutletsGps = function() {
  if (!navigator.geolocation) return showToast('GPS not supported.', 'error');
  navigator.geolocation.getCurrentPosition(pos => {
    userGpsCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    renderMarketplaceView();
    showToast('Outlets sorted by KM distance!', 'success');
  }, () => showToast('Please enable location permission.', 'error'));
};

window.toggleMarketplaceMapView = function() {
  const box = document.getElementById('mp-google-map-container');
  if (!box) return;
  if (box.classList.toggle('hidden') === false) {
    const activeOutlets = outletRegistry.filter(o => o.active !== false);
    document.getElementById('mp-map-outlet-pills').innerHTML = activeOutlets.map(o => `<button type="button" onclick="focusOutletOnGoogleMap('${escapeJsSingle(o.id)}')" class="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-orange-600 hover:text-white text-xs font-extrabold shrink-0">📍 ${escapeHtml(o.name)}</button>`).join('');
    if (activeOutlets[0]) focusOutletOnGoogleMap(activeOutlets[0].id);
  }
};

window.focusOutletOnGoogleMap = function(oid) {
  const o = outletRegistry.find(x => x.id === oid) || outletRegistry[0];
  if (!o) return;
  const lat = o.lat || 19.9905, lng = o.lng || 72.7397;
  document.getElementById('mp-google-map-iframe').src = `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
  document.getElementById('mp-map-selected-label').textContent = `📍 ${o.name} (${o.city || 'Dahanu'})`;
  document.getElementById('mp-map-directions-link').href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
};
