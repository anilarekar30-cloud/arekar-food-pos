// =========================================================================
// GST & DAILY SALES REPORTS, CSV EXPORTS, TAX INVOICE / KOT & QR SHARE
// =========================================================================
function classifyOrderSaleType(o) {
  if (o.orderType === 'PREORDER' || o.source === 'PREORDER') return 'PREORDER';
  if (String(o.id || '').startsWith('POS-') || o.source === 'POS') return o.mode === 'DINEIN' ? 'DINEIN' : 'COUNTER';
  if (o.mode === 'DINEIN') return 'DINEIN';
  return 'ONLINE';
}

window.renderGstReportsPanel = function() {
  const validOrders = orders.filter(o => o.status !== 'CANCELLED');
  const gross = validOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const gst = validOrders.reduce((s, o) => s + Number(o.gstAmount ?? (Number(o.grandTotal || 0) - Number(o.grandTotal || 0) / 1.05)), 0);
  document.getElementById('rep-total-sales').textContent = `₹${gross}`;
  document.getElementById('rep-total-gst').textContent = `₹${gst.toFixed(2)}`;
  document.getElementById('rep-total-orders').textContent = String(validOrders.length);
  document.getElementById('rep-gstin-display').textContent = settings.gstNo || 'Not Set';
  document.getElementById('rep-fssai-display').textContent = settings.fssaiNo || 'Not Set';

  const regMeta = outletRegistry.find(o => o.id === currentOutletId) || {};
  const curMonth = getLocalMonthStr();
  const cStats = getOutletMonthlyCommissionStats(currentOutletId, curMonth);
  document.getElementById('rep-comm-due').textContent = `₹${cStats.cappedCommission} / ₹${cStats.cap}`;
  document.getElementById('rep-reg-status').textContent = `Reg Fee ₹${regMeta.regFee ?? 1500} • ${regMeta.regFeePaid ? 'PAID ✅' : 'PENDING ⏳'}`;

  const byDate = {};
  validOrders.forEach(o => {
    const dt = o.date || 'Unknown';
    if (!byDate[dt]) byDate[dt] = { count: 0, counter: 0, dine: 0, online: 0, preorder: 0, gross: 0, gst: 0, commBase: 0 };
    const st = classifyOrderSaleType(o), amt = Number(o.grandTotal || 0);
    byDate[dt].count += 1; byDate[dt].gross += amt;
    byDate[dt].gst += Number(o.gstAmount ?? (amt - amt / 1.05));
    if (st === 'COUNTER') byDate[dt].counter += amt;
    else if (st === 'DINEIN') byDate[dt].dine += amt;
    else if (st === 'PREORDER') { byDate[dt].preorder += amt; byDate[dt].commBase += amt; }
    else { byDate[dt].online += amt; byDate[dt].commBase += amt; }
  });
  const dates = Object.keys(byDate).sort().reverse();
  document.getElementById('rep-daily-breakdown-body').innerHTML = dates.length ? dates.map(dt => {
    const r = byDate[dt];
    const comm = Math.round((r.commBase * cStats.pct) / 100);
    return `<tr class="border-b border-stone-100 hover:bg-stone-50">
      <td class="p-2 font-black">${escapeHtml(dt)}</td>
      <td class="p-2">${r.count}</td>
      <td class="p-2 font-bold">₹${r.counter}</td>
      <td class="p-2 font-bold text-purple-800">₹${r.dine}</td>
      <td class="p-2 font-bold text-emerald-700">₹${r.online}</td>
      <td class="p-2 font-bold text-amber-700">₹${r.preorder}</td>
      <td class="p-2 font-black">₹${r.gross}</td>
      <td class="p-2">₹${r.gst.toFixed(2)}</td>
      <td class="p-2 font-extrabold text-orange-700">₹${comm}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="9" class="p-4 text-center text-stone-400">No sales data yet.</td></tr>`;

  const q = String(document.getElementById('rep-filter-search')?.value || '').trim().toLowerCase();
  const tFilt = document.getElementById('rep-filter-type')?.value || 'ALL';
  const dFilt = document.getElementById('rep-filter-date')?.value || '';
  const ledRows = validOrders.filter(o => {
    const st = classifyOrderSaleType(o);
    const hay = `${o.id} ${o.customerName || ''} ${o.customerPhone || ''}`.toLowerCase();
    return (!q || hay.includes(q)) && (tFilt === 'ALL' || st === tFilt) && (!dFilt || o.date === dFilt);
  });
  document.getElementById('rep-customer-ledger-body').innerHTML = ledRows.length ? ledRows.map(o => {
    const st = classifyOrderSaleType(o);
    const ogst = Number(o.gstAmount ?? (Number(o.grandTotal || 0) - Number(o.grandTotal || 0) / 1.05));
    return `<tr class="border-b border-stone-100 hover:bg-stone-50 ${st === 'PREORDER' ? 'bg-purple-50/70' : ''}">
      <td class="p-2 font-mono font-bold">${escapeHtml(o.id)}</td>
      <td class="p-2">${escapeHtml(o.date)}</td>
      <td class="p-2 font-bold">${escapeHtml(o.customerName)}</td>
      <td class="p-2">${buildPhoneActionHtml(o.customerPhone, o.customerName, true)}</td>
      <td class="p-2 font-extrabold ${st === 'PREORDER' ? 'text-purple-800' : ''}">${st}</td>
      <td class="p-2">${escapeHtml(o.paymentMethod)}</td>
      <td class="p-2 font-black">₹${o.grandTotal}</td>
      <td class="p-2">₹${ogst.toFixed(2)}</td>
      <td class="p-2"><button type="button" onclick="printOrderReceipt('${escapeJsSingle(o.id)}','BILL')" class="px-2 py-0.5 rounded bg-stone-900 text-white font-bold">🖨️</button></td>
    </tr>`;
  }).join('') : `<tr><td colspan="9" class="p-4 text-center text-stone-400">No matching records.</td></tr>`;
};

window.exportDailyCommissionCsv = function() {
  const regMeta = outletRegistry.find(o => o.id === currentOutletId) || {};
  const pct = Number(regMeta.commissionPct ?? 4);
  const rows = ['Date,Orders,CounterSale,TableDineSale,OnlineSale,PreOrderSale,GrossSales,GSTAmount,EstCommissionPct,EstCommission'];
  const byDate = {};
  orders.filter(o => o.status !== 'CANCELLED').forEach(o => {
    const dt = o.date || 'Unknown';
    if (!byDate[dt]) byDate[dt] = { count: 0, counter: 0, dine: 0, online: 0, preorder: 0, gross: 0, gst: 0, commBase: 0 };
    const st = classifyOrderSaleType(o), amt = Number(o.grandTotal || 0);
    byDate[dt].count++; byDate[dt].gross += amt;
    byDate[dt].gst += Number(o.gstAmount ?? (amt - amt / 1.05));
    if (st === 'COUNTER') byDate[dt].counter += amt;
    else if (st === 'DINEIN') byDate[dt].dine += amt;
    else if (st === 'PREORDER') { byDate[dt].preorder += amt; byDate[dt].commBase += amt; }
    else { byDate[dt].online += amt; byDate[dt].commBase += amt; }
  });
  Object.keys(byDate).sort().forEach(dt => {
    const r = byDate[dt];
    rows.push([dt, r.count, r.counter, r.dine, r.online, r.preorder, r.gross, r.gst.toFixed(2), pct + '%', Math.round(r.commBase * pct / 100)].map(csvSafeCell).join(','));
  });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' }));
  a.download = `${settings.name.replace(/\s+/g, '_')}_Daily_Sales_Comm.csv`; a.click();
};

window.exportGstCsvReport = function() {
  const rows = ['OrderID,Date,CustomerName,Mobile,SaleType,PaymentMode,Subtotal,GSTAmount,GrandTotal'];
  orders.filter(o => o.status !== 'CANCELLED').forEach(o => {
    const ogst = Number(o.gstAmount ?? (Number(o.grandTotal || 0) - Number(o.grandTotal || 0) / 1.05)).toFixed(2);
    rows.push([o.id, o.date, o.customerName, o.customerPhone, classifyOrderSaleType(o), o.paymentMethod, o.subtotal, ogst, o.grandTotal].map(csvSafeCell).join(","));
  });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' }));
  a.download = `${settings.name.replace(/\s+/g, '_')}_GST_Ledger.csv`; a.click();
};

// Printable TAX INVOICE (with GSTIN + FSSAI + Item-wise GST) & KOT
window.printOrderReceipt = function(orderId, type = 'BILL') {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  const isPo = o.orderType === 'PREORDER' || o.source === 'PREORDER';
  const area = document.getElementById('print-receipt-area');
  if (type === 'KOT') {
    area.innerHTML = `<div style="font-family:monospace;font-size:13px;">
      <h3 style="text-align:center;font-weight:900;">*** ${isPo ? 'PRE-ORDER ' : ''}KOT ***</h3>
      <p><strong>${escapeHtml(settings.name)}</strong></p>
      <p>Order: #${escapeHtml(o.id)} | Mode: ${escapeHtml(o.mode)} ${escapeHtml(o.tableName || '')}</p>
      ${isPo ? `<p style="font-weight:900;">Delivery: ${escapeHtml(formatReadableDateTime(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot))}</p>` : ''}
      ${o.waiterNo ? `<p>Waiter: #${o.waiterNo} ${escapeHtml(o.waiterName || '')}</p>` : ''}
      <hr style="margin:6px 0;"/>
      ${(o.items || []).map(i => `<p style="font-weight:700;">${i.qty} x ${escapeHtml(i.name)}</p>`).join('')}
    </div>`;
  } else {
    const totalGst = Number(o.gstAmount ?? calcOrderGstBreakdown(o.items || [])).toFixed(2);
    area.innerHTML = `<div style="font-family:Inter,Arial,sans-serif;font-size:12px;color:#000;">
      <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;">
        <h2 style="font-size:16px;font-weight:900;margin:0;">${escapeHtml(settings.name)}</h2>
        <p style="margin:2px 0;">${escapeHtml(settings.address || '')}</p>
        <p style="margin:2px 0;">Ph: ${escapeHtml(settings.phone || '')}</p>
        ${settings.gstNo ? `<p style="margin:2px 0;font-weight:800;">GSTIN: ${escapeHtml(settings.gstNo)}</p>` : ''}
        ${settings.fssaiNo ? `<p style="margin:2px 0;font-weight:800;">FSSAI Lic No: ${escapeHtml(settings.fssaiNo)}</p>` : ''}
        <p style="margin:4px 0 0;font-weight:900;">${isPo ? 'PRE-ORDER ' : ''}TAX INVOICE (Inclusive GST)</p>
      </div>
      <p><strong>Bill #:</strong> ${escapeHtml(o.id)} | <strong>Date:</strong> ${escapeHtml(o.date)} ${escapeHtml(o.createdAt || '')}</p>
      ${isPo ? `<p><strong>Delivery Date:</strong> ${escapeHtml(formatReadableDateTime(o.preOrderDateTime || o.preOrderDate, o.preOrderSlot))}</p>` : ''}
      <p><strong>Customer:</strong> ${escapeHtml(o.customerName)} (${escapeHtml(o.customerPhone)})</p>
      <p><strong>Mode:</strong> ${escapeHtml(o.mode)} ${o.tableName ? `• ${escapeHtml(o.tableName)}` : ''}</p>
      ${o.address ? `<p><strong>Addr:</strong> ${escapeHtml(o.address)}</p>` : ''}
      <table style="width:100%;border-top:1px dashed #000;border-bottom:1px dashed #000;margin:8px 0;font-size:11px;">
        <thead><tr><th align="left">Item</th><th align="center">Qty</th><th align="right">GST%</th><th align="right">Amt</th></tr></thead>
        <tbody>${(o.items || []).map(i => `<tr><td>${escapeHtml(i.name)}</td><td align="center">${i.qty}</td><td align="right">${i.gstPct ?? getDefaultGstPct()}%</td><td align="right">₹${i.price * i.qty}</td></tr>`).join('')}</tbody>
      </table>
      <p style="display:flex;justify-content:space-between;"><span>Subtotal:</span><span>₹${o.subtotal}</span></p>
      ${Number(o.discount || 0) > 0 ? `<p style="display:flex;justify-content:space-between;"><span>Discount/Deposit:</span><span>-₹${o.discount}</span></p>` : ''}
      ${Number(o.packing || 0) > 0 ? `<p style="display:flex;justify-content:space-between;"><span>Packing:</span><span>₹${o.packing}</span></p>` : ''}
      ${Number(o.delivery || 0) > 0 ? `<p style="display:flex;justify-content:space-between;"><span>Delivery:</span><span>₹${o.delivery}</span></p>` : ''}
      <p style="display:flex;justify-content:space-between;font-size:11px;"><span>Incl. GST Total:</span><span>₹${totalGst}</span></p>
      <p style="display:flex;justify-content:space-between;font-size:15px;font-weight:900;border-top:1px solid #000;padding-top:4px;margin-top:4px;"><span>GRAND TOTAL:</span><span>₹${o.grandTotal}</span></p>
      <p style="margin-top:6px;text-align:center;font-size:11px;">Pay: ${escapeHtml(o.paymentMethod)} • Thank You! Visit Again 🙏</p>
    </div>`;
  }
  document.body.classList.add('printing-receipt');
  window.print();
  setTimeout(() => document.body.classList.remove('printing-receipt'), 400);
};

window.openQrShareModal = function(customUrl = null) {
  const url = customUrl || (currentRole === 'marketplace' ? window.location.href.split('?')[0] : `${window.location.href.split('?')[0]}?outlet=${encodeURIComponent(currentOutletId)}`);
  document.getElementById('qr-modal-url').textContent = url;
  document.getElementById('qr-modal-image').src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}`;
  document.getElementById('modal-qr')?.classList.remove('hidden');
};
