import { useEffect, useState } from 'react'
import type { JsonError } from './json'
import JsonCheckWorker from './jsonCheck.worker?worker'
import { latestWorker } from './latestWorker'
import { useDebounced } from './useDebounced'

/** Create one for each editor, outside its component, because a new check stops the one before. */
export const createJsonCheck = () =>
  latestWorker<string, JsonError | null>(() => new JsonCheckWorker())

/**
 * Checks JSON while it is typed, outside the page's own thread. The last answer stays until the
 * next one is there, so that buttons and underlines do not flicker during typing. Null means that
 * the text is valid, and undefined that there is no answer yet.
 */
export function useJsonError(
  check: ReturnType<typeof createJsonCheck>,
  text: string,
): JsonError | null | undefined {
  const source = useDebounced(text)
  const [error, setError] = useState<JsonError | null>()

  useEffect(() => {
    let current = true
    void check(source).then((result) => {
      if (current && result) setError(result.ok ? result.data : null)
    })
    return () => {
      current = false
    }
  }, [check, source])

  return error
}

/** For a button that needs valid JSON. */
export function fixFirst(error: JsonError | undefined): string | undefined {
  return error && `Fix the error on line ${error.line} first`
}
