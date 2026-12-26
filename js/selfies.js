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

// ── Selfie camera ──────────────────────────────────────────
// Opens the front ("selfie") camera, counts down 3-2-1, frames the shot with the
// Boithok-Khana border and sends it for approval.
export function openSelfieCamera(s, { defaultName = '' } = {}) {
  let stream = null;
  let shot = '';
  const sheet = openSheet({
    cls: 'selfie-sheet',
    onClose: () => stream?.getTracks().forEach((t) => t.stop()),
    html: `<div class="sheet-head"><h2>📸 Strike a pose, star!</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 18)}</button></div>
      <div class="cam-stage">
        <video class="cam-video" playsinline autoplay muted></video>
        <img class="cam-photo hidden" alt="Your selfie">
        <div class="cam-frame">${wordmark(s, { small: true })}<span class="cam-tag">🌟 Upcoming star</span></div>
        <div class="cam-count hidden"></div>
        <div class="cam-flash"></div>
        <div class="cam-msg hidden"></div>
      </div>
      <div class="cam-controls">
        <button class="btn primary lg cam-snap">${icon('camera', 18)} Take selfie</button>
        <label class="btn ghost cam-file">🖼️ Use a photo<input type="file" accept="image/*" capture="user" hidden></label>
      </div>
      <form class="cam-form hidden">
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

  // Square crop + café frame, drawn onto a canvas → JPEG data URL.
  function frame(source, sw, sh, mirror) {
    const size = 900;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const side = Math.min(sw, sh);
    g.save();
    if (mirror) {
      g.translate(size, 0);
      g.scale(-1, 1);
    }
    g.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, size, size);
    g.restore();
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

  function showShot(dataUrl) {
    shot = dataUrl;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.classList.add('hidden');
    photo.src = dataUrl;
    photo.classList.remove('hidden');
    msg.classList.add('hidden');
    el.querySelector('.cam-controls').classList.add('hidden');
    el.querySelector('.cam-form').classList.remove('hidden');
    el.querySelector('.cam-form [name="name"]').focus({ preventScroll: true });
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
    showShot(frame(video, video.videoWidth, video.videoHeight, true));
    snapBtn.disabled = false;
  }

  snapBtn.addEventListener('click', countdownAndSnap);
  el.querySelector('.cam-file input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      showShot(frame(img, img.naturalWidth, img.naturalHeight, false));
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
