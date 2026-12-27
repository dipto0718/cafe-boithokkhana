// Guest phone: QR scan → animated welcome → request / join → menu, cart, orders,
// play while waiting, split & pay at the table, receipt, points and review.
import { store, deviceId } from '../store.js';
import * as A from '../actions.js';
import { esc, icon, money, timeAgo, clockTime } from '../utils.js';
import { openSheet, toast, confetti, flyTo, beep, hostAvatar, skyline, wordmark, kolkataStrip, startMusic, stopMusic, isMusicOn, musicPref } from '../ui.js';
import { mountMemory, mountTicTacToe, mountQuiz } from './games.js';
import { vibeCards, playMedia } from './hub.js';
import { openSelfieCamera, starWallHtml, askCameraEarly } from '../selfies.js';
import { inStock } from '../inventory.js';
import { playPrep, stopPrep, dropOnDish, choicePic } from '../prep3d.js';
import { artSvg, artTile, artBare, floatsHtml, driftHtml, ghostWord, lookOf, lookStyle, punchOf } from '../art.js';

const ALLERGEN_ICON = { Dairy: '🥛', Nuts: '🥜', Gluten: '🌾', Egg: '🥚', Soy: '🫘', Fish: '🐟', Mustard: '🌼', Shellfish: '🦐' };

export function mountGuest(root, { tableId, token }) {
  document.body.classList.add('is-guest');
  const me = deviceId();
  const cartKey = `bk-cart-${tableId}`;
  const ui = { screen: null, tab: 'menu', cat: 'all', query: '', veg: false, game: 'memory' };
  let cart = load(cartKey, []);
  const seen = new Map();
  let seenCalls = null;
  let wasMember = false;

  root.innerHTML = '<div class="guest" id="guest"></div>';
  const app = root.querySelector('#guest');

  // ── context ─────────────────────────────────────────
  function ctx(s) {
    const table = A.tableById(s, tableId);
    if (!table) return { screen: 'invalid', why: 'This table does not exist.' };
    if (table.qrToken !== token) return { screen: 'invalid', why: 'This QR code has expired. Please scan the code on your table again.' , table };
    const session = A.activeSession(s, tableId);
    const mine = session?.guests.find((g) => g.deviceId === me);
    if (mine) return { screen: 'main', table, session, mine };
    const lastSid = sessionStorage.getItem('bk-last-session');
    const last = lastSid && s.sessions[lastSid];
    if (last && last.tableId === tableId && last.status === 'closed' && last.guests.some((g) => g.deviceId === me)) return { screen: 'receipt', table, session: last };
    if (session) return { screen: session.blocked.includes(me) ? 'blocked' : 'join', table, session };
    const req = [...s.requests].reverse().find((r) => r.tableId === tableId && r.deviceId === me);
    if (req?.status === 'pending') return { screen: 'waiting', table, req };
    return { screen: 'welcome', table, denied: req?.status === 'denied' };
  }

  function update(s) {
    const c = ctx(s);
    const key = `${c.screen}:${c.session?.id || c.req?.id || ''}:${c.denied ? 'd' : ''}`;
    if (key !== ui.screen) {
      const prev = ui.screen;
      ui.screen = key;
      app.innerHTML = '';
      app.classList.remove('tab-pane');
      void app.offsetWidth;
      app.classList.add('tab-pane');
      BUILD[c.screen](s, c);
      if (c.screen === 'main' && prev && prev.startsWith('waiting')) {
        confetti(70);
        toast(`🎉 You're in! Table code <b>${c.session.code}</b> — share it with friends.`, 'ok', 4200);
        beep();
      }
      if (c.screen === 'main') sessionStorage.setItem('bk-last-session', c.session.id);
      if (c.screen === 'receipt' && prev?.startsWith('main')) {
        confetti(120);
        beep();
      }
    }
    REFRESH[c.screen]?.(s, c);
    if (c.screen === 'main') notify(s, c);
    wasMember = c.screen === 'main';
  }

  // ── notifications (status changes for my table) ─────
  function notify(s, c) {
    const orders = s.orders.filter((o) => o.sessionId === c.session.id);
    for (const o of orders) {
      const before = seen.get(o.id);
      if (before && before !== o.status) {
        const names = o.items.map((l) => l.name).slice(0, 2).join(', ');
        if (o.status === 'sent') toast(`🧾 Order #${o.no} sent to the kitchen`, 'info');
        if (o.status === 'cooking') toast(`👨‍🍳 Kitchen started #${o.no} — ${esc(names)}`, 'info');
        if (o.status === 'ready') {
          toast(`🍽️ ${esc(names)} ready! Coming to your table.`, 'gold', 4000);
          beep();
        }
      }
      seen.set(o.id, o.status);
    }
    const open = new Set(A.openCalls(s, c.session.id).map((x) => x.id));
    if (seenCalls) for (const id of seenCalls) if (!open.has(id)) toast('✅ Your waiter has responded', 'ok');
    seenCalls = open;
  }

  // ── builders ────────────────────────────────────────
  const BUILD = {
    invalid(s, c) {
      app.innerHTML = gateShell(s, `<div class="center"><div style="font-size:3rem">🔒</div><h2>QR not valid</h2><p class="muted">${esc(c.why)}</p><a class="btn" href="#/">Go to home</a></div>`);
    },

    welcome(s, c) {
      showIntro(s);
      const name = sessionStorage.getItem('bk-name') || '';
      app.innerHTML = gateShell(
        s,
        `${c.denied ? `<div class="badge red" style="margin-bottom:10px">Your waiter could not confirm you at this table</div>` : ''}
        <span class="table-pill">${icon('pin', 15)} ${esc(c.table.name)} · ${esc(c.table.zone)}</span>
        <h2 class="fv-h" style="margin:14px 0 8px">Swagatam! <i>pull up a chair</i></h2>
        <p class="muted">${s.settings.approvalMode === 'auto' ? 'Tell us your name and start ordering from your phone right away.' : 'Tell us your name and tap <b>Request to order</b>. Your waiter will glance at your table and confirm.'}</p>
        <form id="req-form">
          <label class="field"><span>Your name</span><input class="input" name="name" required maxlength="30" value="${esc(name)}" placeholder="e.g. Ananya" autocomplete="given-name"></label>
          <button class="btn primary block lg" type="submit">${icon('sparkles', 18)} ${s.settings.approvalMode === 'auto' ? 'Start ordering' : 'Request to order'}</button>
        </form>
        <button class="btn ghost block" data-act="peek" style="margin-top:8px">${icon('book', 18)} Just browse the menu</button>
        <ul class="steps-mini">
          <li><b>1</b> ${s.settings.approvalMode === 'auto' ? `Start ordering at ${esc(c.table.name)} instantly` : `Request — waiter confirms you are really at ${esc(c.table.name)}`}</li>
          <li><b>2</b> Get a one-time table code to share with friends</li>
          <li><b>3</b> Order, play while you wait, split & pay here</li>
        </ul>`,
        true,
      );
      app.querySelector('#req-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const n = new FormData(e.target).get('name').trim();
        if (!n) return;
        sessionStorage.setItem('bk-name', n);
        const res = await A.requestToOrder(tableId, me, n);
        if (res?.error === 'active') toast('This table is already active — ask your friends for the code.', 'info');
        if (res?.auto) {
          confetti(70);
          toast(`🎉 You're in, ${esc(n)}! Order away.`, 'ok', 3200);
        }
      });
    },

    waiting(s, c) {
      app.innerHTML = gateShell(
        s,
        `<div class="center">
          <div class="pulse-ring"><span class="waiting-anim">👋</span></div>
          <h2 class="fv-h" style="margin:14px 0 8px">Wave at your waiter! <i>almost there</i></h2>
          <p class="muted">We’ve asked your waiter to confirm <b>${esc(c.table.name)}</b>. This takes a few seconds.</p>
          <p class="small muted">Requested <span data-ago="${c.req.at}">${timeAgo(c.req.at)}</span> as <b>${esc(c.req.name)}</b></p>
          <div class="row gap end" style="justify-content:center;margin-top:14px">
            <button class="btn" data-act="peek">${icon('book', 16)} Peek at menu</button>
            <button class="btn ghost" data-act="cancel-req" data-id="${c.req.id}">Cancel</button>
          </div>
        </div>`,
      );
    },

    join(s, c) {
      showIntro(s);
      const name = sessionStorage.getItem('bk-name') || '';
      app.innerHTML = gateShell(
        s,
        `<span class="table-pill">${icon('users', 15)} ${esc(c.table.name)} is already seated</span>
        <h2 class="fv-h" style="margin:14px 0 8px">Join your friends <i>they saved you a seat</i></h2>
        <p class="muted">Ask anyone at your table for the <b>4-digit table code</b> shown on their phone.</p>
        <form id="join-form">
          <label class="field"><span>Your name</span><input class="input" name="name" required maxlength="30" value="${esc(name)}" autocomplete="given-name"></label>
          <label class="field"><span>Table code</span><input class="input code-input" name="code" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="one-time-code" placeholder="••••"></label>
          <p class="small" id="join-msg" style="min-height:1.3em;color:var(--red);font-weight:700"></p>
          <button class="btn primary block lg" type="submit">${icon('lock', 18)} Join table</button>
        </form>
        <button class="btn ghost block" data-act="peek" style="margin-top:8px">${icon('book', 18)} Just browse the menu</button>
        <p class="tiny muted center" style="margin-top:10px">${icon('shield', 13)} For safety, ${s.settings.maxCodeAttempts} wrong codes block this phone.</p>`,
      );
      const form = app.querySelector('#join-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(form);
        const n = f.get('name').trim();
        sessionStorage.setItem('bk-name', n);
        const res = await A.joinWithCode(tableId, me, n, f.get('code'));
        if (res?.error === 'wrong') {
          const card = app.querySelector('.gate-card');
          card.classList.remove('shake');
          void card.offsetWidth;
          card.classList.add('shake');
          app.querySelector('#join-msg').textContent = `Wrong code — ${res.left} ${res.left === 1 ? 'try' : 'tries'} left`;
          form.code.value = '';
          form.code.focus();
        } else if (res?.ok) {
          confetti(60);
          toast(`🎉 Welcome to ${esc(c.table.name)}, ${esc(n)}!`, 'ok');
        }
      });
    },

    blocked(s, c) {
      app.innerHTML = gateShell(
        s,
        `<div class="center"><div class="blocked-ic">🛡️</div><h2>Phone blocked for this table</h2>
        <p class="muted">Too many wrong table codes. For everyone’s safety ordering is locked on this phone. Please ask your waiter — they can unblock you.</p></div>`,
      );
    },

    main(s, c) {
      Object.assign(ui, { cat: 'all', query: '', veg: false }); // forget filters used while just browsing
      app.innerHTML = `
        <header class="g-hero">
          <div class="g-top">${wordmark(s, { small: true })}<span class="grow"></span>
            <button class="icon-btn music-btn ${isMusicOn() ? 'playing' : ''}" data-act="music" aria-label="Background music on or off"><span class="note">🎵</span><span class="bars"><i></i><i></i><i></i></span></button>
            <button class="icon-btn" data-act="bell" aria-label="Call waiter">${icon('bell', 19)}<span id="bell-dot"></span></button>
          </div>
          <div class="g-meta" id="g-meta"></div>
          ${skyline()}${kolkataStrip('small')}
        </header>
        <div class="g-body" id="g-body"></div>
        <div class="g-cartbar" id="g-cartbar"></div>
        <nav class="g-tabs" id="g-tabs">
          ${tabBtn('menu', 'menu', 'Menu')}${tabBtn('orders', 'orders', 'Orders')}${tabBtn('play', 'play', 'Wait & play')}${tabBtn('bill', 'wallet', 'Bill')}
        </nav>`;
      buildTab(s, c);
    },

    receipt(s, c) {
      const sess = c.session;
      const bill = s.bills.find((b) => b.sessionId === sess.id);
      const orders = s.orders.filter((o) => o.sessionId === sess.id && o.status !== 'cancelled');
      const lines = mergeLines(orders.flatMap((o) => o.items));
      const total = bill?.total ?? 0;
      const reviewed = sessionStorage.getItem('bk-reviewed-' + sess.id);
      const hosts = (s.settings.hosts || []).map((h) => hostAvatar(h, 150)).join('');
      app.innerHTML = `
        <div class="gate">
          <div class="gate-hero" style="padding-bottom:80px">
            <div class="row gap" style="justify-content:center">${hosts}</div>
            <h1 style="margin:8px 0 0;font-size:2rem">Dhonnobad! <span class="bn" style="font-family:var(--bn);color:var(--gold)">ধন্যবাদ</span></h1>
            <p style="opacity:.9;margin:0">Thank you for visiting — come back soon to your second home.</p>
            ${skyline()}
          </div>
          <div class="gate-card">
            <div class="center"><div class="success-check">${icon('check', 44)}</div><h2 class="fv-h" style="margin:10px 0 4px">Paid ${money(total)}</h2>
            <p class="small muted">${esc(c.table.name)} · ${clockTime(sess.closedAt)} · table code ${esc(sess.code)} is now expired</p></div>
            <div class="bill-card" style="margin:14px 0 22px">
              ${lines.map((l) => `<div class="line-item"><span>${l.qty}× ${esc(l.name)}</span><span>${money(l.amount)}</span></div>`).join('')}
              ${bill ? `<div class="sum-row" style="margin-top:6px"><span>GST</span><span>${bill.tax ? money(bill.tax) : 'Included'}</span></div>${bill.tip ? `<div class="sum-row"><span>Tip</span><span>${money(bill.tip)}</span></div>` : ''}<div class="sum-row total"><span>Total</span><span>${money(bill.total)}</span></div>` : ''}
            </div>

            <h3>${icon('gift', 18)} Collect Adda Points</h3>
            <form id="pts-form" class="row gap" style="margin-bottom:6px">
              <input class="input grow" name="phone" inputmode="tel" placeholder="10-digit mobile" maxlength="14" required>
              <button class="btn gold" type="submit">+${Math.floor(total / (s.settings.rupeesPerPoint || 10))} pts</button>
            </form>
            <p class="tiny muted" id="pts-msg">1 point for every ₹${s.settings.rupeesPerPoint}. 100 points = a free cha.</p>

            <h3 style="margin-top:18px">${icon('mail', 18)} Email my receipt</h3>
            <form id="mail-form" class="row gap"><input class="input grow" type="email" name="email" placeholder="you@example.com" required><button class="btn" type="submit">Send</button></form>

            <div id="review-box" style="margin-top:22px">${reviewed ? reviewThanks() : reviewForm()}</div>

            <button class="btn ghost block" data-act="new-visit" style="margin-top:16px">${icon('refresh', 16)} Start a new visit</button>
          </div>
        </div>`;
      app.querySelector('#pts-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = new FormData(e.target).get('phone');
        const res = await A.addPoints(phone, sessionStorage.getItem('bk-name') || '', total);
        if (res?.error) return toast('Please enter a valid 10-digit number', 'error');
        e.target.remove();
        app.querySelector('#pts-msg').innerHTML = `🎉 <b>+${res.earned} points</b> added — balance <b>${res.total}</b>`;
        confetti(40);
      });
      app.querySelector('#mail-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const email = new FormData(e.target).get('email');
        e.target.innerHTML = `<p class="badge green">✓ Receipt queued for ${esc(email)} (demo — connect an email service to send)</p>`;
      });
      bindReview(s, c);
    },
  };

  const REFRESH = {
    waiting(s, c) {
      app.querySelectorAll('[data-ago]').forEach((el) => (el.textContent = timeAgo(+el.dataset.ago)));
    },
    main(s, c) {
      const guests = c.session.guests;
      app.querySelector('#g-meta').innerHTML = `
        <span class="chip">${icon('pin', 14)} ${esc(c.table.name)}</span>
        <span class="chip">${icon('users', 14)} ${guests.length} ${guests.length === 1 ? 'guest' : 'guests'}</span>
        <button class="chip code" data-act="code">${icon('lock', 14)} Code ${esc(c.session.code)} · Share</button>`;
      const calls = A.openCalls(s, c.session.id).filter((x) => x.type !== 'security');
      app.querySelector('#bell-dot').innerHTML = calls.length ? `<span class="count-dot">${calls.length}</span>` : '';
      const active = s.orders.filter((o) => o.sessionId === c.session.id && ['placed', 'sent', 'cooking', 'ready'].includes(o.status)).length;
      const tab = app.querySelector('[data-tab="orders"] .ic-wrap');
      tab.querySelector('.count-dot')?.remove();
      if (active) tab.insertAdjacentHTML('beforeend', `<span class="count-dot">${active}</span>`);
      if (ui.tab === 'menu') renderList(s, true);
      if (ui.tab === 'orders') renderOrders(s, c);
      if (ui.tab === 'bill') renderBill(s, c);
      if (ui.tab === 'play') renderBoard(s, c);
      renderCartBar(s, c);
    },
  };

  // ── main tabs ───────────────────────────────────────
  function tabBtn(id, ic, label) {
    return `<button class="g-tab ${ui.tab === id ? 'active' : ''}" data-tab="${id}"><span class="ic-wrap">${icon(ic, 22)}</span>${label}</button>`;
  }

  function buildTab(s, c) {
    const body = app.querySelector('#g-body');
    body.classList.remove('tab-pane');
    void body.offsetWidth;
    body.classList.add('tab-pane');
    app.querySelectorAll('.g-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
    if (ui.tab === 'menu') {
      body.innerHTML = spotHtml(s) + menuChrome(s) + '<div id="g-list"></div>';
      bindSpot(body);
      bindSearch(body, s);
      renderList(s, true);
    } else if (ui.tab === 'orders') {
      body.innerHTML = '<div id="g-orders"></div>';
      renderOrders(s, c);
    } else if (ui.tab === 'bill') {
      body.innerHTML = '<div id="g-bill"></div>';
      renderBill(s, c);
    } else if (ui.tab === 'play') {
      buildPlay(body, s, c);
    }
    renderCartBar(s, c);
  }

  // ── spotlight: one favourite at a time, the whole hero changes colour ──
  // float positions that stay clear of the text on the left
  const HERO_SPOTS = [[52, 18, 30], [88, 19, 26], [91, 52, 22], [47, 60, 20], [80, 74, 26], [60, 77, 18]];
  const spot = { ids: [], at: 0, next: 0 };
  const STRIP = ['Made in Netaji Nagar', 'Scan · Order · Adda', 'Bring your guitar', 'Pets welcome', 'Your second home'];

  function spotHtml(s) {
    const seen = {};
    spot.ids = s.menu
      .filter((m) => m.popular && m.cat !== 'combos' && m.available && inStock(s, m))
      .filter((m) => (seen[m.cat] = (seen[m.cat] || 0) + 1) === 1)
      .slice(0, 7)
      .map((m) => m.id);
    spot.at = 0;
    spot.next = Date.now() + 5200;
    const strip = STRIP.map((w) => `<span>${esc(w)}</span><span>✺</span>`).join('');
    const hero = spot.ids.length
      ? `<section class="fv-spot" id="g-spot" aria-label="Favourites"><div id="g-slide"></div>
          <div class="fv-picks">${spot.ids
            .map((id) => {
              const m = s.menu.find((x) => x.id === id);
              return `<button type="button" data-spot="${id}" aria-label="Show ${esc(m.name)}"><span>${artBare(m, 26)}</span></button>`;
            })
            .join('')}</div></section>`
      : '';
    return `${hero}<div class="fv-strip" aria-hidden="true"><div>${strip.repeat(4)}</div></div>`;
  }

  function drawSpot() {
    const el = app.querySelector('#g-spot');
    const m = store.state.menu.find((x) => x.id === spot.ids[spot.at]);
    if (!el || !m) return;
    const l = lookOf(m);
    el.style.cssText = `touch-action:pan-y;${lookStyle(m)}`;
    app.style.setProperty('--paper', `color-mix(in oklab, ${l.dark ? l.hi : l.bg} 34%, #fffaf0)`); // the whole page follows
    el.querySelector('#g-slide').innerHTML = `${ghostWord(l.word, 'fv-spot-word')}${floatsHtml(m, 6, HERO_SPOTS)}
      <div class="fv-slide" data-act="detail" data-id="${m.id}">
        <div class="fv-copy">
          <div class="fv-eyebrow">Table favourites · ${spot.at + 1}/${spot.ids.length}</div>
          <div class="fv-name" style="--d:1">${esc(m.name)}</div>
          <div class="fv-punch" style="--d:2">${esc(punchOf(m))}</div>
          <div class="fv-buy" style="--d:3"><span class="fv-price">${money(m.price)}</span><button type="button" class="fv-pill" data-act="inc" data-id="${m.id}">Add to order +</button></div>
        </div>
        <div class="fv-pic">${artSvg(m, { word: false, eager: true })}<span class="fv-no">No.<b>${String(spot.at + 1).padStart(2, '0')}</b></span></div>
      </div>`;
    el.querySelectorAll('[data-spot]').forEach((b) => b.classList.toggle('on', b.dataset.spot === m.id));
  }

  function moveSpot(to) {
    const n = spot.ids.length;
    if (!n) return;
    spot.at = (to + n) % n;
    drawSpot();
  }

  function bindSpot(scope) {
    const el = scope.querySelector('#g-spot');
    if (!el) return;
    drawSpot();
    let x0 = null;
    el.addEventListener('pointerdown', (e) => (x0 = e.clientX));
    el.addEventListener('pointerup', (e) => {
      const dx = x0 === null ? 0 : e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) < 40) return;
      spot.swiped = Date.now(); // the click that follows a swipe must not open the dish
      spot.next = Date.now() + 9000;
      moveSpot(spot.at + (dx < 0 ? 1 : -1));
    });
  }

  // Called every second by the app clock.
  function tickSpot() {
    const el = app.querySelector('#g-spot');
    if (!el || el.hidden || document.hidden || Date.now() < spot.next) return;
    if (document.querySelector('.sheet-wrap.open, .intro') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().bottom < 80) return;
    spot.next = Date.now() + 5200;
    moveSpot(spot.at + 1);
  }

  function menuChrome(s) {
    return `<div class="g-search">
        <span class="search-ic">${icon('search', 18)}</span>
        <input class="input" id="g-q" type="search" placeholder="Search cha, coffee, momo…" value="${esc(ui.query)}" aria-label="Search menu">
        <div class="cats" id="g-cats">
          <button class="chip ${ui.cat === 'all' ? 'active' : ''}" data-cat="all">✨ All</button>
          ${s.categories.map((ct) => `<button class="chip ${ui.cat === ct.id ? 'active' : ''}" data-cat="${ct.id}">${ct.emoji} ${esc(ct.name)}</button>`).join('')}
          <button class="chip ${ui.veg ? 'active' : ''}" data-veg><span class="veg-dot"></span> Veg only</button>
        </div>
      </div>`;
  }

  let peekEl = null; // the browse-only menu sheet: no Add buttons there
  function bindSearch(scope, s) {
    const q = scope.querySelector('#g-q');
    q.addEventListener('input', () => {
      ui.query = q.value;
      renderList(store.state, scope !== peekEl, scope);
    });
    scope.querySelector('#g-cats').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat],[data-veg]');
      if (!b) return;
      if (b.hasAttribute('data-veg')) ui.veg = !ui.veg;
      else ui.cat = b.dataset.cat;
      scope.querySelectorAll('[data-cat]').forEach((x) => x.classList.toggle('active', x.dataset.cat === ui.cat));
      scope.querySelector('[data-veg]').classList.toggle('active', ui.veg);
      renderList(store.state, scope !== peekEl, scope);
      // land on the category heading, just under the sticky search bar
      const list = scope.querySelector('#g-list');
      const bar = scope.querySelector('.g-search');
      if (list.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 4) {
        list.style.scrollMarginTop = bar.offsetHeight + 'px';
        list.scrollIntoView({ block: 'start' });
      }
      const cats = b.parentElement;
      cats.scrollTo({ left: b.offsetLeft - cats.offsetLeft - (cats.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    });
  }

  function renderList(s, canOrder, scope = app) {
    const host = scope.querySelector('#g-list');
    if (!host) return;
    const sig = `${ui.cat}|${ui.query}|${ui.veg}`;
    const q = ui.query.trim().toLowerCase();
    // the hero is for browsing; searching or filtering goes straight to the dishes
    const hero = scope.querySelector('#g-spot');
    if (hero) hero.hidden = !!q || ui.cat !== 'all' || ui.veg;
    const items = s.menu.filter(
      (m) => (ui.cat === 'all' || m.cat === ui.cat) && (!ui.veg || m.veg) && (!q || `${m.name} ${m.desc} ${m.tag}`.toLowerCase().includes(q)),
    );
    // Same dishes as before (someone tapped +, an item sold out…): swap only the
    // cards that changed instead of drawing all 197 again.
    const ids = items.map((m) => m.id).join();
    if (host.dataset.sig === sig && host._ids === ids) {
      items.forEach((m) => {
        const old = host._cards.get(m.id);
        if (!old) return; // its category has not been added yet
        const html = itemRow(m, canOrder, old.i);
        if (old.html === html) return;
        host._cards.set(m.id, { i: old.i, html });
        const card = host.querySelector(`.fv-card[data-id="${m.id}"]`);
        if (card) card.outerHTML = html;
      });
      host.classList.add('settled');
      return;
    }
    host.classList.remove('settled');
    host.dataset.sig = sig;
    host._ids = ids;
    host._cards = new Map();
    if (!items.length) {
      host.innerHTML = `${emptyArt('Classic Milk Tea')}<p class="center">Nothing matches${ui.query ? ` “${esc(ui.query)}”` : ' this filter'}.</p></div>`;
      return;
    }
    let i = 0;
    const section = (ct) => {
      const list = items.filter((m) => m.cat === ct.id);
      const tags = [...new Set(list.map((m) => m.tag || ''))];
      return `<div class="fv-cat"><h3 class="fv-h">${esc(ct.name)}</h3><span class="bn">${esc(ct.bn)}</span></div>
        ${tags
          .map(
            (tg) => `${tg ? `<div class="sub-tag">${esc(tg)}</div>` : ''}<div class="fv-grid">${list
              .filter((m) => (m.tag || '') === tg)
              .map((m) => {
                const html = itemRow(m, canOrder, i);
                host._cards.set(m.id, { i: i++, html });
                return html;
              })
              .join('')}</div>`,
          )
          .join('')}`;
    };
    // First category now, the rest one by one so slow phones stay smooth.
    const queue = s.categories.filter((ct) => items.some((m) => m.cat === ct.id));
    host.innerHTML = section(queue.shift());
    const more = () => {
      if (!queue.length || host._ids !== ids || host.dataset.sig !== sig || !host.isConnected) return;
      host.insertAdjacentHTML('beforeend', section(queue.shift()));
      setTimeout(more, 24);
    };
    setTimeout(more, 60);
  }

  function qtyInCart(menuId) {
    return cart.filter((l) => l.menuId === menuId && !l.dealFor).reduce((a, l) => a + l.qty, 0);
  }

  function itemRow(m, canOrder, i) {
    const q = qtyInCart(m.id);
    const avail = m.available && inStock(store.state, m);
    const control = !avail
      ? '<span class="fv-tag">Sold out</span>'
      : !canOrder
        ? ''
        : q
          ? `<div class="stepper" data-stop><button data-act="dec" data-id="${m.id}" aria-label="Remove one ${esc(m.name)}">${icon('minus', 16)}</button><span>${q}</span><button data-act="inc" data-id="${m.id}" aria-label="Add one ${esc(m.name)}">${icon('plus', 16)}</button></div>`
          : `<button class="fv-plus" data-act="inc" data-id="${m.id}" aria-label="Add ${esc(m.name)}">${icon('plus', 20)}</button>`;
    const custom = m.options?.length && canOrder && avail ? '<small>Customisable</small>' : '';
    const flag = m.deal ? '🎁 Combo deal' : m.popular ? '🔥 Popular' : m.spicy ? '🌶️'.repeat(m.spicy) : '';
    return `<div class="fv-card ${avail ? '' : 'off'}" data-act="detail" data-id="${m.id}" style="${lookStyle(m)};--i:${Math.min(i, 10)}">
      <div class="fv-top"><span class="fv-veg" title="${m.veg ? 'Veg' : 'Non-veg'}"><span class="veg-dot ${m.veg ? '' : 'non'}"></span></span>${flag ? `<span class="fv-tag">${flag}</span>` : ''}</div>
      ${artSvg(m)}
      <div class="fv-body">
        <div class="fv-name">${esc(m.name)}</div>
        <div class="fv-desc">${esc(m.desc)}</div>
        <div class="fv-foot"><span>${custom}<span class="fv-price">${money(m.price)}</span></span>${control}</div>
      </div>
    </div>`;
  }

  // Friendly empty state built from a dish drawing. Caller closes the <div>.
  function emptyArt(name) {
    const m = store.state.menu.find((x) => x.name === name) || store.state.menu[0];
    return `<div class="fv-empty">${m ? artSvg(m) : ''}`;
  }

  function saveCart() {
    sessionStorage.setItem(cartKey, JSON.stringify(cart));
  }
  function addToCart(menuId, qty = 1, addons = [], note = '', dealFor = null) {
    const key = [menuId, addons.map((a) => `${a.group}:${a.name}`).sort().join('+'), note.trim(), dealFor || ''].join('|');
    const line = cart.find((l) => l.key === key);
    if (line) line.qty += qty;
    else cart.push({ key, menuId, qty, addons, note: note.trim(), dealFor });
    saveCart();
  }
  // "+" on a customised dish repeats the last way it was ordered.
  function repeatLast(menuId) {
    const line = [...cart].reverse().find((l) => l.menuId === menuId && !l.dealFor);
    if (!line) return false;
    line.qty += 1;
    saveCart();
    return true;
  }
  function decFromCart(menuId) {
    const idx = cart.findLastIndex((l) => l.menuId === menuId && !l.dealFor);
    if (idx < 0) return;
    cart[idx].qty -= 1;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    trimDeals();
    saveCart();
  }
  // A combo can't outnumber the dish it came with.
  function trimDeals() {
    for (const d of cart.filter((l) => l.dealFor)) {
      const parentQty = cart.filter((l) => l.menuId === d.dealFor && !l.dealFor).reduce((a, l) => a + l.qty, 0);
      d.qty = Math.min(d.qty, parentQty);
    }
    cart = cart.filter((l) => l.qty > 0);
  }
  function unitPrice(s, l) {
    if (l.dealFor) return s.menu.find((x) => x.id === l.dealFor)?.deal?.price ?? 0;
    const m = s.menu.find((x) => x.id === l.menuId);
    return m ? m.price + (l.addons || []).reduce((a, x) => a + x.price, 0) : 0;
  }
  function cartTotals(s) {
    let count = 0;
    let total = 0;
    for (const l of cart) {
      if (!s.menu.some((x) => x.id === l.menuId)) continue;
      count += l.qty;
      total += unitPrice(s, l) * l.qty;
    }
    return { count, total };
  }

  function renderCartBar(s, c) {
    const bar = app.querySelector('#g-cartbar');
    if (!bar) return;
    const { count, total } = cartTotals(s);
    const locked = c?.session?.payments?.length;
    if (!count || locked || ui.tab === 'bill') {
      bar.innerHTML = '';
      return;
    }
    const existing = bar.querySelector('.cartbar');
    const html = `<span class="cb-count">${count}</span><span class="grow"><span class="cb-sum">${money(total)}</span><span class="tiny" style="display:block;opacity:.8">${s.settings.taxRate ? 'plus taxes' : 'GST included'}</span></span><b>View cart</b>${icon('cart', 20)}`;
    if (existing) existing.innerHTML = html;
    else bar.innerHTML = `<button class="cartbar" data-act="cart">${html}</button>`;
  }

  function openCart() {
    const s = store.state;
    const c = ctx(s);
    if (c.screen !== 'main') return;
    const sheet = openSheet({ html: '' });
    const draw = () => {
      const st = store.state;
      const { total } = cartTotals(st);
      if (!cart.length) {
        sheet.set(`${emptyArt('French Fries')}<h2 class="fv-h flush">Nothing here <i>yet.</i></h2></div>`);
        return;
      }
      sheet.set(`<div class="sheet-head"><h2 class="fv-h flush">Your order <i>looks good.</i></h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
        <p class="small muted">Ordering as <b>${esc(c.mine.name)}</b> for ${esc(c.table.name)}</p>
        ${cart
          .map((l, i) => {
            const m = st.menu.find((x) => x.id === l.menuId);
            if (!m) return '';
            return `<div class="line-item fv-line">
              <div class="row gap">${artTile(m, 58)}<div><b>${esc(m.name)}</b>${l.dealFor ? ' <span class="badge gold">🎁 Combo</span>' : ''}
              ${l.addons?.length ? `<div class="tiny muted">${l.addons.map((a) => esc(a.name)).join(' · ')}</div>` : ''}
              ${l.note ? `<div class="tiny" style="color:var(--red)">“${esc(l.note)}”</div>` : ''}
              <div class="small muted">${money(unitPrice(st, l))}</div></div></div>
              <div class="stepper light"><button data-cl="${i}" data-d="-1" aria-label="Less">${icon('minus', 15)}</button><span>${l.qty}</span><button data-cl="${i}" data-d="1" aria-label="More">${icon('plus', 15)}</button></div>
            </div>`;
          })
          .join('')}
        <div class="sum-row total"><span>Subtotal</span><span>${money(total)}</span></div>
        <p class="tiny muted">${st.settings.taxRate ? `GST ${st.settings.taxRate}% added on the bill.` : 'Prices include GST.'} ${st.settings.autoSendToKitchen ? 'Goes straight to the kitchen.' : 'Your waiter sends it to the kitchen.'}</p>
        <button class="btn primary block lg" id="place">${icon('check', 18)} Place order · ${money(total)}</button>`);
    };
    draw();
    sheet.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-cl]');
      if (b) {
        const l = cart[+b.dataset.cl];
        l.qty += +b.dataset.d;
        if (l.qty <= 0) cart.splice(+b.dataset.cl, 1);
        trimDeals();
        saveCart();
        draw();
        refreshMenuControls();
        return;
      }
      if (e.target.closest('#place')) {
        const btn = e.target.closest('#place');
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner" style="width:20px;height:20px;border-width:3px;margin:0"></span> Sending…';
        const st = store.state;
        const cur = ctx(st);
        const res = await A.placeOrder(
          cur.session.id,
          cart.map((l) => ({ ...l, guest: cur.mine.name, deviceId: me })),
          'guest',
          cur.mine.name,
        );
        if (res?.ok) {
          cart = [];
          saveCart();
          sheet.close();
          confetti(90);
          toast(`🎉 Order #${res.no} placed!`, 'ok');
          ui.tab = 'orders';
          buildTab(store.state, ctx(store.state));
        } else {
          btn.disabled = false;
          btn.textContent = 'Try again';
          toast(
            res?.error === 'stock'
              ? `Sorry, just ran out: ${esc(res.items.join(', '))}. Please remove it and try again.`
              : res?.error === 'locked'
                ? 'Bill payment has started — ask your waiter to add items.'
                : 'Could not place order',
            'error',
            4200,
          );
        }
      }
    });
  }

  function refreshMenuControls() {
    if (ui.tab === 'menu') renderList(store.state, true);
    renderCartBar(store.state, ctx(store.state));
  }

  // Dish sheet: allergy info, customisation (single / multi choice), combo deal.
  function openDetail(id, canOrder) {
    const s = store.state;
    const m = s.menu.find((x) => x.id === id);
    if (!m) return;
    let qty = 1;
    let withDeal = false;
    const groups = m.options || [];
    const sel = groups.map((g) => (g.multi ? new Set() : 0)); // multi: Set of choice idx · single: idx
    const pair = m.deal && s.menu.find((x) => x.id === m.deal.menuId && x.available);
    const priceTag = (p) => (p ? ` <small>${p > 0 ? '+' : '−'}${money(Math.abs(p))}</small>` : '');
    const allergens = `<div class="allergens"><span class="tiny muted" style="font-weight:800;letter-spacing:.06em">⚠️ ALLERGY INFO</span>${
      m.allergens?.length ? m.allergens.map((a) => `<span class="badge orange">${ALLERGEN_ICON[a] || '•'} ${esc(a)}</span>`).join('') : '<span class="badge green">No common allergens listed</span>'
    }<span class="tiny muted" style="flex-basis:100%">A guide only — please tell your waiter about any allergy.</span></div>`;
    const groupsHtml = groups
      .map(
        (g, gi) => `<div class="opt-group" style="--i:${gi}">
          <div class="row between"><b>${esc(g.name)}</b><span class="tiny muted">${g.multi ? 'Optional · pick any' : 'Pick one'}</span></div>
          <div class="opt-chips">${g.choices.map((ch, ci) => `<button type="button" class="opt ${choicePic(ch.name) ? 'pic' : ''}" data-g="${gi}" data-c="${ci}">${choicePic(ch.name)}${esc(ch.name)}${priceTag(ch.price)}</button>`).join('')}</div>
        </div>`,
      )
      .join('');
    const dealHtml = pair
      ? `<button type="button" class="deal" data-deal>
          ${artTile(pair, 54)}
          <span class="grow"><b>Make it a combo 🎁</b><span class="small" style="display:block">+ ${esc(pair.name)} for <b>${money(m.deal.price)}</b> <s class="muted">${money(pair.price)}</s></span></span>
          <span class="deal-check">${icon('check', 16)}</span>
        </button>`
      : '';
    const facts = [
      `<span class="veg-dot ${m.veg ? '' : 'non'}" style="background-color:#fff"></span> ${m.veg ? 'Veg' : 'Non-veg'}`,
      m.tag && !/^(non-)?veg$/i.test(m.tag) ? esc(m.tag) : '',
      `${icon('clock', 12)} ~${m.prep} min`,
      m.popular ? '🔥 Popular' : '',
      m.sample ? 'Sample item' : '',
    ].filter(Boolean);
    const sheet = openSheet({
      cls: 'fv-sheet',
      html: `<button class="icon-btn fv-close" data-close aria-label="Close">${icon('x', 18)}</button>
        <div class="fv-mini" aria-hidden="true"><div>${artSvg(m, { word: false, eager: true })}</div></div>
        <div class="fv-stage">${floatsHtml(m, 9)}<div class="fv-pic building">${artSvg(m, { eager: true })}</div></div>
        <div class="fv-intro">
          <h2 class="fv-name">${esc(m.name)}</h2>
          <div class="fv-punch">${esc(punchOf(m))}</div>
          <p>${esc(m.desc)}</p>
          <div class="fv-price">${money(m.price)}</div>
          <div class="fv-facts">${facts.map((x) => `<span>${x}</span>`).join('')}</div>
        </div>
        ${
          canOrder && m.available
            ? `<div class="fv-panel"><h3 class="fv-h">Make it yours</h3>
          ${groupsHtml}${dealHtml}
          <label class="field" style="margin:14px 0 0"><span>Note for the kitchen</span><input class="input" id="d-note" maxlength="140" placeholder="Anything else? e.g. no onion"></label></div>
          ${allergens}
          <div class="row gap add-row"><div class="stepper light"><button data-dq="-1" aria-label="Less">${icon('minus', 16)}</button><span id="d-qty">1</span><button data-dq="1" aria-label="More">${icon('plus', 16)}</button></div>
          <button class="fv-pill" id="d-add">Add · ${money(m.price)}</button></div>`
            : `${allergens}${m.available ? '<p class="center small">Tap “Start ordering” on the first screen to order this.</p>' : '<p class="center"><b>Sold out right now</b></p>'}`
        }`,
    });
    sheet.el.style.cssText += `;${lookStyle(m)}`;
    // the dish puts itself together, then the finished picture stays
    const mini = sheet.el.querySelector('.fv-mini');
    const picEl = sheet.el.querySelector('.fv-pic');
    const stage = document.createElement('div');
    stage.className = 'pz';
    picEl.querySelector('.fv-art').append(stage);
    const showDish = () => {
      stopPrep(stage);
      if (!stage.isConnected) return;
      stage.remove();
      picEl.classList.remove('building');
    };
    if (m.cat === 'combos') showDish();
    else setTimeout(() => playPrep(stage, m).then(showDish), 320);
    // scrolled down to the options: a small copy of the dish stays in view on top
    new IntersectionObserver(([e]) => mini.classList.toggle('show', !e.isIntersecting), { root: sheet.el, rootMargin: '-90px 0px 0px' }).observe(picEl);
    const chosen = () =>
      groups.flatMap((g, gi) =>
        g.multi ? [...sel[gi]].map((ci) => ({ group: g.name, ...g.choices[ci] })) : sel[gi] === 0 ? [] : [{ group: g.name, ...g.choices[sel[gi]] }],
      );
    const total = () => (m.price + chosen().reduce((a, x) => a + x.price, 0) + (withDeal ? m.deal.price : 0)) * qty;
    const paint = () => {
      sheet.el.querySelectorAll('.opt').forEach((b) => {
        const gi = +b.dataset.g;
        const ci = +b.dataset.c;
        b.classList.toggle('on', groups[gi].multi ? sel[gi].has(ci) : sel[gi] === ci);
      });
      sheet.el.querySelector('[data-deal]')?.classList.toggle('on', withDeal);
      const btn = sheet.el.querySelector('#d-add');
      if (btn) btn.textContent = `Add · ${money(total())}`;
    };
    paint();
    sheet.el.addEventListener('click', (e) => {
      const opt = e.target.closest('.opt');
      if (opt) {
        const gi = +opt.dataset.g;
        const ci = +opt.dataset.c;
        const was = groups[gi].multi ? sel[gi].has(ci) : sel[gi] === ci;
        if (groups[gi].multi) was ? sel[gi].delete(ci) : sel[gi].add(ci);
        else sel[gi] = ci;
        showDish();
        for (const art of sheet.el.querySelectorAll('.fv-pic > .fv-art, .fv-mini .fv-art')) {
          if (!groups[gi].multi && !was) groups[gi].choices.forEach((c, k) => k !== ci && dropOnDish(art, m, c.name, opt, { off: true, addons: chosen() }));
          if (groups[gi].multi || !was) dropOnDish(art, m, groups[gi].choices[ci].name, opt, { off: was, addons: chosen() });
        }
        opt.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 260 });
        return paint();
      }
      if (e.target.closest('[data-deal]')) {
        withDeal = !withDeal;
        return paint();
      }
      const dq = e.target.closest('[data-dq]');
      if (dq) {
        qty = Math.max(1, Math.min(20, qty + +dq.dataset.dq));
        sheet.el.querySelector('#d-qty').textContent = qty;
        return paint();
      }
      if (e.target.closest('#d-add')) {
        const picks = chosen().map(({ group, name, price }) => ({ group, name, price }));
        const rect = sheet.el.querySelector('.fv-prod, .fv-art').getBoundingClientRect();
        addToCart(m.id, qty, picks, sheet.el.querySelector('#d-note').value);
        if (withDeal) addToCart(pair.id, qty, [], '', m.id);
        sheet.close();
        refreshMenuControls();
        flyTo({ getBoundingClientRect: () => rect }, document.querySelector('.cartbar'), m.emoji, artBare(m, 44));
        toast(`${esc(m.emoji)} ${esc(m.name)} added${withDeal ? ' + combo 🎁' : ''}`, 'info', 1800);
      }
    });
  }

  function openPeek() {
    const s = store.state;
    const sheet = openSheet({ html: `<div class="sheet-head"><h2 class="fv-h flush">The menu</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>${menuChrome(s)}<div id="g-list"></div>` });
    peekEl = sheet.el;
    bindSearch(sheet.el, s);
    renderList(s, false, sheet.el);
    sheet.el.addEventListener('click', (e) => {
      const it = e.target.closest('[data-act="detail"]');
      if (it) openDetail(it.dataset.id, false);
    });
  }

  // ── orders tab: live preparation animation per order ─
  function prepScene(s, o) {
    // show the dish that is really on the stove; drinks only → a cup, not a pan
    const dishes = o.items.map((l) => s.menu.find((m) => m.id === l.menuId)).filter(Boolean);
    const first = dishes.find((m) => !lookOf(m).drink) || dishes[0];
    const drinks = !!first && !!lookOf(first).drink;
    const food = first ? artBare(first, 44) : '🍽️';
    const target = Math.max(...o.items.map((l) => s.menu.find((m) => m.id === l.menuId)?.prep || 8)) * 60e3;
    const start = o.startedAt || o.sentAt || o.placedAt;
    const ring = `<div class="eta-ring" data-eta-start="${start}" data-eta-total="${target}">
        <svg viewBox="0 0 80 80" width="72" height="72"><circle cx="40" cy="40" r="34" class="eta-bg"/><circle cx="40" cy="40" r="34" class="eta-fg" stroke-dasharray="213.6" stroke-dashoffset="213.6"/></svg>
        <span class="eta-txt"><b class="eta-time">--:--</b><span class="eta-lbl">left</span></span></div>`;
    const scenes = {
      placed: [`<div class="scene sc-note"><div class="pad"><i></i><i></i><i></i></div><span class="pencil">✏️</span></div>`, 'Waiter is checking your order', 'One tap and it goes to the kitchen'],
      sent: [`<div class="scene sc-ticket"><span class="tk">🧾</span><span class="bell">🛎️</span></div>`, 'Ticket is in the kitchen', 'Cooking starts in a moment'],
      cooking: [`${ghostWord(lookOf(first).word, 'fv-spot-word')}<div class="pz" data-prep="${o.id}"></div>`, drinks ? 'Your drinks are being made' : 'Your food is cooking 👨‍🍳', 'Fresh, made just for your table'],
      ready: [`<div class="scene sc-cloche"><span class="food">${food}</span><span class="dome"></span><span class="spark s1">✨</span><span class="spark s2">✨</span></div>`, 'Ready! Coming to your table', 'Your waiter is bringing it now'],
      served: [`<div class="scene sc-served"><span>😋</span></div>`, 'Served — enjoy!', 'Need anything else? Tap the bell'],
    };
    const sc = scenes[o.status];
    if (!sc) return '';
    return `<div class="prep fv-prep prep-${o.status} ${o.status === 'cooking' && first ? 'live' : ''}" style="${first ? lookStyle(first) : ''}">${sc[0]}<div class="grow"><b>${sc[1]}</b><div class="small muted">${sc[2]}</div></div>${o.status === 'cooking' || o.status === 'sent' ? ring : ''}</div>`;
  }

  function tickPrep() {
    app.querySelectorAll('[data-eta-start]').forEach((el) => {
      const total = +el.dataset.etaTotal;
      const left = +el.dataset.etaStart + total - Date.now();
      const p = Math.min(1, Math.max(0, 1 - left / total));
      el.querySelector('.eta-fg').style.strokeDashoffset = String(213.6 * (1 - p));
      const t = el.querySelector('.eta-time');
      const lbl = el.querySelector('.eta-lbl');
      if (left > 0) {
        const sec = Math.ceil(left / 1000);
        t.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        lbl.textContent = 'left';
      } else {
        t.textContent = 'Soon';
        lbl.textContent = 'plating';
      }
    });
  }

  const tileFor = (s, id) => {
    const m = s.menu.find((x) => x.id === id);
    return m ? artTile(m, 42) : '';
  };

  function renderOrders(s, c) {
    const host = app.querySelector('#g-orders');
    if (!host) return;
    if (host.dataset.drawn) host.classList.add('settled');
    host.dataset.drawn = '1';
    const orders = s.orders.filter((o) => o.sessionId === c.session.id).sort((a, b) => b.placedAt - a.placedAt);
    const calls = A.openCalls(s, c.session.id).filter((x) => x.type !== 'security');
    const callHtml = calls
      .map((x) => `<div class="order-card" style="border-color:var(--gold);background:var(--gold-soft)"><b>${A.CALL_LABEL[x.type]?.emoji} ${x.type === 'cash' ? `Waiter is coming to collect ${money(x.amount)} cash` : 'Waiter has been notified'}</b><div class="small muted">${timeAgo(x.at)}</div></div>`)
      .join('');
    if (!orders.length) {
      host.innerHTML = callHtml + `${emptyArt('Plain Maggi')}<h2 class="fv-h flush">No orders yet. <i>Khide peyeche?</i></h2><button class="btn primary lg" style="margin-top:16px" data-go="menu">Browse the menu</button></div>`;
      return;
    }
    // a dish that is already cooking keeps its stage when the list is redrawn
    const stages = new Map([...host.querySelectorAll('[data-prep]')].map((el) => [el.dataset.prep, el]));
    host.innerHTML =
      callHtml +
      orders
        .map((o, i) => {
          const step = A.ORDER_FLOW.indexOf(o.status);
          const who = [...new Set(o.items.map((l) => l.guest).filter(Boolean))].join(', ');
          return `<div class="order-card" style="animation-delay:${i * 50}ms">
            <div class="row between"><span class="fv-orders-no">ORDER #${o.no}</span><span class="badge ${o.status === 'ready' ? 'orange' : o.status === 'served' ? 'green' : o.status === 'cancelled' ? 'red' : 'gold'}">${A.ORDER_LABEL[o.status]}</span></div>
            <div class="tiny muted">${clockTime(o.placedAt)}${who ? ' · ' + esc(who) : ''}${o.by === 'waiter' ? ' · added by waiter' : ''}</div>
            ${prepScene(s, o)}
            ${o.status === 'cancelled' ? '' : `<div class="progress">${A.ORDER_FLOW.map((_, k) => `<span class="${k < step ? 'done' : k === step ? (o.status === 'served' ? 'done' : 'now') : ''}"></span>`).join('')}</div>`}
            ${o.items.map((l) => `<div class="line-item fv-line"><span class="row gap">${tileFor(s, l.menuId)}<span>${l.qty}× ${esc(l.name)}${l.addons?.length ? ` <span class="tiny muted">· ${l.addons.map((a) => esc(a.name)).join(' · ')}</span>` : ''}${l.note ? `<span class="tiny" style="display:block;color:var(--red)">“${esc(l.note)}”</span>` : ''}</span></span><span class="muted">${money(A.lineTotal(l))}</span></div>`).join('')}
          </div>`;
        })
        .join('');
    host.querySelectorAll('[data-prep]').forEach((el) => {
      const old = stages.get(el.dataset.prep);
      if (old) return el.replaceWith(old);
      const o = orders.find((x) => x.id === el.dataset.prep);
      const list = o.items.map((l) => [s.menu.find((m) => m.id === l.menuId), l.addons]).filter(([m]) => m);
      cookAll(el, list.some(([m]) => !lookOf(m).drink) ? list.filter(([m]) => !lookOf(m).drink) : list);
    });
    tickPrep();
  }

  // Waiting time: every dish of the order gets made on the stage, one after another.
  async function cookAll(stage, list) {
    if (!list.length) return;
    for (let i = 0; i === 0 || stage.isConnected; i++) {
      const [m, addons] = list[i % list.length];
      const box = stage.closest('.fv-prep');
      if (box) {
        box.style.cssText = lookStyle(m);
        const word = box.querySelector('.fv-ghost');
        if (word) word.textContent = lookOf(m).word;
      }
      await playPrep(stage, m, addons || [], { pan: true });
      await new Promise((r) => setTimeout(r, 2800));
      if (matchMedia('(prefers-reduced-motion: reduce)').matches && list.length < 2) return;
    }
  }

  // ── bill tab ────────────────────────────────────────
  function renderBill(s, c) {
    const host = app.querySelector('#g-bill');
    if (!host) return;
    const sess = c.session;
    const bill = A.computeBill(s, sess);
    if (!bill.lines.length) {
      host.innerHTML = `${emptyArt('Cappuccino')}<h2 class="fv-h flush">No bill yet. <i>Order something first.</i></h2></div>`;
      return;
    }
    const shares = A.computeShares(s, sess, bill);
    const locked = sess.payments.length > 0;
    const mode = sess.split?.mode || 'full';
    const merged = mergeLines(bill.lines);
    host.innerHTML = `
      <div class="bill-card">
        <div class="row between"><h3 class="fv-h flush sm">Bill · ${esc(c.table.name)}</h3><span class="tiny muted">${clockTime()}</span></div>
        <div style="margin:10px 0">${merged.map((l) => `<div class="line-item"><span>${l.qty}× ${esc(l.name)}</span><span>${money(l.amount)}</span></div>`).join('')}</div>
        <div class="sum-row"><span>Subtotal</span><span>${money(bill.subtotal)}</span></div>
        ${bill.service ? `<div class="sum-row"><span>Service charge</span><span>${money(bill.service)}</span></div>` : ''}
        ${s.settings.taxRate ? `<div class="sum-row"><span>GST (${s.settings.taxRate}%)</span><span>${money(bill.tax)}</span></div>` : '<div class="sum-row small"><span>GST</span><span>Included in prices</span></div>'}
        ${bill.tip ? `<div class="sum-row"><span>Tip (${sess.tipPct}%) 💛</span><span>${money(bill.tip)}</span></div>` : ''}
        ${bill.roundOff ? `<div class="sum-row tiny"><span>Round off</span><span>${money(bill.roundOff)}</span></div>` : ''}
        <div class="sum-row total"><span>Total</span><span>${money(bill.total)}</span></div>
        ${bill.paid ? `<div class="sum-row" style="color:var(--green);font-weight:700"><span>Paid</span><span>${money(bill.paid)}</span></div><div class="sum-row" style="font-weight:800"><span>Still due</span><span>${money(bill.due)}</span></div>` : ''}
      </div>

      <h3 class="fv-h">Tip the team <i>it makes their day</i></h3>
      <div class="seg" id="tip-seg">${[0, 5, 10, 15].map((p) => `<button class="${(sess.tipPct || 0) === p ? 'active' : ''}" data-tip="${p}" ${locked ? 'disabled' : ''}>${p ? p + '%' : 'No tip'}</button>`).join('')}</div>

      <h3 class="fv-h">Split the bill <i>stay friends</i></h3>
      <div class="seg">${[
        ['full', 'One bill'],
        ['equal', 'Equally'],
        ['items', 'By person'],
      ]
        .map(([k, l]) => `<button class="${mode === k ? 'active' : ''}" data-split="${k}" ${locked ? 'disabled' : ''}>${l}</button>`)
        .join('')}</div>
      ${mode === 'equal' ? `<div class="row gap" style="justify-content:center;margin-top:10px"><span class="small muted">People</span><div class="stepper light"><button data-n="-1" ${locked ? 'disabled' : ''} aria-label="Fewer">${icon('minus', 15)}</button><span>${sess.split.n}</span><button data-n="1" ${locked ? 'disabled' : ''} aria-label="More">${icon('plus', 15)}</button></div></div>` : ''}
      ${locked ? '<p class="tiny muted" style="margin-top:6px">🔒 Tip & split are locked once someone has paid.</p>' : ''}

      <div style="margin-top:14px">${shares
        .map(
          (sh) => `<div class="share ${sh.payment ? 'paid' : ''}">
            <div class="grow"><b>${esc(sh.label)}</b>${sh.items ? `<div class="tiny muted">${sh.items.map((l) => `${l.qty}× ${esc(l.name)}`).join(', ')}</div>` : ''}</div>
            <b>${money(sh.amount)}</b>
            ${sh.payment ? `<span class="badge green">✓ ${esc(sh.payment.method.toUpperCase())}</span>` : sh.cashPending ? '<span class="badge blue">💵 Waiter coming</span>' : `<button class="btn primary sm" data-pay="${esc(sh.key)}" data-amt="${sh.amount}" data-label="${esc(sh.label)}">Pay</button>`}
          </div>`,
        )
        .join('')}</div>
      <button class="btn ghost block" data-act="ask-bill" style="margin-top:6px">🧾 Prefer the waiter? Ask for the bill</button>
      <p class="tiny muted center">Demo payments — no real money moves. Connect Razorpay / Paytm / Stripe to go live.</p>`;
  }

  function openPay(key, amount, label) {
    const sheet = openSheet({
      html: `<div class="sheet-head"><h2>Pay ${money(amount)}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
        <p class="muted small">${esc(label)} · ${esc(ctx(store.state).table.name)}</p>
        <div class="pay-methods">
          <button class="pay-method" data-m="upi"><span class="e">📲</span>UPI</button>
          <button class="pay-method" data-m="card"><span class="e">💳</span>Card</button>
          <button class="pay-method" data-m="cash"><span class="e">💵</span>Cash</button>
        </div>
        <p class="tiny muted" style="margin-top:12px">${icon('lock', 12)} In a live setup card & UPI details go straight to the payment provider — never through the cafe.</p>`,
    });
    sheet.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const method = b.dataset.m;
      const c = ctx(store.state);
      if (c.screen !== 'main') return sheet.close();
      if (method === 'cash') {
        await A.payShare(c.session.id, key, 'cash', c.mine.name);
        sheet.close();
        toast('💵 Your waiter is on the way to collect cash', 'info', 3200);
        return;
      }
      sheet.set(`<div class="processing"><div class="spinner"></div><h3>Processing ${method === 'upi' ? 'UPI' : 'card'} payment…</h3><p class="muted small">Demo mode</p></div>`);
      await new Promise((r) => setTimeout(r, 1400));
      const res = await A.payShare(c.session.id, key, method, c.mine.name);
      if (res?.ok) {
        sheet.set(`<div class="processing"><div class="success-check">${icon('check', 44)}</div><h2>${money(amount)} paid</h2><p class="muted">Thank you, ${esc(c.mine.name)}!</p><button class="btn block" data-close>Done</button></div>`);
        confetti(70);
        beep();
      } else {
        sheet.close();
        toast('This share was already paid', 'info');
      }
    });
  }

  // ── play tab ────────────────────────────────────────
  function buildPlay(body, s, c) {
    const bill = A.computeBill(s, c.session);
    const pts = Math.floor(bill.total / (s.settings.rupeesPerPoint || 10));
    body.innerHTML = `
      <div class="wifi-card"><span class="waves">${icon('wifi', 110)}</span>
        <div class="small" style="opacity:.75">Free Wi-Fi · unlocked for ${esc(c.table.name)}</div>
        <h3 style="margin:6px 0 10px">${esc(s.settings.wifi.ssid)}</h3>
        <div class="row gap"><span class="pw">${esc(s.settings.wifi.password)}</span><button class="btn sm gold" data-act="copy-wifi">${icon('copy', 14)} Copy</button></div>
      </div>
      <div class="points-card" style="margin-top:12px">
        <div class="row between"><div><div class="small" style="font-weight:700">Adda Points</div><div class="big-num">+${pts}</div><div class="small">on this visit so far</div></div><span style="font-size:3rem">🎁</span></div>
        <div class="punch">${Array.from({ length: 6 }, (_, i) => `<span class="${i < Math.min(6, Math.ceil(pts / 10)) ? 'on' : ''}" style="animation-delay:${i * 80}ms">${i < Math.min(6, Math.ceil(pts / 10)) ? '☕' : ''}</span>`).join('')}</div>
        <form id="pts-check" class="row gap" style="margin-top:12px"><input class="input grow" name="phone" inputmode="tel" placeholder="Check balance: mobile no." maxlength="14"><button class="btn dark sm" type="submit">Check</button></form>
        <div class="tiny" id="pts-out" style="margin-top:6px">Try 9800000000 for a demo member.</div>
      </div>
      <h3 class="fv-h">Star Wall <i>famous faces at our tables</i></h3>
      <div class="star-row-scroll">${starWallHtml(s)}</div>
      <h3 class="fv-h">Play while you wait <i>loser buys the cha</i></h3>
      <div class="seg game-tabs">${[['memory', '🧠 Memory'], ['ttt', '☕ Tic-tac'], ['quiz', '❓ Quiz']].map(([k, l]) => `<button class="${ui.game === k ? 'active' : ''}" data-game="${k}">${l}</button>`).join('')}</div>
      <div class="card" id="game"></div>
      <div class="card board" id="quiz-board" style="margin-top:10px"></div>
      <h3 class="fv-h">The vibe <i>feels like home</i></h3>
      <div class="vibe-grid">${vibeCards(s, { showAsk: s.settings.showUnconfirmed })}</div>`;
    mountGame(body);
    renderBoard(s, c);
    // the upcoming star is the guest: straight to the front camera
    body.querySelector('[data-upcoming]').addEventListener('click', () => {
      sessionStorage.setItem('bk-star-done', '1');
      openSelfieCamera(store.state, { defaultName: c.mine?.name || '' });
    });
    body.querySelector('#pts-check').addEventListener('submit', (e) => {
      e.preventDefault();
      const key = String(new FormData(e.target).get('phone')).replace(/\D/g, '').slice(-10);
      const m = store.state.members[key];
      body.querySelector('#pts-out').innerHTML = m ? `Hi ${esc(m.name)} — you have <b>${m.points}</b> points${m.points >= 100 ? ' · a free cha is waiting! ☕' : ''}` : 'No points yet on that number — collect them after paying.';
    });
  }

  // Table quiz leaderboard — everyone at the table competes.
  function renderBoard(s, c) {
    const el = app.querySelector('#quiz-board');
    if (!el) return;
    const rows = Object.entries(s.sessions[c.session.id]?.scores || {}).sort((a, b) => b[1] - a[1]);
    const medals = ['🥇', '🥈', '🥉'];
    el.innerHTML = `<div class="row between"><b>🏆 ${esc(c.table.name)} quiz leaderboard</b><span class="tiny muted">best of 5</span></div>
      ${
        rows.length
          ? `<div class="board-rows">${rows.map(([n, sc], i) => `<div class="board-row" style="--i:${i}"><span class="medal">${medals[i] || '•'}</span><span class="av">${esc(n[0] || '?')}</span><span class="grow">${esc(n)}${n === c.mine.name ? ' <span class="tiny muted">(you)</span>' : ''}</span><b>${sc}</b></div>`).join('')}</div>`
          : '<p class="small muted" style="margin:6px 0 0">Play the ❓ Quiz — friends at your table can beat your score!</p>'
      }`;
  }

  function mountGame(body) {
    const el = body.querySelector('#game');
    const fresh = el.cloneNode(false);
    el.replaceWith(fresh);
    const onFinish = (score) => {
      const c = ctx(store.state);
      if (c.screen === 'main') A.postScore(c.session.id, c.mine.name, score);
    };
    ({ memory: mountMemory, ttt: mountTicTacToe, quiz: mountQuiz })[ui.game](fresh, { onFinish });
  }

  // ── sheets: bell & code ─────────────────────────────
  function openBell() {
    const c = ctx(store.state);
    if (c.screen !== 'main') return;
    const sheet = openSheet({
      html: `<div class="sheet-head"><h2>Need something?</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <div class="pay-methods" style="grid-template-columns:repeat(2,1fr)">
        <button class="pay-method" data-call="waiter"><span class="e">🙋</span>Call waiter</button>
        <button class="pay-method" data-call="water"><span class="e">💧</span>Water please</button>
        <button class="pay-method" data-call="cutlery"><span class="e">🍴</span>Cutlery / napkins</button>
        <button class="pay-method" data-call="bill"><span class="e">🧾</span>Bring the bill</button>
      </div>`,
    });
    sheet.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-call]');
      if (!b) return;
      await A.callWaiter(c.session.id, b.dataset.call);
      sheet.close();
      toast(`${A.CALL_LABEL[b.dataset.call].emoji} Your waiter has been notified`, 'ok');
    });
  }

  function openCode() {
    const c = ctx(store.state);
    if (c.screen !== 'main') return;
    const text = `Join me at ${c.table.name}, Cafe Boithok-Khana! Scan the table QR and enter code ${c.session.code}`;
    const sheet = openSheet({
      side: 'center',
      html: `<div class="center"><div style="font-size:2.4rem">🔐</div><h2>Your table code</h2>
        <div class="big-code" style="margin:12px 0">${esc(c.session.code)}</div>
        <p class="muted small">Friends at your table scan the QR and enter this code to order with you. It expires automatically when the bill is paid.</p>
        <div class="row gap" style="justify-content:center"><button class="btn primary" id="share-code">${icon('share', 16)} Share</button><button class="btn" data-close>Close</button></div></div>`,
    });
    sheet.el.querySelector('#share-code').addEventListener('click', async () => {
      try {
        if (navigator.share) await navigator.share({ text });
        else {
          await navigator.clipboard.writeText(text);
          toast('Copied — paste it to your friends', 'ok');
        }
      } catch {
        /* share cancelled */
      }
    });
  }

  // ── review ──────────────────────────────────────────
  function reviewForm() {
    return `<h3>How was your adda today?</h3>
      <div class="stars" id="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" aria-label="${n} stars">⭐</button>`).join('')}</div>
      <textarea class="input" id="rv-text" style="margin-top:12px" maxlength="400" placeholder="Tell the owners what you loved…"></textarea>
      <button class="btn primary block" id="rv-send" style="margin-top:10px" disabled>Send review</button>`;
  }
  function reviewThanks() {
    return `<div class="center card" style="background:var(--gold-soft)"><div style="font-size:2rem">💛</div><b>Thanks for the review!</b><p class="small muted" style="margin:4px 0 0">It goes straight to the owners.</p></div>`;
  }
  function bindReview(s, c) {
    const box = app.querySelector('#review-box');
    let rating = 0;
    box.addEventListener('click', async (e) => {
      const st = e.target.closest('[data-star]');
      if (st) {
        rating = +st.dataset.star;
        box.querySelectorAll('[data-star]').forEach((b) => b.classList.toggle('on', +b.dataset.star <= rating));
        box.querySelector('#rv-send').disabled = false;
      }
      if (e.target.closest('#rv-send') && rating) {
        await A.submitReview({ rating, comment: box.querySelector('#rv-text').value, name: sessionStorage.getItem('bk-name') || 'Guest', tableId });
        sessionStorage.setItem('bk-reviewed-' + c.session.id, '1');
        box.innerHTML = reviewThanks();
        if (rating >= 4) confetti(50);
      }
    });
  }

  // ── events ──────────────────────────────────────────
  app.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      ui.tab = tab.dataset.tab;
      const s = store.state;
      buildTab(s, ctx(s));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const go = e.target.closest('[data-go]');
    if (go) {
      ui.tab = go.dataset.go;
      buildTab(store.state, ctx(store.state));
      return;
    }
    const game = e.target.closest('[data-game]');
    if (game) {
      ui.game = game.dataset.game;
      app.querySelectorAll('[data-game]').forEach((b) => b.classList.toggle('active', b === game));
      mountGame(app.querySelector('#g-body'));
      return;
    }
    const tip = e.target.closest('[data-tip]');
    if (tip) return A.setTip(ctx(store.state).session.id, +tip.dataset.tip);
    const split = e.target.closest('[data-split]');
    if (split) {
      const sess = ctx(store.state).session;
      return A.setSplit(sess.id, split.dataset.split, split.dataset.split === 'equal' ? Math.max(2, sess.guests.length) : sess.split?.n);
    }
    const n = e.target.closest('[data-n]');
    if (n) {
      const sess = ctx(store.state).session;
      return A.setSplit(sess.id, 'equal', (sess.split?.n || 2) + +n.dataset.n);
    }
    const pay = e.target.closest('[data-pay]');
    if (pay) return openPay(pay.dataset.pay, +pay.dataset.amt, pay.dataset.label);

    if (spot.swiped && Date.now() - spot.swiped < 350) return;
    const pick = e.target.closest('[data-spot]');
    if (pick) {
      spot.next = Date.now() + 12000;
      return moveSpot(spot.ids.indexOf(pick.dataset.spot));
    }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'inc' || act === 'dec') {
      e.stopPropagation();
      if (act === 'inc') {
        const rect = el.getBoundingClientRect(); // measure before the list re-draws
        const m = store.state.menu.find((x) => x.id === el.dataset.id);
        // Customisable dishes open the options sheet; "+" repeats the last choice.
        if (m?.options?.length && !repeatLast(m.id)) return openDetail(m.id, true);
        if (!m?.options?.length) addToCart(el.dataset.id);
        refreshMenuControls();
        flyTo({ getBoundingClientRect: () => rect }, document.querySelector('.cartbar'), m?.emoji || '☕', artBare(m, 40));
      } else {
        decFromCart(el.dataset.id);
        refreshMenuControls();
      }
      return;
    }
    if (act === 'detail') {
      if (e.target.closest('[data-stop]')) return;
      const canOrder = ctx(store.state).screen === 'main';
      return openDetail(el.dataset.id, canOrder);
    }
    if (act === 'music') {
      isMusicOn() ? stopMusic() : startMusic(store.state.settings.bgMusic);
      syncMusicBtn();
      toast(isMusicOn() ? '🎵 Soft music on' : '🔇 Music off', 'info', 1400);
      return;
    }
    if (act === 'cart') return openCart();
    if (act === 'bell') return openBell();
    if (act === 'code') return openCode();
    if (act === 'peek') return openPeek();
    if (act === 'cancel-req') return A.cancelRequest(el.dataset.id);
    if (act === 'ask-bill') {
      await A.callWaiter(ctx(store.state).session.id, 'bill');
      return toast('🧾 Your waiter will bring the bill', 'ok');
    }
    if (act === 'copy-wifi') {
      try {
        await navigator.clipboard.writeText(store.state.settings.wifi.password);
        toast('Wi-Fi password copied', 'ok');
      } catch {
        toast('Copy not allowed — long-press the password', 'info');
      }
      return;
    }
    if (act === 'new-visit') {
      sessionStorage.removeItem('bk-last-session');
      cart = [];
      saveCart();
      ui.screen = null;
      ui.tab = 'menu';
      update(store.state);
    }
  });

  // ── Hidden surprise: a little star drifts across the screen while the guest
  // waits. Tapping it sets off a spotlight "you're today's star" moment and
  // opens the selfie camera. Nothing on screen announces it beforehand.
  let starTimer = null;
  function scheduleStar(delay = 25000 + Math.random() * 20000) {
    clearTimeout(starTimer);
    starTimer = setTimeout(floatStar, delay);
  }
  function floatStar() {
    const c = ctx(store.state);
    const busy = document.querySelector('.sheet-wrap.open, .intro, .surprise');
    if (c.screen !== 'main' || busy || sessionStorage.getItem('bk-star-done')) return scheduleStar(busy ? 8000 : undefined);
    const star = document.createElement('button');
    star.className = 'surprise-star';
    star.setAttribute('aria-label', 'A shooting star');
    star.style.top = 18 + Math.random() * 50 + '%';
    star.innerHTML = '<span>⭐</span>';
    star.addEventListener('click', () => {
      star.remove();
      surprise();
    });
    document.body.appendChild(star);
    setTimeout(() => star.remove(), 9000);
    scheduleStar();
  }
  function surprise() {
    const s = store.state;
    const c = ctx(s);
    const el = document.createElement('div');
    el.className = 'surprise';
    el.innerHTML = `<div class="sp-light"></div><div class="sp-light b"></div>
      <div class="sp-stage"><div class="sp-line l1">Psst… 🤫</div><div class="sp-line l2">Wait for it…</div>
        <div class="sp-big">🌟 SURPRISE! 🌟</div>
        <div class="sp-sub">You’re today’s star at Boithok-Khana!</div>
        <div class="sp-actions"><button class="btn gold lg" data-smile>📸 Smile!</button><button class="btn ghost" data-later style="color:#fff">Maybe later</button></div>
      </div>`;
    document.body.appendChild(el);
    beep();
    setTimeout(() => confetti(120), 2300);
    const close = () => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 400);
    };
    el.querySelector('[data-later]').addEventListener('click', close);
    el.querySelector('[data-smile]').addEventListener('click', () => {
      close();
      sessionStorage.setItem('bk-star-done', '1');
      openSelfieCamera(s, { defaultName: c.mine?.name || sessionStorage.getItem('bk-name') || '' });
    });
  }
  scheduleStar(20000);

  function syncMusicBtn() {
    app.querySelector('.music-btn')?.classList.toggle('playing', isMusicOn());
  }
  // After a reload the intro is skipped, so resume music on the first tap.
  const resumeMusic = () => {
    if (!isMusicOn() && musicPref() && sessionStorage.getItem('bk-intro-seen')) {
      startMusic(store.state.settings.bgMusic);
      syncMusicBtn();
    }
  };
  document.addEventListener('pointerdown', resumeMusic, { once: true });

  // ── welcome intro overlay ───────────────────────────
  function showIntro(s) {
    const key = 'bk-intro-seen';
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    const set = s.settings;
    const hosts = (set.hosts || []).map((h) => `<div>${hostAvatar(h, 230)}<span class="host-tag">${esc(h.name)}</span></div>`).join('');
    const sparkles = Array.from({ length: 14 }, () => `<span class="sparkle" style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${(Math.random() * 2.4).toFixed(2)}s"></span>`).join('');
    const intro = document.createElement('div');
    intro.className = 'intro';
    intro.setAttribute('role', 'dialog');
    intro.setAttribute('aria-label', 'Welcome');
    intro.innerHTML = `<div class="pattern"></div>
      <svg class="alpona" viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width=".6">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="100" cy="55" rx="14" ry="45" transform="rotate(${i * 30} 100 100)"/>`).join('')}<circle cx="100" cy="100" r="20"/><circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="70" stroke-dasharray="2 4"/></g></svg>
      ${sparkles}
      <div class="intro-doors">
        <div class="door left"><span class="door-panel"></span><span class="door-panel"></span><span class="door-knob"></span></div>
        <div class="door right"><span class="door-panel"></span><span class="door-panel"></span><span class="door-knob"></span></div>
        <div class="door-center">
          ${wordmark(s)}
          <p class="door-sub">${esc(set.tagline)} · স্বাগতম</p>
          <button class="door-btn" data-open aria-label="Tap to open the doors of Boithok-Khana">
            <span class="ring r1"></span><span class="ring r2"></span>
            <span class="door-hand">👆</span><span>Tap to open</span>
          </button>
          <p class="door-hint">Turn your sound on for a little adda music 🎵</p>
        </div>
      </div>
      <button class="btn sm intro-skip" data-enter>Skip</button>
      <div class="intro-inner">
        <div class="intro-hosts">${hosts}</div>
        <div class="bubble"><span class="typed"></span></div>
        <div class="brand-big">${wordmark(s)}</div>
        <div class="tagline">${esc(set.tagline)}</div>
        <div class="intro-street">${skyline()}${kolkataStrip()}</div>
        <div class="intro-actions">
          <button class="btn gold lg" data-enter>${icon('sparkles', 18)} Enter Boithok-Khana</button>
          ${set.greetingAudio ? `<button class="btn lg" data-voice style="background:rgb(255 255 255 / .12);color:#fff;border-color:rgb(255 255 255 / .3)">🔊 Hear the owners</button>` : ''}
          ${set.welcomeVideo ? `<button class="btn lg" data-video style="background:rgb(255 255 255 / .12);color:#fff;border-color:rgb(255 255 255 / .3)">▶ Cafe vibe</button>` : ''}
        </div>
      </div>`;
    document.body.appendChild(intro);
    const typed = intro.querySelector('.typed');
    const text = set.greeting || '';
    let i = 0;
    let startTyping = null;
    const open = () => {
      if (intro.classList.contains('opened')) return;
      intro.classList.add('opened');
      if (musicPref()) startMusic(set.bgMusic);
      syncMusicBtn();
      confetti(60);
      startTyping = setTimeout(function tick() {
        if (!intro.isConnected) return;
        typed.textContent = text.slice(0, ++i);
        if (i < text.length) setTimeout(tick, 32);
      }, 1500);
      setTimeout(() => intro.querySelector('.intro-doors')?.remove(), 1600);
    };
    intro.addEventListener('click', (e) => {
      if (e.target.closest('[data-open]') || (!intro.classList.contains('opened') && e.target.closest('.intro-doors'))) return open();
      if (e.target.closest('[data-voice]')) return playMedia('audio', set.greetingAudio);
      if (e.target.closest('[data-video]')) return playMedia('video', set.welcomeVideo);
      if (!e.target.closest('[data-enter]')) return;
      if (musicPref()) startMusic(set.bgMusic);
      syncMusicBtn();
      clearTimeout(startTyping);
      intro.classList.add('leave');
      setTimeout(() => {
        intro.remove();
        if (app.isConnected) askCameraEarly();
      }, 800);
    });
  }

  return {
    update,
    tick() {
      tickPrep();
      tickSpot();
    },
    unmount() {
      clearTimeout(starTimer);
      document.querySelectorAll('.surprise-star, .surprise').forEach((x) => x.remove());
      stopMusic(false);
      document.removeEventListener('pointerdown', resumeMusic);
      document.body.classList.remove('is-guest');
      document.querySelectorAll('.intro').forEach((x) => x.remove());
    },
  };
}

function gateShell(s, inner, browse = false) {
  const picks = s.menu.filter((m) => m.popular && m.available && m.cat !== 'combos').filter((m, i, a) => a.findIndex((x) => x.cat === m.cat) === i);
  return `<div class="gate">
    <div class="gate-hero">${ghostWord('ADDA', 'gate-word')}${driftHtml([['bean', 7, 20, 26], ['tealeaf', 86, 14, 32], ['ice', 88, 46, 26], ['lemon', 5, 50, 28], ['choc', 76, 64, 20]])}<div style="margin-top:6px">${wordmark(s)}</div>
      <div style="font-family:var(--display);font-style:italic;color:var(--gold)">${esc(s.settings.tagline)}</div>${skyline()}${kolkataStrip()}</div>
    <div class="gate-card">${inner}</div>
    ${
      browse
        ? `<h3 class="fv-h">On the table today <i>tap to look inside</i></h3>
    <div class="fv-row">${picks
      .map(
        (m, i) => `<div class="fv-card" data-act="detail" data-id="${m.id}" style="${lookStyle(m)};--i:${i}"><div class="fv-top"><span class="fv-veg"><span class="veg-dot ${m.veg ? '' : 'non'}"></span></span></div>${artSvg(m)}<div class="fv-body"><div class="fv-name">${esc(m.name)}</div><div class="fv-foot"><span class="fv-price">${money(m.price)}</span></div></div></div>`,
      )
      .join('')}</div>`
        : ''
    }
    <p class="center tiny muted" style="padding:0 16px 24px">${esc(s.settings.address)}</p>
  </div>`;
}

function mergeLines(lines) {
  const map = new Map();
  for (const l of lines) {
    const key = l.name + (l.addons || []).map((a) => a.name).join('+');
    const label = l.name + ((l.addons || []).length ? ` + ${l.addons.map((a) => a.name).join(', ')}` : '');
    const cur = map.get(key) || { name: label, qty: 0, amount: 0 };
    cur.qty += l.qty;
    cur.amount += A.lineTotal(l);
    map.set(key, cur);
  }
  return [...map.values()];
}

function load(key, fallback) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
