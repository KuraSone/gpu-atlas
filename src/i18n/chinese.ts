import table from 'virtual:messages/zh'
import { render } from './messages'

export const toChinese = (text: string) => render(text, table)
