// UI building blocks: sheets, toasts, confetti, sounds, QR codes, brand art.
import qrcode from './vendor/qrcode.mjs';
import { esc } from './utils.js';
import { store } from './store.js';

export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Sheets / dialogs ───────────────────────────────────────
const openSheets = new Set();

export function openSheet({ html, side = 'bottom', cls = '', onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `sheet-wrap side-${side}`;
  wrap.innerHTML = `<div class="sheet-backdrop" data-close></div><div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  const api = {
    el: wrap.querySelector('.sheet'),
    wrap,
    closed: false,
    set(next) {
      api.el.innerHTML = next;
    },
    close() {
      if (api.closed) return;
      api.closed = true;
      openSheets.delete(api);
      document.removeEventListener('keydown', onKey);
      wrap.classList.remove('open');
      setTimeout(() => wrap.remove(), 320);
      onClose?.();
    },
  };
  const onKey = (e) => e.key === 'Escape' && api.close();
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) api.close();
  });
  openSheets.add(api);
  return api;
}

export function closeAllSheets() {
  for (const s of [...openSheets]) s.close();
}

export function confirmDialog(message, { ok = 'Yes', cancel = 'Cancel', danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const sheet = openSheet({
      side: 'center',
      cls: 'dialog',
      html: `<p class="dialog-msg">${esc(message)}</p>
        <div class="row gap end"><button class="btn ghost" data-close>${esc(cancel)}</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok)}</button></div>`,
      onClose: () => !answered && resolve(false),
    });
    sheet.el.querySelector('[data-ok]').addEventListener('click', () => {
      answered = true;
      resolve(true);
      sheet.close();
    });
  });
}

// ── Toasts ─────────────────────────────────────────────────
export function toast(msg, type = 'info', ms = 2800) {
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = msg;
  host.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

// ── Confetti burst ─────────────────────────────────────────
export function confetti(count = 70) {
  if (reduceMotion()) return;
  const colors = ['#C8102E', '#F4B41A', '#1B1B1B', '#FFF3DC', '#2E9E6A', '#FF7A59'];
  const layer = document.createElement('div');
  layer.className = 'confetti';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', (Math.random() * 2 - 1) * 160 + 'px');
    p.style.setProperty('--rot', Math.random() * 900 - 450 + 'deg');
    p.style.animationDelay = Math.random() * 0.35 + 's';
    p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3600);
}

// ── Fly-to-cart ────────────────────────────────────────────
export function flyTo(fromEl, toEl, emoji, html = '') {
  if (!fromEl || !toEl || reduceMotion()) return;
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  const dot = document.createElement('div');
  dot.className = 'fly-dot';
  if (html) dot.innerHTML = html;
  else dot.textContent = emoji;
  dot.style.left = a.left + a.width / 2 - 18 + 'px';
  dot.style.top = a.top + a.height / 2 - 18 + 'px';
  document.body.appendChild(dot);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  dot
    .animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) scale(1.25)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0.2 },
      ],
      { duration: 700, easing: 'cubic-bezier(.5,0,.4,1)' },
    )
    .finished.then(() => {
      dot.remove();
      toEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 300 });
    });
}

// ── Sound ──────────────────────────────────────────────────
let audio;
export function beep(kind = 'ding') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'alert' ? [880, 660, 880] : [660, 990];
    notes.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = audio.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.16);
    });
  } catch {
    /* sound is optional */
  }
}

// ── QR codes ───────────────────────────────────────────────
export function qrSvg(text, size = 160, color = '#1B1B1B') {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="${color}"/></svg>`;
}

// Base URL phones should open. With the local server, prefer the Wi-Fi address.
export function appBaseUrl() {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const lan = store.info?.lanUrls?.[0];
  if (local && lan) return lan;
  return location.origin + location.pathname;
}

export function tableUrl(table) {
  return `${appBaseUrl()}#/t/${encodeURIComponent(table.id)}?k=${encodeURIComponent(table.qrToken)}`;
}

export function tableHash(table) {
  return `#/t/${encodeURIComponent(table.id)}?k=${encodeURIComponent(table.qrToken)}`;
}

// ── Brand art ──────────────────────────────────────────────
export function logoMark(size = 44) {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="#C8102E"/>
    <path class="hat" d="M20 30c-4.5 0-7-3.4-6-7 1-3.4 4.6-4.6 7.4-3.4C22.6 14.8 27 12 32 12s9.4 2.8 10.6 7.6c2.8-1.2 6.4 0 7.4 3.4 1 3.6-1.5 7-6 7v5H20z" fill="#FFF3DC"/>
    <rect x="20" y="36" width="24" height="5" rx="1.5" fill="#F4B41A"/>
    <path class="steam s1" d="M27 52c-2-2 2-4 0-6" stroke="#FFF3DC" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path class="steam s2" d="M32 53c-2-2 2-4 0-6" stroke="#FFF3DC" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path class="steam s3" d="M37 52c-2-2 2-4 0-6" stroke="#FFF3DC" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

// The cafe's real logo (cut from their menu card), tinted per background.
export function wordmark(s, { small = false, tone = 'white' } = {}) {
  return `<span class="wordmark ${small ? 'sm' : ''}"><img class="logo-img" src="assets/logo-${tone}.png" alt="${esc(s.settings.cafeName)}" draggable="false"></span>`;
}

// Kolkata skyline line-art (Victoria Memorial, Howrah Bridge, tram)
export function skyline(cls = '') {
  return `<svg class="skyline ${cls}" viewBox="0 0 600 90" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path class="draw" d="M0 86h600"/>
      <path class="draw" d="M20 86V60h30v26M26 60V48h18v12M35 48V38"/>
      <path class="draw" d="M70 86V54l40-14 40 14v32M110 40V28M96 86V64h28v22"/>
      <path class="draw" d="M190 86V46h8v40M262 86V46h8v40M194 46c20-22 52-22 72 0M198 60h64M206 46v40M222 40v46M238 40v46M254 46v40"/>
      <path class="draw" d="M300 86V58c0-10 8-18 18-22 4-12 14-18 22-18s18 6 22 18c10 4 18 12 18 22v28M340 18V8M314 86V66h52v20"/>
      <path class="draw" d="M285 58h10M385 58h10M280 86V64h20M380 64h20v22"/>
      <path class="draw" d="M430 86V70h80v16M436 70V58h68v12M446 58l4-10h40l4 10M470 48V38M440 78h8M460 78h8M480 78h8M500 78h4"/>
      <path class="draw" d="M535 86V62l20-10 20 10v24M555 52V42M545 86V70h20v16"/>
    </g>
  </svg>`;
}

// Full-body animated characters of the owners (illustrated — no photos).
// variant 'a' = Promith: muscular & funny — flexes, winks; white dhoti-punjabi, cup of cha.
// variant 'b' = Tiyasha: pretty, curvy Bengali look in a white laal-paar saree, rosogolla plate.
// `height` is the rendered height in px.
export function hostAvatar(host = {}, height = 260) {
  const variant = host.variant === 'b' ? 'b' : 'a';
  const uid = variant + Math.random().toString(36).slice(2, 7);
  const w = Math.round((height * 200) / 360);
  const label = esc(host.name || 'Host');
  const body = variant === 'b' ? tiyasha(uid) : promith(uid);
  return `<svg class="chr chr-${variant}" width="${w}" height="${height}" viewBox="0 0 200 360" role="img" aria-label="${label} waving hello">
    <defs>
      <radialGradient id="glow-${uid}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="100" cy="120" rx="92" ry="110" fill="url(#glow-${uid})"/>
    <ellipse class="chr-shadow" cx="100" cy="346" rx="58" ry="8" fill="rgba(0,0,0,.22)"/>
    ${body}
  </svg>`;
}

// Eyes with white, iris and a catch-light (shared by both characters).
function eye(cx, cy, { iris = '#3A2416', lid = '#1A120E', kohl = false, lashes = false, size = 1 } = {}) {
  const w = 6 * size;
  const h = 5.5 * size;
  return `<path d="M${cx - w} ${cy} Q${cx} ${cy - h} ${cx + w} ${cy} Q${cx} ${cy + 4 * size} ${cx - w} ${cy} Z" fill="#fff"/>
    <circle cx="${cx}" cy="${cy - 0.2}" r="${2.9 * size}" fill="${iris}"/><circle cx="${cx}" cy="${cy - 0.2}" r="${1.3 * size}" fill="#120A06"/>
    <circle cx="${cx + 1}" cy="${cy - 1.3}" r="${0.95 * size}" fill="#fff"/>
    <path d="M${cx - w - 0.5} ${cy} Q${cx} ${cy - h - 1} ${cx + w + 0.5} ${cy}${kohl ? ` l2.8 -1.8` : ''}" stroke="${lid}" stroke-width="${kohl ? 2.4 : 1.8}" fill="none" stroke-linecap="round"/>
    ${kohl ? `<path d="M${cx - w + 1} ${cy + 1.6} Q${cx} ${cy + 4.6 * size} ${cx + w} ${cy + 1}" stroke="${lid}" stroke-width="1.1" fill="none" opacity=".8"/>` : ''}
    ${lashes ? `<path d="M${cx + w - 1} ${cy - 2.4} l2.2 -2.4 M${cx + w - 3.4} ${cy - 3.8} l1.4 -2.8 M${cx + w - 6} ${cy - 4.6} l.6 -2.8" stroke="${lid}" stroke-width="1.1" stroke-linecap="round"/>` : ''}`;
}

// Promith — muscular V-shaped build, funny & cheerful: flexes his bicep, winks,
// raises an eyebrow, big grin. Thick wavy swept-back hair, full groomed beard.
// Same dress code: white dhoti-punjabi (sleeves rolled), kolhapuri sandals, cup of cha.
function promith(uid) {
  const skin = '#C88C64';
  const shade = '#A86E4B';
  const hair = '#17100C';
  const sheen = '#3B2A21';
  const kurta = '#FFFDF6';
  const line = '#E4D7C0';
  return `
    <g class="chr-body">
      <!-- dhoti -->
      <path d="M56 226 L144 226 L141 322 L109 324 L100 264 L91 324 L59 322 Z" fill="#fff" stroke="${line}" stroke-width="2"/>
      <path d="M100 230 L97 300 M92 236 L86 298 M108 236 L113 298" stroke="${line}" stroke-width="1.6" fill="none"/>
      <path d="M60 316 L91 318 M109 318 L140 316" stroke="#D4A017" stroke-width="2.4"/>
      <!-- calves & kolhapuri sandals -->
      <path d="M68 318 q8 -6 16 0 M116 318 q8 -6 16 0" stroke="${skin}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <ellipse cx="76" cy="332" rx="16" ry="6" fill="#7A4A2A"/><ellipse cx="124" cy="332" rx="16" ry="6" fill="#7A4A2A"/>
      <path d="M67 328 q9 -8 18 0 M115 328 q9 -8 18 0" stroke="${skin}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <!-- fitted punjabi over a broad, V-shaped chest -->
      <path d="M42 132 C48 114 72 106 88 106 L112 106 C128 106 152 114 158 132 C156 158 148 178 140 196 L144 234 C120 244 80 244 56 234 L60 196 C52 178 44 158 42 132 Z" fill="${kurta}" stroke="${line}" stroke-width="2"/>
      <path d="M72 142 Q86 154 98 144 M102 144 Q114 154 128 142" stroke="${line}" stroke-width="1.8" fill="none"/>
      <path d="M86 170 Q100 176 114 170 M88 186 Q100 190 112 186" stroke="${line}" stroke-width="1.2" fill="none" opacity=".8"/>
      <path d="M100 110 V164" stroke="${line}" stroke-width="2"/>
      <circle cx="104" cy="120" r="2.3" fill="#D4A017"/><circle cx="104" cy="134" r="2.3" fill="#D4A017"/><circle cx="104" cy="148" r="2.3" fill="#D4A017"/>
      <path d="M86 108 Q100 122 114 108" stroke="#D4A017" stroke-width="1.6" stroke-dasharray="2 3" fill="none"/>
      <!-- cup arm: thick upper arm in a rolled sleeve, strong forearm -->
      <path d="M150 128 C162 142 164 156 160 168" stroke="${kurta}" stroke-width="24" stroke-linecap="round" fill="none"/>
      <path d="M150 128 C162 142 164 156 160 168" stroke="${line}" stroke-width="1" fill="none"/>
      <path d="M150 168 h20" stroke="${line}" stroke-width="5" stroke-linecap="round"/>
      <path d="M160 172 C160 184 154 192 146 198" stroke="${skin}" stroke-width="13" stroke-linecap="round" fill="none"/>
      <path d="M156 178 q2 6 -2 12" stroke="${shade}" stroke-width="1.2" fill="none"/>
      <circle cx="144" cy="200" r="8.5" fill="${skin}"/>
      <g class="chr-cup">
        <path d="M132 188 h22 l-3 18 h-16 z" fill="#B5562F" stroke="#7E3A1E" stroke-width="1.4"/>
        <path class="steam s1" d="M138 182 c-3 -4 3 -6 0 -10" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <path class="steam s2" d="M145 182 c-3 -4 3 -6 0 -10" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      </g>
      <!-- thick neck -->
      <path d="M86 94 h28 v14 q-14 8 -28 0 z" fill="${shade}"/>
      <!-- head -->
      <g class="chr-head">
        <ellipse cx="69" cy="70" rx="5" ry="8.5" fill="${shade}"/><ellipse cx="131" cy="70" rx="5" ry="8.5" fill="${shade}"/>
        <!-- broad face, strong jaw -->
        <path d="M69 62 C69 38 84 30 100 30 C116 30 131 38 131 62 C131 88 123 106 100 110 C77 106 69 88 69 62 Z" fill="${skin}"/>
        <!-- full groomed beard joined to the moustache -->
        <path d="M69 64 C69 94 82 112 100 115 C118 112 131 94 131 64 C129 78 125 86 119 90 C113 86 106 85 100 86 C94 85 87 86 81 90 C75 86 71 78 69 64 Z" fill="${hair}"/>
        <path d="M83 84 C91 78 109 78 117 84 C111 87 89 87 83 84 Z" fill="${hair}"/>
        <!-- big cheeky grin -->
        <path d="M86 89 Q100 108 114 89 Q100 95 86 89 Z" fill="#fff" stroke="#5A2E1E" stroke-width="1"/>
        <path d="M93 100 Q100 104 107 100 Q100 98 93 100 Z" fill="#D9645A"/>
        <!-- left eye open with a raised brow, right eye winking -->
        <g class="chr-eyes">${eye(88, 62)}</g>
        <g class="chr-wink">
          <g class="open">${eye(112, 62)}</g>
          <path class="shut" d="M105 62 Q112 67 119 62" stroke="${hair}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        </g>
        <path class="chr-brow" d="M79 52 Q88 44 96 50" stroke="${hair}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
        <path d="M104 55 Q112 52 121 56" stroke="${hair}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
        <path d="M100 62 Q97 73 99 77 Q102 79 106 76" stroke="${shade}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <!-- thick wavy hair swept back, forehead showing, a small wave to one side -->
        <path class="chr-tuft" d="M67 60 C63 48 63 36 71 28 C73 18 85 12 93 15 C99 7 112 7 118 13 C128 10 139 18 137 29 C143 38 139 51 133 60 C131 50 125 44 117 42 C111 44 105 42 99 40 C91 42 83 42 77 46 C71 50 69 54 67 60 Z" fill="${hair}"/>
        <path d="M77 32 C87 22 103 20 115 24 M83 40 C95 32 111 30 125 36 M119 18 C127 20 133 26 133 34" stroke="${sheen}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <path d="M112 42 C122 44 126 51 123 58 C120 52 116 48 109 46 Z" fill="${hair}"/>
      </g>
    </g>
    <!-- flexing arm: bulging bicep in a rolled sleeve, fist up -->
    <g class="chr-flex" style="transform-origin:50px 130px">
      <!-- forearm up, fist clenched -->
      <path d="M22 112 C18 102 18 92 21 84" stroke="${skin}" stroke-width="14" stroke-linecap="round" fill="none"/>
      <!-- upper arm out sideways in a rolled sleeve, bicep bulging on top -->
      <path d="M52 128 C42 126 32 122 24 116" stroke="${kurta}" stroke-width="26" stroke-linecap="round" fill="none"/>
      <path class="chr-bicep" d="M22 112 C24 98 44 96 50 116 Z" fill="${kurta}"/>
      <path d="M22 112 C24 98 44 96 50 116" stroke="${line}" stroke-width="1.4" fill="none"/>
      <path d="M13 118 C16 112 22 106 30 102" stroke="${line}" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M18 106 q-2 -6 1 -12" stroke="${shade}" stroke-width="1.2" fill="none"/>
      <circle cx="21" cy="78" r="9.5" fill="${skin}"/>
      <path d="M14 75 h13 M14 79 h13 M15 83 h11" stroke="${shade}" stroke-width="1.2" stroke-linecap="round"/>
      <g class="chr-spark"><path d="M38 70 l3 -7 M44 76 l7 -3 M34 66 l-1 -7" stroke="#F4B41A" stroke-width="2.4" stroke-linecap="round"/></g>
    </g>`;
}

// Tiyasha — the prettiest: fair skin, rosy-red cheeks, big kohl-lined eyes with
// lashes, red bindi, red lips, long thick wavy side-parted hair with a red
// flower, chunky oxidised-silver necklace; curvy Bengali silhouette in a white
// laal-paar saree (red border) with a red blouse; a plate of rosogolla.
function tiyasha(uid) {
  const skin = '#F9DDC8';
  const shade = '#EEBF9F';
  const blush = '#EC5E5E';
  const hair = '#1B100C';
  const sheen = '#3D2720';
  const red = '#C8102E';
  const deep = '#9E0C24';
  const white = '#FFFCF4';
  const fold = '#EFE6D6';
  const gold = '#E8B23A';
  const silver = '#A3A8AE';
  const oxid = '#6E7379';
  return `
    <g class="chr-body">
      <!-- long thick wavy hair (behind) -->
      <g class="chr-hair">
        <path d="M62 62 C54 28 84 12 104 14 C130 16 150 36 142 70 C150 94 146 116 152 138 C158 164 148 184 140 198 C134 184 130 168 132 150 C130 136 128 124 126 112 L74 112 C72 126 70 140 68 152 C70 170 64 186 58 198 C50 182 44 162 50 138 C54 116 50 94 62 62 Z" fill="${hair}"/>
        ${[[52, 150], [58, 178], [148, 150], [142, 178], [50, 118], [150, 118]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${hair}"/>`).join('')}
        <path d="M58 120 C54 140 60 160 56 182 M144 120 C148 140 142 160 146 182" stroke="${sheen}" stroke-width="2" fill="none" stroke-linecap="round"/>
      </g>
      <!-- curvy silhouette: white saree with a red border (laal paar) -->
      <path d="M80 150 C78 162 82 170 84 178 C72 194 62 210 62 228 C60 262 56 302 54 330 C80 342 120 342 146 330 C144 302 140 262 138 228 C138 210 128 194 116 178 C118 170 122 162 120 150 Z" fill="${white}" stroke="${fold}" stroke-width="1.5"/>
      <path d="M70 236 C76 270 74 300 72 330 M128 236 C124 270 126 300 128 330" stroke="${fold}" stroke-width="1.6" fill="none"/>
      <!-- front pleats with the red border running down -->
      <path d="M100 182 C98 230 96 280 95 336" stroke="${red}" stroke-width="7" fill="none"/>
      <path d="M100 182 C98 230 96 280 95 336" stroke="${gold}" stroke-width="1.2" fill="none" stroke-dasharray="3 3"/>
      <path d="M90 190 C88 240 86 290 85 336 M110 190 C108 240 107 290 106 336" stroke="${fold}" stroke-width="1.4" fill="none"/>
      <!-- broad red border at the hem -->
      <path d="M55 326 C80 338 120 338 145 326" stroke="${red}" stroke-width="10" fill="none"/>
      <path d="M56 320 C80 332 120 332 144 320" stroke="${gold}" stroke-width="1.4" fill="none"/>
      <!-- feet with alta -->
      <ellipse cx="84" cy="338" rx="11" ry="5" fill="${skin}" stroke="${red}" stroke-width="2"/>
      <ellipse cx="116" cy="338" rx="11" ry="5" fill="${skin}" stroke="${red}" stroke-width="2"/>
      <!-- red blouse -->
      <path d="M68 128 C72 116 84 110 94 110 L106 110 C116 110 128 116 132 128 C134 140 128 152 120 156 C110 160 90 160 80 156 C72 152 66 140 68 128 Z" fill="${red}"/>
      <path d="M80 156 C78 162 80 170 84 178 L88 176 C84 168 84 162 86 158 Z" fill="${skin}"/>
      <!-- pallu across the body: white with a red border -->
      <path d="M70 118 C92 138 116 170 136 204 L148 216 C130 182 106 150 82 130 Z" fill="${white}" stroke="${fold}" stroke-width="1"/>
      <path d="M82 130 C106 150 130 182 148 216" stroke="${red}" stroke-width="6" fill="none"/>
      <path d="M70 118 C92 138 116 170 136 204" stroke="${red}" stroke-width="3" fill="none"/>
      <!-- pallu hanging behind the shoulder -->
      <g class="chr-pallu" style="transform-origin:130px 118px">
        <path d="M128 116 C150 150 158 204 150 256 C162 222 164 160 142 118 Z" fill="${white}" stroke="${fold}" stroke-width="1"/>
        <path d="M142 118 C164 160 162 222 150 256" stroke="${red}" stroke-width="5" fill="none"/>
      </g>
      <!-- plate arm with rosogolla -->
      <path d="M134 132 C146 152 148 172 142 186" stroke="${skin}" stroke-width="11" stroke-linecap="round" fill="none"/>
      <path d="M132 128 l6 12" stroke="${red}" stroke-width="12" stroke-linecap="round"/>
      <path d="M137 176 h10 M137 180 h10" stroke="${red}" stroke-width="2.4"/><path d="M137 178 h10" stroke="${gold}" stroke-width="1.6"/>
      <g class="chr-plate">
        <ellipse cx="142" cy="192" rx="18" ry="5" fill="#E6C25A" stroke="#B8902C" stroke-width="1.4"/>
        <circle cx="136" cy="186" r="5" fill="#FFF8E8" stroke="#E8D9B8"/><circle cx="147" cy="186" r="5" fill="#FFF8E8" stroke="#E8D9B8"/>
      </g>
      <!-- neck -->
      <path d="M90 96 h20 v16 q-10 7 -20 0 z" fill="${shade}"/>
      <!-- chunky oxidised-silver necklace with a big pendant and tiny bells -->
      <path d="M84 110 Q100 134 116 110" stroke="${oxid}" stroke-width="4" fill="none"/>
      <path d="M84 110 Q100 134 116 110" stroke="${silver}" stroke-width="2" fill="none" stroke-dasharray="2.5 2.5"/>
      <path d="M91 127 L100 121 L109 127 L107 140 L100 146 L93 140 Z" fill="${silver}" stroke="${oxid}" stroke-width="1.4"/>
      <path d="M95 129 L100 126 L105 129 L104 137 L100 140 L96 137 Z" fill="none" stroke="${oxid}" stroke-width="1"/>
      <circle cx="100" cy="133" r="2" fill="${oxid}"/>
      ${[93, 96.5, 100, 103.5, 107].map((x, i) => `<circle cx="${x}" cy="${146 + (i % 2 ? 2 : 0)}" r="1.6" fill="${silver}" stroke="${oxid}" stroke-width=".6"/>`).join('')}
      <!-- head with a soft tilt -->
      <g transform="rotate(-5 100 100)">
        <g class="chr-head">
          <!-- soft oval face -->
          <path d="M70 70 C70 46 84 38 100 38 C116 38 130 46 130 70 C130 92 118 104 100 105 C82 104 70 92 70 70 Z" fill="${skin}"/>
          <!-- oxidised jhumka earrings -->
          <path d="M71 80 v5 M129 80 v5" stroke="${silver}" stroke-width="2"/>
          <path d="M66 85 h10 l-5 8 z M124 85 h10 l-5 8 z" fill="${silver}" stroke="${oxid}" stroke-width=".8"/>
          <circle cx="71" cy="95" r="1.3" fill="${silver}"/><circle cx="129" cy="95" r="1.3" fill="${silver}"/>
          <!-- big kohl eyes with lashes, arched brows, red bindi -->
          <g class="chr-eyes">${eye(88.5, 70, { kohl: true, lashes: true, size: 1.12, iris: '#3B2418' })}${eye(111.5, 70, { kohl: true, lashes: true, size: 1.12, iris: '#3B2418' })}</g>
          <path d="M79 60 Q88 52 96 57 M104 57 Q112 52 121 60" stroke="${hair}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
          <circle cx="100" cy="55" r="3" fill="${red}"/><circle cx="99.2" cy="54.2" r=".9" fill="#ff8c8c"/>
          <!-- small nose with a tiny nose pin -->
          <path d="M100 71 Q98.5 79 100.5 81 Q102.5 82 104 80" stroke="${shade}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
          <circle cx="104.6" cy="79.2" r="1.1" fill="#F6E7B0" stroke="${gold}" stroke-width=".5"/>
          <!-- red lips, sweet smile -->
          <path d="M92 89 Q96 86 100 88 Q104 86 108 89 Q104 91.5 100 91.5 Q96 91.5 92 89 Z" fill="#B5102C"/>
          <path d="M92 89 Q100 97.5 108 89 Q100 93 92 89 Z" fill="#D11A38"/>
          <path d="M97 93.6 Q100 94.6 103 93.6" stroke="#FFB3B3" stroke-width=".8" fill="none" opacity=".7"/>
          <!-- rosy, reddish cheeks -->
          <ellipse cx="80" cy="82" rx="7.5" ry="5" fill="${blush}" opacity=".42"/><ellipse cx="120" cy="82" rx="7.5" ry="5" fill="${blush}" opacity=".42"/>
          <!-- side-parted wavy hair framing the face, with a red flower -->
          <path d="M68 74 C62 40 82 24 98 24 C120 22 138 38 134 72 C130 56 122 46 110 42 C102 50 90 56 80 58 C74 62 70 68 68 74 Z" fill="${hair}"/>
          <path d="M122 46 C136 60 140 90 132 118 C128 98 128 76 118 58 Z" fill="${hair}"/>
          <path d="M74 58 C64 76 64 100 70 120 C72 100 74 80 80 64 Z" fill="${hair}"/>
          <path d="M80 34 C88 28 98 26 104 28 M114 32 C124 36 130 44 132 54" stroke="${sheen}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
          <g class="chr-flower">
            ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="134" cy="46" rx="3.6" ry="6" fill="${red}" transform="rotate(${a} 134 52)"/>`).join('')}
            <circle cx="134" cy="52" r="2.4" fill="${gold}"/>
          </g>
        </g>
      </g>
    </g>
    <!-- waving arm with red & gold bangles -->
    <g class="chr-wave" style="transform-origin:66px 130px">
      <path d="M68 128 l-6 12" stroke="${red}" stroke-width="12" stroke-linecap="round"/>
      <path d="M64 136 C50 122 46 104 48 86" stroke="${skin}" stroke-width="11" stroke-linecap="round" fill="none"/>
      <path d="M42 96 h12 M42 103 h12" stroke="${red}" stroke-width="2.4"/><path d="M42 99.5 h12" stroke="${gold}" stroke-width="1.8"/>
      <circle cx="48" cy="78" r="8" fill="${skin}"/>
      <path d="M42 72 v-8 M46 70 v-10 M51 70 v-9 M55 73 v-6" stroke="${skin}" stroke-width="4" stroke-linecap="round"/>
    </g>`;
}

// ── Kolkata street animation: yellow Ambassador taxi, tram, kites ──
export function kolkataStrip(cls = '') {
  const kite = (fill, tail) => `<svg viewBox="0 0 40 70" width="40" height="70"><path d="M20 2 36 20 20 44 4 20Z" fill="${fill}"/><path d="M20 2v42M4 20h32" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/><path d="M20 44c-6 8 6 12 0 24" stroke="${tail}" stroke-width="1.5" fill="none"/></svg>`;
  const taxi = `<svg viewBox="0 0 120 54" width="96" height="44">
      <path d="M8 36c0-8 4-12 12-13l12-12c3-3 6-4 10-4h30c4 0 7 1 10 4l11 12c10 1 16 5 16 13v6H8z" fill="#F4B41A" stroke="#1B1B1B" stroke-width="2.2"/>
      <path d="M36 13h17v11H26zM58 13h15l10 11H58z" fill="#BFE3F2" stroke="#1B1B1B" stroke-width="1.6"/>
      <rect x="46" y="1" width="20" height="7" rx="2" fill="#1B1B1B"/><text x="56" y="6.6" font-size="5.4" font-weight="800" fill="#F4B41A" text-anchor="middle" font-family="sans-serif">TAXI</text>
      <rect x="8" y="34" width="104" height="3" fill="#1B1B1B"/>
      <g class="wheel" style="transform-origin:30px 44px"><circle cx="30" cy="44" r="8.5" fill="#1B1B1B"/><circle cx="30" cy="44" r="3.2" fill="#ddd"/><path d="M30 37v14M23 44h14" stroke="#555" stroke-width="1.4"/></g>
      <g class="wheel" style="transform-origin:90px 44px"><circle cx="90" cy="44" r="8.5" fill="#1B1B1B"/><circle cx="90" cy="44" r="3.2" fill="#ddd"/><path d="M90 37v14M83 44h14" stroke="#555" stroke-width="1.4"/></g>
      <circle cx="112" cy="32" r="2.4" fill="#FFF3A6"/>
    </svg>`;
  // Kolkata Metro rake bound for Masterda Surya Sen (Bansdroni).
  const tram = `<svg viewBox="0 0 230 70" width="200" height="61">
      <rect x="4" y="12" width="108" height="44" rx="10" fill="#E9EDF2" stroke="#1B1B1B" stroke-width="2"/>
      <rect x="116" y="12" width="110" height="44" rx="10" fill="#E9EDF2" stroke="#1B1B1B" stroke-width="2"/>
      <rect x="4" y="38" width="108" height="10" fill="#1F4FA3"/><rect x="116" y="38" width="110" height="10" fill="#1F4FA3"/>
      <rect x="4" y="48" width="108" height="3" fill="#C8102E"/><rect x="116" y="48" width="110" height="3" fill="#C8102E"/>
      ${[14, 34, 54, 74, 94].map((x) => `<rect x="${x}" y="18" width="13" height="13" rx="2" fill="#BFE3F2" stroke="#1B1B1B" stroke-width="1.2"/>`).join('')}
      ${[128, 148, 168, 188, 208].map((x) => `<rect x="${x}" y="18" width="13" height="13" rx="2" fill="#BFE3F2" stroke="#1B1B1B" stroke-width="1.2"/>`).join('')}
      <rect x="112" y="24" width="4" height="22" fill="#1B1B1B"/>
      <text x="58" y="45.5" font-size="6.6" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">MASTERDA SURYASEN</text>
      <text x="171" y="45.5" font-size="6.6" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">BANSDRONI · METRO</text>
      <text x="171" y="11" font-size="5" font-weight="700" fill="currentColor" text-anchor="middle" font-family="sans-serif">Ⓜ KOLKATA METRO</text>
      ${[22, 92, 136, 206].map((x) => `<g class="wheel" style="transform-origin:${x}px 61px"><circle cx="${x}" cy="61" r="6" fill="#1B1B1B"/><path d="M${x - 5} 61h10" stroke="#666" stroke-width="1.3"/></g>`).join('')}
      <path d="M0 68 H230" stroke="currentColor" stroke-width="2"/>
    </svg>`;
  return `<div class="kol-strip ${cls}" aria-hidden="true">
      <span class="kite k1">${kite('#F4B41A', '#FFF3DC')}</span>
      <span class="kite k2">${kite('#FFFFFF', '#F4B41A')}</span>
      <span class="kite k3">${kite('#2E9E6A', '#FFF3DC')}</span>
      <span class="kol-tram">${tram}</span>
      <span class="kol-taxi">${taxi}</span>
      <span class="kol-road"></span>
    </div>`;
}

// ── Soft background music for guests ───────────────────────
// An original ambient tune generated live in the browser (warm pad +
// santoor-like plucks on a pentatonic scale). Very low volume. If the owners
// set Settings → bgMusic to an mp3, that plays instead.
const music = { on: false, ctx: null, master: null, timers: [], audio: null };

export function musicPref() {
  try {
    return localStorage.getItem('bk-music') !== 'off';
  } catch {
    return true;
  }
}

export function isMusicOn() {
  return music.on;
}

export function startMusic(src = '') {
  if (music.on) return;
  music.on = true;
  try {
    localStorage.setItem('bk-music', 'on');
  } catch {}
  if (src) {
    music.audio = music.audio || new Audio(src);
    music.audio.loop = true;
    music.audio.volume = 0.14;
    music.audio.play().catch(() => (music.on = false));
    return;
  }
  try {
    const ctx = (music.ctx = music.ctx || new (window.AudioContext || window.webkitAudioContext)());
    ctx.resume();
    const master = (music.master = ctx.createGain());
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 3); // gentle fade-in, low volume
    const reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 3;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    master.connect(ctx.destination);
    reverb.connect(wet).connect(master);

    // Raga-flavoured pentatonic (Sa Re Ga Pa Dha) around D.
    const base = 146.83;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    const hz = (st) => base * Math.pow(2, st / 12);
    const chords = [[0, 7, 12, 16], [-3, 4, 9, 12], [-5, 2, 7, 14], [-7, 0, 9, 12]];
    let chordIdx = 0;

    const pad = () => {
      if (!music.on) return;
      const t = ctx.currentTime;
      for (const st of chords[chordIdx % chords.length]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const f = ctx.createBiquadFilter();
        o.type = 'triangle';
        o.frequency.value = hz(st - 12);
        o.detune.value = Math.random() * 8 - 4;
        f.type = 'lowpass';
        f.frequency.value = 700;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 2.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 8.5);
        o.connect(f).connect(g);
        g.connect(master);
        g.connect(reverb);
        o.start(t);
        o.stop(t + 9);
      }
      chordIdx++;
      music.timers.push(setTimeout(pad, 8000));
    };
    const pluck = () => {
      if (!music.on) return;
      const t = ctx.currentTime;
      const st = scale[Math.floor(Math.random() * scale.length)] + 12;
      for (const [mult, amp] of [[1, 0.22], [2.01, 0.06], [3.02, 0.03]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = hz(st) * mult;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(amp, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
        o.connect(g);
        g.connect(master);
        g.connect(reverb);
        o.start(t);
        o.stop(t + 2.3);
      }
      music.timers.push(setTimeout(pluck, 600 + Math.random() * 1600));
    };
    pad();
    music.timers.push(setTimeout(pluck, 1500));
  } catch {
    music.on = false;
  }
}

export function stopMusic(remember = true) {
  music.on = false;
  if (remember) {
    try {
      localStorage.setItem('bk-music', 'off');
    } catch {}
  }
  music.timers.forEach(clearTimeout);
  music.timers = [];
  if (music.audio) music.audio.pause();
  if (music.master && music.ctx) {
    const m = music.master;
    m.gain.setTargetAtTime(0.0001, music.ctx.currentTime, 0.4);
    setTimeout(() => m.disconnect(), 2000);
    music.master = null;
  }
}
