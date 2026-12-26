// =========================================================================
// CORE UTILITIES: Safe Storage, HTML Escape, IST Date, CSV Safe, Phone/WA,
// DateTime, Schedule, Audio Chime, Image Compress, Toast & Reliable Copy
// =========================================================================
function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw === 'null' || raw === 'undefined') return fallback;
    const parsed = JSON.parse(raw);
    return (parsed === null || parsed === undefined) ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function safeSetLocal(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch (err) {
    console.warn('localStorage write skipped:', key, err);
  }
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function escapeJsSingle(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, ' ');
}

function format12HourTime(hhmm = '') {
  const s = String(hhmm || '');
  if (!s || !s.includes(':')) return s;
  const [hStr, mStr] = s.split(':');
  let h = parseInt(hStr, 10);
  if (isNaN(h)) return s;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}

// Unified DateTime Helpers (Supports both new datetime-local & legacy date+slot records)
function toLocalDatetimeInputValue(dateObj) {
  const d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseDateTimeSafe(dateTimeStr, fallbackTime = '12:00') {
  if (!dateTimeStr) return null;
  const s = String(dateTimeStr).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) {
    const dt = new Date(s.slice(0, 16) + ':00');
    return isNaN(dt.getTime()) ? null : dt;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const t = String(fallbackTime || '12:00').match(/(\d{1,2}):(\d{2})/);
    let hh = t ? Number(t[1]) : 12;
    const mm = t ? t[2] : '00';
    if (/pm/i.test(fallbackTime) && hh < 12) hh += 12;
    if (/am/i.test(fallbackTime) && hh === 12) hh = 0;
    const dt = new Date(`${s}T${String(Math.min(23, hh)).padStart(2, '0')}:${mm}:00`);
    return isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(s);
  return isNaN(dt.getTime()) ? null : dt;
}

function formatReadableDateTime(dateTimeVal, legacySlot = '') {
  const s = String(dateTimeVal || '').trim();
  if (!s) return legacySlot || '-';
  const dt = parseDateTimeSafe(s);
  if (!dt) return `${s}${legacySlot ? ' • ' + legacySlot : ''}`;
  const dStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const hasTime = s.includes('T') || (s.includes(':') && !/^\d{4}-\d{2}-\d{2}$/.test(s));
  if (!hasTime && legacySlot) return `${dStr} • ${legacySlot}`;
  if (!hasTime) return dStr;
  const tStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${dStr}, ${tStr}`;
}

// Smart Urgency Animated Pre-Order Delivery Date Badge
function buildPreOrderDateBadgeHtml(dateStr, legacySlot = '') {
  const dt = parseDateTimeSafe(dateStr, legacySlot);
  const label = formatReadableDateTime(dateStr, legacySlot);
  if (!dt) {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-700 text-white text-[11px] font-black shadow-sm">📅 ${escapeHtml(label)}</span>`;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
  const hasTime = String(dateStr || '').includes('T');
  const timeOnly = hasTime
    ? dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : (legacySlot || '');

  if (diffDays < 0) {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-900 text-amber-200 text-[11px] font-black shadow-sm">⚠️ Date Passed: ${escapeHtml(label)}</span>`;
  }
  if (diffDays === 0) {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-600 text-white text-[11px] font-black shadow-md ring-2 ring-red-300 preorder-urgent-pulse">🚨 आज डिलिव्हरी!${timeOnly ? ' • ' + escapeHtml(timeOnly) : ''}</span>`;
  }
  if (diffDays === 1) {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-600 text-white text-[11px] font-black shadow-md ring-2 ring-amber-300 preorder-urgent-pulse">⏰ उद्या डिलिव्हरी!${timeOnly ? ' • ' + escapeHtml(timeOnly) : ''}</span>`;
  }
  return `<span class="inline-flex items-center gap-1.5 flex-wrap px-2.5 py-1 rounded-xl bg-purple-700 text-white text-[11px] font-black shadow-sm border border-purple-400/50"><span>📅 ${escapeHtml(label)}</span><span class="px-1.5 py-0.5 rounded-md bg-amber-300 text-stone-950 text-[9px] font-black">${diffDays} दिवस बाकी</span></span>`;
}

// Safe Click-to-Call (tel:) & WhatsApp Link Helper (ignores dummy 0000000000 numbers)
function getValidIndianDialDigits(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return '';
  let core = digits;
  if (core.length === 12 && core.startsWith('91')) core = core.slice(2);
  else if (core.length === 11 && core.startsWith('0')) core = core.slice(1);
  if (core.length !== 10 || /^0+$/.test(core)) return '';
  return core;
}

function buildPhoneActionHtml(rawPhone, customerName = '', compact = false) {
  const core = getValidIndianDialDigits(rawPhone);
  if (!core) {
    const clean = String(rawPhone || '').trim();
    return `<span class="text-stone-400 font-semibold">${(clean && !/^0+$/.test(clean.replace(/\D/g, ''))) ? escapeHtml(clean) : 'No Phone'}</span>`;
  }
  const telHref = `tel:+91${core}`;
  const waMsg = encodeURIComponent(`नमस्कार ${customerName || ''}, ${settings.name || 'Food Outlet'} मधून तुमच्या ऑर्डरबाबत संपर्क साधत आहोत.`);
  const waHref = `https://wa.me/91${core}?text=${waMsg}`;
  if (compact) {
    return `<span class="inline-flex items-center gap-1 flex-wrap">
      <a href="${telHref}" onclick="event.stopPropagation()" title="Tap to Call" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-mono font-extrabold hover:underline">📞 ${core}</a>
      <a href="${waHref}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="WhatsApp" class="inline-flex items-center px-1.5 py-0.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-[9px] font-black">WA</a>
    </span>`;
  }
  return `<span class="inline-flex items-center gap-1.5 flex-wrap">
    <a href="${telHref}" onclick="event.stopPropagation()" title="Tap to Call Customer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-mono font-black transition">📞 ${core}</a>
    <a href="${waHref}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="WhatsApp Message" class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-green-600 hover:bg-green-700 text-white text-[10px] font-extrabold transition">💬 WA</a>
  </span>`;
}

function isOutletOpenNowBySchedule(oSet = {}) {
  if (oSet.isOpen === false) return { open: false, reason: 'CLOSED' };
  const now = new Date();
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()];
  if (oSet.weeklyOff && oSet.weeklyOff !== 'NONE' && String(oSet.weeklyOff).toLowerCase() === dayName.toLowerCase()) {
    return { open: false, reason: `WEEKLY OFF (${dayName})` };
  }
  if (oSet.openTime && oSet.closeTime && String(oSet.openTime).includes(':') && String(oSet.closeTime).includes(':')) {
    const [oh, om] = String(oSet.openTime).split(':').map(Number);
    const [ch, cm] = String(oSet.closeTime).split(':').map(Number);
    if (!isNaN(oh) && !isNaN(ch)) {
      const openM = oh * 60 + (om || 0);
      const closeM = ch * 60 + (cm || 0);
      const curM = now.getHours() * 60 + now.getMinutes();
      const inside = closeM >= openM
        ? (curM >= openM && curM <= closeM)
        : (curM >= openM || curM <= closeM);
      if (!inside) {
        return { open: false, reason: `OPENS ${format12HourTime(oSet.openTime)}` };
      }
    }
  }
  return { open: true, reason: 'OPEN' };
}

function playAlertChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {}
}

function compressImageFile(file, maxDim = 420, quality = 0.72, callback) {
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w >= h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
        else { w = Math.round(w * (maxDim / h)); h = maxDim; }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      callback(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => callback(ev.target.result);
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

// IST / Local Timezone Date Helpers (avoids UTC midnight date-shift bugs)
function getLocalDateStr(d = new Date()) {
  const dt = d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function getLocalMonthStr(d = new Date()) {
  return getLocalDateStr(d).slice(0, 7);
}

// Normalize Indian mobile number to 10 digits
function normalizePhone10(raw = '') {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (d.length === 11 && d.startsWith('0')) return d.slice(1);
  return d.length >= 10 ? d.slice(-10) : d;
}

// CSV Formula-Injection Safe Cell Escaping (RFC 4180 + leading = + - @ guard)
function csvSafeCell(val) {
  const s = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function getOutletNameById(oid) {
  const meta = (typeof outletRegistry !== 'undefined' && Array.isArray(outletRegistry))
    ? outletRegistry.find(o => o.id === oid) : null;
  if (oid === currentOutletId && typeof settings !== 'undefined' && settings && settings.name) return settings.name;
  return (meta && meta.name) ? meta.name : String(oid || 'Outlet');
}

function saveLocalSessionOrderId(orderId) {
  if (!orderId) return;
  mySessionOrderIds.add(orderId);
  safeSetLocal('arekar_my_order_ids_v1', JSON.stringify([...mySessionOrderIds].slice(-40)));
}

window.showToast = function(msg, type = 'info') {
  const banner = document.getElementById('toast-banner');
  if (!banner) return;
  banner.textContent = msg;
  banner.className = `fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-2xl text-xs font-extrabold shadow-xl border max-w-[92vw] text-center ${
    type === 'error' ? 'bg-red-600 text-white border-red-400' :
    type === 'success' ? 'bg-emerald-600 text-white border-emerald-400' :
    'bg-stone-900 text-white border-stone-700'
  }`;
  banner.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => banner.classList.add('hidden'), 3600);
};

// Reliable clipboard copy (Clipboard API + execCommand return check)
window.copyTextValue = function(text, successMsg = 'Copied!') {
  const val = String(text || '');
  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.setAttribute('readonly', '');
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) showToast(successMsg, 'success');
      else showToast('कृपया स्वतः कॉपी करा: ' + val, 'info');
    } catch {
      showToast('Copy failed — कृपया स्वतः कॉपी करा.', 'error');
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(() => showToast(successMsg, 'success')).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
};
