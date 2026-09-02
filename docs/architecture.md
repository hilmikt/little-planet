# Little Planet architecture

Little Planet has one platform-independent game core and thin platform adapters.
The core owns game state and future gameplay systems. It communicates with the
outside world through small service interfaces for storage, audio, and lifecycle.

```text
                    +----------------------+
                    |   Phaser game shell   |
                    | Boot -> Preload -> Main|
                    +-----------+----------+
                                |
                    +-----------v----------+
                    |   PlatformAdapter   |
                    | storage / audio /    |
                    | lifecycle / caps    |
                    +--+---------+------+--+
                       |         |      |
                 +-----v--+ +----v--+ +-v--------+
                 | Web    | |Chrome | |YouTube   |
                 | local/ | |storage| |placeholder|
                 | memory | |       | |          |
                 +--------+ +-------+ +----------+
```

## Boundaries

- `src/core/` contains state and service contracts. It must remain free of
  `chrome.*`, Playables SDK calls, browser storage, network, and platform UI.
- `src/platforms/` contains implementations for each delivery environment.
- `src/services/platform/platform-selector.ts` is the composition root for
  choosing an adapter. The game receives the selected adapter through Phaser's
  registry; there are no global service singletons.
- `src/scenes/` contains the Phaser presentation shell. Future gameplay systems
  should be added under `src/core/systems/` and called from scenes through
  injected services.

## Targets

- `build:web` produces the normal Vite game in `dist/web`.
- `build:chrome` produces the same game plus a Manifest V3 service worker and
  manifest in `dist/chrome`. Chrome persistence is accessed only by
  `ChromeStorage`.
- `build:youtube` currently fails clearly. YouTube Playables SDK and packaging
  requirements are not assumed or emulated. Once the official environment is
  available, implement its lifecycle, storage, audio, and packaging adapter
  under `src/platforms/youtube/` without changing `src/core/`.

## State and persistence

`GameState` is versioned and serialized at the boundary. Web uses local storage
when available and falls back to memory; Chrome uses `chrome.storage.local`;
YouTube currently uses a documented in-memory placeholder. These choices are
invisible to core code.
