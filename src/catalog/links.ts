import links from '../../data/sources/links.json'

const sources: Record<string, string> = links

export function resolveSource(id: string) {
  const url = Object.hasOwn(sources, id) ? sources[id] : undefined
  if (!url) throw Error('未知来源 ' + id)
  return url
}

export function resolveSources(ids: string[]) {
  return ids.map(resolveSource)
}
