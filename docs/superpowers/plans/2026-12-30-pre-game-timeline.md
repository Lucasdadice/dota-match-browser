# Pre-game on the timeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The match browser's timeline starts at the start of pre-game (-1:30) with live positions on, showing every pre-game second the parser now keeps.

**Architecture:** The parser stops dropping seconds below 0 and streams from its first sampled second; the app takes the data's first second as the timeline's start and makes its slider, playback, loading bar, position lookup and time labels work below 0.

**Tech Stack:** Parser: Node 22, `node --test`, `@deademx/dota2`. App: React 19, TypeScript, Vite, Vitest, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-30-pre-game-timeline-design.md` (same file in both repos)

Worktrees, both on branch `claude/pre-game`:
- parser: `C:\Users\lucas\Developer\.worktrees\dota-parser\claude-pre-game`
- app: `C:\Users\lucas\Developer\.worktrees\dota-match-browser\claude-pre-game`

## Global Constraints

- Seconds are game-clock seconds, below 0 in pre-game; never a second clock or an offset field.
- `RESULT_VERSION` 5, comment "5: pre-game, seconds below 0."
- With live positions off the timeline stays 0 .. `match.duration`.
- The start of a loaded match is its data's first second; `-90` (`PRE_GAME_SECONDS`) only while nothing has loaded.
- Play from the start and turning live on (untouched slider) go to the start.
- Times below 0 read `-1:30`, `-0:05`.
- Full gates: `node C:/Users/lucas/Developer/claude-seats-widget/herdr/test-slot.mjs run -- npm test` (parser), `... run -- cmd /c "npm test && npm run lint && npm run build"` (app).
- Commit trailer: `Co-Authored-By: Claude (via @Lucasdadice) <claude+Lucasdadice@anthropic.com>`; PRs carry `- [ ] uat` and `Refs #41` (`Lucasdadice/dota-match-browser#41` from the parser).

## Review Focus

- An older (version 4) result in a browser, first second 0: the timeline starts at 0, nothing breaks. Test in Task 4 (`timelineStart` of rows starting at 0).
- A match whose data starts later than -90 (turbo): a slider waiting at -90 moves up to the data's start once it loads. Test in Task 4 (`clampToStart`).
- Second -1 now being real: nothing may read it as "nothing loaded". Test in Task 4 (`isLoadedAt(NOT_LOADED, -1)` is false, `isLoadedAt(-1, -1)` true).
- The loading text while nothing is loaded must not print `-Infinity`. Covered in Task 5 by reading the text in the recording; the code takes `NOT_LOADED` into account.
- A position lookup at a second before the first row, or after the last: clamps to the first or last row, as today. Test in Task 4.

---

### Task 1: Parser segments start at the first sampled second

**Files:**
- Modify: `src/segments.js` (parser)
- Test: `test/segments.test.js`

**Interfaces:**
- Produces: `createSegmenter(snapshot, emit)` unchanged in shape; the first segment is `[first, first + 29]`, then 120 s each.

- [ ] **Step 1: Write the failing test.** Give `run(seconds, onSecond, start = 0)` a start (loop `for (let sec = start; sec < start + seconds; sec++)`), then add:

```js
test('a match from pre-game cuts its first 30 seconds, then every 120', () => {
  assert.deepEqual(ranges(run(300, undefined, -90).segments), [[-90, -61], [-60, 59], [60, 179], [180, 209]])
})

test('segments from pre-game joined equal the full result', () => {
  const { match, segments } = run(300, undefined, -90)
  assert.deepEqual(join(segments), match)
})
```

- [ ] **Step 2:** `node --test test/segments.test.js` → the pre-game cut test FAILs (first range starts at 0).
- [ ] **Step 3:** In `createSegmenter`, `FIRST_TO` becomes `FIRST_SECONDS = 30` (a length); `from` and `boundary` are set on the first `before(second)`: `from = second`, `boundary = second + FIRST_SECONDS - 1`. Update the doc comment at the top.
- [ ] **Step 4:** `node --test test/segments.test.js` → all pass, the old 0-based cuts included.
- [ ] **Step 5:** Commit `Segments start at the first sampled second, not 0`.

### Task 2: Parser keeps pre-game seconds

**Files:**
- Modify: `src/parse.js` (around `lastSampledSecond`, `gameSecondAt`, `eventSecond`, pass 2), `src/version.js`
- Test: real-replay check (scratchpad script), full gate

**Interfaces:**
- Consumes: Task 1's segmenter.
- Produces: results whose rows start at the first pre-game second (-90 on match 9060754588), `version: 5`.

- [ ] **Step 1:** In `src/parse.js`: `lastSampledSecond` starts at `undefined`; pass 2 drops `gameSecond < 0 ||`; `gameSecondAt = (tick) => Math.floor(clockAt(tick))` (no clamp); `eventSecond` falls back to `PRE_CLOCK_SECOND = -90` (comment: nothing is placed before pre-game; -90 is its usual start) instead of 0. `RESULT_VERSION = 4` → `5` with the comment line.
- [ ] **Step 2:** Real check: run the scratchpad's `clock-real.mjs` pattern on `C:\Users\lucas\Developer\DOTA\9060754588_39970878.dem`, printing the first position second, the duration, ward `placedAt` values below 0, and tower deaths.
  Expected: first second `-90`; duration `1433`; at least one ward with `placedAt < 0`; tower deaths `637, 674, 708, … 1251, 1262` (unchanged).
- [ ] **Step 3:** Full gate → all pass (95 + Task 1's 2).
- [ ] **Step 4:** Commit `Keep pre-game: seconds below 0 from the start of pre-game`.

### Task 3: Times below 0 read -1:30

**Files:**
- Modify: `src/utils/formatters.ts` (app)
- Test: `src/utils/formatters.test.ts` (create)

- [ ] **Step 1: Write the failing test.**

```ts
import { describe, expect, it } from 'vitest'
import { formatTime } from './formatters'

describe('formatTime', () => {
  it('reads seconds from the horn', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(1288)).toBe('21:28')
  })
  it('reads pre-game with a minus sign', () => {
    expect(formatTime(-90)).toBe('-1:30')
    expect(formatTime(-5)).toBe('-0:05')
  })
})
```

- [ ] **Step 2:** `npx vitest run src/utils/formatters.test.ts` → the pre-game case FAILs (`-2:30`).
- [ ] **Step 3:** `formatTime(seconds: number): string` formats the absolute value and prefixes `-` below 0.
- [ ] **Step 4:** Test passes.
- [ ] **Step 5:** Commit `Times below 0 read -1:30`.

### Task 4: Playback helpers take the start

**Files:**
- Modify: `src/utils/playback.ts`, `src/utils/playback.test.ts`
- Create: `src/utils/positionAt.ts`, `src/utils/positionAt.test.ts` (moved out of `MatchMap.tsx`)

**Interfaces:**
- Produces (all in `playback.ts` unless noted):
  - `PRE_GAME_SECONDS = -90`
  - `NOT_LOADED = -Infinity` — `loadedTo` while live is on and nothing is loaded (replaces `-1`)
  - `timelineStart(positions: Pick<Positions, 'players'> | undefined, liveEnabled: boolean): number` — `0` when live is off; the smallest first `positions` second when loaded; `PRE_GAME_SECONDS` when live is on and nothing (or no rows) is loaded
  - `clampToStart(sec: number, start: number): number` — `Math.max(sec, start)`
  - `playFrom(currentSec, duration, start)` — `start` when at the end
  - `onLiveTurnedOn(currentSec, touched, start)` — `{ sec: start, play: true }` untouched
  - `loadedFraction(loadedTo, duration, start)` — `(loadedTo - start) / (duration - start)`, clamped 0..1, `1` when `loadedTo` is undefined, `0` for `NOT_LOADED`
  - `positionAt(positions, second)` in `positionAt.ts` — index `floor(second) - positions[0][0]`, clamped to the rows

- [ ] **Step 1: Write the failing tests.** Update the existing `playFrom` / `onLiveTurnedOn` / `loadedFraction` cases to pass `start` (0 keeps their expectations), and add:

```ts
describe('the start of the timeline', () => {
  const rows = (first: number) => ({ players: [{ playerId: 0, heroName: 'x', positions: [[first, 1, 2], [first + 1, 1, 2]] as Array<[number, number, number]> }] })
  it('is 0 with live off', () => expect(timelineStart(rows(-90), false)).toBe(0))
  it('is the data’s first second once loaded', () => {
    expect(timelineStart(rows(-90), true)).toBe(-90)
    expect(timelineStart(rows(-60), true)).toBe(-60)
    expect(timelineStart(rows(0), true)).toBe(0) // an older parse
  })
  it('waits at -1:30 while nothing is loaded', () => expect(timelineStart(undefined, true)).toBe(-90))
  it('moves a slider waiting before the data up to it', () => expect(clampToStart(-90, -60)).toBe(-60))
})

it('Play from the end starts at the start', () => expect(playFrom(1288, 1288, -90)).toBe(-90))
it('turning live on untouched goes to the start', () => expect(onLiveTurnedOn(1288, false, -90)).toEqual({ sec: -90, play: true }))
it('the loading bar measures from the start', () => {
  expect(loadedFraction(-90 + 689, 1288, -90)).toBeCloseTo(0.5)
  expect(loadedFraction(NOT_LOADED, 1288, -90)).toBe(0)
})
it('second -1 is a real second, not "nothing loaded"', () => {
  expect(isLoadedAt(NOT_LOADED, -1)).toBe(false)
  expect(isLoadedAt(-1, -1)).toBe(true)
})
```

and in `positionAt.test.ts`: rows `[[-90, 10, 20], [-89, 11, 21], [-88, 12, 22]]` give `[11, 21]` at `-89`, `[11, 21]` at `-88.5` → floor → `-89`, `[10, 20]` at `-200`, `[12, 22]` at `500`, `null` for `[]`.

- [ ] **Step 2:** `npx vitest run src/utils/playback.test.ts src/utils/positionAt.test.ts` → FAIL (missing exports / wrong values).
- [ ] **Step 3:** Implement the Interfaces above; `MatchMap.tsx` imports `positionAt` from `../../utils/positionAt` (its local copy removed) and passes `0` as `start` for now so it still builds.
- [ ] **Step 4:** Tests pass; `npx tsc -b` clean.
- [ ] **Step 5:** Commit `Playback helpers take the timeline's start`.

### Task 5: The map's timeline starts at the start

**Files:**
- Modify: `src/components/MatchDetail/MatchMap.tsx`

**Interfaces:**
- Consumes: Task 4's helpers.

- [ ] **Step 1:** In `MatchMap`: `const start = timelineStart(positions, liveEnabled)`; `loadedTo` uses `NOT_LOADED` instead of `-1`; keep `start` in `latest.current`; the wheel clamps to `start .. duration`; `playFrom(…, start)`; `onLiveTurnedOn(…, start)`; slider `min={start}`; `loadedFraction(loadedTo, match.duration, start)` (both uses); an effect seeks to `clampToStart(currentSec, start)` when that differs from `currentSec`; the loading text shows `Loading this moment…` without "(loaded to …)" while `loadedTo === NOT_LOADED`.
- [ ] **Step 2:** App gate → all pass, lint and build clean.
- [ ] **Step 3: Proof.** Start the branch parser locally (`PORT=8090 node src/server.js` in the parser worktree after `npm ci`, no `CACHE_BUCKET`) and the app (`VITE_PARSER_URL=http://localhost:8090 npx vite --port 5199`), open match 9060754588 in the 9444 proof Chrome, turn live on, record with `teams/keyto/tools/ui-proof` from `-1:30` through the horn at 4x: the slider reads `-1:30`, heroes leave the fountains, starting items on the cards, the label crosses `-0:01` → `0:00`. Stop both servers after, and close the window.
- [ ] **Step 4:** Commit `The map's timeline starts at pre-game`.

### Task 6: PRs and the merge question

- [ ] Push both branches; open draft PRs (parser: Tasks 1–2; app: Tasks 3–5) with `- [ ] uat`, `Refs`, the plan link and "How we got here"; post the GIF on the app PR.
- [ ] Security review (`security-audit`, guidance mode) of both diffs; then mark both ready.
- [ ] Merge question: merge the parser PR, deploy (`gcloud run deploy dota-parser --source . --region europe-north1 --project dotastuff --quiet` from merged master, settings checked first), check `version: 5` and first second `-90` live, then merge the app PR (`Closes #41`).
