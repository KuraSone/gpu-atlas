import display from '../../data/catalog/display.json'
import benchmarks from '../../data/gaming/benchmarks.json'
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { EyeOff } from 'lucide-react'
import { gpus } from '../catalog/data'
import { brands, scores, tests, type Score, type Test } from '../catalog/games'
import { conditionsOf } from '../catalog/gameConditions'
import { filterScores, firstGameView, openTest, switchTest, type GameView } from '../catalog/gameView'
import { sections } from '../catalog/sections'
import { chosenIds, keepShown, type Shown } from '../catalog/shown'
import { baseAction, type CardAction } from '../lib/dialog'
import { ranksOf } from '../lib/ranks'
import { save } from '../lib/stored'
import { useFilters } from '../lib/useFilters'
import { useChoice } from '../lib/useChoice'
import { gameImage } from './gameImage'
import FullscreenLadder from './FullscreenLadder'
import LadderFrame, { type ListPageProps } from './LadderFrame'
import GameFilters from './GameFilters'
import GradualRows from './GradualRows'
import { TestTabs, TestVariants } from './GameTests'
import GameRow from './GameRow'
import { gameTexts } from './gameTexts'
import { formatCount, formatPercent, valueRoom } from './gpuDisplay'
import ScoreSources from './ScoreSources'
import ScoreDialog from './ScoreDialog'

export default function GameLadder({
  view = firstGameView,
  setView,
  compact,
  english,
  show,
  picked,
  compareCards,
  fullscreen,
  toggleFullscreen,
  t,
}: ListPageProps & {
  t: (text: string) => string
  view?: GameView
  setView: Dispatch<SetStateAction<GameView | undefined>>
}) {
  const [open, expand] = useFilters(compact)
  useEffect(() => save('visits', 'games', view.shown), [view.shown])
  useEffect(() => save('visits', 'gameBase', view.base), [view.base])
  useEffect(() => save('tab', 'test', view.test), [view.test])
  const update = useCallback(
    (next: (prev: GameView) => GameView) => setView((prev = firstGameView) => next(prev)),
    [setView],
  )
  const change = (next: Partial<GameView>) => update((prev) => ({ ...prev, ...next }))
  const { nameOf, summary, fullNameOf, label, subtitlesIn, tooltip, scoresOf } = gameTexts(t, english)
  const testing = { test: view.test, pick: (test: Test) => update((prev) => switchTest(prev, test)) }
  const filtered = filterScores(view, t)
  const { pool, found, matches } = filtered
  const allRanked = found.filter((s) => matches(s)).sort((a, b) => b.score - a.score)
  const { shown } = view
  // A test may lack a chosen card. Its name then comes from another test.
  const cardOf = (id: string) => pool.find((s) => s.card === id) ?? scores.find((s) => s.card === id)
  const setShown = useCallback(
    (next: (prev: Shown) => Shown) => update((prev) => ({ ...prev, shown: next(prev.shown) })),
    [update],
  )
  const choice = useChoice({
    key: 'gameTicks',
    place: sections.games,
    shown,
    setShown,
    exists: (id) => !!cardOf(id),
  })
  const { ids } = choice.selection
  const reset = () => {
    update((prev) => ({ ...openTest(prev.test), base: prev.base }))
    choice.selection.set([])
  }
  const ranked = keepShown(allRanked, shown, (s) => s.card)
  const listed = new Set(allRanked.map((s) => s.card))
  const base = cardOf(view.base)
  const relative = base?.test === view.test
  const amount = (score: number) => (relative ? (score / base.score) * 100 : score)
  const fmt = (s: Score) => (relative ? formatPercent : formatCount)(amount(s.score))
  const chosen = chosenIds(shown).map((id) => cardOf(id)!)
  const chosenItems = chosen.map((s) => ({
    id: s.card,
    label: label(s),
    absent: !listed.has(s.card),
  }))
  const sources = [
    ...new Set((ranked.length ? ranked : pool).flatMap((s) => s.versions ?? s).map((s) => s.source)),
  ].sort((a, b) => b.charts.localeCompare(a.charts))
  const top = ranked[0]?.score ?? 1
  const rankOf = ranksOf(ranked.map((s) => s.score))
  const rows = view.asc ? ranked.toReversed() : ranked
  const subtitle = subtitlesIn(rows)
  const baseChip = base && {
    name: fullNameOf(base),
    detail: summary(base),
    missing: !relative,
    clear: () => change({ base: '' }),
  }
  const [bare, setBare] = useState<Score>()
  const actionsOf = (s: Score): CardAction[] => [
    { label: '隐藏', icon: EyeOff, run: () => choice.hide(s.card) },
    baseAction(s.card === view.base, () => change({ base: s.card === view.base ? '' : s.card })),
  ]
  const rowOf = (s: Score) =>
    s.versions && {
      cards: gpus.filter((g) => g === s.gpu || (g.versionOf && g.versionOf === s.gpu?.versionOf)),
      scores: [scoresOf(s)],
    }
  const openCard = (s: Score) => (s.gpu ? show(s.gpu, actionsOf(s), rowOf(s)) : setBare(s))
  const press = (s: Score) => (ids ? choice.tick(s.card) : openCard(s))
  const bareCard = bare && (
    <ScoreDialog
      name={nameOf(bare)}
      detail={subtitle(bare)}
      score={'3DMark ' + scoresOf(bare)}
      actions={actionsOf(bare)}
      t={t}
      close={() => setBare(undefined)}
    />
  )
  const measure = t(view.test === benchmarks.crossPlatform ? '分数' : '图形分')
  const baseLabel = relative && fullNameOf(base) + ' = 100%'
  // Ticked cards count even when a filter leaves them out now.
  const shareTicked = (ids: string[]) => {
    const cards = pool.filter((s) => ids.includes(s.card)).sort((a, b) => b.score - a.score)
    return gameImage({
      rows: view.asc ? cards.toReversed() : cards,
      rankOf: ranksOf(cards.map((s) => s.score)),
      top: cards[0]?.score ?? 1,
      test: view.test,
      measure: baseLabel || measure,
      nameOf,
      subtitle,
      fmt,
      t,
    })
  }
  const items = rows.map((s) => ({
    id: s.id,
    rank: rankOf(s.score),
    name: nameOf(s),
    detail: subtitle(s),
    value: fmt(s),
    ratio: s.score / top,
    group: s.brand,
    score: s,
  }))
  const conditions = conditionsOf(view, change, t)
  const listView = JSON.stringify({ ...view, shown: shown.mode === 'only', base: undefined })
  if (fullscreen)
    return (
      <>
        <FullscreenLadder
          {...fullscreen}
          title={tests[view.test]}
          unit={'3DMark ' + (baseLabel || measure)}
          items={items.map((item) => ({ ...item, onClick: () => openCard(item.score) }))}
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
    <>
      <LadderFrame
        t={t}
        title={t('3DMark 排名')}
        className="game-panel"
        filters={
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
        }
        openFilters={compact && (() => expand(true))}
        asc={view.asc}
        sort={(asc) => change({ asc })}
        onFullscreen={toggleFullscreen}
        tools={<TestVariants {...testing} />}
        tabs={<TestTabs {...testing} />}
        conditions={conditions}
        base={baseChip}
        rows={rows}
        listed={rows.map((s) => s.card)}
        choice={choice}
        chosen={chosenItems}
        found={allRanked.length > 0}
        none={{ text: '这个测试没有符合条件的成绩', label: '重置筛选', reset }}
        comparable={(ids) => [...new Set(ids.flatMap((id) => cardOf(id)?.gpu ?? []))]}
        compare={compareCards}
        share={shareTicked}
        style={valueRoom(items)}
      >
        <div className="row headings game-row">
          <span>{t('排名')}</span>
          <span>{t(display.model)}</span>
          <span>
            {tests[view.test]} · {measure}
          </span>
        </div>
        <GradualRows
          rest="div"
          rows={items}
          view={listView}
          rowKey={(item) => item.id}
          render={({ score: s, ...item }) => (
            <GameRow
              item={item}
              title={tooltip(s, item.detail)}
              ticked={ids?.has(s.card)}
              picked={!!s.gpu && picked.includes(s.gpu)}
              press={() => press(s)}
              t={t}
            />
          )}
        />
        <ScoreSources sources={sources} t={t} />
      </LadderFrame>
      {bareCard}
    </>
  )
}
