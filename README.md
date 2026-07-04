# AURUM · Social Casino Demo

A fictional social casino built as a portfolio piece: landscape-first PWA with a playable
slot machine, dual-currency wallet and daily rewards. Hand-coded HTML, one CSS file and
vanilla JavaScript modules. No framework, no build step, no raster art: every symbol,
icon and game tile is inline SVG.

Virtual coins only. No real money, no prizes, no purchases.

## What it does

- **Lobby** with section rail, featured-game hero, category filters and a game grid.
- **Midas Fortune**, a 3-reel single-payline slot: staggered reel stops, anticipation
  glow when two reels match, win roll-up counter, coin burst, BIG WIN overlay at 20x+.
- **Dual-currency wallet** in the sweepstakes model: Gold Coins and Sweeps Coins with
  a header toggle, separate bet ladders and per-currency payouts. SC is stored as
  integer cents so balances never drift.
- **Daily chest**: one claim per calendar day, persisted in localStorage.
- **Landscape-first**: the manifest locks landscape orientation and small portrait
  screens get a rotate prompt, the way real mobile casino floors behave.
- **PWA**: installable, offline shell via service worker (network-first for code,
  cache-first for fonts and icons).

## Run it

Any static file server works:

```
python3 -m http.server 8080
```

Open http://localhost:8080 in a browser. Rotate to landscape on mobile.

## Structure

```
index.html      app shell, both views, inline SVG sprite
css/style.css   design tokens + all styling
js/app.js       view switching, lobby wiring, PWA registration
js/wallet.js    dual-currency state, daily chest, persistence
js/slot.js      reel engine, paytable, win presentation
js/ui.js        toasts, coin particles, reduced-motion handling
build/          font and icon generators (Python, stdlib + Pillow)
```

## Design notes

Reels animate a single compositor transform per strip, so spins hold 60fps on mobile.
Outcomes are decided before the animation starts; the reels stop on the chosen indexes.
Fonts are self-hosted woff2 subsets (Cinzel for display, Manrope variable for UI,
40 KB total). Respects prefers-reduced-motion: spins resolve fast and particles are
skipped.
