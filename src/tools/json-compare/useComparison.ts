import { useEffect, useState } from 'react'
import { latestWorker, type WorkerResult } from '../../shared/latestWorker'
import type { CompareRequest } from './compare.worker'
import CompareWorker from './compare.worker?worker'
import type { CompareResult } from './logic'

const compare = latestWorker<CompareRequest, CompareResult>(() => new CompareWorker())

type Finished = { request: CompareRequest; result: WorkerResult<CompareResult> }

/**
 * Compares outside the page's own thread, so large JSON does not freeze it. While a new request
 * runs, `finished` still holds the one before it. Keep the request the same object between renders.
 */
export function useComparison(request: CompareRequest | null): {
  finished: Finished | undefined
  running: boolean
} {
  const [finished, setFinished] = useState<Finished>()

  useEffect(() => {
    if (!request) return
    let current = true
    void compare(request).then((result) => {
      if (current && result) setFinished({ request, result })
    })
    return () => {
      current = false
    }
  }, [request])

  if (!request) return { finished: undefined, running: false }
  return { finished, running: finished?.request !== request }
}
