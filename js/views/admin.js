// Manager: dashboard, menu, tables & QR, orders, reviews, bookings,
// star wall, cafe vibe (owner media) and settings.
import { store, update as save, resetDemo, logEvent } from '../store.js';
import * as A from '../actions.js';
import { esc, icon, money, timeAgo, clockTime, rid } from '../utils.js';
import { openSheet, confirmDialog, toast, qrSvg, tableUrl, tableHash, wordmark, confetti } from '../ui.js';
import { staffTop } from './shared.js';
import { listSelfies, galleryHtml, reviewSelfie } from '../selfies.js';
import { makeCook, hashPin, hashManagerPin, hashRolePin, forgetManager } from '../staff.js';
import { methodFor } from '../inventory.js';
import { renderSales, afterSales, salesReport, renderInventory, inventoryAction, lowStock, recipeToText, textToRecipe, dishCost } from './admin-biz.js';

const SECTIONS = [
  ['dashboard', 'dashboard', 'Dashboard'],
  ['sales', 'wallet', 'Sales & Profit'],
  ['inventory', 'grid', 'Inventory'],
  ['menu', 'book', 'Menu'],
  ['tables', 'qr', 'Tables & QR'],
  ['orders', 'list', 'Orders & bills'],
  ['reviews', 'star', 'Reviews'],
  ['bookings', 'sparkles', 'Celebrations'],
  ['stars', 'star', 'Star Wall'],
  ['gallery', 'camera', 'Upcoming Stars'],
  ['staff', 'chef', 'Kitchen staff'],
  ['vibe', 'home', 'Cafe vibe'],
  ['settings', 'sliders', 'Settings'],
];
// Sections that hold editable forms are drawn once, not on every live update.
const STATIC = new Set(['settings', 'vibe', 'stars', 'gallery']);

export function mountAdmin(root, section = 'dashboard') {
  document.body.classList.add('is-admin');
  if (!SECTIONS.some(([k]) => k === section)) section = 'dashboard';
  root.innerHTML = `${staffTop(store.state, 'Manager', `<button class="btn sm ghost" data-act="mgr-logout">${icon('lock', 15)} Log out</button>`)}
    <div class="admin">
      <nav class="side">${SECTIONS.map(([k, ic, l]) => `<a href="#/admin/${k}" class="${k === section ? 'active' : ''}">${icon(ic, 18)} ${l}</a>`).join('')}</nav>
      <main class="admin-main" id="a-main"></main>
    </div>`;
  const main = root.querySelector('#a-main');
  let drawn = false;

  function update(s) {
    if (STATIC.has(section) && drawn) return;
    main.classList.toggle('settled', drawn);
    drawn = true;
    const y = window.scrollY;
    main.innerHTML = RENDER[section](s);
    if (main.classList.contains('settled')) window.scrollTo(0, y);
    AFTER[section]?.(main, s);
  }

  // ── renderers ───────────────────────────────────────
  const RENDER = {
    dashboard(s) {
      const now = Date.now();
      const day = s.bills.filter((b) => now - b.paidAt < 24 * 3600e3);
      const revenue = day.reduce((a, b) => a + b.total, 0);
      const live = Object.values(s.sessions).filter((x) => x.status === 'active');
      const served = s.orders.filter((o) => o.readyAt && o.sentAt && now - o.readyAt < 24 * 3600e3);
      const avgKitchen = served.length ? served.reduce((a, o) => a + (o.readyAt - o.sentAt), 0) / served.length / 60e3 : 0;
      const rating = s.reviews.length ? s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length : 0;

      // revenue per hour, last 12 hours
      const hours = Array.from({ length: 12 }, (_, i) => {
        const end = new Date(now);
        end.setMinutes(59, 59, 999);
        const hEnd = end.getTime() - (11 - i) * 3600e3;
        const hStart = hEnd - 3600e3 + 1;
        return { label: new Date(hStart).toLocaleTimeString('en-IN', { hour: 'numeric' }), value: s.bills.filter((b) => b.paidAt >= hStart && b.paidAt <= hEnd).reduce((a, b) => a + b.total, 0) };
      });

      const counts = new Map();
      for (const o of s.orders) if (o.status !== 'cancelled' && now - o.placedAt < 24 * 3600e3) for (const l of o.items) counts.set(l.name, (counts.get(l.name) || 0) + l.qty);
      const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6);
      const topMax = top[0]?.[1] || 1;

      const methods = ['upi', 'card', 'cash', 'split'].map((m) => [m, day.filter((b) => b.method === m).reduce((a, b) => a + b.total, 0)]).filter(([, v]) => v);

      const kpi = (i, label, val, ic) => `<div class="kpi" style="--i:${i}"><span class="k-ic">${icon(ic, 30)}</span><div class="k-label">${label}</div><div class="k-val">${val}</div></div>`;
      return `<div class="row between wrap gap" style="margin-bottom:16px"><div><h1 style="margin:0">Namaskar 🙏</h1><p class="muted" style="margin:0">Here’s how ${esc(s.settings.cafeName)} is doing · last 24 hours</p></div>
          <a class="btn primary" href="#/waiter" target="_blank">${icon('users', 16)} Open floor</a></div>
        <div class="mode-card">
          <div class="grow" style="min-width:220px"><b style="font-size:1.05rem">📱 How do guests start ordering?</b>
            <div class="small muted">${s.settings.approvalMode === 'auto' ? 'Direct order — guests scan the QR and order straight away.' : 'Waiter approval — the waiter accepts each table before it can order.'}</div></div>
          <div class="seg">
            <button class="${s.settings.approvalMode === 'auto' ? 'active' : ''}" data-act="mode" data-mode="auto">⚡ Direct order</button>
            <button class="${s.settings.approvalMode !== 'auto' ? 'active' : ''}" data-act="mode" data-mode="waiter">🔐 Waiter approval</button>
          </div>
        </div>
        <div class="kpis">
          ${kpi(0, 'Revenue', money(revenue), 'wallet')}
          ${kpi(1, 'Paid bills', day.length, 'orders')}
          ${kpi(2, 'Average bill', money(day.length ? Math.round(revenue / day.length) : 0), 'sparkles')}
          ${kpi(3, 'Tables seated now', `${live.length}/${s.tables.length}`, 'grid')}
          ${kpi(4, 'Profit today', money(Math.round(salesReport(s, 'today').profit)), 'sparkles')}
          ${kpi(5, 'Avg kitchen time', `${avgKitchen.toFixed(1)} min`, 'chef')}
          ${kpi(6, 'Rating', `${rating.toFixed(1)} ★`, 'star')}
        </div>
        ${(() => {
          const low = lowStock(s);
          return low.length
            ? `<a class="card low-card" href="#/admin/inventory" style="display:block;text-decoration:none;color:inherit;margin-bottom:16px"><b>⚠️ ${low.length} ingredient${low.length > 1 ? 's' : ''} running low</b> — ${low.slice(0, 5).map((i) => esc(i.name)).join(', ')}${low.length > 5 ? '…' : ''} <span class="badge red" style="margin-left:6px">Open inventory →</span></a>`
            : '';
        })()}
        <div class="grid-2">
          <div class="card"><div class="row between"><h3 style="margin:0">Revenue by hour</h3><span class="small muted">last 12 hours</span></div><div class="chart-host" data-hours="${esc(JSON.stringify(hours))}"></div></div>
          <div class="card"><h3>Best sellers</h3>${
            top.length
              ? top.map(([n, q], i) => `<div class="top-item"><b style="width:18px;color:var(--muted)">${i + 1}</b><div class="grow"><div class="row between"><span>${esc(n)}</span><b>${q}</b></div><div class="bar-bg"><div class="bar-fg" style="width:${(q / topMax) * 100}%;animation-delay:${i * 80}ms"></div></div></div></div>`).join('')
              : '<p class="muted">No orders yet</p>'
          }
          <h3 style="margin-top:16px">Payments</h3>
          ${methods.map(([m, v]) => `<div class="sum-row"><span>${{ upi: '📲 UPI', card: '💳 Card', cash: '💵 Cash', split: '🔀 Split' }[m]}</span><b>${money(v)}</b></div>`).join('') || '<p class="muted small">No payments yet</p>'}
          </div>
        </div>
        <div class="grid-2" style="margin-top:16px">
          <div class="card"><h3>Live activity</h3><ul class="feed">${s.log.slice(0, 25).map((l, i) => `<li style="animation-delay:${i * 25}ms"><span class="muted tiny" style="min-width:64px">${clockTime(l.at)}</span><span>${esc(l.msg)}</span></li>`).join('')}</ul></div>
          <div class="card"><h3>Latest reviews</h3>${s.reviews.slice(0, 4).map((r) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="star-row">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span> <b class="small">${esc(r.name)}</b><p class="small" style="margin:2px 0 0">${esc(r.comment)}</p></div>`).join('') || '<p class="muted">No reviews yet</p>'}</div>
        </div>`;
    },

    menu(s) {
      return `<div class="row between wrap gap" style="margin-bottom:14px"><div><h1 style="margin:0">Menu</h1><p class="muted small" style="margin:0">Tea & coffee prices are from the cafe’s menu card. Items tagged “sample” are placeholders — edit or delete them.</p></div>
        <button class="btn primary" data-act="add-item">${icon('plus', 16)} Add item</button></div>
        <div class="table-wrap"><table class="data"><thead><tr><th></th><th>Item</th><th>Category</th><th>Price</th><th>Food cost · margin</th><th>Available</th><th></th></tr></thead><tbody>
        ${s.menu
          .map((m) => {
            const cat = s.categories.find((c) => c.id === m.cat);
            return `<tr><td style="font-size:1.5rem">${esc(m.emoji)}</td>
              <td><b>${esc(m.name)}</b> ${m.sample ? '<span class="badge gold">sample</span>' : ''}${m.popular ? ' <span class="badge red">popular</span>' : ''}<div class="tiny muted">${esc(m.desc)}</div></td>
              <td>${esc(cat?.name || m.cat)}${m.tag ? ` · ${esc(m.tag)}` : ''}</td>
              <td><b>${money(m.price)}</b></td>
              <td>${(() => {
                const c = dishCost(s, m);
                const net = s.settings.taxRate ? m.price : m.price / 1.05;
                const mg = net ? (net - c) / net : 0;
                return `<span class="tiny">${money(Math.round(c * 10) / 10)}</span> <span class="badge ${mg < 0.55 ? 'orange' : 'green'}">${Math.round(mg * 100)}%</span>`;
              })()}</td>
              <td><label class="switch"><input type="checkbox" data-avail="${m.id}" ${m.available ? 'checked' : ''}></label></td>
              <td style="white-space:nowrap"><button class="icon-btn" data-act="edit-item" data-id="${m.id}" aria-label="Edit">${icon('edit', 16)}</button> <button class="icon-btn" data-act="del-item" data-id="${m.id}" aria-label="Delete">${icon('trash', 16)}</button></td></tr>`;
          })
          .join('')}</tbody></table></div>`;
    },

    tables(s) {
      return `<div class="row between wrap gap" style="margin-bottom:14px"><div><h1 style="margin:0">Tables & QR codes</h1><p class="muted small" style="margin:0">Print and stick one on each table. Rotating a QR makes old stickers and photos useless.</p></div>
        <div class="row gap"><button class="btn" data-act="add-table">${icon('plus', 16)} Add table</button><button class="btn primary" data-act="print">${icon('printer', 16)} Print all</button></div></div>
        <div class="qr-grid">${s.tables
          .map((t, i) => {
            const st = A.tableStatus(s, t.id);
            return `<div class="qr-card" style="--i:${i}">
              ${wordmark(s, { small: true, tone: 'red' })}
              ${qrSvg(tableUrl(t), 150)}
              <div class="t">${esc(t.name)}</div>
              <div class="small muted">Scan to see the menu & order</div>
              <div class="no-print" style="margin-top:10px">
                <span class="badge">${esc(t.zone)} · ${t.seats} seats · ${A.STATUS_LABEL[st]}</span>
                <div class="row gap-sm" style="justify-content:center;margin-top:8px">
                  <a class="btn sm" href="${tableHash(t)}" target="_blank">${icon('external', 14)} Open</a>
                  <button class="btn sm" data-act="rotate" data-id="${t.id}">${icon('refresh', 14)} Rotate</button>
                  <button class="icon-btn" style="width:32px;height:32px" data-act="del-table" data-id="${t.id}" aria-label="Delete table">${icon('trash', 14)}</button>
                </div>
              </div>
            </div>`;
          })
          .join('')}</div>`;
    },

    orders(s) {
      const orders = [...s.orders].sort((a, b) => b.placedAt - a.placedAt).slice(0, 60);
      const bills = [...s.bills].sort((a, b) => b.paidAt - a.paidAt).slice(0, 40);
      const tname = (id) => A.tableById(s, id)?.name || id;
      return `<h1>Orders & bills</h1>
        <div class="table-wrap"><table class="data"><thead><tr><th>#</th><th>Time</th><th>Table</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
        ${orders.map((o) => `<tr><td><b>${o.no}</b></td><td class="small">${timeAgo(o.placedAt)}</td><td>${esc(tname(o.tableId))}</td><td class="small">${o.items.map((l) => `${l.qty}× ${esc(l.name)}`).join(', ')}</td><td>${money(o.items.reduce((a, l) => a + A.lineTotal(l), 0))}</td><td><span class="badge ${o.status === 'served' ? 'green' : o.status === 'cancelled' ? 'red' : 'gold'}">${A.ORDER_LABEL[o.status]}</span></td></tr>`).join('')}
        </tbody></table></div>
        <h2 style="margin-top:26px">Paid bills</h2>
        <div class="table-wrap"><table class="data"><thead><tr><th>Paid</th><th>Table</th><th>Guests</th><th>Subtotal</th><th>GST</th><th>Tip</th><th>Total</th><th>Method</th></tr></thead><tbody>
        ${bills.map((b) => `<tr><td class="small">${clockTime(b.paidAt)} · ${timeAgo(b.paidAt)}</td><td>${esc(tname(b.tableId))}</td><td>${b.guests}</td><td>${money(b.subtotal)}</td><td>${money(b.tax)}</td><td>${money(b.tip)}</td><td><b>${money(b.total)}</b></td><td><span class="badge">${esc(b.method.toUpperCase())}</span></td></tr>`).join('')}
        </tbody></table></div>`;
    },

    reviews(s) {
      const avg = s.reviews.length ? s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length : 0;
      const dist = [5, 4, 3, 2, 1].map((n) => [n, s.reviews.filter((r) => r.rating === n).length]);
      return `<h1>Reviews</h1>
        <div class="grid-2" style="grid-template-columns:1fr 2fr">
          <div class="card center"><div style="font-family:var(--display);font-size:3.4rem;font-weight:800;line-height:1">${avg.toFixed(1)}</div><div class="star-row" style="font-size:1.4rem">${'★'.repeat(Math.round(avg))}${'☆'.repeat(5 - Math.round(avg))}</div><p class="muted small">${s.reviews.length} reviews</p>
            ${dist.map(([n, c]) => `<div class="row gap small"><span style="width:28px">${n}★</span><div class="bar-bg grow" style="height:8px;border-radius:9px;background:var(--paper-2);overflow:hidden"><div class="bar-fg" style="height:100%;background:var(--gold);width:${s.reviews.length ? (c / s.reviews.length) * 100 : 0}%"></div></div><span style="width:20px">${c}</span></div>`).join('')}
          </div>
          <div class="col gap">${s.reviews.map((r, i) => `<div class="review" style="animation-delay:${i * 40}ms"><div class="row between"><b>${esc(r.name)}</b><span class="tiny muted">${timeAgo(r.at)}</span></div><span class="star-row">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><p style="margin:4px 0 0">${esc(r.comment) || '<i class="muted">No comment</i>'}</p></div>`).join('') || '<p class="muted">No reviews yet</p>'}</div>
        </div>`;
    },

    bookings(s) {
      const list = s.bookings || [];
      return `<h1>Celebration enquiries 🎉</h1><p class="muted">From the “Celebration hall” form on the home page.</p>
        ${
          list.length
            ? `<div class="table-wrap"><table class="data"><thead><tr><th>Received</th><th>Name</th><th>Phone</th><th>Date</th><th>Guests</th><th>Occasion</th><th>Status</th></tr></thead><tbody>
          ${list.map((b) => `<tr><td class="small">${timeAgo(b.at)}</td><td><b>${esc(b.name)}</b></td><td><a href="tel:${esc(b.phone)}">${esc(b.phone)}</a></td><td>${esc(b.date)}</td><td>${b.guests}</td><td>${esc(b.occasion)}</td>
            <td><select class="input" style="padding:6px 10px" data-booking="${b.id}">${['new', 'called', 'confirmed', 'done', 'cancelled'].map((st) => `<option ${b.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select></td></tr>`).join('')}
          </tbody></table></div>`
            : `<div class="empty card"><span class="big">🎈</span>No enquiries yet. Try the form on the <a href="#/">home page</a>.</div>`
        }`;
    },

    staff(s) {
      const cooks = s.cooks || [];
      const today0 = new Date().setHours(0, 0, 0, 0);
      const done = (name) => s.orders.filter((o) => o.readyBy === name && (o.readyAt || 0) >= today0).length;
      return `<div class="row between wrap gap" style="margin-bottom:14px"><div><h1 style="margin:0">Kitchen staff</h1>
          <p class="muted small" style="margin:0">Each cook logs in on the kitchen screen with a 4-digit PIN. Tickets show who started and finished them.</p></div>
          <button class="btn primary" data-act="cook-add">${icon('plus', 16)} Add cook</button></div>
        <div class="cook-grid">${
          cooks
            .map(
              (c) => `<div class="card cook-card"><span class="kl-av">${esc(c.emoji || '👨‍🍳')}</span>
              <div class="grow"><b>${esc(c.name)}</b><div class="small muted">PIN set ✓ · ${done(c.name)} orders finished today</div></div>
              <button class="btn sm" data-act="cook-pin" data-id="${c.id}">Change PIN</button>
              <button class="icon-btn" style="width:34px;height:34px" data-act="cook-del" data-id="${c.id}" aria-label="Remove cook">${icon('trash', 15)}</button></div>`,
            )
            .join('') || '<div class="empty card">No cooks yet — add one so the kitchen screen can be used.</div>'
        }</div>
        <div class="card" style="margin-top:16px"><h3>How it works</h3><ul class="small muted" style="margin:0;padding-left:18px">
          <li>Open <a href="#/kitchen" target="_blank">the kitchen screen</a> on the kitchen tablet → enter your PIN (with more than one cook, pick your name first).</li>
          <li>The tablet stays logged in for a 12-hour shift, or until someone taps <b>Log out</b>.</li>
          <li>5 wrong PINs lock the keypad for 30 seconds.</li></ul></div>`;
    },

    sales(s) {
      return renderSales(s);
    },

    inventory(s) {
      return renderInventory(s);
    },

    gallery() {
      return `<div class="row between wrap gap" style="margin-bottom:6px"><div><h1 style="margin:0">Upcoming Stars 📸</h1>
          <p class="muted" style="margin:0">Guest selfies wait here. Nothing is public until you tap <b>Show publicly</b>.</p></div>
          <a class="btn" href="#/" target="_blank">${icon('external', 16)} See the gallery</a></div>
        <h3 style="margin-top:18px">Waiting for approval <span class="badge gold" id="g-pending-n">…</span></h3>
        <div class="selfie-grid review" id="g-pending"></div>
        <h3 style="margin-top:26px">Showing publicly <span class="badge green" id="g-live-n">…</span></h3>
        <div class="selfie-grid review" id="g-live"></div>`;
    },

    stars(s) {
      return `<h1>Star Wall 🌟</h1><p class="muted">Celebrities and well-known guests who visited. Paste a photo link (Instagram post image, Google Drive public link, or a file in <code>assets/</code>).</p>
        <form class="card" id="star-form" style="margin-bottom:16px"><div class="form-grid">
          <label class="field"><span>Name</span><input class="input" name="name" required maxlength="60"></label>
          <label class="field"><span>Visit date</span><input class="input" name="date" placeholder="e.g. 14 Feb 2026" maxlength="30"></label>
          <label class="field"><span>Photo URL</span><input class="input" name="photo" placeholder="https://… or assets/star1.jpg" maxlength="500"></label>
        </div><label class="field"><span>One line about the visit</span><input class="input" name="note" maxlength="140"></label>
        <button class="btn primary" type="submit">${icon('plus', 16)} Add to Star Wall</button></form>
        <div class="stars-wall" id="stars-list" style="background:var(--ink);padding:16px;border-radius:24px"></div>`;
    },

    vibe(s) {
      const set = s.settings;
      return `<h1>Cafe vibe & owner media</h1>
        <p class="muted">Answer the open questions with the owners and attach their video or voice notes. “To confirm” items show a dashed card on the guest app until you set them to Yes or No.</p>
        <form class="card" id="media-form" style="margin-bottom:16px">
          <h3>Welcome greeting (guest intro screen)</h3>
          <label class="field"><span>Greeting text (typed by the animated hosts)</span><textarea class="input" name="greeting" maxlength="220">${esc(set.greeting)}</textarea></label>
          <div class="form-grid">
            <label class="field"><span>Owners’ voice greeting (mp3 / m4a URL)</span><input class="input" name="greetingAudio" value="${esc(set.greetingAudio)}" placeholder="assets/greeting.mp3"></label>
            <label class="field"><span>Cafe vibe video (mp4 URL)</span><input class="input" name="welcomeVideo" value="${esc(set.welcomeVideo)}" placeholder="assets/vibe.mp4"></label>
            <label class="field"><span>Background music for guests (mp3 URL — empty = built-in soft tune)</span><input class="input" name="bgMusic" value="${esc(set.bgMusic || '')}" placeholder="assets/music.mp3"></label>
          </div>
          <h3 style="margin-top:10px">Hosts</h3>
          ${(set.hosts || [])
            .map(
              (h, i) => `<div class="form-grid"><label class="field"><span>Host ${i + 1} name</span><input class="input" name="h${i}name" value="${esc(h.name)}"></label>
              <label class="field"><span>Instagram</span><input class="input" name="h${i}handle" value="${esc(h.handle)}"></label>
</div>`,
            )
            .join('')}
          <label class="switch" style="margin:6px 0 14px"><input type="checkbox" name="showUnconfirmed" ${set.showUnconfirmed ? 'checked' : ''}> Show “To confirm” items to guests</label>
          <div><button class="btn primary" type="submit">Save greeting & hosts</button></div>
        </form>
        <div class="col gap" id="vibe-list">${(s.vibe || [])
          .map(
            (v) => `<form class="card" data-vibe="${v.id}">
              <div class="row gap wrap"><span style="font-size:1.8rem">${esc(v.emoji)}</span><input class="input grow" name="title" value="${esc(v.title)}" style="max-width:320px">
                <select class="input" name="status" style="width:auto">${[['yes', 'Yes ✓'], ['ask', 'To confirm'], ['no', 'No / hide']].map(([k, l]) => `<option value="${k}" ${v.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
              <label class="field" style="margin-top:10px"><span>Details shown to guests</span><textarea class="input" name="detail" maxlength="300">${esc(v.detail)}</textarea></label>
              <div class="form-grid"><label class="field"><span>Owner video (mp4 URL)</span><input class="input" name="video" value="${esc(v.video)}"></label>
                <label class="field"><span>Owner voice note (mp3 URL)</span><input class="input" name="audio" value="${esc(v.audio)}"></label></div>
              <button class="btn sm primary" type="submit">Save</button>
            </form>`,
          )
          .join('')}</div>`;
    },

    settings(s) {
      const set = s.settings;
      return `<h1>Settings</h1>
        <form class="card" id="settings-form">
          <h3>Cafe</h3>
          <div class="form-grid">
            <label class="field"><span>Cafe name</span><input class="input" name="cafeName" value="${esc(set.cafeName)}"></label>
            <label class="field"><span>Bengali name</span><input class="input" name="cafeNameBn" value="${esc(set.cafeNameBn)}"></label>
            <label class="field"><span>Tagline</span><input class="input" name="tagline" value="${esc(set.tagline)}"></label>
            <label class="field"><span>Open since</span><input class="input" name="since" value="${esc(set.since)}"></label>
            <label class="field"><span>Address</span><input class="input" name="address" value="${esc(set.address)}"></label>
            <label class="field"><span>Phone</span><input class="input" name="phone" value="${esc(set.phone)}"></label>
            <label class="field"><span>Instagram handle</span><input class="input" name="instagram" value="${esc(set.instagram)}"></label>
          </div>
          <h3>Guest Wi-Fi</h3>
          <div class="form-grid">
            <label class="field"><span>Network name</span><input class="input" name="ssid" value="${esc(set.wifi.ssid)}"></label>
            <label class="field"><span>Password</span><input class="input" name="password" value="${esc(set.wifi.password)}"></label>
          </div>
          <h3>Billing</h3>
          <div class="form-grid">
            <label class="field"><span>GST % added on bill (0 = prices include GST)</span><input class="input" type="number" step="0.5" min="0" max="28" name="taxRate" value="${set.taxRate}"></label>
            <label class="field"><span>Service charge %</span><input class="input" type="number" step="0.5" min="0" max="20" name="serviceCharge" value="${set.serviceCharge}"></label>
            <label class="field"><span>₹ per Adda Point</span><input class="input" type="number" min="1" max="1000" name="rupeesPerPoint" value="${set.rupeesPerPoint}"></label>
          </div>
          <h3>Ordering & security</h3>
          <label class="field" style="max-width:420px"><span>New tables from phones</span>
            <select class="input" name="approvalMode">
              <option value="waiter" ${set.approvalMode !== 'auto' ? 'selected' : ''}>Waiter approves each table (most secure)</option>
              <option value="auto" ${set.approvalMode === 'auto' ? 'selected' : ''}>Phones can order straight away (auto-accept)</option>
            </select></label>
          <label class="switch" style="margin-bottom:12px"><input type="checkbox" name="autoSendToKitchen" ${set.autoSendToKitchen ? 'checked' : ''}> Guest orders go straight to the kitchen (skip the waiter’s “Send” tap)</label>
          <label class="field" style="max-width:260px"><span>Wrong code attempts before blocking</span><input class="input" type="number" min="1" max="10" name="maxCodeAttempts" value="${set.maxCodeAttempts}"></label>
          <button class="btn primary" type="submit">Save settings</button>
        </form>
        <form class="card" id="mgr-pin-form" style="margin-top:16px"><h3>${icon('lock', 18)} Manager PIN</h3>
          <p class="muted small" style="margin-top:0">Used to open these Manager screens. Starting PIN is 0155 — change it for the café.</p>
          <div class="form-grid" style="max-width:520px">
            <label class="field"><span>New 4-digit PIN</span><input class="input code-input" name="pin1" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"></label>
            <label class="field"><span>Type it again</span><input class="input code-input" name="pin2" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"></label>
          </div>
          <button class="btn primary" type="submit">Change PIN</button></form>
        <form class="card" id="wtr-pin-form" style="margin-top:16px"><h3>${icon('lock', 18)} Waiter PIN</h3>
          <p class="muted small" style="margin-top:0">Used to open the waiter floor screen. Starting PIN is 4321.</p>
          <div class="form-grid" style="max-width:520px">
            <label class="field"><span>New 4-digit PIN</span><input class="input code-input" name="pin1" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"></label>
            <label class="field"><span>Type it again</span><input class="input code-input" name="pin2" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"></label>
          </div>
          <button class="btn primary" type="submit">Change waiter PIN</button></form>
        <div class="card" style="margin-top:16px"><h3>About this system</h3><p class="muted small" style="margin:0">Cafe Boithok-Khana restaurant system · created by <b>Diptanil Chakraborty</b>.</p></div>
        <div class="card" style="margin-top:16px;border-color:#f3c3ca"><h3>Demo data</h3><p class="muted small">Resets menu, tables, orders and settings to the demo starting point — for everyone connected.</p>
        <button class="btn danger" data-act="reset">${icon('refresh', 16)} Reset demo data</button></div>`;
    },
  };

  const AFTER = {
    sales(el) {
      bindChart(el);
      afterSales(el, () => {
        drawn = false;
        update(store.state);
      });
    },
    async gallery(el) {
      const all = await listSelfies({ all: true }).catch(() => []);
      if (section !== 'gallery' || !el.isConnected) return;
      const pending = all.filter((x) => x.status === 'pending');
      const live = all.filter((x) => x.status === 'approved');
      el.querySelector('#g-pending-n').textContent = pending.length;
      el.querySelector('#g-live-n').textContent = live.length;
      el.querySelector('#g-pending').innerHTML = pending.length ? galleryHtml(pending, { review: true }) : '<p class="muted">No new selfies right now.</p>';
      el.querySelector('#g-live').innerHTML = live.length ? galleryHtml(live, { review: true }) : '<p class="muted">Nothing approved yet.</p>';
    },
    dashboard(el) {
      const host = el.querySelector(".chart-host");
      host.innerHTML = barChart(JSON.parse(host.dataset.hours), Math.max(280, host.clientWidth));
      bindChart(el);
    },
    stars(el, s) {
      const list = el.querySelector('#stars-list');
      const draw = (st) =>
        (list.innerHTML =
          (st.stars || [])
            .map(
              (x) => `<article class="star-card">${x.photo ? `<img src="${esc(x.photo)}" alt="${esc(x.name)}" loading="lazy">` : '<div class="placeholder"><span>★</span></div>'}
              <h4>${esc(x.name)}</h4><p>${esc(x.note)}${x.date ? ' · ' + esc(x.date) : ''}</p>
              <button class="btn sm danger" style="margin-top:10px;align-self:flex-start" data-act="del-star" data-id="${x.id}">${icon('trash', 14)} Remove</button></article>`,
            )
            .join('') || '<p style="color:#b9a99c">No stars yet.</p>');
      draw(s);
      el.querySelector('#star-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        await save((d) => {
          d.stars = d.stars || [];
          d.stars.unshift({ id: rid(6), name: f.name.trim(), note: f.note.trim(), date: f.date.trim(), photo: f.photo.trim() });
          logEvent(d, `🌟 ${f.name.trim()} added to the Star Wall`, 'info');
        });
        e.target.reset();
        draw(store.state);
        confetti(50);
      });
      list.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act="del-star"]');
        if (!b) return;
        e.stopPropagation();
        if (!(await confirmDialog('Remove this star from the wall?', { ok: 'Remove', danger: true }))) return;
        await save((d) => (d.stars = d.stars.filter((x) => x.id !== b.dataset.id)));
        draw(store.state);
      });
    },
    vibe(el) {
      el.querySelector('#media-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        await save((d) => {
          d.settings.greeting = f.greeting.trim();
          d.settings.greetingAudio = f.greetingAudio.trim();
          d.settings.welcomeVideo = f.welcomeVideo.trim();
          d.settings.bgMusic = (f.bgMusic || '').trim();
          d.settings.showUnconfirmed = f.showUnconfirmed === 'on';
          d.settings.hosts = d.settings.hosts.map((h, i) => ({ ...h, name: (f[`h${i}name`] || h.name).trim(), handle: (f[`h${i}handle`] || '').trim().replace(/^@/, ''), photo: '' }));
        });
        toast('Saved ✓', 'ok');
      });
      el.querySelectorAll('[data-vibe]').forEach((form) =>
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(form));
          await save((d) => {
            const v = d.vibe.find((x) => x.id === form.dataset.vibe);
            if (v) Object.assign(v, { title: f.title.trim(), status: f.status, detail: f.detail.trim(), video: f.video.trim(), audio: f.audio.trim() });
          });
          toast('Saved ✓', 'ok');
        }),
      );
    },
    settings(el) {
      el.querySelector('#wtr-pin-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target;
        if (!/^\d{4}$/.test(f.pin1.value)) return toast('PIN must be 4 digits', 'error');
        if (f.pin1.value !== f.pin2.value) return toast('The two PINs don’t match', 'error');
        await save((d) => (d.settings.waiterPin = hashRolePin('waiter', f.pin1.value)));
        f.reset();
        toast('🔐 Waiter PIN changed', 'ok');
      });
      el.querySelector('#mgr-pin-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target;
        if (!/^\d{4}$/.test(f.pin1.value)) return toast('PIN must be 4 digits', 'error');
        if (f.pin1.value !== f.pin2.value) return toast('The two PINs don’t match', 'error');
        await save((d) => (d.settings.managerPin = hashManagerPin(f.pin1.value)));
        f.reset();
        toast('🔐 Manager PIN changed', 'ok');
      });
      el.querySelector('#settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        await save((d) => {
          const st = d.settings;
          for (const k of ['cafeName', 'cafeNameBn', 'tagline', 'since', 'address', 'phone', 'instagram']) st[k] = String(f[k] || '').trim();
          st.instagram = st.instagram.replace(/^@/, '');
          st.wifi = { ssid: f.ssid.trim(), password: f.password.trim() };
          st.taxRate = Math.max(0, Math.min(28, +f.taxRate || 0));
          st.serviceCharge = Math.max(0, Math.min(20, +f.serviceCharge || 0));
          st.rupeesPerPoint = Math.max(1, +f.rupeesPerPoint || 10);
          st.maxCodeAttempts = Math.max(1, Math.min(10, +f.maxCodeAttempts || 3));
          st.autoSendToKitchen = f.autoSendToKitchen === 'on';
          st.approvalMode = f.approvalMode === 'auto' ? 'auto' : 'waiter';
        });
        toast('Settings saved ✓', 'ok');
      });
    },
  };

  // ── item editor ─────────────────────────────────────
  function editItem(id) {
    const s = store.state;
    const m = s.menu.find((x) => x.id === id) || { name: '', cat: s.categories[0].id, tag: '', price: 50, emoji: '☕', desc: '', veg: true, popular: false, spicy: 0, prep: 5, available: true, addons: [], sample: false };
    const sheet = openSheet({
      side: 'center',
      html: `<div class="sheet-head"><h2>${id ? 'Edit item' : 'New item'}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <form id="item-form">
        <div class="form-grid" style="grid-template-columns:80px 1fr">
          <label class="field"><span>Emoji</span><input class="input" name="emoji" value="${esc(m.emoji)}" maxlength="4" style="text-align:center;font-size:1.4rem"></label>
          <label class="field"><span>Name</span><input class="input" name="name" value="${esc(m.name)}" required maxlength="50"></label>
        </div>
        <div class="form-grid" style="grid-template-columns:1fr 1fr">
          <label class="field"><span>Category</span><select class="input" name="cat">${s.categories.map((c) => `<option value="${c.id}" ${c.id === m.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Sub-group</span><input class="input" name="tag" value="${esc(m.tag)}" placeholder="Black / Green / Milk" maxlength="20"></label>
          <label class="field"><span>Price ₹</span><input class="input" type="number" name="price" min="0" max="100000" value="${m.price}" required></label>
          <label class="field"><span>Prep time (min)</span><input class="input" type="number" name="prep" min="1" max="120" value="${m.prep}"></label>
        </div>
        <label class="field"><span>Description</span><textarea class="input" name="desc" maxlength="200">${esc(m.desc)}</textarea></label>
        <label class="field"><span>Photo (optional) — link or file like assets/fries.png. A cut-out PNG looks best; leave empty to use the drawing.</span><input class="input" name="photo" value="${esc(m.photo || '')}" maxlength="500" placeholder="assets/french-fries.png"></label>
        <label class="field"><span>Customisation — one group per line. Start a line with + for “pick any”. Prices like +20.</span>
          <textarea class="input" name="options" rows="4" placeholder="Spice level: Medium, Mild, Spicy&#10;+Add ons: Cheese +20, Mozzarella cheese +40" style="font-family:ui-monospace,monospace;font-size:.85rem">${esc(optionsToText(m.options))}</textarea></label>
        <label class="field"><span>Recipe — one ingredient per line, e.g. “Milk: 120” (units from Inventory)</span>
          <textarea class="input" name="recipe" rows="4" style="font-family:ui-monospace,monospace;font-size:.85rem">${esc(id ? recipeToText(s, m) : '')}</textarea></label>
        <label class="field"><span>Method for the kitchen — one step per line (shown on the cook’s recipe card)</span>
          <textarea class="input" name="method" rows="4" maxlength="1200">${esc(id ? methodFor(m).join('\n') : '')}</textarea></label>
        <label class="field"><span>Allergy info (comma separated)</span><input class="input" name="allergens" value="${esc((m.allergens || []).join(', '))}" placeholder="Dairy, Gluten, Egg, Nuts, Fish, Shellfish, Soy, Mustard"></label>
        <div class="row wrap gap-lg" style="margin-bottom:14px">
          <label class="switch"><input type="checkbox" name="veg" ${m.veg ? 'checked' : ''}> Veg</label>
          <label class="switch"><input type="checkbox" name="popular" ${m.popular ? 'checked' : ''}> Popular</label>
          <label class="switch"><input type="checkbox" name="sample" ${m.sample ? 'checked' : ''}> Sample</label>
          <label class="field" style="margin:0;flex-direction:row;align-items:center"><span>Spicy</span><select class="input" name="spicy" style="width:auto">${[0, 1, 2, 3].map((n) => `<option ${n === m.spicy ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <button class="btn primary block" type="submit">Save item</button>
      </form>`,
    });
    sheet.el.querySelector('#item-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const data = {
        name: f.name.trim(), emoji: f.emoji.trim() || '🍽️', cat: f.cat, tag: f.tag.trim(), price: Math.max(0, +f.price || 0),
        prep: Math.max(1, +f.prep || 5), desc: f.desc.trim(), photo: f.photo.trim(), veg: f.veg === 'on', popular: f.popular === 'on', sample: f.sample === 'on', spicy: +f.spicy || 0,
        options: textToOptions(f.options || ''),
        allergens: String(f.allergens || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10),
        recipe: textToRecipe(store.state, f.recipe || ''),
        method: String(f.method || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12),
      };
      await save((d) => {
        const cur = d.menu.find((x) => x.id === id);
        if (cur) Object.assign(cur, data);
        else d.menu.push({ id: 'm' + rid(6), available: true, addons: [], ...data });
      });
      sheet.close();
      toast('Menu updated ✓', 'ok');
    });
  }

  function addTable() {
    const s = store.state;
    const n = s.tables.length + 1;
    const sheet = openSheet({
      side: 'center',
      html: `<div class="sheet-head"><h2>New table</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <form id="t-form"><label class="field"><span>Name</span><input class="input" name="name" value="Table ${n}" required maxlength="30"></label>
      <div class="form-grid" style="grid-template-columns:1fr 1fr"><label class="field"><span>Seats</span><input class="input" type="number" name="seats" value="4" min="1" max="20"></label>
      <label class="field"><span>Zone</span><input class="input" name="zone" value="${esc(s.tables.at(-1)?.zone || 'Main hall')}" list="zones" maxlength="30"><datalist id="zones">${[...new Set(s.tables.map((t) => t.zone))].map((z) => `<option>${esc(z)}</option>`).join('')}</datalist></label></div>
      <button class="btn primary block" type="submit">Add table</button></form>`,
    });
    sheet.el.querySelector('#t-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      await save((d) => {
        let id;
        let k = d.tables.length + 1;
        do id = 'T' + k++;
        while (d.tables.some((t) => t.id === id));
        d.tables.push({ id, name: f.name.trim(), seats: Math.max(1, +f.seats || 4), zone: f.zone.trim() || 'Main hall', qrToken: rid(8) });
      });
      sheet.close();
    });
  }

  const refreshGallery = () => section === 'gallery' && AFTER.gallery(main);
  window.addEventListener('bk-selfies', refreshGallery);
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-selfie]');
    if (!b) return;
    e.stopPropagation();
    const action = b.dataset.selfie;
    if (action === 'delete' && !(await confirmDialog('Delete this selfie for good?', { ok: 'Delete', danger: true }))) return;
    b.disabled = true;
    try {
      await reviewSelfie(b.dataset.id, action);
      toast(action === 'approve' ? '🌟 Now showing in Upcoming Stars' : action === 'hide' ? 'Hidden from the gallery' : 'Selfie deleted', 'ok');
      refreshGallery();
    } catch (err) {
      b.disabled = false;
      toast(esc(err.message), 'error');
    }
  });

  function cookForm(id) {
    const cook = (store.state.cooks || []).find((c) => c.id === id);
    const sheet = openSheet({
      side: 'center',
      html: `<div class="sheet-head"><h2>${cook ? `New PIN for ${esc(cook.name)}` : 'Add a cook'}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <form id="cook-form">
        ${cook ? '' : `<div class="form-grid" style="grid-template-columns:80px 1fr"><label class="field"><span>Icon</span><select class="input" name="emoji">${['🧑‍🍳', '👨‍🍳', '👩‍🍳', '🥘', '🍜', '☕'].map((e) => `<option>${e}</option>`).join('')}</select></label>
          <label class="field"><span>Name</span><input class="input" name="name" required maxlength="30" placeholder="e.g. Rahul"></label></div>`}
        <label class="field"><span>4-digit PIN</span><input class="input code-input" name="pin" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off"></label>
        <button class="btn primary block" type="submit">${cook ? 'Save PIN' : 'Add cook'}</button></form>`,
    });
    sheet.el.querySelector('#cook-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const pin = f.pin.value.trim();
      if (!/^\d{4}$/.test(pin)) return toast('PIN must be 4 digits', 'error');
      await save((d) => {
        d.cooks = d.cooks || [];
        const c = d.cooks.find((x) => x.id === id);
        if (c) c.pin = hashPin(pin, c.id);
        else d.cooks.push(makeCook(f.name.value, pin, f.emoji.value));
      });
      sheet.close();
      toast(cook ? 'PIN updated ✓' : 'Cook added ✓', 'ok');
    });
  }

  async function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const id = el.dataset.id;
    switch (el.dataset.act) {
      case 'cook-add':
      case 'cook-pin':
        return cookForm(el.dataset.act === 'cook-pin' ? id : null);
      case 'cook-del':
        if (await confirmDialog('Remove this cook? They will no longer be able to log in to the kitchen.', { ok: 'Remove', danger: true })) await save((d) => (d.cooks = (d.cooks || []).filter((c) => c.id !== id)));
        return;
      case 'inv-restock':
      case 'inv-count':
      case 'inv-edit':
      case 'inv-add':
        return inventoryAction(el.dataset.act, id, store.state);
      case 'mode':
        await A.setApproval(el.dataset.mode);
        toast(el.dataset.mode === 'auto' ? '⚡ Direct order is on' : '🔐 Waiter approval is on', 'ok');
        return;
      case 'add-item':
        return editItem(null);
      case 'edit-item':
        return editItem(id);
      case 'del-item':
        if (await confirmDialog('Delete this menu item?', { ok: 'Delete', danger: true })) await save((d) => (d.menu = d.menu.filter((m) => m.id !== id)));
        return;
      case 'add-table':
        return addTable();
      case 'del-table':
        if (A.activeSession(store.state, id)) return toast('Close the table on the floor first', 'error');
        if (await confirmDialog('Delete this table and its QR code?', { ok: 'Delete', danger: true })) await save((d) => (d.tables = d.tables.filter((t) => t.id !== id)));
        return;
      case 'rotate':
        if (await confirmDialog('Make a new QR for this table? Printed copies of the old one will stop working.', { ok: 'Rotate QR' })) {
          await save((d) => {
            const t = d.tables.find((x) => x.id === id);
            t.qrToken = rid(8);
            logEvent(d, `QR rotated for ${t.name}`, 'security', t.id);
          });
          toast('New QR ready — reprint it', 'ok');
        }
        return;
      case 'print':
        return window.print();
      case 'mgr-logout':
        forgetManager();
        toast('🔒 Logged out', 'info', 1400);
        location.hash = '#/';
        return;
      case 'reset':
        if (await confirmDialog('Reset ALL demo data for everyone?', { ok: 'Reset', danger: true })) {
          await resetDemo();
          sessionStorage.clear();
          toast('Demo data reset', 'ok');
          drawn = false;
          update(store.state);
        }
        return;
    }
  }
  root.addEventListener('click', onClick);
  root.addEventListener('change', async (e) => {
    const av = e.target.closest('[data-avail]');
    if (av) {
      await save((d) => {
        const m = d.menu.find((x) => x.id === av.dataset.avail);
        if (m) m.available = av.checked;
      });
      toast(av.checked ? 'Back on the menu' : 'Marked sold out', 'info', 1500);
    }
    const bk = e.target.closest('[data-booking]');
    if (bk) await save((d) => {
      const b = (d.bookings || []).find((x) => x.id === bk.dataset.booking);
      if (b) b.status = bk.value;
    });
  });

  return {
    update,
    unmount() {
      window.removeEventListener('bk-selfies', refreshGallery);
      document.body.classList.remove('is-admin');
    },
  };
}

// Single-series bar chart: revenue per hour. One hue, thin rounded bars,
// recessive grid, per-bar hover tooltip, no legend (title names the series).
function barChart(data, W = 640) {

  const H = 240;
  const pad = { l: 46, r: 8, t: 14, b: 26 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const bw = iw / data.length;
  const barW = Math.min(30, bw * 0.62);
  const y = (v) => pad.t + ih - (v / top) * ih;
  const grid = [];
  for (let v = 0; v <= top; v += step) grid.push(`<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v >= 1000 ? '₹' + v / 1000 + 'k' : '₹' + v}</text>`);
  const bars = data
    .map((d, i) => {
      const x = pad.l + i * bw + (bw - barW) / 2;
      const h = Math.max(0, (d.value / top) * ih);
      const r = Math.min(4, h / 2, barW / 2);
      const yy = pad.t + ih - h;
      const path = h > 0 ? `M${x},${pad.t + ih} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + barW - r} Q${x + barW},${yy} ${x + barW},${yy + r} V${pad.t + ih} Z` : '';
      return `<g data-tip="${esc(d.label)} · ${money(d.value)}" data-x="${x + barW / 2}" data-y="${yy}">
        <rect x="${pad.l + i * bw}" y="${pad.t}" width="${bw}" height="${ih}" fill="transparent"/>
        ${path ? `<path class="bar" d="${path}" fill="var(--red)" style="animation-delay:${i * 40}ms"/>` : ''}
        ${i % 2 === 0 || data.length <= 8 ? `<text x="${pad.l + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(d.label)}</text>` : ''}
      </g>`;
    })
    .join('');
  const table = `<table class="sr-only"><caption>Revenue by hour</caption><tr><th>Hour</th><th>Revenue</th></tr>${data.map((d) => `<tr><td>${esc(d.label)}</td><td>${money(d.value)}</td></tr>`).join('')}</table>`;
  return `<div class="chart" style="position:relative;margin-top:10px"><svg class="chart-bars" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Revenue by hour, last 12 hours">${grid.join('')}${bars}</svg><div class="chart-tip"></div>${table}</div>`;
}

// "Spice level: Medium, Mild" / "+Add ons: Cheese +20" ⇄ option groups
function optionsToText(options = []) {
  return (options || [])
    .map((g) => `${g.multi ? '+' : ''}${g.name}: ${g.choices.map((ch) => ch.name + (ch.price ? ` ${ch.price > 0 ? '+' : ''}${ch.price}` : '')).join(', ')}`)
    .join('\n');
}
function textToOptions(text) {
  return String(text)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.includes(':'))
    .slice(0, 8)
    .map((line) => {
      const multi = line.startsWith('+');
      const [name, rest] = [line.slice(multi ? 1 : 0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1)];
      const choices = rest
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 16)
        .map((x) => {
          const mm = x.match(/^(.*?)\s*([+-]\s*\d+)?$/);
          return { name: mm[1].trim().slice(0, 40), price: mm[2] ? parseInt(mm[2].replace(/\s/g, ''), 10) : 0 };
        })
        .filter((ch) => ch.name);
      return { name: name.slice(0, 30), multi, choices };
    })
    .filter((g) => g.name && g.choices.length);
}

function niceStep(max) {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

function bindChart(el) {
  const chart = el.querySelector('.chart');
  if (!chart) return;
  const svg = chart.querySelector('svg');
  const tip = chart.querySelector('.chart-tip');
  svg.addEventListener('mousemove', (e) => {
    const g = e.target.closest('[data-tip]');
    if (!g) return (tip.style.opacity = 0);
    const box = svg.getBoundingClientRect();
    const scale = box.width / svg.viewBox.baseVal.width;
    tip.textContent = g.dataset.tip;
    tip.style.left = +g.dataset.x * scale + 'px';
    tip.style.top = +g.dataset.y * scale + 'px';
    tip.style.opacity = 1;
  });
  svg.addEventListener('mouseleave', () => (tip.style.opacity = 0));
}
