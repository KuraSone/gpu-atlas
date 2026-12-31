import display from '../../data/catalog/display.json'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Download, ListChecks, Share2 } from 'lucide-react'
import CardPicker from './CardPicker'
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
        {t('分享')}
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

function Preview({ prepared, t, close }: { prepared: Prepared; t: Props['t']; close: () => void }) {
  const source = prepared.data
  const [data, setData] = useState(source)
  const [choosing, setChoosing] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(defaultSize)
  const [start, setStart] = useState(0)
  const [image, setImage] = useState<{ url: string; file: File }>()
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const total = firstSection(data).rows.length
  useEffect(() => {
    let cancelled = false
    let url = ''
    if (bodyRef.current) bodyRef.current.scrollTop = 0
    async function generate() {
      const first = data === prepared.data && !start && size === defaultSize
      const blob = await (first ? prepared.image : renderImage(data, start, size, isDark()))
      if (cancelled) return
      url = URL.createObjectURL(blob)
      const file = new File(
        [blob],
        'GPU-Atlas-' + (start + 1) + '-' + Math.min(total, start + size) + '.png',
        { type: 'image/png' },
      )
      setImage({ url, file })
    }
    generate().catch(() => {
      if (!cancelled) setError('图片生成失败')
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, start, size, total, prepared])
  function changePage(nextStart: number, nextSize = size, nextData = data) {
    setError('')
    setCopied(false)
    setImage(undefined)
    setStart(nextStart)
    setSize(nextSize)
    setData(nextData)
  }
  async function share(file: File) {
    try {
      await navigator.share({ files: [file], title: data.title })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError('分享失败，请保存图片后分享')
    }
  }
  async function copy(file: File) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })])
      setError('')
      setCopied(true)
    } catch {
      setError('复制失败，请保存图片后分享')
    }
  }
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
      <DialogContent className="dialog share-panel p-0" closeLabel={t('关闭')}>
        <DialogHeader className="flex-row items-center justify-between gap-2">
          <DialogTitle>{t(choosing ? '选择显卡' : '分享图片')}</DialogTitle>
          {!choosing && (
            <Button variant="outline" size="sm" className="pick-gpus" onClick={() => setChoosing(true)}>
              <ListChecks />
              {t('选择显卡')}
            </Button>
          )}
        </DialogHeader>
        {choosing ? (
          <CardPicker
            rows={firstSection(source).rows.map(({ id, name, detail, cells }) => ({
              id,
              name,
              detail,
              value: source.sections.length === 1 && cells.length === 1 ? cells[0] : undefined,
            }))}
            t={t}
            initial={data === source ? [] : firstSection(data).rows.map((row) => row.id)}
            cancel={() => setChoosing(false)}
            actions={[
              {
                label: '预览图片',
                primary: true,
                run: (ids) => {
                  changePage(
                    0,
                    ids.length > defaultSize ? Math.max(...pageSizes) : defaultSize,
                    selectedData(source, new Set(ids)),
                  )
                  setChoosing(false)
                },
              },
            ]}
          />
        ) : (
          <>
            {data.sections.length === 1 && total > 5 && (
              <div className="share-controls">
                <select
                  aria-label={t('每张条数')}
                  value={size}
                  onChange={(e) => changePage(0, Number(e.target.value))}
                >
                  {pageSizes
                    .filter((n) => n <= defaultSize || total > defaultSize)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n} {t('条/张')}
                      </option>
                    ))}
                </select>
                <div className="share-pages">
                  <button aria-label={t('上一页')} disabled={!start} onClick={() => changePage(start - size)}>
                    <ChevronLeft />
                  </button>
                  <span>
                    {start + 1}–{Math.min(total, start + size)} / {total}
                  </span>
                  <button
                    aria-label={t('下一页')}
                    disabled={start + size >= total}
                    onClick={() => changePage(start + size)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
            )}
            <div ref={bodyRef} className="dialog-body" aria-busy={!image && !error}>
              {image ? <img src={image.url} alt={data.title} /> : !error && t('正在生成图片')}
            </div>
            {error && <p role="alert">{t(error)}</p>}
            {image && (
              <div className="share-actions">
                {navigator.clipboard && typeof ClipboardItem !== 'undefined' && (
                  <Button variant="outline" className="tool" onClick={() => copy(image.file)}>
                    <Copy />
                    {t(copied ? '已复制' : '复制图片')}
                  </Button>
                )}
                <a className="primary" href={image.url} download={image.file.name}>
                  <Download />
                  {t('保存图片')}
                </a>
                {navigator.canShare?.({ files: [image.file] }) && (
                  <Button className="primary" onClick={() => share(image.file)}>
                    <Share2 />
                    {t('分享')}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
