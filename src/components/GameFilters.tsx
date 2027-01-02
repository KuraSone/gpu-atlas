import benchmarks from '../../data/gaming/benchmarks.json'
import { gameVendorLabels, gameVendorOf } from '../catalog/gameArchitecture'
import { gameHeadings, gameOptionName } from '../catalog/gameConditions'
import { gameFilterValues, gameGroups, gameOptions, type GameGroup } from '../catalog/gameFilters'
import { brandsIn, devicesIn } from '../catalog/games'
import { hasLaptops, pickGame, type Filtered, type GameView } from '../catalog/gameView'
import { groupBy } from '../lib/groupBy'
import { mapValues } from '../lib/keys'
import { ArchitectureOption } from './ArchitectureFilter'
import { FilterOption, FilterPanel } from './FilterPanel'
import OptionFacet from './OptionFacet'
import OptionGroups from './OptionGroups'
import VendorOptions from './VendorOptions'

export default function GameFilters({
  view,
  filtered: { pool, found, matches },
  change,
  reset,
  t,
  compact,
  open,
  expand,
  total,
}: {
  view: GameView
  filtered: Filtered
  change: (next: Partial<GameView>) => void
  reset: () => void
  t: (text: string) => string
  compact: boolean
  open: boolean
  expand: (open: boolean) => void
  total: number
}) {
  const count =
    gameGroups.reduce((n, k) => n + view[k].length, 0) + Number(!!view.query.trim()) + Number(view.linked)
  const facet = <G extends GameGroup>(group: G, ids: string[]) => {
    const values = found.filter((s) => matches(s, group)).flatMap((s) => gameFilterValues(s, group))
    const totals = groupBy(values, (id) => id)
    return {
      t,
      title: t(gameHeadings[group]),
      ids,
      selected: view[group] as string[],
      change: (ids: string[]) => change(pickGame(view, group, ids as GameView[G])),
      count: (id: string) => totals.get(id)?.length ?? 0,
      labelOf: (id: string) => t(gameOptionName(group, id)),
    }
  }
  const archs = gameOptions(pool, 'arch')
  // The phones, tablets and computers of the cross-platform test have no common series.
  const plain = (['series', 'memory', 'power'] as const).filter((group) => {
    if (group === 'series') return view.test === benchmarks.crossPlatform
    return group !== 'power' || hasLaptops(view)
  })
  return (
    <FilterPanel
      id="game-filters"
      t={t}
      compact={compact}
      open={open}
      expand={expand}
      count={count}
      total={total}
      reset={reset}
      placeholder={t('搜索显卡型号')}
      query={view.query}
      search={(query) => change({ query })}
    >
      {pool.some((s) => s.gpu) && (
        <FilterOption
          className="reported"
          label={t('仅看可查规格的型号')}
          checked={view.linked}
          pick={() => change({ linked: !view.linked })}
        />
      )}
      <OptionFacet {...facet('devices', devicesIn(view.test))} />
      <OptionFacet
        {...facet('brands', brandsIn(view.test))}
        dots
        arrange={(list) => <VendorOptions t={t} {...list} />}
      />
      {archs.length > 0 && (
        <OptionFacet
          {...facet('arch', archs)}
          folded
          arrange={(list) => (
            <OptionGroups
              {...list}
              lead={view.brands}
              labels={mapValues(gameVendorLabels, t)}
              groupOf={gameVendorOf}
            />
          )}
          option={(id, state) =>
            gameVendorOf(id) && <ArchitectureOption key={id} arch={id} t={t} {...state} />
          }
        />
      )}
      {plain.map((group) => {
        const ids = gameOptions(pool, group)
        return ids.length > 0 && <OptionFacet key={group} {...facet(group, ids)} folded />
      })}
    </FilterPanel>
  )
}
