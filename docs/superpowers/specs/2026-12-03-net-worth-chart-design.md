# Net worth stacked bar charts beside the map

Issue: #28

## Intent

On the match page, show how each team's net worth grew over the match, split by hero, at the top
of each team's column beside the map. The hero cards shrink a little to make room.

## Decided (by the person)

- **Whole match, per minute:** one column per minute, each column stacked by hero (not a single
  bar for the slider's second).
- One chart per team, above that team's hero cards.

## Approaches

- **Hand-drawn SVG (chosen, my call):** like `MatchMap`'s overlays. No new dependency, full
  control of size and colours.
- A chart library (Recharts, visx): one component doesn't justify the dependency and the bundle.
- Canvas: no gain at ≤ 90 columns × 5 segments, and harder to test and to give tooltips.

## Design (my calls, open to correction)

- **Data:** `networth_t ?? gold_t` per player, index = minute (already used by the cards). Pure
  function `netWorthColumns(players)` → per minute, five values in slot order; tested.
- **Scale:** both teams share one y-scale (the larger team's highest total), so a lead shows as a
  taller chart. A light label gives the top value (e.g. `40k`).
- **Colours:** each segment in the hero's map colour from `buildColorMap`, slot 1 at the bottom.
  Heroes hidden on the map (card toggled off) stay in the chart, so totals stay true.
- **Slider:** a vertical line at the slider's minute; columns after it are dimmed. Clicking a
  column seeks to that minute.
- **Hover:** a tooltip with the minute, each hero's net worth and the team total.
- **Size:** fixed height (~80 px) at the top of the sidebar, under the team header. The cards'
  existing fit-to-height scaling shrinks them to make room.
- **No data** (match not parsed, no `networth_t`/`gold_t`): no chart; the existing
  "Match not parsed" note stays.

## Non-goals

- No change to dota-parser: net worth is already in OpenDota's data.
- No per-second resolution; OpenDota gives net worth per minute.
