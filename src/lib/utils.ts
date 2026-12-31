import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
// Add an id to a selection, or take it out.
export const flip = <T>(list: T[], id: T) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values))
}
