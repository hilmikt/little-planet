# Little Planet architecture

```text
 player ──▶ MainScene ──▶ World (tap, lift, carryTo, drop, touchGround, tick)
                │             │
                │             ▼ WorldEvents ("grew", "bonked", "rain-started"…)
                ├──▶ PlanetStage   moves and animates
                ├──▶ playCue       makes the sound
                └──▶ Hud           announces discoveries
```

`World` is plain TypeScript. It knows nothing of Phaser, sound, screens or
platforms, so all rules can be tested without a browser. Everything the player
sees or hears is a reaction to the state of the world or to its events.

## The world

- Positions are unit vectors on a sphere; distances are angles in radians.
- `terrain.ts` has one height function. The simulation uses it to decide where
  things can walk, and the planet shader draws the coastline from the same
  values, so the two cannot disagree.
- Each kind of entity has a `Behavior`: what happens when it is tapped, as time
  passes, when it is watered, and when it is picked up and dropped. Things
  affect each other only through `World`, for example `world.water(...)`.
- `LIMITS` keeps the garden from growing without end.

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
- The canvas is sized in device pixels, up to 2x.

## Saving

`save.ts` turns a world into plain data with a version number, and back. Damaged
entities are dropped one at a time; if too little is left, or the version does
not match, the player gets a new planet. The game saves every few seconds when
something has changed, and when it is paused. When the format changes, raise
`SAVE_VERSION` and convert older data in `restorePlanet`.

## Platforms

`PlatformAdapter` bundles storage, audio and lifecycle. Vite's mode picks the
adapter at build time. Nothing in `src/core` refers to a platform.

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
inside YouTube and is not certified.** Before submitting:

- **Page Visibility API.** The requirements forbid using it. Our adapter does
  not, but Phaser installs its own visibility listener, which has to be removed
  or patched out.
- **No content left.** Games must signal when the player has seen everything.
  The list of wonders says so, but whether that is sufficient is YouTube's call.
- **Unread requirements.** The accessibility, localisation, monetisation, privacy
  and trust and safety pages have not been checked against this game.
- Test with YouTube's own test suite, on real phones.
