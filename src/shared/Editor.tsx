import { useEffect, useEffectEvent, useRef } from 'react'
import { editorOptions, monaco, setModelText } from './monaco'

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
    if (model) setModelText(model, value)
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
