export type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export const font = (size: number, bold = false) =>
  (bold ? '600 ' : '') + size + 'px "Inter Variable", Arial, "Microsoft YaHei", sans-serif'

const light = { ink: '#192432', muted: '#6a7789', accent: '#007e62', page: '#ffffff', soft: '#f3f6f8' }
const dark: typeof light = {
  ink: '#ebf3f8',
  muted: '#a2b3bf',
  accent: '#5ce4ba',
  page: '#182129',
  soft: '#10151a',
}

type Box = [x: number, y: number, width: number, height: number]
type Line = {
  x: number
  /** The middle of the line. */
  y: number
  room: number
  size: number
  color?: string
  bold?: boolean
  /** `x` is where the text ends. */
  end?: boolean
}
export type Brush = ReturnType<typeof brushOn>

export function brushOn(ctx: Context, isDark: boolean) {
  const palette = isDark ? dark : light
  function rect(color: string | CanvasGradient, box: Box, radius = 0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(...box, radius)
    ctx.fill()
  }
  /** Returns the drawn width. Text that does not fit first shrinks a little, then ends in an ellipsis. */
  function text(value: string, { x, y, room, size, color = palette.ink, bold = false, end = false }: Line) {
    ctx.font = font(size, bold)
    if (ctx.measureText(value).width > room) ctx.font = font(size * 0.86, bold)
    let shown = value
    while (shown && ctx.measureText(shown).width > room) shown = shown.slice(0, -2).trimEnd() + '…'
    ctx.fillStyle = color
    ctx.textAlign = end ? 'right' : 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(shown, x, y)
    return ctx.measureText(shown).width
  }
  const widthOf = (value: string, size: number, bold = false) => {
    ctx.font = font(size, bold)
    return ctx.measureText(value).width
  }
  function bar(x: number, y: number, width: number, tone: string) {
    const fill = ctx.createLinearGradient(x, 0, x + width, 0)
    fill.addColorStop(0, tone + '9e')
    fill.addColorStop(1, tone)
    rect(fill, [x, y - 6, width, 13], 5)
  }
  function logo(x: number, y: number, scale: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.transform(1, 0, -0.25, 1, 9, 0)
    rect('#12b988', [0, 18, 10, 19])
    rect('#089b74', [14, 9, 10, 28])
    rect('#087c61', [28, 0, 10, 37])
    ctx.restore()
  }
  return { ...palette, rect, text, widthOf, bar, logo }
}

type Place = { right: number; top: number; height: number; zoom: number }
export async function drawSiteCode(ctx: Context, site: URL, { right, top, height, zoom }: Place) {
  const { default: qrcode } = await import('qrcode-generator')
  const qr = qrcode(0, 'M')
  qr.addData(site.href)
  qr.make()
  // Keep a white four-module margin and draw whole pixels in both themes, also in a smaller picture.
  const count = qr.getModuleCount()
  const cell = Math.floor(((height - 28) * zoom) / (count + 8))
  const side = (count + 8) * cell
  const x = Math.round(right * zoom) - side
  const y = Math.round(top * zoom + (height * zoom - side) / 2)
  ctx.save()
  ctx.resetTransform()
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(x, y, side, side, 10)
  ctx.fill()
  ctx.fillStyle = '#000'
  for (let row = 0; row < count; row++)
    for (let col = 0; col < count; col++)
      if (qr.isDark(row, col)) ctx.fillRect(x + (col + 4) * cell, y + (row + 4) * cell, cell, cell)
  ctx.restore()
}
