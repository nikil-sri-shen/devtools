import { expect, test } from 'vitest'
import { tools } from '../tools/registry'
import { searchTools } from './searchTools'

const names = (query: string) => searchTools(tools, query).map((result) => result.name)

test('ranks name start, then name, then keyword', () => {
  const tool = (name: string, keywords: string[] = []) => ({
    id: name,
    name,
    path: `/${name}`,
    category: 'Test',
    icon: 'text' as const,
    description: '',
    keywords,
    page: () => null,
  })
  const list = [tool('Other', ['hash']), tool('My hash'), tool('Hash maker')]
  expect(searchTools(list, 'hash').map((result) => result.name)).toEqual([
    'Hash maker',
    'My hash',
    'Other',
  ])
})

test('JSON minify is its own result and opens the JSON formatter', () => {
  const [first] = searchTools(tools, 'minify')
  expect(first?.name).toBe('JSON minify')
  expect(first?.tool.id).toBe('json-formatter')
})

test('ignores case and surrounding spaces', () => {
  expect(names('  jWt ')).toEqual(['JWT decoder'])
})

test('an empty query lists every tool and alias', () => {
  expect(names('')).toHaveLength(tools.length + 1)
})

test('returns nothing when there is no match', () => {
  expect(names('zzz')).toEqual([])
})
