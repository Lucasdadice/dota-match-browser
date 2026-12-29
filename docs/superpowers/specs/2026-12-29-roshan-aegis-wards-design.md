# Roshan, Aegis and wards on the live map

Two repos: `Lucasdadice/dota-parser` (the parser, Cloud Run) and `Lucasdadice/dota-match-browser`
(this app). The parser part ships and is deployed first; the map part reads what it sends.

## Intent

Watching a match on the live map should look like the game's own minimap. Four things are
missing today:

1. **Roshan** as an icon in the pit he is in.
2. **His respawn timer** after he dies, the way players see it in game: a window, not the exact
   moment.
3. **The Aegis countdown** after it is picked up.
4. **Wards** on the map while they stand.

The person watches with live positions on. The heatmap view (OpenDota `lane_pos`, shown before
live positions are turned on) is not used, and goes.

## Goals

- All four come from the parser, on the slider's own seconds: no OpenDota timing offset.
- Roshan's icon sits in the pit he is really in (the parser sees the Roshan unit, so forced
  nights from Night Stalker, Phoenix or Luna are right too).
- The respawn window follows the match's patch:
  - before 7.42: 8:00–11:00 after every death;
  - 7.42 and later (`match.patch >= 61`): the base drops a minute per death, down to 5:00, and the
    window is base to base + 3:00. 1st death 8–11, 2nd 7–10, 3rd 6–9, 4th and later 5–8.
  - a match with no `patch` gets the newest rule, as `mapImageForPatch` does (my call).
- Turbo (`game_mode` 23) is not supported: its timers differ and the person doesn't care about it.
  A Turbo match shows Roshan's icon, alive or dead, and wards, but no respawn window and no
  Aegis countdown, so nothing on screen is wrong (my call, from "i dont care about turbo").
- The Aegis countdown shows the holder's hero and the time left from 5:00, and ends when the
  Aegis is gone (used on death, expired, or taken back).
- Wards show as in game: observer yellow, sentry blue, with a ring in the team's colour, and
  their vision range as a faint circle only on hover.
- The heatmap is removed. The **Live positions** button stays; until it is pressed the map shows
  the bare map picture and a short prompt to turn it on.

## Non-goals

- The exact respawn moment on screen (the parser will know it; the map shows only the window).
- Who dewarded a ward, ward stats, ward placement history.
- Tormentors, runes, couriers, smoke.
- Turbo's respawn and Aegis timers.
- Showing any of this without live positions.

## Anti-goals

- Roshan drawn in the wrong pit while the parser knows where he is.
- An Aegis countdown that runs on after the Aegis is gone.
- A busy map: vision circles for every ward at once.

## Constraints

- Parser output keeps its shapes: coordinates in 0–255 cells, seconds after the horn, new fields
  optional ("missing in older parses"), and every field cut into segments for `?stream=1`
  (`src/segments.js` there, `joinSegment` in `src/utils/positionsStream.ts` here).
- Cached parses written before this change lack the new fields. `isOutdated` in the parser's
  `src/cache.js` re-parses them on the next view, as it did for camps. A cached match whose
  replay Valve has deleted (about 2 weeks) keeps its old entry, so the map must cope with the
  fields being missing: it draws no Roshan, Aegis or wards then.
- UI in the existing style of `MatchMap.tsx` (SVG and absolutely placed divs, sizes scaled from
  `BASE_SIZE`).

## Approaches

1. **All from the parser** (chosen). One timeline, the real Roshan unit, the real Aegis item, and
   wards that don't depend on OpenDota having parsed the match. Costs: live-only (fine, the
   heatmap goes), a second repo, and old cached parses re-parsing.
2. **All from OpenDota in the browser** (first proposal). No parser change and it would work on
   the heatmap, but it needs the ~8 s offset, guesses Roshan's pit from the day/night clock
   (wrong during forced nights), and guesses Aegis loss from death logs. Rejected by the person:
   "we should be doing everything of this in the parser".
3. **Mixed**: Roshan and Aegis from the parser, wards from OpenDota, so wards would show on the
   heatmap. Moot once the heatmap goes.

## Decided

- Respawn: the in-game window, with the 7.42 shortening, chosen by the match's patch.
- Wards: icons, vision circle on hover only, "that's how they are displayed in game".
- Heatmap removed; Live positions button kept (nothing is parsed until it is pressed).

## The parser part (dota-parser)

New entity classes in `parseReplay`, handled like the existing towers, lane creeps and camps:

- **Roshan** (`CDOTA_Unit_Roshan`): position and life state. Output
  `roshan: Array<[second, x, y, alive]>`, a row each time he moves pit, dies or respawns
  (`alive` 1/0). Whether the unit is deleted on death or kept dead must be read from a real
  replay; both must end in an `alive: 0` row.
- **Aegis** (the Aegis item entity; class name read from a real replay): who holds it. Output
  `aegis: Array<{ playerId, from, to }>`, one row per holding, `to` null while held. The owner
  comes from the item's owner handle mapped to the hero's `m_iPlayerID`. A change of owner ends
  one row and starts the next.
- **Wards** (`CDOTA_NPC_Observer_Ward`, `CDOTA_NPC_Observer_Ward_TrueSight`). Output
  `wards: Array<{ type: 'observer' | 'sentry', team, x, y, placedAt, goneAt }>`, `goneAt` null
  while it stands, like `buildings`.
- **Segments:** `roshan` rows are sent once each, like `laneCreeps`. `aegis` and `wards` are sent
  whole as known now in every segment, like `buildings` (both are small).
- **Cache:** `isOutdated` also returns true when `roshan`, `aegis` or `wards` is missing.
- **Tests** in the parser's `node --test` style, on the pure helpers (new module next to
  `creeps.js`), plus one real replay with Roshan kills through `npm run parse-local`, checked
  against OpenDota's `CHAT_MESSAGE_ROSHAN_KILL` and `CHAT_MESSAGE_AEGIS` times (about 8 s apart
  from the parser's seconds, the gap `openDotaOffset` measures here).

## The map part (dota-match-browser)

- `Positions` (`src/api/positions.ts`) and `Segment`/`joinSegment` take the three new fields.
- Pure helpers with tests, each "the state at this second":
  - `utils/roshan.ts`: pit position, alive, or dead with death number and the window
    (`minAt`, `maxAt`) by patch;
  - `utils/aegis.ts`: holder and seconds left (`from + 300 - sec`, gone once `to` passes);
  - `utils/wards.ts`: wards standing at a second.
- `MatchMap.tsx` draws them in live mode, under the hero icons:
  - **Roshan icon** at his position. Alive: normal. Dead, before the window: greyed, counting
    down to the earliest respawn (`minAt`). In the window: greyed and pulsing, counting down to
    the latest (`maxAt`). The countdown reads `m:ss`.
  - **Aegis countdown** beside the Roshan icon: the holder's hero icon and `m:ss` left.
  - **Wards**: small icons, observer yellow and sentry blue, ringed in team colour; hovering one
    draws its vision circle.
- **Heatmap removal:** `HeroHeatLayer`, the heatmap overlay, `lanePostToHeatPoints` and the
  `lane_pos` type go; the "No position data" overlay becomes a prompt to press Live positions.

## Left to the builder

- The exact entity class names and fields for Roshan and the Aegis, read from a real replay.
- Where a dead Roshan's icon sits: where he died, unless the replay shows the unit moving pits
  while dead (then follow the unit). The builder's call; say which in the PR.
- Icon artwork: drawn SVG or small images in `public/`, in the map's style. Vision radii from the
  game's unit data for the patch.
- Sizes and exact placement of the Aegis countdown next to the Roshan icon.

## Proof

- Parser: unit tests, and a real replay parse whose Roshan deaths and Aegis pickups line up with
  OpenDota's objectives, output quoted in the PR.
- Map: unit tests for the three helpers and `joinSegment`; a recorded GIF on the PR of a match
  with a Roshan kill: icon, the window counting down, the Aegis countdown, and wards with a
  hover circle.
