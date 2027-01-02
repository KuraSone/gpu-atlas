import type { Attribute, Field, Metric } from './fields'
import { architecture, type Arch } from './architectures'
import config from '../../data/catalog/vendors.json'
import { resolveSources } from './links'

export type Vendor = keyof typeof config
type Profile = {
  label: string
  /** Whether the vendor is from China. */
  domestic: boolean
  // Domains that publish the vendor's own documents, and their user-written areas.
  hosts: string[]
  userHosts: string[]
  userPaths?: string[]
  // Announcements of the vendor in those areas, as source ids.
  staffPosts?: string[]
  // Metrics that only exist on this vendor's hardware.
  fields: Field[]
  // Extra rows of the detail table, shown when the card has a value.
  detailKeys: (Metric | Attribute)[]
  // Metrics grouped in the AI section of the detail dialog.
  aiKeys: (Metric | Attribute)[]
}
export const vendors = config as Record<Vendor, Profile>
const entries = Object.entries(vendors) as [Vendor, Profile][]
export const vendorLabels = Object.fromEntries(entries.map(([k, v]) => [k, v.label])) as Record<
  Vendor,
  string
>

const byField = new Map(entries.flatMap(([id, v]) => v.fields.map((field) => [field, id] as const)))

export function vendorOf(g: { arch: Arch }): Vendor {
  return architecture(g.arch).vendor
}
const domestic = new Set<string>(entries.filter(([, v]) => v.domestic).map(([id]) => id))
/** Also takes the brands of the gaming ladder, which share the ids. */
export const isDomestic = (id: string) => domestic.has(id)
export const isNvidia = (g: { arch: Arch }) => vendorOf(g) === 'nvidia'
// The vendor a metric belongs to, when it is exclusive to one.
export const fieldOwner = (k: Field) => byField.get(k)

export const within = (host: string, domain: string) => host === domain || host.endsWith('.' + domain)
export function publishes(vendor: Vendor, url: string) {
  if (!URL.canParse(url)) return false
  const { hostname } = new URL(url)
  return vendors[vendor].hosts.some((domain) => within(hostname, domain))
}
const staffPosts = new Set(entries.flatMap(([, v]) => resolveSources(v.staffPosts ?? [])))
// Forum posts live on vendor domains but are written by users.
export function isOfficial(url: string) {
  if (staffPosts.has(url)) return true
  return entries.some(([id, { userHosts, userPaths = [] }]) => {
    if (!publishes(id, url)) return false
    const { hostname, pathname } = new URL(url)
    return (
      !userHosts.some((domain) => within(hostname, domain)) &&
      !userPaths.some((path) => pathname.toLowerCase().startsWith(path))
    )
  })
}
