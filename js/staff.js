// Kitchen staff (cooks) and the kitchen-screen login.
// PINs are stored hashed, never as plain text. This is a lightweight front-door
// lock for a shared kitchen tablet — not bank-grade security (see README).
import { rid } from './utils.js';

// cyrb53 — small, fast string hash
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export const hashPin = (pin, cookId) => cyrb53(`boithokkhana:${cookId}:${pin}`);

export function makeCook(name, pin, emoji = '👨‍🍳') {
  const id = 'c' + rid(6);
  return { id, name: String(name).trim().slice(0, 30), emoji, pin: hashPin(String(pin), id) };
}

// One cook to start with — rename, change the PIN or add more in Manager → Kitchen staff.
export function seedCooks() {
  return [makeCook('Cook', '1234', '🧑‍🍳')];
}

// ── Manager PIN ─────────────────────────────────────────
// Stored hashed in settings.managerPin; until the owners change it, the
// starting PIN is 0155.
// ── Role PINs (manager 0155, waiter 4321) ───────────────
// Stored hashed in settings.<role>Pin; until changed, the starting PINs apply.
export const ROLES = {
  manager: { title: 'Manager login', sub: 'Enter the 4-digit manager PIN', start: '0155', cls: 'mgr-login' },
  waiter: { title: 'Waiter login', sub: 'Enter the 4-digit waiter PIN', start: '4321', cls: 'wtr-login' },
};
export const hashRolePin = (role, pin) => cyrb53(`boithokkhana:${role}:${pin}`);

export function checkRolePin(state, role, pin) {
  const saved = state.settings?.[`${role}Pin`];
  return hashRolePin(role, String(pin)) === (saved || hashRolePin(role, ROLES[role].start));
}
export function roleSession(role) {
  try {
    const saved = JSON.parse(localStorage.getItem(`bk-${role}`));
    return !!saved && Date.now() - saved.at < 12 * 3600e3;
  } catch {
    return false;
  }
}
export function rememberRole(role) {
  try {
    localStorage.setItem(`bk-${role}`, JSON.stringify({ at: Date.now() }));
  } catch {}
}
export function forgetRole(role) {
  try {
    localStorage.removeItem(`bk-${role}`);
  } catch {}
}

// Manager shortcuts (used by the Manager screens)
export const hashManagerPin = (pin) => hashRolePin('manager', pin);
export const checkManagerPin = (state, pin) => checkRolePin(state, 'manager', pin);
export const managerSession = () => roleSession('manager');
export const rememberManager = () => rememberRole('manager');
export const forgetManager = () => forgetRole('manager');

const KEY = 'bk-cook';
const TTL = 12 * 3600e3; // a kitchen shift

export function currentCook(state) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || Date.now() - saved.at > TTL) return null;
    return (state.cooks || []).find((c) => c.id === saved.id) || null;
  } catch {
    return null;
  }
}

export function checkPin(cook, pin) {
  return cook && cook.pin === hashPin(String(pin), cook.id);
}

export function rememberCook(cook) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ id: cook.id, at: Date.now() }));
  } catch {}
}

export function forgetCook() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
