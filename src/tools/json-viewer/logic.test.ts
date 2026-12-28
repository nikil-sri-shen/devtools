import { describe, expect, test } from 'vitest'
import {
  collapseAll,
  describeRow,
  expandAll,
  findMatches,
  guideDepths,
  nextMatch,
  pathOf,
  readTree,
  reveal,
  startExpanded,
  valueText,
  visibleRows,
  type Tree,
} from './logic'

function read(source: string): Tree {
  const result = readTree(source)
  if (!result.ok || !result.tree) throw new Error('No tree')
  return result.tree
}

// Indexes:            0 1    2 3     4          5      6             7
const tree = read('{"a":[1,{"b c":"X"}],"2":{"id":12345678901234567890},"e":[]}')

test('empty text has no tree, and bad text has a place', () => {
  expect(readTree(' \n')).toMatchObject({ ok: true, tree: undefined })
  expect(readTree('[1\n2]')).toMatchObject({ ok: false, line: 1, column: 3 })
  expect(readTree('{"a":1,"a":2}')).toMatchObject({ ok: true, duplicate: { key: 'a', line: 1 } })
})

test('very deep nesting is an error or a tree, never a crash', () => {
  for (const depth of [1000, 5000, 200_000]) {
    expect(typeof readTree('['.repeat(depth) + ']'.repeat(depth)).ok).toBe('boolean')
  }
})

test('paths, also for keys that are not names', () => {
  expect(tree.nodes.map((_, index) => pathOf(tree, index))).toEqual([
    '',
    'a',
    'a[0]',
    'a[1]',
    'a[1]["b c"]',
    '["2"]',
    '["2"].id',
    'e',
  ])
  expect(pathOf(read('[{"x":1}]'), 2)).toBe('[0].x')
})

test('copied values keep every digit, and strings lose quotes and escapes', () => {
  expect(valueText(tree.nodes[5]!)).toBe('{\n  "id": 12345678901234567890\n}')
  expect(valueText('"a\\n\\u00e9"')).toBe('a\né')
  expect(valueText('null')).toBe('null')
})

test('rows describe keys, values and sizes', () => {
  expect([0, 1, 2, 5, 7].map((index) => describeRow(tree, index))).toEqual([
    { label: undefined, preview: '{ 3 keys }' },
    { label: 'a', preview: '[ 2 items ]' },
    { label: '0', preview: '1' },
    { label: '2', preview: '{ 1 key }' },
    { label: 'e', preview: '[]' },
  ])
  expect(describeRow(read(`"${'x'.repeat(5000)}"`), 0).preview).toHaveLength(301)
})

describe('open and closed rows', () => {
  test('collapse all keeps the first level', () => {
    expect(visibleRows(tree, expandAll(tree))).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(visibleRows(tree, collapseAll(tree))).toEqual([0, 1, 5, 7])
  })

  test('reveal opens only what is around the value', () => {
    expect(visibleRows(tree, reveal(tree, collapseAll(tree), 4))).toEqual([0, 1, 2, 3, 4, 5, 7])
  })

  test('only small data starts fully open', () => {
    expect(visibleRows(tree, startExpanded(tree))).toHaveLength(8)
    const large = read(JSON.stringify(Array.from({ length: 300 }, () => [1])))
    expect(visibleRows(large, startExpanded(large))).toHaveLength(301)
  })
})

test('lines pass through a row only when a sibling follows further down', () => {
  expect(tree.nodes.map((_, index) => guideDepths(tree, index))).toEqual([
    [],
    [1],
    [2, 1],
    [1],
    [1],
    [1],
    [1],
    [],
  ])
})

describe('search', () => {
  test('finds keys and values, ignoring case and escapes', () => {
    expect(findMatches(tree, 'x')).toEqual([4])
    expect(findMatches(tree, 'B C')).toEqual([4])
    expect(findMatches(tree, '2')).toEqual([5, 6])
    expect(findMatches(read('["caf\\u00e9"]'), 'CAFÉ')).toEqual([1])
    expect(findMatches(tree, '')).toEqual([])
    expect(findMatches(tree, 'zzz')).toEqual([])
  })

  test('next and previous wrap around', () => {
    const matches = [2, 5, 9]
    expect([0, 2, 6, 9].map((from) => nextMatch(matches, from, 1))).toEqual([2, 5, 9, 2])
    expect([0, 2, 6, 9].map((from) => nextMatch(matches, from, -1))).toEqual([9, 9, 5, 5])
    expect(nextMatch([], 0, 1)).toBeUndefined()
  })
})
