# LoRa range test, web app

Runs range tests with two Ebyte E80-900MBL-02 boards from an Android phone. The phone
talks to one board over USB and measures the distance to the other one with GPS. Both
boards must run the `range` program of the firmware project.

React, TypeScript and Vite. No server is needed: results stay in the browser until you
export them as CSV.

## Commands

```bash
npm install
npm run dev      # on this computer, uses Web Serial
npm run phone    # https on the local network, to try it on a phone
npm run build    # makes dist/, which any https web host can serve
npm test
npm run lint
```

`npm run phone` uses a certificate made on the spot, so Chrome warns about it: tap
Advanced, then Proceed. Working offline needs a real https host.

## Publishing

Every push to `main` is tested, built and published to GitHub Pages by
`.github/workflows/publish.yml`. In the repository, Settings → Pages → Source must be
set to GitHub Actions.

## How to use it

1. Leave one board, the base, on a power bank. Plug the other into the phone.
2. Tap **Connect board** and allow USB and location.
3. Next to the base, tap **Base is here**, then walk away, stop, and run a test.
4. **Save CSV** exports one row per ping.

## Code

| Folder | Job |
|---|---|
| `src/usb/` | USB connection: our CH340 driver for Android, Web Serial for computers |
| `src/lib/` | Everything without React: board commands, test sequence, distance, CSV |
| `src/hooks/` | Connects that logic to React |
| `src/components/` | Parts of the page |
