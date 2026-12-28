'use strict';

const COLS = 16;
const GB = 1024 ** 3;
const MB = 1024 ** 2;
const MISSING = '--';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Bars use custom LCD characters 1-5, a cell with that many of its 5 columns lit.
const CELL_STEPS = 5;
const BAR_CELLS = 11;

const pad2 = (value) => String(value).padStart(2, '0');

// Left text and right text on one row, always exactly COLS wide.
function row(left, right = '') {
  return (left + right.padStart(COLS - left.length)).slice(0, COLS);
}

function center(text) {
  return row(' '.repeat(Math.floor((COLS - text.length) / 2)) + text);
}

function percent(metric) {
  return metric ? `${Math.round(metric.percent)}%` : MISSING;
}

function bar(value) {
  const steps = Math.round((Math.min(Math.max(value, 0), 100) / 100) * BAR_CELLS * CELL_STEPS);
  const partial = steps % CELL_STEPS;
  return String.fromCharCode(CELL_STEPS).repeat(Math.floor(steps / CELL_STEPS)) +
    (partial ? String.fromCharCode(partial) : '');
}

function gauge(label, detail, metric) {
  return [row(label, detail), row(metric ? bar(metric.percent) : '', percent(metric))];
}

// One decimal while it fits, so two values always share a row.
function short(value) {
  return value < 99.95 ? value.toFixed(1) : String(Math.round(value));
}

function rate(bytesPerSecond) {
  if (bytesPerSecond < 1024) return `${Math.round(bytesPerSecond)} B/s`;
  if (bytesPerSecond < MB) return `${short(bytesPerSecond / 1024)} KB/s`;
  return `${short(bytesPerSecond / MB)} MB/s`;
}

function duration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return `${Math.floor(hours / 24)}d ${pad2(hours % 24)}:${pad2(minutes % 60)}`;
}

// Each page lists the metrics it needs and turns them into two 16-character rows.
const PAGES = {
  overview: {
    needs: ['cpu', 'memory', 'network'],
    render: ({ cpu, memory, network }) => [
      row(`CPU:${percent(cpu)}`, `MEM:${percent(memory)}`),
      row(
        `UP:${network ? short(network.up / MB) : MISSING}`,
        `DN:${network ? short(network.down / MB) : MISSING}`
      ),
    ],
  },

  cpu: {
    needs: ['cpu', 'speed'],
    render: ({ cpu, speed }) =>
      gauge('CPU', speed?.ghz ? `${speed.ghz.toFixed(2)} GHz` : '', cpu),
  },

  memory: {
    needs: ['memory'],
    render: ({ memory }) =>
      gauge('MEM', memory ? `${short(memory.used / GB)}/${Math.round(memory.total / GB)} GB` : '', memory),
  },

  network: {
    needs: ['network'],
    render: ({ network }) => [
      row('UP', network ? rate(network.up) : MISSING),
      row('DOWN', network ? rate(network.down) : MISSING),
    ],
  },

  disk: {
    needs: ['disk'],
    render: ({ disk }) =>
      gauge('DISK', disk ? `${Math.round(disk.free / GB)} GB free` : '', disk),
  },

  system: {
    needs: ['uptime', 'temperature'],
    render: ({ uptime, temperature }) => [
      row('UPTIME', uptime ? duration(uptime.seconds) : MISSING),
      row('CPU TEMP', temperature?.celsius ? `${Math.round(temperature.celsius)} C` : 'n/a'),
    ],
  },

  clock: {
    needs: [],
    render: (stats, date) => [
      center(`${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`),
      center(`${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`),
    ],
  },
};

module.exports = { PAGES, COLS, CELL_STEPS };
