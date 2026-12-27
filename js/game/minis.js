// What happens when Promith joins a table: adda, a joke or a quick game.
//   openMoment(el, kind, guest, done) → { stop }   done(won) once it is finished
import { esc } from '../utils.js';
import { pic } from '../art.js';
import { mountTicTacToe, mountQuiz } from '../views/games.js';
import { ADDAS, JOKES, LAUGH, GROAN, NAMES } from './lines.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const memory = {}; // no repeats until everything was seen
function fresh(name, list) {
  if (!memory[name]?.length) memory[name] = [...list].sort(() => Math.random() - 0.5);
  return memory[name].pop();
}
export const face = (g) => `<img src="assets/game/g-${g}.webp" alt="" draggable="false">`;
const over = (el, won, text) => {
  el.innerHTML = `<p class="gm-res">${esc(text)}</p>${won ? '<p class="gm-plus">Table happy · energy up</p>' : ''}`;
};

function adda(el, guest, done) {
  const t = fresh('adda', ADDAS);
  el.innerHTML = `<p class="gm-quote"><b>${esc(NAMES[guest])}</b>${esc(t.q)}</p><div class="gm-opts">${t.a.map(([x], i) => `<button type="button" data-o="${i}">${esc(x)}</button>`).join('')}</div>`;
  el.onclick = (e) => {
    const b = e.target.closest('[data-o]');
    if (!b) return;
    over(el, true, t.a[+b.dataset.o][1]);
    done(true);
  };
}

function joke(el, guest, done) {
  const t = fresh('joke', JOKES);
  el.innerHTML = `<p class="gm-quote"><b>Promith</b>${esc(t.q)}</p><p class="gm-hint">Pick the punchline</p><div class="gm-opts">${t.a.map((x, i) => `<button type="button" data-o="${i}">${esc(x)}</button>`).join('')}</div>`;
  el.onclick = (e) => {
    const b = e.target.closest('[data-o]');
    if (!b) return;
    const won = +b.dataset.o === t.good;
    over(el, won, pick(won ? LAUGH : GROAN));
    done(won);
  };
}

// Panja: tap faster than the guest pushes.
function panja(el, guest, done) {
  let v = 50;
  el.innerHTML = `<p class="gm-hint">Panja with ${esc(NAMES[guest])}. Tap fast!</p>
    <div class="gm-panja"><img src="assets/people/p-flex.webp" alt=""><div class="gm-rope"><i></i></div>${face(guest)}</div>
    <button type="button" class="gm-big" data-push>PUSH!</button>`;
  const bar = el.querySelector('.gm-rope i');
  const show = () => (bar.style.left = v + '%');
  show();
  const end = (won) => {
    clearInterval(timer);
    el.onclick = null;
    over(el, won, won ? 'Table shakes. Promith wins!' : `${NAMES[guest]} wins! Promith blames the table.`);
    done(won);
  };
  const timer = setInterval(() => {
    v -= 1.15;
    show();
    if (v <= 4) end(false);
  }, 100);
  el.onclick = (e) => {
    if (!e.target.closest('[data-push]')) return;
    v += 5;
    show();
    if (v >= 96) end(true);
  };
  return () => clearInterval(timer);
}

// Roshogollas pop up on the plate: catch them before they are gone.
function sweets(el, guest, done) {
  let left = 14;
  let got = 0;
  const need = 7;
  el.innerHTML = `<p class="gm-hint">Catch ${need} roshogollas! <b data-got>0</b></p><div class="gm-sweets">${Array.from({ length: 9 }, (_, i) => `<button type="button" data-s="${i}" aria-label="plate ${i + 1}"></button>`).join('')}</div>`;
  const cells = [...el.querySelectorAll('[data-s]')];
  const end = () => {
    clearInterval(timer);
    el.onclick = null;
    const won = got >= need;
    over(el, won, won ? `${got} roshogollas. Zero shame.` : `Only ${got}. ${NAMES[guest]} ate the rest.`);
    done(won);
  };
  const pop = () => {
    cells.forEach((c) => {
      c.innerHTML = '';
      c.classList.remove('on');
    });
    if (!left-- || got >= need) return end();
    const c = pick(cells);
    c.innerHTML = pic('in-scoop', '', true);
    c.classList.add('on');
  };
  const timer = setInterval(pop, 800);
  el.onclick = (e) => {
    const c = e.target.closest('.on');
    if (!c) return;
    c.classList.remove('on');
    c.innerHTML = '<span>+1</span>';
    el.querySelector('[data-got]').textContent = ++got;
  };
  return () => clearInterval(timer);
}

const box = (el) => el.appendChild(document.createElement('div'));
function tictac(el, guest, done) {
  el.innerHTML = '';
  mountTicTacToe(box(el), { onEnd: (p) => done(p !== 'O') });
}
function quiz(el, guest, done) {
  el.innerHTML = '';
  mountQuiz(box(el), { count: 3, onFinish: (n) => done(n >= 2) });
}

const GAMES = [panja, sweets, tictac, quiz];

export function openMoment(el, kind, guest, done) {
  el.onclick = null;
  let said = false;
  const once = (won) => {
    if (said) return;
    said = true;
    done(won);
  };
  const run = kind === 'adda' ? adda : kind === 'joke' ? joke : fresh('game', GAMES);
  const stop = run(el, guest, once);
  return {
    stop() {
      said = true;
      stop?.();
      el.onclick = null;
    },
  };
}
