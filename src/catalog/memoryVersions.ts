import type { GPU } from './baseCards'

// A larger memory also takes some power and money, and can come out on another day.
const free = new Set<string>(['memory_gb', 'power_w', 'msrp'])

/** Every figure of a card but the size of its memory, with its name, form and chips. What is missing on one side only tells two cards apart. */
const restOf = (g: GPU) =>
  JSON.stringify([
    g.name,
    g.form,
    g.codenames,
    g.mem.replace(/^[\d.]+ GB/, ''),
    Object.entries(g.values).filter(([key, value]) => !free.has(key) && value != null),
  ])

/** Gives the cards that only differ in the size of their memory the id of the first one. */
export function nameMemoryVersions(gpus: GPU[]) {
  const alike = new Map<string, GPU[]>()
  for (const g of gpus) {
    const key = restOf(g)
    alike.set(key, [...(alike.get(key) ?? []), g])
  }
  for (const cards of alike.values()) if (cards.length > 1) for (const g of cards) g.versionOf = cards[0]!.id
}
