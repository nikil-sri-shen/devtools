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

export function formatJson(source: string, options: FormatOptions): FormatResult {
  const parsed = parseJson(source)
  if (!parsed.ok) return parsed
  const { root, duplicate } = parsed
  if (root === undefined) return { ok: true, output: '' }

  try {
    const output = printJson(root, options)
    return duplicate ? { ok: true, output, duplicate } : { ok: true, output }
  } catch (error) {
    if (error instanceof RangeError) return { ok: false, ...nestedTooDeeply }
    throw error
  }
}
