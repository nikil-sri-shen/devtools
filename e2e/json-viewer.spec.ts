import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const tree = (page: Page) => page.getByRole('tree')
const rows = (page: Page) => page.getByRole('treeitem')
const selected = (page: Page) => page.getByRole('treeitem', { selected: true })
const search = (page: Page) => page.getByRole('searchbox')
const errorMessage = (page: Page) => page.locator('.message[role=alert]')
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

async function openFile(page: Page, content: string) {
  await page.locator('input[type=file]').setInputFiles({
    name: 'data.json',
    mimeType: 'application/json',
    buffer: Buffer.from(content),
  })
}

test.use({ locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] })

test.beforeEach(async ({ page }) => {
  await page.goto('/json-viewer')
  await expect(page.locator('.monaco-editor[role=code]')).toHaveCount(1)
})

test('search, then copy the path and the value', async ({ page }) => {
  await expect(tree(page)).toHaveCount(0)
  await expect(errorMessage(page)).toHaveCount(0)
  await button(page, 'Load sample').click()
  await expect(rows(page).first()).toContainText('{ 2 keys }')
  await button(page, 'Collapse all').click()
  await expect(rows(page)).toHaveCount(3)

  // Enter works before the search has caught up with the typing.
  await search(page).fill('FAILED')
  await search(page).press('Enter')
  await expect(selected(page)).toContainText('status: "failed"')
  await expect(page.getByText('1 of 1')).toBeVisible()
  await button(page, 'Copy path').click()
  await expect.poll(() => clipboard(page)).toBe('orders[1].payment.status')
  await button(page, 'Copy value').click()
  await expect.poll(() => clipboard(page)).toBe('failed')

  await search(page).fill('id')
  await expect(page.getByText('3 found')).toBeVisible() // "paid" too
  await search(page).press('Enter')
  await search(page).press('Shift+Enter')
  await expect(page.getByText('3 of 3')).toBeVisible()
  await button(page, 'Copy value').click()
  await expect.poll(() => clipboard(page)).toBe('12345678901234567891')

  await search(page).fill('zzz')
  await expect(page.getByText('No matches')).toBeVisible()
  await expect(button(page, 'Next')).toBeDisabled()
})

test('the mouse and the keyboard open, close and select', async ({ page }) => {
  await openFile(page, '{"a":{"b":[1,2]},"c":3}')
  await expect(rows(page)).toHaveCount(6)
  await rows(page).filter({ hasText: 'a: ' }).locator('.tree-arrow').click()
  await expect(rows(page)).toHaveCount(3)
  await expect(selected(page)).toHaveAttribute('aria-expanded', 'false')

  await tree(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect(rows(page)).toHaveCount(6)
  await page.keyboard.press('ArrowRight')
  await expect(selected(page)).toContainText('b: [ 2 items ]')
  await page.keyboard.press('End')
  await expect(selected(page)).toContainText('c: 3')
  await page.keyboard.press('ArrowLeft')
  await expect(selected(page)).toContainText('{ 2 keys }')
  await expect(button(page, 'Copy path')).toBeDisabled()
  await rows(page).filter({ hasText: 'b: ' }).dblclick()
  await expect(rows(page)).toHaveCount(4)
})

test('bad JSON shows its place, and repeated keys show a warning', async ({ page }) => {
  await openFile(page, '{"a":1\n"b":2}')
  await expect(errorMessage(page)).toContainText('Line 1, column 7')
  await expect(tree(page)).toHaveCount(0)
  await openFile(page, '{"a":1,"a":2}')
  await expect(errorMessage(page)).toHaveCount(0)
  await expect(page.getByText('Key "a" is repeated on line 1')).toBeVisible()
  await expect(rows(page)).toHaveCount(3)
  await button(page, 'Clear').click()
  await expect(tree(page)).toHaveCount(0)
})

for (const [name, content, lastRow] of [
  [
    'objects',
    JSON.stringify(
      Array.from({ length: 48_000 }, (_, id) => ({
        id,
        name: `user ${id}`,
        email: `user${id}@example.com`,
        tags: ['a', 'b'],
        address: { city: 'X', pin: '1' },
      })),
    ),
    'pin: "1"',
  ],
  // So many rows that the full height is more than a browser allows.
  ['numbers', `[${'0,'.repeat(2_500_000)}7]`, '2500000: 7'],
] as const) {
  test(`5 MB of ${name} opens, expands and scrolls without freezing`, async ({ page }) => {
    expect(content.length).toBeGreaterThan(5_000_000)
    await page.evaluate(() => {
      const times: number[] = []
      Object.assign(window, { times })
      new PerformanceObserver((list) => {
        times.push(...list.getEntries().map(({ duration }) => duration))
      }).observe({ entryTypes: ['longtask'] })
    })
    await openFile(page, content)
    await expect(rows(page).first()).toContainText('items ]', { timeout: 10_000 })
    await button(page, 'Expand all').click()
    await tree(page).focus()
    await page.keyboard.press('End')
    await expect(selected(page)).toContainText(lastRow)
    await expect(selected(page)).toBeInViewport()
    await page.keyboard.press('ArrowUp')
    await expect(selected(page)).toBeInViewport()
    await page.keyboard.press('Home')
    await expect(selected(page)).toContainText('items ]')
    await expect(selected(page)).toBeInViewport()
    expect(await rows(page).count()).toBeLessThan(100)

    const longest = await page.evaluate(() =>
      Math.max(0, ...(window as unknown as { times: number[] }).times),
    )
    console.log(`Longest pause with 5 MB of ${name}: ${Math.round(longest)} ms`)
    expect(longest).toBeLessThan(2000)
  })
}

test('text and open rows survive switching tools, and never leave the page or get stored', async ({
  page,
}) => {
  const seen: string[] = []
  page.on('request', (request) => seen.push(request.url(), request.postData() ?? ''))
  page.on('console', (message) => seen.push(message.text()))
  await openFile(page, '{"marker123":{"x":1},"y":2}')
  await expect(rows(page)).toHaveCount(4)
  await rows(page).filter({ hasText: 'marker123' }).dblclick()
  await search(page).fill('marker123')
  await expect(rows(page)).toHaveCount(3)

  await page.getByRole('link', { name: 'UUID generator' }).click()
  await page.getByRole('link', { name: 'JSON viewer' }).click()
  await expect(rows(page)).toHaveCount(3)
  await expect(search(page)).toHaveValue('marker123')

  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie]),
  )
  expect([...seen, stored].filter((text) => text.includes('marker123'))).toEqual([])
  await page.reload()
  await expect(page.locator('.monaco-editor[role=code]')).toHaveCount(1)
  await expect(tree(page)).toHaveCount(0)
})
