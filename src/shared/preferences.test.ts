import { afterEach, expect, test, vi } from 'vitest'
import { PREFERENCES_KEY, readPreferences, savePreferences } from './preferences'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('saves and reads preferences', () => {
  savePreferences({ indent: 'tab' })
  expect(readPreferences()).toEqual({ indent: 'tab' })
})

test.each(['', 'not json', 'null', '7', '{"indent":3}', '{"indent":"2"}'])(
  'uses defaults for the saved value %j',
  (saved) => {
    localStorage.setItem(PREFERENCES_KEY, saved)
    expect(readPreferences()).toEqual({ indent: 2 })
  },
)

test('works when storage is blocked', () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  expect(() => savePreferences({ indent: 4 })).not.toThrow()
  expect(readPreferences()).toEqual({ indent: 2 })
})
