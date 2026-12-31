import modelTerms from './modelTerms.en.json'

export type Language = 'zh-CN' | 'en'
export const preference = 'gpu-atlas.language'
export function initialLanguage(): Language {
  try {
    return localStorage.getItem(preference) === 'en' ? 'en' : 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

// The dictionary is large, so Chinese pages load it once they are idle.
let dictionary: typeof import('./english') | undefined
export async function loadEnglish() {
  dictionary = await import('./english')
}

// Only the pages with explanations load the Chinese messages. Labels are Chinese already.
let explain: ((text: string) => string) | undefined
export async function loadChinese() {
  explain = (await import('./chinese')).toChinese
}
export const chineseText = (text: string) => (explain && text.includes('{') ? explain(text) : text)

const detailTerms = {
  'MUSA（代次未公布）': 'MUSA (gen. undisclosed)',
  'MetaX（代次未公布）': 'MetaX (gen. undisclosed)',
  整板合计: 'Board total',
  超级芯片: 'Superchip',
  游戏主机: 'Game console',
  'PC 掌机': 'Handheld gaming PC',
  苏堤: 'Sudi',
  春晓: 'Chunxiao',
  曲院: 'Quyuan',
  平湖: 'Pinghu',
  花港: 'Huagang',
  深算三号: 'Shensuan 3',
  '深算（代次未公布）': 'Shensuan (gen. undisclosed)',
  深算一号: 'Shensuan 1',
  壁立仞: 'Biliren',
}
const han = /[一-龥]/
export function translate(text: string): string {
  if (!han.test(text) && !text.includes('{')) return text
  // Card details combine a few fixed terms. Searches need them before the dictionary has loaded.
  // A text with a blank to fill, such as <1>, is a label.
  if (text.includes(' · ') && !text.includes('<1>'))
    return Object.entries(detailTerms).reduce((out, [zh, en]) => out.replace(zh, en), text)
  return dictionary?.toEnglish(text) ?? text
}
export function modelName(text: string) {
  for (const [term, replacement] of Object.entries(modelTerms)) text = text.replace(term, replacement)
  return text
}
