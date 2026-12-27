import {
  nestedTooDeeply,
  parseJson,
  printJson,
  type DuplicateKey,
  type JsonError,
  type PrintOptions,
} from '../../shared/json'

export type FormatOptions = PrintOptions

export type FormatResult =
  { ok: true; output: string; duplicate?: DuplicateKey } | ({ ok: false } & JsonError)

/**
 * The output keeps the line endings of the source. The line of a repeated key is its line in the
 * output, and the place of an error is its place in the source.
 */
export function formatJson(source: string, options: FormatOptions): FormatResult {
  const parsed = parseJson(source)
  if (!parsed.ok) return parsed
  const { root, duplicate } = parsed
  if (root === undefined) return { ok: true, output: '' }

  try {
    const printed = printJson(root, options)
    const output = source.includes('\r\n') ? printed.replaceAll('\n', '\r\n') : printed
    if (!duplicate) return { ok: true, output }
    const again = parseJson(output)
    return again.ok ? { ok: true, output, duplicate: again.duplicate } : again
  } catch (error) {
    if (error instanceof RangeError) return { ok: false, ...nestedTooDeeply }
    throw error
  }
}

/** For example "13 lines · 210 B". */
export function measure(text: string): string {
  let lines = 1
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) lines++
  const bytes = new Blob([text]).size
  const size =
    bytes < 1000
      ? `${bytes} B`
      : bytes < 1_000_000
        ? `${(bytes / 1000).toFixed(1)} kB`
        : `${(bytes / 1_000_000).toFixed(1)} MB`
  return `${lines.toLocaleString('en')} ${lines === 1 ? 'line' : 'lines'} · ${size}`
}
