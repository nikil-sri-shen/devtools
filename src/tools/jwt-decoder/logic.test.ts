// @vitest-environment node
import {
  base64url,
  CompactSign,
  exportJWK,
  exportPKCS8,
  exportSPKI,
  generateKeyPair,
  UnsecuredJWT,
  type CryptoKey,
} from 'jose'
import { describe, expect, test } from 'vitest'
import { decodeJwt, timeStatus, verifyJwt, type DecodedJwt, tokenParts } from './logic'

const secret = 'a secret with ünicode, long enough for every algorithm'
const encode = (text: string) => base64url.encode(text)
const unsigned = (header: string, payload: string) => `${encode(header)}.${encode(payload)}.`

function sign(alg: string, key: CryptoKey | Uint8Array, payload = '{"sub":"1"}') {
  return new CompactSign(new TextEncoder().encode(payload)).setProtectedHeader({ alg }).sign(key)
}
const signWithSecret = (alg = 'HS256', payload?: string) =>
  sign(alg, new TextEncoder().encode(secret), payload)

function decode(token: string): DecodedJwt {
  const result = decodeJwt(token)
  if (!result.ok) throw new Error(result.message)
  return result
}
const verify = (token: string, key: string) => verifyJwt(decode(token), key)

/** Replaces the payload and keeps the signature. */
function withPayload(token: string, payload: string) {
  const [header, , signature] = token.split('.')
  return [header, encode(payload), signature].join('.')
}

describe('decode', () => {
  test('shows UTF-8 text and every digit', () => {
    const { header, payload, algorithm } = decode(
      unsigned('{"alg":"HS256"}', '{"name":"नमस्ते 👋","id":12345678901234567890}'),
    )
    expect(header).toBe('{\n  "alg": "HS256"\n}')
    expect(payload).toBe('{\n  "name": "नमस्ते 👋",\n  "id": 12345678901234567890\n}')
    expect(algorithm).toBe('HS256')
  })

  test.each(['Bearer ', 'bearer  ', ' \nBEARER\n'])('accepts the prefix %j', (prefix) => {
    const token = unsigned('{"alg":"HS256"}', '{}')
    expect(decode(`${prefix}${token}\n`).token).toBe(token)
  })

  test('accepts a token that was wrapped over lines', () => {
    const token = unsigned('{"alg":"HS256"}', '{}')
    expect(decode(`${token.slice(0, 9)}\n  ${token.slice(9)}`).token).toBe(token)
  })

  test.each([
    ['Bearer', 'this has 0'],
    ['a.b', 'this has 2'],
    ['a.b.c.d.e', 'encrypted (JWE)'],
    ['a+b.e30.', 'The header is not valid Base64URL'],
    [`${encode('{}')}.a.`, 'The payload is not valid Base64URL'],
    [`${encode('{}')}._w.`, 'The payload is not valid Base64URL'],
    [unsigned('{', '{}'), 'The header is not valid JSON'],
    [unsigned('{}', '[]'), 'The payload is not a JSON object'],
    [unsigned('{}', ''), 'The payload is not a JSON object'],
  ])('error for %s', (token, message) => {
    expect(decodeJwt(token)).toMatchObject({
      ok: false,
      message: expect.stringContaining(message),
    })
  })

  test.each([
    [' Bearer a+\nb.e30.x', 'a+\nb'],
    ['Bearer e30.a.x', 'a'],
  ])('gives the place of the error in %j', (token, wrong) => {
    const result = decodeJwt(token)
    expect(result.ok || token.slice(result.start, result.end)).toBe(wrong)
  })
})

describe('times', () => {
  const status = (payload: string, now: number) =>
    timeStatus(decode(unsigned('{}', payload)).claims, now)

  test.each([
    ['{"nbf":10,"exp":20}', 9, 'not yet valid'],
    ['{"nbf":10,"exp":20}', 10, 'valid'],
    ['{"nbf":10,"exp":20}', 19.9, 'valid'],
    ['{"nbf":10,"exp":20}', 20, 'expired'],
    ['{"exp":0}', 1, 'expired'],
    ['{"iat":99}', 1, 'no time limits'],
    ['{"exp":"20"}', 1, 'unreadable'],
    ['{"exp":null}', 1, 'unreadable'],
    ['{"exp":1e300}', 1, 'unreadable'],
  ])('%s at %d is %s', (payload, now, expected) => {
    expect(status(payload, now)).toBe(expected)
  })
})

describe('verify', () => {
  test.each(['HS256', 'HS384', 'HS512'])('%s', async (alg) => {
    const token = await signWithSecret(alg)
    expect(await verify(token, secret)).toEqual({ state: 'valid' })
    expect(await verify(token, `${secret}.`)).toEqual({ state: 'invalid' })
  })

  test.each(['RS256', 'ES256'])('%s with PEM and JWK', async (alg) => {
    const { publicKey, privateKey } = await generateKeyPair(alg, { extractable: true })
    const other = await generateKeyPair(alg, { extractable: true })
    const token = await sign(alg, privateKey)
    const pem = await exportSPKI(publicKey)
    for (const key of [pem, ` ${pem}\n`, JSON.stringify(await exportJWK(publicKey))]) {
      expect(await verify(token, key)).toEqual({ state: 'valid' })
      expect(await verify(withPayload(token, '{"sub":"2"}'), key)).toEqual({ state: 'invalid' })
    }
    expect(await verify(token, await exportSPKI(other.publicKey))).toEqual({ state: 'invalid' })
    for (const key of [
      await exportPKCS8(privateKey),
      JSON.stringify(await exportJWK(privateKey)),
    ]) {
      expect(await verify(token, key)).toMatchObject({
        state: 'unverified',
        message: expect.stringContaining('private key'),
      })
    }
  })

  test('one changed payload character fails', async () => {
    const token = await signWithSecret('HS256', '{"sub":"1"}')
    expect(await verify(withPayload(token, '{"sub":"2"}'), secret)).toEqual({ state: 'invalid' })
  })

  test('a missing or damaged signature fails', async () => {
    const unsignedPart = (await signWithSecret()).replace(/[^.]*$/, '')
    expect(await verify(unsignedPart, secret)).toEqual({ state: 'invalid' })
    expect(await verify(`${unsignedPart}!!`, secret)).toEqual({ state: 'invalid' })
  })

  test.each(['none', 'None', 'NONE'])('alg %s is never valid', async (alg) => {
    const token = new UnsecuredJWT({ sub: '1' }).encode()
    const changed = token.replace(/^[^.]*/, encode(JSON.stringify({ alg })))
    expect(await verify(changed, secret)).toEqual({ state: 'unverified' })
    expect(await verify(changed, '')).toEqual({ state: 'unverified' })
  })

  test('no key, a missing algorithm and an unsupported one stay unverified', async () => {
    expect(await verify(await signWithSecret(), '')).toEqual({ state: 'unverified' })
    expect(await verify(unsigned('{}', '{}'), secret)).toEqual({ state: 'unverified' })
    expect(await verify(unsigned('{"alg":"PS256"}', '{}'), secret)).toEqual({ state: 'unverified' })
  })

  test('a public key used as the secret is refused', async () => {
    const { publicKey } = await generateKeyPair('RS256', { extractable: true })
    const pem = await exportSPKI(publicKey)
    const token = await sign('HS256', new TextEncoder().encode(pem))
    expect(await verify(token, pem)).toMatchObject({
      state: 'unverified',
      message: expect.stringContaining('public key'),
    })
  })

  test('header extensions are not ignored', async () => {
    const token = unsigned('{"alg":"HS256","crit":["x"],"x":1}', '{}')
    expect(await verify(token, secret)).toMatchObject({
      state: 'unverified',
      message: expect.stringContaining('crit'),
    })
  })

  test.each([
    ['text', 'must be PEM or JWK'],
    ['null', '"kty": "RSA"'],
    ['{"kty":"oct","k":"AAAA"}', '"kty": "RSA"'],
    ['{"keys":[]}', 'Paste one key'],
    ['{"kty":"RSA"}', 'not a valid public key'],
    ['-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----', 'not a valid public key'],
  ])('the key %s gives a message', async (key, message) => {
    expect(await verify(unsigned('{"alg":"RS256"}', '{}'), key)).toEqual({
      state: 'unverified',
      message: expect.stringContaining(message),
    })
  })
})

test('gives the places of the three parts', () => {
  const token = ' Bearer e30.e30.abc\n'
  expect(tokenParts(token).map(({ start, end }) => token.slice(start, end))).toEqual([
    'e30',
    'e30',
    'abc',
  ])
})
