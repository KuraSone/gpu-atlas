type Key<T> = Extract<keyof T, string>
/** Object.keys and Object.entries that keep the names of a table whose keys are known. */
export const keysOf = <T extends object>(table: T) => Object.keys(table) as Key<T>[]
export const entriesOf = <T extends object>(table: T) =>
  Object.entries(table) as [Key<T>, Exclude<T[Key<T>], undefined>][]
/** The same table with every value changed. */
export const mapValues = <K extends string, T, R>(table: Readonly<Record<K, T>>, change: (value: T) => R) =>
  Object.fromEntries(entriesOf(table).map(([key, value]) => [key, change(value as T)])) as Record<K, R>
