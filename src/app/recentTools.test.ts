import { afterEach, expect, test, vi } from 'vitest'
import { tools } from '../tools/registry'
import { readRecentTools, RECENT_TOOLS_KEY, saveRecentTool } from './recentTools'

const open = (id: string) => {
  const tool = tools.find((candidate) => candidate.id === id)
  if (!tool) throw new Error(`No tool ${id}`)
  saveRecentTool(tools, tool)
}
const recent = () => readRecentTools(tools).map((tool) => tool.id)

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('keeps the last four tools, newest first and each one once', () => {
  expect(recent()).toEqual([])
  for (const id of ['uuid', 'url', 'base64', 'uuid', 'timestamp', 'jwt-decoder']) open(id)
  expect(recent()).toEqual(['jwt-decoder', 'timestamp', 'uuid', 'base64'])
})

test.each(['not json', 'null', '7', '{"a":1}', '[7,null,"removed-tool"]'])(
  'ignores the saved value %j',
  (saved) => {
    localStorage.setItem(RECENT_TOOLS_KEY, saved)
    expect(recent()).toEqual([])
  },
)

test('works when storage is blocked', () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  expect(() => open('uuid')).not.toThrow()
  expect(recent()).toEqual([])
})
