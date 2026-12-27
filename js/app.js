// Router & app bootstrap.
//   #/                 home (landing + demo hub)
//   #/t/<table>?k=<qr> guest phone for a table (what the QR code opens)
//   #/waiter           waiter floor
//   #/kitchen          kitchen display
//   #/admin[/section]  manager
//   #/game             Cafe Owner Simulator (loaded only when opened)
import { initStore, store } from './store.js';
import { parseHash, fmtElapsed } from './utils.js';
import { closeAllSheets } from './ui.js';
import { mountHub } from './views/hub.js';
import { mountGuest } from './views/guest.js';
import { mountWaiter } from './views/waiter.js';
import { mountKitchen } from './views/kitchen.js';
import { mountAdmin } from './views/admin.js';
import { mountManagerLogin, mountPinLogin } from './views/manager-login.js';
import { managerSession, roleSession } from './staff.js';

const host = document.getElementById('app');
let root = host;
let view = null;

function route() {
  const { path, params } = parseHash();
  view?.unmount?.();
  closeAllSheets();
  // A fresh element per screen: click handlers of the previous screen go with it.
  root = document.createElement('div');
  host.replaceChildren(root);
  window.scrollTo(0, 0);
  const [page, sub] = path;
  if (page === 't' && sub) {
    view = mountGuest(root, { tableId: decodeURIComponent(sub), token: params.get('k') || '' });
    document.title = 'Order · Cafe Boithok-Khana';
  } else if (page === 'waiter') {
    // Waiter floor is behind the waiter PIN.
    view = roleSession('waiter') ? mountWaiter(root) : mountPinLogin(root, route, 'waiter');
    document.title = 'Floor · Cafe Boithok-Khana';
  } else if (page === 'kitchen') {
    view = mountKitchen(root);
    document.title = 'Kitchen · Cafe Boithok-Khana';
  } else if (page === 'admin') {
    // Manager screens are behind a PIN.
    view = managerSession() ? mountAdmin(root, sub) : mountManagerLogin(root, route);
    document.title = 'Manager · Cafe Boithok-Khana';
  } else if (page === 'game') {
    view = mountLater(root);
    document.title = 'Cafe Owner Simulator · Cafe Boithok-Khana';
  } else {
    view = mountHub(root);
    document.title = 'Cafe Boithok-Khana · Your second home';
  }
  view.update(store.state);
}

// The game has its own code and styles; other screens never download them.
function mountLater(el) {
  let game = null;
  let gone = false;
  el.innerHTML = '<div class="boot"><p>Opening the shutters…</p></div>';
  const css = new Promise((ok, fail) => {
    if (document.querySelector('link[data-game]')) return ok();
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/game.css', onload: ok, onerror: () => (link.remove(), fail(new Error('css/game.css'))) });
    link.dataset.game = '';
    document.head.append(link);
  });
  Promise.all([import('./views/game.js'), css])
    .then(([m]) => {
      if (!gone) game = m.mountGame(el);
    })
    .catch((err) => {
      console.error(err);
      if (!gone) el.innerHTML = '<div class="boot"><p>The game could not load. Check your internet and reload.</p></div>';
    });
  return {
    update() {},
    unmount() {
      gone = true;
      game?.unmount();
    },
  };
}

function tick() {
  const now = Date.now();
  document.querySelectorAll('[data-since]').forEach((el) => {
    el.textContent = fmtElapsed(now - +el.dataset.since);
  });
  view?.tick?.();
}

async function start() {
  try {
    await initStore();
  } catch (err) {
    console.error(err);
    root.innerHTML = '<div class="boot"><p>Could not start the app. Please reload.</p></div>';
    return;
  }
  store.subscribe((s) => view?.update(s));
  window.addEventListener('hashchange', route);
  setInterval(tick, 1000);
  route();
}

start();
