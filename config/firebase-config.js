// =========================================================================
// FIREBASE CONFIGURATION & FIRESTORE COLLECTION NAMES
// Note: Public Firebase web config is visible in browser clients.
// Real security comes from Firebase Auth, Firestore Rules & HTTP Referrer
// restrictions in Google Cloud Console.
// =========================================================================
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCtpnit35rJO7WAmA-NxGF3J_cuT7pdarE",
  authDomain: "food-outlet-management.firebaseapp.com",
  projectId: "food-outlet-management",
  storageBucket: "food-outlet-management.firebasestorage.app",
  messagingSenderId: "526629157630",
  appId: "1:526629157630:web:0db6ba631acc69f69643af",
  measurementId: "G-XCWBHHFNJ5"
};

const FIRESTORE_COLLECTIONS = {
  SYSTEM: 'system',
  OUTLETS: 'outlets',
  GLOBAL_RIDERS: 'globalRiders',
  DELIVERY_POOL: 'deliveryPool'
};
