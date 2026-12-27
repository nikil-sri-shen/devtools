import { CopyButton } from '../../shared/CopyButton'
import { downloadText } from '../../shared/files'
import { useToolState } from '../../shared/toolState'
import { formatUuid, generateUuids, MAX_COUNT, readCount } from './logic'

export default function UuidPage() {
  const [countText, setCountText] = useToolState('uuid:count', '1')
  const [uuids, setUuids] = useToolState<string[]>('uuid:uuids', [])
  const [uppercase, setUppercase] = useToolState('uuid:uppercase', false)
  const [hyphens, setHyphens] = useToolState('uuid:hyphens', true)

  const count = readCount(countText)
  const error = count === undefined ? `Enter a whole number from 1 to ${MAX_COUNT}.` : undefined
  const output = uuids.map((uuid) => formatUuid(uuid, { uppercase, hyphens })).join('\n')

  return (
    <>
      <form
        className="toolbar"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (count !== undefined) setUuids(generateUuids(count))
        }}
      >
        <label>
          How many{' '}
          <input
            type="number"
            min={1}
            max={MAX_COUNT}
            className={error && 'invalid'}
            aria-invalid={error !== undefined}
            title={error}
            value={countText}
            onChange={(event) => setCountText(event.target.value)}
          />
        </label>
        <button className="primary" type="submit" disabled={count === undefined} title={error}>
          Generate
        </button>
        <label>
          <input
            type="checkbox"
            checked={uppercase}
            onChange={(event) => setUppercase(event.target.checked)}
          />{' '}
          Uppercase
        </label>
        <label>
          <input
            type="checkbox"
            checked={hyphens}
            onChange={(event) => setHyphens(event.target.checked)}
          />{' '}
          Hyphens
        </label>
        <button type="button" onClick={() => setUuids([])}>
          Clear
        </button>
      </form>

      <section aria-label="Output">
        <div className="pane-header">
          <h2>UUIDs (v4)</h2>
          <CopyButton label="Copy all" text={output} />
          <button
            type="button"
            disabled={!output}
            onClick={() => downloadText('uuids.txt', `${output}\n`)}
          >
            Download
          </button>
        </div>
        <textarea
          className="output"
          aria-label="Generated UUIDs"
          rows={16}
          readOnly
          value={output}
        />
      </section>
    </>
  )
}
