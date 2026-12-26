// Seed data for Cafe Boithok-Khana.
// The whole menu — items, prices and add-ons — is taken from the cafe's own
// menu card on Instagram (@cafe_boithok_khana). All prices include GST.
// Allergy tags are a best guess from the dish names: confirm with the kitchen.
import { rid, randomCode } from './utils.js';
import { seedInventory, seedHistory } from './inventory.js';
import { seedCooks } from './staff.js';

export const SCHEMA = 8;

export const categories = [
  { id: 'combos', name: 'Combos', bn: 'কম্বো', emoji: '🎁' },
  { id: 'hot', name: 'Hot Beverages', bn: 'গরম চা-কফি', emoji: '☕' },
  { id: 'cold', name: 'Cold Beverages', bn: 'ঠান্ডা পানীয়', emoji: '🧊' },
  { id: 'coolers', name: 'Coolers & Shakes', bn: 'কুলার ও শেক', emoji: '🍹' },
  { id: 'appetizers', name: 'Appetizers', bn: 'স্টার্টার', emoji: '🍟' },
  { id: 'allday', name: 'All Day · Eggs & Maggi', bn: 'ডিম ও ম্যাগি', emoji: '🍳' },
  { id: 'pasta', name: 'Pasta & Burgers', bn: 'পাস্তা ও বার্গার', emoji: '🍔' },
  { id: 'sandwich', name: 'Sandwiches & Pizza', bn: 'স্যান্ডউইচ ও পিৎজা', emoji: '🍕' },
  { id: 'soups', name: 'Soups', bn: 'স্যুপ', emoji: '🍲' },
  { id: 'chinese', name: 'Chinese', bn: 'চাইনিজ', emoji: '🥢' },
  { id: 'desserts', name: 'Desserts', bn: 'মিষ্টিমুখ', emoji: '🍨' },
];

// ── Customisation (real add-ons from the menu card + free choices) ──
// Group: { name, multi?, choices: [{ name, price }] } — single groups default to the first choice.
const c = (name, price = 0) => ({ name, price });
const G = {
  sugar: { name: 'Sugar', choices: [c('Normal'), c('Less sugar'), c('No sugar'), c('Extra sweet')] },
  honey: { name: 'Add on', multi: true, choices: [c('Honey', 10)] },
  ice: { name: 'Ice', choices: [c('Regular ice'), c('Less ice'), c('No ice')] },
  coldAddons: { name: 'Add ons', multi: true, choices: [c('Chocochips', 20), c('Ice cream (1 scoop)', 20)] },
  spice: { name: 'Spice level', choices: [c('Medium'), c('Mild'), c('Spicy'), c('Extra spicy')] },
  eggAddons: { name: 'Add ons', multi: true, choices: [c('Cheese', 20), c('Mozzarella cheese', 40), c('Toast', 30), c('Sausage', 40)] },
  maggiAddons: {
    name: 'Make your own bowl', multi: true,
    choices: [c('Veggies', 20), c('Corn', 20), c('Mushroom', 20), c('Egg', 40), c('Chicken', 40), c('Sausage', 40), c('Prawn', 60), c('Cheese', 20), c('Mozzarella cheese', 40)],
  },
  pastaAddons: {
    name: 'Make your own pasta pot', multi: true,
    choices: [c('Veggies', 20), c('Corn', 20), c('Mushroom', 40), c('Chicken', 40), c('Sausage', 40), c('Cheese', 20), c('Mozzarella cheese', 40)],
  },
  burgerAddons: { name: 'Add on', multi: true, choices: [c('Cheese', 20)] },
  sandwichAddons: {
    name: 'Add ons', multi: true,
    choices: [c('Veggies', 20), c('Corn', 20), c('Mushroom', 40), c('Egg', 20), c('Chicken', 40), c('Sausage', 40), c('Cheese', 20), c('Mozzarella cheese', 40)],
  },
  cheeseAddons: { name: 'Add on', multi: true, choices: [c('Cheese', 20), c('Mozzarella cheese', 40)] },
  chineseType: { name: 'Choose', choices: [c('Veg'), c('Egg', 20), c('Chicken', 40), c('Mix', 60)] },
};
const clone = (g) => JSON.parse(JSON.stringify(g));

function optionsFor(m) {
  const t = m.tag || '';
  const list = {
    hot: m.name.includes('Chocolate') ? [] : t.startsWith('Tea') ? [G.sugar, G.honey] : [G.sugar],
    cold: t === 'Fizzies' ? (m.name.includes('Water') ? [] : [G.ice]) : t === 'Iced Tea' ? [G.sugar, G.ice] : [G.sugar, G.ice, G.coldAddons],
    coolers: t === 'Shakes' ? [G.coldAddons] : [G.ice, G.sugar],
    appetizers: [G.spice],
    allday: t === 'Eggs' ? [G.eggAddons] : [G.spice, G.maggiAddons],
    pasta: t === 'Pasta' ? [G.pastaAddons] : [G.burgerAddons],
    sandwich: t === 'Sandwiches' ? [G.sandwichAddons] : t === 'Pizza Sandwiches' ? [G.cheeseAddons] : [],
    soups: m.name.includes('Hot & Sour') ? [G.spice] : [],
    chinese: t === 'Siders · 6 pcs' ? [G.spice] : [G.chineseType, G.spice],
  }[m.cat];
  return (list || []).map(clone);
}

// Allergy tags from the dish name (a guide — confirm with the kitchen).
function allergensFor(m) {
  const n = m.name.toLowerCase();
  const out = new Set();
  const has = (...w) => w.some((x) => n.includes(x));
  if (has('milk', 'latte', 'cappuccino', 'mocha', 'cold coffee', 'chocolate', 'shake', 'ice cream', 'cheese', 'cream', 'oreo', 'kitkat', 'brownie', 'avalanche', 'butterscotch', 'club', 'pizza', 'margherita', 'white sauce', 'mix sauce', 'loaded'))
    out.add('Dairy');
  if (has('sandwich', 'burger', 'pizza', 'margherita', 'pasta', 'sauce', 'noodle', 'hakka', 'cantonese', 'maggi', 'fingers', 'chips', 'lolipop', 'manchurian', 'oreo', 'kitkat', 'brownie', 'avalanche', 'pakora', 'poppers', 'strips', 'drums', 'crispy', 'toast'))
    out.add('Gluten');
  if (has('egg', 'omelette', 'club', 'lolipop', 'drums')) out.add('Egg');
  if (has('fish', 'bhetki')) out.add('Fish');
  if (has('prawn', 'shrimp')) out.add('Shellfish');
  if (m.cat === 'chinese' || has('chilli', 'schezwan', 'manchurian', 'hot garlic', 'honey chilli')) out.add('Soy');
  if (has('hazelnut', 'brownie', 'avalanche')) out.add('Nuts');
  if (has('mustard')) out.add('Mustard');
  return [...out];
}

const EMOJI = [
  ['oreo', '🍪'], ['kitkat', '🍫'], ['brownie', '🍫'], ['avalanche', '🍫'], ['chocolate', '🍫'], ['ice cream', '🍨'],
  ['butterfly', '🪻'], ['chamomile', '🌼'], ['lemon', '🍋'], ['lime', '🍋'], ['ginger', '🫚'], ['green', '🍵'], ['darjeeling', '🍃'], ['oolong', '🍂'],
  ['peach', '🍑'], ['strawberry', '🍓'], ['mango', '🥭'], ['lychee', '🍈'], ['watermelon', '🍉'], ['blue', '🫐'], ['pineapple', '🍍'], ['apple', '🍏'], ['orange', '🍊'], ['black currant', '🍇'], ['lagoon', '🌊'],
  ['coke', '🥤'], ['soda', '🥤'], ['water', '💧'], ['cold coffee', '🧋'], ['iced', '🧋'], ['latte', '☕'], ['cappuccino', '☕'], ['mocha', '☕'], ['americano', '☕'], ['tea', '🫖'], ['classic', '🫖'], ['cardamom', '🫖'], ['assam', '🫖'], ['earl', '🫖'],
  ['fries', '🍟'], ['potato', '🥔'], ['pakora', '🧆'], ['corn', '🌽'], ['mushroom', '🍄'], ['fish', '🐟'], ['prawn', '🍤'], ['shrimp', '🍤'], ['lolipop', '🍗'], ['drums', '🍗'], ['wings', '🍗'], ['sausage', '🌭'],
  ['maggi', '🍜'], ['pasta', '🍝'], ['sauce', '🍝'], ['burger', '🍔'], ['veggie', '🍔'], ['double patty', '🍔'], ['pizza sandwich', '🥪'], ['sandwich', '🥪'], ['club', '🥪'],
  ['margherita', '🍕'], ['pizza', '🍕'], ['delight', '🍕'], ['loaded', '🍕'], ['soup', '🍲'], ['clear', '🍲'], ['sour', '🍲'], ['noodle', '🍜'], ['hakka', '🍜'], ['cantonese', '🍜'], ['rice', '🍚'], ['manchurian', '🥟'], ['shake', '🥤'],
  ['omelette', '🍳'], ['egg', '🍳'], ['chicken', '🍗'],
];
const emojiFor = (m) => (m.cat === 'combos' ? '🎁' : (EMOJI.find(([k]) => m.name.toLowerCase().includes(k)) || [0, '🍽️'])[1]);

const PREP = { combos: 12, hot: 5, cold: 5, coolers: 5, appetizers: 12, allday: 8, pasta: 12, sandwich: 10, soups: 10, chinese: 15, desserts: 4 };

// Short lines for the dishes guests ask about most.
const DESC = {
  Assam: 'Strong, malty Assam — the everyday adda cup.',
  Darjeeling: 'Light, floral tea from the hills.',
  'Masala Lemon': 'Lemon tea with Kolkata street masala.',
  'Butterfly Pea Flower': 'Blue tea that turns purple with lemon.',
  'Classic Milk Tea': 'Kolkata dudh cha, boiled the proper way.',
  'Hot Chocolate': 'Thick, rich hot chocolate.',
  'Classic Cold Coffee': 'Creamy blended cold coffee.',
  'Fish Fingers (4 pcs)': 'Kolkata bhetki fingers, crumb-fried.',
  'Fish & Chips (1 pc)': 'Kolkata bhetki with fries.',
  'Drums of Heaven (5 pcs)': 'Kolkata-Chinese classic, sticky and spicy.',
  'Plain Maggi': 'Make your own Maggi bowl with add-ons.',
  'Chilli Maggi': 'Spicy Maggi — build it your way.',
  'Veg Club Sandwich': 'Onion, capsicum, corn, mushroom, lettuce, mayonnaise, cheese.',
  'Chicken Club Sandwich': 'Onion, capsicum, lettuce, egg, chicken, sausages, mayonnaise, cheese.',
  'Veg Loaded Pizza Sandwich': 'Onion, capsicum, corn, mushroom, cheese.',
  'Non-Veg Loaded Pizza Sandwich': 'Chicken, sausage, corn, cheese.',
  'Veg Loaded Pizza': 'Onion, capsicum, corn, mushroom, cheese.',
  'Non-Veg Loaded Pizza': 'Chicken, sausage, corn, cheese.',
  'Choco Avalanche': 'Molten chocolate indulgence.',
};

// [category, sub-group, name, price, veg?, extra]
// prettier-ignore
const RAW = [
  // Combos @99 (serves 1) & @199 (serves 2)
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + French Fries', 99, 1, { popular: 1 }],
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + Veg Burger', 99, 1],
  ['combos', 'Combos @99 · serves 1', 'Assam Tea + Corn Salt & Pepper', 99, 1],
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + Veg Sandwich (Half)', 99, 1],
  ['combos', 'Combos @99 · serves 1', 'Cafe Mocha + Plain Maggi', 99, 1],
  ['combos', 'Combos @99 · serves 1', 'Latte + Peri Peri Poached Egg (1 egg)', 99, 0],
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + Chicken Sandwich (Half)', 99, 0],
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + Chicken Burger', 99, 0, { popular: 1 }],
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + Chicken Pakora (4 pcs)', 99, 0],
  ['combos', 'Combos @99 · serves 1', 'Milk Tea + Fish Finger (2 pcs)', 99, 0],
  ['combos', 'Combos @99 · serves 1', 'Assam Tea + Egg Maggi', 99, 0],
  ['combos', 'Combos @199 · serves 2', '2 Cappuccino + Veg Pakora (8 pcs)', 199, 1],
  ['combos', 'Combos @199 · serves 2', '2 Milk Tea + Veg Club Sandwich', 199, 1],
  ['combos', 'Combos @199 · serves 2', '2 Milk Tea + Veg Pizza Sandwich', 199, 1],
  ['combos', 'Combos @199 · serves 2', '2 Assam Tea + Chilli Potato Dry', 199, 1],
  ['combos', 'Combos @199 · serves 2', '2 Latte + 2 Plain Maggi Bowl', 199, 1],
  ['combos', 'Combos @199 · serves 2', 'Veg Fried Rice + Veg Manchurian (4 pcs)', 199, 1],
  ['combos', 'Combos @199 · serves 2', '2 Darjeeling Tea + Chicken Pakora (8 pcs)', 199, 0, { popular: 1 }],
  ['combos', 'Combos @199 · serves 2', '2 Milk Tea + Mustard Chicken Sandwich', 199, 0],
  ['combos', 'Combos @199 · serves 2', '2 Assam Tea + Chilli Chicken Dry', 199, 0],
  ['combos', 'Combos @199 · serves 2', '2 Assam Tea + Fish Finger (4 pcs)', 199, 0],
  ['combos', 'Combos @199 · serves 2', '2 Latte + Cheese Chicken Fries', 199, 0],
  ['combos', 'Combos @199 · serves 2', 'Egg Fried Rice + Chilli Chicken (4 pcs)', 199, 0],
  // Hot beverages
  ['hot', 'Tea · Black', 'Assam', 39, 1], ['hot', 'Tea · Black', 'Darjeeling', 49, 1, { popular: 1 }], ['hot', 'Tea · Black', 'Earl Grey', 59, 1],
  ['hot', 'Tea · Black', 'Assam Oolong', 59, 1], ['hot', 'Tea · Black', 'Masala Lemon', 39, 1, { popular: 1 }], ['hot', 'Tea · Black', 'Fresh Ginger', 39, 1],
  ['hot', 'Tea · Black', 'Lemon Honey Ginger', 59, 1], ['hot', 'Tea · Black', 'Butterfly Pea Flower', 69, 1, { popular: 1 }],
  ['hot', 'Tea · Green', 'Green Tea', 49, 1], ['hot', 'Tea · Green', 'Chamomile Green', 69, 1], ['hot', 'Tea · Green', 'Lemon Honey Ginger Green', 69, 1],
  ['hot', 'Tea · Milk', 'Classic Milk Tea', 39, 1, { popular: 1 }], ['hot', 'Tea · Milk', 'Ginger Milk Tea', 49, 1], ['hot', 'Tea · Milk', 'Cardamom Milk Tea', 59, 1],
  ['hot', 'Coffee · Black', 'Americano', 49, 1], ['hot', 'Coffee · Black', 'Caramel Americano', 69, 1],
  ['hot', 'Coffee · Milk', 'Latte', 59, 1], ['hot', 'Coffee · Milk', 'Cappuccino', 69, 1, { popular: 1 }], ['hot', 'Coffee · Milk', 'Cafe Mocha', 79, 1],
  ['hot', 'Coffee · Milk', 'Caramel Cappuccino', 89, 1], ['hot', 'Coffee · Milk', 'Butterscotch Latte', 89, 1], ['hot', 'Coffee · Milk', 'Hazelnut Latte', 99, 1],
  ['hot', 'Coffee · Milk', 'Hot Chocolate', 99, 1],
  // Cold beverages
  ['cold', 'Iced Tea', 'Iced Lemon Tea', 79, 1], ['cold', 'Iced Tea', 'Iced Peach Tea', 99, 1],
  ['cold', 'Iced Coffee', 'Iced Americano', 79, 1], ['cold', 'Iced Coffee', 'Iced Caramel Americano', 99, 1], ['cold', 'Iced Coffee', 'Iced Hazelnut Americano', 109, 1],
  ['cold', 'Iced Milk Coffee', 'Classic Cold Coffee', 99, 1, { popular: 1 }], ['cold', 'Iced Milk Coffee', 'Iced Cappuccino', 99, 1], ['cold', 'Iced Milk Coffee', 'Iced Caramel Cappuccino', 129, 1],
  ['cold', 'Iced Milk Coffee', 'Iced Butterscotch Latte', 139, 1], ['cold', 'Iced Milk Coffee', 'Iced Hazelnut Latte', 129, 1], ['cold', 'Iced Milk Coffee', 'Iced Strawberry Latte', 149, 1],
  ['cold', 'Fizzies', 'Aerated Water (Coke/Sprite)', 49, 1], ['cold', 'Fizzies', 'Fresh Lime Soda', 69, 1], ['cold', 'Fizzies', 'Masala Soda', 69, 1], ['cold', 'Fizzies', 'Masala Coke', 79, 1],
  ['cold', 'Fizzies', 'Packaged Drinking Water 500ml', 10, 1],
  // Coolers & shakes
  ['coolers', 'Coolers', 'Blue Apple Cooler', 89, 1], ['coolers', 'Coolers', 'Strawberry Mango Cooler', 89, 1], ['coolers', 'Coolers', 'Blue Lagoon Cooler', 89, 1, { popular: 1 }],
  ['coolers', 'Coolers', 'Green Apple Cooler', 79, 1], ['coolers', 'Coolers', 'Orange Cooler', 79, 1], ['coolers', 'Coolers', 'Mango Cooler', 79, 1], ['coolers', 'Coolers', 'Lychee Cooler', 79, 1],
  ['coolers', 'Coolers', 'Watermelon Cooler', 79, 1], ['coolers', 'Coolers', 'Strawberry Cooler', 79, 1], ['coolers', 'Coolers', 'Blueberry Cooler', 79, 1], ['coolers', 'Coolers', 'Pineapple Cooler', 79, 1],
  ['coolers', 'Coolers', 'Black Currant Cooler', 79, 1],
  ['coolers', 'Shakes', 'Strawberry Oreo Shake', 159, 1, { popular: 1 }], ['coolers', 'Shakes', 'Strawberry Mango Shake', 149, 1], ['coolers', 'Shakes', 'Brownie Shake', 159, 1],
  ['coolers', 'Shakes', 'KitKat Shake', 149, 1], ['coolers', 'Shakes', 'Oreo Shake', 129, 1], ['coolers', 'Shakes', 'Chocolate Shake', 99, 1], ['coolers', 'Shakes', 'Butterscotch Shake', 99, 1],
  ['coolers', 'Shakes', 'Mango Shake', 99, 1], ['coolers', 'Shakes', 'Strawberry Shake', 99, 1], ['coolers', 'Shakes', 'Blueberry Shake', 99, 1], ['coolers', 'Shakes', 'Pineapple Shake', 99, 1],
  // Appetizers
  ['appetizers', 'Veg', 'French Fries', 89, 1], ['appetizers', 'Veg', 'Peri Peri French Fries', 99, 1, { spicy: 1 }], ['appetizers', 'Veg', 'Peri Peri Cheese Fries', 129, 1, { spicy: 1, popular: 1 }],
  ['appetizers', 'Veg', 'Chilli Potato Dry', 149, 1, { spicy: 1 }], ['appetizers', 'Veg', 'Veg Pakora (6 pcs)', 99, 1], ['appetizers', 'Veg', 'Corn Salt & Pepper', 129, 1],
  ['appetizers', 'Veg', 'Crispy Corn', 149, 1], ['appetizers', 'Veg', 'Pepper Baby Corn', 129, 1], ['appetizers', 'Veg', 'Crispy Chilli Baby Corn', 149, 1, { spicy: 1 }],
  ['appetizers', 'Veg', 'Stir Fried Mushroom', 169, 1], ['appetizers', 'Veg', 'Chilli Mushroom Dry', 189, 1, { spicy: 1 }],
  ['appetizers', 'Non-veg', 'Fish Fingers (4 pcs)', 159, 0, { popular: 1 }], ['appetizers', 'Non-veg', 'Fish & Chips (1 pc)', 149, 0], ['appetizers', 'Non-veg', 'Peri Peri Cheese Chicken Fries', 149, 0, { spicy: 1 }],
  ['appetizers', 'Non-veg', 'Chicken Pakora (6 pcs)', 129, 0], ['appetizers', 'Non-veg', 'Chicken Lolipop (5 pcs)', 149, 0], ['appetizers', 'Non-veg', 'Crispy Chicken Poppers', 159, 0],
  ['appetizers', 'Non-veg', 'Crispy Chicken Strips', 179, 0], ['appetizers', 'Non-veg', 'Chilli Sausage Fry', 159, 0, { spicy: 1 }], ['appetizers', 'Non-veg', 'BBQ Tossed Sausage', 169, 0],
  ['appetizers', 'Non-veg', 'Chilli Chicken Dry (6 pcs)', 149, 0, { spicy: 2, popular: 1 }], ['appetizers', 'Non-veg', 'Drums of Heaven (5 pcs)', 179, 0, { spicy: 1, popular: 1 }],
  ['appetizers', 'Non-veg', 'Crispy Chilli Chicken', 179, 0, { spicy: 1 }], ['appetizers', 'Non-veg', 'BBQ Tossed Chicken Wings (5 pcs)', 169, 0],
  ['appetizers', 'Non-veg', 'Pan Fried Fish (6 pcs)', 199, 0], ['appetizers', 'Non-veg', 'Chilli Prawn Dry (6 pcs)', 229, 0, { spicy: 1 }], ['appetizers', 'Non-veg', 'Golden Fried Prawns (6 pcs)', 199, 0],
  // All day
  ['allday', 'Eggs', 'Cheese Boiled Eggs', 89, 0], ['allday', 'Eggs', 'Peri Peri Poached Eggs', 99, 0], ['allday', 'Eggs', 'Masala Omelette', 89, 0, { popular: 1 }],
  ['allday', 'Eggs', 'Mushroom Omelette', 129, 0], ['allday', 'Eggs', 'Chicken Omelette', 129, 0],
  ['allday', 'Maggi Bowl', 'Plain Maggi', 59, 1, { popular: 1 }], ['allday', 'Maggi Bowl', 'Chilli Maggi', 79, 1, { spicy: 1 }],
  // Pasta & burgers
  ['pasta', 'Pasta', 'Red Sauce Pasta', 129, 1], ['pasta', 'Pasta', 'White Sauce Pasta', 129, 1, { popular: 1 }], ['pasta', 'Pasta', 'Mix Sauce Pasta', 139, 1],
  ['pasta', 'Burgers', 'Veggie Burger', 129, 1], ['pasta', 'Burgers', 'BBQ Veggie Burger', 149, 1], ['pasta', 'Burgers', 'Double Patty Veggie Burger', 179, 1],
  ['pasta', 'Burgers', 'Chicken Burger', 139, 0], ['pasta', 'Burgers', 'BBQ Chicken Burger', 159, 0], ['pasta', 'Burgers', 'Double Patty Chicken Burger', 189, 0, { popular: 1 }],
  // Sandwiches & pizza
  ['sandwich', 'Sandwiches', 'Veg Sandwich', 99, 1], ['sandwich', 'Sandwiches', 'Corn Sandwich', 129, 1], ['sandwich', 'Sandwiches', 'Veg Club Sandwich', 149, 1],
  ['sandwich', 'Sandwiches', 'Egg Sandwich', 109, 0], ['sandwich', 'Sandwiches', 'Chicken Sandwich', 129, 0], ['sandwich', 'Sandwiches', 'Peri Peri Chicken Sandwich', 149, 0],
  ['sandwich', 'Sandwiches', 'Mustard Chicken Sandwich', 159, 0], ['sandwich', 'Sandwiches', 'BBQ Chicken Sandwich', 169, 0], ['sandwich', 'Sandwiches', 'Chicken Club Sandwich', 199, 0, { popular: 1 }],
  ['sandwich', 'Pizza Sandwiches', 'Veg Pizza Sandwich', 129, 1], ['sandwich', 'Pizza Sandwiches', 'Corn Pizza Sandwich', 149, 1], ['sandwich', 'Pizza Sandwiches', 'Veg Loaded Pizza Sandwich', 189, 1],
  ['sandwich', 'Pizza Sandwiches', 'Chicken Pizza Sandwich', 149, 0], ['sandwich', 'Pizza Sandwiches', 'Peri Peri Chicken Pizza Sandwich', 169, 0], ['sandwich', 'Pizza Sandwiches', 'BBQ Chicken Pizza Sandwich', 179, 0],
  ['sandwich', 'Pizza Sandwiches', 'Non-Veg Loaded Pizza Sandwich', 199, 0],
  ['sandwich', 'Pizza', 'Margherita Pizza', 129, 1, { popular: 1 }], ['sandwich', 'Pizza', 'Fresh Veggie Pizza', 129, 1], ['sandwich', 'Pizza', 'Golden Corn Pizza', 129, 1],
  ['sandwich', 'Pizza', 'Veg Loaded Pizza', 149, 1], ['sandwich', 'Pizza', 'Chicken Delight Pizza', 149, 0], ['sandwich', 'Pizza', 'Chicken Sausage Pizza', 159, 0],
  ['sandwich', 'Pizza', 'Peri Peri Chicken Pizza', 169, 0], ['sandwich', 'Pizza', 'BBQ Chicken Pizza', 179, 0], ['sandwich', 'Pizza', 'Non-Veg Loaded Pizza', 199, 0],
  // Soups
  ['soups', 'Veg', 'Veg Clear Soup', 99, 1], ['soups', 'Veg', 'Sweet Corn Soup', 129, 1], ['soups', 'Veg', 'Veg Hot & Sour Soup', 149, 1], ['soups', 'Veg', 'Cream of Mushroom Soup', 169, 1],
  ['soups', 'Non-veg', 'Chicken Clear Soup', 129, 0], ['soups', 'Non-veg', 'Chicken Sweet Corn Soup', 149, 0], ['soups', 'Non-veg', 'Chicken & Mushroom Soup', 179, 0],
  ['soups', 'Non-veg', 'Chicken Hot & Sour Soup', 169, 0], ['soups', 'Non-veg', 'Chicken & Shrimp Soup', 199, 0],
  // Chinese — noodles & fried rice priced Veg / Egg (+20) / Chicken (+40) / Mix (+60)
  ['chinese', 'Noodles', 'Hakka Plain Noodles', 109, 1], ['chinese', 'Noodles', 'Hakka Garlic Noodles', 129, 1], ['chinese', 'Noodles', 'Hakka Chilli Garlic Noodles', 129, 1, { spicy: 1 }],
  ['chinese', 'Noodles', 'Hakka Schezwan Noodles', 139, 1, { spicy: 2, popular: 1 }], ['chinese', 'Noodles', 'Cantonese Gravy Noodles', 149, 1],
  ['chinese', 'Fried Rice', 'Plain Fried Rice', 129, 1], ['chinese', 'Fried Rice', 'Garlic Fried Rice', 149, 1], ['chinese', 'Fried Rice', 'Chilli Garlic Fried Rice', 149, 1, { spicy: 1 }],
  ['chinese', 'Fried Rice', 'Manchurian Fried Rice', 159, 1], ['chinese', 'Fried Rice', 'Schezwan Fried Rice', 159, 1, { spicy: 2 }],
  ['chinese', 'Siders · 6 pcs', 'Veg Manchurian', 129, 1], ['chinese', 'Siders · 6 pcs', 'Honey Chilli Potato', 169, 1, { popular: 1 }], ['chinese', 'Siders · 6 pcs', 'Honey Chilli Baby Corn', 169, 1],
  ['chinese', 'Siders · 6 pcs', 'Chilli Mushroom', 189, 1, { spicy: 1 }],
  ['chinese', 'Siders · 6 pcs', 'Chilli Fish', 189, 0, { spicy: 1 }], ['chinese', 'Siders · 6 pcs', 'Manchurian Fish', 199, 0], ['chinese', 'Siders · 6 pcs', 'Garlic Fish', 199, 0],
  ['chinese', 'Siders · 6 pcs', 'Hot Garlic Fish', 199, 0, { spicy: 1 }], ['chinese', 'Siders · 6 pcs', 'Schezwan Fish', 209, 0, { spicy: 2 }], ['chinese', 'Siders · 6 pcs', 'Butter Garlic Fish', 229, 0],
  ['chinese', 'Siders · 6 pcs', 'Honey Chilli Fish', 229, 0],
  ['chinese', 'Siders · 6 pcs', 'Chilli Garlic Prawns', 229, 0, { spicy: 1 }], ['chinese', 'Siders · 6 pcs', 'Butter Garlic Prawns', 249, 0], ['chinese', 'Siders · 6 pcs', 'Honey Chilli Prawns', 249, 0],
  ['chinese', 'Siders · 6 pcs', 'Chilli Chicken', 149, 0, { spicy: 1, popular: 1 }], ['chinese', 'Siders · 6 pcs', 'Manchurian Chicken', 159, 0], ['chinese', 'Siders · 6 pcs', 'Garlic Chicken', 169, 0],
  ['chinese', 'Siders · 6 pcs', 'Hot Garlic Chicken', 169, 0, { spicy: 1 }], ['chinese', 'Siders · 6 pcs', 'Schezwan Chicken', 179, 0, { spicy: 2 }], ['chinese', 'Siders · 6 pcs', 'Butter Garlic Chicken', 189, 0],
  ['chinese', 'Siders · 6 pcs', 'Honey Chilli Chicken', 189, 0],
  // Desserts
  ['desserts', '', 'Vanilla Ice Cream with Caramel Sauce', 99, 1], ['desserts', '', 'Vanilla Ice Cream with Chocolate Sauce', 99, 1],
  ['desserts', '', 'Vanilla Ice Cream with Hot Fudge Brownie', 149, 1, { popular: 1 }], ['desserts', '', 'Choco Avalanche', 149, 1, { popular: 1 }],
];

const menu = RAW.map(([cat, tag, name, price, veg, extra = {}]) => {
  const m = { cat, tag, name, price, veg: !!veg, spicy: extra.spicy || 0, popular: !!extra.popular };
  m.emoji = emojiFor(m);
  m.desc = DESC[name] || (cat === 'combos' ? `${tag.split('·')[1]?.trim() || ''} — a Boithok-Khana combo.` : cat === 'chinese' && tag !== 'Siders · 6 pcs' ? 'Choose Veg, Egg, Chicken or Mix.' : '');
  return m;
});

// "Make it a combo" upsells — real combos from the menu card.
// French Fries ₹89 + Milk Tea = Combo @99 → Milk Tea for ₹10. Plain Maggi ₹59 + Cafe Mocha = Combo @99 → Mocha for ₹40.
const DEALS = {
  'French Fries': ['Classic Milk Tea', 10],
  'Plain Maggi': ['Cafe Mocha', 40],
};

const tables = [
  { id: 'T1', name: 'Table 1', seats: 2, zone: 'Window' },
  { id: 'T2', name: 'Table 2', seats: 4, zone: 'Window' },
  { id: 'T3', name: 'Table 3', seats: 4, zone: 'Main hall' },
  { id: 'T4', name: 'Table 4', seats: 6, zone: 'Main hall' },
  { id: 'T5', name: 'Table 5', seats: 2, zone: 'Main hall' },
  { id: 'T6', name: 'Table 6', seats: 4, zone: 'Adda corner' },
  { id: 'T7', name: 'Table 7', seats: 8, zone: 'Adda corner' },
  { id: 'T8', name: 'Table 8', seats: 2, zone: 'Adda corner' },
];

const guestNames = ['Ananya', 'Rohit', 'Priya', 'Arjun', 'Tania', 'Sourav', 'Ishita', 'Rahul', 'Moumita', 'Dev', 'Riya', 'Kunal', 'Sneha', 'Aritra'];

const reviewTexts = [
  [5, 'Butterfly pea tea changed colour in front of us. Loved the vibe!'],
  [5, 'Truly feels like a second home. Ordering from the phone was super easy.'],
  [4, 'Great cappuccino, cosy seating. Will come back with friends.'],
  [5, 'Best adda spot in Netaji Nagar.'],
  [4, 'Hazelnut latte was lovely. Paying at the table saved time.'],
  [3, 'Good tea, a bit crowded on the weekend.'],
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function createSeed() {
  const now = Date.now();
  const items = menu.map((m, i) => ({
    id: 'm' + (i + 1),
    veg: true,
    spicy: 0,
    popular: false,
    sample: false,
    tag: '',
    prep: PREP[m.cat] || 8,
    available: true,
    ...m,
    allergens: allergensFor(m),
    options: optionsFor(m),
  }));
  // Combo deals ("+ Cold Coffee for ₹99") — resolved to menu ids.
  for (const it of items) {
    const d = DEALS[it.name];
    const pair = d && items.find((x) => x.name === d[0]);
    it.deal = pair ? { menuId: pair.id, price: d[1] } : null;
  }

  const state = {
    schema: SCHEMA,
    seedId: rid(10), // changes on every reset so open screens know to reload data
    rev: 0,
    seq: { order: 100 },
    settings: {
      cafeName: 'Cafe Boithok-Khana',
      cafeNameBn: 'বৈঠক-খানা',
      tagline: 'Your second home',
      address: '10/14/1 Netaji Nagar, Kolkata 700040',
      phone: '+91 98318 65895',
      instagram: 'cafe_boithok_khana',
      since: '1 February',
      // The owners, as tagged on the cafe's Instagram — drawn as animated
      // full-body characters (Promith in dhoti-punjabi, Tiyasha in red saree).
      hosts: [
        { name: 'Promith', handle: 'promith_chatterjee', photo: '', variant: 'a' },
        { name: 'Tiyasha', handle: '_tiyashatalukdar_', photo: '', variant: 'b' },
      ],
      greeting: 'Swagatam! Welcome to Boithok-Khana — your second home. Pull up a chair, the adda is on us.',
      greetingAudio: '', // owner's voice greeting (mp3/m4a URL)
      welcomeVideo: '', // cafe vibe video (mp4 URL)
      showUnconfirmed: true,
      wifi: { ssid: 'BoithokKhana_Guest', password: 'adda2026' },
      taxRate: 0, // menu prices already include GST
      gstInclusive: true,
      bgMusic: '', // optional mp3 URL; empty = built-in soft ambient tune
      maxPartyGuests: 15,
      serviceCharge: 0,
      autoSendToKitchen: false,
      approvalMode: 'auto', // 'auto' = phones order straight away · 'waiter' = waiter confirms each table first
      maxCodeAttempts: 3,
      rupeesPerPoint: 10,
    },
    categories,
    menu: items,
    tables: tables.map((t) => ({ ...t, qrToken: rid(8) })),
    sessions: {},
    requests: [],
    orders: [],
    calls: [],
    bills: [],
    reviews: [],
    members: { '9800000000': { name: 'Demo member', points: 120 } },
    // Cafe vibe & facilities. status: yes | no | ask (ask = still to confirm
    // with the owners). Each can carry the owner's video or voice note.
    vibe: [
      { id: 'adda', emoji: '🪕', title: 'Bengali adda spot', status: 'yes', detail: 'An Indian cultural adda corner — cha, books and long conversations. Your second home in Netaji Nagar.', video: '', audio: '' },
      { id: 'music', emoji: '🎸', title: 'Jam with your gang', status: 'yes', detail: 'No live band — the vibe is yours! Pick up the guitar and sing along with your group.', video: '', audio: '' },
      { id: 'pets', emoji: '🐾', title: 'Pet friendly', status: 'yes', detail: 'Bring your furry friends along — pets are welcome.', video: '', audio: '' },
      { id: 'smoking', emoji: '🚬', title: 'Smoking allowed', status: 'yes', detail: 'Smoking is allowed — please be kind to the people around you.', video: '', audio: '' },
      { id: 'hall', emoji: '🎉', title: 'Celebrations', status: 'yes', detail: 'Birthdays, anniversaries and get-togethers for up to 10–15 guests. Send an enquiry below.', video: '', audio: '' },
      { id: 'stars', emoji: '🌟', title: 'Star guests', status: 'yes', detail: 'Celebrities and familiar faces drop in for cha. See the Star Wall.', video: '', audio: '' },
      { id: 'wifi', emoji: '📶', title: 'Free Wi-Fi', status: 'yes', detail: 'Unlocks on your phone once your table is confirmed.', video: '', audio: '' },
    ],
    bookings: [],
    inventory: seedInventory(),
    cooks: seedCooks(),
    history: [],
    stars: [
      { id: rid(6), name: 'Your star guest', note: 'Add celebrity visits from Manager → Star Wall', date: '', photo: '' },
      { id: rid(6), name: 'Another famous face', note: 'Upload a photo link and a line about their visit', date: '', photo: '' },
      { id: rid(6), name: 'Coming soon', note: 'Every star who drops by gets a spot here', date: '', photo: '' },
    ],
    log: [],
  };

  // ── History: paid visits over the last ~11 hours so the dashboard has life.
  const sellable = items.filter((m) => m.available);
  const favourites = sellable.filter((m) => m.popular);
  for (let i = 0; i < 26; i++) {
    const tbl = pick(state.tables);
    const closedAt = now - Math.floor((0.4 + Math.random() * 10.6) * 3600e3);
    const sid = 'h' + rid(6);
    const lines = [];
    const count = 1 + Math.floor(Math.random() * 4);
    for (let k = 0; k < count; k++) {
      const m = Math.random() < 0.55 ? pick(favourites) : pick(sellable);
      const qty = 1 + (Math.random() < 0.3 ? 1 : 0);
      lines.push({ menuId: m.id, name: m.name, price: m.price, qty, note: '', addons: [], guest: pick(guestNames), deviceId: '' });
    }
    const sentAt = closedAt - (40 + Math.random() * 40) * 60e3;
    const readyAt = sentAt + (4 + Math.random() * 14) * 60e3;
    state.seq.order += 1;
    state.orders.push({
      id: 'o' + rid(8), no: state.seq.order, sessionId: sid, tableId: tbl.id, items: lines,
      status: 'served', by: 'guest', placedAt: sentAt - 30e3, sentAt, startedAt: sentAt + 60e3, readyAt, servedAt: readyAt + 90e3,
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const tax = 0; // GST included in menu prices
    const tipPct = pick([0, 0, 5, 10]);
    const tip = Math.round(subtotal * tipPct) / 100;
    const total = Math.round(subtotal + tax + tip);
    state.bills.push({
      id: 'b' + rid(8), sessionId: sid, tableId: tbl.id, subtotal, tax, service: 0, tip, total,
      method: pick(['upi', 'upi', 'card', 'cash']), guests: 1 + Math.floor(Math.random() * 3), paidAt: closedAt,
    });
  }
  state.orders.sort((a, b) => a.placedAt - b.placedAt);
  state.orders.forEach((o, i) => (o.no = 101 + i));
  state.seq.order = 100 + state.orders.length;

  reviewTexts.forEach(([rating, comment], i) => {
    state.reviews.push({ id: rid(8), rating, comment, name: guestNames[i + 2], tableId: pick(state.tables).id, at: now - (i + 1) * 47 * 60e3 });
  });

  // ── Live tables so the floor and kitchen are busy on first open.
  const mk = (code) => code;
  const live = [
    { table: 'T2', guests: ['Ananya', 'Rohit'], code: mk(randomCode()), ago: 22 },
    { table: 'T5', guests: ['Priya'], code: mk(randomCode()), ago: 14 },
    { table: 'T6', guests: ['Sourav', 'Ishita', 'Dev'], code: mk(randomCode()), ago: 35 },
  ];
  const byName = (n) => items.find((m) => m.name === n);
  const line = (name, qty, guest, note = '') => {
    const m = byName(name);
    return { menuId: m.id, name: m.name, price: m.price, qty, note, addons: [], guest, deviceId: '' };
  };
  for (const l of live) {
    const sid = 's' + rid(8);
    state.sessions[sid] = {
      id: sid, tableId: l.table, code: l.code, status: 'active', createdAt: now - l.ago * 60e3,
      guests: l.guests.map((name, i) => ({ deviceId: 'seed-' + rid(5), name, host: i === 0, joinedAt: now - l.ago * 60e3 })),
      attempts: {}, blocked: [], payments: [], tipPct: 0, split: { mode: 'full', n: 2 },
    };
    l.sid = sid;
  }
  const push = (sid, table, items, status, minsAgo) => {
    state.seq.order += 1;
    const t = now - minsAgo * 60e3;
    state.orders.push({
      id: 'o' + rid(8), no: state.seq.order, sessionId: sid, tableId: table, items, status, by: 'guest',
      placedAt: t - 20e3, sentAt: status !== 'placed' ? t : null,
      startedAt: ['cooking', 'ready', 'served'].includes(status) ? t + 60e3 : null,
      readyAt: ['ready', 'served'].includes(status) ? t + 5 * 60e3 : null,
      servedAt: status === 'served' ? t + 7 * 60e3 : null,
    });
  };
  push(live[2].sid, 'T6', [line('Darjeeling', 2, 'Sourav'), line('Fish Fingers (4 pcs)', 1, 'Ishita')], 'served', 30);
  push(live[0].sid, 'T2', [line('Cappuccino', 1, 'Ananya'), line('Drums of Heaven (5 pcs)', 1, 'Rohit', 'Extra spicy please')], 'cooking', 6);
  push(live[1].sid, 'T5', [line('Butterfly Pea Flower', 1, 'Priya'), line('Peri Peri Cheese Fries', 1, 'Priya')], 'ready', 9);
  push(live[0].sid, 'T2', [line('Hazelnut Latte', 1, 'Rohit')], 'sent', 1);
  push(live[2].sid, 'T6', [line('Choco Avalanche', 2, 'Dev'), line('Classic Cold Coffee', 1, 'Dev')], 'placed', 0.5);
  state.calls.push({ id: rid(8), tableId: 'T6', sessionId: live[2].sid, type: 'water', at: now - 70e3, resolvedAt: null });

  state.history = seedHistory(items, 30);
  for (const o of state.orders) if (o.status !== 'placed') o.stockDone = true;
  state.log.unshift({ id: rid(6), at: now, type: 'info', msg: 'Demo data loaded — Cafe Boithok-Khana is open ☕' });
  return state;
}
