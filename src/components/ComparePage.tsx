import type { Metric } from '../catalog/fields'
import { X } from 'lucide-react'
import { categories, type ListedGPU } from '../catalog/data'
import type { ShareData } from '../lib/shareImage'
import { MetricBar } from './CatalogRows'
import FilterBar from './FilterBar'
import UnitChoice, { type PickUnit } from './UnitChoice'
import { chipName, metrics, textsFor, useMeasure, valueRoom, visibleKeys } from './gpuDisplay'
import Toolbar from './Toolbar'
import { Button } from './ui/button'

// One ranking per metric. Equal values share a rank, and cards without data go last.
const byMetric = (cards: ListedGPU[], k: Metric) =>
  cards.toSorted((a, b) => (b.values[k] ?? -1) - (a.values[k] ?? -1))
const rankIn = (list: ListedGPU[], g: ListedGPU, k: Metric) =>
  g.values[k] == null ? '—' : String(list.findIndex((x) => x.values[k] === g.values[k]) + 1).padStart(2, '0')

export default function ComparePage({
  picked,
  title,
  english,
  show,
  toggle,
  browse,
  pickUnit,
  setBase,
}: {
  picked: ListedGPU[]
  title: string
  english: boolean
  show: (g: ListedGPU) => void
  toggle: (g: ListedGPU) => void
  browse: () => void
  pickUnit: PickUnit
  setBase: (g: undefined) => void
}) {
  const { t, nameOf, subtitle } = textsFor(english)
  const { fmt, metricTitle, unitOf, isRelative, base } = useMeasure()
  const titleOf = (k: Metric) =>
    isRelative(k) ? `${t(metrics[k])} (${nameOf(base!)} = 100%)` : metricTitle(t, k)
  const shareData = (): ShareData => ({
    title,
    groups: Object.fromEntries(Object.entries(categories).map(([id, label]) => [id, t(label)])),
    sections: visibleKeys.map((k) => {
      const list = byMetric(picked, k)
      const top = list[0]?.values[k] ?? 0
      return {
        labels: [t('显卡型号'), titleOf(k)],
        rows: list.map((g) => ({
          id: g.id,
          name: nameOf(g),
          detail: subtitle(g),
          cells: [t(fmt(g, k))],
          color: g.category,
          rank: rankIn(list, g, k),
          ratio: g.values[k] != null && top > 0 ? g.values[k] / top : undefined,
        })),
      }
    }),
  })
  return (
    <div>
      <article className="panel">
        <Toolbar t={t} title={t('对比清单')} count={picked.length} digits={1} build={shareData}>
          {picked.length > 0 && <UnitChoice shown={visibleKeys} t={t} pick={pickUnit} />}
        </Toolbar>
        {picked.length ? (
          <>
            <FilterBar
              t={t}
              picked={[]}
              empty="点开一张卡，可以把它设为 100% 基准"
              base={
                base && {
                  name: nameOf(base),
                  detail: subtitle(base),
                  missing: !visibleKeys.some(isRelative),
                  clear: () => setBase(undefined),
                }
              }
            />
            <div className="picked">
              {picked.map((g) => (
                <div className="picked-card" key={g.id}>
                  <button className="name" onClick={() => show(g)}>
                    <b>{nameOf(g)}</b>
                    <small>{subtitle(g)}</small>
                    <small>{chipName(g)}</small>
                  </button>
                  <button
                    className="remove"
                    title={t('移出对比')}
                    aria-label={t('移除') + ' ' + nameOf(g)}
                    onClick={() => toggle(g)}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
            {visibleKeys.map((k) => {
              const list = byMetric(picked, k)
              const top = list[0]?.values[k] ?? 0
              return (
                <section
                  className="ladder"
                  key={k}
                  aria-label={metricTitle(t, k)}
                  style={valueRoom(
                    list.map((g) => ({ value: t(fmt(g, k)), ratio: top ? (g.values[k] ?? 0) / top : 0 })),
                  )}
                >
                  <h3>
                    {t(metrics[k])} <small>{unitOf(k)}</small>
                  </h3>
                  {list.map((g) => (
                    <div className="row item" key={g.id}>
                      <div className="rank">{rankIn(list, g, k)}</div>
                      <button className="name" onClick={() => show(g)}>
                        <b>{nameOf(g)}</b>
                        {picked.some((x) => x !== g && x.name === g.name) && <small>{subtitle(g)}</small>}
                      </button>
                      <MetricBar g={g} english={english} show={show} metric={k} top={top} />
                    </div>
                  ))}
                </section>
              )
            })}

            <div className="foot">{t('— 暂无数据')}</div>
          </>
        ) : (
          <div className="empty">
            {t('还没有选择显卡')}
            <p>{t('在算力天梯点开一张卡加入对比，或者用“选卡”一次选几张')}</p>
            <Button className="primary" onClick={browse}>
              {t('浏览算力天梯')}
            </Button>
          </div>
        )}
      </article>
    </div>
  )
}
