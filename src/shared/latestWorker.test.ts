import { expect, test, vi } from 'vitest'
import { latestWorker } from './latestWorker'

function setup() {
  const workers: { postMessage: () => void; terminate: () => void; onmessage?: unknown }[] = []
  const run = latestWorker<string, string>(() => {
    const worker = { postMessage: vi.fn(), terminate: vi.fn() }
    workers.push(worker)
    return worker as unknown as Worker
  })
  const worker = (index: number) => workers[index] as unknown as Worker
  const answer = (index: number, data: string) =>
    worker(index).onmessage?.(new MessageEvent('message', { data }))
  return { run, workers, worker, answer }
}

test('one worker answers requests that follow each other', async () => {
  const { run, workers, answer } = setup()
  for (const text of ['one', 'two']) {
    const result = run(text)
    answer(0, text)
    expect(await result).toEqual({ ok: true, data: text })
  }
  expect(workers).toHaveLength(1)
})

test('a newer request stops the running one', async () => {
  const { run, worker, answer } = setup()
  const first = run('one')
  const second = run('two')
  expect(await first).toBeUndefined()
  expect(worker(0).terminate).toHaveBeenCalled()
  answer(1, 'two')
  expect(await second).toEqual({ ok: true, data: 'two' })
})

test('after a crash, the message is not logged and the next request works', async () => {
  const { run, worker, answer } = setup()
  const first = run('one')
  const event = new ErrorEvent('error', { cancelable: true })
  worker(0).onerror?.(event)
  expect(event.defaultPrevented).toBe(true)
  expect(await first).toEqual({ ok: false })
  const second = run('two')
  answer(1, 'two')
  expect(await second).toEqual({ ok: true, data: 'two' })
})
