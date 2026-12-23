# Little Planet on itch.io

Everything needed for the itch.io page. The screenshots are taken from the web
build itself. The cover and icon are the same scene without the interface; the
title on the cover is set in the game's own font.

| File                   | Use on itch.io         | Size                                                    |
| ---------------------- | ---------------------- | ------------------------------------------------------- |
| `cover.png`            | Cover image            | 1260x1000 (the 630x500 shape itch.io asks for, doubled) |
| `logo.png`, `logo.svg` | Banner, in Edit theme  | transparent                                             |
| `icon.png`             | Social icon, if wanted | 512x512                                                 |
| `screenshots/`         | Screenshots, in order  | 1920x1080, phone 1170x2532                              |

The planets in the pictures were grown by an automatic player using the normal
rules of the game, the same way as in `tests/progress.test.ts`.

## The game file

Run `npm run package:web`. It writes `release/little-planet-web-<version>.zip`
with `index.html` at the top level and relative paths: 8 files, about 0.4 MB.

## Settings on the upload page

- Title: **Little Planet**. Project URL: `little-planet`
- Kind of project: **HTML**
- Upload the ZIP and tick **This file will be played in the browser**
- Embed options: **Embed in page**, viewport **1280 x 720**, tick **Mobile
  friendly** (orientation: Default), tick **Fullscreen button**, leave **Click to
  launch** on
- Classification: Games. Genre: **Simulation**. Release status: **Released**
- Pricing: **$0 or donate**. Suggested donation: $2 is a modest default
- Tags: cozy, relaxing, exploration, cute, singleplayer, space, animals, nature,
  casual, mobile
- Languages: English. Inputs: Mouse, Touchscreen, Keyboard (partly: the keyboard
  turns the planet and opens the book). Average session: a few minutes
- AI generation disclosure: itch.io asks whether generative AI was used. The Git
  history shows an AI assistant (Claude) as co-author of code and artwork files.
  Answer the question to match how the game was made
- Edit theme: background `#1b1b4b`, text `#fffaf3`, links and buttons `#ffdcc8`,
  banner `logo.png`

## Short description (tagline)

A tiny living planet to touch, water and explore.

## Description

Little Planet is a tiny living world to turn, touch, water and explore. Poke
things, carry things around, and watch what comes of it. There are no timers, no
scores and no way to lose.

**Touch everything.** Flowers open, fruit falls, clouds rain where you carry
them, and boulders turn out to have something inside. Many things happen only
when two others come together.

**Fill the journal.** 59 entries: plants, animals, sky, finds and moments. What
you have not found yet is a silhouette with a riddle.

**Change the planet for good.** Eight lasting changes, each caused by something
you did: a snowy north, a frog pond, a moon of its own, northern lights. They
bring new animals and plants, which make new discoveries possible.

**Make a wish come true, or don't.** Up to three optional ideas, chosen from what
is on your planet right now.

**Visit new planets.** Each has its own coastline, colours and starting life. The
journal comes along.

Your planet is saved in your browser as you play and is exactly as you left it
when you return. No ads, no purchases.

**Controls:** click or tap to interact, drag the ground or sky to turn the
planet, drag things to carry them, scroll or pinch to zoom. Click the sun for
night. Keyboard: arrow keys to turn, `J` for the book, `M` for sound.

Needs a browser with WebGL. English only.
