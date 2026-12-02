# Map-first match page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/match/:id` opens on a big, screen-filling map with Radiant and Dire player sidebars, replacing the tabbed page.

**Architecture:** Split `MapHeatmap.tsx` into a size-aware `MatchMap` (map + overlays + slider), a `TeamSidebar`/`PlayerCard` pair, and pure helpers for slider-time stats. `MatchPage` owns `currentSec` and the visible-hero set and lays the three out in a grid.

**Tech Stack:** React 19, Vite 8, Tailwind 4, TanStack Query; Vitest added for the pure helpers.

**Spec:** `docs/superpowers/specs/2026-12-02-map-first-match-page-design.md`

## Global Constraints
- Radiant sidebar left, Dire sidebar right; cards sorted by `player_slot`.
- K/D/A shown as final totals; gold, XP, LH and items follow the slider.
- Map is square, sized `min(available width, viewport height − top bar − slider)`; every overlay is positioned from the measured size, never a fixed 520.
- Consumables hidden from items (same `CONSUMABLES` set as today).
- Below ~1100px sidebars sit under the map side by side; below ~640px stacked.
- `Scoreboard`, `GoldChart`, `ItemTimeline`, `EventTimeline` and the tab bar are deleted.

## Review Focus
- Unparsed match (no `gold_t`, no `lane_pos`): cards show final gold/LH, XP hidden, the "no position data" overlay shows; nothing throws. → Task 1 tests `statAt` with undefined series.
- Slider beyond a series' length (last minute): value clamps to the last entry. → Task 1 test.
- Window resize while live mode is on: hero icons and towers stay on their spots. → checked in the Task 4 browser run and the GIF.
- All heroes hidden via cards: map still renders, cards dimmed, clicking restores. → Task 4 browser run.
- Parser not configured (`isParserConfigured()` false): no live toggle, heatmap only. → unchanged code path, kept in Task 2.

---

### Task 1: Slider-time stat helpers (+ Vitest)

**Files:**
- Create: `src/utils/matchTime.ts`, `src/utils/matchTime.test.ts`
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)

**Interfaces:**
- Produces: `statAt(series: number[] | undefined, minute: number): number | null` (clamped index; null when series missing/empty), `itemsBoughtBy(log: PurchaseLogEntry[] | undefined, sec: number, limit = 10): PurchaseLogEntry[]` (non-consumables with `time <= sec`, last `limit`), `CONSUMABLES: Set<string>`.

- [ ] **Step 1: Write failing tests:** `statAt([100,200,300], 1) === 200`; `statAt([100,200], 9) === 200`; `statAt(undefined, 3) === null`; `statAt([], 0) === null`; `itemsBoughtBy` drops `tpscroll` and items after `sec`, and keeps only the last 10.
- [ ] **Step 2:** `npm i -D vitest` and run `npm test`; expected FAIL (module not found).
- [ ] **Step 3:** Implement `src/utils/matchTime.ts`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit.

### Task 2: Size-aware `MatchMap`

**Files:**
- Create: `src/components/MatchDetail/MatchMap.tsx`, `src/hooks/useSquareSize.ts`
- Delete: `src/components/MatchDetail/MapHeatmap.tsx` (after Task 4 stops importing it; content moves here)

**Interfaces:**
- Produces: `useSquareSize(): [ref: RefCallback<HTMLDivElement>, size: number]` — ResizeObserver on the container, size = `Math.floor(Math.min(width, height))`.
- Produces: `MatchMap({ match, heroMap, currentSec, onSeek, visible, colorMap })` where `visible: Set<number>`, `colorMap: Map<number,string>`, `onSeek(sec: number)`. Renders map image, heatmap / buildings / live icons from `size`, loading/error overlays, live toggle, slider. Hero icon size scales `Math.round(size / 17)` (30 at 520).
- Produces: `buildColorMap(match): Map<number,string>` exported from `MatchMap.tsx`.

- [ ] **Step 1:** Move map, overlays, live logic, slider and `buildColorMap` from `MapHeatmap.tsx` into `MatchMap.tsx`; replace `MAP_SIZE` with the hook's `size`; drop the hero toggle row and the stats column. Heatmap dot radius scales with size (`3.5 * size / 520`).
- [ ] **Step 2:** `npm run build && npm run lint` → PASS.
- [ ] **Step 3:** Commit.

### Task 3: `TeamSidebar` and `PlayerCard`

**Files:**
- Create: `src/components/MatchDetail/TeamSidebar.tsx`

**Interfaces:**
- Consumes: `statAt`, `itemsBoughtBy` (Task 1).
- Produces: `TeamSidebar({ team: 'radiant' | 'dire', match, heroMap, itemMap, currentSec, visible, onToggle(slot: number), colorMap })`. Header shows team name, score, Victory/Defeat. Card: hero icon, hero + player name, final K/D/A; G/XP/LH at slider minute (final `gold`/`last_hits` and no XP when `gold_t` missing, plus "not parsed — final stats" note once per sidebar); items bought so far. Card is a `<button aria-pressed>`; hidden → `opacity-40`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run build && npm run lint` → PASS.
- [ ] **Step 3:** Commit.

### Task 4: New `MatchPage` layout, delete the old tabs

**Files:**
- Modify: `src/pages/MatchPage.tsx`
- Delete: `Scoreboard.tsx`, `GoldChart.tsx`, `ItemTimeline.tsx`, `EventTimeline.tsx`, `MapHeatmap.tsx`; remove `recharts` / `@types/recharts` if nothing else imports them.

- [ ] **Step 1:** Page is `h-screen flex flex-col`: slim top bar (← Back · Radiant score · date · duration · match id · Dire score, winner coloured), then a grid `xl:grid-cols-[minmax(260px,340px)_1fr_minmax(260px,340px)]` filling the rest; map column `min-h-0` so `useSquareSize` gets the available height; below `xl` the page scrolls, sidebars in a 2-column grid under the map, 1 column below `sm`. State: `currentSec` (starts at `match.duration`), `visible` (all slots).
- [ ] **Step 2:** Delete the old components; `npm test && npm run build && npm run lint` → PASS.
- [ ] **Step 3:** Browser run on `npm run dev` with a parsed match: slider moves stats, card toggles a hero, resize keeps dots on spots, narrow width stacks. Record a GIF.
- [ ] **Step 4:** Commit.
