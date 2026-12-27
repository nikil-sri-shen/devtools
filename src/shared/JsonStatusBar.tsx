import { useMemo } from 'react'
import { useDebounced } from './useDebounced'
import type { JsonError } from './json'
import { measure } from './measure'

type Props = {
  text: string
  /** Null when the text is valid, and undefined when it is not checked yet. */
  error: JsonError | null | undefined
  onGoToError: (error: JsonError) => void
}

export function JsonStatusBar({ text, error, onGoToError }: Props) {
  const settled = useDebounced(text)
  const size = useMemo(() => measure(settled), [settled])
  const empty = settled.trim() === ''

  return (
    <div className="status-bar">
      <span role="status">
        {error && (
          <button
            type="button"
            className="status-error"
            title={`${error.message}. Click to go there.`}
            onClick={() => onGoToError(error)}
          >
            Error on line {error.line}
          </button>
        )}
        {error === null && !empty && <span className="status-valid">Valid JSON</span>}
      </span>
      {!empty && <span>{size}</span>}
    </div>
  )
}
