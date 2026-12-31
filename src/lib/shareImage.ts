import { at } from './at'
import display from '../../data/catalog/display.json'
type ImageRow = {
  id: string
  name: string
  detail: string
  rank?: string
  cells: string[]
  ratio?: number
  color?: string
}
// The first label names the cards, the others name the columns.
type Section = { labels: string[]; rows: ImageRow[] }
export type ShareData = {
  title: string
  // Names of the bar colours, already translated.
  groups?: Record<string, string>
  sections: Section[]
}

export const firstSection = (data: ShareData) => at(data.sections, 0)
const colors: Record<string, string> = display.share.colors
const width = 1200
const pad = 56
const right = width - pad
const rowHeight = 80
const footerHeight = 188

async function drawSiteCode(ctx: CanvasRenderingContext2D, site: URL, top: number) {
  const { default: qrcode } = await import('qrcode-generator')
  const qr = qrcode(0, 'M')
  qr.addData(site.href)
  qr.make()
  // Keep a white four-module margin and draw whole pixels in both themes.
  const count = qr.getModuleCount()
  const cell = Math.floor((footerHeight - 28) / (count + 8))
  const side = (count + 8) * cell
  const x = right - side
  const y = top + Math.floor((footerHeight - side) / 2)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(x, y, side, side, 10)
  ctx.fill()
  ctx.fillStyle = '#000'
  for (let row = 0; row < count; row++)
    for (let col = 0; col < count; col++)
      if (qr.isDark(row, col)) ctx.fillRect(x + (col + 4) * cell, y + (row + 4) * cell, cell, cell)
}

// Draw at a fixed resolution so the saved layout is independent of viewport size.
export async function renderImage(
  data: ShareData,
  start: number,
  size: number,
  dark: boolean,
): Promise<Blob> {
  // Keep the deployment directory, excluding filters, query parameters and fragments.
  const site = new URL('./', window.location.href)
  const canvas = document.createElement('canvas')
  const paged = data.sections.length === 1
  const total = firstSection(data).rows.length
  const sections = data.sections.map((s) => ({
    ...s,
    rows: paged ? s.rows.slice(start, start + size) : s.rows,
  }))
  const isTable = firstSection(data).labels.length > 2
  const present = new Set(sections.flatMap((s) => s.rows.map((row) => row.color ?? '')))
  const legend = Object.entries(data.groups ?? {}).filter(([id]) => present.has(id))
  const showLegend = legend.length > 1
  // A single ranking names its metric under the title. Several rankings each get a heading.
  const headerHeight = (paged && !isTable ? 172 : 124) + (showLegend ? 44 : 0)
  const headingHeight = paged && !isTable ? 0 : 58
  canvas.width = width
  canvas.height =
    headerHeight +
    sections.reduce((h, s) => h + headingHeight + s.rows.length * rowHeight, 0) +
    (sections.length - 1) * 22 +
    32 +
    footerHeight
  const ctx = canvas.getContext('2d')!
  const ink = dark ? '#ebf3f8' : '#192432'
  const muted = dark ? '#a2b3bf' : '#6a7789'
  const accent = dark ? '#5ce4ba' : '#007e62'
  const page = dark ? '#182129' : '#ffffff'
  const soft = dark ? '#10151a' : '#f3f6f8'
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient,
    r: number | number[] = 0,
  ) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  // Returns the drawn width. Text that does not fit first shrinks a little, then ends in an ellipsis.
  function text(
    value: string,
    x: number,
    y: number,
    room: number,
    font: number,
    color = ink,
    bold = false,
    end = false,
  ) {
    const setFont = (px: number) =>
      (ctx.font = (bold ? '600 ' : '') + px + 'px Inter, Arial, "Microsoft YaHei", sans-serif')
    setFont(font)
    if (ctx.measureText(value).width > room) setFont(font * 0.86)
    let shown = value
    while (shown && ctx.measureText(shown).width > room) shown = shown.slice(0, -2).trimEnd() + '…'
    ctx.fillStyle = color
    ctx.textAlign = end ? 'right' : 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(shown, x, y)
    return ctx.measureText(shown).width
  }
  function logo(x: number, y: number, scale: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.transform(1, 0, -0.25, 1, 9, 0)
    rect(0, 18, 10, 19, '#12b988')
    rect(14, 9, 10, 28, '#089b74')
    rect(28, 0, 10, 37, '#087c61')
    ctx.restore()
  }
  function bar(x: number, y: number, w: number, tone: string) {
    const fill = ctx.createLinearGradient(x, 0, x + w, 0)
    fill.addColorStop(0, tone + '9e')
    fill.addColorStop(1, tone)
    rect(x, y - 10, w, 20, fill, [4, 10, 10, 4])
  }

  rect(0, 0, width, canvas.height, page)
  text(data.title, pad, 74, 760, 46, ink, true)
  const range =
    paged && total > size ? start + 1 + '–' + (start + at(sections, 0).rows.length) + ' / ' + total : ''
  if (range) text(range, right, 76, 260, 24, muted, false, true)
  if (paged && !isTable) text(at(firstSection(data).labels, 1), pad, 126, 900, 26, muted)
  let y = headerHeight
  if (showLegend) {
    let x = pad
    for (const [id, label] of legend) {
      rect(x, headerHeight - 46, 16, 16, colors[id] ?? accent, 5)
      x += 26 + text(label, x + 26, headerHeight - 37, 240, 22, muted) + 30
    }
  }
  sections.forEach(({ labels, rows }, index) => {
    if (index) y += 22
    const columns = labels.length - 1
    const colWidth = isTable ? 620 / columns : 0
    const end = (i: number) => right - (columns - 1 - i) * colWidth
    if (headingHeight) {
      if (isTable) {
        text(at(labels, 0), pad, y + 24, 400, 22, muted)
        labels.slice(1).forEach((v, i) => text(v, end(i), y + 24, colWidth - 16, 22, muted, false, true))
      } else text(at(labels, 1), pad, y + 24, 900, 28, ink, true)
      y += headingHeight
    }
    for (const row of rows) {
      const middle = y + rowHeight / 2
      const left = row.rank ? pad + 62 : pad
      if (row.rank) text(row.rank, pad, middle, 54, 25, Number(row.rank) <= 3 ? accent : muted, true)
      const barLeft = 480
      const room = (isTable ? right - columns * colWidth : barLeft) - left - 24
      text(row.name, left, row.detail ? middle - 15 : middle, room, 28, ink, true)
      if (row.detail) text(row.detail, left, middle + 19, room, 20, muted)
      if (isTable) row.cells.forEach((v, i) => text(v, end(i), middle, colWidth - 16, 26, ink, true, true))
      else {
        const length = row.ratio == null ? 0 : Math.max(5, (right - barLeft - 130) * row.ratio)
        if (length) bar(barLeft, middle, length, colors[row.color ?? ''] ?? '#12b28b')
        text(at(row.cells, 0), barLeft + (length ? length + 16 : 0), middle, 300, 27, ink, true)
      }
      y += rowHeight
    }
  })
  y += 32
  rect(0, y, width, footerHeight, soft)
  logo(pad, y + 56, 1.05)
  text('GPU Atlas', pad + 64, y + 78, 600, 34, ink, true)
  text(site.host + site.pathname.replace(/\/$/, ''), pad, y + 126, 800, 23, muted)
  await drawSiteCode(ctx, site, y)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('PNG'))), 'image/png'),
  )
}
