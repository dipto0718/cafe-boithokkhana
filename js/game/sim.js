// Cafe Owner Simulator — the rules, with no screen in here.
//   const g = createSim({ mode, day, menu, rng, emit })
//   g.step(dt)          → moves the cafe forward by dt seconds
//   g.tapTable(i) / g.tapDish(id) / g.tapPromith() / g.moreAdda() / g.endMoment(won)
// Everything the screen must show is sent through emit(type, data).

export const TABLES = 4;
export const BURNERS = 3;
export const CARRY = 2;
export const DAY = 150; // seconds, 4 pm → 10 pm
export const REST = 6; // Promith's rest is short …
export const REST_MORE = 4.5; // … and one more cup is this long
export const ADDA_OK = 7; // chatting longer than this is too long

export const GUESTS = ['student', 'kurti', 'dadu', 'kakima', 'office', 'didi'];

// Money needed for 1, 2 and 3 stars.
export const goals = (mode, day) => {
  const top = mode === 'p' ? 3200 + 170 * Math.min(day - 1, 7) : 3000 + 170 * Math.min(day - 1, 7);
  return [0.45, 0.72, 1].map((k) => Math.round((top * k) / 50) * 50);
};

// Dishes from the cafe's own menu that the game cooks.
const DISHES = [
  'Classic Milk Tea', 'Darjeeling', 'Butterfly Pea Flower', 'Cappuccino', 'Classic Cold Coffee', 'Fresh Lime Soda', 'Blue Lagoon Cooler', 'Strawberry Oreo Shake',
  'French Fries', 'Fish Fingers (4 pcs)', 'Drums of Heaven (5 pcs)', 'Masala Omelette', 'Plain Maggi', 'Chilli Maggi', 'Red Sauce Pasta', 'White Sauce Pasta',
  'Veggie Burger', 'Chicken Burger', 'Double Patty Chicken Burger', 'Veg Club Sandwich', 'Chicken Club Sandwich', 'Margherita Pizza', 'Chicken Sausage Pizza',
  'Sweet Corn Soup', 'Hakka Schezwan Noodles', 'Chilli Chicken', 'Honey Chilli Potato', 'Choco Avalanche', 'Vanilla Ice Cream with Hot Fudge Brownie',
];
export function dishPool(menu) {
  const pool = DISHES.map((n) => menu.find((m) => m.name === n && m.available)).filter(Boolean);
  return pool.length >= 8 ? pool : menu.filter((m) => m.available && m.cat !== 'combos').slice(0, 40);
}
export const cookSecs = (m) => ({ hot: 6, cold: 6, coolers: 6, desserts: 6, soups: 8, allday: 8 })[m.cat] || 10;

export function createSim({ mode, day = 1, menu, rng = Math.random, emit = () => {} }) {
  const calm = mode === 't'; // no-stress mode: nobody storms out
  const pool = dishPool(menu);
  const pickOf = (a) => a[Math.floor(rng() * a.length)];
  const wait = (calm ? 1.7 : 1) * Math.max(0.72, 1 - (day - 1) * 0.04);
  const PATIENCE = { order: 30 * wait, food: 52 * wait, bill: 30 * wait };
  const gap = () => (calm ? 8.5 : 7.5) * Math.max(0.6, 1 - (day - 1) * 0.06) * (0.75 + rng() * 0.6);

  const s = {
    mode, day, calm, t: 0, len: DAY, over: false, closing: false,
    money: 0, tips: 0, served: 0, lost: 0, happy: [],
    tables: Array.from({ length: TABLES }, (_, i) => ({ i, g: null })),
    dishes: [], // queued → cooking → ready → carried → (gone)
    me: { at: 'kitchen', carry: [], job: null, queue: [] },
    // Promith: the player in his own game, a colleague in Tiyasha's.
    p: { energy: 100, state: 'work', table: null, t: 0, kind: '', more: 0, cool: 9, fair: true },
    boost: 0, // "seriousness on": quicker for a while
    moment: null, // Promith's surprise, only in his own game
    adda: { good: 0, late: 0, caught: 0 },
    goals: goals(mode, day),
  };
  let nextGuest = 0.8;
  let nextId = 1;
  let faces = [...GUESTS].sort(() => rng() - 0.5);
  let lastKind = '';
  let helper = null; // what Promith carries by himself in Tiyasha's game
  let helperIn = 3;

  const table = (i) => s.tables[i];
  const cooking = () => s.dishes.some((d) => d.state === 'cooking');
  const seated = () => s.tables.filter((t) => t.g && t.g.state !== 'leaving');

  // ── guests ──────────────────────────────────────────────
  function arrive() {
    const free = s.tables.filter((t) => !t.g && t.i !== s.p.table);
    if (!free.length) return false;
    // nobody sits at two tables at once, and people take turns coming back
    const here = s.tables.flatMap((x) => x.g?.faces || []);
    const who = faces.filter((f) => !here.includes(f));
    const party = who.splice(0, who.length > 1 && rng() < 0.4 ? 2 : 1);
    if (!party.length) return false;
    faces = faces.filter((f) => !party.includes(f)).concat(party);
    const t = pickOf(free);
    t.g = { id: nextId++, faces: party, state: 'order', left: PATIENCE.order, max: PATIENCE.order, items: [], bill: 0, mood: 1, eat: 0 };
    emit('arrive', { table: t.i });
    return true;
  }
  const stage = (g, state) => {
    g.state = state;
    if (PATIENCE[state]) g.left = g.max = PATIENCE[state];
  };
  function goAway(t, happy) {
    const g = t.g;
    s.dishes = s.dishes.filter((d) => d.guest !== g.id);
    s.me.carry = s.me.carry.filter((d) => d.guest !== g.id);
    if (helper?.guest === g.id) helper = null;
    g.state = 'leaving';
    g.out = 0.9;
    emit('leave', { table: t.i, happy });
  }

  // ── what the owner does ─────────────────────────────────
  const speed = () => (s.boost > 0 ? 1.6 : 1);
  const walk = (to) => (s.me.at === to ? 0.12 : 0.62) / speed();
  function add(job) {
    if (s.over || s.moment) return false;
    const same = (j) => j && j.type === job.type && j.to === job.to && j.id === job.id;
    if (same(s.me.job) || s.me.queue.some(same) || s.me.queue.length >= 4) return false;
    s.me.queue.push(job);
    emit('queue', job);
    return true;
  }
  const tire = (n) => {
    if (mode === 'p') s.p.energy = Math.max(0, s.p.energy - n);
  };
  // What tapping a table means right now.
  function need(t) {
    const g = t.g;
    if (mode === 't' && s.p.table === t.i) return 'promith';
    if (!g) return '';
    if (g.state === 'order') return 'order';
    if (g.state === 'food' && s.me.carry.some((d) => d.guest === g.id)) return 'serve';
    if (g.state === 'food') return 'waiting';
    if (g.state === 'bill') return 'bill';
    return g.state;
  }
  function tapTable(i) {
    const t = table(i);
    const n = need(t);
    if (mode === 'p' && s.p.state === 'rest') return emit('busy', {}), false;
    if (n === 'waiting') {
      if (s.me.carry.length) emit('wrong', { table: i });
      else emit('soon', { table: i });
      return false;
    }
    if (!['order', 'serve', 'bill', 'promith'].includes(n)) return false;
    return add({ type: 'table', to: i });
  }
  function tapDish(id) {
    const d = s.dishes.find((x) => x.id === id);
    if (!d) return false;
    if (mode === 'p' && s.p.state === 'rest') return emit('busy', {}), false;
    if (d.state === 'cooking') {
      if (d.stirs >= 2) return false;
      return add({ type: 'stir', to: 'kitchen', id });
    }
    if (d.state !== 'ready') return false;
    const planned = s.me.carry.length + [s.me.job, ...s.me.queue].filter((j) => j?.type === 'take').length;
    if (planned >= CARRY) return emit('full', {}), false;
    return add({ type: 'take', to: 'kitchen', id });
  }

  function doJob(job) {
    s.me.at = job.to;
    if (job.type === 'stir') {
      const d = s.dishes.find((x) => x.id === job.id && x.state === 'cooking');
      if (d) {
        d.stirs++;
        d.done += d.secs * 0.18;
        tire(2.5);
        emit('stir', { id: d.id });
      }
      return;
    }
    if (job.type === 'take') {
      const d = s.dishes.find((x) => x.id === job.id && x.state === 'ready');
      if (d && s.me.carry.length < CARRY) {
        d.state = 'carried';
        d.burner = -1;
        s.me.carry.push(d);
        tire(3);
        emit('take', { id: d.id, table: d.table });
      }
      return;
    }
    const t = table(job.to);
    const n = need(t);
    if (n === 'promith') return sendBack('tiyasha');
    const g = t.g;
    if (n === 'order') {
      takeOrder(t);
      tire(4);
    } else if (n === 'serve') {
      for (const d of s.me.carry.filter((x) => x.guest === g.id)) give(t, d);
      s.me.carry = s.me.carry.filter((x) => x.guest !== g.id);
      tire(4);
    } else if (n === 'bill') {
      const love = Math.min(1, (g.mood + g.left / g.max) / 2);
      const tip = Math.round(g.bill * (0.05 + 0.2 * love) + (g.bonus || 0));
      s.money += g.bill + tip;
      s.tips += tip;
      s.served++;
      s.happy.push(love);
      tire(3);
      emit('pay', { table: t.i, bill: g.bill, tip, love });
      goAway(t, true);
    }
  }
  function takeOrder(t) {
    const g = t.g;
    const n = g.faces.length === 2 ? 2 : rng() < 0.35 ? 2 : 1;
    g.mood = g.left / g.max;
    while (g.items.length < n) {
      const m = pickOf(pool);
      if (g.items.some((x) => x.m.id === m.id)) continue;
      const d = { id: nextId++, m, guest: g.id, table: t.i, state: 'queued', burner: -1, done: 0, secs: cookSecs(m), stirs: 0 };
      g.items.push(d);
      s.dishes.push(d);
      g.bill += m.price;
    }
    stage(g, 'food');
    emit('order', { table: t.i, items: g.items.map((d) => d.m) });
  }
  function give(t, d) {
    d.state = 'served';
    s.dishes = s.dishes.filter((x) => x !== d);
    emit('serve', { table: t.i, id: d.id, m: d.m });
    if (t.g.items.every((x) => x.state === 'served')) {
      t.g.mood = (t.g.mood + t.g.left / t.g.max) / 2;
      t.g.state = 'eat';
      t.g.eat = 5.5;
    }
  }

  // ── Promith ─────────────────────────────────────────────
  const JOBS = ['adda', 'joke', 'game'];
  function anyTable() {
    const busy = seated().filter((t) => t.g.state !== 'leaving');
    return busy.length ? pickOf(busy) : null;
  }
  function sit(state) {
    let t = anyTable();
    if (!t && state === 'rest') t = pickOf(s.tables.filter((x) => !x.g)) || s.tables[0];
    if (!t) return false;
    Object.assign(s.p, { state, table: t.i, t: 0, more: 0, limit: REST });
    if (mode === 'p') s.me.at = t.i;
    return true;
  }
  function backToWork() {
    Object.assign(s.p, { state: 'work', table: null, t: 0, kind: '' });
    if (mode === 'p') s.me.at = 'kitchen';
  }
  // Tiyasha walks in: "seriousness on".
  function serious(from) {
    s.boost = 12;
    s.adda.caught++;
    backToWork();
    s.p.cool = 16;
    emit('serious', { from });
  }
  function sendBack(by) {
    const late = Math.max(0, s.p.t - (s.p.kind === 'rest' ? REST : 0) - ADDA_OK);
    if (s.p.state === 'rest' && s.p.t < REST) {
      emit('letrest', { table: s.p.table }); // a short rest is allowed
      return;
    }
    if (by === 'tiyasha') {
      if (late <= 0) s.adda.good++;
      s.adda.caught++;
      s.boost = 8;
    }
    const at = s.p.table;
    backToWork();
    s.p.cool = by === 'tiyasha' ? 11 + rng() * 7 : 7 + rng() * 5;
        emit('sentback', { by, table: at, late: late > 0 });
  }

  // His own game: he plays, so tiredness and surprises happen to the player.
  function promithPlays(dt) {
    const p = s.p;
    if (p.state === 'rest') {
      p.t += dt;
      p.energy = Math.min(100, p.energy + dt * 12);
      if (p.visit && p.t >= p.visit) {
        p.visit = 0;
        return serious('rest');
      }
      if (p.t >= p.limit) {
        backToWork();
        p.cool = Math.max(p.cool, 8);
        emit('restdone', {});
      }
      return;
    }
    p.energy = Math.max(0, p.energy - dt * 0.3);
    p.cool -= dt;
    if (s.closing) return;
    const idle = !s.me.job && !s.me.queue.length;
    if (p.energy <= 15 && idle && sit('rest')) {
      p.visit = 0;
      emit('rest', { table: p.table });
      return;
    }
    if (idle && !s.me.carry.length && p.cool <= 0 && s.boost <= 0 && cooking() && rng() < dt * 0.16 && sit('moment')) {
      const kind = pickOf(JOBS.filter((k) => k !== lastKind));
      lastKind = kind;
      p.kind = kind;
      s.moment = { kind, t: 0, visit: rng() < 0.6 ? 5 + rng() * 9 : 0 };
      emit('moment', { kind, table: p.table });
    }
  }
  function moreAdda() {
    const p = s.p;
    if (mode !== 'p' || p.state !== 'rest' || p.more >= 2) return false;
    p.more++;
    p.limit += REST_MORE;
    if (rng() < (p.more === 1 ? 0.45 : 0.8)) p.visit = p.t + 1.5 + rng() * 2.5;
    const g = table(p.table).g;
    if (g) g.bonus = (g.bonus || 0) + 15;
    emit('more', { table: p.table });
    return true;
  }
  function endMoment(won) {
    if (!s.moment) return;
    const t = table(s.p.table);
    const { kind } = s.moment;
    s.moment = null;
    if (won) {
      s.p.energy = Math.min(100, s.p.energy + 14);
      if (t?.g) {
        t.g.bonus = (t.g.bonus || 0) + 25;
        t.g.left = t.g.max;
      }
    }
    backToWork();
    s.p.cool = 13 + rng() * 10;
    emit('momentend', { kind, won, table: t?.i });
  }

  // Tiyasha's game: he helps, gets tired, and loves a good adda.
  function promithHelps(dt) {
    const p = s.p;
    if (p.state === 'work') {
      p.energy = Math.max(0, p.energy - dt * 2.4);
      p.cool -= dt;
      if (!helper) {
        const d = s.dishes.find((x) => x.state === 'ready' && !x.held && ![s.me.job, ...s.me.queue].some((j) => j?.id === x.id));
        if (d) {
          helperIn -= dt;
          if (helperIn <= 0) {
            helper = d;
            d.held = true;
            d.state = 'carried';
            d.burner = -1;
            helperIn = 1.1;
            emit('help', { id: d.id, table: d.table });
          }
        } else helperIn = 3.2;
      } else {
        helperIn -= dt;
        if (helperIn <= 0) {
          const t = table(helper.table);
          if (t.g?.id === helper.guest) give(t, helper);
          helper = null;
          helperIn = 3.2;
          emit('helped', {});
        }
        return;
      }
      if (s.closing) return;
      if (p.energy <= 15 && sit('rest')) {
        p.kind = 'rest';
        emit('rest', { table: p.table });
      } else if (p.cool <= 0 && cooking() && rng() < dt * 0.14 && sit('adda')) {
        p.kind = rng() < 0.5 ? 'called' : 'went';
        emit('adda', { table: p.table, kind: p.kind });
      }
      return;
    }
    p.t += dt;
    p.energy = Math.min(100, p.energy + dt * (p.kind === 'rest' ? 10 : 2.5));
    if (p.state === 'rest' && p.t >= REST) {
      // the short rest is over: back to work, or it quietly turns into adda
      if (rng() < 0.45) return sendBack('self');
      p.state = 'adda';
      emit('resttoadda', { table: p.table });
    }
    const chat = p.t - (p.kind === 'rest' ? REST : 0);
    if (p.state === 'adda' && chat > ADDA_OK) {
      if (s.adda.late === 0 || !p.told) emit('toolong', { table: p.table });
      p.told = true;
      s.adda.late += dt;
    }
    if (p.state === 'adda' && (chat > 26 || !seated().some((t) => t.i === p.table))) sendBack('self');
    if (p.state === 'work') p.told = false;
  }
  const tooLong = () => mode === 't' && s.p.state === 'adda' && s.p.t - (s.p.kind === 'rest' ? REST : 0) > ADDA_OK;

  // ── one step of the cafe ────────────────────────────────
  function step(dt) {
    if (s.over) return;
    // While Promith is in his adda the cafe goes on, but gently.
    if (s.moment) {
      const m = s.moment;
      m.t += dt;
      if (m.visit && m.t >= m.visit) {
        s.moment = null;
        serious('moment');
        return;
      }
      dt *= 0.3;
    }
    s.t += dt;
    s.boost = Math.max(0, s.boost - dt);
    if (!s.closing && s.t >= s.len) {
      s.closing = true;
      if (s.moment) endMoment(false);
      emit('closing', {});
    }
    if (!s.closing) {
      nextGuest -= dt;
      if (nextGuest <= 0) nextGuest = arrive() ? gap() : 1;
    }

    // owner
    const me = s.me;
    if (!(mode === 'p' && s.p.state !== 'work')) {
      if (!me.job && me.queue.length) {
        me.job = me.queue.shift();
        me.job.left = walk(me.job.to);
        me.job.secs = me.job.left;
        emit('walk', me.job);
      }
      if (me.job) {
        me.job.left -= dt;
        if (me.job.left <= 0) {
          const j = me.job;
          me.job = null;
          doJob(j);
        }
      }
    }

    // kitchen
    for (let b = 0; b < BURNERS; b++) {
      if (s.dishes.some((d) => d.burner === b)) continue;
      const d = s.dishes.find((x) => x.state === 'queued');
      if (!d) break;
      d.state = 'cooking';
      d.burner = b;
      emit('cook', { id: d.id, burner: b, m: d.m });
    }
    const heat = tooLong() ? 0.5 : 1;
    for (const d of s.dishes) {
      if (d.state !== 'cooking') continue;
      d.done += dt * heat;
      if (d.done >= d.secs) {
        d.state = 'ready';
        emit('ready', { id: d.id, table: d.table, m: d.m });
      }
    }

    // tables
    for (const t of s.tables) {
      const g = t.g;
      if (!g) continue;
      if (g.state === 'leaving') {
        g.out -= dt;
        if (g.out <= 0) t.g = null;
      } else if (g.state === 'eat') {
        g.eat -= dt;
        if (g.eat <= 0) {
          stage(g, 'bill');
          emit('bill', { table: t.i, bill: g.bill });
        }
      } else {
        // good company makes the wait shorter
        const company = s.p.table === t.i ? 0.25 : 1;
        g.left = Math.max(calm ? g.max * 0.25 : 0, g.left - dt * company);
        if (g.left <= 0) {
          s.lost++;
          goAway(t, false);
        }
      }
    }

    if (mode === 'p') promithPlays(dt);
    else promithHelps(dt);

    if (s.closing && !s.tables.some((t) => t.g) && !s.over) {
      s.over = true;
      emit('over', result());
    }
  }

  // How well did Tiyasha keep the adda short? 100 = never too long.
  const control = () => Math.round(Math.max(0, 1 - s.adda.late / 40) * 100);
  function result() {
    const money = s.goals.filter((g) => s.money >= g).length;
    const happy = s.happy.length ? s.happy.reduce((a, b) => a + b, 0) / (s.happy.length + s.lost) : 0;
    const eye = control();
    const stars = mode === 't' ? Math.max(1, Math.min(money, eye >= 80 ? 3 : eye >= 50 ? 2 : 1)) : money;
    return { stars, money: s.money, tips: s.tips, served: s.served, lost: s.lost, happy: Math.round(happy * 100), control: eye, goals: s.goals, day, mode };
  }

  return { s, step, need, tapTable, tapDish, moreAdda, endMoment, tooLong, control, result };
}
