import { gpus } from '../catalog/data'
import { sections } from '../catalog/sections'
import Card from './Card'

export default function Hero({
  t,
  english,
  page,
  title,
}: {
  t: (text: string) => string
  english: boolean
  page: number
  title: string
}) {
  return (
    <section className="hero">
      {/* A new page spins the fans again. */}
      <Card key={page} />
      <h1>{title}</h1>
      <p>
        {page === sections.compare ? (
          t('最多选择 4 款显卡，比较算力、显存与互联带宽')
        ) : page === sections.games ? (
          t('按 3DMark 分数排名，涵盖独立显卡、核显和 SoC')
        ) : page === sections.dies ? (
          t('制程、面积、晶体管数和完整核心的单元规格')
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
