'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const { createMonitor, changes } = require('../src/monitor');

function createDevice() {
  const calls = [];
  return {
    calls,
    write: (row, col, text) => calls.push([row, col, text]),
    setAlert: (on) => calls.push(on),
  };
}

const config = { pages: ['overview'], pageTime: 5000, interval: 10, alert: 85 };
const stats = (percent) => ({ cpu: { percent }, memory: { percent: 50 }, network: { up: 0, down: 0 } });

test('changes finds only the characters that differ', () => {
  assert.deepEqual(changes('', 'abc'), [[0, 'abc']]);
  assert.deepEqual(changes('CPU:61%', 'CPU:61%'), []);
  assert.deepEqual(changes('CPU:61%  MEM:50%', 'CPU:62%  MEM:51%'), [[5, '2'], [14, '1']]);
});

test('an unchanged screen writes nothing', async () => {
  const device = createDevice();
  const monitor = createMonitor({ device, sampler: { sample: async () => stats(10) }, config });
  await monitor.start();
  await wait(60);
  monitor.stop();
  assert.equal(device.calls.length, 2);
});

test('the alert is sent once per change', async () => {
  const device = createDevice();
  const loads = [10, 90, 95, 99, 20, 10];
  const sampler = { sample: async () => stats(loads.length > 1 ? loads.shift() : loads[0]) };
  const monitor = createMonitor({ device, sampler, config });
  await monitor.start();
  await wait(150);
  monitor.stop();
  assert.deepEqual(device.calls.filter((call) => typeof call === 'boolean'), [true, false]);
});

test('slow readings never overlap', async () => {
  let active = 0;
  let most = 0;
  const sampler = {
    async sample() {
      most = Math.max(most, ++active);
      await wait(30);
      active--;
      return stats(10);
    },
  };
  const monitor = createMonitor({ device: createDevice(), sampler, config });
  await monitor.start();
  await wait(120);
  monitor.stop();
  assert.equal(most, 1);
});

test('pages rotate and start over', async () => {
  let time = 0;
  const device = createDevice();
  const asked = [];
  const sampler = { sample: async (names) => { asked.push(names.join()); time += 1000; return stats(10); } };
  const pages = ['overview', 'clock'];
  const monitor = createMonitor({ device, sampler, config: { ...config, pages, pageTime: 1000, interval: 0 }, now: () => time });
  await monitor.start();
  await wait(20);
  monitor.stop();
  assert.deepEqual(asked.slice(0, 4), ['cpu,memory,network', 'cpu', 'cpu,memory,network', 'cpu']);
});
