import { afterEach, expect, test, vi } from 'vitest'
import { PREFERENCES_KEY, readPreferences, savePreferences } from './preferences'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

const defaults = {
  indent: 2,
  ignoreWhitespace: false,
  ignoreCase: false,
  ignoreArrayOrder: false,
  ignoredFields: '',
  theme: 'system',
  sidebarCollapsed: false,
  qr: {
    dots: 'square',
    corners: 'square',
    foreground: '#000000',
    background: '#ffffff',
    transparent: false,
    margin: 4,
    level: 'M',
    size: 1024,
  },
}

test('saves and reads preferences', () => {
  savePreferences({ indent: 'tab' })
  savePreferences({ ignoreCase: true, theme: 'dark' })
  expect(readPreferences()).toEqual({ ...defaults, indent: 'tab', ignoreCase: true, theme: 'dark' })
})

test.each([
  '',
  'not json',
  'null',
  '7',
  '{"indent":3}',
  '{"indent":"2"}',
  '{"ignoreCase":"true"}',
  '{"ignoredFields":7}',
  '{"theme":"blue"}',
  '{"qr":7}',
  '{"qr":{"dots":"star","foreground":"red\\"/><script>","margin":-1,"level":"X","size":9}}',
])('uses defaults for the saved value %j', (saved) => {
  localStorage.setItem(PREFERENCES_KEY, saved)
  expect(readPreferences()).toEqual(defaults)
})

test('works when storage is blocked', () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  expect(() => savePreferences({ indent: 4 })).not.toThrow()
  expect(readPreferences()).toEqual(defaults)
})
