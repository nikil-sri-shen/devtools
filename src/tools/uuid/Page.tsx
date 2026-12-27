import { ActionButton, DownloadButton } from '../../shared/ActionButton'
import { CopyButton } from '../../shared/CopyButton'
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
    <div className="fill">
      <section aria-label="Output" className="panel">
        <form
          className="panel-bar"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (count !== undefined) setUuids(generateUuids(count))
          }}
        >
          <button type="submit" className="primary" disabled={count === undefined} title={error}>
            Generate
          </button>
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
          <div className="file-actions">
            <DownloadButton name="uuids.txt" text={output && `${output}\n`} />
            <CopyButton className="quiet" label="Copy all" text={output} />
            <ActionButton icon="clear" disabled={!output} onClick={() => setUuids([])}>
              Clear
            </ActionButton>
          </div>
        </form>
        <textarea
          aria-label="Generated UUIDs"
          placeholder="Random UUIDs (v4) appear here"
          readOnly
          value={output}
        />
      </section>
    </div>
  )
}
