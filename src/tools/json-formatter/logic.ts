import { parse } from 'lossless-json'

export type FormatOptions = {
  /** 'none' minifies. */
  indent: 2 | 4 | 'tab' | 'none'
  sortKeys: boolean
}

export type FormatResult =
  | { ok: true; output: string; duplicate?: { key: string; line: number } }
  | { ok: false; message: string; line: number; column: number }

/** Scalars are kept as the exact source text, so numbers and escapes never change. */
type Node =
  | string
  | { type: 'array'; items: Node[] }
  | { type: 'object'; entries: { rawKey: string; key: string; value: Node }[] }

export function formatJson(source: string, options: FormatOptions): FormatResult {
  const text = source.replace(/^\uFEFF/, '')
  if (text.trim() === '') return { ok: true, output: '' }

  try {
    // Only checks the text. The parsed value is not used, because JavaScript objects move
    // number-like keys to the front and cannot hold a key twice.
    parse(text, undefined, { onDuplicateKey: ({ newValue }) => newValue })

    const { root, duplicate } = readTree(text)
    const output = print(root, options)
    if (!duplicate) return { ok: true, output }
    const { line } = locate(text, duplicate.position)
    return { ok: true, output, duplicate: { key: duplicate.key, line } }
  } catch (error) {
    if (error instanceof SyntaxError) return describeError(text, error.message)
    if (error instanceof RangeError) {
      return { ok: false, message: 'This JSON is nested too deeply.', line: 1, column: 1 }
    }
    throw error
  }
}

function describeError(text: string, fullMessage: string): FormatResult {
  const match = /^(.*) at position (\d+)$/s.exec(fullMessage)
  let message = match?.[1] ?? fullMessage
  let position = Number(match?.[2] ?? 0)

  if (message.startsWith("Comma ','")) {
    // The parser stops at the next value. Point to where the comma belongs instead.
    position = text.slice(0, position).trimEnd().length
    message = message.replace("Comma ',' expected after value", 'Expected a comma after this value')
  }
  // Show a line break or tab as \n or \t.
  message = message.replace(/\p{Cc}/gu, (char) => JSON.stringify(char).slice(1, -1))
  return { ok: false, message, ...locate(text, position) }
}

function locate(text: string, position: number): { line: number; column: number } {
  let line = 1
  let lineStart = 0
  for (const match of text.slice(0, position).matchAll(/\r\n|\r|\n/g)) {
    line++
    lineStart = match.index + match[0].length
  }
  return { line, column: position - lineStart + 1 }
}

/** Reads text that is already known to be valid JSON. */
function readTree(text: string) {
  let index = 0
  let duplicate: { key: string; position: number } | undefined

  function skipWhitespace() {
    while (' \n\r\t'.includes(text.charAt(index)) && index < text.length) index++
  }

  function readString(): string {
    const start = index
    index++
    while (text[index] !== '"') index += text[index] === '\\' ? 2 : 1
    index++
    return text.slice(start, index)
  }

  function readObject(): Node {
    const entries: { rawKey: string; key: string; value: Node }[] = []
    const seen = new Set<string>()
    index++
    skipWhitespace()
    while (text[index] !== '}') {
      const position = index
      const rawKey = readString()
      const key = JSON.parse(rawKey) as string
      if (seen.has(key)) duplicate ??= { key, position }
      seen.add(key)
      skipWhitespace()
      index++ // colon
      entries.push({ rawKey, key, value: readValue() })
      if (text[index] === ',') index++
      skipWhitespace()
    }
    index++
    return { type: 'object', entries }
  }

  function readArray(): Node {
    const items: Node[] = []
    index++
    skipWhitespace()
    while (text[index] !== ']') {
      items.push(readValue())
      if (text[index] === ',') index++
    }
    index++
    return { type: 'array', items }
  }

  function readScalar(): string {
    const start = index
    while (index < text.length && !' \n\r\t,]}'.includes(text.charAt(index))) index++
    return text.slice(start, index)
  }

  function readValue(): Node {
    skipWhitespace()
    const char = text[index]
    const value =
      char === '{'
        ? readObject()
        : char === '['
          ? readArray()
          : char === '"'
            ? readString()
            : readScalar()
    skipWhitespace()
    return value
  }

  const root = readValue()
  return { root, duplicate }
}

function print(root: Node, { indent, sortKeys }: FormatOptions): string {
  const minify = indent === 'none'
  const unit = indent === 'none' ? '' : indent === 'tab' ? '\t' : ' '.repeat(indent)
  const colon = minify ? ':' : ': '
  const parts: string[] = []

  function printList<T>(
    list: T[],
    open: string,
    close: string,
    depth: number,
    printItem: (item: T) => void,
  ) {
    if (list.length === 0) {
      parts.push(open, close)
      return
    }
    const lineBreak = minify ? '' : '\n' + unit.repeat(depth + 1)
    parts.push(open)
    list.forEach((item, position) => {
      parts.push(position === 0 ? lineBreak : ',' + lineBreak)
      printItem(item)
    })
    parts.push(minify ? '' : '\n' + unit.repeat(depth), close)
  }

  function printNode(node: Node, depth: number) {
    if (typeof node === 'string') {
      parts.push(node)
    } else if (node.type === 'array') {
      printList(node.items, '[', ']', depth, (item) => printNode(item, depth + 1))
    } else {
      const entries = sortKeys
        ? node.entries.toSorted((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
        : node.entries
      printList(entries, '{', '}', depth, (entry) => {
        parts.push(entry.rawKey, colon)
        printNode(entry.value, depth + 1)
      })
    }
  }

  printNode(root, 0)
  return parts.join('')
}
