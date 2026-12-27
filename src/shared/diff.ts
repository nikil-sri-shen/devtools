import { DefaultLinesDiffComputer } from 'monaco-editor/editor/common/diff/defaultLinesDiffComputer/defaultLinesDiffComputer'

export type DiffOptions = {
  /** Ignores all whitespace inside a line. An added or removed blank line is still a difference. */
  ignoreWhitespace: boolean
  ignoreCase: boolean
  /** For formatted JSON, where adding a last item also adds a comma to the line before it. */
  ignoreTrailingComma?: boolean
}

/** Lines and columns start at 1. The end is not included. */
export type LineSpan = { start: number; end: number }
export type TextRange = {
  startLineNumber: number
  startColumn: number
  endLineNumber: number
  endColumn: number
}

export type Difference = {
  left: LineSpan
  right: LineSpan
  /** The exact characters that changed. */
  inner: { left: TextRange; right: TextRange }[]
}

export type Diff = {
  differences: Difference[]
  /** True when time ran out, so equal text may be reported as different. */
  timedOut: boolean
}

/** `offsets` holds the place of each kept character in the original line. */
type Line = { text: string; offsets?: number[]; length: number }

const MAX_TIME_MS = 5000

export function diffLines(left: string[], right: string[], options: DiffOptions): Diff {
  const leftLines = left.map((line) => normalise(line, options))
  const rightLines = right.map((line) => normalise(line, options))
  const { changes, hitTimeout } = new DefaultLinesDiffComputer().computeDiff(
    leftLines.map((line) => line.text),
    rightLines.map((line) => line.text),
    { ignoreTrimWhitespace: false, maxComputationTimeMs: MAX_TIME_MS, computeMoves: false },
  )
  return {
    timedOut: hitTimeout,
    differences: changes.map(({ original, modified, innerChanges }) => ({
      left: { start: original.startLineNumber, end: original.endLineNumberExclusive },
      right: { start: modified.startLineNumber, end: modified.endLineNumberExclusive },
      inner: (innerChanges ?? []).map(({ originalRange, modifiedRange }) => ({
        left: toOriginal(originalRange, leftLines),
        right: toOriginal(modifiedRange, rightLines),
      })),
    })),
  }
}

function normalise(line: string, options: DiffOptions): Line {
  const { ignoreWhitespace, ignoreCase, ignoreTrailingComma } = options
  let text = ignoreCase ? lowerCase(line) : line
  if (ignoreTrailingComma && text.endsWith(',')) text = text.slice(0, -1)
  if (!ignoreWhitespace || !/\s/.test(text)) return { text, length: line.length }

  const offsets: number[] = []
  for (const { index } of text.matchAll(/[^\s]/g)) offsets.push(index)
  text = text.replace(/\s+/g, '')
  return { text, offsets, length: line.length }
}

/** Never changes the length, so columns stay correct. */
function lowerCase(line: string): string {
  const lower = line.toLowerCase()
  if (lower.length === line.length) return lower
  return Array.from(line, (char) => {
    const lowerChar = char.toLowerCase()
    return lowerChar.length === char.length ? lowerChar : char
  }).join('')
}

/** Turns a range in the normalised text into a range in the text the user sees. */
function toOriginal(range: TextRange, lines: Line[]): TextRange {
  const { startLineNumber, endLineNumber } = range
  const startLine = lines[startLineNumber - 1]
  const endLine = lines[endLineNumber - 1]
  const startColumn = startLine?.offsets
    ? (startLine.offsets[range.startColumn - 1] ?? startLine.length) + 1
    : range.startColumn
  if (startLineNumber === endLineNumber && range.startColumn === range.endColumn) {
    return { startLineNumber, startColumn, endLineNumber, endColumn: startColumn }
  }
  const lastOffset = endLine?.offsets?.[range.endColumn - 2]
  const endColumn = lastOffset === undefined ? range.endColumn : lastOffset + 2
  return { startLineNumber, startColumn, endLineNumber, endColumn }
}

/** The index to show first when no difference is selected, based on the line of the cursor. */
export function nearestDifference(
  differences: Pick<Difference, 'right'>[],
  line: number,
  direction: 'next' | 'previous',
): number {
  if (direction === 'next') {
    const index = differences.findIndex(({ right }) => Math.max(right.end, right.start + 1) > line)
    return index === -1 ? 0 : index
  }
  const index = differences.findLastIndex(({ right }) => right.start < line)
  return index === -1 ? differences.length - 1 : index
}
