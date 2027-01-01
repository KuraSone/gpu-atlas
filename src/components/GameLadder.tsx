import { cn, wrapAfterDots } from '../lib/utils'
import { at } from '../lib/at'
import display from '../../data/catalog/display.json'
import benchmarks from '../../data/gaming/benchmarks.json'
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Check, EyeOff } from 'lucide-react'
import type { ListedGPU } from '../catalog/data'
import { gameValues } from '../catalog/gameFilters'
import { brands, devices, scores, testFamilies, tests, type Score, type Test } from '../catalog/games'
import { conditionsOf } from '../catalog/gameConditions'
import { filterScores, firstGameView, openTest, switchTest, type GameView } from '../catalog/gameView'
import { sections } from '../catalog/sections'
import { choose, everything, hideFrom, keepShown, unchoose } from '../catalog/shown'
import { modelName } from '../i18n'
import { RowSlide } from '../lib/motion'
import { baseAction, type CardAction } from '../lib/dialog'
import { save } from '../lib/stored'
import { useFilters } from '../lib/useFilters'
import { useSelection } from '../lib/useSelection'
import { openRow, Rank } from './CatalogRows'
import Choices from './Choices'
import FilterBar from './FilterBar'
import FullscreenLadder, { type Stage } from './FullscreenLadder'
import GameFilters from './GameFilters'
import GradualRows from './GradualRows'
import { barStyle, formatCount, formatPercent, valueRoom } from './gpuDisplay'
import ScoreSources from './ScoreSources'
import ScoreDialog from './ScoreDialog'
import SelectBar from './SelectBar'
import { NoneShown, ShownBar } from './ShownBar'
import Toolbar from './Toolbar'
import { Button } from './ui/button'

export default function GameLadder({
  view = firstGameView,
  setView,
  compact,
  english,
  t,
  show,
  fullscreen,
  compareCards,
  picked,
  onFullscreen,
}: {
  view?: GameView
  setView: Dispatch<SetStateAction<GameView | undefined>>
  compact: boolean
  english: boolean
  t: (s: string) => string
  show: (g: ListedGPU, actions: CardAction[]) => void
  compareCards: (cards: ListedGPU[]) => void
  picked: ListedGPU[]
  fullscreen?: Stage
  onFullscreen: () => void
}) {
  const [open, expand] = useFilters(compact)
  useEffect(() => save('visits', 'games', view.shown), [view.shown])
  useEffect(() => save('visits', 'gameBase', view.base), [view.base])
  useEffect(() => save('tab', 'test', view.test), [view.test])
  const change = (next: Partial<GameView>) => setView((prev = firstGameView) => ({ ...prev, ...next }))
  const nameOf = (s: Score) => (english ? modelName(s.name) : s.name)
  const reset = () => setView((prev = firstGameView) => ({ ...openTest(prev.test), base: prev.base }))
  const pickTest = (test: Test) => setView((prev = firstGameView) => switchTest(prev, test))
  const filtered = filterScores(view, t)
  const { pool, found, matches } = filtered
  const allRanked = found.filter((s) => matches(s)).sort((a, b) => b.score - a.score)
  const { shown } = view
  const selection = useSelection(sections.games, shown.only ? shown.ids : [])
  const { ids } = selection
  // More cards can be ticked, so the others come back for that time.
  const ranked = keepShown(allRanked, ids && shown.only ? everything : shown, (s) => s.card)
  const listed = new Set(allRanked.map((s) => s.card))
  // A test may lack a chosen card. Its name then comes from another test.
  const cardOf = (id: string) => pool.find((s) => s.card === id) ?? scores.find((s) => s.card === id)
  const base = cardOf(view.base)
  const relative = base?.test === view.test
  const amount = (score: number) => (relative ? (score / base.score) * 100 : score)
  const fmt = (s: Score) => (relative ? formatPercent : formatCount)(amount(s.score))
  const chosen = shown.ids.map((id) => cardOf(id)!)
  const detailOf = (s: Score) => (s.cores ? t('<1> 核 GPU').replace('<1>', s.cores) : s.detail)
  const chosenItems = chosen.map((s) => ({
    id: s.card,
    label: [nameOf(s), detailOf(s)].filter(Boolean).join(' · '),
    absent: !listed.has(s.card),
  }))
  const showAll = () => change({ shown: everything })
  const sources = [...new Set((ranked.length ? ranked : pool).map((s) => s.source))].sort((a, b) =>
    b.charts.localeCompare(a.charts),
  )
  const top = ranked[0]?.score ?? 1
  // Equal scores share a rank, and ranks keep their meaning when the order is reversed.
  const rankOf = new Map<number, number>()
  ranked.forEach((s, i) => {
    if (!rankOf.has(s.score)) rankOf.set(s.score, i + 1)
  })
  const rows = view.asc ? ranked.toReversed() : ranked
  const list = useRef<HTMLElement>(null)
  // Memory and architecture. A power limit or the GPU cores are added, because one chip is ranked once for each.
  const summary = (s: Score) =>
    [t(gameValues.memory(s)), t(gameValues.arch(s)), detailOf(s)].filter(Boolean).join(' · ')
  const rowKey = (s: Score) => s.name + ' ' + summary(s)
  const seen = new Map<string, number>()
  for (const s of rows) seen.set(rowKey(s), (seen.get(rowKey(s)) ?? 0) + 1)
  // Rows that would look the same also name the exact chip. Notes warn about unusual scores.
  const subtitle = (s: Score) =>
    [summary(s), seen.get(rowKey(s))! > 1 ? s.chip : '', t(s.note)].filter(Boolean).join(' · ')
  const tooltip = (s: Score) =>
    [nameOf(s), t(devices[s.device]), subtitle(s), s.source.author + ' ' + s.source.charts.slice(0, 7)].join(
      ' · ',
    )
  const baseChip = base && {
    name: nameOf(base),
    detail: summary(base),
    missing: !relative,
    clear: () => change({ base: '' }),
  }
  const [bare, setBare] = useState<Score>()
  const actionsOf = (s: Score): CardAction[] => [
    { label: '隐藏', icon: EyeOff, run: () => change({ shown: hideFrom(shown, s.card) }) },
    baseAction(s.card === view.base, () => change({ base: s.card === view.base ? '' : s.card })),
  ]
  const openCard = (s: Score) => (s.gpu ? show(s.gpu, actionsOf(s)) : setBare(s))
  const press = (s: Score) => (ids ? selection.toggle(s.card) : openCard(s))
  const bareCard = bare && (
    <ScoreDialog
      name={nameOf(bare)}
      detail={subtitle(bare)}
      score={'3DMark ' + tests[bare.test] + ' · ' + formatCount(bare.score)}
      actions={actionsOf(bare)}
      t={t}
      close={() => setBare(undefined)}
    />
  )
  const openFamily = testFamilies.find((f) => f.variants.some((v) => v.id === view.test))!
  const variants = openFamily.variants.length > 1 && (
    <Choices
      className="variants"
      options={openFamily.variants.map(({ id, api }) => ({ id, label: api }))}
      value={view.test}
      pick={pickTest}
    />
  )
  const measure = t(view.test === benchmarks.crossPlatform ? '分数' : '图形分')
  const baseLabel = relative && nameOf(base) + ' = 100%'
  const shareData = () => ({
    title: t(at(display.titles, sections.games)),
    groups: Object.fromEntries(Object.entries(brands).map(([id, label]) => [id, t(label)])),
    sections: [
      {
        labels: [t(display.model), '3DMark ' + tests[view.test] + ' · ' + (baseLabel || measure)],
        rows: rows.map((s) => ({
          id: s.id,
          name: nameOf(s),
          detail: subtitle(s),
          rank: String(rankOf.get(s.score)).padStart(2, '0'),
          cells: [fmt(s)],
          ratio: s.score / top,
          color: s.brand,
        })),
      },
    ],
  })
  const conditions = conditionsOf(view, change, t)
  const listView = JSON.stringify({ ...view, shown: shown.only, base: undefined })
  if (fullscreen)
    return (
      <>
        <FullscreenLadder
          {...fullscreen}
          title={tests[view.test]}
          unit={'3DMark ' + (baseLabel || measure)}
          items={rows.map((s) => ({
            id: s.id,
            rank: String(rankOf.get(s.score)).padStart(2, '0'),
            name: nameOf(s),
            detail: subtitle(s),
            value: fmt(s),
            ratio: s.score / top,
            group: s.brand,
            onClick: () => openCard(s),
          }))}
          top={amount(top)}
          percent={relative}
          view={listView}
          groups={brands}
          t={t}
        />
        {bareCard}
      </>
    )
  return (
    <div className="layout">
      <GameFilters
        view={view}
        filtered={filtered}
        change={change}
        reset={reset}
        t={t}
        compact={compact}
        open={open}
        expand={expand}
        total={rows.length}
      />
      <article
        className={cn('panel game-panel', ids && 'selecting')}
        ref={list}
        style={valueRoom(rows.map((s) => ({ value: fmt(s), ratio: s.score / top })))}
      >
        <RowSlide list={list} rows={rows} />
        <Toolbar
          t={t}
          title={t('3DMark 排名')}
          count={rows.length}
          filter={
            compact && {
              count: conditions.reduce((n, { labels }) => n + labels.length, 0),
              open: () => expand(true),
            }
          }
          asc={view.asc}
          sort={(asc) => change({ asc })}
          selection={selection}
          build={shareData}
          onFullscreen={onFullscreen}
        >
          {variants}
        </Toolbar>
        <Choices
          className="metrics tests"
          options={testFamilies.map(({ name }) => ({ id: name, label: name }))}
          value={openFamily.name}
          pick={(name) => pickTest(testFamilies.find((f) => f.name === name)!.variants[0]!.id)}
        />
        <FilterBar t={t} picked={conditions} base={baseChip} />
        <ShownBar
          only={shown.only}
          items={ids && shown.only ? [] : chosenItems}
          t={t}
          remove={(id) => change({ shown: unchoose(shown, id) })}
          clear={showAll}
        />
        {rows.length ? (
          <>
            <div className="row headings game-row">
              <span>{t('排名')}</span>
              <span>{t(display.model)}</span>
              <span>
                {tests[view.test]} · {measure}
              </span>
            </div>
            <GradualRows
              rest="div"
              rows={rows}
              view={listView}
              rowKey={(s) => s.id}
              render={(s) => {
                const detail = subtitle(s)
                const title = tooltip(s)
                const ticked = ids?.has(s.card)
                return (
                  <div
                    className={cn('row item ranking-row game-row opens', ticked && 'ticked')}
                    onClick={openRow(() => press(s))}
                  >
                    <Rank rank={String(rankOf.get(s.score)).padStart(2, '0')} ticked={ticked} />
                    <button
                      className="name"
                      title={title + (s.gpu ? ' · ' + t('查看规格') : '')}
                      aria-pressed={ticked}
                      onClick={() => press(s)}
                    >
                      <b>
                        {nameOf(s)}
                        {s.gpu && picked.includes(s.gpu) && (
                          <Check className="in-comparison" role="img" aria-label={t('已加入对比')} />
                        )}
                      </b>
                      {detail && <small>{wrapAfterDots(detail)}</small>}
                    </button>
                    <div className="chart">
                      <i className={s.brand} style={barStyle(s.score / top)} />
                      <strong>{fmt(s)}</strong>
                    </div>
                  </div>
                )
              }}
            />
            <ScoreSources sources={sources} t={t} />
          </>
        ) : (
          <div className="empty">
            {allRanked.length > 0 ? (
              <NoneShown only={shown.only} t={t} clear={showAll} />
            ) : (
              <>
                {t('这个测试没有符合条件的成绩')}
                <br />
                <Button className="primary" onClick={reset}>
                  {t('重置筛选')}
                </Button>
              </>
            )}
          </div>
        )}
      </article>
      <SelectBar
        selection={selection}
        listed={rows.map((s) => s.card)}
        apply={(only, ids) => change({ shown: choose(shown, only, ids) })}
        comparable={(ids) => [...new Set(ids.flatMap((id) => cardOf(id)?.gpu ?? []))]}
        compare={compareCards}
        t={t}
      />
      {bareCard}
    </div>
  )
}
