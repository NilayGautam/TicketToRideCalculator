# Tech

## Architecture overview

A static, installable web app (PWA).
All computer vision and scoring run in the browser on the user's phone.
There is no backend in v1.

```
Camera (getUserMedia)
  -> Frame grabber (main thread)
  -> Vision pipeline (plain TypeScript, src/lib/vision)
       1. Board detection + homography
       2. Route slot sampling
       3. Color classification + confidence
  -> Stability tracker (auto-capture when confident)
  -> Review UI (overlay + tap to correct)
  -> Scoring engine (pure TypeScript)
       routes -> points, longest route, ticket check
  -> Results screen
```

## Stack

| Concern             | Choice                                                     | Why                                                                                           |
| ------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Language            | TypeScript (strict)                                        | Type safety across map data, vision and scoring.                                              |
| UI framework        | Svelte 5 + SvelteKit (static adapter)                      | Small bundles and fast on mid-range phones.                                                   |
| Build               | Vite                                                       | Standard, fast, first-class with SvelteKit.                                                   |
| Vision              | Hand-written TypeScript (`src/lib/vision`)                 | The pipeline only needs a homography, edge profiles and Lab color math; no 8MB WASM download. |
| Optional ML (later) | ONNX Runtime Web with WebGPU / WASM                        | Only if classic CV misses accuracy targets.                                                   |
| Offline             | SvelteKit's built-in service worker (`src/service-worker`) | Works at a game table with bad Wi-Fi.                                                         |
| Storage             | `localStorage`                                             | The current game, players and color calibration; photos stay in memory only.                  |
| Fuzzy search        | Custom scorer (`src/lib/tickets/match.ts`)                 | Typo-tolerant ticket matching, see below.                                                     |
| Unit tests          | Vitest                                                     | Scoring engine and matching logic.                                                            |
| E2E tests           | Playwright with a fake camera stream                       | Feeds recorded board videos as the camera input.                                              |
| Lint / format       | ESLint + Prettier + `svelte-check`                         | Enforced in CI.                                                                               |
| Hosting             | Cloudflare Pages at `tickettoride.nilaygautam.com`         | Free static hosting with HTTPS, which camera access requires.                                 |

## Why map-aware detection instead of counting trains

Points depend on route length, not the number of trains.
A 6-train route scores 15 points, while six 1-train routes score 6 points.
So instead of a generic object detector that counts trains, the app knows each map's exact layout and asks one question per route: which color, if any, occupies it?
This turns a hard open-ended detection problem into a small, well-constrained classification problem, which classic CV handles well without training a model.

## Map data format

Each map is a JSON file validated by a schema (Zod).
It stores geometry only, never board artwork.

```ts
type MapDefinition = {
  id: string;                    // "usa"
  name: string;                  // "USA"
  board: { width: number; height: number; aspect: number }; // normalized coordinate space
  cities: { id: string; name: string; aliases: string[]; x: number; y: number }[];
  routes: {
    id: string;
    from: string;                // city id
    to: string;
    length: number;
    color: "red" | "blue" | ... | "gray"; // printed route color, informational
    kind: "normal" | "tunnel" | "ferry";
    ferryLocomotives?: number;
    doubleOf?: string;           // id of the parallel route
    slots: { x: number; y: number; angle: number }[]; // center of each train space
  }[];
  tickets: { id: string; from: string; to: string; points: number; deck?: "long" | "short" }[];
  rules: {
    routePoints: Record<number, number>; // e.g. {1:1, 2:2, 3:4, 4:7, 5:10, 6:15, 8:21}
    longestRouteBonus?: number;          // 10 on USA
    globetrotterBonus?: number;          // used on some maps instead of longest route
    stations?: { count: number; pointsPerUnused: number };
    doubleRoutesMinPlayers?: number;
  };
};
```

### Map authoring tool

Supporting many maps means map data is the main ongoing cost.
We build an authoring page (`/author`) where you load a photo of your own board, tap the corners, and click each train slot along each route.
It exports the JSON above.
The photo itself is used only locally and is never committed.
Tickets and city names are typed in once per map.

## Board detection and registration

Goal: find a homography that maps the normalized board coordinates onto the camera frame.

1. **Guided edge detection (primary).**
   The camera screen shows a board-shaped guide frame.
   Along each guide edge, the scanner reads brightness profiles perpendicular to the edge, takes the strongest step as a board-edge point, fits a line through those points with outlier trimming, and intersects neighboring lines to get the corners.
   Once found, the next frame searches near the last outline, so tracking follows small hand movements.
2. **Manual fallback.**
   The "Corners" button freezes the frame and the user taps the four board corners.

Feature fingerprint matching (ORB + RANSAC) remains a later option if guided detection proves too strict in the field.

## Route color classification

For each route slot:

1. Project the slot center through the homography and sample a small oriented patch.
2. Convert the patch to CIELAB, which separates lightness from color and handles lighting better than RGB.
3. Compare against the printed board color under the slot (empty) and the player colors in play.
4. Combine slot votes per route: a route is claimed by color X only if most of its slots agree.
   This uses the fact that all slots on a route belong to one player.

### Calibration

Lighting changes colors a lot.
Before the first scan, the app asks the scorer to choose which colors are in play (to shrink the problem) and optionally tap one train of each color.
Calibration is saved for the session.
Without it, we fall back to default color profiles adjusted with gray-world white balance taken from the board's empty gray routes.

### Confidence and auto-capture

Each route gets a confidence score (vote margin and distance to the nearest color center).
A stability tracker watches the live feed:

- The homography must be stable (low reprojection error) for about 0.5 seconds.
- At least 90% of routes have confidence above a threshold.
- Frame sharpness (variance of the Laplacian) is above a threshold.

When all hold, the app captures the frame automatically, with haptic and sound feedback.
A manual shutter button is always available too.
To reduce noise, results from the last several frames are combined, so the capture shows a stable answer rather than a single noisy frame.

### Hard cases

- **Glare:** detect very bright, low-saturation pixels and exclude them; tell the user to tilt the phone if too many slots are affected.
- **Trains slightly off their slots:** sample a patch wider than the slot and use robust statistics (median).
- **Double routes:** classified independently since they occupy different slots.
- **Similar colors (for example green trains on green routes):** the empty-slot reference makes this a "changed from printed color" check, plus the 3D shading of a train piece.
- **Low confidence routes:** highlighted in the review screen so the user checks them first.

### When to add ML

If field testing shows classic CV missing the 95% target, train a tiny per-slot classifier (a small CNN on 32x32 patches, a few hundred KB) with ONNX Runtime Web.
Training data comes from the review screen corrections the developer makes during testing.
The pipeline stays the same, only step 3 changes.

## Review screen

- Shows the captured frame with each route outlined in the detected color.
- Low-confidence routes pulse.
- Tapping a route cycles through: empty, then each player color in play.
- Running totals update live as corrections are made.

## Scoring engine

Pure, deterministic TypeScript with no DOM or vision dependencies, fully covered by unit tests.

- **Route points:** sum of `rules.routePoints[length]` for each claimed route.
- **Trains used:** sum of lengths, shown as a sanity check against each player's starting train count (45 on USA).
- **Longest route:** for each color, the longest trail (edges may not repeat, cities may) over its claimed routes.
  This is NP-hard in general but tiny in practice (a player rarely has more than 20 routes), so a DFS with backtracking is instant.
  Ties all get the bonus.
- **Tickets:** union-find per color over claimed routes; a ticket is completed if both cities are in the same component.
  Completed adds points, failed subtracts.
- **Stations (Europe):** for an optional per-player input, a station lets a player use one route of another color; we search the combinations to find the best result for that player.
- **Map variants:** globetrotter, mandala, and other bonuses are handled by `rules` flags and small plug-in scoring functions per map.

## Ticket entry: matching what people type

The request was to use a fast AI model to understand misspelled ticket names.
The better fit here is on-device fuzzy matching, because:

- The set of valid answers is small and known (about 30 to 50 tickets per map), so we are picking from a list, not interpreting open-ended text.
- It is instant, works offline, costs nothing per use, and always returns a valid ticket instead of a guess.
- A language model adds latency, needs network access and an API key, and can still pick wrong; it brings no real accuracy gain for a closed list.

How it works:

1. The user starts typing, for example `sant fe` or `dulth to el paso`.
2. The input is normalized (lowercase, accents removed, `st` and `saint` treated the same) and split on separators like `to`, `-`, or a space.
3. Each part is scored against every city name and alias using a typo-tolerant similarity (Damerau-Levenshtein plus prefix bonus, or Jaro-Winkler).
4. Tickets are ranked by the combined score of both cities, in either order.
5. The top suggestions appear as tappable chips showing the points, for example `Duluth - El Paso (10)`.
   Tapping one adds it; nothing is ever silently guessed.

Players can also browse by tapping a city on the board overlay to see the tickets that touch it.
Ticket entry is per color and optional, so some players can enter tickets while others skip it.

If testing finds the fuzzy matcher failing on real input, a small on-device embedding model can be added later as a re-ranker without changing the UI.

## Privacy and permissions

- Camera access only after the user taps "Start scanning", with a clear explanation first.
- Frames are processed in memory and dropped; only the final captured frame stays, and only on the device, for the review screen and history.
- No analytics in v1.

## Performance targets

- Vision pipeline at 10 frames per second or more on a mid-range phone from about 2022 (for example a Pixel 6a or iPhone 12).
- Processing runs at a reduced resolution (about 1280px on the long side) for live tracking, with the full-resolution frame used for the final capture.
- The vision code is a few kilobytes of TypeScript, cached by the service worker with the rest of the app.

## Testing strategy

- **Scoring engine:** exhaustive unit tests, including hand-scored real games.
- **Fuzzy matching:** a test corpus of realistic misspellings per map.
- **Vision:** a regression set of real board photos and short videos in different lighting, each with hand-labeled ground truth.
  Only photos we took ourselves (for example of our own Europe board) are committed to the repo.
  Photos found online may be used for local testing only; they live in a gitignored `test-data/local/` folder and are never committed, since we do not own their copyright.
  CI reports per-route accuracy and fails if it drops.
- **E2E:** Playwright runs Chromium with `--use-file-for-fake-video-capture` playing recorded board videos, then checks the final scores, which tests the real user flow from camera to result.
- **Device testing:** manual passes on iOS Safari and Android Chrome, which handle camera APIs differently.

## Known risks

| Risk                                     | Mitigation                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Lighting makes colors unreliable         | CIELAB, calibration, white balance from the board, multi-frame voting, review screen.              |
| iOS Safari camera quirks                 | Test early (Phase 1), use `playsinline`, request the rear camera with `facingMode: "environment"`. |
| Board is too big to fit in one frame     | Guidance overlay; later, stitching two frames with the same homography approach.                   |
| Authoring map data for many maps is slow | Authoring tool at `/author`, built before maps beyond Europe.                                      |
| Trademark or artwork issues              | Geometry-only map data, unofficial disclaimer, no logos or art in the app.                         |
