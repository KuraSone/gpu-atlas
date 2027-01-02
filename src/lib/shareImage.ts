import type { CSSProperties } from 'react'
import { at } from './at'
import { brushOn, drawSiteCode, type Brush, type Context } from './shareBrush'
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

/** Height by width of a picture with this many cards, for a place that is there before the picture. */
export const pictureShape = (count: number) => ({ '--shape': fullHeight(count) / 1200 }) as CSSProperties

type Sheet = ReturnType<typeof layout> & { isTable: boolean; headingHeight: number; right: number }

const toneOf = ({ color = '' }: ImageRow) => colors[color] ?? '#12b28b'
const rankColor = ({ accent, muted }: Brush, rank: string) => (Number(rank) <= 3 ? accent : muted)

/** Drops whole parts that do not fit. The memory goes last, as it tells apart cards of one name. */
function fittingDetail(detail: string, fits: (text: string) => boolean) {
  const parts = detail.split(' · ')
  while (parts.length && !fits(parts.join(' · '))) {
    const other = parts.findIndex((part) => !/\d\s[GM]B/.test(part))
    parts.splice(Math.max(0, other), 1)
  }
  return parts.join(' · ')
}

/** One line per card, with the bar as a line below it. Returns where the section ends. */
function drawDense(brush: Brush, sheet: Sheet, { labels, rows }: Section, y: number) {
  const { rect, text, widthOf, muted, soft } = brush
  const { stacks, k, column, rowHeight, isTable, headingHeight } = sheet
  const perStack = Math.ceil(rows.length / stacks)
  const cellWidth = (isTable ? dense.table.cell : dense.ranking.cell) * k
  const cell = { room: cellWidth - 12 * k, end: true }
  const rankWidth = rows.some((row) => row.rank) ? 58 * k : 0
  const line = column - rankWidth
  const room = line - (labels.length - 1) * cellWidth
  function drawStack(rows: ImageRow[], x: number) {
    const end = (i: number) => x + column - (labels.length - 2 - i) * cellWidth
    if (isTable) {
      const [first = '', ...others] = labels
      text(first, { x, y: y + 24, room: 200, size: 20 * k, color: muted })
      others.forEach((v, i) => text(v, { ...cell, x: end(i), y: y + 24, size: 18 * k, color: muted }))
    }
    rows.forEach((row, i) => {
      const top = y + headingHeight + i * rowHeight
      const middle = top + rowHeight * 0.45
      const { rank } = row
      if (rank)
        text(rank, { x, y: middle, room: rankWidth, size: 19 * k, color: rankColor(brush, rank), bold: true })
      const left = x + rankWidth
      const used = text(row.name, { x: left, y: middle, room, size: 22 * k, bold: true }) + 12 * k
      const detail = fittingDetail(row.detail, (v) => widthOf(v, 16 * k) <= room - used - 12 * k)
      if (detail) text(detail, { x: left + used, y: middle, room: room - used, size: 16 * k, color: muted })
      row.cells.forEach((v, c) => text(v, { ...cell, x: end(c), y: middle, size: 21 * k, bold: true }))
      const base = top + rowHeight - 5 * k
      rect(soft, [left, base, line, isTable ? 1 : 4 * k], 2 * k)
      if (row.ratio) rect(toneOf(row), [left, base, Math.max(4 * k, line * row.ratio), 4 * k], 2 * k)
    })
  }
  for (let stack = 0; stack < stacks; stack++)
    drawStack(rows.slice(stack * perStack, (stack + 1) * perStack), pad + stack * (column + gap))
  return y + headingHeight + perStack * rowHeight
}

/** Two lines per card: its name, and its bar or details. Returns where the section ends. */
function drawFull(brush: Brush, sheet: Sheet, { labels, rows }: Section, top: number) {
  const { text, widthOf, bar, muted } = brush
  const { rowHeight, isTable, headingHeight, right } = sheet
  const columns = labels.length - 1
  const colWidth = isTable ? 620 / columns : 0
  const cell = { room: colWidth - 16, end: true }
  const end = (i: number) => right - (columns - 1 - i) * colWidth
  const [first = '', ...others] = labels
  if (isTable) {
    text(first, { x: pad, y: top + 24, room: 400, size: 22, color: muted })
    others.forEach((v, i) => text(v, { ...cell, x: end(i), y: top + 24, size: 22, color: muted }))
  } else if (headingHeight) text(at(others, 0), { x: pad, y: top + 24, room: 900, size: 28, bold: true })
  // The longest bars leave room for their values.
  const start = pad + (rows[0]?.rank ? 62 : 0)
  const scale = Math.min(
    ...rows.map(({ ratio, cells }) =>
      ratio ? (right - start - 16 - widthOf(at(cells, 0), 27, true)) / ratio : Infinity,
    ),
  )
  rows.forEach((row, i) => {
    const middle = top + headingHeight + (i + 0.5) * rowHeight
    const { rank, name, detail, cells } = row
    const left = rank ? pad + 62 : pad
    if (rank) text(rank, { x: pad, y: middle, room: 54, size: 25, color: rankColor(brush, rank), bold: true })
    if (isTable) {
      const room = right - columns * colWidth - 24 - left
      text(name, { x: left, y: detail ? middle - 15 : middle, room, size: 28, bold: true })
      if (detail) text(detail, { x: left, y: middle + 19, room, size: 20, color: muted })
      cells.forEach((v, i) => text(v, { ...cell, x: end(i), y: middle, size: 26, bold: true }))
      return
    }
    const room = right - left
    const used = text(name, { x: left, y: middle - 14, room, size: 28, bold: true }) + 16
    text(detail, { x: left + used, y: middle - 13, room: room - used, size: 20, color: muted })
    const length = row.ratio == null ? 0 : Math.max(5, scale * row.ratio)
    if (length) bar(left, middle + 18, length, toneOf(row))
    const x = left + (length ? length + 16 : 0)
    text(at(cells, 0), { x, y: middle + 18, room: 300, size: 27, bold: true })
  })
  return top + headingHeight + rows.length * rowHeight
}

/** The names of the bar colours that occur, in as many lines as they take. */
function legendOf(groups: [id: string, label: string][], right: number, widthOf: Brush['widthOf']) {
  let [x, row] = [pad, 0]
  const items = groups.map(([id, label]) => {
    const room = 26 + widthOf(label, 22)
    if (x > pad && x + room > right) [x, row] = [pad, row + 1]
    const item = { id, label, x, row }
    x += room + 30
    return item
  })
  // A single colour needs no name.
  return items.length > 1 ? { items, rows: row + 1 } : { items: [], rows: 0 }
}

// Draw at a fixed resolution so the saved layout is independent of viewport size.
export type Order = { data: ShareData; start: number; size: number; dark: boolean; site: string }
export async function paint(ctx: Context, { data, start, size, dark, site: address }: Order) {
  const site = new URL(address)
  const { canvas } = ctx
  const paged = data.sections.length === 1
  const sections = paged
    ? data.sections.map((s) => ({ ...s, rows: s.rows.slice(start, start + size) }))
    : data.sections
  const { labels } = firstSection(data)
  const isTable = labels.length > 2
  const plan = layout(paged ? at(sections, 0).rows.length : 0, isTable)
  const { stacks, compact, column, rowHeight } = plan
  const width = 2 * pad + stacks * column + (stacks - 1) * gap
  const right = width - pad
  const brush = brushOn(ctx, dark)
  const { rect, text, muted } = brush
  const present = new Set(sections.flatMap((s) => s.rows.map((row) => row.color)))
  const groups = Object.entries(data.groups ?? {}).filter(([id]) => present.has(id))
  const legend = legendOf(groups, right, brush.widthOf)
  // A single ranking names its metric under the title. Several rankings each get a heading.
  const titled = paged && !isTable
  const headerHeight = (titled ? 172 : 124) + (legend.rows && 10 + legend.rows * 34)
  const headingHeight = titled ? 0 : 58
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

  rect(brush.page, [0, 0, width, height])
  text(data.title, { x: pad, y: 74, room: Math.min(760, right - pad), size: 46, bold: true })
  if (titled)
    text(at(labels, 1), { x: pad, y: 126, room: Math.min(900, right - pad), size: 26, color: muted })
  for (const { id, label, x, row } of legend.items) {
    const line = headerHeight - 37 - (legend.rows - 1 - row) * 34
    rect(colors[id] ?? brush.accent, [x, line - 9, 16, 16], 5)
    text(label, { x: x + 26, y: line, room: 240, size: 22, color: muted })
  }
  const draw = compact ? drawDense : drawFull
  const sheet = { ...plan, isTable, headingHeight, right }
  const bottom = sections.reduce((y, s, i) => draw(brush, sheet, s, i ? y + 22 : y), headerHeight)

  const top = bottom + 32
  rect(brush.soft, [0, top, width, footerHeight])
  brush.logo(pad, top + 56, 1.05)
  text('GPU Atlas', { x: pad + 64, y: top + 78, room: 600, size: 34, bold: true })
  const shownSite = site.host + site.pathname.replace(/\/$/, '')
  text(shownSite, { x: pad, y: top + 126, room: 800, size: 23, color: muted })
  await drawSiteCode(ctx, site, { right, top, height: footerHeight, zoom })
}
