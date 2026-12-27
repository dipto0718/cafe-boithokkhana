// "Upcoming Stars" — guests take a selfie with the front camera and send it to
// the café. Photos are NOT public straight away: they wait for the manager's
// approval, then appear in the Upcoming Stars gallery.
//
// Server mode keeps photos as files on the cafe computer (data/selfies/).
// Browser-only mode (GitHub Pages) keeps them in this browser's storage.
import { store } from './store.js';
import { esc, icon } from './utils.js';
import { openSheet, toast, confetti, wordmark } from './ui.js';

const LOCAL_KEY = 'bk-selfies';
const server = () => store.mode === 'server';

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY)) || [];
  } catch {
    return [];
  }
}
function writeLocal(list) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(-40)));
    window.dispatchEvent(new Event('bk-selfies'));
    return true;
  } catch {
    return false;
  }
}

// ── API (server or local fallback) ─────────────────────────
export async function listSelfies({ all = false } = {}) {
  if (server()) {
    const res = await fetch(`api/selfies${all ? '?all=1' : ''}`, { cache: 'no-store' });
    return res.ok ? res.json() : [];
  }
  return readLocal()
    .filter((x) => all || x.status === 'approved')
    .sort((a, b) => b.at - a.at)
    .map(({ image, ...rest }) => rest);
}

export function selfieSrc(item, review = false) {
  if (server()) return `api/selfies/${item.id}/image${review ? '?review=1' : ''}`;
  return readLocal().find((x) => x.id === item.id)?.image || '';
}

export async function sendSelfie({ image, name, caption }) {
  if (server()) {
    const res = await fetch('api/selfies', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image, name, caption }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'Could not send the photo');
    return out;
  }
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const ok = writeLocal([...readLocal(), { id, image, name: name || 'Guest', caption, at: Date.now(), status: 'pending' }]);
  if (!ok) throw new Error('This browser is out of space for photos');
  return { ok: true, id, status: 'pending' };
}

export async function reviewSelfie(id, action) {
  if (server()) {
    const res = await fetch(`api/selfies/${id}${action === 'delete' ? '' : '/' + action}`, { method: action === 'delete' ? 'DELETE' : 'POST' });
    if (!res.ok) throw new Error('Could not update the photo');
    return;
  }
  const list = readLocal();
  if (action === 'delete') return writeLocal(list.filter((x) => x.id !== id));
  const item = list.find((x) => x.id === id);
  if (item) item.status = action === 'approve' ? 'approved' : 'pending';
  writeLocal(list);
}

// ── Gallery cards ──────────────────────────────────────────
export function galleryHtml(list, { review = false } = {}) {
  if (!list.length) {
    return `<div class="star-empty"><span class="big">📸</span><b>No upcoming stars yet</b><span>Stars spotted at Boithok-Khana appear here.</span></div>`;
  }
  return list
    .map(
      (x, i) => `<figure class="selfie-card ${x.status === 'pending' ? 'pending' : ''}" style="--i:${i}">
        <img src="${esc(selfieSrc(x, review))}" alt="${esc(x.name)}" loading="lazy">
        <span class="selfie-badge">${x.status === 'pending' ? '⏳ Waiting for approval' : '🌟 Upcoming star'}</span>
        <figcaption><b>${esc(x.name)}</b>${x.caption ? `<span>${esc(x.caption)}</span>` : ''}</figcaption>
        ${
          review
            ? `<div class="selfie-actions">${
                x.status === 'pending'
                  ? `<button class="btn sm green" data-selfie="approve" data-id="${x.id}">${icon('check', 14)} Show publicly</button>`
                  : `<button class="btn sm" data-selfie="hide" data-id="${x.id}">Hide</button>`
              }<button class="btn sm danger" data-selfie="delete" data-id="${x.id}">${icon('trash', 14)}</button></div>`
            : ''
        }
      </figure>`,
    )
    .join('');
}

// ── Star Wall ──────────────────────────────────────────────
// The café's star guests, then one mystery card: the upcoming star. Tapping it
// (data-upcoming) opens the front camera straight away — the guest is the star.
export function starWallHtml(s) {
  const cards = (s.stars || [])
    .map(
      (st) => `<article class="star-card reveal in">
          ${st.photo ? `<img src="${esc(st.photo)}" alt="${esc(st.name)}" loading="lazy">` : '<div class="placeholder"><span>★</span></div>'}
          <span class="badge gold" style="align-self:flex-start;margin-bottom:8px">🌟 Star guest${st.date ? ' · ' + esc(st.date) : ''}</span>
          <h4>${esc(st.name)}</h4>
          <p>${esc(st.note)}</p>
        </article>`,
    )
    .join('');
  return `<button type="button" class="star-card upcoming-star" data-upcoming>
      <span class="us-who" aria-hidden="true">?</span>
      <span class="badge gold">✨ Upcoming star</span>
      <b>Who is it?</b>
      <span class="us-tap">Tap to find out</span>
    </button>${cards}`;
}

// ── Camera permission, asked once at the start ─────────────
// The phone remembers the answer, so the star card can open the camera at once.
// The camera is switched off again right away; nothing is recorded here.
const CAM_KEY = 'bk-cam-asked';
export async function askCameraEarly() {
  if (!navigator.mediaDevices?.getUserMedia || localStorage.getItem(CAM_KEY)) return;
  const state = await navigator.permissions?.query({ name: 'camera' }).then((p) => p.state, () => 'prompt');
  if (state === 'granted' || state === 'denied') return;
  const sheet = openSheet({
    cls: 'cam-ask',
    html: `<div class="center">
      <div class="ca-ic">📸</div>
      <h2 class="fv-h flush">One quick thing <i>for the Star Wall</i></h2>
      <p>May we use your front camera? It opens <b>only when you tap a star</b>. Your photo stays on your phone unless you press Send.</p>
      <button class="btn primary block lg" data-yes>${icon('camera', 18)} Allow camera</button>
      <button class="btn ghost block" data-close data-no style="margin-top:6px">Not now</button></div>`,
  });
  sheet.el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-no]')) return localStorage.setItem(CAM_KEY, 'later');
    if (!e.target.closest('[data-yes]')) return;
    localStorage.setItem(CAM_KEY, 'yes');
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      st.getTracks().forEach((t) => t.stop());
    } catch {
      /* said no to the phone's own question: the star card offers "Use a photo" */
    }
    sheet.close();
  });
}

// ── Filters ────────────────────────────────────────────────
// The same steps make the live preview (CSS) and the saved photo. Some iPhone
// browsers have no canvas filters; there the pixels are worked out by hand.
const FILTERS = [
  { id: 'none', name: 'Normal', steps: [] },
  { id: 'gold', name: 'Golden', steps: [['sepia', 0.3], ['saturate', 1.45], ['brightness', 1.06]] },
  { id: 'kolkata', name: 'Old Kolkata', steps: [['sepia', 0.8], ['contrast', 0.92], ['brightness', 1.04]] },
  { id: 'film', name: 'B & W', steps: [['saturate', 0], ['contrast', 1.18]] },
];
const cssOf = (f) => f.steps.map(([k, v]) => `${k}(${v})`).join(' ') || 'none';

// One 3×4 colour matrix per CSS filter function (numbers from the CSS spec).
const mix = (a, m) => m.map((row, i) => [...row.map((v, j) => v * a + (i === j ? 1 - a : 0)), 0]);
const STEP = {
  sepia: (a) => mix(a, [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]]),
  saturate: (s) => mix(1 - s, [[0.213, 0.715, 0.072], [0.213, 0.715, 0.072], [0.213, 0.715, 0.072]]),
  brightness: (b) => [[b, 0, 0, 0], [0, b, 0, 0], [0, 0, b, 0]],
  contrast: (c) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => (i === j ? c : 0)).concat(127.5 * (1 - c))),
};
function drawFiltered(g, photo, size, f) {
  if (f.steps.length && 'filter' in g) {
    g.filter = cssOf(f);
    g.drawImage(photo, 0, 0);
    g.filter = 'none';
    return;
  }
  g.drawImage(photo, 0, 0);
  if (!f.steps.length) return;
  const img = g.getImageData(0, 0, size, size);
  const d = img.data; // clamps to 0…255 by itself
  for (const [k, v] of f.steps) {
    const [r0, r1, r2, r3, g0, g1, g2, g3, b0, b1, b2, b3] = STEP[k](v).flat();
    for (let i = 0; i < d.length; i += 4) {
      const x = d[i];
      const y = d[i + 1];
      const z = d[i + 2];
      d[i] = r0 * x + r1 * y + r2 * z + r3;
      d[i + 1] = g0 * x + g1 * y + g2 * z + g3;
      d[i + 2] = b0 * x + b1 * y + b2 * z + b3;
    }
  }
  g.putImageData(img, 0, 0);
}

// ── Selfie camera ──────────────────────────────────────────
// Opens the front ("selfie") camera, counts down 3-2-1, frames the shot with the
// Boithok-Khana border and sends it for approval.
export function openSelfieCamera(s, { defaultName = '' } = {}) {
  let stream = null;
  let shot = '';
  let raw = null; // the plain square photo; the filter can still be changed
  let filter = FILTERS[0];
  const sheet = openSheet({
    cls: 'selfie-sheet',
    onClose: () => stream?.getTracks().forEach((t) => t.stop()),
    html: `<div class="sheet-head"><h2 class="fv-h flush">It’s you! <i>strike a pose, star</i></h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <div class="cam-stage">
        <video class="cam-video" playsinline autoplay muted></video>
        <img class="cam-photo hidden" alt="Your selfie">
        <div class="cam-frame">${wordmark(s, { small: true })}<span class="cam-tag">🌟 Upcoming star</span></div>
        <div class="cam-count hidden"></div>
        <div class="cam-flash"></div>
        <div class="cam-msg hidden"></div>
        <div class="cam-filters" role="group" aria-label="Photo filters">${FILTERS.map((f, i) => `<button type="button" class="${i ? '' : 'on'}" data-filter="${f.id}" aria-pressed="${!i}"><i style="filter:${cssOf(f)}"></i><span>${f.name}</span></button>`).join('')}</div>
      </div>
      <div class="cam-controls">
        <button class="btn primary lg cam-snap">${icon('camera', 18)} Take selfie</button>
        <label class="btn ghost cam-file">🖼️ Use a photo<input type="file" accept="image/*" capture="user" hidden></label>
      </div>
      <form class="cam-form hidden">
        <a class="btn block cam-save" download="boithok-khana-star.jpg">⬇ Save to my phone</a>
        <label class="field"><span>Your name</span><input class="input" name="name" maxlength="40" required value="${esc(defaultName)}" autocomplete="given-name"></label>
        <label class="field"><span>A line for the gallery (optional)</span><input class="input" name="caption" maxlength="120" placeholder="Best cha in Netaji Nagar!"></label>
        <label class="switch" style="margin:2px 0 12px"><input type="checkbox" name="consent" required> I’m happy for Boithok-Khana to show this photo in its Upcoming Stars gallery</label>
        <p class="tiny muted" style="margin-top:-4px">Your photo goes to the café team first. It only appears in the gallery after they approve it.</p>
        <div class="row gap"><button type="button" class="btn ghost cam-retake">↺ Retake</button><button type="submit" class="btn primary grow lg">✨ Send to the café</button></div>
      </form>`,
  });
  const el = sheet.el;
  const video = el.querySelector('.cam-video');
  const photo = el.querySelector('.cam-photo');
  const msg = el.querySelector('.cam-msg');
  const snapBtn = el.querySelector('.cam-snap');

  const showMsg = (text) => {
    msg.innerHTML = `<span>${text}</span>`;
    msg.classList.remove('hidden');
  };

  async function startCamera() {
    shot = '';
    raw = null;
    photo.classList.add('hidden');
    video.classList.remove('hidden');
    el.querySelector('.cam-form').classList.add('hidden');
    el.querySelector('.cam-controls').classList.remove('hidden');
    msg.classList.add('hidden');
    if (!navigator.mediaDevices?.getUserMedia) {
      snapBtn.disabled = true;
      return showMsg(`📷 Live camera needs a secure (https) link here.<br>Tap <b>Use a photo</b> — your phone will open its selfie camera.`);
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1080 } }, audio: false });
      if (sheet.closed) return stream.getTracks().forEach((t) => t.stop());
      video.srcObject = stream;
      snapBtn.disabled = false;
    } catch {
      snapBtn.disabled = true;
      showMsg(`🙈 Camera access was blocked.<br>Allow the camera, or tap <b>Use a photo</b>.`);
    }
  }

  const SIZE = 900;
  const newCanvas = () => Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });

  // The middle square of the camera picture (or of a chosen photo).
  function crop(source, sw, sh, mirror) {
    const size = SIZE;
    const c = newCanvas();
    const g = c.getContext('2d');
    const side = Math.min(sw, sh);
    g.save();
    if (mirror) {
      g.translate(size, 0);
      g.scale(-1, 1);
    }
    g.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, size, size);
    g.restore();
    return c;
  }

  // Photo + filter + café frame → JPEG data URL.
  function frame() {
    const size = SIZE;
    const c = newCanvas();
    const g = c.getContext('2d');
    drawFiltered(g, raw, size, filter);
    // red & gold border, bottom band
    g.lineWidth = 26;
    g.strokeStyle = '#C8102E';
    g.strokeRect(13, 13, size - 26, size - 26);
    g.lineWidth = 6;
    g.strokeStyle = '#F4B41A';
    g.strokeRect(30, 30, size - 60, size - 60);
    const grad = g.createLinearGradient(0, size - 190, 0, size);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,.65)');
    g.fillStyle = grad;
    g.fillRect(26, size - 190, size - 52, 164);
    g.fillStyle = '#F4B41A';
    g.font = '700 44px "Plus Jakarta Sans", sans-serif';
    g.fillText('🌟 Upcoming star', 60, size - 70);
    g.fillStyle = '#FFF3DC';
    g.font = '600 28px "Plus Jakarta Sans", sans-serif';
    g.fillText('Cafe Boithok-Khana · Netaji Nagar', 62, size - 34);
    return c.toDataURL('image/jpeg', 0.82);
  }

  function develop() {
    shot = frame();
    photo.src = shot;
    el.querySelector('.cam-save').href = shot;
  }

  function showShot(canvas) {
    raw = canvas;
    develop();
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.classList.add('hidden');
    photo.classList.remove('hidden');
    msg.classList.add('hidden');
    el.querySelector('.cam-controls').classList.add('hidden');
    el.querySelector('.cam-form').classList.remove('hidden');
  }

  async function countdownAndSnap() {
    if (!video.videoWidth) return;
    snapBtn.disabled = true;
    const count = el.querySelector('.cam-count');
    count.classList.remove('hidden');
    for (const n of ['3', '2', '1']) {
      count.textContent = n;
      count.classList.remove('pop');
      void count.offsetWidth;
      count.classList.add('pop');
      await new Promise((r) => setTimeout(r, 700));
      if (sheet.closed) return;
    }
    count.classList.add('hidden');
    const flash = el.querySelector('.cam-flash');
    flash.classList.remove('go');
    void flash.offsetWidth;
    flash.classList.add('go');
    showShot(crop(video, video.videoWidth, video.videoHeight, true));
    snapBtn.disabled = false;
  }

  snapBtn.addEventListener('click', countdownAndSnap);
  el.querySelector('.cam-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    filter = FILTERS.find((f) => f.id === b.dataset.filter);
    video.style.filter = cssOf(filter);
    el.querySelectorAll('[data-filter]').forEach((x) => {
      x.classList.toggle('on', x === b);
      x.setAttribute('aria-pressed', x === b);
    });
    if (raw) develop();
  });
  el.querySelector('.cam-file input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      showShot(crop(img, img.naturalWidth, img.naturalHeight, false));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => toast('Could not read that photo', 'error');
    img.src = URL.createObjectURL(file);
  });
  el.querySelector('.cam-retake').addEventListener('click', startCamera);
  el.querySelector('.cam-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!shot) return;
    const f = new FormData(e.target);
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      await sendSelfie({ image: shot, name: f.get('name'), caption: f.get('caption') });
      sheet.set(`<div class="center" style="padding:20px 6px">
        <div class="success-check">${icon('check', 44)}</div>
        <h2>You’re in the queue, star! 🌟</h2>
        <p class="muted">The Boithok-Khana team will take a look. Once they approve it, your photo appears in the <b>Upcoming Stars</b> gallery.</p>
        <button class="btn primary" data-close>Done</button></div>`);
      confetti(80);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '✨ Send to the café';
      toast(esc(err.message), 'error');
    }
  });

  startCamera();
  return sheet;
}
