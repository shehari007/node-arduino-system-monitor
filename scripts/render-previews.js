'use strict';

// Draws the README images from the real page code, so they always match the display.
// Usage: npm run previews

const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { PAGES, COLS, CELL_STEPS } = require('../src/pages');

const OUT = join(__dirname, '..', 'screenshots');
const GB = 1024 ** 3;
const MB = 1024 ** 2;

const SAMPLE = {
  cpu: { percent: 61 },
  speed: { ghz: 3.2 },
  memory: { total: 16 * GB, used: 8 * GB, percent: 50 },
  network: { up: 812 * 1024, down: 3.4 * MB },
  disk: { free: 120 * GB, percent: 74 },
  temperature: { celsius: 54 },
  uptime: { seconds: 3 * 86400 + 4 * 3600 + 12 * 60 },
};
const SAMPLE_DATE = new Date(2026, 11, 28, 14, 5, 9);

// 5x7 glyphs, one byte per column with the top pixel in the lowest bit.
const FONT = Object.fromEntries(`
  % 2313086462   - 0808080808   . 0060600000   / 2010080402   : 0036360000
  0 3E5149453E   1 00427F4000   2 4261514946   3 2141454B31   4 1814127F10
  5 2745454539   6 3C4A494930   7 0171090503   8 3649494936   9 064949291E
  A 7E1111117E   B 7F49494936   C 3E41414122   D 7F4141221C   E 7F49494941
  F 7F09090901   G 3E4149497A   H 7F0808087F   I 00417F4100   K 7F08142241
  M 7F020C027F   N 7F0408107F   O 3E4141413E   P 7F09090906   S 4649494931
  T 01017F0101   U 3F4040403F   W 3F4038403F
  a 2054545478   c 3844444420   d 384444487F   e 3854545418   f 087E090102
  n 7C08040478   o 3844444438   r 7C08040408   s 4854545420   z 4464544C44
`.trim().split(/\s{2,}|\n\s*/).map((entry) => {
  const [char, hex] = entry.split(' ');
  return [char, hex.match(/../g).map((byte) => parseInt(byte, 16))];
}));

const PIXEL = 4;
const GAP = 0.5;
const CELL_W = 6 * PIXEL;
const CELL_H = 9 * PIXEL;
const SCREEN = { width: COLS * CELL_W + 28, height: 2 * CELL_H + 24 };
const BEZEL = 14;

function columns(char) {
  const code = char.charCodeAt(0);
  if (code <= CELL_STEPS) return Array.from({ length: 5 }, (_, col) => (col < code ? 0xff : 0));
  if (char === ' ') return [0, 0, 0, 0, 0];
  if (!FONT[char]) throw new Error(`No glyph for "${char}", add it to FONT.`);
  return FONT[char];
}

function pixels(rows) {
  const size = PIXEL - GAP;
  let path = '';
  rows.forEach((text, row) => [...text].forEach((char, cell) => {
    columns(char).forEach((bits, col) => {
      for (let y = 0; y < 8; y++) {
        if (!(bits & (1 << y))) continue;
        path += `M${14 + cell * CELL_W + col * PIXEL} ${14 + row * CELL_H + y * PIXEL}h${size}v${size}h-${size}z`;
      }
    });
  }));
  return `<path fill="#eaf4ff" d="${path}"/>`;
}

const DEFS = `<defs>
<linearGradient id="glass" x2="0" y2="1"><stop stop-color="#2f7bff"/><stop offset="1" stop-color="#1450e6"/></linearGradient>
<pattern id="cells" x="14" y="14" width="${CELL_W}" height="${CELL_H}" patternUnits="userSpaceOnUse"><path fill="#0b3fc4" fill-opacity=".28" d="M0 0h${5 * PIXEL}v${8 * PIXEL}H0z"/></pattern>
</defs>`;

function glass() {
  const { width, height } = SCREEN;
  return `<rect width="${width}" height="${height}" rx="5" fill="url(#glass)"/>` +
    `<path fill="url(#cells)" d="M14 14h${COLS * CELL_W}v${2 * CELL_H}H14z"/>`;
}

function svg(width, height, label, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${label}">\n${body}\n</svg>\n`;
}

function pageImage(name, rows) {
  const width = SCREEN.width + 2 * BEZEL;
  const height = SCREEN.height + 2 * BEZEL;
  return svg(width, height, `LCD showing the ${name} page`,
    `${DEFS}<rect width="${width}" height="${height}" rx="6" fill="#10131c"/>` +
    `<g transform="translate(${BEZEL} ${BEZEL})">${glass()}${pixels(rows)}</g>`);
}

// The whole LCD module, stepping through every page.
function demoImage(frames) {
  const seconds = 2.5;
  const total = frames.length * seconds;
  const share = 100 / frames.length;
  const width = SCREEN.width + 2 * BEZEL + 72;
  const height = SCREEN.height + 2 * BEZEL + 84;
  const hole = (x, y) => `<circle cx="${x}" cy="${y}" r="10" fill="#c9a24a"/><circle cx="${x}" cy="${y}" r="6" fill="#0d1117"/>`;
  const pins = Array.from({ length: 16 }, (_, i) => `<circle cx="${70 + i * 17}" cy="19" r="5" fill="#cfd4d8"/>`).join('');
  const style = `<style>
.page{opacity:0;animation:show ${total}s step-end infinite}
@keyframes show{0%{opacity:1}${share.toFixed(3)}%{opacity:0}}
@media (prefers-reduced-motion:reduce){.page{animation:none}.page:first-of-type{opacity:1}}
</style>`;
  const pages = frames.map((rows, index) =>
    `<g class="page" style="animation-delay:${index * seconds}s">${pixels(rows)}</g>`).join('\n');

  return svg(width, height, 'A 16x2 LCD cycling through the monitor pages',
    `${style}${DEFS}<rect width="${width}" height="${height}" rx="8" fill="#0f7a45"/>` +
    hole(20, 20) + hole(width - 20, 20) + hole(20, height - 20) + hole(width - 20, height - 20) + pins +
    `<g transform="translate(36 42)"><rect width="${SCREEN.width + 2 * BEZEL}" height="${SCREEN.height + 2 * BEZEL}" rx="4" fill="#10131c"/>` +
    `<g transform="translate(${BEZEL} ${BEZEL})">${glass()}<g>${pages}</g></g></g>`);
}

const frames = Object.entries(PAGES).map(([name, page]) => [name, page.render(SAMPLE, SAMPLE_DATE)]);

mkdirSync(join(OUT, 'pages'), { recursive: true });
for (const [name, rows] of frames) writeFileSync(join(OUT, 'pages', `${name}.svg`), pageImage(name, rows));
writeFileSync(join(OUT, 'demo.svg'), demoImage(frames.map(([, rows]) => rows)));
console.log(`Wrote demo.svg and ${frames.length} pages to screenshots/`);
