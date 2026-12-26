// Dish pictures and colours. Every dish gets a 3D-rendered picture (assets/food,
// made by tools/render3d) and its own colour world, picked from its name.
import { esc } from './utils.js';
import { PICS } from './foodpics.js';

const src = (key) => `assets/food/${key}.webp`;
const has3d = (key) => key in PICS;

// ── Colour worlds ──────────────────────────────────────────
// Backgrounds are deep enough for white text (4.5:1 or better); hi = light accent.
const GOLD = '#FFD65A';
const PEACH = '#FFC08F';
const LIME = '#DDF27A';
const PINK = '#FFB9C8';
const SKY = '#BFE6FF';
const LILAC = '#DCC9FF';
const CREAM = '#FFE9C4';
const W = '#FFFDF7';
const NIGHT = '#2A211D';

// [keywords, background, accent, ghost word, {a,b,c,d}, floats]
// prettier-ignore
const DRINK = [
  [['butterfly'], '#3A3CA3', LILAC, 'BLUE PEA', { a: '#4348D6', b: '#7C80F5' }, ['petal', 'lemon']],
  [['chamomile'], '#836C0E', '#FFF0A6', 'CHAMOMILE', { a: '#E0B62E', b: '#F2D56A' }, ['daisy', 'tealeaf']],
  [['lemon honey'], '#97600A', '#FFE08A', 'HONEY', { a: '#E39A1C', b: '#F6C04C' }, ['lemon', 'ginger']],
  [['masala lemon', 'lemon tea'], '#6A7412', LIME, 'LEMON', { a: '#D98F1E', b: '#EDB64A', c: '#F3C928' }, ['lemon', 'leaf']],
  [['ginger'], '#9A5318', PEACH, 'GINGER', { a: '#C46A1E', b: '#DE8F3E' }, ['ginger', 'tealeaf']],
  [['darjeeling'], '#95560F', '#FFDF9E', 'DARJEELING', { a: '#D88222', b: '#EBA647' }, ['tealeaf', 'tealeaf']],
  [['earl grey'], '#4A4B63', '#D9DCF5', 'EARL GREY', { a: '#A8551C', b: '#C8743A' }, ['tealeaf', 'orange']],
  [['oolong'], '#5E4A1E', '#EED9A0', 'OOLONG', { a: '#A65E1C', b: '#C98438' }, ['tealeaf', 'tealeaf']],
  [['assam'], '#8A2C17', PEACH, 'ASSAM', { a: '#A33C12', b: '#C8602A' }, ['tealeaf', 'tealeaf']],
  [['green tea'], '#3B7230', LIME, 'GREEN', { a: '#9DB63A', b: '#C2D468' }, ['tealeaf', 'leaf']],
  [['cardamom'], '#5F6A24', '#E9F0B0', 'ELAICHI', { a: '#C98A56' }, ['tealeaf', 'bubble']],
  [['milk tea'], '#9A4E26', CREAM, 'CHA', { a: '#C98A56' }, ['tealeaf', 'ginger']],
  [['hot chocolate', 'chocolate'], '#58281A', PEACH, 'COCOA', { a: '#6A3018', b: '#E9C39C', c: '#D92A3C' }, ['choc', 'bubble']],
  [['mocha'], '#5E3122', PEACH, 'MOCHA', { a: '#7A4323', b: '#F0D9BC', c: '#D92A3C' }, ['bean', 'choc']],
  [['hazelnut'], '#71452A', CREAM, 'HAZELNUT', { a: '#A56A3A', b: '#F3DDBE', c: '#C8102E' }, ['bean', 'bean']],
  [['butterscotch'], '#96580C', '#FFE3A0', 'SCOTCH', { a: '#DE9A34', b: '#FBE3B4', c: '#C8102E' }, ['bubble', 'choc']],
  [['caramel'], '#91500F', '#FFDC9A', 'CARAMEL', { a: '#A85F1E', b: '#F6D7A2', c: '#C8102E' }, ['bean', 'bubble']],
  [['strawberry oreo'], '#A82A4C', PINK, 'OREO', { a: '#F08CA6', b: '#3A2A2E', c: '#fff' }, ['strawberry', 'choc']],
  [['strawberry mango'], '#B0442E', '#FFD0A0', 'STRANGO', { a: '#F4604E', b: '#FDB53C', c: '#F28A1E' }, ['strawberry', 'orange']],
  [['strawberry'], '#AE2C4B', PINK, 'STRAWBERRY', { a: '#EE5A78', b: '#FFC2CF', c: '#FF6E88' }, ['strawberry', 'ice']],
  [['oreo'], '#2E3543', SKY, 'OREO', { a: '#B9BCC4', b: '#26232A', c: '#5B8CC8' }, ['choc', 'bubble']],
  [['kitkat'], '#9A1E22', PEACH, 'KITKAT', { a: '#B47A4E', b: '#5A2A16', c: '#E8313C' }, ['choc', 'choc']],
  [['brownie'], '#47221A', PEACH, 'BROWNIE', { a: '#8A5636', b: '#3B1A0E', c: '#F3C13A' }, ['choc', 'choc']],
  [['blue lagoon'], '#0B6596', SKY, 'LAGOON', { a: '#138FD6', b: '#7FE0F5', c: '#F3C928' }, ['ice', 'lemon']],
  [['blue apple'], '#1D5FA8', SKY, 'BLUE APPLE', { a: '#2276DC', b: '#8CCBFF', c: '#8CC63F' }, ['ice', 'lime']],
  [['blueberry'], '#56378E', LILAC, 'BLUEBERRY', { a: '#6C48C0', b: '#C3AAF2', c: '#8E6BE0' }, ['berry', 'ice']],
  [['black currant'], '#4A2055', PINK, 'CURRANT', { a: '#6E2C7E', b: '#C27AC8', c: '#A24AB0' }, ['berry', 'ice']],
  [['green apple'], '#447519', LIME, 'APPLE', { a: '#79B62C', b: '#CBE985', c: '#8CC63F' }, ['lime', 'ice']],
  [['watermelon'], '#AC2838', PINK, 'MELON', { a: '#EC4456', b: '#FF9AA0', c: '#58A746' }, ['strawberry', 'ice']],
  [['pineapple'], '#836600', '#FFF0A0', 'PINEAPPLE', { a: '#F2BE22', b: '#FFE88E', c: '#F3C928' }, ['lemon', 'ice']],
  [['peach'], '#AA4A2E', '#FFD6B8', 'PEACH', { a: '#F0884A', b: '#FFC08A', c: '#F28A1E' }, ['orange', 'leaf']],
  [['mango'], '#A95400', '#FFE08A', 'MANGO', { a: '#F99A1C', b: '#FFD25E', c: '#F28A1E' }, ['orange', 'ice']],
  [['orange'], '#B0480F', '#FFD9A0', 'ORANGE', { a: '#F47A1A', b: '#FFC067', c: '#F28A1E' }, ['orange', 'ice']],
  [['lychee'], '#A63E63', PINK, 'LYCHEE', { a: '#F3A5BC', b: '#FFE3EA', c: '#E86A8E' }, ['petal', 'ice']],
  [['masala coke'], '#74151E', PEACH, 'MASALA', { a: '#4A1710', b: '#8A3420', c: '#F3C928' }, ['lemon', 'chilli']],
  [['aerated', 'coke'], '#8C1820', PINK, 'FIZZ', { a: '#4A1710', b: '#8A3420', c: '#F3C928' }, ['ice', 'bubble']],
  [['lime soda', 'lime'], '#2F7247', LIME, 'LIME', { a: '#BFE0A0', b: '#EFF9D8', c: '#8CC63F' }, ['lime', 'bubble']],
  [['masala soda'], '#6F5116', '#FFE3A0', 'MASALA', { a: '#C99A4A', b: '#EED7A2', c: '#8CC63F' }, ['lime', 'bubble']],
  [['water'], '#17659A', SKY, 'JOL', { a: '#7CC4EE', b: '#1D5FA8' }, ['bubble', 'ice']],
  [['cold coffee'], '#6A3E24', CREAM, 'COLD', { a: '#8A5430', b: '#F4DEC0', c: '#C8102E' }, ['ice', 'bean']],
  [['cappuccino'], '#7E4B2C', CREAM, 'CAPPA', { a: '#9A5F34', b: '#FFF3DE', c: '#C8102E' }, ['bean', 'bean']],
  [['latte'], '#85563A', CREAM, 'LATTE', { a: '#B47B4C', b: '#FFF3DE', c: '#C8102E' }, ['bean', 'bean']],
  [['americano'], '#40261B', PEACH, 'AMERICANO', { a: '#3A1C10', b: '#7A4322', c: '#C8102E' }, ['bean', 'ice']],
  [['coffee'], '#5A3522', CREAM, 'COFFEE', { a: '#7A4323', b: '#F0D9BC', c: '#C8102E' }, ['bean', 'bean']],
  [['tea'], '#8A2C17', PEACH, 'CHA', { a: '#A33C12', b: '#C8602A', c: '#F3C928' }, ['tealeaf', 'tealeaf']],
];

// prettier-ignore
const FOOD = [
  // name words → [artwork, background, accent, ghost word, colours, floats]
  [['brownie'], 'brownie', '#47221A', PEACH, 'BROWNIE', { a: '#5E2A14', b: '#4A2012', c: '#D92A3C', d: W }, ['choc', 'strawberry']],
  [['avalanche'], 'brownie', '#34160F', PEACH, 'CHOCO', { a: '#6B2F14', b: '#341409', c: '#F3C13A', d: '#F1E4D2' }, ['choc', 'choc']],
  [['caramel sauce'], 'sundae', '#91500F', '#FFDC9A', 'VANILLA', { a: '#C97A1E', c: '#D92A3C' }, ['strawberry', 'bubble']],
  [['chocolate sauce', 'ice cream'], 'sundae', '#58281A', PEACH, 'VANILLA', { a: '#55260F', c: '#D92A3C' }, ['choc', 'strawberry']],
  [['cheese chicken fries'], 'fries', '#9A2A14', GOLD, 'LOADED', { a: '#F0B544', b: '#FFC93C', c: '#B8340F' }, ['chilli', 'cheese']],
  [['peri peri cheese fries', 'cheese fries'], 'fries', '#A5330F', GOLD, 'CHEESY', { a: '#F6C04A', b: '#FFD045', c: '#C8330F' }, ['cheese', 'chilli']],
  [['peri peri french fries'], 'fries', '#A8300F', PEACH, 'PERI PERI', { a: '#F0A93A', b: 'transparent', c: '#C8330F' }, ['chilli', 'chilli']],
  [['fries'], 'fries', '#A81D26', GOLD, 'FRIES', { a: '#F9CB55', b: 'transparent', c: 'transparent' }, ['tomato', 'bubble']],
  [['fish & chips'], 'fingers', '#1B5F68', '#FFE08A', 'FISH', { a: '#E09A3C', b: '#F6F1DA', c: '#4FA345', d: W }, ['lemon', 'leaf']],
  [['fish finger'], 'fingers', '#17606E', '#FFE08A', 'BHETKI', { a: '#E09A3C', b: '#F2B92E', c: '#4FA345', d: W }, ['lemon', 'leaf']],
  [['strips'], 'fingers', '#9A4210', GOLD, 'CRISPY', { a: '#D9862C', b: '#C8331F', c: '#4FA345', d: W }, ['chilli', 'leaf']],
  [['pan fried fish', 'butter garlic fish', 'garlic fish'], 'bites', '#1B5F68', '#FFE08A', 'BHETKI', { a: '#D99A4A', b: '#8CC63F', c: '#C8331F', d: NIGHT }, ['lemon', 'leaf']],
  [['fish'], 'bites', '#12616A', PEACH, 'FISH', { a: '#C95A26', b: '#8CC63F', c: '#E33D2E', d: NIGHT }, ['chilli', 'lemon']],
  [['prawn'], 'prawns', '#0F6660', PEACH, 'PRAWN', { a: '#F07A3C', b: '#F9A25A', c: '#C8331F', d: W }, ['lemon', 'chilli']],
  [['lolipop', 'lollipop'], 'drums', '#9B2417', GOLD, 'LOLLIPOP', { a: '#B8361A', b: '#8CC63F', c: '#F3C13A', d: W }, ['chilli', 'onion']],
  [['drums of heaven'], 'drums', '#7E1D1C', PEACH, 'HEAVEN', { a: '#A82A18', b: '#8CC63F', c: '#F7E2A0', d: NIGHT }, ['chilli', 'chilli']],
  [['wings'], 'drums', '#5A2417', PEACH, 'WINGS', { a: '#7A2C14', b: '#F7E2A0', c: '#8CC63F', d: W }, ['chilli', 'onion']],
  [['pizza sandwich'], 'toastie', '#9C3A12', GOLD, 'MELT', { a: '#C96A2C', b: '#FFD257' }, ['cheese', 'tomato']],
  [['sausage pizza'], 'pizza', '#A02818', GOLD, 'SAUSAGE', { a: '#F7C75E', b: '#B8382A', c: '#4E8A2C' }, ['tomato', 'cheese']],
  [['margherita'], 'pizza', '#2F6B33', '#FFE9A6', 'MARGHERITA', { a: '#F9D27A', b: '#E33D2E', c: '#3C8A38' }, ['tomato', 'leaf']],
  [['corn pizza'], 'pizza', '#8A5E00', '#FFF0A0', 'CORN', { a: '#FBD56C', b: '#F7C832', c: '#4E8A2C' }, ['corn', 'cheese']],
  [['non-veg loaded', 'bbq chicken pizza', 'peri peri chicken pizza', 'chicken delight'], 'pizza', '#8E2413', GOLD, 'LOADED', { a: '#F6C258', b: '#A8512A', c: '#4E8A2C' }, ['cheese', 'chilli']],
  [['pizza'], 'pizza', '#356A2C', '#FFE9A6', 'PIZZA', { a: '#F9D27A', b: '#5E9A3A', c: '#C6609A' }, ['tomato', 'leaf']],
  [['chicken club'], 'club', '#7C3E12', GOLD, 'CLUB', { a: '#D79A5A', b: '#FFC93C' }, ['tomato', 'leaf']],
  [['veg club'], 'club', '#3F6E22', LIME, 'CLUB', { a: '#A9CC5A', b: '#FFD257' }, ['tomato', 'leaf']],
  [['egg sandwich'], 'sandwich', '#8A5F00', '#FFF0A0', 'EGG', { a: '#FBE07A', b: '#FFF6DC' }, ['tomato', 'leaf']],
  [['corn sandwich'], 'sandwich', '#7F6500', '#FFF0A0', 'CORN', { a: '#F7D24A', b: '#FFE9A6' }, ['corn', 'leaf']],
  [['mustard chicken'], 'sandwich', '#876000', '#FFE88E', 'MUSTARD', { a: '#D9A04A', b: '#F2C21F' }, ['leaf', 'onion']],
  [['chicken sandwich'], 'sandwich', '#93470F', GOLD, 'SANDWICH', { a: '#D08B4C', b: '#FFD257' }, ['tomato', 'leaf']],
  [['sandwich'], 'sandwich', '#4A7020', LIME, 'SANDWICH', { a: '#9CC24E', b: '#FFE08A' }, ['tomato', 'leaf']],
  [['double patty chicken'], 'burger2', '#8F3310', GOLD, 'DOUBLE', { a: '#9A5524', b: '#FFF3DE' }, ['tomato', 'onion']],
  [['double patty'], 'burger2', '#3F6B22', LIME, 'DOUBLE', { a: '#A87830', b: '#FFF3DE' }, ['tomato', 'leaf']],
  [['bbq'], 'burger', '#61281A', PEACH, 'BBQ', { a: '#7A3A1A', b: '#8E2A14' }, ['onion', 'chilli'], 'pasta'],
  [['chicken burger'], 'burger', '#96420E', GOLD, 'BURGER', { a: '#B96A2A', b: '#FFF3DE' }, ['tomato', 'onion']],
  [['burger'], 'burger', '#44701F', LIME, 'BURGER', { a: '#B98534', b: '#FFF3DE' }, ['tomato', 'leaf']],
  [['white sauce'], 'pasta', '#5E6137', '#FFF3CF', 'ALFREDO', { a: '#FFF1D6', b: '#FFFDF7', c: '#4FA345', d: '#3A3A2E' }, ['cheese', 'leaf']],
  [['mix sauce'], 'pasta', '#A5432B', '#FFE0C0', 'PINK', { a: '#F08A5E', b: '#FFF3DE', c: '#4FA345', d: W }, ['tomato', 'cheese']],
  [['red sauce', 'pasta'], 'pasta', '#99231A', GOLD, 'PASTA', { a: '#D93A24', b: '#FFF3DE', c: '#4FA345', d: W }, ['tomato', 'leaf']],
  [['chilli maggi'], 'noodles', '#9E1F17', GOLD, 'JHAL', { a: '#F0A93A', b: '#D92A1C', c: '#6DB33F', d: '#F3C13A' }, ['chilli', 'chilli']],
  [['maggi'], 'noodles', '#A34A0B', '#FFE88E', 'MAGGI', { a: '#F9C93E', b: '#F28A3C', c: '#6DB33F', d: '#D9202F' }, ['corn', 'leaf']],
  [['egg fried rice'], 'rice', '#7A5600', '#FFF0A0', 'RICE', { a: '#FBE3A0', b: '#FFB52E', c: '#4E9A35', d: '#C8102E' }, ['corn', 'leaf']],
  [['omelette'], 'omelette', '#8D5F00', '#FFF0A0', 'OMELETTE', { a: '#FFC93C', b: '#E33D2E', c: '#4E8A2C', d: W }, ['tomato', 'onion']],
  [['boiled egg', 'poached', 'egg'], 'eggs', '#8A5200', '#FFE88E', 'DIM', { a: '#FFA61E', b: '#FFC93C', c: '#C8331F', d: NIGHT }, ['chilli', 'leaf']],
  [['schezwan'], null, '#961A13', GOLD, 'SCHEZWAN', { a: '#E3762A', b: '#D92A1C', c: '#8CC63F', d: NIGHT }, ['chilli', 'chilli'], 'chinese'],
  [['chilli garlic'], null, '#9C2A12', GOLD, 'JHAL', { a: '#EFA544', b: '#D92A1C', c: '#8CC63F', d: W }, ['chilli', 'onion'], 'chinese'],
  [['cantonese'], null, '#2F6448', '#EFF9C8', 'CANTON', { a: '#F2CF7E', b: '#F28A3C', c: '#6DB33F', d: W }, ['leaf', 'corn'], 'chinese'],
  [['hot & sour'], 'soup', '#93300F', GOLD, 'HOT SOUR', { a: '#C24A17', b: '#F6D9A0', c: '#6DB33F', d: NIGHT }, ['chilli', 'leaf']],
  [['sweet corn'], 'soup', '#806400', '#FFF0A0', 'CORN', { a: '#F4CF5E', b: '#F7C832', c: '#4FA345', d: W }, ['corn', 'leaf']],
  [['mushroom soup', 'cream of'], 'soup', '#5F4A36', CREAM, 'MUSHROOM', { a: '#E3CBA6', b: '#9A7550', c: '#4FA345', d: W }, ['leaf', 'bubble']],
  [['shrimp'], 'soup', '#0F6660', PEACH, 'SHRIMP', { a: '#F0B27A', b: '#F07A3C', c: '#4FA345', d: W }, ['lemon', 'leaf']],
  [['soup'], 'soup', '#4E6A2A', '#F3F3B8', 'SOUP', { a: '#E3C978', b: '#F28A3C', c: '#4FA345', d: W }, ['leaf', 'corn']],
  [['noodle'], 'noodles', '#94430D', GOLD, 'HAKKA', { a: '#EFC06A', b: '#F28A3C', c: '#6DB33F', d: '#C8102E' }, ['onion', 'leaf']],
  [['fried rice', 'rice'], 'rice', '#6F5A12', '#FFF0A0', 'RICE', { a: '#F6E2AE', b: '#F28A3C', c: '#4E9A35', d: '#C8102E' }, ['corn', 'leaf']],
  [['honey chilli'], 'bites', '#9A4408', '#FFE08A', 'HONEY', { a: '#E08A22', b: '#8CC63F', c: '#FFF3DE', d: NIGHT }, ['chilli', 'onion']],
  [['veg manchurian'], 'bites', '#4A5F1C', GOLD, 'MANCHURIAN', { a: '#8A4A1E', b: '#8CC63F', c: '#F3C13A', d: W }, ['onion', 'leaf']],
  [['manchurian'], 'bites', '#5A2A16', GOLD, 'MANCHURIAN', { a: '#94451C', b: '#8CC63F', c: '#F3C13A', d: W }, ['onion', 'chilli']],
  [['mushroom'], 'bites', '#5C4632', CREAM, 'MUSHROOM', { a: '#B07C4C', b: '#8CC63F', c: '#D92A1C', d: W }, ['leaf', 'chilli']],
  [['baby corn', 'corn'], 'bites', '#7F6200', '#FFF0A0', 'CORN', { a: '#F2BB38', b: '#8CC63F', c: '#D92A1C', d: NIGHT }, ['corn', 'chilli']],
  [['veg pakora', 'pakora'], 'bites', '#8E5208', '#FFE88E', 'PAKORA', { a: '#D58B2A', b: '#6DB33F', c: '#D92A1C', d: W }, ['chilli', 'leaf']],
  [['potato'], 'bites', '#97400E', GOLD, 'ALOO', { a: '#D9762A', b: '#8CC63F', c: '#D92A1C', d: NIGHT }, ['chilli', 'onion']],
  [['sausage'], 'bites', '#86211F', GOLD, 'SAUSAGE', { a: '#B5362A', b: '#8CC63F', c: '#F3C13A', d: W }, ['onion', 'chilli']],
  [['poppers'], 'bites', '#95490B', GOLD, 'POPPERS', { a: '#DE9230', b: '#8CC63F', c: '#D92A1C', d: W }, ['chilli', 'leaf']],
  [['butter garlic', 'garlic chicken'], 'bites', '#6B5514', '#FFF0A0', 'GARLIC', { a: '#D29A44', b: '#8CC63F', c: '#FFF3DE', d: NIGHT }, ['leaf', 'onion']],
  [['chilli chicken', 'chicken'], 'bites', '#952015', GOLD, 'CHILLI', { a: '#B83A1C', b: '#8CC63F', c: '#F3C13A', d: NIGHT }, ['chilli', 'onion']],
];

// prettier-ignore
const FALLBACK = {
  hot: ['glasscup', '#8A2C17', PEACH, { a: '#A33C12', b: '#C8602A' }, ['tealeaf', 'bubble']],
  cold: ['tall', '#6A3E24', CREAM, { a: '#8A5430', b: '#F4DEC0', c: '#C8102E' }, ['ice', 'bubble']],
  coolers: ['cooler', '#0B6596', SKY, { a: '#138FD6', b: '#7FE0F5', c: '#F3C928' }, ['ice', 'lemon']],
  desserts: ['sundae', '#58281A', PEACH, { a: '#55260F', c: '#D92A3C' }, ['choc', 'strawberry']],
};

const has = (n, words) => words.some((w) => n.includes(w));
const longestWord = (name) => (name.replace(/\(.*?\)/g, '').match(/[A-Za-z]{3,}/g) || ['ADDA']).sort((a, b) => b.length - a.length)[0].slice(0, 11).toUpperCase();

function drinkArt(m, n) {
  const tag = (m.tag || '').toLowerCase();
  if (n.includes('water') && !n.includes('melon') && !n.includes('aerated')) return 'bottle';
  if (m.cat === 'hot') return n.includes('milk tea') ? 'kulhad' : tag.includes('tea') || n.includes('tea') ? 'glasscup' : 'mug';
  if (m.cat === 'coolers') return tag.includes('shake') || n.includes('shake') ? 'shake' : 'cooler';
  return tag.includes('fizz') || /soda|coke/.test(n) || tag.includes('iced tea') ? 'cooler' : 'tall';
}

function single(m) {
  const n = m.name.toLowerCase();
  if (['hot', 'cold', 'coolers'].includes(m.cat)) {
    const hit = DRINK.find(([w]) => has(n, w));
    if (hit) return { art: drinkArt(m, n), bg: hit[1], hi: hit[2], word: hit[3], ...hit[4], floats: hit[5], drink: true };
  }
  const tag = (m.tag || '').toLowerCase();
  const hit = FOOD.find(([w, , , , , , , cat]) => has(n, w) && (!cat || m.cat === cat));
  if (hit) {
    // noodle / rice dishes share sauces, so the bowl comes from the sub-group
    const art = hit[1] || (n.includes('noodle') || tag.includes('noodle') ? 'noodles' : n.includes('rice') || tag.includes('rice') ? 'rice' : 'bites');
    return { art, bg: hit[2], hi: hit[3], word: hit[4], ...hit[5], floats: hit[6] };
  }
  const fb = FALLBACK[m.cat] || ['bites', '#8E1B2B', GOLD, { a: '#C96A2C', b: '#8CC63F', c: '#F3C13A', d: NIGHT }, ['leaf', 'chilli']];
  return { art: fb[0], bg: fb[1], hi: fb[2], word: longestWord(m.name), ...fb[3], floats: fb[4], drink: ['hot', 'cold', 'coolers'].includes(m.cat) };
}

// File name of the rendered picture for a look (see tools/render3d).
const slug = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export const picKey = (l, cheese = l.cheese) => [l.art, slug(l.word1 || l.word), slug(l.a), slug(l.b), slug(l.c), cheese && 'ch'].filter(Boolean).join('-');
// Cheese is a paid add-on here, so these are drawn with and without it.
export const CHEESE_ART = ['burger', 'burger2', 'sandwich'];
// The dish picture; an unknown (new) dish borrows one of the same kind.
const spare = {};
const picOf = (l, cheese = l.cheese) => {
  const k = picKey(l, cheese);
  if (has3d(k)) return k;
  return (spare[l.art] ??= Object.keys(PICS).find((x) => x.startsWith(l.art + '-')) || 'plain-pizza');
};
// The same plate, bowl or glass with nothing in it yet.
const VESSEL = { glasscup: '', mug: 'c', tall: '', shake: '', cooler: '', kulhad: '', bottle: '', fries: '', sundae: '', brownie: 'word', bites: 'd', drums: 'd', fingers: 'd', prawns: 'd', omelette: 'd', eggs: 'd', noodles: 'd', rice: 'd', pasta: 'd', soup: 'd' };
export const emptyKey = (l) => (l.art in VESSEL ? `empty-${l.art}-${VESSEL[l.art] ? slug(l[VESSEL[l.art]]) || 'x' : 'x'}` : '');

// Soft studio colours like a product shoot: same hue as the deep colour, much
// lighter, with dark text. Chocolate, coffee and other night dishes stay dark.
const NIGHT_DISH = /^(BROWNIE|CHOCO|COCOA|AMERICANO|CURRANT|HEAVEN|BBQ|EARL GREY|KITKAT|MOCHA)$/;
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toHex = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0');
function oklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
  const A = 1.978 * l - 2.4286 * m + 0.4506 * s;
  const B = 0.0259 * l + 0.7828 * m - 0.8087 * s;
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, Math.hypot(A, B), Math.atan2(B, A)];
}
function fromOklch(L, C, h) {
  const [A, B] = [C * Math.cos(h), C * Math.sin(h)];
  const [l, m, s] = [L + 0.3963 * A + 0.2158 * B, L - 0.1056 * A - 0.0639 * B, L - 0.0895 * A - 1.2915 * B].map((x) => x ** 3);
  return '#' + [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2685 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map(toHex).join('');
}
function mood(l) {
  if (NIGHT_DISH.test(l.word1 || l.word)) return { bg: l.bg, hi: l.hi, dark: true };
  const [, C, h] = oklch(l.bg);
  const deg = ((h * 180) / Math.PI + 360) % 360;
  const yellow = deg > 65 && deg < 118;
  return { bg: fromOklch(yellow ? 0.87 : 0.845, Math.min(yellow ? 0.135 : 0.1, C * 1.05), h), hi: fromOklch(0.4, Math.min(0.15, C), h), dark: false };
}

const cache = new Map();
export function lookOf(m) {
  const key = `${m.id}|${m.name}|${m.cat}|${m.tag}`;
  let l = cache.get(key);
  if (l) return l;
  if (m.cat === 'combos' || (m.name.includes(' + ') && !m.tag?.includes('Shake'))) {
    // "2 Milk Tea + Veg Club Sandwich" → draw both halves of the combo
    const parts = m.name.split('+').map((p) => p.replace(/^\s*\d+\s+/, '').replace(/\(.*?\)/g, '').trim());
    const guess = (name) => {
      const n = name.toLowerCase();
      const drink = /\btea\b|latte|cappuccino|mocha|coffee/.test(n);
      return single({ name, cat: drink ? 'hot' : /maggi|egg/.test(n) ? 'allday' : /burger/.test(n) ? 'pasta' : /sandwich/.test(n) ? 'sandwich' : /rice|manchurian/.test(n) ? 'chinese' : 'appetizers', tag: '' });
    };
    const [x, y] = [guess(parts[0]), guess(parts[1] || parts[0])];
    const main = x.drink ? y : x;
    l = { ...main, word1: main.word, pair: x.drink ? x : y, word: (/@(\d+)/.exec(m.tag || '') || [])[1] || 'COMBO', drink: false };
  } else l = single(m);
  l = { ...l, ...mood(l), cheese: CHEESE_ART.includes(l.art) && /cheese/i.test(m.name) };
  l.pic = picOf(l);
  if (l.pair) l.pair = { ...l.pair, pic: picOf(l.pair) };
  cache.set(key, l);
  return l;
}

// One loud line per kind of dish.
const PUNCH = {
  kulhad: 'Kulhad hot. Adda strong.', glasscup: 'Slow sip. Long adda.', mug: 'Bold beans. Soft foam.', tall: 'Cold, creamy, slow melting.',
  shake: 'Thick. Cold. No sharing.', cooler: 'Ice cold. Zero stress.', bottle: 'Stay cool.', fries: 'Crispy to the last one.', bites: 'Hot, crisp, gone.',
  drums: 'Grab the bone. Go.', fingers: 'Crunch out. Soft in.', prawns: 'Juicy, spicy, gone.', omelette: 'Fluffy. Golden. Jhal.', eggs: 'Small plate. Big jhal.',
  noodles: 'Slurp loudly.', rice: 'Smoky wok. Big bowl.', pasta: 'Saucy in every bite.', burger: 'Two hands needed.', burger2: 'Double everything.',
  sandwich: 'Stacked and toasted.', toastie: 'Melty in the middle.', club: 'Three floors of happy.', pizza: 'Pull. Stretch. Repeat.', soup: 'A hug in a bowl.',
  sundae: 'Save the last spoon.', brownie: 'Warm, fudgy, dangerous.',
};
export const punchOf = (m) => {
  const l = lookOf(m);
  return l.pair ? 'Better together.' : PUNCH[l.art] || 'Made for adda.';
};

// Card-colour variables for any element: background, accent and ink.
export const lookStyle = (m) => {
  const l = lookOf(m);
  return `--fv:${l.bg};--fv-hi:${l.hi}${l.dark ? ';--fv-ink:#fff;--fv-pan:rgb(255 255 255 / .13);--fv-chip:rgb(255 255 255 / .16);--fv-btn:#fff;--fv-on:#1b1412' : ''}`;
};

export const pic = (key, cls = '', eager = false) => {
  const [w, h] = PICS[key] || [1, 1];
  return `<img class="${cls}" src="${src(key)}" width="${w}" height="${h}" alt="" draggable="false"${eager ? '' : ' loading="lazy"'} decoding="async">`;
};
const dishPic = (m, l, eager) => (m.photo ? `<img src="${esc(m.photo)}" alt="" class="fv-photo" loading="lazy">` : pic(l.pic, '', eager));

// The shadow is as wide as the picture: narrow under a glass, wide under a plate.
const shade = (m, key) => {
  const [w, h] = PICS[key] || [1, 1];
  return m.photo ? '' : ` style="--sh:${Math.round(Math.max(8, 50 - (46 * w) / h))}%"`;
};

// The product picture with its ghost word behind it.
export function artSvg(m, { word = true, eager = false } = {}) {
  const l = lookOf(m);
  const ghost = word ? `<svg class="fv-gw" viewBox="0 0 240 150" aria-hidden="true"><text class="fv-ghost" x="120" y="128" text-anchor="middle" textLength="228" lengthAdjust="spacingAndGlyphs" font-size="136">${esc(l.word)}</text></svg>` : '';
  const second = l.pair && !m.photo ? `<span class="fv-second"${shade(m, l.pair.pic)}>${pic(l.pair.pic, '', eager)}</span>` : '';
  return `<span class="fv-art${second ? ' two' : ''}" aria-hidden="true">${ghost}<span class="fv-prod"${shade(m, l.pic)}>${dishPic(m, l, eager)}</span>${second}</span>`;
}

// Small square tile (cart rows, order cards, thumbnails).
export function artTile(m, size = 56) {
  return `<span class="fv-tile" style="${lookStyle(m)};width:${size}px;height:${size}px">${dishPic(m, lookOf(m))}</span>`;
}

// Bare product, no tile (flying to the cart, under the cloche).
export function artBare(m, size = 34) {
  if (!m) return '';
  return `<span class="fv-bare" style="width:${size}px;height:${size}px">${dishPic(m, lookOf(m), true)}</span>`;
}

// Bits drifting around the product: ice, beans, leaves, chillies…
const bit = (kind, x, y, s, i) => `<img src="${src('in-' + kind)}" alt="" loading="lazy" decoding="async" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--i:${i};--r:${(i * 47) % 70 - 35}deg">`;
const SPOTS = [[6, 14, 40], [83, 8, 46], [88, 46, 34], [3, 52, 34], [80, 78, 42], [10, 82, 36], [68, 1, 24], [25, 3, 28], [94, 70, 22]];
export function floatsHtml(m, n = 7, spots = SPOTS) {
  const kinds = lookOf(m).floats || ['bubble'];
  return `<span class="fv-floats" aria-hidden="true">${spots.slice(0, n).map(([x, y, s], i) => bit(kinds[i % kinds.length], x, y, s, i)).join('')}</span>`;
}
// Loose floats for screens that are not about one dish.
export const driftHtml = (list) => `<span class="fv-floats" aria-hidden="true">${list.map(([kind, x, y, s], i) => bit(kind, x, y, s, i)).join('')}</span>`;

// Huge word stretched across a panel, behind whatever sits on it.
export const ghostWord = (word, cls) =>
  `<svg class="${cls}" viewBox="0 0 400 210" preserveAspectRatio="none" aria-hidden="true"><text class="fv-ghost" x="200" y="190" text-anchor="middle" textLength="384" lengthAdjust="spacingAndGlyphs" font-size="200">${esc(word)}</text></svg>`;
