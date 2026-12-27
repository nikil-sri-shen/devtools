import { useMemo, useState } from 'react'
import { CopyButton } from '../../shared/CopyButton'
import { DiffEditor } from '../../shared/DiffEditor'
import { Editor } from '../../shared/Editor'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { downloadText } from '../../shared/files'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { readPreferences, savePreferences } from '../../shared/preferences'
import { useToolState } from '../../shared/toolState'
import { parseFieldNames, type Side } from './logic'
import { useComparison } from './useComparison'

const SAMPLE_LEFT = `{
  "requestId": "a-101",
  "user": { "id": 12345678901234567890, "name": "Alice" },
  "roles": ["admin", "editor"],
  "active": true
}
`
const SAMPLE_RIGHT = `{"active": false, "roles": ["editor", "admin"],
"user": {"name": "Alice", "id": 12345678901234567890, "city": "Pune"}, "requestId": "b-202"}
`

const diffOptions = { ignoreWhitespace: false, ignoreCase: false, ignoreTrailingComma: true }

export default function JsonComparePage() {
  const [left, setLeft] = useToolState('json-compare:left', '')
  const [right, setRight] = useToolState('json-compare:right', '')
  /** The texts that were last compared. Options apply to them at once. */
  const [run, setRun] = useToolState<{ left: string; right: string } | null>(
    'json-compare:run',
    null,
  )
  const [options, setOptions] = useState(() => {
    const { ignoreArrayOrder, ignoredFields } = readPreferences()
    return { ignoreArrayOrder, ignoredFields }
  })
  const [fileError, setFileError] = useState('')

  const request = useMemo(
    () =>
      run && {
        ...run,
        options: {
          ignoreArrayOrder: options.ignoreArrayOrder,
          ignoredFields: parseFieldNames(options.ignoredFields),
        },
      },
    [run, options],
  )
  const { finished, running } = useComparison(request)
  const result = finished?.result.ok ? finished.result.data : undefined
  const errors = result && !result.ok ? result.errors : []
  const inputChanged = run !== null && (run.left !== left || run.right !== right)

  function changeOptions(changes: Partial<typeof options>) {
    setOptions({ ...options, ...changes })
    savePreferences(changes)
  }

  function replaceBoth(nextLeft: string, nextRight: string) {
    setFileError('')
    setLeft(nextLeft)
    setRight(nextRight)
  }

  function swap() {
    replaceBoth(right, left)
    if (run) setRun({ left: run.right, right: run.left })
  }

  function clear() {
    replaceBoth('', '')
    setRun(null)
  }

  const sides: { name: Side; text: string; setText: (text: string) => void; ran?: string }[] = [
    { name: 'Left', text: left, setText: setLeft, ran: finished?.request.left },
    { name: 'Right', text: right, setText: setRight, ran: finished?.request.right },
  ]

  return (
    <div className="json-compare">
      <div className="toolbar">
        <button
          type="button"
          onClick={() => {
            setFileError('')
            setRun({ left, right })
          }}
        >
          Compare
        </button>
        <label>
          <input
            type="checkbox"
            checked={options.ignoreArrayOrder}
            onChange={(event) => changeOptions({ ignoreArrayOrder: event.target.checked })}
          />{' '}
          Ignore array order
        </label>
        <label>
          Ignore fields{' '}
          <input
            type="text"
            placeholder="timestamp, requestId"
            autoComplete="off"
            spellCheck={false}
            value={options.ignoredFields}
            onChange={(event) => changeOptions({ ignoredFields: event.target.value })}
          />
        </label>
        <button type="button" onClick={swap}>
          Swap sides
        </button>
        <button type="button" onClick={() => replaceBoth(SAMPLE_LEFT, SAMPLE_RIGHT)}>
          Load sample
        </button>
        <button type="button" onClick={clear}>
          Clear
        </button>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {finished?.result.ok === false && <ErrorMessage>Could not compare these texts.</ErrorMessage>}
      {errors.map(({ side, line, column, message }) => (
        <ErrorMessage key={side}>
          {side} side, line {line}, column {column}: {message}
        </ErrorMessage>
      ))}
      {result?.ok &&
        result.duplicates.map(({ side, key, line }) => (
          <ErrorMessage key={side} kind="warning">
            {side} side: key &quot;{key}&quot; is repeated on line {line}. All entries are compared,
            but most programs use only the last one.
          </ErrorMessage>
        ))}

      <div className="panes">
        {sides.map(({ name, text, setText, ran }) => (
          <section key={name} aria-label={name}>
            <div className="pane-header">
              <h2>{name}</h2>
              <OpenFileButton
                accept=".json,.txt,application/json,text/*"
                onOpen={(opened) => {
                  setFileError('')
                  setText(opened)
                }}
                onError={setFileError}
              />
              <CopyButton text={text} />
              <button
                type="button"
                disabled={!text}
                onClick={() => downloadText(`${name.toLowerCase()}.json`, text, 'application/json')}
              >
                Download
              </button>
            </div>
            <Editor
              label={`${name} JSON`}
              language="json"
              value={text}
              onChange={setText}
              marker={ran === text ? errors.find(({ side }) => side === name) : undefined}
            />
          </section>
        ))}
      </div>

      {run && (
        <section aria-label="Differences">
          <div className="pane-header">
            <h2>Differences</h2>
            {running && <span role="status">Reading the JSON...</span>}
            {inputChanged && <span role="status">Input changed since the last run</span>}
          </div>
          {result?.ok && (
            <DiffEditor
              left={result.left}
              right={result.right}
              leftLabel="Left JSON, normalised"
              rightLabel="Right JSON, normalised"
              options={diffOptions}
              language="json"
              readOnly
            />
          )}
        </section>
      )}
    </div>
  )
}
