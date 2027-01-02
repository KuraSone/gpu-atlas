import display from '../../data/catalog/display.json'
import { load } from '../lib/stored'

// The pages of the site. The numbers index `names`, `titles` and `tabs` in display.json.
export const sections = { compute: 0, library: 1, compare: 2, games: 3, dies: 4 } as const
export type Page = (typeof sections)[keyof typeof sections]

/** Whether readers can compare cards. The tests switch a hidden page on, so that it keeps working. */
export const comparing = !display.hidden.includes('compare') || load('visits', 'hidden') === true
export const tabs = (display.tabs as Page[]).filter((page) => comparing || page !== sections.compare)
