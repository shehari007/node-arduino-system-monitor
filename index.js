#!/usr/bin/env node
'use strict';

const { parseConfig, HELP } = require('./src/cli');
const { createSampler } = require('./src/metrics');
const { createMonitor } = require('./src/monitor');
const { version } = require('./package.json');

async function main() {
  const config = parseConfig(process.argv.slice(2));

  if (config.help) return console.log(HELP);
  if (config.version) return console.log(version);

  // Loaded on demand so the simulator never touches the serial stack.
  if (config.listPorts) {
    const ports = await require('./src/devices/arduino').listPorts();
    return console.log(ports.length ? ports.join('\n') : 'No serial ports found.');
  }

  const device = config.simulate
    ? require('./src/devices/simulator').createSimulator()
    : await require('./src/devices/arduino').connectArduino(config);

  const monitor = createMonitor({ device, sampler: createSampler(), config });

  let stopping = false;
  const shutdown = async (code) => {
    if (stopping) return;
    stopping = true;
    monitor.stop();
    await device.close();
    process.exit(code);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
  device.onDisconnect(() => {
    if (stopping) return;
    console.error('Arduino disconnected.');
    shutdown(1);
  });

  await monitor.start();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
