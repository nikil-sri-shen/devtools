import { expect, test, type Page } from '@playwright/test'

const menu = (page: Page, name = 'Open output in') => page.getByRole('combobox', { name })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const go = (page: Page, name: string) => page.getByRole('link', { name, exact: true }).click()

test('an output opens in every other tool that takes text', async ({ page }) => {
  await page.goto('/base64')
  await expect(menu(page)).toBeVisible()
  const text = '{"marker":1}'
  await page.getByRole('combobox', { name: 'Mode' }).selectOption('Decode')
  await expect(menu(page)).toBeDisabled()
  await field(page, 'Base64 to decode').fill(Buffer.from(text).toString('base64'))

  const checks: Record<string, () => Promise<void>> = {
    'JSON formatter': () => expect(region(page, 'Input')).toContainText(text),
    'JSON viewer': () => expect(page.getByRole('treeitem')).toHaveCount(2),
    'JSON compare (left)': () => expect(region(page, 'Left')).toContainText(text),
    'JSON compare (right)': () => expect(region(page, 'Right')).toContainText(text),
    'Text compare (left)': () => expect(page.locator('.editor.original')).toContainText(text),
    'Text compare (right)': () => expect(page.locator('.editor.modified')).toContainText(text),
    'URL (encode)': () => expect(field(page, 'Result')).toHaveValue('%7B%22marker%22%3A1%7D'),
    'URL (decode)': () => expect(field(page, 'Result')).toHaveValue(text),
    'JWT decoder': () => expect(field(page, 'Token')).toHaveValue(text),
    'Timestamp converter': () =>
      expect(field(page, 'Unix time or ISO 8601 date')).toHaveValue(text),
  }
  await expect(menu(page).getByRole('option')).toHaveText(Object.keys(checks))
  for (const [name, check] of Object.entries(checks)) {
    await menu(page).selectOption(name)
    await check()
    expect(page.url()).not.toContain('marker')
    await go(page, 'Base64')
    await expect(field(page, 'Decoded text')).toHaveValue(text)
  }
})

test('a JWT payload opens in the viewer, and one of its values in the timestamp converter', async ({
  page,
}) => {
  await page.goto('/jwt-decoder')
  await page.getByRole('button', { name: 'Load sample' }).click()
  await menu(page, 'Open payload in').selectOption('JSON viewer')
  await page.getByRole('treeitem').filter({ hasText: 'iat: ' }).click()
  await menu(page, 'Open value in').selectOption('Timestamp converter')
  await expect(page.getByRole('row').filter({ hasText: 'ISO 8601' })).toContainText(
    '2026-01-01T00:00:00.000Z',
  )
})

test('opening in Base64 replaces its mode, text and file', async ({ page }) => {
  await page.goto('/base64')
  await page.locator('input[type=file]').setInputFiles({
    name: 'old.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([1, 2, 3]),
  })
  await expect(page.getByText('File: old.bin')).toBeVisible()
  await go(page, 'URL encode/decode')
  await field(page, 'Text or URL').fill('aGk')
  await menu(page).selectOption('Base64 (encode)')
  await expect(page.getByText('File: old.bin')).toHaveCount(0)
  await expect(field(page, 'Base64 output')).toHaveValue('YUdr')
  await go(page, 'URL encode/decode')
  await menu(page).selectOption('Base64 (decode)')
  await expect(field(page, 'Decoded text')).toHaveValue('hi')
})
