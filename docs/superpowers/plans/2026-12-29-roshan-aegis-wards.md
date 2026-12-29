# Roshan, Aegis and wards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The live map shows Roshan in his pit with the in-game respawn window, the Aegis
countdown with its holder, and wards; the heatmap goes.

**Architecture:** The parser (`Lucasdadice/dota-parser`) tracks the Roshan unit, the Aegis item
and ward entities, and sends three new optional fields in its positions result and segments. The
app (`Lucasdadice/dota-match-browser`) joins them like the other fields, turns them into "the
state at this second" with three pure helpers, and draws them in `MatchMap.tsx`.

**Tech Stack:** Parser: Node 22, `@deademx/dota2`, Hono, `node --test`. App: React 19,
TypeScript, Tailwind, Vite, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-roshan-aegis-wards-design.md` (this repo)

**Worktrees:** parser `~/Developer/.worktrees/dota-parser/claude-roshan-aegis-wards` (branch
`claude/roshan-aegis-wards`, off `origin/master`); app: this worktree (branch
`claude/new-dota-match-browser-feature`).

**Tracking:** one issue in `Lucasdadice/dota-match-browser`, assigned `Lucasdadice`. Parser PR
body: `Refs Lucasdadice/dota-match-browser#<n>`, `- [ ] uat`. App PR: `Closes #<n>`, `- [ ] uat`.

## Global Constraints

- Coordinates are 0–255 cells; seconds are game seconds after the horn, clamped at 0 (`gameSecondAt`).
- New parser fields are optional; the app draws nothing for a missing field ("missing in older parses").
- Respawn window: before 7.42 `8:00–11:00` after every death; `patch >= 61` (7.42) or no `patch`:
  base `max(5, 9 - n)` minutes for the n-th death, window base to base + 3 minutes.
- Aegis lasts 300 s from pickup; the countdown ends at the holding's `to` if sooner.
- Turbo (`game_mode === 23`): Roshan icon and wards only, no respawn window, no Aegis countdown.
- Wards: observer yellow, sentry blue, ring in team colour; vision circle on hover only.
- Live positions button stays; no parse until it is pressed.
- Parser PR is merged and deployed before the app PR is marked ready.

## Review Focus

1. A match cached before this change (no `roshan`/`aegis`/`wards`), replay gone: map shows heroes as today, no crash, no Roshan icon. → Task 6 test.
2. Aegis used on death 2 minutes after pickup: countdown disappears at `to`, never shows the remaining 3:00. → Task 6 test.
3. Aegis held its full 300 s: countdown reaches 0:00 then disappears, never negative. → Task 6 test.
4. Roshan's death row and respawn row arriving in different segments: joined rows give the same state as the whole result. → Task 5 test.
5. Roshan killed five or more times in 7.42: window stays 5:00–8:00. → Task 6 test.

---

## Part 1: the parser (dota-parser)

### Task 1: Read the entities from a real replay

No product code; findings go into Task 2's code and the parser PR.

**Files:** a probe script in the session scratchpad only.

- [ ] **Step 1: Find a recent match with Roshan kills and an Aegis pickup**

From `https://api.opendota.com/api/proMatches`, take matches under 10 days old and fetch
`/matches/<id>` until one has a `CHAT_MESSAGE_ROSHAN_KILL` and a `CHAT_MESSAGE_AEGIS` in
`objectives`. Note its id, kill times and pickup times. Prefer a 7.42 match (`patch` 61) with two
or more Roshan kills.

- [ ] **Step 2: Dump the entity classes and fields**

A scratchpad script that runs the parser's `Parser` over `openReplayStream(<id>)` (as
`src/parse-local.js` does) and prints, for every class whose name matches
`/Roshan|Aegis|Ward|Item_Physical/i`: CREATE/UPDATE/DELETE with game second, `m_lifeState`,
`m_iTeamNum`, cell position, and every field whose name matches `/Owner|Purchaser|Name|Item/`.
Also print the hero entity index → `m_iPlayerID` map.

Expected: the Roshan class (spec guesses `CDOTA_Unit_Roshan`) with a `m_lifeState` change or a
DELETE at each OpenDota kill time (about 8 s earlier); an item entity for the Aegis whose owner
handle names a hero at each pickup; observer and sentry ward classes with team and position.

- [ ] **Step 3: Write the findings down**

In the parser PR description (draft): Roshan class and how death shows (lifeState or delete),
whether he moves pits while dead, the Aegis class and owner field, ward classes. Settle the
spec's "where a dead Roshan sits" from what the replay shows.

### Task 2: Pure helpers for Roshan, Aegis and wards

**Files:**
- Create: `src/objectives.js`
- Test: `test/objectives.test.js`

**Interfaces:**
- Produces (all in `src/objectives.js`):
  - `recordRoshan(rows: Array<[sec, x, y, alive]>, second, state: { x, y, alive: boolean } | undefined): void`: pushes `[second, x, y, alive ? 1 : 0]` when there is no row yet, when `alive` changed, or when the position is more than `PIT_MOVE_CELLS = 8` cells from the last row's (pit change); nothing for an undefined state.
  - `recordAegis(holdings: Array<{ playerId, from, to }>, second, holder: number | undefined): void`: `holder` is the playerId holding the Aegis now, or undefined. Opens a row when a holder appears, closes the open row (`to = second`) when the holder goes or changes, then opens the new one.
  - `wardType(cls: string): 'observer' | 'sentry' | undefined` from the ward class names found in Task 1.
  - `handleIndex(handle): number | undefined`: same as `spawnerIndex` in `creeps.js` (reuse it: move it here or import it; don't copy it).

- [ ] **Step 1: Write the failing tests**

```js
test('recordRoshan adds a row on first sight, death, respawn and pit change only', () => {
  const rows = []
  recordRoshan(rows, 0, { x: 100, y: 150, alive: true })
  recordRoshan(rows, 1, { x: 101, y: 151, alive: true })   // walking in the pit
  recordRoshan(rows, 900, { x: 101, y: 151, alive: false })
  recordRoshan(rows, 1400, { x: 160, y: 95, alive: true }) // respawned in the other pit
  recordRoshan(rows, 1401, undefined)
  assert.deepEqual(rows, [[0, 100, 150, 1], [900, 101, 151, 0], [1400, 160, 95, 1]])
})

test('recordAegis opens a holding on pickup and closes it when the Aegis goes', () => {
  const h = []
  recordAegis(h, 905, 3); recordAegis(h, 906, 3); recordAegis(h, 1010, undefined)
  assert.deepEqual(h, [{ playerId: 3, from: 905, to: 1010 }])
})

test('recordAegis: a change of holder ends one holding and starts the next', () => {
  const h = []
  recordAegis(h, 905, 3); recordAegis(h, 950, 7)
  assert.deepEqual(h, [{ playerId: 3, from: 905, to: 950 }, { playerId: 7, from: 950, to: null }])
})

test('wardType names observer and sentry wards, nothing else', () => {
  // class names from Task 1
})
```

- [ ] **Step 2: Run them and watch them fail**

Run: `node --test test/objectives.test.js`
Expected: FAIL, `src/objectives.js` not found.

- [ ] **Step 3: Implement the four functions in `src/objectives.js`**, header comment in the style of `creeps.js`.

- [ ] **Step 4: Run them and watch them pass**

Run: `node --test test/objectives.test.js` → all pass.

- [ ] **Step 5: Commit** `Add Roshan, Aegis and ward helpers`

### Task 3: Parse them, send them in segments, re-parse old cache entries

**Files:**
- Modify: `src/parse.js` (new classes in pass 1, record in pass 2, `currentResult`)
- Modify: `src/segments.js` (`send`: three fields)
- Modify: `src/cache.js` (`isOutdated`)
- Test: `test/segments.test.js`, `test/cache.test.js`

**Interfaces:**
- Consumes: Task 2's helpers.
- Produces, in the result and in each segment:
  - `roshan: Array<[sec, x, y, alive]>`: rows not sent before, per segment (like `laneCreeps`);
  - `aegis: Array<{ playerId, from, to }>`: whole, as known now, per segment (like `buildings`);
  - `wards: Array<{ type, team, x, y, placedAt, goneAt }>`: whole, as known now, per segment.

- [ ] **Step 1: Failing tests**
  - `segments.test.js`: in `run`, the match gets `roshan: []`, `aegis: []`, `wards: []`; at second 40 push a roshan row and a ward, at second 200 set the ward's `goneAt`. Assert: each roshan row is sent exactly once across segments; every segment carries the whole `wards` list; joined segments equal the final match (extend `join`: roshan appended, aegis and wards replaced).
  - `cache.test.js`: `an entry without roshan, aegis or wards is outdated` (each one missing → true); the existing "not outdated" entry gains `roshan: [], aegis: [], wards: []` and stays false.

- [ ] **Step 2: Run** `node --test` → the new tests fail.

- [ ] **Step 3: Implement**
  - `parse.js`: a map hero entity index → playerId (filled where heroes are read); the Roshan entity's latest `{ x, y, alive }` (cleared or marked dead per Task 1's findings); the Aegis holder found each second from the Aegis item's owner handle via `handleIndex` and the hero map; wards keyed by entity index like `buildings`, `placedAt` on first sight, `goneAt` on delete or `m_lifeState !== 0`. In pass 2 next to `recordCampCounts`: `recordRoshan(...)`, `recordAegis(...)`.
  - `segments.js`: `roshan: unsent('roshan', roshan)`, `aegis`, `wards` whole.
  - `cache.js`: `isOutdated` also true when `roshan`, `aegis` or `wards` is not an array; update its doc comment.

- [ ] **Step 4: Run** `node --test` → all pass.

- [ ] **Step 5: Real replay check**

Add to `src/parse-local.js`'s summary: the roshan rows, the aegis holdings, and ward counts by
type and team. Run `npm run parse-local -- <id from Task 1>`.
Expected: one `alive 0` row per OpenDota `CHAT_MESSAGE_ROSHAN_KILL`, each about 8 s before
OpenDota's time; one holding per `CHAT_MESSAGE_AEGIS`, the right hero (`playerId` = slot, Dire
slot − 128 + 5), each holding at most 300 s; ward counts matching the OpenDota players'
`obs_placed` / `sen_placed` sums per team (within a couple: OpenDota counts pre-horn wards too).
Paste the output into the PR.

- [ ] **Step 6: Commit** `Parse Roshan, the Aegis and wards`

### Task 4: Parser PR, merge, deploy

- [ ] **Step 1:** Create the tracking issue in `Lucasdadice/dota-match-browser` (`--assignee Lucasdadice`), linking the spec and this plan.
- [ ] **Step 2:** Push, open the parser PR (draft → ready) with the findings, the test output, the real-replay output, `Refs Lucasdadice/dota-match-browser#<n>` and `- [ ] uat`. Security review of the diff (`security-audit`, guidance mode).
- [ ] **Step 3:** Merge question to the person (AskUserQuestion). On yes, admin-merge.
- [ ] **Step 4:** Deploy to Cloud Run as the person does today (ask which command if the repo has none; it needs their `gcloud` sign-in). Check `GET /positions/<id from Task 1>?stream=1` on the deployed URL returns `roshan`, `aegis` and `wards` in its segments.

---

## Part 2: the map (dota-match-browser)

### Task 5: Types and joining segments

**Files:**
- Modify: `src/api/positions.ts` (`Positions`)
- Modify: `src/utils/positionsStream.ts` (`Segment`, `joinSegment`)
- Test: `src/utils/positionsStream.test.ts`

**Interfaces:**
- Produces, on `Positions` (all optional, "missing in older parses"):
  - `roshan?: RoshanRow[]` with `export type RoshanRow = [number, number, number, 0 | 1]` (second, x, y, alive), exported from `src/utils/roshan.ts`;
  - `aegis?: Array<{ playerId: number; from: number; to: number | null }>`;
  - `wards?: Ward[]` with `export interface Ward { type: 'observer' | 'sentry'; team: number; x: number; y: number; placedAt: number; goneAt: number | null }`, exported from `src/utils/wards.ts`.
- `Segment` picks the three too; `joinSegment` appends `roshan`, replaces `aegis` and `wards`.

- [ ] **Step 1: Failing test** in `describe('joinSegment')`: `it('appends Roshan rows and replaces the Aegis holdings and wards')`: two segments, the first with roshan `[[900, 101, 151, 0]]`, aegis `[{ playerId: 3, from: 905, to: null }]`, one ward; the second with roshan `[[1400, 160, 95, 1]]`, aegis `[{ playerId: 3, from: 905, to: 1010 }]`, two wards. Joined: roshan has both rows in order, aegis and wards equal the second segment's. Also: a segment without the fields leaves them `undefined`/as before (older parser).
- [ ] **Step 2: Run** `npx vitest run src/utils/positionsStream.test.ts` → FAIL.
- [ ] **Step 3: Implement** the types and the three lines in `joinSegment`.
- [ ] **Step 4: Run** it again → PASS.
- [ ] **Step 5: Commit** `Take Roshan, Aegis and ward rows from the parser`

### Task 6: State at a second: Roshan, Aegis, wards

**Files:**
- Create: `src/utils/roshan.ts`, `src/utils/aegis.ts`, `src/utils/wards.ts`
- Test: `src/utils/roshan.test.ts`, `src/utils/aegis.test.ts`, `src/utils/wards.test.ts`

**Interfaces:**
- `respawnWindow(death: number, patch: number | undefined): { min: number; max: number }`: seconds after the death; `death` counts from 1.
- `roshanAt(rows: RoshanRow[] | undefined, sec: number, patch: number | undefined, gameMode: number): RoshanState | null` where
  `type RoshanState = { x: number; y: number; alive: true } | { x: number; y: number; alive: false; window: { minAt: number; maxAt: number } | null }`; `window` is absolute seconds, `null` in Turbo (`gameMode === 23`); `null` result before the first row or for no rows. Uses `lastAtOrBefore`-style lookup (export it from `creeps.ts` rather than copy it).
- `aegisAt(holdings, sec: number, gameMode: number): { playerId: number; left: number } | null`: `left = from + 300 - sec`; null when no holding covers `sec` (`from <= sec < (to ?? Infinity)` and `left > 0`) or in Turbo.
- `wardsAt(wards: Ward[] | undefined, sec: number): Ward[]`: `placedAt <= sec && (goneAt == null || sec < goneAt)`.
- `AEGIS_SECONDS = 300`, `TURBO = 23` exported for the map.

- [ ] **Step 1: Failing tests**

```ts
describe('respawnWindow', () => {
  it('is 8–11 minutes after every death before 7.42', () => {
    expect(respawnWindow(1, 60)).toEqual({ min: 480, max: 660 })
    expect(respawnWindow(4, 60)).toEqual({ min: 480, max: 660 })
  })
  it('drops a minute per death from 7.42, down to 5–8', () => {
    expect([1, 2, 3, 4, 5, 9].map((n) => respawnWindow(n, 61).min)).toEqual([480, 420, 360, 300, 300, 300])
    expect(respawnWindow(2, 61).max).toBe(600)
  })
  it('uses the newest rule when the patch is unknown', () => {
    expect(respawnWindow(2, undefined)).toEqual({ min: 420, max: 600 })
  })
})

describe('roshanAt', () => {
  const rows: RoshanRow[] = [[0, 100, 150, 1], [900, 101, 151, 0], [1400, 160, 95, 1], [2000, 160, 95, 0]]
  it('is alive at his last position while alive', () => expect(roshanAt(rows, 500, 61, 22)).toEqual({ x: 100, y: 150, alive: true }))
  it('counts deaths for the window', () => {
    expect(roshanAt(rows, 950, 61, 22)).toEqual({ x: 101, y: 151, alive: false, window: { minAt: 1380, maxAt: 1560 } })
    expect(roshanAt(rows, 2001, 61, 22)).toMatchObject({ window: { minAt: 2420, maxAt: 2600 } })
  })
  it('has no window in Turbo', () => expect(roshanAt(rows, 950, 61, 23)).toMatchObject({ alive: false, window: null }))
  it('is null without rows or before the first', () => {
    expect(roshanAt(undefined, 10, 61, 22)).toBeNull()
    expect(roshanAt([[5, 1, 1, 1]], 4, 61, 22)).toBeNull()
  })
})

describe('aegisAt', () => {
  it('counts down from 5:00 after pickup', () => expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1000, 22)).toEqual({ playerId: 3, left: 205 }))
  it('ends when the Aegis is used early', () => expect(aegisAt([{ playerId: 3, from: 905, to: 1025 }], 1025, 22)).toBeNull())
  it('never goes below zero', () => expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1205, 22)).toBeNull())
  it('is hidden in Turbo', () => expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1000, 23)).toBeNull())
})

describe('wardsAt', () => {
  it('lists the wards standing at the second', () => { /* placed 0 gone 360; placed 100 gone null; at 0, 359, 360 */ })
})
```

- [ ] **Step 2: Run** `npx vitest run src/utils/roshan.test.ts src/utils/aegis.test.ts src/utils/wards.test.ts` → FAIL.
- [ ] **Step 3: Implement** the three modules.
- [ ] **Step 4: Run** them → PASS.
- [ ] **Step 5: Commit** `Work out Roshan, the Aegis and wards at a second`

### Task 7: Draw them on the map

**Files:**
- Modify: `src/components/MatchDetail/MatchMap.tsx`
- Create (if images are used): `public/icons/roshan.svg`, `public/icons/ward-observer.svg`, `public/icons/ward-sentry.svg`

**Interfaces:**
- Consumes: `roshanAt`, `aegisAt`, `wardsAt`, `AEGIS_SECONDS` (Task 6); `positions.roshan/aegis/wards` (Task 5); `match.patch`, `match.game_mode`; `heroMap` and `slotToParserPlayerId` for the Aegis holder's hero (playerId → slot: `< 5 ? id : id - 5 + 128`).

- [ ] **Step 1:** Inside `showMoment`, an SVG layer after buildings and before hero icons: `WardMarker` per `wardsAt(...)`: icon `iconSize * 0.55`, yellow `#facc15` observer / blue `#60a5fa` sentry, 1.5 px ring in team colour (`#10b981` Radiant, `#ef4444` Dire, as buildings use); on hover (`pointer-events` on the marker only) a circle of the vision radius in map pixels (world units / `MAP_WORLD` span × size; radii from the game's unit data for the patch, noted in a comment with its source) at low opacity; `<title>` "Observer ward" / "Sentry ward".
- [ ] **Step 2:** `RoshanMarker` at `roshanAt(...)`: icon `iconSize`. Alive: full colour. Dead: `grayscale` + dim; before `minAt` shows `formatTime(minAt - sec)`; from `minAt` to `maxAt` pulses (`animate-pulse`) and shows `formatTime(maxAt - sec)`; after `maxAt` (should not happen; he respawned) shows nothing extra. `aria-label` says alive, or "Respawns in m:ss to m:ss".
- [ ] **Step 3:** `AegisBadge` beside the Roshan icon (to its right, flipped left near the map's right edge): the holder's `HeroIcon` at `iconSize * 0.7` and `formatTime(left)`; `aria-label` "Aegis: <hero>, m:ss left".
- [ ] **Step 4: Check it** `npm run build` and `npm run lint` → no errors. `npm run dev`, open the Task 1 match, press Live positions, scrub to a Roshan kill: icon greys at the death, window counts down, Aegis badge counts down and disappears on use or at 0:00, wards appear and disappear, hover shows a circle.
- [ ] **Step 5: Commit** `Show Roshan, the Aegis and wards on the live map`

### Task 8: Remove the heatmap

**Files:**
- Modify: `src/components/MatchDetail/MatchMap.tsx` (drop `HeroHeatLayer`, the heatmap overlay, `playersWithPos`; the "No position data" overlay becomes the prompt)
- Modify: `src/utils/mapCoords.ts` (drop `HeatPoint`, `lanePostToHeatPoints`), `src/utils/mapCoords.test.ts`, `src/api/types.ts` (drop `LanePos`, `lane_pos`)

- [ ] **Step 1:** Remove them. When live positions are off (and the parser is configured), the map shows the picture with a centred note: "Press **Live positions** to watch the match on the map." The button's title loses its heatmap wording. Without a parser configured, the note says positions aren't available.
- [ ] **Step 2: Check** `grep -rn "lane_pos\|HeatPoint\|heatmap" src` → no hits; `npm run build`, `npm run lint`, `npx vitest run` → pass.
- [ ] **Step 3: Commit** `Remove the heatmap; the map waits for Live positions`

### Task 9: Proof and PR

- [ ] **Step 1:** Full gate: `node ~/Developer/claude-seats-widget/herdr/test-slot.mjs run -- cmd /c "npm test && npm run build && npm run lint"` → exit 0.
- [ ] **Step 2:** Record a GIF with `~/Developer/claude-seats-widget/teams/keyto/tools/ui-proof/` against the dev server and the deployed parser: the Task 1 match, Roshan alive → killed → window counting down → Aegis badge → wards with a hover circle; and the empty map with the prompt.
- [ ] **Step 3:** Security review of the whole diff (`security-audit`, guidance mode); fix findings as commits.
- [ ] **Step 4:** Push, open the PR (draft → ready) with the repo's sections plus "The plan", "How we got here", `Closes #<n>`, `- [ ] uat`; post the GIF with `post.mjs`.
- [ ] **Step 5:** Merge question to the person (AskUserQuestion).
