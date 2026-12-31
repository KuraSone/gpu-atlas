import links from '../../data/sources/links.json'

const sources: Record<string, string> = links

export function resolveSource(id: string) {
  if (!Object.hasOwn(sources, id)) throw Error('未知来源 ' + id)
  return sources[id]
}

export function resolveSources(ids: string[]) {
  return ids.map(resolveSource)
}
