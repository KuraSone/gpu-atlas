import type { ReactNode } from 'react'
import { connectionOf, videoText } from '../catalog/cardDetail'
import { inspectField } from '../catalog/audit'
import { attributes, hideEstimateMarker, metrics, type GPU } from '../catalog/data'
import { cardKeys, isMetric, type Field } from '../catalog/fields'
import { headings } from '../catalog/filters'
import { encodingsOf } from '../catalog/formats'
import { graphicsApiGuide, renderingLabels } from '../catalog/rendering'
import { Status } from '../catalog/status'
import { vendorOf, vendors } from '../catalog/vendors'
import { chipName, useMeasure } from './gpuDisplay'
import { SourceRefs } from './Sources'
import { Badge } from './ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'

type Translate = (text: string) => string
export const titles = { codename: '核心代号', ...attributes, ...metrics }
// Shared metrics first, then the vendor's own terms wherever this card has a value.
export const rowKeys = (g: GPU) => [
  ...cardKeys,
  ...vendors[vendorOf(g)].detailKeys.filter((k) => (g.attrs?.[k] ?? g.values[k]) != null),
]
/** A figure in full, or what is known of a card in words. */
export function useValueText() {
  const { fmtExact } = useMeasure()
  return (g: GPU, k: Field) => g.attrs?.[k] ?? fmtExact(g, k)
}

/** The sources of these fields, numbered as in the list below the card. */
export function FieldRefs({ g, fields }: { g: GPU; fields: Field[] }) {
  const urls = fields.flatMap((k) => g.evidence[k] ?? [])
  return <SourceRefs urls={g.sources.filter((url) => urls.includes(url))} among={g.sources} />
}

/** Tells a figure that the maker did not publish. */
function Mark({ g, k, t }: { g: GPU; k: Field; t: Translate }) {
  if (hideEstimateMarker(g, k)) return null
  switch (g.state[k]) {
    case Status.derived:
      return <sup title={t(g.calculations?.[k] ?? '按规格推算')}>*</sup>
    case Status.reference:
      return <sup title={t('第三方参考')}>†</sup>
    case Status.measured:
      return <sup title={t('用户实测')}>‡</sup>
  }
  return null
}

const Row = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <TableRow>
    <TableCell>{title}</TableCell>
    <TableCell>{children}</TableCell>
  </TableRow>
)
const Link = ({ href, children }: { href: string; children: string }) => (
  <a className="ref" href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

function FieldRow({ g, k, t }: { g: GPU; k: Field; t: Translate }) {
  const { unitOf } = useMeasure()
  const textOf = useValueText()
  const known = g.values[k] != null
  // The encodings a low precision figure stands for, by name.
  const encodings = known && cardKeys.some((key) => key === k) ? encodingsOf(g, k) : []
  const title = (
    <>
      {t(titles[k])} {isMetric(k) && <small>{t(unitOf(k))}</small>}
    </>
  )
  return (
    <Row title={title}>
      {isMetric(k) && !known ? <span>{t(inspectField(g, k).label)}</span> : t(textOf(g, k))}
      {isMetric(k) && known && <Mark g={g} k={k} t={t} />}
      <FieldRefs g={g} fields={[k]} />
      {encodings.length > 0 && <small className="block">{encodings.join(' · ')}</small>}
    </Row>
  )
}

/** Everything that is known of a card, one line for each field. */
export default function SpecTable({ g, t }: { g: GPU; t: Translate }) {
  return (
    <div className="scroll comparison">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('规格指标')}</TableHead>
            <TableHead>{t('参数值')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <Row title={t(titles.codename)}>
            <b>{chipName(g)}</b>
            {g.state.codename === Status.measured && <sup title={t('用户实测')}>‡</sup>}
            <FieldRefs g={g} fields={['codename']} />
          </Row>
          <Row title={t('接口形态')}>
            <span className="tags">
              {connectionOf(g).map((label) => (
                <Badge key={label}>{t(label)}</Badge>
              ))}
            </span>
            <FieldRefs g={g} fields={['pcie', 'lanes']} />
          </Row>
          <Row title={t(headings.rendering)}>
            {t(renderingLabels[g.gameRendering ?? 'unknown'])}
            {g.gameRenderingSource && <Link href={g.gameRenderingSource}>{t('来源')}</Link>}
            {g.gameRendering === 'conditional' && <Link href={graphicsApiGuide}>{t('图形 API')}</Link>}
          </Row>
          <Row title={t(headings.video)}>
            {Object.values(videoText(g.videoOutput)).filter(Boolean).map(t).join(' · ')}
            {g.videoOutputSource?.startsWith('https://') && (
              <Link href={g.videoOutputSource}>{t('来源')}</Link>
            )}
          </Row>
          {rowKeys(g).map((k) => (
            <FieldRow key={k} g={g} k={k} t={t} />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
