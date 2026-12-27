import { expect, test } from 'vitest'
import { hasLongLine, LONG_LINE } from './longLine'

const full = 'x'.repeat(LONG_LINE)

test('finds a line that is too long, wherever it is', () => {
  for (const text of ['', 'short', full, `${full}\n${full}\n${full}`, '\n'.repeat(30_000)]) {
    expect(hasLongLine(text)).toBe(false)
  }
  for (const text of [
    `${full}x`,
    `a\n${full}x\nb`,
    `${full}\n${full}x`,
    `${'a\n'.repeat(9000)}${full}x`,
  ]) {
    expect(hasLongLine(text)).toBe(true)
  }
})
