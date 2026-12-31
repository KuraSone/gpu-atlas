// Values kept between visits, or for this tab only. Storage may be disabled, full or edited by hand.
const areas = { visits: () => localStorage, tab: () => sessionStorage }
type Area = keyof typeof areas

export function load(area: Area, key: string): unknown {
  try {
    return JSON.parse(areas[area]().getItem('gpu-atlas.' + key) ?? 'null')
  } catch {
    return null
  }
}
export function save(area: Area, key: string, value: unknown) {
  try {
    areas[area]().setItem('gpu-atlas.' + key, JSON.stringify(value))
  } catch {
    /* The choice then lasts until the page closes. */
  }
}
