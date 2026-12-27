import { useRef, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { Editor, type EditorHandle } from '../../shared/Editor'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { FileDrop } from '../../shared/FileDrop'
import { Icon } from '../../shared/Icon'
import { downloadText } from '../../shared/files'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { indents, readPreferences, savePreferences, type Indent } from '../../shared/preferences'
import { useToolState } from '../../shared/toolState'
import { createJsonCheck, fixFirst, useJsonError } from '../../shared/useJsonError'
import { formatJson, type FormatOptions, type FormatResult } from './logic'
import { StatusBar } from './StatusBar'

/** `text` is what the editor had after the run. The result is about that text only. */
type Run = { text: string; result: FormatResult }

const checkJson = createJsonCheck()

const SAMPLE =
  '{"id":12345678901234567890,"name":"Alice","active":true,"tags":["admin","beta"],"address":{"city":"CyberSpaces","pin":"0123456"}}'

const indentLabels: Record<Indent, string> = { 2: '2 spaces', 4: '4 spaces', tab: 'Tab' }

export default function JsonFormatterPage() {
  const [text, setText] = useToolState('json-formatter:text', '')
  const [run, setRun] = useToolState<Run | null>('json-formatter:run', null)
  const [sortKeys, setSortKeys] = useToolState('json-formatter:sort-keys', false)
  const [indent, setIndent] = useState(() => readPreferences().indent)
  const editor = useRef<EditorHandle>(null)
  const [fileError, setFileError] = useState('')

  const result = run?.text === text ? run.result : undefined
  const typingError = useJsonError(checkJson, text)
  // The run has an error when Format was faster than the check.
  const error = typingError ?? (result?.ok === false ? result : undefined)

  function start(options: FormatOptions) {
    const result = formatJson(text, options)
    const next = result.ok ? result.output : text
    setFileError('')
    setText(next)
    setRun({ text: next, result })
  }

  function replaceText(next: string) {
    setFileError('')
    setText(next)
  }

  return (
    <div className="fill">
      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {result?.ok && result.duplicate && (
        <ErrorMessage kind="warning">
          Key &quot;{result.duplicate.key}&quot; is repeated on line {result.duplicate.line}. All
          entries were kept, but most programs use only the last one.
        </ErrorMessage>
      )}

      <FileDrop label="JSON" onOpen={replaceText} onError={setFileError}>
        <div className="panel-bar">
          <button
            type="button"
            className="primary"
            disabled={!!error}
            title={fixFirst(error)}
            onClick={() => start({ indent, sortKeys })}
          >
            Format
          </button>
          <button
            type="button"
            disabled={!!error}
            title={fixFirst(error)}
            onClick={() => start({ indent: 'none', sortKeys })}
          >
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
          <div className="file-actions">
            <OpenFileButton
              accept=".json,.txt,application/json,text/*"
              className="quiet"
              onOpen={replaceText}
              onError={setFileError}
            />
            <button type="button" className="quiet" onClick={() => replaceText(SAMPLE)}>
              <Icon name="file" />
              Sample
            </button>
            <button
              type="button"
              className="quiet"
              disabled={!text}
              onClick={() => downloadText('formatted.json', text, 'application/json')}
            >
              <Icon name="download" />
              Download
            </button>
            <CopyButton className="quiet" text={text} />
            <button
              type="button"
              className="quiet"
              disabled={!text}
              onClick={() => replaceText('')}
            >
              <Icon name="clear" />
              Clear
            </button>
          </div>
        </div>
        <Editor
          ref={editor}
          label="JSON"
          language="json"
          placeholder="Paste JSON or drop a file here"
          value={text}
          onChange={setText}
          marker={error}
        />
        <StatusBar
          text={text}
          error={error ?? typingError}
          onGoToError={({ line, column }) => editor.current?.goTo(line, column)}
        />
      </FileDrop>
    </div>
  )
}
