# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Groups playing Ticket to Ride at a table, at the end of a game.
One person, the scorer, holds one phone and scores the board for everyone.
Players who want help checking their destination tickets can optionally enter them; others skip it.

## Product Purpose

Turn a finished Ticket to Ride board into every player's final score in under a minute.
The phone camera reads which player color sits on each route of a known map, the scorer confirms or corrects, and the app computes route points, the longest route bonus, and optional ticket results.
Success means scores that match a careful hand count, with less time and no arguments.

## Positioning

Map-aware vision: the app knows each map's exact route layout and classifies every route, rather than counting loose trains.
Everything runs on the phone, offline, with no account.

## Operating Context

Used at a game table, often in dim or warm home lighting, with the board flat and players gathered around.
One phone is held over the board, then passed around or read aloud.
Usage is a short burst at the end of a game, not a daily habit.

## Capabilities and Constraints

- Map-aware only: a map must be set up as a data file before it is supported.
- Best-selling maps are shown up front, with a "More maps" list below.
- Europe is the first map (the owner's board); USA follows.
- Live camera scanning with automatic capture once confident, plus a manual shutter.
- A review screen where any route can be tapped to correct its color.
- Manual tap-to-score mode with no camera.
- Optional per-player ticket entry with typo-tolerant suggestions.
- All processing on device; no photos leave the phone.
- Specs: `spec/Mission.md`, `spec/Tech.md`, `spec/Roadmap.md`.

## Brand Commitments

- Name: Ticket to Ride Calculator.
- Unofficial fan-made tool; always carries the Days of Wonder trademark disclaimer.
- No Days of Wonder artwork, logos, or board scans in the app.

## Evidence on Hand

No user testimonials, usage data, or press exist.
Do not fabricate any.

## Product Principles

1. Trust through transparency: always show what was detected and make correction one tap away.
2. Fast over fancy: the table is waiting.
3. Forgiving input: typos and partial names still find the right ticket.
4. Private by default: nothing leaves the phone.

## Accessibility & Inclusion

Color-blind support is required: every player color is also identified by a letter or pattern wherever it appears, including the board overlay, review screen, and results.
