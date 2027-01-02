import benchmarks from '../../data/gaming/benchmarks.json'
import { without } from '../lib/utils'
import { headings } from './filters'
import { gameGroups, type GameGroup } from './gameFilters'
import { brands, devices } from './games'
import { pickGame, type GameView } from './gameView'

export const gameHeadings = { ...headings, ...benchmarks.headings, devices: '设备类型', brands: '品牌' }
const names: Partial<Record<GameGroup, Record<string, string>>> = { devices, brands }
/** An option as the filter calls it, before its translation. */
export const gameOptionName = (group: GameGroup, id: string) => names[group]?.[id] ?? id

/** What the gaming ladder is filtered by, and how to take each condition out. */
export function conditionsOf(
  view: GameView,
  change: (next: Partial<GameView>) => void,
  t: (text: string) => string,
) {
  return [
    ...gameGroups.map((group) => {
      const ticked: string[] = view[group]
      return {
        group,
        title: t(gameHeadings[group]),
        labels: ticked.map((id) => t(gameOptionName(group, id))),
        remove: (index?: number) =>
          change(pickGame(view, group, without(ticked, index) as GameView[typeof group])),
      }
    }),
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
