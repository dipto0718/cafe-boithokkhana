// Restaurant domain logic: table sessions, secure join codes, orders, calls and billing.
import { update, logEvent } from './store.js';
import { rid, randomCode, round2 } from './utils.js';
import { consumeOrder, inStock } from './inventory.js';

// ───────────────────────── queries ─────────────────────────

export function activeSession(s, tableId) {
  return Object.values(s.sessions).find((x) => x.tableId === tableId && x.status === 'active') || null;
}

export function tableById(s, id) {
  return s.tables.find((t) => t.id === id) || null;
}

export function sessionOrders(s, sid) {
  return s.orders.filter((o) => o.sessionId === sid && o.status !== 'cancelled');
}

export function openCalls(s, sid) {
  return s.calls.filter((c) => c.sessionId === sid && !c.resolvedAt);
}

export function pendingRequest(s, tableId) {
  return s.requests.find((r) => r.tableId === tableId && r.status === 'pending') || null;
}

// free | requested | occupied | attention | ready | bill
export function tableStatus(s, tableId) {
  const session = activeSession(s, tableId);
  if (!session) return pendingRequest(s, tableId) ? 'requested' : 'free';
  const calls = openCalls(s, session.id);
  if (calls.some((c) => c.type === 'cash' || c.type === 'bill')) return 'bill';
  if (calls.length) return 'attention';
  if (s.orders.some((o) => o.sessionId === session.id && o.status === 'ready')) return 'ready';
  return 'occupied';
}

export const STATUS_LABEL = {
  free: 'Free',
  requested: 'Wants to order',
  occupied: 'Seated',
  attention: 'Needs you',
  ready: 'Food ready',
  bill: 'Bill / cash',
};

export const CALL_LABEL = {
  waiter: { emoji: '🙋', text: 'wants the waiter' },
  water: { emoji: '💧', text: 'needs water' },
  cutlery: { emoji: '🍴', text: 'needs cutlery / napkins' },
  bill: { emoji: '🧾', text: 'asked for the bill' },
  cash: { emoji: '💵', text: 'paying by cash' },
  security: { emoji: '🛡️', text: 'security alert' },
};

export const ORDER_FLOW = ['placed', 'sent', 'cooking', 'ready', 'served'];
export const ORDER_LABEL = {
  placed: 'Waiting for waiter',
  sent: 'Sent to kitchen',
  cooking: 'Cooking',
  ready: 'Ready — coming to you',
  served: 'Served',
  cancelled: 'Cancelled',
};

// ───────────────────────── billing ─────────────────────────

export function lineTotal(line) {
  const addons = (line.addons || []).reduce((a, x) => a + x.price, 0);
  return (line.price + addons) * line.qty;
}

export function computeBill(s, session) {
  const orders = sessionOrders(s, session.id);
  const lines = orders.flatMap((o) => o.items);
  const subtotal = round2(lines.reduce((a, l) => a + lineTotal(l), 0));
  const service = round2((subtotal * (s.settings.serviceCharge || 0)) / 100);
  const tax = round2((subtotal * (s.settings.taxRate || 0)) / 100);
  const tip = round2((subtotal * (session.tipPct || 0)) / 100);
  const raw = subtotal + service + tax + tip;
  const total = Math.round(raw);
  const paid = round2((session.payments || []).reduce((a, p) => a + p.amount, 0));
  return { lines, subtotal, service, tax, tip, roundOff: round2(total - raw), total, paid, due: Math.max(0, round2(total - paid)) };
}

// Shares for the chosen split mode. Each share has a stable key.
export function computeShares(s, session, bill) {
  const mode = session.split?.mode || 'full';
  let shares = [];
  if (mode === 'equal') {
    const n = Math.max(2, Math.min(12, session.split.n || 2));
    const base = Math.floor(bill.total / n);
    const extra = bill.total - base * n;
    shares = Array.from({ length: n }, (_, i) => ({ key: `equal-${n}-${i + 1}`, label: `Share ${i + 1} of ${n}`, amount: base + (i < extra ? 1 : 0) }));
  } else if (mode === 'items') {
    const groups = new Map();
    for (const l of bill.lines) {
      const who = l.guest || 'Table (shared)';
      groups.set(who, (groups.get(who) || 0) + lineTotal(l));
    }
    const entries = [...groups.entries()];
    let used = 0;
    shares = entries.map(([who, sub], i) => {
      const amount = i === entries.length - 1 ? bill.total - used : Math.round((sub / (bill.subtotal || 1)) * bill.total);
      used += amount;
      return { key: `items-${who}`, label: who, amount, items: bill.lines.filter((l) => (l.guest || 'Table (shared)') === who) };
    });
  } else {
    shares = [{ key: 'full', label: 'Full bill', amount: bill.total }];
  }
  const calls = openCalls(s, session.id);
  for (const sh of shares) {
    sh.payment = (session.payments || []).find((p) => p.shareKey === sh.key) || null;
    sh.cashPending = calls.some((c) => c.type === 'cash' && c.shareKey === sh.key);
  }
  return shares;
}

function closeSession(draft, session, how = 'paid') {
  const bill = computeBill(draft, session);
  session.status = 'closed';
  session.closedAt = Date.now();
  session.closedHow = how;
  for (const c of draft.calls) if (c.sessionId === session.id && !c.resolvedAt) c.resolvedAt = Date.now();
  for (const r of draft.requests) if (r.tableId === session.tableId && r.status === 'pending') r.status = 'expired';
  if (how === 'paid') {
    const methods = [...new Set(session.payments.map((p) => p.method))];
    draft.bills.push({
      id: 'b' + rid(8), sessionId: session.id, tableId: session.tableId,
      subtotal: bill.subtotal, tax: bill.tax, service: bill.service, tip: bill.tip, total: bill.total,
      method: methods.length > 1 ? 'split' : methods[0] || 'cash', guests: session.guests.length || 1, paidAt: Date.now(),
    });
    logEvent(draft, `${tableName(draft, session.tableId)} paid ₹${bill.total} — table is free, code ${session.code} expired`, 'pay', session.tableId);
  } else {
    logEvent(draft, `${tableName(draft, session.tableId)} closed by staff`, 'info', session.tableId);
  }
}

function maybeClose(draft, session) {
  const bill = computeBill(draft, session);
  if (bill.total > 0 && bill.paid >= bill.total - 0.5) closeSession(draft, session, 'paid');
}

function tableName(draft, id) {
  return draft.tables.find((t) => t.id === id)?.name || id;
}

function uniqueCode(draft) {
  const used = new Set(Object.values(draft.sessions).filter((x) => x.status === 'active').map((x) => x.code));
  let code;
  do code = randomCode();
  while (used.has(code));
  return code;
}

function newSession(draft, tableId) {
  const sid = 's' + rid(8);
  draft.sessions[sid] = {
    id: sid, tableId, code: uniqueCode(draft), status: 'active', createdAt: Date.now(),
    guests: [], attempts: {}, blocked: [], payments: [], tipPct: 0, split: { mode: 'full', n: 2 },
  };
  return draft.sessions[sid];
}

// ───────────────────────── guest flow ─────────────────────────

export function requestToOrder(tableId, deviceId, name) {
  return update((d) => {
    if (activeSession(d, tableId)) return { error: 'active' };
    d.requests = d.requests.filter((r) => !(r.deviceId === deviceId && r.tableId === tableId));
    const req = { id: 'r' + rid(8), tableId, deviceId, name, at: Date.now(), status: 'pending' };
    d.requests.push(req);
    if (d.settings.approvalMode === 'auto') {
      // Phone ordering without waiting for the waiter.
      const session = newSession(d, tableId);
      session.guests.push({ deviceId, name, host: true, joinedAt: Date.now() });
      req.status = 'accepted';
      req.sessionId = session.id;
      logEvent(d, `${name} started ordering from their phone at ${tableName(d, tableId)} — code ${session.code}`, 'ok', tableId);
      if (d.requests.length > 60) d.requests = d.requests.slice(-60);
      return { ok: true, auto: true };
    }
    if (d.requests.length > 60) d.requests = d.requests.slice(-60);
    logEvent(d, `${name} asked to order at ${tableName(d, tableId)}`, 'request', tableId);
    return { ok: true, id: req.id };
  });
}

export function cancelRequest(reqId) {
  return update((d) => {
    const r = d.requests.find((x) => x.id === reqId);
    if (r && r.status === 'pending') r.status = 'cancelled';
  });
}

export function acceptRequest(reqId) {
  return update((d) => {
    const r = d.requests.find((x) => x.id === reqId);
    if (!r || r.status !== 'pending') return;
    let session = activeSession(d, r.tableId);
    if (!session) session = newSession(d, r.tableId);
    if (!session.guests.some((g) => g.deviceId === r.deviceId)) {
      session.guests.push({ deviceId: r.deviceId, name: r.name, host: session.guests.length === 0, joinedAt: Date.now() });
    }
    r.status = 'accepted';
    r.sessionId = session.id;
    for (const other of d.requests) if (other.tableId === r.tableId && other.status === 'pending') other.status = 'expired';
    logEvent(d, `Waiter confirmed ${r.name} at ${tableName(d, r.tableId)} — code ${session.code}`, 'ok', r.tableId);
  });
}

export function denyRequest(reqId) {
  return update((d) => {
    const r = d.requests.find((x) => x.id === reqId);
    if (!r || r.status !== 'pending') return;
    r.status = 'denied';
    logEvent(d, `Request at ${tableName(d, r.tableId)} denied — nobody at the table`, 'security', r.tableId);
  });
}

export function joinWithCode(tableId, deviceId, name, code) {
  return update((d) => {
    const session = activeSession(d, tableId);
    if (!session) return { error: 'closed' };
    const max = d.settings.maxCodeAttempts || 3;
    if (session.blocked.includes(deviceId)) return { error: 'blocked' };
    if (String(code).trim() !== session.code) {
      session.attempts[deviceId] = (session.attempts[deviceId] || 0) + 1;
      const left = max - session.attempts[deviceId];
      if (left <= 0) {
        session.blocked.push(deviceId);
        d.calls.push({ id: rid(8), tableId, sessionId: session.id, type: 'security', note: `Device blocked after ${max} wrong codes`, at: Date.now(), resolvedAt: null });
        logEvent(d, `🛡️ Device blocked at ${tableName(d, tableId)} after ${max} wrong codes`, 'security', tableId);
        return { error: 'blocked' };
      }
      return { error: 'wrong', left };
    }
    if (!session.guests.some((g) => g.deviceId === deviceId)) {
      session.guests.push({ deviceId, name, host: session.guests.length === 0, joinedAt: Date.now() });
      logEvent(d, `${name} joined ${tableName(d, tableId)} with the table code`, 'ok', tableId);
    }
    return { ok: true };
  });
}

export function placeOrder(sessionId, lines, by, guestName) {
  return update((d) => {
    const session = d.sessions[sessionId];
    if (!session || session.status !== 'active') return { error: 'closed' };
    if ((session.payments || []).length) return { error: 'locked' };
    const outOfStock = [];
    const valid = lines
      .map((l) => {
        const m = d.menu.find((x) => x.id === l.menuId);
        if (!m || !m.available) return null;
        const qty = Math.max(1, Math.min(20, l.qty | 0));
        if (!inStock(d, m, qty)) {
          outOfStock.push(m.name);
          return null;
        }
        const base = { menuId: m.id, qty, note: String(l.note || '').slice(0, 140), guest: l.guest || guestName || '', deviceId: l.deviceId || '' };
        // Combo deal line: priced from the parent dish's deal, never from the client.
        if (l.dealFor) {
          const parent = d.menu.find((x) => x.id === l.dealFor);
          if (!parent?.deal || parent.deal.menuId !== m.id) return null;
          return { ...base, name: `${m.name} (combo)`, price: parent.deal.price, addons: [], dealFor: parent.id };
        }
        return { ...base, name: m.name, price: m.price, addons: validChoices(m, l.addons) };
      })
      .filter(Boolean);
    // A combo price only applies alongside its dish in the same order.
    for (const l of valid.filter((x) => x.dealFor)) {
      const parentQty = valid.filter((x) => x.menuId === l.dealFor && !x.dealFor).reduce((a, x) => a + x.qty, 0);
      l.qty = Math.min(l.qty, parentQty);
    }
    for (let i = valid.length - 1; i >= 0; i--) if (valid[i].qty <= 0) valid.splice(i, 1);
    if (outOfStock.length) return { error: 'stock', items: outOfStock };
    if (!valid.length) return { error: 'empty' };
    d.seq.order += 1;
    const auto = d.settings.autoSendToKitchen;
    const order = {
      id: 'o' + rid(8), no: d.seq.order, sessionId, tableId: session.tableId, items: valid,
      status: auto ? 'sent' : 'placed', by, placedAt: Date.now(), sentAt: auto ? Date.now() : null, startedAt: null, readyAt: null, servedAt: null,
    };
    d.orders.push(order);
    if (auto) consumeOrder(d, order);
    logEvent(d, `New order #${order.no} from ${tableName(d, session.tableId)} (${valid.reduce((a, l) => a + l.qty, 0)} items)`, 'order', session.tableId);
    return { ok: true, no: order.no };
  });
}

// Keep only choices that exist on the dish (prices come from the menu) and at
// most one choice per single-select group.
export function validChoices(m, picked = []) {
  const out = [];
  const seen = new Set();
  for (const a of picked || []) {
    const g = (m.options || []).find((x) => x.name === a.group);
    const ch = g?.choices.find((x) => x.name === a.name);
    if (!g || !ch) continue;
    if (!g.multi) {
      if (seen.has(g.name)) continue;
      seen.add(g.name);
    }
    if (out.some((x) => x.group === g.name && x.name === ch.name)) continue;
    out.push({ group: g.name, name: ch.name, price: ch.price });
  }
  return out;
}

const STAMP = { sent: 'sentAt', cooking: 'startedAt', ready: 'readyAt', served: 'servedAt' };

// `by` = the cook (kitchen login) who moved the ticket, kept on the order.
export function setOrderStatus(orderId, status, by = '') {
  return update((d) => {
    const o = d.orders.find((x) => x.id === orderId);
    if (!o) return;
    o.status = status;
    if (by && status === 'cooking') o.startedBy = by;
    if (by && status === 'ready') o.readyBy = by;
    // Keep the first timestamp on undo/recall so kitchen timers stay honest.
    if (STAMP[status] && (!o[STAMP[status]] || status === 'ready' || status === 'served')) o[STAMP[status]] = Date.now();
    // Ingredients come off the stock when the kitchen gets the ticket; a cancel puts them back.
    if (['sent', 'cooking', 'ready', 'served'].includes(status)) consumeOrder(d, o, -1);
    if (status === 'cancelled') consumeOrder(d, o, +1);
    if (status === 'ready') logEvent(d, `Order #${o.no} is ready for ${tableName(d, o.tableId)}${by ? ` — ${by}` : ''}`, 'ready', o.tableId);
    if (status === 'cancelled') logEvent(d, `Order #${o.no} cancelled`, 'info', o.tableId);
  });
}

export function sendAllPlaced() {
  return update((d) => {
    for (const o of d.orders) if (o.status === 'placed') {
      o.status = 'sent';
      o.sentAt = Date.now();
      consumeOrder(d, o, -1);
    }
  });
}

export function callWaiter(sessionId, type, extra = {}) {
  return update((d) => {
    const session = d.sessions[sessionId];
    if (!session || session.status !== 'active') return;
    if (type !== 'cash' && d.calls.some((c) => c.sessionId === sessionId && c.type === type && !c.resolvedAt)) return;
    d.calls.push({ id: rid(8), tableId: session.tableId, sessionId, type, at: Date.now(), resolvedAt: null, ...extra });
    logEvent(d, `${tableName(d, session.tableId)} ${CALL_LABEL[type]?.text || 'called'}`, 'call', session.tableId);
  });
}

export function resolveCall(callId) {
  return update((d) => {
    const c = d.calls.find((x) => x.id === callId);
    if (c && !c.resolvedAt) c.resolvedAt = Date.now();
    if (d.calls.length > 200) d.calls = d.calls.filter((x) => !x.resolvedAt || Date.now() - x.resolvedAt < 3600e3);
  });
}

export function setTip(sessionId, pct) {
  return update((d) => {
    const s = d.sessions[sessionId];
    if (s && !s.payments.length) s.tipPct = pct;
  });
}

export function setSplit(sessionId, mode, n) {
  return update((d) => {
    const s = d.sessions[sessionId];
    if (s && !s.payments.length) s.split = { mode, n: Math.max(2, Math.min(12, n || s.split?.n || 2)) };
  });
}

export function payShare(sessionId, shareKey, method, payer) {
  return update((d) => {
    const session = d.sessions[sessionId];
    if (!session || session.status !== 'active') return { error: 'closed' };
    const bill = computeBill(d, session);
    const share = computeShares(d, session, bill).find((x) => x.key === shareKey);
    if (!share || share.payment) return { error: 'paid' };
    if (method === 'cash') {
      if (!share.cashPending) d.calls.push({ id: rid(8), tableId: session.tableId, sessionId, type: 'cash', shareKey, amount: share.amount, label: share.label, at: Date.now(), resolvedAt: null });
      logEvent(d, `${tableName(d, session.tableId)} will pay ₹${share.amount} cash`, 'call', session.tableId);
      return { ok: true, cash: true };
    }
    session.payments.push({ id: rid(8), shareKey, amount: share.amount, method, payer, at: Date.now() });
    maybeClose(d, session);
    return { ok: true };
  });
}

export function collectCash(callId) {
  return update((d) => {
    const c = d.calls.find((x) => x.id === callId);
    if (!c || c.resolvedAt) return;
    c.resolvedAt = Date.now();
    const session = d.sessions[c.sessionId];
    if (!session || session.status !== 'active') return;
    if (!session.payments.some((p) => p.shareKey === c.shareKey)) {
      session.payments.push({ id: rid(8), shareKey: c.shareKey, amount: c.amount, method: 'cash', payer: 'waiter', at: Date.now() });
    }
    maybeClose(d, session);
  });
}

// Waiter collects whatever is still due in cash and frees the table.
export function settleAndClose(sessionId) {
  return update((d) => {
    const session = d.sessions[sessionId];
    if (!session || session.status !== 'active') return;
    const bill = computeBill(d, session);
    if (bill.total === 0) return closeSession(d, session, 'void');
    if (bill.due > 0) session.payments.push({ id: rid(8), shareKey: 'waiter-' + rid(4), amount: bill.due, method: 'cash', payer: 'waiter', at: Date.now() });
    closeSession(d, session, 'paid');
  });
}

export function voidSession(sessionId) {
  return update((d) => {
    const session = d.sessions[sessionId];
    if (session && session.status === 'active') closeSession(d, session, 'void');
  });
}

export function seatWalkIn(tableId) {
  return update((d) => {
    if (activeSession(d, tableId)) return;
    const s = newSession(d, tableId);
    for (const r of d.requests) if (r.tableId === tableId && r.status === 'pending') r.status = 'expired';
    logEvent(d, `Walk-in seated at ${tableName(d, tableId)} — code ${s.code}`, 'ok', tableId);
  });
}

export function newCode(sessionId) {
  return update((d) => {
    const s = d.sessions[sessionId];
    if (!s || s.status !== 'active') return;
    s.code = uniqueCode(d);
    s.attempts = {};
    logEvent(d, `New join code for ${tableName(d, s.tableId)}`, 'security', s.tableId);
  });
}

export function unblockAll(sessionId) {
  return update((d) => {
    const s = d.sessions[sessionId];
    if (!s) return;
    s.blocked = [];
    s.attempts = {};
  });
}

export function submitReview(review) {
  return update((d) => {
    d.reviews.unshift({ id: rid(8), at: Date.now(), ...review, comment: String(review.comment || '').slice(0, 400), name: String(review.name || 'Guest').slice(0, 40) });
    logEvent(d, `New ${review.rating}★ review${review.name ? ' from ' + review.name : ''}`, 'review', review.tableId);
  });
}

export function postScore(sessionId, name, score) {
  return update((d) => {
    const s = d.sessions[sessionId];
    if (!s) return;
    s.scores = s.scores || {};
    s.scores[name] = Math.max(s.scores[name] || 0, score | 0);
  });
}

export function setApproval(mode) {
  return update((d) => {
    d.settings.approvalMode = mode === 'auto' ? 'auto' : 'waiter';
    logEvent(d, mode === 'auto' ? '📱 Phones can now order without waiter approval' : '🔐 Waiter approval switched on for new tables', 'security');
  });
}

export function addBooking(b) {
  return update((d) => {
    d.bookings = d.bookings || [];
    d.bookings.unshift({
      id: rid(8), at: Date.now(), status: 'new',
      name: String(b.name || '').slice(0, 60), phone: String(b.phone || '').slice(0, 20),
      date: String(b.date || '').slice(0, 20), guests: Math.max(1, Math.min(d.settings.maxPartyGuests || 15, b.guests | 0)),
      occasion: String(b.occasion || '').slice(0, 40), note: String(b.note || '').slice(0, 300),
    });
    logEvent(d, `🎉 New celebration enquiry: ${b.occasion || 'party'} for ${b.guests} on ${b.date}`, 'booking');
  });
}

export function addPoints(phone, name, amount) {
  return update((d) => {
    const key = String(phone).replace(/\D/g, '').slice(-10);
    if (key.length !== 10) return { error: 'phone' };
    const earned = Math.floor(amount / (d.settings.rupeesPerPoint || 10));
    const m = d.members[key] || { name: name || 'Member', points: 0 };
    m.points += earned;
    if (name) m.name = name;
    d.members[key] = m;
    return { ok: true, earned, total: m.points };
  });
}
