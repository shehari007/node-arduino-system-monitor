'use strict';

const { PAGES } = require('./pages');

// Runs of characters that differ between two rows, as [column, text] pairs.
function changes(before, after) {
  const runs = [];
  for (let col = 0; col < after.length; col++) {
    if (before[col] === after[col]) continue;
    const start = col;
    while (col < after.length && before[col] !== after[col]) col++;
    runs.push([start, after.slice(start, col)]);
  }
  return runs;
}

function createMonitor({ device, sampler, config, now = Date.now }) {
  let shown = ['', ''];
  let alerting = false;
  let timer = null;
  let running = false;
  let startedAt = 0;

  const currentPage = () => {
    const index = Math.floor((now() - startedAt) / config.pageTime) % config.pages.length;
    return PAGES[config.pages[index]];
  };

  // The LED follows CPU load whichever page is on screen.
  const sample = (page) => sampler.sample([...new Set(['cpu', ...page.needs])]);

  async function refresh() {
    const page = currentPage();
    const stats = await sample(page);
    if (!running) return;

    // Only changed characters go over the wire, a full redraw takes about 1 KB of serial traffic.
    const rows = page.render(stats, new Date(now()));
    rows.forEach((text, index) => {
      for (const [col, run] of changes(shown[index], text)) device.write(index, col, run);
    });
    shown = rows;

    // An unreadable CPU load leaves the LED as it was.
    const alert = stats.cpu ? stats.cpu.percent > config.alert : alerting;
    if (alert !== alerting) {
      alerting = alert;
      device.setAlert(alert);
    }
  }

  // Schedules the next refresh only after this one is done, so slow readings never overlap.
  async function loop() {
    const began = now();
    await refresh();
    if (running) timer = setTimeout(loop, Math.max(0, config.interval - (now() - began)));
  }

  return {
    async start() {
      running = true;
      startedAt = now();
      // CPU load and network rates are differences, so take a first reading to compare with.
      await sample(currentPage());
      if (running) await loop();
    },

    stop() {
      running = false;
      clearTimeout(timer);
    },
  };
}

module.exports = { createMonitor, changes };
