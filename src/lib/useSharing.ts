import { useEffect, useReducer } from 'react'
import { firstSection, type ShareData } from './shareImage'
import { renderImage } from './sharePainter'
import { firstSharing, nextSharing, type Sharing, type View } from './sharing'

const isDark = () => document.documentElement.classList.contains('dark')

/** A picture on its way before the dialog opens. */
export type Prepared = { data: ShareData; size: number; image: Promise<Blob> }
export function startImage(data: ShareData, size: number): Prepared {
  const image = renderImage({ data, start: 0, size, dark: isDark() })
  // The dialog reports a failure. Without a dialog nobody needs it.
  image.catch(() => {})
  return { data, size, image }
}

/** The state of the dialog, and the picture of its view. `drawn` runs just before a new one shows. */
export function useSharing(prepared: Prepared, drawn: () => void) {
  const [{ view, picture, notice }, send] = useReducer(
    nextSharing,
    { data: prepared.data, start: 0, size: prepared.size },
    firstSharing,
  )
  const { last: shot } = picture
  useEffect(() => {
    let cancelled = false
    async function generate() {
      const { data, start, size } = view
      const total = firstSection(data).rows.length
      const first = data === prepared.data && !start && size === prepared.size
      const blob = await (first ? prepared.image : renderImage({ data, start, size, dark: isDark() }))
      if (cancelled) return
      const name = 'GPU-Atlas-' + (start + 1) + '-' + Math.min(total, start + size) + '.png'
      const file = new File([blob], name, { type: 'image/png' })
      const url = URL.createObjectURL(file)
      // Unpacked beside the page too, and not in the middle of a motion.
      const image = new Image()
      image.src = url
      await image.decode().catch(() => {})
      if (cancelled) return URL.revokeObjectURL(url)
      drawn()
      send({ type: 'drawn', of: view, drawn: { url, file } })
    }
    generate().catch(() => {
      if (!cancelled) send({ type: 'failed', of: view })
    })
    return () => {
      cancelled = true
    }
  }, [view, prepared, drawn])
  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot])

  const tell = (notice: NonNullable<Sharing['notice']>) => send({ type: 'noticed', of: view, notice })
  async function share(file: File) {
    try {
      await navigator.share({ files: [file], title: view.data.title })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        tell({ kind: 'failed', text: '分享失败，请保存图片后分享' })
    }
  }
  async function copy(file: File) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })])
      tell({ kind: 'copied' })
    } catch {
      tell({ kind: 'failed', text: '复制失败，请保存图片后分享' })
    }
  }
  function save(file: File) {
    const link = document.createElement('a')
    link.href = shot!.url
    link.download = file.name
    link.click()
  }
  const failure = notice?.kind === 'failed' ? notice.text : undefined
  return {
    view,
    /** The last picture, also while the next one is drawn. */
    shot,
    ready: picture.state === 'ready' ? picture.last : undefined,
    error: picture.state === 'failed' ? '图片生成失败' : failure,
    copied: notice?.kind === 'copied',
    /** Another view starts with its first cards. */
    change: (next: Partial<View>) => send({ type: 'change', view: { ...view, start: 0, ...next } }),
    share,
    copy,
    save,
  }
}
