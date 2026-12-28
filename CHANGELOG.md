# Changelog

## 2.0.0

### Added

- Pages for CPU, memory, network, disk, system and clock, with `--pages` and `--page-time` to rotate through them
- `--simulate` to run in the terminal without an Arduino
- Options for the port, controller, I2C address, refresh interval and alert limit
- Tests that run against a fake Arduino, and CI on Linux, macOS and Windows

### Fixed

- `npm install` failed on current Node.js versions because `serialport` 9 could not be compiled. The project now uses `serialport` 13, which ships ready-made binaries.
- Digits from a longer value stayed on screen, so a speed could read wrong after dropping from 10 MB/s or more
- Text ran past the edge of the display at 100% memory or 10 MB/s and above
- The CPU value was erased and redrawn every second
- The alert LED restarted its blink on every refresh
- The monitor crashed when no network adapter was available

### Changed

- Node.js 20 or newer is required
- Only changed characters are sent to the display
- Stopping the monitor clears the display and turns off its backlight
- The Johnny-Five REPL no longer starts with the monitor

## 1.0.0

- CPU, memory and network speed on a 16x2 I2C LCD
