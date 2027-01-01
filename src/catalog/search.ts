import data from '../../data/catalog/search.json'

export const { modifiedSearch } = data
export const searchAliases: Partial<Record<string, string[]>> = data.searchAliases
const vendorAliases: Partial<Record<string, string[]>> = data.vendorAliases

export const compactText = (text: string) => text.toLowerCase().replace(/\s+/g, '')

// The catalog drops the product line from consumer names. Searches can still spell it out.
const productLines: Partial<Record<string, { pattern: string; line: string }>> = data.productLines

// Put the maker in front of the model, so that "NVIDIA RTX 4090" and "AMD Radeon RX 9070" match.
export function brandedNames(vendor: string, label: string, name: string) {
  const { pattern, line } = productLines[vendor] ?? {}
  const names = pattern && new RegExp(pattern).test(name) ? [name, line + ' ' + name] : [name]
  return [label, ...(vendorAliases[vendor] ?? [])].flatMap((maker) => names.map((n) => maker + ' ' + n))
}
