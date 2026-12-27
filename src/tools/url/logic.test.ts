import { expect, test } from 'vitest'
import { decodeUrl, encodeUrl, queryParameters } from './logic'

const url = 'https://example.com/a b?q=नमस्ते&x=1#top'

test('component mode escapes everything, full mode keeps the URL usable', () => {
  expect(encodeUrl('a b&c=/?', 'component')).toEqual({ ok: true, output: 'a%20b%26c%3D%2F%3F' })
  expect(encodeUrl('https://example.com/a b?x=1&y=2#top', 'full')).toEqual({
    ok: true,
    output: 'https://example.com/a%20b?x=1&y=2#top',
  })
})

test.each(['component', 'full'] as const)('%s mode decodes what it encoded', (mode) => {
  const encoded = encodeUrl(url, mode)
  expect(encoded.ok && decodeUrl(encoded.output, mode)).toEqual({ ok: true, output: url })
})

test('full mode keeps escapes that would change the URL', () => {
  expect(decodeUrl('/a%20b%2Fc%3F', 'full')).toEqual({ ok: true, output: '/a b%2Fc%3F' })
  expect(decodeUrl('/a%20b%2Fc%3F', 'component')).toEqual({ ok: true, output: '/a b/c?' })
})

test('explains what cannot be converted', () => {
  expect(decodeUrl('ab%zz', 'component')).toMatchObject({
    message: expect.stringContaining('"%zz" at character 3'),
  })
  expect(decodeUrl('100%', 'full')).toMatchObject({
    message: expect.stringContaining('"%" at character 4'),
  })
  expect(decodeUrl('%ff', 'component')).toMatchObject({
    message: expect.stringContaining('not UTF-8'),
  })
  expect(encodeUrl('\ud83d', 'component')).toMatchObject({
    message: expect.stringContaining('half of a character'),
  })
})

test('lists decoded parameters in order, with repeated and empty ones', () => {
  const expected = [
    { name: 'tag', value: 'a b' },
    { name: 'tag', value: 'c&d' },
    { name: 'empty', value: '' },
    { name: 'next', value: '/x?y=1' },
  ]
  const query = 'tag=a+b&tag=c%26d&empty&next=/x?y=1'
  expect(queryParameters(`https://example.com/?${query}#a=b`)).toEqual(expected)
  expect(queryParameters(`?${query}`)).toEqual(expected)
  expect(queryParameters('a=1&b=2')).toHaveLength(2)
})

test.each(['', 'hello', 'x = 1', 'https://example.com/a=b', 'https://example.com/?'])(
  'finds no parameters in %j',
  (input) => {
    expect(queryParameters(input)).toEqual([])
  },
)

test('gives the place of an error', () => {
  expect(decodeUrl('a%2Fb%zzc', 'component')).toMatchObject({ ok: false, start: 5, end: 8 })
  expect(decodeUrl('100%', 'component')).toMatchObject({ ok: false, start: 3, end: 4 })
  expect(encodeUrl('👋\ud83d', 'component')).toMatchObject({ ok: false, start: 2, end: 3 })
})
