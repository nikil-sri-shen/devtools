import {
  nestedTooDeeply,
  parseJson,
  printJson,
  sortEntries,
  type DuplicateKey,
  type JsonError,
  type JsonNode,
} from '../../shared/json'

export type CompareOptions = {
  ignoreArrayOrder: boolean
  /** Exact names. Fields with these names are left out at every level. */
  ignoredFields: string[]
}

export type Side = 'Left' | 'Right'

export type CompareResult =
  | {
      ok: true
      /** Both sides in the same form, so that a text diff shows only real differences. */
      left: string
      right: string
      duplicates: ({ side: Side } & DuplicateKey)[]
    }
  | { ok: false; errors: ({ side: Side } & JsonError)[] }

export function parseFieldNames(text: string): string[] {
  return text
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '')
}

export function compareJson(left: string, right: string, options: CompareOptions): CompareResult {
  const sides = [
    { side: 'Left' as const, parsed: parseJson(left) },
    { side: 'Right' as const, parsed: parseJson(right) },
  ]
  const errors = sides.flatMap(({ side, parsed }) =>
    parsed.ok ? [] : [{ side, message: parsed.message, line: parsed.line, column: parsed.column }],
  )
  if (errors.length > 0) return { ok: false, errors }

  try {
    const ignored = new Set(options.ignoredFields)
    const [leftRoot, rightRoot] = sides.map(({ parsed }) =>
      parsed.ok && parsed.root !== undefined ? normalise(parsed.root, ignored) : undefined,
    )
    const ordered =
      options.ignoreArrayOrder && leftRoot !== undefined && rightRoot !== undefined
        ? matchArrayOrder(leftRoot, rightRoot)
        : rightRoot
    return {
      ok: true,
      left: print(leftRoot),
      right: print(ordered),
      duplicates: sides.flatMap(({ side, parsed }) =>
        parsed.ok && parsed.duplicate ? [{ side, ...parsed.duplicate }] : [],
      ),
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    return { ok: false, errors: sides.map(({ side }) => ({ side, ...nestedTooDeeply })) }
  }
}

function print(root: JsonNode | undefined): string {
  return root === undefined ? '' : printJson(root, { indent: 2, sortKeys: true })
}

/** Leaves out ignored fields and writes equal strings the same way. Numbers stay as written. */
function normalise(node: JsonNode, ignored: Set<string>): JsonNode {
  if (typeof node === 'string') {
    return node.startsWith('"') ? JSON.stringify(JSON.parse(node)) : node
  }
  if (node.type === 'array') {
    return { type: 'array', items: node.items.map((item) => normalise(item, ignored)) }
  }
  return {
    type: 'object',
    entries: node.entries
      .filter(({ key }) => !ignored.has(key))
      .map(({ key, value }) => ({
        rawKey: JSON.stringify(key),
        key,
        value: normalise(value, ignored),
      })),
  }
}

/**
 * Gives the right side with its array items moved next to the equal items on the left. Sorting
 * both sides instead would move an item far away from its other version after a small change.
 */
function matchArrayOrder(leftRoot: JsonNode, rightRoot: JsonNode): JsonNode {
  const cache = new WeakMap<object, string>()

  /** The same text for two values that are equal when array order is ignored. */
  function identity(node: JsonNode): string {
    if (typeof node === 'string') return node
    let text = cache.get(node)
    if (text === undefined) {
      text =
        node.type === 'array'
          ? `[${node.items.map(identity).sort().join(',')}]`
          : `{${sortEntries(node.entries)
              .map(({ rawKey, value }) => `${rawKey}:${identity(value)}`)
              .join(',')}}`
      cache.set(node, text)
    }
    return text
  }

  function matchItems(left: JsonNode[], right: JsonNode[]): JsonNode[] {
    const places = new Map<string, number[]>()
    right.forEach((item, index) => {
      const key = identity(item)
      const list = places.get(key)
      if (list) list.push(index)
      else places.set(key, [index])
    })
    const equal = left.map((item) => places.get(identity(item))?.pop())
    const used = new Set(equal)
    const others = right.filter((_, index) => !used.has(index))

    // Items without an equal one are paired in the order they come.
    let next = 0
    const result: JsonNode[] = []
    left.forEach((item, position) => {
      const index = equal[position]
      const partner = index === undefined ? others[next++] : right[index]
      if (partner !== undefined) result.push(match(item, partner))
    })
    return result.concat(others.slice(next))
  }

  function match(left: JsonNode, right: JsonNode): JsonNode {
    if (typeof left === 'string' || typeof right === 'string') return right
    if (left.type === 'array' && right.type === 'array') {
      return { type: 'array', items: matchItems(left.items, right.items) }
    }
    if (left.type === 'object' && right.type === 'object') {
      // A repeated key is matched with the same repeat on the other side.
      const leftValues = new Map<string, JsonNode[]>()
      for (const { key, value } of left.entries.toReversed()) {
        const list = leftValues.get(key)
        if (list) list.push(value)
        else leftValues.set(key, [value])
      }
      return {
        type: 'object',
        entries: right.entries.map((entry) => {
          const partner = leftValues.get(entry.key)?.pop()
          return partner === undefined ? entry : { ...entry, value: match(partner, entry.value) }
        }),
      }
    }
    return right
  }

  return match(leftRoot, rightRoot)
}
