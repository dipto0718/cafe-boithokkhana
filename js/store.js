// State store with two sync modes:
//  • server — `npm start`: shared state on the Node server, pushed live over SSE,
//    so phones on the same Wi-Fi, the waiter tablet and the kitchen screen all sync.
//  • local  — static hosting (GitHub Pages): state lives in localStorage and syncs
//    between tabs of the same browser via the `storage` event.
import { createSeed, SCHEMA } from './data.js';
import { rid } from './utils.js';

const KEY = 'boithokkhana-state';
let state = null;
let mode = 'local';
let serverInfo = null;
const listeners = new Set();

export const store = {
  get state() {
    return state;
  },
  get mode() {
    return mode;
  },
  get info() {
    return serverInfo;
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

function emit() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch (err) {
      console.error(err);
    }
  }
}

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

function writeLocal(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch (err) {
    console.warn('Could not save to localStorage', err);
  }
}

async function putState(next, baseRev) {
  return fetch('api/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseRev, state: next }),
  });
}

export async function initStore() {
  try {
    const res = await fetch('api/state', { cache: 'no-store' });
    const type = res.headers.get('content-type') || '';
    if (res.ok && type.includes('application/json')) {
      const remote = await res.json();
      mode = 'server';
      if (remote && remote.schema === SCHEMA) {
        state = remote;
      } else {
        const seed = createSeed();
        const put = await putState(seed, remote?.rev ?? 0);
        if (put.ok) {
          seed.rev = (await put.json()).rev;
          state = seed;
        } else {
          state = await put.json(); // someone else seeded first
        }
      }
      try {
        serverInfo = await (await fetch('api/info', { cache: 'no-store' })).json();
      } catch {
        serverInfo = null;
      }
      const events = new EventSource('api/events');
      // The selfie gallery changed (new photo / approved / removed).
      events.addEventListener('selfies', () => window.dispatchEvent(new Event('bk-selfies')));
      events.addEventListener('state', async (e) => {
        const next = JSON.parse(e.data);
        if (!next) {
          // Server was wiped (fresh start) — seed it again.
          const seed = createSeed();
          const put = await putState(seed, 0);
          if (put.ok) {
            seed.rev = (await put.json()).rev;
            state = seed;
            emit();
          }
          return;
        }
        // Newer revision, or a different data set (server reset / restarted empty).
        if (!state || next.rev > state.rev || next.seedId !== state.seedId) {
          state = next;
          emit();
        }
      });
      return;
    }
  } catch {
    // no server — fall through to local mode
  }

  mode = 'local';
  state = readLocal();
  if (!state || state.schema !== SCHEMA) {
    state = localSeed();
    state.rev = 1;
    writeLocal(state);
  }
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      state = JSON.parse(e.newValue);
      emit();
    }
  });
}

// On a static host every browser has its own data, so the table QR codes must be
// the same everywhere: a phone can then scan the QR shown on a laptop.
function localSeed() {
  const seed = createSeed();
  for (const t of seed.tables) t.qrToken = `demo-${t.id}`;
  return seed;
}

// Apply a mutation. `fn` receives a draft copy of the latest state and may
// mutate it and return a value. In server mode it is re-run on conflicts,
// so it must only depend on the draft it receives.
export async function update(fn) {
  if (mode === 'local') {
    const fresh = readLocal() || state;
    const draft = structuredClone(fresh);
    const out = fn(draft);
    draft.rev = (fresh.rev || 0) + 1;
    writeLocal(draft);
    state = draft;
    emit();
    return out;
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const base = state;
    const draft = structuredClone(base);
    const out = fn(draft);
    const res = await putState(draft, base.rev);
    if (res.ok) {
      const { rev } = await res.json();
      draft.rev = rev;
      if (!state || rev > state.rev) {
        state = draft;
        emit();
      }
      return out;
    }
    if (res.status === 409) {
      const current = await res.json();
      if (current) state = current;
      else state = { ...createSeed(), rev: 0 }; // server is empty — rebuild on a fresh seed
      continue;
    }
    throw new Error('Could not save — is the server running?');
  }
  throw new Error('Too many people editing at once — please try again.');
}

export async function resetDemo() {
  const seed = mode === 'local' ? localSeed() : createSeed();
  await update((draft) => {
    for (const k of Object.keys(draft)) if (k !== 'rev') delete draft[k];
    Object.assign(draft, seed, { rev: draft.rev });
  });
}

// One id per browser tab, so two tabs behave like two phones.
export function deviceId() {
  let id = sessionStorage.getItem('bk-device');
  if (!id) {
    id = 'd' + rid(10);
    sessionStorage.setItem('bk-device', id);
  }
  return id;
}

export function logEvent(draft, msg, type = 'info', tableId = null) {
  draft.log.unshift({ id: rid(6), at: Date.now(), type, msg, tableId });
  if (draft.log.length > 80) draft.log.length = 80;
}
