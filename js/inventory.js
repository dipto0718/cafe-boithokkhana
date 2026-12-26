// Inventory, recipes, food cost and profit.
//
// • Every dish has a recipe (ingredient → quantity). It is worked out from the
//   dish name and category, and the manager can override it per dish.
// • When an order reaches the kitchen, its ingredients come off the stock;
//   a cancelled order puts them back.
// • Food cost per dish = Σ ingredient qty × cost per unit → profit & margin.
import { rid } from './utils.js';

// [id, name, unit, opening stock, reorder level, ₹ per unit]
// prettier-ignore
export const INGREDIENTS = [
  ['tea_assam', 'Assam tea leaves', 'g', 2000, 500, 0.8],
  ['tea_darj', 'Darjeeling tea leaves', 'g', 1000, 250, 2],
  ['tea_green', 'Green & herbal tea', 'g', 600, 150, 2.4],
  ['butterfly', 'Butterfly pea flowers', 'g', 300, 80, 4],
  ['coffee', 'Coffee beans', 'g', 3000, 800, 1.4],
  ['milk', 'Milk', 'ml', 20000, 5000, 0.065],
  ['sugar', 'Sugar', 'g', 8000, 2000, 0.045],
  ['honey', 'Honey', 'g', 1000, 250, 0.5],
  ['syrup', 'Flavour syrups', 'ml', 3000, 750, 0.6],
  ['chocsyrup', 'Chocolate sauce', 'ml', 2000, 500, 0.5],
  ['icecream', 'Ice cream', 'scoop', 120, 30, 18],
  ['cooler', 'Cooler & shake base', 'ml', 4000, 1000, 0.35],
  ['softdrink', 'Coke / Sprite cans', 'pcs', 48, 12, 22],
  ['water', 'Water bottles 500 ml', 'pcs', 48, 12, 6],
  ['potato', 'Potatoes & fries', 'g', 15000, 4000, 0.04],
  ['oil', 'Cooking oil', 'ml', 15000, 4000, 0.14],
  ['veg', 'Fresh vegetables', 'g', 10000, 3000, 0.05],
  ['corn', 'Sweet corn & baby corn', 'g', 4000, 1000, 0.12],
  ['mushroom', 'Mushrooms', 'g', 3000, 800, 0.25],
  ['chicken', 'Chicken', 'g', 12000, 3000, 0.26],
  ['fish', 'Bhetki fish', 'g', 5000, 1500, 0.55],
  ['prawn', 'Prawns', 'g', 3000, 1000, 0.7],
  ['sausage', 'Sausages', 'pcs', 80, 20, 12],
  ['egg', 'Eggs', 'pcs', 180, 48, 7],
  ['maggi', 'Maggi packets', 'pcs', 96, 24, 14],
  ['pasta', 'Pasta', 'g', 4000, 1000, 0.18],
  ['noodles', 'Hakka noodles', 'g', 6000, 1500, 0.12],
  ['rice', 'Rice', 'g', 15000, 4000, 0.07],
  ['bread', 'Bread slices', 'pcs', 160, 40, 2.5],
  ['bun', 'Burger buns', 'pcs', 50, 15, 8],
  ['pizzabase', 'Pizza bases', 'pcs', 40, 10, 18],
  ['cheese', 'Cheese', 'g', 3000, 800, 0.45],
  ['mozz', 'Mozzarella', 'g', 3000, 800, 0.6],
  ['sauces', 'Sauces & spices', 'g', 5000, 1200, 0.15],
  ['flour', 'Flour & batter mix', 'g', 8000, 2000, 0.05],
];

export function seedInventory() {
  return {
    items: INGREDIENTS.map(([id, name, unit, stock, reorder, cost]) => ({ id, name, unit, stock, reorder, cost })),
    moves: [],
    purchases: [],
  };
}

// ── Recipes ────────────────────────────────────────────────
const has = (n, ...w) => w.some((x) => n.includes(x));

function guessCat(part) {
  const n = part.toLowerCase();
  if (has(n, 'tea', 'latte', 'cappuccino', 'mocha')) return 'hot';
  if (has(n, 'maggi', 'egg (1 egg)', 'poached')) return 'allday';
  if (has(n, 'burger')) return 'pasta';
  if (has(n, 'sandwich')) return 'sandwich';
  if (has(n, 'fried rice', 'manchurian')) return 'chinese';
  return 'appetizers';
}

export function autoRecipe(m) {
  const n = m.name.toLowerCase();
  const tag = (m.tag || '').toLowerCase();
  const r = {};
  const add = (id, q) => (r[id] = (r[id] || 0) + q);
  const veg = m.veg !== false;
  switch (m.cat) {
    case 'combos': {
      for (let part of m.name.split('+')) {
        part = part.trim();
        let mult = 1;
        const count = /^(\d+)\s+/.exec(part);
        if (count) {
          mult = +count[1];
          part = part.slice(count[0].length);
        }
        if (/\(half\)/i.test(part)) mult *= 0.5;
        // "(2 pcs)" of a dish that normally comes as 4 / 6 pieces → a smaller portion
        const pcs = /\((\d+)\s*pcs?\)/i.exec(part);
        if (pcs) {
          const full = /finger/i.test(part) ? 4 : 6;
          mult *= +pcs[1] / full;
        }
        const pseudo = { name: part.replace(/\(.*?\)/g, '').trim(), cat: guessCat(part), tag: /milk tea/i.test(part) ? 'Tea · Milk' : /latte|cappuccino|mocha/i.test(part) ? 'Coffee · Milk' : /tea/i.test(part) ? 'Tea · Black' : '', veg: !/chicken|fish|egg/i.test(part) };
        if (/egg maggi/i.test(part)) add('egg', 1 * mult);
        for (const [id, q] of Object.entries(autoRecipe(pseudo))) add(id, q * mult);
      }
      break;
    }
    case 'hot':
      if (tag.includes('tea')) {
        if (tag.includes('milk')) add('milk', 120);
        add(has(n, 'darjeeling') ? 'tea_darj' : has(n, 'butterfly') ? 'butterfly' : tag.includes('green') || has(n, 'chamomile', 'green') ? 'tea_green' : 'tea_assam', 3);
        add('sugar', tag.includes('milk') ? 10 : 8);
        if (has(n, 'honey')) add('honey', 10);
      } else if (has(n, 'hot chocolate')) {
        add('milk', 200);
        add('chocsyrup', 30);
      } else {
        add('coffee', 16);
        add('sugar', 8);
        if (tag.includes('milk')) add('milk', 150);
        if (has(n, 'caramel', 'butterscotch', 'hazelnut')) add('syrup', 15);
        if (has(n, 'mocha')) add('chocsyrup', 20);
      }
      break;
    case 'cold':
      if (has(n, 'aerated', 'coke')) add('softdrink', 1);
      else if (has(n, 'water')) add('water', 1);
      else if (has(n, 'soda')) {
        add('syrup', 20);
        add('sugar', 15);
      } else if (tag.includes('tea')) {
        add('tea_assam', 4);
        add('syrup', 25);
        add('sugar', 15);
      } else {
        add('coffee', 18);
        add('sugar', 12);
        if (tag.includes('milk')) add('milk', 180);
        if (has(n, 'caramel', 'butterscotch', 'hazelnut', 'strawberry')) add('syrup', 20);
        if (has(n, 'cold coffee')) add('icecream', 1);
      }
      break;
    case 'coolers':
      if (tag.includes('shake')) {
        add('milk', 220);
        add('icecream', 1);
        if (has(n, 'oreo', 'kitkat', 'brownie', 'chocolate')) add('chocsyrup', 20);
        else add('cooler', 30);
      } else {
        add('cooler', 60);
        add('sugar', 10);
      }
      break;
    case 'appetizers':
      if (has(n, 'fries')) {
        add('potato', 180);
        add('oil', 40);
        if (has(n, 'cheese')) add('cheese', 30);
        if (has(n, 'chicken')) add('chicken', 80);
      } else if (has(n, 'potato')) {
        add('potato', 200);
        add('oil', 40);
        add('sauces', 15);
      } else if (has(n, 'pakora')) {
        add(veg ? 'veg' : 'chicken', 150);
        add('flour', 60);
        add('oil', 50);
      } else if (has(n, 'corn')) {
        add('corn', 150);
        add('flour', 30);
        add('oil', 40);
      } else if (has(n, 'mushroom')) {
        add('mushroom', 150);
        add('oil', 30);
        add('sauces', 15);
      } else if (has(n, 'fish')) {
        add('fish', 160);
        add('flour', 40);
        add('oil', 50);
        if (has(n, 'chips')) add('potato', 150);
      } else if (has(n, 'prawn')) {
        add('prawn', 150);
        add('flour', 30);
        add('oil', 40);
      } else if (has(n, 'sausage')) {
        add('sausage', 3);
        add('sauces', 15);
        add('oil', 20);
      } else {
        add('chicken', has(n, 'finger', 'fish finger') ? 100 : 220);
        add('oil', 50);
        add('flour', 30);
        add('sauces', 15);
      }
      break;
    case 'allday':
      if (has(n, 'maggi')) {
        add('maggi', 1);
        add('veg', 30);
        add('oil', 10);
      } else {
        add('egg', 2);
        add('oil', 10);
        if (has(n, 'cheese')) add('cheese', 20);
        if (has(n, 'chicken')) add('chicken', 60);
        if (has(n, 'mushroom')) add('mushroom', 50);
      }
      break;
    case 'pasta':
      if (has(n, 'pasta', 'sauce')) {
        add('pasta', 120);
        add('cheese', 25);
        add('sauces', 30);
        if (has(n, 'white', 'mix')) add('milk', 100);
      } else {
        const patties = has(n, 'double') ? 2 : 1;
        add('bun', 1);
        add('veg', 40);
        add('cheese', 15);
        if (veg) add('potato', 100 * patties);
        else add('chicken', 110 * patties);
        if (has(n, 'bbq')) add('sauces', 15);
      }
      break;
    case 'sandwich':
      if (tag.includes('pizza sandwich')) {
        add('bread', 2);
        add('mozz', 40);
        add('veg', 50);
        if (!veg) add('chicken', 80);
        if (has(n, 'loaded') && !veg) add('sausage', 1);
      } else if (tag === 'pizza') {
        add('pizzabase', 1);
        add('mozz', 70);
        add('sauces', 25);
        add('veg', 60);
        if (!veg) add('chicken', 90);
        if (has(n, 'sausage', 'loaded') && !veg) add('sausage', 2);
        if (has(n, 'corn')) add('corn', 50);
      } else {
        add('bread', has(n, 'club') ? 3 : 2);
        add('veg', 60);
        if (has(n, 'egg', 'club') && (has(n, 'egg') || !veg)) add('egg', has(n, 'egg') ? 2 : 1);
        if (!veg && !has(n, 'egg sandwich')) add('chicken', 90);
        if (has(n, 'club')) add('cheese', 20);
        if (has(n, 'corn')) add('corn', 60);
      }
      break;
    case 'soups':
      add(veg ? 'veg' : 'chicken', veg ? 100 : 80);
      if (!veg) add('veg', 40);
      if (has(n, 'corn')) add('corn', 60);
      if (has(n, 'mushroom')) add('mushroom', 60);
      if (has(n, 'shrimp')) add('prawn', 50);
      add('sauces', 10);
      break;
    case 'chinese':
      if (tag.includes('noodle')) {
        add('noodles', 150);
        add('veg', 60);
        add('oil', 25);
        add('sauces', 20);
      } else if (tag.includes('rice')) {
        add('rice', 180);
        add('veg', 50);
        add('oil', 25);
        add('sauces', 15);
      } else {
        if (has(n, 'chicken')) add('chicken', 200);
        else if (has(n, 'fish')) add('fish', 180);
        else if (has(n, 'prawn')) add('prawn', 150);
        else if (has(n, 'potato')) add('potato', 200);
        else if (has(n, 'corn')) add('corn', 150);
        else if (has(n, 'mushroom')) add('mushroom', 150);
        else add('veg', 150);
        add('flour', 40);
        add('oil', 50);
        add('sauces', 25);
        if (has(n, 'honey')) add('honey', 15);
      }
      break;
    case 'desserts':
      add('icecream', 2);
      if (has(n, 'caramel')) add('syrup', 20);
      else add('chocsyrup', 25);
      if (has(n, 'brownie', 'avalanche')) {
        add('flour', 60);
        add('sugar', 30);
        add('egg', 1);
      }
      break;
    default:
      break;
  }
  for (const k of Object.keys(r)) r[k] = Math.round(r[k] * 10) / 10;
  return r;
}

// Default method steps by dish type — the manager can rewrite them per dish.
export function methodFor(m) {
  if (Array.isArray(m.method) && m.method.length) return m.method;
  const n = m.name.toLowerCase();
  const tag = (m.tag || '').toLowerCase();
  const steps = {
    hot: tag.includes('tea')
      ? tag.includes('milk')
        ? ['Boil water with milk in the tea pan.', 'Add tea leaves (and ginger / cardamom if listed); simmer 2 minutes.', 'Add sugar to taste, strain into a cup.', 'Serve hot.']
        : ['Bring fresh water to a boil.', 'Steep the tea leaves 2–3 minutes (green tea: 80°C, 2 minutes).', 'Strain; add lemon / honey / ginger if listed.', 'Serve hot.']
      : n.includes('hot chocolate')
        ? ['Heat milk until steaming — do not boil.', 'Whisk in chocolate sauce until smooth.', 'Pour into a mug, top with a drizzle.']
        : ['Grind and pull a double espresso shot.', tag.includes('milk') ? 'Steam milk to 60–65°C with fine foam.' : 'Top up with hot water.', 'Add syrup / sauce if listed, then pour.', 'Serve immediately.'],
    cold: ['Fill a tall glass with ice (unless “No ice”).', n.includes('coffee') || n.includes('latte') || n.includes('cappuccino') || n.includes('americano') ? 'Pull espresso and cool it over ice; add milk if listed.' : 'Mix the base / soda as listed.', 'Add syrup and sugar to taste; stir well.', 'Top with ice cream / chocochips if added.'],
    coolers: tag.includes('shake')
      ? ['Add milk, ice cream and the flavour to the blender.', 'Blend 30–40 seconds until thick.', 'Pour into a chilled glass; add toppings if listed.']
      : ['Fill a glass with ice.', 'Add the cooler base and sugar syrup.', 'Top up with chilled soda / water and stir.'],
    appetizers: ['Prep and season the main ingredient.', 'Coat in batter if needed; deep / shallow fry at 170°C until golden.', 'Toss with sauces and spice level as ordered.', 'Plate hot with dip.'],
    allday: n.includes('maggi')
      ? ['Boil 300 ml water; add chopped veggies.', 'Add Maggi and tastemaker; cook 2 minutes.', 'Add the extras listed (egg / chicken / cheese).', 'Serve in a bowl, garnish.']
      : ['Beat the eggs with salt and pepper.', 'Cook on a buttered pan with the fillings listed.', 'Plate with toast if added.'],
    pasta: n.includes('burger')
      ? ['Toast the bun on the flat-top.', 'Cook the patty through (chicken to 75°C).', 'Assemble with sauce, veggies and cheese if added.', 'Serve with fries / dip if part of the order.']
      : ['Boil pasta al dente (8–9 minutes); drain.', 'Make the sauce (red / white / mix) in the pan.', 'Toss pasta with sauce and add-ons; finish with cheese.', 'Serve hot.'],
    sandwich: tag === 'pizza'
      ? ['Spread sauce on the base.', 'Add mozzarella and toppings.', 'Bake until the cheese bubbles (about 8 minutes).', 'Slice and serve.']
      : ['Butter the bread.', 'Layer the fillings and sauces as listed.', 'Grill until golden and crisp.', 'Cut diagonally and serve.'],
    soups: ['Bring stock to a boil.', 'Add the main ingredient and vegetables; simmer 5 minutes.', 'Season, thicken if needed (cornflour slurry).', 'Serve hot.'],
    chinese: tag.includes('noodle') || tag.includes('rice')
      ? ['Heat the wok until smoking; add oil.', 'Stir-fry veg (and egg / chicken as chosen) on high flame.', tag.includes('rice') ? 'Add cooked rice and sauces; toss well.' : 'Add boiled noodles and sauces; toss well.', 'Adjust spice level; serve hot.']
      : ['Batter-fry the main ingredient until crisp.', 'Sauté garlic, chilli and veg in the wok.', 'Add sauces; toss in the fried pieces.', 'Garnish with spring onion; serve hot.'],
    desserts: ['Scoop vanilla ice cream into the bowl.', 'Warm the brownie / sauce if listed.', 'Drizzle and serve immediately.'],
    combos: ['Prepare each item in the combo as per its own recipe.', 'Send the drink and the food out together.'],
  };
  return steps[m.cat] || ['Prepare as per the café’s standard.'];
}

export function recipeOf(m) {
  return m.recipe && Object.keys(m.recipe).length ? m.recipe : autoRecipe(m);
}

// Extra ingredients used by customisation choices.
// prettier-ignore
const ADDON_USE = {
  'Cheese': { cheese: 20 }, 'Mozzarella cheese': { mozz: 30 }, 'Egg': { egg: 1 }, 'Chicken': { chicken: 70 },
  'Mix': { chicken: 50, egg: 1 }, 'Sausage': { sausage: 1 }, 'Prawn': { prawn: 50 }, 'Mushroom': { mushroom: 40 },
  'Corn': { corn: 40 }, 'Veggies': { veg: 40 }, 'Honey': { honey: 10 }, 'Ice cream (1 scoop)': { icecream: 1 },
  'Chocochips': { chocsyrup: 10 }, 'Toast': { bread: 2 },
};

// Ingredients used by one order line (qty included).
export function lineUsage(state, line) {
  const m = state.menu.find((x) => x.id === line.menuId);
  const use = {};
  if (!m) return use;
  for (const [id, q] of Object.entries(recipeOf(m))) use[id] = (use[id] || 0) + q * line.qty;
  for (const a of line.addons || []) for (const [id, q] of Object.entries(ADDON_USE[a.name] || {})) use[id] = (use[id] || 0) + q * line.qty;
  return use;
}

const costMap = (state) => Object.fromEntries((state.inventory?.items || []).map((i) => [i.id, i.cost]));

export function dishCost(state, m, map = costMap(state)) {
  return Object.entries(recipeOf(m)).reduce((a, [id, q]) => a + q * (map[id] || 0), 0);
}

export function lineCost(state, line, map = costMap(state)) {
  return Object.entries(lineUsage(state, line)).reduce((a, [id, q]) => a + q * (map[id] || 0), 0);
}

// Enough stock to make `qty` of this dish?
export function inStock(state, m, qty = 1) {
  if (!state.inventory) return true;
  const stock = Object.fromEntries(state.inventory.items.map((i) => [i.id, i.stock]));
  return Object.entries(recipeOf(m)).every(([id, q]) => stock[id] === undefined || stock[id] >= q * qty);
}

function move(draft, id, delta, reason) {
  const it = draft.inventory.items.find((x) => x.id === id);
  if (!it) return;
  it.stock = Math.round((it.stock + delta) * 10) / 10;
  draft.inventory.moves.unshift({ id: rid(6), at: Date.now(), item: id, delta: Math.round(delta * 10) / 10, reason });
  if (draft.inventory.moves.length > 150) draft.inventory.moves.length = 150;
}

// Called inside a store update when an order reaches the kitchen (or is cancelled).
export function consumeOrder(draft, order, sign = -1) {
  if (!draft.inventory) return;
  if (sign < 0 && order.stockDone) return;
  if (sign > 0 && !order.stockDone) return;
  const total = {};
  for (const l of order.items) for (const [id, q] of Object.entries(lineUsage(draft, l))) total[id] = (total[id] || 0) + q;
  for (const [id, q] of Object.entries(total)) move(draft, id, sign * q, sign < 0 ? `Order #${order.no}` : `Order #${order.no} cancelled`);
  order.stockDone = sign < 0;
  if (sign < 0) order.cost = Math.round(order.items.reduce((a, l) => a + lineCost(draft, l), 0) * 100) / 100;
}

export function restock(draft, id, qty, unitCost, note = '') {
  const it = draft.inventory.items.find((x) => x.id === id);
  if (!it || !(qty > 0)) return;
  move(draft, id, qty, note || 'Restock');
  if (unitCost > 0) it.cost = unitCost;
  draft.inventory.purchases.unshift({ id: rid(6), at: Date.now(), item: id, qty, amount: Math.round(qty * (unitCost || it.cost) * 100) / 100 });
  if (draft.inventory.purchases.length > 150) draft.inventory.purchases.length = 150;
}

export function setCount(draft, id, count) {
  const it = draft.inventory.items.find((x) => x.id === id);
  if (!it || !(count >= 0)) return;
  move(draft, id, count - it.stock, 'Stock count');
}

// Local calendar date "YYYY-MM-DD" (not UTC — Kolkata is 5½ hours ahead).
export function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ── Sales history for the profit reports ───────────────────
// One compact entry per past day: { d: 'YYYY-MM-DD', o: orders, items: { menuId: qty } }.
export function seedHistory(menu, days = 30) {
  const out = [];
  const popular = menu.filter((m) => m.popular);
  const today = new Date();
  for (let i = days; i >= 1; i--) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const weekend = [0, 6].includes(day.getDay());
    const orders = Math.round((weekend ? 48 : 30) + Math.random() * 18);
    const items = {};
    const units = Math.round(orders * (2.2 + Math.random() * 0.6));
    for (let k = 0; k < units; k++) {
      const m = Math.random() < 0.5 ? popular[Math.floor(Math.random() * popular.length)] : menu[Math.floor(Math.random() * menu.length)];
      items[m.id] = (items[m.id] || 0) + 1;
    }
    out.push({ d: ymd(day), o: orders, items });
  }
  return out;
}
