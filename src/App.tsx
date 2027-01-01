import { EyeOff, Minus, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import display from '../data/catalog/display.json'
import { gpus, type ListedGPU } from './catalog/data'
import { sections } from './catalog/sections'
import { initialPage, useCatalog } from './catalog/useCatalog'
import { maxPicked, usePicked } from './catalog/usePicked'
import BackToTop from './components/BackToTop'
import CatalogPage from './components/CatalogPage'
import type { ChipView } from './components/ChipAtlas'
import ComparePage from './components/ComparePage'
import Dialogs from './components/Dialogs'
import type { GameView } from './catalog/gameView'
import {
  defaultMetric,
  defaultUnits,
  Measure,
  measureIn,
  quantities,
  textsFor,
  unitsOf,
  visibleKeys,
  type Quantity,
} from './components/gpuDisplay'
import Header from './components/Header'
import Hero from './components/Hero'
import { onDemand } from './components/onDemand'
import type { Language } from './i18n'
import { useLanguage } from './i18n/useLanguage'
import { at } from './lib/at'
import { baseAction, show, type CardAction } from './lib/dialog'
import { openPage, startNavigation } from './lib/navigation'
import { PageTurn, scrollToPlace } from './lib/pageTurn'
import { chipAtlasPage, gameLadderPage, warmPages } from './lib/pages'
import { load, save } from './lib/stored'
import { useCompact } from './lib/useCompact'
import { useFilters } from './lib/useFilters'
import { useFullscreen } from './lib/useFullscreen'

const GameLadder = onDemand(gameLadderPage)
const ChipAtlas = onDemand(chipAtlasPage)

function savedMetric() {
  const saved = load('tab', 'metric')
  return typeof saved === 'string' && visibleKeys.includes(saved) ? saved : defaultMetric
}

function savedUnits() {
  const units = { ...defaultUnits }
  for (const quantity of quantities) {
    const saved = load('visits', quantity)
    if (typeof saved === 'string' && unitsOf(quantity).includes(saved)) units[quantity] = saved
  }
  return units
}

// Holds the state that outlives a page change. Each page lives in its own component.
export default function App({ language }: { language: Language }) {
  const [page, setPage] = useState<number>(initialPage)
  const [metric, setMetric] = useState(savedMetric)
  const [units, setUnits] = useState(savedUnits)
  const [base, setBase] = useState(() => gpus.find((g) => g.id === load('visits', 'base')))
  useEffect(() => save('visits', 'base', base?.id), [base])
  const measure = useMemo(() => measureIn(units), [units])
  // The library and the details keep the figures themselves.
  const ranks = page === sections.compute || page === sections.compare
  const ranked = useMemo(() => measureIn(units, ranks ? base : undefined), [units, ranks, base])
  const pickUnit = (quantity: Quantity, unit: string) => {
    setUnits((prev) => ({ ...prev, [quantity]: unit }))
    save('visits', quantity, unit)
    if (ranks) setBase(undefined)
  }
  const [asc, sort] = useState(false)
  const [gameView, setGameView] = useState<GameView>()
  const [chipView, setChipView] = useState<ChipView>()
  const [horizontal, setHorizontal] = useState(false)
  // A refresh returns to the same page and metric. A new visit starts at the front.
  useEffect(() => save('tab', 'page', page), [page])
  useEffect(() => save('tab', 'metric', metric), [metric])
  useEffect(warmPages, [])

  useEffect(
    () =>
      startNavigation(initialPage, ({ page, detail }) => {
        setPage(page)
        show(detail === 'info' ? 'info' : (gpus.find((g) => g.id === detail) ?? null))
      }),
    [],
  )

  const main = useRef<HTMLElement>(null)

  const compact = useCompact()
  const [filtersOpen, expandFilters] = useFilters(compact)

  const { english, englishRow, switchLanguage } = useLanguage(language)
  const { t, nameOf, subtitle } = textsFor(english)
  const title = t(at(display.titles, page))
  useLayoutEffect(() => {
    document.title = 'GPU Atlas · ' + title
  }, [title])

  const { picked, toggle, clear, compare } = usePicked()
  const catalog = useCatalog(page, metric, asc)
  const [fullscreenOn, toggleFullscreen] = useFullscreen(compact)
  const fullscreen =
    fullscreenOn && (page === sections.compute || page === sections.games)
      ? { horizontal, setHorizontal, exit: toggleFullscreen }
      : undefined

  const [slides, setSlides] = useState(() => load('visits', 'slides') === true)
  useEffect(() => save('visits', 'slides', slides), [slides])
  const turnTo = (next: number) => {
    // The last page leaves from where it was scrolled to.
    flushSync(() => setPage(next))
    scrollToPlace()
  }
  const go = (next: number) => {
    if (next === page) window.scrollTo(0, 0)
    else turnTo(next)
    openPage(next)
    show(null)
  }
  const goHome = () => {
    go(sections.compute)
    setMetric(defaultMetric)
    sort(false)
    catalog.resetHome()
  }
  const compareCards = (cards: ListedGPU[]) => {
    compare(cards)
    go(sections.compare)
  }
  const actionsOf = (g: ListedGPU): CardAction[] => {
    const inComparison = picked.includes(g)
    const full = !inComparison && picked.length >= maxPicked
    return [
      ...((page === sections.compute || page === sections.library) && catalog.rows.includes(g)
        ? [{ label: '隐藏', icon: EyeOff, run: () => catalog.hide(g.id) }]
        : []),
      ...(ranks ? [baseAction(g === base, () => setBase(g === base ? undefined : g))] : []),
      {
        label: inComparison ? '取消对比' : full ? '对比已满' : '加入对比',
        ...(full && { title: '最多对比 4 款显卡' }),
        icon: inComparison ? Minus : Plus,
        disabled: full,
        run: () => toggle(g),
      },
    ]
  }
  const shared = { english, show, compact, fullscreen }
  return (
    <Measure value={measure}>
      <div className={'app' + (fullscreen ? ' fullscreen-mode' : '')}>
        {!fullscreen && (
          <Header
            t={t}
            english={english}
            page={page}
            go={go}
            goHome={goHome}
            pickedCount={picked.length}
            clearPicked={clear}
            showInfo={() => show('info')}
            switchLanguage={switchLanguage}
            slides={slides}
            switchSlides={() => setSlides(!slides)}
          />
        )}
        <Measure value={ranked}>
          <main ref={main} className={fullscreen ? undefined : 'wrap'}>
            {!fullscreen && <Hero t={t} english={english} page={page} title={title} />}
            {page === sections.games ? (
              <GameLadder
                {...shared}
                view={gameView}
                setView={setGameView}
                t={t}
                compareCards={compareCards}
                picked={picked}
                onFullscreen={toggleFullscreen}
              />
            ) : page === sections.dies ? (
              <ChipAtlas
                view={chipView}
                setView={setChipView}
                compact={compact}
                t={t}
                nameOf={nameOf}
                subtitle={subtitle}
                show={show}
              />
            ) : page === sections.compare ? (
              <ComparePage
                picked={picked}
                title={title}
                english={english}
                show={show}
                toggle={toggle}
                browse={() => go(sections.compute)}
                pickUnit={pickUnit}
                setBase={setBase}
              />
            ) : (
              <CatalogPage
                {...shared}
                page={page}
                catalog={catalog}
                title={title}
                metric={metric}
                setMetric={setMetric}
                asc={asc}
                sort={sort}
                englishRow={englishRow}
                picked={picked}
                compareCards={compareCards}
                filtersOpen={filtersOpen}
                expandFilters={expandFilters}
                toggleFullscreen={toggleFullscreen}
                pickUnit={pickUnit}
                setBase={setBase}
              />
            )}
          </main>
        </Measure>
        <PageTurn
          main={main}
          tab={display.tabs.indexOf(page)}
          tabs={display.tabs.length}
          slides={slides}
          open={(tab) => turnTo(at(display.tabs, tab))}
          settled={(tab) => openPage(at(display.tabs, tab))}
        />
        {!fullscreen && <BackToTop t={t} />}
        <Dialogs page={page} actionsOf={actionsOf} t={t} nameOf={nameOf} subtitle={subtitle} />
      </div>
    </Measure>
  )
}
