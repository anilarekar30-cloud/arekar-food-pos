# Dahanu Food Market Place — Modular v2.8.0

ही रचना तुमच्या मूळ `v2.7` सिंगल-फाईल् (`index.html`, 6,423 ओळी) मधील **सर्व जुनी वैशिष्ट्ये, QR लिंक्स (`?outlet=`, `?table=`, `?preorder=`), `localStorage` कीज आणि Firebase Cloud सिंक** जशीच्या तशी सुरक्षित ठेवून तयार केली आहे, आणि त्यात सर्व **v2.8 बदल** थेट संबंधित मॉड्यूल्समध्ये एकत्रित केले आहेत.

**सगळ्यांसाठी एकच लिंक कायम राहते:** ग्राहक, दुकानदार, किचन, वेटर, राइडर आणि सुपर अ‍ॅडमिन या सर्वांसाठी नेहमीप्रमाणे एकच `index.html` URL वापरला जातो.

---

## 📁 Project Folder Structure (एकूण 39 फाईल्स)

```text
arekar-food-pos/
├── index.html                  # मुख्य SPA HTML सांगाडा आणि Script लोडर
├── README.md                   # प्रोजेक्ट डॉक्युमेंटेशन आणि मॉड्यूल मार्गदर्शक
├── firestore.rules             # Firebase Firestore नियमांची संदर्भ प्रत
├── assets/
│   ├── fallback/
│   │   └── default-dish.svg    # डिश फोटो लोड न झाल्यास ऑफलाइन प्लेसहोल्डर
│   └── logos/
│       └── default-logo.svg    # आउटलेट डिफॉल्ट लोगो
├── config/
│   ├── firebase-config.js      # FIREBASE_CONFIG व कलेक्शन नावे
│   └── app-constants.js        # App आवृत्ती, डिफॉल्ट आउटलेट्स व फी
├── css/
│   ├── styles.css              # कस्टम CSS, अ‍ॅनिमेशन्स व Payout बॅजेस
│   └── print.css               # Tax Invoice, KOT, Batch Sheet व Rider PDF स्टाईल्स
└── js/
    ├── app-init.js             # App Bootstrap व कीबोर्ड शॉर्टकट्स
    ├── core/
    │   ├── utils.js            # Storage, Escape, IST Date, CSV Safe, Phone/WA, Toast
    │   ├── upi.js              # UPI Validation, Strict/Duplicate UTR व URI helpers
    │   ├── state.js            # Global State, Feature Gating, Multi-Cart व Load/Save
    │   └── firebase-sync.js    # Cloud Firestore Listeners व Atomic Transactions
    ├── data/
    │   ├── dish-images.js      # ऑटोमॅटिक डिश इमेज शोध आणि SVG फॉलबॅक
    │   ├── prefilled-menu.js   # Standard Pre-Filled Master Menu लायब्ररी
    │   └── demo-seed.js        # डेमो Featured Ads व Pre-Order इव्हेंट्स
    ├── customer/
    │   ├── marketplace.js      # सर्व आउटलेट्स, सर्च, Featured Ads, GPS व Google Map
    │   ├── storefront.js       # आउटलेट मेनू, कार्ट, 100% Prepaid Delivery व चेकआउट
    │   ├── preorders.js        # Special Occasion Pre-Orders व बॅच शीट
    │   ├── bookings.js         # Interactive टेबल बुकिंग व Deposit Credit गार्ड
    │   ├── reviews.js          # Verified ग्राहक रिव्ह्यूज व स्टार रेटिंग्ज
    │   └── tracker.js          # Privacy-safe ऑर्डर ट्रॅकर (5-Step प्रोग्रेस बार)
    ├── outlets/
    │   ├── menu-manager.js     # Menu CRUD, GST %, Photo Fixer व Bulk CSV Import
    │   ├── offers.js           # प्रमोशनल स्कीम्स, कॉम्बो ऑफर्स व सवलत नियम
    │   ├── tables-qr.js        # Dine-In फ्लोअर, बिल क्लोज व टेबल QR लिंक्स
    │   └── settings.js         # Timings, GST/FSSAI, UPI/QR, Logo Fit व JSON Backup
    ├── orders/
    │   ├── live-orders.js      # Live ऑर्डर्स, Verify UPI, Rider Assign व Pool Push
    │   ├── walkin-pos.js       # काउंटर Walk-In POS बिलिंग
    │   └── print-reports.js    # GST/Daily CSV रिपोर्ट्स, Tax Invoice व KOT प्रिंट
    ├── rider/
    │   ├── rider-auth.js       # Dedicated Rider Login (Mobile+PIN) व Join Pool अर्ज
    │   ├── rider-pool.js       # Global Pool ON/OFF, Atomic Lock व Active Jobs
    │   └── rider-reports.js    # Outlet-wise Payout, Confirm Received, CSV/PDF
    ├── staff/
    │   ├── voice.js            # मराठी/हिन्दी/EN Voice Ordering आणि Match Popup
    │   ├── kds.js              # Kitchen Display System (KDS) आणि Auto-Push
    │   └── waiter.js           # Waiter / Captain टेबल ऑर्डरिंग पोर्टल
    └── admin/
        ├── sa-registry.js      # Super Admin आउटलेट रजिस्ट्री, PIN Reset व Clear Txns
        ├── sa-ads-rates.js     # Ad Rate Card, पॅकेजेस व बिलिंग लेजर
        └── sa-global-riders.js # Global Rider Verify/Suspend व Cross-Outlet रिपोर्ट्स
```

---

## 🧩 प्रत्येक मॉड्यूलची सविस्तर माहिती

### 1. Root फाईल्स
* **`index.html`**: संपूर्ण Single-Page Application (SPA) चा HTML सांगाडा. यामध्ये Top Header, Super Admin Drawer, सर्व 6 मुख्य Views (Marketplace, Customer, Owner, Kitchen, Rider, Waiter), सर्व Modals आणि योग्य लोड-क्रमात जोडलेले `<script src="./...?v=2.8.0">` टॅग्स आहेत.
* **`firestore.rules`**: Firebase Firestore साठीचे सुरक्षा नियम (`system`, `outlets`, `globalRiders`, `deliveryPool`).

### 2. `css/` आणि `assets/`
* **`css/styles.css`**: Tailwind ला पूरक कस्टम CSS, Pre-Order urgency pulse अ‍ॅनिमेशन्स, Marketplace Featured Ads shimmer/carousel इफेक्ट्स आणि v2.8 Rider Payout स्टेटस बॅजेस (DUE / PAID / RECEIVED).
* **`css/print.css`**: Thermal प्रिंटर आणि A4 PDF साठीचे `@media print` नियम (`TAX INVOICE`, `KOT`, `Pre-Order Batch Sheet`, `Rider Payout Statement`).
* **`assets/logos/default-logo.svg` आणि `assets/fallback/default-dish.svg`**: इंटरनेट नसताना किंवा फोटो लोड न झाल्यास दिसणारे ऑफलाइन प्लेसहोल्डर ग्राफिक्स.

### 3. `config/` (सेटिंग्ज आणि कॉन्स्टंट्स)
* **`firebase-config.js`**: `FIREBASE_CONFIG` ऑब्जेक्ट आणि `FIRESTORE_COLLECTIONS` नावे.
* **`app-constants.js`**: `APP_VERSION` (`2.8.0`), `CURRENT_IMG_VERSION`, `DEFAULT_OUTLETS`, `STAR_LABELS` आणि `DEFAULT_GLOBAL_RIDER_FEE`.

### 4. `js/core/` (मूळ इंजिन आणि सिंक)
* **`utils.js`**: सुरक्षित `localStorage` helpers (`safeReadJson`, `safeSetLocal`), XSS संरक्षणासाठी `escapeHtml`, भारतीय वेळेनुसार (IST) दिनांक helpers (`getLocalDateStr`, `getLocalMonthStr`), formula-injection सुरक्षित `csvSafeCell`, Click-to-Call/WhatsApp लिंक बिल्डर, आउटलेट टाइमिंग तपासणी, ऑडिओ चाइम, इमेज कॉम्प्रेशन, Toast आणि विश्वसनीय `copyTextValue`.
* **`upi.js`**: `cleanUpiId`, `isValidUpiId`, `buildUpiPayUri` आणि डुप्लिकेट/फॉर्मॅट तपासणीसह कडक `validateUpiUtr()` (8–22 अक्षरी/अंकी).
* **`state.js`**: संपूर्ण अ‍ॅपचे ग्लोबल स्टेट व्हेरिएबल्स (Global Rider Pool सह), Feature Gating (Testing vs Production channel), Multi-Outlet Saved Carts, Customer Profile ड्राफ्ट आणि `loadOutletState()` / `persistAllState()`.
* **`firebase-sync.js`**: Firebase इनिशिएलायझेशन, `system/config`, `outlets/{oid}`, `globalRiders` आणि `deliveryPool` चे रिअल-टाईम `onSnapshot` listeners, तसेच `runTransaction()` वापरून सुरक्षित **`updateOutletOrderAtomic()`**.

### 5. `js/data/` (स्थिर डेटा आणि इमेजेस)
* **`dish-images.js`**: पदार्थाच्या नावावरून स्वच्छ फूड फोटो शोधणारे `getDishSpecificQuery()`, `resolveDisplayDishImage()` आणि SVG फॉलबॅक.
* **`prefilled-menu.js`**: नवीन आउटलेट्ससाठी तयार `STANDARD_PREFILLED_MENU_LIBRARY` (Veg/Non-Veg, स्नॅक्स, चायनीज, पास्ता, कोल्ड ड्रिंक्स).
* **`demo-seed.js`**: प्रिव्ह्यूसाठी `DEMO_ADS_BY_OUTLET` आणि `DEMO_PREORDER_EVENTS_BY_OUTLET`.

### 6. `js/customer/` (ग्राहक बाजू)
* **`marketplace.js`**: सर्व आउटलेट्सची स्वच्छ यादी, शहर/Open Now फिल्टर्स, लाईव्ह डिश सर्च (ऑफर्स बॅजसह), अ‍ॅनिमेटेड Featured Ads कॅरोसेल, GPS अंतर मोजणी आणि Google Map व्ह्यू.
* **`storefront.js`**: आउटलेट मेनू, कॅटेगरी फिल्टर्स, Hide/Show Menu, Sticky स्वतंत्र स्क्रोलिंग कार्ट, Own Container (`₹0` पॅकिंग), GPS पिन लिंक, Smart UPI/QR पेमेंट आणि **100% Online Prepaid Home Delivery** नियम (`COD`/`PART` लपवले जातात).
* **`preorders.js`**: ग्राहकांसाठी Special Occasion Pre-Orders कार्ड्स, कट-ऑफ वेळ तपासणी, 100% Prepaid Delivery चेकआउट आणि ओनरसाठी Batch Summary Sheet / CSV.
* **`bookings.js`**: Interactive Seating Floor Map आणि टेबल रिझर्व्हेशन (10-अंकी मोबाईल + आजची/पुढील तारीख जुळल्यावरच Deposit Credit वजा होतो).
* **`reviews.js`**: फक्त पूर्ण झालेल्या (`SERVED`/`DELIVERED`) ऑर्डर्ससाठी Verified स्टार रेटिंग्ज, आउटलेट रिव्ह्यू व्ह्यू, ओनर रिप्लाय आणि Super Admin मॉडरेशन.
* **`tracker.js`**: Privacy-safe ऑर्डर ट्रॅकर (रिकामा सर्च केल्यास फक्त याच डिव्हाइसवरील `mySessionOrderIds` दिसतात) आणि 5-Step प्रोग्रेस बार.

### 7. `js/outlets/` (आउटलेट व्यवस्थापन)
* **`menu-manager.js`**: Menu आयटम Add/Edit/Delete, आयटमनिहाय GST %, Stock ON/OFF, Photo Fixer, Bulk CSV अपलोड आणि Pre-Filled / Cross-Outlet इंपोर्ट.
* **`offers.js`**: Percentage, Flat Off, Free Delivery, Free Gift, BOGO आणि Item Combo ऑफर्स तयार व Edit करणे.
* **`tables-qr.js`**: Dine-In Floor लाईव्ह टेबल स्थिती, Combined Table Billing, टेबल रिझर्व्हेशन मॅनेजमेंट, Auto-Cancel धोरण आणि Scan-to-Order QR लिंक्स.
* **`settings.js`**: आउटलेट माहिती, GSTIN, FSSAI, ओपन/क्लोज टाइम, वीकली ऑफ, Personal vs Merchant UPI व QR अपलोड, बँक मार्गदर्शन, लोगो Zoom/X/Y फिट, GPS पिन आणि `.json` बॅकअप डाउनलोड/रिस्टोअर.

### 8. `js/orders/` (ऑर्डर प्रोसेसिंग आणि रिपोर्ट्स)
* **`live-orders.js`**: Live ऑर्डर क्यू, Special Pre-Orders फिल्टर, **`⚠️ Verify UPI`** टॉगल, **`Own Rider`** निवड, **`🌐 Push to Global Pool`** / Withdraw, **`🛵 Out for Delivery`** स्टेटस आणि KOT/Bill प्रिंट.
* **`walkin-pos.js`**: काउंटर Walk-In ग्राहकांसाठी जलद बिलिंग व KOT जनरेशन.
* **`print-reports.js`**: एकूण विक्री, Inclusive GST, Daily Sales Breakdown (Counter/Dine-In/Online/Pre-Order), Customer GST लेजर, सुरक्षित CSV एक्सपोर्ट्स आणि Tax Invoice / KOT प्रिंट.

### 9. `js/rider/` (डिलिव्हरी राइडर व Global Pool — v2.8)
* **`rider-auth.js`**: Marketplace वरून **Dedicated Rider Login (Mobile + PIN)**, Global Pool साठी नवीन राइडरची Self-Registration आणि Firestore फॉलबॅक शोध.
* **`rider-pool.js`**: Owner चा **Global Shared Rider Pool ON/OFF** स्विच, प्रति-डिलिव्हरी फी, Auto-Push on READY, `runTransaction()` अ‍ॅटॉमिक Accept लॉक (दोन राइडर्सना एकच ऑर्डर मिळण्यापासून संरक्षण) आणि Active Jobs स्टेटस अपडेट्स.
* **`rider-reports.js`**: Rider Login, Owner आणि Super Admin या तिन्ही पोर्टल्समधील **Outlet-wise Payout Reports**, `DUE` / `PAID` / `CONFIRMED` सारांश, Rider कडून **`✅ Confirm Received`**, UTF-8 BOM सुरक्षित CSV आणि PDF प्रिंट.

### 10. `js/staff/` (स्टाफ पोर्टल्स)
* **`voice.js`**: मराठी (`mr-IN`), हिन्दी (`hi-IN`) आणि English (`en-IN`) मध्ये बोलून ऑर्डर शोधणे आणि मॅच पॉपअप.
* **`kds.js`**: Kitchen Display System (KDS) — तयारीची रांग, वेटर असाइनमेंट आणि `READY` झाल्यावर Global Pool मध्ये Auto-Push सपोर्ट.
* **`waiter.js`**: Waiter / Captain लॉगिन, टेबलनुसार ऑर्डर घेणे, Voice Order आणि KDS ला पाठवणे.

### 11. `js/admin/` (Super Admin मास्टर कन्सोल)
* **`sa-registry.js`**: Header ब्रँडिंग, Role Routing, Stealth Login, आउटलेट रजिस्ट्री, कमिशन %/कॅप, Reg Fee, वॉलेट टॉप-अप, Dine-In/Waiter/Upload लॉक्स, PIN Reset, SA Recovery Key आणि Test Transactions साफ करणे.
* **`sa-ads-rates.js`**: Dynamic Ad & Pre-Order Rate Card पॅकेजेस (hardcoded दर नाहीत), Max Ad Slots आणि Billing Snapshot लेजर.
* **`sa-global-riders.js`**: Global Rider Pool Master ON/OFF, Default Fee, Global Rider Add/Verify/Suspend/Delete, Live Pool Monitor (`OPEN`/`LOCKED`/`DONE`) आणि Cross-Outlet Payout Reports.

### 12. `js/app-init.js`
* **`Ctrl+Shift+L`** लॉगिन शॉर्टकट आणि `window.onload` द्वारे संपूर्ण अ‍ॅप, Cloud Listeners आणि Marketplace Cache सुरू करणे.

---

## 🚀 GitHub Pages वर अपडेट करण्याची पद्धत

1. या सर्व फाईल्स व फोल्डर्स तुमच्या GitHub repository च्या root मध्ये (जिथे `index.html` आहे) ठेवा.
2. भविष्यात फक्त ज्या मॉड्यूलमध्ये बदल करायचा असेल (उदा. `js/rider/rider-reports.js`), ती एकच छोटी फाईल GitHub वर अपडेट करा.
3. ब्राउझरमध्ये जुनी cached फाईल अडकू नये म्हणून `index.html` मध्ये फक्त त्या फाईलचा `?v=2.8.x` व्हर्जन नंबर वाढवा.
4. अपडेट झाल्यावर `Ctrl + Shift + R` ने hard refresh करा.

---

## 🔒 सुरक्षा नोंद

क्लायंट-साईड HTML/JS मधील `FIREBASE_CONFIG` आणि प्लेन-टेक्स्ट PINs ब्राउझरमधून दिसू शकतात. त्यामुळे पब्लिक प्रॉडक्शनमध्ये नेण्यापूर्वी:
1. **Firebase Authentication** चालू करा.
2. `firestore.rules` मध्ये open `allow read, write: if true;` ऐवजी **रोल-आधारित नियम** लावा.
3. Google Cloud Console मध्ये API Key वर **HTTP Referrer Restriction** (तुमचा GitHub Pages किंवा कस्टम डोमेन) सेट करा.