'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseConfig } = require('../src/cli');

test('defaults show the overview on an auto-detected board', () => {
  const config = parseConfig([]);
  assert.deepEqual(config.pages, ['overview']);
  assert.equal(config.pageTime, 5000);
  assert.equal(config.interval, 1000);
  assert.equal(config.alert, 85);
  assert.equal(config.port, undefined);
  assert.equal(config.controller, 'PCF8574T');
  assert.equal(config.address, undefined);
});

test('options are converted', () => {
  const config = parseConfig(['--pages', 'cpu, disk', '--page-time', '3', '--controller', 'pcf8574at', '--address', '0x3f']);
  assert.deepEqual(config.pages, ['cpu', 'disk']);
  assert.equal(config.pageTime, 3000);
  assert.equal(config.controller, 'PCF8574AT');
  assert.equal(config.address, 0x3f);
});

test('"all" selects every page', () => {
  assert.equal(parseConfig(['--pages', 'all']).pages.length, 7);
});

test('invalid options are rejected', () => {
  assert.throws(() => parseConfig(['--pages', 'cpu,gpu']), /Unknown page "gpu"/);
  assert.throws(() => parseConfig(['--pages', '']), /Unknown page/);
  assert.throws(() => parseConfig(['--interval', '100']), /250 or more/);
  assert.throws(() => parseConfig(['--interval', 'fast']), /must be a number/);
  assert.throws(() => parseConfig(['--alert', '101']), /between 0 and 100/);
  assert.throws(() => parseConfig(['--controller', 'SSD1306']), /Unknown controller/);
  assert.throws(() => parseConfig(['--nope']), /nope/);
});
