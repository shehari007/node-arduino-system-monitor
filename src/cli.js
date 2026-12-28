'use strict';

const { parseArgs } = require('node:util');
const { PAGES } = require('./pages');

const CONTROLLERS = ['PCF8574T', 'PCF8574', 'PCF8574AT', 'PCF8574A', 'JHD1313M1'];
const PAGE_NAMES = Object.keys(PAGES);

const HELP = `Usage: node index.js [options]

Display
  --pages <list>       Comma-separated pages, or "all" (default: overview)
                       ${PAGE_NAMES.join(', ')}
  --page-time <sec>    Seconds each page stays on screen (default: 5)
  --interval <ms>      Refresh interval, 250 or more (default: 1000)
  --alert <percent>    Blink the LED above this CPU load (default: 85)

Hardware
  --port <path>        Serial port (default: auto-detect)
  --controller <name>  ${CONTROLLERS.join(', ')}
                       (default: PCF8574T)
  --address <hex>      I2C address, if not the controller's default
  --list-ports         Print the available serial ports and exit

Other
  --simulate           Draw the LCD in the terminal, no Arduino needed
  --version            Print the version and exit
  --help               Print this help and exit`;

function number(name, value, min, max) {
  const parsed = Number(value);
  if (value.trim() === '' || !(parsed >= min && parsed <= max)) {
    const range = max === Infinity ? `${min} or more` : `between ${min} and ${max}`;
    throw new Error(`--${name} must be a number, ${range} (got "${value}").`);
  }
  return parsed;
}

function pageList(value) {
  if (value === 'all') return PAGE_NAMES;

  const names = value.split(',').map((name) => name.trim()).filter(Boolean);
  const unknown = names.filter((name) => !PAGE_NAMES.includes(name));
  if (unknown.length || !names.length) {
    throw new Error(`Unknown page "${unknown[0] ?? value}". Available: ${PAGE_NAMES.join(', ')}, all.`);
  }
  return names;
}

function parseConfig(args) {
  const { values } = parseArgs({
    args,
    options: {
      pages: { type: 'string', default: 'overview' },
      'page-time': { type: 'string', default: '5' },
      interval: { type: 'string', default: '1000' },
      alert: { type: 'string', default: '85' },
      port: { type: 'string' },
      controller: { type: 'string', default: 'PCF8574T' },
      address: { type: 'string' },
      'list-ports': { type: 'boolean', default: false },
      simulate: { type: 'boolean', default: false },
      version: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  const controller = values.controller.toUpperCase();
  if (!CONTROLLERS.includes(controller)) {
    throw new Error(`Unknown controller "${values.controller}". Available: ${CONTROLLERS.join(', ')}.`);
  }

  return {
    pages: pageList(values.pages),
    pageTime: number('page-time', values['page-time'], 1, Infinity) * 1000,
    interval: number('interval', values.interval, 250, Infinity),
    alert: number('alert', values.alert, 0, 100),
    port: values.port,
    controller,
    address: values.address === undefined ? undefined : number('address', values.address, 0x03, 0x77),
    listPorts: values['list-ports'],
    simulate: values.simulate,
    version: values.version,
    help: values.help,
  };
}

module.exports = { parseConfig, HELP };
