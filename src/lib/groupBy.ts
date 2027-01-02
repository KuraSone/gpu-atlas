/** Map.groupBy, which Safari has only known since 17.4. An iPhone X stays on 16. */
export function groupBy<T, K>(list: Iterable<T>, keyOf: (entry: T) => K) {
  const groups = new Map<K, T[]>()
  for (const entry of list) {
    const key = keyOf(entry)
    const group = groups.get(key)
    if (group) group.push(entry)
    else groups.set(key, [entry])
  }
  return groups
}
