import { expect, test } from 'vitest'
import { tools } from './registry'

test('tool ids, paths and search names are unique', () => {
  const names = tools.flatMap((tool) => [tool.name, ...(tool.searchAliases ?? [])])
  for (const values of [tools.map((tool) => tool.id), tools.map((tool) => tool.path), names]) {
    expect(new Set(values).size).toBe(values.length)
  }
})
