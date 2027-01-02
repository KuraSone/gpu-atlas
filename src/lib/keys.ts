type Key<T> = Extract<keyof T, string>
/** Object.keys and Object.entries that keep the names of a table whose keys are known. */
export const keysOf = <T extends object>(table: T) => Object.keys(table) as Key<T>[]
export const entriesOf = <T extends object>(table: T) =>
  Object.entries(table) as [Key<T>, Exclude<T[Key<T>], undefined>][]
