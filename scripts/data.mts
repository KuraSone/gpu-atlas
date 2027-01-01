import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { normalizePath } from 'vite'
import type { Architecture } from '../src/catalog/architectures'
import type { Supplement } from '../src/catalog/baseCards'
import type { ChipConfig } from '../src/catalog/chipCatalog'
import type { ChipSpec } from '../src/catalog/chipSpecs'
import type { CodenameEntry } from '../src/catalog/codenames'
import type { BoardSpec, Profile } from '../src/catalog/completeSpecs'
import type { Chart, Device, GameModel } from '../src/catalog/games'
import type { Entry } from '../src/catalog/measuredSpecs'
import type { Specs } from '../src/catalog/productSpecs'
import type { Output } from '../src/catalog/videoOutputs'

type Table<T> = Record<string, T>
type Capacities = { sources: string[]; models: Table<number | number[]> }[]
// Tables keyed by card or chip use the types of the page code. The others follow from the file itself.
type Files = {
  'catalog/amd': typeof import('../data/catalog/amd.json')
  'catalog/architectures': Table<Architecture>
  'catalog/audit': typeof import('../data/catalog/audit.json')
  'catalog/boardRules': Table<BoardSpec[]>
  'catalog/chipFields': { fields: Table<string>; cardFields: Table<string[]> }
  'catalog/computeCapabilities': Table<Profile & { paper?: string }>
  'catalog/display': typeof import('../data/catalog/display.json')
  'catalog/fields': { metrics: Table<string>; attributes: Table<string> }
  'catalog/formats': typeof import('../data/catalog/formats.json')
  'catalog/filters': typeof import('../data/catalog/filters.json')
  'catalog/handheld': typeof import('../data/catalog/handheld.json')
  'catalog/huawei': typeof import('../data/catalog/huawei.json')
  'catalog/intel': typeof import('../data/catalog/intel.json')
  'catalog/legacy': typeof import('../data/catalog/legacy.json')
  'catalog/modelRules': typeof import('../data/catalog/modelRules.json')
  'catalog/moorethreads': typeof import('../data/catalog/moorethreads.json')
  'catalog/cambricon': typeof import('../data/catalog/cambricon.json')
  'catalog/kunlunxin': typeof import('../data/catalog/kunlunxin.json')
  'catalog/hygon': typeof import('../data/catalog/hygon.json')
  'catalog/biren': typeof import('../data/catalog/biren.json')
  'catalog/metax': typeof import('../data/catalog/metax.json')
  'catalog/officialGaps': typeof import('../data/catalog/officialGaps.json')
  'catalog/rendering': typeof import('../data/catalog/rendering.json')
  'catalog/search': typeof import('../data/catalog/search.json')
  'catalog/silicon': typeof import('../data/catalog/silicon.json')
  'catalog/tensor': typeof import('../data/catalog/tensor.json')
  'catalog/throughput': {
    limited: Table<{ baseId: string }>
    modded: Table<object>
  }
  'catalog/vendors': Table<{
    fields: string[]
    detailKeys: string[]
    aiKeys: string[]
    staffPosts?: string[]
  }>
  'gaming/benchmarks': typeof import('../data/gaming/benchmarks.json')
  'gaming/memory': Table<Capacities>
  'sources/board-specs': Table<Table<BoardSpec[]>>
  'sources/chip-configs': Table<ChipConfig & { disputed?: string[] }>
  'sources/chip-packages': typeof import('../data/sources/chip-packages.json')
  'sources/chips': Table<ChipSpec>
  'sources/compute-peaks': Table<Supplement>
  'sources/game-models': Record<Device, Table<GameModel>>
  'sources/gpu-codenames': Table<CodenameEntry>
  'sources/links': Table<string>
  'sources/measured-specs': { specs: Table<Table<Entry>>; gaps: Table<Table<string>> }
  'sources/modded-gpus': typeof import('../data/sources/modded-gpus.json')
  'sources/product-notes': typeof import('../data/sources/product-notes.json')
  'sources/products': typeof import('../data/sources/products.json')
  'sources/rendering-overrides': typeof import('../data/sources/rendering-overrides.json')
  'sources/tensor-overrides': typeof import('../data/sources/tensor-overrides.json')
  'sources/unlocked-gpus': typeof import('../data/sources/unlocked-gpus.json')
  'sources/unlocked-cores': typeof import('../data/sources/unlocked-cores.json')
  'sources/video-outputs': { defaults: Table<Output>; rules: { use: string }[]; overrides: Table<Output> }
}

const parse = (name: string) => JSON.parse(readFileSync(resolve('data', name + '.json'), 'utf8'))
export const read = <Name extends keyof Files>(name: Name): Files[Name] => parse(name)
export const readSchema = (name: string): object => parse('schemas/' + name)

// One file per architecture: specs/<vendor>/<architecture>.json.
export const specFiles = () =>
  readdirSync('data/sources/specs', { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.json'))
    .map((file) => 'sources/specs/' + normalizePath(file).slice(0, -5))
    .map((name): [string, Table<Specs>] => [name, parse(name)])
export const scoreFiles = () =>
  readdirSync('data/sources')
    .filter((name) => name.startsWith('game-scores') && name.endsWith('.json'))
    .map((file): [string, Chart] => [file, parse('sources/' + file.slice(0, -5))])
