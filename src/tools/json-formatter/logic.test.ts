import { describe, expect, test } from 'vitest'
import { formatJson, measure, type FormatOptions } from './logic'

const minify: FormatOptions = { indent: 'none', sortKeys: false }

function output(text: string, options: Partial<FormatOptions> = {}): string {
  const result = formatJson(text, { ...minify, ...options })
  if (!result.ok) throw new Error(result.message)
  return result.output
}

describe('output', () => {
  test('keeps every digit of a large number', () => {
    expect(output('{"id":12345678901234567890}', { indent: 2 })).toBe(
      '{\n  "id": 12345678901234567890\n}',
    )
  })

  test.each([
    ['numbers', '[1.0,1e5,1E400,-0,0.10]'],
    ['escapes', String.raw`["\u00e9\/\ud800\"\\","é","a: [1, 2]  {"]`],
    ['key order, including number-like keys', '{"b":1,"10":2,"2":3}'],
    ['a __proto__ key', '{"__proto__":{"x":1},"k":2}'],
    ['scalars', 'null'],
    ['a plain string', '"x"'],
    ['empty containers', '{"a":[],"b":{}}'],
  ])('minify keeps %s exactly', (_, text) => {
    expect(output(text)).toBe(text)
  })

  test.each([
    [2, '  '],
    [4, '    '],
    ['tab', '\t'],
  ] as const)('indents with %s', (indent, unit) => {
    expect(output('{"a":[1,{"b":null}],"c":[],"d":{}}', { indent })).toBe(
      [
        '{',
        `${unit}"a": [`,
        `${unit}${unit}1,`,
        `${unit}${unit}{`,
        `${unit}${unit}${unit}"b": null`,
        `${unit}${unit}}`,
        `${unit}],`,
        `${unit}"c": [],`,
        `${unit}"d": {}`,
        '}',
      ].join('\n'),
    )
  })

  test('minify removes all kinds of whitespace', () => {
    expect(output(' {\r\n\t"a" : [ 1 , 2 ] ,\n "b" : { } } \n')).toBe('{"a":[1,2],"b":{}}')
  })

  test('sorts keys at every level but never arrays', () => {
    expect(output('{"b":[3,1,{"d":1,"c":2}],"a":1,"B":0}', { sortKeys: true })).toBe(
      '{"B":0,"a":1,"b":[3,1,{"c":2,"d":1}]}',
    )
  })

  test('empty input gives empty output', () => {
    expect(formatJson('', minify)).toEqual({ ok: true, output: '' })
    expect(formatJson(' \n\t', minify)).toEqual({ ok: true, output: '' })
  })

  test('keeps Windows line endings', () => {
    expect(output('[\r\n1]', { indent: 2 })).toBe('[\r\n  1\r\n]')
  })

  test('ignores a byte order mark', () => {
    expect(output('\uFEFF{"a":1}')).toBe('{"a":1}')
  })
})

describe('duplicate keys', () => {
  test('keeps all entries and reports the first repeat', () => {
    expect(formatJson('{"a":1,\n"a":2,\n"a":2}', minify)).toEqual({
      ok: true,
      output: '{"a":1,"a":2,"a":2}',
      duplicate: { key: 'a', line: 1 },
    })
  })

  test('the line is the one in the output', () => {
    expect(formatJson('{"a":1,"a":2}', { indent: 2, sortKeys: false })).toMatchObject({
      duplicate: { key: 'a', line: 3 },
    })
  })

  test('sees through escapes, and sorting keeps their order', () => {
    const result = formatJson(String.raw`{"b":0,"a":2,"\u0061":1}`, { ...minify, sortKeys: true })
    expect(result).toEqual({
      ok: true,
      output: String.raw`{"a":2,"\u0061":1,"b":0}`,
      duplicate: { key: 'a', line: 1 },
    })
  })

  test('the same key in different objects is fine', () => {
    expect(formatJson('[{"a":1},{"a":{"a":2}}]', minify)).not.toHaveProperty('duplicate')
  })
})

describe('errors', () => {
  test.each([
    ['missing comma', '{\n  "a": 1\n  "b": 2\n}', 2, 9, 'Expected a comma after this value'],
    ['missing comma, CRLF', '{\r\n  "a": 1\r\n  "b": 2\r\n}', 2, 9, 'Expected a comma'],
    ['trailing comma', '{\n  "a": 1,\n}', 2, 9, 'Remove this comma'],
    ['trailing comma in an array', '[1, ]', 1, 3, 'Remove this comma'],
    ['end of input', '{\n  "a":', 2, 7, "Object value expected after ':'"],
    ['line break in a string', '["a\nb"]', 1, 4, String.raw`Invalid character '\n'`],
    ['single quotes', "{'a':1}", 1, 2, 'Quoted object key expected'],
    ['text after the value', '{} x', 1, 4, 'Expected end of input'],
  ])('%s', (_, text, line, column, message) => {
    expect(formatJson(text, minify)).toEqual({
      ok: false,
      line,
      column,
      message: expect.stringContaining(message),
    })
  })

  test('very deep nesting is an error, not a crash', () => {
    const text = '['.repeat(200_000) + ']'.repeat(200_000)
    expect(formatJson(text, minify)).toMatchObject({
      ok: false,
      message: 'This JSON is nested too deeply.',
    })
  })
})

test.each([
  ['1', '1 line · 1 B'],
  ['[\r\n"é"]', '2 lines · 8 B'],
  ['\n'.repeat(1500), '1,501 lines · 1.5 kB'],
])('measures %j', (text, expected) => {
  expect(measure(text)).toBe(expected)
})
