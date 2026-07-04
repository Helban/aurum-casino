# AURUM roadmap

Shipped in stage 1: lobby, playable Midas Fortune slot, dual GC/SC wallet, daily chest,
landscape PWA shell. This file lists what comes next, grouped by payoff.

## Stage 2 — the remaining casino screens

The screens a real social casino ships beyond the lobby, in build order:

1. **Daily Rewards wheel** — spin-to-win wheel with weighted segments, physics
   deceleration, one spin per day (replaces the plain chest button). The most
   visual single feature left; the natural hero of any screen recording.
2. **Wallet** — GC/SC balances, transaction history (bets, wins, rewards logged to
   localStorage), coin package store with a fake checkout behind a clear demo
   disclaimer. Exercises the dense, table-heavy layout casino design systems
   struggle with in landscape.
3. **Sports Picks** — odds board and a working bet slip: selections accumulate,
   parlay toggle, stake input with live payout math, slip persists. Opens the
   sportsbook half of the genre.
4. **Promotions** — offer cards with countdown timers and claim states.
5. **Profile** — level and XP progress fed by real play (bets earn XP), badges.
6. **Settings** — sound toggle, motion toggle (wired to the reduced-motion path),
   reset demo data. Small screen, disproportionate signal: it proves the design
   system covers boring pages too.
7. **Transfers** — the sweepstakes-specific flow: GC purchase vs SC redeem, UI only,
   fake, clearly labeled.

## Second playable game

One more game proves the slot was not a one-off. Cheapest strong option: a scratch
card (canvas scratch-off, touch-friendly, landscape-native). Alternative: hi-lo card
game for the Velvet Baccarat tile.

## Slot upgrades

- Turbo spin and autoplay with a stop-on-big-win guard (the guard itself is a
  responsible-gaming pattern worth showing).
- Sound: synthesized WebAudio reel ticks and win chimes, mute in Settings, off by
  default.
- Near-miss shake when the third reel breaks a pair.

## Tech and quality

- Done (2026-07-04): PageSpeed 100/100/100/100 mobile, measured with Lighthouse
  (Perf via CLI, A11y/BP/SEO via DevTools). Inlining critical CSS turned out
  unnecessary, the render-blocking stylesheet cost 0 ms; the wins were a valid
  robots.txt + sitemap.xml (SEO), aria-labels on the icon-only rail buttons and a
  contrast bump on `.cur-code` / `.rotate-legal` (A11y).
- Accessibility audit, remaining: focus trap in overlays, full keyboard run.
- Manifest screenshots + richer install experience; try screen.orientation.lock in
  fullscreen.
- Open Graph tags + a social card image so shared links preview properly.
- README: add screenshots and a short GIF of a spin ending in a win.

## Nice to have

- Per-game RTP/paytable info modal (casino UX convention).
- Lobby search + "recently played" row (needs more games first).
- Localized number formatting behind a locale switch.
