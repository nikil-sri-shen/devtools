import { expect, test } from 'vitest'
import { formatTime, parseTimestamp } from './logic'

const JAN_1 = 1_767_225_600_000

test.each([
  ['1767225600', JAN_1, 'Unix seconds'],
  [' 1767225600000\n', JAN_1, 'Unix milliseconds'],
  ['1767225600.123', JAN_1 + 123, 'Unix seconds'],
  ['0', 0, 'Unix seconds'],
  ['-86400', -86_400_000, 'Unix seconds'],
  ['99999999999', 99_999_999_999_000, 'Unix seconds'],
  ['100000000000', 100_000_000_000, 'Unix milliseconds'],
])('detects the unit of %j', (input, milliseconds, readAs) => {
  expect(parseTimestamp(input, 'auto')).toEqual({ ok: true, milliseconds, readAs })
})

test('the unit can be overridden', () => {
  expect(parseTimestamp('5000', 'milliseconds')).toMatchObject({ milliseconds: 5000 })
  expect(parseTimestamp('100000000000', 'seconds')).toMatchObject({
    milliseconds: 100_000_000_000_000,
  })
})

test.each([
  '2026-01-01T00:00:00Z',
  '2026-01-01t00:00z',
  '2026-01-01 05:30:00+05:30',
  '2026-01-01T05:30:00 +0530',
  '2025-12-31T19:00:00.000-05',
  '2026-01-01',
])('reads %j', (input) => {
  expect(parseTimestamp(input, 'auto')).toMatchObject({ ok: true, milliseconds: JAN_1 })
})

test('says when a time without a zone was read as local time', () => {
  expect(parseTimestamp('2026-01-01T10:00', 'auto')).toEqual({
    ok: true,
    milliseconds: new Date(2026, 0, 1, 10).getTime(),
    readAs: 'ISO 8601 without a time zone, in browser local time',
  })
})

test.each([
  ['hello', 'Enter a Unix time'],
  ['2026-01-01T', 'Enter a Unix time'],
  ['2026-02-30', 'does not exist'],
  ['2026-02-29T10:00:00Z', 'does not exist'],
  ['2026-13-01', 'does not exist'],
  ['2026-01-01T25:00:00Z', 'does not exist'],
  ['1767225600000000', 'microseconds'],
])('explains why %j cannot be read', (input, message) => {
  expect(parseTimestamp(input, 'auto')).toEqual({
    ok: false,
    message: expect.stringContaining(message),
  })
})

test('a number that no date can hold is out of range', () => {
  expect(parseTimestamp('9000000000000', 'seconds')).toMatchObject({ ok: false })
  expect(parseTimestamp('9000000000000000', 'milliseconds')).toMatchObject({ ok: false })
})

test('formats in a time zone, with milliseconds only when needed', () => {
  expect(formatTime(JAN_1, 'Asia/Kolkata', 'en-GB')).toBe('Thu, 1 Jan 2026, 05:30:00')
  expect(formatTime(JAN_1 + 7, 'UTC', 'en-GB')).toBe('Thu, 1 Jan 2026, 00:00:00.007')
})
