import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { normalizePath, type Plugin } from 'vite'
import type { Metric } from '../src/catalog/fields.ts'
import { at } from '../src/lib/at.ts'
import { checkCards } from './catalogCards.mts'
import { checkSources } from './catalogSources.mts'
import { read } from './data.mts'
import { withModules } from './server.mts'

export async function prepareCatalog() {
  checkSources()
  return withModules(async (load) => {
    const { gpus, sharedFp32Ids, dSeriesTf32Ids } = await load('/src/catalog/assemble.ts')
    const snapshot = await load('/src/catalog/snapshot.ts')
    checkCards(gpus)
    await load('/src/catalog/games.ts')
    const columns = [
      ...new Set([
        ...read('catalog/display').visibleKeys,
        'power_w',
        ...at(read('catalog/chipFields').cardFields, 'shaders'),
      ]),
    ] as Metric[]
    const listed = JSON.stringify(snapshot.packListed(gpus, columns))
    const details = JSON.stringify(snapshot.packDetails(gpus, columns))
    const restored = snapshot.restoreListed(JSON.parse(listed))
    const attachDetails: typeof snapshot.attachDetails = snapshot.attachDetails
    attachDetails(restored, JSON.parse(details))
    assert.deepEqual(restored, JSON.parse(JSON.stringify(gpus)), 'Catalog snapshot changed data')
    return { listed, details, sharedFp32Ids: [...sharedFp32Ids], dSeriesTf32Ids: [...dSeriesTf32Ids] }
  })
}

// Dev and maintenance scripts use the source modules directly for live edits.
// Production replaces the assembly entry with the listed fields, and details.ts with everything else.
export function catalogPlugin(): Plugin {
  let catalog: ReturnType<typeof prepareCatalog> | undefined
  const parse = (json: string) => 'JSON.parse(' + JSON.stringify(json) + ')'
  const set = (ids: string[]) => 'new Set(' + JSON.stringify(ids) + ')'
  return {
    name: 'gpu-atlas-catalog',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      const file = ['assemble', 'details'].find(
        (name) => id === normalizePath(resolve(`src/catalog/${name}.ts`)),
      )
      if (!file) return
      catalog ??= prepareCatalog()
      const { listed, details, sharedFp32Ids, dSeriesTf32Ids } = await catalog
      if (file === 'details')
        return [
          "import { gpus } from './assemble'",
          "import { attachDetails } from './snapshot'",
          'attachDetails(gpus, ' + parse(details) + ')',
          'export const detailed = (g) => g',
        ].join('\n')
      return [
        "import { restoreListed } from './snapshot'",
        'export const gpus = restoreListed(' + parse(listed) + ')',
        'export const sharedFp32Ids = ' + set(sharedFp32Ids),
        'export const dSeriesTf32Ids = ' + set(dSeriesTf32Ids),
      ].join('\n')
    },
  }
}
