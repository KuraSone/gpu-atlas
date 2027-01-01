import { at } from '../lib/at'
import display from '../../data/catalog/display.json'
import { useState, type ReactNode } from 'react'
import { ChevronDown, ExternalLink } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import CardActions from './CardActions'
import type { CardAction } from '../lib/dialog'
import { Badge } from './ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'
import { graphicsApiGuide } from '../catalog/rendering'
import { chips } from '../catalog/chipSpecs'
import {
  metrics as catalogMetrics,
  attributes as catalogAttributes,
  unit,
  hideEstimateMarker,
  type GPU,
  type ListedGPU,
} from '../catalog/data'
import { headings, options, videoStatus } from '../catalog/filters'
import { inspectField, isVendorListing } from '../catalog/audit'
import { classifyUrl, sourceCategoryLabels } from '../catalog/sourceCategories'
import { fieldOwner, vendors, vendorOf } from '../catalog/vendors'
import { detailed } from '../catalog/details'
import { encodingInfo, encodingOf } from '../catalog/formats'
import { chipName, formatCount, localUnit, useMeasure } from './gpuDisplay'

export const blankReason = (g: ListedGPU, k: string) => inspectField(detailed(g), k).reason
function metricValue(g: GPU, k: string, t: (text: string) => string, fmt: (g: GPU, k: string) => string) {
  if (g.values[k] == null) {
    const { kind, reason } = inspectField(g, k)
    return (
      <span>
        {t(kind)}
        <small className="block">{t(reason)}</small>
      </span>
    )
  }
  const value = t(fmt(g, k))
  const marked = hideEstimateMarker(g, k)
  return (
    <>
      {value}
      {!marked && g.state[k] === 'derived' && <sup title={t(g.calculations?.[k] ?? '按规格推算')}>*</sup>}
      {!marked && g.state[k] === 'reference' && <sup title={t('第三方参考')}>†</sup>}
      {!marked && g.state[k] === 'measured' && <sup title={t('用户实测')}>‡</sup>}
    </>
  )
}
// Low precision figures count both inputs in that format, in one of the encodings the vendor names.
function encodingLine(g: GPU, k: string, t: (text: string) => string) {
  const { input, operands, encodings, reason } = encodingOf(g, k)
  if (!input || !operands || !display.cardKeys.includes(k)) return null
  return (
    <small className="block encodings">
      {t('权重和激活都用 <1>（<2>）').replace('<1>', input).replace('<2>', operands)}
      {encodings.length ? (
        encodings.map((name) => (
          <span key={name}>
            <b>{name}</b> {t(at(encodingInfo, name).text)}
          </span>
        ))
      ) : (
        <span>{t(reason ?? '')}</span>
      )}
    </small>
  )
}
const titles: Record<string, string> = { ...catalogAttributes, ...catalogMetrics }
const { cardKeys } = display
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
  actions,
  t,
  nameOf,
  subtitle,
  close,
}: {
  modal: ListedGPU
  actions: CardAction[]
  t: (text: string) => string
  nameOf: (g: ListedGPU) => string
  subtitle: (g: ListedGPU) => string
  close: () => void
}) {
  const { fmt: listedValue, unitOf } = useMeasure()
  const fmt = (g: GPU, k: string) => g.attrs?.[k] ?? listedValue(g, k)
  const modal = detailed(selected)
  const aiKeys = vendors[vendorOf(modal)].aiKeys
  const foreign = (g: GPU, k: string) => (fieldOwner(k) ?? vendorOf(g)) !== vendorOf(g)
  const refs = (g: GPU, k: string) => (
    <>
      {g.evidence[k]
        ?.toSorted((a, b) => g.sources.indexOf(a) - g.sources.indexOf(b))
        .map((url) => (
          <a className="ref" key={url} href={url} target="_blank" rel="noreferrer" title={url}>
            [{g.sources.indexOf(url) + 1}]
          </a>
        ))}
    </>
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
              {g.state.codename === 'measured' && <sup title={t('用户实测')}>‡</sup>}
              {refs(g, 'codename')}
              {!g.modded &&
                g.codenames.length > 1 &&
                g.codenames.map((code) => {
                  const chip = chips[code]
                  if (!chip) return null
                  const scale = localUnit(t, unit('transistors'))
                  const parts = [
                    chip.process?.value ?? '',
                    chip.die ? `${chip.die.value} ${t(unit('die'))}` : '',
                    chip.transistors
                      ? formatCount(chip.transistors.value * scale.factor) + ' ' + scale.label
                      : '',
                  ].filter(Boolean)
                  return (
                    <small className="block" key={code}>
                      {code}: {parts.join(' · ')}
                    </small>
                  )
                })}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell>{t(headings.rendering)}</TableCell>
            <TableCell>
              {t(at(options.rendering, g.gameRendering ?? 'unknown'))}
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
              {g.gameRenderingReason && <small className="block">{t(g.gameRenderingReason)}</small>}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell>{t(headings.video)}</TableCell>
            <TableCell>
              {g.videoOutput === '有' && t(at(options.video, 'supported')) + ' · '}
              {t(at(options.video, videoStatus(g)))}
              {g.videoOutputSource?.startsWith('https://') ? (
                <a className="ref" href={g.videoOutputSource} target="_blank" rel="noreferrer">
                  {t('来源')}
                </a>
              ) : (
                g.videoOutputSource && <small className="block">{t(g.videoOutputSource)}</small>
              )}
            </TableCell>
          </TableRow>
          {rowKeys(g).map((k) => (
            <TableRow key={k}>
              <TableCell>
                {t(at(titles, k))} {k in catalogMetrics && <small>{t(unitOf(k))}</small>}
              </TableCell>
              <TableCell>
                {k in catalogMetrics ? metricValue(g, k, t, fmt) : t(fmt(g, k))}
                {refs(g, k)}
                {g.values[k] != null && encodingLine(g, k, t)}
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
          <DialogDescription>{subtitle(modal)}</DialogDescription>
        </DialogHeader>
        <div className="dialog-body">
          {details(modal)}
          {aiKeys.length > 0 && (
            <Section key={'tensor-' + modal.id} title={t('AI、Tensor 算力与 NVLink')}>
              {() => (
                <>
                  <p>{t('AI TOPS 的精度和稀疏性因型号而异。2:4 表示结构化稀疏。不同口径不能直接比较。')}</p>
                  {aiKeys.map((k) => {
                    const { value, kind, reason, sourceCategory } = inspectField(modal, k)
                    return (
                      <div className="audit-row" key={k}>
                        <div>
                          <strong>{t(catalogAttributes[k] ?? at(catalogMetrics, k))}</strong>{' '}
                          {value != null && (
                            <b>
                              {t(fmt(modal, k))} {typeof value === 'number' ? t(unitOf(k)) : ''}
                            </b>
                          )}{' '}
                          {sourceCategory && (
                            <Badge variant="secondary" className={'source-tag ' + sourceCategory}>
                              {t(sourceCategoryLabels[sourceCategory])}
                            </Badge>
                          )}{' '}
                          <Badge variant="secondary">{t(kind)}</Badge>
                          {refs(modal, k)}
                        </div>
                        {!isVendorListing(modal, kind) && <div>{t(reason)}</div>}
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
                {Object.entries({
                  codename: '核心代号',
                  ...Object.fromEntries(rowKeys(modal).map((k) => [k, titles[k]])),
                }).map(([k, title]) => {
                  const { kind, reason, urls, sourceCategory } = inspectField(modal, k)
                  return (
                    <div className="audit-row" key={k}>
                      <div>
                        <strong>{t(title)}</strong>
                        {sourceCategory && (
                          <Badge variant="secondary" className={'source-tag ' + sourceCategory}>
                            {t(sourceCategoryLabels[sourceCategory])}
                          </Badge>
                        )}
                        <span>{t(kind)}</span>
                        {urls.length > 0 && refs(modal, k)}
                      </div>
                      {!isVendorListing(modal, kind) && <div>{t(reason)}</div>}
                    </div>
                  )
                })}
              </>
            )}
          </Section>
          <Section key={'gaps-' + modal.id} title={t('其他规格缺失原因')}>
            {() => (
              <>
                {Object.entries({ ...catalogAttributes, ...catalogMetrics }).map(([k, title]) => {
                  if (cardKeys.includes(k) || aiKeys.includes(k) || foreign(modal, k)) return null
                  const { value, kind, reason } = inspectField(modal, k)
                  if (value != null) return null
                  return (
                    <div className="audit-row" key={k}>
                      <div>
                        <strong>{t(title)}</strong> <span>{t(kind)}</span>
                      </div>
                      <div>{t(reason)}</div>
                    </div>
                  )
                })}
              </>
            )}
          </Section>
          {modal.notes && <p>{t(modal.notes)}</p>}
          <p className="legend">
            {t(display.legend)}
            {'\u3000'}
            {t('未核实表示缺少同口径资料')}
          </p>
          <h3>{t('参考来源')}</h3>
          <div className="source-list">
            {modal.sources.map((u, i) => {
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
        <CardActions actions={actions} t={t} close={close} />
      </DialogContent>
    </Dialog>
  )
}
