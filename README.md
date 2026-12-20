# Little Planet

A tiny living planet to touch, water and explore. Turn it, poke things, carry
things, and see what happens. There are no timers, scores or ways to lose; only
eighteen small wonders to come across.

It runs in the browser, as an offline Chrome extension, and has a build prepared
for YouTube Playables.

## Quick start

Requires Node.js 20.19+ or 22.12+ and a browser with WebGL.

```bash
npm install
npm run dev
```

Open the URL shown in the terminal (http://127.0.0.1:5173).

## Controls

| Action          | Mouse              | Touch   | Keyboard   |
| --------------- | ------------------ | ------- | ---------- |
| Interact        | Click              | Tap     |            |
| Turn the planet | Drag ground or sky | Drag    | Arrow keys |
| Carry something | Drag it            | Drag it |            |
| Zoom            | Wheel              | Pinch   |            |
| Day and night   | Click the sun      | Tap it  |            |
| Sound           | Button, top right  | Button  | M          |

Clouds, creatures and fallen fruit can be carried. The star button opens the
list of wonders, which is also where a new planet can be started.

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
```

To try the extension, build it, open `chrome://extensions`, switch on Developer
mode, choose "Load unpacked" and select `dist/chrome`.

The YouTube build follows the public SDK documentation but has not been run
inside YouTube or certified. The open points are listed in
[docs/architecture.md](docs/architecture.md#youtube-playables).

## Where things are

```text
src/core/       the simulation, the sphere maths and the service contracts
src/view/       how the world looks and moves (Phaser)
src/scenes/     loading, and the scene that connects player, world and view
src/game/       saving and loading, which event makes which sound
src/ui/         title, buttons, messages and the list of wonders (DOM)
src/art/        the sprite catalogue and atlas
src/config/     palette and engine settings
src/platforms/  web, Chrome and YouTube adapters
src/services/   storage, audio and lifecycle implementations
assets/         artwork (SVG) and the font
```

[docs/architecture.md](docs/architecture.md) explains how the parts fit together
and how to add a new kind of object.

## Assets

All artwork is original SVG made for this game and all sound is synthesised at
run time. The only third-party asset is the Quicksand font, under the
[SIL Open Font License](assets/fonts/quicksand-LICENSE.txt). Nothing is loaded
from the network, except the SDK script in the YouTube build.
