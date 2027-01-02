import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { at } from '../src/lib/at'
import { entriesOf, keysOf } from '../src/lib/keys'
import { attributes, isMetric, metrics, type Field } from '../src/catalog/fields'
import { sparsePairs } from '../src/catalog/nvidia'
import { hideFrom, keepShown, limitTo, unchoose, everything, type Shown } from '../src/catalog/shown'
import { Status } from '../src/catalog/status'
import { Policy, writeSpec } from '../src/catalog/specWriter'
import { firstSharing, nextSharing, type Sharing, type View } from '../src/lib/sharing'
import { say } from '../src/i18n/messages'
import type { GPU } from '../src/catalog/assemble'

// Every case of a small world is tried, or every card there is. That leaves no case out, as examples would.
const subsets = <T>(all: T[]) =>
  Array.from({ length: 2 ** all.length }, (_, n) => all.filter((_, i) => n & (2 ** i)))

test('hiding a row takes its cards off the list and nothing else', () => {
  const all = ['a', 'b', 'c', 'd']
  const chosen = subsets(all).flatMap((ids): Shown[] => [limitTo('only', ids), limitTo('hidden', ids)])
  const kept = (shown: Shown) => keepShown(all, shown, (id) => id)
  for (const shown of chosen)
    for (const row of subsets(all)) {
      const where = JSON.stringify([shown, row])
      const rest = kept(shown).filter((id) => !row.includes(id))
      // A list that is limited to nothing would be empty, so the last chosen card takes the limit along.
      const last = shown.mode === 'only' && !rest.length
      assert.deepEqual(kept(hideFrom(shown, row)), last ? all : rest, where)
      if (last) assert.equal(hideFrom(shown, row), everything, where)
      const back = all.filter((id) => kept(shown).includes(id) || row.includes(id))
      if (shown.mode === 'hidden') assert.deepEqual(kept(unchoose(shown, row)), back, where)
    }
})

test('a write keeps a value, its state, its sources and its formula in step', () => {
  const fixture = (): GPU => ({
    ...at(gpus, 0),
    codenames: ['test'],
    edition: undefined,
    ...{ values: {}, state: {}, evidence: {}, sourceCategories: {} },
    ...{ attrs: undefined, calculations: undefined },
  })
  const empty = new Set<Status>([Status.not_applicable, Status.unpublished])
  const entries = Object.values(Status).flatMap((status) =>
    [null, 0, NaN, 5, 'text'].flatMap((value) =>
      [undefined, '{formula.fp32}'].map((formula) => ({
        value,
        status,
        formula,
        sources: ['https://x.org'],
      })),
    ),
  )
  const write = (g: GPU, key: Field, entry: (typeof entries)[number], policy: Policy) => {
    try {
      return writeSpec(g, key, entry, policy)
    } catch {
      return undefined
    }
  }
  const pairs = entries.flatMap((first) => entries.map((second) => [first, second] as const))
  for (const key of ['fp32', 'pcie'] as const)
    for (const [first, second] of pairs)
      for (const policy of Object.values(Policy)) {
        const g = fixture()
        write(g, key, first, 'override')
        write(g, key, second, policy)
        const where = JSON.stringify([key, first, second, policy])
        const value = key === 'fp32' ? g.values.fp32 : g.attrs?.pcie
        const state = g.state[key]
        assert.equal(key === 'fp32' ? g.attrs?.fp32 : g.values.pcie, undefined, where)
        assert.equal(value != null, state !== undefined && !empty.has(state), where)
        assert.equal(value != null, g.sourceCategories[key] !== undefined, where)
        if (key === 'fp32' && value != null) assert(Number(value) > 0, where)
        if (g.calculations?.[key]) assert.equal(state, 'derived', where)
      }
})

test('every calculated figure still follows from the figures it names, and brings their sources along', () => {
  const ratio = (g: GPU, key: Field, n = 1) => g.values.fp32! * (key === 'fp64' ? 1 / n : n)
  // By the message that explains a figure: what goes in, and how.
  const rules: Record<string, [inputs: Field[], value: (g: GPU, key: Field, n: number) => number]> = {
    officialFp32: [
      ['cuda_cores', 'boost_mhz'],
      (g) => (g.values.cuda_cores! * g.values.boost_mhz! * 2) / 1e6,
    ],
    officialBandwidth: [['mem_rate', 'bus_bits'], (g) => (g.values.mem_rate! * g.values.bus_bits!) / 8],
    officialMemRate: [
      ['bandwidth_GBps', 'bus_bits'],
      (g) => (g.values.bandwidth_GBps! * 8) / g.values.bus_bits!,
    ],
    memRate: [['bandwidth_GBps', 'bus_bits'], (g) => (g.values.bandwidth_GBps! * 8) / g.values.bus_bits!],
    officialSm: [['cuda_cores'], (g, _, n) => g.values.cuda_cores! / n],
    officialTensor: [['sm'], (g, _, n) => g.values.sm! * n],
    officialRt: [['sm'], (g) => g.values.sm!],
    officialFp64: [['fp32'], ratio],
    fp64Ratio: [['fp32'], ratio],
    seriesRatio: [['fp32'], ratio],
    boostClockRatio: [['fp32'], ratio],
    whitepaperRatio: [['fp32'], ratio],
    int4FromInt8: [['int8'], (g) => 2 * g.values.int8!],
  }
  const seen = new Set<string>()
  for (const g of gpus) {
    // What an unlocked card did not change is explained by the original.
    if (g.edition) continue
    for (const [key, text] of entriesOf(g.calculations ?? {})) {
      const [, id = '', n] = text.match(/^\{formula\.(\w+)(?:\|([\d.]+))?/) ?? []
      const dense = sparsePairs.find(([sparse]) => sparse === key)?.[1]
      const rule =
        text === say('formula.sparse') && dense
          ? ([[dense], (g: GPU) => 2 * g.values[dense]!] satisfies (typeof rules)[string])
          : rules[id]
      if (!rule) continue
      seen.add(id)
      const [inputs, value] = rule
      const expected = value(g, key, Number(n))
      const found = Number(g.values[key] ?? g.attrs?.[key])
      // Most are written down rounded. These two are not, so a stale input shows.
      const exact = id === 'sparse' || key === 'fp64'
      const off = Math.abs(found - expected)
      assert(exact ? off < 0.0006 : off < expected * 0.006, `${g.id} ${key} ${found}, not ${expected}`)
      for (const input of inputs)
        for (const url of g.evidence[input] ?? [])
          assert(g.evidence[key]?.includes(url), `${g.id} ${key} lacks a source of ${input}: ${url}`)
    }
  }
  assert.deepEqual([...seen].toSorted(), [...keysOf(rules), 'sparse'].toSorted())
})

test('what is known of every card is whole', () => {
  const names = new Set<string>()
  for (const g of gpus) {
    const label = g.name + ' · ' + g.detail
    assert(!names.has(label), 'Two cards look the same: ' + label)
    names.add(label)
    assert.equal(
      g.mem,
      g.values.memory_gb + ' GB' + (g.attrs?.memory_type ? ' ' + g.attrs.memory_type : ''),
      g.id,
    )
    if (g.state.tf32 === 'same_clock' || g.state.fp32 === 'same_clock')
      assert.equal(g.values.tf32, g.values.fp32, g.id)
    for (const key of keysOf({ ...metrics, ...attributes })) {
      const where = g.id + ' ' + key
      const value = isMetric(key) ? g.values[key] : g.attrs?.[key]
      assert.equal(
        isMetric(key) ? g.attrs?.[key] : (g.values as Record<string, unknown>)[key],
        undefined,
        where,
      )
      const state = g.state[key]
      assert.equal(value != null, !!state && state !== 'not_applicable' && state !== 'unpublished', where)
      assert.equal(value != null, !!g.sourceCategories[key], where)
      if (value == null) continue
      assert(g.evidence[key]?.length, where)
      if (typeof value === 'number') assert(value > 0, where)
    }
  }
})

test('no event brings a shared picture into a state that contradicts itself', () => {
  const views = [0, 1].map((start): View => ({ data: { title: '', sections: [] }, start, size: 1 }))
  const drawn = { url: 'a', file: new File([], 'a') }
  const events = views.flatMap(
    (view) =>
      [
        { type: 'change', view },
        { type: 'drawn', of: view, drawn },
        { type: 'failed', of: view },
        { type: 'noticed', of: view, notice: { kind: 'copied' } },
        { type: 'noticed', of: view, notice: { kind: 'failed', text: 'x' } },
      ] as const,
  )
  const key = ({ view, picture, notice }: Sharing) =>
    [views.indexOf(view), picture.state, !!picture.last, notice?.kind].join()
  const first = firstSharing(at(views, 0))
  const reached = new Map([[key(first), first]])
  for (const now of reached.values())
    for (const event of events) {
      const next = nextSharing(now, event)
      if (event.type !== 'change' && event.of !== now.view) assert.equal(next, now)
      if (next.picture.state === 'ready') assert(next.picture.last)
      if (next.notice) assert.equal(next.picture.state, 'ready', key(next))
      if (!reached.has(key(next))) reached.set(key(next), next)
    }
  assert.equal(reached.size, 14)
})
