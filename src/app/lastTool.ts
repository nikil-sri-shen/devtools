import type { Tool } from '../tools/registry'

export const LAST_TOOL_KEY = 'devtools:last-tool'

/** The last-used tool, or the first tool if there is none. */
export function getStartTool(tools: Tool[]): Tool | undefined {
  let id: string | null = null
  try {
    id = localStorage.getItem(LAST_TOOL_KEY)
  } catch {
    // Storage can be blocked by browser settings.
  }
  return tools.find((tool) => tool.id === id) ?? tools[0]
}

export function saveLastTool(id: string): void {
  try {
    localStorage.setItem(LAST_TOOL_KEY, id)
  } catch {
    // Not remembering the tool is fine.
  }
}
