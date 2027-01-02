import type { Metric } from '../catalog/fields'
import display from '../../data/catalog/display.json'
import { categories } from '../catalog/data'
import type { Row } from '../catalog/sameFigure'
import type { ShareData } from '../lib/shareImage'
import { chipName, metrics, textsFor, type useMeasure } from './gpuDisplay'

/** What the picture of the ladder or of the library says about these cards. */
export function catalogImage({
  rows,
  max,
  ranking,
  title,
  metric,
  baseLabel,
  specs,
  english,
  measure: { fmt, metricTitle },
}: {
  rows: Row[]
  max: number
  ranking: boolean
  title: string
  metric: Metric
  baseLabel: string | false
  specs: Metric[]
  english: boolean
  measure: ReturnType<typeof useMeasure>
}): ShareData {
  const { t, nameOf, subtitle } = textsFor(english)
  if (!ranking)
    return {
      title,
      sections: [
        {
          labels: [t(display.model), ...specs.map((k) => metricTitle(t, k))],
          rows: rows.map(({ g }) => ({
            id: g.id,
            name: nameOf(g),
            detail: chipName(g) + ' · ' + subtitle(g),
            cells: specs.map((k) => t(fmt(g, k))),
          })),
        },
      ],
    }
  return {
    title,
    groups: Object.fromEntries(Object.entries(categories).map(([id, label]) => [id, t(label)])),
    sections: [
      {
        labels: [
          t(display.model),
          baseLabel ? `${t(metrics[metric])} (${baseLabel})` : metricTitle(t, metric),
        ],
        rows: rows.map(({ g, detail }, i) => ({
          id: g.id,
          name: nameOf(g),
          detail: subtitle({ detail }),
          cells: [t(fmt(g, metric))],
          color: g.category,
          rank: String(i + 1).padStart(2, '0'),
          ratio: g.values[metric] != null && max > 0 ? g.values[metric] / max : undefined,
        })),
      },
    ],
  }
}
