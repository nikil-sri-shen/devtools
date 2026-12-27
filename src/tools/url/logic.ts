import type { TextError } from '../../shared/MarkedTextarea'

/** `component` escapes everything special. `full` keeps the characters that give a URL its shape. */
export type UrlMode = 'component' | 'full'
export type UrlResult = { ok: true; output: string } | ({ ok: false } & TextError)
export type QueryParameter = { name: string; value: string }

export function encodeUrl(input: string, mode: UrlMode): UrlResult {
  try {
    return { ok: true, output: mode === 'full' ? encodeURI(input) : encodeURIComponent(input) }
  } catch {
    const start = input.search(/\p{Surrogate}/u)
    return {
      ok: false,
      message: 'The text contains half of a character, such as a broken emoji.',
      start,
      end: start + 1,
    }
  }
}

export function decodeUrl(input: string, mode: UrlMode): UrlResult {
  const invalid = /%(?![\da-f]{2})/i.exec(input)
  if (invalid) {
    const found = input.slice(invalid.index, invalid.index + 3)
    return {
      ok: false,
      message: `"${found}" at character ${invalid.index + 1} is not valid. "%" must be followed by two hex digits.`,
      start: invalid.index,
      end: invalid.index + found.length,
    }
  }
  try {
    return { ok: true, output: mode === 'full' ? decodeURI(input) : decodeURIComponent(input) }
  } catch {
    return { ok: false, message: 'The percent-encoded bytes are not UTF-8 text.' }
  }
}

/**
 * Reads the parameters of a URL, or of a query string on its own. They are decoded, in order, and
 * repeated names are kept. "+" becomes a space, as in a form.
 */
export function queryParameters(input: string): QueryParameter[] {
  const [beforeHash = ''] = input.trim().split('#')
  const start = beforeHash.indexOf('?')
  if (start === -1 && !/^[^\s=:/]+=\S*$/.test(beforeHash)) return []
  return Array.from(new URLSearchParams(beforeHash.slice(start + 1)), ([name, value]) => ({
    name,
    value,
  }))
}
