import { compactVerify, errors, importJWK, importSPKI, importX509, type JWK } from 'jose'
import { parseJson, printJson } from '../../shared/json'
import type { TextError, TextPart } from '../../shared/MarkedTextarea'

export type DecodedJwt = {
  ok: true
  /** Without a Bearer prefix or whitespace. */
  token: string
  /** Formatted JSON. */
  header: string
  payload: string
  /** From the header. It is not trusted: it only selects which kind of key to ask for. */
  algorithm: string | undefined
  hasCritical: boolean
  claims: TimeClaim[]
}

export type DecodeResult = DecodedJwt | ({ ok: false } & TextError)

/** `seconds` is undefined when the value is not a usable time. */
export type TimeClaim = { name: 'iat' | 'nbf' | 'exp'; value: unknown; seconds: number | undefined }

export type TimeStatus = 'valid' | 'expired' | 'not yet valid' | 'no time limits' | 'unreadable'

export type Verification =
  { state: 'valid' } | { state: 'invalid' } | { state: 'unverified'; message?: string }

export type KeyKind = 'secret' | 'public'

/** The largest time that a JavaScript date can hold. */
const MAX_SECONDS = 8_640_000_000_000

export function decodeJwt(input: string): DecodeResult {
  const token = input
    .trim()
    .replace(/^bearer(\s+|$)/i, '')
    .replace(/\s+/g, '')
  const parts = token.split('.')
  if (parts.length === 5) {
    return { ok: false, message: 'This token is encrypted (JWE), so it cannot be decoded.' }
  }
  if (parts.length !== 3) {
    return {
      ok: false,
      message: `A JWT has 3 parts separated by dots, but this has ${token === '' ? 0 : parts.length}.`,
    }
  }

  const header = readPart('header', parts[0] ?? '')
  const firstDot = input.indexOf('.')
  if (!header.ok) {
    const start = headerStart(input)
    return { ...header, start, end: firstDot }
  }
  const payload = readPart('payload', parts[1] ?? '')
  if (!payload.ok) {
    return { ...payload, start: firstDot + 1, end: input.indexOf('.', firstDot + 1) }
  }

  const { alg } = header.value
  return {
    ok: true,
    token,
    header: header.text,
    payload: payload.text,
    algorithm: typeof alg === 'string' ? alg : undefined,
    hasCritical: Object.hasOwn(header.value, 'crit'),
    claims: (['iat', 'nbf', 'exp'] as const)
      .filter((name) => Object.hasOwn(payload.value, name))
      .map((name) => {
        const value = payload.value[name]
        const usable = typeof value === 'number' && Math.abs(value) <= MAX_SECONDS
        return { name, value, seconds: usable ? value : undefined }
      }),
  }
}

/** Where the header starts in text that can have a Bearer prefix. */
function headerStart(input: string): number {
  return /^\s*(?:bearer\s+)?/i.exec(input)?.[0].length ?? 0
}

/** The places of the three parts, for a token that can be decoded. */
export function tokenParts(input: string): TextPart[] {
  const first = input.indexOf('.')
  const second = input.indexOf('.', first + 1)
  return [
    { start: headerStart(input), end: first, className: 'part-header' },
    { start: first + 1, end: second, className: 'part-payload' },
    { start: second + 1, end: input.trimEnd().length, className: 'part-signature' },
  ]
}

type Part =
  { ok: true; text: string; value: Record<string, unknown> } | { ok: false; message: string }

function readPart(name: string, encoded: string): Part {
  let json: string
  try {
    if (!/^[\w-]*$/.test(encoded)) throw new Error('Not Base64URL')
    const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return { ok: false, message: `The ${name} is not valid Base64URL text.` }
  }

  const parsed = parseJson(json)
  if (!parsed.ok) {
    return { ok: false, message: `The ${name} is not valid JSON: ${parsed.message}` }
  }
  if (typeof parsed.root !== 'object' || parsed.root.type !== 'object') {
    return { ok: false, message: `The ${name} is not a JSON object.` }
  }
  return {
    ok: true,
    text: printJson(parsed.root, { indent: 2, sortKeys: false }),
    value: JSON.parse(json) as Record<string, unknown>,
  }
}

/** Says nothing about the signature. */
export function timeStatus(claims: TimeClaim[], nowSeconds: number): TimeStatus {
  const limits = claims.filter(({ name }) => name !== 'iat')
  if (limits.length === 0) return 'no time limits'
  if (limits.some(({ seconds }) => seconds === undefined)) return 'unreadable'
  const exp = limits.find(({ name }) => name === 'exp')?.seconds
  const nbf = limits.find(({ name }) => name === 'nbf')?.seconds
  if (exp !== undefined && nowSeconds >= exp) return 'expired'
  if (nbf !== undefined && nowSeconds < nbf) return 'not yet valid'
  return 'valid'
}

/** The key needed for an algorithm, or undefined when it cannot be verified here. */
export function keyKind(algorithm: string | undefined): KeyKind | undefined {
  if (algorithm === 'HS256' || algorithm === 'HS384' || algorithm === 'HS512') return 'secret'
  if (algorithm === 'RS256' || algorithm === 'ES256') return 'public'
  return undefined
}

/** Checks only the signature, not the times. The messages never contain the key or token. */
export async function verifyJwt(decoded: DecodedJwt, keyText: string): Promise<Verification> {
  const { algorithm, token } = decoded
  const kind = keyKind(algorithm)
  if (algorithm === undefined || kind === undefined || keyText === '') {
    return { state: 'unverified' }
  }
  if (decoded.hasCritical) {
    return unverified('This token uses "crit" header extensions, which are not supported here.')
  }

  let key: Awaited<ReturnType<typeof importJWK>>
  try {
    key = kind === 'secret' ? readSecret(keyText) : await readPublicKey(keyText.trim(), algorithm)
  } catch (error) {
    return unverified(
      error instanceof KeyError
        ? error.message
        : `This is not a valid public key for ${algorithm}.`,
    )
  }

  try {
    await compactVerify(token, key, { algorithms: [algorithm] })
    return { state: 'valid' }
  } catch (error) {
    // JWSInvalid here means that the signature is not Base64URL. The rest is already decoded.
    if (
      error instanceof errors.JWSSignatureVerificationFailed ||
      error instanceof errors.JWSInvalid
    ) {
      return { state: 'invalid' }
    }
    return unverified(`This key cannot be used with ${algorithm}.`)
  }
}

/** The message can be shown to the user. */
class KeyError extends Error {}

function unverified(message: string): Verification {
  return { state: 'unverified', message }
}

function readSecret(text: string): Uint8Array {
  // Anyone can sign with a public key as the secret, so a match would prove nothing.
  if (/-----BEGIN [A-Z ]*(PUBLIC KEY|CERTIFICATE)-----/.test(text)) {
    throw new KeyError('This is a public key, but the token says it was signed with a secret.')
  }
  return new TextEncoder().encode(text)
}

async function readPublicKey(text: string, algorithm: string) {
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) throw privateKeyError()
  if (text.startsWith('-----BEGIN CERTIFICATE-----')) return importX509(text, algorithm)
  if (text.startsWith('-----BEGIN RSA PUBLIC KEY-----')) {
    throw new KeyError('Use a key that starts with "BEGIN PUBLIC KEY", not "BEGIN RSA PUBLIC KEY".')
  }
  if (text.startsWith('-----')) return importSPKI(text, algorithm)

  let jwk: JWK | null
  try {
    jwk = JSON.parse(text) as JWK | null
  } catch {
    throw new KeyError('The public key must be PEM or JWK (JSON).')
  }
  if (jwk && 'keys' in jwk) throw new KeyError('This is a list of keys. Paste one key from it.')
  if (jwk && 'd' in jwk) throw privateKeyError()
  const type = algorithm === 'RS256' ? 'RSA' : 'EC'
  if (jwk?.kty !== type) throw new KeyError(`${algorithm} needs a key with "kty": "${type}".`)
  return importJWK(jwk, algorithm)
}

function privateKeyError() {
  return new KeyError('This is a private key. Use the public key instead.')
}
