import { ActionButton } from '../../shared/ActionButton'
import { CopyButton } from '../../shared/CopyButton'
import { useToolState } from '../../shared/toolState'
import { formatTime, parseTimestamp, units, type Unit } from './logic'

const SAMPLE = '2026-01-01T05:30:00+05:30'

const unitLabels: Record<Unit, string> = {
  auto: 'Detect',
  seconds: 'Seconds',
  milliseconds: 'Milliseconds',
}

export default function TimestampPage() {
  const [input, setInput] = useToolState('timestamp:input', '')
  const [unit, setUnit] = useToolState<Unit>('timestamp:unit', 'auto')
  const result = input.trim() === '' ? undefined : parseTimestamp(input, unit)
  const error = result?.ok === false ? result.message : undefined

  return (
    <div className="stack">
      <section aria-label="Time" className="panel">
        <div className="panel-bar">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setInput(String(Date.now()))
              // Otherwise the milliseconds could be read as seconds.
              setUnit('auto')
            }}
          >
            Now
          </button>
          <label>
            Unit of numbers{' '}
            <select
              value={unit}
              onChange={(event) =>
                setUnit(units.find((value) => value === event.target.value) ?? 'auto')
              }
            >
              {units.map((value) => (
                <option key={value} value={value}>
                  {unitLabels[value]}
                </option>
              ))}
            </select>
          </label>
          <div className="file-actions">
            <ActionButton icon="file" onClick={() => setInput(SAMPLE)}>
              Sample
            </ActionButton>
            <ActionButton icon="clear" disabled={!input} onClick={() => setInput('')}>
              Clear
            </ActionButton>
          </div>
        </div>
        <div className="panel-body">
          <div className="field">
            <label htmlFor="timestamp-input">Unix time or ISO 8601 date</label>
            <input
              id="timestamp-input"
              type="text"
              className={error && 'invalid'}
              aria-invalid={error !== undefined}
              title={error}
              autoComplete="off"
              spellCheck={false}
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
          </div>
        </div>
      </section>

      {result?.ok && (
        <section aria-label="Result" className="panel">
          <div className="panel-bar">
            <h2>Result</h2>
            <span role="status" className="note">
              Read as {result.readAs}
            </span>
          </div>
          <Times milliseconds={result.milliseconds} />
        </section>
      )}
    </div>
  )
}

function Times({ milliseconds }: { milliseconds: number }) {
  const localZone = new Intl.DateTimeFormat().resolvedOptions().timeZone
  const rows = [
    ['IST', formatTime(milliseconds, 'Asia/Kolkata')],
    ['UTC', formatTime(milliseconds, 'UTC')],
    [`Browser local (${localZone})`, formatTime(milliseconds)],
    ['ISO 8601', new Date(milliseconds).toISOString()],
    ['Unix seconds', String(milliseconds / 1000)],
    ['Unix milliseconds', String(milliseconds)],
  ] as const

  return (
    <div className="table-scroll">
      <table>
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{value}</td>
              <td>
                <CopyButton className="quiet" text={value} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
