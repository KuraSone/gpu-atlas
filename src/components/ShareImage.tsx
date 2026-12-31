import display from '../../data/catalog/display.json'
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, Download, ListChecks, Share2 } from 'lucide-react'
import CardPicker from './CardPicker'
import Choices from './Choices'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { firstSection, renderImage, type ShareData } from '../lib/shareImage'

const { defaultSize, pageSizes } = display.share

const isDark = () => document.documentElement.classList.contains('dark')
type Prepared = { data: ShareData; image: Promise<Blob> }
function startImage(data: ShareData): Prepared {
  // Let the pointer event finish before drawing.
  const image = new Promise((resolve) => setTimeout(resolve))
    .then(() => document.fonts.ready)
    .then(() => renderImage(data, 0, defaultSize, isDark()))
  // The dialog reports a failure. Without a dialog nobody needs it.
  image.catch(() => {})
  return { data, image }
}

type Props = { t: (s: string) => string; disabled: boolean; build: () => ShareData }

export default function ShareImage({ t, disabled, build }: Props) {
  const [prepared, setPrepared] = useState<Prepared>()
  const early = useRef<Prepared>(undefined)
  // The image starts when the pointer reaches the button, so it is usually ready with the dialog.
  const prepare = () => (early.current ??= startImage(build()))
  const forget = () => (early.current = undefined)
  return (
    <>
      <Button
        variant="outline"
        className="tool share"
        disabled={disabled}
        aria-label={t('分享图片')}
        onPointerEnter={prepare}
        onPointerDown={prepare}
        onPointerLeave={forget}
        onClick={() => {
          setPrepared(prepare())
          forget()
        }}
      >
        <Share2 />
        <span>{t('分享')}</span>
      </Button>
      {prepared && <Preview prepared={prepared} t={t} close={() => setPrepared(undefined)} />}
    </>
  )
}

// Keep the original ranks on ladders. Comparison charts rank the selected cards
// independently for each metric, including ties and unavailable values.
function selectedData(source: ShareData, ids: Set<string>): ShareData {
  const sections = source.sections.map((section) => {
    const rows = section.rows.filter((row) => ids.has(row.id))
    if (source.sections.length === 1) return { ...section, rows }
    const top = rows[0]?.ratio
    return {
      ...section,
      rows: rows.map((row) => ({
        ...row,
        rank:
          row.rank === '—' ? '—' : String(rows.findIndex((r) => r.rank === row.rank) + 1).padStart(2, '0'),
        ratio: row.ratio != null && top ? row.ratio / top : row.ratio,
      })),
    }
  })
  return { ...source, sections }
}

// What the picture shows. Every result names its view, so one that comes late says nothing about the next picture.
type View = { data: ShareData; start: number; size: number }
type Shot = { of: View; url: string; file: File }
type Notice = { of: View; kind: 'copied' } | { of: View; kind: 'error'; text: string }

function Preview({ prepared, t, close }: { prepared: Prepared; t: Props['t']; close: () => void }) {
  const source = prepared.data
  const [view, setView] = useState<View>({ data: source, start: 0, size: defaultSize })
  const { data, start, size } = view
  const [choosing, setChoosing] = useState(false)
  const pane = useRef<HTMLDivElement>(null)
  const [shot, setShot] = useState<Shot>()
  const [lastNotice, setNotice] = useState<Notice>()
  const notice = lastNotice?.of === view ? lastNotice : undefined
  const error = notice?.kind === 'error' && notice.text
  const copied = notice?.kind === 'copied'
  const fail = (text: string) => setNotice({ of: view, kind: 'error', text })
  const [zoomed, setZoomed] = useState(false)
  const total = firstSection(data).rows.length
  const end = Math.min(total, start + size)
  const paged = data.sections.length === 1
  useEffect(() => {
    let cancelled = false
    async function generate() {
      const { data, start, size } = view
      const total = firstSection(data).rows.length
      const first = data === prepared.data && !start && size === defaultSize
      const blob = await (first ? prepared.image : renderImage(data, start, size, isDark()))
      if (cancelled) return
      const name = 'GPU-Atlas-' + (start + 1) + '-' + Math.min(total, start + size) + '.png'
      const file = new File([blob], name, { type: 'image/png' })
      pane.current?.scrollTo(0, 0)
      setShot({ url: URL.createObjectURL(file), file, of: view })
    }
    generate().catch(() => {
      if (!cancelled) setNotice({ of: view, kind: 'error', text: '图片生成失败' })
    })
    return () => {
      cancelled = true
    }
  }, [view, prepared])
  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot])
  // The last image stays in view until the next one is drawn, so the dialog does not flicker.
  const ready = shot?.of === view ? shot : undefined
  const change = (next: Partial<View>) => setView({ ...view, start: 0, ...next })
  async function share(file: File) {
    try {
      await navigator.share({ files: [file], title: data.title })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) fail('分享失败，请保存图片后分享')
    }
  }
  async function copy(file: File) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })])
      setNotice({ of: view, kind: 'copied' })
    } catch {
      fail('复制失败，请保存图片后分享')
    }
  }
  const canCopy = 'clipboard' in navigator && typeof ClipboardItem !== 'undefined'
  const canShare = !!shot && !!navigator.canShare?.({ files: [shot.file] })
  const sizes = [...pageSizes.filter((n) => n < total), Infinity]
  const settings = (
    <div className="share-settings">
      {paged && sizes.length > 1 && (
        <section>
          <h3>{t('每张显示')}</h3>
          <Choices
            className="share-sizes"
            label={t('每张显示')}
            options={sizes.map((n) => ({ id: String(n), label: n === Infinity ? t('全部') : String(n) }))}
            value={String(sizes.includes(size) ? size : Infinity)}
            pick={(n) => change({ size: Number(n) })}
          />
        </section>
      )}
      {paged && total > size && (
        <section>
          <h3>{t('排名范围')}</h3>
          <div className="share-pages">
            <button
              aria-label={t('上一页')}
              disabled={!start}
              onClick={() => change({ start: start - size })}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite">
              {start + 1}–{end} <small>/ {total}</small>
            </span>
            <button
              aria-label={t('下一页')}
              disabled={end >= total}
              onClick={() => change({ start: start + size })}
            >
              <ChevronRight />
            </button>
          </div>
        </section>
      )}
      <section>
        <h3>
          {t('图中显卡')}
          {data !== source && (
            <button className="share-all" onClick={() => change({ size: defaultSize, data: source })}>
              {t('恢复全部')}
            </button>
          )}
        </h3>
        <Button variant="outline" className="tool pick-gpus" onClick={() => setChoosing(true)}>
          <ListChecks />
          {t('选择显卡')}
          <small>{data === source ? t('全部') : total}</small>
        </Button>
      </section>
    </div>
  )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          if (choosing) setChoosing(false)
          else close()
        }
      }}
    >
      <DialogContent
        className={'dialog share-panel p-0' + (choosing ? '' : ' share-preview')}
        closeLabel={t('关闭')}
      >
        <DialogHeader>
          <DialogTitle>{t(choosing ? '选择显卡' : '分享图片')}</DialogTitle>
        </DialogHeader>
        {choosing ? (
          <CardPicker
            rows={firstSection(source).rows.map(({ id, name, detail, cells }) => ({
              id,
              name,
              detail,
              value: paged && cells.length === 1 ? cells[0] : undefined,
            }))}
            t={t}
            initial={data === source ? [] : firstSection(data).rows.map((row) => row.id)}
            cancel={() => setChoosing(false)}
            actions={[
              {
                label: '预览图片',
                primary: true,
                run: (ids) => {
                  change({ size: Infinity, data: selectedData(source, new Set(ids)) })
                  setChoosing(false)
                },
              },
            ]}
          />
        ) : (
          <div className="share-body">
            <div ref={pane} className={'share-pane' + (zoomed ? ' zoomed' : '')} aria-busy={!ready && !error}>
              {shot ? (
                <button
                  className="share-zoom"
                  aria-label={t('放大预览')}
                  aria-pressed={zoomed}
                  onClick={() => setZoomed(!zoomed)}
                >
                  <img src={shot.url} alt={data.title} />
                </button>
              ) : (
                !error && <p>{t('正在生成图片')}</p>
              )}
            </div>
            {settings}
            <div className="share-buttons">
              {error && <p role="alert">{t(error)}</p>}
              {canShare && (
                <Button className="primary" disabled={!ready} onClick={() => ready && share(ready.file)}>
                  <Share2 />
                  {t('分享')}
                </Button>
              )}
              <Button
                variant="outline"
                className={canShare ? 'tool' : 'primary'}
                disabled={!ready}
                onClick={() => {
                  if (!ready) return
                  const link = document.createElement('a')
                  link.href = ready.url
                  link.download = ready.file.name
                  link.click()
                }}
              >
                <Download />
                {t('保存图片')}
              </Button>
              {canCopy && (
                <Button
                  variant="outline"
                  className={'tool' + (copied ? ' done' : '')}
                  disabled={!ready}
                  onClick={() => ready && copy(ready.file)}
                >
                  {copied ? <Check /> : <Copy />}
                  {t(copied ? '已复制' : '复制图片')}
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
