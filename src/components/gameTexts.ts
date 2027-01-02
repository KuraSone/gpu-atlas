import { gameValues } from '../catalog/gameFilters'
import { devices, scores, tests, type Score } from '../catalog/games'
import { modelName } from '../i18n'
import { groupBy } from '../lib/groupBy'
import { formatCount } from './gpuDisplay'

const joined = (parts: string[], by = ' · ') => parts.filter(Boolean).join(by)

/** How the gaming ladder names and describes its scores. */
export function gameTexts(t: (text: string) => string, english: boolean) {
  const nameOf = (s: Score) => (english ? modelName(s.name) : s.name)
  const memoryOf = (s: Score) => t(gameValues.memory(s))
  const detailOf = (s: Score) => (s.cores ? t('<1> 核 GPU').replace('<1>', s.cores) : s.detail)
  // The memory, or the architecture of a chip without its own. A power limit or the GPU cores are added, because one chip is ranked once for each.
  const summary = (s: Score) => joined([memoryOf(s) || t(gameValues.arch(s)), detailOf(s)])
  // A name on its own tells the size of the memory where another card has the same name.
  const fullNameOf = (s: Score) =>
    scores.some((x) => x.name === s.name && x.device === s.device && x.card !== s.card && x.model !== s.model)
      ? joined([nameOf(s), memoryOf(s)], ' ')
      : nameOf(s)
  return {
    nameOf,
    summary,
    fullNameOf,
    label: (s: Score) => joined([fullNameOf(s), detailOf(s)]),
    /** The line beside a name. Rows that would look the same also name the exact chip. Notes warn about unusual scores. */
    subtitlesIn(rows: Score[]) {
      const keyOf = (s: Score) => s.name + ' ' + summary(s)
      const alike = groupBy(rows, keyOf)
      return (s: Score) =>
        joined([summary(s), (alike.get(keyOf(s))?.length ?? 0) > 1 ? s.chip : '', t(s.note)])
    },
    tooltip: (s: Score, subtitle: string) =>
      joined([
        nameOf(s),
        t(devices[s.device]),
        subtitle,
        s.source.author + ' ' + s.source.charts.slice(0, 7),
        s.gpu ? t('查看规格') : '',
      ]),
    /** Every score of the card, with the sizes of the memory where they differ. */
    scoresOf(s: Score) {
      const all = s.versions ?? [s]
      const sizeOf = (v: Score) => (v.gpu ? memoryOf(v) : t('未注明显存'))
      const differ = new Set(all.map(sizeOf)).size > 1
      const texts = all.map((v) => joined([differ ? sizeOf(v) : '', formatCount(v.score)], ' '))
      return tests[s.test] + ' · ' + texts.join(' / ')
    },
  }
}
