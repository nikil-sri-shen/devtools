import { expect, test } from 'vitest'
import { diffLines, nearestDifference, type DiffOptions } from './diff'

const exact: DiffOptions = { ignoreWhitespace: false, ignoreCase: false }
const lines = (text: string) => text.split('\n')
const compare = (left: string, right: string, options: Partial<DiffOptions> = {}) =>
  diffLines(lines(left), lines(right), { ...exact, ...options }).differences

/** The changed characters on each side, for changes inside one line. */
function changedText(left: string, right: string, options: Partial<DiffOptions> = {}) {
  const cut = (
    text: string,
    range: { startLineNumber: number; startColumn: number; endColumn: number },
  ) => lines(text)[range.startLineNumber - 1]?.slice(range.startColumn - 1, range.endColumn - 1)
  return compare(left, right, options).flatMap(({ inner }) =>
    inner.map((change) => [cut(left, change.left), cut(right, change.right)]),
  )
}

test.each([
  ['', '', {}],
  ['a\nb', 'a\nb', {}],
  ['a b', '  a\tb ', { ignoreWhitespace: true }],
  ['ab', 'a b', { ignoreWhitespace: true }],
  ['a\n\nb', 'a\n  \nb', { ignoreWhitespace: true }],
  ['', '   ', { ignoreWhitespace: true }],
  ['Hello ÉÀ', 'hELLO éà', { ignoreCase: true }],
  ['İ A', 'İ a', { ignoreCase: true }],
  ['A  B', 'a b', { ignoreWhitespace: true, ignoreCase: true }],
])('%j and %j are equal with %j', (left, right, options) => {
  expect(compare(left, right, options)).toEqual([])
})

test.each([
  ['a b', 'a  b', {}],
  ['a', 'a ', { ignoreCase: true }],
  ['a', 'A', { ignoreWhitespace: true }],
  ['', 'a', {}],
  ['a', '', { ignoreWhitespace: true }],
  ['a', 'a\n', { ignoreWhitespace: true }],
])('%j and %j are different with %j', (left, right, options) => {
  expect(compare(left, right, options)).toHaveLength(1)
})

test('reports the changed, removed and added lines', () => {
  const differences = compare('a\nold\nb\ngone\nc\nd', 'a\nnew\nb\nc\nadded\nd')
  expect(differences.map(({ left, right }) => [left, right])).toEqual([
    [
      { start: 2, end: 3 },
      { start: 2, end: 3 },
    ],
    [
      { start: 4, end: 5 },
      { start: 4, end: 4 },
    ],
    [
      { start: 6, end: 6 },
      { start: 5, end: 6 },
    ],
  ])
})

test('marks the right characters when whitespace and case are ignored', () => {
  const options = { ignoreWhitespace: true, ignoreCase: true }
  expect(changedText('  Total :  100', 'total:\t250', options)).toEqual([['100', '250']])
  expect(changedText('x = 1 ;', '    X  =  2;', options)).toEqual([['1', '2']])
})

test('nearest difference to the cursor', () => {
  const at = (start: number, end: number) => ({ right: { start, end } })
  const differences = [at(1, 3), at(5, 5), at(8, 9)]
  const next = [1, 2, 3, 5, 6, 8, 9].map((line) => nearestDifference(differences, line, 'next'))
  expect(next).toEqual([0, 0, 1, 1, 2, 2, 0])
  const previous = [1, 2, 5, 6, 9].map((line) => nearestDifference(differences, line, 'previous'))
  expect(previous).toEqual([2, 0, 0, 1, 2])
})

test('ignores a comma at the end of a line only when asked', () => {
  const options = { ignoreWhitespace: false, ignoreCase: false }
  const count = (ignoreTrailingComma: boolean, left: string, right: string) =>
    diffLines([left], [right], { ...options, ignoreTrailingComma }).differences.length
  expect(count(false, '"a": 1', '"a": 1,')).toBe(1)
  expect(count(true, '"a": 1', '"a": 1,')).toBe(0)
  expect(count(true, '"a,b"', '"ab"')).toBe(1)
})
