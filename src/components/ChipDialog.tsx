import display from '../../data/catalog/display.json'
import { ExternalLink } from 'lucide-react'
import { Badge } from './ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'
import { configFields, enabledShaders, fieldLabel, type Chip } from '../catalog/chipCatalog'
import {
  classifySource,
  classifyUrl,
  sourceCategoryLabels,
  type SourceCategory,
} from '../catalog/sourceCategories'
import { vendorLabels } from '../catalog/vendors'
import { attributes, metrics, type ListedGPU } from '../catalog/data'
import { ChipValue, chipFieldTitle } from './chipDisplay'

export default function ChipDialog({
  chip,
  t,
  nameOf,
  subtitle,
  close,
  show,
}: {
  chip: Chip
  t: (text: string) => string
  nameOf: (g: ListedGPU) => string
  subtitle: (g: ListedGPU) => string
  close: () => void
  show: (g: ListedGPU) => void
}) {
  const { spec, cells, cards } = chip
  const keys = ['die', 'transistors', 'density', ...Object.keys(configFields)].filter(
    (k) => k !== 'l3' || cells[k].status !== 'not_applicable',
  )
  const sources = [
    ...new Set([
      ...(spec.process?.sources ?? []),
      ...keys.flatMap((k) => cells[k].sources),
      ...(spec.cc?.sources ?? []),
    ]),
  ]
  const refs = (urls: string[]) =>
    urls.map((url) => (
      <a className="ref" key={url} href={url} target="_blank" rel="noreferrer" title={url}>
        [{sources.indexOf(url) + 1}]
      </a>
    ))
  const text = (
    label: string,
    field?: { value: string; status: string; sourceCategory?: SourceCategory; sources: string[] },
  ) => {
    if (!field) return null
    const category = field.sourceCategory ?? classifySource(field)
    return (
      <TableRow>
        <TableCell>{t(label)}</TableCell>
        <TableCell>
          {field.value}
          {field.status === 'reference' && <sup title={t('第三方参考')}>†</sup>}
          {category && (
            <Badge variant="secondary" className={'source-tag ' + category}>
              {t(sourceCategoryLabels[category])}
            </Badge>
          )}
          {refs(field.sources)}
        </TableCell>
      </TableRow>
    )
  }
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0" closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>{chip.code}</DialogTitle>
          <DialogDescription>{t(vendorLabels[chip.vendor]) + ' · ' + t(chip.arch)}</DialogDescription>
        </DialogHeader>
        <div className="dialog-body">
          <div className="scroll comparison">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('完整核心规格')}</TableHead>
                  <TableHead>{t('参数值')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {text(attributes.process, spec.process)}
                {keys.map((k) => (
                  <TableRow key={k}>
                    <TableCell>{chipFieldTitle(t, fieldLabel(chip, k) ?? metrics[k], k)}</TableCell>
                    <TableCell>
                      <ChipValue cell={cells[k]} t={t} withReason>
                        {cells[k].sourceCategory && (
                          <Badge variant="secondary" className={'source-tag ' + cells[k].sourceCategory}>
                            {t(sourceCategoryLabels[cells[k].sourceCategory])}
                          </Badge>
                        )}
                        {k !== 'density' && refs(cells[k].sources)}
                      </ChipValue>
                    </TableCell>
                  </TableRow>
                ))}
                {text(attributes.cc, spec.cc)}
              </TableBody>
            </Table>
          </div>
          {chip.basis && <p className="legend">{t(chip.basis)}</p>}
          {chip.note && <p className="legend">{t(chip.note)}</p>}
          <h3>
            {t('使用这颗核心的显卡')} ({cards.length})
          </h3>
          {cards.length ? (
            <ul className="chip-cards">
              {cards.map((g) => {
                const used = enabledShaders(chip, g)
                return (
                  <li key={g.id}>
                    <button className="name" title={t('查看规格')} onClick={() => show(g)}>
                      <b>{nameOf(g)}</b>
                      <small>
                        {subtitle(g)}
                        {g.codenames.length > 1 && ' · ' + g.codenames.join(' / ')}
                      </small>
                    </button>
                    {used && (
                      <span title={t('该显卡启用的数量 / 完整核心的数量')}>
                        {used.value.toLocaleString('en-US')} / {used.full.toLocaleString('en-US')}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p>{t('本站还没有收录使用这颗核心的产品。')}</p>
          )}
          <p className="legend">
            {t('右侧数字是该显卡启用的着色器数和完整核心的着色器数。')} {t(display.legend)}
          </p>
          <h3>{t('参考来源')}</h3>
          <div className="source-list">
            {sources.map((u, i) => {
              const category = classifyUrl(u)
              return (
                <a key={u} href={u} target="_blank" rel="noreferrer">
                  <span>{i + 1}</span>
                  {new URL(u).hostname}
                  <em className={'source-tag ' + category}>{t(sourceCategoryLabels[category])}</em>
                  <ExternalLink />
                </a>
              )
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
