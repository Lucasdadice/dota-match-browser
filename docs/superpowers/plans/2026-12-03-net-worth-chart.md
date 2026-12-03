# Net worth chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A per-minute net worth column chart, stacked by hero, at the top of each team's sidebar beside the map.

**Architecture:** A pure util turns players' `networth_t ?? gold_t` into per-minute stacks. A hand-drawn SVG component draws them. `MatchView` computes the shared y-max and passes it and a seek handler through `TeamSidebar`. The cards' existing fit-to-height scaling shrinks them.

**Tech Stack:** React 19, TypeScript, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-net-worth-chart-design.md`

## Global Constraints

- No new dependencies; SVG only.
- Segment colours come from `buildColorMap` (slot order, slot 1 at the bottom).
- Both teams share one y-scale: the larger team's highest per-minute total.
- No chart when no player has `networth_t` or `gold_t`.

## Review Focus

- Players with series of different lengths (one disconnected early): missing minutes count as the last value, not 0 (pinned in Task 1).
- One player with no series at all while others have one: that player counts as 0 (Task 1).
- Slider at the very end (`currentSec >= duration`): the last column is current, nothing dimmed past it (Task 2, checked in the browser).
- Click-to-seek converts OpenDota minutes back to the slider's parser seconds (`minute*60 - offset`, clamped to `[0, duration]`) (Task 2).
- Hidden heroes (card toggled off) still count in the chart (Task 2, checked in the browser).

---

### Task 1: `netWorthColumns` util

**Files:**
- Create: `src/utils/netWorth.ts`
- Test: `src/utils/netWorth.test.ts`

**Interfaces:**
- Produces: `netWorthColumns(series: Array<number[] | undefined>): number[][] | null`, where the result is `[minute][playerIndex]`, its length is the longest series, a short series holds its last value, a missing series is 0, and the result is null when every series is missing or empty. Also `columnsMax(cols: number[][] | null): number` (the highest column total, 0 for null).

- [ ] **Step 1: Write failing tests**: `stacks each minute in player order` (`[[0,100,200],[0,50,80]]` gives `[[0,0],[100,50],[200,80]]`); `holds a short series at its last value` (`[[0,100,200],[0,50]]` gives last column `[200,50]`); `counts a missing series as 0`; `returns null with no data` (`[undefined, []]`); `columnsMax` returns `280` for the first case and `0` for null.
- [ ] **Step 2: Run** `npx vitest run src/utils/netWorth.test.ts`. It should fail, because the module doesn't exist yet.
- [ ] **Step 3: Implement** both functions in `src/utils/netWorth.ts`.
- [ ] **Step 4: Run** the same command and expect a pass.
- [ ] **Step 5: Commit** `netWorth: per-minute net worth stacks per team`.

### Task 2: `NetWorthChart` and wiring

**Files:**
- Create: `src/components/MatchDetail/NetWorthChart.tsx`
- Modify: `src/components/MatchDetail/TeamSidebar.tsx` (props + render under the header), `src/pages/MatchPage.tsx` (shared max, seek)

**Interfaces:**
- Consumes: `netWorthColumns` and `columnsMax` from Task 1, and `buildColorMap`.
- Produces: `NetWorthChart({ columns: number[][], colors: string[], max: number, currentSec: number, onSeekMinute: (minute: number) => void, labels: string[] })`. `TeamSidebar` gets the new props `netWorthMax: number` and `onSeekMinute: (minute: number) => void`.

- [ ] **Step 1: Chart.** The SVG is 80 px tall at full width (viewBox `columns.length × 80`, `preserveAspectRatio="none"`, with a 1-unit gap between columns when the width allows). Each column is stacked rects in the player colours. Columns after `floor(currentSec/60)` get opacity 0.3. A white line marks `currentSec/60`. The top value shows in the top-left corner via `formatGold(max)`. Hover shows an absolutely positioned tooltip: `mm'`, the hero names with their `formatGold` values, and the total. Clicking a column calls `onSeekMinute(i)`.
- [ ] **Step 2: Wire it up.** `MatchView` computes the columns for both teams, sets `netWorthMax = max(columnsMax(r), columnsMax(d))`, and seeks with `setCurrentSec(clamp(minute*60 - offset, 0, duration))`. `TeamSidebar` renders the chart under the header when its columns aren't null. The chart's `currentSec` is the OpenDota second (`currentSec + offset`).
- [ ] **Step 3: Verify.** `npm run build`, `npm run lint` and `npm test` all pass.
- [ ] **Step 4: Browser check** at xl on a parsed match. Both charts show, the cards still fit without scrolling, the line follows the slider and Play, a click seeks there, and the tooltip shows the right values. Record a GIF.
- [ ] **Step 5: Commit** `match page: net worth chart per team beside the map`.
