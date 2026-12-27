import { expect, test, type Page } from '@playwright/test'
import { exportSPKI, generateKeyPair, SignJWT, UnsecuredJWT } from 'jose'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const tokenInput = (page: Page) => page.getByLabel('Token', { exact: true })
const state = (page: Page) => page.locator('.message[role=status]')
const errorMessage = (page: Page) => page.locator('.message[role=alert]')

test.use({ timezoneId: 'Asia/Kolkata', locale: 'en-GB' })

test.beforeEach(async ({ page }) => {
  await page.goto('/jwt-decoder')
  await expect(tokenInput(page)).toBeVisible()
})

test('the sample is valid until one payload character changes', async ({ page }) => {
  await button(page, 'Load sample').click()
  await expect(state(page)).toHaveText('Signature valid')
  await expect(page.getByRole('heading', { name: 'Times: Valid now' })).toBeVisible()
  const issued = page.getByRole('row', { name: /iat/ })
  await expect(issued).toContainText('1 Jan 2026, 05:30:00')
  await expect(issued).toContainText('1 Jan 2026, 00:00:00 UTC')

  const token = await tokenInput(page).inputValue()
  const [header, payload = '', signature] = token.split('.')
  const changed = Buffer.from(
    Buffer.from(payload, 'base64url').toString().replace('Alice', 'Alicf'),
  ).toString('base64url')
  await tokenInput(page).fill([header, changed, signature].join('.'))
  await expect(state(page)).toHaveText('Signature invalid')
  await expect(page.getByRole('region', { name: 'Payload' })).toContainText('Alicf')

  await page.getByLabel('Secret for HS256').fill('')
  await expect(state(page)).toHaveText('Decoded, not verified')
  await button(page, 'Clear').click()
  await expect(state(page)).toHaveCount(0)
  await expect(errorMessage(page)).toHaveCount(0)
})

for (const alg of ['RS256', 'ES256']) {
  test(`${alg} with a public key, and a Bearer prefix`, async ({ page }) => {
    const { publicKey, privateKey } = await generateKeyPair(alg, { extractable: true })
    const token = await new SignJWT({ exp: 1000 }).setProtectedHeader({ alg }).sign(privateKey)
    await tokenInput(page).fill(`Bearer ${token}`)
    await expect(state(page)).toHaveText('Decoded, not verified')
    await expect(page.getByRole('heading', { name: 'Times: Expired' })).toBeVisible()

    const keyInput = page.getByLabel(`Public key for ${alg}`)
    await keyInput.fill('nonsense')
    await expect(keyInput).toHaveAttribute('title', /must be PEM or JWK/)
    await expect(keyInput).toHaveClass('invalid')
    await expect(errorMessage(page)).toHaveCount(0)
    await expect(state(page)).toHaveText('Decoded, not verified')
    await keyInput.fill(await exportSPKI(publicKey))
    await expect(state(page)).toHaveText('Signature valid')
    await expect(keyInput).toHaveAttribute('aria-invalid', 'false')
  })
}

test('alg none is not verified, and bad input is underlined', async ({ page }) => {
  await tokenInput(page).fill(new UnsecuredJWT({ sub: '1' }).encode())
  await expect(state(page)).toContainText('Decoded, not verified')
  await expect(state(page)).toContainText('no signature (alg: none)')

  await tokenInput(page).fill('not a token')
  await expect(tokenInput(page)).toHaveAttribute('title', /A JWT has 3 parts/)
  await expect(tokenInput(page)).toHaveClass('invalid')
  await tokenInput(page).fill('Bearer e30.a.')
  await expect(page.locator('.marked-copy .invalid')).toHaveText('a')
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(state(page)).toHaveCount(0)
})

test('token and secret survive switching tools, and never leave the page or get stored', async ({
  page,
}) => {
  const secret = 'secretmarker123secretmarker123secretmarker123'
  const token = await new SignJWT({ sub: '1' })
    .setProtectedHeader({ alg: 'HS256' })
    .sign(new TextEncoder().encode(secret))
  const seen: string[] = []
  page.on('request', (request) => seen.push(request.url(), request.postData() ?? ''))
  page.on('console', (message) => seen.push(message.text()))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))

  await tokenInput(page).fill(token)
  await page.getByLabel('Secret for HS256').fill(secret)
  await expect(state(page)).toHaveText('Signature valid')
  await page.getByRole('link', { name: 'UUID generator' }).click()
  await page.getByRole('link', { name: 'JWT decoder' }).click()
  await expect(tokenInput(page)).toHaveValue(token)
  await expect(state(page)).toHaveText('Signature valid')

  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
  )
  expect(stored).toContain('jwt-decoder')
  const leaks = [...seen, stored].filter((text) => text.includes(secret) || text.includes(token))
  expect(leaks).toEqual([])
  expect(errors).toEqual([])

  await page.reload()
  await expect(tokenInput(page)).toHaveValue('')
})
