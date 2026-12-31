/** An entry that has to exist. A missing one is a mistake in the data, so it stops here by name. */
export function at<T>(from: readonly T[], key: number): Exclude<T, undefined>
export function at<T>(from: Readonly<Record<string, T>>, key: string | undefined): Exclude<T, undefined>
export function at<T>(from: readonly T[] | Readonly<Record<string, T>>, key: string | number = '') {
  const entry = (from as Readonly<Record<string | number, T>>)[key]
  if (entry === undefined) throw Error('缺少条目 ' + key)
  return entry
}
