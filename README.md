# Little Planet

Little Planet is a small cross-platform HTML5 game being prepared for web,
Chrome Extension, and YouTube Playables distribution. This repository contains
the production foundation and its first playable interaction prototype.

## Quick start

Requires Node.js and npm.

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Drag the tiny planet horizontally, or
tap its flower, cloud, and tree to discover their reactions. Use `Reset` to
return to the initial in-memory state.

## Commands

```bash
npm run typecheck    # strict TypeScript validation
npm run test         # Vitest unit tests
npm run lint         # ESLint
npm run format       # Prettier
npm run build        # web production build
npm run build:web    # web production build in dist/web
npm run build:chrome # Manifest V3 bundle in dist/chrome
npm run build:youtube # intentional failure until official Playables details exist
```

## Architecture

The platform-independent contracts live in `src/core/`. The game core can use
`StorageService`, `AudioService`, and `LifecycleService` without knowing which
runtime is hosting it. `src/services/platform/platform-selector.ts` composes a
`WebPlatform`, `ChromePlatform`, or `YouTubePlatform` adapter and injects it into
the Phaser registry.

The Chrome adapter is prepared for offline extension operation and
`chrome.storage.local`; it is the only place that accesses the Chrome API. The
YouTube adapter intentionally contains no invented SDK calls. See
[`docs/architecture.md`](docs/architecture.md) for the boundary details.

## Current prototype

`MainScene` hosts a lightweight procedural planet view: its colorful surface,
flower, cloud, tree, glow, and particles are rendered with Phaser graphics—no
large image assets are required. The pure `InteractionSystem` dispatches the
three object interactions, while `PlanetView` is responsible only for input and
visual feedback. Prototype state stays in memory: flower growth saturates over
repeated taps, cloud rain encourages the flower, and the tree gently sways.

## Where future work belongs

- Add gameplay state and rules to `src/core/`.
- Add small gameplay systems under `src/core/systems/` and domain entities under
  `src/core/entities/` as they become necessary.
- Use `src/scenes/` for Phaser orchestration and presentation.
- Put reusable platform services under `src/services/` and runtime-specific
  implementations under `src/platforms/`.
- Put lightweight source assets under `assets/` (`sprites/`, `audio/`, `fonts/`,
  and `backgrounds/`). Large generated assets should not be committed casually.

This remains a deliberately small prototype: no progression, animals, houses,
weather simulation, inventory, backend, analytics, authentication, or external
APIs are included.
