import { expect, test, type Page } from '@playwright/test'

const theme = (page: Page, name: string) => page.getByRole('radio', { name, exact: true })
const darkEditor = (page: Page) => page.locator('.monaco-editor.vs-dark').first()
const lightEditor = (page: Page) => page.locator('.monaco-editor.vs').first()

/** Whether the page itself is drawn dark: the default text colour is then light. */
const isDark = (page: Page) =>
  page.evaluate(() => {
    const [red = 0] = getComputedStyle(document.body).color.match(/\d+/g)?.map(Number) ?? []
    return red > 127
  })

test('follows the system until a theme is chosen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/json-formatter')
  await expect(theme(page, 'System')).toBeChecked()
  await expect(lightEditor(page)).toBeVisible()
  expect(await isDark(page)).toBe(false)

  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(darkEditor(page)).toBeVisible()
  expect(await isDark(page)).toBe(true)

  await theme(page, 'Light').check()
  await expect(lightEditor(page)).toBeVisible()
  expect(await isDark(page)).toBe(false)
  await theme(page, 'System').check()
  await expect(darkEditor(page)).toBeVisible()
  expect(await isDark(page)).toBe(true)
})

test('the choice is remembered, and is used before the app starts', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/json-formatter')
  await theme(page, 'Dark').check()
  await expect(darkEditor(page)).toBeVisible()
  await page.reload()
  await expect(theme(page, 'Dark')).toBeChecked()
  await expect(darkEditor(page)).toBeVisible()

  await page.route('**/*.js', (route) => route.abort())
  await page.reload()
  await expect(page.locator('#root')).toBeEmpty()
  expect(await page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark')
})

test('stays at the bottom of the screen next to a long page', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 })
  await page.goto('/json-compare')
  await page.getByRole('button', { name: 'Load sample' }).click()
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText(/^\d+ differences?$/)).toBeVisible()
  for (const top of [0, 10_000]) {
    await page.evaluate((y) => window.scrollTo(0, y), top)
    await expect(theme(page, 'Dark')).toBeInViewport()
  }
  if (process.env.SHOT) {
    await theme(page, 'Dark').check()
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: process.env.SHOT })
  }
})
