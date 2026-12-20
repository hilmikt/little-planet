# Little Planet architecture

```text
 player ──▶ MainScene ──▶ World (tap, lift, carryTo, drop, touchGround, tick)
                │             │
                │             ▼ WorldEvents ("grew", "bonked", "rain-started"…)
                ├──▶ PlanetStage   moves and animates
                ├──▶ playCue       makes the sound
                └──▶ Hud           announces what is new, opens the book
```

`World` is plain TypeScript. It knows nothing of Phaser, sound, screens or
platforms, so all rules can be tested without a browser. Everything the player
sees or hears is a reaction to the state of the world or to its events.

## The world

- Positions are unit vectors on a sphere; distances are angles in radians.
- `terrain.ts` has one height function. The simulation uses it to decide where
  things can walk, and the planet shader draws the coastline from the same
  values, so the two cannot disagree.
- `climates.ts` decides what kind of place a planet is from its shape number:
  land colours and which plants are there at the start. `biomes.ts` says where on
  a planet it is cold; snow only falls and stays there.
- Each kind of entity has a `Behavior`: what happens when it is tapped, as time
  passes, when it is watered, and when it is picked up and dropped. Things
  affect each other only through `World`, for example `world.water(...)`.
- `LIMITS` keeps the garden from growing without end. Species that are still
  missing always find room, so a full meadow never blocks a discovery.

### How the planet develops

Four tables listen to the world's events. None of them knows about the others.

| File             | A row says                                                       |
| ---------------- | ---------------------------------------------------------------- |
| `reactions.ts`   | when these things meet, this happens                             |
| `discoveries.ts` | this event is worth an entry in the journal, once                |
| `changes.ts`     | this has been achieved, so the planet is different from now on   |
| `wishes.ts`      | this could be asked for now, and this event (or state) grants it |

```text
touch ──▶ event ──▶ reaction ──▶ more events ──▶ discovery, change, wish
                                                    │
             new animals and plants ◀───────────────┘
```

- Discoveries and changes are sets of ids: registering one twice does nothing.
- A change either counts something that exists (`needs`) or follows from an
  event, and may bring new residents (`bring`).
- A wish is a template plus a variant, such as `introduce:bunny+frog`. Variants
  are computed from the planet as it is, so nothing impossible is asked for; a
  wish that has become impossible is replaced. Granted wishes are remembered by
  key and not repeated. The three active ones come from different categories if
  there are enough to choose from.
- A test plays at random until every discovery and every change has been reached.
  It fails if something can no longer be found.

### Adding to it

- **A discovery:** a row in `discoveries.ts` and a picture in `ui/pictures.ts`
  (the compiler insists).
- **A combination:** a row in `reactions.ts`.
- **A lasting change:** a row in `changes.ts`, a picture, and whatever makes it
  visible in `src/view`.
- **A wish:** a row in `wishes.ts`.
- **A climate:** an entry in `climates.ts` and its colours in `palette.ts`.

### Adding a new kind of object

1. Describe it in `core/world/entities.ts`.
2. Write a `Behavior` and register it in `core/world/behaviors/index.ts`.
3. Put its SVG under `assets/sprites/` and give it a height in
   `art/sprites.ts`.
4. Write an `EntityView` and create it in `PlanetStage.createView`.
5. Teach `core/world/save.ts` to restore it, and place it in `new-world.ts`.

The compiler points out most of these steps once the entity type exists. A new
species of something that already exists only needs steps 1, 3 and 5.

## The view

- `PlanetCamera` projects the sphere to the screen and back. Yaw is free; pitch
  is limited so that the land is always in reach.
- The planet's surface is one shader. Everything on it is a sprite inside a
  container whose unit is one planet radius. `roundPixels` must therefore stay
  off: rounding would move parts by a whole radius.
- Movement comes from `Spring`s, which gives squash, stretch and overshoot
  without hand-made timelines.
- The canvas is sized in device pixels, up to 2x. `Sharpness` lowers that when
  frames take too long, and goes back if it makes no difference.
- `Wonders` draws what surrounds the planet: petal ring, small moon, aurora.

## The interface

`Hud` and `Book` are DOM over the canvas: crisp text, keyboard and screen reader
support for free. Colours, shapes and motion are custom properties at the top of
`hud.css`; everything on the canvas takes its colours from `palette.ts`. The book
renders a page when it is opened, from the world itself, so it cannot be out of
date. Pictures are the game's own artwork.

## Saving

`save.ts` turns a world into plain data with a version number, and back. Damaged
entities are dropped one at a time; if too little is left, or the version does
not known, the player gets a new planet. Version 3, from before planets could
develop, is converted. Preferences are stored separately and have a default for
everything that is missing or makes no sense. The game saves every few seconds when
something has changed, and when it is paused. When the format changes, raise
`SAVE_VERSION` and convert older data in `restorePlanet`.

## Platforms

`PlatformAdapter` bundles storage, audio and lifecycle. Vite's mode picks the
adapter at build time and leaves the others out. Nothing in `src/core` refers to a platform.

|         | Web                         | Chrome extension       | YouTube Playables       |
| ------- | --------------------------- | ---------------------- | ----------------------- |
| Storage | `localStorage`, else memory | `chrome.storage.local` | `ytgame.game.saveData`  |
| Pause   | page hidden                 | page hidden            | `ytgame.system.onPause` |
| Sound   | own button                  | own button             | YouTube's button        |
| Opens   | any static host, any folder | in a tab, offline      | inside YouTube          |

### YouTube Playables

Written against the
[official documentation](https://developers.google.com/youtube/gaming/playables).
Outside YouTube the build plays normally but keeps nothing. **It has not been run
inside YouTube and is not certified.**

Checked against the published requirements:

- Size: about 1.5 MB in all, limit 30 MiB. A save is a few kilobytes, limit 3 MiB.
- Order of `firstFrameReady`, `gameReady`, `loadData` and `saveData`.
- Sound follows YouTube's setting; the game shows no sound controls of its own.
- Pausing only through the SDK. Phaser listens to the Page Visibility API by
  itself, so `vite.config.ts` takes that out and fails the build if any use of it
  is left.
- No requests other than the SDK, no links, no language detection.
- The journal and the planet page say so when there is nothing left to find.

Open before submitting:

- Access to Playables, which YouTube grants on request.
- YouTube's own test suite, on real phones.
- Accessibility is best effort: objects on the planet need a pointer.
