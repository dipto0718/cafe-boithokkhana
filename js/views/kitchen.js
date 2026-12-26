// Kitchen display: cook login (name + PIN), tickets in New → Cooking → Ready
// with colour-coded timers, all-day counts, a ding for every new ticket, and a
// recipe card for every dish on a running order plus a combined prep list.
import { store, update as save } from '../store.js';
import * as A from '../actions.js';
import { esc, icon, fmtElapsed, clockTime } from '../utils.js';
import { beep, wordmark, toast, openSheet } from '../ui.js';
import { recipeOf, lineUsage, methodFor } from '../inventory.js';
import { seedCooks, currentCook, checkPin, rememberCook, forgetCook } from '../staff.js';

export function mountKitchen(root) {
  document.body.classList.add('is-kitchen');
  let sound = localStorage.getItem('bk-sound-kitchen') !== 'off';
  let lastNew = null;
  let mode = null; // 'login' | 'board'
  const struck = new Set(JSON.parse(sessionStorage.getItem('bk-struck') || '[]'));

  // Older saved data has no cooks yet — add the two demo cooks once.
  if (!store.state.cooks) save((d) => (d.cooks = d.cooks || seedCooks()));

  // ── Login ───────────────────────────────────────────
  let picked = null;
  let pin = '';
  let fails = 0;
  let lockedUntil = 0;

  function renderLogin(s) {
    mode = 'login';
    const cooks = s.cooks || [];
    // Only one cook? Skip the "who's cooking" step and go straight to the PIN.
    if (!picked && cooks.length === 1) picked = cooks[0];
    root.innerHTML = `<div class="kds-login">
      <div class="kl-card">
        ${wordmark(s, { tone: 'gold' })}
        <h1>Kitchen login</h1>
        <p class="kl-sub">${picked ? `Hi ${esc(picked.name)} — enter your 4-digit PIN` : 'Who’s cooking today?'}</p>
        ${
          picked
            ? `<div class="kl-dots">${[0, 1, 2, 3].map((i) => `<span class="${i < pin.length ? 'on' : ''}"></span>`).join('')}</div>
               <div class="kl-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'].map((k) => `<button data-key="${k}" aria-label="${k === 'back' ? 'Delete' : k === 'ok' ? 'Log in' : k}">${k === 'back' ? '⌫' : k === 'ok' ? '✓' : k}</button>`).join('')}</div>
               <p class="kl-msg" id="kl-msg"></p>
               ${cooks.length > 1 ? `<button class="btn ghost sm" style="color:#b9a99c" data-key="switch">← Not ${esc(picked.name)}?</button>` : ''}`
            : `<div class="kl-cooks">${
                cooks.map((c) => `<button class="kl-cook" data-cook="${c.id}"><span class="kl-av">${esc(c.emoji || '👨‍🍳')}</span><b>${esc(c.name)}</b></button>`).join('') ||
                '<p class="kl-sub">No cooks yet — add them in Manager → Kitchen staff.</p>'
              }</div>`
        }
      </div>
    </div>`;
  }

  function pressKey(k) {
    const msg = root.querySelector('#kl-msg');
    if (k === 'switch') {
      picked = null;
      pin = '';
      return renderLogin(store.state);
    }
    if (Date.now() < lockedUntil) {
      msg.textContent = `Too many tries — wait ${Math.ceil((lockedUntil - Date.now()) / 1000)} s`;
      return;
    }
    if (k === 'back') pin = pin.slice(0, -1);
    else if (k === 'ok' || pin.length === 4) {
      /* checked below */
    } else if (/^\d$/.test(k)) pin += k;
    root.querySelectorAll('.kl-dots span').forEach((d, i) => d.classList.toggle('on', i < pin.length));
    if (pin.length === 4 || k === 'ok') {
      if (checkPin(picked, pin)) {
        rememberCook(picked);
        toast(`👨‍🍳 Welcome, ${esc(picked.name)}!`, 'gold', 2200);
        picked = null;
        pin = '';
        fails = 0;
        return update(store.state);
      }
      fails++;
      pin = '';
      if (fails >= 5) {
        lockedUntil = Date.now() + 30000;
        fails = 0;
      }
      const card = root.querySelector('.kl-card');
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
      root.querySelectorAll('.kl-dots span').forEach((d) => d.classList.remove('on'));
      msg.textContent = Date.now() < lockedUntil ? 'Too many wrong PINs — locked for 30 seconds' : 'Wrong PIN, try again';
    }
  }

  // ── Board ───────────────────────────────────────────
  function renderBoard(s, cook) {
    mode = 'board';
    root.innerHTML = `<header class="kds-top">
        <a href="#/" style="display:flex;align-items:center;gap:8px;text-decoration:none;color:inherit">${wordmark(s, { small: true, tone: 'gold' })}</a>
        <b class="hide-sm" style="letter-spacing:.14em;text-transform:uppercase;font-size:.8rem;color:#b9a99c">Kitchen display</b>
        <span class="grow"></span>
        <span id="k-counts" class="small"></span>
        <button class="btn sm gold" data-act="prep">📖 Recipes & prep list</button>
        <span class="clock" style="font-weight:800;font-variant-numeric:tabular-nums"></span>
        <button class="icon-btn" data-act="sound" id="k-sound" aria-label="Toggle sound"></button>
        <span class="k-cook">${esc(cook.emoji || '👨‍🍳')} ${esc(cook.name)}</span>
        <button class="btn sm ghost" style="color:#fff" data-act="logout">Log out</button>
      </header>
      <div class="alldaybar" id="k-allday"></div>
      <div class="kds">
        <section class="kds-col"><h2><span>🆕 New</span><span id="c-sent"></span></h2><div id="k-sent"></div></section>
        <section class="kds-col"><h2><span>🔥 Cooking</span><span id="c-cooking"></span></h2><div id="k-cooking"></div></section>
        <section class="kds-col"><h2><span>✅ Ready for pickup</span><span id="c-ready"></span></h2><div id="k-ready"></div></section>
      </div>`;
    soundBtn();
  }

  const soundBtn = () => {
    const b = root.querySelector('#k-sound');
    if (b) b.innerHTML = icon(sound ? 'volume' : 'mute', 18);
  };
  const target = (s, o) => Math.max(...o.items.map((l) => s.menu.find((m) => m.id === l.menuId)?.prep || 8)) * 60e3;
  const since = (o) => (o.status === 'sent' ? o.sentAt : o.status === 'cooking' ? o.sentAt : o.readyAt) || o.placedAt;

  function ticket(s, o) {
    const tname = A.tableById(s, o.tableId)?.name || o.tableId;
    const action =
      o.status === 'sent'
        ? `<button class="btn gold" data-act="start" data-id="${o.id}">${icon('flame', 16)} Start</button>`
        : o.status === 'cooking'
          ? `<button class="btn green" data-act="ready" data-id="${o.id}">${icon('check', 16)} Ready</button><button class="btn ghost sm" style="color:#b9a99c;flex:none" data-act="back" data-id="${o.id}">Undo</button>`
          : `<button class="btn ghost sm" style="color:#b9a99c" data-act="recall" data-id="${o.id}">↩ Recall</button>`;
    const who = o.status === 'cooking' && o.startedBy ? `<div class="t-who">👨‍🍳 ${esc(o.startedBy)}</div>` : o.status === 'ready' && o.readyBy ? `<div class="t-who">✅ ${esc(o.readyBy)}</div>` : '';
    return `<article class="ticket" data-ticket="${o.id}" data-start="${since(o)}" data-target="${target(s, o)}" data-status="${o.status}">
      <div class="ticket-head"><span>#${o.no} · ${esc(tname)}${o.by === 'waiter' ? ' · 🙋' : ''}</span><span class="timer">${fmtElapsed(Date.now() - since(o))}</span></div>
      ${who}
      <ul>${o.items
        .map((l, i) => {
          const k = `${o.id}:${i}`;
          return `<li class="${struck.has(k) ? 'struck' : ''}"><span class="t-line" data-strike="${k}"><span class="qty">${l.qty}×</span>${esc(l.name)}${l.addons?.length ? ` <span class="small" style="color:var(--gold)">+ ${l.addons.map((a) => esc(a.name)).join(', ')}</span>` : ''}${l.note ? `<span class="note">⚠ ${esc(l.note)}</span>` : ''}</span>
            ${o.status !== 'ready' ? `<button class="recipe-btn" data-recipe="${o.id}:${i}" aria-label="Recipe for ${esc(l.name)}">📖</button>` : ''}</li>`;
        })
        .join('')}</ul>
      <div class="t-actions">${action}</div>
    </article>`;
  }

  function update(s) {
    const cook = currentCook(s);
    if (!cook) {
      if (mode !== 'login') renderLogin(s);
      return;
    }
    if (mode !== 'board') renderBoard(s, cook);
    const by = (st) => s.orders.filter((o) => o.status === st).sort((a, b) => (a.sentAt || a.placedAt) - (b.sentAt || b.placedAt));
    const cols = { sent: by('sent'), cooking: by('cooking'), ready: by('ready') };
    for (const [k, list] of Object.entries(cols)) {
      root.querySelector('#k-' + k).innerHTML = list.length ? list.map((o) => ticket(s, o)).join('') : `<div class="kds-empty">${k === 'sent' ? 'No new tickets 🎉' : k === 'cooking' ? 'Nothing on the stove' : 'Nothing waiting'}</div>`;
      root.querySelector('#c-' + k).textContent = list.length;
    }
    const allday = new Map();
    for (const o of [...cols.sent, ...cols.cooking]) for (const l of o.items) allday.set(l.name, (allday.get(l.name) || 0) + l.qty);
    root.querySelector('#k-allday').innerHTML = allday.size
      ? `<span class="allday" style="background:transparent;border:0;color:#b9a99c">ALL DAY</span>` + [...allday].sort((a, b) => b[1] - a[1]).map(([n, q]) => `<span class="allday"><b>${q}</b>${esc(n)}</span>`).join('')
      : `<span class="allday" style="background:transparent;border:0;color:#6f625a">All-day counts appear here</span>`;
    const placed = s.orders.filter((o) => o.status === 'placed').length;
    root.querySelector('#k-counts').innerHTML = placed ? `<span class="badge gold">${placed} waiting for waiter</span>` : '';

    if (lastNew !== null && cols.sent.length > lastNew) {
      if (sound) beep();
      toast('🆕 New ticket in the kitchen', 'gold', 1800);
    }
    lastNew = cols.sent.length;
    if (prepSheet && !prepSheet.closed) prepSheet.set(prepHtml(s));
    tick();
  }

  function tick() {
    const c = root.querySelector('.clock');
    if (c) c.textContent = clockTime();
    root.querySelectorAll('[data-ticket]').forEach((t) => {
      const el = Date.now() - +t.dataset.start;
      t.querySelector('.timer').textContent = fmtElapsed(el);
      if (t.dataset.status === 'ready') return;
      const tgt = +t.dataset.target;
      t.classList.toggle('warn', el > tgt * 0.75 && el <= tgt);
      t.classList.toggle('late', el > tgt);
    });
  }

  // ── Recipes ─────────────────────────────────────────
  const invItem = (s, id) => s.inventory?.items.find((i) => i.id === id) || { name: id, unit: '', stock: Infinity };
  const fmt = (q, unit) => `${Math.round(q * 10) / 10} ${unit}`;

  function ingredientRows(s, usage, showStock = false) {
    const rows = Object.entries(usage).sort((a, b) => invItem(s, a[0]).name.localeCompare(invItem(s, b[0]).name));
    if (!rows.length) return '<p class="k-dim">No recipe set — add one in Manager → Menu.</p>';
    return `<ul class="rc-ing">${rows
      .map(([id, q]) => {
        const it = invItem(s, id);
        const short = showStock && it.stock < q;
        return `<li class="${short ? 'short' : ''}"><span>${esc(it.name)}</span><b>${fmt(q, it.unit)}</b>${showStock ? `<span class="k-dim">${short ? '⚠ only ' : 'stock '}${fmt(it.stock, it.unit)}</span>` : ''}</li>`;
      })
      .join('')}</ul>`;
  }

  function openRecipe(orderId, idx) {
    const s = store.state;
    const o = s.orders.find((x) => x.id === orderId);
    const l = o?.items[idx];
    const m = l && s.menu.find((x) => x.id === l.menuId);
    if (!m) return;
    const per = recipeOf(m);
    openSheet({
      side: 'center',
      cls: 'k-sheet',
      html: `<div class="sheet-head"><div><span class="k-dim">Order #${o.no} · ${esc(A.tableById(s, o.tableId)?.name || '')}</span><h2>${esc(m.emoji)} ${esc(l.name)} <span class="rc-qty">× ${l.qty}</span></h2></div><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
        ${l.addons?.length ? `<div class="rc-chips">${l.addons.map((a) => `<span class="badge gold">${esc(a.name)}</span>`).join('')}</div>` : ''}
        ${l.note ? `<p class="rc-note">⚠ Guest note: “${esc(l.note)}”</p>` : ''}
        ${m.allergens?.length ? `<p class="rc-allergy">Allergens: ${m.allergens.map(esc).join(', ')}</p>` : ''}
        <h3>Ingredients for this ticket ${l.qty > 1 || l.addons?.length ? `<span class="k-dim">(× ${l.qty}${l.addons?.length ? ', with add-ons' : ''})</span>` : ''}</h3>
        ${ingredientRows(s, lineUsage(s, l))}
        ${l.qty > 1 ? `<details class="rc-per"><summary>Per portion</summary>${ingredientRows(s, per)}</details>` : ''}
        <h3>Method <span class="k-dim">· target ${m.prep} min</span></h3>
        <ol class="rc-steps">${methodFor(m).map((st) => `<li>${esc(st)}</li>`).join('')}</ol>`,
    });
  }

  let prepSheet = null;
  function prepHtml(s) {
    const running = s.orders.filter((o) => o.status === 'sent' || o.status === 'cooking');
    const total = {};
    const dishes = new Map();
    for (const o of running)
      for (const l of o.items) {
        for (const [id, q] of Object.entries(lineUsage(s, l))) total[id] = (total[id] || 0) + q;
        const d = dishes.get(l.menuId) || { qty: 0 };
        d.qty += l.qty;
        dishes.set(l.menuId, d);
      }
    return `<div class="sheet-head"><h2>📖 Recipes & prep list</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <p class="k-dim" style="margin-top:-6px">For the ${running.length} running order${running.length === 1 ? '' : 's'} (New + Cooking). Updates live.</p>
      <h3>Total ingredients needed</h3>
      ${running.length ? ingredientRows(s, total, true) : '<p class="k-dim">No running orders.</p>'}
      <h3 style="margin-top:18px">Recipes</h3>
      ${
        [...dishes.entries()]
          .map(([id, d]) => {
            const m = s.menu.find((x) => x.id === id);
            if (!m) return '';
            return `<details class="rc-card"><summary><span>${esc(m.emoji)} <b>${esc(m.name)}</b></span><span class="badge gold">× ${d.qty}</span></summary>
              <div class="rc-body"><h4>Per portion</h4>${ingredientRows(s, recipeOf(m))}<h4>Method · ${m.prep} min</h4><ol class="rc-steps">${methodFor(m).map((st) => `<li>${esc(st)}</li>`).join('')}</ol></div></details>`;
          })
          .join('') || '<p class="k-dim">Recipes for running dishes appear here.</p>'
      }`;
  }

  // ── Events ──────────────────────────────────────────
  root.addEventListener('click', async (e) => {
    const cookBtn = e.target.closest('[data-cook]');
    if (cookBtn) {
      picked = (store.state.cooks || []).find((c) => c.id === cookBtn.dataset.cook) || null;
      pin = '';
      return renderLogin(store.state);
    }
    const key = e.target.closest('[data-key]');
    if (key) return pressKey(key.dataset.key);

    const rec = e.target.closest('[data-recipe]');
    if (rec) {
      const [oid, i] = rec.dataset.recipe.split(':');
      return openRecipe(oid, +i);
    }
    const strike = e.target.closest('[data-strike]');
    if (strike) {
      const k = strike.dataset.strike;
      struck.has(k) ? struck.delete(k) : struck.add(k);
      strike.closest('li').classList.toggle('struck');
      sessionStorage.setItem('bk-struck', JSON.stringify([...struck].slice(-200)));
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const id = el.dataset.id;
    const cook = currentCook(store.state);
    const card = el.closest('.ticket');
    const animateOut = () => card?.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(40px) scale(.95)', opacity: 0 }], { duration: 250, easing: 'ease-in' }).finished;
    switch (el.dataset.act) {
      case 'sound':
        sound = !sound;
        localStorage.setItem('bk-sound-kitchen', sound ? 'on' : 'off');
        soundBtn();
        if (sound) beep();
        break;
      case 'prep':
        prepSheet = openSheet({ side: 'right', cls: 'k-sheet', html: prepHtml(store.state) });
        break;
      case 'logout':
        forgetCook();
        toast('Logged out', 'info', 1400);
        update(store.state);
        break;
      case 'start':
        await animateOut();
        A.setOrderStatus(id, 'cooking', cook?.name);
        break;
      case 'ready':
        await animateOut();
        A.setOrderStatus(id, 'ready', cook?.name);
        break;
      case 'back':
        A.setOrderStatus(id, 'sent');
        break;
      case 'recall':
        A.setOrderStatus(id, 'cooking', cook?.name);
        break;
    }
  });

  // Keyboard PIN entry on the login screen
  const onKey = (e) => {
    if (mode !== 'login' || !picked) return;
    if (/^\d$/.test(e.key)) pressKey(e.key);
    if (e.key === 'Backspace') pressKey('back');
  };
  document.addEventListener('keydown', onKey);

  return {
    update,
    tick,
    unmount() {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('is-kitchen');
    },
  };
}
