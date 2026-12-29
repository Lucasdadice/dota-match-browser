# TP scroll and its cooldown on the player cards

Two repos: `Lucasdadice/dota-parser` (the parser, Cloud Run) and `Lucasdadice/dota-match-browser`
(the app). The parser part ships and is deployed first; the card reads what it sends. This file is
the same in both repos.

## Intent

The player cards should show, at the slider's second, whether a hero has a Town Portal scroll and,
while it is on cooldown, the seconds left, counting down as the match plays. OpenDota can't give
this: it has TP purchase times and a use count for the match, but not when each TP was used.

## Goals

- The parser records each hero's TP slot: charges and when its cooldown ends.
- The card shows a TP slot after Neutral on the Backpack row, where the game puts it:

  ```
  Inventory [ ][ ][ ][ ][ ][ ]
  Backpack  [ ][ ][ ]  Neutral (o)  TP [▓37]²
  ```

  - the TP icon, with the charge count in the corner when there is more than one;
  - while on cooldown, a dark clockwise sweep over the icon and the seconds left;
  - no scroll: an empty, dimmed slot.
- Times are on the slider's own seconds (`parserSec`), like gold and level: no OpenDota offset.

## Non-goals

- Scrolls in the stash (inventory slots 9-14): they aren't on the hero.
- Boots of Travel: unconfirmed which slot they use; no replay with them yet.
- Pauses: the parser's game second runs through pauses, so a paused match is off by the pause,
  as positions already are.

## Anti-goals

- A TP slot on a match the parser hasn't covered, or one parsed before this change: the card
  shows no TP slot rather than a guess.

## What the replay showed

Checked against `9060754588_39970878.dem` with `@deademx/dota2` 5.0.0:

| What | Where | Behaviour |
|---|---|---|
| TP slot | hero `m_Inventory.m_hItems.0015` | Always the TP slot. `16777215` (no entity) when the last scroll is used. |
| Item | `CDOTA_Item_TeleportScroll` | Every hero starts with one. |
| Charges | `m_iCurrentCharges` | Stacked scrolls, 1 to 4 seen. |
| Cooldown | `m_fCooldown` | Seconds **left**, counting down by 0.1 every 0.1 s; 0 when ready. |
| Cooldown length | `m_flCooldownLength` | Usually 80, but sometimes 0: not used. |

- The cooldown starts when the channel starts; the charge drops about 3 s later, when the hero
  lands. Using the last scroll empties the slot instead.
- A scroll bought during a cooldown arrives carrying what's left of it (Keeper of the Light:
  teleported at 495 s, new scroll at 529 s with 46 s left).
- Slots 9 and 10 held TPs on their way by courier: the stash.
- The starting scroll's 100 s cooldown ran out before the horn in this match.

## Approaches

1. **Parser reads the TP slot; the card draws it** (chosen). The only source of use times.
2. Work it out in the app from OpenDota's purchases: gives "bought a TP", never a cooldown.
   Dropped.
3. Parser emits the cooldown's seconds left every game second: about 10x the rows for the same
   picture. Dropped for rows only on change.

## Design

### Parser

- A per-player list, next to `health` and `stats`:
  `tp: Array<[second, charges, cooldownEnd]>`, where `charges` 0 means the slot is empty and
  `cooldownEnd` is the game second the cooldown ends (≤ `second` when ready).
- Read in the per-second sample (`src/sample.js`), from the hero's slot 15 resolved with
  `getEntityByHandle`: `cooldownEnd = second + m_fCooldown`, rounded. A row is pushed only when
  `charges` changes or `cooldownEnd` moves by more than a second, so rounding doesn't add rows
  (my call). Sampling per second keeps it to post-horn seconds, so `eventSecond` isn't needed.
- `tp` joins `PLAYER_ROWS` in `src/segments.js`, so it streams like `health` and `stats`.
- `RESULT_VERSION` goes from 2 to 3, so cached results without `tp` are parsed again.

### App

- `Positions.players[].tp?` in `src/api/positions.ts`, optional like `health` and `stats`.
- A helper, `tpAt(rows, sec)`, gives `{ charges, cooldownLeft }` from the last row at or before
  `sec`, or `null` with no rows. Unit tested.
- `TeamSidebar` passes it to `PlayerCard`, which draws the TP slot only when it isn't `null`.
- The sweep is the cooldown left out of 80 s, clamped to full (my call: `m_flCooldownLength`
  isn't reliable and the 100 s starting cooldown ends before the horn).

## Proof

- Parser: unit tests for the row logic in `test/sample.test.js` and `test/segments.test.js`; a
  run of `parse-local.js` on a real match, where Keeper of the Light's rows match the times above.
- App: unit tests for `tpAt`; a GIF of a card's TP counting down while the match plays, on the PR.

## Left to the builder

- The exact icon key (`tpscroll`) and how the sweep is drawn (a conic gradient is enough).
