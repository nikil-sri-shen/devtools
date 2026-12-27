import { expect, test } from '@playwright/test'

const pages = [
  ['/json-formatter', 'JSON formatter'],
  ['/json-viewer', 'JSON viewer'],
  ['/json-compare', 'JSON compare'],
  ['/text-compare', 'Text compare'],
  ['/base64', 'Base64'],
  ['/url', 'URL encode/decode'],
  ['/jwt-decoder', 'JWT decoder'],
  ['/timestamp', 'Timestamp converter'],
  ['/uuid', 'UUID generator'],
] as const

test('every tool opens by direct URL and after a refresh', async ({ page }) => {
  for (const [path, name] of pages) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
    await expect(page).toHaveTitle(`${name} - DevTools`)
  }
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'UUID generator' })).toBeVisible()
})

test('the sidebar opens a tool, and / returns to it', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/json-formatter')
  await page.getByRole('link', { name: 'JWT decoder' }).click()
  await expect(page).toHaveURL('/jwt-decoder')
  await expect(page).toHaveTitle('JWT decoder - DevTools')

  await page.goto('/')
  await expect(page).toHaveURL('/jwt-decoder')
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({
    'devtools:last-tool': 'jwt-decoder',
  })
})

for (const shortcut of ['Control+k', 'Meta+k']) {
  test(`${shortcut} search works with only the keyboard`, async ({ page }) => {
    await page.goto('/uuid')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.keyboard.press(shortcut)
    const input = page.getByRole('combobox', { name: 'Search tools' })
    await expect(input).toBeFocused()

    await page.keyboard.type('minify')
    await expect(page.getByRole('dialog').getByRole('option', { selected: true })).toHaveText(
      'JSON minify',
    )
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/json-formatter')
    await expect(input).toBeHidden()
  })
}

test('search arrows, no match, Escape and clearing', async ({ page }) => {
  await page.goto('/uuid')
  await page.getByRole('button', { name: /Search tools/ }).click()
  const input = page.getByRole('combobox', { name: 'Search tools' })
  const selected = page.getByRole('dialog').getByRole('option', { selected: true })

  await expect(selected).toHaveText('JSON formatter')
  await page.keyboard.press('ArrowUp')
  await expect(selected).toHaveText('UUID generator')
  await page.keyboard.press('ArrowDown')
  await expect(selected).toHaveText('JSON formatter')

  await input.fill('zzz')
  await expect(page.getByText('No tools found')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(input).toBeHidden()

  await page.keyboard.press('Control+k')
  await expect(input).toHaveValue('')
  await page.getByRole('option', { name: 'Base64' }).click()
  await expect(page).toHaveURL('/base64')
})

test('an unknown URL shows not found', async ({ page }) => {
  await page.goto('/nope')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Tools' })).toBeVisible()
})

test('nothing is requested from another origin', async ({ page, baseURL }) => {
  const urls: string[] = []
  page.on('request', (request) => urls.push(request.url()))
  for (const [path] of pages) await page.goto(path, { waitUntil: 'networkidle' })
  expect(urls.length).toBeGreaterThan(0)
  expect(urls.filter((url) => !url.startsWith(`${baseURL}/`) && !url.startsWith('data:'))).toEqual(
    [],
  )
})

test('the editor is loaded only by tools that use it', async ({ page }) => {
  // Compares sizes, because the build can put the editor in a file with any name.
  const scriptBytes = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(({ name }) => name.endsWith('.js'))
        .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).decodedBodySize, 0),
    )
  for (const path of ['/base64', '/url', '/jwt-decoder', '/timestamp', '/uuid']) {
    await page.goto(path, { waitUntil: 'networkidle' })
    expect(await scriptBytes(), path).toBeGreaterThan(0)
    expect(await scriptBytes(), path).toBeLessThan(1_000_000)
  }
  await page.getByRole('link', { name: 'JSON formatter' }).click()
  await expect(page.locator('.monaco-editor').first()).toBeVisible()
  expect(await scriptBytes()).toBeGreaterThan(1_000_000)
})
