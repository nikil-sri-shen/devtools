// @vitest-environment node
import { expect, test } from 'vitest'
import { formatUuid, generateUuids, readCount } from './logic'

test('generates different v4 UUIDs', () => {
  const uuids = generateUuids(1000)
  expect(new Set(uuids).size).toBe(1000)
  for (const uuid of uuids) {
    expect(uuid).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  }
})

test('the options change only the look', () => {
  const uuid = '0b9f3c1e-7a52-4d0c-9e1b-5f6a7b8c9d0e'
  expect(formatUuid(uuid, { uppercase: false, hyphens: true })).toBe(uuid)
  expect(formatUuid(uuid, { uppercase: true, hyphens: true })).toBe(uuid.toUpperCase())
  expect(formatUuid(uuid, { uppercase: false, hyphens: false })).toBe(
    '0b9f3c1e7a524d0c9e1b5f6a7b8c9d0e',
  )
})

test('accepts only whole numbers from 1 to 1000', () => {
  expect(['1', ' 25 ', '1000'].map(readCount)).toEqual([1, 25, 1000])
  for (const text of ['', '0', '1001', '-1', '1.5', '1e2', 'ten']) {
    expect(readCount(text)).toBeUndefined()
  }
})
