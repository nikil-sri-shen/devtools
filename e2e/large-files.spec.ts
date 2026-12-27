import { expect, test, type Page } from '@playwright/test'
import { expectNoFreeze, recordPauses } from './pauses'

const users = (changedCity: string) =>
  Array.from({ length: 48_000 }, (_, id) => ({
    id,
    name: `user ${id}`,
    email: `user${id}@example.com`,
    tags: ['b', 'a'],
    address: { city: id % 10_000 === 7 ? changedCity : 'X', pin: '1' },
  }))
const left = JSON.stringify(users('X'))
const right = JSON.stringify(users('Y'))
const indented = (text: string) => JSON.stringify(JSON.parse(text), null, 1)

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const slow = { timeout: 15_000 }

async function openFile(page: Page, content: string, index = 0) {
  await page
    .locator('input[type=file]')
    .nth(index)
    .setInputFiles({ name: 'large.json', mimeType: 'text/plain', buffer: Buffer.from(content) })
}

async function start(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' })
  await recordPauses(page)
}

test('JSON formatter with 5 MB', async ({ page }) => {
  expect(left.length).toBeGreaterThan(5_000_000)
  await start(page, '/json-formatter')
  await openFile(page, left)
  const editor = page.getByRole('region', { name: 'JSON', exact: true })
  await expect(editor).toContainText('user 0')
  await expectNoFreeze(page, 'formatter open')
  await button(page, 'Format').click()
  await expect(editor.locator('.view-line', { hasText: /^\[$/ })).toBeVisible(slow)
  await expectNoFreeze(page, 'formatter format')

  await editor.locator('.view-lines').click()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home')
  await page.keyboard.type('7')
  await expect(editor.locator('.view-line', { hasText: /^7\[$/ })).toBeVisible()
  await expectNoFreeze(page, 'formatter typing')
})

test('JSON compare with 5 MB on each side', async ({ page }) => {
  await start(page, '/json-compare')
  await openFile(page, left, 0)
  await openFile(page, right, 1)
  await expectNoFreeze(page, 'JSON compare open')
  await button(page, 'Compare').click()
  await expect(page.getByText('5 differences')).toBeVisible(slow)
  await expectNoFreeze(page, 'JSON compare')

  await page.getByLabel('Ignore fields').pressSequentially('city')
  await expect(page.getByText('No differences')).toBeVisible(slow)
  await expectNoFreeze(page, 'JSON compare typing in ignore fields')
})

test('Text compare with 5 MB on each side', async ({ page }) => {
  await start(page, '/text-compare')
  await openFile(page, indented(left), 0)
  await openFile(page, indented(right), 1)
  await expect(page.getByText('5 differences')).toBeVisible(slow)
  await expectNoFreeze(page, 'text compare')
})

test('Base64 and URL with 5 MB', async ({ page }) => {
  await start(page, '/base64')
  await openFile(page, left)
  await expect(field(page, 'Base64 output')).not.toHaveValue('', slow)
  await expectNoFreeze(page, 'Base64')

  await start(page, '/url')
  await openFile(page, left)
  await expect(field(page, 'Result')).not.toHaveValue('', slow)
  await expectNoFreeze(page, 'URL')
})
