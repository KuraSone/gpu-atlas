import memory from '../../data/gaming/memory.json'
import { gpus } from './data'
import { memoryBand } from './filters'
import type { Score } from './games'

// These tables describe board memory, not benchmark scores. A list means
// multiple documented configurations; the chart does not identify which one.
type Capacity = number | number[]
function capacitiesByModel(groups: { models: Record<string, Capacity | undefined> }[]) {
  return Object.assign({}, ...groups.map((g) => g.models)) as Record<string, Capacity>
}
const desktop = capacitiesByModel(memory.desktop)
const laptop = capacitiesByModel(memory.laptop)

const capacities = new Map(gpus.map((g) => [g.id, g.values.memory_gb]))
function memorySizes(score: Score): number[] | null {
  const { device, model, gpu, versions } = score
  if (versions) return [...new Set(versions.flatMap((s) => memorySizes(s) ?? []))].sort((a, b) => a - b)
  if ((device !== 'laptop' && device !== 'desktop') || model.sharedMemory) return null
  const gb = model.memoryGB ?? gpu?.values.memory_gb
  if (gb) return [gb]
  if (model.memoryRef) {
    const sizes = (device === 'desktop' ? desktop : laptop)[model.memoryRef]
    if (sizes) return [sizes].flat()
  }
  const candidates = (model.candidateIds ?? [])
    .map((id) => capacities.get(id))
    .filter((n): n is number => n != null)
  return [...new Set(candidates)].sort((a, b) => a - b)
}
export function memoryOf(score: Score) {
  const sizes = memorySizes(score)
  if (!sizes) return ''
  return sizes.length ? sizes.join(' / ') + ' GB' : '未收录容量'
}
export function memoryOptionsOf(score: Score): string[] {
  const sizes = memorySizes(score)
  if (!sizes) return []
  return sizes.length ? [...new Set(sizes.map(memoryBand))] : [memoryBand()]
}
