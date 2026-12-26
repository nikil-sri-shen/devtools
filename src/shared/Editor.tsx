import { useEffect, useEffectEvent, useRef } from 'react'
import { monaco } from './monaco'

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
      model,
      readOnly,
      ariaLabel: label,
      automaticLayout: true,
      // Tab moves to the next control, so keyboard users are not trapped.
      tabFocusMode: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      stickyScroll: { enabled: false },
      // Input must not turn into something that opens a website.
      links: false,
      quickSuggestions: false,
      wordBasedSuggestions: 'off',
      unusualLineTerminators: 'off',
    })
    editor.onDidChangeModelContent(() => handleChange(model.getValue()))
    editorRef.current = editor
    return () => {
      editorRef.current = null
      editor.dispose()
      model.dispose()
    }
  }, [label, language, readOnly])

  useEffect(() => {
    const model = editorRef.current?.getModel()
    if (!model || model.getValue() === value) return
    if (model.getValueLength() === 0) {
      model.setValue(value)
    } else {
      // Unlike setValue, this can be undone.
      model.pushStackElement()
      model.pushEditOperations([], [{ range: model.getFullModelRange(), text: value }], () => null)
      model.pushStackElement()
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
    const { message, line, column } = marker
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
    editor.revealPositionInCenterIfOutsideViewport({ lineNumber: line, column })
  }, [marker, label, language, readOnly])

  return <div ref={container} className="editor" />
}
