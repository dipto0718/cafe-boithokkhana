// Waiter floor: action queue (requests, calls, cash, ready food, new orders)
// and a live table map with a drawer per table.
import { store } from '../store.js';
import * as A from '../actions.js';
import { esc, icon, money, fmtElapsed, clockTime } from '../utils.js';
import { openSheet, confirmDialog, toast, beep, logoMark, wordmark } from '../ui.js';
import { staffTop } from './shared.js';
import { forgetRole } from '../staff.js';

export function mountWaiter(root) {
  document.body.classList.add('is-waiter');
  let sound = localStorage.getItem('bk-sound-waiter') !== 'off';
  let drawer = null; // { tableId, sheet }
  let lastAlertCount = null;

  root.innerHTML = `${staffTop(store.state, 'Waiter · Floor', `<button class="icon-btn" data-act="sound" aria-label="Toggle sound" id="w-sound"></button><button class="btn sm ghost" data-act="w-logout">${icon('lock', 15)} Log out</button>`)}
    <div class="waiter">
      <aside class="queue" id="w-queue"></aside>
      <section class="floor">
        <div class="stat-row" id="w-stats"></div>
        <div class="row between wrap gap"><h2 style="margin:0">${icon('grid', 20)} Floor</h2>
          <div class="legend">
            <span><i style="background:#b9a896"></i>Free</span><span><i style="background:#d99a00"></i>Wants to order</span>
            <span><i style="background:var(--green)"></i>Seated</span><span><i style="background:var(--red)"></i>Needs you</span>
            <span><i style="background:var(--orange)"></i>Food ready</span><span><i style="background:var(--blue)"></i>Bill / cash</span>
          </div></div>
        <div id="w-floor"></div>
      </section>
    </div>`;

  const soundBtn = () => (root.querySelector('#w-sound').innerHTML = icon(sound ? 'volume' : 'mute', 18));
  soundBtn();

  function queueItems(s) {
    const items = [];
    const tname = (id) => A.tableById(s, id)?.name || id;
    for (const r of s.requests.filter((x) => x.status === 'pending')) {
      items.push({ at: r.at, html: `<div class="q-item request"><div class="q-title">🙋 ${esc(r.name)} wants to order · ${esc(tname(r.tableId))}</div>
        <div class="q-sub">Look at the table — is someone really there? · <span data-since="${r.at}">${fmtElapsed(Date.now() - r.at)}</span></div>
        <div class="row gap" style="margin-top:8px"><button class="btn green sm" data-act="accept" data-id="${r.id}">${icon('check', 15)} Accept</button><button class="btn danger sm" data-act="deny" data-id="${r.id}">Deny</button></div></div>` });
    }
    for (const c of s.calls.filter((x) => !x.resolvedAt)) {
      const lbl = A.CALL_LABEL[c.type] || { emoji: '🔔', text: 'called' };
      if (c.type === 'cash') {
        items.push({ at: c.at, html: `<div class="q-item cash"><div class="q-title">💵 Collect ${money(c.amount)} cash · ${esc(tname(c.tableId))}</div>
          <div class="q-sub">${esc(c.label || '')} · <span data-since="${c.at}">${fmtElapsed(Date.now() - c.at)}</span></div>
          <div class="row gap" style="margin-top:8px"><button class="btn green sm" data-act="cash" data-id="${c.id}">Cash received</button><button class="btn ghost sm" data-act="resolve" data-id="${c.id}">Dismiss</button></div></div>` });
      } else {
        items.push({ at: c.at, html: `<div class="q-item ${c.type === 'security' ? 'security' : 'call'}"><div class="q-title">${lbl.emoji} ${esc(tname(c.tableId))} ${esc(c.note || lbl.text)}</div>
          <div class="q-sub"><span data-since="${c.at}">${fmtElapsed(Date.now() - c.at)}</span> ago</div>
          <div class="row gap" style="margin-top:8px"><button class="btn dark sm" data-act="resolve" data-id="${c.id}">${icon('check', 15)} Done</button><button class="btn ghost sm" data-act="open" data-table="${c.tableId}">View table</button></div></div>` });
      }
    }
    for (const o of s.orders.filter((x) => x.status === 'ready')) {
      items.push({ at: o.readyAt, html: `<div class="q-item ready"><div class="q-title">🍽️ #${o.no} ready · ${esc(tname(o.tableId))}</div>
        <div class="q-sub">${o.items.map((l) => `${l.qty}× ${esc(l.name)}`).join(', ')}</div>
        <div class="row gap" style="margin-top:8px"><button class="btn gold sm" data-act="served" data-id="${o.id}">Mark served</button><span class="tiny muted" data-since="${o.readyAt}">${fmtElapsed(Date.now() - o.readyAt)}</span></div></div>` });
    }
    for (const o of s.orders.filter((x) => x.status === 'placed')) {
      items.push({ at: o.placedAt, html: `<div class="q-item placed"><div class="q-title">🧾 New order #${o.no} · ${esc(tname(o.tableId))}</div>
        <div class="q-sub">${o.items.map((l) => `${l.qty}× ${esc(l.name)}${l.note ? ` <i>(“${esc(l.note)}”)</i>` : ''}`).join(', ')}</div>
        <div class="row gap" style="margin-top:8px"><button class="btn primary sm" data-act="send" data-id="${o.id}">${icon('chef', 15)} Send to kitchen</button><button class="btn ghost sm" data-act="cancel-order" data-id="${o.id}">Cancel</button></div></div>` });
    }
    return items.sort((a, b) => a.at - b.at);
  }

  function update(s) {
    const items = queueItems(s);
    const placed = s.orders.filter((o) => o.status === 'placed').length;
    root.querySelector('#w-queue').innerHTML = `<div class="row between"><h2 style="margin:0">${icon('bell', 20)} Needs attention <span class="badge ${items.length ? 'red' : 'green'}">${items.length}</span></h2>
        ${placed > 1 ? `<button class="btn primary sm" data-act="send-all">Send all (${placed})</button>` : ''}</div>
      <label class="switch auto-switch"><input type="checkbox" data-approval ${s.settings.approvalMode === 'auto' ? 'checked' : ''}> 📱 Phones order without waiting <span class="tiny muted">(auto-accept)</span></label>
      ${items.length ? items.map((x) => x.html).join('') : `<div class="empty card"><span class="big">😌</span>All calm on the floor.</div>`}
      <p class="tiny muted">${s.settings.autoSendToKitchen ? '⚡ Guest orders go straight to the kitchen (Manager → Settings).' : 'Guest orders wait here for one tap to the kitchen.'}</p>`;

    const tables = s.tables.map((t) => ({ t, st: A.tableStatus(s, t.id), session: A.activeSession(s, t.id) }));
    const count = (k) => tables.filter((x) => x.st === k).length;
    const live = Object.values(s.sessions).filter((x) => x.status === 'active');
    const running = live.reduce((a, x) => a + A.computeBill(s, x).total, 0);
    root.querySelector('#w-stats').innerHTML = `
      <div class="stat"><b>${count('free')}</b><span>Free tables</span></div>
      <div class="stat"><b>${tables.length - count('free') - count('requested')}</b><span>Seated</span></div>
      <div class="stat"><b>${live.reduce((a, x) => a + x.guests.length, 0)}</b><span>Guests on phones</span></div>
      <div class="stat"><b>${s.orders.filter((o) => ['sent', 'cooking'].includes(o.status)).length}</b><span>In kitchen</span></div>
      <div class="stat"><b>${money(running)}</b><span>Open bills</span></div>`;

    const zones = [...new Set(s.tables.map((t) => t.zone))];
    let i = 0;
    const floor = root.querySelector('#w-floor');
    if (lastAlertCount !== null) floor.classList.add('settled');
    floor.innerHTML = zones
      .map(
        (z) => `<div class="zone-title">${esc(z)}</div><div class="tables">${tables
          .filter((x) => x.t.zone === z)
          .map(({ t, st, session }) => {
            const bill = session ? A.computeBill(s, session) : null;
            const g = session?.guests.length || 0;
            return `<button class="tbl ${st}" data-act="open" data-table="${t.id}" style="--i:${i++}">
              <span class="row between"><span class="t-name">${esc(t.name)}</span>${session ? `<span class="badge dark">${icon('lock', 11)} ${esc(session.code)}</span>` : ''}</span>
              <span class="t-status">${A.STATUS_LABEL[st]}</span>
              <span class="seats">${Array.from({ length: t.seats }, (_, k) => `<i class="${k < g ? 'on' : ''}"></i>`).join('')}</span>
              <span class="t-foot"><span>${session ? `<span data-since="${session.createdAt}">${fmtElapsed(Date.now() - session.createdAt)}</span>` : `${t.seats} seats`}</span><b>${bill && bill.total ? money(bill.total) : ''}</b></span>
            </button>`;
          })
          .join('')}</div>`,
      )
      .join('');

    // Alert sound when new things need attention
    const alertCount = items.length;
    if (lastAlertCount !== null && alertCount > lastAlertCount && sound) beep('alert');
    lastAlertCount = alertCount;

    if (drawer && !drawer.sheet.closed) renderDrawer(s);
    root.querySelector('.clock').textContent = clockTime();
  }

  function renderDrawer(s) {
    const t = A.tableById(s, drawer.tableId);
    const session = A.activeSession(s, t.id);
    const st = A.tableStatus(s, t.id);
    if (!session) {
      const req = A.pendingRequest(s, t.id);
      drawer.sheet.set(`<div class="sheet-head"><h2>${esc(t.name)}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
        <p class="muted">${esc(t.zone)} · ${t.seats} seats · <b>${A.STATUS_LABEL[st]}</b></p>
        ${req ? `<div class="q-item request"><div class="q-title">🙋 ${esc(req.name)} wants to order</div><div class="row gap" style="margin-top:8px"><button class="btn green sm" data-act="accept" data-id="${req.id}">Accept</button><button class="btn danger sm" data-act="deny" data-id="${req.id}">Deny</button></div></div>` : ''}
        <div class="card" style="margin-top:14px"><h3>Seat walk-in guests</h3><p class="small muted">Open the table without a phone request. You’ll get a code guests can use to join, and you can take their order here.</p>
        <button class="btn primary" data-act="walkin" data-table="${t.id}">${icon('users', 16)} Open table</button></div>`);
      return;
    }
    const bill = A.computeBill(s, session);
    const orders = s.orders.filter((o) => o.sessionId === session.id).sort((a, b) => b.placedAt - a.placedAt);
    drawer.sheet.set(`<div class="sheet-head"><div><h2>${esc(t.name)}</h2><span class="badge">${A.STATUS_LABEL[st]}</span></div><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <div class="card row between" style="margin-bottom:12px"><div><div class="tiny muted">Table code</div><div class="big-code">${esc(session.code)}</div></div>
        <div class="col gap-sm" style="align-items:flex-end"><span class="small muted">Seated ${clockTime(session.createdAt)}</span><button class="btn sm" data-act="new-code" data-id="${session.id}">${icon('refresh', 14)} New code</button></div></div>
      <h3>${icon('users', 17)} Guests (${session.guests.length})</h3>
      <div class="row wrap gap-sm" style="margin-bottom:12px">${session.guests.map((g) => `<span class="chip">${g.host ? '⭐ ' : ''}${esc(g.name)}</span>`).join('') || '<span class="small muted">No phones joined yet</span>'}</div>
      ${session.blocked.length ? `<div class="q-item security" style="margin-bottom:12px"><div class="q-title">🛡️ ${session.blocked.length} device(s) blocked after wrong codes</div><button class="btn sm" style="margin-top:6px" data-act="unblock" data-id="${session.id}">Unblock</button></div>` : ''}
      <div class="row between"><h3 style="margin:0">Orders</h3><button class="btn primary sm" data-act="take-order" data-id="${session.id}">${icon('plus', 15)} Take order</button></div>
      <div style="margin:10px 0">${
        orders
          .map(
            (o) => `<div class="order-card"><div class="row between"><b>#${o.no}</b><span class="badge ${o.status === 'ready' ? 'orange' : o.status === 'served' ? 'green' : o.status === 'cancelled' ? 'red' : 'gold'}">${A.ORDER_LABEL[o.status]}</span></div>
            ${o.items.map((l) => `<div class="line-item"><span>${l.qty}× ${esc(l.name)} <span class="tiny muted">${esc(l.guest || '')}</span></span><span>${money(A.lineTotal(l))}</span></div>`).join('')}
            <div class="row gap" style="margin-top:6px">${o.status === 'placed' ? `<button class="btn primary sm" data-act="send" data-id="${o.id}">Send to kitchen</button><button class="btn ghost sm" data-act="cancel-order" data-id="${o.id}">Cancel</button>` : ''}${o.status === 'ready' ? `<button class="btn gold sm" data-act="served" data-id="${o.id}">Mark served</button>` : ''}</div></div>`,
          )
          .join('') || '<p class="small muted">No orders yet.</p>'
      }</div>
      <div class="bill-card" style="margin-bottom:22px">
        <div class="sum-row"><span>Subtotal</span><span>${money(bill.subtotal)}</span></div>
        <div class="sum-row"><span>GST</span><span>${money(bill.tax)}</span></div>
        ${bill.tip ? `<div class="sum-row"><span>Tip</span><span>${money(bill.tip)}</span></div>` : ''}
        <div class="sum-row total"><span>Total</span><span>${money(bill.total)}</span></div>
        ${bill.paid ? `<div class="sum-row" style="color:var(--green)"><span>Paid</span><span>${money(bill.paid)}</span></div>` : ''}
      </div>
      <div class="row gap wrap"><button class="btn green" data-act="settle" data-id="${session.id}">💵 ${bill.due ? `Collect ${money(bill.due)} & close` : 'Close table'}</button>
      <button class="btn danger" data-act="void" data-id="${session.id}">Close without bill</button></div>`);
  }

  function openDrawer(tableId) {
    drawer = { tableId, sheet: openSheet({ side: 'right', html: '' }) };
    renderDrawer(store.state);
    drawer.sheet.el.addEventListener('click', onClick);
  }

  function takeOrder(sessionId) {
    const s = store.state;
    const picks = new Map();
    const sheet = openSheet({ side: 'right', html: '' });
    const draw = () => {
      const st = store.state;
      const total = [...picks].reduce((a, [id, q]) => a + (st.menu.find((m) => m.id === id)?.price || 0) * q, 0);
      sheet.set(`<div class="sheet-head"><h2>Take order</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
        <input class="input" id="to-q" placeholder="Search…" style="margin-bottom:10px" value="${esc(sheet.q || '')}">
        <div class="mini-menu">${st.menu
          .filter((m) => m.available && (!sheet.q || m.name.toLowerCase().includes(sheet.q.toLowerCase())))
          .map((m) => {
            const q = picks.get(m.id) || 0;
            return `<div class="mini-item"><span style="font-size:1.4rem">${esc(m.emoji)}</span><span class="grow"><b>${esc(m.name)}</b><span class="tiny muted" style="display:block">${money(m.price)}</span></span>
            ${q ? `<div class="stepper"><button data-p="${m.id}" data-d="-1">${icon('minus', 14)}</button><span>${q}</span><button data-p="${m.id}" data-d="1">${icon('plus', 14)}</button></div>` : `<button class="add-btn" data-p="${m.id}" data-d="1">ADD</button>`}</div>`;
          })
          .join('')}</div>
        <div style="position:sticky;bottom:-20px;background:var(--paper);padding:12px 0"><button class="btn primary block lg" id="to-send" ${picks.size ? '' : 'disabled'}>Send ${[...picks.values()].reduce((a, b) => a + b, 0)} items · ${money(total)}</button></div>`);
      const q = sheet.el.querySelector('#to-q');
      q.addEventListener('input', () => {
        sheet.q = q.value;
        const pos = q.selectionStart;
        draw();
        const nq = sheet.el.querySelector('#to-q');
        nq.focus();
        nq.setSelectionRange(pos, pos);
      });
    };
    draw();
    sheet.el.addEventListener('click', async (e) => {
      const p = e.target.closest('[data-p]');
      if (p) {
        const n = (picks.get(p.dataset.p) || 0) + +p.dataset.d;
        n > 0 ? picks.set(p.dataset.p, n) : picks.delete(p.dataset.p);
        draw();
        return;
      }
      if (e.target.closest('#to-send')) {
        const res = await A.placeOrder(sessionId, [...picks].map(([menuId, qty]) => ({ menuId, qty, guest: 'Waiter' })), 'waiter', 'Waiter');
        if (res?.ok) {
          // Waiter orders skip the approval step.
          const o = store.state.orders.find((x) => x.no === res.no);
          if (o && o.status === 'placed') await A.setOrderStatus(o.id, 'sent');
          toast(`Order #${res.no} sent to the kitchen`, 'ok');
          sheet.close();
        } else toast(res?.error === 'locked' ? 'Payment already started on this table' : 'Could not place order', 'error');
      }
    });
  }

  async function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const id = el.dataset.id;
    switch (el.dataset.act) {
      case 'w-logout':
        forgetRole('waiter');
        toast('🔒 Logged out', 'info', 1400);
        location.hash = '#/';
        break;
      case 'sound':
        sound = !sound;
        localStorage.setItem('bk-sound-waiter', sound ? 'on' : 'off');
        soundBtn();
        if (sound) beep();
        break;
      case 'open':
        openDrawer(el.dataset.table);
        break;
      case 'accept':
        await A.acceptRequest(id);
        toast('✅ Table confirmed — guest is in', 'ok');
        break;
      case 'deny':
        await A.denyRequest(id);
        toast('Request denied', 'info');
        break;
      case 'resolve':
        await A.resolveCall(id);
        break;
      case 'cash':
        await A.collectCash(id);
        toast('💵 Cash recorded', 'ok');
        break;
      case 'served':
        await A.setOrderStatus(id, 'served');
        break;
      case 'send':
        await A.setOrderStatus(id, 'sent');
        toast('🧾 Sent to kitchen', 'ok');
        break;
      case 'send-all':
        await A.sendAllPlaced();
        toast('🧾 All new orders sent to the kitchen', 'ok');
        break;
      case 'cancel-order':
        if (await confirmDialog('Cancel this order?', { ok: 'Cancel order', cancel: 'Keep', danger: true })) await A.setOrderStatus(id, 'cancelled');
        break;
      case 'walkin':
        await A.seatWalkIn(el.dataset.table);
        break;
      case 'new-code':
        await A.newCode(id);
        toast('New table code created', 'ok');
        break;
      case 'unblock':
        await A.unblockAll(id);
        break;
      case 'take-order':
        takeOrder(id);
        break;
      case 'settle':
        if (await confirmDialog('Record the remaining amount as cash and free the table?', { ok: 'Close table' })) {
          await A.settleAndClose(id);
          drawer?.sheet.close();
          toast('Table closed — code expired', 'ok');
        }
        break;
      case 'void':
        if (await confirmDialog('Close this table without a bill? Use only for walk-outs or mistakes.', { ok: 'Close', danger: true })) {
          await A.voidSession(id);
          drawer?.sheet.close();
        }
        break;
    }
  }
  root.addEventListener('click', onClick);
  root.addEventListener('change', async (e) => {
    const sw = e.target.closest('[data-approval]');
    if (!sw) return;
    await A.setApproval(sw.checked ? 'auto' : 'waiter');
    toast(sw.checked ? '📱 Guests can now order straight from their phones' : '🔐 You will approve each new table', 'ok', 2600);
  });

  return {
    update,
    tick() {
      const c = root.querySelector('.clock');
      if (c) c.textContent = clockTime();
    },
    unmount() {
      document.body.classList.remove('is-waiter');
    },
  };
}
