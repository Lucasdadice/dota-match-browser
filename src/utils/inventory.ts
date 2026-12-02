import type { Item, PurchaseLogEntry } from '../api/types'
import { CONSUMABLES } from './matchTime'

export interface NeutralHistoryEntry {
  time: number
  item_neutral: string
}

export interface InventoryInput {
  purchaseLog: PurchaseLogEntry[] | undefined
  neutralHistory: NeutralHistoryEntry[] | undefined
  /** Slider time, in seconds. */
  sec: number
  duration: number
  /** Item ids at the end of the match (0 = empty slot). */
  final: { items: number[]; backpack: number[]; neutral: number }
  itemMap: Map<string, Item> | undefined
}

export interface Inventory {
  /** Item keys; null = empty slot. Always 6 long. */
  items: (string | null)[]
  /** Always 3 long. */
  backpack: (string | null)[]
  neutral: string | null
  /** True when these are OpenDota's real final slots, false when estimated from purchases. */
  exact: boolean
}

/** Purchases that never sit in a slot (used up, or a separate TP slot). */
const NOT_HELD = new Set([...CONSUMABLES, 'tango', 'aghanims_shard'])

const INVENTORY_SLOTS = 6
const BACKPACK_SLOTS = 3

/**
 * What a hero carries at `sec`. At the end of the match this is OpenDota's real final inventory;
 * before that it is an estimate from the purchase log: finished items replace their parts, the
 * six most expensive held items fill the inventory and the next three the backpack, and anything
 * beyond nine counts as sold. The neutral item is exact at any time (from its history).
 */
export function estimateInventory(input: InventoryInput): Inventory {
  const { sec, duration, itemMap } = input
  const neutral = neutralAt(input.neutralHistory, sec)

  if (sec >= duration) {
    const keyOf = idToKey(itemMap)
    const slot = (id: number) => (id ? keyOf.get(id) ?? null : null)
    return {
      items: padTo(input.final.items.map(slot), INVENTORY_SLOTS),
      backpack: padTo(input.final.backpack.map(slot), BACKPACK_SLOTS),
      neutral: slot(input.final.neutral) ?? neutral,
      exact: true,
    }
  }

  const cost = (key: string) => itemMap?.get(key)?.cost ?? 0
  const held: string[] = []
  for (const p of input.purchaseLog ?? []) {
    if (p.time > sec) continue
    if (NOT_HELD.has(p.key) || p.key.startsWith('recipe_')) continue
    removeParts(held, itemMap?.get(p.key)?.components ?? [], cost)
    held.push(p.key)
  }

  // Stable sort: equal-cost items keep purchase order.
  const ranked = [...held].sort((a, b) => cost(b) - cost(a)).slice(0, INVENTORY_SLOTS + BACKPACK_SLOTS)
  return {
    items: padTo(ranked.slice(0, INVENTORY_SLOTS), INVENTORY_SLOTS),
    backpack: padTo(ranked.slice(INVENTORY_SLOTS), BACKPACK_SLOTS),
    neutral,
    exact: false,
  }
}

/** Removes a finished item's parts from `held`: exact matches first, then a held item of the same cost. */
function removeParts(held: string[], parts: string[], cost: (key: string) => number) {
  const missing: string[] = []
  for (const part of parts) {
    const i = held.indexOf(part)
    if (i >= 0) held.splice(i, 1)
    else missing.push(part)
  }
  for (const part of missing) {
    const c = cost(part)
    if (c <= 0) continue
    const i = held.findIndex((k) => cost(k) === c)
    if (i >= 0) held.splice(i, 1)
  }
}

function neutralAt(history: NeutralHistoryEntry[] | undefined, sec: number): string | null {
  let current: string | null = null
  for (const h of history ?? []) {
    if (h.time <= sec) current = h.item_neutral
  }
  return current
}

function idToKey(itemMap: Map<string, Item> | undefined): Map<number, string> {
  const out = new Map<number, string>()
  for (const [key, item] of itemMap ?? []) {
    if (!/^\d+$/.test(key)) out.set(item.id, key)
  }
  return out
}

function padTo(slots: (string | null)[], n: number): (string | null)[] {
  return Array.from({ length: n }, (_, i) => slots[i] ?? null)
}
