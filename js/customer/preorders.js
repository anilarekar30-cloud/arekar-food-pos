// =========================================================================
// js/customer/preorders.js (v2.8.4)
// Fixes: Auto-hide expired Pre-Order cards (cutoffDt & deliveryDt checked)
//        + Block booking if outlet is suspended/inactive
// =========================================================================
function renderCustomerPreOrderEvents() {
  const sec = document.getElementById('cust-preorder-events-section');
  const grid = document.getElementById('cust-preorder-events-grid');
  if (!sec || !grid) return;
  if (!isOutletPreOrderActive(currentOutletId)) { sec.classList.add('hidden'); return; }

  const now = Date.now();
  const activeEvents = preOrderEvents.filter(e => {
    if (e.active === false) return false;
    const cutoffDt = parseDateTimeSafe(e.cutoff);
    if (cutoffDt && cutoffDt.getTime() < now) return false;
    const delDt = parseDateTimeSafe(e.deliveryDateTime || e.deliveryDate);
    if (delDt && delDt.getTime() < now) return false;
    return true;
  });

  if (!activeEvents.length) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');

  grid.innerHTML = activeEvents.map(ev => {
    const left = Math.max(0, Number(ev.maxQty || 0) - Number(ev.bookedQty || 0));
    return `
      <div class="preorder-card-distinct rounded-3xl p-4 space-y-2.5 text-xs">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-full bg-purple-800 text-white text-[10px] font-black">📅 PRE-ORDER</span>
            ${ev.isDemo ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[9px] font-black">DEMO</span>` : ''}
          </div>
          <span class="font-black text-purple-950">${left <= 0 ? 'Sold Out' : `${left} Left`}</span>
        </div>
        <h4 class="font-black text-sm text-stone-900">${escapeHtml(ev.title)}</h4>
        <div>${buildPreOrderDateBadgeHtml(ev.deliveryDateTime || ev.deliveryDate, ev.slot)}</div>
        <p class="text-[11px] text-red-700 font-bold">Order Cutoff: ${escapeHtml(formatReadableDateTime(ev.cutoff))}</p>
        ${left <= 0 ? `<button disabled class="w-full py-2 rounded-xl bg-stone-200 text-stone-500 font-extrabold">Booking Closed</button>`
          : `<button type="button" onclick="openPreOrderCheckoutModal('${escapeJsSingle(ev.id)}')" class="w-full py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold shadow-sm">Book Pre-Order Now →</button>`}
      </div>`;
  }).join('');
}

window.openPreOrderCheckoutModal = function(evId) {
  const ev = preOrderEvents.find(e => e.id === evId);
  if (!ev) return;
  activePreOrderCheckoutEventId = evId;
  preOrderCheckoutQty = 1;
  document.getElementById('po-co-title').textContent = ev.title;
  document.getElementById('po-co-meta').innerHTML = buildPreOrderDateBadgeHtml(ev.deliveryDateTime || ev.deliveryDate, ev.slot);
  const sel = document.getElementById('po-co-variant');
  sel.innerHTML = (ev.variants || []).map(v => `<option value="${escapeHtml(v.label)}|${v.price}">${escapeHtml(v.label)} — ₹${v.price}</option>`).join('');
  document.getElementById('po-co-qty').textContent = '1';
  recalcPreOrderCheckout();
  document.getElementById('modal-preorder-checkout')?.classList.remove('hidden');
};

window.changePoCoQty = function(d) {
  preOrderCheckoutQty = Math.max(1, Math.min(20, preOrderCheckoutQty + d));
  document.getElementById('po-co-qty').textContent = String(preOrderCheckoutQty);
  recalcPreOrderCheckout();
};

window.recalcPreOrderCheckout = function() {
  const ev = preOrderEvents.find(e => e.id === activePreOrderCheckoutEventId);
  const mode = document.getElementById('po-co-mode')?.value || 'PICKUP';
  document.getElementById('po-prepaid-del-note')?.classList.toggle('hidden', mode !== 'DELIVERY');
  if (!ev) return;
  const price = Number(document.getElementById('po-co-variant')?.value?.split('|')[1] || 0);
  const sub = price * preOrderCheckoutQty;
  const delFee = (mode === 'DELIVERY' && sub > 0 && sub < Number(settings.freeDeliveryAbove || 500)) ? Number(settings.defaultDeliveryFee || 40) : 0;
  const total = sub + delFee;
  const payNow = (mode === 'DELIVERY' || ev.payRule === 'UPI_FULL')
    ? total
    : (ev.payRule === 'PART' ? Math.round((total * Number(settings.partPayPercent ?? 50)) / 100) : total);
  document.getElementById('po-co-payable').textContent = delFee > 0 ? `₹${payNow} (incl. ₹${delFee} del)` : `₹${payNow}`;
  syncUpiPayButtonsUI('PREORDER', payNow);
};

window.submitPreOrderBooking = async function() {
  const regOutlet = outletRegistry.find(o => o.id === currentOutletId);
  if (regOutlet && regOutlet.active === false) {
    return showToast('हे आउटलेट सध्या तात्पुरते बंद (Suspended) आहे.', 'error');
  }
  const ev = preOrderEvents.find(e => e.id === activePreOrderCheckoutEventId);
  if (!ev) return;
  const cutDt = parseDateTimeSafe(ev.cutoff);
  if (cutDt && Date.now() > cutDt.getTime()) return showToast('Order cutoff वेळ संपली आहे.', 'error');
  const left = Math.max(0, Number(ev.maxQty || 0) - Number(ev.bookedQty || 0));
  if (preOrderCheckoutQty > left) return showToast(`फक्त ${left} पॅक्स शिल्लक आहेत.`, 'error');

  const mode = document.getElementById('po-co-mode')?.value || 'PICKUP';
  const [vLabel, vPriceStr] = String(document.getElementById('po-co-variant').value || 'Pack|0').split('|');
  const vPrice = Number(vPriceStr || 0);
  const name = String(document.getElementById('po-co-name').value || '').trim();
  const phone = normalizePhone10(document.getElementById('po-co-phone').value || '');
  const addr = String(document.getElementById('po-co-addr').value || '').trim();
  const utrRaw = String(document.getElementById('po-co-utr').value || '').trim();

  if (!name || phone.length !== 10) return showToast('कृपया नाव व वैध 10-अंकी मोबाईल नंबर टाका.', 'error');
  if (mode === 'DELIVERY' && !addr) return showToast('कृपया डिलिव्हरी पत्ता टाका.', 'error');

  const subtotal = vPrice * preOrderCheckoutQty;
  const delivery = (mode === 'DELIVERY' && subtotal < Number(settings.freeDeliveryAbove || 500)) ? Number(settings.defaultDeliveryFee || 40) : 0;
  const total = subtotal + delivery;
  const requireFullUpi = mode === 'DELIVERY' || ev.payRule === 'UPI_FULL';
  const payNow = requireFullUpi ? total : (ev.payRule === 'PART' ? Math.round((total * Number(settings.partPayPercent ?? 50)) / 100) : (utrRaw ? total : 0));

  let validatedUtr = 'CASH';
  if (requireFullUpi || ev.payRule !== 'ANY' || utrRaw) {
    if (!isValidUpiId(settings.upiId)) return showToast('या आउटलेटचा UPI ID वैध नाही.', 'error');
    const chk = validateUpiUtr(utrRaw, orders, tableBookings);
    if (!chk.ok) return showToast(chk.msg, 'error');
    validatedUtr = chk.utr;
  }

  const delDt = ev.deliveryDateTime || ev.deliveryDate || '';
  const newId = 'PRE-' + Date.now().toString(36).slice(-4).toUpperCase() + Math.floor(100 + Math.random() * 900);
  const newOrder = {
    id: newId,
    orderType: 'PREORDER', preOrderEventId: ev.id, preOrderTitle: ev.title,
    preOrderDateTime: delDt,
    preOrderDate: String(delDt).slice(0, 10) || ev.deliveryDate || '',
    preOrderSlot: ev.slot || '',
    date: getLocalDateStr(), createdIso: new Date().toISOString(),
    createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    customerName: name, customerPhone: phone, mode, address: addr,
    isPrepaidDelivery: mode === 'DELIVERY',
    paymentMethod: requireFullUpi ? 'UPI' : (ev.payRule === 'PART' ? 'PART' : (utrRaw ? 'UPI' : 'COD')),
    onlinePaid: payNow, balanceDue: Math.max(0, total - payNow), paymentVerified: false,
    paymentStatus: requireFullUpi ? 'ONLINE_SUBMITTED' : (payNow > 0 ? 'PART_SUBMITTED' : 'PENDING_CASH'),
    utr: validatedUtr,
    items: [{ id: ev.id, name: `${ev.title} (${vLabel})`, price: vPrice, gstPct: getDefaultGstPct(), qty: preOrderCheckoutQty }],
    subtotal, discount: 0, packing: 0, delivery,
    gstAmount: Number((subtotal - subtotal / (1 + getDefaultGstPct() / 100)).toFixed(2)),
    grandTotal: total, status: 'NEW', source: 'PREORDER',
    riderId: '', riderName: '', riderPhone: '', riderType: '', riderFee: 0, poolJobId: '', payoutStatus: ''
  };
  ev.bookedQty = Number(ev.bookedQty || 0) + preOrderCheckoutQty;
  orders.unshift(newOrder);
  lastKnownOrderIds.add(newOrder.id);
  saveLocalSessionOrderId(newOrder.id);

  if (cloudDb) {
    const ref = cloudDb.collection(FIRESTORE_COLLECTIONS.OUTLETS).doc(currentOutletId);
    try {
      await cloudDb.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const data = snap.exists ? snap.data() : {};
        const list = Array.isArray(data.orders) ? [newOrder, ...data.orders.filter(x => x.id !== newOrder.id)] : [newOrder];
        tx.set(ref, { orders: list, preOrderEvents, updatedAt: new Date().toISOString() }, { merge: true });
      });
      safeSetLocal(`arekar_pos_${currentOutletId}_orders`, JSON.stringify(orders));
      safeSetLocal(`arekar_pos_${currentOutletId}_preorders`, JSON.stringify(preOrderEvents));
    } catch {
      persistAllState();
    }
  } else {
    persistAllState();
  }

  closeModal('modal-preorder-checkout');
  renderCustomerPreOrderEvents();
  showToast(`Pre-Order #${newOrder.id} confirmed (₹${total})!`, 'success');
};

function seedDefaultPreOrderDatetimeInputs() {
  const delInp = document.getElementById('po-delivery-dt');
  const cutInp = document.getElementById('po-cutoff-dt');
  if (delInp && !delInp.value) {
    const d = new Date(Date.now() + 2 * 86400000);
    d.setHours(12, 0, 0, 0);
    delInp.value = toLocalDatetimeInputValue(d);
  }
  if (cutInp && !cutInp.value) {
    const c = new Date(Date.now() + 86400000);
    c.setHours(20, 0, 0, 0);
    cutInp.value = toLocalDatetimeInputValue(c);
  }
}

window.addOwnerPreOrderEvent = function() {
  const title = String(document.getElementById('po-title').value || '').trim();
  const deliveryDateTime = String(document.getElementById('po-delivery-dt').value || '').trim();
  const cutoff = String(document.getElementById('po-cutoff-dt').value || '').trim();
  const maxQty = Math.max(1, Number(document.getElementById('po-max-qty').value || 30));
  const payRule = document.getElementById('po-pay-rule').value || 'PART';
  const varStr = String(document.getElementById('po-variants').value || '').trim();

  if (!title) return showToast('Please enter Event / Dish Title.', 'error');
  if (!deliveryDateTime) return showToast('Please select Delivery / Pickup Date & Time.', 'error');
  if (cutoff) {
    const delObj = parseDateTimeSafe(deliveryDateTime);
    const cutObj = parseDateTimeSafe(cutoff);
    if (delObj && cutObj && cutObj.getTime() >= delObj.getTime()) {
      return showToast('Order Cutoff Date & Time must be BEFORE Delivery Date & Time!', 'error');
    }
  }

  const variants = varStr.split(',').map(p => {
    const parts = p.split(':');
    if (parts.length < 2) return null;
    return { label: String(parts[0] || 'Pack').trim(), price: Number(String(parts[1] || '').replace(/[^\d.]/g, '') || 0) };
  }).filter(v => v && v.label && v.price > 0);

  if (!variants.length) {
    return showToast('Enter variants in "PackName:Price" format (e.g., 10 Pc Pkt:400, 20 Pc Pkt:780).', 'error');
  }

  const delObj = parseDateTimeSafe(deliveryDateTime);
  const slot = delObj ? delObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '';
  preOrderEvents.unshift({
    id: 'po_' + Date.now(),
    title,
    deliveryDate: deliveryDateTime.slice(0, 10),
    deliveryDateTime,
    slot,
    cutoff,
    maxQty,
    bookedQty: 0,
    payRule,
    variants,
    active: true
  });
  persistAllState();
  document.getElementById('po-title').value = '';
  renderOwnerPreOrdersPanel();
  showToast('Pre-Order Event published successfully!', 'success');
};

window.deleteOwnerPreOrderEvent = function(i) {
  if (preOrderEvents[i]?.isDemo) settings.demoPreOrderDismissed = true;
  preOrderEvents.splice(i, 1);
  persistAllState();
  renderOwnerPreOrdersPanel();
};

function renderOwnerPreOrdersPanel() {
  seedDefaultPreOrderDatetimeInputs();
  const baseUrl = window.location.href.split('?')[0];
  document.getElementById('owner-preorder-events-list').innerHTML = preOrderEvents.length ? preOrderEvents.map((ev, i) => {
    const link = `${baseUrl}?outlet=${encodeURIComponent(currentOutletId)}&preorder=${encodeURIComponent(ev.id)}`;
    const delDisplay = formatReadableDateTime(ev.deliveryDateTime || ev.deliveryDate, ev.slot);
    const cutDisplay = formatReadableDateTime(ev.cutoff);
    const waText = encodeURIComponent(`🎉 ${ev.title}\n📅 Delivery: ${delDisplay}\n⏳ Order Cutoff: ${cutDisplay}\nBook Here: ${link}`);
    return `
      <div class="preorder-card-distinct rounded-3xl p-4 space-y-2.5 text-xs">
        <div class="flex justify-between gap-2 items-start">
          <h4 class="font-black text-sm text-purple-950">${escapeHtml(ev.title)} ${ev.isDemo ? '<span class="px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 text-[9px] font-black">DEMO</span>' : ''}</h4>
          <span class="px-2 py-0.5 rounded-full bg-white border border-purple-300 text-purple-900 font-black shrink-0">${ev.bookedQty || 0}/${ev.maxQty} Booked</span>
        </div>
        <div>${buildPreOrderDateBadgeHtml(ev.deliveryDateTime || ev.deliveryDate, ev.slot)}</div>
        <p class="text-[11px] font-bold text-red-700">Order Cutoff: ${escapeHtml(cutDisplay)}</p>
        <p class="text-[11px] text-stone-700 font-semibold">Packs: ${(ev.variants || []).map(v => `${escapeHtml(v.label)} ₹${v.price}`).join(' • ')}</p>
        <div class="flex gap-2 flex-wrap">
          <a href="https://wa.me/?text=${waText}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold">📲 WhatsApp Share</a>
          <button type="button" onclick="preOrderEvents[${i}].active=(preOrderEvents[${i}].active===false);persistAllState();renderOwnerPreOrdersPanel()" class="px-3 py-1.5 rounded-xl bg-white border border-purple-300 font-bold">${ev.active !== false ? 'Pause' : 'Activate'}</button>
          <button type="button" onclick="deleteOwnerPreOrderEvent(${i})" class="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold">Delete</button>
        </div>
      </div>`;
  }).join('') : `<p class="col-span-full text-center text-stone-500 p-4 soft-card rounded-2xl">अजून कोणताही Pre-Order इव्हेंट नाही.</p>`;

  const poOrders = orders.filter(o => o.orderType === 'PREORDER' || o.source === 'PREORDER');
  document.getElementById('owner-preorder-orders-list').innerHTML = poOrders.length ? poOrders.map(o => `
    <div class="preorder-card-distinct p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5">
      <div class="space-y-1">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-2 py-0.5 rounded-full bg-purple-800 text-white text-[9px] font-black">📅 SPECIAL PRE-ORDER</span>
          ${buildPreOrderDateBadgeHtml(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot)}
        </div>
        <p class="font-black text-sm text-stone-900">#${escapeHtml(o.id)} • ${escapeHtml(o.customerName)} ${buildPhoneActionHtml(o.customerPhone, o.customerName, true)}</p>
        <p class="text-stone-800 font-semibold">${(o.items || []).map(i => `${escapeHtml(i.name)} ×${i.qty}`).join(', ')}</p>
        <p class="text-[11px] font-bold text-emerald-800">Paid: ₹${o.onlinePaid || 0} • Due: ₹${o.balanceDue || 0} • Status: ${escapeHtml(o.status)}</p>
      </div>
      <div class="flex gap-1.5 flex-wrap">
        <button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','PREPARING');renderOwnerPreOrdersPanel()" class="px-3 py-1.5 rounded-xl bg-amber-500 text-stone-950 font-extrabold">Move to Kitchen</button>
        <button type="button" onclick="updateOrderStatus('${escapeJsSingle(o.id)}','DELIVERED');renderOwnerPreOrdersPanel()" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold">Done</button>
        <button type="button" onclick="printOrderReceipt('${escapeJsSingle(o.id)}','BILL')" class="px-2.5 py-1.5 rounded-xl bg-stone-900 text-white font-extrabold">🖨️</button>
      </div>
    </div>`).join('') : `<p class="text-stone-400">No pre-orders yet.</p>`;
}

window.printBatchSummarySheet = function() {
  const poOrders = orders.filter(o => (o.orderType === 'PREORDER' || o.source === 'PREORDER') && o.status !== 'CANCELLED');
  const totalsMap = {};
  let adv = 0, bal = 0;
  poOrders.forEach(o => {
    adv += Number(o.onlinePaid || 0);
    bal += Number(o.balanceDue || 0);
    (o.items || []).forEach(i => { totalsMap[i.name] = (totalsMap[i.name] || 0) + Number(i.qty || 0); });
  });
  document.getElementById('print-batch-sheet-area').innerHTML = `
    <h2 style="font-size:18px;font-weight:900;margin-bottom:8px;">${escapeHtml(settings.name)} — Pre-Order Batch Preparation Sheet</h2>
    <p style="margin-bottom:12px;">Total Orders: ${poOrders.length} | Advance Collected: ₹${adv} | Balance Due: ₹${bal}</p>
    <h3 style="font-weight:800;margin:8px 0;">Preparation Summary:</h3>
    <ul style="margin-bottom:14px;">${Object.entries(totalsMap).map(([k, v]) => `<li>• ${escapeHtml(k)}: <strong>${v}</strong></li>`).join('')}</ul>
    <table border="1" cellspacing="0" cellpadding="6" style="width:100%;font-size:12px;border-collapse:collapse;">
      <tr><th>Order</th><th>Delivery Date & Time</th><th>Customer</th><th>Phone</th><th>Mode/Address</th><th>Items</th><th>Due ₹</th></tr>
      ${poOrders.map(o => `<tr><td>${escapeHtml(o.id)}</td><td>${escapeHtml(formatReadableDateTime(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot))}</td><td>${escapeHtml(o.customerName)}</td><td>${escapeHtml(o.customerPhone)}</td><td>${escapeHtml(o.mode)} ${escapeHtml(o.address || '')}</td><td>${(o.items || []).map(i => `${escapeHtml(i.name)} ×${i.qty}`).join(', ')}</td><td>₹${o.balanceDue || 0}</td></tr>`).join('')}
    </table>`;
  document.body.classList.add('printing-batch-sheet');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-batch-sheet'), 400);
};

window.exportBatchSummaryCsv = function() {
  const header = ['OrderID', 'Customer', 'Phone', 'DeliveryDateTime', 'Mode', 'Address', 'Items', 'Total', 'AdvancePaid', 'BalanceDue'];
  const rows = [header.map(csvSafeCell).join(',')];
  orders.filter(o => o.orderType === 'PREORDER' || o.source === 'PREORDER').forEach(o => {
    rows.push([
      o.id, o.customerName, o.customerPhone,
      formatReadableDateTime(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot),
      o.mode, o.address || '',
      (o.items || []).map(i => `${i.name} x${i.qty}`).join(';'),
      o.grandTotal, o.onlinePaid || 0, o.balanceDue || 0
    ].map(csvSafeCell).join(','));
  });
  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `PreOrder_Batch_${settings.name}.csv`; a.click();
};
