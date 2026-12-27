import { Emitter, Range, type editor } from 'monaco-editor/editor'
import { LineRange } from 'monaco-editor/editor/common/core/ranges/lineRange'
import {
  DetailedLineRangeMapping,
  RangeMapping,
} from 'monaco-editor/editor/common/diff/rangeMapping'
import type { Diff, DiffOptions } from './diff'
import type { DiffRequest } from './diff.worker'
import DiffWorker from './diff.worker?worker'

// Monaco can only ignore whitespace at the ends of a line, and cannot ignore case. This replaces
// how it finds differences, while Monaco still draws them.

export type DiffResult = ({ ok: true } & Diff) | { ok: false }

type Source = {
  options: DiffOptions
  /** Called with undefined when a comparison starts. */
  onResult: (result: DiffResult | undefined) => void
}

/** Keyed by the model on the right side. */
const sources = new WeakMap<editor.ITextModel, Source>()
const changed = new Emitter<void>()

export function setDiffSource(rightModel: editor.ITextModel, source: Source): void {
  sources.set(rightModel, source)
  changed.fire()
}

let worker: Worker | undefined
let cancelRunning: (() => void) | undefined

/** Gives undefined when a newer comparison replaces this one. */
function runWorker(request: DiffRequest): Promise<DiffResult | undefined> {
  cancelRunning?.()
  const current = (worker ??= new DiffWorker())
  return new Promise((resolve) => {
    const finish = (result: DiffResult | undefined, reusable: boolean) => {
      cancelRunning = undefined
      if (!reusable) {
        current.terminate()
        worker = undefined
      }
      resolve(result)
    }
    cancelRunning = () => finish(undefined, false)
    current.onmessage = ({ data }: MessageEvent<Diff>) => finish({ ok: true, ...data }, true)
    current.onerror = (event) => {
      // The browser would log the message, which could contain tool input.
      event.preventDefault()
      finish({ ok: false }, false)
    }
    current.postMessage(request)
  })
}

async function computeDiff(left: editor.ITextModel, right: editor.ITextModel) {
  const source = sources.get(right)
  if (!source) return undefined

  source.onResult(undefined)
  const versions = [left.getVersionId(), right.getVersionId()]
  const result = await runWorker({
    left: left.getLinesContent(),
    right: right.getLinesContent(),
    options: source.options,
  })
  if (!result || left.isDisposed() || right.isDisposed()) return undefined

  // If the text changed meanwhile, a new comparison follows and reports instead.
  if (left.getVersionId() === versions[0] && right.getVersionId() === versions[1]) {
    source.onResult(result)
  }
  if (!result.ok) return undefined
  return {
    changes: result.differences.map(
      (difference) =>
        new DetailedLineRangeMapping(
          new LineRange(difference.left.start, difference.left.end),
          new LineRange(difference.right.start, difference.right.end),
          difference.inner.map(
            (inner) => new RangeMapping(Range.lift(inner.left), Range.lift(inner.right)),
          ),
        ),
    ),
    identical: result.differences.length === 0,
    quitEarly: result.timedOut,
    moves: [],
  }
}

/** Monaco's name for the service that makes diff providers is the key. */
export const diffServiceOverride = {
  diffProviderFactoryService: {
    createDiffProvider: () => ({ onDidChange: changed.event, computeDiff }),
  },
}
