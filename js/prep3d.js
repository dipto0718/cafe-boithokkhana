// Live cooking: the dish is put together from 3D pieces on a small stage.
//   playPrep(stage, dish, addons)         → once (opening a dish)
//   playPrep(stage, dish, addons, {pan})  → tossed in the pan first (while it cooks)
//   dropOnDish(art, choice, from)          → one add-on flies in and lands
import { PICS } from './foodpics.js';
import { lookOf, pic, picKey, emptyKey, CHEESE_ART } from './art.js';
import { reduceMotion } from './ui.js';

// How each kind of dish is made.
const KIND = {
  burger: 'stack', burger2: 'stack', sandwich: 'stack', club: 'stack', toastie: 'stack', pizza: 'pizza',
  noodles: 'wok', rice: 'wok', pasta: 'wok', bites: 'wok', drums: 'wok', fingers: 'wok', prawns: 'wok', omelette: 'wok', eggs: 'wok', fries: 'wok',
  soup: 'bowl', sundae: 'bowl', brownie: 'bowl',
};
const LAYERS = {
  burger: ['bunb', 'let', 'patty', 'cheese?', 'tom', 'on', 'bunt'],
  burger2: ['bunb', 'let', 'patty', 'cheese?', 'patty', 'cheese?', 'tom', 'on', 'bunt'],
  sandwich: ['bread', 'mayo', 'let', 'cheese?', 'tom', 'bread'],
  club: ['bread', 'let', 'cheese', 'bread', 'mayo', 'tom', 'bread'],
  toastie: ['bread', 'red', 'cheese', 'tom', 'cheese', 'bread'],
};
// how thick each layer is, as a share of the stage unit
const THICK = { bunb: 0.1, let: 0.055, patty: 0.085, cheese: 0.022, tom: 0.035, on: 0.025, bunt: 0, bread: 0.062, mayo: 0.02, red: 0.02 };

// What a chosen option looks like: [ingredient, how many]
const CHOICE = {
  Honey: ['honey', 1], Chocochips: ['chips', 3], 'Ice cream (1 scoop)': ['scoop', 1], Cheese: ['cheese', 2], 'Mozzarella cheese': ['mozz', 2], Toast: ['toast', 1],
  Sausage: ['sausage', 2], Veggies: ['capsicum', 2, 'tomato', 1], Corn: ['corn', 3], Mushroom: ['mushroom', 2], Egg: ['egg', 1], Chicken: ['chicken', 2], Prawn: ['prawn', 2],
  Mix: ['chicken', 1, 'egg', 1, 'prawn', 1], Spicy: ['chilli', 2], 'Extra spicy': ['chilli', 4], 'Less ice': ['ice', 1], 'Extra sweet': ['sugar', 2], 'Less sugar': ['sugar', 1],
};
// Choices that take something out instead.
const TAKE_OUT = { 'No ice': 'ice', 'No sugar': 'sugar', Mild: 'chilli' };

const NAME_HINTS = [
  [/chicken|bbq|drums|wings|lolipop/i, 'chicken'], [/\begg/i, 'egg'], [/prawn|shrimp/i, 'prawn'], [/mushroom/i, 'mushroom'], [/corn/i, 'corn'], [/cheese|pizza|margherita/i, 'cheese'], [/sausage/i, 'sausage'],
  [/chilli|peri|schezwan|spicy|hot/i, 'chilli'], [/veg|noodle|hakka|rice|manchurian|maggi|cantonese/i, 'capsicum'], [/pasta|sauce|margherita/i, 'basil'], [/fish/i, 'lemon'],
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pieces = (choice) => {
  const c = CHOICE[choice] || [];
  const out = [];
  for (let i = 0; i < c.length; i += 2) for (let k = 0; k < c[i + 1]; k++) out.push(c[i]);
  return out;
};

export function ingredientsOf(m, addons = []) {
  const l = lookOf(m);
  const list = [
    ...addons.flatMap((a) => pieces(a.name)).filter((x, i, all) => all.indexOf(x) === i),
    ...(l.drink ? [] : NAME_HINTS.filter(([re]) => re.test(m.name)).map(([, k]) => k)),
    ...(l.floats || []),
    ...(l.drink ? [] : ['onion', 'tomato']),
  ];
  return [...new Set(list)].filter((k) => k !== 'bubble' && `in-${k}` in PICS).slice(0, 6);
}

// Small picture for an option button.
export const choicePic = (name) => {
  const kind = TAKE_OUT[name] || (CHOICE[name] || [])[0];
  return kind && `in-${kind}` in PICS ? pic(`in-${kind}`) : '';
};


const running = new WeakMap();
export function stopPrep(stage) {
  running.delete(stage);
}

export async function playPrep(stage, m, addons = [], { pan = false, just = '' } = {}) {
  const l = lookOf(m);
  const cheesy = l.cheese || addons.some((a) => /cheese/i.test(a.name));
  const finalKey = dishKey(l, cheesy);
  const run = {};
  running.set(stage, run);
  const alive = () => stage.isConnected && running.get(stage) === run;
  if (reduceMotion() || m.photo) {
    stage.innerHTML = m.photo ? '' : pic(finalKey, 'pz-done', true);
    return;
  }
  const s = { stage, m, l, addons, cheesy, finalKey, alive, ings: ingredientsOf(m, addons) };
  const kind = l.drink ? 'pour' : KIND[l.art] || 'bowl';
  while (document.hidden && alive()) await wait(900);
  stage.innerHTML = '';
  if (kind === 'wok' && pan) await tossInPan(s);
  if (alive()) await { stack, pizza, wok: plateUp, bowl: plateUp, pour }[kind](s, just);
}
// The finished picture: burgers and sandwiches have one with cheese and one without.
const dishKey = (l, cheesy) => {
  const k = picKey(l, true);
  return CHEESE_ART.includes(l.art) && cheesy && k in PICS ? k : l.pic;
};

// ── small helpers ─────────────────────────────────────────
// Everything is placed from the bottom centre; u = stage unit in px.
const unit = (stage) => Math.min(stage.clientWidth, stage.clientHeight * 1.02);

function put(s, key, { w, x = 0, y = 0, cls = '' }) {
  const el = document.createElement('span');
  el.className = `pz-it ${cls}`;
  const u = unit(s.stage);
  el.style.cssText = `width:${w * u}px;left:calc(50% + ${x * u}px);bottom:${y * u}px`;
  el.innerHTML = pic(key, '', true);
  s.stage.append(el);
  return el;
}
const go = (el, frames, ms, easing = 'cubic-bezier(.3,.7,.3,1)', delay = 0) => el.animate(frames, { duration: ms, easing, delay, fill: 'both' }).finished.catch(() => {});

// width that makes the finished picture fit the stage
function fit(s, key) {
  const [w, h] = PICS[key] || [1, 1];
  const u = unit(s.stage);
  return Math.min(s.stage.clientWidth, (s.stage.clientHeight * w) / h) / u;
}

const falls = (el, from = -160, ms = 460) =>
  go(el, [
    { transform: `translate(-50%, ${from}px) rotate(-6deg)`, opacity: 0 },
    { transform: 'translate(-50%, 0) rotate(0)', opacity: 1, offset: 0.62, easing: 'ease-out' },
    { transform: 'translate(-50%, 0) scale(1.05, .9)', offset: 0.76 },
    { transform: 'translate(-50%, 0) scale(.99, 1.03)', offset: 0.9 },
    { transform: 'translate(-50%, 0)', opacity: 1 },
  ], ms, 'cubic-bezier(.5,.05,.7,.4)');

async function reveal(s, old = []) {
  const done = put(s, s.finalKey, { w: fit(s, s.finalKey), cls: 'pz-done' });
  old.forEach((el) => go(el, [{ opacity: 1 }, { opacity: 0 }], 200, 'linear', 60));
  await go(done, [{ opacity: 0, transform: 'translateX(-50%) scale(.9)' }, { opacity: 1, transform: 'translateX(-50%) scale(1.06)', offset: 0.55 }, { opacity: 1, transform: 'translateX(-50%)' }], 420);
  old.forEach((el) => el.remove());
  glitter(s);
  return done;
}

function glitter(s) {
  const u = unit(s.stage);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.1 + (0.8 * i) / 6);
    const el = document.createElement('i');
    el.className = 'pz-spark';
    s.stage.append(el);
    go(el, [{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * u * 0.5}px), calc(-50% + ${Math.sin(a) * u * 0.42}px)) scale(1) rotate(90deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(calc(-50% + ${Math.cos(a) * u * 0.56}px), calc(-50% + ${Math.sin(a) * u * 0.46}px)) scale(0) rotate(180deg)`, opacity: 0 }], 720).then(() => el.remove());
  }
}

// an ingredient arcs in from the side and disappears into the dish
function toss(s, kind, i, { y = 0.32, ms = 620, w = 0.2 } = {}) {
  const u = unit(s.stage);
  const side = i % 2 ? 1 : -1;
  const el = put(s, `in-${kind}`, { w, y, x: side * 0.04 * (i % 3), cls: 'pz-in' });
  return go(el, [
    { transform: `translate(calc(-50% + ${side * u * 0.62}px), ${u * 0.05}px) rotate(${side * 160}deg) scale(.7)`, opacity: 0 },
    { transform: `translate(calc(-50% + ${side * u * 0.34}px), ${-u * 0.34}px) rotate(${side * 70}deg) scale(1.1)`, opacity: 1, offset: 0.45 },
    { transform: 'translate(-50%, 0) rotate(0) scale(.62)', opacity: 1, offset: 0.92 },
    { transform: `translate(-50%, ${u * 0.05}px) scale(.4)`, opacity: 0 },
  ], ms, 'cubic-bezier(.4,.1,.6,.9)').then(() => el.remove());
}

// ── the ways to cook ──────────────────────────────────────
// Built layer by layer. With `just` (a choice name) the finished stack opens up,
// only that add-on goes in, and it closes again.
async function stack(s, just = '') {
  const { l, m } = s;
  const u = unit(s.stage);
  const list = LAYERS[l.art].filter((x) => x !== 'cheese?' || s.cheesy).map((x) => x.replace('?', ''));
  // same scale as the finished picture, so nothing jumps when it takes over
  const bread = list[0] === 'bread';
  const k = fit(s, s.finalKey) * (bread ? 0.8 : 1);
  const cheese = /cheese/i.test(just);
  const extra = just ? (cheese ? [] : pieces(just)) : s.ings.filter((x) => x !== 'cheese' && s.addons.some((a) => pieces(a.name).includes(x)));
  const last = list.length - 1;
  let y = (bread ? 0.16 : 0.055) * k;
  const old = list.map((name, i) => {
    const el = put(s, `lay-${name === 'patty' ? (m.veg !== false ? 'pattyv' : 'pattyn') : name}`, { w: k, y });
    el.style.zIndex = i + 1;
    if (!just) el.style.opacity = 0;
    el.at = y;
    y += THICK[name] * k * 1.1;
    return el;
  });
  const settle = () => Promise.all(old.map((o) => go(o, [{ transform: 'translate(-50%,0)' }, { transform: 'translate(-50%,3px) scale(1.03,.95)' }, { transform: 'translate(-50%,0)' }], 220)));

  if (just) {
    const cut = cheese ? list.lastIndexOf('cheese') : last; // everything above this lifts off
    const up = old.slice(cheese ? cut + 1 : cut);
    if (cheese) old[cut].style.opacity = 0;
    const lift = -u * (list.length > 7 ? 0.2 : 0.27);
    await Promise.all(up.map((o, i) => go(o, [{ transform: 'translate(-50%,0)' }, { transform: `translate(-50%,${lift - i * u * 0.03}px) rotate(${i % 2 ? 3 : -5}deg)` }], 300, 'cubic-bezier(.3,1.4,.5,1)')));
    if (cheese) await falls(old[cut], -u * 0.5, 420);
    await Promise.all(extra.map((x, i) => wait(i * 110).then(() => s.alive() && toss(s, x, i, { y: old[last].at, ms: 560, w: 0.22 }))));
    if (!s.alive()) return;
    await Promise.all(up.map((o, i) => go(o, [{ transform: `translate(-50%,${lift - i * u * 0.03}px) rotate(${i % 2 ? 3 : -5}deg)` }, { transform: 'translate(-50%,0)' }], 230, 'ease-in', i * 50)));
    await settle();
    if (s.alive()) await reveal(s, old);
    return;
  }
  for (const [i, el] of old.entries()) {
    if (!s.alive()) return;
    // whatever the guest added goes in just before the lid
    if (i === last) for (const [q, x] of extra.entries()) await toss(s, x, q, { y: el.at, ms: 520 });
    el.style.opacity = '';
    const land = falls(el, -u * 0.7, 430);
    await wait(210);
    if (i === last) {
      await land;
      await settle();
    }
  }
  if (s.alive()) await reveal(s, old);
}

async function pizza(s) {
  const base = put(s, 'plain-pizza', { w: fit(s, 'plain-pizza') });
  await falls(base, -unit(s.stage) * 0.6, 520);
  const list = s.ings.filter((x) => x !== 'cheese');
  const u = unit(s.stage);
  const h = base.offsetHeight / u;
  const on = [];
  for (let i = 0; i < 12 && s.alive(); i++) {
    const a = i * 2.4;
    const r = 0.26 * Math.sqrt((i + 0.5) / 12);
    const el = put(s, `in-${list[i % list.length]}`, { w: 0.11, x: Math.cos(a) * r, y: h * 0.5 + Math.sin(a) * r * 0.75 - 0.05 });
    on.push(el);
    falls(el, -u * 0.55, 380);
    await wait(95);
  }
  await wait(330);
  if (s.alive()) await reveal(s, [base, ...on]);
}

async function tossInPan(s) {
  const wok = put(s, 'wok', { w: 0.86, x: 0.1, y: 0.13 });
  const fire = document.createElement('span');
  fire.className = 'pz-fire';
  fire.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
  s.stage.append(fire);
  const u = unit(s.stage);
  await falls(wok, -u * 0.4, 420);
  const bits = [...s.ings, ...s.ings].slice(0, 7).map((k, i) => {
    const el = put(s, `in-${k}`, { w: 0.17, x: (i - 3) * 0.075, y: 0.3 });
    falls(el, -u * 0.6, 360 + i * 40);
    return el;
  });
  await wait(620);
  for (let n = 0; n < 4 && s.alive(); n++) {
    go(wok, [{ transform: 'translateX(-50%) rotate(0)' }, { transform: `translate(calc(-50% + ${u * 0.03}px), 2px) rotate(4deg)`, offset: 0.25 }, { transform: `translate(calc(-50% - ${u * 0.03}px), -7px) rotate(-7deg)`, offset: 0.5 }, { transform: 'translateX(-50%) rotate(0)' }], 760);
    bits.forEach((el, i) => {
      const dx = (((i * 37 + n * 23) % 11) - 5) * 0.012 * u;
      const up = u * (0.26 + ((i * 13 + n * 7) % 9) * 0.022);
      go(el, [{ transform: 'translate(-50%,0)' }, { transform: `translate(calc(-50% + ${dx}px), ${-up}px) rotate(${(i % 2 ? 1 : -1) * 210}deg)`, offset: 0.52, easing: 'ease-in' }, { transform: `translate(-50%,0) rotate(${(i % 2 ? 1 : -1) * 360}deg)` }], 760, 'ease-out', 120 + i * 16);
    });
    await wait(920);
  }
  if (!s.alive()) return;
  await go(wok, [{ transform: 'translateX(-50%)', opacity: 1 }, { transform: 'translate(-50%,-20px) rotate(-14deg)', opacity: 0 }], 260);
  s.stage.innerHTML = '';
}

async function plateUp(s) {
  const key = emptyKey(s.l);
  const old = [];
  if (key in PICS) {
    old.push(put(s, key, { w: fit(s, key) }));
    await falls(old[0], -unit(s.stage) * 0.5, 420);
  }
  await Promise.all(s.ings.slice(0, 5).map((k, i) => wait(i * 120).then(() => s.alive() && toss(s, k, i, { y: 0.24 }))));
  if (s.alive()) await reveal(s, old);
}
async function pour(s) {
  const { l } = s;
  const key = emptyKey(l);
  const u = unit(s.stage);
  const w = fit(s, l.pic);
  const glass = key in PICS ? put(s, key, { w }) : null;
  if (glass) await falls(glass, -u * 0.5, 420);
  const sweet = s.ings.slice(0, 3);
  await Promise.all(sweet.map((k, i) => wait(i * 150).then(() => s.alive() && toss(s, k, i, { y: 0.5, w: 0.16 }))));
  if (!s.alive()) return;
  // the drink rises inside the glass while a stream pours in
  const jet = document.createElement('i');
  jet.className = 'pz-jet';
  jet.style.setProperty('--c', l.a);
  s.stage.append(jet);
  go(jet, [{ transform: 'translateX(-50%) scaleY(0)' }, { transform: 'translateX(-50%) scaleY(1)' }], 200, 'ease-in');
  const full = put(s, l.pic, { w, cls: 'pz-done' });
  const img = full.firstElementChild;
  go(jet, [{ opacity: 1 }, { opacity: 0 }], 180, 'linear', 1150).then(() => jet.remove());
  await img.animate([{ clipPath: 'inset(96% 0 0 0)' }, { clipPath: 'inset(34% 0 0 0)', offset: 0.75 }, { clipPath: 'inset(-4% 0 0 0)' }], { duration: 1650, easing: 'cubic-bezier(.4,.1,.5,1)', fill: 'both' }).finished.catch(() => {});
  glass?.remove();
  if (!s.alive()) return;
  glitter(s);
  await go(full, [{ transform: 'translateX(-50%)' }, { transform: 'translateX(-50%) scale(1.04,.97)' }, { transform: 'translateX(-50%)' }], 260);
}

// ── add-ons on the finished dish ──────────────────────────
// where things land on the picture: x, y (0…1 from the top left) and how far apart
const TOP = {
  noodles: [0.5, 0.33, 0.25], rice: [0.5, 0.33, 0.25], pasta: [0.5, 0.38, 0.24], soup: [0.5, 0.4, 0.2], bites: [0.5, 0.36, 0.18], drums: [0.5, 0.55, 0.2], fingers: [0.5, 0.36, 0.18], prawns: [0.5, 0.42, 0.2],
  omelette: [0.5, 0.45, 0.2], eggs: [0.5, 0.48, 0.2], pizza: [0.5, 0.48, 0.24], fries: [0.5, 0.2, 0.16], tall: [0.5, 0.26, 0.12], shake: [0.5, 0.24, 0.12], cooler: [0.45, 0.26, 0.1], mug: [0.47, 0.26, 0.12], glasscup: [0.48, 0.24, 0.1], kulhad: [0.5, 0.17, 0.14],
};
const MELTS = ['honey', 'sugar']; // gone once stirred in

// art = the .fv-art element, from = the tapped button. Returns nothing; safe to call often.
export function dropOnDish(art, m, choice, from, { off = false, addons = [] } = {}) {
  const img = art?.querySelector('.fv-prod img');
  if (!img) return;
  const l = lookOf(m);
  const isStack = KIND[l.art] === 'stack' && !m.photo;
  if (isStack) img.src = `assets/food/${dishKey(l, l.cheese || addons.some((a) => /cheese/i.test(a.name)))}.webp`;
  if (reduceMotion()) return;
  if (isStack && !off && pieces(choice).length) return openStack(art, m, addons, choice);
  const layer = art.querySelector('.fv-drops') || art.appendChild(Object.assign(document.createElement('span'), { className: 'fv-drops' }));
  const box = img.getBoundingClientRect();
  const base = art.getBoundingClientRect();
  const slug = choice.replace(/\W/g, '');
  const leave = (el) => go(el, [{ opacity: 1 }, { transform: `translate(${Math.random() * 60 - 30}px,-70px) rotate(120deg) scale(.5)`, opacity: 0 }], 380).then(() => el.remove());
  if (off) return layer.querySelectorAll(`[data-c="${slug}"]`).forEach(leave);

  const jiggle = () => img.animate([{ transform: 'none' }, { transform: 'scale(1.05,.93)' }, { transform: 'scale(.98,1.04)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  const make = (kind) => {
    const el = document.createElement('img');
    el.src = `assets/food/in-${kind}.webp`;
    el.alt = '';
    el.dataset.c = slug;
    layer.append(el);
    return el;
  };
  const out = TAKE_OUT[choice];
  const [cx, cy, sp] = TOP[l.art] || [0.5, 0.42, 0.14];
  const size = Math.max(30, box.width * (['tall', 'cooler', 'shake', 'kulhad', 'mug', 'glasscup'].includes(l.art) ? 0.3 : 0.2));
  const at = (x, y) => [box.left - base.left + box.width * x, box.top - base.top + box.height * y];
  if (out) {
    const el = make(out);
    const [x, y] = at(cx, cy);
    el.style.cssText = `width:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
    jiggle();
    leave(el);
    return;
  }
  const f = from.getBoundingClientRect();
  pieces(choice).forEach((kind, i, all) => {
    const el = make(kind);
    const a = layer.childElementCount * 2.4 + 0.4; // spread around the plate, no two on one spot
    const r = sp;
    const [x, y] = at(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55);
    el.style.cssText = `width:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
    const dx = f.left + f.width / 2 - base.left - x;
    const dy = f.top + f.height / 2 - base.top - y;
    const spin = (i % 2 ? 1 : -1) * (12 + ((i * 29) % 30));
    const stays = !MELTS.includes(kind);
    go(el, [
      { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: 0 },
      { transform: `translate(${dx * 0.45}px,${Math.min(dy, 0) - 90}px) rotate(${spin * 7}deg) scale(1.35)`, opacity: 1, offset: 0.5 },
      { transform: `translate(0,0) rotate(${spin}deg) scale(${stays ? 1 : 0.7})`, opacity: 1, offset: 0.86 },
      stays ? { transform: `translate(0,0) rotate(${spin}deg) scale(1)`, opacity: 1 } : { transform: `translate(0,10px) rotate(${spin}deg) scale(.3)`, opacity: 0 },
    ], 640, 'cubic-bezier(.35,.1,.45,1)', i * 90).then(() => {
      if (i === all.length - 1) jiggle();
      if (!stays) el.remove();
    });
  });
}

// burger or sandwich: it opens, the add-on goes in, it closes
function openStack(art, m, addons, just) {
  art.querySelector('.pz')?.remove();
  const stage = Object.assign(document.createElement('div'), { className: 'pz' });
  art.append(stage);
  const box = art.parentElement;
  box.classList.add('building');
  playPrep(stage, m, addons, { just }).then(() => {
    if (!stage.isConnected) return; // a newer tap took over
    stage.remove();
    box.classList.remove('building');
  });
}
