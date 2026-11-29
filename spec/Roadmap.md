# Roadmap

Each phase ends with something usable at a real game table.

## Phase 0 - Foundations

- SvelteKit + TypeScript + Vite project, static adapter.
- ESLint, Prettier, `svelte-check`, Vitest, Playwright, all wired into CI (GitHub Actions).
- Cloudflare Pages deploy at `tickettoride.nilaygautam.com`, with preview deploys per pull request.
- Map data schema (Zod) and the Europe map data file (cities, routes with lengths, tickets, stations, tunnels, ferries, rules).
- Europe comes first because we own that board and can photograph it for authoring and testing.

**Done when:** an empty app deploys over HTTPS and the Europe map file validates.

## Phase 1 - Scoring engine and manual scoring

- Scoring engine: route points, trains used, longest route, ticket check.
- A manual mode: tap routes on a drawn diagram of the map (no camera) to assign colors.
- Ticket entry with fuzzy matching and suggestion chips, optional per color.
- Results screen with each color's breakdown.

**Done when:** a full Europe game, including stations, can be scored correctly by tapping, and results match hand-scored games in tests.
This is already useful on its own and acts as the fallback if the camera fails.

## Phase 2 - Map authoring tool

- `/dev/author` page: load a local board photo, set corners, click slots along each route, enter tickets.
- Export and validate map JSON, and generate the board fingerprint.
- Re-author Europe with exact slot positions from photos of our own board.

**Done when:** a new map can be authored in an evening.

## Phase 3 - Camera and board registration

- Camera permission flow, rear camera, iOS Safari and Android Chrome support.
- OpenCV.js in a Web Worker, loaded lazily.
- Fingerprint matching + RANSAC homography, quadrilateral fallback, tap-the-corners fallback.
- Live overlay of route outlines on the camera feed to show the board is locked on.

**Done when:** the overlay lines up with the real board in live video on both platforms.

## Phase 4 - Route detection, auto-capture and review

- Slot sampling, CIELAB classification, per-route voting and confidence.
- Choose the colors in play, plus optional tap-to-calibrate.
- Multi-frame voting and the stability tracker that triggers auto-capture.
- Review screen with tap-to-correct and low-confidence highlighting.
- Vision regression set (labeled photos and videos) running in CI.
- E2E tests with a fake camera stream.

**Done when:** at least 95% of routes are correct without edits on the regression set, and a full scan to final score takes under 60 seconds.

## Phase 5 - More maps

- USA next, authored from online reference photos kept out of the repo.
- Then the other best sellers, in rough order of popularity: Nordic Countries, Germany, Rails & Sails, and the Map Collection expansions.
- Map-specific rule plug-ins (globetrotter, mandala, and so on).
- Map picker: best sellers (USA, Europe) shown up front, with a "More maps" list with search below.

**Done when:** each map passes its own vision regression set and scoring tests.

## Phase 6 - Polish and PWA

- Installable PWA, full offline support.
- Recent games history in IndexedDB.
- Onboarding tips (lighting, angle, glare).
- Accessibility: color-blind friendly labels and patterns on overlays, screen reader support on results.
- Performance tuning on lower-end phones.

## Later ideas

- Small on-device ML classifier for slots if classic CV plateaus.
- Two-frame stitching for large boards.
- Score-track cross-check: players enter their score-track value, and the app flags mismatches.
- Shareable result card image.
- Shared sessions where players enter tickets privately on their own phones.

## Open questions

- Exact order of maps after USA, based on current sales data.
- Whether online photos are good enough for authoring maps we do not own, or whether we need to borrow boards.
