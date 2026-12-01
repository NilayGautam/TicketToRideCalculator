---
name: Ticket to Ride Calculator
description: End-of-game scoring drawn as a transit network diagram, one colored line per player.
colors:
  diagram-ground: '#fafaf7'
  ground-tint: '#f0efe9'
  ink: '#1a1a1a'
  ink-secondary: '#56554f'
  hairline: 'rgb(26 26 26 / 0.14)'
  network-track: 'rgb(26 26 26 / 0.16)'
  check-magenta: '#9b1fa0'
  check-magenta-soft: 'rgb(155 31 160 / 0.1)'
  danger: '#b3261e'
  ok: '#2e7d4f'
  line-red: '#d33a2c'
  line-yellow: '#efb82a'
  line-green: '#2e8b4e'
  line-blue: '#2563c9'
  line-black: '#1a1a1a'
typography:
  display:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '2.75rem'
    fontWeight: 800
    lineHeight: 1
    letterSpacing: '-0.03em'
    fontFeature: 'tnum'
  headline:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '2.125rem'
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: '-0.02em'
  title:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 700
    lineHeight: 1.2
  body-large:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '1.0625rem'
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: 'tnum'
  label:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '0.9375rem'
    fontWeight: 700
    lineHeight: 1.45
  caption:
    fontFamily: 'Overpass, system-ui, sans-serif'
    fontSize: '0.8125rem'
    fontWeight: 400
    lineHeight: 1.45
rounded:
  card: '12px'
  pill: '999px'
spacing:
  xs: '0.5rem'
  sm: '0.75rem'
  md: '1.25rem'
  lg: '1.5rem'
  xl: '2.5rem'
components:
  button-primary:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.diagram-ground}'
    typography: '{typography.body-large}'
    rounded: '{rounded.pill}'
    padding: '0 1.5rem'
    height: '3.25rem'
  button-primary-hover:
    backgroundColor: 'color-mix(in srgb, #1a1a1a 86%, #fafaf7)'
  button-secondary:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    typography: '{typography.body-large}'
    rounded: '{rounded.pill}'
    padding: '0 1.5rem'
    height: '3.25rem'
  button-secondary-hover:
    backgroundColor: '{colors.ground-tint}'
  button-quiet:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    rounded: '{rounded.pill}'
    padding: '0 0.75rem'
    height: '2.75rem'
  row-card:
    backgroundColor: '{colors.diagram-ground}'
    textColor: '{colors.ink}'
    rounded: '{rounded.card}'
    padding: '0 1rem 0 1.25rem'
    height: '4.25rem'
  row-card-selected:
    backgroundColor: '{colors.ground-tint}'
  input-field:
    backgroundColor: 'transparent'
    textColor: '{colors.ink}'
    typography: '{typography.body-large}'
    rounded: '{rounded.pill}'
    padding: '0 1rem'
    height: '3.25rem'
  chip:
    backgroundColor: '{colors.diagram-ground}'
    textColor: '{colors.ink}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '0 0.5rem 0 1rem'
    height: '2.75rem'
  segmented-option-active:
    backgroundColor: '{colors.ink}'
    textColor: '{colors.diagram-ground}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '0 1rem'
    height: '2.25rem'
  check-pill:
    backgroundColor: '{colors.check-magenta-soft}'
    textColor: '{colors.check-magenta}'
    rounded: '{rounded.pill}'
    padding: '0.375rem 0.75rem'
    height: '2.25rem'
  player-badge:
    backgroundColor: '{colors.line-red}'
    textColor: '#ffffff'
    size: '2rem'
---

# Design System: Ticket to Ride Calculator

## Overview

**Creative North Star: "The Line Diagram"**

Every screen is a page from a transit map.
An off-white diagram ground carries ink type and ink keylines, and the only saturated color anywhere is a player's line: red, yellow, green, blue or black, drawn thick and flat with round caps.
Cities are hollow station circles outlined in ink, and a player's claimed routes are literally drawn as their line, so the score and the network read as one object.

The system is calm, dense and tabular, built for one phone at a game table in dim light.
Containers are drawn, not lifted: a 1.5px ink keyline around a 12px-cornered card, never a shadow or a fill.
Actions are pills, numbers are tabular, and a single reserved magenta means "check this route" and nothing else.
The whole world inverts cleanly to an ink ground with off-white lines in dark mode.

**Key Characteristics:**

- Off-white diagram ground with ink keylines; flat, no gradients, no glow.
- Player colors are the only saturated hues and appear as lines, badges and nothing decorative.
- Overpass grotesk throughout with tabular numerals on by default.
- Pills for every action and input; 12px cards for every row.
- One reserved attention color (magenta) for routes that need a human check.
- Light and dark themes are both first-class, switched by `prefers-color-scheme`.

## Colors

A near-monochrome ink-on-paper diagram, with saturated color owned entirely by the five player lines and one reserved attention magenta.

### Primary

- **Diagram Ink** (ink): text, keylines, station outlines, the filled primary button, the active segment, selection highlight and focus outline.
  It is the system's only "brand" color; there is no separate accent.

### Secondary

- **Check Magenta** (check-magenta): reserved for routes the scanner is unsure about.
  It appears as the soft halo under a doubtful route on the diagram, the "N routes need a look" pill (on check-magenta-soft) and its pip, and the keyboard-focus stroke on a route hit target.

### Tertiary

- **Player Lines** (line-red, line-yellow, line-green, line-blue, line-black): the five Ticket to Ride player colors.
  They color player lines on the network diagram and mini line diagrams, the player letter badges, and the home mark.
  Line Black equals ink in light mode and deepens to #0a0a0a in dark mode so it still reads as a line.

### Neutral

- **Diagram Ground** (diagram-ground): page background, card background, station fill, text on primary buttons.
- **Ground Tint** (ground-tint): hover fill on buttons and rows, the selected state of setup rows and picker choices.
- **Ink Secondary** (ink-secondary): metadata, top bar text, rank numbers, city labels, placeholders, legal copy.
- **Hairline** (hairline): unselected row borders, the dock's top border, dividers inside an expanded card.
- **Network Track** (network-track): unclaimed routes on the diagram, drawn as dashed segments, one dash per train car.
- **Danger** (danger) and **OK** (ok): incomplete and completed destination tickets, and the results warning box (danger keyline and text, no fill).

### Named Rules

**The Reserved Magenta Rule.** Check Magenta means "a person should look at this route" and is used for nothing else: not for links, not for emphasis, not for brand.

**The Lines Own Color Rule.** Saturated color appears only as a player's identity: a line, a badge, a mark built from lines.
Every other surface, border and control is ink, ground or tint.

**The Casing Rule.** Player lines and badges sit on a casing of the ground color (light mode) or off-white (dark mode) so adjacent lines and badges separate without outlines in color.

## Typography

**Display Font:** Overpass (with system-ui, sans-serif), self-hosted variable font, weights 100-900
**Body Font:** Overpass
**Label/Mono Font:** Overpass with tabular numerals (set globally via `font-variant-numeric: tabular-nums`)

**Character:** A single transit-signage grotesk carries everything, from the 2.75rem score totals to 11px end-of-line city labels.
Hierarchy comes from weight (800 for headlines and totals, 700 for names and actions) and size, never from a second family.

### Hierarchy

- **Display** (800, 2.75rem, line-height 1, -0.03em): player totals on the results screen, right-aligned in each row.
- **Headline** (800, 2.125rem, line-height 1.1, -0.02em, balanced wrap): the one h1 per screen; drops to 1.5rem on landscape phones.
- **Title** (700, 1.25rem, line-height 1.2): section h2, map names, player names (800 in results rows), the home lede in regular weight.
- **Body Large** (400 to 700, 1.0625rem): buttons, input text, screen hints and subtitles.
- **Body** (400, 1rem, line-height 1.45): default running text.
- **Label** (700, 0.9375rem): chips, segmented control, top bar, metadata lines in regular weight.
- **Caption** (400 to 700, 0.8125rem): legal text, the Leader tag, chip point counts.

### Named Rules

**The Tabular Rule.** Numerals are tabular everywhere so totals and breakdown columns align without per-component fixes.

**The Drawn Separator Rule.** Inline separators between metadata items are drawn 0.25em dots in current color, never the font's middle-dot glyph, because Overpass's middle dot sits unevenly.

## Layout

Single column, phone first.
Every screen is a centered column at most 40rem wide (the review board widens to 64rem) with 1.25rem side padding.
A top bar of at least 2.75rem holds a quiet back button on the left and the context (map, player count) on the right in secondary ink.
The screen's single primary action lives in a dock pinned to the bottom edge: ground-colored, a 1.5px hairline above it, content capped at 37.5rem, and padded for the device safe area.
Screens reserve 7rem of bottom padding so content scrolls clear of the dock.
On landscape phones (max-height 520px) the dock joins the page flow and the headline shrinks.

Rhythm is built from a short scale: 0.5rem inside tight groups, 0.625 to 0.75rem between stacked rows, 1.25rem screen padding and section spacing, 1.5rem under the top bar and between detail groups, 2.5rem between home page sections.
Touch targets are at least 2.75rem; rows are 4.25rem (3.5rem in compact lists).

## Elevation & Depth

The system is flat.
Depth is conveyed by keylines, the ground tint and the pinned dock's hairline, not by shadows.
The one exception is the route color picker on the review screen, a transient sheet that floats above the board and dock and carries a single soft drop shadow while it is open.

### Shadow Vocabulary

- **Floating sheet** (`box-shadow: 0 10px 30px -12px rgb(0 0 0 / 0.35)`): only for a transient sheet that floats over live content, like the route picker.

### Named Rules

**The Drawn-Not-Lifted Rule.** Resting containers get a 1.5px keyline, never a shadow.
A shadow is reserved for a temporary sheet hovering over other content.

## Shapes

Two radii and one stroke define the form language.
Cards and rows use gently rounded 12px corners; every action, input, chip, tag and segmented control is a full pill (999px).
The keyline is 1.5px solid ink for active containers and 1.5px hairline for inactive ones; unavailable items use a dashed ink-secondary keyline.
Player badges are rounded squares whose corner is 22% of their size (1.375rem, 2rem or 2.75rem).
Diagram strokes use round caps and joins throughout, except unclaimed track, which is butt-capped dashes.
Focus is a 2.5px ink outline offset 3px with a 6px radius.

## Components

### Buttons

Pill buttons with a keyline: confident, tactile, quiet until pressed.

- **Shape:** full pill, 3.25rem tall, 1.5rem horizontal padding, 1.5px ink keyline, 700 weight.
- **Primary:** filled ink with ground text; one per screen, in the dock.
- **Secondary:** transparent with an ink keyline, paired beside a primary in the dock.
- **Quiet:** no visible border, 2.75rem tall, used for back and toolbar actions; optically flush with the column edge.
- **Hover / Active:** hover fills with ground tint (primary lightens 14% toward ground); press scales to 0.97 over 160ms on the out-expo curve.
- **Disabled:** 40% opacity, no press motion.

### Chips

- **Style:** ground-filled pill with a 1.5px ink keyline, 700 label text, 2.75rem tall; suggestion chips carry a small ink-filled pill with the point count.
- **Tag variant:** the Leader tag is a small caption-size outlined pill beside the player name.
- **Check pill:** Check Magenta text on its soft tint with a filled magenta pip; it is the only tinted pill.

### Cards / Containers

- **Corner Style:** 12px.
- **Background:** ground; selected rows take ground tint.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1.5px ink keyline; unselected setup rows use the hairline and dim their badge to 35% opacity.
- **Internal Padding:** about 1rem to 1.25rem; expanded detail is separated by a hairline and fades in 6px over 220ms.

### Inputs / Fields

- **Style:** pill with a 1.5px ink keyline, 3.25rem tall, leading icon in secondary ink, transparent fill.
- **Focus:** the whole field takes the 2.5px ink focus outline (offset 2px) via focus-within.
- **Error / Disabled:** ticket state is shown in the list below the field (danger cross or ok check), not on the field itself.

### Navigation

- **Top bar:** quiet back pill with a chevron and the previous step's name, context on the right in secondary ink at label size.
- **Segmented control:** outlined pill track with 3px inset; the active option fills with ink.
- **Dock:** fixed bottom action area described in Layout.

### Player Badge

A rounded-square tile in the player color with the player's letter in 800 weight white (dark ink on yellow), ringed by a 1.5px casing.
An unassigned badge is transparent with an inset secondary-ink keyline and a dash.

### Network Diagram (signature)

The board drawn as a transit map.
Unclaimed routes are dashed network-track segments, one dash per train car.
Claimed routes are flat player-colored lines on a ground casing, thickened when emphasized (longest route).
Stations are ground-filled circles with an ink outline; city labels are 600 weight secondary ink with a ground halo.
Doubtful routes get a wide translucent magenta halo; the selected route gets a wide translucent ink halo.
Line widths animate over 200ms when a correction redraws the network.

### Player Line (signature)

Each results row draws that player's network as a mini line diagram: a 7px trunk in the player color for the longest path, 5px branches at 55% opacity, hollow ink station stops (filled when a ticket ends there), and end-city labels at 11px in secondary ink.

## Do's and Don'ts

### Do:

- **Do** use the 1.5px ink keyline and 12px radius for every row and card.
- **Do** make every action, input, chip and toggle a full pill.
- **Do** keep saturated color to the five player lines and badges, each on a ground casing.
- **Do** keep Check Magenta exclusively for routes that need human review.
- **Do** put the screen's single primary action in the bottom dock, ink-filled.
- **Do** set numbers in Overpass 800 with tabular figures; totals at display size.
- **Do** define every color as a token and its dark-mode counterpart together.
- **Do** honor reduced motion: transitions and animations collapse to near zero.

### Don't:

- **Don't** use gradients or glows on any surface or line.
- **Don't** lift resting containers with shadows; only a transient floating sheet gets one.
- **Don't** use player colors for decoration, emphasis or status; they mean a player.
- **Don't** use Check Magenta for links, branding or general highlights.
- **Don't** add a second typeface; hierarchy comes from Overpass weight and size.
- **Don't** use the font's middle-dot glyph as a separator; use the drawn dot.
- **Don't** use parchment textures, ticket-stub ornament or Days of Wonder artwork.
