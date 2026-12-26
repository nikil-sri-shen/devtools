import type { Tool } from '../tools/registry'

export type SearchResult = { name: string; tool: Tool }

/** Best first: name starts with the query, name contains it, a keyword contains it. */
export function searchTools(tools: Tool[], query: string): SearchResult[] {
  const text = query.trim().toLowerCase()

  function rank(name: string, keywords: string[]): number {
    const position = name.toLowerCase().indexOf(text)
    if (position === 0) return 0
    if (position > 0) return 1
    return keywords.some((keyword) => keyword.toLowerCase().includes(text)) ? 2 : Infinity
  }

  return tools
    .flatMap((tool) => [
      { name: tool.name, tool, rank: rank(tool.name, tool.keywords) },
      ...(tool.searchAliases ?? []).map((name) => ({ name, tool, rank: rank(name, []) })),
    ])
    .filter((result) => result.rank !== Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map(({ name, tool }) => ({ name, tool }))
}
