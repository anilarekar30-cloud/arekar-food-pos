// =========================================================================
// OWNER MENU MANAGER (CRUD, GST %, Photo Fixer, Bulk CSV, Imports)
// =========================================================================
function renderOwnerMenuList() {
  const strip = document.getElementById('owner-menu-active-offers-strip');
  if (strip) strip.innerHTML = schemes.length ? `<span class="font-extrabold text-amber-950">🎁 Offers:</span>` + schemes.map(s => `<span class="px-2 py-0.5 rounded bg-amber-200 font-bold text-[11px]">${escapeHtml(s.title)}</span>`).join('') : `<span class="text-amber-900 font-bold">🎁 सध्या कोणतीही ऑफर चालू नाही.</span>`;
  const msgInp = document.getElementById('owner-customer-message-input');
  if (msgInp && document.activeElement !== msgInp) msgInp.value = settings.customerMessage || '';

  const canUpload = isOutletPhotoUploadAllowed(currentOutletId);
  const list = document.getElementById('owner-menu-list');
  list.innerHTML = menu.map((item, idx) => {
    const img = resolveDisplayDishImage(item);
    const gst = Number(item.gstPct ?? getDefaultGstPct());
    const photoTile = canUpload
      ? `<label class="relative w-16 h-16 rounded-2xl overflow-hidden bg-white border shrink-0 cursor-pointer group"><img src="${escapeHtml(img)}" alt="" data-dish-name="${escapeHtml(item.name)}" data-dish-diet="${escapeHtml(item.diet || 'VEG')}" onerror="handleDishImgError(this)" class="w-full h-full object-contain p-0.5"/><span class="absolute inset-0 bg-black/50 text-white text-[9px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100">📷</span><input type="file" accept="image/*" onchange="uploadDishPhoto(${idx}, this)" class="hidden"/></label>`
      : `<div class="w-16 h-16 rounded-2xl overflow-hidden bg-white border shrink-0"><img src="${escapeHtml(img)}" alt="" data-dish-name="${escapeHtml(item.name)}" data-dish-diet="${escapeHtml(item.diet || 'VEG')}" onerror="handleDishImgError(this)" class="w-full h-full object-contain p-0.5"/></div>`;
    return `
      <div class="soft-card rounded-3xl p-3 flex items-center gap-3 text-xs">
        ${photoTile}
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <h4 class="font-black text-sm text-stone-900 truncate">${escapeHtml(item.name)}</h4>
            <label class="flex items-center gap-1 font-extrabold shrink-0"><input type="checkbox" ${item.enabled !== false ? 'checked' : ''} onchange="menu[${idx}].enabled=this.checked;persistAllState();renderOwnerMenuList()" class="w-4 h-4 accent-emerald-600"/>Enable</label>
          </div>
          <p class="text-[11px] font-bold text-stone-500 truncate">${escapeHtml(item.marathi || '')} • ${escapeHtml(item.category || '')} • ${item.diet === 'NONVEG' ? '🔴 NV' : '🟢 V'}</p>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-black text-orange-600 text-sm">₹${item.price}</span>
            <span class="px-1.5 py-0.5 rounded bg-stone-100 text-[10px] font-bold">Pack ₹${item.packing || 0}</span>
            <select onchange="menu[${idx}].gstPct=Number(this.value);persistAllState();showToast('GST updated!','success')" class="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-black">
              ${[0, 5, 12, 18, 28].map(g => `<option value="${g}" ${gst === g ? 'selected' : ''}>GST ${g}%</option>`).join('')}
            </select>
            <button type="button" onclick="openEditMenuItemModal(${idx})" class="px-2 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-extrabold">✏️ Edit</button>
            <button type="button" onclick="menu[${idx}].available=(menu[${idx}].available===false);persistAllState();renderOwnerMenuList()" class="px-2 py-1 rounded-lg font-extrabold ${item.available !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">${item.available !== false ? '● In Stock' : '● Sold Out'}</button>
            <button type="button" onclick="removeSingleMenuItem(${idx})" class="px-2 py-1 rounded-lg bg-red-50 text-red-700 font-bold">🗑️</button>
          </div>
        </div>
      </div>`;
  }).join('') || `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">Menu रिकामा आहे.</p>`;
}

window.openEditMenuItemModal = function(idx) {
  const item = menu[idx];
  if (!item) return;
  editingMenuItemIdx = idx;
  editDishTempImg = resolveDisplayDishImage(item);
  editDishAltIdx = Number(item.imgAltIdx || 0);
  editDishIsCustomImg = Boolean(item.customImg);
  document.getElementById('edit-dish-img-preview').src = editDishTempImg;
  document.getElementById('edit-dish-photo-kw').value = '';
  document.getElementById('edit-dish-name').value = item.name || '';
  document.getElementById('edit-dish-marathi').value = item.marathi || '';
  document.getElementById('edit-dish-category').value = item.category || '';
  document.getElementById('edit-dish-diet').value = item.diet || 'VEG';
  document.getElementById('edit-dish-price').value = item.price ?? 0;
  document.getElementById('edit-dish-packing').value = item.packing ?? 0;
  document.getElementById('edit-dish-gst').value = String(item.gstPct ?? getDefaultGstPct());
  document.getElementById('modal-edit-menu-item')?.classList.remove('hidden');
};

window.cycleEditDishPhoto = function() {
  editDishAltIdx += 1;
  const kw = String(document.getElementById('edit-dish-photo-kw').value || '').trim();
  const name = kw || document.getElementById('edit-dish-name').value.trim() || 'Dish';
  const diet = document.getElementById('edit-dish-diet').value || 'VEG';
  editDishTempImg = kw ? buildCleanDishQueryUrl(kw, editDishAltIdx) : getAuthenticDishImage(name, diet, editDishAltIdx);
  editDishIsCustomImg = false;
  document.getElementById('edit-dish-img-preview').src = editDishTempImg;
};

window.saveEditedMenuItem = function() {
  const item = menu[editingMenuItemIdx];
  if (!item) return;
  const name = String(document.getElementById('edit-dish-name').value || '').trim();
  const price = Number(document.getElementById('edit-dish-price').value || 0);
  if (!name || price <= 0) return showToast('Enter valid name & price.', 'error');
  item.name = name;
  item.marathi = String(document.getElementById('edit-dish-marathi').value || '').trim();
  item.category = String(document.getElementById('edit-dish-category').value || 'Main Course Meals').trim();
  item.diet = document.getElementById('edit-dish-diet').value || 'VEG';
  item.price = price;
  item.packing = Math.max(0, Number(document.getElementById('edit-dish-packing').value || 0));
  item.gstPct = Number(document.getElementById('edit-dish-gst').value ?? getDefaultGstPct());
  item.img = editDishTempImg;
  item.imgAltIdx = editDishAltIdx;
  item.imgVersion = CURRENT_IMG_VERSION;
  item.customImg = editDishIsCustomImg;
  persistAllState();
  closeModal('modal-edit-menu-item');
  renderOwnerMenuList();
  renderCounterPosMenu();
  showToast('Dish updated successfully!', 'success');
};

window.saveOwnerCustomerMessage = function() {
  settings.customerMessage = String(document.getElementById('owner-customer-message-input')?.value || '').trim();
  persistAllState(); showToast('Announcement saved!', 'success');
};

window.removeSingleMenuItem = function(idx) {
  menu.splice(idx, 1); persistAllState(); renderOwnerMenuList(); showToast('Item removed.', 'info');
};

window.removeAllDisabledMenuItems = function() {
  const cnt = menu.filter(m => m.enabled === false).length;
  if (!cnt) return showToast('No disabled items found.', 'info');
  document.getElementById('confirm-remove-disabled-msg').innerHTML = `<p><strong>English:</strong> Permanently remove <strong>${cnt} disabled items</strong>?</p><p class="pt-1 border-t"><strong>मराठी:</strong> Disable केलेले सर्व <strong>${cnt} पदार्थ</strong> कायमचे काढायचे का?</p>`;
  document.getElementById('modal-confirm-remove-disabled')?.classList.remove('hidden');
};

window.confirmRemoveAllDisabledMenuItems = function() {
  const cnt = menu.filter(m => m.enabled === false).length;
  menu = menu.filter(m => m.enabled !== false);
  persistAllState(); closeModal('modal-confirm-remove-disabled'); renderOwnerMenuList();
  showToast(`🗑️ ${cnt} disabled items removed!`, 'success');
};

window.uploadDishPhoto = function(idx, input) {
  if (!isOutletPhotoUploadAllowed(currentOutletId)) return showToast('Photo upload disabled by Super Admin.', 'error');
  const file = input.files?.[0];
  if (!file) return;
  compressImageFile(file, 420, 0.72, dataUrl => {
    menu[idx].img = dataUrl; menu[idx].customImg = true; menu[idx].imgVersion = CURRENT_IMG_VERSION;
    persistAllState(); renderOwnerMenuList(); showToast('Photo uploaded!', 'success');
  });
};

window.addNewMenuDish = function() {
  const name = String(document.getElementById('new-dish-name').value || '').trim();
  const marathi = String(document.getElementById('new-dish-marathi').value || '').trim();
  const category = String(document.getElementById('new-dish-cat').value || 'Main Course Meals').trim();
  const diet = document.getElementById('new-dish-diet').value || 'VEG';
  const price = Number(document.getElementById('new-dish-price').value || 0);
  const packing = Number(document.getElementById('new-dish-packing').value || 0);
  const gstPct = Number(document.getElementById('new-dish-gst').value ?? getDefaultGstPct());
  if (!name || price <= 0) return showToast('Enter dish name & price.', 'error');
  menu.push({ id: 'd_' + Date.now(), name, marathi, category, diet, price, packing, gstPct, enabled: true, available: true, img: getAuthenticDishImage(name, diet), imgVersion: CURRENT_IMG_VERSION });
  persistAllState(); renderOwnerMenuList();
  document.getElementById('new-dish-name').value = '';
  showToast(`${name} added with auto photo!`, 'success');
};

window.downloadSampleMenuCsv = function() {
  const csv = 'Name,Marathi,Category,Diet,Price,Packing,GSTPct\nPaneer Tikka,पनीर टिक्का,Starters,VEG,210,15,5';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })); a.download = 'sample_menu.csv'; a.click();
};

window.handleBulkMenuCsvUpload = function(input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const lines = String(e.target.result || '').replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).filter(Boolean);
    let added = 0;
    lines.forEach((line, idx) => {
      const cols = line.split(',');
      if (cols[0]) {
        const name = cols[0].trim();
        const diet = (cols[3] || 'VEG').trim().toUpperCase();
        menu.push({
          id: 'csv_' + Date.now() + '_' + idx, name, marathi: (cols[1] || '').trim(),
          category: (cols[2] || 'Main Course Meals').trim(), diet,
          price: Number(cols[4] || 50), packing: Number(cols[5] || 10),
          gstPct: Number(cols[6] ?? getDefaultGstPct()), enabled: true, available: true,
          img: getAuthenticDishImage(name, diet), imgVersion: CURRENT_IMG_VERSION
        });
        added++;
      }
    });
    persistAllState(); renderOwnerMenuList(); showToast(`${added} dishes imported!`, 'success');
  };
  reader.readAsText(file, 'UTF-8');
};

// Pre-Filled Catalog & Cross-Outlet Import
function initPrefilledDraftsIfNeeded() {
  if (Object.keys(prefilledCatalogDrafts).length) return;
  STANDARD_PREFILLED_MENU_LIBRARY.forEach(it => {
    prefilledCatalogDrafts[it.id] = { selected: false, diet: it.diet, subCategory: it.subCategory, name: it.name, marathi: it.marathi, price: it.price, packing: it.packing, img: getAuthenticDishImage(it.name, it.diet) };
  });
}
window.togglePrefilledMasterCatalogDrawer = function() {
  const d = document.getElementById('prefilled-master-catalog-drawer');
  if (d && d.classList.toggle('hidden') === false) { initPrefilledDraftsIfNeeded(); renderPrefilledMasterCatalog(); }
};
window.setPrefilledDietFilter = function(diet) { activePrefilledDiet = diet; activePrefilledSubcat = 'ALL'; renderPrefilledMasterCatalog(); };
window.renderPrefilledMasterCatalog = function() {
  initPrefilledDraftsIfNeeded();
  const q = String(document.getElementById('pf-search-input')?.value || '').trim().toLowerCase();
  const items = Object.entries(prefilledCatalogDrafts).map(([id, d]) => ({ id, ...d }))
    .filter(d => (activePrefilledDiet === 'ALL' || d.diet === activePrefilledDiet) && (!q || `${d.name} ${d.marathi}`.toLowerCase().includes(q)));
  document.getElementById('prefilled-master-catalog-list').innerHTML = items.map(it => `
    <div class="bg-white rounded-2xl border p-2.5 flex items-center gap-2">
      <input type="checkbox" ${it.selected ? 'checked' : ''} onchange="prefilledCatalogDrafts['${it.id}'].selected=this.checked" class="w-4 h-4 accent-emerald-600"/>
      <img src="${escapeHtml(it.img)}" class="w-12 h-12 rounded-lg object-contain border shrink-0"/>
      <div class="flex-1 min-w-0 space-y-1">
        <input type="text" value="${escapeHtml(it.name)}" oninput="prefilledCatalogDrafts['${it.id}'].name=this.value" class="w-full px-1.5 py-0.5 rounded border text-xs font-bold"/>
        <div class="flex gap-1.5">
          <input type="text" value="${escapeHtml(it.marathi)}" oninput="prefilledCatalogDrafts['${it.id}'].marathi=this.value" class="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-[11px]"/>
          <input type="number" value="${it.price}" oninput="prefilledCatalogDrafts['${it.id}'].price=Number(this.value||0)" class="w-14 px-1.5 py-0.5 rounded border font-bold text-xs"/>
        </div>
      </div>
    </div>`).join('');
};
window.importSelectedPrefilledDishes = function() {
  const chosen = Object.values(prefilledCatalogDrafts).filter(d => d.selected && d.price > 0);
  if (!chosen.length) return showToast('Tick at least one dish.', 'error');
  chosen.forEach((d, idx) => {
    menu.push({ id: 'd_' + Date.now() + '_' + idx, name: d.name, marathi: d.marathi, category: d.subCategory, diet: d.diet, price: d.price, packing: d.packing, gstPct: getDefaultGstPct(), enabled: true, available: true, img: getAuthenticDishImage(d.name, d.diet), imgVersion: CURRENT_IMG_VERSION });
    d.selected = false;
  });
  persistAllState(); renderOwnerMenuList(); togglePrefilledMasterCatalogDrawer();
  showToast(`${chosen.length} dishes added!`, 'success');
};

window.toggleCrossOutletCatalogDrawer = function() {
  const d = document.getElementById('cross-outlet-catalog-drawer');
  if (d && d.classList.toggle('hidden') === false) {
    catalogDraftEdits = {};
    const items = [];
    outletRegistry.forEach(o => {
      if (o.id === currentOutletId) return;
      (getCachedOutletSnapshot(o.id).menu || []).forEach(it => {
        const k = `${o.id}_${it.id}`;
        catalogDraftEdits[k] = { selected: false, name: it.name, marathi: it.marathi || '', category: it.category || 'Meals', diet: it.diet || 'VEG', price: Number(it.price || 50), packing: Number(it.packing || 10), gstPct: Number(it.gstPct ?? 5) };
        items.push({ k, ...catalogDraftEdits[k], src: o.name });
      });
    });
    document.getElementById('cross-outlet-catalog-list').innerHTML = items.slice(0, 60).map(it => `
      <label class="flex items-center gap-2 bg-white p-2 rounded-xl border">
        <input type="checkbox" onchange="catalogDraftEdits['${escapeJsSingle(it.k)}'].selected=this.checked" class="w-4 h-4 accent-emerald-600"/>
        <span class="font-bold flex-1">${escapeHtml(it.name)} (₹${it.price})</span>
        <span class="text-[10px] text-stone-500">${escapeHtml(it.src)}</span>
      </label>`).join('') || `<p class="text-center text-stone-500">No items found.</p>`;
  }
};
window.importSelectedCatalogDishes = function() {
  const chosen = Object.values(catalogDraftEdits).filter(d => d.selected);
  if (!chosen.length) return showToast('Select at least one dish.', 'error');
  chosen.forEach((d, idx) => menu.push({ id: 'imp_' + Date.now() + '_' + idx, ...d, enabled: true, available: true, img: getAuthenticDishImage(d.name, d.diet), imgVersion: CURRENT_IMG_VERSION }));
  persistAllState(); renderOwnerMenuList(); toggleCrossOutletCatalogDrawer(); showToast(`${chosen.length} dishes imported!`, 'success');
};
