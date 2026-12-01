# Ticket to Ride Calculator

Point your phone at a finished Ticket to Ride board and get every player's final score.

Unofficial fan-made tool.
Ticket to Ride is a trademark of Days of Wonder.

It will be hosted at https://tickettoride.nilaygautam.com (not live yet).

## Specs

- [Mission](spec/Mission.md) - what we are building and why.
- [Tech](spec/Tech.md) - architecture, vision pipeline, scoring.
- [Roadmap](spec/Roadmap.md) - phased plan.

## Development

Requires Node 24.

```sh
npm install
npm run dev          # start the dev server
npm run lint         # prettier + eslint
npm run check        # svelte-check type checking
npm run test:unit    # vitest
npx playwright install chromium
npm run test:e2e     # playwright against the production build
npm run build        # static site in build/
```

## Map data

Maps live in `src/lib/maps/data/*.json` and are validated by `src/lib/maps/schema.ts` when the app loads.
A map with `"unverified": true` has not yet been checked route by route against a physical board.

### Calibrating a map to a real board

City positions in `europe.json` start as approximate geography, which is enough for the diagram but not for the camera.
Open `/author`, choose a straight-down photo of the board, tap the four corners, every city and every train space, then replace the map file with the download.
The camera scanner uses those exact positions from then on.
