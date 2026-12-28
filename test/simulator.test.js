'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setImmediate: tick } = require('node:timers/promises');
const { createSimulator } = require('../src/devices/simulator');

function createOutput(isTTY) {
  const frames = [];
  return { isTTY, frames, write: (text) => frames.push(text) };
}

test('writes from one refresh are drawn once', async () => {
  const output = createOutput(false);
  const device = createSimulator(output);
  device.write(0, 0, 'CPU:61%  MEM:50%');
  device.write(1, 0, '\x05\x03');
  device.setAlert(true);
  await tick();

  assert.equal(output.frames.length, 1);
  assert.match(output.frames[0], /CPU:61% {2}MEM:50%/);
  assert.match(output.frames[0], /█▌/);
  assert.match(output.frames[0], /CPU alert/);
});

test('a terminal is redrawn in place', async () => {
  const output = createOutput(true);
  const device = createSimulator(output);
  device.write(0, 0, 'a');
  await tick();
  device.write(0, 0, 'b');
  await tick();

  const lines = output.frames[0].split('\n').length - 1;
  assert.equal(output.frames.at(-2), `\x1b[${lines}A`);
});
