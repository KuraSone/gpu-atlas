import { isModded, unlockedFrom } from '../src/catalog/editions'
import assert from 'node:assert/strict'
import { inspectField } from '../src/catalog/audit'
import { test } from 'vitest'
import { gpus } from '../src/catalog/data'
import { detailed } from '../src/catalog/details'
import { groups, options, optionsOf, emptyFilters, matchesOption } from '../src/catalog/filters'
import { memoryOf } from '../src/catalog/gameMemory'
import { scores, devicesIn, charts } from '../src/catalog/games'
import { kindOf, kinds } from '../src/catalog/hardware'
import { inComputeLadder, inGameLadder, outsideComputeLadder } from '../src/catalog/ladders'
import { everything, hideFrom, keepShown, limitTo, restoreShown, unchoose } from '../src/catalog/shown'
import { filterCatalog } from '../src/catalog/useCatalog'
import { vendorOf, vendors } from '../src/catalog/vendors'
import { at } from '../src/lib/at'
import type { ListedGPU } from '../src/catalog/data'
import type { Group, OptionId, OptionIds, Ticked } from '../src/catalog/filters'
import type { Metric } from '../src/catalog/fields'
import { entriesOf, keysOf } from '../src/lib/keys'
import type { Test } from '../src/catalog/games'
import type { Shown } from '../src/catalog/shown'

test('hiding and choosing cards combine', () => {
  const kept = (shown: Shown) => keepShown(['a', 'b', 'c'], shown, (id) => id).join('')
  assert.equal(kept(everything), 'abc')
  assert.equal(kept(hideFrom(everything, ['a'])), 'bc')
  const chosen = limitTo('only', ['a', 'b'])
  assert.equal(kept(chosen), 'ab')
  assert.equal(kept(hideFrom(chosen, ['a'])), 'b')
  assert.equal(kept(unchoose(unchoose(chosen, ['a']), ['b'])), 'abc')
  assert.equal(limitTo('only', []), everything)
  // @ts-expect-error a limit to no card at all
  const none: Shown = { mode: 'only', ids: [] }
  assert(none)
})

test('a choice from an earlier visit still counts', () => {
  const restore = (saved: unknown) => restoreShown(saved, (id) => id !== 'gone')
  assert.deepEqual(restore({ only: true, ids: ['a', 'gone'] }), { mode: 'only', ids: ['a'] })
  assert.deepEqual(restore({ only: false, ids: ['a'] }), { mode: 'hidden', ids: ['a'] })
  for (const choice of [limitTo('only', ['a']), limitTo('hidden', ['a', 'b']), everything])
    assert.deepEqual(restore(JSON.parse(JSON.stringify(choice))), choice)
  for (const saved of [null, 1, {}, { only: true, ids: ['gone'] }]) assert.equal(restore(saved), everything)
})

test('the compute ladder lists only its architectures', () => {
  assert(!inComputeLadder({ arch: 'Kepler', category: 'consumer', form: 'desktop', codenames: ['GK104'] }))
  assert(!inComputeLadder({ arch: 'Fermi', category: 'consumer', form: 'desktop', codenames: ['GF100'] }))
  assert(!inComputeLadder({ arch: 'Ampere', category: 'consumer', form: 'desktop', codenames: ['GA10F'] }))
  assert(inComputeLadder({ arch: 'Blackwell', category: 'consumer', form: 'desktop', codenames: ['GB202'] }))
  assert(inComputeLadder({ arch: 'RDNA 4', category: 'consumer', form: 'desktop', codenames: ['Navi 48'] }))
  assert(inComputeLadder({ arch: 'CDNA 4', category: 'datacenter', form: 'OAM', codenames: ['MI350'] }))
  assert(inComputeLadder({ arch: 'Xe HPC', category: 'datacenter', form: 'OAM', codenames: ['PVC'] }))
  assert(!inComputeLadder({ arch: 'RDNA 2', category: 'consumer', form: 'desktop', codenames: ['Navi 21'] }))
  assert(
    !outsideComputeLadder('vendor', 'amd') &&
      !outsideComputeLadder('vendor', 'intel') &&
      !outsideComputeLadder('vendor', 'nvidia'),
  )
})

test('the gaming ladder skips unknown tests', () => {
  const [score] = scores
  assert(score && inGameLadder(score) && !inGameLadder({ ...score, test: 'unknown_test' as Test }))
})

test('memory and models do not depend on names', () => {
  for (const score of scores) {
    const renamed = { ...score, name: 'renamed', gpu: score.gpu && { ...score.gpu, name: 'renamed' } }
    assert.equal(memoryOf(renamed), memoryOf(score), score.id)
    for (const { gpu, model } of score.versions ?? [score]) if (gpu) assert.equal(model.productId, gpu.id)
  }
})

test('the newest chart keeps every score', () => {
  const latest = at(charts, 0)
  for (const [test, devices] of Object.entries(latest.scores)) {
    for (const [device, rows] of Object.entries(devices)) {
      const current = scores
        .flatMap((s) => s.versions ?? [s])
        .filter((s) => s.test === test && s.device === device && s.source.url === latest.source.url)
      assert.deepEqual(
        current.map((s) => [s.score, s.watts]).sort(),
        rows.map(({ score, watts }) => [score, watts]).sort(),
        test + ' ' + device,
      )
    }
  }
  assert.deepEqual(devicesIn('steelnomadvulkan'), ['desktop'])
  assert.deepEqual(devicesIn('steelnomad'), ['desktop', 'laptop'])
  const desktop = scores.filter((s) => s.test === 'timespy' && s.device === 'desktop')
  assert.equal(desktop.filter((s) => s.name === 'RTX 4090').length, 1)
  assert(desktop.some((s) => s.source.url !== latest.source.url))
})

test('unlocked cards are twice as fast where the tensor cores were limited, and nowhere else', () => {
  const cards = gpus.filter((g) => g.edition?.kind === 'unlocked')
  assert(cards.length > 0)
  const doubled = new Set(['fp16_acc32', 'bf16_acc32', 'tf32', 'fp8_acc32'])
  for (const g of cards) {
    const base = gpus.find(({ id }) => id === unlockedFrom(g))!
    for (const [key, value] of entriesOf(g.values)) {
      if (/^(fp|bf|tf).*_sparse$/.test(key)) assert.equal(value, null, g.id + ' ' + key)
      else if (doubled.has(key) && base.values[key] != null)
        assert(Math.abs(value! - 2 * base.values[key]) < 0.01, g.id + ' ' + key)
      else assert.equal(value, base.values[key], g.id + ' ' + key)
    }
  }
  for (const query of ['解锁版', 'Unlocked'])
    assert.deepEqual(
      new Set(
        filterCatalog({ ...emptyFilters, scope: [], vendor: [], version: [], query }, 'memory_gb', false)
          .rows,
      ),
      new Set(gpus.filter((g) => unlockedFrom(g))),
    )
  const standard = filterCatalog(
    { ...emptyFilters, scope: [], vendor: [], version: ['standard'] },
    'tf32',
    false,
  )
  assert(standard.rows.every((g) => !unlockedFrom(g)))
})

test('a card with unlocked cores gains units and keeps the memory of the original', () => {
  const cards = gpus.filter((g) => g.edition?.kind === 'unlockedCores')
  assert(cards.length > 0)
  for (const g of cards) {
    const base = gpus.find(({ id }) => id === unlockedFrom(g))!
    const ratio = g.values.cuda_cores! / base.values.cuda_cores!
    const grows = (key: Metric, factor: number) =>
      assert(Math.abs(g.values[key]! / (base.values[key]! * factor) - 1) < 0.015, g.id + ' ' + key)
    for (const key of ['memory_gb', 'bandwidth_GBps', 'bus_bits', 'boost_mhz'] as const)
      assert.equal(g.values[key], base.values[key], g.id + ' ' + key)
    assert(ratio > 1, g.id)
    for (const key of ['codename', 'cuda_cores', 'sm'] as const)
      assert.equal(inspectField(detailed(g), key).kind, 'measured', g.id + ' ' + key)
    assert.equal(g.codenames.length, 1, g.id)
    for (const key of ['sm', 'fp32', 'fp64'] as const) grows(key, ratio)
    for (const key of keysOf(g.values).filter((key) => key.endsWith('_sparse')))
      assert.equal(g.values[key], null, g.id + ' ' + key)
    if (base.values.tensor) {
      for (const key of ['tensor', 'rt', 'int8', 'int4', 'ai_tops'] as const) grows(key, ratio)
      for (const key of ['fp16_acc32', 'bf16_acc32', 'tf32', 'fp8_acc32'] as const)
        if (base.values[key] == null) assert.equal(g.values[key], null, g.id + ' ' + key)
        else grows(key, 2 * ratio)
    }
    // A card can run above its rated boost clock, but a larger gap means that the peak is wrong.
    for (const [key, formula] of entriesOf(detailed(g).calculations!)) {
      const measured = formula.match(/coresTest(?:FullRate)?\|\w+\|[\d.]+\|([\d.]+)/)
      if (measured) assert(+measured[1]! <= g.values[key]! * 1.25, g.id + ' ' + key)
    }
  }
})

test('a card that gets the tensor cores of a larger chip ranks by their full speed', () => {
  const g = gpus.find(
    (g) => g.edition?.kind === 'unlockedCores' && g.edition.of === 'geforce-gtx-1650-desktop-4gb-gddr6',
  )!
  const model = gpus.find(({ id }) => id === 'geforce-rtx-2070-desktop-8gb-gddr6')!
  for (const key of ['cuda_cores', 'sm', 'tensor', 'rt'] as const)
    assert.equal(g.values[key], model.values[key], key)
  assert(Math.abs(g.values.fp16_acc32! / g.values.fp32! - 8) < 0.01)
  // Boards with the larger chip have another power limit than the listed card.
  assert.equal(g.values.power_w, 90)
})

test('processors with large shared memory rank beside graphics cards', () => {
  for (const [query, form, kind] of [
    ['AI Max+ 395', 'apu', 'apu'],
    ['DGX Spark', 'superchip', 'workstation-superchip'],
  ] as const) {
    const filters = { ...emptyFilters, scope: [kind], vendor: [], version: [], query }
    for (const key of ['fp32', 'memory_gb'] as const) {
      const { rows } = filterCatalog(filters, key, true)
      assert(rows.length > 0 && rows.every((g) => g.form === form), query + ' ' + key)
    }
  }
})

test('modified cards are found by any of their names', () => {
  const modified = gpus.filter(isModded).map((g) => g.id)
  assert(modified.length > 0)
  for (const query of ['改装版', '魔改', 'Modified']) {
    const { rows } = filterCatalog(
      { ...emptyFilters, scope: [], vendor: [], version: [], query },
      'fp32',
      false,
    )
    assert.deepEqual(
      rows.map((g) => g.id),
      modified,
      query,
    )
  }
})
// Naming the maker narrows the list, and full product names find the short catalog name.
const search = (query: string) =>
  filterCatalog({ ...emptyFilters, scope: [], vendor: [], version: [], query }, 'fp32', false).rows

test('makers and full product names find their cards', () => {
  for (const [query, vendor] of Object.entries({
    NVIDIA: 'nvidia',
    AMD: 'amd',
    Intel: 'intel',
    Huawei: 'huawei',
    华为: 'huawei',
    'Moore Threads': 'moorethreads',
    摩尔线程: 'moorethreads',
  }))
    assert.deepEqual(
      search(query).map((g) => g.id),
      gpus.filter((g) => vendorOf(g) === vendor).map((g) => g.id),
      query,
    )
  for (const [query, short] of Object.entries({
    'NVIDIA GeForce RTX 4090': 'RTX 4090',
    'AMD Radeon RX 9070': 'RX 9070',
    'Intel Arc B580': 'Arc B580',
    '华为 Atlas 350': 'Atlas 350',
    '摩尔线程 MTT S80': 'MTT S80',
  }))
    assert.deepEqual(search(query), search(short), query)
})

test('console nicknames find consoles, but not in the compute ladder', () => {
  for (const [query, expected] of Object.entries({
    PS5: ['playstation-5-console-16gb-gddr6', 'playstation-5-pro-console-16gb-gddr6'],
    'PS5 Pro': ['playstation-5-pro-console-16gb-gddr6'],
    XSS: ['xbox-series-s-console-10gb-gddr6'],
    XSX: ['xbox-series-x-console-16gb-gddr6'],
    'Switch 1': ['nintendo-switch-console-4gb-lpddr4'],
    SW1: ['nintendo-switch-console-4gb-lpddr4'],
    SW2: ['nintendo-switch-2-console-12gb-lpddr5x'],
    NS2: ['nintendo-switch-2-console-12gb-lpddr5x'],
  })) {
    const specHit = filterCatalog(
      { ...emptyFilters, scope: [], vendor: [], version: [], query },
      'fp32',
      false,
    )
    assert.deepEqual(
      specHit.rows.map((g) => g.id),
      expected,
      query,
    )
    const rankHit = filterCatalog(
      { ...emptyFilters, scope: [], vendor: [], version: [], query },
      'fp32',
      true,
    )
    assert.deepEqual(rankHit.rows, [], 'Console must not appear in compute ladder: ' + query)
  }
})

test('every console has one brand and stays under its chip vendor', () => {
  // Every console has one brand, and stays listed under its chip vendor.
  const byVendor = (...vendor: OptionIds['vendor'][]) =>
    filterCatalog({ ...emptyFilters, scope: [], version: [], vendor }, 'fp32', false).rows
  const consoles = gpus.filter((g) => g.form === 'console').map((g) => g.id)
  const brands = ['playstation', 'xbox', 'nintendo'] as const
  assert.deepEqual(
    byVendor(...brands).map((g) => g.id),
    consoles,
  )
  assert.equal(
    brands.reduce((n, id) => n + byVendor(id).length, 0),
    consoles.length,
  )
  assert.equal(byVendor(...keysOf(vendors)).length, gpus.length)
  for (const id of brands) assert(byVendor(id).length > 0 && outsideComputeLadder('vendor', id), id)
})

test('handhelds stay out of the compute ladder', () => {
  const handhelds = gpus.filter((g) => g.form === 'handheld').map((g) => g.id)
  assert(handhelds.length > 0)
  assert.deepEqual(
    filterCatalog({ ...emptyFilters, scope: ['handheld'], vendor: [], version: [] }, 'fp32', false).rows.map(
      (g) => g.id,
    ),
    handhelds,
  )
  for (const query of ['Steam Deck', 'Radeon 780M', '8840U', 'ROG Ally']) {
    const { rows } = filterCatalog(
      { ...emptyFilters, scope: [], vendor: [], version: [], query },
      'fp32',
      false,
    )
    assert(rows.length > 0 && rows.every((g) => g.form === 'handheld'), query)
    const rank = filterCatalog({ ...emptyFilters, scope: [], vendor: [], version: [], query }, 'fp32', true)
    assert.deepEqual(rank.rows, [], 'Handheld must not appear in compute ladder: ' + query)
  }
})

test('facet counts match an independent count', () => {
  const cases: Partial<Ticked>[] = [
    {},
    { scope: ['desktop', 'laptop', 'apu'], version: ['standard'] },
    { scope: ['PCIe'], video: ['supported'] },
    { rendering: ['conditional'], video: ['off'] },
    { scope: ['desktop', 'laptop'] },
    { version: ['mod'], video: ['off'] },
    { scope: ['handheld'], vendor: ['intel'] },
    { vendor: ['xbox', 'nintendo'] },
    { vendor: ['amd', 'playstation'], scope: ['console'] },
    { vendor: ['amd'], scope: ['OAM', 'superchip'] },
    { vendor: ['huawei', 'intel'], scope: ['NPU'] },
    { vendor: ['intel', 'amd', 'nvidia'], scope: ['laptop'] },
    { arch: ['Ampere'], scope: ['PCIe', 'SXM'], video: ['off', 'on'] },
  ]
  // Independent reference: count each option with its own group removed.
  for (const ranking of [false, true])
    for (const key of ['tf32', 'fp32', 'memory_gb'] as const)
      for (const choice of cases) {
        const filters: Ticked & { query: string } = {
          ...emptyFilters,
          scope: [],
          vendor: [],
          version: [],
          ...choice,
        }
        const result = filterCatalog(filters, key, ranking)
        const candidates = gpus
        const matches = (g: ListedGPU, skip?: Group) =>
          groups.every(
            (k) =>
              k === skip ||
              !filters[k].length ||
              (filters[k] as OptionId[]).some((id) => matchesOption(g, k, id)),
          )
        const eligible = candidates.filter((g) => !ranking || (inComputeLadder(g) && g.values[key] != null))
        assert.equal(
          result.hasMatches,
          candidates.some((g) => matches(g)),
        )
        assert.deepEqual(
          result.rows.map((g) => g.id),
          eligible.filter((g) => matches(g)).map((g) => g.id),
        )
        for (const group of groups) {
          const pool = eligible.filter((g) => matches(g, group))
          const expected = optionsOf(group).map(([id, title]) => ({
            id,
            title,
            count: pool.filter((g) => matchesOption(g, group, id)).length,
          }))
          assert.deepEqual(result.counts.get(group), expected)
        }
      }
})

test('the memory bands hold every card once, from small to large', () => {
  const bands = keysOf(options.memory)
  assert.equal(new Set(bands).size, bands.length)
  const found = bands.map((id) => gpus.filter((g) => matchesOption(g, 'memory', id)))
  assert.equal(found.flat().length, gpus.length)
  let last = 0
  for (const cards of found) {
    const sizes = cards.flatMap((g) => g.values.memory_gb ?? [])
    if (!sizes.length) continue
    assert(Math.min(...sizes) > last)
    last = Math.max(...sizes)
  }
})

test('Apple chips of one generation are faster with more GPU cores', () => {
  const apple = scores.filter((s) => s.test === 'wildlifeextreme' && s.model.name?.startsWith('Apple M'))
  const generations = new Map<string, { cores: number; score: number }[]>()
  for (const { model, score } of apple) {
    const generation = (model.name ?? '').slice(0, 'Apple M1'.length)
    const cores = Number(model.chip?.split('×')[1])
    generations.set(generation, [...(generations.get(generation) ?? []), { cores, score }])
  }
  for (const generation of ['M1', 'M2', 'M3', 'M4', 'M5'])
    assert(generations.has('Apple ' + generation), generation)
  for (const [generation, chips] of generations) {
    // The 9-core M4 is only in tablets without a fan.
    const cooled = chips.filter(({ cores }) => !(generation === 'Apple M4' && cores === 9))
    const byCores = cooled.toSorted((a, b) => a.cores - b.cores).map(({ score }) => score)
    assert.deepEqual(
      byCores,
      byCores.toSorted((a, b) => a - b),
      generation,
    )
  }
})

test('every card has one product type, in its own market segment', () => {
  const found = new Set(gpus.map(kindOf))
  assert.deepEqual([...found].toSorted(), Object.keys(kinds).toSorted())
  for (const g of gpus) assert.equal(at(kinds, kindOf(g)).category, g.category, g.id)
  const kindsNamed = (pattern: RegExp) => [...new Set(gpus.filter((g) => pattern.test(g.name)).map(kindOf))]
  assert.deepEqual(kindsNamed(/^(Ascend|Atlas|Gaudi)/), ['NPU'])
  assert.deepEqual(kindsNamed(/^(B200|B300|H20)$/), ['SXM'])
  assert.deepEqual(kindsNamed(/^(GB200|GH200|Instinct MI300A)$/), ['superchip'])
})
