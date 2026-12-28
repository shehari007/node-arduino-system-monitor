'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PAGES, COLS } = require('../src/pages');

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const date = new Date(2026, 11, 28, 9, 5, 7);

const typical = {
  cpu: { percent: 61.2 },
  speed: { ghz: 3.2 },
  memory: { total: 16 * GB, used: 8 * GB, percent: 50 },
  network: { up: 812 * 1024, down: 3.4 * MB },
  disk: { free: 120 * GB, percent: 74 },
  temperature: { celsius: 54.4 },
  uptime: { seconds: 3 * 86400 + 4 * 3600 + 12 * 60 },
};

const extreme = {
  cpu: { percent: 100 },
  speed: { ghz: 12.34 },
  memory: { total: 2048 * GB, used: 2048 * GB, percent: 100 },
  network: { up: 1200 * MB, down: 1200 * MB },
  disk: { free: 99999 * GB, percent: 100 },
  temperature: { celsius: 105 },
  uptime: { seconds: 999 * 86400 },
};

test('typical values', () => {
  assert.deepEqual(PAGES.overview.render(typical), ['CPU:61%  MEM:50%', 'UP:0.8    DN:3.4']);
  assert.deepEqual(PAGES.memory.render(typical)[0], 'MEM    8.0/16 GB');
  assert.deepEqual(PAGES.network.render(typical), ['UP      812 KB/s', 'DOWN    3.4 MB/s']);
  assert.deepEqual(PAGES.system.render(typical), ['UPTIME  3d 04:12', 'CPU TEMP    54 C']);
  assert.deepEqual(PAGES.clock.render({}, date), ['Mon 28 Dec 2026 ', '    09:05:07    ']);
});

test('overview fits when every value is at its widest', () => {
  assert.deepEqual(PAGES.overview.render(extreme), ['CPU:100%MEM:100%', 'UP:1200  DN:1200']);
});

test('bars grow in steps of one LCD column', () => {
  const bar = (percent) => PAGES.cpu.render({ cpu: { percent } })[1].slice(0, 11);
  assert.equal(bar(0), ' '.repeat(11));
  assert.equal(bar(2), '\x01' + ' '.repeat(10));
  assert.equal(bar(50), '\x05'.repeat(5) + '\x03' + ' '.repeat(5));
  assert.equal(bar(100), '\x05'.repeat(11));
});

for (const [name, page] of Object.entries(PAGES)) {
  test(`${name} always fills two rows of ${COLS} characters`, () => {
    const missing = Object.fromEntries(page.needs.map((need) => [need, null]));
    for (const stats of [typical, extreme, missing]) {
      const rows = page.render(stats, date);
      assert.equal(rows.length, 2);
      for (const row of rows) assert.equal(row.length, COLS, JSON.stringify(row));
    }
  });
}
