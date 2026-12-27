import type { Tool } from '../tools/registry'

export const RECENT_TOOLS_KEY = 'devtools:recent-tools'
const MAX_RECENT = 4

/** Newest first. */
export function readRecentTools(tools: Tool[]): Tool[] {
  let ids: unknown
  try {
    ids = JSON.parse(localStorage.getItem(RECENT_TOOLS_KEY) ?? '[]')
  } catch {
    // Storage is blocked or the saved text is damaged.
  }
  if (!Array.isArray(ids)) return []
  return [...new Set(ids)].flatMap((id) => tools.find((tool) => tool.id === id) ?? [])
}

/** Saves only which tool was opened, never its input. */
export function saveRecentTool(tools: Tool[], opened: Tool): void {
  const others = readRecentTools(tools).filter((tool) => tool !== opened)
  const ids = [opened, ...others].slice(0, MAX_RECENT).map((tool) => tool.id)
  try {
    localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(ids))
  } catch {
    // Not remembering the tools is fine.
  }
}
