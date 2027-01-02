// Explanations travel as references: {topic.id} or {topic.id|argument|argument}. Texts can join several.
// data/messages/<topic>.json holds both languages of each one, with <1> and <2> for the arguments.
type Topics = {
  audit: typeof import('../../data/messages/audit.json')
  formula: typeof import('../../data/messages/formula.json')
  modded: typeof import('../../data/messages/modded.json')
  official: typeof import('../../data/messages/official.json')
  readings: typeof import('../../data/messages/readings.json')
  shared: typeof import('../../data/messages/shared.json')
  unlocked: typeof import('../../data/messages/unlocked.json')
}
type MessageId = { [T in keyof Topics]: `${T}.${keyof Topics[T] & string}` }[keyof Topics]
export const say = (id: MessageId, ...args: (string | number)[]) => `{${[id, ...args].join('|')}}`

export type Table = Record<string, string>
/** Calculated numbers keep all of their digits until they are shown. */
const rounded = (value: string) =>
  /^\d+\.\d{4,}$/.test(value) ? String(Number(Number(value).toFixed(3))) : value
export function render(text: string, table: Table, argument = (value: string) => value) {
  while (text.includes('{')) {
    const before = text
    text = text.replace(/\{([^{}]+)\}/g, (_, reference: string) => {
      const [id = '', ...args] = reference.split('|')
      const text = Object.hasOwn(table, id) ? table[id] : undefined
      if (text === undefined) throw Error('Unknown message ' + id)
      return text.replace(/<(\d)>/g, (_, n) => argument(rounded(args[n - 1] ?? '')))
    })
    if (text === before) throw Error('Unknown reference in ' + text)
  }
  return text
}
