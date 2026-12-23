# Little Planet

A tiny living planet to touch, water and explore. Turn it, poke things, carry
things around, and watch what comes of it. There are no timers, scores,
currencies or ways to lose. What you do changes the planet for good.

**Play it in your browser: https://hilmikt.github.io/little-planet/**

It runs in the browser, as an offline Chrome extension, and has a build prepared
for YouTube Playables.

## What there is to do

- **Interact.** Flowers open, fruit falls, clouds rain where you carry them,
  animals meet, boulders turn out to have something inside. Many things happen
  only when two others come together.
- **Discover.** A journal of 59 entries: plants, animals, sky, finds and
  moments. What you have not found yet is a silhouette with a riddle.
- **Change the planet.** Eight lasting changes, each caused by something you
  did, such as a snowy north, a frog pond, a moon of its own or northern lights.
  They bring new animals and plants, which make new discoveries possible.
- **Wishes.** Up to three optional ideas, chosen from what is on your planet
  right now. Granted ones do not come back, others can be asked for at any time,
  and now and then the planet says thank you with something to place.
- **New planets.** Each has its own coastline, colours and starting life. The
  journal comes along; changes and wishes start afresh.

The planet is saved as you play and is exactly as you left it when you return.

## Quick start

Requires Node.js 20.19+ or 22.12+ and a browser with WebGL.

```bash
npm install
npm run dev
```

Open the URL shown in the terminal (http://127.0.0.1:5173).

Ready-made builds of the web game and the Chrome extension are attached to each
[release](https://github.com/hilmikt/little-planet/releases).

## Controls

| Action          | Mouse              | Touch   | Keyboard   |
| --------------- | ------------------ | ------- | ---------- |
| Interact        | Click              | Tap     |            |
| Turn the planet | Drag ground or sky | Drag    | Arrow keys |
| Carry something | Drag it            | Drag it |            |
| Zoom            | Wheel              | Pinch   |            |
| Day and night   | Click the sun      | Tap it  |            |
| Open the book   | Book button        | Button  | J          |
| Sound           | Sound button       | Button  | M          |

The book holds the journal, the wishes, the state of the planet, and settings:
sound, volume, less movement, whether a wish stays in view, and beginning again.

## Commands

```bash
npm run typecheck     # strict TypeScript
npm run test          # Vitest
npm run lint          # ESLint
npm run format        # Prettier
npm run build         # same as build:web
npm run build:web     # dist/web
npm run build:chrome  # dist/chrome, a Manifest V3 extension
npm run build:youtube # dist/youtube, uses the Playables SDK
npm run package:web   # builds dist/web and zips it into release/ for itch.io
```

Each build is about 1.5 MB (0.4 MB compressed), most of it Phaser.

## Platforms

- **Web.** Upload `dist/web` to any static host, in any folder. To play it on
  other devices of your own, serve the finished build rather than the
  development server, bound to one address, for example a Tailscale one:
  `npx vite preview --outDir dist/web --host <address> --port 5173`.
- **GitHub Pages.** [.github/workflows/pages.yml](.github/workflows/pages.yml)
  runs typecheck, lint and tests on every push to `main`, builds `dist/web` and
  publishes it to https://hilmikt.github.io/little-planet/; nothing is
  published if a check fails. In a fork, switch Pages on once under Settings →
  Pages → Source: GitHub Actions.
- **itch.io and similar sites.** `npm run package:web` writes the ZIP they ask for.
  Page text, cover, logo and screenshots are in
  [marketing/itch](marketing/itch/README.md).
- **Chrome.** Build it, open `chrome://extensions`, switch on Developer mode,
  choose "Load unpacked" and select `dist/chrome`. It asks only for the
  `storage` permission and works offline. It is not in the Chrome Web Store.
- **YouTube Playables.** Follows the public SDK documentation, but has not been
  run inside YouTube or certified. The open points are listed in
  [docs/architecture.md](docs/architecture.md#youtube-playables).

## Where things are

```text
src/core/       the simulation, the sphere maths and the service contracts
src/view/       how the world looks and moves (Phaser)
src/scenes/     loading, and the scene that connects player, world and view
src/game/       saving and loading, which event makes which sound
src/ui/         buttons, messages and the book (DOM)
src/art/        the sprite catalogue and atlas
src/config/     palette and engine settings
src/platforms/  web, Chrome and YouTube adapters
src/services/   storage, audio and lifecycle implementations
assets/         artwork (SVG) and the font
```

[docs/architecture.md](docs/architecture.md) explains how the parts fit together
and how to add discoveries, reactions, changes, wishes and objects.

## Known limitations

- Needs WebGL; there is no fallback beyond a message.
- Tested in desktop Chrome, including phone-sized touch screens emulated there.
  Not tested on real phones, in Safari or in Firefox.
- The objects on the planet can only be reached by mouse or touch. Keyboard and
  screen reader support covers the interface and turning the planet.
- One planet at a time, and progress does not sync between devices.
- English only.

## Assets

All artwork is original SVG made for this game and all sound is synthesised at
run time. The only third-party asset is the Quicksand font, under the
[SIL Open Font License](assets/fonts/quicksand-LICENSE.txt). Nothing is loaded
from the network, except the SDK script in the YouTube build.
