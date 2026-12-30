# Pre-game on the timeline: design

Issue: Lucasdadice/dota-match-browser#41 (second box). Two PRs: `dota-parser` first, then
`dota-match-browser`.

## Intent

The replay should begin where the game begins: at the start of pre-game, -1:30 on the game clock,
not at the horn. Heroes walk to lane, the first wards go down and starting items are bought there.
The parser's clock is right since dota-parser#17 (merged 2026-12-30), so it can now count seconds
before the horn; today it throws them away.

## Goals

- The parser sends every second from the start of pre-game, as real game-clock seconds below 0
  (-90 .. -1), and the event times inside pre-game (ward placed, ward gone) as their real negative
  seconds instead of 0.
- With live positions on, the timeline starts at the first second the parser sent. Play from the
  start, and turning live positions on with an untouched slider, start there (decided by Lucas:
  -1:30, not 0:00).
- Everything shown at a negative second is that moment: hero positions, health, level, gold, TP
  scroll, wards, starting items on the cards, K/D/A (0).
- Times below 0 read as `-1:30`, `-0:05`.

## Non-goals

- With live positions off, the timeline stays 0 .. duration as today: without the parser there is
  nothing for pre-game but OpenDota's starting items. (My call: keeps the off mode as it is.)
- Hero selection and strategy time before pre-game: not shown.
- Removing `openDotaOffset` (the cards' death-measured shift): it measures about 0 now and stays.

## Anti-goals

- Hard-coding -90 as the start everywhere. Turbo and some modes may have a shorter pre-game; the
  data's first second is the start once it has loaded.
- Any second shown at the wrong moment by a fixed amount: the bug just fixed.

## Constraints

- Parse results are cached in GCS by `RESULT_VERSION`; this changes what results hold, so it goes
  to 5 (`src/version.js`), and `isOutdated` re-parses older ones.
- Older results (version 4 and earlier) can still reach the app from a browser that loaded them
  before; their first second is 0 and the app must take that as their start.
- The app's lookups that search rows by time (`sampleAt`, `lastAtOrBefore`, `healthAt`, `deathAt`,
  `tpAt`, `wardsAt`, `roshanAt`, `aegisAt`, `campCountAt`, `laneCreepsBetween`) already work below 0
  and need no change. OpenDota times (`purchase_log`, `kills_log`, `deaths_log`) already go below 0.

## Approaches

1. **Real negative seconds end to end (chosen).** The parser sends game-clock seconds, below 0
   included; the app's timeline starts at the data's first second. Everything stays on the one clock
   OpenDota also uses.
2. **0-based seconds plus an offset field.** The parser keeps counting from the first sample and
   sends `start: -90`; the app converts. Rejected: two clocks in the app again, the kind of mismatch
   just fixed.
3. **Show pre-game only in the app.** Not possible: the parser drops those seconds.

## How: parser (`dota-parser`)

- `src/parse.js`, pass 2: sample every second the clock gives once the horn's time is known (from
  the start of pre-game), including below 0. Drop the `gameSecond < 0` filter. `lastSampledSecond`
  starts at a value no real second has (it is `-1` today, which would now skip second -1).
- Event times: `gameSecondAt` no longer clamps to 0, so wards placed or killed in pre-game carry
  their negative second. An event before the clock is known (hero selection) has no game second;
  it gets the earliest second the timeline has (the start of pre-game) instead of 0. The builder
  picks how.
- `src/segments.js`: the first segment starts at the first sampled second, not 0, and ends 29 s
  later (today `FIRST_TO = 29` is an absolute second; make it a length from the first second).
  Later segments stay 120 s each. `from` of the first segment is the first sampled second.
  The segmenter learns that second on its first `before()`. Only `src/parse-local.js` (a log line)
  and `test/segments.test.js` read `from`; the app's `joinSegment` uses only `to`.
- `RESULT_VERSION` 5 with a comment line: "5: pre-game, seconds below 0."
- `duration` stays the last sampled second.
- The horn is known from the first pre-game tick: in the replay probe, pre-game's start time
  (155.17) and its end, the horn (245.17), arrive on the same tick (4036) as the state change.
- Proof: on `9060754588_39970878.dem` the first position row is second -90, the last is unchanged,
  ward times in pre-game are below 0, tower deaths are unchanged (637 … 1262), and the segments join
  to the whole result (the existing join test, plus a case starting below 0).

## How: app (`dota-match-browser`)

- **The start.** `timelineStart(positions)`: the smallest first second over the players'
  `positions` rows; `0` when there are none. With live on and nothing loaded yet, the slider's start
  is `-90` (`PRE_GAME_SECONDS`), so turning live on can go there and wait for it to load; once data
  arrives its start wins, and a `currentSec` below it moves up to it. With live off the start is 0.
- **"Nothing loaded yet."** `loadedTo` uses `-1` for "none yet" (`MatchMap.tsx`), which is now a real
  second. Use `-Infinity` (or a separate flag); `isLoadedAt` and the loading text follow.
- **Slider and seeking** (`MatchMap.tsx`): `min` is the start; scroll-to-seek clamps to
  start .. duration; `playFrom` returns the start when at the end; `onLiveTurnedOn` returns the start
  for an untouched slider. Both take the start as a parameter.
- **Loading bar:** `loadedFraction` measures from the start: `(loadedTo - start) / (duration - start)`.
- **Hero position lookup:** `positionAt` indexes `positions[second]`; it must index from the first
  row's second (or search by time like `sampleAt`).
- **Time labels:** `formatTime` gives `-1:30` for -90 and `-0:05` for -5 (today it gives `-2:30` and
  `-1:-5`). Other `formatTime` callers pass non-negative spans and are unaffected.
- **Cards and net worth** take negative seconds as they are; `interpolateAt` holds the first value
  below 0 and `statAt` clamps to minute 0, which is right for pre-game.
- Proof: a GIF on the PR of match 9060754588 from -1:30 (heroes leave the fountains, starting items
  on the cards) through the horn, after the parser PR is deployed.

## Left to the builder

- Names of the new helpers and where they live (`utils/playback.ts` fits the start helpers).
- Whether `positionAt` offsets the index or binary-searches.
- How pre-clock events are held at the earliest second in the parser.
