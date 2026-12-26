// Menu artwork. Every dish gets its own colour world: a deep background colour,
// a big ghost word, and an illustrated product with a garnish and floating bits.
//
// The products are ~20 SVG <symbol>s drawn once and recoloured per dish with CSS
// variables, so 197 dishes cost no image downloads:
//   --a main colour · --b second colour · --c garnish · --d crockery
// A real cut-out photo (Manager → Menu → Photo) replaces the drawing when set.
import { esc } from './utils.js';

// ── tiny seeded random so the procedural bits are the same on every load ──
function rng(seed) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const f1 = (n) => Math.round(n * 10) / 10;
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Shading is done with shared black/white overlays on top of flat colours.
const DEFS = `
  <linearGradient id="ar-cyl" x1="0" x2="1" y1="0" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".16" stop-color="#fff" stop-opacity=".26"/>
    <stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".68" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>
  <linearGradient id="ar-down" x1="0" x2="0" y1="0" y2="1"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
  <linearGradient id="ar-up" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="ar-ball" cx=".34" cy=".26" r=".86"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".32" stop-color="#fff" stop-opacity=".08"/><stop offset=".62" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".46"/></radialGradient>
  <radialGradient id="ar-soft" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="ar-ice" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>`;

const shadow = (cx = 100, cy = 200, rx = 74, ry = 12) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#ar-soft)"/>`;
const ice = (x, y, s = 24, r = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * 0.24}" fill="url(#ar-ice)" stroke="#fff" stroke-opacity=".75" stroke-width="1.4"/><path d="M${-s * 0.28} ${s * 0.12}V${-s * 0.16}Q${-s * 0.28} ${-s * 0.28} ${-s * 0.12} ${-s * 0.28}H${s * 0.1}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/></g>`;
const straw = (x1, y1, x2, y2, w = 9) =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="var(--c)" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-opacity=".75" stroke-width="${w}" stroke-dasharray="7 11"/><path d="M${x1 + 2.6} ${y1}L${x2 + 2.6} ${y2}" stroke="#000" stroke-opacity=".2" stroke-width="2.4"/>`;
const plate = (cy = 176, rx = 88, ry = 24, fill = 'var(--d)') =>
  `${shadow(100, cy + 20, rx * 0.95, 13)}<ellipse cx="100" cy="${cy + 6}" rx="${rx}" ry="${ry}" fill="#000" opacity=".28"/><ellipse cx="100" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/><ellipse cx="100" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#ar-up)" opacity=".5"/><ellipse cx="100" cy="${cy + 1}" rx="${rx * 0.74}" ry="${ry * 0.7}" fill="#000" opacity=".1"/>`;
const bowlFront = (top = 134, rx = 78) => `
  <path d="M${100 - rx} ${top}Q${100 - rx + 8} 198 78 202H122Q${100 + rx - 8} 198 ${100 + rx} ${top}Q100 ${top + 46} ${100 - rx} ${top}Z" fill="var(--d)"/>
  <path d="M${100 - rx} ${top}Q${100 - rx + 8} 198 78 202H122Q${100 + rx - 8} 198 ${100 + rx} ${top}Q100 ${top + 46} ${100 - rx} ${top}Z" fill="url(#ar-cyl)" opacity=".75"/>
  <path d="M${100 - rx} ${top}Q100 ${top + 46} ${100 + rx} ${top}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>`;
const bowlBack = (top = 134, rx = 78, ry = 21) => `${shadow(100, 203, 66, 11)}<ellipse cx="100" cy="${top}" rx="${rx}" ry="${ry}" fill="var(--d)"/><ellipse cx="100" cy="${top}" rx="${rx}" ry="${ry}" fill="#000" opacity=".34"/>`;
const leaf = (x, y, s, r, col = 'var(--c)') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C8-14 26-16 38-6C28 8 12 10 0 0Z" fill="${col}"/><path d="M0 0C8-14 26-16 38-6C28 8 12 10 0 0Z" fill="url(#ar-ball)"/><path d="M2 0Q18-5 34-6" stroke="#fff" stroke-opacity=".45" stroke-width="1.3" fill="none"/></g>`;
const citrus = (x, y, r, col = 'var(--c)') =>
  `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${col}"/><circle r="${r * 0.86}" fill="#FFF7DC"/>${range(8).map((i) => `<path d="M0 0L${f1(Math.cos((i * Math.PI) / 4 + 0.1) * r * 0.78)} ${f1(Math.sin((i * Math.PI) / 4 + 0.1) * r * 0.78)}A${r * 0.78} ${r * 0.78} 0 0 1 ${f1(Math.cos(((i + 1) * Math.PI) / 4 - 0.1) * r * 0.78)} ${f1(Math.sin(((i + 1) * Math.PI) / 4 - 0.1) * r * 0.78)}Z" fill="${col}" opacity=".92"/>`).join('')}<circle r="${r}" fill="url(#ar-ball)" opacity=".55"/></g>`;

// Irregular crispy nugget
function nugget(x, y, r, rand, fill = 'var(--a)') {
  const pts = range(9).map((i) => {
    const a = (i / 9) * Math.PI * 2;
    const q = r * (0.84 + rand() * 0.32);
    return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.86];
  });
  const mid = (p, q) => `${f1((p[0] + q[0]) / 2)} ${f1((p[1] + q[1]) / 2)}`;
  const d = `M${mid(pts[8], pts[0])}` + pts.map((p, i) => `Q${f1(p[0])} ${f1(p[1])} ${mid(p, pts[(i + 1) % 9])}`).join('') + 'Z';
  return `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#ar-ball)"/><path d="M${f1(x - r * 0.5)} ${f1(y - r * 0.22)}Q${f1(x - r * 0.3)} ${f1(y - r * 0.58)} ${f1(x + r * 0.1)} ${f1(y - r * 0.56)}" stroke="#fff" stroke-opacity=".6" stroke-width="${f1(r * 0.16)}" stroke-linecap="round" fill="none"/>`;
}
// Mound of points, back to front
function mound(rand, rows) {
  return rows.flatMap(([n, y, half, r]) => range(n).map((i) => [100 - half + (n === 1 ? half : (i * 2 * half) / (n - 1)) + (rand() - 0.5) * 7, y + (rand() - 0.5) * 7, r + rand() * 2.6]));
}
const sprinkle = (rand, n, cx, cy, w, h, draw) => range(n).map(() => draw(f1(cx + (rand() - 0.5) * w), f1(cy + (rand() - 0.5) * h), Math.round(rand() * 360))).join('');

// ── Products (viewBox 0 0 200 220) ─────────────────────────
const S = {};

S.kulhad = () => `${shadow(100, 199, 56, 11)}
  <path d="M50 78L62 184Q64 197 77 197H123Q136 197 138 184L150 78Z" fill="#BC683E"/>
  <path d="M50 78L62 184Q64 197 77 197H123Q136 197 138 184L150 78Z" fill="url(#ar-cyl)"/>
  <path d="M54 110Q100 128 146 110M57 138Q100 155 143 138M60 164Q100 180 140 164" stroke="#5D2A14" stroke-opacity=".34" stroke-width="3" fill="none"/>
  <path d="M54 113Q100 131 146 113M57 141Q100 158 143 141" stroke="#fff" stroke-opacity=".16" stroke-width="2" fill="none"/>
  <ellipse cx="100" cy="78" rx="50" ry="14.5" fill="#D58857"/><ellipse cx="100" cy="79" rx="44" ry="11.5" fill="#6B3018"/>
  <ellipse cx="100" cy="81.5" rx="41.5" ry="9.4" fill="var(--a)"/><ellipse cx="100" cy="81.5" rx="41.5" ry="9.4" fill="url(#ar-up)" opacity=".5"/>
  <g fill="#fff" opacity=".62"><circle cx="70" cy="81" r="2.6"/><circle cx="77" cy="85" r="1.9"/><circle cx="66" cy="84" r="1.5"/><circle cx="126" cy="78" r="2.2"/><circle cx="133" cy="81" r="1.6"/></g>
  <path d="M60 78Q82 69 108 70" stroke="#fff" stroke-opacity=".5" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;

S.glasscup = () => `${shadow(100, 199, 74, 11)}
  <ellipse cx="100" cy="188" rx="76" ry="14" fill="#000" opacity=".25"/><ellipse cx="100" cy="184" rx="76" ry="14" fill="#fff" opacity=".9"/><ellipse cx="100" cy="184" rx="50" ry="8.5" fill="#000" opacity=".1"/>
  <path d="M150 98Q186 94 182 126Q178 156 140 154" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="8.5" stroke-linecap="round"/><path d="M151 101Q180 98 177 125Q174 148 142 150" fill="none" stroke="#fff" stroke-width="1.8" stroke-opacity=".9"/>
  <path d="M46 82Q48 180 84 182H116Q152 180 154 82Z" fill="#fff" opacity=".2"/>
  <path d="M48.5 96Q53 175 85 177H115Q147 175 151.5 96Q100 114 48.5 96Z" fill="var(--a)"/>
  <path d="M48.5 96Q53 175 85 177H115Q147 175 151.5 96Q100 114 48.5 96Z" fill="url(#ar-down)" opacity=".8"/>
  <ellipse cx="100" cy="96" rx="51.5" ry="12.5" fill="var(--b)"/><ellipse cx="100" cy="96" rx="51.5" ry="12.5" fill="url(#ar-up)" opacity=".45"/>
  <ellipse cx="100" cy="82" rx="54" ry="14" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.4"/>
  <path d="M60 108Q64 148 80 166" stroke="#fff" stroke-opacity=".72" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M141 112Q138 142 128 160" stroke="#fff" stroke-opacity=".34" stroke-width="3" stroke-linecap="round" fill="none"/>`;

S.mug = () => `${shadow(100, 200, 78, 11)}
  <ellipse cx="100" cy="189" rx="80" ry="15" fill="#000" opacity=".28"/><ellipse cx="100" cy="185" rx="80" ry="15" fill="#F6EEE0"/><ellipse cx="100" cy="185" rx="80" ry="15" fill="url(#ar-up)"/><ellipse cx="100" cy="185" rx="52" ry="8.6" fill="#000" opacity=".13"/>
  <path d="M150 100Q190 96 184 130Q178 158 138 154" fill="none" stroke="#EFE5D3" stroke-width="13" stroke-linecap="round"/><path d="M152 97Q184 95 180 126" fill="none" stroke="#fff" stroke-width="3" stroke-opacity=".8" stroke-linecap="round"/>
  <path d="M44 84Q46 182 86 184H114Q154 182 156 84Z" fill="#FBF5EA"/><path d="M44 84Q46 182 86 184H114Q154 182 156 84Z" fill="url(#ar-cyl)" opacity=".7"/>
  <ellipse cx="100" cy="84" rx="56" ry="17" fill="#fff"/><ellipse cx="100" cy="85.5" rx="50" ry="13.6" fill="var(--a)"/><ellipse cx="100" cy="85.5" rx="50" ry="13.6" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2.4"/>
  <path d="M100 95C78 90 72 79 86 77.500C94 76.500 98 79.500 100 82C102 79.500 106 76.500 114 77.500C128 79 122 90 100 95Z" fill="var(--b)"/><path d="M100 92C86 88 82 82 89 80.500" stroke="var(--a)" stroke-width="1.6" fill="none" opacity=".6"/>
  <path d="M58 104Q62 150 82 170" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".75"/>`;

S.tall = () => `${shadow(100, 202, 48, 10)}
  ${straw(128, 4, 104, 120)}
  <path d="M56 36L67 190Q68 200 79 200H121Q132 200 133 190L144 36Z" fill="#fff" opacity=".18"/>
  <path d="M58.500 60L67.500 188Q69 197 79 197H121Q131 197 132.500 188L141.500 60Q100 72 58.500 60Z" fill="var(--a)"/>
  <path d="M58.500 60L62 110Q74 98 82 120Q90 144 98 118Q106 92 114 122Q122 140 138 104L141.500 60Q100 72 58.500 60Z" fill="var(--b)"/>
  <path d="M74 122Q80 152 88 132M104 124Q112 160 120 134" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
  <path d="M58.500 60L67.500 188Q69 197 79 197H121Q131 197 132.500 188L141.500 60Q100 72 58.500 60Z" fill="url(#ar-cyl)"/>
  <ellipse cx="100" cy="60" rx="41.500" ry="9.500" fill="var(--b)"/><ellipse cx="100" cy="60" rx="41.500" ry="9.500" fill="url(#ar-up)" opacity=".5"/>
  ${ice(80, 62, 25, -14)}${ice(108, 58, 25, 16)}${ice(94, 84, 23, 30)}${ice(120, 88, 21, -20)}
  <ellipse cx="100" cy="36" rx="44" ry="10" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.400"/>
  <path d="M68 74L75 172" stroke="#fff" stroke-opacity=".7" stroke-width="5.500" stroke-linecap="round"/>
  <g fill="#fff" opacity=".7"><circle cx="124" cy="150" r="2"/><circle cx="118" cy="166" r="1.500"/><circle cx="86" cy="178" r="1.700"/><circle cx="127" cy="126" r="1.500"/><circle cx="84" cy="150" r="1.400"/></g>`;

S.shake = () => `${shadow(100, 203, 46, 10)}
  ${straw(136, 2, 116, 84, 10)}
  <ellipse cx="100" cy="199" rx="33" ry="6.500" fill="#fff" opacity=".72"/><path d="M92 184H108L112 199H88Z" fill="#fff" opacity=".5"/>
  <path d="M52 82Q56 170 84 188H116Q144 170 148 82Z" fill="var(--a)"/>
  <path d="M60 90Q62 134 74 126Q82 118 80 92M96 92Q94 160 106 144Q114 130 110 92M126 92Q124 126 134 120Q140 112 140 90" fill="var(--b)" opacity=".9"/>
  <path d="M52 82Q56 170 84 188H116Q144 170 148 82Z" fill="url(#ar-cyl)"/>
  <path d="M63 98Q66 148 84 172" stroke="#fff" stroke-opacity=".7" stroke-width="6" stroke-linecap="round" fill="none"/>
  <g fill="#FFF7EA"><ellipse cx="100" cy="80" rx="52" ry="17"/><ellipse cx="99" cy="63" rx="41" ry="16"/><ellipse cx="102" cy="47" rx="29" ry="13.500"/><path d="M82 42Q86 22 108 14Q104 26 122 40Z"/></g>
  <g fill="url(#ar-ball)" opacity=".62"><ellipse cx="100" cy="80" rx="52" ry="17"/><ellipse cx="99" cy="63" rx="41" ry="16"/><ellipse cx="102" cy="47" rx="29" ry="13.500"/></g>
  <path d="M56 84Q74 94 92 86M64 66Q84 76 104 68M78 50Q92 58 110 50" stroke="#C9A98A" stroke-opacity=".5" stroke-width="2.400" fill="none" stroke-linecap="round"/>
  <path d="M84 38Q96 46 110 36Q126 44 122 54Q136 56 134 68Q146 72 140 84Q136 94 132 82Q126 72 118 80Q114 90 108 76Q100 66 92 76Q88 88 80 74Q70 70 68 82Q60 86 62 72Q66 58 78 58Q74 46 84 38Z" fill="var(--b)"/>
  <path d="M84 38Q96 46 110 36Q126 44 122 54Q136 56 134 68Q146 72 140 84Q136 94 132 82Q126 72 118 80Q114 90 108 76Q100 66 92 76Q88 88 80 74Q70 70 68 82Q60 86 62 72Q66 58 78 58Q74 46 84 38Z" fill="url(#ar-ball)" opacity=".5"/>`;

S.cooler = () => `${shadow(100, 203, 54, 11)}
  ${straw(60, 6, 88, 124)}
  <path d="M48 44L60 190Q61 201 73 201H127Q139 201 140 190L152 44Z" fill="#fff" opacity=".18"/>
  <path d="M50.500 66L61 188Q63 198 74 198H126Q137 198 139 188L149.500 66Q100 80 50.500 66Z" fill="var(--a)"/>
  <path d="M50.500 66L55 118Q100 150 145 118L149.500 66Q100 80 50.500 66Z" fill="var(--b)" opacity=".72"/>
  <path d="M50.500 66L61 188Q63 198 74 198H126Q137 198 139 188L149.500 66Q100 80 50.500 66Z" fill="url(#ar-cyl)"/>
  <ellipse cx="100" cy="66" rx="49.500" ry="11" fill="var(--b)"/><ellipse cx="100" cy="66" rx="49.500" ry="11" fill="url(#ar-up)" opacity=".6"/>
  ${ice(76, 70, 28, -12)}${ice(108, 64, 27, 18)}${ice(92, 98, 25, 32)}${ice(124, 104, 24, -18)}${ice(82, 136, 22, 12)}
  <g fill="#fff" opacity=".72"><circle cx="112" cy="136" r="2.800"/><circle cx="104" cy="156" r="2"/><circle cx="120" cy="160" r="2.400"/><circle cx="92" cy="172" r="1.800"/><circle cx="126" cy="140" r="1.600"/><circle cx="110" cy="180" r="1.700"/></g>
  <ellipse cx="100" cy="44" rx="52" ry="12" fill="none" stroke="#fff" stroke-opacity=".88" stroke-width="2.600"/>
  <path d="M62 82L71 176" stroke="#fff" stroke-opacity=".7" stroke-width="6" stroke-linecap="round"/>
  ${citrus(148, 48, 25)}${leaf(112, 40, 0.86, -58, '#4FA345')}${leaf(104, 42, 0.72, -112, '#3C8A38')}`;

S.bottle = () => `${shadow(100, 204, 34, 8)}
  <rect x="86" y="8" width="28" height="18" rx="4" fill="var(--b)"/><rect x="86" y="8" width="28" height="18" rx="4" fill="url(#ar-cyl)"/>
  <path d="M88 26H112V38Q134 48 134 74V188Q134 203 119 203H81Q66 203 66 188V74Q66 48 88 38Z" fill="var(--a)" opacity=".8"/><path d="M88 26H112V38Q134 48 134 74V188Q134 203 119 203H81Q66 203 66 188V74Q66 48 88 38Z" fill="url(#ar-cyl)"/>
  <rect x="66" y="96" width="68" height="50" fill="#fff" opacity=".94"/><path d="M74 128Q86 116 100 126T128 122V138H74Z" fill="var(--a)"/><path d="M76 70V92M76 152V186" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`;

S.fries = () => {
  const r = rng(7);
  const stick = (i) => {
    const x = 58 + (i % 9) * 10.4 + (r() - 0.5) * 5;
    const back = i < 9;
    const len = (back ? 92 : 70) + r() * 26;
    const rot = (x - 100) * 0.36 + (r() - 0.5) * 8;
    return `<g transform="translate(${f1(x)} 126) rotate(${f1(rot)})"><rect x="-5.500" y="${f1(-len)}" width="11" height="${f1(len)}" rx="2.400" fill="var(--a)"/><rect x="-5.500" y="${f1(-len)}" width="4" height="${f1(len)}" rx="2" fill="#fff" opacity=".34"/><rect x="2.800" y="${f1(-len)}" width="2.700" height="${f1(len)}" fill="#7A3C00" opacity=".26"/><rect x="-5.500" y="${f1(-len)}" width="11" height="5" rx="2" fill="#fff" opacity=".4"/></g>`;
  };
  return `${shadow(100, 203, 52, 10)}<path d="M54 98Q100 74 146 98L134 188H66Z" fill="#8E1420"/>${range(18).map(stick).join('')}
  <path d="M62 62Q74 48 88 62Q100 44 114 60Q128 48 138 64Q144 78 134 86Q128 74 122 90Q116 104 110 84Q100 74 94 92Q88 104 82 84Q74 78 70 92Q60 88 62 62Z" fill="var(--b)"/><path d="M62 62Q74 48 88 62Q100 44 114 60Q128 48 138 64" fill="none" stroke="var(--c)" stroke-width="3" stroke-dasharray="1 8" stroke-linecap="round"/>
  <path d="M46 100Q100 136 154 100L138 192Q137 202 126 202H74Q63 202 62 192Z" fill="#D9202F"/><path d="M46 100Q100 136 154 100L138 192Q137 202 126 202H74Q63 202 62 192Z" fill="url(#ar-cyl)" opacity=".8"/>
  <path d="M46 100Q100 136 154 100" stroke="#fff" stroke-opacity=".7" stroke-width="2.400" fill="none"/>
  <text x="100" y="172" text-anchor="middle" font-family="Galada, cursive" font-size="33" fill="#FFF3DC">বৈঠক</text>`;
};

const garnishBits = (rand, cy, n1 = 9, n2 = 7) =>
  sprinkle(rand, n1, 100, cy, 96, 42, (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="5.400" ry="3.600" fill="none" stroke="var(--b)" stroke-width="2.800"/></g>`) +
  sprinkle(rand, n2, 100, cy, 92, 40, (x, y, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-6 0Q0-5 6 0Q0 3 -6 0Z" fill="var(--c)"/>`);

S.bites = () => {
  const r = rng(21);
  const pts = mound(r, [[4, 92, 32, 17], [5, 112, 48, 18], [6, 132, 60, 18], [5, 148, 46, 18]]);
  return `${bowlBack(138, 82, 23)}${pts.map(([x, y, q]) => nugget(x, y, q, r)).join('')}${garnishBits(r, 112)}${bowlFront(138, 82)}`;
};

S.drums = () => {
  const one = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0-8V-66" stroke="#F8EBD2" stroke-width="9" stroke-linecap="round"/><path d="M3-10V-64" stroke="#B9915F" stroke-opacity=".45" stroke-width="2.600"/><circle cx="-5" cy="-69" r="6.400" fill="#FBF1DD"/><circle cx="5.500" cy="-70" r="6.400" fill="#F3E3C4"/><path d="M-26 6C-28-16-12-30 0-32C12-30 28-16 26 6C24 26 12 32 0 32C-12 32-24 26-26 6Z" fill="var(--a)"/><path d="M-26 6C-28-16-12-30 0-32C12-30 28-16 26 6C24 26 12 32 0 32C-12 32-24 26-26 6Z" fill="url(#ar-ball)"/><path d="M-14-10Q-10-22 2-23" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round" fill="none"/></g>`;
  const r = rng(5);
  return `${plate(178)}${one(66, 126, -14, 0.9)}${one(134, 126, 14, 0.9)}${one(100, 118, 0, 0.94)}${one(80, 150, -8)}${one(122, 150, 9)}${garnishBits(r, 146, 7, 6)}`;
};

S.fingers = () => {
  const r = rng(12);
  const bar = (x, y, rot, w = 104) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="9" fill="var(--a)"/><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="9" fill="url(#ar-ball)" opacity=".72"/>${range(16).map(() => `<circle cx="${f1((r() - 0.5) * (w - 12))}" cy="${f1((r() - 0.5) * 17)}" r="${f1(1 + r() * 1.5)}" fill="${r() > 0.5 ? '#FFE3A8' : '#8A4A10'}" opacity=".6"/>`).join('')}</g>`;
  return `${plate(180)}${bar(84, 168, 3)}${bar(92, 150, -7)}${bar(80, 132, 6)}${bar(90, 112, -10, 98)}
    <path d="M126 146Q128 180 154 180Q180 180 182 146Z" fill="#fff"/><path d="M126 146Q128 180 154 180Q180 180 182 146Z" fill="url(#ar-cyl)" opacity=".7"/><ellipse cx="154" cy="146" rx="28" ry="8" fill="#fff"/><ellipse cx="154" cy="146.500" rx="23.500" ry="5.800" fill="var(--b)"/>
    ${citrus(150, 116, 19, '#F6CF3F')}${leaf(108, 96, 0.7, -30, 'var(--c)')}`;
};

S.prawns = () => {
  const one = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-26 20A30 30 0 1 1 24 18" fill="none" stroke="var(--a)" stroke-width="22" stroke-linecap="round"/><path d="M-32 14A30 30 0 1 1 28 10" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/><path d="M-30-6L-14-2M-20-24L-10-10M2-32V-14M22-22L12-8M34-4L18 0" stroke="#7A1E08" stroke-opacity=".32" stroke-width="2.600" stroke-linecap="round"/><path d="M24 16L42 32L28 34L22 46L14 26Z" fill="var(--b)"/><path d="M24 16L42 32L28 34L22 46L14 26Z" fill="url(#ar-ball)" opacity=".6"/></g>`;
  const r = rng(33);
  return `${plate(178)}${one(66, 122, -20, 0.86)}${one(132, 118, 24, 0.86)}${one(100, 104, 4, 0.86)}${one(76, 152, -6, 0.9)}${one(126, 152, 14, 0.9)}${garnishBits(r, 140, 8, 6)}${citrus(170, 160, 17, '#F6CF3F')}`;
};

S.omelette = () => {
  const r = rng(9);
  return `${plate(176, 92, 26)}
    <path d="M26 162Q30 104 100 100Q170 104 176 160Q178 176 160 178Q100 192 42 180Q24 178 26 162Z" fill="var(--a)"/><path d="M26 162Q30 104 100 100Q170 104 176 160Q178 176 160 178Q100 192 42 180Q24 178 26 162Z" fill="url(#ar-ball)" opacity=".7"/>
    <path d="M30 164Q100 184 172 162" stroke="#A85B00" stroke-opacity=".5" stroke-width="4" fill="none"/>
    ${sprinkle(r, 10, 100, 142, 112, 48, (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="${4 + (a % 5)}" ry="${2.6 + (a % 3)}" fill="#A85B00" opacity=".28"/>`)}
    ${sprinkle(r, 11, 100, 140, 116, 46, (x, y, a) => `<rect x="${x}" y="${y}" width="8" height="5" rx="1.600" fill="var(--b)" transform="rotate(${a} ${x} ${y})"/>`)}
    ${sprinkle(r, 14, 100, 140, 120, 50, (x, y, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-4 0Q0-4 5 0Q0 2.500-4 0Z" fill="var(--c)"/>`)}
    ${leaf(134, 112, 0.8, -34, '#4FA345')}${leaf(136, 114, 0.66, 14, '#3C8A38')}`;
};

S.eggs = () => {
  const one = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><ellipse cx="2" cy="6" rx="36" ry="27" fill="#000" opacity=".2"/><ellipse rx="36" ry="27" fill="#FFFDF7"/><ellipse rx="36" ry="27" fill="url(#ar-ball)" opacity=".36"/><circle cx="3" r="15.500" fill="var(--a)"/><circle cx="3" r="15.500" fill="url(#ar-ball)"/></g>`;
  const r = rng(15);
  return `${plate(174, 92, 27)}${one(100, 112, -4, 0.94)}${one(64, 146, -14)}${one(136, 146, 12)}
    <path d="M52 132Q66 122 78 138Q90 150 98 134Q108 118 122 134Q134 150 146 134" stroke="var(--b)" stroke-width="5" fill="none" stroke-linecap="round" opacity=".92"/>
    ${sprinkle(r, 22, 100, 136, 130, 60, (x, y, a) => `<circle cx="${x}" cy="${y}" r="${1.2 + (a % 3) * 0.6}" fill="var(--c)"/>`)}${leaf(96, 168, 0.8, -20, '#4FA345')}${leaf(98, 170, 0.7, 200, '#3C8A38')}`;
};

S.noodles = () => {
  const r = rng(3);
  const strands = range(34).map((i) => {
    const y = 132 - (i % 17) * 3.1 + r() * 4;
    const half = 66 - (i % 17) * 2 + r() * 6;
    const amp = 10 + r() * 16;
    const x0 = 100 - half;
    const d = `M${f1(x0)} ${f1(y)}C${f1(x0 + half * 0.5)} ${f1(y - amp)} ${f1(100 - half * 0.2)} ${f1(y + amp)} ${f1(100 + (r() - 0.5) * 16)} ${f1(y - 2)}S${f1(100 + half * 0.6)} ${f1(y - amp)} ${f1(100 + half)} ${f1(y + (r() - 0.5) * 8)}`;
    return `<path d="${d}" stroke="#5E2A00" stroke-opacity=".34" stroke-width="7.400" fill="none" stroke-linecap="round"/><path d="${d}" stroke="var(--a)" stroke-width="5.200" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#fff" stroke-opacity=".34" stroke-width="1.500" fill="none" stroke-linecap="round" transform="translate(0 -1.400)"/>`;
  });
  return `${bowlBack(136, 80, 22)}${strands.join('')}
    ${sprinkle(r, 9, 100, 108, 100, 42, (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-10" y="-2.600" width="20" height="5.200" rx="2.400" fill="var(--b)"/><rect x="-10" y="-2.600" width="20" height="2" rx="1" fill="#fff" opacity=".4"/></g>`)}
    ${sprinkle(r, 10, 100, 106, 104, 44, (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-9 0Q0-7 9 0Q0 4-9 0Z" fill="var(--c)"/></g>`)}
    <path d="M190 18L108 104M176 8L100 98" stroke="#5B2A12" stroke-width="7" stroke-linecap="round"/><path d="M188 17L107 102M174 7L99 96" stroke="#C98A55" stroke-width="2.200" stroke-linecap="round"/>
    ${bowlFront(136, 80)}`;
};

S.rice = () => {
  const r = rng(44);
  return `${bowlBack(136, 80, 22)}
    <path d="M24 138Q34 70 100 66Q166 70 176 138Q100 172 24 138Z" fill="var(--a)"/><path d="M24 138Q34 70 100 66Q166 70 176 138Q100 172 24 138Z" fill="url(#ar-ball)" opacity=".66"/>
    ${sprinkle(r, 90, 100, 112, 132, 76, (x, y, a) => (Math.abs(x - 100) / 74 + Math.max(0, 118 - y) / 56 > 1.05 ? '' : `<ellipse cx="${x}" cy="${y}" rx="5" ry="1.900" fill="${a % 3 ? '#fff' : '#6B3A00'}" opacity="${a % 3 ? 0.62 : 0.2}" transform="rotate(${a} ${x} ${y})"/>`))}
    ${sprinkle(r, 14, 100, 112, 104, 54, (x, y, a) => `<rect x="${x - 4}" y="${y - 4}" width="8.500" height="8.500" rx="2" fill="var(--b)" transform="rotate(${a} ${x} ${y})"/>`)}
    ${sprinkle(r, 15, 100, 110, 104, 54, (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="4.800" ry="3.200" fill="none" stroke="var(--c)" stroke-width="2.600"/></g>`)}
    ${bowlFront(136, 80)}`;
};

S.pasta = () => {
  const r = rng(18);
  const pts = mound(r, [[3, 108, 26, 0], [5, 126, 46, 0], [6, 144, 60, 0], [5, 160, 50, 0]]);
  return `${plate(172, 94, 28)}
    <path d="M22 164Q26 118 100 112Q174 118 178 164Q150 188 100 188Q50 188 22 164Z" fill="var(--a)"/><path d="M22 164Q26 118 100 112Q174 118 178 164Q150 188 100 188Q50 188 22 164Z" fill="url(#ar-down)" opacity=".6"/>
    ${pts.map(([x, y]) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${Math.round((r() - 0.5) * 120)})"><rect x="-21" y="-8" width="42" height="16" rx="3" fill="#F2CF86"/><rect x="-21" y="-8" width="42" height="16" rx="3" fill="url(#ar-down)" opacity=".7"/><path d="M-19-4H19M-19 0H19" stroke="#B87F2A" stroke-opacity=".5" stroke-width="1.300"/><ellipse cx="21" rx="4.600" ry="8" fill="#F8DFA6"/><ellipse cx="21" rx="2.600" ry="5" fill="#8A4B12"/></g>`).join('')}
    <path d="M52 132Q64 110 88 124Q104 104 124 122Q148 116 150 138Q160 156 138 152Q128 166 112 150Q98 166 86 150Q66 160 60 146Q46 146 52 132Z" fill="var(--a)" opacity=".94"/><path d="M52 132Q64 110 88 124Q104 104 124 122Q148 116 150 138" stroke="#fff" stroke-opacity=".5" stroke-width="3.400" fill="none" stroke-linecap="round"/>
    ${sprinkle(r, 14, 100, 138, 96, 40, (x, y, a) => `<rect x="${x}" y="${y}" width="9" height="3" rx="1.200" fill="var(--b)" transform="rotate(${a} ${x} ${y})"/>`)}
    ${leaf(98, 118, 1, -26, 'var(--c)')}${leaf(100, 120, 0.9, -140, 'var(--c)')}`;
};

const bun = (y) => `<path d="M30 ${y}Q28 ${y - 62} 100 ${y - 64}Q172 ${y - 62} 170 ${y}Q100 ${y + 14} 30 ${y}Z" fill="#DB8A34"/><path d="M30 ${y}Q28 ${y - 62} 100 ${y - 64}Q172 ${y - 62} 170 ${y}Q100 ${y + 14} 30 ${y}Z" fill="url(#ar-ball)"/>${[[70, 40], [92, 50], [116, 46], [136, 32], [82, 28], [106, 30], [58, 24], [128, 18], [148, 20]].map(([x, h]) => `<ellipse cx="${x}" cy="${y - h}" rx="3.600" ry="2.200" fill="#FFF3D2" transform="rotate(${(x * 7) % 60 - 30} ${x} ${y - h})"/>`).join('')}`;
const patty = (y) => `<rect x="28" y="${y}" width="144" height="21" rx="10" fill="var(--a)"/><rect x="28" y="${y}" width="144" height="21" rx="10" fill="url(#ar-down)"/><path d="M38 ${y + 5}H150" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round" stroke-dasharray="14 9 4 8"/>`;
const cheese = (y) => `<path d="M26 ${y}H174L158 ${y + 7}L146 ${y + 20}L132 ${y + 7}H88L74 ${y + 24}L60 ${y + 7}Z" fill="#FFC02E"/><path d="M26 ${y}H174L170 ${y + 3}H30Z" fill="#fff" opacity=".45"/>`;
const lettuce = (y) => `<path d="M22 ${y}Q32 ${y - 9} 42 ${y}T62 ${y}T82 ${y}T102 ${y}T122 ${y}T142 ${y}T162 ${y}T180 ${y}Q176 ${y + 14} 166 ${y + 9}T146 ${y + 11}T126 ${y + 9}T106 ${y + 11}T86 ${y + 9}T66 ${y + 11}T46 ${y + 9}T24 ${y + 8}Z" fill="#6DB33F"/><path d="M26 ${y + 1}Q60 ${y - 5} 100 ${y + 1}T174 ${y}" stroke="#D5F0A0" stroke-width="2.400" fill="none" opacity=".8"/>`;
const tomato = (y) => `<rect x="36" y="${y}" width="58" height="10" rx="5" fill="#E33D2E"/><rect x="104" y="${y}" width="60" height="10" rx="5" fill="#E33D2E"/><path d="M42 ${y + 3}H86M110 ${y + 3}H156" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`;
const bottomBun = (y) => `<path d="M32 ${y}H168Q170 ${y + 26} 148 ${y + 27}H52Q30 ${y + 26} 32 ${y}Z" fill="#DB8A34"/><path d="M32 ${y}H168Q170 ${y + 26} 148 ${y + 27}H52Q30 ${y + 26} 32 ${y}Z" fill="url(#ar-down)"/>`;

S.burger = () => `${shadow(100, 203, 78, 12)}${bottomBun(174)}${lettuce(167)}${patty(146)}${cheese(142)}${tomato(133)}<path d="M34 134Q60 142 84 133T134 134T168 130" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none"/>${bun(128)}`;
S.burger2 = () => `${shadow(100, 205, 78, 12)}${bottomBun(180)}${lettuce(174)}${patty(155)}${cheese(151)}${patty(129)}${cheese(125)}${tomato(117)}<path d="M34 118Q60 126 84 117T134 118T168 114" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none"/>${bun(112)}`;

function wedge(marks) {
  const r = rng(28);
  return `${shadow(100, 202, 86, 12)}
    <path d="M16 104L184 104L118 44Q104 34 88 46Z" fill="#E9B96E"/><path d="M16 104L184 104L118 44Q104 34 88 46Z" fill="url(#ar-up)" opacity=".5"/>
    ${marks ? '<path d="M58 88L98 48M88 94L128 60M122 98L152 80" stroke="#6E3408" stroke-opacity=".62" stroke-width="6" stroke-linecap="round"/>' : sprinkle(r, 12, 100, 82, 90, 32, (x, y) => `<circle cx="${x}" cy="${y}" r="2" fill="#A9682A" opacity=".5"/>`)}
    <path d="M16 104H184V122H16Z" fill="#F6E1B5"/><path d="M16 104H184V109H16Z" fill="#C88438"/>
    <path d="M12 124Q24 114 36 124T60 124T84 124T108 124T132 124T156 124T180 124T190 122Q188 138 176 134T152 136T128 134T104 136T80 134T56 136T32 134T12 134Z" fill="#6DB33F"/>
    <rect x="16" y="134" width="168" height="16" rx="6" fill="var(--a)"/><rect x="16" y="134" width="168" height="16" rx="6" fill="url(#ar-down)" opacity=".8"/>
    ${sprinkle(r, 10, 100, 142, 150, 7, (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="4" fill="#fff" opacity=".2" transform="rotate(${a % 40 - 20} ${x} ${y})"/>`)}
    <path d="M14 150H186L172 158L160 172L146 158H94L80 176L66 158H40L28 166Z" fill="var(--b)"/><path d="M14 150H186" stroke="#fff" stroke-opacity=".6" stroke-width="3"/>
    <rect x="20" y="158" width="52" height="9" rx="4" fill="#E33D2E"/><rect x="100" y="158" width="44" height="9" rx="4" fill="#E33D2E"/><rect x="152" y="158" width="30" height="9" rx="4" fill="#E33D2E"/>
    <path d="M16 167H184V188Q184 196 176 196H24Q16 196 16 188Z" fill="#F6E1B5"/><path d="M16 188H184Q184 197 175 197H25Q16 197 16 188Z" fill="#C88438"/>
    ${sprinkle(r, 22, 100, 180, 156, 12, (x, y) => `<circle cx="${x}" cy="${y}" r="1.700" fill="#C99B57" opacity=".7"/>`)}`;
}
S.sandwich = () => wedge(false);
S.toastie = () => wedge(true);
S.club = () => `${wedge(false)}<path d="M100 6V104" stroke="#E8C88F" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="20" r="12" fill="#7FA32B"/><circle cx="100" cy="20" r="12" fill="url(#ar-ball)"/><circle cx="100" cy="42" r="11" fill="#E33D2E"/><circle cx="100" cy="42" r="11" fill="url(#ar-ball)"/>`;

S.pizza = () => {
  const r = rng(61);
  const inside = (x, y, k = 0.8) => ((x - 100) / 84) ** 2 + ((y - 124) / 50) ** 2 < k * k;
  const spots = [[60, 112], [96, 96], [136, 104], [80, 138], [122, 134], [154, 128], [48, 132], [104, 156], [110, 116]];
  return `${shadow(100, 192, 92, 15)}<ellipse cx="100" cy="146" rx="96" ry="54" fill="#8A5327"/><ellipse cx="100" cy="142" rx="96" ry="54" fill="#B97A42"/><path d="M14 132Q60 118 188 128M10 150Q90 142 190 152" stroke="#7D4A20" stroke-opacity=".5" stroke-width="2" fill="none"/>
    <ellipse cx="100" cy="133" rx="86" ry="51" fill="#A35F1F"/><ellipse cx="100" cy="126" rx="86" ry="51" fill="#E2A453"/><ellipse cx="100" cy="126" rx="86" ry="51" fill="url(#ar-ball)" opacity=".5"/>
    <ellipse cx="100" cy="125" rx="74" ry="42" fill="#C9371F"/><ellipse cx="100" cy="124" rx="71" ry="39.500" fill="var(--a)"/>
    ${sprinkle(r, 16, 100, 124, 130, 74, (x, y, a) => (inside(x, y) ? `<ellipse cx="${x}" cy="${y}" rx="${7 + (a % 7)}" ry="${4 + (a % 4)}" fill="#fff" opacity=".3"/>` : ''))}
    ${spots.map(([x, y]) => `<ellipse cx="${x}" cy="${y + 1.6}" rx="12" ry="7.600" fill="#000" opacity=".22"/><ellipse cx="${x}" cy="${y}" rx="12" ry="7.600" fill="var(--b)"/><ellipse cx="${x}" cy="${y}" rx="12" ry="7.600" fill="url(#ar-ball)" opacity=".7"/>`).join('')}
    ${sprinkle(r, 26, 100, 124, 132, 74, (x, y, a) => (inside(x, y) ? `<path transform="translate(${x} ${y}) rotate(${a})" d="M-7 0Q0-6 8 0Q0 3-7 0Z" fill="var(--c)"/>` : ''))}
    <path d="M100 124L34 158M100 124L166 158M100 124L22 108M100 124L178 108M100 124V74M100 124V176" stroke="#8A3E10" stroke-opacity=".5" stroke-width="2.400"/>`;
};

S.soup = () => {
  const r = rng(71);
  return `${bowlBack(124, 84, 25)}<ellipse cx="100" cy="126" rx="76" ry="20" fill="var(--a)"/><ellipse cx="100" cy="126" rx="76" ry="20" fill="url(#ar-up)" opacity=".4"/>
    <path d="M48 126C56 114 92 112 108 120C122 127 106 135 92 131C80 127 92 121 104 124" stroke="#fff" stroke-opacity=".72" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${sprinkle(r, 10, 104, 126, 104, 22, (x, y, a) => `<rect x="${x}" y="${y}" width="9" height="6" rx="2" fill="var(--b)" transform="rotate(${a} ${x} ${y})"/>`)}
    ${sprinkle(r, 14, 100, 126, 116, 24, (x, y, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-5 0Q0-4 6 0Q0 2.500-5 0Z" fill="var(--c)"/>`)}
    <path d="M196 60L146 124" stroke="#E8E2D6" stroke-width="7" stroke-linecap="round"/><path d="M194 60L146 121" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>
    ${bowlFront(124, 84)}`;
};

const scoop = (x, y, r, fill = '#FFF2D8') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#ar-ball)" opacity=".62"/><path d="M${x - r * 0.96} ${y + r * 0.44}q${r * 0.2} ${r * 0.34} ${r * 0.42} ${r * 0.06}t${r * 0.42} ${r * 0.08}t${r * 0.42} 0t${r * 0.42}-${r * 0.02}t${r * 0.26}-${r * 0.12}" fill="none" stroke="${fill}" stroke-width="${r * 0.24}" stroke-linecap="round"/>`;
S.sundae = () => `${shadow(100, 204, 48, 9)}<ellipse cx="100" cy="199" rx="40" ry="7.500" fill="#fff" opacity=".8"/><path d="M95 168H105L109 199H91Z" fill="#fff" opacity=".6"/>
  <path d="M150 20L168 14L138 98L122 92Z" fill="#D59A4E"/><path d="M150 20L168 14L138 98L122 92Z" fill="url(#ar-cyl)" opacity=".5"/>
  ${scoop(74, 88, 31)}${scoop(126, 88, 31)}${scoop(100, 60, 33)}
  <path d="M69 52Q76 24 102 26Q128 28 132 56Q134 72 126 66Q120 58 116 74Q112 90 106 72Q98 62 94 78Q88 88 84 70Q76 62 73 72Q66 72 69 52Z" fill="var(--a)"/><path d="M78 48Q84 34 100 33" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="98" cy="20" r="10.500" fill="var(--c)"/><circle cx="98" cy="20" r="10.500" fill="url(#ar-ball)"/><path d="M100 11Q106-2 118 2" stroke="#4E7A24" stroke-width="2.600" fill="none"/>
  <path d="M34 98H166Q160 168 112 172H88Q40 168 34 98Z" fill="#fff" opacity=".34"/><path d="M42 112Q100 128 158 112Q148 160 110 166H90Q52 160 42 112Z" fill="var(--a)" opacity=".85"/><path d="M34 98H166" stroke="#fff" stroke-width="3" stroke-opacity=".9"/><path d="M48 112Q56 144 78 158" stroke="#fff" stroke-opacity=".7" stroke-width="5" stroke-linecap="round" fill="none"/>`;

S.brownie = () => {
  const block = (x, y, w = 92, h = 40) => `<path d="M${x} ${y}L${x + 20} ${y - 17}H${x + w + 20}L${x + w} ${y}Z" fill="var(--b)"/><path d="M${x} ${y}L${x + 20} ${y - 17}H${x + w + 20}L${x + w} ${y}Z" fill="#fff" opacity=".18"/><path d="M${x} ${y}H${x + w}V${y + h}H${x}Z" fill="var(--b)"/><path d="M${x + w} ${y}L${x + w + 20} ${y - 17}V${y + h - 17}L${x + w} ${y + h}Z" fill="var(--b)"/><path d="M${x + w} ${y}L${x + w + 20} ${y - 17}V${y + h - 17}L${x + w} ${y + h}Z" fill="#000" opacity=".34"/><path d="M${x + 6} ${y + 14}h12M${x + 34} ${y + 24}h16M${x + 60} ${y + 12}h10M${x + 72} ${y + 28}h12" stroke="#000" stroke-opacity=".4" stroke-width="4" stroke-linecap="round"/>`;
  return `${plate(178, 94, 24)}${block(38, 142)}${block(48, 106, 84, 34)}${scoop(100, 68, 33)}
    <path d="M66 62Q70 32 100 32Q132 34 134 64Q136 78 140 98Q138 112 130 96Q124 74 118 92Q116 122 108 108Q104 80 96 92Q92 116 86 104Q82 78 76 84Q64 88 66 62Z" fill="var(--a)"/><path d="M76 56Q82 42 98 40" stroke="#fff" stroke-opacity=".66" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M36 176Q60 166 88 178Q120 188 160 174" stroke="var(--a)" stroke-width="7" stroke-linecap="round" fill="none"/><g fill="#E7B66B"><circle cx="58" cy="170" r="4"/><circle cx="150" cy="166" r="4.500"/><circle cx="122" cy="180" r="3.500"/></g><circle cx="101" cy="25" r="10" fill="var(--c)"/><circle cx="101" cy="25" r="10" fill="url(#ar-ball)"/>`;
};

// Liquid crown splash under drinks
S.splash = () => `<g><path d="M8 190C2 176 14 170 24 176C22 156 34 146 40 160C44 172 50 178 58 172C64 158 76 166 78 180C92 186 110 186 122 180C122 162 136 156 142 172C150 178 156 170 160 156C168 142 180 152 176 172C188 166 200 176 192 190C182 208 140 214 100 214C60 214 18 208 8 190Z" fill="var(--a)"/><path d="M8 190C2 176 14 170 24 176C22 156 34 146 40 160C44 172 50 178 58 172C64 158 76 166 78 180C92 186 110 186 122 180C122 162 136 156 142 172C150 178 156 170 160 156C168 142 180 152 176 172C188 166 200 176 192 190C182 208 140 214 100 214C60 214 18 208 8 190Z" fill="url(#ar-ball)" opacity=".62"/><path d="M30 168Q33 158 36 166M166 164Q170 152 173 164M18 188Q50 202 100 203" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round" fill="none"/>
  <g fill="var(--a)"><circle cx="20" cy="144" r="6"/><circle cx="50" cy="136" r="4"/><circle cx="184" cy="138" r="6.500"/><circle cx="150" cy="138" r="3.600"/><circle cx="6" cy="160" r="3.500"/><circle cx="196" cy="156" r="3"/></g><g fill="#fff" opacity=".7"><circle cx="18" cy="142" r="1.800"/><circle cx="182" cy="136" r="2"/></g></g>`;

// ── Floating bits (viewBox 0 0 40 40) ──────────────────────
const F = {
  ice: ice(20, 20, 27, 14),
  bubble: '<circle cx="20" cy="20" r="13" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-opacity=".8" stroke-width="1.600"/><path d="M12 17Q14 11 20 10" stroke="#fff" stroke-width="2.600" stroke-linecap="round" fill="none"/>',
  bean: '<g transform="rotate(-32 20 20)"><ellipse cx="20" cy="20" rx="15" ry="10.500" fill="#5B2F18"/><ellipse cx="20" cy="20" rx="15" ry="10.500" fill="url(#ar-ball)"/><path d="M6 20Q14 14 20 20T34 20" stroke="#2B1206" stroke-width="2.400" fill="none"/></g>',
  leaf: `${leaf(3, 26, 0.92, -8, '#4FA345')}`,
  tealeaf: `${leaf(3, 26, 0.92, -8, '#7BA83A')}`,
  lemon: citrus(20, 20, 16, '#F3C928'),
  orange: citrus(20, 20, 16, '#F28A1E'),
  lime: citrus(20, 20, 16, '#8CC63F'),
  chilli: '<path d="M8 10Q24 8 32 20Q36 30 30 36Q26 24 12 18Q6 14 8 10Z" fill="#D92A1C"/><path d="M8 10Q24 8 32 20Q36 30 30 36Q26 24 12 18Q6 14 8 10Z" fill="url(#ar-ball)"/><path d="M9 12Q5 8 3 4" stroke="#4E8A2C" stroke-width="3.400" stroke-linecap="round"/>',
  choc: '<g transform="rotate(16 20 20)"><rect x="7" y="9" width="26" height="22" rx="3" fill="#4A2413"/><rect x="7" y="9" width="26" height="22" rx="3" fill="url(#ar-ball)"/><path d="M20 10V30M8 20H32" stroke="#25100A" stroke-width="2"/></g>',
  berry: '<circle cx="20" cy="21" r="13" fill="#4B3FA0"/><circle cx="20" cy="21" r="13" fill="url(#ar-ball)"/><path d="M15 11L20 14L25 11L23 16H17Z" fill="#2C2468"/>',
  strawberry: '<path d="M20 37C8 30 5 18 10 12Q20 7 30 12C35 18 32 30 20 37Z" fill="#E2314A"/><path d="M20 37C8 30 5 18 10 12Q20 7 30 12C35 18 32 30 20 37Z" fill="url(#ar-ball)"/><path d="M9 12L15 5L20 10L25 5L31 12Q20 16 9 12Z" fill="#4FA345"/><g fill="#FFE6A8"><circle cx="15" cy="20" r="1.200"/><circle cx="22" cy="19" r="1.200"/><circle cx="26" cy="24" r="1.200"/><circle cx="19" cy="27" r="1.200"/></g>',
  petal: '<path d="M20 4C32 10 34 26 20 36C6 26 8 10 20 4Z" fill="#5A5BE0"/><path d="M20 4C32 10 34 26 20 36C6 26 8 10 20 4Z" fill="url(#ar-ball)"/><path d="M20 12V30" stroke="#fff" stroke-opacity=".6" stroke-width="2.400"/><circle cx="20" cy="30" r="3" fill="#F6CF3F"/>',
  daisy: `${range(8).map((i) => `<ellipse cx="20" cy="9" rx="4.200" ry="8" fill="#fff" transform="rotate(${i * 45} 20 20)"/>`).join('')}<circle cx="20" cy="20" r="6.500" fill="#F3B81F"/>`,
  onion: '<circle cx="20" cy="20" r="13" fill="none" stroke="#C6609A" stroke-width="5"/><circle cx="20" cy="20" r="13" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>',
  tomato: '<circle cx="20" cy="21" r="13.500" fill="#E33D2E"/><circle cx="20" cy="21" r="13.500" fill="url(#ar-ball)"/><path d="M20 10L14 7M20 10L27 6M20 10V4" stroke="#4E8A2C" stroke-width="2.800" stroke-linecap="round"/>',
  corn: '<path d="M10 14Q20 4 30 14Q34 28 20 36Q6 28 10 14Z" fill="#F7C832"/><path d="M10 14Q20 4 30 14Q34 28 20 36Q6 28 10 14Z" fill="url(#ar-ball)"/>',
  cheese: '<path d="M4 28L30 10L36 28Z" fill="#FFC93C"/><path d="M4 28H36V34H4Z" fill="#E9A51F"/><circle cx="24" cy="22" r="3" fill="#E9A51F"/><circle cx="15" cy="26" r="2" fill="#E9A51F"/>',
  ginger: '<path d="M8 24Q4 14 14 14Q16 4 24 10Q34 8 32 18Q40 26 28 30Q18 36 8 24Z" fill="#D9A45B"/><path d="M8 24Q4 14 14 14Q16 4 24 10Q34 8 32 18Q40 26 28 30Q18 36 8 24Z" fill="url(#ar-ball)"/>',
};

let installed = false;
export function installArt() {
  if (installed || document.getElementById('art-sprite')) return;
  installed = true;
  const el = document.createElement('div');
  el.id = 'art-sprite';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  el.innerHTML = `<svg width="0" height="0"><defs>${DEFS}
    ${Object.entries(S).map(([k, draw]) => `<symbol id="ar-${k}" viewBox="0 0 200 220" overflow="visible">${draw()}</symbol>`).join('')}
    ${Object.entries(F).map(([k, d]) => `<symbol id="fl-${k}" viewBox="0 0 40 40" overflow="visible">${d}</symbol>`).join('')}
  </defs></svg>`;
  document.body.prepend(el);
}

// ── Colour worlds ──────────────────────────────────────────
// Backgrounds are deep enough for white text (4.5:1 or better); hi = light accent.
const GOLD = '#FFD65A';
const PEACH = '#FFC08F';
const LIME = '#DDF27A';
const PINK = '#FFB9C8';
const SKY = '#BFE6FF';
const LILAC = '#DCC9FF';
const CREAM = '#FFE9C4';
const W = '#FFFDF7';
const NIGHT = '#2A211D';

// [keywords, background, accent, ghost word, {a,b,c,d}, floats]
// prettier-ignore
const DRINK = [
  [['butterfly'], '#3A3CA3', LILAC, 'BLUE PEA', { a: '#4348D6', b: '#7C80F5' }, ['petal', 'lemon']],
  [['chamomile'], '#836C0E', '#FFF0A6', 'CHAMOMILE', { a: '#E0B62E', b: '#F2D56A' }, ['daisy', 'tealeaf']],
  [['lemon honey'], '#97600A', '#FFE08A', 'HONEY', { a: '#E39A1C', b: '#F6C04C' }, ['lemon', 'ginger']],
  [['masala lemon', 'lemon tea'], '#6A7412', LIME, 'LEMON', { a: '#D98F1E', b: '#EDB64A', c: '#F3C928' }, ['lemon', 'leaf']],
  [['ginger'], '#9A5318', PEACH, 'GINGER', { a: '#C46A1E', b: '#DE8F3E' }, ['ginger', 'tealeaf']],
  [['darjeeling'], '#95560F', '#FFDF9E', 'DARJEELING', { a: '#D88222', b: '#EBA647' }, ['tealeaf', 'tealeaf']],
  [['earl grey'], '#4A4B63', '#D9DCF5', 'EARL GREY', { a: '#A8551C', b: '#C8743A' }, ['tealeaf', 'orange']],
  [['oolong'], '#5E4A1E', '#EED9A0', 'OOLONG', { a: '#A65E1C', b: '#C98438' }, ['tealeaf', 'tealeaf']],
  [['assam'], '#8A2C17', PEACH, 'ASSAM', { a: '#A33C12', b: '#C8602A' }, ['tealeaf', 'tealeaf']],
  [['green tea'], '#3B7230', LIME, 'GREEN', { a: '#9DB63A', b: '#C2D468' }, ['tealeaf', 'leaf']],
  [['cardamom'], '#5F6A24', '#E9F0B0', 'ELAICHI', { a: '#C98A56' }, ['tealeaf', 'bubble']],
  [['milk tea'], '#9A4E26', CREAM, 'CHA', { a: '#C98A56' }, ['tealeaf', 'ginger']],
  [['hot chocolate', 'chocolate'], '#58281A', PEACH, 'COCOA', { a: '#6A3018', b: '#E9C39C', c: '#D92A3C' }, ['choc', 'bubble']],
  [['mocha'], '#5E3122', PEACH, 'MOCHA', { a: '#7A4323', b: '#F0D9BC', c: '#D92A3C' }, ['bean', 'choc']],
  [['hazelnut'], '#71452A', CREAM, 'HAZELNUT', { a: '#A56A3A', b: '#F3DDBE', c: '#C8102E' }, ['bean', 'bean']],
  [['butterscotch'], '#96580C', '#FFE3A0', 'SCOTCH', { a: '#DE9A34', b: '#FBE3B4', c: '#C8102E' }, ['bubble', 'choc']],
  [['caramel'], '#91500F', '#FFDC9A', 'CARAMEL', { a: '#A85F1E', b: '#F6D7A2', c: '#C8102E' }, ['bean', 'bubble']],
  [['strawberry oreo'], '#A82A4C', PINK, 'OREO', { a: '#F08CA6', b: '#3A2A2E', c: '#fff' }, ['strawberry', 'choc']],
  [['strawberry mango'], '#B0442E', '#FFD0A0', 'STRANGO', { a: '#F4604E', b: '#FDB53C', c: '#F28A1E' }, ['strawberry', 'orange']],
  [['strawberry'], '#AE2C4B', PINK, 'STRAWBERRY', { a: '#EE5A78', b: '#FFC2CF', c: '#FF6E88' }, ['strawberry', 'ice']],
  [['oreo'], '#2E3543', SKY, 'OREO', { a: '#B9BCC4', b: '#26232A', c: '#5B8CC8' }, ['choc', 'bubble']],
  [['kitkat'], '#9A1E22', PEACH, 'KITKAT', { a: '#B47A4E', b: '#5A2A16', c: '#E8313C' }, ['choc', 'choc']],
  [['brownie'], '#47221A', PEACH, 'BROWNIE', { a: '#8A5636', b: '#3B1A0E', c: '#F3C13A' }, ['choc', 'choc']],
  [['blue lagoon'], '#0B6596', SKY, 'LAGOON', { a: '#138FD6', b: '#7FE0F5', c: '#F3C928' }, ['ice', 'lemon']],
  [['blue apple'], '#1D5FA8', SKY, 'BLUE APPLE', { a: '#2276DC', b: '#8CCBFF', c: '#8CC63F' }, ['ice', 'lime']],
  [['blueberry'], '#56378E', LILAC, 'BLUEBERRY', { a: '#6C48C0', b: '#C3AAF2', c: '#8E6BE0' }, ['berry', 'ice']],
  [['black currant'], '#4A2055', PINK, 'CURRANT', { a: '#6E2C7E', b: '#C27AC8', c: '#A24AB0' }, ['berry', 'ice']],
  [['green apple'], '#447519', LIME, 'APPLE', { a: '#79B62C', b: '#CBE985', c: '#8CC63F' }, ['lime', 'ice']],
  [['watermelon'], '#AC2838', PINK, 'MELON', { a: '#EC4456', b: '#FF9AA0', c: '#58A746' }, ['strawberry', 'ice']],
  [['pineapple'], '#836600', '#FFF0A0', 'PINEAPPLE', { a: '#F2BE22', b: '#FFE88E', c: '#F3C928' }, ['lemon', 'ice']],
  [['peach'], '#AA4A2E', '#FFD6B8', 'PEACH', { a: '#F0884A', b: '#FFC08A', c: '#F28A1E' }, ['orange', 'leaf']],
  [['mango'], '#A95400', '#FFE08A', 'MANGO', { a: '#F99A1C', b: '#FFD25E', c: '#F28A1E' }, ['orange', 'ice']],
  [['orange'], '#B0480F', '#FFD9A0', 'ORANGE', { a: '#F47A1A', b: '#FFC067', c: '#F28A1E' }, ['orange', 'ice']],
  [['lychee'], '#A63E63', PINK, 'LYCHEE', { a: '#F3A5BC', b: '#FFE3EA', c: '#E86A8E' }, ['petal', 'ice']],
  [['masala coke'], '#74151E', PEACH, 'MASALA', { a: '#4A1710', b: '#8A3420', c: '#F3C928' }, ['lemon', 'chilli']],
  [['aerated', 'coke'], '#8C1820', PINK, 'FIZZ', { a: '#4A1710', b: '#8A3420', c: '#F3C928' }, ['ice', 'bubble']],
  [['lime soda', 'lime'], '#2F7247', LIME, 'LIME', { a: '#BFE0A0', b: '#EFF9D8', c: '#8CC63F' }, ['lime', 'bubble']],
  [['masala soda'], '#6F5116', '#FFE3A0', 'MASALA', { a: '#C99A4A', b: '#EED7A2', c: '#8CC63F' }, ['lime', 'bubble']],
  [['water'], '#17659A', SKY, 'JOL', { a: '#7CC4EE', b: '#1D5FA8' }, ['bubble', 'ice']],
  [['cold coffee'], '#6A3E24', CREAM, 'COLD', { a: '#8A5430', b: '#F4DEC0', c: '#C8102E' }, ['ice', 'bean']],
  [['cappuccino'], '#7E4B2C', CREAM, 'CAPPA', { a: '#9A5F34', b: '#FFF3DE', c: '#C8102E' }, ['bean', 'bean']],
  [['latte'], '#85563A', CREAM, 'LATTE', { a: '#B47B4C', b: '#FFF3DE', c: '#C8102E' }, ['bean', 'bean']],
  [['americano'], '#40261B', PEACH, 'AMERICANO', { a: '#3A1C10', b: '#7A4322', c: '#C8102E' }, ['bean', 'ice']],
  [['coffee'], '#5A3522', CREAM, 'COFFEE', { a: '#7A4323', b: '#F0D9BC', c: '#C8102E' }, ['bean', 'bean']],
  [['tea'], '#8A2C17', PEACH, 'CHA', { a: '#A33C12', b: '#C8602A', c: '#F3C928' }, ['tealeaf', 'tealeaf']],
];

// prettier-ignore
const FOOD = [
  // name words → [artwork, background, accent, ghost word, colours, floats]
  [['brownie'], 'brownie', '#47221A', PEACH, 'BROWNIE', { a: '#5E2A14', b: '#4A2012', c: '#D92A3C', d: W }, ['choc', 'strawberry']],
  [['avalanche'], 'brownie', '#34160F', PEACH, 'CHOCO', { a: '#6B2F14', b: '#341409', c: '#F3C13A', d: '#F1E4D2' }, ['choc', 'choc']],
  [['caramel sauce'], 'sundae', '#91500F', '#FFDC9A', 'VANILLA', { a: '#C97A1E', c: '#D92A3C' }, ['strawberry', 'bubble']],
  [['chocolate sauce', 'ice cream'], 'sundae', '#58281A', PEACH, 'VANILLA', { a: '#55260F', c: '#D92A3C' }, ['choc', 'strawberry']],
  [['cheese chicken fries'], 'fries', '#9A2A14', GOLD, 'LOADED', { a: '#F0B544', b: '#FFC93C', c: '#B8340F' }, ['chilli', 'cheese']],
  [['peri peri cheese fries', 'cheese fries'], 'fries', '#A5330F', GOLD, 'CHEESY', { a: '#F6C04A', b: '#FFD045', c: '#C8330F' }, ['cheese', 'chilli']],
  [['peri peri french fries'], 'fries', '#A8300F', PEACH, 'PERI PERI', { a: '#F0A93A', b: 'transparent', c: '#C8330F' }, ['chilli', 'chilli']],
  [['fries'], 'fries', '#A81D26', GOLD, 'FRIES', { a: '#F9CB55', b: 'transparent', c: 'transparent' }, ['tomato', 'bubble']],
  [['fish & chips'], 'fingers', '#1B5F68', '#FFE08A', 'FISH', { a: '#E09A3C', b: '#F6F1DA', c: '#4FA345', d: W }, ['lemon', 'leaf']],
  [['fish finger'], 'fingers', '#17606E', '#FFE08A', 'BHETKI', { a: '#E09A3C', b: '#F2B92E', c: '#4FA345', d: W }, ['lemon', 'leaf']],
  [['strips'], 'fingers', '#9A4210', GOLD, 'CRISPY', { a: '#D9862C', b: '#C8331F', c: '#4FA345', d: W }, ['chilli', 'leaf']],
  [['pan fried fish', 'butter garlic fish', 'garlic fish'], 'bites', '#1B5F68', '#FFE08A', 'BHETKI', { a: '#D99A4A', b: '#8CC63F', c: '#C8331F', d: NIGHT }, ['lemon', 'leaf']],
  [['fish'], 'bites', '#12616A', PEACH, 'FISH', { a: '#C95A26', b: '#8CC63F', c: '#E33D2E', d: NIGHT }, ['chilli', 'lemon']],
  [['prawn'], 'prawns', '#0F6660', PEACH, 'PRAWN', { a: '#F07A3C', b: '#F9A25A', c: '#C8331F', d: W }, ['lemon', 'chilli']],
  [['lolipop', 'lollipop'], 'drums', '#9B2417', GOLD, 'LOLLIPOP', { a: '#B8361A', b: '#8CC63F', c: '#F3C13A', d: W }, ['chilli', 'onion']],
  [['drums of heaven'], 'drums', '#7E1D1C', PEACH, 'HEAVEN', { a: '#A82A18', b: '#8CC63F', c: '#F7E2A0', d: NIGHT }, ['chilli', 'chilli']],
  [['wings'], 'drums', '#5A2417', PEACH, 'WINGS', { a: '#7A2C14', b: '#F7E2A0', c: '#8CC63F', d: W }, ['chilli', 'onion']],
  [['pizza sandwich'], 'toastie', '#9C3A12', GOLD, 'MELT', { a: '#C96A2C', b: '#FFD257' }, ['cheese', 'tomato']],
  [['sausage pizza'], 'pizza', '#A02818', GOLD, 'SAUSAGE', { a: '#F7C75E', b: '#B8382A', c: '#4E8A2C' }, ['tomato', 'cheese']],
  [['margherita'], 'pizza', '#2F6B33', '#FFE9A6', 'MARGHERITA', { a: '#F9D27A', b: '#E33D2E', c: '#3C8A38' }, ['tomato', 'leaf']],
  [['corn pizza'], 'pizza', '#8A5E00', '#FFF0A0', 'CORN', { a: '#FBD56C', b: '#F7C832', c: '#4E8A2C' }, ['corn', 'cheese']],
  [['non-veg loaded', 'bbq chicken pizza', 'peri peri chicken pizza', 'chicken delight'], 'pizza', '#8E2413', GOLD, 'LOADED', { a: '#F6C258', b: '#A8512A', c: '#4E8A2C' }, ['cheese', 'chilli']],
  [['pizza'], 'pizza', '#356A2C', '#FFE9A6', 'PIZZA', { a: '#F9D27A', b: '#5E9A3A', c: '#C6609A' }, ['tomato', 'leaf']],
  [['chicken club'], 'club', '#7C3E12', GOLD, 'CLUB', { a: '#D79A5A', b: '#FFC93C' }, ['tomato', 'leaf']],
  [['veg club'], 'club', '#3F6E22', LIME, 'CLUB', { a: '#A9CC5A', b: '#FFD257' }, ['tomato', 'leaf']],
  [['egg sandwich'], 'sandwich', '#8A5F00', '#FFF0A0', 'EGG', { a: '#FBE07A', b: '#FFF6DC' }, ['tomato', 'leaf']],
  [['corn sandwich'], 'sandwich', '#7F6500', '#FFF0A0', 'CORN', { a: '#F7D24A', b: '#FFE9A6' }, ['corn', 'leaf']],
  [['mustard chicken'], 'sandwich', '#876000', '#FFE88E', 'MUSTARD', { a: '#D9A04A', b: '#F2C21F' }, ['leaf', 'onion']],
  [['chicken sandwich'], 'sandwich', '#93470F', GOLD, 'SANDWICH', { a: '#D08B4C', b: '#FFD257' }, ['tomato', 'leaf']],
  [['sandwich'], 'sandwich', '#4A7020', LIME, 'SANDWICH', { a: '#9CC24E', b: '#FFE08A' }, ['tomato', 'leaf']],
  [['double patty chicken'], 'burger2', '#8F3310', GOLD, 'DOUBLE', { a: '#9A5524', b: '#FFF3DE' }, ['tomato', 'onion']],
  [['double patty'], 'burger2', '#3F6B22', LIME, 'DOUBLE', { a: '#A87830', b: '#FFF3DE' }, ['tomato', 'leaf']],
  [['bbq'], 'burger', '#61281A', PEACH, 'BBQ', { a: '#7A3A1A', b: '#8E2A14' }, ['onion', 'chilli'], 'pasta'],
  [['chicken burger'], 'burger', '#96420E', GOLD, 'BURGER', { a: '#B96A2A', b: '#FFF3DE' }, ['tomato', 'onion']],
  [['burger'], 'burger', '#44701F', LIME, 'BURGER', { a: '#B98534', b: '#FFF3DE' }, ['tomato', 'leaf']],
  [['white sauce'], 'pasta', '#5E6137', '#FFF3CF', 'ALFREDO', { a: '#FFF1D6', b: '#FFFDF7', c: '#4FA345', d: '#3A3A2E' }, ['cheese', 'leaf']],
  [['mix sauce'], 'pasta', '#A5432B', '#FFE0C0', 'PINK', { a: '#F08A5E', b: '#FFF3DE', c: '#4FA345', d: W }, ['tomato', 'cheese']],
  [['red sauce', 'pasta'], 'pasta', '#99231A', GOLD, 'PASTA', { a: '#D93A24', b: '#FFF3DE', c: '#4FA345', d: W }, ['tomato', 'leaf']],
  [['chilli maggi'], 'noodles', '#9E1F17', GOLD, 'JHAL', { a: '#F0A93A', b: '#D92A1C', c: '#6DB33F', d: '#F3C13A' }, ['chilli', 'chilli']],
  [['maggi'], 'noodles', '#A34A0B', '#FFE88E', 'MAGGI', { a: '#F9C93E', b: '#F28A3C', c: '#6DB33F', d: '#D9202F' }, ['corn', 'leaf']],
  [['egg fried rice'], 'rice', '#7A5600', '#FFF0A0', 'RICE', { a: '#FBE3A0', b: '#FFB52E', c: '#4E9A35', d: '#C8102E' }, ['corn', 'leaf']],
  [['omelette'], 'omelette', '#8D5F00', '#FFF0A0', 'OMELETTE', { a: '#FFC93C', b: '#E33D2E', c: '#4E8A2C', d: W }, ['tomato', 'onion']],
  [['boiled egg', 'poached', 'egg'], 'eggs', '#8A5200', '#FFE88E', 'DIM', { a: '#FFA61E', b: '#FFC93C', c: '#C8331F', d: NIGHT }, ['chilli', 'leaf']],
  [['schezwan'], null, '#961A13', GOLD, 'SCHEZWAN', { a: '#E3762A', b: '#D92A1C', c: '#8CC63F', d: NIGHT }, ['chilli', 'chilli'], 'chinese'],
  [['chilli garlic'], null, '#9C2A12', GOLD, 'JHAL', { a: '#EFA544', b: '#D92A1C', c: '#8CC63F', d: W }, ['chilli', 'onion'], 'chinese'],
  [['cantonese'], null, '#2F6448', '#EFF9C8', 'CANTON', { a: '#F2CF7E', b: '#F28A3C', c: '#6DB33F', d: W }, ['leaf', 'corn'], 'chinese'],
  [['hot & sour'], 'soup', '#93300F', GOLD, 'HOT SOUR', { a: '#C24A17', b: '#F6D9A0', c: '#6DB33F', d: NIGHT }, ['chilli', 'leaf']],
  [['sweet corn'], 'soup', '#806400', '#FFF0A0', 'CORN', { a: '#F4CF5E', b: '#F7C832', c: '#4FA345', d: W }, ['corn', 'leaf']],
  [['mushroom soup', 'cream of'], 'soup', '#5F4A36', CREAM, 'MUSHROOM', { a: '#E3CBA6', b: '#9A7550', c: '#4FA345', d: W }, ['leaf', 'bubble']],
  [['shrimp'], 'soup', '#0F6660', PEACH, 'SHRIMP', { a: '#F0B27A', b: '#F07A3C', c: '#4FA345', d: W }, ['lemon', 'leaf']],
  [['soup'], 'soup', '#4E6A2A', '#F3F3B8', 'SOUP', { a: '#E3C978', b: '#F28A3C', c: '#4FA345', d: W }, ['leaf', 'corn']],
  [['noodle'], 'noodles', '#94430D', GOLD, 'HAKKA', { a: '#EFC06A', b: '#F28A3C', c: '#6DB33F', d: '#C8102E' }, ['onion', 'leaf']],
  [['fried rice', 'rice'], 'rice', '#6F5A12', '#FFF0A0', 'RICE', { a: '#F6E2AE', b: '#F28A3C', c: '#4E9A35', d: '#C8102E' }, ['corn', 'leaf']],
  [['honey chilli'], 'bites', '#9A4408', '#FFE08A', 'HONEY', { a: '#E08A22', b: '#8CC63F', c: '#FFF3DE', d: NIGHT }, ['chilli', 'onion']],
  [['veg manchurian'], 'bites', '#4A5F1C', GOLD, 'MANCHURIAN', { a: '#8A4A1E', b: '#8CC63F', c: '#F3C13A', d: W }, ['onion', 'leaf']],
  [['manchurian'], 'bites', '#5A2A16', GOLD, 'MANCHURIAN', { a: '#94451C', b: '#8CC63F', c: '#F3C13A', d: W }, ['onion', 'chilli']],
  [['mushroom'], 'bites', '#5C4632', CREAM, 'MUSHROOM', { a: '#B07C4C', b: '#8CC63F', c: '#D92A1C', d: W }, ['leaf', 'chilli']],
  [['baby corn', 'corn'], 'bites', '#7F6200', '#FFF0A0', 'CORN', { a: '#F2BB38', b: '#8CC63F', c: '#D92A1C', d: NIGHT }, ['corn', 'chilli']],
  [['veg pakora', 'pakora'], 'bites', '#8E5208', '#FFE88E', 'PAKORA', { a: '#D58B2A', b: '#6DB33F', c: '#D92A1C', d: W }, ['chilli', 'leaf']],
  [['potato'], 'bites', '#97400E', GOLD, 'ALOO', { a: '#D9762A', b: '#8CC63F', c: '#D92A1C', d: NIGHT }, ['chilli', 'onion']],
  [['sausage'], 'bites', '#86211F', GOLD, 'SAUSAGE', { a: '#B5362A', b: '#8CC63F', c: '#F3C13A', d: W }, ['onion', 'chilli']],
  [['poppers'], 'bites', '#95490B', GOLD, 'POPPERS', { a: '#DE9230', b: '#8CC63F', c: '#D92A1C', d: W }, ['chilli', 'leaf']],
  [['butter garlic', 'garlic chicken'], 'bites', '#6B5514', '#FFF0A0', 'GARLIC', { a: '#D29A44', b: '#8CC63F', c: '#FFF3DE', d: NIGHT }, ['leaf', 'onion']],
  [['chilli chicken', 'chicken'], 'bites', '#952015', GOLD, 'CHILLI', { a: '#B83A1C', b: '#8CC63F', c: '#F3C13A', d: NIGHT }, ['chilli', 'onion']],
];

// prettier-ignore
const FALLBACK = {
  hot: ['glasscup', '#8A2C17', PEACH, { a: '#A33C12', b: '#C8602A' }, ['tealeaf', 'bubble']],
  cold: ['tall', '#6A3E24', CREAM, { a: '#8A5430', b: '#F4DEC0', c: '#C8102E' }, ['ice', 'bubble']],
  coolers: ['cooler', '#0B6596', SKY, { a: '#138FD6', b: '#7FE0F5', c: '#F3C928' }, ['ice', 'lemon']],
  desserts: ['sundae', '#58281A', PEACH, { a: '#55260F', c: '#D92A3C' }, ['choc', 'strawberry']],
};

const has = (n, words) => words.some((w) => n.includes(w));
const longestWord = (name) => (name.replace(/\(.*?\)/g, '').match(/[A-Za-z]{3,}/g) || ['ADDA']).sort((a, b) => b.length - a.length)[0].slice(0, 11).toUpperCase();

function drinkArt(m, n) {
  const tag = (m.tag || '').toLowerCase();
  if (n.includes('water') && !n.includes('melon') && !n.includes('aerated')) return 'bottle';
  if (m.cat === 'hot') return n.includes('milk tea') ? 'kulhad' : tag.includes('tea') || n.includes('tea') ? 'glasscup' : 'mug';
  if (m.cat === 'coolers') return tag.includes('shake') || n.includes('shake') ? 'shake' : 'cooler';
  return tag.includes('fizz') || /soda|coke/.test(n) || tag.includes('iced tea') ? 'cooler' : 'tall';
}

function single(m) {
  const n = m.name.toLowerCase();
  if (['hot', 'cold', 'coolers'].includes(m.cat)) {
    const hit = DRINK.find(([w]) => has(n, w));
    if (hit) return { art: drinkArt(m, n), bg: hit[1], hi: hit[2], word: hit[3], ...hit[4], floats: hit[5], drink: true };
  }
  const tag = (m.tag || '').toLowerCase();
  const hit = FOOD.find(([w, , , , , , , cat]) => has(n, w) && (!cat || m.cat === cat));
  if (hit) {
    // noodle / rice dishes share sauces, so the bowl comes from the sub-group
    const art = hit[1] || (n.includes('noodle') || tag.includes('noodle') ? 'noodles' : n.includes('rice') || tag.includes('rice') ? 'rice' : 'bites');
    return { art, bg: hit[2], hi: hit[3], word: hit[4], ...hit[5], floats: hit[6] };
  }
  const fb = FALLBACK[m.cat] || ['bites', '#8E1B2B', GOLD, { a: '#C96A2C', b: '#8CC63F', c: '#F3C13A', d: NIGHT }, ['leaf', 'chilli']];
  return { art: fb[0], bg: fb[1], hi: fb[2], word: longestWord(m.name), ...fb[3], floats: fb[4], drink: ['hot', 'cold', 'coolers'].includes(m.cat) };
}

const cache = new Map();
export function lookOf(m) {
  const key = `${m.id}|${m.name}|${m.cat}|${m.tag}`;
  let l = cache.get(key);
  if (l) return l;
  if (m.cat === 'combos' || (m.name.includes(' + ') && !m.tag?.includes('Shake'))) {
    // "2 Milk Tea + Veg Club Sandwich" → draw both halves of the combo
    const parts = m.name.split('+').map((p) => p.replace(/^\s*\d+\s+/, '').replace(/\(.*?\)/g, '').trim());
    const guess = (name) => {
      const n = name.toLowerCase();
      const drink = /\btea\b|latte|cappuccino|mocha|coffee/.test(n);
      return single({ name, cat: drink ? 'hot' : /maggi|egg/.test(n) ? 'allday' : /burger/.test(n) ? 'pasta' : /sandwich/.test(n) ? 'sandwich' : /rice|manchurian/.test(n) ? 'chinese' : 'appetizers', tag: '' });
    };
    const [x, y] = [guess(parts[0]), guess(parts[1] || parts[0])];
    const main = x.drink ? y : x;
    l = { ...main, pair: x.drink ? x : y, word: (/@(\d+)/.exec(m.tag || '') || [])[1] || 'COMBO', drink: false };
  } else l = single(m);
  cache.set(key, l);
  return l;
}

// One loud line per kind of dish.
const PUNCH = {
  kulhad: 'Kulhad hot. Adda strong.', glasscup: 'Slow sip. Long adda.', mug: 'Bold beans. Soft foam.', tall: 'Cold, creamy, slow melting.',
  shake: 'Thick. Cold. No sharing.', cooler: 'Ice cold. Zero stress.', bottle: 'Stay cool.', fries: 'Crispy to the last one.', bites: 'Hot, crisp, gone.',
  drums: 'Grab the bone. Go.', fingers: 'Crunch out. Soft in.', prawns: 'Juicy, spicy, gone.', omelette: 'Fluffy. Golden. Jhal.', eggs: 'Small plate. Big jhal.',
  noodles: 'Slurp loudly.', rice: 'Smoky wok. Big bowl.', pasta: 'Saucy in every bite.', burger: 'Two hands needed.', burger2: 'Double everything.',
  sandwich: 'Stacked and toasted.', toastie: 'Melty in the middle.', club: 'Three floors of happy.', pizza: 'Pull. Stretch. Repeat.', soup: 'A hug in a bowl.',
  sundae: 'Save the last spoon.', brownie: 'Warm, fudgy, dangerous.',
};
export const punchOf = (m) => {
  const l = lookOf(m);
  return l.pair ? 'Better together.' : PUNCH[l.art] || 'Made for adda.';
};

const vars = (l) => ['a', 'b', 'c', 'd'].map((k) => (l[k] ? `--${k}:${l[k]}` : '')).filter(Boolean).join(';');
const use = (l, attrs = 'width="200" height="220"') => `<svg ${attrs} style="${vars(l)}" overflow="visible"><use href="#ar-${l.art}"/></svg>`;

// Card-colour variables for any element: background, accent and ink.
export const lookStyle = (m) => {
  const l = lookOf(m);
  return `--fv:${l.bg};--fv-hi:${l.hi}`;
};

// The product picture with its ghost word behind it.
export function artSvg(m, { word = true, splash = false, cls = '' } = {}) {
  const l = lookOf(m);
  const W2 = l.pair ? 340 : 240;
  const ghost = word ? `<text class="fv-ghost" x="${W2 / 2}" y="${l.pair ? 168 : 158}" text-anchor="middle" textLength="${W2 - 14}" lengthAdjust="spacingAndGlyphs" font-size="${l.pair ? 150 : 128}">${esc(l.word)}</text>` : '';
  if (m.photo) {
    return `<svg class="fv-art ${cls}" viewBox="0 0 240 232" aria-hidden="true">${ghost}<image href="${esc(m.photo)}" x="14" y="4" width="212" height="226" preserveAspectRatio="xMidYMid meet"/></svg>`;
  }
  if (l.pair) {
    return `<svg class="fv-art ${cls}" viewBox="0 0 340 232" aria-hidden="true">${ghost}<g class="fv-prod">${use(l, 'x="132" y="16" width="194" height="213"')}${use(l.pair, 'x="16" y="58" width="152" height="167"')}</g></svg>`;
  }
  return `<svg class="fv-art ${cls}" viewBox="0 0 240 232" aria-hidden="true">${ghost}<g class="fv-prod">${splash && l.drink ? `<svg class="fv-splash" x="4" y="0" width="232" height="230" viewBox="0 0 200 218" style="${vars({ a: l.art === 'mug' || l.art === 'kulhad' ? l.a : l.b || l.a })}" overflow="visible"><use href="#ar-splash"/></svg>` : ''}${use(l, 'x="20" y="6" width="200" height="220"')}</g></svg>`;
}

// Small square tile (cart rows, order cards, thumbnails).
export function artTile(m, size = 56) {
  const l = lookOf(m);
  return `<span class="fv-tile" style="--fv:${l.bg};width:${size}px;height:${size}px">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : `<svg viewBox="-14 -8 228 236" aria-hidden="true">${use(l)}</svg>`}</span>`;
}

// Bare product, no tile (for the cooking animation).
export function artBare(m, size = 34) {
  if (!m) return '';
  return m.photo ? `<img src="${esc(m.photo)}" alt="" style="width:${size}px;height:${size}px;object-fit:contain">` : `<svg width="${size}" height="${size * 1.1}" viewBox="0 0 200 220" aria-hidden="true">${use(lookOf(m))}</svg>`;
}

// Bits drifting around the product: ice, beans, leaves, chillies…
const SPOTS = [[7, 16, 30], [84, 10, 34], [90, 46, 24], [4, 52, 24], [80, 76, 30], [14, 80, 26], [70, 3, 18], [26, 5, 20], [94, 70, 16]];
export function floatsHtml(m, n = 7, spots = SPOTS) {
  const kinds = lookOf(m).floats || ['bubble'];
  return `<span class="fv-floats" aria-hidden="true">${spots
    .slice(0, n)
    .map(([x, y, s], i) => `<svg viewBox="0 0 40 40" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--i:${i};--r:${(i * 47) % 360}deg"><use href="#fl-${kinds[i % kinds.length]}"/></svg>`)
    .join('')}</span>`;
}

export const floatSvg = (kind, size = 30) => `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><use href="#fl-${kind}"/></svg>`;

// Huge word stretched across a panel, behind whatever sits on it.
export const ghostWord = (word, cls) =>
  `<svg class="${cls}" viewBox="0 0 400 210" preserveAspectRatio="none" aria-hidden="true"><text class="fv-ghost" x="200" y="190" text-anchor="middle" textLength="384" lengthAdjust="spacingAndGlyphs" font-size="200">${esc(word)}</text></svg>`;

// Loose floats for screens that are not about one dish.
export const driftHtml = (list) =>
  `<span class="fv-floats" aria-hidden="true">${list.map(([kind, x, y, s], i) => `<svg viewBox="0 0 40 40" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--i:${i};--r:${i * 47}deg"><use href="#fl-${kind}"/></svg>`).join('')}</span>`;
