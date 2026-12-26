import { afterEach, expect, test, vi } from 'vitest'
import { tools } from '../tools/registry'
import { getStartTool, LAST_TOOL_KEY, saveLastTool } from './lastTool'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('returns the saved tool', () => {
  saveLastTool('uuid')
  expect(getStartTool(tools)?.id).toBe('uuid')
})

test('falls back to the JSON formatter when nothing is saved', () => {
  expect(getStartTool(tools)?.id).toBe('json-formatter')
})

test('falls back when the saved tool is unknown', () => {
  localStorage.setItem(LAST_TOOL_KEY, 'removed-tool')
  expect(getStartTool(tools)?.id).toBe('json-formatter')
})

test('works when storage is blocked', () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError')
  }
  const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  expect(() => saveLastTool('uuid')).not.toThrow()
  expect(getStartTool(tools)?.id).toBe('json-formatter')
  expect(getItem).toHaveBeenCalled()
  expect(setItem).toHaveBeenCalled()
})
