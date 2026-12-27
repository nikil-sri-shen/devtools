import { useCallback, useState } from 'react'

const memory = new Map<string, unknown>()

/** Sets the value for a tool that is not open. It is used when the tool opens. */
export function setToolState(key: string, value: unknown): void {
  memory.set(key, value)
}

/**
 * Like useState, but the value survives switching tools. It is kept in memory only and is gone
 * after a refresh. Start the key with the tool id.
 */
export function useToolState<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial))
  const set = useCallback(
    (next: T) => {
      memory.set(key, next)
      setValue(() => next)
    },
    [key],
  )
  return [value, set]
}
