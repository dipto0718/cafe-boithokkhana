// Little games to play while the food is on its way.
import { confetti } from '../ui.js';
import { esc } from '../utils.js';

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function mountMemory(el) {
  const faces = ['☕', '🫖', '🥟', '🍮', '🐟', '🌯', '🍫', '🍋'];
  let cards, open, moves, matched, lock, started;
  const reset = () => {
    cards = shuffle([...faces, ...faces]).map((f, i) => ({ id: i, f, done: false }));
    open = [];
    moves = 0;
    matched = 0;
    lock = false;
    started = Date.now();
    draw();
  };
  const draw = () => {
    el.innerHTML = `<div class="row between" style="margin-bottom:10px"><b>Cha-pair memory</b><span class="small muted">Moves: ${moves} · Pairs: ${matched}/8</span></div>
      <div class="memory">${cards
        .map((c) => `<button class="mem-card ${c.done || open.includes(c.id) ? 'flip' : ''} ${c.done ? 'matched' : ''}" data-mem="${c.id}" aria-label="card"><span class="face front">বৈ</span><span class="face back">${c.f}</span></button>`)
        .join('')}</div>
      <div class="center" style="margin-top:12px"><button class="btn sm" data-mem-reset>↻ New game</button></div>`;
  };
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-mem-reset]')) return reset();
    const b = e.target.closest('[data-mem]');
    if (!b || lock) return;
    const id = +b.dataset.mem;
    const card = cards[id];
    if (card.done || open.includes(id)) return;
    open.push(id);
    b.classList.add('flip');
    if (open.length === 2) {
      moves++;
      const [a, c] = open.map((i) => cards[i]);
      if (a.f === c.f) {
        a.done = c.done = true;
        matched++;
        open = [];
        draw();
        if (matched === 8) {
          confetti(80);
          const secs = Math.round((Date.now() - started) / 1000);
          el.insertAdjacentHTML('afterbegin', `<div class="badge green" style="margin-bottom:8px">🏆 Done in ${moves} moves, ${secs}s!</div>`);
        }
      } else {
        lock = true;
        setTimeout(() => {
          open = [];
          lock = false;
          draw();
        }, 800);
      }
    }
  });
  reset();
}

export function mountTicTacToe(el, opts = {}) {
  let board, over, msg;
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const winner = (b) => {
    for (const l of lines) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { p: b[l[0]], l };
    return b.every(Boolean) ? { p: 'draw', l: [] } : null;
  };
  const reset = () => {
    board = Array(9).fill(null);
    over = null;
    msg = 'You are ☕ — beat the 🫖!';
    draw();
  };
  const cpu = () => {
    // win, block, centre, corner, any
    const free = board.map((v, i) => (v ? null : i)).filter((i) => i !== null);
    const tryFor = (p) => free.find((i) => {
      const b = [...board];
      b[i] = p;
      return winner(b)?.p === p;
    });
    let move = tryFor('O') ?? tryFor('X');
    if (move === undefined) move = board[4] ? undefined : 4;
    if (move === undefined) move = shuffle([0, 2, 6, 8]).find((i) => !board[i]);
    if (move === undefined) move = free[Math.floor(Math.random() * free.length)];
    if (move !== undefined) board[move] = 'O';
  };
  const draw = () => {
    const w = winner(board);
    el.innerHTML = `<div class="row between" style="margin-bottom:10px"><b>Tic-tac-cha</b><span class="small muted">${esc(msg)}</span></div>
      <div class="ttt">${board
        .map((v, i) => `<button data-ttt="${i}" ${v || over ? 'disabled' : ''} class="${w && w.l.includes(i) ? 'win' : ''}">${v ? `<span>${v === 'X' ? '☕' : '🫖'}</span>` : ''}</button>`)
        .join('')}</div>
      <div class="center" style="margin-top:12px"><button class="btn sm" data-ttt-reset>↻ Play again</button></div>`;
  };
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-ttt-reset]')) return reset();
    const b = e.target.closest('[data-ttt]');
    if (!b || over) return;
    const i = +b.dataset.ttt;
    if (board[i]) return;
    board[i] = 'X';
    let w = winner(board);
    if (!w) {
      cpu();
      w = winner(board);
    }
    if (w) {
      over = w.p;
      msg = w.p === 'X' ? 'You win! Free smile on the house 😄' : w.p === 'O' ? 'The teapot wins this round!' : "It's a draw — like every adda debate.";
      if (w.p === 'X') confetti(60);
    }
    draw();
    if (w) opts.onEnd?.(w.p);
  });
  reset();
}

const QUIZ = [
  { q: 'Which Kolkata landmark is a cantilever bridge over the Hooghly?', a: ['Vidyasagar Setu', 'Howrah Bridge', 'Second Hooghly Bridge', 'Jubilee Bridge'], c: 1 },
  { q: '“Adda” in Bengali culture means…', a: ['A sweet', 'A long, relaxed conversation with friends', 'A dance', 'A tram ride'], c: 1 },
  { q: 'Darjeeling tea is grown in which state?', a: ['Assam', 'Kerala', 'West Bengal', 'Sikkim'], c: 2 },
  { q: 'What colour does butterfly pea tea turn with lemon?', a: ['Green', 'Purple', 'Orange', 'Stays blue'], c: 1 },
  { q: 'Which white marble monument stands near the Maidan?', a: ['Victoria Memorial', 'Marble Palace', 'Writers’ Building', 'Shaheed Minar'], c: 0 },
  { q: 'Mishti doi is traditionally set in a…', a: ['Glass jar', 'Steel bowl', 'Clay pot', 'Banana leaf'], c: 2 },
  { q: 'Kolkata still runs which heritage transport, unique in India?', a: ['Trams', 'Cable cars', 'Monorail', 'Funicular'], c: 0 },
  { q: 'A “bhanr” is a…', a: ['Clay tea cup', 'Fish curry', 'Folk song', 'Paper kite'], c: 0 },
];

export function mountQuiz(el, opts = {}) {
  let order, idx, score, answered;
  const reset = () => {
    order = shuffle(QUIZ).slice(0, opts.count || 5);
    idx = 0;
    score = 0;
    answered = false;
    draw();
  };
  const draw = () => {
    if (idx >= order.length) {
      el.innerHTML = `<div class="center"><div style="font-size:3rem">${score >= order.length - 1 ? '🏆' : score >= 2 ? '👏' : '☕'}</div>
        <h3>You scored ${score}/${order.length}</h3><p class="muted">${score >= order.length - 1 ? 'A true Kolkata adda champion!' : 'Another cup and try again?'}</p>
        <button class="btn primary" data-quiz-reset>Play again</button></div>`;
      if (score >= order.length - 1) confetti(70);
      opts.onFinish?.(score);
      return;
    }
    const item = order[idx];
    el.innerHTML = `<div class="row between" style="margin-bottom:10px"><b>Kolkata adda quiz</b><span class="small muted">Q${idx + 1}/${order.length} · Score ${score}</span></div>
      <p style="font-weight:700">${esc(item.q)}</p>
      ${item.a.map((a, i) => `<button class="quiz-opt" data-quiz="${i}">${esc(a)}</button>`).join('')}`;
    answered = false;
  };
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-quiz-reset]')) return reset();
    const b = e.target.closest('[data-quiz]');
    if (!b || answered) return;
    answered = true;
    const item = order[idx];
    const pick = +b.dataset.quiz;
    const buttons = el.querySelectorAll('[data-quiz]');
    buttons[item.c].classList.add('right');
    if (pick === item.c) score++;
    else b.classList.add('wrong');
    setTimeout(() => {
      idx++;
      draw();
    }, 900);
  });
  reset();
}
