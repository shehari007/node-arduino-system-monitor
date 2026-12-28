'use strict';

const { COLS } = require('../pages');

const BLOCKS = [' ', '▎', '▍', '▌', '▊', '█'];
const LCD = '\x1b[97;44m';
const RED = '\x1b[91m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';
const HEIGHT = 6;

// Draws the LCD in the terminal, with the same interface as the Arduino device.
function createSimulator(output = process.stdout) {
  const cells = [Array(COLS).fill(' '), Array(COLS).fill(' ')];
  let alert = false;
  let drawn = false;
  let queued = false;

  function draw() {
    queued = false;
    const line = (row) => row.map((char) => BLOCKS[char.charCodeAt(0)] ?? char).join('');
    const lines = [
      `  ┌${'─'.repeat(COLS + 2)}┐`,
      ...cells.map((row) => `  │${LCD} ${line(row)} ${RESET}│`),
      `  └${'─'.repeat(COLS + 2)}┘`,
      alert ? `  ${RED}●${RESET} LED 13  CPU alert` : `  ${DIM}○ LED 13${RESET}`,
      `  ${DIM}Ctrl+C to stop${RESET}`,
    ];
    if (drawn && output.isTTY) output.write(`\x1b[${HEIGHT}A`);
    output.write(lines.map((text) => `${text}\x1b[K\n`).join(''));
    drawn = true;
  }

  // Several writes belong to one refresh, so draw once after all of them.
  function schedule() {
    if (queued) return;
    queued = true;
    setImmediate(draw);
  }

  return {
    write(row, col, text) {
      [...text].forEach((char, index) => { cells[row][col + index] = char; });
      schedule();
    },
    setAlert(on) {
      alert = on;
      schedule();
    },
    onDisconnect() {},
    async close() {},
  };
}

module.exports = { createSimulator };
