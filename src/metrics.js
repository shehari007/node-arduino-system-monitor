'use strict';

const os = require('node:os');
const si = require('systeminformation');

// Some lookups spawn a process and rarely change, so they are reused for a while.
const INTERFACE_TTL = 30_000;
const DISK_TTL = 30_000;
const TEMPERATURE_TTL = 5_000;

function cached(load, ttl, now) {
  let value;
  let expires = -Infinity;

  return async () => {
    if (now() >= expires) {
      value = await load();
      expires = now() + ttl;
    }
    return value;
  };
}

// The volume that holds the user's files: the system drive on Windows, "/" elsewhere.
function mainVolume(volumes) {
  const mount = process.platform === 'win32' ? process.env.SystemDrive || 'C:' : '/';
  return volumes.find((volume) => volume.mount === mount) ?? volumes[0];
}

function createSampler({ source = si, now = Date.now } = {}) {
  const defaultInterface = cached(() => source.networkInterfaceDefault(), INTERFACE_TTL, now);

  const collectors = {
    async cpu() {
      const { currentLoad } = await source.currentLoad();
      return { percent: currentLoad };
    },

    async speed() {
      const { avg } = await source.cpuCurrentSpeed();
      return { ghz: avg };
    },

    async memory() {
      const { total, available } = await source.mem();
      return { total, used: total - available, percent: (1 - available / total) * 100 };
    },

    async network() {
      const [stats] = await source.networkStats(await defaultInterface());
      // Rates are null until the second reading, there is nothing to compare with yet.
      return { up: stats.tx_sec ?? 0, down: stats.rx_sec ?? 0 };
    },

    disk: cached(async () => {
      const { size, available } = mainVolume(await source.fsSize());
      return { free: available, percent: (1 - available / size) * 100 };
    }, DISK_TTL, now),

    temperature: cached(async () => {
      const { main } = await source.cpuTemperature();
      return { celsius: main };
    }, TEMPERATURE_TTL, now),

    async uptime() {
      return { seconds: os.uptime() };
    },
  };

  return {
    // A metric that fails is reported as null so the others still reach the display.
    async sample(names) {
      const entries = await Promise.all(
        names.map(async (name) => [name, await collectors[name]().catch(() => null)])
      );
      return Object.fromEntries(entries);
    },
  };
}

module.exports = { createSampler };
