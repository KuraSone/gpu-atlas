import benchmarks from '../../data/gaming/benchmarks.json'
import { gameHeadings } from '../catalog/gameConditions'
import { gameVendorLabels, gameVendorOf } from '../catalog/gameArchitecture'
import { extraGroups, gameFilterValues, gameOptions } from '../catalog/gameFilters'
import { brands, brandsIn, devices, devicesIn, type Device } from '../catalog/games'
import type { Filtered, GameView } from '../catalog/gameView'
import { flip } from '../lib/utils'
import { ArchitectureOption } from './ArchitectureFilter'
import OptionGroups from './OptionGroups'
import VendorOptions from './VendorOptions'
import { Facet, FilterOption, FilterPanel } from './FilterPanel'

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
  const mergeSeries = view.test !== benchmarks.crossPlatform
  const count =
    view.devices.length +
    view.brands.length +
    Number(!!view.query.trim()) +
    Number(view.linked) +
    extraGroups.reduce((n, k) => n + view[k].length, 0)
  const pickDevice = (id: Device) => {
    const devices = flip(view.devices, id)
    change({ devices, power: devices.length && !devices.includes('laptop') ? [] : view.power })
  }
  const facet = <T extends string>(
    title: string,
    ids: T[],
    labels: Record<T, string>,
    selected: T[],
    pick: (id: T) => void,
    total: (id: T) => number,
    dots = false,
    folded = false,
    pickMany?: (ids: T[]) => void,
  ) => {
    const option = (id: T) => (
      <FilterOption
        key={id}
        label={t(labels[id])}
        count={total(id)}
        checked={selected.includes(id)}
        pick={() => pick(id)}
        dot={dots ? id : undefined}
      />
    )
    return (
      <Facet t={t} title={t(title)} picked={selected.map((id) => t(labels[id]))} folded={folded}>
        {pickMany ? (
          <VendorOptions
            t={t}
            ids={ids}
            selected={selected}
            change={pickMany}
            count={total}
            render={option}
          />
        ) : (
          ids.map(option)
        )}
      </Facet>
    )
  }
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
      {facet(
        '设备类型',
        devicesIn(view.test),
        devices,
        view.devices,
        pickDevice,
        (id) => found.filter((s) => s.device === id && matches(s, 'devices')).length,
      )}
      {facet(
        '品牌',
        brandsIn(view.test),
        brands,
        view.brands,
        (id) => change({ brands: flip(view.brands, id) }),
        (id) => found.filter((s) => s.brand === id && matches(s, 'brands')).length,
        true,
        false,
        (brands) => change({ brands }),
      )}
      {extraGroups.map((k) => {
        if (k === 'series' && mergeSeries) return null
        if (k === 'power' && view.devices.length && !view.devices.includes('laptop')) return null
        const candidates = found.filter((s) => matches(s, k))
        const totals = new Map<string, number>()
        for (const s of candidates) {
          for (const id of gameFilterValues(s, k)) {
            totals.set(id, (totals.get(id) ?? 0) + 1)
          }
        }
        const ids = gameOptions(pool, k)
        if (!ids.length) return null
        if (k === 'arch')
          return (
            <Facet t={t} key={k} title={t(gameHeadings.arch)} picked={view.arch.map((id) => t(id))} folded>
              <OptionGroups
                ids={ids}
                selected={view.arch}
                unfolded={view.brands}
                change={(arch) => change({ arch })}
                count={(id) => totals.get(id) ?? 0}
                labels={Object.fromEntries(
                  Object.entries(gameVendorLabels).map(([id, label]) => [id, t(label)]),
                )}
                groupOf={gameVendorOf}
                render={(id) => {
                  const props = {
                    checked: view.arch.includes(id),
                    pick: () => change({ arch: flip(view.arch, id) }),
                    count: totals.get(id) ?? 0,
                  }
                  return gameVendorOf(id) ? (
                    <ArchitectureOption key={id} arch={id} t={t} {...props} />
                  ) : (
                    <FilterOption key={id} label={t(id)} {...props} />
                  )
                }}
              />
            </Facet>
          )
        return (
          <div key={k}>
            {facet(
              gameHeadings[k],
              ids,
              Object.fromEntries(ids.map((id) => [id, id])),
              view[k],
              (id) => change({ [k]: flip(view[k], id) }),
              (id) => totals.get(id) ?? 0,
              false,
              true,
            )}
          </div>
        )
      })}
    </FilterPanel>
  )
}
