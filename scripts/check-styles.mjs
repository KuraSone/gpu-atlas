import { readdirSync, readFileSync } from 'node:fs'
import postcss from 'postcss'

// A rule has one home. Overriding it elsewhere at the same width makes a style hard to find and change.
const homes = new Map()
const problems = []
const dir = 'src/styles/'
for (const file of readdirSync(dir)) {
  postcss.parse(readFileSync(dir + file, 'utf8')).walkRules((rule) => {
    const media = []
    for (let p = rule.parent; p.type !== 'root'; p = p.parent) media.push('@' + p.name + ' ' + p.params)
    const key = [rule.selector.replace(/\s+/g, ' '), ...media].join(' ')
    const here = file + ':' + rule.source.start.line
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
