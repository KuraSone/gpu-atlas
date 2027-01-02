import display from '../../data/catalog/display.json'
import { categories } from '../catalog/data'
import type { Metric } from '../catalog/fields'
import type { Row } from '../catalog/sameFigure'
import { mapValues } from '../lib/keys'
import { ranksOf } from '../lib/ranks'
import type { ShareData } from '../lib/shareImage'
import { chipName, metrics, textsFor, type useMeasure } from './gpuDisplay'

type Picture = { rows: Row[]; title: string; english: boolean; measure: ReturnType<typeof useMeasure> }

/** What the picture of the library says about these cards. */
export function libraryImage({
  rows,
  title,
  english,
  measure: { fmt, metricTitle },
  specs,
}: Picture & { specs: Metric[] }): ShareData {
  const { t, nameOf, subtitle } = textsFor(english)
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
}

/** What the picture of the ladder says about these cards. */
export function ladderImage({
  rows,
  title,
  english,
  measure: { fmt, metricTitle, shown },
  metric,
  baseLabel,
}: Picture & { metric: Metric; baseLabel: string | false }): ShareData {
  const { t, nameOf, subtitle } = textsFor(english)
  const figures = rows.map(({ g }) => g.values[metric] ?? 0)
  const top = Math.max(0, ...figures)
  const rankOf = ranksOf(figures, (n) => shown(metric, n))
  const measured = baseLabel ? `${t(metrics[metric])} (${baseLabel})` : metricTitle(t, metric)
  return {
    title,
    groups: mapValues(categories, t),
    sections: [
      {
        labels: [t(display.model), measured],
        rows: rows.map(({ g, detail }, i) => ({
          id: g.id,
          name: nameOf(g),
          detail: subtitle({ detail }),
          cells: [t(fmt(g, metric))],
          color: g.category,
          rank: rankOf(figures[i]!),
          ratio: g.values[metric] != null && top > 0 ? g.values[metric] / top : undefined,
        })),
      },
    ],
  }
}
