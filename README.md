# LoRa range test, web app

Runs range tests with two Ebyte E80-900MBL-02 boards from an Android phone. The phone
talks to one board ("my board") over USB and measures the distance to the other one (the
"remote board") with GPS. Both
boards must run the `range` program of the firmware project.

React, TypeScript and Vite. No server is needed: results stay in the browser until you
export them as CSV.

The map is [MapLibre](https://maplibre.org) with free [OpenFreeMap](https://openfreemap.org)
data, no key needed. Parts of the map you have looked at stay available without internet.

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

1. Leave the remote board on a power bank. Plug the other one into the phone.
2. Tap **Connect board** and allow USB and location.
3. Next to the remote board, tap **Menu → Positions → It is here**, or **Choose on map**.
   Then walk away, stop, and tap **Start test**. Both pins can be dragged on the map. If you
   move **Me** by hand, it stops following GPS until you tap **Use GPS** or the crosshair.
4. Every stop becomes a point on the map: green for 90% or more answered, orange for
   fewer, red for none. Tap it for details or to delete tests. **Results** compares settings
   on one chart, or shows RSSI, SNR, delay and answered pings of each setting.
   **Menu → Settings** is where you change the radio settings and the theme. Another
   frequency than 869.525 or 2450 MHz, and the FLRC mode (faster than LoRa, shorter range, no
   SNR), need the newest firmware on both boards.
5. **Results → Save CSV** exports one row per ping.

## Code

| Folder | Job |
|---|---|
| `src/usb/` | USB connection: our CH340 driver for Android, Web Serial for computers |
| `src/lib/` | Everything without React: board commands, test sequence, distance, CSV |
| `src/hooks/` | Connects that logic to React |
| `src/components/` | Parts of the page |
