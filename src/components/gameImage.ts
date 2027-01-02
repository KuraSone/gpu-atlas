import display from '../../data/catalog/display.json'
import { brands, tests, type Score, type Test } from '../catalog/games'
import { sections } from '../catalog/sections'
import { at } from '../lib/at'
import type { ShareData } from '../lib/shareImage'

/** What the picture of the gaming ladder says about these scores. */
export function gameImage({
  rows,
  rankOf,
  top,
  test,
  measure,
  nameOf,
  subtitle,
  fmt,
  t,
}: {
  rows: Score[]
  rankOf: (score: number) => string
  top: number
  test: Test
  measure: string
  nameOf: (s: Score) => string
  subtitle: (s: Score) => string
  fmt: (s: Score) => string
  t: (text: string) => string
}): ShareData {
  return {
    title: t(at(display.titles, sections.games)),
    groups: Object.fromEntries(Object.entries(brands).map(([id, label]) => [id, t(label)])),
    sections: [
      {
        labels: [t(display.model), '3DMark ' + tests[test] + ' · ' + measure],
        rows: rows.map((s) => ({
          id: s.id,
          name: nameOf(s),
          detail: subtitle(s),
          rank: rankOf(s.score),
          cells: [fmt(s)],
          ratio: s.score / top,
          color: s.brand,
        })),
      },
    ],
  }
}
