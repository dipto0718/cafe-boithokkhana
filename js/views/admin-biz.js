// Manager → Inventory and Sales & Profit.
import { update as save } from '../store.js';
import { lineTotal } from '../actions.js';
import { dishCost, lineCost, restock, setCount, recipeOf, ymd } from '../inventory.js';
import { esc, icon, money, timeAgo, rid } from '../utils.js';
import { openSheet, toast } from '../ui.js';

const DAY = 864e5;
const fmtQty = (q, unit) => `${Math.round(q * 10) / 10} ${unit}`;
const pct = (x) => `${Math.round(x * 1000) / 10}%`;
const costMapOf = (s) => Object.fromEntries((s.inventory?.items || []).map((i) => [i.id, i.cost]));

export function lowStock(s) {
  return (s.inventory?.items || []).filter((i) => i.stock <= i.reorder);
}

// ═══════════════ Sales & profit ═══════════════
function midnight(t = Date.now()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function salesReport(s, period = '7d') {
  const today0 = midnight();
  const days = period === 'today' ? 1 : period === '30d' ? 30 : 7;
  const start = today0 - (days - 1) * DAY;
  const map = costMapOf(s);
  const menuById = Object.fromEntries(s.menu.map((m) => [m.id, m]));
  const per = new Map(); // menuId → { qty, gross, cost }
  const bump = (id, qty, gross, cost) => {
    const r = per.get(id) || { qty: 0, gross: 0, cost: 0 };
    r.qty += qty;
    r.gross += gross;
    r.cost += cost;
    per.set(id, r);
  };
  const buckets = new Map(); // label → { gross, cost }
  const addBucket = (key, label, gross, cost) => {
    const b = buckets.get(key) || { label, gross: 0, cost: 0 };
    b.gross += gross;
    b.cost += cost;
    buckets.set(key, b);
  };
  let orders = 0;

  // Past days: compact history (one entry per day).
  for (const h of s.history || []) {
    const t = new Date(h.d + 'T12:00:00').getTime();
    if (t < start || t >= today0) continue;
    orders += h.o;
    let g = 0;
    let c = 0;
    for (const [id, qty] of Object.entries(h.items)) {
      const m = menuById[id];
      if (!m) continue;
      const gross = qty * m.price;
      const cost = qty * dishCost(s, m, map);
      g += gross;
      c += cost;
      bump(id, qty, gross, cost);
    }
    addBucket(h.d, new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), g, c);
  }

  // Today: live orders that reached the kitchen.
  const live = s.orders.filter((o) => o.placedAt >= today0 && !['cancelled', 'placed'].includes(o.status));
  const liveSessions = new Set();
  for (const o of live) {
    liveSessions.add(o.sessionId);
    let g = 0;
    let c = 0;
    for (const l of o.items) {
      const gross = lineTotal(l);
      const cost = lineCost(s, l, map);
      g += gross;
      c += cost;
      bump(l.menuId, l.qty, gross, cost);
    }
    const key = period === 'today' ? 'h' + new Date(o.placedAt).getHours() : ymd(new Date(today0));
    const label = period === 'today' ? new Date(o.placedAt).toLocaleTimeString('en-IN', { hour: 'numeric' }) : 'Today';
    addBucket(key, label, g, c);
  }
  orders += liveSessions.size;

  const gross = [...per.values()].reduce((a, r) => a + r.gross, 0);
  const cost = [...per.values()].reduce((a, r) => a + r.cost, 0);
  const rate = s.settings.taxRate || 0;
  const gst = rate ? (gross * rate) / 100 : s.settings.gstInclusive ? (gross * 5) / 105 : 0;
  const net = rate ? gross : gross - gst;
  const profit = net - cost;

  // GST share applies equally to every dish (prices include GST).
  const netShare = gross ? net / gross : 1;
  const items = [...per.entries()]
    .map(([id, r]) => {
      const m = menuById[id];
      const n = r.gross * netShare;
      return { id, name: m?.name || id, cat: m?.cat, qty: r.qty, net: n, cost: r.cost, profit: n - r.cost, margin: n ? (n - r.cost) / n : 0 };
    })
    .sort((a, b) => b.profit - a.profit);

  const cats = s.categories
    .map((c) => {
      const list = items.filter((i) => i.cat === c.id);
      return { name: c.name, emoji: c.emoji, net: list.reduce((a, i) => a + i.net, 0), profit: list.reduce((a, i) => a + i.profit, 0) };
    })
    .filter((c) => c.net > 0)
    .sort((a, b) => b.profit - a.profit);

  // keep series in time order, fill empty days
  let series;
  if (period === 'today') {
    series = [...buckets.entries()].sort((a, b) => +a[0].slice(1) - +b[0].slice(1)).map(([, b]) => b);
  } else {
    series = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today0 - i * DAY);
      const key = ymd(d);
      series.push(buckets.get(key) || { label: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), gross: 0, cost: 0 });
    }
  }
  series = series.map((b) => ({ label: b.label, net: b.gross * netShare, cost: b.cost }));

  const purchases = (s.inventory?.purchases || []).filter((p) => p.at >= start).reduce((a, p) => a + p.amount, 0);
  return { gross, gst, net, cost, profit, margin: net ? profit / net : 0, orders, avg: orders ? gross / orders : 0, items, cats, series, purchases, days };
}

let period = '7d';

export function renderSales(s) {
  const r = salesReport(s, period);
  const kpi = (i, label, val, sub = '') => `<div class="kpi" style="--i:${i}"><div class="k-label">${label}</div><div class="k-val">${val}</div>${sub ? `<div class="tiny muted">${sub}</div>` : ''}</div>`;
  const low = r.items.filter((i) => i.qty >= 3 && i.margin < 0.55).sort((a, b) => a.margin - b.margin).slice(0, 5);
  const topCat = Math.max(1, ...r.cats.map((c) => c.profit));
  return `<div class="row between wrap gap" style="margin-bottom:14px"><div><h1 style="margin:0">Sales & Profit</h1>
      <p class="muted small" style="margin:0">Food cost comes from each dish’s recipe × ingredient prices in Inventory. Menu prices include GST.</p></div>
      <div class="seg" style="min-width:300px">${[['today', 'Today'], ['7d', '7 days'], ['30d', '30 days']].map(([k, l]) => `<button class="${period === k ? 'active' : ''}" data-act="period" data-period="${k}">${l}</button>`).join('')}</div></div>
    <div class="kpis">
      ${kpi(0, 'Sales (incl. GST)', money(Math.round(r.gross)), `${r.orders} orders · avg ${money(Math.round(r.avg))}`)}
      ${kpi(1, 'GST collected', money(Math.round(r.gst)), 'payable to government')}
      ${kpi(2, 'Net sales', money(Math.round(r.net)))}
      ${kpi(3, 'Food cost', money(Math.round(r.cost)), `${pct(r.net ? r.cost / r.net : 0)} of net sales`)}
      ${kpi(4, 'Gross profit', `<span style="color:var(--green)">${money(Math.round(r.profit))}</span>`, `margin ${pct(r.margin)}`)}
      ${kpi(5, 'Stock purchased', money(Math.round(r.purchases)), 'restocks in this period')}
    </div>
    <div class="card"><div class="row between wrap gap"><h3 style="margin:0">${period === 'today' ? 'Today by hour' : `Last ${r.days} days`}</h3>
      <div class="legend"><span><i style="background:#C9B8A6"></i>Food cost</span><span><i style="background:#1F9D63"></i>Profit</span><span class="muted">bar = net sales</span></div></div>
      <div class="chart-host" data-series="${esc(JSON.stringify(r.series))}"></div></div>
    <div class="grid-2" style="margin-top:16px">
      <div class="card"><h3>Most profitable dishes</h3>
        <div class="table-wrap" style="border:0"><table class="data"><thead><tr><th>Dish</th><th>Sold</th><th>Net sales</th><th>Cost</th><th>Profit</th><th>Margin</th></tr></thead><tbody>
        ${r.items
          .slice(0, 12)
          .map((i) => `<tr><td><b>${esc(i.name)}</b></td><td>${i.qty}</td><td>${money(Math.round(i.net))}</td><td class="muted">${money(Math.round(i.cost))}</td><td><b style="color:var(--green)">${money(Math.round(i.profit))}</b></td>
            <td style="min-width:90px"><div class="bar-bg" style="height:6px;border-radius:9px;background:var(--paper-2);overflow:hidden"><div style="height:100%;width:${Math.max(0, Math.min(100, i.margin * 100))}%;background:${i.margin < 0.55 ? 'var(--orange)' : 'var(--green)'}"></div></div><span class="tiny">${pct(i.margin)}</span></td></tr>`)
          .join('') || '<tr><td colspan="6" class="muted">No sales in this period yet.</td></tr>'}
        </tbody></table></div></div>
      <div class="col gap">
        <div class="card"><h3>Profit by category</h3>${
          r.cats.map((c) => `<div class="top-item"><span style="width:22px">${c.emoji}</span><div class="grow"><div class="row between"><span>${esc(c.name)}</span><b>${money(Math.round(c.profit))}</b></div><div class="bar-bg"><div class="bar-fg" style="width:${(c.profit / topCat) * 100}%;background:var(--green)"></div></div></div></div>`).join('') || '<p class="muted">No sales yet.</p>'
        }</div>
        <div class="card"><h3>⚠️ Low-margin dishes</h3><p class="small muted" style="margin-top:0">Under 55% margin — consider a price or recipe check.</p>${
          low.map((i) => `<div class="sum-row"><span>${esc(i.name)}</span><b style="color:var(--orange)">${pct(i.margin)}</b></div>`).join('') || '<p class="small muted">All dishes are above 55% 👍</p>'
        }</div>
      </div>
    </div>`;
}

export function afterSales(el, onChange) {
  const host = el.querySelector('.chart-host');
  if (host) {
    const series = JSON.parse(host.dataset.series);
    host.innerHTML = stackedChart(series, Math.max(300, host.clientWidth));
    bindStackTips(host);
  }
  el.querySelectorAll('[data-period]').forEach((b) =>
    b.addEventListener('click', () => {
      period = b.dataset.period;
      onChange();
    }),
  );
}

// Stacked bars: food cost (muted) + profit (green) = net sales. One axis.
function stackedChart(data, W) {
  const H = 250;
  const pad = { l: 52, r: 8, t: 14, b: 28 };
  const max = Math.max(1, ...data.map((d) => d.net));
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = (raw / pow <= 1 ? 1 : raw / pow <= 2 ? 2 : raw / pow <= 5 ? 5 : 10) * pow;
  const top = Math.ceil(max / step) * step;
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const bw = iw / Math.max(1, data.length);
  const barW = Math.max(4, Math.min(28, bw * 0.62));
  const y = (v) => pad.t + ih - (v / top) * ih;
  const every = Math.ceil(data.length / Math.floor(iw / 56));
  let out = '';
  for (let v = 0; v <= top; v += step)
    out += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${v >= 1000 ? '₹' + Math.round(v / 100) / 10 + 'k' : '₹' + v}</text>`;
  data.forEach((d, i) => {
    const x = pad.l + i * bw + (bw - barW) / 2;
    const cost = Math.max(0, Math.min(d.cost, d.net));
    const profit = Math.max(0, d.net - cost);
    const hc = (cost / top) * ih;
    const hp = (profit / top) * ih;
    const base = pad.t + ih;
    const r = Math.min(4, barW / 2, hp / 2);
    const tip = `${d.label} · Net ${money(Math.round(d.net))} · Cost ${money(Math.round(cost))} · Profit ${money(Math.round(profit))}`;
    out += `<g data-tip="${esc(tip)}" data-x="${x + barW / 2}" data-y="${base - hc - hp}">
      <rect x="${pad.l + i * bw}" y="${pad.t}" width="${bw}" height="${ih}" fill="transparent"/>
      ${hc > 0 ? `<rect class="bar" x="${x}" y="${base - hc}" width="${barW}" height="${hc}" fill="#C9B8A6" style="animation-delay:${i * 25}ms"/>` : ''}
      ${hp > 0 ? `<path class="bar" d="M${x},${base - hc - 1} V${base - hc - hp + r} Q${x},${base - hc - hp} ${x + r},${base - hc - hp} H${x + barW - r} Q${x + barW},${base - hc - hp} ${x + barW},${base - hc - hp + r} V${base - hc - 1} Z" fill="#1F9D63" style="animation-delay:${i * 25}ms"/>` : ''}
      ${i % every === 0 ? `<text x="${pad.l + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(d.label)}</text>` : ''}
    </g>`;
  });
  const table = `<table class="sr-only"><caption>Net sales, food cost and profit</caption><tr><th>Period</th><th>Net sales</th><th>Food cost</th><th>Profit</th></tr>${data.map((d) => `<tr><td>${esc(d.label)}</td><td>${money(Math.round(d.net))}</td><td>${money(Math.round(d.cost))}</td><td>${money(Math.round(d.net - d.cost))}</td></tr>`).join('')}</table>`;
  return `<div class="chart" style="position:relative;margin-top:10px"><svg class="chart-bars" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Net sales split into food cost and profit">${out}</svg><div class="chart-tip"></div>${table}</div>`;
}

function bindStackTips(host) {
  const svg = host.querySelector('svg');
  const tip = host.querySelector('.chart-tip');
  if (!svg) return;
  svg.addEventListener('mousemove', (e) => {
    const g = e.target.closest('[data-tip]');
    if (!g) return (tip.style.opacity = 0);
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    tip.textContent = g.dataset.tip;
    tip.style.left = +g.dataset.x * scale + 'px';
    tip.style.top = +g.dataset.y * scale + 'px';
    tip.style.opacity = 1;
  });
  svg.addEventListener('mouseleave', () => (tip.style.opacity = 0));
}

// ═══════════════ Inventory ═══════════════
export function renderInventory(s) {
  const inv = s.inventory || { items: [], moves: [], purchases: [] };
  const value = inv.items.reduce((a, i) => a + Math.max(0, i.stock) * i.cost, 0);
  const low = lowStock(s);
  const weekBuy = inv.purchases.filter((p) => p.at > Date.now() - 7 * DAY).reduce((a, p) => a + p.amount, 0);
  const name = (id) => inv.items.find((i) => i.id === id)?.name || id;
  const unit = (id) => inv.items.find((i) => i.id === id)?.unit || '';
  return `<div class="row between wrap gap" style="margin-bottom:14px"><div><h1 style="margin:0">Inventory</h1>
      <p class="muted small" style="margin:0">Stock goes down automatically when the kitchen gets an order, and comes back if an order is cancelled.</p></div>
      <button class="btn primary" data-act="inv-add">${icon('plus', 16)} Add ingredient</button></div>
    <div class="kpis">
      <div class="kpi"><div class="k-label">Stock value</div><div class="k-val">${money(Math.round(value))}</div></div>
      <div class="kpi"><div class="k-label">Ingredients</div><div class="k-val">${inv.items.length}</div></div>
      <div class="kpi"><div class="k-label">Low stock</div><div class="k-val" style="color:${low.length ? 'var(--red)' : 'var(--green)'}">${low.length}</div></div>
      <div class="kpi"><div class="k-label">Bought this week</div><div class="k-val">${money(Math.round(weekBuy))}</div></div>
    </div>
    ${
      low.length
        ? `<div class="card low-card"><b>⚠️ Running low — reorder soon</b><div class="row wrap gap-sm" style="margin-top:8px">${low
            .map((i) => `<button class="chip" data-act="inv-restock" data-id="${i.id}">${esc(i.name)} · ${fmtQty(i.stock, i.unit)} ${icon('plus', 13)}</button>`)
            .join('')}</div></div>`
        : ''
    }
    <div class="table-wrap" style="margin-top:14px"><table class="data"><thead><tr><th>Ingredient</th><th>In stock</th><th>Reorder at</th><th>₹ / unit</th><th>Value</th><th></th></tr></thead><tbody>
    ${inv.items
      .map((i) => {
        const full = Math.max(i.reorder * 4, i.stock, 1);
        const lowNow = i.stock <= i.reorder;
        return `<tr class="${lowNow ? 'row-low' : ''}"><td><b>${esc(i.name)}</b></td>
          <td style="min-width:150px"><div class="row gap-sm"><b>${fmtQty(i.stock, i.unit)}</b>${lowNow ? '<span class="badge red">Low</span>' : ''}</div>
            <div class="stock-bar"><span style="width:${Math.max(2, Math.min(100, (i.stock / full) * 100))}%;background:${lowNow ? 'var(--red)' : i.stock <= i.reorder * 2 ? 'var(--orange)' : 'var(--green)'}"></span></div></td>
          <td class="muted">${fmtQty(i.reorder, i.unit)}</td><td>${money(i.cost)}</td><td>${money(Math.round(Math.max(0, i.stock) * i.cost))}</td>
          <td style="white-space:nowrap"><button class="btn sm green" data-act="inv-restock" data-id="${i.id}">${icon('plus', 14)} Restock</button>
            <button class="btn sm" data-act="inv-count" data-id="${i.id}">Count</button>
            <button class="icon-btn" style="width:32px;height:32px" data-act="inv-edit" data-id="${i.id}" aria-label="Edit">${icon('edit', 14)}</button></td></tr>`;
      })
      .join('')}
    </tbody></table></div>
    <div class="grid-2" style="margin-top:16px">
      <div class="card"><h3>Recent stock movements</h3><ul class="feed">${
        inv.moves
          .slice(0, 30)
          .map((m) => `<li><span class="muted tiny" style="min-width:70px">${timeAgo(m.at)}</span><span class="grow">${esc(name(m.item))}</span><b style="color:${m.delta < 0 ? 'var(--red)' : 'var(--green)'}">${m.delta > 0 ? '+' : ''}${fmtQty(m.delta, unit(m.item))}</b><span class="tiny muted" style="min-width:110px;text-align:right">${esc(m.reason)}</span></li>`)
          .join('') || '<li class="muted">No movements yet — they appear as orders reach the kitchen.</li>'
      }</ul></div>
      <div class="card"><h3>Purchases</h3><ul class="feed">${
        inv.purchases.slice(0, 20).map((p) => `<li><span class="muted tiny" style="min-width:70px">${timeAgo(p.at)}</span><span class="grow">${esc(name(p.item))} · ${fmtQty(p.qty, unit(p.item))}</span><b>${money(p.amount)}</b></li>`).join('') || '<li class="muted">No purchases recorded yet.</li>'
      }</ul></div>
    </div>`;
}

export async function inventoryAction(act, id, s) {
  const inv = s.inventory;
  const it = inv?.items.find((x) => x.id === id);
  if (act === 'inv-restock' && it) {
    const sheet = openSheet({
      side: 'center',
      html: `<div class="sheet-head"><h2>Restock ${esc(it.name)}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <p class="muted small">In stock now: <b>${fmtQty(it.stock, it.unit)}</b></p>
      <form id="rs-form"><div class="form-grid" style="grid-template-columns:1fr 1fr">
        <label class="field"><span>Quantity bought (${esc(it.unit)})</span><input class="input" type="number" name="qty" min="0.1" step="any" required value="${it.reorder * 2}"></label>
        <label class="field"><span>₹ per ${esc(it.unit)}</span><input class="input" type="number" name="cost" min="0" step="any" value="${it.cost}"></label></div>
        <label class="field"><span>Note (supplier, bill no.)</span><input class="input" name="note" maxlength="60"></label>
        <p class="small" id="rs-total"></p>
        <button class="btn green block" type="submit">${icon('check', 16)} Add to stock</button></form>`,
    });
    const f = sheet.el.querySelector('#rs-form');
    const total = () => (sheet.el.querySelector('#rs-total').innerHTML = `Purchase total: <b>${money(Math.round((+f.qty.value || 0) * (+f.cost.value || 0) * 100) / 100)}</b>`);
    f.addEventListener('input', total);
    total();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      await save((d) => restock(d, id, +f.qty.value, +f.cost.value, f.note.value.trim() ? `Restock · ${f.note.value.trim()}` : 'Restock'));
      sheet.close();
      toast(`📦 ${esc(it.name)} restocked`, 'ok');
    });
  }
  if (act === 'inv-count' && it) {
    const sheet = openSheet({
      side: 'center',
      html: `<div class="sheet-head"><h2>Stock count · ${esc(it.name)}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <p class="muted small">The app thinks there is <b>${fmtQty(it.stock, it.unit)}</b>. Enter what you actually counted — the difference is logged.</p>
      <form id="ct-form"><label class="field"><span>Counted (${esc(it.unit)})</span><input class="input" type="number" name="count" min="0" step="any" required value="${it.stock}"></label>
      <button class="btn primary block" type="submit">Save count</button></form>`,
    });
    sheet.el.querySelector('#ct-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await save((d) => setCount(d, id, +e.target.count.value));
      sheet.close();
      toast('Stock count saved', 'ok');
    });
  }
  if (act === 'inv-edit' || act === 'inv-add') {
    const cur = it || { name: '', unit: 'g', stock: 0, reorder: 0, cost: 0 };
    const sheet = openSheet({
      side: 'center',
      html: `<div class="sheet-head"><h2>${it ? 'Edit ingredient' : 'New ingredient'}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <form id="ie-form"><label class="field"><span>Name</span><input class="input" name="name" required maxlength="40" value="${esc(cur.name)}"></label>
        <div class="form-grid" style="grid-template-columns:1fr 1fr">
          <label class="field"><span>Unit</span><select class="input" name="unit">${['g', 'ml', 'pcs', 'scoop', 'kg', 'L'].map((u) => `<option ${u === cur.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
          <label class="field"><span>₹ per unit</span><input class="input" type="number" name="cost" min="0" step="any" value="${cur.cost}"></label>
          <label class="field"><span>Reorder when below</span><input class="input" type="number" name="reorder" min="0" step="any" value="${cur.reorder}"></label>
          ${it ? '' : `<label class="field"><span>Opening stock</span><input class="input" type="number" name="stock" min="0" step="any" value="0"></label>`}
        </div>
        <div class="row gap"><button class="btn primary grow" type="submit">Save</button>${it ? `<button type="button" class="btn danger" data-del>${icon('trash', 15)} Delete</button>` : ''}</div></form>`,
    });
    const f = sheet.el.querySelector('#ie-form');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      await save((d) => {
        const data = { name: f.name.value.trim(), unit: f.unit.value, cost: Math.max(0, +f.cost.value || 0), reorder: Math.max(0, +f.reorder.value || 0) };
        const x = d.inventory.items.find((i) => i.id === id);
        if (x) Object.assign(x, data);
        else d.inventory.items.push({ id: 'i' + rid(6), stock: Math.max(0, +f.stock.value || 0), ...data });
      });
      sheet.close();
      toast('Saved ✓', 'ok');
    });
    sheet.el.querySelector('[data-del]')?.addEventListener('click', async () => {
      await save((d) => (d.inventory.items = d.inventory.items.filter((i) => i.id !== id)));
      sheet.close();
    });
  }
}

// Recipe ⇄ text for the menu editor: "Milk: 120" per line (ingredient name or id).
export function recipeToText(s, m) {
  const items = s.inventory?.items || [];
  return Object.entries(recipeOf(m))
    .map(([id, q]) => `${items.find((i) => i.id === id)?.name || id}: ${q}`)
    .join('\n');
}
export function textToRecipe(s, text) {
  const items = s.inventory?.items || [];
  const out = {};
  for (const line of String(text).split('\n')) {
    const i = line.lastIndexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const q = parseFloat(line.slice(i + 1));
    const it = items.find((x) => x.id === key || x.name.toLowerCase() === key);
    if (it && q > 0) out[it.id] = q;
  }
  return out;
}
export { dishCost };
