// PIN keypad in front of the Manager (0155) and Waiter (4321) screens.
import { store } from '../store.js';
import { toast, wordmark } from '../ui.js';
import { ROLES, checkRolePin, rememberRole } from '../staff.js';

export function mountPinLogin(root, onDone, role = 'manager') {
  const r = ROLES[role];
  document.body.classList.add('is-pin-login');
  let pin = '';
  let fails = 0;
  let lockedUntil = 0;

  root.innerHTML = `<div class="kds-login ${r.cls}">
    <div class="kl-card">
      ${wordmark(store.state, { tone: 'gold' })}
      <h1>${r.title}</h1>
      <p class="kl-sub">${r.sub}</p>
      <div class="kl-dots">${'<span></span>'.repeat(4)}</div>
      <div class="kl-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok']
        .map((k) => `<button data-key="${k}" aria-label="${k === 'back' ? 'Delete' : k === 'ok' ? 'Log in' : k}">${k === 'back' ? '⌫' : k === 'ok' ? '✓' : k}</button>`)
        .join('')}</div>
      <p class="kl-msg" id="kl-msg"></p>
      <a class="btn ghost sm" style="color:#b9a99c" href="#/">← Back to home</a>
    </div>
  </div>`;

  const dots = () => root.querySelectorAll('.kl-dots span').forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const msg = root.querySelector('#kl-msg');

  function press(k) {
    if (Date.now() < lockedUntil) {
      msg.textContent = `Too many tries — wait ${Math.ceil((lockedUntil - Date.now()) / 1000)} s`;
      return;
    }
    if (k === 'back') pin = pin.slice(0, -1);
    else if (/^\d$/.test(k) && pin.length < 4) pin += k;
    dots();
    if (pin.length < 4 && k !== 'ok') return;
    if (checkRolePin(store.state, role, pin)) {
      rememberRole(role);
      toast(role === 'waiter' ? '🙋 Floor unlocked' : '🔓 Welcome back, manager', 'ok', 1800);
      return onDone();
    }
    fails++;
    pin = '';
    if (fails >= 5) {
      lockedUntil = Date.now() + 30000;
      fails = 0;
    }
    const card = root.querySelector('.kl-card');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    dots();
    msg.textContent = Date.now() < lockedUntil ? 'Too many wrong PINs — locked for 30 seconds' : 'Wrong PIN, try again';
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-key]');
    if (b) press(b.dataset.key);
  });
  const onKey = (e) => {
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('back');
    else if (e.key === 'Enter') press('ok');
  };
  document.addEventListener('keydown', onKey);

  return {
    update() {},
    unmount() {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('is-pin-login');
    },
  };
}

export const mountManagerLogin = (root, onDone) => mountPinLogin(root, onDone, 'manager');
