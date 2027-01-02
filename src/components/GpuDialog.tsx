import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import display from '../../data/catalog/display.json'
import { inspectField } from '../catalog/audit'
import { scopeOf } from '../catalog/cardDetail'
import { attributes, metrics, type GPU, type ListedGPU } from '../catalog/data'
import { detailed } from '../catalog/details'
import { cardKeys, isMetric, type Field } from '../catalog/fields'
import { accumulatorsOf } from '../catalog/formats'
import { fieldOwner, vendorOf, vendors } from '../catalog/vendors'
import type { CardAction } from '../lib/dialog'
import { keysOf } from '../lib/keys'
import CardActions from './CardActions'
import { useMeasure } from './gpuDisplay'
import { CategoryTag, SourceList } from './Sources'
import SpecTable, { FieldRefs, rowKeys, titles, useValueText } from './SpecTable'
import { Badge } from './ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import Versions from './Versions'

type Translate = (text: string) => string
type About = { g: GPU; t: Translate }

export const blankReason = (g: ListedGPU, k: Field) => inspectField(detailed(g), k).reason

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

const Finding = ({ title, reason, children }: { title: string; reason: string; children: ReactNode }) => (
  <div className="audit-row">
    <div>
      <strong>{title}</strong>
      {children}
    </div>
    {reason && <div>{reason}</div>}
  </div>
)

function Accumulators({ g, t }: About) {
  return accumulatorsOf(g, rowKeys(g).filter(isMetric)).map(([format, keys]) => (
    <p className="legend" key={format}>
      {keys.map((k) => t(titles[k])).join(' / ')}
      {t('：')}
      {format ? t('<1> 累加').replace('<1>', format) : t('累加精度未公布')}
    </p>
  ))
}

function TensorFindings({ g, t }: About) {
  const { unitOf } = useMeasure()
  const textOf = useValueText()
  return (
    <>
      <p>{t('AI TOPS 的精度和稀疏性因型号而异。2:4 表示结构化稀疏。不同口径不能直接比较。')}</p>
      {vendors[vendorOf(g)].aiKeys.map((k) => {
        const { value, kind, label, reason, sourceCategory } = inspectField(g, k)
        return (
          <Finding key={k} title={t(titles[k])} reason={kind === 'vendor' ? '' : t(reason)}>
            {' '}
            {value != null && (
              <b>
                {t(textOf(g, k))} {typeof value === 'number' ? t(unitOf(k)) : ''}
              </b>
            )}{' '}
            <CategoryTag category={sourceCategory} t={t} /> <Badge>{t(label)}</Badge>
            <FieldRefs g={g} fields={[k]} />
          </Finding>
        )
      })}
    </>
  )
}

function SourceFindings({ g, t }: About) {
  return (
    <>
      <p>
        {t(
          '按现有链接和字段记录分类。「NVIDIA 来源」这类厂商标签表示已关联原厂资料，仍可能存在不同版本。未核实表示当前资料不足。',
        )}
      </p>
      {(['codename', ...rowKeys(g)] as const).map((k) => {
        const { kind, label, reason, sourceCategory } = inspectField(g, k)
        return (
          <Finding key={k} title={t(titles[k])} reason={kind === 'vendor' ? '' : t(reason)}>
            <CategoryTag category={sourceCategory} t={t} />
            <span>{t(label)}</span>
            <FieldRefs g={g} fields={[k]} />
          </Finding>
        )
      })}
    </>
  )
}

/** Why the fields outside the table are blank. Those that only other vendors use are left out. */
function GapFindings({ g, t }: About) {
  const vendor = vendorOf(g)
  const told = new Set<Field>([...cardKeys, ...vendors[vendor].aiKeys])
  const others = keysOf({ ...attributes, ...metrics }).filter(
    (k) => !told.has(k) && (fieldOwner(k) ?? vendor) === vendor,
  )
  return others.map((k) => {
    const { value, label, reason } = inspectField(g, k)
    if (value != null) return null
    return (
      <Finding key={k} title={t(titles[k])} reason={t(reason)}>
        {' '}
        <span>{t(label)}</span>
      </Finding>
    )
  })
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
  t: Translate
  nameOf: (g: ListedGPU) => string
  subtitle: (g: ListedGPU) => string
  close: () => void
}) {
  const g = detailed(selected)
  const about = { g, t }
  const facts = new Set([t(g.arch), ...subtitle(g).split(' · '), t(scopeOf(g))])
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0" route={g.id} closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>{nameOf(g)}</DialogTitle>
          <DialogDescription>{[...facts].filter(Boolean).join(' · ')}</DialogDescription>
          {scores.map((line) => (
            <DialogDescription key={line}>{line}</DialogDescription>
          ))}
          <Versions cards={versions} value={g} pick={pick} t={t} subtitle={subtitle} />
        </DialogHeader>
        <div className="dialog-body">
          <SpecTable {...about} />
          <Accumulators {...about} />
          {vendors[vendorOf(g)].aiKeys.length > 0 && (
            <Section key={'tensor-' + g.id} title={t('AI、Tensor 算力与 NVLink')}>
              {() => <TensorFindings {...about} />}
            </Section>
          )}
          <Section key={g.id} title={t('逐项来源核对')}>
            {() => <SourceFindings {...about} />}
          </Section>
          <Section key={'gaps-' + g.id} title={t('其他规格缺失原因')}>
            {() => <GapFindings {...about} />}
          </Section>
          {g.notes && <p>{t(g.notes)}</p>}
          <p className="legend">
            {t(display.legend)}
            {'\u3000'}
            {t('未核实表示缺少同口径资料')}
          </p>
          <SourceList urls={g.sources} t={t} />
        </div>
        <CardActions actions={actions} t={t} close={close} />
      </DialogContent>
    </Dialog>
  )
}
