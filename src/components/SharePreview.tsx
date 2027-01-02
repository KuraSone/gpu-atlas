import { useCallback, useRef, useState } from 'react'
import { Check, Copy, Download, Share2 } from 'lucide-react'
import { cn } from '../lib/utils'
import { firstSection, pictureShape, type ShareData } from '../lib/shareImage'
import { useSharing, type Prepared } from '../lib/useSharing'
import CardPicker from './CardPicker'
import ShareSettings, { isPaged, sizesFor } from './ShareSettings'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

// Asked with an empty image, so the button is there before the real one is drawn.
const canShareImages = () =>
  !!navigator.canShare?.({ files: [new File([], 'image.png', { type: 'image/png' })] })
const canCopyImages = () => 'clipboard' in navigator && typeof ClipboardItem !== 'undefined'

// Keep the original ranks on ladders. Comparison charts rank the selected cards
// independently for each metric, including ties and unavailable values.
function selectedData(source: ShareData, ids: Set<string>): ShareData {
  const sections = source.sections.map((section) => {
    const rows = section.rows.filter((row) => ids.has(row.id))
    if (isPaged(source)) return { ...section, rows }
    const top = rows[0]?.ratio
    const placeOf = (rank?: string) =>
      rank === '—' ? rank : String(rows.findIndex((r) => r.rank === rank) + 1).padStart(2, '0')
    return {
      ...section,
      rows: rows.map((row) => ({
        ...row,
        rank: placeOf(row.rank),
        ratio: row.ratio != null && top ? row.ratio / top : row.ratio,
      })),
    }
  })
  return { ...source, sections }
}

export default function SharePreview({
  prepared,
  t,
  choosable,
  close,
}: {
  prepared: Prepared
  t: (text: string) => string
  choosable: boolean
  close: () => void
}) {
  const source = prepared.data
  const pane = useRef<HTMLDivElement>(null)
  const toTop = useCallback(() => pane.current?.scrollTo(0, 0), [])
  const sharing = useSharing(prepared, toTop)
  const { view, shot, ready, error, copied, change } = sharing
  const [choosing, setChoosing] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const { rows } = firstSection(view.data)
  const actions = [
    canCopyImages() && {
      icon: copied ? <Check /> : <Copy />,
      label: copied ? '已复制' : '复制图片',
      run: sharing.copy,
    },
    canShareImages() && { icon: <Share2 />, label: '分享', run: sharing.share },
    { icon: <Download />, label: '保存图片', run: sharing.save },
  ].filter((action) => !!action)
  // A few ticked cards leave nothing to set, so the dialog is no larger than their picture.
  const plain = isPaged(view.data) && !choosable && sizesFor(rows.length).length === 1
  const picker = (
    <CardPicker
      rows={firstSection(source).rows.map(({ id, name, detail }) => ({ id, name, detail }))}
      t={t}
      initial={view.data === source ? [] : rows.map((row) => row.id)}
      cancel={() => setChoosing(false)}
      label="预览图片"
      run={(ids) => {
        change({ size: Infinity, data: selectedData(source, new Set(ids)) })
        setChoosing(false)
      }}
    />
  )
  const preview = (
    <div className="share-body">
      <div ref={pane} className={cn('share-pane', zoomed && 'zoomed')} aria-busy={!ready && !error}>
        {shot && (
          <button
            className="share-zoom"
            aria-label={t('放大预览')}
            aria-pressed={zoomed}
            onClick={() => setZoomed(!zoomed)}
          >
            <img src={shot.url} alt={view.data.title} />
          </button>
        )}
        {!shot && !error && <p>{t('正在生成图片')}</p>}
      </div>
      {!plain && (
        <ShareSettings
          t={t}
          view={view}
          source={source}
          change={change}
          choose={choosable && (() => setChoosing(true))}
        />
      )}
      <div className="share-buttons">
        {error && <p role="alert">{t(error)}</p>}
        {actions.map(({ icon, label, run }, i) => (
          <Button
            key={i}
            variant={i ? 'outline' : 'default'}
            className={i ? 'tool' : 'primary'}
            disabled={!ready}
            onClick={() => ready && void run(ready.file)}
          >
            {icon}
            {t(label)}
          </Button>
        ))}
      </div>
    </div>
  )
  return (
    // Leaving the list of cards returns to the picture.
    <Dialog open onOpenChange={(open) => !open && (choosing ? setChoosing(false) : close())}>
      <DialogContent
        className={cn('dialog share-panel p-0', !choosing && 'share-preview', plain && 'plain')}
        style={plain ? pictureShape(rows.length) : undefined}
        closeLabel={t('关闭')}
      >
        <DialogHeader>
          <DialogTitle>{t(choosing ? '选择显卡' : '分享图片')}</DialogTitle>
        </DialogHeader>
        {choosing ? picker : preview}
      </DialogContent>
    </Dialog>
  )
}
