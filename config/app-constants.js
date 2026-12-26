// =========================================================================
// APPLICATION CONSTANTS (v2.8.0)
// =========================================================================
const APP_VERSION = '2.8.0';
const CURRENT_IMG_VERSION = 2;

const DEFAULT_OUTLETS = [
  { id: 'outlet_shreeganesh', name: 'ABC PARCEL SERVICE', city: 'Dahanu', phone: '+91 98220 12345', lat: 19.9905, lng: 72.7397, active: true, channel: 'PRODUCTION', billingModel: 'COMMISSION', regFee: 1500, regFeePaid: false, commissionPct: 4, commissionCap: 2499, rechargeEnabled: false, walletBalance: 1000, dineInEnabled: true, waiterEnabled: false, photoUploadEnabled: false },
  { id: 'outlet_testing_online_orders_9532', name: 'TESTING ONLINE ORDERS', city: 'Dahanu', phone: '+91 98691 07243', lat: 19.9962, lng: 72.7448, active: true, channel: 'TESTING', billingModel: 'COMMISSION', regFee: 1500, regFeePaid: true, commissionPct: 4, commissionCap: 2499, rechargeEnabled: true, walletBalance: 1000, dineInEnabled: true, waiterEnabled: true, photoUploadEnabled: true }
];

const STAR_LABELS = { 1: 'खूपच वाईट (Poor)', 2: 'सुधारणा हवी (Fair)', 3: 'ठीकठाक (Good)', 4: 'छान! (Very Good)', 5: 'उत्कृष्ट! (Excellent)' };

const DEFAULT_GLOBAL_RIDER_FEE = 40;
