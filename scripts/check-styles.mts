import { readdirSync, readFileSync } from 'node:fs'
import postcss, { type AtRule, type Node } from 'postcss'

// A rule has one home. Overriding it elsewhere at the same width makes a style hard to find and change.
const homes = new Map<string, string>()
const problems: string[] = []
const dir = 'src/styles/'
for (const file of readdirSync(dir)) {
  const sheet = postcss.parse(readFileSync(dir + file, 'utf8'))
  sheet.walkAtRules(/^(media|container)$/, ({ name, params }) => {
    if (/(min|max)-width/.test(params))
      problems.push(file + ': write @' + name + ' ' + params + ' with <= or >=')
  })
  // The few radii are named in base.css, so that all controls keep one shape.
  sheet.walkDecls('border-radius', ({ value, source }) => {
    if (/\dpx/.test(value)) problems.push(file + ':' + source?.start?.line + ': use a --r-* radius')
  })
  sheet.walkDecls(/^font(-size)?$/, ({ value, source }) => {
    if (/[1-9]\d*(\.\d+)?(px|rem|em|vw)/.test(value))
      problems.push(file + ':' + source?.start?.line + ': use a --t-* text size')
  })
  // Sizes in rem grow with the text size that the reader has set. Hairlines stay as they are.
  sheet.walkAtRules(/^(media|container)$/, ({ params }) => {
    if (/\dpx/.test(params)) problems.push(file + ': write ' + params + ' in rem')
  })
  sheet.walkDecls(/^((min-|max-)?(width|height)|padding.*|gap|grid.*|flex.*)$/, ({ value, source }) => {
    if (/([3-9]|\d\d)px/.test(value)) problems.push(file + ':' + source?.start?.line + ': use rem')
  })
  sheet.walkRules((rule) => {
    const media: string[] = []
    for (let p: Node | undefined = rule.parent; p; p = p.parent)
      if (p.type === 'atrule') media.push('@' + (p as AtRule).name + ' ' + (p as AtRule).params)
    const key = [rule.selector.replace(/\s+/g, ' '), ...media].join(' ')
    const here = file + ':' + rule.source?.start?.line
    if (homes.has(key)) problems.push(key + ' is in ' + homes.get(key) + ' and ' + here)
    homes.set(key, here)
  })
  if (!readFileSync('src/main.css', 'utf8').includes('./styles/' + file))
    problems.push(file + ' is not imported')
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
