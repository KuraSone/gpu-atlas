import { at } from '../lib/at'
import { say } from '../i18n/messages'
import { inGroup } from './modelPatterns'
import { canInheritTensor } from './tensorSupport'
import specs from '../../data/catalog/official.json'
import computeCapabilities from '../../data/catalog/computeCapabilities.json'
import type { GPU } from './data'
import { isNvidia, isOfficial } from './vendors'
import { writeSpec, inputSources, valueIsOfficial } from './specWriter'

// Units per SM and throughput ratios, keyed by CUDA compute capability.
type Family = {
  cores: number
  fp64?: number
  tensor?: number
  generation?: string
  rt?: boolean
  paper?: string
}
const families: Record<string, Family> = computeCapabilities
const precision = specs.precision

// Replace third-party values with figures computed from NVIDIA inputs. Never touch an NVIDIA listing.
export function preferOfficial(g: GPU) {
  if (g.modded || g.form === 'superchip' || g.form === 'console' || !isNvidia(g)) return g
  const { values: v, state, evidence, arch, form } = g
  const known = (k: string) => valueIsOfficial(g, k)
  function derive(
    k: string,
    n: number | string,
    formula: string,
    inputs: string[],
    paper?: string,
    digits = 3,
    recompute = false,
  ) {
    if (typeof n === 'number' && (!Number.isFinite(n) || n <= 0)) return
    if (!inputs.every(known)) return
    writeSpec(
      g,
      k,
      {
        value: typeof n === 'number' ? +n.toFixed(digits) : n,
        status: 'derived',
        sources: inputSources(g, inputs, paper),
        formula,
      },
      recompute ? 'recompute' : 'official',
    )
  }
  if (form === 'multi') return g
  const old = v.fp32
  const stale = new Set((evidence.fp32 ?? []).filter((u) => !isOfficial(u)))
  derive('fp32', (v.cuda_cores! * v.boost_mhz! * 2) / 1e6, say('formula.officialFp32'), [
    'cuda_cores',
    'boost_mhz',
  ])
  if (known('fp32') && old && stale.size)
    for (const k of precision) {
      if (state[k] !== 'derived' || v[k] == null || !evidence[k]?.some((u) => stale.has(u))) continue
      const ratio = Math.round((v[k]! / old) * 2) / 2
      writeSpec(
        g,
        k,
        {
          value: +(v.fp32! * ratio).toFixed(1),
          status: 'derived',
          sources: [...at(evidence, k).filter((u) => !stale.has(u)), ...at(evidence, 'fp32')],
          formula: say('formula.whitepaperRatio', ratio),
        },
        'override',
      )
    }
  // NVIDIA rates AI TOPS as sparse FP4 on Blackwell, sparse FP8 on professional Ada and sparse INT8 on GeForce Ada.
  // GeForce runs FP32-accumulating formats at half the professional rate, so the divisors differ.
  const geforce = g.category === 'consumer'
  const profile =
    specs.conversions[arch as keyof typeof specs.conversions]?.[geforce ? 'consumer' : 'professional']
  const top = profile?.top
  if (
    top &&
    !inGroup(g, 'restricted') &&
    ['desktop', 'laptop'].includes(form) &&
    known(top) &&
    v.ai_tops === v[top]
  ) {
    const { steps, paper } = profile
    // Some laptop AI TOPS assume a clock far above the listed boost. Rate every precision at the listed boost
    // like FP32 and TF32, so formats stay comparable. The published headline itself is kept.
    const base = steps.tf32
    const atBoost = geforce && known('fp32') && v[top]! / base > v.fp32! * 1.03
    const label = top.startsWith('fp4') ? 'FP4' : top.startsWith('fp8') ? 'FP8' : 'INT8'
    for (const [k, step] of Object.entries(steps)) {
      if (atBoost) {
        const ratio = base / step
        derive(k, v.fp32! * ratio, say('formula.boostClockRatio', ratio), ['fp32'], paper, 1, true)
        continue
      }
      derive(
        k,
        v[top]! / step,
        step === 1
          ? say('formula.aiTopsSame', label)
          : step < 1
            ? say('formula.aiTopsRatio', label, '×', 1 / step)
            : say('formula.aiTopsRatio', label, '÷', step),
        [top],
        paper,
        1,
        true,
      )
    }
  }
  derive(
    'bandwidth_GBps',
    (v.mem_rate! * v.bus_bits!) / 8,
    say('formula.officialBandwidth'),
    ['mem_rate', 'bus_bits'],
    undefined,
    1,
  )
  derive('mem_rate', (v.bandwidth_GBps! * 8) / v.bus_bits!, say('formula.officialMemRate'), [
    'bandwidth_GBps',
    'bus_bits',
  ])
  const family = families[g.attrs?.cc ?? '']
  if (!family || !family.paper) return g
  const { cores, fp64, tensor, generation, paper } = family
  if (v.cuda_cores && v.cuda_cores % cores === 0)
    derive('sm', v.cuda_cores / cores, say('formula.officialSm', cores), ['cuda_cores', 'cc'], paper)
  if (tensor && state.tensor !== 'not_applicable' && canInheritTensor(g)) {
    derive('tensor', v.sm! * tensor, say('formula.officialTensor', tensor), ['sm'], paper)
    if (generation && g.attrs && !known('tensor_gen') && known('cc')) {
      derive(
        'tensor_gen',
        generation,
        say('formula.officialTensorGeneration', at(g.attrs, 'cc')),
        ['cc'],
        paper,
      )
    }
    if (family.rt) derive('rt', v.sm!, say('formula.officialRt'), ['sm'], paper)
  }
  if (fp64) derive('fp64', v.fp32! / fp64, say('formula.officialFp64', fp64), ['fp32', 'cc'], paper, 4)
  return g
}
