import { ExternalLink } from 'lucide-react'
import type { Score } from '../catalog/games'
import { classifyUrl, sourceCategoryLabels } from '../catalog/sourceCategories'

/** Where the scores of a test come from. */
export default function ScoreSources({
  sources,
  t,
}: {
  sources: Score['source'][]
  t: (text: string) => string
}) {
  return (
    <p className="score-source">
      <span>{t('成绩来源：')}</span>
      {sources.map((source) => {
        const category = source.sourceCategory ?? classifyUrl(source.url)
        return (
          <a
            key={source.url}
            href={source.url}
            title={source.title + ' · ' + t(sourceCategoryLabels[category])}
            target="_blank"
            rel="noreferrer"
          >
            <span>
              <span className="score-author">{source.author} · </span>
              {source.charts.slice(0, 7)}
            </span>
            <ExternalLink />
          </a>
        )
      })}
    </p>
  )
}
