import ui from './ui.en.json'
import table from 'virtual:messages/en'
import { render } from './messages'

const labels: Record<string, string> = ui
const label = (text: string) => (Object.hasOwn(labels, text) ? labels[text] : text)
const list = (text: string) =>
  Object.hasOwn(labels, text) ? labels[text] : text.split('、').map(label).join(', ')

export function toEnglish(text: string) {
  // Sentences need a space between them in English.
  return text.includes('{') ? render(text.replaceAll('}{', '} {'), table, list) : label(text)
}
