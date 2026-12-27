import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const side = (page: Page, name: 'Left' | 'Right') => page.getByRole('region', { name, exact: true })
const differences = (page: Page) => page.getByRole('region', { name: 'Differences' })
const status = (page: Page) =>
  page.locator('.toolbar', { has: button(page, 'Next difference') }).getByRole('status')
const errorMessage = (page: Page) => page.locator('.message[role=alert]')
const staleNote = (page: Page) => page.getByText('Input changed since the last run')

async function fill(page: Page, left: string, right: string) {
  for (const [name, content] of [
    ['Left', left],
    ['Right', right],
  ] as const) {
    await side(page, name)
      .locator('input[type=file]')
      .setInputFiles({
        name: 'data.json',
        mimeType: 'application/json',
        buffer: Buffer.from(content),
      })
    await expect(side(page, name).locator('.view-lines')).not.toHaveText('')
  }
}

async function compare(page: Page, left: string, right: string) {
  await fill(page, left, right)
  await button(page, 'Compare').click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/json-compare')
  await expect(page.locator('.monaco-editor[role=code]')).toHaveCount(2)
})

test('different key order and spacing is no difference', async ({ page }) => {
  await compare(page, '{"a":1,"b":[1,2]}', '{ "b": [1,\n 2],\n "a": 1 }')
  await expect(status(page)).toHaveText('No differences')
})

test('an added last field is one added line', async ({ page }) => {
  await compare(page, '{"a":1}', '{"a":1,"b":2}')
  await expect(status(page)).toHaveText('1 difference')
  await expect(differences(page).locator('.editor.original .line-delete')).toHaveCount(0)
  await expect(differences(page).locator('.editor.modified .line-insert').first()).toBeVisible()
})

test('options apply at once and are remembered', async ({ page }) => {
  await compare(page, '{"t":1,"x":[1,2]}', '{"t":2,"x":[2,1]}')
  await expect(status(page)).toHaveText(/^\d+ differences$/)
  await page.getByLabel('Ignore array order').check()
  await expect(status(page)).toHaveText('1 difference')
  await page.getByLabel('Ignore fields').fill('t, other')
  await expect(status(page)).toHaveText('No differences')
  await expect(staleNote(page)).toBeHidden()

  await page.reload()
  await expect(page.getByLabel('Ignore array order')).toBeChecked()
  await expect(page.getByLabel('Ignore fields')).toHaveValue('t, other')
  await expect(side(page, 'Left').locator('.view-lines')).toHaveText('')
})

test('wrong JSON is underlined in its side, and cannot be compared until it is fixed', async ({
  page,
}) => {
  await fill(page, '[1]', '[1,\n2 3]')
  await expect(side(page, 'Right').locator('.squiggly-error')).toBeVisible()
  await expect(side(page, 'Left').locator('.squiggly-error')).toHaveCount(0)
  await expect(button(page, 'Compare')).toBeDisabled()
  await expect(button(page, 'Compare')).toHaveAttribute(
    'title',
    'Fix the error on line 2 first (right side)',
  )
  await expect(errorMessage(page)).toHaveCount(0)

  await compare(page, '[1]', '[1]')
  await expect(page.locator('.squiggly-error')).toHaveCount(0)
  await expect(status(page)).toHaveText('No differences')
})

test('the result cannot be edited', async ({ page }) => {
  await compare(page, '[1]', '[2]')
  await expect(status(page)).toHaveText('1 difference')
  for (const name of ['original', 'modified']) {
    await differences(page).locator(`.editor.${name} .view-lines`).click()
    await page.keyboard.type('zzz')
  }
  await expect(differences(page).locator('.monaco-diff-editor')).not.toContainText('zzz')
})

test('sample, stale note, swap and clear', async ({ page }) => {
  await button(page, 'Load sample').click()
  await button(page, 'Compare').click()
  await expect(status(page)).toHaveText(/^\d+ differences$/)
  await button(page, 'Swap sides').click()
  await expect(side(page, 'Left')).toContainText('b-202')
  await expect(differences(page).locator('.editor.original')).toContainText('b-202')
  await expect(staleNote(page)).toBeHidden()

  await fill(page, '[1]', '[2]')
  await expect(staleNote(page)).toBeVisible()
  await button(page, 'Clear').click()
  await expect(differences(page)).toHaveCount(0)
  await button(page, 'Compare').click()
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(status(page)).toHaveText('')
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

  await fill(page, `["${marker}`, '[]')
  await expect(side(page, 'Left').locator('.squiggly-error')).toBeVisible()
  await compare(page, `{"${marker}":"https://example.com/${marker}"}`, '{}')
  await expect(status(page)).toHaveText(/difference/)
  await page.getByLabel('Ignore array order').check()
  await page.getByRole('link', { name: 'UUID generator' }).click()
  await page.getByRole('link', { name: 'JSON compare' }).click()
  await expect(side(page, 'Left')).toContainText(marker)
  await expect(status(page)).toHaveText(/difference/)

  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
  )
  expect(stored).toContain('ignoreArrayOrder')
  expect([...seen, stored].filter((text) => text.includes(marker))).toEqual([])
  expect(errors).toEqual([])
})
