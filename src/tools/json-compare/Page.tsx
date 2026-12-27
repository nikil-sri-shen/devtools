import { useMemo, useRef, useState } from 'react'
import { ActionButton, DownloadButton } from '../../shared/ActionButton'
import { openTextFile } from '../../shared/files'
import { FileDrop } from '../../shared/FileDrop'
import { Split } from '../../shared/Split'
import { JsonStatusBar } from '../../shared/JsonStatusBar'
import { CopyButton } from '../../shared/CopyButton'
import { DiffEditor } from '../../shared/DiffEditor'
import { Editor, type EditorHandle } from '../../shared/Editor'
import { ErrorMessage } from '../../shared/ErrorMessage'
import { OpenFileButton } from '../../shared/OpenFileButton'
import { readPreferences, savePreferences } from '../../shared/preferences'
import { useToolState } from '../../shared/toolState'
import { createJsonCheck, fixFirst, useJsonError } from '../../shared/useJsonError'
import { parseFieldNames, type Side } from './logic'
import { useComparison } from './useComparison'

const checkLeft = createJsonCheck()
const checkRight = createJsonCheck()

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
  const editors = { Left: useRef<EditorHandle>(null), Right: useRef<EditorHandle>(null) }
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
  const runErrors = result && !result.ok ? result.errors : []
  const typingErrors = {
    Left: useJsonError(checkLeft, left),
    Right: useJsonError(checkRight, right),
  }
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

  /** The run has an error when Compare was faster than the check. */
  function errorOf(name: Side, text: string, ran: string | undefined) {
    const runError = ran === text ? runErrors.find(({ side }) => side === name) : undefined
    return typingErrors[name] ?? runError
  }

  const leftError = errorOf('Left', left, finished?.request.left)
  const rightError = errorOf('Right', right, finished?.request.right)
  const sides = [
    { name: 'Left' as const, text: left, setText: setLeft, error: leftError },
    { name: 'Right' as const, text: right, setText: setRight, error: rightError },
  ]
  const wrongSide = leftError ? 'left' : 'right'
  const firstError = leftError ?? rightError

  const [leftPanel, rightPanel] = sides.map(({ name, text, setText, error }) => {
    const replace = (next: string) => {
      setFileError('')
      setText(next)
    }
    return (
      <FileDrop
        key={name}
        label={name}
        onFile={(file) => void openTextFile(file, replace, setFileError)}
      >
        <div className="panel-bar">
          <h2>{name}</h2>
          <div className="file-actions">
            <OpenFileButton
              accept=".json,.txt,application/json,text/*"
              className="quiet"
              onOpen={replace}
              onError={setFileError}
            />
            <DownloadButton
              name={`${name.toLowerCase()}.json`}
              text={text}
              type="application/json"
            />
            <CopyButton className="quiet" text={text} />
          </div>
        </div>
        <Editor
          ref={editors[name]}
          label={`${name} JSON`}
          language="json"
          placeholder="Paste JSON or drop a file here"
          value={text}
          onChange={setText}
          marker={error}
        />
        <JsonStatusBar
          text={text}
          error={error ?? typingErrors[name]}
          onGoToError={({ line, column }) => editors[name].current?.goTo(line, column)}
        />
      </FileDrop>
    )
  })

  const header = (
    <>
      <h2>Differences</h2>
      <span aria-live="polite" className="note">
        {running ? 'Reading the JSON...' : inputChanged && 'Input changed since the last run'}
      </span>
    </>
  )

  return (
    <div className={run ? 'fill multi json-compare compared' : 'fill multi json-compare'}>
      <div className="toolbar">
        <button
          type="button"
          className="primary"
          disabled={!!firstError}
          title={firstError && `${fixFirst(firstError)} (${wrongSide} side)`}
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
        <div className="file-actions">
          <ActionButton icon="swap" onClick={swap}>
            Swap sides
          </ActionButton>
          <ActionButton icon="file" onClick={() => replaceBoth(SAMPLE_LEFT, SAMPLE_RIGHT)}>
            Sample
          </ActionButton>
          <ActionButton icon="clear" onClick={clear}>
            Clear
          </ActionButton>
        </div>
      </div>

      {fileError && <ErrorMessage>{fileError}</ErrorMessage>}
      {finished?.result.ok === false && <ErrorMessage>Could not compare these texts.</ErrorMessage>}
      {result?.ok &&
        result.duplicates.map(({ side, key, line }) => (
          <ErrorMessage key={side} kind="warning">
            {side} side: key &quot;{key}&quot; is repeated on line {line}. All entries are compared,
            but most programs use only the last one.
          </ErrorMessage>
        ))}

      <Split tool="json-compare" left={leftPanel} right={rightPanel} />

      {run && (
        <section aria-label="Differences" className="panel">
          {result?.ok ? (
            <DiffEditor
              left={result.left}
              right={result.right}
              leftLabel="Left JSON, normalised"
              rightLabel="Right JSON, normalised"
              options={diffOptions}
              language="json"
              header={header}
              readOnly
            />
          ) : (
            <div className="panel-bar">{header}</div>
          )}
        </section>
      )}
    </div>
  )
}
