# Contributing

Thanks for helping out! Bug reports, ideas and pull requests are all welcome.

## Set up

You need Node.js 20 or newer. An Arduino is optional.

```bash
npm install
npm test
npm run demo
```

The tests use a fake Arduino ([test/helpers/fake-uno.js](test/helpers/fake-uno.js)) that speaks Firmata and decodes what the LCD would show, so they cover the hardware path without a board.

## Add a page

Pages live in [src/pages.js](src/pages.js). Each one lists the metrics it needs and returns two rows of exactly 16 characters. The `row` helper does the padding:

```js
load: {
  needs: ['cpu', 'uptime'],
  render: ({ cpu, uptime }) => [
    row('LOAD', percent(cpu)),
    row('UP', uptime ? duration(uptime.seconds) : MISSING),
  ],
},
```

A metric is `null` when it can't be read, so handle that case. The page then works with `--pages`, and the tests check its width.

For a new metric, add a collector to [src/metrics.js](src/metrics.js). Wrap it in `cached` if it is slow or rarely changes.

Then:

1. Add sample values for new metrics to [test/pages.test.js](test/pages.test.js) and [scripts/render-previews.js](scripts/render-previews.js).
2. Update the page count in [test/cli.test.js](test/cli.test.js).
3. Run `npm run previews` to draw its image, and add it to the README.

## Pull requests

- Keep each pull request to one change.
- Run `npm test` first.
- Say whether you tried it on real hardware, and on which board and display.
