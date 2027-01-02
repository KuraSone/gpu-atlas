import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { memoryOf } from '../src/catalog/gameMemory'
import { scores } from '../src/catalog/games'

const named = (name: string) => gpus.filter((g) => g.name === name)

test('only cards that are alike in everything but the size of the memory are versions of one card', () => {
  for (const name of ['RTX 4060 Ti', 'RTX 5060 Ti', 'RX 9060 XT']) {
    const ids = new Set(named(name).map((g) => g.versionOf))
    assert(ids.size === 1 && !ids.has(undefined), name)
  }
  // Another bus, or other units.
  for (const name of ['RTX 3060', 'RTX 3050', 'RTX 2060', 'RTX 3080', 'RTX 3050 笔记本'])
    for (const g of named(name)) assert.equal(g.versionOf, undefined, g.id)
})

test('a card that a chart lists several times has one row, with the best score', () => {
  const rows = new Set<string>()
  for (const s of scores) {
    const row = [s.test, s.device, s.name, s.detail, s.chip, memoryOf(s)].join(' ')
    assert(!rows.has(row), row)
    rows.add(row)
  }
  const [chip, ...others] = scores.filter((s) => s.test === 'timespy' && s.name === 'Radeon 8060S Graphics')
  assert(chip && !others.length)
  assert(chip.versions!.length > 1)
  assert.equal(chip.score, Math.max(...chip.versions!.map(({ score }) => score)))
  assert.equal(memoryOf(chip), '')
})

test('a test ranks the memory versions of a card once, with the best score', () => {
  const of = (test: string, name: string) => scores.filter((s) => s.test === test && s.name === name)
  const [card, ...others] = of('speedway', 'RTX 4060 Ti')
  assert(card && !others.length)
  assert.equal(memoryOf(card), '8 / 16 GB')
  assert.equal(card.score, Math.max(...card.versions!.map(({ score }) => score)))
  assert(of('timespy', 'RTX 3060').length > 1)
  // No name repeats the size that stands beside it.
  for (const s of scores) assert(!/\dGB/.test(s.name), s.name)
  const keys = scores.map((s) => s.test + s.card)
  assert.equal(new Set(keys).size, keys.length)
})
