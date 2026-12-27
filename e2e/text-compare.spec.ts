import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const side = (page: Page, name: 'Left' | 'Right') => page.getByRole('region', { name, exact: true })
const editor = (page: Page, name: 'Left' | 'Right') =>
  page.locator(
    name === 'Left'
      ? '.monaco-diff-editor .editor.original'
      : '.monaco-diff-editor .editor.modified',
  )
const status = (page: Page) =>
  page.locator('.toolbar', { has: button(page, 'Next difference') }).getByRole('status')

async function open(page: Page, name: 'Left' | 'Right', content: string | Buffer) {
  await side(page, name)
    .locator('input[type=file]')
    .setInputFiles({ name: 'data.txt', mimeType: 'text/plain', buffer: Buffer.from(content) })
}

async function compare(page: Page, left: string, right: string) {
  await open(page, 'Left', left)
  await open(page, 'Right', right)
}

async function download(page: Page, name: 'Left' | 'Right') {
  const event = page.waitForEvent('download')
  await side(page, name).getByRole('button', { name: 'Download' }).click()
  const file = await event
  expect(file.suggestedFilename()).toBe(`${name.toLowerCase()}.txt`)
  return readFile(await file.path(), 'utf8')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/text-compare')
  await expect(page.locator('.monaco-diff-editor')).toBeVisible()
})

test('starts empty, without a message', async ({ page }) => {
  await expect(status(page)).toHaveText('')
  await expect(button(page, 'Next difference')).toBeDisabled()
})

test('both sides can be typed in, and changed characters are marked', async ({ page }) => {
  await editor(page, 'Left').locator('.view-lines').click()
  await page.keyboard.type('one two')
  await editor(page, 'Right').locator('.view-lines').click()
  await page.keyboard.type('one six')
  await expect(status(page)).toHaveText('1 difference')
  await expect(editor(page, 'Left').locator('.char-delete').first()).toBeVisible()
  await expect(editor(page, 'Right').locator('.char-insert').first()).toBeVisible()
  expect(await download(page, 'Left')).toBe('one two')
  expect(await download(page, 'Right')).toBe('one six')
})

test('options change the result and are remembered', async ({ page }) => {
  await compare(page, 'Hello  World\nsame', 'hello world \nsame')
  await expect(status(page)).toHaveText('1 difference')
  await page.getByLabel('Ignore whitespace').check()
  await expect(status(page)).toHaveText('1 difference')
  await page.getByLabel('Ignore case').check()
  await expect(status(page)).toHaveText('No differences')
  await expect(editor(page, 'Right').locator('.char-insert')).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel('Ignore whitespace')).toBeChecked()
  await expect(page.getByLabel('Ignore case')).toBeChecked()
  await expect(status(page)).toHaveText('')
})

test('the options work when another editor was opened first', async ({ page }) => {
  await page.goto('/json-formatter')
  await expect(page.locator('.monaco-editor[role=code]')).toHaveCount(1)
  await page.getByRole('link', { name: 'Text compare' }).click()
  await page.getByLabel('Ignore case').check()
  await compare(page, 'ABC', 'abc')
  await expect(status(page)).toHaveText('No differences')
})

test('next and previous move through the differences and wrap around', async ({ page }) => {
  const lines = Array.from({ length: 300 }, (_, index) => `line ${index + 1}`)
  const right = lines.map((line, index) => (index === 149 ? 'middle change' : line))
  right[0] = 'first change'
  right.pop()
  await compare(page, lines.join('\n'), right.join('\n'))
  await expect(status(page)).toHaveText('3 differences')

  await button(page, 'Next difference').click()
  await expect(status(page)).toHaveText('Difference 1 of 3')
  await button(page, 'Next difference').click()
  await expect(status(page)).toHaveText('Difference 2 of 3')
  await expect(editor(page, 'Right')).toContainText('middle change')
  await expect(editor(page, 'Left').getByText('line 150', { exact: true })).toBeVisible()
  await button(page, 'Next difference').click()
  await expect(status(page)).toHaveText('Difference 3 of 3')
  await expect(editor(page, 'Left').getByText('line 300', { exact: true })).toBeVisible()
  await button(page, 'Next difference').click()
  await expect(status(page)).toHaveText('Difference 1 of 3')
  await button(page, 'Previous difference').click()
  await expect(status(page)).toHaveText('Difference 3 of 3')
})

test('swap, sample and clear', async ({ page }) => {
  await compare(page, 'left\r\ntext', 'right\ntext')
  await button(page, 'Swap sides').click()
  await expect(editor(page, 'Left')).toContainText('right')
  expect(await download(page, 'Left')).toBe('right\ntext')
  expect(await download(page, 'Right')).toBe('left\r\ntext')

  await button(page, 'Load sample').click()
  await expect(status(page)).toHaveText(/^\d+ differences$/)
  await button(page, 'Clear').click()
  await expect(status(page)).toHaveText('')
  await expect(side(page, 'Left').getByRole('button', { name: 'Copy' })).toBeDisabled()
})

test('says when only the line endings differ', async ({ page }) => {
  await compare(page, 'a\r\nb', 'a\nb')
  await expect(status(page)).toHaveText('No differences, except the line endings (CRLF and LF)')
  await page.getByLabel('Ignore whitespace').check()
  await expect(status(page)).toHaveText('No differences')
})

test('a file that is not text shows an error', async ({ page }) => {
  await open(page, 'Left', Buffer.from([0xff, 0xfe, 0x00]))
  await expect(page.locator('.message[role=alert]')).toContainText('is not a UTF-8 text file.')
})

test('text survives switching tools, and never leaves the page or gets stored', async ({
  page,
}) => {
  const marker = 'secretmarker123'
  const seen: string[] = []
  page.on('request', (request) => seen.push(request.url(), request.postData() ?? ''))
  page.on('console', (message) => seen.push(message.text()))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))

  await compare(page, `${marker} https://example.com/${marker}`, `${marker} b`)
  await page.getByLabel('Ignore case').check()
  await expect(status(page)).toHaveText('1 difference')
  await page.getByRole('link', { name: 'UUID generator' }).click()
  await page.getByRole('link', { name: 'Text compare' }).click()
  await expect(status(page)).toHaveText('1 difference')
  await expect(editor(page, 'Left')).toContainText(marker)

  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
  )
  expect(stored).toContain('ignoreCase')
  expect([...seen, stored].filter((text) => text.includes(marker))).toEqual([])
  expect(errors).toEqual([])
})
