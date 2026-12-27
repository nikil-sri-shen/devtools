import { describe, expect, test } from 'vitest'
import { compareJson, parseFieldNames, type CompareOptions } from './logic'

const strict: CompareOptions = { ignoreArrayOrder: false, ignoredFields: [] }
const anyOrder: CompareOptions = { ...strict, ignoreArrayOrder: true }

function compare(left: string, right: string, options = strict) {
  const result = compareJson(left, right, options)
  if (!result.ok) throw new Error(result.errors[0]?.message)
  return result
}

function isEqual(left: string, right: string, options = strict): boolean {
  const result = compare(left, right, options)
  return result.left === result.right
}

describe('always', () => {
  test('ignores spacing and key order at every level', () => {
    expect(
      isEqual('{"a":1,"b":{"c":[1,2],"d":null}}', '{ "b": {"d":null,\n"c":[1, 2]}, "a":1 }'),
    ).toBe(true)
  })

  test('ignores how a string or key is escaped', () => {
    expect(isEqual(String.raw`{"\u0061":"\u00e9\/"}`, '{"a":"é/"}')).toBe(true)
  })

  test.each([
    ['large numbers', '12345678901234567890', '12345678901234567891'],
    ['a number and a string', '1', '"1"'],
    ['null and a missing field', '{"a":null}', '{}'],
    ['array order', '[1,2]', '[2,1]'],
    ['letter case', '"a"', '"A"'],
    ['the way a number is written', '1', '1.0'],
    ['an empty array and object', '[]', '{}'],
  ])('sees a difference in %s', (_, left, right) => {
    expect(isEqual(left, right)).toBe(false)
  })

  test('empty input gives empty text', () => {
    expect(compare('', ' \n')).toEqual({ ok: true, left: '', right: '', duplicates: [] })
    expect(compare('', '[]')).toMatchObject({ left: '', right: '[]' })
  })
})

describe('ignore array order', () => {
  test.each([
    ['numbers', '[1,2,3]', '[3,1,2]'],
    ['nested arrays', '[[1,2],[3,[4,5]]]', '[[[5,4],3],[2,1]]'],
    ['objects', '{"x":[{"a":1,"b":[1,2]},{"a":2}]}', '{"x":[{"a":2},{"b":[2,1],"a":1}]}'],
    ['repeated items', '[1,1,2]', '[1,2,1]'],
    ['repeated keys', '{"a":[1,2],"a":[3,4]}', '{"a":[2,1],"a":[4,3]}'],
  ])('%s', (_, left, right) => {
    expect(isEqual(left, right)).toBe(false)
    expect(isEqual(left, right, anyOrder)).toBe(true)
  })

  test('still counts repeated items', () => {
    expect(isEqual('[1,1,2]', '[1,2,2]', anyOrder)).toBe(false)
    expect(isEqual('[1]', '[1,1]', anyOrder)).toBe(false)
    expect(isEqual('[1,1]', '[1]', anyOrder)).toBe(false)
  })

  test('puts a changed item next to its other version', () => {
    const { left, right } = compare(
      '[{"active":true,"id":1},{"active":true,"id":2},{"active":true,"id":3}]',
      '[{"active":true,"id":3},{"active":false,"id":2},{"active":true,"id":1},{"id":4}]',
      anyOrder,
    )
    const ids = (text: string) => (JSON.parse(text) as { id: number }[]).map(({ id }) => id)
    expect(ids(left)).toEqual([1, 2, 3])
    expect(ids(right)).toEqual([1, 2, 3, 4])
  })
})

test('ignores fields by exact name at every level', () => {
  const options = { ...strict, ignoredFields: ['timestamp', 'requestId'] }
  const left = '{"timestamp":1,"data":[{"requestId":"a","x":1}]}'
  expect(isEqual(left, '{"data":[{"x":1}],"timestamp":2}', options)).toBe(true)
  expect(isEqual('{"Timestamp":1}', '{"Timestamp":2}', options)).toBe(false)
})

test('ignored fields do not stop array items from matching', () => {
  expect(
    isEqual('[{"t":1,"x":1},{"t":2,"x":2}]', '[{"t":3,"x":2},{"t":4,"x":1}]', {
      ignoreArrayOrder: true,
      ignoredFields: ['t'],
    }),
  ).toBe(true)
})

test('reads field names', () => {
  expect(parseFieldNames(' timestamp, request id,,')).toEqual(['timestamp', 'request id'])
  expect(parseFieldNames('')).toEqual([])
})

test('names the invalid side, or both', () => {
  const error = { line: 1, column: 3, message: expect.stringContaining('Expected a comma') }
  expect(compareJson('[1 2]', '[]', strict)).toEqual({
    ok: false,
    errors: [{ side: 'Left', ...error }],
  })
  expect(compareJson('', '[1 2]', strict)).toEqual({
    ok: false,
    errors: [{ side: 'Right', ...error }],
  })
  expect(compareJson('[1 2]', '[1 2]', strict)).toMatchObject({
    errors: [{ side: 'Left' }, { side: 'Right' }],
  })
})

test('very deep nesting is an error, not a crash', () => {
  const deep = '['.repeat(200_000) + ']'.repeat(200_000)
  expect(compareJson('[]', deep, anyOrder)).toMatchObject({
    ok: false,
    errors: [{ side: 'Right', message: 'This JSON is nested too deeply.' }],
  })
})

test('reports repeated keys with their side', () => {
  expect(compare('{}', '{"a":1,\n"a":2}').duplicates).toEqual([
    { side: 'Right', key: 'a', line: 2 },
  ])
})
