// Parts of Monaco that have no public types. Check them when upgrading Monaco.

declare module 'monaco-editor/editor/standalone/browser/standaloneServices' {
  export const StandaloneServices: { initialize(overrides: Record<string, unknown>): void }
}

declare module 'monaco-editor/editor/common/core/ranges/lineRange' {
  export class LineRange {
    constructor(startLineNumber: number, endLineNumberExclusive: number)
    readonly startLineNumber: number
    readonly endLineNumberExclusive: number
  }
}

declare module 'monaco-editor/editor/common/diff/rangeMapping' {
  import type { IRange } from 'monaco-editor/editor'
  import type { LineRange } from 'monaco-editor/editor/common/core/ranges/lineRange'
  export class RangeMapping {
    constructor(originalRange: IRange, modifiedRange: IRange)
    readonly originalRange: IRange
    readonly modifiedRange: IRange
  }
  export class DetailedLineRangeMapping {
    constructor(original: LineRange, modified: LineRange, innerChanges: RangeMapping[] | undefined)
    readonly original: LineRange
    readonly modified: LineRange
    readonly innerChanges: RangeMapping[] | undefined
  }
}

declare module 'monaco-editor/editor/common/diff/defaultLinesDiffComputer/defaultLinesDiffComputer' {
  import type { DetailedLineRangeMapping } from 'monaco-editor/editor/common/diff/rangeMapping'
  export class DefaultLinesDiffComputer {
    computeDiff(
      originalLines: string[],
      modifiedLines: string[],
      options: {
        ignoreTrimWhitespace: boolean
        maxComputationTimeMs: number
        computeMoves: boolean
      },
    ): { changes: DetailedLineRangeMapping[]; hitTimeout: boolean }
  }
}
