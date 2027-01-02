import { cn, wrapAfterDots } from '../lib/utils'
import display from '../../data/catalog/display.json'
import benchmarks from '../../data/gaming/benchmarks.json'
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { Check, EyeOff } from 'lucide-react'
import { gpus } from '../catalog/data'
import { gameValues } from '../catalog/gameFilters'
import { brands, devices, scores, testFamilies, tests, type Score, type Test } from '../catalog/games'
import { conditionsOf } from '../catalog/gameConditions'
import { filterScores, firstGameView, openTest, switchTest, type GameView } from '../catalog/gameView'
import { sections } from '../catalog/sections'
import { chosenIds, keepShown, type Shown } from '../catalog/shown'
import { modelName } from '../i18n'
import { baseAction, type CardAction } from '../lib/dialog'
import { ranksOf } from '../lib/ranks'
import { save } from '../lib/stored'
import { useFilters } from '../lib/useFilters'
import { useChoice } from '../lib/useChoice'
import { openRow, Rank } from './CatalogRows'
import Choices from './Choices'
import { gameImage } from './gameImage'
import FullscreenLadder from './FullscreenLadder'
import LadderFrame, { type ListPageProps } from './LadderFrame'
import GameFilters from './GameFilters'
import GradualRows from './GradualRows'
import Bar from './Bar'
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
  const change = (next: Partial<GameView>) => setView((prev = firstGameView) => ({ ...prev, ...next }))
  const nameOf = (s: Score) => (english ? modelName(s.name) : s.name)
  const memoryName = (s: Score) => (s.gpu ? gameValues.memory(s) : t('未注明显存'))
  // A name on its own tells the size of the memory where another card has the same name.
  const fullNameOf = (s: Score) =>
    scores.some((x) => x.name === s.name && x.device === s.device && x.card !== s.card && x.model !== s.model)
      ? [nameOf(s), t(gameValues.memory(s))].filter(Boolean).join(' ')
      : nameOf(s)
  const pickTest = (test: Test) => setView((prev = firstGameView) => switchTest(prev, test))
  const filtered = filterScores(view, t)
  const { pool, found, matches } = filtered
  const allRanked = found.filter((s) => matches(s)).sort((a, b) => b.score - a.score)
  const { shown } = view
  // A test may lack a chosen card. Its name then comes from another test.
  const cardOf = (id: string) => pool.find((s) => s.card === id) ?? scores.find((s) => s.card === id)
  const setShown = useCallback(
    (next: (prev: Shown) => Shown) =>
      setView((prev = firstGameView) => ({ ...prev, shown: next(prev.shown) })),
    [setView],
  )
  const choice = useChoice('gameTicks', sections.games, shown, setShown, (id) => !!cardOf(id))
  const { ids } = choice.selection
  const reset = () => {
    setView((prev = firstGameView) => ({ ...openTest(prev.test), base: prev.base }))
    choice.selection.set([])
  }
  const ranked = keepShown(allRanked, shown, (s) => s.card)
  const listed = new Set(allRanked.map((s) => s.card))
  const base = cardOf(view.base)
  const relative = base?.test === view.test
  const amount = (score: number) => (relative ? (score / base.score) * 100 : score)
  const fmt = (s: Score) => (relative ? formatPercent : formatCount)(amount(s.score))
  const chosen = chosenIds(shown).map((id) => cardOf(id)!)
  const detailOf = (s: Score) => (s.cores ? t('<1> 核 GPU').replace('<1>', s.cores) : s.detail)
  const chosenItems = chosen.map((s) => ({
    id: s.card,
    label: [fullNameOf(s), detailOf(s)].filter(Boolean).join(' · '),
    absent: !listed.has(s.card),
  }))
  const sources = [
    ...new Set((ranked.length ? ranked : pool).flatMap((s) => s.versions ?? s).map((s) => s.source)),
  ].sort((a, b) => b.charts.localeCompare(a.charts))
  const top = ranked[0]?.score ?? 1
  const rankOf = ranksOf(ranked.map((s) => s.score))
  const rows = view.asc ? ranked.toReversed() : ranked
  // The memory, or the architecture of a chip without its own. A power limit or the GPU cores are added, because one chip is ranked once for each.
  const summary = (s: Score) =>
    [t(gameValues.memory(s) || gameValues.arch(s)), detailOf(s)].filter(Boolean).join(' · ')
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
  /** Every score of the card, with the sizes of the memory where they differ. */
  const scoresOf = (s: Score) => {
    const all = s.versions ?? [s]
    const differ = new Set(all.map(memoryName)).size > 1
    const texts = all.map((v) => (differ ? memoryName(v) + ' ' : '') + formatCount(v.score))
    return tests[s.test] + ' · ' + texts.join(' / ')
  }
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
  const conditions = conditionsOf(view, change, t)
  const listView = JSON.stringify({ ...view, shown: shown.mode === 'only', base: undefined })
  if (fullscreen)
    return (
      <>
        <FullscreenLadder
          {...fullscreen}
          title={tests[view.test]}
          unit={'3DMark ' + (baseLabel || measure)}
          items={rows.map((s) => ({
            id: s.id,
            rank: rankOf(s.score),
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
        tools={variants}
        tabs={
          <Choices
            className="metrics tests"
            options={testFamilies.map(({ name }) => ({ id: name, label: name }))}
            value={openFamily.name}
            pick={(name) => pickTest(testFamilies.find((f) => f.name === name)!.variants[0]!.id)}
          />
        }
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
        style={valueRoom(rows.map((s) => ({ value: fmt(s), ratio: s.score / top })))}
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
                <Rank rank={rankOf(s.score)} ticked={ticked} />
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
                  <Bar tone={s.brand} ratio={s.score / top} />
                  <strong>{fmt(s)}</strong>
                </div>
              </div>
            )
          }}
        />
        <ScoreSources sources={sources} t={t} />
      </LadderFrame>
      {bareCard}
    </>
  )
}
