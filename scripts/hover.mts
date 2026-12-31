import type { Plugin } from 'postcss'

/**
 * Keeps every `:hover` rule to devices with a mouse. An iPhone takes the first tap for a hover when that changes the
 * page, and only the second one clicks.
 */
export const hoverNeedsMouse: Plugin = {
  postcssPlugin: 'hover-needs-mouse',
  Rule(rule, { AtRule }) {
    if (
      rule.parent?.type === 'atrule' &&
      'params' in rule.parent &&
      String(rule.parent.params) === '(hover: hover)'
    )
      return
    // `:not(:hover)` is true for a finger.
    const needsMouse = (selector: string) => selector.replace(/:not\([^()]*\)/g, '').includes(':hover')
    const [mouse, all] = [rule.selectors.filter(needsMouse), rule.selectors.filter((s) => !needsMouse(s))]
    if (!mouse.length) return
    const media = new AtRule({ name: 'media', params: '(hover: hover)', source: rule.source })
    media.append(rule.clone({ selectors: mouse }))
    rule.after(media)
    if (all.length) rule.selectors = all
    else rule.remove()
  },
}
