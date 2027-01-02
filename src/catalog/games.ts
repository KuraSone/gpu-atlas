import benchmarks from '../../data/gaming/benchmarks.json'
import { vendorOf } from './vendors'
import modelData from '../../data/sources/game-models.json'
import { gpus, type ListedGPU } from './data'
import type { Arch } from './architectures'
import { inGameLadder } from './ladders'
import { classifyUrl, type SourceCategory } from './sourceCategories'

type ChartSource = {
  title: string
  author: string
  charts: string
  edited: string
  url: string
}
export type Chart = { source: ChartSource; scores: Record<string, Record<string, Result[]>> }
export const charts = Object.values(
  import.meta.glob<Chart>('../../data/sources/game-scores*.json', { eager: true, import: 'default' }),
).sort(
  (a, b) => b.source.charts.localeCompare(a.source.charts) || b.source.edited.localeCompare(a.source.edited),
)

export const tests = benchmarks.tests
export type Test = keyof typeof tests
export const devices = benchmarks.devices
export type Device = keyof typeof devices
export const brands = benchmarks.brands
export type Brand = keyof typeof brands
type Result = {
  modelId: string
  score: number
  watts?: number
  voltage?: number
  memoryGbps?: number
  // The review this score comes from, when a file gathers several.
  url?: string
}
export type GameModel = {
  label: string
  name?: string
  chip?: string
  productId?: string
  brand?: Brand
  arch?: Arch
  average?: boolean
  starved?: boolean
  nonRayTracing?: boolean
  memoryGB?: number
  memoryRef?: string
  sharedMemory?: boolean
  candidateIds?: string[]
  compareAs?: string
  powerGroup?: string
}
const models = modelData as Record<Device, Record<string, GameModel>>
function resolveResult(device: Device, row: Result) {
  const model = models[device][row.modelId]
  if (!model) throw Error('找不到跑分型号 ' + row.modelId)
  const voltage = row.voltage ? ' ' + row.voltage + 'V' : ''
  const watts = row.watts ? ' ' + row.watts + 'W' : ''
  const speed = row.memoryGbps ? ' ' + row.memoryGbps + 'Gbps' : ''
  const label = model.label + voltage + watts + speed
  // The size of the memory stands beside the name.
  const name = (model.name ?? model.label).replace(/ \d+GB\b/, '') + voltage + speed
  const alias = (row.watts && model.powerGroup) || model.compareAs || row.modelId
  const setup = [row.voltage, row.watts, row.memoryGbps].join(':')
  return { row, model, label, name, alias, setup, key: alias + ':' + setup }
}
export type Score = {
  model: GameModel
  id: string
  // The same card in every test. A chosen card stays chosen when the test changes.
  card: string
  test: Test
  device: Device
  brand: Brand
  name: string
  watts?: number
  detail: string
  chip: string
  /** Apple sells one chip with different numbers of GPU cores. */
  cores?: string
  note: string
  source: ChartSource
  sourceCategory: SourceCategory
  score: number
  gpu?: ListedGPU
  /** The scores of cards that only differ in the size of their memory. This one is the best of them. */
  versions?: Score[]
}
const deviceIds = Object.keys(devices) as Device[]
const brandIds = Object.keys(brands) as Brand[]
export const testIds = Object.keys(tests) as Test[]
/** Tests that differ only in the graphics API share a name, with the API in brackets. */
const familyOf = (id: Test) => tests[id].replace(/ \(.*\)$/, '')
export const testFamilies = [...new Set(testIds.map(familyOf))].map((name) => ({
  name,
  variants: testIds
    .filter((id) => familyOf(id) === name)
    .map((id) => ({ id, api: tests[id].slice(name.length + 2, -1) })),
}))

const byId = new Map(gpus.map((g) => [g.id, g]))
/** What a model shares with the other memory sizes of the same card, also when its source does not tell the size. */
function familyOfCard({ productId, candidateIds }: GameModel) {
  const families = new Set(
    (productId ? [productId] : (candidateIds ?? [])).map((id) => byId.get(id)?.versionOf),
  )
  return families.size === 1 ? [...families][0] : undefined
}
function entry(
  chart: ChartSource,
  test: Test,
  device: Device,
  result: ReturnType<typeof resolveResult>,
  repeated: boolean,
): Score {
  const { row, model, name, label, alias, setup } = result
  const { score, watts } = row
  const gpu = model.productId ? byId.get(model.productId) : undefined
  if (model.productId && !gpu) throw Error('找不到显卡 ' + model.productId)
  const brand = gpu ? vendorOf(gpu) : model.brand
  if (!brand) throw Error('未登记品牌 ' + label)
  const note = repeated
    ? '原图有多条同名成绩'
    : (test === benchmarks.anomalyTest && device === 'laptop' && model.starved) ||
        // Speed Way asks for 6 GB. Smaller cards finish it, but the score says little about them.
        (test === 'speedway' && (gpu?.values.memory_gb ?? model.memoryGB ?? 6) < 6)
      ? '显存不足，成绩异常'
      : test === benchmarks.anomalyTest && model.nonRayTracing
        ? '非光追显卡，仅供参考'
        : model.average
          ? '平均值'
          : ''
  return {
    source: chart,
    sourceCategory: classifyUrl(chart.url),
    id: [test, device, label, ...(repeated ? [score] : [])].join(' '),
    card: [device, familyOfCard(model) ?? alias, setup, ...(repeated ? [score] : [])].join(':'),
    test,
    device,
    brand,
    model,
    watts,
    name,
    detail: watts ? watts + ' W' : '',
    chip: model.chip ?? '',
    cores: model.chip?.match(/^Apple\d+ ×(\d+)$/)?.[1],
    note,
    score,
    gpu,
  }
}
// Compare editions only. Keep repeated labels and distinct power limits within a chart.
const allScores: Score[] = []
const covered = new Set<string>()
for (const chart of charts) {
  for (const [test, groups] of Object.entries(chart.scores)) {
    for (const [device, rows] of Object.entries(groups)) {
      const entries = rows.map((row) => resolveResult(device as Device, row))
      const counts = new Map<string, number>()
      for (const { label } of entries) counts.set(label, (counts.get(label) ?? 0) + 1)
      const prefix = test + ':' + device + ':'
      for (const result of entries) {
        if (covered.has(prefix + result.key)) continue
        allScores.push(
          entry(chart.source, test as Test, device as Device, result, counts.get(result.label)! > 1),
        )
      }
      for (const { key } of entries) covered.add(prefix + key)
    }
  }
}
if (new Set(allScores.map((s) => s.id)).size !== allScores.length) throw Error('成绩条目重复')
/** One entry for each card of a test, whatever the size of its memory. */
function joinVersions(all: Score[]) {
  const rows = new Map<string, Score[]>()
  for (const s of all) {
    const key = s.test + ' ' + s.card
    rows.set(key, [...(rows.get(key) ?? []), s])
  }
  return [...rows.values()].map((versions) => {
    const best = versions.reduce((a, b) => (b.score > a.score ? b : a))
    return versions.length > 1
      ? { ...best, gpu: best.gpu ?? versions.find((s) => s.gpu)?.gpu, versions }
      : best
  })
}
export const scores: Score[] = joinVersions(allScores.filter(inGameLadder))
// Only the groups a test really contains are offered as filters. The cross-platform test opens with all of them.
export const devicesIn = (test: Test) =>
  deviceIds.filter((id) => scores.some((s) => s.test === test && s.device === id))
export const brandsIn = (test: Test) =>
  brandIds.filter((id) => scores.some((s) => s.test === test && s.brand === id))
export const defaultDevices = (test: Test): Device[] => (test === benchmarks.crossPlatform ? [] : ['desktop'])
