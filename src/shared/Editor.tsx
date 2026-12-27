import { useEffect, useEffectEvent, useRef } from 'react'
import { hasLongLine, matchBrackets } from './longLine'
import { editorOptions, keepLongLinesCut, monaco, setModelText } from './monaco'

export type EditorMarker = { message: string; line: number; column: number }

type Props = {
  label: string
  value: string
  language?: string
  marker?: EditorMarker
} & ({ readOnly: true; onChange?: undefined } | { readOnly?: false; onChange: (v: string) => void })

export function Editor({
  label,
  value,
  language = 'plaintext',
  marker,
  readOnly = false,
  onChange,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor>(null)
  const handleChange = useEffectEvent((text: string) => {
    if (text !== value) onChange?.(text)
  })

  useEffect(() => {
    if (!container.current) return
    const model = monaco.editor.createModel('', language)
    const editor = monaco.editor.create(container.current, {
      ...editorOptions,
      model,
      readOnly,
      ariaLabel: label,
    })
    keepLongLinesCut(editor)
    editor.onDidChangeModelContent(() => handleChange(model.getValue()))
    editorRef.current = editor
    return () => {
      editorRef.current = null
      editor.dispose()
      model.dispose()
    }
  }, [label, language, readOnly])

  useEffect(() => {
    const editor = editorRef.current
    const model = editor?.getModel()
    if (!editor || !model) return
    // Monaco draws only the start of a very long line, such as minified JSON, unless it is wrapped.
    // Other text is not wrapped, because that is slow when there are many lines.
    // For the same reason, wrapping is never on while text with many lines is in the editor.
    const wrap = hasLongLine(value)
    editor.updateOptions({ matchBrackets: matchBrackets(value) })
    if (!wrap) editor.updateOptions({ wordWrap: 'off' })
    const replaced = setModelText(model, value, !readOnly)
    if (wrap) editor.updateOptions({ wordWrap: 'on' })
    if (replaced) {
      // Otherwise the cursor and the view can end up anywhere in the new text.
      editor.setPosition({ lineNumber: 1, column: 1 })
      editor.setScrollPosition({ scrollTop: 0, scrollLeft: 0 })
    }
  }, [value, label, language, readOnly])

  useEffect(() => {
    const editor = editorRef.current
    const model = editor?.getModel()
    if (!editor || !model) return
    if (!marker) {
      monaco.editor.setModelMarkers(model, 'tool', [])
      return
    }
    const { message } = marker
    let { line, column } = marker
    if (column >= model.getLineMaxColumn(line)) {
      // There is nothing to underline here, so underline the last character before it.
      while (line > 1 && model.getLineLastNonWhitespaceColumn(line) === 0) line--
      column = Math.max(1, model.getLineLastNonWhitespaceColumn(line) - 1)
    }
    monaco.editor.setModelMarkers(model, 'tool', [
      {
        message,
        severity: monaco.MarkerSeverity.Error,
        startLineNumber: line,
        startColumn: column,
        endLineNumber: line,
        endColumn: column + 1,
      },
    ])
    // Never moves the view while someone types. The scrollbar shows where the error is.
    if (!editor.hasTextFocus()) {
      editor.revealPositionInCenterIfOutsideViewport({ lineNumber: line, column })
    }
  }, [marker, label, language, readOnly])

  return <div ref={container} className="editor" />
}
