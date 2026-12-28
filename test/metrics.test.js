'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSampler } = require('../src/metrics');

test('network rates are zero until there is something to compare with', async () => {
  const source = {
    networkInterfaceDefault: async () => 'en0',
    networkStats: async () => [{ tx_sec: null, rx_sec: null }],
  };
  const { network } = await createSampler({ source }).sample(['network']);
  assert.deepEqual(network, { up: 0, down: 0 });
});

test('the default interface is looked up again only after it expires', async () => {
  let time = 0;
  let lookups = 0;
  const names = ['en0', 'en1'];
  const asked = [];
  const source = {
    networkInterfaceDefault: async () => names[lookups++],
    networkStats: async (name) => {
      asked.push(name);
      return [{ tx_sec: 1, rx_sec: 2 }];
    },
  };
  const sampler = createSampler({ source, now: () => time });

  await sampler.sample(['network']);
  time = 29_000;
  await sampler.sample(['network']);
  time = 30_000;
  await sampler.sample(['network']);
  assert.deepEqual(asked, ['en0', 'en0', 'en1']);
});

test('one failing metric does not take the others down', async () => {
  const source = {
    currentLoad: async () => { throw new Error('unavailable'); },
    mem: async () => ({ total: 200, available: 50 }),
    networkInterfaceDefault: async () => '',
    networkStats: async () => [],
  };
  const stats = await createSampler({ source }).sample(['cpu', 'memory', 'network']);
  assert.deepEqual(stats, { cpu: null, memory: { total: 200, used: 150, percent: 75 }, network: null });
});

test('every metric can be read on this machine', async () => {
  const names = ['cpu', 'speed', 'memory', 'network', 'disk', 'temperature', 'uptime'];
  const stats = await createSampler().sample(names);
  assert.ok(stats.cpu.percent >= 0 && stats.cpu.percent <= 100);
  assert.ok(stats.memory.percent > 0 && stats.memory.percent < 100);
  assert.ok(stats.uptime.seconds > 0);
});
