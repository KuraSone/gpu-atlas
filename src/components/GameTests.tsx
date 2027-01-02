import { testFamilies, type Test } from '../catalog/games'
import Choices from './Choices'

type Props = { test: Test; pick: (test: Test) => void }
const familyOf = (test: Test) => testFamilies.find(({ variants }) => variants.some(({ id }) => id === test))!

/** The tests. One with several graphics APIs opens with the first. */
export const TestTabs = ({ test, pick }: Props) => (
  <Choices
    className="metrics tests"
    options={testFamilies.map(({ name, variants }) => ({ id: variants[0]!.id, label: name }))}
    value={familyOf(test).variants[0]!.id}
    pick={pick}
  />
)
/** The graphics APIs of a test that runs on several. */
export function TestVariants({ test, pick }: Props) {
  const { variants } = familyOf(test)
  if (variants.length < 2) return null
  return (
    <Choices
      className="variants"
      options={variants.map(({ id, api }) => ({ id, label: api }))}
      value={test}
      pick={pick}
    />
  )
}
