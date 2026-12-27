// Cafe Owner Simulator (#/game): pick an owner, run Boithok-Khana for a day.
// The rules live in js/game/sim.js; this file only draws them and sends taps back.
import { store } from '../store.js';
import { esc, icon, money } from '../utils.js';
import { pic, lookOf } from '../art.js';
import { playPrep, stopPrep } from '../prep3d.js';
import { confetti, hostAvatar, reduceMotion } from '../ui.js';
import { createSim, goals, ADDA_OK, REST, GUESTS } from '../game/sim.js';
import { SAY, CHATTER, OPEN, SERIOUS_UNDER, VERDICT } from '../game/lines.js';
import { openMoment, face } from '../game/minis.js';

const KEY = 'bk-game';
const load = () => {
  try {
    return { p: 1, t: 1, bestP: 0, bestT: 0, sound: true, seen: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { p: 1, t: 1, bestP: 0, bestT: 0, sound: true, seen: false };
  }
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const who = (k) => `assets/people/${k}.webp`;
const POSES = ['p-ethnic', 'p-flex', 'p-point', 'p-rest', 'p-salute', 't-saree', 't-cup', 't-sip', 't-stern'];

// ── small sounds, made in the browser ─────────────────────
let ctx;
const TUNES = {
  tap: [[520, 0.05]], arrive: [[660, 0.09], [880, 0.12]], order: [[440, 0.06], [587, 0.08]], ready: [[784, 0.09], [988, 0.09], [1175, 0.16]], serve: [[523, 0.07], [659, 0.1]],
  pay: [[988, 0.06], [1319, 0.2]], lost: [[330, 0.14], [247, 0.2]], serious: [[196, 0.16], [196, 0.16], [294, 0.32]], moment: [[587, 0.08], [740, 0.08], [880, 0.08], [1175, 0.18]], win: [[659, 0.1], [784, 0.1], [1047, 0.25]], stir: [[300, 0.04], [360, 0.04]],
};
function sfx(name, on) {
  if (!on) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
    let t = ctx.currentTime;
    for (const [hz, len] of TUNES[name] || []) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = name === 'serious' ? 'sawtooth' : 'triangle';
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(name === 'serious' ? 0.06 : 0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + len + 0.02);
      t += len * 0.85;
    }
  } catch {
    /* sound is optional */
  }
}

export function mountGame(root) {
  const save = load();
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch {
      /* private window: play without saving */
    }
  };
  let end = () => {}; // stops the running day
  document.body.classList.add('is-game');
  root.innerHTML = '<main class="gm"></main>';
  const gm = root.firstChild;
  POSES.forEach((k) => (new Image().src = who(k)));
  GUESTS.forEach((k) => (new Image().src = `assets/game/g-${k}.webp`));

  const soundBtn = () => `<button type="button" class="gm-ic" data-do="sound" aria-label="Sound ${save.sound ? 'off' : 'on'}">${icon(save.sound ? 'volume' : 'mute', 20)}</button>`;
  const starRow = (n, cls = '') => `<span class="gm-stars ${cls}" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}" style="--i:${i}" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.8 1.2 6.9-6.2-3.3L5.8 21 7 14.1 2 9.3l6.9-1z"/></svg>`).join('')}</span>`;

  // ── 1. pick an owner ────────────────────────────────────
  function choose() {
    end();
    const card = (m, name, line, bits) => `<button type="button" class="gm-own ${m}" data-do="play" data-mode="${m}">
        <span class="gm-own-fig">${hostAvatar({ name, variant: m === 't' ? 'b' : 'a' }, 100)}</span>
        <span class="gm-own-txt"><b>${name}</b><span>${line}</span><i>${bits}</i><em>Day ${save[m]}${icon('back', 18, 'flip')}</em></span>
      </button>`;
    gm.className = 'gm pick';
    gm.innerHTML = `<header class="gm-pick-top"><a class="gm-ic" href="#/" aria-label="Back to the cafe home page">${icon('home', 20)}</a><h1>Cafe Owner Simulator</h1>${soundBtn()}</header>
      <p class="gm-ask">Aaj cafe ke chalabe?</p>
      <div class="gm-owners">
        ${card('p', 'Promith', 'Full cafe, full energy. Until the energy bar says no.', 'Fast day · guests can walk out')}
        ${card('t', 'Tiyasha', 'Same cafe, cool head. And one eye always on Promith.', 'No stress · nobody walks out')}
      </div>`;
  }

  // ── 2. how to play ──────────────────────────────────────
  function brief(mode) {
    const steps = [
      ['Tap a table', 'to take the order'],
      ['Tap a hot plate', 'when the food is ready. Two plates at a time.'],
      ['Tap the table again', 'to serve, then to take the bill'],
      mode === 'p' ? ['Watch your energy', 'Low energy? Promith sits down for a short rest.'] : ['Watch Promith', 'A short rest is fine. Long adda is not. Tap him to stop it.'],
    ];
    gm.insertAdjacentHTML('beforeend', `<div class="gm-over" role="dialog" aria-modal="true" aria-label="How to play"><div class="gm-panel">
        <h2>${mode === 'p' ? 'Promith’s day' : 'Tiyasha’s day'}</h2>
        <ol class="gm-how">${steps.map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('')}</ol>
        <p class="gm-hint">Tap food while it cooks to stir it: it gets ready sooner.</p>
        <button type="button" class="gm-go" data-do="start">Open the cafe</button></div></div>`);
    gm.querySelector('[data-do="start"]').focus();
  }

  // ── 3. the day ──────────────────────────────────────────
  function play(mode) {
    end();
    const day = save[mode];
    const menu = store.state.menu;
    const queueOfLines = {};
    const say = (list) => {
      queueOfLines[list] ||= [];
      if (!queueOfLines[list].length) queueOfLines[list] = [...SAY[list]].sort(() => Math.random() - 0.5);
      return queueOfLines[list].pop();
    };
    const sim = createSim({ mode, day, menu, emit: (t, d) => on[t]?.(d) });
    const { s } = sim;
    const mine = mode === 'p' ? 'p' : 't';
    const target = goals(mode, day);

    gm.className = `gm day ${mode}`;
    gm.innerHTML = `
      <header class="gm-hud">
        <button type="button" class="gm-ic" data-do="pause" aria-label="Pause"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg></button>
        <div class="gm-clock"><b data-clock>4:00 pm</b><span>Day ${day}</span></div>
        <div class="gm-money"><b data-money>₹0</b><span class="gm-goal" aria-hidden="true"><i data-goal></i>${target.map((g) => `<u style="left:${(g / target[2]) * 100}%"></u>`).join('')}</span></div>
        ${soundBtn()}
        <button type="button" class="gm-watch" data-do="watch" ${mode === 'p' ? 'tabindex="-1"' : ''}>
          <img src="${who('p-ethnic')}" alt=""><span class="gm-watch-txt" data-watch></span>
          <span class="gm-bar" aria-hidden="true"><i data-bar></i></span></button>
      </header>
      <section class="gm-room" aria-label="Cafe floor"><div class="gm-in">
        <div class="gm-wall" aria-hidden="true">
          <img class="w1" src="assets/game/r-window.webp" alt=""><img class="w2" src="assets/game/r-window.webp" alt=""><img class="sh" src="assets/game/r-shelf.webp" alt="">
          <img class="l1" src="assets/game/r-lamp.webp" alt=""><img class="l2" src="assets/game/r-lamp.webp" alt=""></div>
        <div class="gm-floor" aria-hidden="true">${alpona()}</div>
        ${s.tables.map((t) => `<button type="button" class="gm-spot s${t.i}" data-table="${t.i}"><span class="gm-seat"></span><img class="gm-tbl" src="assets/game/r-table.webp" alt=""><span class="gm-plates"></span><span class="gm-no">${t.i + 1}</span><span class="gm-bub"></span></button>`).join('')}
        <div class="gm-man me" data-act="me"><span class="gm-man-in"><img alt=""><span class="gm-carry"></span></span></div>
        ${mode === 't' ? '<div class="gm-man pro" data-act="pro"><span class="gm-man-in"><img alt=""><span class="gm-carry"></span></span></div>' : ''}
      </div></section>
      <section class="gm-kit" aria-label="Kitchen">
        <div class="gm-burners">${[0, 1, 2].map((b) => `<button type="button" class="gm-burn" data-burn="${b}" disabled><span class="pz"></span><span class="gm-burn-bar"><i></i></span><span class="gm-burn-tag"></span></button>`).join('')}</div>
        <div class="gm-rail"><span data-next></span><span data-hand></span></div>
        <div class="gm-card" hidden></div>
      </section>
      <p class="gm-live" aria-live="polite"></p>`;

    const $ = (q) => gm.querySelector(q);
    const room = $('.gm-in');
    const spots = [...gm.querySelectorAll('.gm-spot')];
    const burns = [...gm.querySelectorAll('.gm-burn')];
    const kit = $('.gm-kit');
    const card = $('.gm-card');
    const live = $('.gm-live');
    const man = { me: actor($('.gm-man.me')), pro: mode === 't' ? actor($('.gm-man.pro')) : null };
    const promith = () => (mode === 'p' ? man.me : man.pro);
    const snd = (n) => sfx(n, save.sound);
    let paused = false;
    let hold = 0; // the cafe freezes for a moment (Tiyasha's entry)
    let mini = null;
    let raf = 0;
    let last = 0;
    const timers = new Set();
    const later = (fn, ms) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };

    // ── people on the floor ───────────────────────────────
    function actor(el) {
      return { el, img: el.querySelector('img'), hand: el.querySelector('.gm-carry'), pose: '', at: 'home' };
    }
    function pose(a, k, ms) {
      clearTimeout(a.back);
      if (a.pose !== k) {
        a.pose = k;
        a.img.src = who(k);
      }
      if (ms) a.back = setTimeout(() => relax(a), ms);
    }
    function relax(a) {
      if (a === promith()) pose(a, s.p.state === 'rest' && s.p.t < REST + 6 ? 'p-rest' : s.boost > 0 ? 'p-salute' : 'p-ethnic');
      else pose(a, 't-cup');
    }
    const cs = (el, v) => parseFloat(getComputedStyle(el).getPropertyValue(v));
    // where someone stands: home (behind the counter), or beside a table
    function put(a, to, secs = 0, how = 'stand') {
      a.at = to;
      a.how = how;
      const u = room.querySelector('.gm-seat').offsetHeight / 2.2;
      let x;
      let y;
      let z;
      if (to === 'home') {
        const gap = room.clientWidth > room.clientHeight * 1.2 ? 0.055 : 0.13; // four tables in a row leave a narrow aisle
        x = room.clientWidth * (mode === 'p' ? 0.5 : a === man.pro ? 0.5 - gap : 0.5 + gap);
        y = -1.25 * u;
        z = 58;
      } else {
        const el = spots[to];
        const side = cs(el, '--side');
        x = el.offsetLeft + el.offsetWidth / 2 + side * u * (how === 'scold' ? 1.75 : 1.3);
        y = room.clientHeight - (el.offsetTop + el.offsetHeight) + u * (how === 'sit' ? 0.12 : how === 'scold' ? -0.25 : 0.42);
        z = cs(el, '--row') * 10 + (how === 'scold' ? 7 : 3);
      }
      a.el.style.transitionDuration = `${secs}s`;
      a.el.style.transform = `translate(${x}px, ${-y}px)`;
      a.el.style.zIndex = z;
      a.el.classList.toggle('walk', secs > 0.2);
      if (secs > 0.2) later(() => a.el.classList.remove('walk'), secs * 1000);
    }
    const spot = (to) => (to === 'kitchen' ? 'home' : to);

    // ── words above people ────────────────────────────────
    const talking = new Map();
    function talk(target, text, ms = 1700, cls = '') {
      if (!text) return;
      const key = typeof target === 'number' ? `t${target}` : target;
      talking.get(key)?.remove();
      const el = document.createElement('span');
      el.className = `gm-say ${cls}`;
      el.textContent = text;
      const u = room.querySelector('.gm-seat').offsetHeight / 2.2;
      let x;
      let y;
      if (typeof target === 'number') {
        x = spots[target].offsetLeft + spots[target].offsetWidth / 2;
        y = room.clientHeight - spots[target].offsetTop - spots[target].offsetHeight + 3.62 * u + (spots[target].querySelector('.gm-bub').offsetHeight || (s.tables[target].g?.state === 'order' ? 36 : -4)) + 6;
      } else {
        const a = target === 'pro' ? promith() : man.me;
        const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(a.el.style.transform) || [0, 0, 0];
        x = +m[1];
        y = -m[2] + 3.4 * u;
      }
      room.append(el);
      const half = el.offsetWidth / 2 + 6;
      el.style.left = `${Math.max(half, Math.min(room.clientWidth - half, x))}px`;
      el.style.bottom = `${Math.min(y, room.clientHeight - el.offsetHeight - 4)}px`;
      talking.set(key, el);
      later(() => el.remove(), ms);
    }
    const plus = (i, text) => {
      const el = document.createElement('span');
      el.className = 'gm-plusfly';
      el.textContent = text;
      spots[i].append(el);
      later(() => el.remove(), 1300);
    };

    // ── what each event looks like ────────────────────────
    const on = {
      arrive: ({ table }) => (snd('arrive'), talk(table, say('arrive'), 1500)),
      walk: (job) => {
        const to = spot(job.to);
        const scold = job.type === 'table' && sim.need(s.tables[job.to]) === 'promith';
        if (man.me.at !== to) put(man.me, to, job.secs, scold ? 'scold' : 'stand');
        if (scold) pose(man.me, 't-stern');
        else relax(man.me);
      },
      order: ({ items }) => (snd('order'), (live.textContent = `New order: ${items.map((m) => m.name).join(', ')}`)),
      cook: ({ burner, m }) => {
        const b = burns[burner];
        playPrep(stove(b), m, [], { pan: true });
      },
      stir: ({ id }) => {
        snd('stir');
        const b = burns[s.dishes.find((d) => d.id === id)?.burner];
        if (b && !reduceMotion()) b.querySelector('.pz').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-7deg) translateY(-6px)' }, { transform: 'rotate(7deg)' }, { transform: 'none' }], 320);
      },
      ready: ({ m, table }) => (snd('ready'), (live.textContent = `${m.name} is ready for table ${table + 1}`)),
      take: () => snd('tap'),
      full: () => talk('me', say('full')),
      wrong: ({ table }) => talk(table, say('wrong')),
      soon: ({ table }) => talk(table, say('soon')),
      busy: () => talk('pro', say('busy')),
      serve: ({ table }) => (snd('serve'), talk(table, say('served'), 1400)),
      pay: ({ table, bill, tip, love }) => {
        snd('pay');
        plus(table, `+${money(bill)}  tip ${money(tip)}`);
        if (mode === 'p' && love > 0.82) pose(man.me, pick(['p-flex', 'p-point']), 1100);
        if (mode === 't' && love > 0.82) pose(man.me, 't-sip', 1100);
      },
      leave: ({ table, happy }) => {
        talk(table, say(happy ? 'thanks' : 'late'), 1500, happy ? '' : 'bad');
        if (!happy) snd('lost');
      },
      rest: ({ table }) => {
        const a = promith();
        put(a, table, 0.6, 'sit');
        pose(a, 'p-rest');
        later(() => talk('pro', say('rest'), 2000), 500);
        if (mode === 'p') restCard();
      },
      more: ({ table }) => (snd('order'), talk(table, 'Aar ek cup!')),
      restdone: () => {
        closeCard();
        put(man.me, 'home', 0.6);
        relax(man.me);
        talk('pro', say('restdone'));
      },
      moment: ({ kind, table }) => {
        snd('moment');
        put(man.me, table, 0.6, 'sit');
        pose(man.me, kind === 'game' ? pick(['p-flex', 'p-point']) : 'p-ethnic');
        const g = s.tables[table].g;
        kit.classList.add('busy');
        card.hidden = false;
        card.className = 'gm-card in';
        card.innerHTML = `<p class="gm-open">${esc(pick(OPEN[kind]))}</p><div class="gm-mini"></div><button type="button" class="gm-back" data-do="back">Back to work</button>`;
        let won = false;
        mini = openMoment(card.querySelector('.gm-mini'), kind, g?.faces[0] || 'student', (w) => {
          won = w;
          snd(w ? 'win' : 'lost');
          const b = card.querySelector('.gm-back');
          b.classList.add('done');
          b.focus({ preventScroll: true });
        });
        card.querySelector('.gm-back').onclick = () => sim.endMoment(won);
      },
      momentend: () => {
        closeCard();
        put(man.me, 'home', 0.6);
        relax(man.me);
        talk('pro', say('restdone'));
      },
      serious: () => {
        // Tiyasha is here
        closeCard();
        snd('serious');
        hold = reduceMotion() ? 1.4 : 1.9;
        gm.insertAdjacentHTML('beforeend', `<div class="gm-serious" role="alert"><img src="${who('t-stern')}" alt=""><div><b>Seriousness on</b><span>${esc(pick(SERIOUS_UNDER))}</span></div></div>`);
        const el = gm.lastElementChild;
        later(() => el.remove(), hold * 1000);
        put(man.me, 'home', 0.35);
        pose(man.me, 'p-salute');
        later(() => talk('pro', say('serious'), 1800), hold * 1000);
      },
      // Tiyasha's cafe: Promith by himself
      help: ({ id, table }) => {
        const d = s.dishes.find((x) => x.id === id);
        relax(man.pro);
        man.pro.hand.innerHTML = plate(d.m);
        put(man.pro, table, 0.9);
      },
      helped: () => {
        man.pro.hand.innerHTML = '';
        put(man.pro, 'home', 0.7);
      },
      adda: ({ table }) => {
        put(man.pro, table, 0.6, 'sit');
        pose(man.pro, pick(['p-ethnic', 'p-point', 'p-ethnic', 'p-flex']));
        chat = 0.7;
      },
      resttoadda: () => {
        pose(man.pro, 'p-ethnic');
        chat = 0.2;
      },
      toolong: () => (live.textContent = 'Promith is chatting for too long'),
      letrest: () => talk('me', say('letrest')),
      sentback: ({ by, table }) => {
        put(man.pro, 'home', by === 'self' ? 0.7 : 0.4);
        if (by === 'tiyasha') {
          snd('serious');
          pose(man.me, 't-stern', 1500);
          talk('me', say('scold'), 1700, 'red');
          later(() => talk(table, say('shoo'), 1500), 700);
          pose(man.pro, 'p-salute', 2600);
          later(() => talk('pro', say('serious'), 1500), 900);
        } else {
          relax(man.pro);
          later(() => talk('pro', say('sentself'), 1300), 300);
        }
      },
      closing: () => {
        closeCard();
        toastLine(SAY.closing);
      },
      over: (r) => later(() => summary(r), 700),
    };
    // a clean stove: pieces still in the air from the last dish go with the old one
    const stove = (el) => {
      const old = el.querySelector('.pz');
      stopPrep(old);
      const pz = old.cloneNode(false);
      old.replaceWith(pz);
      return pz;
    };
    const plate = (m) => pic(lookOf(m).pic, '', true);
    function toastLine(t) {
      live.textContent = t;
      const el = document.createElement('div');
      el.className = 'gm-note';
      el.textContent = t;
      gm.append(el);
      later(() => el.remove(), 2600);
    }
    function closeCard() {
      mini?.stop();
      mini = null;
      card.hidden = true;
      card.innerHTML = '';
      kit.classList.remove('busy');
    }
    function restCard() {
      card.hidden = false;
      card.className = 'gm-card rest in';
      card.innerHTML = `<p class="gm-open">Energy low. Two minutes, then kaaj.</p><span class="gm-bar"><i data-rest></i></span>
        <button type="button" class="gm-back" data-do="more">One more cup of cha</button><p class="gm-hint">More rest and a bigger tip. But who else is in the cafe today?</p>`;
    }

    // small talk at the table while Promith is there
    let chat = 0;
    let lines = null;
    function smallTalk(dt) {
      if (mode !== 't' || s.p.state !== 'adda') return (lines = null);
      chat -= dt;
      if (chat > 0) return;
      if (lines) talk('pro', lines[1], 1700);
      else talk(s.p.table, (lines = pick(CHATTER))[0], 1700);
      lines = lines && talking.get('pro')?.textContent === lines[1] ? null : lines;
      chat = 1.9;
    }

    // ── draw ──────────────────────────────────────────────
    const sig = [];
    const set = (el, k, v) => {
      if (el[k] !== v) el[k] = v;
    };
    function drawSpot(t) {
      const el = spots[t.i];
      const g = t.g;
      const n = sim.need(t);
      const key = [g?.id, g?.state, g?.items.map((d) => d.state === 'served').join(), n, s.p.table === t.i].join('|');
      if (sig[t.i] !== key) {
        sig[t.i] = key;
        const seat = el.querySelector('.gm-seat');
        const seatKey = g ? String(g.id) : '';
        if (seat.dataset.g !== seatKey) {
          seat.dataset.g = seatKey;
          seat.innerHTML = g ? g.faces.map(face).join('') : '';
          seat.classList.toggle('two', g?.faces.length === 2);
        }
        seat.classList.toggle('out', g?.state === 'leaving');
        el.querySelector('.gm-plates').innerHTML = g ? g.items.filter((d) => d.state === 'served').map((d) => plate(d.m)).join('') : '';
        el.querySelector('.gm-plates').classList.toggle('done', g?.state === 'bill' || g?.state === 'leaving');
        const waiting = g && ['order', 'food', 'bill'].includes(g.state);
        const inside = !waiting ? '' : g.state === 'order' ? '<b>Order!</b>' : g.state === 'bill' ? `<b>Bill ${money(g.bill)}</b>` : g.items.map((d) => `<span class="${d.state === 'served' ? 'ok' : ''}">${plate(d.m)}</span>`).join('');
        el.querySelector('.gm-bub').innerHTML = waiting ? `${inside}<i class="gm-pat"><u></u></i>` : '';
        el.dataset.need = n;
        const label = { '': g ? 'busy' : 'empty', order: 'wants to order', serve: 'serve now', waiting: `waiting for ${g?.items.map((d) => d.m.name).join(' and ')}`, eat: 'eating', bill: `wants the bill, ${money(g?.bill)}`, promith: 'Promith is chatting here', leaving: 'leaving' }[n];
        el.setAttribute('aria-label', `Table ${t.i + 1}: ${label}`);
      }
      const u = el.querySelector('.gm-pat u');
      if (u && g) {
        const k = g.left / g.max;
        u.style.transform = `scaleX(${k.toFixed(3)})`;
        el.dataset.mood = k > 0.55 ? 'ok' : k > 0.27 ? 'mid' : 'low';
      }
    }
    function drawBurner(b) {
      const el = burns[b];
      const d = s.dishes.find((x) => x.burner === b);
      const key = d ? `${d.id}|${d.state}|${d.stirs}` : '';
      if (el.dataset.k !== key) {
        el.dataset.k = key;
        el.classList.toggle('ready', d?.state === 'ready');
        el.classList.toggle('on', !!d);
        el.disabled = !d || (d.state === 'cooking' && d.stirs >= 2);
        el.querySelector('.gm-burn-tag').textContent = !d ? '' : d.state === 'ready' ? `Table ${d.table + 1}` : d.stirs < 2 ? 'Stir' : 'Cooking';
        el.setAttribute('aria-label', !d ? 'Empty stove' : d.state === 'ready' ? `${d.m.name} ready for table ${d.table + 1}, pick up` : `${d.m.name} cooking, stir`);
        if (!d) stove(el);
        else if (d.state === 'ready') {
          stove(el).innerHTML = pic(lookOf(d.m).pic, 'pz-done', true);
        }
      }
      if (d) el.querySelector('.gm-burn-bar i').style.transform = `scaleX(${Math.min(1, d.done / d.secs).toFixed(3)})`;
    }
    let carryKey = '';
    let nextKey = '';
    function draw() {
      s.tables.forEach(drawSpot);
      for (let b = 0; b < 3; b++) drawBurner(b);
      const mins = Math.min(360, Math.floor((s.t / s.len) * 36) * 10);
      const clock = s.closing ? '10:00 pm' : `${4 + Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')} pm`;
      set($('[data-clock]'), 'textContent', clock);
      set($('[data-money]'), 'textContent', money(s.money));
      $('[data-goal]').style.transform = `scaleX(${Math.min(1, s.money / target[2])})`;

      const p = s.p;
      let text;
      let k;
      let tone;
      if (mode === 'p') {
        text = p.state === 'rest' ? 'Resting' : s.boost > 0 ? 'Seriousness on' : p.energy <= 25 ? 'Energy low' : 'Energy';
        k = p.energy / 100;
        tone = p.energy <= 25 ? 'low' : p.energy <= 50 ? 'mid' : 'ok';
        const r = card.querySelector('[data-rest]');
        if (r) r.style.transform = `scaleX(${Math.max(0, 1 - p.t / p.limit)})`;
        const more = card.querySelector('[data-do="more"]');
        if (more) set(more, 'disabled', p.more >= 2);
      } else {
        const long = sim.tooLong();
        const c = p.t - (p.kind === 'rest' ? REST : 0);
        text = p.state === 'work' ? (s.boost > 0 ? 'Promith: seriousness on' : 'Promith is working') : p.state === 'rest' ? 'Promith is resting, 2 minute' : long ? `Adda too long! ${Math.floor(c)} sec` : 'Promith is in adda';
        k = p.state === 'work' ? 0 : p.state === 'rest' ? p.t / REST : c / ADDA_OK;
        tone = p.state === 'rest' ? 'ok' : long ? 'low' : k > 0.6 ? 'mid' : 'ok';
      }
      set($('[data-watch]'), 'textContent', text);
      $('[data-bar]').style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
      $('.gm-watch').dataset.tone = tone;

      const ck = s.me.carry.map((d) => d.id).join();
      if (ck !== carryKey) {
        carryKey = ck;
        man.me.hand.innerHTML = s.me.carry.map((d) => plate(d.m)).join('');
        $('[data-hand]').innerHTML = s.me.carry.length ? `In hand ${s.me.carry.map((d) => `<b>${plate(d.m)}Table ${d.table + 1}</b>`).join('')}` : '';
      }
      const q = s.dishes.filter((d) => d.state === 'queued');
      const qk = q.map((d) => d.id).join();
      if (qk !== nextKey) {
        nextKey = qk;
        $('[data-next]').innerHTML = q.length ? `Next ${q.slice(0, 4).map((d) => plate(d.m)).join('')}${q.length > 4 ? `+${q.length - 4}` : ''}` : '';
      }
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now;
      if (paused) return;
      if (hold > 0) hold -= dt;
      else {
        sim.step(dt);
        smallTalk(dt);
      }
      if (!s.over) draw();
    }

    function pause(yes = true) {
      if (s.over || paused === yes) return;
      paused = yes;
      gm.querySelector('.gm-over')?.remove();
      if (!yes) return;
      gm.insertAdjacentHTML('beforeend', `<div class="gm-over" role="dialog" aria-modal="true" aria-label="Paused"><div class="gm-panel"><h2>Cha break</h2><p class="gm-hint">The cafe waits for you.</p>
        <button type="button" class="gm-go" data-do="resume">Continue</button><button type="button" class="gm-alt" data-do="again">Start this day again</button><button type="button" class="gm-alt" data-do="choose">Change owner</button></div></div>`);
      gm.querySelector('[data-do="resume"]').focus();
    }

    // ── 4. end of the day ─────────────────────────────────
    function summary(r) {
      const best = mode === 'p' ? 'bestP' : 'bestT';
      const record = r.money > save[best];
      if (record) save[best] = r.money;
      const passed = r.stars >= 1;
      if (passed) save[mode] = day + 1;
      keep();
      const figure = mode === 'p' ? (r.stars === 3 ? 'p-flex' : r.stars ? 'p-ethnic' : 'p-rest') : r.stars === 3 ? 't-sip' : 't-saree';
      const row = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
      gm.insertAdjacentHTML('beforeend', `<div class="gm-over over-end" role="dialog" aria-modal="true" aria-label="Day ${day} finished"><div class="gm-panel">
          <img class="gm-end-fig" src="${who(figure)}" alt="">
          ${starRow(r.stars, 'big')}
          <h2>${esc(VERDICT[mode][r.stars])}</h2>
          <p class="gm-total">${money(r.money)}${record ? '<span>Best day so far</span>' : ''}</p>
          <dl>${row('Tables served', r.served)}${mode === 'p' ? row('Walked out', r.lost) : row('Eye on Promith', `${r.control}%`)}${row('Tips', money(r.tips))}${row('Happy guests', `${r.happy}%`)}</dl>
          ${r.stars < 3 ? `<p class="gm-hint">${mode === 't' && r.money >= r.goals[2] ? 'Three stars: stop the adda a little sooner.' : `Next star at ${money(r.goals[Math.min(2, r.goals.filter((g) => r.money >= g).length)])}`}</p>` : ''}
          <button type="button" class="gm-go" data-do="again">${passed ? `Day ${day + 1}` : 'Try again'}</button>
          <button type="button" class="gm-alt" data-do="choose">Change owner</button></div></div>`);
      gm.querySelector('.gm-over [data-do="again"]').focus({ preventScroll: true });
      if (r.stars >= 2) confetti(r.stars === 3 ? 90 : 45);
      snd(r.stars ? 'win' : 'lost');
    }

    // ── taps ──────────────────────────────────────────────
    const tap = (e) => {
      if (paused || hold > 0) return;
      const t = e.target.closest('[data-table]');
      const b = e.target.closest('[data-burn]');
      if (t) {
        if (sim.tapTable(+t.dataset.table)) snd('tap');
      } else if (b) {
        const d = s.dishes.find((x) => x.burner === +b.dataset.burn);
        if (d && sim.tapDish(d.id)) snd('tap');
      } else if (e.target.closest('[data-do="more"]')) sim.moreAdda();
      else if (e.target.closest('[data-do="watch"]') && mode === 't' && s.p.table !== null) sim.tapTable(s.p.table);
    };
    gm.addEventListener('click', tap);
    const hide = () => document.hidden && pause(true);
    document.addEventListener('visibilitychange', hide);
    const place = () => {
      for (const a of [man.me, man.pro]) if (a) put(a, a.at, 0, a.how);
    };
    const ro = new ResizeObserver(place);
    ro.observe(room);

    relax(man.me);
    if (man.pro) relax(man.pro);
    place();
    draw();
    if (['localhost', '127.0.0.1'].includes(location.hostname)) window.bkGame = sim; // for testing on this computer
    raf = requestAnimationFrame((t) => {
      last = t;
      loop(t);
    });
    api = { pause, mode };
    if (!save.seen) {
      paused = true;
      brief(mode);
    } else toastLine(mode === 'p' ? `Day ${day}. Shutter up!` : `Day ${day}. No stress.`);

    end = () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      for (const a of [man.me, man.pro]) if (a) clearTimeout(a.back);
      mini?.stop();
      burns.forEach((b) => stopPrep(b.querySelector('.pz')));
      ro.disconnect();
      gm.removeEventListener('click', tap);
      document.removeEventListener('visibilitychange', hide);
      delete window.bkGame;
      api = null;
      end = () => {};
    };
  }

  let api = null;
  gm.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const act = b.dataset.do;
    if (act === 'sound') {
      save.sound = !save.sound;
      keep();
      b.outerHTML = soundBtn();
      sfx('tap', save.sound);
    } else if (act === 'play') play(b.dataset.mode);
    else if (act === 'start') {
      save.seen = true;
      keep();
      api?.pause(false);
    } else if (act === 'pause') api?.pause(true);
    else if (act === 'resume') api?.pause(false);
    else if (act === 'again') play(api.mode);
    else if (act === 'choose') choose();
  });
  const onKey = (e) => {
    if (e.key === 'Escape' && api) api.pause(!gm.querySelector('.gm-over'));
  };
  document.addEventListener('keydown', onKey);

  choose();
  return {
    update() {},
    unmount() {
      end();
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('is-game');
    },
  };
}

// Alpona: the white rice-paste drawing on a red oxide floor.
function alpona() {
  const ring = (n, r, d) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(i * 360) / n}) translate(0 ${-r})">${d}</g>`).join('');
  return `<svg class="gm-alp" viewBox="-200 -200 400 400"><g fill="none" stroke="#fff3dc" stroke-width="5" stroke-linecap="round">
    <circle r="34"/><circle r="104"/><circle r="186"/>
    ${ring(8, 40, '<path d="M0 0c-22-18-18-42 0-56c18 14 22 38 0 56z"/><path d="M0-12v-24"/>')}
    ${ring(16, 112, '<path d="M-15 0c0-20 8-28 15-34c7 6 15 14 15 34"/><circle cy="-46" r="4" fill="#fff3dc"/>')}
    ${ring(32, 170, '<circle r="3" fill="#fff3dc" stroke="none"/>')}</g>
    <circle r="12" fill="#fff3dc"/></svg>`;
}
