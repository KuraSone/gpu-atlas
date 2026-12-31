import { lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import display from '../data/catalog/display.json'
import { gpus, type ListedGPU } from './catalog/data'
import { sections } from './catalog/sections'
import { initialPage, useCatalog } from './catalog/useCatalog'
import { usePicked } from './catalog/usePicked'
import BackToTop from './components/BackToTop'
import CatalogPage from './components/CatalogPage'
import type { ChipView } from './components/ChipAtlas'
import ComparePage from './components/ComparePage'
import DialogLoader from './components/DialogLoader'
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
import type { Language } from './i18n'
import { useLanguage } from './i18n/useLanguage'
import { at } from './lib/at'
import { useStillPage } from './lib/motion'
import { openPage, startNavigation } from './lib/navigation'
import { openChipAtlas, openGameLadder, openGpuDialog, readyGpuDialog, warmPages } from './lib/pages'
import { load, save } from './lib/stored'
import { useTheme } from './lib/theme'
import { useCompact } from './lib/useCompact'
import { useFilters } from './lib/useFilters'
import { useFullscreen } from './lib/useFullscreen'

const GameLadder = lazy(openGameLadder)
const ChipAtlas = lazy(openChipAtlas)
const LazyGpuDialog = lazy(openGpuDialog)
function GpuDialog(props: ComponentProps<typeof LazyGpuDialog>) {
  // Keeps its first choice, because another component would start the dialog afresh.
  const [View] = useState(() => readyGpuDialog() ?? LazyGpuDialog)
  return <View {...props} />
}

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
  const measure = useMemo(() => measureIn(units), [units])
  const pickUnit = (quantity: Quantity, unit: string) => {
    setUnits((prev) => ({ ...prev, [quantity]: unit }))
    save('visits', quantity, unit)
  }
  const [asc, sort] = useState(false)
  const [modal, show] = useState<ListedGPU | 'info' | null>(null)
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
  useStillPage(main, page)

  const compact = useCompact()
  const [filtersOpen, expandFilters] = useFilters(compact)

  const { theme, dark, nextTheme } = useTheme()
  const { english, englishRow, switchLanguage } = useLanguage(language)
  const { t, nameOf, subtitle } = textsFor(english)
  const title = t(at(display.titles, page))
  useLayoutEffect(() => {
    document.title = 'GPU Atlas · ' + title
  }, [title])

  const { picked, toggle, clear } = usePicked()
  const catalog = useCatalog(page, metric, asc)
  const [fullscreenOn, toggleFullscreen] = useFullscreen(compact, modal !== null)
  const fullscreen =
    fullscreenOn && (page === sections.compute || page === sections.games)
      ? { horizontal, setHorizontal, exit: toggleFullscreen }
      : undefined

  const go = (next: number) => {
    setPage(next)
    openPage(next)
    show(null)
    window.scrollTo(0, 0)
  }
  const goHome = () => {
    go(sections.compute)
    setMetric(defaultMetric)
    sort(false)
    catalog.resetHome()
  }
  const shared = { english, show, compact, fullscreen }
  return (
    <Measure value={measure}>
      <div className={'app' + (dark ? ' dark' : '') + (fullscreen ? ' fullscreen-mode' : '')}>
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
            theme={theme}
            nextTheme={nextTheme}
          />
        )}
        <main ref={main} className={fullscreen ? undefined : 'wrap'}>
          {!fullscreen && <Hero t={t} english={english} page={page} title={title} />}
          {page === sections.games ? (
            <GameLadder
              {...shared}
              view={gameView}
              setView={setGameView}
              t={t}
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
              toggle={toggle}
              filtersOpen={filtersOpen}
              expandFilters={expandFilters}
              toggleFullscreen={toggleFullscreen}
              pickUnit={pickUnit}
            />
          )}
        </main>
        {!fullscreen && <BackToTop t={t} />}
        {modal && (
          <DialogLoader
            title={modal === 'info' ? t('数据说明') : nameOf(modal)}
            t={t}
            route={modal === 'info' ? 'info' : modal.id}
            close={() => show(null)}
          >
            <GpuDialog modal={modal} t={t} nameOf={nameOf} subtitle={subtitle} close={() => show(null)} />
          </DialogLoader>
        )}
      </div>
    </Measure>
  )
}
