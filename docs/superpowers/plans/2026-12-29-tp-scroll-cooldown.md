# TP Scroll Cooldown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each player card shows the hero's TP scroll at the slider's second, with its charges and a live cooldown countdown, from rows the parser records.

**Architecture:** The parser reads each hero's inventory slot 15 at every sampled game second and keeps a `tp` row list per player, with a row only on change; it streams like `health` and `stats`. The app joins it, finds the row at the slider's second, and draws a TP slot after Neutral on the card.

**Tech Stack:** Parser: Node 22, `@deademx/dota2` 5.0.0, `node --test`. App: React, TypeScript, Tailwind, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-tp-scroll-cooldown-design.md` (the same file in both repos).

Two worktrees, both on branch `claude/tp-scroll-cooldown` from `origin/master`:
- parser: `C:/Users/lucas/Developer/.worktrees/dota-parser/claude-tp-scroll-cooldown` (Tasks 1-2)
- app: `C:/Users/lucas/Developer/.worktrees/dota-match-browser/claude-tp-scroll-cooldown` (Tasks 3-4)

Run `npm ci` in each worktree before its first task.

## Global Constraints

- Row shape: `[second, charges, cooldownEnd]`; `charges` 0 = slot empty; `cooldownEnd` ≤ `second` = ready.
- TP slot: hero field `m_Inventory.m_hItems.0015`; item class `CDOTA_Item_TeleportScroll`; fields `m_iCurrentCharges`, `m_fCooldown` (seconds left). Never `m_flCooldownLength`.
- `16777215` (`0xFFFFFF`) is the empty handle.
- A new row only when `charges` changes, or `cooldownEnd` moves by more than 1 s while either the old or new end is in the future.
- `RESULT_VERSION` 2 → 3.
- The sweep is out of 80 s, clamped to full.
- No TP slot on a card when the match has no `tp` rows (unparsed, or parsed before version 3).
- Stash slots (9-14) are not read.
- The parser ships and is deployed before the app's PR merges.

## Review Focus

- **Slot empty after the last scroll:** expect a row `[sec, 0, sec]`, then the card shows an empty, dimmed TP slot, not the last cooldown. Test in Task 1 (`recordTp` empty slot) and Task 3 (`tpAt` charges 0).
- **A new scroll bought mid-cooldown:** the new row carries what's left (46 s at 529 s). Test in Task 1 (charges 0 → 1 with cooldown left).
- **Cooldown ends early (Refresher, or a reset):** expect a row with `cooldownEnd = second`, so the card stops counting. Test in Task 1.
- **Slider before the first row (seconds 0 to the first sample):** `tpAt` returns `null` and the card shows no TP slot. Test in Task 3.
- **Older cached match from version 2 with no `tp`:** `isOutdated` re-parses it on the server; the app treats a missing `tp` as no rows. Test in Task 2 (cache) and Task 3 (`joinSegment`).

---

### Task 1: Parser TP rows (sample + stream)

**Files:**
- Modify: `src/sample.js` (add `recordTp`, extend `sampleSecond`, export `NO_HANDLE`)
- Modify: `src/segments.js:9` (`PLAYER_ROWS`)
- Test: `test/sample.test.js`, `test/segments.test.js`

**Interfaces:**
- Produces: `recordTp(rows: Array<[number, number, number]>, second: number, charges: number, cooldownLeft: number): void` pushes onto `rows` per the Global Constraints; `cooldownEnd = cooldownLeft > 0 ? Math.round(second + cooldownLeft) : second`.
- Produces: `sampleSecond(latest, samples, gameSecond, gold = new Map(), tp = new Map())`, where `tp` is `Map<playerId, { charges: number, cooldownLeft: number }>`; each `rec` gets `tp: []`, filled with `recordTp` for players that have an entry in `tp`.
- Produces: `export const NO_HANDLE = 0xFFFFFF` from `src/sample.js`.

- [ ] **Step 1: Write the failing tests** in `test/sample.test.js`:

```js
test('recordTp: first row, then nothing while the state holds', () => {
  const rows = []
  recordTp(rows, 0, 1, 0)
  recordTp(rows, 1, 1, 0)
  assert.deepEqual(rows, [[0, 1, 0]])
})

test('recordTp: a use starts a cooldown, the charge drops 3 s later, seconds-left ticking adds nothing', () => {
  const rows = [[300, 2, 300]]
  recordTp(rows, 327, 2, 80)        // channel starts
  recordTp(rows, 328, 2, 79.1)      // end 407.1 → 407, same end
  recordTp(rows, 330, 1, 77)        // lands
  assert.deepEqual(rows, [[300, 2, 300], [327, 2, 407], [330, 1, 407]])
})

test('recordTp: last scroll used empties the slot, a new one arrives with what is left', () => {
  const rows = [[495, 1, 575]]
  recordTp(rows, 498, 0, 0)
  recordTp(rows, 529, 1, 46.1)
  assert.deepEqual(rows, [[495, 1, 575], [498, 0, 498], [529, 1, 575]])
})

test('recordTp: a cooldown that ends early adds a ready row', () => {
  const rows = [[327, 2, 407]]
  recordTp(rows, 350, 2, 0)
  assert.deepEqual(rows, [[327, 2, 407], [350, 2, 350]])
})

test('recordTp: end moving 1 s from rounding adds nothing', () => {
  const rows = [[327, 2, 407]]
  recordTp(rows, 340, 2, 67.6)      // 407.6 → 408
  assert.deepEqual(rows, [[327, 2, 407]])
})

test('sampleSecond records tp rows for players with a tp entry', () => {
  const latest = new Map([[0, { heroName: 'Axe', x: 1, y: 2 }], [1, { heroName: 'Lina', x: 3, y: 4 }]])
  const samples = new Map()
  sampleSecond(latest, samples, 10, new Map(), new Map([[0, { charges: 1, cooldownLeft: 0 }]]))
  assert.deepEqual(samples.get(0).tp, [[10, 1, 10]])
  assert.deepEqual(samples.get(1).tp, [])
})
```

In `test/segments.test.js`: add `tp: []` to the `player()` helper, push `p.tp.push([sec, 1, sec])` on seconds divisible by 50 in `run()`, add `'tp'` to the key list on line 52, and assert that the joined `tp` rows equal the full list, the way `health` and `stats` are checked.

- [ ] **Step 2: Run them to see them fail**

Run: `node --test test/sample.test.js test/segments.test.js`
Expected: FAIL: `recordTp` is not exported, `tp` is undefined.

- [ ] **Step 3: Implement** `recordTp` and the `sampleSecond` change in `src/sample.js`, export `NO_HANDLE` (keep `isIllusion` using it), and add `'tp'` to `PLAYER_ROWS` in `src/segments.js`.

- [ ] **Step 4: Run the parser's tests**

Run: `npm test`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/sample.js src/segments.js test/sample.test.js test/segments.test.js
git commit -m "Record TP scroll rows per player and stream them like health and stats"
```

### Task 2: Read slot 15 in the parse; version 3; check on the real replay

**Files:**
- Modify: `src/parse.js` (hero entities by player, TP read before `sampleSecond`, `tp` in the output map at line 76, the `samples` comment at line 48)
- Modify: `src/version.js` (3, with the reason in its comment)
- Modify: `src/cache.js` (`isOutdated` also needs `Array.isArray(p.tp)`; its doc comment names the TP)
- Test: `test/cache.test.js`

**Interfaces:**
- Consumes: `sampleSecond(..., tp)`, `NO_HANDLE` from Task 1.
- Produces: each output player has `tp: Array<[second, charges, cooldownEnd]>`.

- [ ] **Step 1: Write the failing test** in `test/cache.test.js`: `isOutdated` is true for an entry at `RESULT_VERSION` whose player has no `tp`, and false once the player has `tp: []`. Add `tp: []` to the existing entries in that file so they stay up to date.

- [ ] **Step 2: Run it to see it fail**

Run: `node --test test/cache.test.js`
Expected: FAIL on the missing-`tp` case.

- [ ] **Step 3: Implement**
  - `version.js`: `RESULT_VERSION = 3`; the comment adds "3: the TP scroll per player".
  - `cache.js`: `isOutdated` checks `tp` next to `health` and `stats`.
  - `parse.js`: keep `heroes: Map<playerId, Entity>`, set where `latest` is set (real heroes only, after the illusion check). In pass 2, before `sampleSecond`, build the `tp` map: for each hero, read `m_Inventory.m_hItems.0015` with `tryGetField`; when it isn't `NO_HANDLE`, resolve it with `parser.getDemo().getEntityByHandle(handle)`. If the item's class is `CDOTA_Item_TeleportScroll`, use `{ charges: m_iCurrentCharges, cooldownLeft: m_fCooldown }`, else `{ charges: 0, cooldownLeft: 0 }`. Skip a hero whose slot field is undefined. Read at sample time, not on hero events: the item entity changes without the hero changing.

- [ ] **Step 4: Run the parser's tests**

Run: `npm test`
Expected: all pass.

- [ ] **Step 5: Check on the real replay.** Write a scratch script outside the repo that runs `parseReplay(fs.createReadStream('C:/Users/lucas/Developer/DOTA/9060754588_39970878.dem'))` and prints each player's `heroName` and `tp`.
Expected:
  - `version` is 3;
  - every player has `tp` rows starting at second 0 with 1 charge;
  - Keeper of the Light (player 0) has rows near `[327, 2, 407]`, `[330, 1, 407]`, an empty row near 414, and a row near `[529, 1, 575]` (each within a second);
  - each player has dozens of rows, not hundreds.

- [ ] **Step 6: Commit**

```bash
git add src/parse.js src/version.js src/cache.js test/cache.test.js
git commit -m "Read each hero's TP slot every sampled second; RESULT_VERSION 3"
```

- [ ] **Step 7: Parser PR and deploy.** Push, open a PR (`--assignee @me`, `- [ ] uat`, the replay check's output, the spec and plan links, "How we got here"). After the merge question is answered, deploy with the redeploy command in the `parser_service` memory. That deploy changes the live service, so ask before running it. Then confirm that `GET /positions/9060754588` returns `version: 3` with `tp` rows.

### Task 3: App data: types, joining, `tpAt`

**Files:**
- Modify: `src/api/positions.ts` (`tp?` on players)
- Modify: `src/utils/positionsStream.ts` (`joinSegment` joins `tp`)
- Create: `src/utils/tp.ts`
- Test: `src/utils/tp.test.ts`, `src/utils/positionsStream.test.ts`

**Interfaces:**
- Produces: `export type TpRow = [number, number, number]` and `export function tpAt(rows: TpRow[] | undefined, sec: number): { charges: number; cooldownLeft: number } | null` in `src/utils/tp.ts`, built on `sampleAt` from `./progress`. `cooldownLeft = Math.max(0, row[2] - sec)`.
- Produces: `export const TP_COOLDOWN = 80` in `src/utils/tp.ts`.
- Produces: `Positions.players[].tp?: TpRow[]` (`// [second, charges, cooldownEnd]; missing in older parses`).

- [ ] **Step 1: Write the failing tests** in `src/utils/tp.test.ts`:

```ts
const rows: TpRow[] = [[0, 1, 0], [327, 2, 407], [330, 1, 407], [414, 0, 414], [529, 1, 575]]

it('is null with no rows or before the first', () => {
  expect(tpAt(undefined, 100)).toBeNull()
  expect(tpAt([[5, 1, 5]], 2)).toBeNull()
})
it('counts the cooldown down from the row it is in', () => {
  expect(tpAt(rows, 327)).toEqual({ charges: 2, cooldownLeft: 80 })
  expect(tpAt(rows, 370)).toEqual({ charges: 1, cooldownLeft: 37 })
})
it('is ready once the end has passed', () => {
  expect(tpAt(rows, 410)).toEqual({ charges: 1, cooldownLeft: 0 })
})
it('gives 0 charges while the slot is empty', () => {
  expect(tpAt(rows, 450)).toEqual({ charges: 0, cooldownLeft: 0 })
})
it('carries what is left onto a scroll bought mid-cooldown', () => {
  expect(tpAt(rows, 529)).toEqual({ charges: 1, cooldownLeft: 46 })
})
```

In `positionsStream.test.ts`: joining two segments concatenates `tp`, and a player with no `tp` in either segment ends up with `tp: []`.

- [ ] **Step 2: Run them to see them fail**

Run: `npx vitest run src/utils/tp.test.ts src/utils/positionsStream.test.ts`
Expected: FAIL: `./tp` not found; `tp` not joined.

- [ ] **Step 3: Implement** `src/utils/tp.ts`, the `tp?` type, and `tp: [...(before.tp ?? []), ...(p.tp ?? [])]` in `joinSegment`.

- [ ] **Step 4: Run the app's tests and types**

Run: `npm test && npx tsc -b`
Expected: all pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/api/positions.ts src/utils/positionsStream.ts src/utils/positionsStream.test.ts src/utils/tp.ts src/utils/tp.test.ts
git commit -m "Join the parser's TP rows and read them at a second"
```

### Task 4: The TP slot on the card

**Files:**
- Modify: `src/pages/MatchPage.tsx:76-102` (`tpBySlot`, like `statsBySlot`, with `NO_TP` when not loaded at the second)
- Modify: `src/components/MatchDetail/TeamSidebar.tsx` (prop `tpBySlot`; `PlayerCard` gets `tp: ReturnType<typeof tpAt>`; a `TpSlot` after Neutral on the Backpack row)

**Interfaces:**
- Consumes: `tpAt`, `TP_COOLDOWN`, `TpRow` from Task 3.
- Produces: `TeamSidebar` prop `tpBySlot: Map<number, TpRow[]>` keyed by `player_slot` (parser id < 5 → id; else id − 5 + 128, as `statsBySlot` does).

- [ ] **Step 1: Implement**
  - Pass `tpAt(tpBySlot.get(p.player_slot), parserSec)` to each `PlayerCard`.
  - When it is `null`, show nothing (no label, no slot).
  - Otherwise show the label "TP" (styled like "Neutral") and a `TpSlot` at `itemSize`:
    - charges > 0: `ItemIcon` with key `tpscroll` (image and name from `itemMap`);
    - charges > 1: the count in the bottom-right corner;
    - `cooldownLeft > 0`: a dark conic-gradient sweep over the icon covering `min(1, cooldownLeft / TP_COOLDOWN)` of the circle clockwise, plus `Math.ceil(cooldownLeft)` centred;
    - charges 0: the empty slot (`ItemIcon` with `'0'`), dimmed.
  - The title gives the state, e.g. "Town Portal Scroll ×2, 37 s left" or "No TP scroll".

- [ ] **Step 2: Build and test**

Run: `npm test && npm run build && npm run lint`
Expected: all pass.

- [ ] **Step 3: See it working.** With the deployed parser (Task 2, Step 7) and `npm run dev`, open match 9060754588 in the proof Chrome (`ai-playbook/tools/ui-proof`), turn on live positions, play from 5:20 to 7:00, and record a GIF of Keeper of the Light's card. Expected: 2 charges, the sweep starting at 5:27, then 1 charge at 5:30, counting down to ready at about 6:47.

- [ ] **Step 4: Commit**

```bash
git add src/pages/MatchPage.tsx src/components/MatchDetail/TeamSidebar.tsx
git commit -m "Show the TP scroll and its cooldown on the player cards"
```

- [ ] **Step 5: App PR.** Push and open a PR (`--assignee @me`, `- [ ] uat`, the GIF in the body, links to the spec, plan and parser PR, "How we got here"). It merges only after the parser is deployed.
