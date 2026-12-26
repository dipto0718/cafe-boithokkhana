// Home page: the cafe's landing page + entry point to every demo screen.
import { store } from '../store.js';
import { addBooking } from '../actions.js';
import { esc, icon, money } from '../utils.js';
import { hostAvatar, qrSvg, skyline, kolkataStrip, tableHash, tableUrl, toast, wordmark, confetti } from '../ui.js';
import { listSelfies, galleryHtml } from '../selfies.js';
import { installArt, artSvg, lookStyle, punchOf } from '../art.js';

export function vibeCards(s, { showAsk = true } = {}) {
  const items = (s.vibe || []).filter((v) => v.status !== 'no' && (showAsk || v.status === 'yes'));
  return items
    .map(
      (v, i) => `<article class="vibe ${v.status === 'ask' ? 'ask' : ''}" style="--i:${i}">
        <span class="status">${v.status === 'yes' ? '<span class="badge green">Yes</span>' : '<span class="badge gold">To confirm</span>'}</span>
        <span class="e">${esc(v.emoji)}</span>
        <h4>${esc(v.title)}</h4>
        <p>${esc(v.detail)}</p>
        ${
          v.video || v.audio
            ? `<div class="media-row">${v.video ? `<button class="btn sm gold" data-act="vibe-video" data-src="${esc(v.video)}">▶ Watch</button>` : ''}${v.audio ? `<button class="btn sm" data-act="vibe-audio" data-src="${esc(v.audio)}">🔊 Listen</button>` : ''}</div>`
            : ''
        }
      </article>`,
    )
    .join('');
}

export function hostsStage(s, size = 300) {
  const hosts = s.settings.hosts || [];
  return hosts
    .map(
      (h) => `<div class="host">${hostAvatar(h, size)}<b>${esc(h.name)}</b>${h.handle ? `<span>@${esc(h.handle)}</span>` : ''}</div>`,
    )
    .join('');
}

export function mountHub(root) {
  document.body.classList.add('is-hub');
  installArt();
  const s0 = store.state;
  const set = s0.settings;
  const marqueeWords = ['Cha', 'Adda', 'Coffee', 'Your second home', 'Netaji Nagar', 'Star guests', 'Scan · Order · Relax', 'বৈঠক-খানা'];
  const mq = marqueeWords.map((w) => `<span>✦ ${esc(w)}</span>`).join('');

  root.innerHTML = `
  <div class="hub">
    <header class="hub-hero">
      <div class="blob b1"></div><div class="blob b2"></div>
      <nav class="hub-nav">
        ${wordmark(s0, { small: true })}
        <span class="grow"></span>
        <a href="#menu" class="hide-sm">Menu</a>
        <a href="#vibe" class="hide-sm">Vibe</a>
        <a href="#stars" class="hide-sm">Star Wall</a>
        <a href="#demo" class="hide-sm">Demo</a>
        <a class="btn sm gold" href="#/admin">${icon('dashboard', 16)} Manager</a>
      </nav>
      <div class="hub-hero-inner">
        <div>
          <span class="eyebrow">${icon('pin', 14)} ${esc(set.address)}</span>
          <h1>${esc(set.cafeName.replace(/^Cafe\s+/i, 'Cafe '))}<span class="bn-big">${esc(set.cafeNameBn)}</span></h1>
          <p class="lead">${esc(set.tagline)} 🏠 — an Indian cultural adda spot in Kolkata. Scan the QR on your table, order from your phone, play while you wait and pay right at the table.</p>
          <div class="cta-row">
            <a class="btn gold lg" href="#demo">${icon('qr', 18)} Try table ordering</a>
            <a class="btn ghost lg" href="#vibe">${icon('sparkles', 18)} Feel the vibe</a>
          </div>
          <p class="small" style="margin-top:14px;opacity:.8">Open since ${esc(set.since)} · ${esc(set.phone)} · @${esc(set.instagram)}</p>
        </div>
        <div class="hosts-stage" id="hub-hosts">
          <div class="bubble">নমস্কার! Welcome 🙏</div>
          ${hostsStage(s0)}
        </div>
      </div>
      ${skyline()}
      ${kolkataStrip()}
    </header>

    <div class="marquee" aria-hidden="true"><div class="track">${mq}${mq}${mq}${mq}</div></div>

    <section class="fv-home" id="menu">
      <div class="fv-home-head reveal"><h2 class="fv-h">One table. <i>Eleven kinds of hungry.</i></h2></div>
      <div class="fv-row" id="hub-dishes"></div>
    </section>

    <section class="section" id="vibe">
      <div class="section-head reveal">
        <span class="kicker">The vibe</span>
        <h2>More than a cafe — a <span style="font-family:var(--bn);color:var(--red)">বৈঠকখানা</span></h2>
        <p class="muted">The drawing room of every Bengali home, where friends gather for cha and endless adda. Smoke, bring your pet, grab the guitar and sing with your gang — this is your second home.</p>
      </div>
      <div class="vibe-grid reveal" id="hub-vibe"></div>
      <div class="center reveal" style="margin-top:22px" id="hub-vibe-media"></div>
    </section>

    <section class="dark-band" id="stars">
      <div class="section" style="position:relative">
        <div class="spotlight"></div>
        <div class="section-head reveal">
          <span class="kicker" style="color:var(--gold)">Star Wall</span>
          <h2>Famous faces, same cosy chairs</h2>
          <p style="color:#b9a99c">Celebrities drop by Boithok-Khana for cha and adda. The owners can add every star visit, with a photo, from the Manager screen.</p>
        </div>
        <div class="stars-wall" id="hub-stars"></div>

        <div class="upcoming hidden" id="hub-upcoming">
          <div class="upcoming-head">
            <div>
              <span class="kicker" style="color:var(--gold)">Upcoming Stars ✨</span>
              <h3>Spotted at Boithok-Khana</h3>
            </div>
          </div>
          <div class="selfie-grid" id="hub-selfies"></div>
        </div>
      </div>
    </section>

    <section class="section" id="demo">
      <div class="section-head reveal">
        <span class="kicker">Live demo</span>
        <h2>One system for guests, waiters & kitchen</h2>
        <p class="muted">Open each screen in its own tab (or on different phones with <code>npm start</code>) and watch everything sync live.</p>
        <div id="hub-mode"></div>
      </div>
      <div class="roles">
        <a class="role-card reveal" style="--accent:var(--red);--d:.0s" href="#tables" data-act="scroll-tables">
          <span class="r-ic">📱</span><h3>Guest phone</h3>
          <p>Scan the table QR → menu, order, call the waiter, Wi-Fi, games, split the bill & pay.</p>
          <span class="go">Pick a table ${icon('back', 16, 'flip')}</span>
        </a>
        <a class="role-card reveal" style="--accent:#d99a00;--d:.08s" href="#/waiter" target="_blank">
          <span class="r-ic">🙋</span><h3>Waiter floor</h3>
          <p>Approve tables, send orders to the kitchen in one tap, answer calls, collect cash.</p>
          <span class="go">Open floor ${icon('external', 16)}</span>
        </a>
        <a class="role-card reveal" style="--accent:#1b1412;--d:.16s" href="#/kitchen" target="_blank">
          <span class="r-ic">👨‍🍳</span><h3>Kitchen display</h3>
          <p>Live tickets with timers that turn amber and red, all-day counts, bump when ready.</p>
          <span class="go">Open kitchen ${icon('external', 16)}</span>
        </a>
        <a class="role-card reveal" style="--accent:var(--green);--d:.24s" href="#/admin" target="_blank">
          <span class="r-ic">📊</span><h3>Manager</h3>
          <p>Sales dashboard, menu, table QR codes, reviews, bookings, star wall and cafe settings.</p>
          <span class="go">Open manager ${icon('external', 16)}</span>
        </a>
      </div>

      <h3 class="reveal" id="tables" style="margin:44px 0 6px;text-align:center">Scan a table</h3>
      <p class="muted center reveal small">Scan with your phone camera, or click a card to open that table as a guest in a new tab.</p>
      <div class="qr-strip reveal" id="hub-qr" style="margin-top:16px"></div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="section-head reveal">
        <span class="kicker">How table ordering works</span>
        <h2>Only your table can order</h2>
      </div>
      <div class="flow">
        <div class="flow-step reveal" style="--d:0s"><h4>Scan the QR</h4><p>Each table has its own QR code. The menu opens instantly — no app.</p></div>
        <div class="flow-step reveal" style="--d:.06s"><h4>Request to order</h4><p>Tap “Request to order” and wave at your waiter.</p></div>
        <div class="flow-step reveal" style="--d:.12s"><h4>Waiter accepts</h4><p>The waiter glances at your table and taps Accept.</p></div>
        <div class="flow-step reveal" style="--d:.18s"><h4>Your table code</h4><p>Your table gets a one-time 4-digit code. Friends join with it.</p></div>
        <div class="flow-step reveal" style="--d:.24s"><h4>Order & relax</h4><p>Orders go to the kitchen, you play, then split and pay at the table.</p></div>
      </div>
      <div class="shield-list" style="margin-top:22px">
        <div class="shield-item reveal"><span class="x">✕</span><div><b>Shared link from home</b><br>Waiter sees an empty table → denied.</div></div>
        <div class="shield-item reveal" style="--d:.06s"><span class="x">✕</span><div><b>Guessing the code</b><br>${esc(set.maxCodeAttempts)} wrong tries → device blocked.</div></div>
        <div class="shield-item reveal" style="--d:.12s"><span class="x">✕</span><div><b>Photo of the QR</b><br>The code dies as soon as the bill is paid.</div></div>
        <div class="shield-item reveal" style="--d:.18s"><span class="x">✕</span><div><b>Old QR stickers</b><br>Manager can rotate any table’s QR in one tap.</div></div>
      </div>
    </section>

    <section class="section" id="celebrate" style="padding-top:0">
      <div class="card reveal" style="padding:26px;border-radius:28px;background:linear-gradient(135deg,#fff,#fff4d6)">
        <div class="row wrap gap-lg" style="align-items:flex-start">
          <div class="grow" style="min-width:240px">
            <span class="kicker" style="color:var(--red);font-weight:800;font-size:.8rem;letter-spacing:.16em;text-transform:uppercase">Celebrations</span>
            <h2 style="font-size:2rem;margin-top:6px">Birthdays, anniversaries & adda nights 🎉</h2>
            <p class="muted">Celebrate with up to <b>10–15 guests</b>. Send an enquiry and the team will call you back to plan it.</p>
            <div class="row gap-sm wrap" style="margin-top:10px"><span class="badge gold">👥 Up to 15 guests</span><span class="badge green">🐾 Pets welcome</span><span class="badge">🎸 Bring your songs</span></div>
          </div>
          <form class="grow" id="booking-form" style="min-width:260px">
            <div class="form-grid">
              <label class="field"><span>Your name</span><input class="input" name="name" required maxlength="60" autocomplete="name"></label>
              <label class="field"><span>Phone</span><input class="input" name="phone" required inputmode="tel" maxlength="20" autocomplete="tel"></label>
              <label class="field"><span>Date</span><input class="input" type="date" name="date" required></label>
              <label class="field"><span>Guests</span><input class="input" type="number" name="guests" min="2" max="15" value="10" required></label>
            </div>
            <label class="field"><span>Occasion</span>
              <select class="input" name="occasion"><option>Birthday</option><option>Anniversary</option><option>Kitty party</option><option>Office adda</option><option>Book / poetry adda</option><option>Other</option></select>
            </label>
            <button class="btn primary block lg" type="submit">${icon('sparkles', 18)} Send enquiry</button>
          </form>
        </div>
      </div>
    </section>

    <footer class="footer">
      ${wordmark(s0, { tone: 'gold' })}
      <p style="margin-top:8px">${esc(set.tagline)} · ${esc(set.address)}</p>
      <div class="info-bar" style="color:#d9cbbf">
        <span>${icon('phone', 16)} ${esc(set.phone)}</span>
        <a style="color:var(--gold)" href="https://www.instagram.com/${esc(set.instagram)}/" target="_blank" rel="noopener">@${esc(set.instagram)}</a>
      </div>
      <p class="tiny" style="margin-top:18px;opacity:.75">Restaurant system created by <b style="color:var(--gold)">Diptanil Chakraborty</b> · built with ❤️ in Kolkata</p>
    </footer>
  </div>`;

  // Reveal-on-scroll
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    },
    { threshold: 0.12 },
  );
  root.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'scroll-tables') {
      e.preventDefault();
      document.getElementById('tables').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (act === 'vibe-video') playMedia('video', el.dataset.src);
    if (act === 'vibe-audio') playMedia('audio', el.dataset.src);
  });

  // Upcoming Stars gallery — approved selfies only; stays hidden until there are some.
  async function loadSelfies() {
    const host = root.querySelector('#hub-selfies');
    if (!host) return;
    const list = await listSelfies().catch(() => []);
    root.querySelector('#hub-upcoming').classList.toggle('hidden', !list.length);
    host.innerHTML = list.length ? galleryHtml(list) : '';
  }
  window.addEventListener('bk-selfies', loadSelfies);
  loadSelfies();

  // In-page anchors (#vibe etc.) must not trigger the hash router.
  root.querySelectorAll('a[href^="#"]:not([href^="#/"])').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  root.querySelector('#booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    await addBooking(Object.fromEntries(f));
    e.target.reset();
    confetti(60);
    toast('🎉 Enquiry sent! The Boithok-Khana team will call you back.', 'ok', 3600);
  });

  function update(s) {
    const cats = new Set();
    const picks = s.menu.filter((m) => m.popular && m.available && m.cat !== 'combos' && !cats.has(m.cat) && cats.add(m.cat));
    const first = s.tables[0];
    root.querySelector('#hub-dishes').innerHTML = picks
      .map(
        (m, i) => `<a class="fv-card" href="${first ? tableHash(first) : '#/'}" style="${lookStyle(m)};--i:${i}">${artSvg(m)}
          <div class="fv-body"><div class="fv-name">${esc(m.name)}</div><div class="fv-punch">${esc(punchOf(m))}</div><div class="fv-foot"><span class="fv-price">${money(m.price)}</span></div></div></a>`,
      )
      .join('');
    root.querySelector('#hub-vibe').innerHTML = vibeCards(s, { showAsk: s.settings.showUnconfirmed });
    root.querySelector('#hub-vibe-media').innerHTML = s.settings.welcomeVideo
      ? `<video src="${esc(s.settings.welcomeVideo)}" controls playsinline style="max-width:100%;border-radius:24px;box-shadow:var(--shadow-lg)"></video>`
      : `<span class="mode-note">🎬 Space reserved for the owners’ cafe-vibe video & voice notes</span>`;
    root.querySelector('#hub-stars').innerHTML = (s.stars || [])
      .map(
        (st) => `<article class="star-card reveal in">
          ${st.photo ? `<img src="${esc(st.photo)}" alt="${esc(st.name)}" loading="lazy">` : '<div class="placeholder"><span>★</span></div>'}
          <span class="badge gold" style="align-self:flex-start;margin-bottom:8px">🌟 Star guest${st.date ? ' · ' + esc(st.date) : ''}</span>
          <h4>${esc(st.name)}</h4>
          <p>${esc(st.note)}</p>
        </article>`,
      )
      .join('');
    root.querySelector('#hub-qr').innerHTML = s.tables
      .map(
        (t) => `<a class="qr-mini" href="${tableHash(t)}" target="_blank" rel="noopener" title="Open ${esc(t.name)} as a guest">
          <span class="scan-line"></span>
          ${qrSvg(tableUrl(t), 118)}
          <b>${esc(t.name)}</b><span class="tiny muted">${esc(t.zone)} · ${t.seats} seats</span>
        </a>`,
      )
      .join('');
    const lan = store.info?.lanUrls?.[0];
    const onLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || /^(192\.168|10\.|172\.)/.test(location.hostname);
    root.querySelector('#hub-mode').innerHTML =
      store.mode === 'server'
        ? onLocal
          ? `<span class="mode-note">📶 Live server mode${lan ? ` — phones on the same Wi-Fi: <b>${esc(lan)}</b>` : ''}</span>`
          : `<span class="mode-note">🌍 Live online demo — share this link; anyone can scan a table QR from their phone</span>`
        : `<span class="mode-note">💻 Browser demo mode — open the screens as tabs in this browser. Run <code>npm start</code> to sync real phones.</span>`;
  }

  return {
    update,
    unmount() {
      io.disconnect();
      window.removeEventListener('bk-selfies', loadSelfies);
      document.body.classList.remove('is-hub');
    },
  };
}

export function playMedia(kind, src) {
  import('../ui.js').then(({ openSheet }) => {
    openSheet({
      side: 'center',
      html:
        kind === 'video'
          ? `<video src="${esc(src)}" controls autoplay playsinline style="width:100%;border-radius:16px"></video>`
          : `<div class="center"><div style="font-size:3rem">🔊</div><audio src="${esc(src)}" controls autoplay style="width:100%"></audio></div>`,
    });
  });
}
