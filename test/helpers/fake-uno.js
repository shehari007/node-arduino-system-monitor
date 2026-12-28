'use strict';

const { SerialPortMock } = require('serialport');

const START_SYSEX = 0xf0;
const END_SYSEX = 0xf7;
const REPORT_VERSION = 0xf9;
const QUERY_FIRMWARE = 0x79;
const CAPABILITY_QUERY = 0x6b;
const ANALOG_MAPPING_QUERY = 0x69;
const I2C_REQUEST = 0x76;

// Mode and resolution pairs per pin, as an Uno reports them.
const DIGITAL = [0, 1, 1, 1];
const PWM = [3, 8];
const PWM_PINS = [3, 5, 6, 9, 10, 11];

// A 16x2 HD44780 behind a PCF8574 backpack, decoded from the bytes sent over I2C.
class FakeLcd {
  constructor() {
    this.ddram = Array(0x80).fill(' ');
    this.cgram = Array(64).fill(0);
    this.address = 0;
    this.target = 'ddram';
    this.fourBit = false;
    this.high = null;
    this.last = 0;
    this.backlight = false;
    this.characters = 0;
  }

  receive(byte) {
    const enableFell = (this.last & 0x04) && !(byte & 0x04);
    if (enableFell) this.nibble(this.last >> 4, this.last & 0x01);
    this.backlight = Boolean(byte & 0x08);
    this.last = byte;
  }

  nibble(value, isData) {
    if (!this.fourBit) {
      this.fourBit = value === 0x2;
      return;
    }
    if (this.high === null) {
      this.high = value;
      return;
    }
    const byte = (this.high << 4) | value;
    this.high = null;
    if (isData) this.data(byte);
    else this.command(byte);
  }

  data(byte) {
    if (this.target === 'cgram') {
      this.cgram[this.address++ & 63] = byte;
    } else {
      this.ddram[this.address++ & 127] = String.fromCharCode(byte);
      this.characters++;
    }
  }

  command(byte) {
    if (byte & 0x80) {
      this.target = 'ddram';
      this.address = byte & 0x7f;
    } else if (byte & 0x40) {
      this.target = 'cgram';
      this.address = byte & 0x3f;
    } else if (byte === 0x01) {
      this.target = 'ddram';
      this.address = 0;
      this.ddram.fill(' ');
    }
  }

  get rows() {
    return [0x00, 0x40].map((start) => this.ddram.slice(start, start + 16).join(''));
  }
}

// An Uno running StandardFirmata: answers the handshake, drives pin 13 and the LCD.
class FakeUno {
  constructor(send) {
    this.send = (bytes) => send(Buffer.from(bytes));
    this.lcd = new FakeLcd();
    this.lcdAddress = null;
    this.led = false;
    this.ledChanges = 0;
    this.bytesReceived = 0;
    this.buffer = [];
  }

  boot() {
    this.send([REPORT_VERSION, 2, 5]);
    this.send([START_SYSEX, QUERY_FIRMWARE, 2, 5, 0x55, 0, END_SYSEX]);
  }

  receive(chunk) {
    this.bytesReceived += chunk.length;
    for (const byte of chunk) {
      this.buffer.push(byte);
      const first = this.buffer[0];
      if (first === START_SYSEX) {
        if (byte !== END_SYSEX) continue;
        this.sysex(this.buffer.slice(1, -1));
      } else if (first === REPORT_VERSION) {
        this.boot();
      } else if (this.buffer.length < 3) {
        continue;
      } else if (first === 0x91) {
        this.setLed(Boolean(this.buffer[1] & 0x20));
      }
      this.buffer = [];
    }
  }

  setLed(on) {
    if (on !== this.led) this.ledChanges++;
    this.led = on;
  }

  sysex([command, ...data]) {
    if (command === CAPABILITY_QUERY) {
      const pins = Array.from({ length: 20 }, (_, pin) =>
        [...DIGITAL, ...(PWM_PINS.includes(pin) ? PWM : []), 0x7f]);
      this.send([START_SYSEX, 0x6c, ...pins.flat(), END_SYSEX]);
    } else if (command === ANALOG_MAPPING_QUERY) {
      this.send([START_SYSEX, 0x6a, ...Array(14).fill(0x7f), 0, 1, 2, 3, 4, 5, END_SYSEX]);
    } else if (command === I2C_REQUEST) {
      this.lcdAddress = data[0];
      for (let i = 2; i < data.length; i += 2) this.lcd.receive(data[i] | (data[i + 1] << 7));
    }
  }
}

// A SerialPort class whose ports are wired to a fake Uno instead of a USB device.
function createFakePort(path = '/dev/ttyACM0') {
  const wired = { uno: null, port: null };
  SerialPortMock.binding.reset();
  SerialPortMock.binding.createPort(path, { vendorId: '2341' });

  class Port extends SerialPortMock {
    open(callback) {
      super.open((error) => {
        if (!error) {
          const binding = this.port;
          wired.port = this;
          wired.uno = new FakeUno((bytes) => binding.emitData(bytes));
          binding.write = async (chunk) => wired.uno.receive(chunk);
          setImmediate(() => wired.uno.boot());
        }
        callback?.(error);
      });
    }
  }

  return { Port, wired };
}

module.exports = { FakeUno, createFakePort };
