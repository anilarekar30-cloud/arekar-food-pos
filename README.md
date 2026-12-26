# Dahanu Food Market Place — Modular v2.8.0

ही रचना तुमच्या मूळ `v2.7` सिंगल-फाईल् (`index.html`, 6,423 ओळी) मधील **सर्व जुनी वैशिष्ट्ये, QR लिंक्स (`?outlet=`, `?table=`, `?preorder=`), `localStorage` कीज आणि Cloud सिंक** जशीच्या तशी सुरक्षित ठेवून तयार केली आहे, आणि त्यात सर्व **v2.8 बदल** थेट संबंधित मॉड्यूल्समध्ये जोडलेले आहेत.

**सगळ्यांसाठी एकच लिंक कायम राहते:** ग्राहक, दुकानदार, किचन, वेटर, राइडर आणि सुपर अ‍ॅडमिन या सर्वांसाठी नेहमीप्रमाणे एकच `index.html` URL उघडला जातो.

## Folder Structure

- `index.html` — मुख्य SPA HTML सांगाडा आणि योग्य क्रमाने लावलेले `<script src="./js/...">` टॅग्स
- `css/`
  - `styles.css` — कस्टम स्टाईल्स, अ‍ॅनिमेशन्स व v2.8 Payout स्टेटस बॅजेस
  - `print.css` — TAX INVOICE, KOT, Batch Sheet व Rider PDF प्रिंट स्टाईल्स
- `assets/` — डिफॉल्ट ऑफलाइन SVG लोगो (`logos/`) व डिश प्लेसहोल्डर (`fallback/`)
- `config/`
  - `firebase-config.js` — `FIREBASE_CONFIG` व `FIRESTORE_COLLECTIONS`
  - `app-constants.js` — `APP_VERSION`, `CURRENT_IMG_VERSION`, `DEFAULT_OUTLETS`, `STAR_LABELS`
- `js/core/` — `utils.js`, `upi.js`, `state.js`, `firebase-sync.js`
- `js/data/` — `dish-images.js`, `prefilled-menu.js`, `demo-seed.js`
- `js/customer/` — `reviews.js`, `marketplace.js`, `storefront.js`, `preorders.js`, `bookings.js`, `tracker.js`
- `js/outlets/` — `menu-manager.js`, `offers.js`, `tables-qr.js`, `settings.js`
- `js/orders/` — `live-orders.js`, `walkin-pos.js`, `print-reports.js`
- `js/rider/` — `rider-auth.js`, `rider-pool.js`, `rider-reports.js`
- `js/staff/` — `voice.js`, `kds.js`, `waiter.js`
- `js/admin/` — `sa-registry.js`, `sa-ads-rates.js`, `sa-global-riders.js`
- `js/app-init.js` — `window.onload` bootstrap व `Ctrl+Shift+L` शॉर्टकट
- `firestore.rules` — Firestore Rules ची संदर्भ प्रत (`globalRiders` व `deliveryPool` सह)

## GitHub Pages Deployment

1. या ZIP मधील **सर्व फाईल्स व फोल्डर्स** तुमच्या GitHub repository च्या root मध्ये (जिथे आधी `index.html` होते) अपलोड / push करा.
2. Firebase Console → **Firestore Database → Rules** मध्ये `globalRiders` व `deliveryPool` साठी नियम तपासून Publish करा (`firestore.rules` पहा).
3. GitHub Pages redeploy झाल्यावर ब्राउझरमध्ये `Ctrl+Shift+R` ने hard refresh करा.
4. पुढे कधीही एखादा बदल करायचा असल्यास संबंधित छोटी `.js` फाईल अपडेट करून `index.html` मध्ये फक्त तिचा `?v=2.8.x` व्हर्जन नंबर वाढवा.

## महत्त्वाची सुरक्षा नोंद

क्लायंट-साईड HTML/JS मध्ये असलेले PINs आणि `FIREBASE_CONFIG` ब्राउझरमधून दिसतात. पब्लिक लाँचपूर्वी Firebase Authentication, रोल-आधारित Firestore Security Rules आणि Google Cloud Console मध्ये API key वर HTTP referrer restriction लावणे आवश्यक आहे.
