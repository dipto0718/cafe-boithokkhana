import { store } from '../store.js';
import { icon, clockTime } from '../utils.js';
import { logoMark, wordmark } from '../ui.js';

// Top bar shared by the staff screens.
export function staffTop(s, role, extra = '') {
  const live = store.mode === 'server';
  return `<header class="staff-top">
    <a href="#/" style="display:flex;align-items:center;gap:8px;text-decoration:none" aria-label="Home">${wordmark(s, { small: true, tone: 'red' })}</a>
    <span class="role hide-sm">${role}</span>
    <span class="grow"></span>
    <span class="live-dot ${live ? '' : 'local'}" title="${live ? 'Synced through the cafe server' : 'Synced between tabs of this browser'}">${live ? 'Live' : 'Tab sync'}</span>
    <span class="clock">${clockTime()}</span>
    ${extra}
    <nav class="row gap-sm hide-sm">
      <a class="btn sm ghost" href="#/waiter">${icon('users', 15)} Floor</a>
      <a class="btn sm ghost" href="#/kitchen">${icon('chef', 15)} Kitchen</a>
      <a class="btn sm ghost" href="#/admin">${icon('dashboard', 15)} Manager</a>
    </nav>
  </header>`;
}
