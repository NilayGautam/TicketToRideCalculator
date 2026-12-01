---
version: 1
slug: "src-routes-page-svelte"
primary_target: "src/routes/+page.svelte"
related_targets: ["src/routes"]
---

# Surface: Ticket to Ride Calculator app (all screens)

Mode: Operate. Scorer at a game table, one phone, short burst at game end, often dim light.
Screens: map picker, player setup, camera scan, review (tap to correct), results with optional tickets.

## Direction contract

THESIS: The scoring app drawn as a transit network diagram: each player is a colored line, and their claimed routes literally form that line. Refuses the grouped-list utility app with colored dots and the vintage-parchment train-ticket costume.

OWN-WORLD: Off-white diagram ground #FAFAF7 with ink #1A1A1A (dark theme: ink ground, off-white lines). Player colors are the only saturated color: red, blue, green, yellow, black as thick flat lines with rounded joins. Cities are white station ticks outlined in ink. 1.5px ink keylines on containers, generous radii on buttons (pill), Overpass grotesk with tabular numerals. No gradients, no glow.

STORY: The scorer picks a map, picks colors, points the phone at the board, confirms the detected lines, and reads ranked totals; any player can add tickets and see which ones their line connects.

FIRST VIEWPORT: Results: title, then one keylined row per player ranked by total: name and letter badge, their own network drawn as a mini line diagram, total in large tabular figures right; pill primary action pinned bottom. Map picker: maps as route-line rows.

FORM: Network Diagram (Beck/Vignelli transit maps), position 1 of the ordered list, IMPECCABLE'S PICK chosen over the roll; seed:4141385a8b7a89f4. Signature move: each player's claimed network rendered as a live transit diagram, longest route traced bold; correcting a route redraws the line and reranks rows in place.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
