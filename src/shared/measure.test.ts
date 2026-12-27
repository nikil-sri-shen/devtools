import { expect, test } from 'vitest'
import { measure } from './measure'

test.each([
  ['1', '1 line · 1 B'],
  ['[\r\n"é"]', '2 lines · 8 B'],
  ['\n'.repeat(1500), '1,501 lines · 1.5 kB'],
])('measures %j', (text, expected) => {
  expect(measure(text)).toBe(expected)
})
