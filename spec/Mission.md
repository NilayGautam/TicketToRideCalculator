# Mission

## One-liner

Point your phone at a finished Ticket to Ride board and get every player's final score in seconds, with no manual counting.

## Problem

End-of-game scoring in Ticket to Ride is slow and error-prone.
Players recount route lengths, convert them to points, forget the longest route bonus, and argue about whether a ticket was actually completed.
The score track on the board often drifts from the true total during play.

## Who it is for

- Casual and regular Ticket to Ride groups playing at a table with one phone handy.
- One person (the "scorer") scans the board for everyone.
- Players who want help checking their destination tickets can optionally enter them.

## What the app does

1. The scorer opens the website on their phone and allows camera access.
2. The scorer picks the map being played.
   The best-selling maps (USA and Europe) are shown up front, with a "More maps" list below.
3. The app watches the live camera feed, finds the board, and detects which player color sits on each route.
4. When it is confident, it captures a still frame automatically.
5. It shows a review screen with every detected route drawn over the photo, so the scorer can tap to fix any mistake.
6. It shows each color's route points and the longest route bonus.
7. Optionally, any subset of players can enter their tickets.
   The app checks each ticket against that color's claimed routes and adds or subtracts the points.
   Players who skip ticket entry simply keep their route total.

## Principles

- **Fast over fancy.** A full scan and review should take under a minute.
- **Trust through transparency.** Always show what was detected and make corrections one tap away.
  The user should never have to wonder where a number came from.
- **Private by default.** All image processing happens on the phone.
  No photos leave the device.
- **Works anywhere.** Installable, offline-capable web app with no account or sign-up.
- **Forgiving input.** Ticket entry tolerates typos, partial city names and nicknames.
- **Many maps, one engine.** Every map is a data file run by the same detection and scoring engine.
  Detection always uses the selected map's layout, so only maps we have set up are supported.

## Success criteria

- Correctly detects at least 95% of claimed routes on a well-lit board without correction.
- Median time from opening the app to final scores is under 60 seconds.
- Ticket entry finds the intended ticket within the first 3 suggestions at least 98% of the time, even with misspellings.
- Scores always match a careful hand count once the review screen has been confirmed.

## Non-goals (for now)

- Tracking the game while it is being played, turn by turn.
- Reading ticket cards with the camera.
- Multi-device sessions, accounts, or cloud sync.
- Rules enforcement or move validation.

## Legal note

Ticket to Ride is a trademark of Days of Wonder.
This is an unofficial fan-made companion tool.
The app must not bundle copyrighted board artwork; map data stores only geometry (route positions, lengths, cities, tickets), as described in `Tech.md`.
