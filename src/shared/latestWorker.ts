export type WorkerResult<T> = { ok: true; data: T } | { ok: false }

/**
 * Sends requests to a worker that answers each message with one message. Only the latest request
 * matters: a newer one stops the one that is running, which then gives undefined.
 */
export function latestWorker<Request, Response>(create: () => Worker) {
  let worker: Worker | undefined
  let cancelRunning: (() => void) | undefined

  return (request: Request): Promise<WorkerResult<Response> | undefined> => {
    cancelRunning?.()
    const current = (worker ??= create())
    return new Promise((resolve) => {
      const finish = (result: WorkerResult<Response> | undefined, reusable: boolean) => {
        cancelRunning = undefined
        if (!reusable) {
          current.terminate()
          worker = undefined
        }
        resolve(result)
      }
      cancelRunning = () => finish(undefined, false)
      current.onmessage = ({ data }: MessageEvent<Response>) => finish({ ok: true, data }, true)
      current.onerror = (event) => {
        // The browser would log the message, which could contain tool input.
        event.preventDefault()
        finish({ ok: false }, false)
      }
      current.postMessage(request)
    })
  }
}
