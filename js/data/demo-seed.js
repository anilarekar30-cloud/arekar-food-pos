// =========================================================================
// DEMO ADS & PRE-ORDER EVENTS SEED DATA
// =========================================================================
const DEMO_ADS_BY_OUTLET = {
  outlet_shreeganesh: {
    pkgName: 'Demo Holi/Festive Combo',
    headline: 'होळी व संकष्टी स्पेशल पुरणपोळी प्री-ऑर्डर सुरू! साजूक तुपातील घरगुती बॅच.',
    startDate: '2026-12-20',
    endDate: '2027-01-31',
    fee: 399,
    paidStatus: 'PAID',
    showAdStrip: true,
    enablePreOrder: true,
    isDummyDemo: true
  },
  outlet_testing_online_orders_9532: {
    pkgName: 'Demo Featured Ad Combo',
    headline: 'विंटर स्पेशल गुजराती उंधियो व ताजे स्नॅक्स — मर्यादित बॅच बुकिंग सुरू!',
    startDate: '2026-12-20',
    endDate: '2027-01-31',
    fee: 299,
    paidStatus: 'PAID',
    showAdStrip: true,
    enablePreOrder: true,
    isDummyDemo: true
  }
};

const DEMO_PREORDER_EVENTS_BY_OUTLET = {
  outlet_shreeganesh: {
    id: 'demo_po_abc_1',
    title: 'संकष्टी / विकेंड स्पेशल: साजूक तुपातील पुरणपोळी (Puran Poli)',
    deliveryDate: '2026-12-27',
    deliveryDateTime: '2026-12-27T11:30',
    slot: '11:30 AM',
    cutoff: '2026-12-26T20:00',
    maxQty: 30,
    bookedQty: 8,
    payRule: 'PART',
    variants: [
      { label: '2 Pcs Pack', price: 120 },
      { label: '5 Pcs Family Pack', price: 280 },
      { label: '10 Pcs Box', price: 540 }
    ],
    active: true,
    isDemo: true
  },
  outlet_testing_online_orders_9532: {
    id: 'demo_po_test_1',
    title: 'Sunday Special: Authentic Gujarati Undhiyo (गुजराती उंधियो)',
    deliveryDate: '2026-12-27',
    deliveryDateTime: '2026-12-27T12:00',
    slot: '12:00 PM',
    cutoff: '2026-12-26T18:00',
    maxQty: 25,
    bookedQty: 11,
    payRule: 'UPI_FULL',
    variants: [
      { label: '250g Pack', price: 160 },
      { label: '500g Pack', price: 300 },
      { label: '1kg Family Pack', price: 580 }
    ],
    active: true,
    isDemo: true
  }
};

function ensureDemoAdsSeeded() {
  outletRegistry.forEach(o => {
    if (!o || !DEMO_ADS_BY_OUTLET[o.id]) return;
    if (o.adPlan === undefined && !o.demoAdDismissed) {
      o.adPlan = { ...DEMO_ADS_BY_OUTLET[o.id] };
    }
  });
}

function ensureDemoPreOrdersSeeded(oid) {
  if (oid !== currentOutletId) return;
  const demoEv = DEMO_PREORDER_EVENTS_BY_OUTLET[oid];
  if (!demoEv) return;
  if ((!Array.isArray(preOrderEvents) || preOrderEvents.length === 0) && !settings.demoPreOrderDismissed) {
    preOrderEvents = [JSON.parse(JSON.stringify(demoEv))];
  }
}
