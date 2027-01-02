import { ExternalLink } from 'lucide-react'
import { classifyUrl, sourceCategoryLabels, type SourceCategory } from '../catalog/sourceCategories'
import { Badge } from './ui/badge'

export const CategoryTag = ({
  category,
  t,
}: {
  category: SourceCategory | undefined
  t: (text: string) => string
}) => category && <Badge className={'source-tag ' + category}>{t(sourceCategoryLabels[category])}</Badge>

/** Numbers that link a value to its entries in the list below it. */
export function SourceRefs({ urls, among }: { urls: string[]; among: string[] }) {
  return urls.map((url) => (
    <a className="ref" key={url} href={url} target="_blank" rel="noreferrer" title={url}>
      [{among.indexOf(url) + 1}]
    </a>
  ))
}

export function SourceList({ urls, t }: { urls: string[]; t: (text: string) => string }) {
  return (
    <>
      <h3>{t('参考来源')}</h3>
      <div className="source-list">
        {urls.map((url, i) => {
          const category = classifyUrl(url)
          return (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              <span>{i + 1}</span>
              {new URL(url).hostname}
              <em className={'source-tag ' + category}>{t(sourceCategoryLabels[category])}</em>
              <ExternalLink />
            </a>
          )
        })}
      </div>
    </>
  )
}
