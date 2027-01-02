import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
// Add an id to a selection, or take it out.
export const flip = <T>(list: T[], id: T) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
/** Takes one entry out of a list, or all of them. */
export const without = <T>(list: T[], index?: number) =>
  index === undefined ? [] : list.filter((_, i) => i !== index)
export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values))
}
/** Details that may wrap after a dot, never before it. */
export const wrapAfterDots = (details: string) => details.replaceAll(' · ', '\u00a0· ')
