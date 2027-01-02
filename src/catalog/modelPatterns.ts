import rules from '../../data/catalog/modelRules.json'

// Compile trusted catalog patterns once, keeping their names checked at call sites.
export function modelPatterns<K extends string>(patterns: Record<K, string>) {
  const compiled = {} as Record<K, RegExp>
  for (const key in patterns) compiled[key] = new RegExp(patterns[key])
  return compiled
}

export const modelRules = modelPatterns(rules.patterns)
export type Group = keyof typeof rules.groups
const groups: Record<Group, string[]> = rules.groups

export function inGroup(g: { id: string }, group: Group) {
  return groups[group].includes(g.id)
}
