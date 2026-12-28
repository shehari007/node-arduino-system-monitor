'use strict';

const { once } = require('node:events');
const five = require('johnny-five');
const { SerialPort } = require('serialport');
const { CELL_STEPS } = require('../pages');

const FIRMATA_BAUD = 57_600;
const LED_PIN = 13;
const BLINK_MS = 400;

const USB_SERIAL = /usb|acm|^com/i;
// Arduino, Arduino.org, CH340, FTDI and CP210x: the USB chips found on Unos and clones.
const ARDUINO_VENDORS = ['2341', '2a03', '1a86', '0403', '10c4'];

async function listPorts(Port = SerialPort) {
  return (await Port.list()).map((port) => port.path);
}

async function findPort(Port = SerialPort) {
  const candidates = (await Port.list()).filter((port) => USB_SERIAL.test(port.path));
  const known = candidates.find((port) => ARDUINO_VENDORS.includes(port.vendorId?.toLowerCase()));
  const port = known ?? candidates[0];
  if (!port) {
    throw new Error(
      'No Arduino found. Check the USB cable, or pass --port <path> (see --list-ports).\n' +
      'No board at hand? Try --simulate.'
    );
  }
  return port.path;
}

// Five characters with 1 to 5 columns lit, which the pages use to draw smooth bars.
function loadBarCharacters(lcd) {
  for (let columns = 1; columns <= CELL_STEPS; columns++) {
    const line = (0b11111 << (CELL_STEPS - columns)) & 0b11111;
    lcd.createChar(columns, Array(8).fill(line));
  }
}

async function connectArduino({ port, controller, address, Port = SerialPort }) {
  const path = port ?? await findPort(Port);
  const serial = new Port({ path, baudRate: FIRMATA_BAUD, autoOpen: false });

  await new Promise((resolve, reject) => {
    serial.open((error) => (error ? reject(new Error(`Could not open ${path}: ${error.message}`)) : resolve()));
  });
  console.log(`Connected to ${path}, waiting for Firmata...`);

  // Handing Johnny-Five an open port lets it run on a current serialport release.
  const board = new five.Board({ port: serial, repl: false, debug: false, sigint: false });
  try {
    await once(board, 'ready');
  } catch {
    serial.close();
    throw new Error(`No answer from the board on ${path}. Is StandardFirmata uploaded?`);
  }
  board.on('error', (error) => console.error(`Board error: ${error.message ?? error}`));

  const lcd = new five.LCD({ board, controller, ...(address && { address }) });
  const led = new five.Led({ board, pin: LED_PIN });
  loadBarCharacters(lcd);
  lcd.clear();
  lcd.backlight();
  led.off();
  console.log('Running. Press Ctrl+C to stop.');

  return {
    write(row, col, text) {
      lcd.cursor(row, col);
      // Not lcd.print(): it treats text between colons, as in 12:30:00, as a character name.
      for (const char of text) lcd.write(char.charCodeAt(0));
    },

    setAlert(on) {
      if (on) led.blink(BLINK_MS);
      else led.stop().off();
    },

    onDisconnect(listener) {
      serial.once('close', listener);
    },

    // Leave a dark, empty display behind instead of stale numbers.
    async close() {
      if (!serial.isOpen) return;
      led.stop().off();
      lcd.clear();
      lcd.backlight(0);
      await new Promise((resolve) => serial.drain(resolve));
      await new Promise((resolve) => serial.close(resolve));
    },
  };
}

module.exports = { connectArduino, findPort, listPorts };
