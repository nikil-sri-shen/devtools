import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { ActionButton } from './ActionButton'
import { nearestDifference, type DiffOptions } from './diff'
import { setDiffSource, type DiffResult } from './diffProvider'
import { ErrorMessage } from './ErrorMessage'
import { matchBrackets } from './longLine'
import { editorOptions, keepLongLinesCut, monaco, onEdit, setModelText } from './monaco'

type Props = {
  left: string
  right: string
  leftLabel: string
  rightLabel: string
  options: DiffOptions
  language?: string
  /** Shown before the buttons. */
  header?: ReactNode
} & (
  | { readOnly: true; onLeftChange?: undefined; onRightChange?: undefined }
  | {
      readOnly?: false
      onLeftChange: (text: string) => void
      onRightChange: (text: string) => void
    }
)

/** Two texts with their differences, and buttons to move between the differences. */
export function DiffEditor({
  left,
  right,
  leftLabel,
  rightLabel,
  onLeftChange,
  onRightChange,
  options: { ignoreWhitespace, ignoreCase, ignoreTrailingComma = false },
  language = 'plaintext',
  header,
  readOnly = false,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const editorRef = useRef<monaco.editor.IStandaloneDiffEditor>(null)
  const [result, setResult] = useState<DiffResult>()
  const [current, setCurrent] = useState<number | null>(null)

  const showResult = useCallback((next: DiffResult | undefined) => {
    setResult(next)
    setCurrent(null)
  }, [])
  const handleLeftChange = useEffectEvent((text: string) => {
    showResult(undefined)
    if (text !== left) onLeftChange?.(text)
  })
  const handleRightChange = useEffectEvent((text: string) => {
    showResult(undefined)
    if (text !== right) onRightChange?.(text)
  })

  useEffect(() => {
    if (!container.current) return
    const original = monaco.editor.createModel('', language)
    const modified = monaco.editor.createModel('', language)
    const editor = monaco.editor.createDiffEditor(container.current, {
      ...editorOptions,
      readOnly,
      originalEditable: !readOnly,
      originalAriaLabel: leftLabel,
      modifiedAriaLabel: rightLabel,
      // The one-column view cannot edit the left side.
      useInlineViewWhenSpaceIsLimited: false,
      // The headers above each side stay lined up.
      enableSplitViewResizing: false,
      renderGutterMenu: false,
    })
    keepLongLinesCut(editor.getOriginalEditor())
    keepLongLinesCut(editor.getModifiedEditor())
    // Monaco never disposes a view model that it creates itself, and would keep comparing.
    const viewModel = editor.createViewModel({ original, modified })
    editor.setModel(viewModel)
    onEdit(original, (text) => handleLeftChange(text))
    onEdit(modified, (text) => handleRightChange(text))
    editorRef.current = editor
    return () => {
      editorRef.current = null
      editor.dispose()
      viewModel.dispose()
      original.dispose()
      modified.dispose()
    }
  }, [leftLabel, rightLabel, language, readOnly])

  useEffect(() => {
    const model = editorRef.current?.getModel()
    if (!model) return
    setDiffSource(model.modified, {
      options: { ignoreWhitespace, ignoreCase, ignoreTrailingComma },
      onResult: showResult,
    })
  }, [
    ignoreWhitespace,
    ignoreCase,
    ignoreTrailingComma,
    showResult,
    leftLabel,
    rightLabel,
    language,
    readOnly,
  ])

  useEffect(() => {
    const model = editorRef.current?.getModel()
    if (model) setModelText(model.original, left, !readOnly)
  }, [left, leftLabel, rightLabel, language, readOnly])

  useEffect(() => {
    const editor = editorRef.current
    const model = editor?.getModel()
    if (!editor || !model) return
    // "Next difference" starts from the cursor, so start new text at the top.
    if (setModelText(model.modified, right, !readOnly))
      editor.setPosition({ lineNumber: 1, column: 1 })
  }, [right, leftLabel, rightLabel, language, readOnly])

  useEffect(() => {
    editorRef.current?.updateOptions({ matchBrackets: matchBrackets(left, right) })
  }, [left, right, leftLabel, rightLabel, language, readOnly])

  const differences = result?.ok ? result.differences : []

  function goTo(direction: 'next' | 'previous') {
    const editor = editorRef.current
    if (!editor || differences.length === 0) return
    const original = editor.getOriginalEditor()
    const modified = editor.getModifiedEditor()
    const count = differences.length
    const index =
      current === null
        ? nearestDifference(differences, modified.getPosition()?.lineNumber ?? 1, direction)
        : (current + (direction === 'next' ? 1 : -1) + count) % count
    const difference = differences[index]
    if (!difference) return

    // Monaco moves a line number that is past the end to the last line.
    original.setPosition({ lineNumber: difference.left.start, column: 1 })
    modified.setPosition({ lineNumber: difference.right.start, column: 1 })
    // The other side scrolls along. A side without lines here has nothing to show.
    const [side, span] =
      difference.right.start === difference.right.end
        ? [original, difference.left]
        : [modified, difference.right]
    side.revealLinesInCenter(span.start, span.end - 1)
    setCurrent(index)
  }

  function status(): string {
    if (left === '' && right === '') return ''
    if (!result) return 'Comparing...'
    if (!result.ok) return ''
    if (differences.length === 0) {
      const sameLineEndings = left.includes('\r\n') === right.includes('\r\n')
      return sameLineEndings || ignoreWhitespace
        ? 'No differences'
        : 'No differences, except the line endings (CRLF and LF)'
    }
    if (current !== null) return `Difference ${current + 1} of ${differences.length}`
    return differences.length === 1 ? '1 difference' : `${differences.length} differences`
  }

  return (
    <>
      <div className="panel-bar diff-bar">
        {header}
        <ActionButton icon="up" disabled={!differences.length} onClick={() => goTo('previous')}>
          Previous difference
        </ActionButton>
        <ActionButton icon="down" disabled={!differences.length} onClick={() => goTo('next')}>
          Next difference
        </ActionButton>
        <span role="status">{status()}</span>
      </div>
      {result?.ok === false && <ErrorMessage>Could not compare these texts.</ErrorMessage>}
      {result?.ok && result.timedOut && (
        <ErrorMessage kind="warning">
          These texts take too long to compare fully. Some equal text may be marked as different.
        </ErrorMessage>
      )}
      <div ref={container} className="editor" />
    </>
  )
}
