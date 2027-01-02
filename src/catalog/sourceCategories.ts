import { Status } from './status'
import config from '../../data/catalog/sources.json'
import { isOfficial, within } from './vendors'

export type SourceCategory = keyof typeof config.labels
export const sourceCategoryLabels: Record<SourceCategory, string> = config.labels

const matchesHost = (url: string, domains: string[]) => {
  if (!URL.canParse(url)) return false
  const { hostname } = new URL(url)
  return domains.some((domain) => within(hostname, domain))
}

export const isPartner = (url: string) => matchesHost(url, config.partnerHosts)
const isOfficialOrPartnerUrl = (url: string) =>
  isOfficial(url) || isPartner(url) || matchesHost(url, config.officialHosts)
const isMediaUrl = (url: string) => matchesHost(url, config.mediaHosts)
const isCommunityUrl = (url: string) => matchesHost(url, config.communityHosts)

export function classifyUrl(url: string): SourceCategory {
  if (isOfficialOrPartnerUrl(url)) return 'official'
  if (isMediaUrl(url)) return 'media'
  if (isCommunityUrl(url)) return 'community'
  return 'estimated'
}

export function classifySource({
  status,
  sources = [],
  value,
}: {
  status?: Status | undefined
  sources?: string[]
  value: unknown
}): SourceCategory | undefined {
  if (value == null || value === '' || status === Status.not_applicable || status === Status.unpublished)
    return undefined
  if (status === Status.derived) return 'estimated'
  if (status === Status.measured) return 'community'
  if (status === Status.published) {
    if (sources.some(isOfficialOrPartnerUrl)) return 'official'
    if (sources.some(isMediaUrl)) return 'media'
    if (sources.some(isCommunityUrl)) return 'community'
    return 'official'
  }
  if (sources.some(isMediaUrl)) return 'media'
  if (sources.some(isCommunityUrl)) return 'community'
  if (sources.some(isOfficialOrPartnerUrl)) return 'official'
  return 'estimated'
}
