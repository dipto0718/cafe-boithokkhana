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

// The owners as 3D characters (rendered by tools/render3d/people.py, no photos).
// Scene 1: dhoti-punjabi and laal-paar saree. Scene 2: Promith the bodybuilder,
// Tiyasha in jeans, tee and black glasses with her coffee. They change by
// themselves every few seconds, or when tapped. `height` is in px.
const HOST_SCENES = {
  a: ['p-ethnic', 'p-flex', 'p-point', 'p-flex'],
  b: ['t-saree', 't-cup', 't-sip', 't-cup'],
};
const HOST_LABEL = { a: 'in dhoti-punjabi, then flexing like a bodybuilder', b: 'in a white and red saree, then in jeans sipping coffee' };
let hostClock = 0;
export function hostAvatar(host = {}, height = 260) {
  const v = host.variant === 'b' ? 'b' : 'a';
  if (!hostClock) hostClock = setInterval(() => document.hidden || document.querySelectorAll('.h3').forEach((el, i) => setTimeout(changeHost, i % 2 ? 900 : 0, el)), 4200);
  const imgs = [...new Set(HOST_SCENES[v])].map((k, i) => `<img class="${i ? '' : 'on'}" data-k="${k}" src="assets/people/${k}.webp" alt="" draggable="false">`).join('');
  return `<span class="h3" data-v="${v}" data-at="0" style="height:${height}px" role="img" aria-label="${esc(host.name || 'Host')} ${HOST_LABEL[v]}">${imgs}</span>`;
}
document.addEventListener('click', (e) => {
  const el = e.target.closest?.('.h3');
  if (el) changeHost(el);
});

function changeHost(el) {
  if (!el.isConnected || el.dataset.busy) return;
  const list = HOST_SCENES[el.dataset.v];
  const from = +el.dataset.at;
  const to = (from + 1) % list.length;
  const [a, b] = [from, to].map((i) => el.querySelector(`[data-k="${list[i]}"]`));
  if (!b.complete || !b.naturalWidth) return; // picture still loading
  el.dataset.at = to;
  const swap = () => {
    a.classList.remove('on');
    b.classList.add('on');
  };
  if (reduceMotion()) return swap();
  if (from !== 0 && to !== 0) {
    // same clothes, next pose: a quick squash and stretch
    a.animate([{ transform: 'none' }, { transform: 'scale(1.05,.95)' }], { duration: 130, easing: 'ease-in' }).finished.then(() => {
      swap();
      b.animate([{ transform: 'scale(1.05,.95)' }, { transform: 'scale(.98,1.03)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
    });
    return;
  }
  // outfit change: spin on the spot inside a rising ring of light
  el.dataset.busy = 1;
  const ring = Object.assign(document.createElement('i'), { className: 'h3-ring' });
  el.append(ring);
  const h = el.clientHeight;
  ring.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,0) scale(1)', opacity: 1, offset: 0.2 }, { transform: `translate(-50%,${-h * 0.86}px) scale(.8)`, opacity: 1, offset: 0.8 }, { transform: `translate(-50%,${-h * 0.92}px) scale(.3)`, opacity: 0 }], { duration: 1150, easing: 'ease-in-out', fill: 'both' });
  const spin = [1, -0.12, -1, 0.12].map((x) => ({ transform: `scaleX(${x})` }));
  a.animate([...spin, { transform: 'scaleX(1) translateY(-4px)' }, { transform: 'scaleX(.05) translateY(-6px)' }], { duration: 560, easing: 'ease-in' }).finished.then(() => {
    swap();
    for (let i = 0; i < 9; i++) {
      const s = Object.assign(document.createElement('i'), { className: 'h3-star' });
      const ang = (i / 9) * Math.PI * 2;
      s.style.cssText = `left:calc(50% - 9px);top:${30 + ((i * 17) % 40)}%`;
      el.append(s);
      s.animate([{ transform: 'scale(0)' }, { transform: `translate(${Math.cos(ang) * h * 0.3}px,${Math.sin(ang) * h * 0.24}px) scale(1.1) rotate(90deg)`, offset: 0.6 }, { transform: `translate(${Math.cos(ang) * h * 0.36}px,${Math.sin(ang) * h * 0.3}px) scale(0) rotate(180deg)` }], { duration: 760, easing: 'ease-out' }).finished.then(() => s.remove());
    }
    return b.animate([{ transform: 'scaleX(.05)' }, { transform: 'scaleX(-1)' }, { transform: 'scaleX(.05)' }, { transform: 'scale(1.06,.95)' }, { transform: 'scale(.98,1.03)' }, { transform: 'none' }], { duration: 680, easing: 'ease-out' }).finished;
  }).finally(() => {
    ring.remove();
    delete el.dataset.busy;
  });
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
