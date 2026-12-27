import type { TextError } from '../../shared/MarkedTextarea'

export type Base64Options = { urlSafe: boolean; padding: boolean }
export type DecodeResult = { ok: true; text: string } | ({ ok: false } & TextError)

export function encodeText(text: string, options: Base64Options): string {
  return encodeBytes(new TextEncoder().encode(text), options)
}

export function encodeBytes(bytes: Uint8Array, { urlSafe, padding }: Base64Options): string {
  // In chunks, because a function cannot take millions of arguments.
  const chunks: string[] = []
  for (let start = 0; start < bytes.length; start += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + 0x8000)))
  }
  let output = btoa(chunks.join(''))
  if (urlSafe) output = output.replaceAll('+', '-').replaceAll('/', '_')
  if (!padding) output = output.replace(/=+$/, '')
  return output
}

/** Accepts standard and URL-safe Base64, with or without padding, wrapped over lines or not. */
export function decodeText(input: string): DecodeResult {
  const invalid = /[^\w+/=\s-]/u.exec(input)
  if (invalid) {
    return {
      ok: false,
      message: `"${invalid[0]}" at character ${invalid.index + 1} is not a Base64 character.`,
      start: invalid.index,
      end: invalid.index + invalid[0].length,
    }
  }

  const compact = input.replace(/\s+/g, '')
  // Not /=+$/, which takes minutes when there are many "=" before another character.
  let end = compact.length
  while (compact[end - 1] === '=') end--
  const data = compact.slice(0, end)
  if (data.includes('=')) {
    let start = input.indexOf('=')
    while (/[=\s]/.test(input.charAt(start))) start++
    return {
      ok: false,
      start,
      end: input.length,
      message: 'There is text after the "=" padding. Decode one value at a time.',
    }
  }
  const padding = compact.length - data.length
  if (data.length % 4 === 1 || (padding > 0 && (padding > 2 || compact.length % 4 !== 0))) {
    return { ok: false, message: 'The length is wrong, so some characters are missing or extra.' }
  }

  const binary = atob(data.replaceAll('-', '+').replaceAll('_', '/'))
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  try {
    // ignoreBOM keeps a byte order mark, so nothing is dropped silently.
    return {
      ok: true,
      text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes),
    }
  } catch {
    return {
      ok: false,
      message: 'This is valid Base64, but the decoded data is not UTF-8 text. It may be a file.',
    }
  }
}
