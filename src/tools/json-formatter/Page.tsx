import { useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { Editor } from '../../shared/Editor'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { OpenInMenu } from '../../shared/OpenInMenu'
import { downloadText } from '../../shared/files'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { indents, readPreferences, savePreferences, type Indent } from '../../shared/preferences'
import { useToolState } from '../../shared/toolState'
import { formatJson, type FormatOptions, type FormatResult } from './logic'

type Run = { input: string; options: FormatOptions; result: FormatResult }

const SAMPLE =
  '{"id":12345678901234567890,"name":"Alice","active":true,"tags":["admin","beta"],"address":{"city":"CyberSpaces","pin":"0123456"}}'

const indentLabels: Record<Indent, string> = { 2: '2 spaces', 4: '4 spaces', tab: 'Tab' }

export default function JsonFormatterPage() {
  const [input, setInput] = useToolState('json-formatter:input', '')
  const [run, setRun] = useToolState<Run | null>('json-formatter:run', null)
  const [sortKeys, setSortKeys] = useToolState('json-formatter:sort-keys', false)
  const [indent, setIndent] = useState(() => readPreferences().indent)
  const [fileError, setFileError] = useState('')

  const result = run?.result
  const output = result?.ok ? result.output : ''
  const inputChanged = run !== null && run.input !== input
  const optionsChanged =
    run !== null &&
    (run.options.sortKeys !== sortKeys ||
      (run.options.indent !== 'none' && run.options.indent !== indent))

  const marker = useMemo(
    () => (result && !result.ok && !inputChanged ? result : undefined),
    [result, inputChanged],
  )

  function start(options: FormatOptions) {
    setFileError('')
    setRun({ input, options, result: formatJson(input, options) })
  }

  function replaceInput(text: string) {
    setFileError('')
    setInput(text)
  }

  function clear() {
    replaceInput('')
    setRun(null)
  }

  return (
    <>
      <div className="toolbar">
        <button type="button" onClick={() => start({ indent, sortKeys })}>
          Format
        </button>
        <button type="button" onClick={() => start({ indent: 'none', sortKeys })}>
          Minify
        </button>
        <label>
          Indent{' '}
          <select
            value={indent}
            onChange={(event) => {
              const next = indents.find((value) => String(value) === event.target.value)
              if (next === undefined) return
              setIndent(next)
              savePreferences({ indent: next })
            }}
          >
            {indents.map((value) => (
              <option key={value} value={value}>
                {indentLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={sortKeys}
            onChange={(event) => setSortKeys(event.target.checked)}
          />{' '}
          Sort keys
        </label>
        <OpenFileButton
          accept=".json,.txt,application/json,text/*"
          onOpen={replaceInput}
          onError={setFileError}
        />
        <button type="button" onClick={() => replaceInput(SAMPLE)}>
          Load sample
        </button>
        <button type="button" onClick={clear}>
          Clear
        </button>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {result && !result.ok && (
        <ErrorMessage>
          Line {result.line}, column {result.column}: {result.message}
        </ErrorMessage>
      )}
      {result?.ok && result.duplicate && (
        <ErrorMessage kind="warning">
          Key &quot;{result.duplicate.key}&quot; is repeated on line {result.duplicate.line}. All
          entries were kept, but most programs use only the last one.
        </ErrorMessage>
      )}

      <div className="panes">
        <section aria-label="Input">
          <div className="pane-header">
            <h2>Input</h2>
          </div>
          <Editor
            label="JSON input"
            language="json"
            value={input}
            onChange={setInput}
            marker={marker}
          />
        </section>
        <section aria-label="Output">
          <div className="pane-header">
            <h2>Output</h2>
            <CopyButton text={output} />
            <OpenInMenu text={output} />
            <button
              type="button"
              disabled={!output}
              onClick={() => downloadText('formatted.json', output, 'application/json')}
            >
              Download
            </button>
            {(inputChanged || optionsChanged) && (
              <span role="status">Input or options changed since the last run</span>
            )}
          </div>
          <Editor label="JSON output" language="json" value={output} readOnly />
        </section>
      </div>
    </>
  )
}
