// =========================================================================
// UPI CLEAN, VALIDATION, STRICT UTR CHECK & PAY URI HELPERS
// =========================================================================
// UPI Clean Helpers (Fixes %40 encoding, mc=5814 mismatch & unsigned tr= risk blocks!)
function cleanUpiId(raw = '') {
  return String(raw || '').replace(/[\s\u200B-\u200D\uFEFF]+/g, '').trim().toLowerCase();
}

function isValidUpiId(upi = '') {
  const c = cleanUpiId(upi);
  return /^[a-z0-9.\-_]{2,}@[a-z0-9.\-]{2,}$/i.test(c);
}

function buildUpiPayUri(upiId, payeeName, amount, trRef = '', accountType = null, forceStatic = false, includeAmount = null) {
  const pa = cleanUpiId(upiId) || 'arekarfood@upi';
  const pn = encodeURIComponent(String(payeeName || 'Food Outlet').replace(/[^\w\s.\-]/g, '').trim().slice(0, 40) || 'Food Outlet');
  const effectiveType = accountType || (typeof settings !== 'undefined' && settings.upiAccountType) || 'PERSONAL';
  const numericAmt = Number(amount || 0);
  const shouldIncludeAm = !forceStatic && numericAmt > 0 && (includeAmount !== null ? Boolean(includeAmount) : effectiveType === 'MERCHANT');
  let uri = `upi://pay?pa=${pa}&pn=${pn}`;
  if (shouldIncludeAm) uri += `&am=${numericAmt.toFixed(2)}`;
  uri += `&cu=INR`;
  if (effectiveType === 'MERCHANT' && !forceStatic && trRef) uri += `&tr=${encodeURIComponent(trRef)}`;
  return uri;
}

// Strict UTR format (8-22 alphanumeric) + duplicate check across active orders/bookings
function validateUpiUtr(utrRaw, existingOrders = orders, existingBookings = tableBookings) {
  const utr = String(utrRaw || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{8,22}$/.test(utr)) {
    return { ok: false, msg: 'कृपया वैध 8–22 अक्षरी/अंकी UPI UTR / Ref No. टाका.' };
  }
  const oList = Array.isArray(existingOrders) ? existingOrders : [];
  const dupOrder = oList.find(o => o && o.status !== 'CANCELLED' && o.utr && String(o.utr).toUpperCase() === utr);
  if (dupOrder) {
    return { ok: false, msg: `हा UTR (#${dupOrder.id}) आधीच वापरलेला आहे. कृपया योग्य UTR टाका.` };
  }
  const bList = Array.isArray(existingBookings) ? existingBookings : [];
  const dupBk = bList.find(b => b && b.status !== 'CANCELLED_REFUNDED' && b.utr && b.utr !== 'FREE' && String(b.utr).toUpperCase() === utr);
  if (dupBk) {
    return { ok: false, msg: `हा UTR (Booking #${dupBk.id}) आधीच वापरलेला आहे.` };
  }
  return { ok: true, utr };
}
