import { expect, test } from 'vitest'
import { tools } from './registry'

test('tool ids, paths and search names are unique', () => {
  const names = tools.flatMap((tool) => [tool.name, ...(tool.searchAliases ?? [])])
  const targets = tools.flatMap((tool) => (tool.openIn ?? []).map((target) => target.name))
  for (const values of [
    tools.map((tool) => tool.id),
    tools.map((tool) => tool.path),
    names,
    targets,
  ]) {
    expect(new Set(values).size).toBe(values.length)
  }
})
