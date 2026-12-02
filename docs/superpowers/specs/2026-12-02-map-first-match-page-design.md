# Map-first match page: short design

## Intent
The person: "the DOTA site looks like shit, i want the map to be the main landing page on a match,
we can scrap the rest, i want the map bigger and the stats displayed in two sidebars."
Opening a match should land on a big map, with the stats beside it, and nothing else.

## Goals
- `/match/:id` shows the map straight away; no tabs.
- The map is as big as the screen allows: a square that fills the height under a slim score bar.
- Two sidebars: **Radiant on the left, Dire on the right** (layout A, chosen by the person).

## Non-goals
- No new data sources or parser changes. Live positions and the heatmap keep working as today.
- No mobile-first design; on narrow screens the sidebars stack under the map.

## Anti-goals
- Hero dots, towers or the heatmap drifting off their spots when the map is resized.
- Losing the live-positions toggle or the parser error/loading states.

## Approaches (the person picked A)
- **A. Team sidebars** (picked): five player cards per side; the four other tabs are scrapped.
  Cleanest, and each side of the screen matches a team.
- B. All players left, gold chart + event feed right: keeps more data, crowded left side.
- C. A plus a fold-out drawer with gold chart and events: nothing lost, more to build and keep tidy.

## Design
- **Top bar** (slim, one line): ← Back · Radiant score · duration / date · Dire score; the
  winner highlighted.
- **Centre:** the map, square, sized `min(available width, viewport height − top bar − slider)`.
  Under it the time slider, then the live-positions toggle and its status line.
- **Sidebars:** one card per player, sorted by slot. Each card:
  - hero icon, hero name, player name, final K/D/A;
  - at the slider's time: gold, XP, last hits (from `gold_t`/`xp_t`/`lh_t`; final values when
    the match is not parsed, with a small note as today);
  - items bought so far (consumables hidden), as today.
  - Clicking a card shows/hides that hero on the map (replaces the hero toggle row); a hidden
    hero's card is dimmed.
- **Scrapped:** the tab bar and `Scoreboard`, `GoldChart`, `ItemTimeline`, `EventTimeline`
  (files deleted, as they are used nowhere else).

## Calls I made (check these)
- K/D/A shown as final totals: OpenDota has no timed assists, so a time-following K/D/A would be
  half right.
- The map's size is measured with a `ResizeObserver`, and every overlay (heatmap, buildings, hero
  icons) is positioned from that measured size instead of the fixed 520px.
- Below ~1100px wide, the sidebars go under the map side by side; below ~640px, stacked.

## Left to the builder
- Splitting `MapHeatmap.tsx` (505 lines) into a map component and a sidebar/card component.
- Exact spacing and colours, within the existing dark Tailwind look.

## Proof
`npm run build` and `npm run lint` pass; a GIF of the new page (slider moving, card toggling a
hero, window resize) on the PR.
