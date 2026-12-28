'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const { connectArduino, findPort } = require('../src/devices/arduino');
const { createMonitor } = require('../src/monitor');
const { createFakePort } = require('./helpers/fake-uno');

const silence = (t) => t.mock.method(console, 'log', () => {});

async function connect(t, options = {}) {
  silence(t);
  const { Port, wired } = createFakePort();
  const device = await connectArduino({ controller: 'PCF8574T', Port, ...options });
  t.after(() => device.close());
  return { device, wired };
}

test('text reaches the LCD over Firmata and I2C', async (t) => {
  const { device, wired } = await connect(t);
  device.write(0, 0, 'CPU:61%  MEM:50%');
  device.write(1, 0, '    12:30:59    ');
  await wait(50);

  assert.equal(wired.uno.lcdAddress, 0x27);
  assert.equal(wired.uno.lcd.backlight, true);
  assert.deepEqual(wired.uno.lcd.rows, ['CPU:61%  MEM:50%', '    12:30:59    ']);
});

test('bar characters light one to five columns', async (t) => {
  const { wired } = await connect(t);
  await wait(50);
  const lines = [1, 2, 3, 4, 5].map((slot) => wired.uno.lcd.cgram[slot * 8]);
  assert.deepEqual(lines, [0b10000, 0b11000, 0b11100, 0b11110, 0b11111]);
});

test('the controller and an explicit address select the I2C address', async (t) => {
  const alternate = await connect(t, { controller: 'PCF8574AT' });
  assert.equal(alternate.wired.uno.lcdAddress, 0x3f);
  const custom = await connect(t, { address: 0x20 });
  assert.equal(custom.wired.uno.lcdAddress, 0x20);
});

test('the LED blinks during an alert and goes dark after it', async (t) => {
  const { device, wired } = await connect(t);
  device.setAlert(true);
  await wait(1000);
  assert.ok(wired.uno.ledChanges >= 2, `LED changed ${wired.uno.ledChanges} times`);

  device.setAlert(false);
  await wait(50);
  const changes = wired.uno.ledChanges;
  await wait(500);
  assert.equal(wired.uno.led, false);
  assert.equal(wired.uno.ledChanges, changes);
});

test('closing clears the LCD and turns the backlight off', async (t) => {
  const { device, wired } = await connect(t);
  device.write(0, 0, 'CPU:61%  MEM:50%');
  await device.close();

  assert.deepEqual(wired.uno.lcd.rows, [' '.repeat(16), ' '.repeat(16)]);
  assert.equal(wired.uno.lcd.backlight, false);
  assert.equal(wired.port.isOpen, false);
});

test('the monitor drives the LCD end to end', async (t) => {
  const { device, wired } = await connect(t);
  const loads = [10, 100, 7];
  const sampler = {
    sample: async () => ({
      cpu: { percent: loads.length > 1 ? loads.shift() : loads[0] },
      memory: { percent: 50 },
      network: { up: 0, down: 12.5 * 1024 ** 2 },
    }),
  };
  const config = { pages: ['overview'], pageTime: 5000, interval: 20, alert: 85 };
  const monitor = createMonitor({ device, sampler, config });
  await monitor.start();
  await wait(200);
  monitor.stop();

  // No leftovers from the longer "100%" that was on screen before.
  assert.deepEqual(wired.uno.lcd.rows, ['CPU:7%   MEM:50%', 'UP:0.0   DN:12.5']);
});

test('port detection prefers a known Arduino chip', async () => {
  const ports = (list) => ({ list: async () => list });
  const other = { path: '/dev/ttyUSB0', vendorId: 'ffff' };
  const uno = { path: '/dev/ttyACM0', vendorId: '2341' };

  assert.equal(await findPort(ports([other, uno])), uno.path);
  assert.equal(await findPort(ports([other])), other.path);
  assert.equal(await findPort(ports([{ path: 'COM3', vendorId: '1A86' }])), 'COM3');
  await assert.rejects(findPort(ports([{ path: '/dev/tty.Bluetooth-Incoming-Port' }])), /No Arduino found/);
});
