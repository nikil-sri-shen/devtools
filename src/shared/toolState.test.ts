import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { useToolState } from './toolState'

afterEach(cleanup)

test('the value survives a remount and is separate for each key', () => {
  const first = renderHook(() => useToolState('a:input', ''))
  act(() => first.result.current[1]('hello'))
  expect(first.result.current[0]).toBe('hello')
  first.unmount()

  expect(renderHook(() => useToolState('a:input', '')).result.current[0]).toBe('hello')
  expect(renderHook(() => useToolState('b:input', '')).result.current[0]).toBe('')
})
