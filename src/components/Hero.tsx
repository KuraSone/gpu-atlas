import { gpus } from '../catalog/data'
import { sections, type Page } from '../catalog/sections'
import HeroArt from './HeroArt'

const topics: Partial<Record<Page, string>> = {
  [sections.compare]: '最多选择 4 款显卡，比较算力、显存与互联带宽',
  [sections.games]: '按 3DMark 分数排名，涵盖独立显卡、核显和 SoC',
  [sections.dies]: '制程、面积、晶体管数和完整核心的单元规格',
}

export default function Hero({
  t,
  english,
  page,
  title,
}: {
  t: (text: string) => string
  english: boolean
  page: Page
  title: string
}) {
  const about = topics[page]
  return (
    <section className="hero">
      <HeroArt key={page} page={page} />
      <h1>{title}</h1>
      <p>
        {about ? (
          t(about)
        ) : (
          <>
            {!english && '收录 '}
            <b>{gpus.length}</b>
            {english ? ' configurations' : ' 款配置'}
            <span className="hero-topic">{t('AI 训练与推理性能')}</span>
          </>
        )}
      </p>
    </section>
  )
}
