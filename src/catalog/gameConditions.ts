import benchmarks from '../../data/gaming/benchmarks.json'
import { headings } from './filters'
import { extraGroups } from './gameFilters'
import { brands, devices } from './games'
import type { GameView } from './gameView'

export const gameHeadings = { ...headings, ...benchmarks.headings }

/** What the gaming ladder is filtered by, and how to take each condition out. */
export function conditionsOf(
  view: GameView,
  change: (next: Partial<GameView>) => void,
  t: (text: string) => string,
) {
  const without = <T>(list: T[], index?: number) =>
    index === undefined ? [] : list.filter((_, i) => i !== index)
  return [
    {
      group: 'devices',
      title: t('设备类型'),
      labels: view.devices.map((id) => t(devices[id])),
      remove: (index?: number) => {
        const rest = without(view.devices, index)
        change({ devices: rest, power: rest.length && !rest.includes('laptop') ? [] : view.power })
      },
    },
    {
      group: 'brands',
      title: t('品牌'),
      labels: view.brands.map((id) => t(brands[id])),
      remove: (index?: number) => change({ brands: without(view.brands, index) }),
    },
    ...extraGroups.map((group) => ({
      group,
      title: t(gameHeadings[group]),
      labels: view[group].map((id) => t(id)),
      remove: (index?: number) => change({ [group]: without(view[group], index) }),
    })),
    {
      group: 'linked',
      title: '',
      labels: view.linked ? [t('仅看可查规格的型号')] : [],
      remove: () => change({ linked: false }),
    },
    {
      group: 'query',
      title: '',
      labels: [view.query.trim()].filter(Boolean),
      remove: () => change({ query: '' }),
    },
  ]
}
