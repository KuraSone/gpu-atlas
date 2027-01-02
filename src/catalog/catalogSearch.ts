import { modelName, translate } from '../i18n'
import { scopeOf } from './cardDetail'
import { gpus, type ListedGPU } from './data'
import { isModded, unlockedFrom } from './editions'
import { options } from './filters'
import { Form } from './forms'
import { brandedNames, compactText, modifiedSearch, searchAliases } from './search'
import { vendorLabels, vendorOf } from './vendors'

/** What shops call the change to a modified card. */
function changeOf(g: ListedGPU) {
  if (g.name.includes(modifiedSearch.desktop)) return modifiedSearch.mobileAliases
  return g.form === Form.PCIe ? modifiedSearch.adapter : modifiedSearch.memory
}
function editionWords(g: ListedGPU) {
  if (unlockedFrom(g)) return [modifiedSearch.unlocked]
  if (!isModded(g)) return []
  return [g.name.replace(options.version.mod ?? '', modifiedSearch.legacy), modifiedSearch.alias, changeOf(g)]
}
function searchText(g: ListedGPU) {
  const vendor = vendorOf(g)
  const facts = [g.arch, g.mem, g.detail, scopeOf(g)]
  return compactText(
    [
      g.name,
      ...[g.name, modelName(g.name)].flatMap((name) => brandedNames(vendor, vendorLabels[vendor], name)),
      // With the size of the memory, where makers and shops put it.
      g.name.replace(/( 改装版)?$/, ' ' + g.detail + '$1'),
      ...(searchAliases[g.id] ?? []),
      ...facts,
      ...g.codenames,
      modelName(g.name),
      ...facts.map(translate),
      ...editionWords(g),
    ].join(' '),
  )
}
// Built for the first search, which keeps it out of the way of the first view.
let index: Map<ListedGPU, string> | undefined
export function matchesQuery(g: ListedGPU, query: string) {
  if (!query) return true
  index ??= new Map(gpus.map((g) => [g, searchText(g)]))
  return index.get(g)!.includes(query)
}
