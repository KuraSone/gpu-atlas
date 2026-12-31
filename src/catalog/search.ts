import data from '../../data/catalog/search.json'

export const { modifiedSearch } = data
export const searchAliases: Partial<Record<string, string[]>> = data.searchAliases
const vendorAliases: Partial<Record<string, string[]>> = data.vendorAliases

export const compactText = (text: string) => text.toLowerCase().replace(/\s+/g, '')

// The catalog drops the product line from consumer names. Searches can still spell it out.
const productLines: Record<string, { pattern: RegExp; line: string }> = {
  nvidia: { pattern: /^(RTX \d|GTX|GT |GTS|MX|\d)/, line: 'GeForce' },
  amd: { pattern: /^RX /, line: 'Radeon' },
}

// Put the maker in front of the model, so that "NVIDIA RTX 4090" and "AMD Radeon RX 9070" match.
export function brandedNames(vendor: string, label: string, name: string) {
  const { pattern, line } = productLines[vendor] ?? {}
  const names = pattern?.test(name) ? [name, line + ' ' + name] : [name]
  return [label, ...(vendorAliases[vendor] ?? [])].flatMap((maker) => names.map((n) => maker + ' ' + n))
}
