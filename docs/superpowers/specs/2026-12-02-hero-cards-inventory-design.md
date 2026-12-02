# Hero cards: fill the space, inventory and backpack: short design

## Intent
The person: "i want the hero components to enlarge and fill out the dead space between the edges and
the map if i make the screen big, and can we make put the backpack slots in a seperate section".
They chose to show the inventory **at the slider's time**, estimated from purchases. They know it
will sometimes be wrong.

## Goals
1. On wide screens (Tailwind `xl`, 1280px+) the sidebars take all the room between the screen edge and the
   map. The cards grow with the sidebar's width (portrait, text, item icons) and share its height,
   so no dead space is left.
2. Each card shows the inventory (6 slots) and, as a separate section, the backpack (3 slots) plus
   the neutral item, all at the slider's time. This replaces the "bought so far" row.

## Non-goals / anti-goals
- No parser or API changes. Exact inventory from the replay is a possible follow-up, outside this
  PR.
- The map must not get smaller than it is today to make room for the cards.

## Approaches (items: the person picked the third)
- Final inventory plus a purchases row: exact, but the slots don't follow the slider.
- Final inventory only: simplest, and it doesn't follow the slider.
- **Inventory at the slider's time, estimated** (picked).

## How the estimate works (`src/utils/inventory.ts`, pure, tested)
- Replay `purchase_log` up to the slider's time. Skip consumables, `tpscroll`, `aghanims_shard`
  and `recipe_*`.
- When an assembled item arrives (it has `components` in the item constants), remove its
  components from the held items. A component that isn't held is matched by an item of the
  **same cost**, such as Band of Elvenskin for the Belt of Strength in Power Treads. Otherwise it
  is skipped.
- Of what is held: the 6 most expensive go in the inventory and the next 3 in the backpack. Any
  beyond 9 are treated as sold, cheapest first.
- Neutral item: exact, from `neutral_item_history` (the latest entry at or before the slider's time).
- At the very end of the match (slider = duration), the card shows the **real** final slots
  (`item_0-5`, `backpack_0-2`, `item_neutral`).
- Before the end, a small "~ estimated" marker, with a tooltip saying why.

## Layout
- At `xl`, the map column is as wide as the map. It is sized from the main area's height with
  container query units, as large as today. The two sidebars split the rest (`minmax(260px, 1fr)`).
- The cards are `flex-1`, sharing the sidebar's height. Inside them, sizes scale with the sidebar's
  measured width: factor = width / 340, kept between 1 and 1.8. The portrait goes 36→64px and the
  item icons 22→40px.
- Below `xl`, nothing changes.

## Proof
Unit tests for the estimate. `npm test`, `npm run build` and `npm run lint` pass. A recording at
2560×1440 and 1600×900, moving the slider.
