import { Status } from '../catalog/status'
import { cardKeys, isMetric, type Field } from '../catalog/fields'
import { entriesOf } from '../lib/keys'
import display from '../../data/catalog/display.json'
import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { SourceList, SourceRefs } from './Sources'
import Versions from './Versions'
import CardActions from './CardActions'
import type { CardAction } from '../lib/dialog'
import { Badge } from './ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'
import { graphicsApiGuide, renderingLabels } from '../catalog/rendering'
import {
  metrics as catalogMetrics,
  attributes as catalogAttributes,
  hideEstimateMarker,
  type GPU,
  type ListedGPU,
} from '../catalog/data'
import { connectionOf, scopeOf, videoText } from '../catalog/cardDetail'
import { headings } from '../catalog/filters'
import { inspectField } from '../catalog/audit'
import { sourceCategoryLabels } from '../catalog/sourceCategories'
import { fieldOwner, vendors, vendorOf } from '../catalog/vendors'
import { detailed } from '../catalog/details'
import { accumulatorsOf, encodingsOf } from '../catalog/formats'
import { chipName, useMeasure } from './gpuDisplay'

export const blankReason = (g: ListedGPU, k: Field) => inspectField(detailed(g), k).reason
function metricValue(g: GPU, k: Field, t: (text: string) => string, fmt: (g: GPU, k: Field) => string) {
  if (g.values[k] == null) return <span>{t(inspectField(g, k).label)}</span>
  const value = t(fmt(g, k))
  const marked = hideEstimateMarker(g, k)
  return (
    <>
      {value}
      {!marked && g.state[k] === Status.derived && (
        <sup title={t(g.calculations?.[k] ?? '按规格推算')}>*</sup>
      )}
      {!marked && g.state[k] === Status.reference && <sup title={t('第三方参考')}>†</sup>}
      {!marked && g.state[k] === Status.measured && <sup title={t('用户实测')}>‡</sup>}
    </>
  )
}
/** The encodings a low precision figure stands for, by name. */
function encodingLine(g: GPU, k: Field) {
  const encodings = cardKeys.some((key) => key === k) ? encodingsOf(g, k) : []
  return encodings.length > 0 && <small className="block">{encodings.join(' · ')}</small>
}
const titles = { codename: '核心代号', ...catalogAttributes, ...catalogMetrics }
// Shared metrics first, then the vendor's own terms wherever this card has a value.
const rowKeys = (g: GPU) => [
  ...cardKeys,
  ...vendors[vendorOf(g)].detailKeys.filter((k) => (g.attrs?.[k] ?? g.values[k]) != null),
]

// The contents are long, so they are only built once the section is opened.
function Section({ title, children }: { title: string; children: () => ReactNode }) {
  const [opened, setOpened] = useState(false)
  return (
    <details className="source-audit" onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary>
        {title}
        <ChevronDown aria-hidden="true" />
      </summary>
      {opened && children()}
    </details>
  )
}

export default function GpuDialog({
  modal: selected,
  versions,
  scores,
  pick,
  actions,
  t,
  nameOf,
  subtitle,
  close,
}: {
  modal: ListedGPU
  versions: ListedGPU[]
  /** One line for each, of the test the card was opened from. */
  scores: string[]
  pick: (g: ListedGPU) => void
  actions: CardAction[]
  t: (text: string) => string
  nameOf: (g: ListedGPU) => string
  subtitle: (g: ListedGPU) => string
  close: () => void
}) {
  const { fmtExact: listedValue, unitOf } = useMeasure()
  const fmt = (g: GPU, k: Field) => g.attrs?.[k] ?? listedValue(g, k)
  const modal = detailed(selected)
  const aiKeys = vendors[vendorOf(modal)].aiKeys
  const foreign = (g: GPU, k: Field) => (fieldOwner(k) ?? vendorOf(g)) !== vendorOf(g)
  const refs = (g: GPU, k: Field) => (
    <SourceRefs
      urls={(g.evidence[k] ?? []).toSorted((a, b) => g.sources.indexOf(a) - g.sources.indexOf(b))}
      among={g.sources}
    />
  )
  const details = (g: GPU) => (
    <div className="scroll comparison">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('规格指标')}</TableHead>
            <TableHead>{t('参数值')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>{t('核心代号')}</TableCell>
            <TableCell>
              <b>{chipName(g)}</b>
              {g.state.codename === Status.measured && <sup title={t('用户实测')}>‡</sup>}
              {refs(g, 'codename')}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell>{t('接口形态')}</TableCell>
            <TableCell>
              <span className="tags">
                {connectionOf(g).map((label) => (
                  <Badge key={label}>{t(label)}</Badge>
                ))}
              </span>
              <SourceRefs
                urls={g.sources.filter((url) => [g.evidence.pcie, g.evidence.lanes].flat().includes(url))}
                among={g.sources}
              />
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell>{t(headings.rendering)}</TableCell>
            <TableCell>
              {t(renderingLabels[g.gameRendering ?? 'unknown'])}
              {g.gameRenderingSource && (
                <a className="ref" href={g.gameRenderingSource} target="_blank" rel="noreferrer">
                  {t('来源')}
                </a>
              )}
              {g.gameRendering === 'conditional' && (
                <a className="ref" href={graphicsApiGuide} target="_blank" rel="noreferrer">
                  {t('图形 API')}
                </a>
              )}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell>{t(headings.video)}</TableCell>
            <TableCell>
              {Object.values(videoText(g.videoOutput)).filter(Boolean).map(t).join(' · ')}
              {g.videoOutputSource?.startsWith('https://') && (
                <a className="ref" href={g.videoOutputSource} target="_blank" rel="noreferrer">
                  {t('来源')}
                </a>
              )}
            </TableCell>
          </TableRow>
          {rowKeys(g).map((k) => (
            <TableRow key={k}>
              <TableCell>
                {t(titles[k])} {isMetric(k) && <small>{t(unitOf(k))}</small>}
              </TableCell>
              <TableCell>
                {isMetric(k) ? metricValue(g, k, t, fmt) : t(fmt(g, k))}
                {refs(g, k)}
                {g.values[k] != null && encodingLine(g, k)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0" route={modal.id} closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>{nameOf(modal)}</DialogTitle>
          <DialogDescription>
            {[...new Set([t(modal.arch), ...subtitle(modal).split(' · '), t(scopeOf(modal))])]
              .filter(Boolean)
              .join(' · ')}
          </DialogDescription>
          {scores.map((line) => (
            <DialogDescription key={line}>{line}</DialogDescription>
          ))}
          <Versions cards={versions} value={modal} pick={pick} t={t} subtitle={subtitle} />
        </DialogHeader>
        <div className="dialog-body">
          {details(modal)}
          {aiKeys.length > 0 && (
            <Section key={'tensor-' + modal.id} title={t('AI、Tensor 算力与 NVLink')}>
              {() => (
                <>
                  <p>{t('AI TOPS 的精度和稀疏性因型号而异。2:4 表示结构化稀疏。不同口径不能直接比较。')}</p>
                  {aiKeys.map((k) => {
                    const { value, kind, label, reason, sourceCategory } = inspectField(modal, k)
                    return (
                      <div className="audit-row" key={k}>
                        <div>
                          <strong>{t(titles[k])}</strong>{' '}
                          {value != null && (
                            <b>
                              {t(fmt(modal, k))} {typeof value === 'number' ? t(unitOf(k)) : ''}
                            </b>
                          )}{' '}
                          {sourceCategory && (
                            <Badge className={'source-tag ' + sourceCategory}>
                              {t(sourceCategoryLabels[sourceCategory])}
                            </Badge>
                          )}{' '}
                          <Badge>{t(label)}</Badge>
                          {refs(modal, k)}
                        </div>
                        {kind !== 'vendor' && <div>{t(reason)}</div>}
                      </div>
                    )
                  })}
                </>
              )}
            </Section>
          )}
          <Section key={modal.id} title={t('逐项来源核对')}>
            {() => (
              <>
                <p>
                  {t(
                    '按现有链接和字段记录分类。「NVIDIA 来源」这类厂商标签表示已关联原厂资料，仍可能存在不同版本。未核实表示当前资料不足。',
                  )}
                </p>
                {(['codename', ...rowKeys(modal)] as const).map((k) => {
                  const { kind, label, reason, urls, sourceCategory } = inspectField(modal, k)
                  return (
                    <div className="audit-row" key={k}>
                      <div>
                        <strong>{t(titles[k])}</strong>
                        {sourceCategory && (
                          <Badge className={'source-tag ' + sourceCategory}>
                            {t(sourceCategoryLabels[sourceCategory])}
                          </Badge>
                        )}
                        <span>{t(label)}</span>
                        {urls.length > 0 && refs(modal, k)}
                      </div>
                      {kind !== 'vendor' && <div>{t(reason)}</div>}
                    </div>
                  )
                })}
              </>
            )}
          </Section>
          <Section key={'gaps-' + modal.id} title={t('其他规格缺失原因')}>
            {() => (
              <>
                {entriesOf({ ...catalogAttributes, ...catalogMetrics }).map(([k, title]) => {
                  if ([...cardKeys, ...aiKeys].some((key) => key === k) || foreign(modal, k)) return null
                  const { value, label, reason } = inspectField(modal, k)
                  if (value != null) return null
                  return (
                    <div className="audit-row" key={k}>
                      <div>
                        <strong>{t(title)}</strong> <span>{t(label)}</span>
                      </div>
                      <div>{t(reason)}</div>
                    </div>
                  )
                })}
              </>
            )}
          </Section>
          {modal.notes && <p>{t(modal.notes)}</p>}
          {accumulatorsOf(modal, rowKeys(modal).filter(isMetric)).map(([format, keys]) => (
            <p className="legend" key={format}>
              {keys.map((k) => t(titles[k])).join(' / ')}
              {t('：')}
              {format ? t('<1> 累加').replace('<1>', format) : t('累加精度未公布')}
            </p>
          ))}
          <p className="legend">
            {t(display.legend)}
            {'\u3000'}
            {t('未核实表示缺少同口径资料')}
          </p>
          <SourceList urls={modal.sources} t={t} />
        </div>
        <CardActions actions={actions} t={t} close={close} />
      </DialogContent>
    </Dialog>
  )
}
