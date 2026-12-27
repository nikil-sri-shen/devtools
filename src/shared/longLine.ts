/** Monaco cuts lines that are longer than this, unless they are wrapped. */
export const LONG_LINE = 10_000

export function hasLongLine(text: string): boolean {
  let start = 0
  while (text.length - start > LONG_LINE) {
    // Looks back from the furthest allowed place, so most lines are never looked at.
    const lineBreak = text.lastIndexOf('\n', start + LONG_LINE)
    if (lineBreak < start) return true
    start = lineBreak + 1
  }
  return false
}

/** Finding the other bracket takes a second in a line of 12 MB, each time the cursor is at one. */
export function matchBrackets(...texts: string[]): 'always' | 'never' {
  return texts.some(hasLongLine) ? 'never' : 'always'
}
