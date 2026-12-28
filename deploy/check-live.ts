/**
 * Checks the live site after it is published: node deploy/check-live.ts https://example.com
 * Every file must be the same as in dist/, which has to be the version that was published.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { securityHeaders } from './headers.ts'

const site = new URL(process.argv[2] ?? '')
const problems: string[] = []
/** Browsers refuse scripts and styles with a wrong type. For fonts it does not matter. */
const types: Record<string, string> = {
  css: 'text/css',
  html: 'text/html',
  js: 'javascript',
  png: 'image/png',
  svg: 'image/svg+xml',
}

function check(ok: boolean, problem: string) {
  if (!ok) problems.push(problem)
}

async function open(path: string, status: number, method = 'GET') {
  const response = await fetch(new URL(path, site), {
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(20_000),
  })
  const name = `${method} ${path}`
  check(response.status === status, `${name}: status ${response.status} instead of ${status}`)
  for (const [header, value] of Object.entries(securityHeaders)) {
    check(response.headers.get(header) === value, `${name}: wrong or missing ${header}`)
  }
  return { headers: response.headers, body: Buffer.from(await response.arrayBuffer()) }
}

const files = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .map((name) => join('dist', name))
  .filter((name) => statSync(name).isFile())
  .map((name) => relative('dist', name))
const home = readFileSync('dist/index.html')

await Promise.all([
  ...files.map(async (file) => {
    const { headers, body } = await open(`/${file}`, 200)
    check(body.equals(readFileSync(join('dist', file))), `/${file}: not the published version`)
    const type = headers.get('Content-Type') ?? 'none'
    const expected = types[file.split('.').pop() ?? '']
    check(!expected || type.includes(expected), `/${file}: unexpected type ${type}`)
    const cache = headers.get('Cache-Control') ?? 'none'
    const wanted = file.startsWith('assets/') ? 'max-age=31536000' : 'no-cache'
    check(cache.includes(wanted), `/${file}: Cache-Control is ${cache}`)
  }),
  ...['/', '/json-viewer', '/json-viewer?text=1'].map(async (path) => {
    check((await open(path, 200)).body.equals(home), `${path}: not the published version`)
  }),
  ...['/.env', '/.git/config', '/package.json', '/assets/missing.js'].map((path) =>
    open(path, 404),
  ),
  (async () => {
    const address = new URL('/json-viewer', site)
    address.protocol = 'http:'
    const { status, headers } = await fetch(address, { redirect: 'manual' })
    const target = headers.get('Location')
    check(
      status === 301 && target === new URL('/json-viewer', site).href,
      `HTTP is not sent to HTTPS: ${status} ${target}`,
    )
  })(),
  ...['POST', 'PUT', 'DELETE'].map(async (method) => {
    const { status } = await fetch(site, { method, redirect: 'manual' })
    check(status >= 400 && status < 500, `${method} is not refused: ${status}`)
  }),
])

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`The live site is correct: ${files.length} files, headers, pages and refused requests.`)
