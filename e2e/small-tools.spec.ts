import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const select = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })
const underlined = (page: Page) => page.locator('.marked-copy .invalid')
const errorMessage = (page: Page) => page.locator('.message[role=alert]')

test.use({
  timezoneId: 'America/New_York',
  locale: 'en-GB',
  permissions: ['clipboard-read', 'clipboard-write'],
})

test('Base64: text survives encode then decode', async ({ page }) => {
  await page.goto('/base64')
  await expect(field(page, 'Base64 output')).toHaveValue('')
  await field(page, 'Text to encode').fill('नमस्ते 👋')
  const encoded = await field(page, 'Base64 output').inputValue()
  expect(encoded).toBe(Buffer.from('नमस्ते 👋').toString('base64'))

  await field(page, 'Padding').uncheck()
  await expect(field(page, 'Base64 output')).toHaveValue(encoded.replace(/=+$/, ''))

  await select(page, 'Mode').selectOption('Decode')
  await field(page, 'Base64 to decode').fill(encoded)
  await expect(field(page, 'Decoded text')).toHaveValue('नमस्ते 👋')

  await field(page, 'Base64 to decode').fill('a*b')
  await expect(field(page, 'Base64 to decode')).toHaveAttribute('title', /"\*" at character 2/)
  await expect(underlined(page)).toHaveText('*')
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(field(page, 'Decoded text')).toHaveValue('')
  await expect(button(page, 'Copy')).toBeDisabled()
  await button(page, 'Clear').click()
  await expect(underlined(page)).toHaveCount(0)
})

test('Base64: encodes a file that is not text, and rejects a huge one', async ({ page }) => {
  await page.goto('/base64')
  const file = page.locator('input[type=file]')
  await file.setInputFiles({
    name: 'image.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([0xff, 0xfe, 0x00, 0xfb]),
  })
  await expect(field(page, 'Base64 output')).toHaveValue('//4A+w==')
  await expect(page.getByText('File: image.bin (4 bytes)')).toBeVisible()
  await field(page, 'URL-safe').check()
  await expect(field(page, 'Base64 output')).toHaveValue('__4A-w==')

  const downloading = page.waitForEvent('download')
  await button(page, 'Download').click()
  expect(await readFile(await (await downloading).path(), 'utf8')).toBe('__4A-w==')

  await file.setInputFiles({
    name: 'huge.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  })
  await expect(errorMessage(page)).toContainText('"huge.bin" is larger than 10 MB')

  await field(page, 'Text to encode').fill('hi')
  await expect(field(page, 'Base64 output')).toHaveValue('aGk=')
  await expect(errorMessage(page)).toHaveCount(0)
})

test('URL: both modes, and a table with repeated parameters', async ({ page }) => {
  await page.goto('/url')
  await expect(page.getByRole('table')).toHaveCount(0)
  await field(page, 'Text or URL').fill('https://example.com/?tag=a b&tag=c')
  await expect(field(page, 'Result')).toHaveValue(
    'https%3A%2F%2Fexample.com%2F%3Ftag%3Da%20b%26tag%3Dc',
  )
  await select(page, 'Mode').selectOption('Full URL')
  await expect(field(page, 'Result')).toHaveValue('https://example.com/?tag=a%20b&tag=c')
  await expect(page.getByRole('row')).toHaveText(['NameValue', 'taga b', 'tagc'])

  await select(page, 'Action').selectOption('Decode')
  await select(page, 'Mode').selectOption('Component (one value)')
  await field(page, 'Text or URL').fill('https%3A%2F%2Fexample.com%2F%3Fid%3D7')
  await expect(field(page, 'Result')).toHaveValue('https://example.com/?id=7')
  await expect(page.getByRole('row')).toHaveText(['NameValue', 'id7'])

  await field(page, 'Text or URL').fill('100%')
  await expect(field(page, 'Text or URL')).toHaveAttribute('title', /"%" at character 4/)
  await expect(underlined(page)).toHaveText('%')

  // The underline is a copy of the text on top of it, so it must follow wrapping and scrolling.
  const input = field(page, 'Text or URL')
  await input.fill(`${'some words that wrap '.repeat(200)}%`)
  await input.press('End')
  await input.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect(underlined(page)).toBeInViewport()
  const [box, mark] = [await input.boundingBox(), await underlined(page).boundingBox()]
  if (!box || !mark) throw new Error('Not on the page')
  const fromBottom = box.y + box.height - (mark.y + mark.height)
  expect(fromBottom).toBeGreaterThanOrEqual(0)
  expect(fromBottom).toBeLessThan(15)
})

test('Timestamp: shows every zone, and the unit can be overridden', async ({ page }) => {
  await page.goto('/timestamp')
  await expect(errorMessage(page)).toHaveCount(0)
  await field(page, 'Unix time or ISO 8601 date').fill('1767225600')
  await expect(page.getByText('Read as Unix seconds')).toBeVisible()
  const row = (name: string) => page.getByRole('row').filter({ hasText: name })
  await expect(row('IST')).toContainText('Thu, 1 Jan 2026, 05:30:00')
  await expect(row('UTC')).toContainText('Thu, 1 Jan 2026, 00:00:00')
  await expect(row('Browser local (America/New_York)')).toContainText('Wed, 31 Dec 2025, 19:00:00')
  await expect(row('Unix milliseconds')).toContainText('1767225600000')

  await row('ISO 8601').getByRole('button', { name: 'Copy' }).click()
  await expect(row('ISO 8601')).toContainText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('2026-01-01T00:00:00.000Z')

  await select(page, 'Unit of numbers').selectOption('Milliseconds')
  await expect(row('UTC')).toContainText('21 Jan 1970')

  const before = Date.now()
  await button(page, 'Now').click()
  await expect(page.getByText('Read as Unix milliseconds')).toBeVisible()
  const now = Number(await field(page, 'Unix time or ISO 8601 date').inputValue())
  expect(now).toBeGreaterThanOrEqual(before)
  expect(now).toBeLessThanOrEqual(Date.now())

  await field(page, 'Unix time or ISO 8601 date').fill('2026-02-30')
  await expect(field(page, 'Unix time or ISO 8601 date')).toHaveAttribute('title', /does not exist/)
  await expect(field(page, 'Unix time or ISO 8601 date')).toHaveClass('invalid')
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(page.getByRole('table')).toHaveCount(0)
})

test('UUID: generates many, formats and copies them', async ({ page }) => {
  await page.goto('/uuid')
  await field(page, 'How many').fill('1000')
  await page.keyboard.press('Enter')
  const output = field(page, 'Generated UUIDs')
  await expect(output).toHaveValue(
    /^([\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}\n?){1000}$/,
  )
  const first = await output.inputValue()

  await field(page, 'Uppercase').check()
  await field(page, 'Hyphens').uncheck()
  const formatted = first.toUpperCase().replaceAll('-', '')
  await expect(output).toHaveValue(formatted)
  await button(page, 'Copy all').click()
  await expect(page.getByText('Copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(formatted)

  await field(page, 'How many').fill('1001')
  await expect(field(page, 'How many')).toHaveAttribute('title', /from 1 to 1000/)
  await expect(field(page, 'How many')).toHaveClass('invalid')
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(button(page, 'Generate')).toBeDisabled()
  await button(page, 'Clear').click()
  await expect(output).toHaveValue('')
})

for (const [path, name, label, marker] of [
  ['/base64', 'Base64', 'Text to encode', 'marker-text-123'],
  ['/url', 'URL encode/decode', 'Text or URL', 'marker-text-123'],
  ['/timestamp', 'Timestamp converter', 'Unix time or ISO 8601 date', '1712345678'],
] as const) {
  test(`${name}: input survives switching tools, and never leaves the page or gets stored`, async ({
    page,
  }) => {
    const seen: string[] = []
    page.on('request', (request) => seen.push(request.url(), request.postData() ?? ''))
    page.on('console', (message) => seen.push(message.text()))
    await page.goto(path)
    await field(page, label).fill(marker)
    await page.getByRole('link', { name: 'JWT decoder' }).click()
    await expect(field(page, 'Token')).toBeVisible()
    await page.getByRole('link', { name, exact: true }).click()
    await expect(field(page, label)).toHaveValue(marker)

    const stored = await page.evaluate(() =>
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
    )
    expect([...seen, stored].filter((text) => text.includes(marker))).toEqual([])
    await page.reload()
    await expect(field(page, label)).toHaveValue('')
  })
}
