import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { matchesOption } from '../src/catalog/filters'
import { inGroup } from '../src/catalog/modelPatterns'

// `npm run check` compiles this file. A misspelt name that compiles again makes a line below an error.
test('a misspelt name does not compile', () => {
  const g = gpus[0]!
  assert.throws(() => {
    // @ts-expect-error a field
    assert(g.values.cuda_core)
  })
  // @ts-expect-error a form
  assert(g.form !== 'consol')
  // @ts-expect-error a category
  assert(g.category !== 'consumr')
  // @ts-expect-error an architecture
  assert(g.arch !== 'Blackwel')
  // @ts-expect-error a state
  assert(g.state.fp32 !== 'derivd')
  // @ts-expect-error an option of a filter
  assert(!matchesOption(g, 'vendor', 'nvida'))
  // @ts-expect-error a group of models
  assert.throws(() => inGroup(g, 'restrictd'))
})

test('only specWriter.ts changes what is known of a card', () => {
  const g = structuredClone(gpus[0]!)
  // @ts-expect-error a value
  g.values.fp32 = 1
  // @ts-expect-error what it rests on
  g.state.fp32 = 'published'
  // @ts-expect-error its sources
  g.evidence.fp32 = []
  // @ts-expect-error cores are only turned on by an unlock, and that has an original
  g.edition = { kind: 'unlockedCores' }
})
