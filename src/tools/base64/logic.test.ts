import { expect, test } from 'vitest'
import { decodeText, encodeBytes, encodeText } from './logic'

const standard = { urlSafe: false, padding: true }

test('every kind of output decodes to the same text', () => {
  for (const text of ['नमस्ते 👋', '', 'a', 'ab', 'abc', '>>>???', '\uFEFFx\0\r\n']) {
    for (const urlSafe of [true, false]) {
      for (const padding of [true, false]) {
        expect(decodeText(encodeText(text, { urlSafe, padding }))).toEqual({ ok: true, text })
      }
    }
  }
})

test('the options change the output', () => {
  expect(encodeText('>>>??', standard)).toBe('Pj4+Pz8=')
  expect(encodeText('>>>???>', { urlSafe: true, padding: true })).toBe('Pj4-Pz8_Pg==')
  expect(encodeText('>>>???>', { urlSafe: true, padding: false })).toBe('Pj4-Pz8_Pg')
})

test('encodes bytes that are not text, also when there are many', () => {
  expect(encodeBytes(new Uint8Array([0xff, 0xfe, 0x00]), standard)).toBe('//4A')
  const many = new Uint8Array(100_001).map((_, index) => index % 256)
  const decoded = Uint8Array.from(atob(encodeBytes(many, standard)), (char) => char.charCodeAt(0))
  expect(decoded).toEqual(many)
})

test('decodes text that was wrapped over lines', () => {
  expect(decodeText(' aGVs\r\n bG8= \n')).toEqual({ ok: true, text: 'hello' })
})

test.each([
  ['aGVs*G8=', '"*" at character 5'],
  ['aGV👋', '"👋" at character 4'],
  ['aGVsb', 'length is wrong'],
  ['aGVsbG8==', 'length is wrong'],
  ['aGVs====', 'length is wrong'],
  ['=', 'length is wrong'],
  ['YQ==YQ==', 'after the "=" padding'],
  ['//4A', 'not UTF-8 text'],
])('explains why %j cannot be decoded', (input, message) => {
  expect(decodeText(input)).toMatchObject({
    ok: false,
    message: expect.stringContaining(message),
  })
})

test.each([
  ['aGVs*G8=', '*'],
  ['aGV👋', '👋'],
  ['YQ= =\nYQ==', 'YQ=='],
])('gives the place of the error in %j', (input, wrong) => {
  const result = decodeText(input)
  expect(result.ok || input.slice(result.start, result.end)).toBe(wrong)
})

test('many "=" signs do not freeze the page', () => {
  const start = performance.now()
  expect(decodeText('='.repeat(1_000_000) + 'a').ok).toBe(false)
  expect(decodeText('a' + '='.repeat(1_000_000)).ok).toBe(false)
  expect(performance.now() - start).toBeLessThan(1000)
})
