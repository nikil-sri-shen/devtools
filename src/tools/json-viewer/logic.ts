import {
  nestedTooDeeply,
  parseJson,
  printJson,
  type DuplicateKey,
  type JsonEntry,
  type JsonError,
  type JsonNode,
} from '../../shared/json'

/**
 * Every value in the order it is written, so a value is identified by its index. The values inside
 * value `i` are the ones from `i + 1` up to, but not including, `ends[i]`.
 */
export type Tree = {
  nodes: JsonNode[]
  /** -1 for the root. */
  parents: number[]
  /** The position inside the parent. */
  positions: number[]
  depths: number[]
  ends: number[]
}

export type TreeResult =
  { ok: true; tree: Tree | undefined; duplicate?: DuplicateKey } | ({ ok: false } & JsonError)

/** 1 for each value that is open. */
export type Expanded = Uint8Array

/** Small data starts fully open. */
const EXPAND_ALL_LIMIT = 200
const PREVIEW_LENGTH = 300

export function readTree(source: string): TreeResult {
  const parsed = parseJson(source)
  if (!parsed.ok) return parsed
  const { root, duplicate } = parsed
  try {
    return { ok: true, tree: root === undefined ? undefined : flatten(root), duplicate }
  } catch (error) {
    if (error instanceof RangeError) return { ok: false, ...nestedTooDeeply }
    throw error
  }
}

function flatten(root: JsonNode): Tree {
  const tree: Tree = { nodes: [], parents: [], positions: [], depths: [], ends: [] }

  function add(node: JsonNode, parent: number, position: number, depth: number) {
    const index = tree.nodes.push(node) - 1
    tree.parents.push(parent)
    tree.positions.push(position)
    tree.depths.push(depth)
    tree.ends.push(0)
    if (typeof node !== 'string') {
      if (node.type === 'array') {
        node.items.forEach((item, at) => add(item, index, at, depth + 1))
      } else {
        node.entries.forEach((entry, at) => add(entry.value, index, at, depth + 1))
      }
    }
    tree.ends[index] = tree.nodes.length
  }

  add(root, -1, 0, 0)
  return tree
}

export function childCount(node: JsonNode | undefined): number {
  if (node === undefined || typeof node === 'string') return 0
  return node.type === 'array' ? node.items.length : node.entries.length
}

export function startExpanded(tree: Tree): Expanded {
  return tree.nodes.length <= EXPAND_ALL_LIMIT ? expandAll(tree) : collapseAll(tree)
}

export function expandAll(tree: Tree): Expanded {
  return new Uint8Array(tree.nodes.length).fill(1)
}

/** The root stays open, because one closed row would show nothing. */
export function collapseAll(tree: Tree): Expanded {
  const expanded = new Uint8Array(tree.nodes.length)
  expanded[0] = 1
  return expanded
}

/** Opens everything around a value, so that its row can be seen. */
export function reveal(tree: Tree, expanded: Expanded, index: number): Expanded {
  const next = expanded.slice()
  for (let at = tree.parents[index] ?? -1; at >= 0; at = tree.parents[at] ?? -1) next[at] = 1
  return next
}

/** The indexes of the rows to show, in ascending order. */
export function visibleRows(tree: Tree, expanded: Expanded): number[] {
  const rows: number[] = []
  let index = 0
  while (index < tree.nodes.length) {
    rows.push(index)
    index = expanded[index] ? index + 1 : (tree.ends[index] ?? Infinity)
  }
  return rows
}

function isLastChild(tree: Tree, index: number): boolean {
  return tree.ends[index] === tree.ends[tree.parents[index] ?? -1]
}

/**
 * The depths at which a line passes through the whole row, down to a later sibling of the value or
 * of something around it. Deepest first.
 */
export function guideDepths(tree: Tree, index: number): number[] {
  const depths: number[] = []
  for (let at = index; at > 0; at = tree.parents[at] ?? -1) {
    if (!isLastChild(tree, at)) depths.push(tree.depths[at] ?? 0)
  }
  return depths
}

/** The position of the first number that is not smaller, in an ascending list. */
export function lowerBound(sorted: number[], value: number): number {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const middle = (low + high) >> 1
    if ((sorted[middle] ?? Infinity) < value) low = middle + 1
    else high = middle
  }
  return low
}

export function includesSorted(sorted: number[], value: number): boolean {
  return sorted[lowerBound(sorted, value)] === value
}

function entryOf(tree: Tree, index: number): JsonEntry | undefined {
  const parent = tree.nodes[tree.parents[index] ?? -1]
  if (parent === undefined || typeof parent === 'string' || parent.type === 'array') return
  return parent.entries[tree.positions[index] ?? -1]
}

/** Finds text in keys and in values that are not objects or arrays. Ignores case. */
export function findMatches(tree: Tree, query: string): number[] {
  const wanted = query.toLowerCase()
  if (wanted === '') return []
  const matches: number[] = []
  tree.nodes.forEach((node, index) => {
    if (
      entryOf(tree, index)?.key.toLowerCase().includes(wanted) ||
      (typeof node === 'string' && scalarText(node).toLowerCase().includes(wanted))
    ) {
      matches.push(index)
    }
  })
  return matches
}

/** The match after or before a value. Wraps around at the ends. */
export function nextMatch(matches: number[], from: number, step: 1 | -1): number | undefined {
  const at = lowerBound(matches, from)
  if (step === -1) return matches[at - 1] ?? matches.at(-1)
  return matches[matches[at] === from ? at + 1 : at] ?? matches[0]
}

/** Such as `orders[2].name`. Empty for the root. */
export function pathOf(tree: Tree, index: number): string {
  const parts: string[] = []
  for (let at = index; at > 0; at = tree.parents[at] ?? -1) {
    const entry = entryOf(tree, at)
    if (!entry) parts.push(`[${tree.positions[at]}]`)
    else if (/^[a-z_$][\w$]*$/i.test(entry.key)) parts.push(`.${entry.key}`)
    else parts.push(`[${JSON.stringify(entry.key)}]`)
  }
  return parts.reverse().join('').replace(/^\./, '')
}

/** Strings without quotes and escapes, everything else as JSON. */
export function valueText(node: JsonNode): string {
  return typeof node === 'string'
    ? scalarText(node)
    : printJson(node, { indent: 2, sortKeys: false })
}

function scalarText(raw: string): string {
  if (!raw.startsWith('"')) return raw
  return raw.includes('\\') ? (JSON.parse(raw) as string) : raw.slice(1, -1)
}

export type Row = { label: string | undefined; preview: string }

/** The text of one row. Long text is cut, because one value can be megabytes. */
export function describeRow(tree: Tree, index: number): Row {
  const node = tree.nodes[index] ?? ''
  const parent = tree.parents[index] ?? -1
  const entry = entryOf(tree, index)
  let label: string | undefined
  if (entry) label = cut(entry.rawKey.slice(1, -1))
  else if (parent >= 0) label = String(tree.positions[index])

  if (typeof node === 'string') return { label, preview: cut(node) }
  const count = childCount(node)
  const [open, close, word] = node.type === 'array' ? ['[', ']', 'item'] : ['{', '}', 'key']
  if (count === 0) return { label, preview: open + close }
  const size = `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`
  return { label, preview: `${open} ${size} ${close}` }
}

function cut(text: string): string {
  return text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text
}
