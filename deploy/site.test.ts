import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, test } from 'vitest'
import { parse } from 'yaml'
import { securityHeaders } from './headers.ts'

// AWS's own tags, such as !Ref, are read as plain values.
const { Resources: resources } = parse(readFileSync('deploy/site.yaml', 'utf8'), {
  logLevel: 'error',
})

test('CloudFront sends the same security headers as the preview', () => {
  const config = resources.Headers.Properties.ResponseHeadersPolicyConfig
  const {
    ContentSecurityPolicy: policy,
    StrictTransportSecurity: https,
    ContentTypeOptions: types,
    ReferrerPolicy: referrer,
    ...others
  } = config.SecurityHeadersConfig
  expect(others).toEqual({})
  const custom: { Header: string; Value: string; Override: boolean }[] =
    config.CustomHeadersConfig.Items

  expect({
    'Content-Security-Policy': policy.ContentSecurityPolicy,
    'Strict-Transport-Security': [
      `max-age=${https.AccessControlMaxAgeSec}`,
      ...(https.IncludeSubdomains ? ['includeSubDomains'] : []),
      ...(https.Preload ? ['preload'] : []),
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': referrer.ReferrerPolicy,
    ...Object.fromEntries(custom.map(({ Header, Value }) => [Header, Value])),
  }).toEqual(securityHeaders)
  for (const header of [policy, https, types, referrer, ...custom]) {
    expect(header.Override).toBe(true)
  }
})

test.each([
  ['/', '/index.html'],
  ['/json-viewer', '/index.html'],
  ['/json-viewer/', '/index.html'],
  ['/no-such-page', '/index.html'],
  ['/index.html', '/index.html'],
  ['/icon.svg', '/icon.svg'],
  ['/assets/Page-DM3bNxSO.js', '/assets/Page-DM3bNxSO.js'],
  // These do not exist in the bucket, so they get a 404 and not the home page.
  ['/.env', '/.env'],
  ['/.git/config', '/.git/config'],
  ['/../../package.json', '/../../package.json'],
])('the address %s opens %s', (uri, file) => {
  const code: string = resources.PageAddresses.Properties.FunctionCode
  const event = { request: { method: 'GET', uri } }
  expect(runInNewContext(`${code}\nhandler(event)`, { event })).toMatchObject({ uri: file })
})
