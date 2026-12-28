<div align="center">

# Arduino System Monitor

**Live stats from your computer on a 16x2 LCD, driven by an Arduino and Node.js.**

[![CI](https://github.com/shehari007/node-arduino-system-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/shehari007/node-arduino-system-monitor/actions/workflows/ci.yml)
[![Node.js 20+](https://img.shields.io/badge/node-20%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Johnny-Five](https://img.shields.io/badge/built%20with-Johnny--Five-00979D?logo=arduino&logoColor=white)](https://github.com/rwaldron/johnny-five)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

<img src="screenshots/demo.svg" width="512" alt="A 16x2 LCD cycling through the CPU, memory, network, disk, system and clock pages">

</div>

Your computer reads its own CPU, memory, network and disk stats and sends them over USB to an Arduino Uno, which shows them on a small I2C display. There is no sketch to write: the Uno runs the stock StandardFirmata firmware and everything else is JavaScript.

No Arduino yet? [Try it in your terminal](#try-it-without-an-arduino).

## Features

- **Seven pages**: overview, CPU, memory, network, disk, system and clock. Show one or rotate through several.
- **CPU alert**: the LED on pin 13 blinks when the load goes above 85%, or a limit you choose.
- **Light updates**: only the characters that changed are sent to the display.
- **Automatic setup**: finds the Arduino's serial port and the active network adapter.
- **Simulator**: runs the whole monitor in a terminal, without hardware.

## On real hardware

![The overview page running on a 16x2 LCD](screenshots/ss1.jpg)

## What you need

- Arduino Uno R3, or another board that runs StandardFirmata
- 16x2 LCD with an I2C backpack (PCF8574T by default, [others work too](#options))
- Four jumper wires and a USB cable
- [Node.js](https://nodejs.org) 20 or newer

## Getting started

### 1. Wire the display

![Wiring diagram: GND to GND, VCC to 5V, SDA to A4, SCL to A5](screenshots/wiring.svg)

| LCD backpack | Arduino Uno |
| --- | --- |
| GND | GND |
| VCC | 5V |
| SDA | A4 |
| SCL | A5 |

The alert uses the Uno's built-in LED. For a brighter one, connect an LED and a 220 Ω resistor in series between pin 13 and GND.

### 2. Upload StandardFirmata

In the Arduino IDE, open **File > Examples > Firmata > StandardFirmata**, select your board and port, and click **Upload**. You only need to do this once.

### 3. Run the monitor

Close the Arduino IDE's Serial Monitor so the port is free, then run:

```bash
git clone https://github.com/shehari007/node-arduino-system-monitor.git
cd node-arduino-system-monitor
npm install
npm start
```

Press <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop. The display is cleared and its backlight turned off.

## Try it without an Arduino

```bash
npm run demo
```

This draws the LCD in your terminal with live data from your computer:

<img src="screenshots/simulator.png" width="620" alt="The simulator showing the memory page in a terminal">

## Pages

| | |
| --- | --- |
| **`overview`**: CPU, memory, and upload and download in MB/s<br><img src="screenshots/pages/overview.svg" alt="Overview page"> | **`cpu`**: load and clock speed<br><img src="screenshots/pages/cpu.svg" alt="CPU page"> |
| **`memory`**: used and total<br><img src="screenshots/pages/memory.svg" alt="Memory page"> | **`network`**: upload and download, with automatic units<br><img src="screenshots/pages/network.svg" alt="Network page"> |
| **`disk`**: free space on the main drive<br><img src="screenshots/pages/disk.svg" alt="Disk page"> | **`system`**: uptime and CPU temperature<br><img src="screenshots/pages/system.svg" alt="System page"> |
| **`clock`**: date and time<br><img src="screenshots/pages/clock.svg" alt="Clock page"> | |

<sub>These images are drawn from the page code with sample data.</sub>

## Options

Only `overview` is shown unless you ask for more. Put options after `--` when you use `npm start`:

```bash
npm start -- --pages all                               # rotate through every page
npm start -- --pages overview,clock --page-time 10     # two pages, 10 seconds each
npm start -- --port COM3 --controller PCF8574AT        # specific port and controller
```

| Option | Default | Description |
| --- | --- | --- |
| `--pages <list>` | `overview` | Comma-separated pages, or `all` |
| `--page-time <sec>` | `5` | Seconds each page stays on screen |
| `--interval <ms>` | `1000` | Refresh interval, 250 or more |
| `--alert <percent>` | `85` | Blink the LED above this CPU load |
| `--port <path>` | auto-detect | Serial port, such as `COM3` or `/dev/ttyACM0` |
| `--controller <name>` | `PCF8574T` | `PCF8574T`, `PCF8574`, `PCF8574AT`, `PCF8574A` or `JHD1313M1` |
| `--address <hex>` | per controller | I2C address, such as `0x3F` |
| `--list-ports` | | Print the available serial ports |
| `--simulate` | | Draw the LCD in the terminal |

## Troubleshooting

| Problem | What to try |
| --- | --- |
| `No Arduino found` | Use a USB cable that carries data, not just power. Run `npm start -- --list-ports` and pass the right one with `--port`. |
| `Could not open ...` | Another program is using the port, often the Arduino IDE's Serial Monitor. On Linux, you may need `sudo usermod -aG dialout $USER`, then log in again. |
| `No answer from the board` | Upload StandardFirmata again, and check that the port belongs to the Arduino. |
| Backlight on, but no text | Turn the contrast screw on the back of the display. |
| Still no text | Your backpack may use another address. Try `--address 0x3F`, or `--controller PCF8574AT`. |
| `CPU TEMP n/a` | The operating system does not share the temperature. This is normal on macOS, and Windows may need an administrator terminal. |

## How it works

```mermaid
flowchart LR
    A[Your computer] -->|systeminformation| B[metrics.js]
    B --> C[pages.js]
    C --> D[monitor.js]
    D -->|Firmata over USB| E[Arduino Uno]
    E -->|I2C| F[16x2 LCD]
    D -.->|simulator| G[Terminal]
```

| File | Role |
| --- | --- |
| [`index.js`](index.js) | Starts and stops everything |
| [`src/cli.js`](src/cli.js) | Command-line options |
| [`src/metrics.js`](src/metrics.js) | Reads stats from the operating system |
| [`src/pages.js`](src/pages.js) | Lays out each page as two rows of 16 characters |
| [`src/monitor.js`](src/monitor.js) | Refresh loop, page rotation and alert |
| [`src/devices/`](src/devices) | The Arduino and the terminal simulator |

## Contributing

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to run the tests without hardware and how to add a page in a few lines.

Some ideas to pick up:

- Reconnect when the Arduino is unplugged and plugged back in
- 20x4 displays
- A push button to change pages
- GPU and battery pages

## License

[MIT](LICENSE) © Muhammad Sheharyar Butt
