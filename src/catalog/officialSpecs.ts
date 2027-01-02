import { isModded } from './editions'
import { Status } from './status'
import { Form } from './forms'
import type { Field } from './fields'
import { at } from '../lib/at'
import { say } from '../i18n/messages'
import { inGroup } from './modelPatterns'
import { resolveSource } from './links'
import { densePeaks, ratesOf, unitSpecs } from './nvidia'
import type { GPU } from './data'
import { isNvidia, isOfficial } from './vendors'
import { writeSpec, inputSources, valueIsOfficial, Policy } from './specWriter'

/** What a figure is calculated from: the fields, and the document that relates them. */
type Basis = { inputs: Field[]; paper?: string | undefined; policy?: Policy }
function stepText(label: string, step: number) {
  if (step === 1) return say('formula.aiTopsSame', label)
  return step < 1
    ? say('formula.aiTopsRatio', label, '×', 1 / step)
    : say('formula.aiTopsRatio', label, '÷', step)
}

// Replace third-party values with figures computed from NVIDIA inputs. Never touch an NVIDIA listing.
export function preferOfficial(g: GPU) {
  if (isModded(g) || g.form === Form.superchip || g.form === Form.console || !isNvidia(g)) return g
  const { values: v, state, evidence, form } = g
  const known = (k: Field) => valueIsOfficial(g, k)
  function derive(k: Field, n: number, formula: string, { inputs, paper, policy }: Basis) {
    if (!Number.isFinite(n) || n <= 0 || !inputs.every(known)) return
    const sources = inputSources(g, inputs, paper)
    writeSpec(g, k, { value: n, status: Status.derived, sources, formula }, policy ?? Policy.official)
  }
  if (form === Form.multi) return g
  const old = v.fp32
  const stale = new Set((evidence.fp32 ?? []).filter((u) => !isOfficial(u)))
  derive('fp32', (v.cuda_cores! * v.boost_mhz! * 2) / 1e6, say('formula.officialFp32'), {
    inputs: ['cuda_cores', 'boost_mhz'],
  })
  if (known('fp32') && old && stale.size)
    for (const k of densePeaks) {
      if (state[k] !== Status.derived || v[k] == null || !evidence[k]?.some((u) => stale.has(u))) continue
      const ratio = Math.round((v[k]! / old) * 2) / 2
      writeSpec(
        g,
        k,
        {
          value: v.fp32! * ratio,
          status: Status.derived,
          sources: [...at(evidence, k).filter((u) => !stale.has(u)), ...at(evidence, 'fp32')],
          formula: say('formula.whitepaperRatio', ratio),
        },
        Policy.override,
      )
    }
  // NVIDIA rates AI TOPS as sparse FP4 on Blackwell, sparse FP8 on professional Ada and sparse INT8 on GeForce Ada.
  // GeForce runs FP32-accumulating formats at half the professional rate, so the divisors differ.
  const geforce = g.category === 'consumer'
  const { aiTops, ratio, peaks } = ratesOf(g)
  if (
    aiTops &&
    !inGroup(g, 'restricted') &&
    (form === Form.desktop || form === Form.laptop) &&
    known(aiTops.field) &&
    v.ai_tops === v[aiTops.field]
  ) {
    const top = aiTops.field
    const paper = resolveSource(aiTops.source)
    // Some laptop AI TOPS assume a clock far above the listed boost. Rate every precision at the listed boost
    // like FP32 and TF32, so formats stay comparable. The published headline itself is kept.
    const atBoost = geforce && known('fp32') && v[top]! / ratio(top) > v.fp32! * 1.03
    const label = top.replace('_sparse', '').toUpperCase()
    for (const k of peaks) {
      if (k === top) continue
      const basis = { paper, policy: Policy.recompute }
      if (atBoost)
        derive(k, v.fp32! * ratio(k), say('formula.boostClockRatio', ratio(k)), {
          ...basis,
          inputs: ['fp32'],
        })
      else {
        const step = ratio(top) / ratio(k)
        derive(k, v[top]! / step, stepText(label, step), { ...basis, inputs: [top] })
      }
    }
  }
  derive('bandwidth_GBps', (v.mem_rate! * v.bus_bits!) / 8, say('formula.officialBandwidth'), {
    inputs: ['mem_rate', 'bus_bits'],
  })
  derive('mem_rate', (v.bandwidth_GBps! * 8) / v.bus_bits!, say('formula.officialMemRate'), {
    inputs: ['bandwidth_GBps', 'bus_bits'],
  })
  unitSpecs(g, 'listed', (k, n, formula, inputs, paper) => derive(k, n, formula, { inputs, paper }))
  return g
}
