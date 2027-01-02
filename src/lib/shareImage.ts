import type { CSSProperties } from 'react'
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
const pad = 56
const gap = 44
const footerHeight = 188
const dense = display.share.dense

const font = (size: number, bold = false) =>
  (bold ? '600 ' : '') + size + 'px "Inter Variable", Arial, "Microsoft YaHei", sans-serif'

// Phones refuse to draw more than 16,384 pixels in height or 16.7 million in all.
const fit = (width: number, height: number) =>
  Math.min(1, 16_000 / height, Math.sqrt(16e6 / (width * height)))
const fullRow = 78
const fullHeight = (count: number) => 172 + 44 + count * fullRow + 32 + footerHeight

/**
 * One column from top to bottom. A long list looks like a short one, only smaller. Compact rows are for a list
 * that would become too small to read, and another column for one that is too long even then.
 */
function layout(count: number, isTable: boolean) {
  if (fit(1200, fullHeight(count)) >= dense.belowScale)
    return { stacks: 1, compact: false, k: 1, column: 1200 - 2 * pad, rowHeight: fullRow }
  const { width, height } = isTable ? dense.table : dense.ranking
  const smallest = Math.min(1, Math.sqrt(dense.maxPixels / (count * width * height)))
  const scale = (stacks: number) =>
    Math.min(1, dense.maxHeight / (Math.ceil(count / stacks) * height), stacks > 1 ? smallest : 1)
  const stacks = [1, 2].find((n) => scale(n) >= dense.minScale) ?? 3
  const k = scale(stacks)
  const column = stacks > 1 ? Math.floor(width * k) : width
  return { stacks, compact: true, k, column, rowHeight: Math.floor(height * k) }
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
/** Height by width of a picture with this many cards, for a place that is there before the picture. */
export const pictureShape = (count: number) => ({ '--shape': fullHeight(count) / 1200 }) as CSSProperties

async function drawSiteCode(ctx: Context, site: URL, right: number, top: number, zoom: number) {
  const { default: qrcode } = await import('qrcode-generator')
  const qr = qrcode(0, 'M')
  qr.addData(site.href)
  qr.make()
  // Keep a white four-module margin and draw whole pixels in both themes, also in a smaller picture.
  const count = qr.getModuleCount()
  const cell = Math.floor(((footerHeight - 28) * zoom) / (count + 8))
  const side = (count + 8) * cell
  const x = Math.round(right * zoom) - side
  const y = Math.round(top * zoom + (footerHeight * zoom - side) / 2)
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

// Draw at a fixed resolution so the saved layout is independent of viewport size.
export type Order = { data: ShareData; start: number; size: number; dark: boolean; site: string }
export async function paint(ctx: Context, { data, start, size, dark, site: address }: Order) {
  const site = new URL(address)
  const { canvas } = ctx
  const paged = data.sections.length === 1
  const sections = data.sections.map((s) => ({
    ...s,
    rows: paged ? s.rows.slice(start, start + size) : s.rows,
  }))
  const isTable = firstSection(data).labels.length > 2
  const { stacks, compact, k, column, rowHeight } = layout(paged ? at(sections, 0).rows.length : 0, isTable)
  const width = 2 * pad + stacks * column + (stacks - 1) * gap
  const right = width - pad
  const present = new Set(sections.flatMap((s) => s.rows.map((row) => row.color ?? '')))
  const legend = Object.entries(data.groups ?? {}).filter(([id]) => present.has(id))
  const showLegend = legend.length > 1
  ctx.font = font(22)
  let [legendX, legendRow] = [pad, 0]
  const legendItems = legend.map(([id, label]) => {
    const room = 26 + ctx.measureText(label).width
    if (legendX > pad && legendX + room > right) [legendX, legendRow] = [pad, legendRow + 1]
    const item = { id, label, x: legendX, row: legendRow }
    legendX += room + 30
    return item
  })
  // A single ranking names its metric under the title. Several rankings each get a heading.
  const headerHeight = (paged && !isTable ? 172 : 124) + (showLegend ? 44 + legendRow * 34 : 0)
  const headingHeight = paged && !isTable ? 0 : 58
  const height =
    headerHeight +
    sections.reduce((h, s) => h + headingHeight + Math.ceil(s.rows.length / stacks) * rowHeight, 0) +
    (sections.length - 1) * 22 +
    32 +
    footerHeight
  const zoom = compact || !paged ? 1 : fit(width, height)
  canvas.width = Math.round(width * zoom)
  canvas.height = Math.round(height * zoom)
  ctx.scale(zoom, zoom)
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
    size: number,
    color = ink,
    bold = false,
    end = false,
  ) {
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
  function bar(x: number, y: number, w: number, tone: string, broken: boolean) {
    const fill = ctx.createLinearGradient(x, 0, x + w, 0)
    fill.addColorStop(0, tone + '9e')
    fill.addColorStop(1, tone)
    rect(x, y - 6, w, 13, fill, 5)
    if (!broken) return
    ctx.fillStyle = page
    for (const back of [64, 50]) {
      ctx.beginPath()
      ctx.moveTo(x + w - back, y + 8)
      ctx.lineTo(x + w - back + 6, y - 7)
      ctx.lineTo(x + w - back + 11, y - 7)
      ctx.lineTo(x + w - back + 5, y + 8)
      ctx.fill()
    }
  }

  rect(0, 0, width, height, page)
  text(data.title, pad, 74, Math.min(760, right - pad), 46, ink, true)
  if (paged && !isTable)
    text(at(firstSection(data).labels, 1), pad, 126, Math.min(900, right - pad), 26, muted)
  let y = headerHeight
  if (showLegend) {
    for (const { id, label, x, row } of legendItems) {
      const line = headerHeight - 37 - (legendRow - row) * 34
      rect(x, line - 9, 16, 16, colors[id] ?? accent, 5)
      text(label, x + 26, line, 240, 22, muted)
    }
  }
  /** One line per card, with the bar as a line below it. */
  function drawDense({ labels, rows }: Section) {
    const perStack = Math.ceil(rows.length / stacks)
    const cellWidth = (isTable ? dense.table.cell : dense.ranking.cell) * k
    const rankWidth = rows.some((row) => row.rank) ? 58 * k : 0
    for (let stack = 0; stack < stacks; stack++) {
      const x = pad + stack * (column + gap)
      const end = (i: number) => x + column - (labels.length - 2 - i) * cellWidth
      if (isTable) {
        text(at(labels, 0), x, y + 24, 200, 20 * k, muted)
        labels
          .slice(1)
          .forEach((v, i) => text(v, end(i), y + 24, cellWidth - 12 * k, 18 * k, muted, false, true))
      }
      rows.slice(stack * perStack, (stack + 1) * perStack).forEach((row, i) => {
        const top = y + headingHeight + i * rowHeight
        const middle = top + rowHeight * 0.45
        if (row.rank)
          text(row.rank, x, middle, rankWidth, 19 * k, Number(row.rank) <= 3 ? accent : muted, true)
        const left = x + rankWidth
        const room = column - rankWidth - (labels.length - 1) * cellWidth
        const used = text(row.name, left, middle, room, 22 * k, ink, true) + 12 * k
        // Drop whole parts that do not fit. The memory goes last, as it tells apart cards of one name.
        const parts = row.detail.split(' · ')
        ctx.font = font(16 * k)
        while (parts.length && ctx.measureText(parts.join(' · ')).width > room - used - 12 * k)
          parts.splice(
            Math.max(
              0,
              parts.findIndex((part) => !/\d\s[GM]B/.test(part)),
            ),
            1,
          )
        if (parts.length) text(parts.join(' · '), left + used, middle, room - used, 16 * k, muted)
        row.cells.forEach((v, c) => text(v, end(c), middle, cellWidth - 12 * k, 21 * k, ink, true, true))
        const line = top + rowHeight - 5 * k
        rect(left, line, column - rankWidth, isTable ? 1 : 4 * k, soft, 2 * k)
        if (row.ratio) {
          const length = Math.max(4 * k, (column - rankWidth) * Math.min(1, row.ratio))
          rect(left, line, length, 4 * k, colors[row.color ?? ''] ?? '#12b28b', 2 * k)
        }
      })
    }
    y += headingHeight + perStack * rowHeight
  }
  if (compact) drawDense(at(sections, 0))
  else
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
      // The longest bars leave room for their values.
      ctx.font = font(27, true)
      const start = pad + (rows[0]?.rank ? 62 : 0)
      const scale = Math.min(
        ...rows.map(({ ratio, cells }) =>
          ratio ? (right - start - 16 - ctx.measureText(at(cells, 0)).width) / Math.min(1, ratio) : Infinity,
        ),
      )
      for (const row of rows) {
        const middle = y + rowHeight / 2
        const left = row.rank ? pad + 62 : pad
        if (row.rank) text(row.rank, pad, middle, 54, 25, Number(row.rank) <= 3 ? accent : muted, true)
        const room = (isTable ? right - columns * colWidth - 24 : right) - left
        if (isTable) {
          text(row.name, left, row.detail ? middle - 15 : middle, room, 28, ink, true)
          if (row.detail) text(row.detail, left, middle + 19, room, 20, muted)
          row.cells.forEach((v, i) => text(v, end(i), middle, colWidth - 16, 26, ink, true, true))
        } else {
          const used = text(row.name, left, middle - 14, room, 28, ink, true) + 16
          text(row.detail, left + used, middle - 13, room - used, 20, muted)
          const length = row.ratio == null ? 0 : Math.max(5, scale * Math.min(1, row.ratio))
          if (length)
            bar(left, middle + 18, length, colors[row.color ?? ''] ?? '#12b28b', (row.ratio ?? 0) > 1)
          text(at(row.cells, 0), left + (length ? length + 16 : 0), middle + 18, 300, 27, ink, true)
        }
        y += rowHeight
      }
    })
  y += 32
  rect(0, y, width, footerHeight, soft)
  logo(pad, y + 56, 1.05)
  text('GPU Atlas', pad + 64, y + 78, 600, 34, ink, true)
  text(site.host + site.pathname.replace(/\/$/, ''), pad, y + 126, 800, 23, muted)
  await drawSiteCode(ctx, site, right, y, zoom)
}
