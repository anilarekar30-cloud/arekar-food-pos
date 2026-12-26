// =========================================================================
// SMART VOICE ORDERING (मराठी / हिन्दी / EN + AUTO-QUANTITY + POPUP)
// =========================================================================
window.setVoiceLanguage = function(lang) {
  voiceLang = lang;
  const map = { 'mr-IN': 'mr', 'hi-IN': 'hi', 'en-IN': 'en' };
  ['cust', 'waiter'].forEach(prefix => {
    ['mr', 'hi', 'en'].forEach(k => {
      const el = document.getElementById(`vlang-${prefix}-${k}`);
      if (!el) return;
      const active = map[lang] === k;
      el.className = active
        ? 'px-2 py-1 rounded-lg text-[10px] font-extrabold bg-stone-900 text-white'
        : 'px-2 py-1 rounded-lg text-[10px] font-extrabold text-stone-700';
    });
  });
};

function parseVoiceQuantity(raw = '') {
  const s = String(raw || '').toLowerCase();
  const numMatch = s.match(/\b(\d+)\b/);
  if (numMatch) return Math.min(20, Math.max(1, parseInt(numMatch[1], 10)));
  const words = [
    [['एक', 'ek', 'one'], 1],
    [['दोन', 'दो', 'don', 'do', 'two'], 2],
    [['तीन', 'tin', 'teen', 'three'], 3],
    [['चार', 'char', 'four'], 4],
    [['पाच', 'पांच', 'pach', 'paanch', 'five'], 5],
    [['सहा', 'छह', 'saha', 'chhe', 'six'], 6]
  ];
  for (const [tokens, q] of words) {
    if (tokens.some(t => s.includes(t))) return q;
  }
  return 1;
}

function normalizePhonetic(str = '') {
  return String(str || '').toLowerCase()
    .replace(/पनीर/g, 'paneer').replace(/टिक्का/g, 'tikka').replace(/पिझ्झा|पिज़्ज़ा/g, 'pizza')
    .replace(/बर्गर/g, 'burger').replace(/चहा|चाय/g, 'tea').replace(/कॉफी/g, 'coffee')
    .replace(/वडा पाव|वडापाव/g, 'vada pav').replace(/मिसळ/g, 'misal').replace(/बिर्याणी|बिरयानी/g, 'biryani')
    .replace(/चिकन/g, 'chicken').replace(/नूडल्स/g, 'noodles').replace(/पास्ता/g, 'pasta')
    .replace(/पोळी|चपाती/g, 'chapati').replace(/ताक|छाछ/g, 'butter milk')
    .replace(/फ्राईज|फ्राइज/g, 'fries').replace(/समोसा/g, 'samosa').replace(/कोक|कोका/g, 'coca')
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

window.startVoiceOrder = function(ctx = 'customer') {
  voiceContext = ctx;
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return showToast('तुमच्या ब्राउझरमध्ये Voice Order उपलब्ध नाही (Chrome वापरा).', 'error');
  const rec = new Rec();
  rec.lang = voiceLang;
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  showToast('🎤 बोला... (उदा. "पनीर टिक्का", "दोन चहा", "2 Pizza")', 'info');
  rec.onresult = ev => {
    const transcript = ev.results?.[0]?.[0]?.transcript || '';
    openVoiceMatchPopup(transcript);
  };
  rec.onerror = () => showToast('आवाज समजला नाही, कृपया पुन्हा प्रयत्न करा.', 'error');
  rec.start();
};

function openVoiceMatchPopup(transcript) {
  const qty = parseVoiceQuantity(transcript);
  const norm = normalizePhonetic(transcript);
  const tokens = norm.split(' ').filter(t => t.length >= 2 && !['ek', 'don', 'do', 'teen', 'tin', 'char', 'pach', 'one', 'two', 'three', 'four', 'five'].includes(t));
  const candidates = menu.filter(m => m && m.enabled !== false && m.available !== false);
  const scored = candidates.map(m => {
    const hay = `${normalizePhonetic(m.name)} ${normalizePhonetic(m.marathi)} ${String(m.name || '').toLowerCase()} ${String(m.marathi || '').toLowerCase()}`;
    let score = 0;
    tokens.forEach(tk => { if (hay.includes(tk)) score += 1; });
    if (norm && hay.includes(norm)) score += 2;
    return { item: m, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);

  voiceMatchesDraft = scored.map((s, i) => ({ item: s.item, qty, selected: i === 0 }));
  document.getElementById('voice-transcript-lbl').textContent = `तुम्ही म्हणालात: "${transcript}" (Qty: ${qty})`;
  const listEl = document.getElementById('voice-matches-list');
  listEl.innerHTML = voiceMatchesDraft.length ? voiceMatchesDraft.map((d, idx) => `
    <label class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-stone-50 border border-stone-200 cursor-pointer">
      <div class="flex items-center gap-2 min-w-0">
        <input type="checkbox" ${d.selected ? 'checked' : ''} onchange="voiceMatchesDraft[${idx}].selected=this.checked" class="w-4 h-4 accent-emerald-600" />
        <div class="min-w-0">
          <p class="font-black text-stone-900 truncate">${escapeHtml(d.item.name)}</p>
          <p class="text-[11px] text-stone-500">₹${d.item.price} • ${escapeHtml(d.item.marathi || '')}</p>
        </div>
      </div>
      <input type="number" min="1" max="20" value="${d.qty}" onchange="voiceMatchesDraft[${idx}].qty=Math.max(1,Number(this.value||1))" class="w-14 px-2 py-1 rounded-lg border bg-white text-center font-black" />
    </label>
  `).join('') : `<p class="text-center text-stone-500 py-4">कोणतेही जुळणारे पदार्थ सापडले नाहीत. कृपया पुन्हा बोला किंवा सर्च बॉक्स वापरा.</p>`;
  document.getElementById('modal-voice-match')?.classList.remove('hidden');
}

window.confirmAddVoiceMatchedItems = function() {
  const chosen = voiceMatchesDraft.filter(d => d.selected);
  if (!chosen.length) return showToast('कृपया किमान एक पदार्थ निवडा.', 'error');
  chosen.forEach(d => {
    if (voiceContext === 'waiter') {
      const ex = waiterCart.find(c => c.id === d.item.id);
      if (ex) ex.qty += d.qty;
      else waiterCart.push({ id: d.item.id, name: d.item.name, price: d.item.price, packing: 0, gstPct: Number(d.item.gstPct ?? getDefaultGstPct()), qty: d.qty });
    } else {
      for (let i = 0; i < d.qty; i++) addToCart(d.item.id, true);
    }
  });
  closeModal('modal-voice-match');
  if (voiceContext === 'waiter') renderWaiterPortal();
  else { renderCartItems(); renderCustomerMenu(); }
  showToast(`✅ ${chosen.length} पदार्थ ऑर्डरमध्ये जोडले गेले!`, 'success');
};
