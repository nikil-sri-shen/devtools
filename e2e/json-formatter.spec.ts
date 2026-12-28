import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const editor = (page: Page) => page.getByRole('region', { name: 'JSON', exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
// Monaco adds empty alert elements of its own.
const errorMessage = (page: Page) => page.locator('.message[role=alert]')

async function openFile(page: Page, content: string | Buffer) {
  await page.locator('input[type=file]').setInputFiles({
    name: 'data.json',
    mimeType: 'application/json',
    buffer: Buffer.from(content),
  })
}

/** The exact output text, taken from the downloaded file. */
async function downloadOutput(page: Page) {
  const download = page.waitForEvent('download')
  await button(page, 'Download').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('formatted.json')
  return readFile(await file.path(), 'utf8')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/json-formatter')
  await expect(page.locator('.monaco-editor[role=code]')).toHaveCount(1)
})

test('format, minify and sort replace the text in the editor', async ({ page }) => {
  await expect(button(page, 'Download')).toBeDisabled()
  await openFile(page, '{"b":12345678901234567890,"a":1}')
  await expect(editor(page)).toContainText('12345678901234567890')

  await button(page, 'Format').click()
  await expect(editor(page).locator('.view-line')).toHaveCount(4)
  expect(await downloadOutput(page)).toBe('{\n  "b": 12345678901234567890,\n  "a": 1\n}')

  await page.getByLabel('Sort keys').check()
  await button(page, 'Minify').click()
  await expect(editor(page).locator('.view-line')).toHaveCount(1)
  expect(await downloadOutput(page)).toBe('{"a":1,"b":12345678901234567890}')
})

for (const [name, lineEnding] of [
  ['Unix', '\n'],
  ['Windows', '\r\n'],
] as const) {
  test(`undo brings back the text from before Format, ${name} line endings`, async ({ page }) => {
    const text = `{"b":1,${lineEnding}"a":2}`
    await openFile(page, text)
    await expect(editor(page).locator('.view-line')).toHaveCount(2)
    await page.getByLabel('Sort keys').check()
    await button(page, 'Format').click()
    await expect(editor(page).locator('.view-line')).toHaveCount(4)

    await editor(page).locator('.view-lines').click()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(editor(page).locator('.view-line')).toHaveCount(2)
    expect(await downloadOutput(page)).toBe(text)
  })
}

test('a long text is shown from its start after Format', async ({ page }) => {
  await openFile(page, JSON.stringify(Array.from({ length: 500 }, (_, id) => `item ${id}`)))
  const firstItem = editor(page).getByText('"item 0"')
  await expect(firstItem).toBeInViewport()
  // Not a click: when Playwright retries one, it scrolls this very long line in a way that stays.
  await editor(page).getByRole('textbox').first().focus()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')
  await expect(firstItem).not.toBeInViewport()
  await button(page, 'Format').click()
  await expect(firstItem).toBeInViewport()
})

test('wrong JSON is underlined while typing, and cannot be formatted until it is fixed', async ({
  page,
}) => {
  const underline = editor(page).locator('.squiggly-error')
  await editor(page).locator('.view-lines').click()
  await page.keyboard.type('[1 2')
  await expect(underline).toBeVisible()
  await expect(button(page, 'Format')).toBeDisabled()
  await expect(button(page, 'Minify')).toBeDisabled()
  await expect(button(page, 'Format')).toHaveAttribute('title', 'Fix the error on line 1 first')
  await expect(errorMessage(page)).toHaveCount(0)

  await page.keyboard.press('Backspace')
  await page.keyboard.type(', 2')
  await expect(underline).toBeVisible()
  await page.keyboard.type(']')
  await expect(underline).toHaveCount(0)
  await button(page, 'Format').click()
  await expect(editor(page).locator('.view-line')).toHaveCount(4)

  await button(page, 'Clear').click()
  await expect(button(page, 'Format')).toBeEnabled()
  await expect(button(page, 'Copy')).toBeDisabled()
})

test('a comma after the last field is underlined, and pointing at it shows why', async ({
  page,
}) => {
  await openFile(page, '{\n  "a": 1,\n}')
  const underline = editor(page).locator('.squiggly-error')
  await expect(underline).toBeVisible()
  const line = await editor(page).locator('.view-line', { hasText: '"a"' }).boundingBox()
  const place = await underline.boundingBox()
  expect(Math.abs((place?.y ?? 0) - (line?.y ?? 0))).toBeLessThan(5)
  await underline.hover({ force: true }) // The text is drawn on top of it.
  await expect(page.getByText('Remove this comma')).toBeVisible()
})

test('an error at the end of the text is underlined, without moving the view of someone typing', async ({
  page,
}) => {
  await openFile(page, `[${'\n1,'.repeat(300)}\n1]`)
  await expect(editor(page)).toContainText('1,')
  await editor(page).locator('.view-lines').click()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home')
  await page.keyboard.type('[')
  await expect(button(page, 'Format')).toBeDisabled()
  await expect(editor(page).locator('.view-line', { hasText: /^\[\[$/ })).toBeInViewport()

  // Another tool and back: nobody is typing now, so the error is shown.
  await page.getByRole('link', { name: 'UUID generator' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'UUID generator' })).toBeVisible()
  await page.getByRole('link', { name: 'JSON formatter' }).click()
  await expect(editor(page).locator('.squiggly-error')).toBeInViewport()
})

test('warns about repeated keys', async ({ page }) => {
  await openFile(page, '{"a":1,\n"a":2}')
  await expect(editor(page)).toContainText('"a":2')
  await button(page, 'Minify').click()
  await expect(page.getByText('Key "a" is repeated on line 1.')).toBeVisible()
  expect(await downloadOutput(page)).toBe('{"a":1,"a":2}')
})

test('a file that is not text shows an error', async ({ page }) => {
  await openFile(page, Buffer.from([0xff, 0xfe, 0x00]))
  await expect(errorMessage(page)).toContainText('"data.json" is not a UTF-8 text file.')
})

test('copy', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openFile(page, '[1, 2]')
  await expect(editor(page)).toContainText('[1, 2]')
  await button(page, 'Minify').click()
  await button(page, 'Copy').click()
  await expect(button(page, 'Copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('[1,2]')

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'))
  })
  await button(page, 'Copy').click()
  await expect(page.getByText('Could not copy.')).toBeVisible()
})

test('text survives switching tools, and only preferences survive a refresh', async ({ page }) => {
  await page.getByLabel('Indent').selectOption('4 spaces')
  await openFile(page, '["keep me"]')
  await expect(editor(page)).toContainText('keep me')
  await button(page, 'Format').click()

  await page.getByRole('link', { name: 'Base64' }).click()
  await expect(page.getByLabel('Text to encode')).toBeVisible()
  await page.getByRole('link', { name: 'JSON formatter' }).click()
  await expect(editor(page)).toContainText('keep me')

  await page.reload()
  await expect(page.locator('.monaco-editor[role=code]')).toHaveCount(1)
  await expect(page.getByLabel('Indent')).toHaveValue('4')
  await expect(editor(page).locator('.view-lines')).toHaveText('')
})

test('search and find both work from inside the editor', async ({ page }) => {
  for (const shortcut of ['Control+k', 'Meta+k']) {
    await editor(page).locator('.view-lines').click()
    await page.keyboard.press(shortcut)
    await expect(page.getByRole('combobox', { name: 'Search tools' })).toBeFocused()
    await page.keyboard.press('Escape')
  }
  await editor(page).locator('.view-lines').click()
  await page.keyboard.press('ControlOrMeta+f')
  await expect(editor(page).getByRole('dialog', { name: /find/i })).toBeVisible()
})

test('tool input never leaves the page or gets stored', async ({ page }) => {
  const marker = 'secretmarker123'
  const seen: string[] = []
  page.on('request', (request) => seen.push(request.url(), request.postData() ?? ''))
  page.on('console', (message) => seen.push(message.text()))
  page.on('pageerror', (error) => seen.push(String(error)))

  await editor(page).locator('.view-lines').click()
  await page.keyboard.type(`["${marker}`)
  await expect(editor(page)).toContainText(marker)
  await expect(editor(page).locator('.squiggly-error')).toBeVisible()
  await openFile(page, `{"${marker}":"https://example.com/${marker}"}`)
  await expect(editor(page)).toContainText('example.com')
  await button(page, 'Format').click()
  await expect(editor(page)).toContainText(marker)
  await page.getByRole('link', { name: 'UUID generator' }).click()
  await page.getByRole('link', { name: 'JSON formatter' }).click()
  await expect(editor(page)).toContainText(marker)

  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
  )
  expect(stored).toContain('json-formatter')
  expect([...seen, stored].filter((text) => text.includes(marker))).toEqual([])
})

test('the bar below shows the state, and an error in it goes to its place', async ({ page }) => {
  await expect(page.getByText('Paste JSON or drop a file here')).toBeVisible()
  await openFile(page, '[1,\n2]')
  await expect(page.getByText('Valid JSON')).toBeVisible()
  await expect(page.getByText('2 lines · 6 B')).toBeVisible()

  await openFile(page, `[${'\n1,'.repeat(300)}\n1 1]`)
  await expect(page.getByText('Valid JSON')).toHaveCount(0)
  await editor(page).locator('.view-lines').click()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home')
  await expect(editor(page).locator('.squiggly-error')).toHaveCount(0)
  await button(page, 'Error on line 302').click()
  await expect(editor(page).locator('.squiggly-error')).toBeInViewport()
})

test('a dropped file is opened, and one dropped outside does nothing', async ({ page }) => {
  const drop = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File(['["dropped"]'], 'data.json'))
      const options = { dataTransfer, bubbles: true, cancelable: true }
      element.dispatchEvent(new DragEvent('dragover', options))
      return element.dispatchEvent(new DragEvent('drop', options))
    })
  // False means that the browser does not open the file in place of the site.
  expect(await drop('h1')).toBe(false)
  await expect(editor(page)).not.toContainText('dropped')
  expect(await drop('.monaco-editor .view-lines')).toBe(false)
  await expect(editor(page)).toContainText('dropped')
  await expect(page.locator('.drop-target')).toHaveCount(0)
})

test('the editor fills the window without scrolling the page', async ({ page }) => {
  for (const height of [600, 1000]) {
    await page.setViewportSize({ width: 1280, height })
    await expect
      .poll(async () => {
        const box = await editor(page).boundingBox()
        return box ? Math.round(height - box.y - box.height) : -1
      })
      .toBe(16)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
  }
})

test('fast typing is never replaced by older text', async ({ page }) => {
  await editor(page).locator('.view-lines').click()
  const text = 'the quick brown fox jumps over the lazy dog '.repeat(4)
  await page.keyboard.type(text)
  expect(await downloadOutput(page)).toBe(text)
})
