// =========================================================================
// AUTHENTIC UNCROP (600x600) DISH IMAGE ENGINE (imgVersion: 3)
// Updated: Distinct photo queries for every Burger, Fries, Pizza & Variant
// =========================================================================
function buildCleanDishQueryUrl(query, altIdx = 0) {
  const variants = [
    `${query} food photography clean plate`,
    `${query} closeup isolated restaurant style`,
    `${query} gourmet dish overhead view`
  ];
  const finalQ = variants[altIdx % variants.length];
  return `https://tse2.mm.bing.net/th?q=${encodeURIComponent(finalQ)}&w=600&h=600&rs=1&p=0`;
}

function buildDishSvgFallback(name = 'Dish', diet = 'VEG') {
  const isNv = String(diet || 'VEG').toUpperCase() === 'NONVEG';
  const bg1 = isNv ? '#fef2f2' : '#fff7ed';
  const bg2 = isNv ? '#fee2e2' : '#ffedd5';
  const dot = isNv ? '#dc2626' : '#15803d';
  const safeName = String(name || 'Dish').slice(0, 26).replace(/[&<>"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="600" height="600" fill="url(#bg)"/>
    <circle cx="300" cy="260" r="145" fill="#ffffff" stroke="#d6d3d1" stroke-width="10"/>
    <circle cx="300" cy="260" r="105" fill="#f5f5f4" stroke="${dot}" stroke-width="6"/>
    <text x="300" y="278" font-size="80" text-anchor="middle">🍽️</text>
    <rect x="40" y="455" width="520" height="72" rx="20" fill="#1c1917"/>
    <text x="300" y="500" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="800" fill="#ffffff" text-anchor="middle">${safeName}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getDishSpecificQuery(name = '', diet = 'VEG') {
  const n = String(name || '').toLowerCase();

  // Cold Drinks & Beverages (Product Bottles - clean background)
  if (n.includes('coca cola') || n.includes('coke')) return 'Coca Cola 200ml plastic bottle isolated white background';
  if (n.includes('thums up') || n.includes('thumbs up')) return 'Thums Up bottle isolated white background';
  if (n.includes('limca')) return 'Limca cold drink bottle isolated white background';
  if (n.includes('fanta')) return 'Fanta orange bottle isolated white background';
  if (n.includes('sprite')) return 'Sprite cold drink bottle isolated white background';
  if (n.includes('masala taak') || n.includes('butter milk') || n.includes('buttermilk') || n.includes('chhas')) return 'Indian Masala Chaas white buttermilk glass mint';
  if (n.includes('solkadhi') || n.includes('kokum')) return 'Maharashtrian pink kokum solkadhi glass';
  if (n.includes('lassi')) return 'Indian sweet lassi glass pistachio';
  if (n.includes('coffee')) return 'South Indian filter coffee brass davara';
  if (n.includes('tea') || n.includes('chai')) return 'Indian masala chai cutting glass';

  // All 14 Pasta & Spaghetti Variants (Distinct photos!)
  if (n.includes('chicken') && n.includes('alfredo')) return 'Chicken Alfredo white sauce penne pasta bowl';
  if (n.includes('chicken') && n.includes('arrabiata')) return 'Chicken Arrabiata red sauce pasta bowl';
  if (n.includes('chicken') && n.includes('parma rosa')) return 'Chicken Parma Rosa pink sauce pasta bowl';
  if (n.includes('chicken') && n.includes('pesto')) return 'Chicken green basil pesto pasta bowl';
  if (n.includes('chicken') && n.includes('aglio olio')) return 'Chicken spaghetti aglio olio garlic olive oil';
  if (n.includes('chicken') && n.includes('marinara')) return 'Chicken spaghetti marinara tomato sauce';
  if (n.includes('chicken') && n.includes('carbonara')) return 'Chicken spaghetti carbonara creamy';
  if (n.includes('alfredo')) return 'Veg Alfredo white sauce creamy pasta bowl';
  if (n.includes('arrabiata')) return 'Veg Arrabiata spicy red tomato penne pasta';
  if (n.includes('parma rosa')) return 'Parma Rosa pink sauce pasta bowl';
  if (n.includes('pesto')) return 'Green basil pesto penne pasta bowl';
  if (n.includes('aglio olio')) return 'Spaghetti aglio olio garlic parsley plate';
  if (n.includes('marinara')) return 'Spaghetti marinara tomato basil sauce plate';
  if (n.includes('carbonara')) return 'Vegetarian spaghetti carbonara creamy plate';

  // =========================================================================
  // BURGERS (Every single Veg, Paneer & Chicken variant gets a UNIQUE query!)
  // =========================================================================
  if (n.includes('burger')) {
    if (n.includes('peri peri') && n.includes('paneer')) return 'Indian peri peri paneer tikka burger sesame bun spicy red sauce';
    if (n.includes('tandoori') && n.includes('paneer')) return 'grilled tandoori paneer tikka burger mint chutney lettuce';
    if (n.includes('spicy') && n.includes('paneer')) return 'spicy crispy fried paneer burger jalapeno cheese slice';
    if (n.includes('peri peri') && n.includes('chicken')) return 'peri peri grilled chicken breast burger spicy sauce';
    if (n.includes('bbq') && n.includes('chicken')) return 'smoky BBQ pulled chicken burger caramelized onions';
    if (n.includes('tandoori') && n.includes('chicken')) return 'tandoori chicken tikka burger red onion lettuce';
    if (n.includes('spicy') && n.includes('chicken')) return 'spicy crispy zinger chicken burger coleslaw cheese';
    if (n.includes('crispy') && n.includes('chicken')) return 'golden crispy fried chicken fillet burger mayo lettuce';
    if (n.includes('classic') && n.includes('chicken')) return 'classic grilled chicken patty burger tomato lettuce mayo';
    if (n.includes('veg') && n.includes('peri peri')) return 'spicy peri peri veg aloo tikki burger orange sauce';
    if (n.includes('classic') && n.includes('veg')) return 'classic crispy aloo tikki veg cheese burger lettuce tomato';
    if (n.includes('chicken')) return `${name.replace(/[()]/g, '')} gourmet chicken burger`;
    if (n.includes('paneer')) return `${name.replace(/[()]/g, '')} Indian paneer burger`;
    return `${name.replace(/[()]/g, '')} crispy vegetable burger`;
  }

  // =========================================================================
  // PIZZAS (Every single Pizza variant gets a UNIQUE query!)
  // =========================================================================
  if (n.includes('pizza')) {
    if (n.includes('margherita')) return 'classic margherita pizza fresh basil mozzarella slices';
    if (n.includes('corn') && n.includes('cheese')) return 'golden sweet corn cheese burst pizza oregano';
    if (n.includes('onion') && n.includes('capsicum')) return 'onion green capsicum bell pepper cheese pizza';
    if (n.includes('paneer tikka')) return 'Indian paneer tikka masala pizza red onion cilantro';
    if (n.includes('pesto') && n.includes('paneer')) return 'green basil pesto sauce paneer pizza mozzarella';
    if (n.includes('butter paneer')) return 'butter paneer makhani pizza Indian style cheese';
    if (n.includes('peri peri') && n.includes('paneer')) return 'spicy peri peri paneer pizza jalapenos red paprika';
    if (n.includes('cheese overload')) return 'extra cheese overload deep dish pizza cheese pull';
    if (n.includes('golden delight') && n.includes('chicken')) return 'golden corn grilled chicken cheese pizza';
    if (n.includes('chicken')) return `${name.replace(/[()]/g, '')} baked chicken pizza`;
    return `${name.replace(/[()]/g, '')} wood fired cheese pizza`;
  }

  // =========================================================================
  // FRIES & NUGGETS
  // =========================================================================
  if (n.includes('fries')) {
    if (n.includes('cheesy') || n.includes('loaded')) return 'cheesy loaded french fries melted cheddar jalapenos';
    if (n.includes('peri peri')) return 'spicy red masala peri peri french fries bowl';
    return 'classic golden salted crispy french fries basket ketchup';
  }
  if (n.includes('nugget')) {
    if (n.includes('chicken')) return 'crispy golden chicken nuggets dipping sauce plate';
    return 'crispy veg cheese nuggets snack plate';
  }

  if (n.includes('sandwich')) return 'Bombay grilled cheese sandwich';
  if (n.includes('frankie') || n.includes('roll')) return 'Indian paneer kathi roll wrap';
  if (n.includes('momos')) return 'Steamed veg momos dumplings plate';

  // Pulav, Biryani, Rice & Breads
  if (n.includes('kasmiri') || n.includes('kashmiri')) return 'Kashmiri pulao dry fruits saffron bowl';
  if (n.includes('mushroom') && n.includes('pulav')) return 'Indian mushroom pulao basmati rice bowl';
  if (n.includes('paneer') && n.includes('pulav')) return 'Paneer peas pulao basmati rice bowl';
  if (n.includes('green peas') && n.includes('pulav')) return 'Matar peas pulao rice bowl';
  if (n.includes('pulav') || n.includes('pulao')) return 'Vegetable pulao rice bowl';
  if (n.includes('kaju') && n.includes('biryani')) return 'Kaju cashew biryani rice bowl';
  if (n.includes('jaipuri') && n.includes('biryani')) return 'Jaipuri vegetable biryani bowl';
  if (n.includes('mushroom') && n.includes('biryani')) return 'Mushroom dum biryani bowl';
  if (n.includes('paneer') && n.includes('biryani')) return 'Paneer dum biryani bowl';
  if (n.includes('mutton') && n.includes('biryani')) return 'Mutton dum biryani clay pot';
  if (n.includes('egg') && n.includes('biryani')) return 'Indian egg dum biryani bowl';
  if (n.includes('veg') && n.includes('biryani')) return 'Vegetable dum biryani bowl';
  if (n.includes('biryani')) return 'Hyderabadi chicken dum biryani bowl';
  if (n.includes('butter roti')) return 'Tandoori butter roti flatbread plate';
  if (n.includes('roti')) return 'Indian whole wheat tandoori roti';
  if (n.includes('chapati') || (n.includes('poli') && !n.includes('puran'))) return 'Homemade soft Indian chapati phulka';
  if (n.includes('bhakri')) return 'Maharashtrian jowar bhakri flatbread';
  if (n.includes('naan')) return 'Indian garlic butter naan bread';
  if (n.includes('aloo paratha')) return 'Aloo paratha homemade plate butter';
  if (n.includes('paratha')) return 'Layered Indian lachha paratha';

  // Indo-Chinese
  if (n.includes('tripple') || n.includes('triple')) return 'Triple schezwan fried rice bowl indo chinese';
  if (n.includes('manchurian rice')) return 'Veg manchurian fried rice bowl';
  if (n.includes('paneer') && n.includes('noodles')) return 'Paneer hakka noodles bowl';
  if (n.includes('paneer') && n.includes('fried rice')) return 'Paneer fried rice bowl';
  if (n.includes('schezwan noodles')) return 'Veg schezwan noodles spicy bowl';
  if (n.includes('schezwan rice')) return 'Veg schezwan fried rice bowl';
  if (n.includes('chicken') && n.includes('noodles')) return 'Chicken hakka noodles bowl';
  if (n.includes('chicken') && n.includes('fried rice')) return 'Chicken fried rice bowl';
  if (n.includes('haka') || n.includes('hakka')) return 'Veg hakka noodles bowl';
  if (n.includes('fried rice')) return 'Veg fried rice bowl';
  if (n.includes('mushroom manchurian')) return 'Mushroom manchurian bowl indo chinese';
  if (n.includes('manchurian')) return 'Veg manchurian gravy bowl';
  if (n.includes('paneer chilly') || n.includes('paneer chilli')) return 'Chilli paneer dry plate indo chinese';
  if (n.includes('soup')) return 'Veg manchow soup crispy noodles bowl';
  if (n.includes('spring roll')) return 'Crispy spring rolls plate';

  // Curries, Snacks & Regional
  if (n.includes('chhole') || n.includes('chole')) return 'Punjabi Chole Bhature plate';
  if (n.includes('vada pav')) return 'Mumbai vada pav closeup';
  if (n.includes('misal')) return 'Kolhapuri misal pav bowl';
  if (n.includes('samosa')) return 'Crispy Punjabi samosa plate';
  if (n.includes('poha')) return 'Kanda poha breakfast bowl';
  if (n.includes('pav bhaji')) return 'Mumbai butter pav bhaji bowl';
  if (n.includes('dosa')) return 'Crispy masala dosa plate';
  if (n.includes('idli')) return 'Soft idli sambar bowl';
  if (n.includes('puran poli')) return 'Maharashtrian puran poli ghee';
  if (n.includes('modak')) return 'Ukadiche modak steamed';
  if (n.includes('laddu') || n.includes('ladoo')) return `${name} Indian homemade sweet laddu plate`;
  if (n.includes('butter chicken')) return 'Butter chicken makhani gravy bowl';
  if (n.includes('surmai') || n.includes('fish')) return 'Surmai kingfish tawa fry plate';
  if (n.includes('mutton')) return 'Kolhapuri mutton curry thali';
  if (n.includes('chicken') && n.includes('lollipop')) return 'Crispy chicken lollipop fry';
  if (n.includes('chicken')) return `${name} Indian dish`;
  if (n.includes('paneer')) return `${name} curry bowl`;
  if (n.includes('thali')) return 'Maharashtrian veg thali steel plate';

  return `${String(name || 'Indian Food').replace(/[()]/g, ' ').trim()} ${diet === 'NONVEG' ? 'non veg' : 'veg'} dish`;
}

function getAuthenticDishImage(name = '', diet = 'VEG', altIdx = 0) {
  const q = getDishSpecificQuery(name, diet);
  if (q.includes('white background')) {
    return `https://tse2.mm.bing.net/th?q=${encodeURIComponent(q)}&w=600&h=600&rs=1&p=0`;
  }
  return buildCleanDishQueryUrl(q, altIdx);
}

function resolveDisplayDishImage(item) {
  if (!item) return buildDishSvgFallback('Dish', 'VEG');
  if (item.customImg && item.img) return item.img;
  if (item.img && String(item.img).startsWith('data:image/') && !String(item.img).startsWith('data:image/svg+xml')) return item.img;
  if (Number(item.imgVersion || 0) >= CURRENT_IMG_VERSION && item.img && !String(item.img).includes('&c=7')) {
    return item.img;
  }
  return getAuthenticDishImage(item.name || 'Dish', item.diet || 'VEG', Number(item.imgAltIdx || 0));
}

window.handleDishImgError = function(imgEl) {
  imgEl.onerror = null;
  const name = imgEl.getAttribute('data-dish-name') || 'Dish';
  const diet = imgEl.getAttribute('data-dish-diet') || 'VEG';
  imgEl.src = buildDishSvgFallback(name, diet);
};
