// =========================================================================
// OWNER PROMOTIONAL SCHEMES, OFFERS & COMBO RULES (v2.9.0 - Safe Cloud Merge)
// =========================================================================
window.updateSchemeValuePlaceholder = function() {
  const t = document.getElementById('sch-type').value;
  const inp = document.getElementById('sch-value');
  const combo = document.getElementById('sch-combo-fields');
  if (t === 'ITEM_COMBO') {
    inp.disabled = true; inp.placeholder = 'Auto from below';
    combo.classList.remove('hidden');
    const opts = menu.map(m => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (₹${m.price})</option>`).join('');
    document.getElementById('sch-buy-item').innerHTML = opts;
    document.getElementById('sch-target-item').innerHTML = opts;
  } else {
    inp.disabled = false; combo.classList.add('hidden');
    inp.placeholder = t === 'PERCENT' ? 'Discount % (e.g., 10)' : (t === 'FLAT_OFF' ? 'Flat ₹ Off' : 'Details / Gift Name');
  }
};

window.editScheme = function(id) {
  const s = schemes.find(x => x.id === id);
  if (!s) return;
  editingSchemeId = id;
  document.getElementById('sch-type').value = s.type;
  updateSchemeValuePlaceholder();
  document.getElementById('sch-title').value = s.title || '';
  document.getElementById('sch-min-order').value = s.minOrder || 0;
  document.getElementById('sch-value').value = s.value || '';
  if (s.type === 'ITEM_COMBO') {
    document.getElementById('sch-buy-item').value = s.buyItemId || '';
    document.getElementById('sch-target-item').value = s.targetItemId || '';
    document.getElementById('sch-combo-disc-type').value = s.comboDiscType || 'FLAT';
    document.getElementById('sch-combo-disc-val').value = s.comboDiscVal || '';
  }
  document.getElementById('scheme-form-heading').textContent = '✏️ Edit Offer';
  document.getElementById('btn-submit-scheme').textContent = '💾 Update Offer';
  document.getElementById('btn-cancel-edit-scheme').classList.remove('hidden');
};

window.cancelEditScheme = function() {
  editingSchemeId = null;
  document.getElementById('sch-title').value = '';
  document.getElementById('sch-min-order').value = '0';
  document.getElementById('sch-value').value = '';
  document.getElementById('scheme-form-heading').textContent = '🎁 Promotional Schemes & Offers';
  document.getElementById('btn-submit-scheme').textContent = '+ Launch Offer';
  document.getElementById('btn-cancel-edit-scheme').classList.add('hidden');
};

async function persistSchemesCloudMerge() {
  const prefix = `arekar_pos_${currentOutletId}_`;
  const ts = new Date().toISOString();
  safeSetLocal(prefix + 'schemes', JSON.stringify(schemes));
  safeSetLocal(prefix + 'updated_at', ts);
  if (mpCloudCache[currentOutletId]) mpCloudCache[currentOutletId].schemes = schemes;
  if (typeof cloudDb !== 'undefined' && cloudDb) {
    try {
      await cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(currentOutletId).set({
        schemes,
        updatedAt: ts
      }, { merge: true });
    } catch (err) {
      console.warn('Schemes cloud merge error:', err);
    }
  }
}

window.saveOrAddScheme = async function() {
  const type = document.getElementById('sch-type').value;
  let title = String(document.getElementById('sch-title').value || '').trim();
  const minOrder = Number(document.getElementById('sch-min-order').value || 0);
  const value = String(document.getElementById('sch-value').value || '').trim();
  if (!title) return showToast('Enter offer title.', 'error');

  let obj = { id: editingSchemeId || ('sch_' + Date.now()), type, title, minOrder, value };
  if (type === 'ITEM_COMBO') {
    const buyItemId = document.getElementById('sch-buy-item').value;
    const targetItemId = document.getElementById('sch-target-item').value;
    const comboDiscType = document.getElementById('sch-combo-disc-type').value;
    const comboDiscVal = Number(document.getElementById('sch-combo-disc-val').value || 0);
    if (!buyItemId || !targetItemId || comboDiscVal <= 0) return showToast('Select both items and valid discount value.', 'error');
    const buyItemName = menu.find(m => String(m.id) === String(buyItemId))?.name || 'Item';
    const targetItemName = menu.find(m => String(m.id) === String(targetItemId))?.name || 'Item';
    const discBadge = comboDiscType === 'PERCENT' ? `${comboDiscVal}% Off` : `₹${comboDiscVal} Off`;
    // Auto-append discount value into title if owner didn't include the number
    if (!title.includes(String(comboDiscVal))) {
      title = `${title} (${discBadge})`;
    }
    obj = { ...obj, title, buyItemId, targetItemId, buyItemName, targetItemName, comboDiscType, comboDiscVal, value: discBadge };
  }

  if (editingSchemeId) {
    const i = schemes.findIndex(x => x.id === editingSchemeId);
    if (i !== -1) schemes[i] = obj;
    cancelEditScheme();
    showToast('Offer updated & saved to Cloud!', 'success');
  } else {
    schemes.push(obj);
    document.getElementById('sch-title').value = '';
    showToast('Offer launched & saved to Cloud!', 'success');
  }
  await persistSchemesCloudMerge();
  renderSchemesPanel();
};

function renderSchemesPanel() {
  updateSchemeValuePlaceholder();
  document.getElementById('owner-schemes-list').innerHTML = schemes.length ? schemes.map((s, idx) => `
    <div class="soft-card rounded-3xl p-4 flex items-center justify-between gap-2 text-xs">
      <div>
        <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-extrabold text-[10px]">${escapeHtml(s.type)}</span>
        <h4 class="font-black text-sm text-stone-900 mt-1">${escapeHtml(s.title)}</h4>
        <p class="text-stone-500">${s.type === 'ITEM_COMBO' ? `Buy <strong>${escapeHtml(s.buyItemName)}</strong> → ${s.comboDiscType === 'PERCENT' ? s.comboDiscVal + '%' : '₹' + s.comboDiscVal} Off on <strong>${escapeHtml(s.targetItemName)}</strong>` : `Min ₹${s.minOrder} • ${escapeHtml(s.value || '')}`}</p>
      </div>
      <div class="flex gap-1.5 shrink-0">
        <button type="button" onclick="editScheme('${escapeJsSingle(s.id)}')" class="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-extrabold">✏️ Edit</button>
        <button type="button" onclick="schemes.splice(${idx},1);persistSchemesCloudMerge().then(()=>renderSchemesPanel())" class="px-3 py-1.5 rounded-xl bg-red-50 text-red-600 font-extrabold">Remove</button>
      </div>
    </div>`).join('') : `<p class="col-span-full soft-card rounded-3xl p-6 text-center text-xs text-stone-500">No active offers yet.</p>`;
}
