import { describe, expect, it } from 'vitest'
import type { Item } from '../api/types'
import { estimateInventory, type InventoryInput } from './inventory'

const ITEMS: Record<string, Item> = {
  boots: { id: 29, dname: 'Boots of Speed', cost: 500, components: null },
  gloves: { id: 25, dname: 'Gloves of Haste', cost: 450, components: null },
  belt_of_strength: { id: 13, dname: 'Belt of Strength', cost: 450, components: null },
  boots_of_elves: { id: 18, dname: 'Band of Elvenskin', cost: 450, components: null },
  power_treads: { id: 63, dname: 'Power Treads', cost: 1400, components: ['boots', 'gloves', 'belt_of_strength'] },
  branches: { id: 16, dname: 'Iron Branch', cost: 50, components: null },
  blight_stone: { id: 240, dname: 'Blight Stone', cost: 300, components: null },
  mithril_hammer: { id: 151, dname: 'Mithril Hammer', cost: 1600, components: null },
  ogre_axe: { id: 22, dname: 'Ogre Axe', cost: 1000, components: null },
  black_king_bar: { id: 116, dname: 'Black King Bar', cost: 4050, components: ['mithril_hammer', 'ogre_axe'] },
  hyperstone: { id: 54, dname: 'Hyperstone', cost: 2000, components: null },
  blink: { id: 1, dname: 'Blink Dagger', cost: 2250, components: null },
  chipped_vest: { id: 1584, dname: 'Chipped Vest', cost: 0, components: null },
  gunpowder_gauntlets: { id: 1860, dname: 'Gunpowder Gauntlets', cost: 0, components: null },
}

function itemMap(): Map<string, Item> {
  const map = new Map<string, Item>()
  for (const [key, item] of Object.entries(ITEMS)) {
    map.set(key, item)
    map.set(String(item.id), item)
  }
  return map
}

function input(over: Partial<InventoryInput>): InventoryInput {
  return {
    purchaseLog: [],
    neutralHistory: [],
    sec: 600,
    duration: 2000,
    final: { items: [0, 0, 0, 0, 0, 0], backpack: [0, 0, 0], neutral: 0 },
    itemMap: itemMap(),
    ...over,
  }
}

const buy = (time: number, key: string) => ({ time, key })

describe('estimateInventory', () => {
  it('replaces the parts with the finished item', () => {
    const inv = estimateInventory(input({
      purchaseLog: [buy(10, 'boots'), buy(20, 'gloves'), buy(30, 'belt_of_strength'), buy(30, 'power_treads')],
    }))
    expect(inv.items).toEqual(['power_treads', null, null, null, null, null])
    expect(inv.backpack).toEqual([null, null, null])
  })

  it('counts a missing part as an item of the same cost', () => {
    const inv = estimateInventory(input({
      purchaseLog: [buy(10, 'boots'), buy(20, 'gloves'), buy(30, 'boots_of_elves'), buy(30, 'power_treads')],
    }))
    expect(inv.items.filter(Boolean)).toEqual(['power_treads'])
  })

  it('skips consumables, teleports, shards and recipes', () => {
    const inv = estimateInventory(input({
      purchaseLog: [buy(0, 'tango'), buy(0, 'tpscroll'), buy(5, 'aghanims_shard'), buy(6, 'recipe_black_king_bar'), buy(7, 'blink')],
    }))
    expect(inv.items.filter(Boolean)).toEqual(['blink'])
  })

  it('ignores purchases after the slider time', () => {
    const inv = estimateInventory(input({ sec: 100, purchaseLog: [buy(50, 'boots'), buy(101, 'blink')] }))
    expect(inv.items.filter(Boolean)).toEqual(['boots'])
  })

  it('puts the 6 most expensive in the inventory and the next ones in the backpack', () => {
    const inv = estimateInventory(input({
      purchaseLog: [
        buy(1, 'branches'), buy(2, 'blight_stone'), buy(3, 'gloves'), buy(4, 'boots'),
        buy(5, 'ogre_axe'), buy(6, 'mithril_hammer'), buy(7, 'hyperstone'), buy(8, 'blink'),
      ],
    }))
    expect(inv.items).toEqual(['blink', 'hyperstone', 'mithril_hammer', 'ogre_axe', 'boots', 'gloves'])
    expect(inv.backpack).toEqual(['blight_stone', 'branches', null])
  })

  it('drops the cheapest items once more than 9 are held', () => {
    const inv = estimateInventory(input({
      purchaseLog: [
        buy(1, 'branches'), buy(1, 'branches'), buy(2, 'blight_stone'), buy(3, 'gloves'), buy(4, 'boots'),
        buy(5, 'ogre_axe'), buy(6, 'mithril_hammer'), buy(7, 'hyperstone'), buy(8, 'blink'), buy(9, 'boots_of_elves'),
      ],
    }))
    expect(inv.backpack).toEqual(['boots_of_elves', 'blight_stone', 'branches'])
  })

  it('takes the neutral item from its history at the slider time', () => {
    const neutralHistory = [
      { time: 468, item_neutral: 'chipped_vest' },
      { time: 1180, item_neutral: 'gunpowder_gauntlets' },
    ]
    expect(estimateInventory(input({ sec: 100, neutralHistory })).neutral).toBeNull()
    expect(estimateInventory(input({ sec: 500, neutralHistory })).neutral).toBe('chipped_vest')
    expect(estimateInventory(input({ sec: 1500, neutralHistory })).neutral).toBe('gunpowder_gauntlets')
  })

  it('marks the result as an estimate before the end of the match', () => {
    expect(estimateInventory(input({ sec: 600 })).exact).toBe(false)
  })

  it('shows the real final slots at the end of the match', () => {
    const inv = estimateInventory(input({
      sec: 2000,
      purchaseLog: [buy(10, 'boots')],
      final: { items: [116, 0, 1, 0, 0, 0], backpack: [0, 16, 0], neutral: 1860 },
    }))
    expect(inv.exact).toBe(true)
    expect(inv.items).toEqual(['black_king_bar', null, 'blink', null, null, null])
    expect(inv.backpack).toEqual([null, 'branches', null])
    expect(inv.neutral).toBe('gunpowder_gauntlets')
  })

  it('still estimates when the item constants have not loaded', () => {
    const inv = estimateInventory(input({ itemMap: undefined, purchaseLog: [buy(1, 'boots')] }))
    expect(inv.items.filter(Boolean)).toEqual(['boots'])
  })
})

// Regression (#8): the card's item row showed the last 10 purchases (parts and finished items
// mixed), not what the hero carried. Lone Druid, match 9114625019, at 20:00: the real purchase log
// and item constants.
describe('items at slider time, match 9114625019 Lone Druid at 20:00', () => {
  const REAL_ITEMS: Record<string, Item> = {
    blight_stone: { id: 240, dname: 'Orb of Blight', cost: 300, components: null },
    branches: { id: 16, dname: 'Iron Branch', cost: 55, components: null },
    boots: { id: 29, dname: 'Boots of Speed', cost: 500, components: null },
    boots_of_elves: { id: 18, dname: 'Band of Elvenskin', cost: 450, components: null },
    belt_of_strength: { id: 13, dname: 'Belt of Strength', cost: 450, components: null },
    gloves: { id: 25, dname: 'Gloves of Haste', cost: 450, components: null },
    power_treads: { id: 63, dname: 'Power Treads', cost: 1400, components: ['boots', 'gloves', 'belt_of_strength'] },
    mithril_hammer: { id: 8, dname: 'Mithril Hammer', cost: 1600, components: null },
    maelstrom: { id: 166, dname: 'Maelstrom', cost: 2950, components: ['mithril_hammer', 'gloves'] },
    hyperstone: { id: 55, dname: 'Hyperstone', cost: 2000, components: null },
    mjollnir: { id: 158, dname: 'Mjollnir', cost: 5500, components: ['maelstrom', 'hyperstone'] },
    ogre_axe: { id: 21, dname: 'Ogre Axe', cost: 1000, components: null },
  }
  const log = [
    [-89, 'blight_stone'], [-89, 'branches'], [-89, 'branches'], [-89, 'branches'], [-89, 'branches'],
    [-89, 'branches'], [47, 'flask'], [146, 'boots'], [269, 'boots_of_elves'], [269, 'gloves'],
    [302, 'power_treads'], [352, 'gloves'], [522, 'mithril_hammer'], [658, 'maelstrom'],
    [860, 'hyperstone'], [915, 'tpscroll'], [970, 'mjollnir'], [1046, 'tpscroll'], [1047, 'ogre_axe'],
    [1195, 'mithril_hammer'], [1313, 'black_king_bar'],
  ].map(([time, key]) => ({ time: time as number, key: key as string }))

  const map = new Map<string, Item>(Object.entries(REAL_ITEMS))
  const inv = estimateInventory(input({ sec: 1200, duration: 2207, purchaseLog: log, itemMap: map }))
  const carried = [...inv.items, ...inv.backpack].filter(Boolean)

  it('shows the finished items the hero carries', () => {
    expect(carried).toContain('mjollnir')
    expect(carried).toContain('power_treads')
  })

  it('does not show parts that went into a finished item', () => {
    for (const part of ['gloves', 'boots', 'boots_of_elves', 'maelstrom', 'hyperstone']) {
      expect(carried).not.toContain(part)
    }
  })
})
